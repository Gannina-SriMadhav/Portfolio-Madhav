import { useRef } from 'react';
import { gsap, useGSAP, MOTION } from '../lib/gsap';
import { PixelArrow, SectionHead, Split } from '../lib/fx';

/* ── Monochrome product art (CSS/SVG), one per project ───────────────────── */

const Chrome = ({ title, children }) => (
  <div className="pv-window">
    <div className="pv-bar"><i /><i /><i /><span>{title}</span></div>
    <div className="pv-body">{children}</div>
  </div>
);

const DashboardArt = () => (
  <Chrome title="healthcare-analytics.twbx">
    <div className="pv-dash">
      <aside>{[78, 52, 66, 40].map((w, i) => <span key={i} style={{ '--w': `${w}%` }} />)}</aside>
      <div className="pv-bars">{[38, 62, 48, 80, 58, 92, 70, 54].map((h, i) => <span key={i} style={{ '--h': `${h}%`, '--i': i }} />)}</div>
      <div className="pv-donut" />
    </div>
  </Chrome>
);

const CareerArt = () => (
  <Chrome title="career-assessment.app">
    <div className="pv-career">
      {['React.js', 'Node.js', 'MongoDB', 'UI / UX', 'Data', 'Cloud'].map((t, i) => (
        <div className="pv-card" key={t} style={{ '--i': i }}><b>{t}</b><span /><span /></div>
      ))}
      <div className="pv-ring" />
    </div>
  </Chrome>
);

const MedicalArt = () => (
  <Chrome title="virtual-consultation.app">
    <div className="pv-medical">
      {['Doctor', 'Patient', 'Pharmacist', 'Admin'].map((r, i) => (
        <div className="pv-role" key={r} style={{ '--i': i }}><i /><b>{r}</b></div>
      ))}
      <svg className="pv-ecg" viewBox="0 0 400 60" preserveAspectRatio="none">
        <path d="M0 32 H110 L125 32 L135 6 L150 54 L162 32 H260 L272 32 L282 14 L292 40 L302 32 H400" />
      </svg>
    </div>
  </Chrome>
);

const AnalyticsArt = () => (
  <Chrome title="analytics_dashboard.py">
    <div className="pv-analytics">
      <svg viewBox="0 0 400 200" preserveAspectRatio="none">
        <path className="pv-line" d="M0 170 C40 150 70 160 100 120 S160 90 200 100 S270 40 310 60 S370 20 400 30" />
        <path className="pv-line pv-line-2" d="M0 185 C50 175 90 178 130 150 S200 140 250 130 S340 110 400 90" />
      </svg>
    </div>
  </Chrome>
);

const ART = { dashboard: DashboardArt, career: CareerArt, medical: MedicalArt, analytics: AnalyticsArt };

/* ── Content (unchanged) ─────────────────────────────────────────────────── */

const projects = [
  {
    num: '01', art: 'dashboard',
    name: 'Interactive Data Analytics Dashboard',
    desc: 'Multi-view Tableau dashboard with dynamic filters, charts, and graphs enabling exploratory trend analysis across complex datasets. Delivered actionable business insights supporting non-technical stakeholders.',
    tags: ['Tableau', 'BI', 'Jan–May 2025'],
  },
  {
    num: '02', art: 'career',
    name: 'Career Assessment Tool',
    desc: 'React.js web app mapping user interests and skills to curated career paths via a rule-based recommendation engine. Clean, accessible UI with personalized output panels for students and early-career seekers.',
    tags: ['React.js', 'Node.js', 'MongoDB', 'Aug–Dec 2025'],
    liveLink: 'https://career-assessment-tool-2.onrender.com/',
    githubLink: 'https://github.com/Gannina-SriMadhav/Career-Assessment-Tool',
  },
  {
    num: '03', art: 'medical',
    name: 'Medical Virtual Consultation Platform',
    desc: 'Full-stack healthcare platform for virtual patient-doctor consultations, appointment management, and digital prescriptions. RBAC for four roles (Doctor, Patient, Pharmacist, Admin) with complete module-level workflows.',
    tags: ['Full-Stack', 'RBAC', 'Dec 2025–Jan 2026'],
    liveLink: 'https://online-virtual-consultation-system.onrender.com/',
    githubLink: 'https://github.com/Gannina-SriMadhav/Online-Virtual-Consultation-System-',
  },
  {
    num: '04', art: 'analytics',
    name: 'Data Analytics Dashboard for Business Insights',
    desc: 'Python-based analytics dashboard using Matplotlib and Seaborn. End-to-end data pipeline including ingestion, cleaning, EDA, and visual reporting, reducing time-to-insight for business stakeholders significantly.',
    tags: ['Python', 'Seaborn', 'Jan–Feb 2026'],
  },
];

