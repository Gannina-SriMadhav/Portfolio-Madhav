import { useEffect, useMemo, useRef, useState } from 'react';
import { gsap, useGSAP, MOTION } from '../lib/gsap';
import { Magnetic, PixelArrow, Split } from '../lib/fx';
import Logo from './Logo';
import Globe from './Globe';
import { LinkedInIcon, MailIcon } from './Icons';
import { mailtoFallback, sendMessage } from '../lib/sendMessage';

const EMAIL = 'madhav.gannina21@gmail.com';
const LINKEDIN = 'https://www.linkedin.com/in/madhavgannina/';

/* Hub = Rajahmundry (home base). Every other node is a place I'm open to connect with. */
const CITIES = [
  { id: 'vij', name: 'Vijayawada', tag: 'INDIA', lat: 16.5062, lon: 80.648, tz: 'Asia/Kolkata' },
  { id: 'raj', name: 'Rajahmundry', tag: 'BASE', lat: 17.0005, lon: 81.804, tz: 'Asia/Kolkata' },
  { id: 'hyd', name: 'Hyderabad', tag: 'INDIA', lat: 17.385, lon: 78.4867, tz: 'Asia/Kolkata' },
  { id: 'blr', name: 'Bengaluru', tag: 'INDIA', lat: 12.9716, lon: 77.5946, tz: 'Asia/Kolkata' },
  { id: 'bom', name: 'Mumbai', tag: 'INDIA', lat: 19.076, lon: 72.8777, tz: 'Asia/Kolkata' },
  { id: 'dxb', name: 'Dubai', tag: 'UAE', lat: 25.2048, lon: 55.2708, tz: 'Asia/Dubai' },
  { id: 'lon', name: 'London', tag: 'UK', lat: 51.5072, lon: -0.1276, tz: 'Europe/London' },
  { id: 'nyc', name: 'New York', tag: 'USA', lat: 40.7128, lon: -74.006, tz: 'America/New_York' },
  { id: 'syd', name: 'Sydney', tag: 'AUSTRALIA', lat: -33.8688, lon: 151.2093, tz: 'Australia/Sydney' },
];
const HUB = 'raj';
const IN_INDIA = new Set(['raj', 'vij', 'hyd', 'blr', 'bom']);

const km = (a, b) => {
  const r = Math.PI / 180;
  const d = Math.acos(Math.min(1, Math.sin(a.lat * r) * Math.sin(b.lat * r) + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.cos((b.lon - a.lon) * r)));
  return Math.round(d * 6371);
};

const useClock = () => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(id); }, []);
  return now;
};

