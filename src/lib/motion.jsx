/* eslint-disable react-refresh/only-export-components */
import { useEffect, useRef, useState } from 'react';
import {
  animate,
  motion,
  useInView,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'framer-motion';

/** Shared easing: a soft, Apple-like deceleration curve. */
export const EASE = [0.16, 1, 0.3, 1];

/** Seconds to wait before the hero choreography starts (loader exit). */
export const INTRO_DELAY = 2.5;

/** True unless the visitor asked the OS for reduced motion. */
export function useMotionOK() {
  return !useReducedMotion();
}

/**
 * True when heavy, pinned (sticky) scroll scenes should run:
 * motion allowed AND a viewport wide enough to host them.
 */
export function usePinnedFx() {
  const ok = useMotionOK();
  const [wide, setWide] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(min-width: 901px)').matches,
  );
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 901px)');
    const onChange = (e) => setWide(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return ok && wide;
}

/** Fade + rise when entering the viewport. Renders a plain element if motion is reduced. */
export function Reveal({ as = 'div', delay = 0, y = 36, className, children, ...rest }) {
  const ok = useMotionOK();
  if (!ok) {
    const Plain = as;
    return (
      <Plain className={className} {...rest}>
        {children}
      </Plain>
    );
  }
  const Tag = motion[as];
  return (
    <Tag
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -12% 0px' }}
      transition={{ duration: 1, delay, ease: EASE }}
      {...rest}
    >
      {children}
    </Tag>
  );
}

/** "Section 02 — Title" label with a hairline. */
export function SectionLabel({ children }) {
  return <div className="sec-label">{children}</div>;
}

/**
 * Masked word-by-word headline reveal.
 * Markup: `\n` = line break, `*word group*` = gradient emphasis.
 */
export function Headline({ text, as = 'h2', className = '', immediate = false, delay = 0 }) {
  const ok = useMotionOK();
  const lines = text.split('\n').map((line) =>
    line
      .split(/(\*[^*]+\*)/)
      .filter(Boolean)
      .flatMap((seg) => {
        const em = seg.startsWith('*');
        return (em ? seg.slice(1, -1) : seg)
          .split(' ')
          .filter(Boolean)
          .map((w) => ({ w, em }));
      }),
  );
  const label = text.replace(/\*/g, '').replace(/\n/g, ' ');

  if (!ok) {
    const Plain = as;
    return (
      <Plain className={className}>
        {lines.map((ws, li) => (
          <span className="hl-line" key={li}>
            {ws.map((o, i) => (
              <span className={o.em ? 'hl-word em' : 'hl-word'} key={i}>
                {o.w}{' '}
              </span>
            ))}
          </span>
        ))}
      </Plain>
    );
  }

  const Tag = motion[as];
  const trigger = immediate
    ? { animate: 'show' }
    : { whileInView: 'show', viewport: { once: true, margin: '0px 0px -15% 0px' } };

  return (
    <Tag
      className={className}
      aria-label={label}
      initial="hidden"
      variants={{ show: { transition: { staggerChildren: 0.07, delayChildren: delay } } }}
      {...trigger}
    >
      {lines.map((ws, li) => (
        <span className="hl-line" key={li} aria-hidden="true">
          {ws.map((o, i) => (
            <span className="hl-mask" key={i}>
              <motion.span
                className={o.em ? 'hl-word em' : 'hl-word'}
                variants={{
                  hidden: { y: '115%', rotate: 4 },
                  show: { y: 0, rotate: 0, transition: { duration: 1.1, ease: EASE } },
                }}
              >
                {o.w}
              </motion.span>
            </span>
          )).reduce((acc, el, i) => (i ? [...acc, ' ', el] : [el]), [])}
        </span>
      ))}
    </Tag>
  );
}

function Word({ progress, range, ok, children }) {
  const opacity = useTransform(progress, range, [0.14, 1]);
  return (
    <>
      <motion.span style={ok ? { opacity } : undefined}>{children}</motion.span>{' '}
    </>
  );
}

/** Words light up one by one as the user scrolls. Pass `progress` to drive it from a pinned scene. */
export function WordReveal({ text, className = '', progress }) {
  const ref = useRef(null);
  const ok = useMotionOK();
  const own = useScroll({ target: ref, offset: ['start 85%', 'end 50%'] });
  const p = progress ?? own.scrollYProgress;
  const words = text.split(' ');
  return (
    <p ref={ref} className={className}>
      {words.map((w, i) => (
        <Word key={i} progress={p} range={[i / words.length, (i + 1) / words.length]} ok={ok}>
          {w}
        </Word>
      ))}
    </p>
  );
}

