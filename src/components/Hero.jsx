import { useRef } from 'react';
import DotPortrait from './DotPortrait';
import { gsap, useGSAP, MOTION, DESKTOP } from '../lib/gsap';
import { Magnetic, PixelArrow } from '../lib/fx';

const Chars = ({ text }) =>
  text.split('').map((c, i) => (
    <span className="ht-char" key={i}>{c === ' ' ? ' ' : c}</span>
  ));

const Hero = ({ ready }) => {
  const root = useRef(null);

  // Hide intro elements immediately (pre-paint); reveal when the loader finishes.
  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add(MOTION, () => {
      gsap.set('.ht-char', { yPercent: 125, rotate: 6 });
      gsap.set('.hp-line', { scaleY: 0 });
      gsap.set('.hero-fade', { opacity: 0, y: 30 });
    });
  }, { scope: root });

  useGSAP(() => {
    if (!ready) return;
    const mm = gsap.matchMedia();
    mm.add(MOTION, () => {
      const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
      tl.to('.hp-line', { scaleY: 1, duration: 1.6, ease: 'expo.inOut' }, 0.2)
        .to('.ht-1 .ht-char', { yPercent: 0, rotate: 0, duration: 1.4, stagger: 0.05 }, 0.5)
        .to('.ht-2 .ht-char', { yPercent: 0, rotate: 0, duration: 1.4, stagger: 0.05 }, 0.8)
        .to('.hero-fade', { opacity: 1, y: 0, duration: 1.2, stagger: 0.1 }, 1.2);
    });
  }, { scope: root, dependencies: [ready] });

  // Scroll-scrubbed parallax + cursor-responsive depth.
  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add(MOTION, () => {
      const st = { trigger: root.current, start: 'top top', end: 'bottom top', scrub: 0.8 };
      gsap.to('.ht-1', { xPercent: -14, scrollTrigger: st, ease: 'none' });
      gsap.to('.ht-2', { xPercent: 10, yPercent: -30, scrollTrigger: st, ease: 'none' });
      gsap.to('.hero-portrait', { yPercent: -12, scale: 1.1, scrollTrigger: st, ease: 'none' });
      gsap.to('.hero-info, .hero-top', { opacity: 0, y: -60, scrollTrigger: { ...st, end: '60% top' }, ease: 'none' });
    });
    mm.add(`${MOTION} and ${DESKTOP} and (pointer: fine)`, () => {
      const layers = [['.dot-portrait', 18], ['.ht-1', -10], ['.ht-2', 16]];
      const setters = layers.map(([sel, d]) => ({
        d,
        x: gsap.quickTo(sel, 'x', { duration: 1.2, ease: 'power3.out' }),
        y: gsap.quickTo(sel, 'y', { duration: 1.2, ease: 'power3.out' }),
      }));
      const move = (e) => {
        const nx = e.clientX / window.innerWidth - 0.5;
        const ny = e.clientY / window.innerHeight - 0.5;
        setters.forEach((s) => { s.x(nx * s.d); s.y(ny * s.d); });
      };
      window.addEventListener('pointermove', move, { passive: true });
      return () => window.removeEventListener('pointermove', move);
    });
  }, { scope: root });

  return (
    <section className="hero" id="hero" ref={root}>
      <div className="hero-top hero-fade">
        <span>PORTFOLIO ’26</span>
        <span>ANDHRA PRADESH, INDIA</span>
        <span className="red">AI &amp; DATA SCIENCE ENGINEER</span>
      </div>

      <h1 className="hero-title" aria-label="Gannina Sri Madhav">
        <span className="ht ht-1" aria-hidden="true"><Chars text="GANNINA" /></span>
        <span className="ht ht-2" aria-hidden="true"><Chars text="SRI MADHAV" /></span>
      </h1>

      <i className="ht-glow" aria-hidden="true" />
      <div className="hero-portrait">
        <DotPortrait ready={ready} />
        <i className="hp-line" />
      </div>

      <div className="hero-info">
        <p className="hero-summary hero-fade">
          B.Tech student in Artificial Intelligence &amp; Data Science at KL University, building
          intelligent, scalable software from the ground up, with a 9.3 GPA and real-world results to
          back it.
        </p>
        <div className="hero-tags hero-fade">
          <span className="is-red">Python</span>
          <span>Data Analytics</span>
          <span>Full-Stack Web Developer</span>
          <span>Java</span>
        </div>
        <div className="hero-actions hero-fade">
          <Magnetic>
            <a href="#/contact" className="btn btn-solid has-arrow" data-cursor="TALK">
              <span>Let's Talk</span><PixelArrow />
            </a>
          </Magnetic>
          <Magnetic>
            <a href="/resume.pdf" target="_blank" rel="noopener noreferrer" className="btn has-arrow" data-cursor="PDF">
              <span>Resume</span><PixelArrow />
            </a>
          </Magnetic>
        </div>
      </div>

      <a href="#about" className="hero-scroll hero-fade" aria-label="Scroll to explore">
        <span className="px">SCROLL</span>
        <i><b /></i>
      </a>
    </section>
  );
};

export default Hero;
