import React from 'react';
import { ConnectionProvider, useConnection } from './context/ConnectionContext';
import { Home } from './pages/Home';
import { Session } from './pages/Session';
import { Transfer } from './pages/Transfer';

const Content: React.FC = () => {
  const { sessionId, peers } = useConnection();
  if (!sessionId) return <Home />;
  if (peers.length === 0) return <Session />;
  return <Transfer />;
};

/** MediaBridge: QR-paired, device-to-device file transfer (WebRTC). */
const MediaBridge: React.FC = () => (
  <ConnectionProvider>
    <Content />
  </ConnectionProvider>
);

export default MediaBridge;
