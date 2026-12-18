/** Office / image / text conversions. Heavy libraries are imported only when a tool is actually used. */
import JSZip from 'jszip';
import { PDFDocument, allText, baseName, canvasBlob, canvasBytes, openView, output, renderPage, textLines, lineText } from './pdf';
import { escapeHtml, htmlToPdf } from './html';

/* ── to PDF ─────────────────────────────────────────────────────────────── */

/** Any browser-readable image → JPEG/PNG bytes (handles webp, gif, bmp and phone rotation). */
const imageData = async (file) => {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => {
    throw new Error(`"${file.name}" is not an image this browser can read.`);
  });
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext('2d');
  const png = file.type === 'image/png';
  if (!png) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
  ctx.drawImage(bitmap, 0, 0);
  return { png, width: canvas.width, height: canvas.height, bytes: await canvasBytes(canvas, png ? 'image/png' : 'image/jpeg', 0.92) };
};

export async function imagesToPdf(files, { size = 'a4', orientation = 'auto', margin = 'none', merge = true }) {
  const gap = { none: 0, small: 20, big: 48 }[margin];
  const add = async (doc, file) => {
    const img = await imageData(file);
    const image = img.png ? await doc.embedPng(img.bytes) : await doc.embedJpg(img.bytes);
    let [w, h] = size === 'a4' ? [595.28, 841.89] : size === 'letter' ? [612, 792] : [img.width * 0.75 + gap * 2, img.height * 0.75 + gap * 2];
    if (size !== 'fit') {
      const landscape = orientation === 'landscape' || (orientation === 'auto' && img.width > img.height);
      if (landscape) [w, h] = [h, w];
    }
    const scale = Math.min((w - gap * 2) / img.width, (h - gap * 2) / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    doc.addPage([w, h]).drawImage(image, { x: (w - dw) / 2, y: (h - dh) / 2, width: dw, height: dh });
  };
  if (merge || files.length === 1) {
    const doc = await PDFDocument.create();
    for (const f of files) await add(doc, f);
    return [await output(doc, `${baseName(files[0].name)}.pdf`)];
  }
  const out = [];
  for (const f of files) {
    const doc = await PDFDocument.create();
    await add(doc, f);
    out.push(await output(doc, `${baseName(f.name)}.pdf`));
  }
  return out;
}

export async function wordToPdf(file, opts, progress) {
  if (!/\.docx$/i.test(file.name)) throw new Error('Only .docx files are supported (save old .doc files as .docx first).');
  const mammoth = await import('mammoth');
  const { value } = await (mammoth.default || mammoth).convertToHtml({ arrayBuffer: await file.arrayBuffer() });
  return output(await htmlToPdf(value || '<p></p>', opts, progress), `${baseName(file.name)}.pdf`);
}

export async function excelToPdf(file, opts, progress) {
  let sheets = '';
  if (/\.csv$/i.test(file.name)) {
    const rows = (await file.text()).split(/\r?\n/).map((r) => r.match(/("([^"]|"")*"|[^,]*)(,|$)/g)?.slice(0, -1).map((c) => c.replace(/,$/, '').replace(/^"|"$/g, '').replace(/""/g, '"')) || []);
    sheets = `<table>${rows.map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(c)}</td>`).join('')}</tr>`).join('')}</table>`;
  } else {
    if (!/\.xlsx$/i.test(file.name)) throw new Error('Use an .xlsx or .csv file.');
    const ExcelJS = (await import('exceljs')).default;
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(await file.arrayBuffer());
    book.eachSheet((ws) => {
      const rows = [];
      ws.eachRow({ includeEmpty: true }, (row) => {
        const cells = [];
        for (let c = 1; c <= ws.columnCount; c += 1) cells.push(`<td>${escapeHtml(row.getCell(c).text ?? '')}</td>`);
        rows.push(`<tr>${cells.join('')}</tr>`);
      });
      // Rows are chunked so long sheets paginate between rows.
      sheets += `<h2>${escapeHtml(ws.name)}</h2>`;
      for (let i = 0; i < rows.length; i += 20) sheets += `<table>${rows.slice(i, i + 20).join('')}</table>`;
    });
  }
  return output(await htmlToPdf(sheets || '<p>Empty sheet</p>', opts, progress), `${baseName(file.name)}.pdf`);
}

