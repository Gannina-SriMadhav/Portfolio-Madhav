/**
 * Page canvas for Edit / Sign / Redact / Crop.
 * Marks are stored in "view units" (the page at scale 1, as the reader sees it), so zoom never matters.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Highlighter, Image as ImageIcon, MousePointer2, PenLine, PenTool, Square, Type, Undo2, Trash2 } from 'lucide-react';
import { Dropzone, Status, useJob } from './common';
import { PDFDocument, baseName, canvasBytes, copyInto, drawOverlay, openEdit, openView, output, renderPage, viewSize, pdfjs } from '../engine/pdf';

const TOOLS = {
  edit: [['select', MousePointer2, 'Move'], ['text', Type, 'Text'], ['draw', PenLine, 'Draw'], ['highlight', Highlighter, 'Highlight'], ['rect', Square, 'Box'], ['image', ImageIcon, 'Image']],
  sign: [['select', MousePointer2, 'Move'], ['sign', PenTool, 'Signature'], ['text', Type, 'Text / date']],
  redact: [['redact', Square, 'Mark area'], ['select', MousePointer2, 'Move']],
  crop: [['crop', Square, 'Select area']],
};

const PATTERNS = {
  email: /[\w.+-]+@[\w-]+\.[\w.-]+/g,
  phone: /(?:\+?\d[\d\s-]{8,13}\d)/g,
  card: /\b(?:\d[ -]?){13,16}\b/g,
};

/** Paint one mark on a 2D context that is in view units. */
const paint = (ctx, m) => {
  ctx.save();
  if (m.type === 'draw') {
    ctx.strokeStyle = m.color;
    ctx.lineWidth = m.width;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.beginPath();
    m.points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  } else if (m.type === 'text') {
    ctx.fillStyle = m.color;
    ctx.font = `${m.size}px Arial, sans-serif`;
    ctx.textBaseline = 'top';
    m.text.split('\n').forEach((line, i) => ctx.fillText(line, m.x, m.y + i * m.size * 1.2));
  } else if (m.type === 'image') ctx.drawImage(m.image, m.x, m.y, m.w, m.h);
  else if (m.type === 'highlight') { ctx.globalAlpha = 0.4; ctx.fillStyle = '#ffe100'; ctx.fillRect(m.x, m.y, m.w, m.h); }
  else if (m.type === 'rect') { ctx.strokeStyle = m.color; ctx.lineWidth = m.width; ctx.strokeRect(m.x, m.y, m.w, m.h); }
  else if (m.type === 'redact') { ctx.fillStyle = '#000'; ctx.fillRect(m.x, m.y, m.w, m.h); }
  ctx.restore();
};

const bounds = (m) => {
  if (m.type === 'draw') {
    const xs = m.points.map((p) => p[0]);
    const ys = m.points.map((p) => p[1]);
    return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  }
  if (m.type === 'text') {
    const lines = m.text.split('\n');
    return { x: m.x, y: m.y, w: Math.max(...lines.map((l) => l.length)) * m.size * 0.55, h: lines.length * m.size * 1.2 };
  }
  return m;
};

function SignaturePad({ onDone, onClose }) {
  const ref = useRef(null);
  const last = useRef(null);
  const [used, setUsed] = useState(false);
  const at = (e) => {
    const r = ref.current.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * ref.current.width, ((e.clientY - r.top) / r.height) * ref.current.height];
  };
  const move = (e) => {
    if (!last.current) return;
    const ctx = ref.current.getContext('2d');
    const p = at(e);
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#0b1f66';
    ctx.beginPath();
    ctx.moveTo(...last.current);
    ctx.lineTo(...p);
    ctx.stroke();
    last.current = p;
    setUsed(true);
  };
  return (
    <div className="pt-modal" role="dialog" aria-label="Draw your signature">
      <div>
        <h3>Draw your signature</h3>
        <canvas ref={ref} width={600} height={240} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); last.current = at(e); }} onPointerMove={move} onPointerUp={() => { last.current = null; }} />
        <div className="pt-toolbar">
          <button type="button" className="pt-btn pt-primary" disabled={!used} onClick={() => onDone(ref.current)}>Use signature</button>
          <button type="button" className="pt-btn" onClick={() => { ref.current.getContext('2d').clearRect(0, 0, 600, 240); setUsed(false); }}>Clear</button>
          <button type="button" className="pt-btn" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  );
}

