import React from 'react';
import { useConnection } from '../context/ConnectionContext';
import { QRGenerator } from '../components/QRGenerator';
import { ArrowLeft, Loader2, Clock, Smartphone, Info } from 'lucide-react';

export const Session: React.FC = () => {
  const { sessionId, leaveSession, myDevice, timeLeft } = useConnection();

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 relative overflow-hidden bg-[#050505]">
      {/* Background glow effects */}
      <div className="absolute top-1/4 left-1/4 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-brand-500/10 rounded-full blur-[100px] pointer-events-none pulse-glow" />
      <div className="absolute bottom-1/4 right-1/4 translate-x-1/2 translate-y-1/2 w-[350px] h-[350px] bg-indigo-500/10 rounded-full blur-[100px] pointer-events-none pulse-glow" style={{ animationDelay: '-3s' }} />

      <div className="w-full max-w-md z-10 space-y-6 animate-fade-in">
        
        {/* Back navigation */}
        <button
          onClick={leaveSession}
          className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 transition-colors py-1.5 px-3 bg-slate-900/60 border border-slate-800/40 rounded-lg hover:border-slate-800"
        >
          <ArrowLeft size={14} />
          <span>Exit Session</span>
        </button>

        {/* Expiration Countdown Bar */}
        <div className="bg-slate-900/50 border border-slate-800 rounded-xl p-3 flex items-center justify-between text-xs text-slate-400">
          <div className="flex items-center gap-1.5">
            <Clock size={14} className="text-amber-500" />
            <span>Session expires in:</span>
          </div>
          <span className="font-mono font-bold text-amber-400">{timeLeft}</span>
        </div>

        {/* QR Code generator */}
        <QRGenerator sessionId={sessionId} />

        {/* Waiting indicators */}
        <div className="glass-panel rounded-2xl p-5 text-center flex flex-col items-center justify-center gap-3">
          <Loader2 className="animate-spin text-brand-400" size={24} />
          <p className="text-sm text-slate-300 font-medium">Waiting for devices to connect...</p>
          <div className="flex items-center gap-1.5 text-[10px] text-slate-500 bg-slate-950/60 border border-slate-800 px-3 py-1 rounded-md mt-1">
            <Info size={10} className="text-brand-400 shrink-0" />
            <span>Open this site on your mobile phone and scan the code.</span>
          </div>
        </div>

        {/* Device specifications display */}
        <div className="bg-slate-900/20 border border-slate-800/40 rounded-xl p-4 flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-brand-500/10 text-brand-400">
            <Smartphone size={18} />
          </div>
          <div>
            <span className="text-[10px] text-slate-500 block font-semibold uppercase">My Connected Device</span>
            <span className="text-sm font-bold text-slate-300">{myDevice.name}</span>
          </div>
        </div>

      </div>
    </div>
  );
};
