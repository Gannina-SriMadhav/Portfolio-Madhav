import React, { useEffect, useState } from 'react';
import { downloadZip } from 'client-zip';
import { Archive, Download, Eye, File as FileIcon, FileText, Film, Music, Trash2, X } from 'lucide-react';
import { useConnection } from '../context/ConnectionContext';
import type { ReceivedFile } from '../context/ConnectionContext';
import { formatBytes } from '../utils/helpers';
import { setUnsaved } from '../utils/unsaved';

type Kind = 'image' | 'video' | 'audio' | 'pdf' | 'text' | 'other';

const EXT: Record<string, Kind> = {
  jpg: 'image', jpeg: 'image', png: 'image', gif: 'image', webp: 'image', bmp: 'image', heic: 'image',
  mp4: 'video', mov: 'video', webm: 'video', mkv: 'video',
  mp3: 'audio', wav: 'audio', m4a: 'audio', ogg: 'audio',
  txt: 'text', md: 'text', csv: 'text', json: 'text', log: 'text',
};

const kindOf = (f: ReceivedFile): Kind => {
  if (f.type.startsWith('image/')) return 'image';
  if (f.type.startsWith('video/')) return 'video';
  if (f.type.startsWith('audio/')) return 'audio';
  // PDFs are framed only when the blob really is typed as PDF, so nothing else can be rendered as a page.
  if (f.type === 'application/pdf') return 'pdf';
  if (f.type.startsWith('text/')) return 'text';
  return EXT[f.name.split('.').pop()?.toLowerCase() || ''] || 'other';
};

const save = (url: string, name: string) => {
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
};

/** Two photos called IMG_1.jpg must both survive inside a zip. */
const uniqueNames = (files: ReceivedFile[]) => {
  const used = new Set<string>();
  return files.map((f) => {
    const dot = f.name.lastIndexOf('.');
    const base = dot > 0 ? f.name.slice(0, dot) : f.name;
    const ext = dot > 0 ? f.name.slice(dot) : '';
    let name = f.name;
    for (let n = 2; used.has(name.toLowerCase()); n += 1) name = `${base} (${n})${ext}`;
    used.add(name.toLowerCase());
    return name;
  });
};

const Icon: React.FC<{ kind: Kind }> = ({ kind }) => {
  if (kind === 'video') return <Film size={26} />;
  if (kind === 'audio') return <Music size={26} />;
  if (kind === 'text' || kind === 'pdf') return <FileText size={26} />;
  return <FileIcon size={26} />;
};

const Preview: React.FC<{ file: ReceivedFile; onClose: () => void }> = ({ file, onClose }) => {
  const kind = kindOf(file);
  const [text, setText] = useState('');
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    if (kind === 'text') file.blob.slice(0, 100_000).text().then(setText);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [file]);

  return (
    <div className="fixed inset-0 z-[600] flex flex-col bg-slate-950/95 p-4" role="dialog" aria-label={`Preview of ${file.name}`}>
      <div className="flex items-center justify-between gap-3 pb-3">
        <p className="min-w-0 truncate text-sm font-semibold text-slate-200">{file.name}</p>
        <button type="button" onClick={onClose} className="secondary-btn rounded-lg p-2" aria-label="Close preview">
          <X size={18} />
        </button>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto">
        {broken || kind === 'other' ? (
          <p className="text-sm text-slate-400">This file type can&apos;t be previewed here. Download it to open it.</p>
        ) : kind === 'image' ? (
          <img src={file.url} alt={file.name} onError={() => setBroken(true)} className="max-h-full max-w-full object-contain" />
        ) : kind === 'video' ? (
          <video src={file.url} controls playsInline onError={() => setBroken(true)} className="max-h-full max-w-full" />
        ) : kind === 'audio' ? (
          <audio src={file.url} controls onError={() => setBroken(true)} />
        ) : kind === 'pdf' ? (
          <iframe src={file.url} title={file.name} className="h-full w-full bg-white" />
        ) : (
          <pre className="h-full w-full overflow-auto whitespace-pre-wrap text-xs text-slate-300">{text}</pre>
        )}
      </div>
    </div>
  );
};

