import { SectionHead, Ticker } from '../lib/fx';

const categories = [
  { label: 'Languages', items: ['Python 3', 'Java', 'JavaScript', 'SQL'] },
  { label: 'Web Development', items: ['React.js', 'Node.js', 'Spring Boot', 'HTML5 / CSS3'] },
  { label: 'Data Science', items: ['Data Analysis', 'EDA', 'Pandas / NumPy', 'Visualization'] },
  { label: 'Tools', items: ['Tableau', 'Git / GitHub', 'VS Code', 'Render / PyCharm'] },
  { label: 'Concepts', items: ['Full-Stack Web Developer', 'REST APIs', 'RBAC', 'Agile / OOP'] },
];

const Skills = () => (
  <section className="section skills" id="skills">
    <div className="wrap">
      <SectionHead no="03" label="Capability" title={"THE FULL STACK\nOF WHAT I BRING."} />
    </div>
    <div className="skill-rows">
      {categories.map((c, i) => (
        <div className="skill-row" key={c.label} data-reveal>
          <i className="row-rule" />
          <span className="skill-cat px">{String(i + 1).padStart(2, '0')} {c.label}</span>
          <Ticker items={c.items} reverse={i % 2 === 1} speed={26 + i * 4} className="ticker-md" />
        </div>
      ))}
    </div>
  </section>
);

export default Skills;
