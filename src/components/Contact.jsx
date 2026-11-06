import { useRef } from 'react';
import { gsap, useGSAP, MOTION } from '../lib/gsap';
import { Magnetic, PixelArrow, SectionHead, Split } from '../lib/fx';
import { LinkedInIcon, MailIcon } from './Icons';

const EMAIL = 'madhav.gannina21@gmail.com';

const Contact = () => {
  const root = useRef(null);

  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add(MOTION, () => {
      gsap.fromTo('.contact-big .split-line:nth-child(2)', { xPercent: -6 }, {
        xPercent: 6, ease: 'none',
        scrollTrigger: { trigger: root.current, start: 'top bottom', end: 'bottom bottom', scrub: 0.8 },
      });
    });
  }, { scope: root });

  return (
    <section className="section contact" id="contact" ref={root}>
      <div className="wrap">
        <SectionHead no="08" label="Contact" />

        <Split as="h2" className="contact-big" text={"LET'S\nBUILD SOMETHING\nGREAT."} />

        <div className="contact-cta" data-reveal>
          <Magnetic strength={0.5}>
            <a href="#/contact" className="btn btn-solid btn-xl has-arrow" data-cursor="CONNECT">
              <span>Open the connect page</span><PixelArrow size={18} />
            </a>
          </Magnetic>
          <div className="icon-links icon-links-lg">
            <Magnetic strength={0.4}>
              <a className="icon-btn" href={`mailto:${EMAIL}`} aria-label="Email Madhav" data-cursor="MAIL"><MailIcon size={34} /></a>
            </Magnetic>
            <Magnetic strength={0.4}>
              <a className="icon-btn" href="https://www.linkedin.com/in/madhavgannina/" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn profile" data-cursor="LINKEDIN"><LinkedInIcon size={34} /></a>
            </Magnetic>
          </div>
        </div>

        <footer className="foot">
          <span>© 2026 Sri Madhav Gannina | Rajahmundry, Andhra Pradesh, India</span>
          <span className="red">Open to internships &amp; full-time roles</span>
        </footer>
      </div>
    </section>
  );
};

export default Contact;