export default function Editor({ tool }) {
  const mode = tool.mode;
  const [file, setFile] = useState(null);
  const [view, setView] = useState(null);
  const [page, setPage] = useState(1);
  const [marks, setMarks] = useState({});
  const [active, setActive] = useState(TOOLS[mode][0][0]);
  const [color, setColor] = useState(mode === 'sign' ? '#0b1f66' : '#e10600');
  const [size, setSize] = useState(16);
  const [text, setText] = useState('');
  const [stamp, setStamp] = useState(null); // pending image / signature to place
  const [pad, setPad] = useState(false);
  const [picked, setPicked] = useState(null);
  const [term, setTerm] = useState('');
  const [scope, setScope] = useState('all');
  const [dims, setDims] = useState(null);
  const base = useRef(null);
  const layer = useRef(null);
  const gesture = useRef(null);
  const job = useJob();
  const list = useMemo(() => marks[page] || [], [marks, page]);

  const load = async ([f]) => {
    job.reset();
    try {
      const v = await openView(f);
      setFile(f);
      setView(v);
      setPage(1);
      setMarks({});
    } catch (err) {
      job.setError(/password/i.test(err.message) ? 'This PDF is password protected. Use Unlock PDF first.' : 'This file could not be opened.');
    }
  };

  useEffect(() => {
    if (!view) return undefined;
    let alive = true;
    (async () => {
      const p = await view.getPage(page);
      const vp = p.getViewport({ scale: 1 });
      const shot = await renderPage(view, page, Math.min(2.5, 1400 / vp.width));
      if (!alive || !base.current) return;
      base.current.width = shot.width;
      base.current.height = shot.height;
      base.current.getContext('2d').drawImage(shot, 0, 0);
      setDims({ w: vp.width, h: vp.height });
      setPicked(null);
    })();
    return () => { alive = false; };
  }, [view, page]);

  useEffect(() => {
    const c = layer.current;
    if (!c || !dims) return;
    c.width = dims.w * 2;
    c.height = dims.h * 2;
    const ctx = c.getContext('2d');
    ctx.scale(2, 2);
    list.forEach((m) => {
      if (m.type === 'crop') {
        ctx.fillStyle = 'rgba(0,0,0,.45)';
        ctx.beginPath();
        ctx.rect(0, 0, dims.w, dims.h);
        ctx.rect(m.x, m.y, m.w, m.h);
        ctx.fill('evenodd');
        ctx.strokeStyle = '#e10600';
        ctx.strokeRect(m.x, m.y, m.w, m.h);
      } else paint(ctx, m);
    });
    if (picked !== null && list[picked]) {
      const b = bounds(list[picked]);
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = '#e10600';
      ctx.strokeRect(b.x - 3, b.y - 3, b.w + 6, b.h + 6);
    }
  }, [list, dims, picked]);

  const setList = (next) => { setMarks((m) => ({ ...m, [page]: typeof next === 'function' ? next(m[page] || []) : next })); job.reset(); };

  const point = (e) => {
    const r = layer.current.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * dims.w, ((e.clientY - r.top) / r.height) * dims.h];
  };

  const down = (e) => {
    if (!dims) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const [x, y] = point(e);
    if (stamp) {
      const w = Math.min(dims.w * 0.3, stamp.width);
      const h = (w * stamp.height) / stamp.width;
      setList([...list, { type: 'image', image: stamp, x: x - w / 2, y: y - h / 2, w, h }]);
      setStamp(null);
      setActive('select');
      return;
    }
    if (active === 'select') {
      let found = null;
      for (let i = list.length - 1; i >= 0; i -= 1) {
        const b = bounds(list[i]);
        if (x >= b.x - 6 && x <= b.x + b.w + 6 && y >= b.y - 6 && y <= b.y + b.h + 6) { found = i; break; }
      }
      setPicked(found);
      if (found !== null) gesture.current = { move: found, x, y, original: list[found] };
    } else if (active === 'text') {
      if (!text.trim()) { job.setError('Type the text in the box above first, then tap the page.'); return; }
      setList([...list, { type: 'text', text, x, y, size: Number(size), color }]);
    } else if (active === 'draw') {
      gesture.current = { index: list.length };
      setList([...list, { type: 'draw', points: [[x, y]], color, width: 2.5 }]);
    } else {
      gesture.current = { index: active === 'crop' ? 0 : list.length, x, y };
      const m = { type: active, x, y, w: 0, h: 0, color, width: 2 };
      setList(active === 'crop' ? [m] : [...list, m]);
    }
  };

  const move = (e) => {
    const g = gesture.current;
    if (!g) return;
    const [x, y] = point(e);
    if (g.move !== undefined) {
      const dx = x - g.x;
      const dy = y - g.y;
      const o = g.original;
      setList((l) => l.map((m, i) => (i !== g.move ? m : o.type === 'draw' ? { ...o, points: o.points.map(([px, py]) => [px + dx, py + dy]) } : { ...o, x: o.x + dx, y: o.y + dy })));
    } else {
      setList((l) => l.map((m, i) => {
        if (i !== g.index) return m;
        if (m.type === 'draw') return { ...m, points: [...m.points, [x, y]] };
        return { ...m, x: Math.min(x, g.x), y: Math.min(y, g.y), w: Math.abs(x - g.x), h: Math.abs(y - g.y) };
      }));
    }
  };

  /** Mark every occurrence of a word or pattern, on all pages. */
  const smartMark = async (kind) => {
    const needle = term.trim();
    if (kind === 'text' && !needle) return;
    const found = {};
    let total = 0;
    for (let n = 1; n <= view.numPages; n += 1) {
      const p = await view.getPage(n);
      const vp = p.getViewport({ scale: 1 });
      const { items } = await p.getTextContent();
      for (const it of items) {
        if (!it.str) continue;
        const hits = kind === 'text'
          ? [...it.str.matchAll(new RegExp(needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'))]
          : [...it.str.matchAll(PATTERNS[kind])];
        for (const m of hits) {
          const t = pdfjs.Util.transform(vp.transform, it.transform);
          const h = Math.hypot(t[2], t[3]);
          // Measure real glyph widths (letters differ a lot), scaled to the run's true width, then pad:
          // a redaction box must err on the side of covering too much.
          const ruler = document.createElement('canvas').getContext('2d');
          ruler.font = '100px Helvetica, Arial, sans-serif';
          const full = ruler.measureText(it.str).width || 1;
          const at = (i) => (ruler.measureText(it.str.slice(0, i)).width / full) * it.width;
          const pad = h * 0.45;
          const left = at(m.index) - pad;
          const right = at(m.index + m[0].length) + pad;
          const angle = Math.atan2(t[1], t[0]);
          const [ux, uy] = [Math.cos(angle), Math.sin(angle)];
          const corner = (along, up) => [t[4] + ux * along + uy * up, t[5] + uy * along - ux * up];
          const pts = [corner(left, -h * 0.35), corner(right, -h * 0.35), corner(left, h * 1.05), corner(right, h * 1.05)];
          const xs = pts.map((q) => q[0]);
          const ys = pts.map((q) => q[1]);
          (found[n] ||= []).push({ type: 'redact', x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) });
          total += 1;
        }
      }
    }
    if (!total) { job.setError('No matches. (Scanned pages have no text: mark them by hand.)'); return; }
    job.reset();
    setMarks((prev) => {
      const next = { ...prev };
      for (const n of Object.keys(found)) next[n] = [...(next[n] || []), ...found[n]];
      return next;
    });
  };

  const marked = Object.entries(marks).filter(([, l]) => l.some((m) => m.type !== 'crop' || (m.w > 5 && m.h > 5)));

  const overlayFor = async (doc, pdfPage, l) => {
    const { width, height } = viewSize(pdfPage);
    const c = Object.assign(document.createElement('canvas'), { width: Math.round(width * 2), height: Math.round(height * 2) });
    const ctx = c.getContext('2d');
    ctx.scale(2, 2);
    l.forEach((m) => paint(ctx, m));
    return doc.embedPng(await canvasBytes(c));
  };

  const save = () => job.run(async (progress) => {
    const name = baseName(file.name);
    if (mode === 'crop') {
      const doc = await openEdit(file);
      const [n, l] = marked[0];
      const box = l[0];
      const source = await view.getPage(Number(n));
      const from = source.getViewport({ scale: 1 });
      const [u1, v1, u2, v2] = [box.x / from.width, box.y / from.height, (box.x + box.w) / from.width, (box.y + box.h) / from.height];
      const targets = scope === 'all' ? doc.getPages() : [doc.getPage(Number(n) - 1)];
      for (const p of targets) {
        const { x, y, width: w, height: h } = p.getCropBox();
        const { r } = viewSize(p);
        const map = (u, v) => ({ 0: [x + u * w, y + (1 - v) * h], 90: [x + v * w, y + u * h], 180: [x + (1 - u) * w, y + v * h], 270: [x + (1 - v) * w, y + (1 - u) * h] })[r];
        const a = map(u1, v1);
        const b = map(u2, v2);
        p.setCropBox(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
      }
      return output(doc, `${name}-cropped.pdf`);
    }
    if (mode === 'redact') {
      // Marked pages are flattened to an image so the text underneath no longer exists in the file.
      const src = await openEdit(file);
      const doc = await PDFDocument.create();
      for (let n = 1; n <= view.numPages; n += 1) {
        const l = marks[n];
        if (!l?.length) { await copyInto(doc, src, [n - 1]); continue; }
        progress(`Removing content on page ${n}`);
        const vp = (await view.getPage(n)).getViewport({ scale: 1 });
        const shot = await renderPage(view, n, 2.2);
        const ctx = shot.getContext('2d');
        ctx.scale(shot.width / vp.width, shot.height / vp.height);
        l.forEach((m) => paint(ctx, m));
        const image = await doc.embedJpg(await canvasBytes(shot, 'image/jpeg', 0.92));
        doc.addPage([vp.width, vp.height]).drawImage(image, { x: 0, y: 0, width: vp.width, height: vp.height });
      }
      return output(doc, `${name}-redacted.pdf`);
    }
    const doc = await openEdit(file);
    for (const [n, l] of marked) {
      const target = doc.getPage(Number(n) - 1);
      drawOverlay(target, await overlayFor(doc, target, l));
    }
    return output(doc, `${name}-${mode === 'sign' ? 'signed' : 'edited'}.pdf`);
  });

  return (
    <>
      <Dropzone accept=".pdf" onFiles={load} />
      {view && (
        <>
          <div className="pt-toolbar pt-sticky">
            {TOOLS[mode].map(([id, Icon, label]) => (
              <button
                key={id}
                type="button"
                className={`pt-btn${active === id ? ' is-on' : ''}`}
                onClick={() => {
                  setActive(id);
                  setStamp(null);
                  if (id === 'sign') setPad(true);
                }}
              >
                <Icon size={15} /> {label}
              </button>
            ))}
            {active === 'image' && <input type="file" accept="image/png,image/jpeg,image/webp" onChange={async (e) => e.target.files[0] && setStamp(await createImageBitmap(e.target.files[0]))} />}
            {(active === 'text') && (
              <>
                <input className="pt-grow" value={text} onChange={(e) => setText(e.target.value)} placeholder="Type text, then tap the page" />
                <input type="number" min="6" max="96" value={size} onChange={(e) => setSize(e.target.value)} aria-label="Text size" />
              </>
            )}
            {['text', 'draw', 'rect'].includes(active) && <input type="color" value={color} onChange={(e) => setColor(e.target.value)} aria-label="Colour" />}
            {mode !== 'crop' && <button type="button" className="pt-btn" disabled={!list.length} onClick={() => { setList(list.slice(0, -1)); setPicked(null); }}><Undo2 size={15} /> Undo</button>}
            {picked !== null && <button type="button" className="pt-btn" onClick={() => { setList(list.filter((_, i) => i !== picked)); setPicked(null); }}><Trash2 size={15} /> Delete</button>}
          </div>
          {stamp && <p className="pt-note">Tap the page where it should go.</p>}

          {mode === 'redact' && <p className="pt-note">Check every page before saving: automatic marking can miss text split across lines, and scanned pages must be marked by hand.</p>}
          {mode === 'redact' && (
            <div className="pt-toolbar">
              <input className="pt-grow" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Find text to redact" />
              <button type="button" className="pt-btn" onClick={() => smartMark('text')}>Mark all</button>
              <button type="button" className="pt-btn" onClick={() => smartMark('email')}>Emails</button>
              <button type="button" className="pt-btn" onClick={() => smartMark('phone')}>Phone numbers</button>
              <button type="button" className="pt-btn" onClick={() => smartMark('card')}>Card numbers</button>
              <button type="button" className="pt-btn" onClick={() => setMarks({})}>Clear all</button>
            </div>
          )}

          <div className="pt-pager">
            <button type="button" className="pt-btn" disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="Previous page"><ChevronLeft size={16} /></button>
            <span>Page {page} / {view.numPages}</span>
            <button type="button" className="pt-btn" disabled={page >= view.numPages} onClick={() => setPage(page + 1)} aria-label="Next page"><ChevronRight size={16} /></button>
          </div>
          <div className="pt-stage">
            <canvas ref={base} />
            <canvas ref={layer} className="pt-layer" onPointerDown={down} onPointerMove={move} onPointerUp={() => { gesture.current = null; }} />
          </div>

          {mode === 'crop' && (
            <label className="pt-field">
              <span>Apply to</span>
              <select value={scope} onChange={(e) => setScope(e.target.value)}>
                <option value="all">All pages</option>
                <option value="current">Only the marked page</option>
              </select>
            </label>
          )}
          <button type="button" className="pt-btn pt-primary pt-go" disabled={!marked.length || !!job.busy} onClick={save}>{tool.name}</button>
        </>
      )}
      <Status job={job} />
      {pad && <SignaturePad onClose={() => setPad(false)} onDone={async (canvas) => { setStamp(await createImageBitmap(canvas)); setPad(false); }} />}
    </>
  );
}
