import { useEffect, useRef, useState } from 'react';
import Logo from '../components/Logo';
import { Magnetic, PixelArrow } from '../lib/fx';

const TOKEN_KEY = 'admin_token';

const MESSAGES = {
  invalid_password: 'Wrong code. Try again.',
  too_many_attempts: 'Too many attempts. Wait a few minutes and try again.',
  not_configured: 'Admin is not configured yet. Set ADMIN_PASSWORD (the 4-digit code) in the server environment.',
  network: 'Could not reach the server. Check your connection.',
};

/** Pixel padlock. */
const Lock = () => {
  const rows = ['..####..', '.#....#.', '.#....#.', '########', '###..###', '###..###', '########', '########'];
  return (
    <svg className="adm-lock" viewBox="0 0 8 8" shapeRendering="crispEdges" aria-hidden="true">
      {rows.flatMap((r, y) => r.split('').map((c, x) => (c === '#' ? <rect key={`${x}${y}`} x={x} y={y} width="1" height="1" /> : null)))}
    </svg>
  );
};

/**
 * Password gate. The password is verified ONLY on the server (/api/admin-login); the page never contains it.
 * `children` is a render function receiving `lock()` and is mounted only once a valid session token exists.
 */
const AdminGate = ({ children }) => {
  const [state, setState] = useState(() => (sessionStorage.getItem(TOKEN_KEY) ? 'checking' : 'locked')); // checking | locked | ready
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    const token = sessionStorage.getItem(TOKEN_KEY);
    if (!token) return undefined;
    let alive = true;
    fetch('/api/admin-verify', { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => {
        if (!alive) return;
        if (res.ok) setState('ready');
        else { sessionStorage.removeItem(TOKEN_KEY); setState('locked'); }
      })
      .catch(() => alive && setState('locked'));
    return () => { alive = false; };
  }, []);

  const lock = () => { sessionStorage.removeItem(TOKEN_KEY); setPassword(''); setState('locked'); };

  const submit = async (e, value = password) => {
    e?.preventDefault();
    if (busy || value.length !== 4) return;
    setBusy(true); setError('');
    try {
      const res = await fetch('/api/admin-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: value }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.token) {
        sessionStorage.setItem(TOKEN_KEY, data.token);
        setState('ready');
      } else {
        setError(MESSAGES[data.error] || MESSAGES.network);
      }
    } catch {
      setError(MESSAGES.network);
    } finally {
      setBusy(false);
      setPassword('');
    }
  };

  const onCode = (e) => {
    const v = e.target.value.replace(/\D/g, '').slice(0, 4);
    setPassword(v);
    if (error) setError('');
    if (v.length === 4) submit(null, v); // auto-submit on the 4th digit
  };

  if (state === 'checking') return <div className="adm-center"><p className="px">Verifying session…</p></div>;
  if (state === 'ready') return children(lock);

  return (
    <div className="adm-center">
      <form className="adm-card" onSubmit={submit}>
        <Lock />
        <p className="px adm-kicker">RESTRICTED / ADMIN</p>
        <h1 className="adm-title">Enter<br />code</h1>
        <p className="adm-note">Enter the 4-digit admin code to open MediaBridge.</p>
        <label className="adm-field" onClick={() => inputRef.current?.focus()}>
          <span className="px">4-digit code</span>
          <div className="adm-pin" aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className={`adm-cell${i === password.length ? ' is-on' : ''}${i < password.length ? ' is-filled' : ''}`}>{i < password.length ? '●' : ''}</span>
            ))}
          </div>
          <input ref={inputRef} className="adm-pin-input" type="password" inputMode="numeric" pattern="[0-9]*" maxLength={4} value={password} onChange={onCode} autoComplete="one-time-code" autoFocus aria-label="4-digit admin code" required />
        </label>
        {error && <p className="adm-error" role="alert">{error}</p>}
        <Magnetic>
          <button className="btn btn-solid has-arrow" type="submit" disabled={busy} data-cursor="UNLOCK">
            <span>{busy ? 'Checking…' : 'Unlock'}</span><PixelArrow size={16} />
          </button>
        </Magnetic>
        <a href="#/" className="adm-back px"><Logo className="adm-back-logo" />← Back to portfolio</a>
      </form>
    </div>
  );
};

export default AdminGate;
