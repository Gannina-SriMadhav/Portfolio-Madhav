import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Copy, Check, ExternalLink } from 'lucide-react';

interface QRGeneratorProps {
  sessionId: string;
}

export const QRGenerator: React.FC<QRGeneratorProps> = ({ sessionId }) => {
  const [copied, setCopied] = useState(false);

  // Generate full session url for scanning
  const joinUrl = `${window.location.origin}/?join=${sessionId}#/admin`;

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy text: ', err);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center p-6 glass-card rounded-2xl w-full max-w-sm mx-auto text-center">
      <h3 className="text-xl font-bold mb-1 text-slate-100">Scan to Connect</h3>
      <p className="text-sm text-slate-400 mb-6">Scan with your mobile camera to join instantly</p>

      {/* QR Code Graphic Frame */}
      <div className="bg-white p-4 rounded-xl shadow-inner mb-6 relative group overflow-hidden border border-slate-700">
        <QRCodeSVG
          value={joinUrl}
          size={180}
          bgColor="#FFFFFF"
          fgColor="#0f172a" // slate-900
          level="M"
          includeMargin={false}
        />
        <div className="absolute inset-0 bg-slate-950/5 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none rounded-xl" />
      </div>

      <div className="w-full space-y-4">
        {/* Code Code Display */}
        <div className="bg-slate-950/80 border border-slate-800 rounded-lg py-3 px-4 flex items-center justify-between font-mono">
          <span className="text-xs text-slate-500 uppercase font-semibold">Join Code</span>
          <span className="text-lg font-bold text-brand-400 tracking-wider">{sessionId}</span>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-2">
          <button
            onClick={copyToClipboard}
            className="flex-1 flex items-center justify-center gap-2 py-2 px-3 secondary-btn rounded-lg text-sm"
          >
            {copied ? (
              <>
                <Check size={16} className="text-emerald-400" />
                <span className="text-emerald-400 font-semibold">Copied!</span>
              </>
            ) : (
              <>
                <Copy size={16} />
                <span>Copy Link</span>
              </>
            )}
          </button>
          
          <a
            href={joinUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center p-2.5 secondary-btn rounded-lg"
            title="Open in new tab"
          >
            <ExternalLink size={16} />
          </a>
        </div>
      </div>
    </div>
  );
};