/** Number that counts up once it scrolls into view. */
export function CountUp({ to, decimals = 0 }) {
  const ref = useRef(null);
  const ok = useMotionOK();
  const inView = useInView(ref, { once: true, margin: '0px 0px -15% 0px' });
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (!ok || !inView) return undefined;
    const controls = animate(0, to, {
      duration: 2,
      ease: EASE,
      onUpdate: (v) => setValue(v),
    });
    return () => controls.stop();
  }, [inView, ok, to]);

  return <span ref={ref}>{(ok ? value : to).toFixed(decimals)}</span>;
}

/** Pointer-driven 3D tilt + glare. Writes CSS variables directly — no React re-renders. */
export function Tilt({ children, className = '', max = 8 }) {
  const ref = useRef(null);
  const ok = useMotionOK();

  const onMove = (e) => {
    if (!ok || e.pointerType === 'touch' || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    const s = ref.current.style;
    s.setProperty('--rx', `${-y * max}deg`);
    s.setProperty('--ry', `${x * max}deg`);
    s.setProperty('--gx', `${(x + 0.5) * 100}%`);
    s.setProperty('--gy', `${(y + 0.5) * 100}%`);
  };
  const onLeave = () => {
    if (!ref.current) return;
    const s = ref.current.style;
    s.setProperty('--rx', '0deg');
    s.setProperty('--ry', '0deg');
  };

  return (
    <div ref={ref} className={`tilt ${className}`} onPointerMove={onMove} onPointerLeave={onLeave}>
      {children}
      <span className="tilt-glare" aria-hidden="true" />
    </div>
  );
}

/** Writes --mx/--my on hover so CSS can paint a cursor-following spotlight. */
export function spotlightHandlers() {
  return {
    onPointerMove: (e) => {
      const el = e.currentTarget;
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${e.clientX - r.left}px`);
      el.style.setProperty('--my', `${e.clientY - r.top}px`);
    },
  };
}

/** Wrapper that pulls its child toward the cursor (magnetic hover). */
export function Magnetic({ children, strength = 0.35 }) {
  const ref = useRef(null);
  const ok = useMotionOK();
  const move = (e) => {
    if (!ok || e.pointerType === 'touch') return;
    const r = ref.current.getBoundingClientRect();
    const x = (e.clientX - (r.left + r.width / 2)) * strength;
    const y = (e.clientY - (r.top + r.height / 2)) * strength;
    ref.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  };
  const leave = () => { if (ref.current) ref.current.style.transform = ''; };
  return (
    <span ref={ref} className="magnetic" onPointerMove={move} onPointerLeave={leave}>
      {children}
    </span>
  );
}

const GLYPHS = '01<>/{}[]#$%&*+=';
/** Text that scrambles into place on hover (decode effect). */
export function Scramble({ text }) {
  const ok = useMotionOK();
  const [out, setOut] = useState(text);
  const raf = useRef(0);
  const run = () => {
    if (!ok) return;
    cancelAnimationFrame(raf.current);
    const start = performance.now();
    const dur = 650;
    const tick = (now) => {
      const p = Math.min(1, (now - start) / dur);
      const fixed = Math.floor(p * text.length);
      setOut(
        text
          .split('')
          .map((c, i) => (i < fixed || c === ' ' ? c : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]))
          .join(''),
      );
      if (p < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  };
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  return <span onPointerEnter={run} aria-label={text}>{out}</span>;
}

/**
 * Card wrapper that JUMPS: springs in with overshoot every time it enters the viewport,
 * and hops up a little as it crosses the screen. className goes on an inner element so
 * CSS hover transforms keep working.
 */
export function Jump({ as = 'div', delay = 0, className, wrapClass = '', children, ...rest }) {
  const ref = useRef(null);
  const ok = useMotionOK();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const hop = useTransform(scrollYProgress, [0, 0.45, 0.55, 1], [0, -26, -26, 0]);
  const Inner = as;
  if (!ok) {
    return (
      <div className={wrapClass}>
        <Inner className={className} {...rest}>{children}</Inner>
      </div>
    );
  }
  return (
    <motion.div ref={ref} className={`jump-hop ${wrapClass}`} style={{ y: hop }}>
      <motion.div
        className="jump-in"
        style={{ height: '100%' }}
        initial={{ opacity: 0.0, y: 110, scale: 0.9, rotate: -2.5 }}
        whileInView={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
        viewport={{ once: false, amount: 0.2 }}
        transition={{ type: 'spring', stiffness: 230, damping: 11, mass: 0.9, delay }}
      >
        <Inner className={className} style={{ height: '100%' }} {...rest}>{children}</Inner>
      </motion.div>
    </motion.div>
  );
}
