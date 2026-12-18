import Peer from 'peerjs';
import type { DataConnection } from 'peerjs';
import { hasRelay, loadIce, rtcConfig } from './ice';

/**
 * Serverless signaling for MediaBridge.
 *
 * The original app used a Socket.IO server to introduce devices to each other. A static Vercel site cannot keep a
 * Socket.IO server alive, so this adapter exposes the SAME small socket-like API (`on`, `emit`, `connect`,
 * `disconnect`, `id`) but runs the "room" inside the session creator's browser:
 *
 *   - the creator registers the peer id `mbridge-<CODE>` on the free PeerJS broker,
 *   - joiners connect to that id; the creator keeps the device list and relays WebRTC offers/answers/ICE between
 *     devices (star topology). The files themselves still travel device-to-device over WebRTC data channels.
 *
 * Wire messages between creator and joiners use the `t` field: session-joined | peer-joined | peer-left | signal |
 * join-error | session-expired.
 */

type Handler = (...args: any[]) => void;

export interface DeviceDetails {
  name: string;
  os: string;
  browser: string;
  type: 'mobile' | 'tablet' | 'desktop';
}

interface Device extends DeviceDetails {
  socketId: string;
  joinedAt: number;
}

const PREFIX = 'mbridge-';
const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // no 0/O/1/I
const SESSION_MS = 35 * 60 * 1000;
const MAX_DEVICES = 4;

const makeCode = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
};

export class PeerSignaling {
  id = '';
  connected = false;

  private handlers = new Map<string, Set<Handler>>();
  private peer: Peer | null = null;
  private isHost = false;
  private sessionId = '';
  private createdAt = 0;
  private expiryTimer: ReturnType<typeof setTimeout> | null = null;
  private joinTimer: ReturnType<typeof setTimeout> | null = null;
  private closing = false;

  /** host: peer id -> connection; joiner: single entry for the host */
  private conns = new Map<string, DataConnection>();
  private devices = new Map<string, Device>();

  /* ── socket-like API ── */

  on(event: string, fn: Handler) {
    if (!this.handlers.has(event)) this.handlers.set(event, new Set());
    this.handlers.get(event)!.add(fn);
    return this;
  }

  off(event: string, fn?: Handler) {
    if (fn) this.handlers.get(event)?.delete(fn);
    else this.handlers.delete(event);
    return this;
  }

  connect() {
    /* connection is established lazily by create-session / join-session */
    return this;
  }

  emit(event: string, payload?: any) {
    if (event === 'create-session') this.createSession(payload as DeviceDetails);
    else if (event === 'join-session') this.joinSession(payload.sessionId, payload.deviceDetails);
    else if (event === 'signal') this.sendSignal(payload.targetSocketId, payload.signalData);
    return this;
  }

  disconnect() {
    if (this.closing) return this;
    this.closing = true;
    if (this.expiryTimer) clearTimeout(this.expiryTimer);
    if (this.joinTimer) clearTimeout(this.joinTimer);
    this.conns.forEach((c) => c.close());
    this.conns.clear();
    this.devices.clear();
    this.peer?.destroy();
    this.peer = null;
    this.connected = false;
    this.fire('disconnect', 'io client disconnect');
    return this;
  }

  /* ── internals ── */

  private fire(event: string, ...args: any[]) {
    this.handlers.get(event)?.forEach((fn) => fn(...args));
  }

  private info() {
    return {
      id: this.sessionId,
      createdAt: this.createdAt,
      expiresIn: Math.max(0, this.createdAt + SESSION_MS - Date.now()),
      devices: Array.from(this.devices.values()),
    };
  }

  private makeDevice(id: string, d: DeviceDetails): Device {
    return {
      socketId: id,
      name: d?.name || 'Unknown Device',
      os: d?.os || 'Unknown OS',
      browser: d?.browser || 'Unknown Browser',
      type: d?.type || 'desktop',
      joinedAt: Date.now(),
    };
  }

  /* host side */

  private async createSession(details: DeviceDetails, attempt = 0) {
    this.isHost = true;
    this.closing = false;
    await loadIce();
    if (this.closing) return;
    this.sessionId = makeCode();
    const peer = new Peer(PREFIX + this.sessionId, { config: rtcConfig });
    this.peer = peer;

    peer.on('open', (pid) => {
      this.id = pid;
      this.connected = true;
      this.createdAt = Date.now();
      this.devices.set(pid, this.makeDevice(pid, details));
      this.expiryTimer = setTimeout(() => this.expire(), SESSION_MS);
      this.fire('connect');
      this.fire('session-created', this.info());
    });

    peer.on('connection', (conn) => this.onJoinerConnection(conn));
    // Phones drop the broker socket when backgrounded; reconnect so new devices can still join.
    peer.on('disconnected', () => { if (!this.closing && !peer.destroyed) peer.reconnect(); });

    peer.on('error', (err: any) => {
      if (err?.type === 'unavailable-id' && attempt < 5) {
        peer.destroy();
        this.createSession(details, attempt + 1);
        return;
      }
      this.fire('error', { message: 'Could not reach the signaling broker. Check your connection and try again.' });
      this.fire('join-error', { message: 'Could not start a session. Check your connection and try again.' });
    });
  }

