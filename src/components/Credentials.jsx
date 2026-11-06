import { PixelArrow, SectionHead } from '../lib/fx';

const certs = [
  { name: 'AI for Beginners', org: 'HP', date: 'Jun 2025', link: '/hp-cert.pdf' },
  { name: 'Data Analytics Job Simulation', org: 'Deloitte', date: 'Oct 2025', link: '/deloitte-cert.pdf' },
  { name: 'React.js', org: 'Infosys', date: 'Nov 2025', link: '/infosys-cert.pdf' },
  { name: 'Oracle Certified Foundations Associate', org: 'Oracle', date: 'Jun 2026', link: '/oracle-cert.pdf' },
  { name: 'AWS Certified Cloud Practitioner', org: 'AWS', date: 'Jun 2026', link: '/aws-cert.pdf' },
  { name: 'Linux Essentials', org: 'Cisco', date: 'Oct 2025', link: '/cisco-linux-cert.pdf' },
  { name: 'Operating Systems Basics', org: 'Cisco', date: 'Sep 2025', link: '/cisco-os-cert.pdf' },
];

const Credentials = () => (
  <section className="section certs" id="certs">
    <div className="wrap">
      <SectionHead no="06" label="Credentials" title={'VERIFIED\nEXPERTISE.'} />
      <div className="cert-list">
        {certs.map((c, i) => (
          <a className="cert has-arrow" key={c.name} href={c.link} target="_blank" rel="noopener noreferrer" data-reveal data-cursor="OPEN">
            <i className="row-rule" />
            <span className="cert-fill" aria-hidden="true" />
            <span className="px cert-no">{String(i + 1).padStart(2, '0')}</span>
            <span className="cert-name">{c.name}</span>
            <span className="cert-org px">{c.org}</span>
            <span className="cert-date">{c.date}</span>
            <PixelArrow size={18} className="cert-arrow" />
          </a>
        ))}
      </div>
    </div>
  </section>
);

export default Credentials;
