import { useEffect, useRef, useState } from 'react';
import { gsap, ScrollTrigger, useGSAP } from '../lib/gsap';
import Logo from './Logo';
import { LinkedInIcon, LockIcon, MailIcon } from './Icons';

const links = [
  { id: 'about', label: 'About' },
  { id: 'experience', label: 'Work' },
  { id: 'skills', label: 'Skills' },
  { id: 'projects', label: 'Projects' },
  { id: 'education', label: 'Education' },
  { id: 'contact', label: 'Contact', href: '#/contact' },
];

const Header = ({ ready }) => {
  const root = useRef(null);
  const [open, setOpen] = useState(false);

  useGSAP(() => {
    // Red indicator follows the section currently in view.
    // IntersectionObserver is immune to pin-spacer offsets that shift section positions.
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        const mine = root.current.querySelector(`[data-nav="${en.target.id}"]`);
        if (en.isIntersecting) {
          root.current.querySelectorAll('.hd-link').forEach((el) => el.classList.toggle('is-active', el === mine));
        } else {
          mine?.classList.remove('is-active');
        }
      });
    }, { rootMargin: '-45% 0px -54% 0px' });
    links.forEach(({ id }) => { const s = document.getElementById(id); if (s) io.observe(s); });
    ScrollTrigger.create({
      start: 60, end: 'max',
      onUpdate: (self) => root.current.classList.toggle('is-hidden', self.direction === 1 && self.scroll() > 600),
    });
    return () => io.disconnect();
  }, { scope: root });

  useGSAP(() => {
    if (!ready) return;
    gsap.from('.hd-in', { y: -24, opacity: 0, duration: 1, ease: 'expo.out', stagger: 0.08, delay: 0.6 });
  }, { scope: root, dependencies: [ready] });

  // Lock page scroll and allow Esc to close while the mobile menu is open.
  useEffect(() => {
    document.documentElement.classList.toggle('menu-open', open);
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); document.documentElement.classList.remove('menu-open'); };
  }, [open]);

  const go = () => setOpen(false);

  return (
    <header className={`hd${open ? ' is-open' : ''}`} ref={root}>
      <a className="hd-logo hd-in" href="#hero" onClick={go} aria-label="Sri Madhav Gannina — home"><Logo className="hd-m" /><span>MADHAV</span></a>
      <nav className="hd-nav" aria-label="Primary">
        {links.map((l, i) => (
          <a key={l.id} href={l.href || `#${l.id}`} data-nav={l.id} className="hd-link hd-in" onClick={go}>
            <em>{String(i + 1).padStart(2, '0')}</em>{l.label}<b />
          </a>
        ))}
        <a href="#/admin" className="hd-link hd-in hd-link-admin" onClick={go}><em>AD</em>Admin<b /></a>
      </nav>
      <div className="hd-social hd-in">
        <a href="https://www.linkedin.com/in/madhavgannina/" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn" data-cursor="IN"><LinkedInIcon size={16} /></a>
        <a href="mailto:madhav.gannina21@gmail.com" aria-label="Email" data-cursor="MAIL"><MailIcon size={16} /></a>
        <a href="#/admin" className="hd-admin" aria-label="Admin" data-cursor="ADMIN"><LockIcon size={16} /><span className="px">Admin</span></a>
      </div>
      <div className="hd-avail hd-in"><span className="dot" />AVAILABLE FOR OPPORTUNITIES</div>
      <button className="hd-burger hd-in" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span /><span />
      </button>
    </header>
  );
};

export default Header;
