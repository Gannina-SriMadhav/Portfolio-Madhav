import React, { useState, useEffect, useRef } from 'react';
import { useConnection } from '../context/ConnectionContext';
import { QRScanner } from '../components/QRScanner';
import { Zap, Camera, KeyRound, MonitorSmartphone, Share2, ShieldCheck, AlertCircle } from 'lucide-react';

export const Home: React.FC = () => {
  const { socket, createSession, joinSession, error, setError } = useConnection();
  const [showJoinInput, setShowJoinInput] = useState(false);
  const [showScanner, setShowScanner] = useState(false);
  const [joinCodeInput, setJoinCodeInput] = useState('');

  // Invite link (?join=CODE): remember the code, then join as soon as the signaling client exists.
  const pendingJoin = useRef<string | null>(new URLSearchParams(window.location.search).get('join'));
  useEffect(() => {
    if (!socket || !pendingJoin.current) return;
    const code = pendingJoin.current;
    pendingJoin.current = null;
    // consume the invite so reloads / "back to portfolio" don't re-trigger the admin route
    window.history.replaceState(null, '', window.location.pathname + window.location.hash);
    joinSession(code);
  }, [socket]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (joinCodeInput.trim().length === 6) {
      joinSession(joinCodeInput);
    } else {
      setError('Session code must be exactly 6 characters.');
    }
  };

  const handleScanSuccess = (decodedText: string) => {
    setShowScanner(false);
    try {
      // Expect URL like http://localhost:5173/?join=MB-A8C3
      const url = new URL(decodedText);
      const code = url.searchParams.get('join');
      if (code) {
        joinSession(code);
      } else {
        setError('Invalid QR code format. Could not find join session code.');
      }
    } catch (e) {
      // Fallback: Check if decodedText is just the code
      if (decodedText.trim().length === 6) {
        joinSession(decodedText);
      } else {
        setError('Invalid QR code. Please scan the MediaBridge session QR code.');
      }
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 relative overflow-hidden bg-[#050505]">
      {/* Background glow effects */}
      <div className="absolute top-1/4 left-1/4 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-brand-500/10 rounded-full blur-[100px] pointer-events-none pulse-glow" />
      <div className="absolute bottom-1/4 right-1/4 translate-x-1/2 translate-y-1/2 w-[350px] h-[350px] bg-indigo-500/10 rounded-full blur-[100px] pointer-events-none pulse-glow" style={{ animationDelay: '-3s' }} />

      {/* Main Content Area */}
      <div className="w-full max-w-lg z-10 space-y-8 animate-fade-in">
        
        {/* Header Hero Section */}
        <div className="text-center space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-slate-900/80 border border-slate-800 rounded-full text-brand-400 text-xs font-semibold">
            <Zap size={13} className="fill-brand-400" />
            <span>P2P Encrypted File Sharing</span>
          </div>
          
          <h1 className="text-5xl md:text-6xl font-extrabold tracking-tight">
            Media<span className="gradient-text">Bridge</span>
          </h1>
          <p className="text-slate-400 text-base md:text-lg max-w-sm mx-auto leading-relaxed">
            Transfer photos, videos, and files instantly between devices directly through your browser.
          </p>
        </div>

        {/* Global Error Alerts */}
        {error && (
          <div className="bg-red-950/40 border border-red-800/80 p-4 rounded-xl flex items-start gap-3 text-red-300 text-sm animate-slide-up">
            <AlertCircle className="shrink-0 mt-0.5" size={16} />
            <div className="flex-1">
              <p className="font-semibold">Connection Error</p>
              <p className="text-xs text-red-400/90">{error}</p>
            </div>
            <button onClick={() => setError(null)} className="text-xs text-red-400 hover:text-red-300 font-bold px-1.5 py-0.5 rounded hover:bg-red-500/10">Dismiss</button>
          </div>
        )}

        {/* Central Operations Panel */}
        <div className="glass-panel rounded-3xl p-6 md:p-8 shadow-2xl space-y-6">
          {!showJoinInput ? (
            <div className="grid grid-cols-1 gap-4">
              <button
                onClick={createSession}
                className="w-full py-4 px-6 gradient-btn rounded-2xl flex items-center justify-center gap-3 font-semibold text-lg"
              >
                <Share2 size={20} />
                <span>Create Session</span>
              </button>
              
              <button
                onClick={() => {
                  setShowJoinInput(true);
                  setError(null);
                }}
                className="w-full py-4 px-6 secondary-btn rounded-2xl flex items-center justify-center gap-3 font-semibold text-lg"
              >
                <MonitorSmartphone size={20} />
                <span>Join Session</span>
              </button>
            </div>
          ) : (
            <div className="space-y-6 animate-slide-up">
              <h3 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                <KeyRound size={18} className="text-brand-400" />
                <span>Enter Session Code</span>
              </h3>

              <form onSubmit={handleManualSubmit} className="space-y-4">
                <div className="flex flex-col gap-3">
                  <input
                    type="text"
                    maxLength={6}
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                    placeholder="6-LETTER CODE"
                    autoCapitalize="characters"
                    autoComplete="off"
                    className="w-full min-w-0 bg-slate-950 border border-slate-800 rounded-xl py-3 px-4 text-center font-mono font-bold text-xl text-brand-300 placeholder:text-slate-700 uppercase tracking-widest outline-none focus:border-brand-500"
                  />
                  <button
                    type="submit"
                    disabled={joinCodeInput.trim().length !== 6}
                    className="w-full py-4 px-5 gradient-btn rounded-xl text-base font-semibold disabled:opacity-50"
                  >
                    Join session
                  </button>
                </div>
              </form>

              {/* QR scanner trigger */}
              <div className="relative flex py-2 items-center">
                <div className="flex-grow border-t border-slate-800" />
                <span className="flex-shrink mx-4 text-slate-500 text-xs font-semibold uppercase">Or</span>
                <div className="flex-grow border-t border-slate-800" />
              </div>

              <button
                onClick={() => {
                  setShowScanner(true);
                  setError(null);
                }}
                className="w-full py-3 px-4 secondary-btn rounded-xl flex items-center justify-center gap-2 text-sm font-semibold"
              >
                <Camera size={16} />
                <span>Scan QR Code</span>
              </button>

              <button
                onClick={() => {
                  setShowJoinInput(false);
                  setJoinCodeInput('');
                }}
                className="w-full text-center text-xs text-slate-500 hover:text-slate-400 font-semibold"
              >
                Back to Home
              </button>
            </div>
          )}
        </div>

        {/* Feature Highlights Footer */}
        <div className="grid grid-cols-3 gap-4 text-center">
          <div className="space-y-1 p-2">
            <div className="w-8 h-8 rounded-full bg-brand-500/10 text-brand-400 flex items-center justify-center mx-auto mb-2">
              <ShieldCheck size={16} />
            </div>
            <h4 className="text-xs font-bold text-slate-200">100% P2P</h4>
            <p className="text-[10px] text-slate-500 leading-normal">Direct browser sharing. No server data files.</p>
          </div>
          
          <div className="space-y-1 p-2">
            <div className="w-8 h-8 rounded-full bg-indigo-500/10 text-indigo-400 flex items-center justify-center mx-auto mb-2">
              <MonitorSmartphone size={16} />
            </div>
            <h4 className="text-xs font-bold text-slate-200">Cross-Platform</h4>
            <p className="text-[10px] text-slate-500 leading-normal">Connect mobile to laptop, iOS, Windows, Android.</p>
          </div>

          <div className="space-y-1 p-2">
            <div className="w-8 h-8 rounded-full bg-sky-500/10 text-sky-400 flex items-center justify-center mx-auto mb-2">
              <Share2 size={16} />
            </div>
            <h4 className="text-xs font-bold text-slate-200">No Limits</h4>
            <p className="text-[10px] text-slate-500 leading-normal">Send folders or large files up to 5 GB easily.</p>
          </div>
        </div>

      </div>

      {/* QR Code Scanner overlay */}
      {showScanner && (
        <QRScanner
          onScanSuccess={handleScanSuccess}
          onClose={() => setShowScanner(false)}
        />
      )}
    </div>
  );
};