const ContactPage = () => {
  const root = useRef(null);
  const [active, setActive] = useState(HUB);
  const [scope, setScope] = useState('india'); // 'india' = regional zoom, 'world' = whole planet
  const pick = (id) => { setActive(id); setScope(IN_INDIA.has(id) ? 'india' : 'world'); };
  const [msg, setMsg] = useState({ name: '', email: '', text: '' });
  const [status, setStatus] = useState('idle'); // idle | sending | sent | error
  const [toast, setToast] = useState(null);
  const toastRef = useRef(null);
  const now = useClock();
  const hub = CITIES.find((c) => c.id === HUB);
  const current = CITIES.find((c) => c.id === active);

  const fmt = useMemo(() => Object.fromEntries(CITIES.map((c) => [c.id, new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: c.tz })])), []);

  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add(MOTION, () => {
      gsap.from('.cp-hd', { y: -30, opacity: 0, duration: 1, ease: 'expo.out' });
      gsap.from('.cp-title .split-char', { yPercent: 115, rotate: 5, duration: 1.2, ease: 'expo.out', stagger: 0.03, delay: 0.15 });
      gsap.from('.cp-fade', { y: 40, opacity: 0, duration: 1.1, ease: 'expo.out', stagger: 0.09, delay: 0.4 });
      gsap.from('.cp-globe-wrap', { scale: 0.85, opacity: 0, duration: 1.6, ease: 'expo.out', delay: 0.2 });
    });
  }, { scope: root });

  const notify = (kind, text, href) => setToast({ kind, text, href, id: Date.now() });

  const send = async (e) => {
    e.preventDefault();
    if (status === 'sending') return;
    setStatus('sending');
    const ok = await sendMessage(msg);
    if (ok) {
      setStatus('sent');
      notify('ok', `Your details were sent to Madhav. He will reply to ${msg.email}.`);
      setMsg({ name: '', email: '', text: '' });
    } else {
      // Keep what the visitor typed and offer a one-click fallback through their own mail app.
      setStatus('error');
      notify('err', 'The message service is not responding. Your text is kept below.', mailtoFallback(msg));
    }
  };

  /* Toast: slide in, auto-dismiss. */
  useEffect(() => {
    if (!toast) return undefined;
    const el = toastRef.current;
    const tl = gsap.timeline();
    tl.fromTo(el, { y: 40, opacity: 0, scale: 0.96 }, { y: 0, opacity: 1, scale: 1, duration: 0.7, ease: 'expo.out' })
      .to(el, { y: 20, opacity: 0, duration: 0.5, ease: 'power3.in' }, toast.href ? '+=14' : '+=5.5')
      .add(() => setToast(null));
    return () => tl.kill();
  }, [toast]);

  return (
    <div className="cp" ref={root}>
      <header className="cp-hd">
        <a href="#/" className="cp-back has-arrow" data-cursor="BACK">
          <Logo className="cp-logo" title="Home" />
          <span className="px">← Back to portfolio</span>
        </a>
        <span className="px cp-status"><i className="dot" /> Open to opportunities</span>
      </header>

      <div className="cp-grid">
        <section className="cp-left">
          <p className="px cp-fade"><span className="red">08</span> / CONNECT</p>
          <Split as="h1" className="cp-title" text={'LET’S\nCONNECT.'} />
          <p className="cp-lead cp-fade">
            Internships, full-time roles, collaborations or just a hello — pick a channel. I answer from Rajahmundry,
            and the globe shows every place I&rsquo;m happy to connect with.
          </p>

          <div className="icon-links cp-fade">
            <Magnetic strength={0.4}>
              <a className="icon-btn" href={`mailto:${EMAIL}`} aria-label="Email Madhav" data-cursor="MAIL"><MailIcon size={30} /></a>
            </Magnetic>
            <Magnetic strength={0.4}>
              <a className="icon-btn" href={LINKEDIN} target="_blank" rel="noopener noreferrer" aria-label="LinkedIn profile" data-cursor="LINKEDIN"><LinkedInIcon size={30} /></a>
            </Magnetic>
          </div>

          <form className="cp-form cp-fade" onSubmit={send}>
            <label><span className="px">Your name</span>
              <input value={msg.name} onChange={(e) => setMsg({ ...msg, name: e.target.value })} placeholder="Name" autoComplete="name" required />
            </label>
            <label><span className="px">Your email</span>
              <input type="email" value={msg.email} onChange={(e) => setMsg({ ...msg, email: e.target.value })} placeholder="you@example.com" autoComplete="email" required />
            </label>
            <label><span className="px">Reason for connecting / details</span>
              <textarea value={msg.text} onChange={(e) => setMsg({ ...msg, text: e.target.value })} placeholder="Tell me what you have in mind…" rows={4} required />
            </label>
            <Magnetic>
              <button className="btn btn-solid has-arrow" type="submit" disabled={status === 'sending'} data-cursor="SEND">
                <span>{status === 'sending' ? 'Sending…' : 'Send info'}</span><PixelArrow size={16} />
              </button>
            </Magnetic>
          </form>
        </section>

        <section className="cp-right">
          <div className="cp-globe-wrap">
            <Globe cities={CITIES} hubId={HUB} activeId={active} zoom={scope === 'india' ? 3.3 : 1} onSelect={pick} />
            <button type="button" className="cp-scope px" onClick={() => setScope(scope === 'india' ? 'world' : 'india')} data-cursor="VIEW">
              {scope === 'india' ? '◎ World view' : '◎ India view'}
            </button>
            <div className="cp-hud">
              <span className="px">{hub.name.toUpperCase()} ⟷ {current.name.toUpperCase()}</span>
              <b>{current.id === HUB ? 'HOME BASE' : `${km(hub, current).toLocaleString()} KM`}</b>
            </div>
          </div>

          <ul className="cp-cities cp-fade">
            {CITIES.map((c) => (
              <li key={c.id}>
                <button className={`cp-city${c.id === active ? ' is-active' : ''}`} onClick={() => pick(c.id)} data-cursor="">
                  <span className="cp-city-name">{c.name}</span>
                  <span className="px cp-city-tag">{c.tag}</span>
                  <span className="cp-city-time">{fmt[c.id].format(now)}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
      {toast && (
        <div className={`cp-toast cp-toast-${toast.kind}`} ref={toastRef} role="status" aria-live="polite">
          <span className="cp-toast-ico">{toast.kind === 'ok' ? '✓' : '!'}</span>
          <div><b className="px">{toast.kind === 'ok' ? 'MESSAGE SENT' : 'NOT SENT'}</b><p>{toast.text}</p>{toast.href && <a className="cp-toast-act" href={toast.href}>Send with my email app →</a>}</div>
          <button type="button" aria-label="Dismiss" onClick={() => setToast(null)}>×</button>
        </div>
      )}
    </div>
  );
};

export default ContactPage;
