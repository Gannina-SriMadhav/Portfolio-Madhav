import React, { useState, useRef } from 'react';
import { useConnection } from '../context/ConnectionContext';
import { History } from '../components/History';
import { formatBytes } from '../utils/helpers';
import {
  Upload,
  FolderOpen,
  Laptop,
  Smartphone,
  CheckCircle2,
  Clock,
  ArrowUpRight,
  ArrowDownLeft,
  X,
  RefreshCw,
  LogOut,
  Settings,
  QrCode,
} from 'lucide-react';
import { QRGenerator } from '../components/QRGenerator';

export const Transfer: React.FC = () => {
  const {
    sessionId,
    peers,
    transfers,
    cancelTransfer,
    queueFiles,
    leaveSession,
    maxFileSize,
    setMaxFileSize,
    timeLeft,
  } = useConnection();

  const [selectedPeerId, setSelectedPeerId] = useState<string>(peers[0]?.socketId || '');
  const [showSettings, setShowSettings] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [isDragActive, setIsDragActive] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  // Sync selected peer when peers change
  React.useEffect(() => {
    if (peers.length > 0 && !peers.some((p) => p.socketId === selectedPeerId)) {
      setSelectedPeerId(peers[0].socketId);
    }
  }, [peers]);

  // Drag and drop handlers
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setIsDragActive(true);
    } else if (e.type === 'dragleave') {
      setIsDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0 && selectedPeerId) {
      queueFiles(e.dataTransfer.files, selectedPeerId);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0 && selectedPeerId) {
      queueFiles(e.target.files, selectedPeerId);
    }
  };

  const selectFilesClick = () => {
    fileInputRef.current?.click();
  };

  const selectFolderClick = () => {
    folderInputRef.current?.click();
  };

  // Active and completed transfers are handled directly in the lists below

  return (
    <div className="min-h-screen bg-[#050505] py-8 px-4 md:px-8 relative overflow-hidden flex flex-col justify-between">
      {/* Background glow effects */}
      <div className="absolute top-1/4 left-1/4 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-brand-500/5 rounded-full blur-[120px] pointer-events-none pulse-glow" />
      <div className="absolute bottom-1/4 right-1/4 translate-x-1/2 translate-y-1/2 w-[350px] h-[350px] bg-indigo-500/5 rounded-full blur-[120px] pointer-events-none pulse-glow" style={{ animationDelay: '-3s' }} />

      <div className="max-w-6xl w-full mx-auto space-y-6 z-10">
        
        {/* Top Header bar */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">
              Media<span className="gradient-text">Bridge</span>
            </h1>
            <span className="bg-slate-900 border border-slate-800 px-3 py-1 rounded-full text-xs text-brand-400 font-bold font-mono flex items-center gap-2">
              <Clock size={12} className="text-amber-500 shrink-0" />
              <span>ROOM: {sessionId}</span>
              <span className="text-slate-700">|</span>
              <span className="text-amber-400 font-semibold" title="Session time remaining">{timeLeft}</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowQrModal(true)}
              className="flex items-center gap-1.5 text-xs py-2 px-3.5 secondary-btn rounded-xl"
              title="Show QR Code"
            >
              <QrCode size={15} />
              <span>Show QR</span>
            </button>

            <button
              onClick={() => setShowSettings(!showSettings)}
              className={`flex items-center gap-1.5 text-xs py-2 px-3.5 secondary-btn rounded-xl ${
                showSettings ? 'border-brand-500/55 text-brand-400' : ''
              }`}
            >
              <Settings size={15} />
              <span>Settings</span>
            </button>

            <button
              onClick={leaveSession}
              className="flex items-center gap-1.5 text-xs py-2 px-3.5 bg-red-950/20 border border-red-900/40 text-red-400 hover:bg-red-500 hover:text-white rounded-xl transition-all"
            >
              <LogOut size={15} />
              <span>Leave</span>
            </button>
          </div>
        </div>

        {/* Dynamic Settings Card */}
        {showSettings && (
          <div className="glass-panel border border-slate-800/80 p-5 rounded-2xl space-y-4 animate-slide-up">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-100 flex items-center gap-2 text-sm uppercase tracking-wide">
                <Settings size={16} className="text-brand-400" />
                <span>Session Settings</span>
              </h3>
              <button onClick={() => setShowSettings(false)} className="text-slate-500 hover:text-slate-300">
                <X size={16} />
              </button>
            </div>
            
            <div className="max-w-md space-y-2">
              <label htmlFor="size-select" className="text-xs text-slate-400 font-semibold block">Max File Size Limit</label>
              <div className="flex items-center gap-3">
                <select
                  id="size-select"
                  value={maxFileSize}
                  onChange={(e) => setMaxFileSize(parseInt(e.target.value, 10))}
                  className="bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-sm text-slate-300 outline-none focus:border-brand-500"
                >
                  <option value={100 * 1024 * 1024}>100 MB</option>
                  <option value={500 * 1024 * 1024}>500 MB</option>
                  <option value={1024 * 1024 * 1024}>1 GB</option>
                  <option value={2 * 1024 * 1024 * 1024}>2 GB</option>
                  <option value={5 * 1024 * 1024 * 1024}>5 GB (Default)</option>
                  <option value={10 * 1024 * 1024 * 1024}>10 GB</option>
                </select>
                <span className="text-xs text-slate-500">Files over this limit will be blocked.</span>
              </div>
            </div>
          </div>
        )}

        {/* Main Grid Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* LEFT & CENTER PANEL (Files Console) */}
          <div className="lg:col-span-2 space-y-6">
            
            {/* Drag & Drop Input Zone */}
            {peers.length > 0 ? (
              <div
                onDragEnter={handleDrag}
                onDragOver={handleDrag}
                onDragLeave={handleDrag}
                onDrop={handleDrop}
                className={`glass-panel border-2 border-dashed rounded-3xl p-8 text-center flex flex-col items-center justify-center gap-4 transition-all duration-300 relative ${
                  isDragActive
                    ? 'border-brand-500 bg-brand-500/5 shadow-[0_0_15px_rgba(14,165,233,0.15)]'
                    : 'border-slate-800/80 hover:border-slate-700/60'
                }`}
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  multiple
                  className="hidden"
                />
                
                {/* Directory Folder input */}
                <input
                  type="file"
                  ref={folderInputRef}
                  onChange={handleFileChange}
                  {...({ webkitdirectory: '', directory: '' } as any)}
                  className="hidden"
                />

                <div className={`p-4 rounded-full ${isDragActive ? 'bg-brand-500/25 text-brand-300 animate-bounce' : 'bg-brand-500/10 text-brand-400'}`}>
                  <Upload size={32} />
                </div>

                <div className="space-y-1.5 max-w-sm">
                  <h3 className="font-bold text-slate-200 text-lg">Drag & Drop Files Here</h3>
                  <p className="text-xs text-slate-500">
                    Select a target device on the right and drop your files or folder to start sharing.
                  </p>
                </div>

                <div className="flex gap-3 mt-2">
                  <button
                    onClick={selectFilesClick}
                    className="py-2.5 px-4 gradient-btn rounded-xl text-sm font-semibold flex items-center gap-2"
                  >
                    <Upload size={16} />
                    <span>Select Files</span>
                  </button>

                  <button
                    onClick={selectFolderClick}
                    className="py-2.5 px-4 secondary-btn rounded-xl text-sm font-semibold flex items-center gap-2"
                  >
                    <FolderOpen size={16} />
                    <span>Upload Folder</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="glass-panel border border-slate-800 rounded-3xl p-8 text-center flex flex-col items-center justify-center gap-4">
                <p className="text-slate-400 font-medium">All peers disconnected.</p>
                <p className="text-xs text-slate-500 max-w-sm">Waiting for a device to scan your QR code and reconnect.</p>
              </div>
            )}

            {/* Active Transfer Queues */}
            {transfers.some((t) => t.status === 'transferring' || t.status === 'pending') && (
              <div className="glass-panel rounded-2xl p-5 space-y-4">
                <h3 className="font-bold text-slate-300 text-sm uppercase tracking-wider">Active Transfers</h3>
                
                <div className="space-y-3.5">
                  {transfers
                    .filter((t) => t.status === 'transferring' || t.status === 'pending')
                    .map((item) => (
                      <div
                        key={item.id}
                        className="bg-slate-950/60 border border-slate-900 rounded-xl p-4 space-y-3 shadow-sm"
                      >
                        {/* File details heading */}
                        <div className="flex items-start justify-between gap-3 text-sm">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`p-1 rounded-md shrink-0 ${
                                item.direction === 'send'
                                  ? 'bg-blue-500/10 text-blue-400'
                                  : 'bg-emerald-500/10 text-emerald-400'
                              }`}
                            >
                              {item.direction === 'send' ? (
                                <ArrowUpRight size={13} />
                              ) : (
                                <ArrowDownLeft size={13} />
                              )}
                            </span>
                            <div className="min-w-0">
                              <span className="font-bold text-slate-200 block truncate" title={item.name}>
                                {item.name}
                              </span>
                              <span className="text-[10px] text-slate-500">
                                {formatBytes(item.size)} • {item.direction === 'send' ? `To: ${item.peerName}` : `From: ${item.peerName}`}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-xs text-slate-400 font-bold font-mono">
                              {item.status === 'pending' ? 'Pending' : `${item.progress}%`}
                            </span>
                            <button
                              onClick={() => cancelTransfer(item.id)}
                              className="p-1 hover:bg-slate-800 text-slate-500 hover:text-red-400 rounded-full transition-colors"
                              title="Cancel"
                            >
                              <X size={14} />
                            </button>
                          </div>
                        </div>

                        {/* Progress Bar slider */}
                        {item.status === 'transferring' && (
                          <div className="space-y-2">
                            <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden">
                              <div
                                className="bg-gradient-to-r from-brand-500 to-indigo-500 h-full rounded-full transition-all duration-100"
                                style={{ width: `${item.progress}%` }}
                              />
                            </div>
                            
                            {/* Speed and ETA metrics */}
                            <div className="flex justify-between items-center text-[10px] text-slate-500 font-semibold font-mono">
                              <span className="flex items-center gap-1">
                                <RefreshCw size={10} className="animate-spin text-slate-600" />
                                {item.speed}
                              </span>
                              <span className="flex items-center gap-1">
                                <Clock size={10} />
                                ETA: {item.eta}
                              </span>
                            </div>
                          </div>
                        )}
                        
                        {item.status === 'pending' && (
                          <div className="w-full bg-slate-900/50 rounded-full h-1.5 overflow-hidden">
                            <div className="bg-slate-700 h-full rounded-full w-4 animate-pulse" />
                          </div>
                        )}
                      </div>
                    ))}
                </div>
              </div>
            )}

            {/* Local History Dashboard */}
            <History />

          </div>

          {/* RIGHT PANEL (Peers & Stats Console) */}
          <div className="space-y-6">
            
            {/* Peer Devices List Card */}
            <div className="glass-panel rounded-3xl p-5 space-y-4">
              <h3 className="font-bold text-slate-300 text-xs uppercase tracking-wider">Connected Devices</h3>

              {peers.length > 0 ? (
                <div className="space-y-2.5">
                  {peers.map((peer) => (
                    <div
                      key={peer.socketId}
                      onClick={() => setSelectedPeerId(peer.socketId)}
                      className={`w-full text-left p-3.5 rounded-2xl flex items-center justify-between border cursor-pointer transition-all ${
                        selectedPeerId === peer.socketId
                          ? 'bg-brand-500/10 border-brand-500/60 shadow-[0_4px_12px_rgba(14,165,233,0.1)]'
                          : 'bg-slate-950/40 border-slate-800 hover:border-slate-750'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`p-2.5 rounded-xl ${
                          selectedPeerId === peer.socketId ? 'bg-brand-500/10 text-brand-400' : 'bg-slate-900 text-slate-400'
                        }`}>
                          {peer.type === 'mobile' || peer.type === 'tablet' ? (
                            <Smartphone size={18} />
                          ) : (
                            <Laptop size={18} />
                          )}
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-sm text-slate-200 leading-none">{peer.name}</span>
                            {selectedPeerId === peer.socketId && (
                              <CheckCircle2 size={13} className="text-brand-400 shrink-0" />
                            )}
                          </div>
                          <span className="text-[10px] text-slate-500 font-semibold block uppercase mt-0.5">
                            {peer.os} • {peer.browser}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-6 text-center text-slate-500 text-sm">
                  <p>No other devices connected.</p>
                </div>
              )}
            </div>

            {/* Quick QR Sharing Sidebar Card */}
            <div className="glass-panel rounded-3xl p-5 flex items-center justify-between gap-4">
              <div className="space-y-1">
                <h4 className="font-bold text-slate-200 text-sm">Connect another device</h4>
                <p className="text-[10px] text-slate-500">Scan QR code to add up to 4 devices to session.</p>
              </div>
              <button
                onClick={() => setShowQrModal(true)}
                className="p-3 bg-brand-500/10 hover:bg-brand-500/20 text-brand-400 rounded-2xl transition-all hover:scale-105 active:scale-95 shrink-0"
              >
                <QrCode size={20} />
              </button>
            </div>

          </div>

        </div>

      </div>

      {/* QR Modal Overlay */}
      {showQrModal && (
        <div className="fixed inset-0 bg-slate-950/80 z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl relative p-6 animate-slide-up">
            <button
              onClick={() => setShowQrModal(false)}
              className="absolute top-4 right-4 p-1 hover:bg-slate-800 text-slate-400 hover:text-white rounded-full transition-colors"
            >
              <X size={20} />
            </button>
            
            <div className="pt-2">
              <QRGenerator sessionId={sessionId} />
            </div>
            
            <button
              onClick={() => setShowQrModal(false)}
              className="w-full mt-4 py-2 text-center text-xs text-slate-400 hover:text-slate-200 font-bold bg-slate-950 border border-slate-850 rounded-xl"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
