import { gsap, ScrollTrigger, useGSAP, MOTION } from '../lib/gsap';

/**
 * Global, declarative scroll animations driven by data attributes:
 *  [data-split]        staggered char rise
 *  [data-reveal]       fade/slide up (batched)
 *  [data-line]         thin rule draws in
 *  [data-scrub-words]  words light up with scroll
 *  [data-count]        number counts up (data-count="9.3" data-dec="1")
 */
const Animations = () => {
  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add(MOTION, () => {
      gsap.utils.toArray('[data-split]:not([data-scrub-words])').forEach((el) => {
        gsap.from(el.querySelectorAll('.split-char'), {
          yPercent: 115, rotate: 5, opacity: 0, duration: 1.1, ease: 'expo.out', stagger: 0.025,
          scrollTrigger: { trigger: el, start: 'top 88%', once: true },
          onComplete: () => el.classList.add('is-done'),
        });
      });

      gsap.set('[data-reveal]', { opacity: 0 });
      ScrollTrigger.batch('[data-reveal]', {
        start: 'top 90%', once: true,
        onEnter: (els) => gsap.fromTo(els, { y: 50, opacity: 0 }, { y: 0, opacity: 1, duration: 1.1, ease: 'expo.out', stagger: 0.1 }),
      });

      gsap.utils.toArray('[data-line]').forEach((el) => {
        gsap.fromTo(el, { scaleX: 0 }, { scaleX: 1, duration: 1.6, ease: 'expo.inOut', transformOrigin: 'left center', scrollTrigger: { trigger: el, start: 'top 92%', once: true } });
      });

      gsap.utils.toArray('[data-scrub-words]').forEach((el) => {
        gsap.fromTo(el.querySelectorAll('.split-word'), { opacity: 0.12 }, {
          opacity: 1, stagger: 0.1, ease: 'none',
          scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 45%', scrub: 0.6 },
        });
      });

      gsap.utils.toArray('[data-count]').forEach((el) => {
        const to = parseFloat(el.dataset.count);
        const dec = parseInt(el.dataset.dec || '0', 10);
        const o = { v: 0 };
        el.textContent = (0).toFixed(dec);
        gsap.to(o, {
          v: to, duration: 2.2, ease: 'expo.out',
          onUpdate: () => { el.textContent = o.v.toFixed(dec); },
          scrollTrigger: { trigger: el, start: 'top 90%', once: true },
        });
      });
    });

    // Reduced motion: show final values immediately.
    mm.add('(prefers-reduced-motion: reduce)', () => {
      document.querySelectorAll('[data-split]').forEach((el) => el.classList.add('is-done'));
      gsap.utils.toArray('[data-count]').forEach((el) => {
        el.textContent = parseFloat(el.dataset.count).toFixed(parseInt(el.dataset.dec || '0', 10));
      });
    });

    const refresh = () => ScrollTrigger.refresh();
    document.fonts?.ready.then(refresh);
    window.addEventListener('load', refresh);
    return () => window.removeEventListener('load', refresh);
  });
  return null;
};

export default Animations;
