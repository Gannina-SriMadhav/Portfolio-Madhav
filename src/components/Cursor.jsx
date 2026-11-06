import { useRef } from 'react';
import { gsap, useGSAP } from '../lib/gsap';
import Logo from './Logo';

/**
 * Cursor = the pixel "M" mark.
 *  - follows the pointer, tilts with its velocity, floats when idle,
 *  - grows + glitches over interactive elements (and shows a label from `data-cursor` in the trailing ring),
 *  - squashes on press.
 */
const Cursor = () => {
  const root = useRef(null);
  const mark = useRef(null);
  const tilt = useRef(null);
  const ring = useRef(null);
  const label = useRef(null);

  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add('(pointer: fine)', () => {
      const mx = gsap.quickTo(mark.current, 'x', { duration: 0.12, ease: 'power3.out' });
      const my = gsap.quickTo(mark.current, 'y', { duration: 0.12, ease: 'power3.out' });
      const rx = gsap.quickTo(ring.current, 'x', { duration: 0.55, ease: 'power3.out' });
      const ry = gsap.quickTo(ring.current, 'y', { duration: 0.55, ease: 'power3.out' });
      const rot = gsap.quickTo(tilt.current, 'rotation', { duration: 0.45, ease: 'power3.out' });
      let lastX = 0; let settle;

      const move = (e) => {
        mx(e.clientX); my(e.clientY); rx(e.clientX); ry(e.clientY);
        rot(gsap.utils.clamp(-28, 28, (e.clientX - lastX) * 1.4));
        lastX = e.clientX;
        clearTimeout(settle);
        settle = setTimeout(() => rot(0), 90);
      };
      const hoverOn = (text) => {
        label.current.textContent = text;
        gsap.to(mark.current, { scale: 1.55, duration: 0.35, ease: 'back.out(2)' });
        gsap.to(ring.current, { scale: text ? 2.6 : 1.7, backgroundColor: text ? 'rgba(225,6,0,.95)' : 'rgba(225,6,0,0)', duration: 0.4, ease: 'power3.out' });
        gsap.to(label.current, { opacity: text ? 1 : 0, duration: 0.3 });
        // quick glitch jitter on the mark
        gsap.fromTo(tilt.current, { x: -2 }, { x: 0, duration: 0.25, ease: 'elastic.out(3, 0.3)' });
      };
      const hoverOff = () => {
        gsap.to(mark.current, { scale: 1, duration: 0.35, ease: 'power3.out' });
        gsap.to(ring.current, { scale: 1, backgroundColor: 'rgba(225,6,0,0)', duration: 0.4, ease: 'power3.out' });
        gsap.to(label.current, { opacity: 0, duration: 0.2 });
      };
      const over = (e) => {
        const t = e.target.closest?.('a, button, [data-cursor], input, textarea');
        if (t) hoverOn(t.dataset?.cursor || '');
      };
      const out = (e) => { if (e.target.closest?.('a, button, [data-cursor], input, textarea')) hoverOff(); };
      const down = () => gsap.to(tilt.current, { scale: 0.7, duration: 0.15 });
      const up = () => gsap.to(tilt.current, { scale: 1, duration: 0.5, ease: 'elastic.out(1.4, 0.4)' });

      window.addEventListener('pointermove', move, { passive: true });
      document.addEventListener('pointerover', over);
      document.addEventListener('pointerout', out);
      window.addEventListener('pointerdown', down);
      window.addEventListener('pointerup', up);
      gsap.set(root.current, { autoAlpha: 1 });
      return () => {
        clearTimeout(settle);
        window.removeEventListener('pointermove', move);
        document.removeEventListener('pointerover', over);
        document.removeEventListener('pointerout', out);
        window.removeEventListener('pointerdown', down);
        window.removeEventListener('pointerup', up);
        gsap.set(root.current, { autoAlpha: 0 });
      };
    });
  }, { scope: root });

  return (
    <div className="cursor" ref={root} aria-hidden="true">
      <div className="cursor-ring" ref={ring}><span ref={label} /></div>
      <div className="cursor-logo" ref={mark}>
        <div className="cursor-logo-tilt" ref={tilt}>
          <Logo className="cursor-m" />
        </div>
      </div>
    </div>
  );
};

export default Cursor;
