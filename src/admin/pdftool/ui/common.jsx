/* eslint-disable react-refresh/only-export-components */
import { useRef, useState } from 'react';
import { downloadZip } from 'client-zip';
import { ArrowDown, ArrowUp, Camera, Download, FilePlus2, X } from 'lucide-react';

export const fmtSize = (n) => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(2)} MB`);

export const saveBlob = (blob, name) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
};

export function Dropzone({ accept, multiple, capture, onFiles, label }) {
  const input = useRef(null);
  const camera = useRef(null);
  const [over, setOver] = useState(false);
  const take = (list) => {
    const files = [...list];
    if (files.length) onFiles(multiple ? files : [files[0]]);
  };
  return (
    <div
      className={`pt-drop${over ? ' is-over' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files); }}
    >
      <FilePlus2 size={34} />
      <button type="button" className="pt-btn pt-primary" onClick={() => input.current.click()}>{label || (multiple ? 'Select files' : 'Select file')}</button>
      {capture && (
        <button type="button" className="pt-btn" onClick={() => camera.current.click()}><Camera size={16} /> Use camera</button>
      )}
      <p>or drop {multiple ? 'files' : 'a file'} here. Files stay on this device.</p>
      <input ref={input} type="file" accept={accept} multiple={multiple} hidden onChange={(e) => { take(e.target.files); e.target.value = ''; }} />
      {capture && <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { take(e.target.files); e.target.value = ''; }} />}
    </div>
  );
}

export function FileList({ files, onChange, sortable }) {
  const move = (i, d) => {
    const next = [...files];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    onChange(next);
  };
  return (
    <ul className="pt-files">
      {files.map((f, i) => (
        <li key={`${f.name}-${i}`}>
          <span className="pt-file-name">{f.name}</span>
          <small>{fmtSize(f.size)}</small>
          {sortable && (
            <>
              <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={15} /></button>
              <button type="button" aria-label="Move down" disabled={i === files.length - 1} onClick={() => move(i, 1)}><ArrowDown size={15} /></button>
            </>
          )}
          <button type="button" aria-label={`Remove ${f.name}`} onClick={() => onChange(files.filter((_, k) => k !== i))}><X size={15} /></button>
        </li>
      ))}
      {sortable && files.length > 2 && (
        <li>
          <button type="button" className="pt-link" onClick={() => onChange([...files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })))}>Sort by name</button>
        </li>
      )}
    </ul>
  );
}

export function Results({ results }) {
  const [busy, setBusy] = useState(false);
  if (!results?.length) return null;
  const zip = async () => {
    setBusy(true);
    const used = new Map();
    const entries = results.map((r) => {
      const n = (used.get(r.name) || 0) + 1;
      used.set(r.name, n);
      return { name: n > 1 ? r.name.replace(/(\.[^.]+)?$/, ` (${n})$1`) : r.name, input: r.blob };
    });
    saveBlob(await downloadZip(entries).blob(), 'pdftool-files.zip');
    setBusy(false);
  };
  return (
    <div className="pt-results">
      <h3>Ready</h3>
      {results.length > 1 && (
        <button type="button" className="pt-btn pt-primary" onClick={zip} disabled={busy}><Download size={16} /> {busy ? 'Zipping…' : `Download all as ZIP (${results.length})`}</button>
      )}
      <ul className="pt-files">
        {results.map((r, i) => (
          <li key={i}>
            <span className="pt-file-name">{r.name}</span>
            <small>{fmtSize(r.blob.size)}</small>
            <button type="button" className="pt-btn pt-primary" onClick={() => saveBlob(r.blob, r.name)}><Download size={15} /> Download</button>
            {r.note && <p className="pt-note">{r.note}</p>}
            {r.preview && <pre className="pt-preview">{r.preview}</pre>}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Shared busy / error / result state for one tool screen. */
export function useJob() {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [results, setResults] = useState(null);
  const run = async (task) => {
    setBusy('Working…');
    setError('');
    setResults(null);
    try {
      setResults([await task(setBusy)].flat());
    } catch (err) {
      console.error(err);
      setError(err?.message || 'Something went wrong with this file.');
    } finally {
      setBusy('');
    }
  };
  const reset = () => { setError(''); setResults(null); };
  return { busy, error, results, run, reset, setError };
}

export function Status({ job }) {
  return (
    <>
      {job.busy && <p className="pt-busy" role="status"><span className="pt-spin" /> {job.busy}</p>}
      {job.error && <p className="pt-error" role="alert">{job.error}</p>}
      <Results results={job.results} />
    </>
  );
}
