import { FileArchive, Tag } from 'lucide-react';
// Written by release.ps1 in the ProjectLauncher folder. Newest first.
import releases from './garudaReleases.json';

export const latestRelease = releases[0];
export const garudaZip = (version) => `/downloads/garuda-launcher-${version}.zip`;

/** '#/admin/releases': every Garuda Launcher version, laid out like a releases page. */
const GarudaReleases = () => (
  <div className="adm-choose rel">
    <h1>Releases</h1>
    <p className="rel-sub">Garuda Launcher for 64-bit Windows 10 and 11</p>

    {releases.map((r, i) => (
      <article key={r.version} className="rel-row">
        <aside className="rel-side">
          <span className="rel-tag"><Tag size={14} /> v{r.version}</span>
          <span>{r.date}</span>
        </aside>

        <div className="rel-box">
          <h2>Garuda Launcher {r.version}{i === 0 && <em>Latest</em>}</h2>
          <h3>{r.title}</h3>
          <ul>{r.changes.map((c) => <li key={c}>{c}</li>)}</ul>

          <details open={i === 0}>
            <summary>Assets</summary>
            <a href={garudaZip(r.version)} download className="rel-asset">
              <FileArchive size={16} />
              <strong>garuda-launcher-{r.version}.zip</strong>
              <span>{Math.round(r.size / 1024)} KB</span>
            </a>
          </details>
        </div>
      </article>
    ))}
  </div>
);

export default GarudaReleases;
