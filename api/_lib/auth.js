import crypto from 'node:crypto';

/**
 * Admin authentication helpers (Vercel serverless, Node runtime).
 * The password and signing secret live ONLY in server environment variables:
 *   ADMIN_PASSWORD  – the password you type on the Admin page   (required)
 *   ADMIN_SECRET    – random string used to sign session tokens (optional; falls back to the password)
 * Tokens are stateless "<expiryMs>.<hmac>" strings valid for 12 hours.
 */
export const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

const secret = () => process.env.ADMIN_SECRET || process.env.ADMIN_PASSWORD || '';
const hmac = (value) => crypto.createHmac('sha256', secret()).update(value).digest('hex');
const sha = (value) => crypto.createHash('sha256').update(String(value)).digest();

export const isConfigured = () => Boolean(process.env.ADMIN_PASSWORD);

/** Constant-time password comparison (hashes first so lengths always match). */
export const passwordMatches = (candidate) =>
  crypto.timingSafeEqual(sha(candidate ?? ''), sha(process.env.ADMIN_PASSWORD ?? ''));

export const issueToken = () => {
  const expiresAt = Date.now() + TOKEN_TTL_MS;
  return { token: `${expiresAt}.${hmac(String(expiresAt))}`, expiresAt };
};

export const verifyToken = (token) => {
  if (!token || !isConfigured()) return false;
  const [exp, sig] = String(token).split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  const expected = hmac(exp);
  return sig.length === expected.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
};

export const bearer = (req) => {
  const h = req.headers?.authorization || '';
  return h.startsWith('Bearer ') ? h.slice(7) : '';
};

/* Best-effort brute-force throttle (per warm serverless instance). A 4-digit code is short, so it is strict:
   5 failures / 15 min per IP, and 30 failures / 15 min across all visitors. */
const fails = new Map();
const WINDOW = 15 * 60 * 1000;
const PER_IP = 5;
const GLOBAL = 30;
export const clientIp = (req) => String(req.headers?.['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();
export const tooManyAttempts = (ip) => {
  for (const [key, times] of fails) {
    const fresh = times.filter((t) => Date.now() - t < WINDOW);
    if (fresh.length) fails.set(key, fresh); else fails.delete(key);
  }
  const total = [...fails.values()].reduce((n, l) => n + l.length, 0);
  return (fails.get(ip) || []).length >= PER_IP || total >= GLOBAL;
};
export const recordFailure = (ip) => fails.set(ip, [...(fails.get(ip) || []), Date.now()]);
export const clearFailures = (ip) => fails.delete(ip);

export const json = (res, status, body) => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
};
