import { useRef } from 'react';
import { gsap, useGSAP } from '../lib/gsap';

/** Crimson dot + trailing ring. Grows over interactive elements and shows a label from `data-cursor`. */
const Cursor = () => {
  const root = useRef(null);
  const dot = useRef(null);
  const ring = useRef(null);
  const label = useRef(null);

  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add('(pointer: fine)', () => {
      const dx = gsap.quickTo(dot.current, 'x', { duration: 0.08, ease: 'none' });
      const dy = gsap.quickTo(dot.current, 'y', { duration: 0.08, ease: 'none' });
      const rx = gsap.quickTo(ring.current, 'x', { duration: 0.55, ease: 'power3.out' });
      const ry = gsap.quickTo(ring.current, 'y', { duration: 0.55, ease: 'power3.out' });

      const move = (e) => { dx(e.clientX); dy(e.clientY); rx(e.clientX); ry(e.clientY); };
      const over = (e) => {
        const t = e.target.closest?.('a, button, [data-cursor]');
        if (!t) return;
        const text = t.dataset?.cursor || '';
        label.current.textContent = text;
        gsap.to(ring.current, { scale: text ? 2.6 : 1.7, backgroundColor: text ? 'rgba(225,6,0,.95)' : 'rgba(225,6,0,0)', duration: 0.4, ease: 'power3.out' });
        gsap.to(dot.current, { scale: text ? 0 : 0.5, duration: 0.3 });
        gsap.to(label.current, { opacity: text ? 1 : 0, duration: 0.3 });
      };
      const out = (e) => {
        if (!e.target.closest?.('a, button, [data-cursor]')) return;
        gsap.to(ring.current, { scale: 1, backgroundColor: 'rgba(225,6,0,0)', duration: 0.4, ease: 'power3.out' });
        gsap.to(dot.current, { scale: 1, duration: 0.3 });
        gsap.to(label.current, { opacity: 0, duration: 0.2 });
      };
      window.addEventListener('pointermove', move, { passive: true });
      document.addEventListener('pointerover', over);
      document.addEventListener('pointerout', out);
      gsap.set(root.current, { autoAlpha: 1 });
      return () => {
        window.removeEventListener('pointermove', move);
        document.removeEventListener('pointerover', over);
        document.removeEventListener('pointerout', out);
        gsap.set(root.current, { autoAlpha: 0 });
      };
    });
  }, { scope: root });

  return (
    <div className="cursor" ref={root} aria-hidden="true">
      <div className="cursor-ring" ref={ring}><span ref={label} /></div>
      <div className="cursor-dot" ref={dot} />
    </div>
  );
};

export default Cursor;
