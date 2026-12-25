import './admin.css';
import './pdftool/pdftool.css';
import { Suspense, lazy, useEffect, useState } from 'react';
import { Download, FileStack, Send } from 'lucide-react';
import Logo from '../components/Logo';
import AdminGate from './AdminGate';
import GarudaReleases, { garudaZip, latestRelease } from './GarudaReleases';
import MediaBridge from './mediabridge/MediaBridge';
import { confirmDiscard } from './mediabridge/utils/unsaved';

// The PDF libraries are large, so they load only when the PDF Tool is opened.
const PdfTool = lazy(() => import('./pdftool/PdfTool'));

/** '#/admin' → chooser, '#/admin/media' → MediaBridge, '#/admin/pdf[/tool]' → PDF Tool. */
const readRoute = () => {
  // A MediaBridge invite link (?join=CODE) goes straight to MediaBridge.
  if (new URLSearchParams(window.location.search).has('join') && !window.location.hash.startsWith('#/admin/media')) {
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}#/admin/media`);
  }
  const [, , app = '', tool = ''] = window.location.hash.split('/');
  return { app, tool };
};

const Shell = ({ lock }) => {
  const [route, setRoute] = useState(readRoute);
  const [mediaOpened, setMediaOpened] = useState(route.app === 'media');

  useEffect(() => {
    const onHash = () => {
      if (!window.location.hash.startsWith('#/admin')) return;
      const next = readRoute();
      setRoute(next);
      if (next.app === 'media') setMediaOpened(true);
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const where = { media: 'ADMIN / MEDIABRIDGE', pdf: 'ADMIN / PDF TOOL', releases: 'ADMIN / GARUDA RELEASES' }[route.app] || 'ADMIN';

  return (
    <div className="adm">
      <header className="adm-bar">
        {route.app ? (
          <a href="#/admin" className="adm-brand" data-cursor="BACK"><Logo className="adm-brand-logo" /><span className="px">← Admin home</span></a>
        ) : (
          <a href="#/" onClick={(e) => { if (!confirmDiscard()) e.preventDefault(); }} className="adm-brand" data-cursor="BACK"><Logo className="adm-brand-logo" /><span className="px">← Portfolio</span></a>
        )}
        <span className="px adm-where"><i className="dot" /> {where}</span>
        <button type="button" className="adm-lockbtn px" onClick={() => { if (confirmDiscard()) lock(); }} data-cursor="LOCK">Lock</button>
      </header>

      {!route.app && (
        <div className="adm-choose">
          <h1>Choose a tool</h1>
          <div className="adm-choose-grid">
            <a href="#/admin/media" className="pt-card">
              <Send size={34} />
              <strong>MediaBridge</strong>
              <span>Send photos, videos and files between devices.</span>
            </a>
            <a href="#/admin/pdf" className="pt-card">
              <FileStack size={34} />
              <strong>PDF Tool</strong>
              <span>Merge, split, convert, edit, sign and protect PDFs.</span>
            </a>
            <div className="pt-card rel-card">
              <Download size={34} />
              <strong>Garuda Launcher</strong>
              <span>Windows app that runs your local projects in one click.</span>
              <div className="rel-actions">
                <a href={garudaZip(latestRelease.version)} download>Download {latestRelease.version}</a>
                <a href="#/admin/releases">Releases</a>
              </div>
            </div>
          </div>
        </div>
      )}

      {route.app === 'releases' && <GarudaReleases />}

      {/* Once opened, MediaBridge stays mounted so its session and received files survive switching tools. */}
      {mediaOpened && (
        <div id="mb-root" style={{ display: route.app === 'media' ? undefined : 'none' }}>
          <MediaBridge />
        </div>
      )}

      {route.app === 'pdf' && (
        <Suspense fallback={<p className="px adm-choose">Loading tools…</p>}>
          <PdfTool toolId={route.tool} />
        </Suspense>
      )}
    </div>
  );
};

/** Admin area: code gate → tool chooser. Loaded lazily so visitors never download it. */
const AdminPage = () => <AdminGate>{(lock) => <Shell lock={lock} />}</AdminGate>;

export default AdminPage;
