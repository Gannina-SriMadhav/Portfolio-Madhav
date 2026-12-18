import React from 'react';
import { ConnectionProvider, useConnection } from './context/ConnectionContext';
import { Home } from './pages/Home';
import { Session } from './pages/Session';
import { Transfer } from './pages/Transfer';
import { Inbox } from './components/Inbox';

const Content: React.FC = () => {
  const { sessionId, peers } = useConnection();
  if (!sessionId) return <Home />;
  if (peers.length === 0) return <Session />;
  return <Transfer />;
};

/** Transfer problems, shown while in a session (the start screen has its own error box). */
const Notice: React.FC = () => {
  const { sessionId, error, setError } = useConnection();
  if (!sessionId || !error) return null;
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pt-4" role="alert">
      <div className="flex items-start justify-between gap-3 rounded-lg border border-brand-500 p-3 text-sm text-slate-200">
        <span>{error}</span>
        <button type="button" onClick={() => setError(null)} className="text-slate-400" aria-label="Dismiss">✕</button>
      </div>
    </div>
  );
};

/** MediaBridge: QR-paired, device-to-device file transfer (WebRTC). */
const MediaBridge: React.FC = () => (
  <ConnectionProvider>
    {/* above the page content so arriving files are seen without scrolling */}
    <Notice />
    <Inbox />
    <Content />
  </ConnectionProvider>
);

export default MediaBridge;
