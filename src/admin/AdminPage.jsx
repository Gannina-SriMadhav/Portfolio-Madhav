import './admin.css';
import Logo from '../components/Logo';
import AdminGate from './AdminGate';
import MediaBridge from './mediabridge/MediaBridge';
import { confirmDiscard } from './mediabridge/utils/unsaved';

/** Admin area: password gate → MediaBridge. Loaded lazily so visitors never download it. */
const AdminPage = () => (
  <AdminGate>
    {(lock) => (
      <div className="adm">
        <header className="adm-bar">
          <a href="#/" onClick={(e) => { if (!confirmDiscard()) e.preventDefault(); }} className="adm-brand" data-cursor="BACK"><Logo className="adm-brand-logo" /><span className="px">← Portfolio</span></a>
          <span className="px adm-where"><i className="dot" /> ADMIN / MEDIABRIDGE</span>
          <button type="button" className="adm-lockbtn px" onClick={() => { if (confirmDiscard()) lock(); }} data-cursor="LOCK">Lock</button>
        </header>
        <div id="mb-root">
          <MediaBridge />
        </div>
      </div>
    )}
  </AdminGate>
);

export default AdminPage;
