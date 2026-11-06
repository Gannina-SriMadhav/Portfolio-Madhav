import { useEffect, useRef } from 'react';

/**
 * Fixed full-screen dust field: ~70 tiny silver specks drifting upward, a few crimson embers,
 * repelled gently by the cursor. Pauses when the tab is hidden; static single frame if reduced motion.
 */
const Particles = () => {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext('2d');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const mouse = { x: -999, y: -999 };
    let w = 0; let h = 0; let raf = 0; let dots = [];

    const resize = () => {
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(Math.min(90, (w * h) / 22000));
      dots = Array.from({ length: n }, (_, i) => ({
        x: Math.random() * w, y: Math.random() * h,
        r: Math.random() * 1.2 + 0.3, vy: -(Math.random() * 0.25 + 0.05), vx: (Math.random() - 0.5) * 0.08,
        a: Math.random() * 0.45 + 0.1, red: i % 9 === 0,
      }));
    };
    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      for (const d of dots) {
        if (!reduce) {
          const dx = d.x - mouse.x; const dy = d.y - mouse.y; const dist = Math.hypot(dx, dy);
          if (dist < 140) { d.x += (dx / dist) * 1.1; d.y += (dy / dist) * 1.1; }
          d.x += d.vx; d.y += d.vy;
          if (d.y < -4) { d.y = h + 4; d.x = Math.random() * w; }
          if (d.x < -4) d.x = w + 4; if (d.x > w + 4) d.x = -4;
        }
        ctx.fillStyle = d.red ? `rgba(225,6,0,${d.a + 0.25})` : `rgba(220,220,220,${d.a})`;
        ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 6.283); ctx.fill();
      }
    };
    const loop = () => { if (!document.hidden) draw(); raf = requestAnimationFrame(loop); };
    const move = (e) => { mouse.x = e.clientX; mouse.y = e.clientY; };

    resize();
    window.addEventListener('resize', resize);
    if (reduce) draw();
    else { window.addEventListener('pointermove', move, { passive: true }); raf = requestAnimationFrame(loop); }
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', move);
    };
  }, []);

  return <canvas className="particles" ref={ref} aria-hidden="true" />;
};

export default Particles;
