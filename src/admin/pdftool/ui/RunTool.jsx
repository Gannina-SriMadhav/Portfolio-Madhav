/** Generic screens: upload → options → run → download. Also HTML, Compare and Forms. */
import { useState } from 'react';
import { Dropzone, FileList, Status, useJob } from './common';
import { baseName, openEdit, openView, output, renderPage, textLines, lineText } from '../engine/pdf';
import { htmlToPdf } from '../engine/html';

const defaults = (fields) => Object.fromEntries(fields.map((f) => [f.key, f.def ?? '']));

function Options({ fields, values, set }) {
  return (
    <div className="pt-options">
      {fields.filter((f) => !f.showIf || f.showIf(values)).map((f) => (
        <label key={f.key} className={f.type === 'checkbox' ? 'pt-check' : 'pt-field'}>
          {f.type === 'checkbox' && <input type="checkbox" checked={values[f.key]} onChange={(e) => set(f.key, e.target.checked)} />}
          <span>{f.label}</span>
          {f.type === 'select' && (
            <select value={values[f.key]} onChange={(e) => set(f.key, e.target.value)}>
              {f.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          )}
          {['text', 'number', 'password', 'color'].includes(f.type) && (
            <input type={f.type} value={values[f.key]} placeholder={f.placeholder} autoComplete="off" onChange={(e) => set(f.key, e.target.value)} />
          )}
          {f.type === 'file' && <input type="file" accept={f.accept} onChange={(e) => set(f.key, e.target.files[0])} />}
        </label>
      ))}
    </div>
  );
}

function useOptions(fields) {
  const [values, setValues] = useState(() => defaults(fields));
  return [values, (k, v) => setValues((prev) => ({ ...prev, [k]: v }))];
}

export function RunTool({ tool }) {
  const [files, setFiles] = useState([]);
  const [values, set] = useOptions(tool.fields);
  const job = useJob();
  return (
    <>
      <Dropzone accept={tool.accept} multiple={tool.multiple} capture={tool.capture} onFiles={(f) => { job.reset(); setFiles((prev) => (tool.multiple ? [...prev, ...f] : f)); }} />
      {files.length > 0 && (
        <>
          <FileList files={files} sortable={tool.sortable} onChange={(f) => { job.reset(); setFiles(f); }} />
          <Options fields={tool.fields} values={values} set={set} />
          <button type="button" className="pt-btn pt-primary pt-go" disabled={!!job.busy} onClick={() => job.run((progress) => tool.run(files, values, progress))}>{tool.action}</button>
        </>
      )}
      <Status job={job} />
    </>
  );
}

export function HtmlTool({ tool }) {
  const [html, setHtml] = useState('');
  const [name, setName] = useState('page');
  const [values, set] = useOptions(tool.fields);
  const job = useJob();
  return (
    <>
      <Dropzone accept={tool.accept} onFiles={async ([f]) => { setName(baseName(f.name)); setHtml(await f.text()); job.reset(); }} label="Select HTML file" />
      <label className="pt-field">
        <span>…or paste HTML</span>
        <textarea rows={8} value={html} onChange={(e) => setHtml(e.target.value)} placeholder="<h1>Title</h1><p>Text</p>" />
      </label>
      <p className="pt-note">Web addresses can’t be converted here: browsers block reading other sites. Save the page as HTML and upload it.</p>
      <Options fields={tool.fields} values={values} set={set} />
      <button type="button" className="pt-btn pt-primary pt-go" disabled={!html.trim() || !!job.busy} onClick={() => job.run(async (p) => output(await htmlToPdf(html, values, p), `${name}.pdf`))}>HTML to PDF</button>
      <Status job={job} />
    </>
  );
}

export function FormsTool() {
  const [file, setFile] = useState(null);
  const [fields, setFields] = useState([]);
  const [values, setValues] = useState({});
  const [flatten, setFlatten] = useState(false);
  const job = useJob();

  const load = async ([f]) => {
    job.reset();
    setFields([]);
    try {
      const form = (await openEdit(f)).getForm();
      const list = form.getFields().map((field) => {
        const name = field.getName();
        if (field.constructor.name.includes('CheckBox') || typeof field.check === 'function') return { name, kind: 'check', value: field.isChecked() };
        if (typeof field.setText === 'function') return { name, kind: 'text', value: field.getText() || '' };
        if (typeof field.getOptions === 'function' && typeof field.select === 'function') {
          const current = field.getSelected?.();
          return { name, kind: 'choice', options: field.getOptions(), value: [current].flat()[0] || '' };
        }
        return null;
      }).filter(Boolean);
      if (!list.length) throw new Error('This PDF has no fillable form fields. Use Edit PDF to type on it instead.');
      setFile(f);
      setFields(list);
      setValues(Object.fromEntries(list.map((x) => [x.name, x.value])));
    } catch (err) {
      job.setError(err.message);
    }
  };

  const save = () => job.run(async () => {
    const doc = await openEdit(file);
    const form = doc.getForm();
    for (const f of fields) {
      const v = values[f.name];
      if (f.kind === 'check') { const box = form.getCheckBox(f.name); if (v) box.check(); else box.uncheck(); }
      else if (f.kind === 'text') form.getTextField(f.name).setText(v || undefined);
      else if (v) form.getField(f.name).select(v);
    }
    try {
      if (flatten) form.flatten();
      return await output(doc, `${baseName(file.name)}-filled.pdf`);
    } catch {
      throw new Error('This form’s font can only take English characters. Use Edit PDF for other languages.');
    }
  });

  return (
    <>
      <Dropzone accept=".pdf" onFiles={load} />
      {fields.length > 0 && (
        <>
          <div className="pt-options">
            {fields.map((f) => (
              <label key={f.name} className={f.kind === 'check' ? 'pt-check' : 'pt-field'}>
                {f.kind === 'check' && <input type="checkbox" checked={!!values[f.name]} onChange={(e) => setValues({ ...values, [f.name]: e.target.checked })} />}
                <span>{f.name}</span>
                {f.kind === 'text' && <input value={values[f.name]} onChange={(e) => setValues({ ...values, [f.name]: e.target.value })} />}
                {f.kind === 'choice' && (
                  <select value={values[f.name]} onChange={(e) => setValues({ ...values, [f.name]: e.target.value })}>
                    <option value="">—</option>
                    {f.options.map((o) => <option key={o} value={o}>{o}</option>)}
                  </select>
                )}
              </label>
            ))}
          </div>
          <label className="pt-check"><input type="checkbox" checked={flatten} onChange={(e) => setFlatten(e.target.checked)} /><span>Lock the answers (flatten)</span></label>
          <button type="button" className="pt-btn pt-primary pt-go" disabled={!!job.busy} onClick={save}>Save form</button>
        </>
      )}
      <Status job={job} />
    </>
  );
}

/** Lines present in `a` but not in `b` (with multiplicity). */
const missing = (a, b) => {
  const count = new Map();
  b.forEach((l) => count.set(l, (count.get(l) || 0) + 1));
  return a.filter((l) => {
    const n = count.get(l) || 0;
    if (n) { count.set(l, n - 1); return false; }
    return true;
  });
};

export function CompareTool() {
  const [a, setA] = useState(null);
  const [b, setB] = useState(null);
  const [mode, setMode] = useState('text');
  const [report, setReport] = useState(null);
  const job = useJob();

  const compare = () => job.run(async (progress) => {
    setReport(null);
    const [va, vb] = [await openView(a), await openView(b)];
    const pages = [];
    const total = Math.max(va.numPages, vb.numPages);
    for (let n = 1; n <= total; n += 1) {
      progress(`Comparing page ${n} of ${total}`);
      const la = n <= va.numPages ? (await textLines(va, n)).map(lineText) : [];
      const lb = n <= vb.numPages ? (await textLines(vb, n)).map(lineText) : [];
      const page = { n, removed: missing(la, lb), added: missing(lb, la) };
      const blank = () => Object.assign(document.createElement('canvas'), { width: 1, height: 1 });
      const ca = n <= va.numPages ? await renderPage(va, n, 1.2) : blank();
      const cb = n <= vb.numPages ? await renderPage(vb, n, 1.2) : blank();
      const w = Math.max(ca.width, cb.width);
      const h = Math.max(ca.height, cb.height);
      const read = (src) => {
        const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
        const ctx = c.getContext('2d', { willReadFrequently: true });
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(src, 0, 0);
        return { c, ctx, data: ctx.getImageData(0, 0, w, h) };
      };
      const x = read(ca);
      const y = read(cb);
      let changed = 0;
      const d = y.data.data;
      const o = x.data.data;
      for (let i = 0; i < d.length; i += 4) {
        if (Math.abs(d[i] - o[i]) + Math.abs(d[i + 1] - o[i + 1]) + Math.abs(d[i + 2] - o[i + 2]) > 60) {
          // red = only in the new version, blue = only in the old one
          const added = d[i] + d[i + 1] + d[i + 2] < o[i] + o[i + 1] + o[i + 2];
          d[i] = added ? 225 : 30;
          d[i + 1] = added ? 6 : 100;
          d[i + 2] = added ? 0 : 230;
          changed += 1;
        }
      }
      y.ctx.putImageData(y.data, 0, 0);
      page.changed = changed;
      page.overlay = y.c.toDataURL('image/jpeg', 0.85);
      pages.push(page);
    }
    setReport(pages);
    return [];
  });

  const changes = report?.reduce((n, p) => n + p.added.length + p.removed.length, 0);
  return (
    <>
      <div className="pt-two">
        <div><h3>Original</h3><Dropzone accept=".pdf" onFiles={([f]) => { setA(f); setReport(null); }} />{a && <p className="pt-note">{a.name}</p>}</div>
        <div><h3>Changed</h3><Dropzone accept=".pdf" onFiles={([f]) => { setB(f); setReport(null); }} />{b && <p className="pt-note">{b.name}</p>}</div>
      </div>
      <button type="button" className="pt-btn pt-primary pt-go" disabled={!a || !b || !!job.busy} onClick={compare}>Compare PDF</button>
      <Status job={job} />
      {report && (
        <>
          <div className="pt-tabs">
            <button type="button" className={mode === 'text' ? 'is-on' : ''} onClick={() => setMode('text')}>Text changes ({changes})</button>
            <button type="button" className={mode === 'overlay' ? 'is-on' : ''} onClick={() => setMode('overlay')}>Visual overlay</button>
          </div>
          {report.map((p) => (
            <section key={p.n} className="pt-diff">
              <h4>Page {p.n}</h4>
              {mode === 'text' ? (
                p.added.length + p.removed.length === 0 ? <p className="pt-note">No text changes.</p> : (
                  <>
                    {p.removed.map((l, i) => <p key={`r${i}`} className="pt-removed">− {l}</p>)}
                    {p.added.map((l, i) => <p key={`a${i}`} className="pt-added">+ {l}</p>)}
                  </>
                )
              ) : (
                <>
                  <p className="pt-note">{p.changed ? 'Red = new, blue = removed.' : 'Pages look identical.'}</p>
                  <img src={p.overlay} alt={`Differences on page ${p.n}`} />
                </>
              )}
            </section>
          ))}
        </>
      )}
    </>
  );
}

