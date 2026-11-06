import { PixelArrow, SectionHead } from '../lib/fx';

const experiences = [
  {
    company: 'RamTech Solutions LLC',
    period: 'Dec 2025 - Feb 2026',
    role: 'Data Analytics Intern',
    cert: '/ramtech-cert.pdf',
    points: [
      'Built an interactive Healthcare Analytics Dashboard in Tableau, visualizing hospital datasets across treatment costs, hospital ratings, and procedure costs, enabling data-driven healthcare performance benchmarking at scale.',
      'Transformed raw, unstructured healthcare CSV data into structured visual insights, uncovering cost patterns across 3+ key metrics and presenting findings directly to stakeholders.',
      'Automated data cleaning and preprocessing workflows in Python, cutting manual effort significantly while ensuring consistent reporting accuracy across all delivery cycles.',
    ],
  },
  {
    company: 'Smart Indian Hackathon',
    period: '2025',
    role: 'Fraud Detection System',
    cert: '/hackathon-cert.pdf',
    points: [
      'Collaborated in a competitive, fast-paced hackathon environment to design and develop a robust Fraud Detection System from scratch.',
      'Engineered data processing pipelines and implemented algorithms to rapidly identify anomalous and potentially fraudulent patterns in datasets.',
      'Showcased the ability to deliver functional, high-impact technical solutions under strict time constraints and pressure.',
    ],
  },
];

const Experience = () => (
  <section className="section exp" id="experience">
    <div className="wrap">
      <SectionHead no="02" label="Experience" title={"WHERE I'VE BUILT\nREAL THINGS THAT MATTER\nWITH EFFICIENCY."} />

      <div className="exp-list">
        {experiences.map((e, i) => (
          <article className="exp-item" key={e.company}>
            <i className="row-rule" data-line />
            <div className="exp-meta" data-reveal>
              <span className="px">{String(i + 1).padStart(2, '0')} / {e.period}</span>
              <h3>{e.company}</h3>
              <p className="exp-role">{e.role}</p>
              <a href={e.cert} target="_blank" rel="noopener noreferrer" className="link has-arrow" data-cursor="PDF">
                View Certificate <PixelArrow size={12} />
              </a>
            </div>
            <ul className="exp-points" data-reveal>
              {e.points.map((p) => <li key={p}>{p}</li>)}
            </ul>
          </article>
        ))}
      </div>
    </div>
  </section>
);

export default Experience;