export async function pptToPdf(file, opts, progress) {
  if (!/\.pptx$/i.test(file.name)) throw new Error('Only .pptx files are supported.');
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const num = (n) => Number(n.match(/(\d+)\.xml$/)[1]);
  const slides = Object.keys(zip.files).filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a, b) => num(a) - num(b));
  if (!slides.length) throw new Error('No slides found.');
  const parse = (s) => new DOMParser().parseFromString(s, 'application/xml');
  const doc = await PDFDocument.create();
  for (let i = 0; i < slides.length; i += 1) {
    progress(`Slide ${i + 1} of ${slides.length}`);
    const xml = parse(await zip.file(slides[i]).async('string'));
    const texts = [...xml.getElementsByTagName('a:p')]
      .map((p) => [...p.getElementsByTagName('a:t')].map((t) => t.textContent).join(''))
      .filter(Boolean);
    let images = '';
    const rels = zip.file(slides[i].replace('slides/', 'slides/_rels/') + '.rels');
    if (rels) {
      for (const rel of parse(await rels.async('string')).getElementsByTagName('Relationship')) {
        const target = rel.getAttribute('Target');
        const ext = target.split('.').pop().toLowerCase();
        if (!['png', 'jpg', 'jpeg', 'gif'].includes(ext)) continue;
        const media = zip.file(`ppt/${target.replace('../', '')}`);
        if (media) images += `<img style="max-width:48%;max-height:320px;margin:4px" src="data:image/${ext === 'jpg' ? 'jpeg' : ext};base64,${await media.async('base64')}">`;
      }
    }
    const html = `<div>${texts.map((t, k) => (k === 0 ? `<h1>${escapeHtml(t)}</h1>` : `<p style="font-size:20px">${escapeHtml(t)}</p>`)).join('')}${images}</div>`;
    const page = await htmlToPdf(html, { orientation: 'landscape' });
    (await doc.copyPages(page, page.getPageIndices())).forEach((p) => doc.addPage(p));
  }
  return output(doc, `${baseName(file.name)}.pdf`);
}

/* ── from PDF ───────────────────────────────────────────────────────────── */

export async function pdfToJpg(file, { quality = 'normal' }, progress) {
  const view = await openView(file);
  const scale = quality === 'high' ? 3 : 1.6;
  const out = [];
  for (let n = 1; n <= view.numPages; n += 1) {
    progress(`Page ${n} of ${view.numPages}`);
    out.push({ name: `${baseName(file.name)}-${n}.jpg`, blob: await canvasBlob(await renderPage(view, n, scale), 'image/jpeg', 0.92) });
  }
  return out;
}

const noText = () => new Error('No selectable text found. This looks like a scan: run OCR PDF first.');

export async function pdfToWord(file) {
  const docx = await import('docx');
  const view = await openView(file);
  const sections = [];
  let found = false;
  for (let n = 1; n <= view.numPages; n += 1) {
    const lines = await textLines(view, n);
    if (lines.length) found = true;
    sections.push({
      children: lines.map((l) => new docx.Paragraph({ children: [new docx.TextRun({ text: lineText(l), size: Math.round(Math.min(36, Math.max(7, l.size)) * 2) })] })),
    });
  }
  if (!found) throw noText();
  return { name: `${baseName(file.name)}.docx`, blob: await docx.Packer.toBlob(new docx.Document({ sections })) };
}

export async function pdfToPpt(file, opts, progress) {
  const Pptx = (await import('pptxgenjs')).default;
  const view = await openView(file);
  const deck = new Pptx();
  const first = (await view.getPage(1)).getViewport({ scale: 1 });
  const W = 10;
  const H = (first.height / first.width) * W;
  deck.defineLayout({ name: 'PDF', width: W, height: H });
  deck.layout = 'PDF';
  for (let n = 1; n <= view.numPages; n += 1) {
    progress(`Page ${n} of ${view.numPages}`);
    const canvas = await renderPage(view, n, 2);
    const ratio = canvas.height / canvas.width;
    const w = ratio > H / W ? H / ratio : W;
    deck.addSlide().addImage({ data: canvas.toDataURL('image/jpeg', 0.9), x: (W - w) / 2, y: (H - w * ratio) / 2, w, h: w * ratio });
  }
  return { name: `${baseName(file.name)}.pptx`, blob: await deck.write({ outputType: 'blob' }) };
}

export async function pdfToExcel(file) {
  const ExcelJS = (await import('exceljs')).default;
  const view = await openView(file);
  const book = new ExcelJS.Workbook();
  let found = false;
  for (let n = 1; n <= view.numPages; n += 1) {
    const lines = await textLines(view, n);
    if (lines.length) found = true;
    // Column positions = clustered x starts across the page.
    const cols = [];
    lines.flatMap((l) => l.cells.map((c) => c.x)).sort((a, b) => a - b).forEach((x) => { if (!cols.length || x - cols[cols.length - 1] > 18) cols.push(x); });
    const sheet = book.addWorksheet(`Page ${n}`);
    lines.forEach((l) => {
      const row = [];
      l.cells.forEach((c) => {
        let k = cols.findLastIndex((x) => x <= c.x + 1);
        while (row[k] !== undefined) k += 1;
        const plain = c.str.trim().replace(/,(?=\d{3}\b)/g, '');
        row[k] = /^-?\d+(\.\d+)?$/.test(plain) && plain.length < 15 && !/^0\d/.test(plain) ? Number(plain) : c.str.trim();
      });
      sheet.addRow(Array.from(row, (v) => v ?? null));
    });
    sheet.columns.forEach((c) => { c.width = 18; });
  }
  if (!found) throw noText();
  return { name: `${baseName(file.name)}.xlsx`, blob: new Blob([await book.xlsx.writeBuffer()]) };
}

