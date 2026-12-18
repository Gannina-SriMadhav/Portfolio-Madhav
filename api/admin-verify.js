import { bearer, isConfigured, json, verifyToken } from './_lib/auth.js';

/** GET with "Authorization: Bearer <token>" → 200 { ok: true } when the token is valid. */
export default function handler(req, res) {
  if (!isConfigured()) return json(res, 503, { error: 'not_configured' });
  if (verifyToken(bearer(req))) return json(res, 200, { ok: true });
  return json(res, 401, { error: 'invalid_token' });
}