  private onJoinerConnection(conn: DataConnection) {
    conn.on('open', () => {
      if (this.devices.size >= MAX_DEVICES) {
        conn.send({ t: 'join-error', message: 'Session is full (maximum 4 devices allowed).' });
        setTimeout(() => conn.close(), 300);
        return;
      }
      const device = this.makeDevice(conn.peer, conn.metadata as DeviceDetails);
      this.devices.set(conn.peer, device);
      this.conns.set(conn.peer, conn);

      conn.send({ t: 'session-joined', info: this.info() });
      const devices = Array.from(this.devices.values());
      this.conns.forEach((c, pid) => {
        if (pid !== conn.peer) c.send({ t: 'peer-joined', joinedDevice: device, devices });
      });
      this.fire('peer-joined', { joinedDevice: device, devices });
    });

    conn.on('data', (msg: any) => {
      if (msg?.t === 'signal') this.relay(conn.peer, msg.targetSocketId, msg.signalData);
    });

    const dropped = () => {
      if (!this.devices.delete(conn.peer)) return;
      this.conns.delete(conn.peer);
      const devices = Array.from(this.devices.values());
      this.conns.forEach((c) => c.send({ t: 'peer-left', leftSocketId: conn.peer, devices }));
      this.fire('peer-left', { leftSocketId: conn.peer, devices });
    };
    conn.on('close', dropped);
    conn.on('error', dropped);
  }

  private relay(senderId: string, targetId: string, signalData: any) {
    if (targetId === this.id) this.fire('signal', { senderSocketId: senderId, signalData });
    else this.conns.get(targetId)?.send({ t: 'signal', senderSocketId: senderId, signalData });
  }

  private expire() {
    const message = 'This session has expired after 35 minutes. Please create a new session.';
    this.conns.forEach((c) => c.send({ t: 'session-expired', message }));
    this.fire('session-expired', { message });
  }

  /* joiner side */

  private async joinSession(code: string, details: DeviceDetails) {
    this.isHost = false;
    this.closing = false;
    this.sessionId = (code || '').trim().toUpperCase();
    await loadIce();
    if (this.closing) return;
    const peer = new Peer({ config: rtcConfig });
    this.peer = peer;

    const fail = (message: string) => {
      if (this.joinTimer) clearTimeout(this.joinTimer);
      this.fire('join-error', { message });
    };

    peer.on('open', (pid) => {
      this.id = pid;
      const conn = peer.connect(PREFIX + this.sessionId, { metadata: details, reliable: true });
      this.conns.set('host', conn);
      this.joinTimer = setTimeout(
        () =>
          fail(
            hasRelay
              ? 'Could not reach the host. Keep the host screen open and try again.'
              : 'Could not connect across networks: no relay server is set up. Try the same Wi-Fi.',
          ),
        25000,
      );

      conn.on('data', (msg: any) => this.onHostMessage(msg));
      conn.on('close', () => {
        if (this.closing) return;
        this.fire('session-expired', { message: 'The host closed the session.' });
      });
    });

    peer.on('error', (err: any) => {
      if (err?.type === 'peer-unavailable') fail('Session not found or has expired.');
      else fail('Could not reach the signaling broker. Check your connection and try again.');
    });
  }

  private onHostMessage(msg: any) {
    switch (msg?.t) {
      case 'session-joined':
        if (this.joinTimer) clearTimeout(this.joinTimer);
        this.connected = true;
        this.sessionId = msg.info.id;
        this.fire('connect');
        this.fire('session-joined', msg.info);
        break;
      case 'peer-joined':
        this.fire('peer-joined', { joinedDevice: msg.joinedDevice, devices: msg.devices });
        break;
      case 'peer-left':
        this.fire('peer-left', { leftSocketId: msg.leftSocketId, devices: msg.devices });
        break;
      case 'signal':
        this.fire('signal', { senderSocketId: msg.senderSocketId, signalData: msg.signalData });
        break;
      case 'join-error':
        this.fire('join-error', { message: msg.message });
        break;
      case 'session-expired':
        this.fire('session-expired', { message: msg.message });
        break;
      default:
    }
  }

  /* shared */

  private sendSignal(targetId: string, signalData: any) {
    // RTCIceCandidate / RTCSessionDescription are class instances; PeerJS' serializer needs plain JSON
    // (Socket.IO did this implicitly through toJSON).
    signalData = JSON.parse(JSON.stringify(signalData));
    if (this.isHost) {
      this.relay(this.id, targetId, signalData);
    } else {
      this.conns.get('host')?.send({ t: 'signal', targetSocketId: targetId, signalData });
    }
  }
}

export function createSignalingClient(): PeerSignaling {
  return new PeerSignaling();
}
