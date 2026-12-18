/**
 * ICE (STUN/TURN) configuration shared by the signaling link and the file-transfer connections.
 * `rtcConfig` is updated in place once the server answers, before any peer connection is created.
 */
export const rtcConfig: RTCConfiguration = {
  iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }],
};

export let hasRelay = false;
let pending: Promise<boolean> | null = null;

/** Resolves to true when a TURN relay is available (needed to connect across different networks). */
export function loadIce(): Promise<boolean> {
  if (!pending) {
    pending = fetch('/api/turn', { headers: { Authorization: `Bearer ${sessionStorage.getItem('admin_token') || ''}` } })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.iceServers?.length) rtcConfig.iceServers = data.iceServers;
        hasRelay = Boolean(data?.relay);
        if (!hasRelay) pending = null; // try again next time
        return hasRelay;
      })
      .catch(() => {
        pending = null;
        return false;
      });
  }
  return pending;
}
