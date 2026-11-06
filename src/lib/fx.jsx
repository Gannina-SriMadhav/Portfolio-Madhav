import { useRef } from 'react';
import { gsap, ScrollTrigger, useGSAP, MOTION } from './gsap';

/** Splits text into word > char spans for staggered reveals. `data-split` is picked up by <Animations/>. */
export function Split({ text, as: Tag = 'span', className = '', split = true, ...rest }) {
  const lines = text.split('\n');
  return (
    <Tag className={`split ${className}`} data-split={split ? '' : undefined} aria-label={text.replace(/\n/g, ' ')} {...rest}>
      {lines.map((line, li) => (
        <span className="split-line" key={li} aria-hidden="true">
          {line.split(' ').map((word, wi) => (
            <span className="split-word" key={wi}>
              {word.split('').map((c, ci) => (
                <span className="split-char" key={ci}>{c}</span>
              ))}
              {' '}
            </span>
          ))}
        </span>
      ))}
    </Tag>
  );
}

/** Pixel-art arrow (SVG rects). Moves on hover of any `.has-arrow` ancestor via CSS. */
export function PixelArrow({ size = 16, className = '' }) {
  // Up-right arrow on an 8×8 pixel grid
  const px = [[2,0],[3,0],[4,0],[5,0],[6,0],[7,0],[7,1],[7,2],[7,3],[7,4],[6,2],[5,3],[4,4],[3,5],[2,6],[1,7],[6,1],[5,2],[4,3],[3,4],[2,5]];
  return (
    <svg className={`pixel-arrow ${className}`} width={size} height={size} viewBox="0 0 8 8" shapeRendering="crispEdges" aria-hidden="true">
      {px.map(([x, y], i) => <rect key={i} x={x} y={y} width="1" height="1" fill="currentColor" />)}
    </svg>
  );
}

/** Pulls its child toward the cursor. */
export function Magnetic({ children, strength = 0.35 }) {
  const ref = useRef(null);
  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add(`${MOTION} and (pointer: fine)`, () => {
      const el = ref.current;
      const xTo = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'elastic.out(1, 0.5)' });
      const yTo = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'elastic.out(1, 0.5)' });
      const move = (e) => {
        const r = el.getBoundingClientRect();
        xTo((e.clientX - (r.left + r.width / 2)) * strength);
        yTo((e.clientY - (r.top + r.height / 2)) * strength);
      };
      const leave = () => { xTo(0); yTo(0); };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerleave', leave);
      return () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); };
    });
  }, { scope: ref });
  return <span className="magnetic" ref={ref}>{children}</span>;
}

/* One shared scroll-velocity listener drives every ticker (instead of one per ticker). */
const tickers = new Set();
const boost = { k: 0 };
let velocityST = null;
const applyBoost = () => tickers.forEach((t) => t.timeScale(1 + boost.k));
const ensureVelocity = () => {
  if (velocityST) return;
  velocityST = ScrollTrigger.create({
    onUpdate: (self) => {
      boost.k = Math.min(Math.abs(self.getVelocity()) / 280, 7);
      applyBoost();
      gsap.to(boost, { k: 0, duration: 1.4, ease: 'power2.out', overwrite: true, onUpdate: applyBoost });
    },
  });
};

/** Infinite horizontal ticker that accelerates with scroll velocity. */
export function Ticker({ items, reverse = false, speed = 40, sep = '+', className = '' }) {
  const wrap = useRef(null);
  const track = useRef(null);
  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add(MOTION, () => {
      const t = gsap.fromTo(track.current, { xPercent: reverse ? -50 : 0 }, { xPercent: reverse ? 0 : -50, duration: speed, ease: 'none', repeat: -1 });
      tickers.add(t);
      ensureVelocity();
      return () => tickers.delete(t);
    });
  }, { scope: wrap });
  const row = (hidden) => (
    <div className="ticker-row" aria-hidden={hidden || undefined}>
      {items.map((it) => (
        <span className="ticker-item" key={it}>{it}<i>{sep}</i></span>
      ))}
    </div>
  );
  return (
    <div className={`ticker ${className}`} ref={wrap}>
      <div className="ticker-track" ref={track}>{row(false)}{row(true)}</div>
    </div>
  );
}

export function SectionHead({ no, label, title, className = '' }) {
  return (
    <header className={`sec-head ${className}`}>
      <div className="sec-meta" data-reveal>
        <span className="sec-no">{no}</span>
        <span className="sec-label">{label}</span>
      </div>
      <i className="sec-rule" data-line />
      {title && <Split as="h2" className="sec-title" text={title} />}
    </header>
  );
}