/** Received files wait here until the user chooses what to download. */
export const Inbox: React.FC = () => {
  const { received, markSaved, removeReceived } = useConnection();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<ReceivedFile | null>(null);
  const [zipping, setZipping] = useState(false);
  const [error, setError] = useState('');

  const unsaved = received.filter((f) => !f.saved).length;
  useEffect(() => {
    setUnsaved(unsaved);
    if (!unsaved) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsaved]);
  useEffect(() => () => setUnsaved(0), []);

  if (received.length === 0) return null;

  const chosen = received.filter((f) => selected.has(f.id));
  const all = chosen.length === received.length;
  const size = chosen.reduce((n, f) => n + f.size, 0);
  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const downloadEach = async () => {
    for (const f of chosen) {
      save(f.url, f.name);
      await new Promise((r) => setTimeout(r, 350)); // browsers drop downloads fired in the same instant
    }
    markSaved(chosen.map((f) => f.id));
  };

  const downloadAsZip = async () => {
    setZipping(true);
    setError('');
    try {
      const names = uniqueNames(chosen);
      const blob = await downloadZip(chosen.map((f, i) => ({ name: names[i], input: f.blob }))).blob();
      const url = URL.createObjectURL(blob);
      const stamp = new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-');
      save(url, `mediabridge-${stamp}.zip`);
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      markSaved(chosen.map((f) => f.id));
    } catch {
      setError('Could not build the zip (the files may be too large for this device). Download them individually.');
    } finally {
      setZipping(false);
    }
  };

  return (
    <section className="mx-auto w-full max-w-6xl p-4 md:p-6">
      <div className="glass-card rounded-2xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-base font-bold text-slate-100">
            Received files <span className="text-slate-500">({received.length})</span>
          </h3>
          <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-400">
            <input type="checkbox" checked={all} onChange={() => setSelected(all ? new Set() : new Set(received.map((f) => f.id)))} className="h-4 w-4 accent-red-600" />
            Select all
          </label>
        </div>

        <ul className="m-0 mt-4 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3 lg:grid-cols-5">
          {received.map((f) => {
            const kind = kindOf(f);
            const on = selected.has(f.id);
            return (
              <li key={f.id} className={`min-w-0 rounded-lg border p-2 ${on ? 'border-brand-500' : 'border-slate-700'}`}>
                <button type="button" onClick={() => setOpen(f)} className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-lg bg-slate-900 text-slate-400" aria-label={`Preview ${f.name}`}>
                  {kind === 'image' ? <img src={f.url} alt="" className="h-full w-full object-cover" /> : <Icon kind={kind} />}
                  <span className="absolute bottom-1 right-1 rounded-lg bg-slate-950/80 p-1 text-slate-200"><Eye size={14} /></span>
                </button>
                <label className="mt-2 flex cursor-pointer items-start gap-2">
                  <input type="checkbox" checked={on} onChange={() => toggle(f.id)} className="mt-0.5 h-4 w-4 shrink-0 accent-red-600" />
                  <span className="min-w-0">
                    <span className="block truncate text-xs text-slate-200">{f.name}</span>
                    <span className="block text-[10px] text-slate-500">{formatBytes(f.size)}{f.saved ? ' · downloaded' : ''}</span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>

        {error && <p className="mt-3 text-xs text-red-400" role="alert">{error}</p>}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button type="button" disabled={!chosen.length} onClick={downloadEach} className="gradient-btn flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-40">
            <Download size={15} /> Download selected
          </button>
          <button type="button" disabled={!chosen.length || zipping} onClick={downloadAsZip} className="secondary-btn flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-40">
            <Archive size={15} /> {zipping ? 'Zipping…' : 'Download as ZIP'}
          </button>
          <button
            type="button"
            disabled={!chosen.length}
            onClick={() => {
              if (chosen.some((f) => !f.saved) && !window.confirm('Remove files that are not downloaded yet?')) return;
              removeReceived(chosen.map((f) => f.id));
              setSelected(new Set());
            }}
            className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-500 disabled:opacity-40"
          >
            <Trash2 size={14} /> Remove
          </button>
          {chosen.length > 0 && <span className="ml-auto text-xs text-slate-500">{chosen.length} selected · {formatBytes(size)}</span>}
        </div>
      </div>

      {open && <Preview file={open} onClose={() => setOpen(null)} />}
    </section>
  );
};
