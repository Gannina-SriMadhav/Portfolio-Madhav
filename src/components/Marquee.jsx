import { Ticker } from '../lib/fx';

const items = ['Python', 'Data Analytics', 'Full-Stack Dev', 'Java', 'Node.js', 'Spring Boot', 'SQL', 'Machine Learning'];

const Marquee = () => (
  <div className="marquee-strip">
    <Ticker items={items} speed={46} sep="✦" className="ticker-xl" />
  </div>
);

export default Marquee;
