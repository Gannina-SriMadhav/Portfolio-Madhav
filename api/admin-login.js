import { clearFailures, clientIp, isConfigured, issueToken, json, passwordMatches, recordFailure, tooManyAttempts } from './_lib/auth.js';

/** POST { password } → { token, expiresAt } */
export default async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'method_not_allowed' });
  if (!isConfigured()) return json(res, 503, { error: 'not_configured' });

  const ip = clientIp(req);
  if (tooManyAttempts(ip)) return json(res, 429, { error: 'too_many_attempts' });

  const password = typeof req.body === 'object' && req.body ? req.body.password : undefined;
  if (typeof password === 'string' && passwordMatches(password)) {
    clearFailures(ip);
    return json(res, 200, issueToken());
  }
  recordFailure(ip);
  await new Promise((r) => setTimeout(r, 600)); // slow down guessing
  return json(res, 401, { error: 'invalid_password' });
}
