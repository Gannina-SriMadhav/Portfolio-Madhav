import { SectionHead } from '../lib/fx';

const items = [
  { sub: 'B.Tech - AI & Data Science', name: 'KL University', place: 'Andhra Pradesh, India', period: 'Jul 2024 - May 2028', score: 9.3, dec: 1, unit: '/ 10 CGPA' },
  { sub: 'Intermediate - Class XII', name: 'Tirumala Junior College', place: 'Andhra Pradesh, India', period: 'Jun 2022 - May 2024', score: 88.4, dec: 1, unit: '% Aggregate' },
];

const Education = () => (
  <section className="section edu" id="education">
    <div className="wrap">
      <SectionHead no="05" label="Education" />
      <div className="edu-grid">
        {items.map((e, i) => (
          <article className={`edu-item edu-${i + 1}`} key={e.name} data-reveal>
            <i className="row-rule" />
            <span className="px">{e.sub}</span>
            <div className="edu-score"><span data-count={e.score} data-dec={e.dec}>{e.score}</span><small>{e.unit}</small></div>
            <h3>{e.name}</h3>
            <p>{e.place}</p>
            <p className="edu-period">{e.period}</p>
          </article>
        ))}
      </div>
    </div>
  </section>
);

export default Education;
