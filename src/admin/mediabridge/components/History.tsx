import React from 'react';
import { useConnection } from '../context/ConnectionContext';
import { formatBytes } from '../utils/helpers';
import { ArrowUpRight, ArrowDownLeft, CheckCircle2, XCircle, Slash, Trash2, ShieldAlert } from 'lucide-react';

export const History: React.FC = () => {
  const { history, clearHistory } = useConnection();

  if (history.length === 0) {
    return (
      <div className="glass-card rounded-2xl p-6 text-center text-slate-500">
        <ShieldAlert size={28} className="mx-auto mb-2 opacity-50" />
        <p className="text-sm">No transfer history found</p>
      </div>
    );
  }

  return (
    <div className="glass-card rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between p-4 bg-slate-900/40 border-b border-slate-800">
        <h3 className="font-bold text-slate-200">Transfer History</h3>
        <button
          onClick={clearHistory}
          className="flex items-center gap-1.5 text-xs text-red-400 hover:text-red-300 font-semibold transition-colors py-1 px-2.5 hover:bg-red-500/10 rounded-lg"
        >
          <Trash2 size={13} />
          <span>Clear All</span>
        </button>
      </div>

      {/* History table */}
      <div className="overflow-x-auto max-h-80 overflow-y-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-950/40 text-slate-500 text-xs font-semibold uppercase tracking-wider border-b border-slate-800">
              <th className="py-3 px-4">File Name</th>
              <th className="py-3 px-4">Size</th>
              <th className="py-3 px-4">Device</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60 text-slate-300 text-sm">
            {history.map((item) => (
              <tr key={item.id} className="hover:bg-slate-900/20 transition-colors">
                {/* File & Direction Column */}
                <td className="py-3.5 px-4 font-medium text-slate-100 max-w-[200px] truncate">
                  <div className="flex items-center gap-2">
                    <span
                      className={`p-1 rounded-md ${
                        item.direction === 'send'
                          ? 'bg-blue-500/10 text-blue-400'
                          : 'bg-emerald-500/10 text-emerald-400'
                      }`}
                      title={item.direction === 'send' ? 'Sent' : 'Received'}
                    >
                      {item.direction === 'send' ? (
                        <ArrowUpRight size={14} />
                      ) : (
                        <ArrowDownLeft size={14} />
                      )}
                    </span>
                    <span className="truncate" title={item.name}>
                      {item.name}
                    </span>
                  </div>
                </td>

                {/* Size Column */}
                <td className="py-3.5 px-4 text-slate-400 whitespace-nowrap">
                  {formatBytes(item.size)}
                </td>

                {/* Peer device Column */}
                <td className="py-3.5 px-4 text-slate-400 whitespace-nowrap">
                  {item.peerName}
                </td>

                {/* Status Column */}
                <td className="py-3.5 px-4 whitespace-nowrap">
                  {item.status === 'completed' && (
                    <span className="flex items-center gap-1 text-emerald-400 text-xs font-semibold">
                      <CheckCircle2 size={13} />
                      <span>Success</span>
                    </span>
                  )}
                  {item.status === 'failed' && (
                    <span className="flex items-center gap-1 text-rose-400 text-xs font-semibold">
                      <XCircle size={13} />
                      <span>Failed</span>
                    </span>
                  )}
                  {item.status === 'cancelled' && (
                    <span className="flex items-center gap-1 text-slate-400 text-xs font-semibold">
                      <Slash size={13} className="-rotate-45" />
                      <span>Cancelled</span>
                    </span>
                  )}
                </td>

                {/* Date Column */}
                <td className="py-3.5 px-4 text-slate-500 text-xs text-right whitespace-nowrap">
                  {item.date}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
