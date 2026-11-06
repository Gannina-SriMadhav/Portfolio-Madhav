import { SectionHead, Split } from '../lib/fx';

const LEAD =
  'B.Tech student in Artificial Intelligence & Data Science at KL University, building intelligent, scalable software from the ground up, with a 9.3 GPA and real-world results to back it.';

const stats = [
  { to: 9.3, dec: 1, sup: '/10', label: 'CGPA' },
  { to: 3, dec: 0, sup: '', label: 'Live Projects' },
  { to: 7, dec: 0, sup: '', label: 'Certifications' },
];

const interests = [
  { title: 'AI & Data Science', body: 'Studying Artificial Intelligence & Data Science at KL University while turning raw data into decisions.' },
  { title: 'Full-stack products', body: 'React, Node.js and Spring Boot applications shipped live, from analytics dashboards to healthcare platforms.' },
  { title: 'Data storytelling', body: 'Tableau and Python dashboards that make complex datasets clear for non-technical stakeholders.' },
];

const About = () => (
  <section className="section about" id="about">
    <div className="wrap">
      <SectionHead no="01" label="About" />

      <div className="about-grid">
        <aside className="about-side" data-reveal>
          <span className="px">(PROFILE)</span>
          <p>Rajahmundry,<br />Andhra Pradesh — IN</p>
        </aside>
        <Split as="p" className="about-lead" text={LEAD} split={false} data-scrub-words="" data-split="" />
      </div>

      <div className="stat-row">
        {stats.map((s) => (
          <div className="stat" key={s.label} data-reveal>
            <div className="stat-num">
              <span data-count={s.to} data-dec={s.dec}>{s.to}</span>
              {s.sup && <sup>{s.sup}</sup>}
            </div>
            <div className="stat-lbl">{s.label}</div>
          </div>
        ))}
      </div>

      <ul className="interest-list">
        {interests.map((it, i) => (
          <li className="interest" key={it.title} data-reveal data-cursor="">
            <i className="row-rule" />
            <span className="interest-no px">0{i + 1}</span>
            <h3>{it.title}</h3>
            <p>{it.body}</p>
          </li>
        ))}
      </ul>
    </div>
  </section>
);

export default About;
