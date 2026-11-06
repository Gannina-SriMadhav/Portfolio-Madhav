import { useEffect, useRef } from 'react';
import { gsap, useGSAP, MOTION } from '../lib/gsap';

const WORDS = ['GANNINA', 'SRI', 'MADHAV', 'PORTFOLIO', 'AI', 'SRI MADHAV'];

/** TV-static canvas drawn at low resolution and scaled up (cheap, very filmic). */
const Static = ({ canvasRef }) => {
  useEffect(() => {
    const c = canvasRef.current;
    const ctx = c.getContext('2d');
    c.width = 200; c.height = 112;
    const img = ctx.createImageData(c.width, c.height);
    const id = setInterval(() => {
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        const v = Math.random() * 255;
        d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
    }, 55);
    return () => clearInterval(id);
  }, [canvasRef]);
  return null;
};

/**
 * Intro: a white dot ignites in the dark, the name flashes through glitching words over TV static,
 * then the shutters split open and the dot-portrait assembles behind them.
 */
const Loader = ({ onDone }) => {
  const root = useRef(null);
  const noise = useRef(null);

  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add(MOTION, () => {
      document.documentElement.classList.add('is-loading');
      const flash = root.current.querySelector('.ld-flash');
      const count = root.current.querySelector('.ld-count');
      const o = { v: 0 };
      const tl = gsap.timeline({
        onComplete: () => {
          document.documentElement.classList.remove('is-loading');
          root.current.style.display = 'none';
          onDone();
        },
      });

      tl.fromTo('.ld-dot', { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.7, ease: 'expo.out' }, 0.1)
        .to(o, { v: 100, duration: 2.4, ease: 'power2.inOut', onUpdate: () => { count.textContent = String(Math.round(o.v)).padStart(3, '0'); } }, 0.2)
        .to('.ld-bar i', { scaleX: 1, duration: 2.4, ease: 'power2.inOut' }, 0.2)
        .to('.ld-static', { opacity: 0.55, duration: 0.8, ease: 'power1.in' }, 0.9);

      // Glitch-flash through the words.
      WORDS.forEach((w, i) => {
        tl.call(() => {
          flash.textContent = w;
          gsap.fromTo(flash, { x: gsap.utils.random(-30, 30), skewX: gsap.utils.random(-14, 14), opacity: 0.2 }, { x: 0, skewX: 0, opacity: 1, duration: 0.14, ease: 'steps(3)' });
        }, null, 0.8 + i * 0.24);
      });

      tl.to('.ld-dot', { scale: 0, duration: 0.2 }, 0.8)
        .to('.ld-static', { opacity: 0, duration: 0.5 }, 2.35)
        .to('.ld-center', { opacity: 0, y: -30, duration: 0.5, ease: 'power3.in' }, 2.6)
        .to('.ld-top', { yPercent: -100, duration: 1.1, ease: 'expo.inOut' }, 2.9)
        .to('.ld-bottom', { yPercent: 100, duration: 1.1, ease: 'expo.inOut' }, 2.9)
        .to('.ld-hud', { opacity: 0, duration: 0.4 }, 2.9);
      return () => document.documentElement.classList.remove('is-loading');
    });
    mm.add('(prefers-reduced-motion: reduce)', () => {
      root.current.style.display = 'none';
      onDone();
    });
  }, { scope: root });

  return (
    <div className="loader" ref={root} role="status" aria-label="Loading">
      <div className="ld-shutter ld-top" />
      <div className="ld-shutter ld-bottom" />
      <canvas className="ld-static" ref={noise} aria-hidden="true" />
      <Static canvasRef={noise} />
      <div className="ld-center">
        <span className="ld-dot" aria-hidden="true" />
        <div className="ld-flash" aria-hidden="true" />
      </div>
      <div className="ld-hud">
        <span className="ld-count">000</span>
        <span className="ld-bar"><i /></span>
        <span className="ld-pct">LOADING</span>
      </div>
    </div>
  );
};

export default Loader;
