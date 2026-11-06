import { useRef } from 'react';
import { gsap, useGSAP, MOTION } from '../lib/gsap';
import { Magnetic, PixelArrow, SectionHead, Split } from '../lib/fx';
import { LinkedInIcon, MailIcon } from './Icons';

const EMAIL = 'madhav.gannina21@gmail.com';

/** Each character rolls to a red twin on hover. */
const Roll = ({ text }) => (
  <span className="roll" aria-label={text}>
    {text.split('').map((c, i) => (
      <span className="roll-c" key={i} style={{ '--i': i }} aria-hidden="true">
        <span>{c}</span><span>{c}</span>
      </span>
    ))}
  </span>
);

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
          <p>A globe of places I can connect from — Vijayawada and beyond.</p>
        </div>

        <div className="contact-links">
          <a className="clink has-arrow" href={`mailto:${EMAIL}`} data-reveal data-cursor="MAIL">
            <i className="row-rule" />
            <span className="clink-ico"><MailIcon size={30} /><span className="px">EMAIL</span></span>
            <span className="clink-val"><Roll text={EMAIL} /></span>
            <PixelArrow size={22} />
          </a>
          <a className="clink has-arrow" href="https://www.linkedin.com/in/madhavgannina/" target="_blank" rel="noopener noreferrer" data-reveal data-cursor="OPEN">
            <i className="row-rule" />
            <span className="clink-ico"><LinkedInIcon size={30} /><span className="px">LINKEDIN</span></span>
            <span className="clink-val"><Roll text="linkedin.com/in/madhavgannina" /></span>
            <PixelArrow size={22} />
          </a>
          <i className="row-rule row-end" />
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