export async function pdfToMarkdown(file) {
  const view = await openView(file);
  const pages = [];
  const sizes = [];
  for (let n = 1; n <= view.numPages; n += 1) {
    const lines = await textLines(view, n);
    pages.push(lines);
    lines.forEach((l) => sizes.push(Math.round(l.size)));
  }
  if (!sizes.length) throw noText();
  const body = sizes.sort((a, b) => a - b)[Math.floor(sizes.length / 2)];
  const md = pages
    .map((lines) => {
      let out = '';
      let prev = null;
      for (const l of lines) {
        const text = lineText(l);
        const ratio = l.size / body;
        const gap = prev ? prev.y - l.y > l.size * 1.8 : false;
        if (ratio >= 1.7) out += `\n\n# ${text}\n`;
        else if (ratio >= 1.35) out += `\n\n## ${text}\n`;
        else if (ratio >= 1.15) out += `\n\n### ${text}\n`;
        else if (/^[•●▪‣-]\s*/.test(text)) out += `\n- ${text.replace(/^[•●▪‣-]\s*/, '')}`;
        else out += (gap || !out ? '\n\n' : ' ') + text;
        prev = l;
      }
      return out.trim();
    })
    .join('\n\n---\n\n');
  return { name: `${baseName(file.name)}.md`, blob: new Blob([md], { type: 'text/markdown' }) };
}

/** The browser's on-device models can stall while downloading: never leave the tool hanging. */
const within = (promise, ms, message) =>
  Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error(message)), ms))]);

/* ── intelligence ───────────────────────────────────────────────────────── */

const fullText = async (file) => {
  const text = (await allText(await openView(file))).join('\n').trim();
  if (!text) throw noText();
  return text;
};

const STOP = new Set('the a an and or of to in for on is are was were be been with that this it as at by from we you they he she his her their our not but if then than so such can will would may might should could has have had do does did into over also more most other some any all each which who whom what when where how there here its about'.split(' '));

/** Offline fallback: keep the sentences that carry the most frequent words. */
const keySentences = (text, count) => {
  const sentences = text.replace(/\s+/g, ' ').split(/(?<=[.!?।])\s+/).filter((s) => s.length > 30 && s.length < 500);
  if (!sentences.length) return text.slice(0, 1200);
  const words = (s) => s.toLowerCase().match(/\p{L}{3,}/gu)?.filter((w) => !STOP.has(w)) || [];
  const freq = new Map();
  sentences.forEach((s) => words(s).forEach((w) => freq.set(w, (freq.get(w) || 0) + 1)));
  return sentences
    .map((s, i) => ({ s, i, score: words(s).reduce((n, w) => n + freq.get(w), 0) / Math.sqrt(words(s).length + 1) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, count)
    .sort((a, b) => a.i - b.i)
    .map((x) => `- ${x.s}`)
    .join('\n');
};

export async function summarize(file, { length = 'medium' }, progress) {
  const text = await fullText(file);
  let summary = '';
  let by = 'Key sentences picked from the document (on-device, not AI-written)';
  if ('Summarizer' in self) {
    try {
      progress('Using the browser’s built-in AI…');
      const options = { type: 'key-points', format: 'plain-text', length };
      if ((await self.Summarizer.availability?.(options)) !== 'available') throw new Error('model not ready');
      const ai = await within(self.Summarizer.create(options), 15000, 'timeout');
      summary = await within(ai.summarize(text.slice(0, 12000)), 60000, 'timeout');
      by = 'Written by the browser’s built-in AI (first part of long documents)';
    } catch {
      summary = '';
    }
  }
  if (!summary) summary = keySentences(text, { short: 4, medium: 8, long: 14 }[length]);
  return { name: `${baseName(file.name)}-summary.txt`, blob: new Blob([`${by}\n\n${summary}\n`], { type: 'text/plain' }), preview: `${by}\n\n${summary}` };
}

export async function translatePdf(file, { from = 'en', to = 'te' }, progress) {
  if (!('Translator' in self)) throw new Error('Translation needs the built-in translator, available in recent desktop Chrome or Edge. This browser does not have it.');
  if (from === to) throw new Error('Choose two different languages.');
  const text = await fullText(file);
  progress('Preparing the language pack…');
  const pair = { sourceLanguage: from, targetLanguage: to };
  if ((await self.Translator.availability?.(pair)) === 'unavailable') throw new Error('This browser cannot translate that language pair.');
  const translator = await within(self.Translator.create(pair), 90000, 'The language pack did not finish downloading. Check your connection and try again.');
  const lines = text.split('\n');
  const out = [];
  for (let i = 0; i < lines.length; i += 1) {
    if (i % 10 === 0) progress(`Translating line ${i + 1} of ${lines.length}`);
    out.push(lines[i].trim() ? await translator.translate(lines[i]) : '');
  }
  const result = out.join('\n');
  return { name: `${baseName(file.name)}-${to}.txt`, blob: new Blob([result], { type: 'text/plain' }), preview: result.slice(0, 3000) };
}
