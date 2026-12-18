/** Thumbnail screen for Organize / Remove / Extract. */
import { useState } from 'react';
import { ChevronLeft, ChevronRight, RotateCw, Trash2 } from 'lucide-react';
import { Dropzone, Status, useJob } from './common';
import { canvasBlob, openView, renderPage } from '../engine/pdf';
import { assemble } from '../engine/ops';

export default function PageGrid({ tool }) {
  const [file, setFile] = useState(null);
  const [pages, setPages] = useState([]);
  const [marked, setMarked] = useState(new Set());
  const [drag, setDrag] = useState(null);
  const [loading, setLoading] = useState('');
  const job = useJob();
  const organize = tool.mode === 'organize';

  const load = async ([f]) => {
    job.reset();
    setPages([]);
    setMarked(new Set());
    setFile(f);
    try {
      const view = await openView(f);
      const list = [];
      for (let n = 1; n <= view.numPages; n += 1) {
        setLoading(`Loading page ${n} of ${view.numPages}`);
        const canvas = await renderPage(view, n, 0.35);
        list.push({ key: n, source: n - 1, rotate: 0, thumb: URL.createObjectURL(await canvasBlob(canvas, 'image/jpeg', 0.8)) });
        if (n % 8 === 0) setPages([...list]);
      }
      setPages(list);
    } catch (err) {
      job.setError(/password/i.test(err.message) ? 'This PDF is password protected. Use Unlock PDF first.' : 'This file could not be opened.');
    }
    setLoading('');
  };

  const move = (from, to) => {
    if (to < 0 || to >= pages.length || from === to) return;
    const next = [...pages];
    next.splice(to, 0, next.splice(from, 1)[0]);
    setPages(next);
    job.reset();
  };
  const toggle = (key) => {
    setMarked((prev) => {
      const next = new Set(prev);
      if (!next.delete(key)) next.add(key);
      return next;
    });
    job.reset();
  };

  const result = tool.mode === 'remove' ? pages.filter((p) => !marked.has(p.key)) : tool.mode === 'extract' ? pages.filter((p) => marked.has(p.key)) : pages;
  const disabled = !!job.busy || !!loading || !result.length || (tool.mode !== 'organize' && !marked.size);
  const suffix = { remove: 'trimmed', extract: 'extracted', organize: 'organized' }[tool.mode];

  return (
    <>
      <Dropzone accept=".pdf" onFiles={load} />
      {loading && <p className="pt-busy"><span className="pt-spin" /> {loading}</p>}
      {pages.length > 0 && (
        <>
          <div className="pt-toolbar">
            {organize ? (
              <>
                <button type="button" className="pt-btn" onClick={() => setPages([...pages, { key: `blank-${Date.now()}`, source: null, rotate: 0 }])}>Add blank page</button>
                <button type="button" className="pt-btn" onClick={() => setPages([...pages].reverse())}>Reverse order</button>
                <button type="button" className="pt-btn" onClick={() => load([file])}>Reset all</button>
              </>
            ) : (
              <span className="pt-note">{marked.size} page(s) {tool.mode === 'remove' ? 'will be removed' : 'selected'}</span>
            )}
          </div>
          <ol className="pt-pages">
            {pages.map((p, i) => (
              <li
                key={p.key}
                className={marked.has(p.key) ? (tool.mode === 'remove' ? 'is-removed' : 'is-picked') : ''}
                draggable={organize}
                onDragStart={() => setDrag(i)}
                onDragOver={(e) => organize && e.preventDefault()}
                onDrop={(e) => { e.preventDefault(); if (drag !== null) move(drag, i); setDrag(null); }}
              >
                <button type="button" className="pt-thumb" disabled={organize} onClick={() => toggle(p.key)} aria-label={`Page ${i + 1}`}>
                  {p.thumb ? <img src={p.thumb} alt="" style={{ transform: `rotate(${p.rotate}deg)` }} /> : <span>Blank</span>}
                </button>
                <span className="pt-page-no">{p.source === null ? 'Blank' : p.source + 1}</span>
                {organize && (
                  <div className="pt-page-tools">
                    <button type="button" aria-label="Move left" onClick={() => move(i, i - 1)}><ChevronLeft size={15} /></button>
                    <button type="button" aria-label="Rotate" onClick={() => { setPages(pages.map((x) => (x.key === p.key ? { ...x, rotate: (x.rotate + 90) % 360 } : x))); job.reset(); }}><RotateCw size={14} /></button>
                    <button type="button" aria-label="Delete" onClick={() => { setPages(pages.filter((x) => x.key !== p.key)); job.reset(); }}><Trash2 size={14} /></button>
                    <button type="button" aria-label="Move right" onClick={() => move(i, i + 1)}><ChevronRight size={15} /></button>
                  </div>
                )}
              </li>
            ))}
          </ol>
          <button type="button" className="pt-btn pt-primary pt-go" disabled={disabled} onClick={() => job.run(() => assemble(file, result, suffix))}>{tool.name}</button>
        </>
      )}
      <Status job={job} />
    </>
  );
}
