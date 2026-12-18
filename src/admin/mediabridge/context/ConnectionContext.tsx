import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { createSignalingClient } from '../services/peerSignaling';
import { rtcConfig } from '../services/ice';
import type { PeerSignaling } from '../services/peerSignaling';
import { getDeviceInfo, calculateMetrics, formatBytes } from '../utils/helpers';
import type { DeviceInfo } from '../utils/helpers';

export interface PeerDevice extends DeviceInfo {
  socketId: string;
  joinedAt: number;
}

export interface TransferItem {
  id: string;
  name: string;
  size: number;
  progress: number; // 0 - 100
  bytesTransferred: number;
  speed: string;
  eta: string;
  status: 'pending' | 'transferring' | 'completed' | 'cancelled' | 'failed';
  direction: 'send' | 'receive';
  peerName: string;
  peerSocketId: string;
  date: string;
  file?: File;
}

export interface HistoryItem {
  id: string;
  name: string;
  size: number;
  direction: 'send' | 'receive';
  peerName: string;
  status: 'completed' | 'cancelled' | 'failed';
  date: string;
}

export interface ReceivedFile {
  id: string;
  name: string;
  size: number;
  type: string;
  blob: Blob;
  url: string;
  saved: boolean;
}

interface ConnectionContextType {
  received: ReceivedFile[];
  markSaved: (ids: string[]) => void;
  removeReceived: (ids: string[]) => void;
  socket: PeerSignaling | null;
  connected: boolean;
  sessionId: string;
  myDevice: DeviceInfo;
  peers: PeerDevice[];
  transfers: TransferItem[];
  history: HistoryItem[];
  maxFileSize: number; // in bytes
  setMaxFileSize: (size: number) => void;
  createSession: () => void;
  joinSession: (code: string) => void;
  leaveSession: () => void;
  queueFiles: (files: FileList | File[], targetSocketId: string) => void;
  cancelTransfer: (id: string) => void;
  clearHistory: () => void;
  error: string | null;
  setError: (err: string | null) => void;
  timeLeft: string;
}

const ConnectionContext = createContext<ConnectionContextType | undefined>(undefined);

const CHUNK_SIZE = 64 * 1024; // 64 KB
const BUFFER_THRESHOLD = 512 * 1024; // 512 KB threshold to pause sending
const MAX_BUFFERED_AMOUNT = 1024 * 1024; // 1 MB limit to wait for bufferedamountlow

