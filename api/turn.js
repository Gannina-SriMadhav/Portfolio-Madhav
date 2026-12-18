import { bearer, isConfigured, json, verifyToken } from './_lib/auth.js';

/**
 * GET (admin token required) → { iceServers, relay }
 *
 * A TURN relay is what lets two devices on different networks (mobile data, other cities) connect when their
 * NATs refuse a direct path. Credentials stay on the server and are only handed to logged-in admins.
 * Configure ONE of these in the environment:
 *   METERED_DOMAIN + METERED_API_KEY                      (metered.ca, free tier)
 *   CLOUDFLARE_TURN_KEY_ID + CLOUDFLARE_TURN_API_TOKEN    (Cloudflare Realtime TURN)
 *   TURN_URLS (comma separated) + TURN_USERNAME + TURN_CREDENTIAL   (any other TURN server)
 */
const STUN = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];

const fromMetered = async () => {
  const { METERED_DOMAIN: domain, METERED_API_KEY: key } = process.env;
  if (!domain || !key) return null;
  const host = domain.includes('.') ? domain : `${domain}.metered.live`;
  const res = await fetch(`https://${host}/api/v1/turn/credentials?apiKey=${encodeURIComponent(key)}`);
  if (!res.ok) throw new Error(`metered ${res.status}`);
  return res.json();
};

const fromCloudflare = async () => {
  const { CLOUDFLARE_TURN_KEY_ID: id, CLOUDFLARE_TURN_API_TOKEN: token } = process.env;
  if (!id || !token) return null;
  const res = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${id}/credentials/generate-ice-servers`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ ttl: 86400 }),
  });
  if (!res.ok) throw new Error(`cloudflare ${res.status}`);
  const data = await res.json();
  return [data.iceServers].flat();
};

const fromStatic = () => {
  const { TURN_URLS: urls, TURN_USERNAME: username, TURN_CREDENTIAL: credential } = process.env;
  if (!urls || !username || !credential) return null;
  return [{ urls: urls.split(',').map((u) => u.trim()).filter(Boolean), username, credential }];
};

export default async function handler(req, res) {
  if (!isConfigured()) return json(res, 503, { error: 'not_configured' });
  if (!verifyToken(bearer(req))) return json(res, 401, { error: 'invalid_token' });
  try {
    const relayServers = (await fromMetered()) || (await fromCloudflare()) || fromStatic();
    if (!relayServers?.length) return json(res, 200, { iceServers: STUN, relay: false });
    return json(res, 200, { iceServers: [...STUN, ...relayServers], relay: true });
  } catch (err) {
    console.error('TURN credentials failed:', err.message);
    return json(res, 200, { iceServers: STUN, relay: false, error: 'relay_unavailable' });
  }
}
