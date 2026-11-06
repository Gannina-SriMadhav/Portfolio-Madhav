import { useRef } from 'react';
import { gsap, useGSAP, ScrollTrigger, MOTION, DESKTOP } from '../lib/gsap';
import { SectionHead } from '../lib/fx';

const activities = [
  { icon: '🎪', title: 'Samyak Fest - Stage Director', body: "Coordinated protocol, guest management, and real-time stage execution for 1,000+ attendees at KL University's Techno-Management Fest." },
  { icon: '🎯', title: 'Event Lead - Tech & Non-Tech', body: 'Led planning and volunteer coordination for both technical and non-technical events at Samyak Fest, driving end-to-end execution across all divisions.' },
  { icon: '🌾', title: 'Social Internship - Agriculture', body: 'Conducted farmer interactions and studied sustainable farming practices to understand real-world community infrastructure needs on the ground.' },
  { icon: '🎮', title: 'Gaming Club & CodeChef', body: 'Active in e-sports and competitive programming on CodeChef, continuously sharpening algorithms and data structures under live contest pressure.' },
];

const Activities = () => {
  const root = useRef(null);
  const track = useRef(null);

  useGSAP(() => {
    const mm = gsap.matchMedia();
    // Desktop: pin the section and translate the track horizontally with scroll.
    mm.add(`${MOTION} and ${DESKTOP}`, () => {
      const dist = () => track.current.scrollWidth - window.innerWidth + window.innerWidth * 0.1;
      gsap.to(track.current, {
        x: () => -dist(), ease: 'none',
        scrollTrigger: {
          trigger: root.current.querySelector('.act-pin'), pin: true, scrub: 0.8, start: 'top top',
          end: () => `+=${dist() * 2.4}`, invalidateOnRefresh: true, anticipatePin: 1,
          onUpdate: (self) => gsap.set('.act-bar i', { scaleX: self.progress }),
        },
      });
      gsap.fromTo('.act-card', { yPercent: 12, rotate: 2 }, {
        yPercent: 0, rotate: 0, stagger: 0.12, ease: 'none',
        scrollTrigger: { trigger: root.current.querySelector('.act-pin'), start: 'top 80%', end: 'top 20%', scrub: 0.6 },
      });
    });
    return () => ScrollTrigger.refresh();
  }, { scope: root });

  return (
    <section className="section acts" id="activities" ref={root}>
      <div className="act-pin">
        <div className="wrap">
          <SectionHead no="07" label="Beyond Code" title={'I LEAD, ORGANIZE,\nAND COMPETE.'} />
        </div>
        <div className="act-viewport">
          <div className="act-track" ref={track}>
            {activities.map((a, i) => (
              <article className="act-card" key={a.title} data-cursor="DRAG">
                <span className="px act-no">{String(i + 1).padStart(2, '0')}</span>
                <span className="act-icon" aria-hidden="true">{a.icon}</span>
                <h3>{a.title}</h3>
                <p>{a.body}</p>
              </article>
            ))}
          </div>
        </div>
        <div className="act-bar" aria-hidden="true"><i /></div>
      </div>
    </section>
  );
};

export default Activities;
