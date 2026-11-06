/**
 * Delivers contact-form messages straight to the owner's inbox — no server of our own.
 *
 * Providers, tried in order (the first that succeeds wins):
 *  1. Web3Forms  — used when VITE_WEB3FORMS_KEY is set (free key from web3forms.com; recommended).
 *  2. FormSubmit — keyless fallback (needs a one-time activation email click).
 * If every provider fails the caller shows a fallback that opens the visitor's mail app instead.
 */
export const OWNER_EMAIL = 'madhav.gannina21@gmail.com';
const W3F_KEY = import.meta.env.VITE_WEB3FORMS_KEY;

const post = async (url, payload, timeoutMs = 9000) => {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
      signal: ctrl.signal,
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, data };
  } finally {
    clearTimeout(timer);
  }
};

const viaWeb3Forms = async ({ name, email, text }) => {
  const { ok, data } = await post('https://api.web3forms.com/submit', {
    access_key: W3F_KEY,
    subject: `New portfolio message from ${name}`,
    from_name: 'Portfolio contact form',
    name,
    email, // becomes the reply-to address
    message: text,
    botcheck: '',
  });
  return ok && data.success === true;
};

const viaFormSubmit = async ({ name, email, text }) => {
  const { ok, data } = await post(`https://formsubmit.co/ajax/${OWNER_EMAIL}`, {
    name,
    email,
    reason: text,
    _subject: `New portfolio message from ${name}`,
    _template: 'table',
    _captcha: 'false',
    _honey: '',
  });
  return ok && data.success !== 'false' && data.success !== false;
};

/** @returns {Promise<boolean>} true when the message reached a provider. */
export async function sendMessage(msg) {
  const providers = [W3F_KEY && viaWeb3Forms, viaFormSubmit].filter(Boolean);
  for (const send of providers) {
    try {
      if (await send(msg)) return true;
    } catch {
      /* network error / timeout → try the next provider */
    }
  }
  return false;
}

/** mailto: link carrying the visitor's details, used as the last-resort fallback. */
export const mailtoFallback = ({ name, email, text }) =>
  `mailto:${OWNER_EMAIL}?subject=${encodeURIComponent(`Hello from ${name || 'your portfolio'}`)}&body=${encodeURIComponent(`${text}\n\n— ${name} (${email})`)}`;