const Project = ({ proj }) => {
  const root = useRef(null);
  const Art = ART[proj.art];

  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add(MOTION, () => {
      const st = (extra) => ({ trigger: root.current.querySelector('.proj-preview'), ...extra });
      // Cinematic reveal: frame opens from a letterbox as it enters.
      gsap.fromTo('.proj-preview', { clipPath: 'inset(22% 14% 22% 14%)' }, {
        clipPath: 'inset(0% 0% 0% 0%)', ease: 'none',
        scrollTrigger: st({ start: 'top 92%', end: 'top 35%', scrub: 0.7 }),
      });
      // Image parallax inside the frame.
      gsap.fromTo('.proj-media', { scale: 1.35, yPercent: -8 }, {
        scale: 1, yPercent: 8, ease: 'none',
        scrollTrigger: st({ start: 'top bottom', end: 'bottom top', scrub: 0.8 }),
      });
      gsap.fromTo('.proj-bignum', { xPercent: 15 }, {
        xPercent: -25, ease: 'none',
        scrollTrigger: st({ start: 'top bottom', end: 'bottom top', scrub: 0.8 }),
      });
      // Art animates in once the frame is mostly open.
      gsap.timeline({ scrollTrigger: st({ start: 'top 55%', once: true }) })
        .add(() => root.current.classList.add('is-in'));
    });
    mm.add('(prefers-reduced-motion: reduce)', () => root.current.classList.add('is-in'));
  }, { scope: root });

  const preview = (
    <>
      <div className="proj-media">
        <Art />
        <span className="proj-bignum" aria-hidden="true">{proj.num}</span>
      </div>
      <i className="proj-scan" />
      <span className="proj-open px">{proj.liveLink ? 'OPEN LIVE' : 'CASE'} <PixelArrow size={12} /></span>
    </>
  );

  return (
    <article className="proj" ref={root}>
      <i className="row-rule" data-line />
      <div className="proj-head">
        <span className="px proj-no">{proj.num} / 04</span>
        <Split as="h3" className="proj-name" text={proj.name.toUpperCase()} />
        <div className="proj-tags" data-reveal>
          {proj.tags.map((t) => <span key={t}>{t}</span>)}
        </div>
      </div>

      {proj.liveLink ? (
        <a className="proj-preview has-arrow" href={proj.liveLink} target="_blank" rel="noopener noreferrer" data-cursor="LIVE" aria-label={`${proj.name} live demo`}>
          {preview}
        </a>
      ) : (
        <div className="proj-preview">{preview}</div>
      )}

      <div className="proj-foot">
        <p className="proj-desc" data-reveal>{proj.desc}</p>
        {(proj.liveLink || proj.githubLink) && (
          <div className="proj-links" data-reveal>
            {proj.liveLink && (
              <a href={proj.liveLink} target="_blank" rel="noopener noreferrer" className="link has-arrow" data-cursor="LIVE">
                Live Demo <PixelArrow size={12} />
              </a>
            )}
            {proj.githubLink && (
              <a href={proj.githubLink} target="_blank" rel="noopener noreferrer" className="link has-arrow" data-cursor="CODE">
                GitHub <PixelArrow size={12} />
              </a>
            )}
          </div>
        )}
      </div>
    </article>
  );
};

const Projects = () => (
  <section className="section projects" id="projects">
    <div className="wrap">
      <SectionHead no="04" label="Projects" title={"THINGS I'VE SHIPPED\nFROM SCRATCH."} />
      <div className="proj-list">
        {projects.map((p) => <Project proj={p} key={p.num} />)}
      </div>
    </div>
  </section>
);

export default Projects;