export const ConnectionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [socket, setSocket] = useState<PeerSignaling | null>(null);
  const [connected, setConnected] = useState(false);
  const [sessionId, setSessionId] = useState('');
  const [peers, setPeers] = useState<PeerDevice[]>([]);
  const [transfers, setTransfers] = useState<TransferItem[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [maxFileSize, setMaxFileSizeState] = useState<number>(5 * 1024 * 1024 * 1024); // Default 5 GB
  const [error, setError] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState('35:00');

  const myDevice = getDeviceInfo();
  const timerIntervalId = useRef<any>(null);

  // Refs for WebRTC connections and channels
  const pcMap = useRef<Map<string, RTCPeerConnection>>(new Map());
  const dcMap = useRef<Map<string, RTCDataChannel>>(new Map());
  const candidateQueues = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());

  // Refs for current transfers
  // Received files are kept here (not auto-downloaded) until the user saves or removes them.
  // They survive a peer leaving or the session ending; only leaving the admin page or reloading drops them.
  const [received, setReceived] = useState<ReceivedFile[]>([]);
  const receivedRef = useRef<ReceivedFile[]>([]);
  receivedRef.current = received;
  useEffect(() => () => receivedRef.current.forEach((f) => URL.revokeObjectURL(f.url)), []);
  const markSaved = (ids: string[]) =>
    setReceived((prev) => prev.map((f) => (ids.includes(f.id) ? { ...f, saved: true } : f)));
  const removeReceived = (ids: string[]) => {
    receivedRef.current.forEach((f) => ids.includes(f.id) && URL.revokeObjectURL(f.url));
    setReceived((prev) => prev.filter((f) => !ids.includes(f.id)));
  };

  const activeSendingRef = useRef<string | null>(null);
  const activeReceivingRef = useRef<Map<string, {
    fileId: string;
    name: string;
    size: number;
    mimeType: string;
    totalChunks: number;
    receivedBytes: number;
    chunks: ArrayBuffer[];
    startTime: number;
  }>>(new Map());

  const startCountdown = (expiresInMs: number) => {
    if (timerIntervalId.current) {
      clearInterval(timerIntervalId.current);
    }
    
    let remainingMs = expiresInMs;
    const updateTimer = () => {
      const minutes = Math.floor(remainingMs / 60000);
      const seconds = Math.floor((remainingMs % 60000) / 1000);
      setTimeLeft(`${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`);
    };
    
    updateTimer();
    
    timerIntervalId.current = setInterval(() => {
      remainingMs -= 1000;
      if (remainingMs <= 0) {
        if (timerIntervalId.current) {
          clearInterval(timerIntervalId.current);
          timerIntervalId.current = null;
        }
        setTimeLeft('00:00');
      } else {
        updateTimer();
      }
    }, 1000);
  };

  const stopCountdown = () => {
    if (timerIntervalId.current) {
      clearInterval(timerIntervalId.current);
      timerIntervalId.current = null;
    }
    setTimeLeft('35:00');
  };

  // Load history & configurations on mount
  useEffect(() => {
    const savedHistory = localStorage.getItem('mb_transfer_history');
    if (savedHistory) {
      try {
        setHistory(JSON.parse(savedHistory));
      } catch (e) {
        console.error('Failed to parse history', e);
      }
    }

    const savedMaxSize = localStorage.getItem('mb_max_file_size');
    if (savedMaxSize) {
      setMaxFileSizeState(parseInt(savedMaxSize, 10));
    }

    // Initialize socket connection
    const s = createSignalingClient();
    setSocket(s);

    s.on('connect', () => {
      setConnected(true);
    });

    s.on('disconnect', () => {
      setConnected(false);
      setSessionId('');
      setPeers([]);
      cleanupAllWebRTC();
      stopCountdown();
    });

    // Session event handlers
    s.on('session-created', (info) => {
      setSessionId(info.id);
      // Host is the only peer currently
      setPeers(info.devices.filter((d: any) => d.socketId !== s.id));
      startCountdown(info.expiresIn);
    });

    s.on('session-joined', (info) => {
      setSessionId(info.id);
      setPeers(info.devices.filter((d: any) => d.socketId !== s.id));
      startCountdown(info.expiresIn);
    });

    s.on('join-error', (err) => {
      setError(err.message);
      s.disconnect();
    });

    s.on('session-expired', (err) => {
      setError(err.message);
      s.disconnect();
    });

    s.on('peer-joined', ({ joinedDevice, devices }) => {
      console.log('Peer joined:', joinedDevice);
      setPeers(devices.filter((d: any) => d.socketId !== s.id));
      
      // As the earlier device in room, we initiate WebRTC offering
      initiateWebRTCPeer(joinedDevice.socketId, s);
    });

    s.on('peer-left', ({ leftSocketId, devices }) => {
      console.log('Peer left:', leftSocketId);
      setPeers(devices.filter((d: any) => d.socketId !== s.id));
      closePeerConnection(leftSocketId);
    });

    // Signaling Relay Receiver
    s.on('signal', async ({ senderSocketId, signalData }) => {
      try {
        let pc = pcMap.current.get(senderSocketId);

        if (!pc) {
          pc = createPeerConnection(senderSocketId, s);
        }

        if (signalData.type === 'offer') {
          if (pc.remoteDescription || pc.signalingState !== 'stable') {
            // Both sides re-offered at once: the lower id keeps its own offer.
            if (pc.signalingState === 'have-local-offer' && s.id < senderSocketId) return;
            closePeerConnection(senderSocketId);
            pc = createPeerConnection(senderSocketId, s);
          }
          await pc.setRemoteDescription(new RTCSessionDescription(signalData.offer));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);

          s.emit('signal', {
            targetSocketId: senderSocketId,
            signalData: { type: 'answer', answer },
          });

          // Apply queued ICE candidates
          const queue = candidateQueues.current.get(senderSocketId) || [];
          for (const cand of queue) {
            await pc.addIceCandidate(new RTCIceCandidate(cand));
          }
          candidateQueues.current.delete(senderSocketId);

        } else if (signalData.type === 'answer') {
          await pc.setRemoteDescription(new RTCSessionDescription(signalData.answer));

          // Apply queued ICE candidates
          const queue = candidateQueues.current.get(senderSocketId) || [];
          for (const cand of queue) {
            await pc.addIceCandidate(new RTCIceCandidate(cand));
          }
          candidateQueues.current.delete(senderSocketId);

        } else if (signalData.candidate) {
          if (pc.remoteDescription) {
            await pc.addIceCandidate(new RTCIceCandidate(signalData.candidate));
          } else {
            if (!candidateQueues.current.has(senderSocketId)) {
              candidateQueues.current.set(senderSocketId, []);
            }
            candidateQueues.current.get(senderSocketId)!.push(signalData.candidate);
          }
        }
      } catch (err) {
        console.error('Error handling signaling:', err);
      }
    });

    return () => {
      s.disconnect();
      cleanupAllWebRTC();
      stopCountdown();
    };
  }, []);

  const setMaxFileSize = (size: number) => {
    setMaxFileSizeState(size);
    localStorage.setItem('mb_max_file_size', size.toString());
  };

  // Helper: clean up all WebRTC resources
  const cleanupAllWebRTC = () => {
    pcMap.current.forEach((pc) => pc.close());
    pcMap.current.clear();
    dcMap.current.clear();
    candidateQueues.current.clear();
    activeSendingRef.current = null;
    activeReceivingRef.current.clear();
  };

  // Helper: Close a single peer connection
  const closePeerConnection = (peerId: string) => {
    const pc = pcMap.current.get(peerId);
    if (pc) pc.close();
    pcMap.current.delete(peerId);
    dcMap.current.delete(peerId);
    candidateQueues.current.delete(peerId);
  };

  // Host creates connection structure & offers
  const initiateWebRTCPeer = async (targetSocketId: string, activeSocket: PeerSignaling) => {
    try {
      console.log('Initiating connection to:', targetSocketId);
      const pc = createPeerConnection(targetSocketId, activeSocket);

      // Create data channel (since we are the host/caller)
      const dc = pc.createDataChannel('file-transfer', { ordered: true });
      setupDataChannel(dc, targetSocketId);

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      activeSocket.emit('signal', {
        targetSocketId,
        signalData: { type: 'offer', offer },
      });
    } catch (err) {
      console.error('Failed to initiate WebRTC connection:', err);
    }
  };

  // Setup PeerConnection listeners
  const createPeerConnection = (peerId: string, activeSocket: PeerSignaling): RTCPeerConnection => {
    const pc = new RTCPeerConnection(rtcConfig);
    pcMap.current.set(peerId, pc);

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        activeSocket.emit('signal', {
          targetSocketId: peerId,
          signalData: { candidate: event.candidate },
        });
      }
    };

    pc.onconnectionstatechange = () => {
      console.log(`Connection state with ${peerId}: ${pc.connectionState}`);
      // 'disconnected' is usually temporary (app switch, file picker, network change) and recovers on its own.
      if ((pc.connectionState === 'failed' || pc.connectionState === 'closed') && pcMap.current.get(peerId) === pc) {
        closePeerConnection(peerId);
      }
    };

    // Receiver will handle incoming data channel
    pc.ondatachannel = (event) => {
      console.log('Data channel received from caller:', peerId);
      setupDataChannel(event.channel, peerId);
    };

    return pc;
  };

  // Configure Data Channel events
  const setupDataChannel = (dc: RTCDataChannel, peerSocketId: string) => {
    dc.binaryType = 'arraybuffer';
    dcMap.current.set(peerSocketId, dc);

    dc.onopen = () => {
      console.log('Data channel open with peer:', peerSocketId);
    };

    dc.onclose = () => {
      console.log('Data channel closed with peer:', peerSocketId);
      if (dcMap.current.get(peerSocketId) === dc) dcMap.current.delete(peerSocketId);
    };

    dc.onmessage = async (event) => {
      const peer = peers.find((p) => p.socketId === peerSocketId) || { name: 'Remote Device' };

      if (typeof event.data === 'string') {
        try {
          const msg = JSON.parse(event.data);

          if (msg.type === 'metadata') {
            // Initialize receiving job
            const newJob = {
              fileId: msg.fileId,
              name: msg.name,
              size: msg.size,
              mimeType: msg.mimeType,
              totalChunks: msg.totalChunks,
              receivedBytes: 0,
              chunks: [],
              startTime: Date.now(),
            };

            activeReceivingRef.current.set(msg.fileId, newJob);

            setTransfers((prev) => [
              ...prev,
              {
                id: msg.fileId,
                name: msg.name,
                size: msg.size,
                progress: 0,
                bytesTransferred: 0,
                speed: 'Connecting...',
                eta: 'Starting...',
                status: 'transferring',
                direction: 'receive',
                peerName: peer.name,
                peerSocketId,
                date: new Date().toLocaleTimeString(),
              },
            ]);
          } else if (msg.type === 'complete') {
            const job = activeReceivingRef.current.get(msg.fileId);
            if (job) {
              const fileBlob = new Blob(job.chunks, { type: job.mimeType });
              
              setReceived((prev) => [
                ...prev,
                { id: msg.fileId, name: job.name, size: job.size, type: fileBlob.type, blob: fileBlob, url: URL.createObjectURL(fileBlob), saved: false },
              ]);

              setTransfers((prev) =>
                prev.map((t) =>
                  t.id === msg.fileId
                    ? { ...t, status: 'completed', progress: 100, bytesTransferred: job.size, speed: 'Completed', eta: '0s' }
                    : t
                )
              );

              addHistory(msg.fileId, job.name, job.size, 'receive', peer.name, 'completed');
              activeReceivingRef.current.delete(msg.fileId);
            }
          } else if (msg.type === 'cancel') {
            const job = activeReceivingRef.current.get(msg.fileId);
            if (job) {
              setTransfers((prev) =>
                prev.map((t) =>
                  t.id === msg.fileId ? { ...t, status: 'cancelled', speed: 'Cancelled', eta: '--' } : t
                )
              );
              addHistory(msg.fileId, job.name, job.size, 'receive', peer.name, 'cancelled');
              activeReceivingRef.current.delete(msg.fileId);
            }
          }
        } catch (e) {
          console.error('Failed to parse text message from data channel', e);
        }
      } else {
        // Binary Chunk Received
        const chunk = event.data as ArrayBuffer;

        // Since we process files one-by-one, find the active job
        const jobEntries = Array.from(activeReceivingRef.current.entries());
        if (jobEntries.length === 0) return;

        // Use the first active receiving job
        const [fileId, job] = jobEntries[0];
        job.chunks.push(chunk);
        job.receivedBytes += chunk.byteLength;

        const timeElapsed = Date.now() - job.startTime;
        const metrics = calculateMetrics(job.receivedBytes, job.size, timeElapsed);
        const progress = Math.round((job.receivedBytes / job.size) * 100);

        setTransfers((prev) =>
          prev.map((t) =>
            t.id === fileId
              ? {
                  ...t,
                  progress,
                  bytesTransferred: job.receivedBytes,
                  speed: metrics.speed,
                  eta: metrics.eta,
                }
              : t
          )
        );
      }
    };
  };

  // Add transfer details to localStorage history
  const addHistory = (
    id: string,
    name: string,
    size: number,
    direction: 'send' | 'receive',
    peerName: string,
    status: 'completed' | 'cancelled' | 'failed'
  ) => {
    const newItem: HistoryItem = {
      id,
      name,
      size,
      direction,
      peerName,
      status,
      date: new Date().toLocaleDateString() + ' ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setHistory((prev) => {
      const updated = [newItem, ...prev].slice(0, 100); // limit to 100 entries
      localStorage.setItem('mb_transfer_history', JSON.stringify(updated));
      return updated;
    });
  };

  const createSession = () => {
    if (socket) {
      setError(null);
      socket.connect();
      socket.emit('create-session', myDevice);
    }
  };

  const joinSession = (code: string) => {
    if (socket && code) {
      setError(null);
      socket.connect();
      socket.emit('join-session', {
        sessionId: code.toUpperCase().trim(),
        deviceDetails: myDevice,
      });
    }
  };

  const leaveSession = () => {
    if (socket) {
      socket.disconnect();
    }
  };

  // Queue files to transfer to peer
  const queueFiles = (filesList: FileList | File[], targetSocketId: string) => {
    const targetPeer = peers.find((p) => p.socketId === targetSocketId) || { name: 'Remote Device' };
    const files = Array.from(filesList);

    const newTransfers: TransferItem[] = files.map((file) => {
      const fileId = 'f-' + Math.random().toString(36).substring(2, 11);
      
      // Limit file size checks
      const isSizeOverLimit = file.size > maxFileSize;
      const initialStatus = isSizeOverLimit ? 'failed' : 'pending';
      const initialSpeed = isSizeOverLimit ? 'Limit Exceeded' : 'Pending';

      if (isSizeOverLimit) {
        addHistory(fileId, file.name, file.size, 'send', targetPeer.name, 'failed');
      }

      return {
        id: fileId,
        name: file.name,
        size: file.size,
        progress: 0,
        bytesTransferred: 0,
        speed: initialSpeed,
        eta: isSizeOverLimit ? `Max ${formatBytes(maxFileSize)}` : 'In Queue',
        status: initialStatus,
        direction: 'send',
        peerName: targetPeer.name,
        peerSocketId: targetSocketId,
        date: new Date().toLocaleTimeString(),
        file: isSizeOverLimit ? undefined : file,
      };
    });

    setTransfers((prev) => [...prev, ...newTransfers]);
  };

  // File Sender Queue Scheduler
  useEffect(() => {
    // Process queue sequentially
    if (activeSendingRef.current) return; // already sending

    const nextToSend = transfers.find((t) => t.status === 'pending' && t.direction === 'send' && t.file);
    if (!nextToSend) return;

    startSendingFile(nextToSend);
  }, [transfers]);

  /** Returns an open data channel to the peer, waiting for it or rebuilding the connection if it dropped. */
  const ensureChannel = async (peerId: string): Promise<RTCDataChannel | null> => {
    const waitOpen = async (ms: number) => {
      for (let waited = 0; waited <= ms; waited += 200) {
        const channel = dcMap.current.get(peerId);
        if (channel?.readyState === 'open') return channel;
        await new Promise((r) => setTimeout(r, 200));
      }
      return null;
    };
    const state = pcMap.current.get(peerId)?.connectionState;
    const open = await waitOpen(state === 'new' || state === 'connecting' ? 10000 : 0);
    if (open || !socket) return open;
    closePeerConnection(peerId);
    await initiateWebRTCPeer(peerId, socket);
    return waitOpen(20000);
  };

  const startSendingFile = async (item: TransferItem) => {
    if (!item.file) return;
    activeSendingRef.current = item.id;

    // Update state to transferring
    setTransfers((prev) =>
      prev.map((t) => (t.id === item.id ? { ...t, status: 'transferring', speed: 'Connecting...' } : t))
    );

    const dc = await ensureChannel(item.peerSocketId);
    if (!dc) {
      console.error('Data channel not open with:', item.peerSocketId);
      setError(`Couldn't connect to ${item.peerName}. Keep this page open on both devices and send again.`);
      setTransfers((prev) =>
        prev.map((t) => (t.id === item.id ? { ...t, status: 'failed', speed: 'Closed Connection', eta: '--' } : t))
      );
      addHistory(item.id, item.name, item.size, 'send', item.peerName, 'failed');
      activeSendingRef.current = null;
      return;
    }

    try {
      // 1. Send metadata
      dc.send(
        JSON.stringify({
          type: 'metadata',
          fileId: item.id,
          name: item.name,
          size: item.size,
          mimeType: item.file.type || 'application/octet-stream',
          totalChunks: Math.ceil(item.size / CHUNK_SIZE),
        })
      );

      // Short delay for metadata synchronization
      await new Promise((resolve) => setTimeout(resolve, 100));

      let offset = 0;
      let startTime = Date.now();
      let lastUpdate = Date.now();

      while (offset < item.file.size) {
        // Check dynamic cancellations
        const currentItem = transfers.find((t) => t.id === item.id);
        if (!currentItem || currentItem.status === 'cancelled') {
          dc.send(JSON.stringify({ type: 'cancel', fileId: item.id }));
          activeSendingRef.current = null;
          return;
        }

        // Robust Flow Control: monitor bufferedAmount
        if (dc.bufferedAmount > MAX_BUFFERED_AMOUNT) {
          dc.bufferedAmountLowThreshold = BUFFER_THRESHOLD;
          await new Promise<void>((resolve, reject) => {
            const stop = () => {
              dc.onbufferedamountlow = null;
              dc.removeEventListener('close', onClose);
            };
            const onClose = () => { stop(); reject(new Error('channel closed')); };
            dc.addEventListener('close', onClose);
            dc.onbufferedamountlow = () => { stop(); resolve(); };
          });
        }

        const end = Math.min(offset + CHUNK_SIZE, item.file.size);
        const chunkBlob = item.file.slice(offset, end);
        const chunkBuffer = await chunkBlob.arrayBuffer();

        dc.send(chunkBuffer);
        offset = end;

        // Throttle state update to every 100ms
        const now = Date.now();
        if (now - lastUpdate > 100 || offset === item.file.size) {
          const progress = Math.round((offset / item.file.size) * 100);
          const timeElapsed = now - startTime;
          const metrics = calculateMetrics(offset, item.file.size, timeElapsed);

          setTransfers((prev) =>
            prev.map((t) =>
              t.id === item.id
                ? {
                    ...t,
                    progress,
                    bytesTransferred: offset,
                    speed: metrics.speed,
                    eta: metrics.eta,
                  }
                : t
            )
          );
          lastUpdate = now;
        }
      }

      // Check if cancelled at very end
      const currentItem = transfers.find((t) => t.id === item.id);
      if (currentItem && currentItem.status !== 'cancelled') {
        dc.send(JSON.stringify({ type: 'complete', fileId: item.id }));
        
        setTransfers((prev) =>
          prev.map((t) =>
            t.id === item.id
              ? { ...t, status: 'completed', progress: 100, bytesTransferred: item.size, speed: 'Completed', eta: '0s' }
              : t
          )
        );

        addHistory(item.id, item.name, item.size, 'send', item.peerName, 'completed');
      }

    } catch (err) {
      console.error('Error during send transfer:', err);
      setError(`Sending "${item.name}" was interrupted (${err instanceof Error ? err.message : 'unknown error'}). Send it again.`);
      setTransfers((prev) =>
        prev.map((t) => (t.id === item.id ? { ...t, status: 'failed', speed: 'Transfer Error', eta: '--' } : t))
      );
      addHistory(item.id, item.name, item.size, 'send', item.peerName, 'failed');
    } finally {
      activeSendingRef.current = null;
    }
  };

  const cancelTransfer = (id: string) => {
    setTransfers((prev) =>
      prev.map((t) => {
        if (t.id === id) {
          if (t.status === 'transferring' || t.status === 'pending') {
            const peer = peers.find((p) => p.socketId === t.peerSocketId) || { name: t.peerName };
            addHistory(t.id, t.name, t.size, t.direction, peer.name, 'cancelled');
            return { ...t, status: 'cancelled', speed: 'Cancelled', eta: '--' };
          }
        }
        return t;
      })
    );

    // If it was a receive, also notify sender and remove
    const activeReceive = activeReceivingRef.current.get(id);
    if (activeReceive) {
      const dc = dcMap.current.get(transfers.find((t) => t.id === id)?.peerSocketId || '');
      if (dc && dc.readyState === 'open') {
        dc.send(JSON.stringify({ type: 'cancel', fileId: id }));
      }
      activeReceivingRef.current.delete(id);
    }
  };

  const clearHistory = () => {
    setHistory([]);
    localStorage.removeItem('mb_transfer_history');
  };

  return (
    <ConnectionContext.Provider
      value={{
        received,
        markSaved,
        removeReceived,
        socket,
        connected,
        sessionId,
        myDevice,
        peers,
        transfers,
        history,
        maxFileSize,
        setMaxFileSize,
        createSession,
        joinSession,
        leaveSession,
        queueFiles,
        cancelTransfer,
        clearHistory,
        error,
        setError,
        timeLeft,
      }}
    >
      {children}
    </ConnectionContext.Provider>
  );
};

export const useConnection = () => {
  const context = useContext(ConnectionContext);
  if (!context) {
    throw new Error('useConnection must be used within a ConnectionProvider');
  }
  return context;
};
