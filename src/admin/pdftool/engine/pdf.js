/** Shared PDF helpers. Everything runs in the browser; files are never uploaded. */
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { PDFDocument, degrees } from '@cantoo/pdf-lib';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
const CDN = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${pdfjs.version}`;

export { pdfjs, PDFDocument, degrees };

export const baseName = (name) => name.replace(/\.[^.]+$/, '');
export const pdfBlob = (bytes) => new Blob([bytes], { type: 'application/pdf' });
export const output = async (doc, name) => ({ name, blob: pdfBlob(await doc.save()) });

/** pdf.js document (for rendering and text). */
export const openView = async (file, password) =>
  pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    password,
    standardFontDataUrl: `${CDN}/standard_fonts/`,
    cMapUrl: `${CDN}/cmaps/`,
    cMapPacked: true,
  }).promise;

/** pdf-lib document (for editing). */
export const openEdit = async (file) => {
  const bytes = await file.arrayBuffer();
  try {
    return await PDFDocument.load(bytes);
  } catch (err) {
    if (/encrypted/i.test(err.message)) throw new Error(`"${file.name}" is password protected. Use Unlock PDF first.`, { cause: err });
    throw new Error(`"${file.name}" could not be read. Try Repair PDF.`, { cause: err });
  }
};

export const renderPage = async (view, number, scale = 1.5, rotation) => {
  const page = await view.getPage(number);
  const viewport = page.getViewport({ scale, ...(rotation === undefined ? {} : { rotation: (page.rotate + rotation) % 360 }) });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvas, canvasContext: ctx, viewport }).promise;
  return canvas;
};

export const canvasBlob = (canvas, type = 'image/png', quality) =>
  new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('This page is too large for this device.'))), type, quality));

export const canvasBytes = async (canvas, type, quality) => new Uint8Array(await (await canvasBlob(canvas, type, quality)).arrayBuffer());

/** Text of one page as visual lines: [{ y, size, cells: [{ x, str }] }], top to bottom. */
export const textLines = async (view, number) => {
  const page = await view.getPage(number);
  const { items } = await page.getTextContent();
  const lines = [];
  for (const it of items) {
    if (!it.str?.trim()) continue;
    const x = it.transform[4];
    const y = it.transform[5];
    const size = Math.hypot(it.transform[2], it.transform[3]) || 10;
    let line = lines.find((l) => Math.abs(l.y - y) < size * 0.5);
    if (!line) lines.push((line = { y, size, parts: [] }));
    line.parts.push({ x, str: it.str, w: it.width, size });
  }
  return lines
    .sort((a, b) => b.y - a.y)
    .map((l) => {
      const cells = [];
      let end = -Infinity;
      for (const p of l.parts.sort((a, b) => a.x - b.x)) {
        if (p.x - end > p.size * 1.6 || !cells.length) cells.push({ x: p.x, str: p.str });
        else cells[cells.length - 1].str += (p.x - end > p.size * 0.15 ? ' ' : '') + p.str;
        end = p.x + p.w;
      }
      return { y: l.y, size: l.size, cells };
    });
};

export const lineText = (l) => l.cells.map((c) => c.str.trim()).join(' ');

export const allText = async (view) => {
  const pages = [];
  for (let n = 1; n <= view.numPages; n += 1) pages.push((await textLines(view, n)).map(lineText).join('\n'));
  return pages;
};

/** "1-3, 5" → [[0,1,2],[4]] (0-based, validated against page count). */
export const parseRanges = (text, count) => {
  const groups = String(text)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((part) => {
      const m = part.match(/^(\d+)(?:\s*-\s*(\d+))?$/);
      if (!m) throw new Error(`"${part}" is not a page or range.`);
      const a = Number(m[1]);
      const b = Number(m[2] || m[1]);
      if (a < 1 || b > count || a > b) throw new Error(`Range ${part} is outside 1-${count}.`);
      return Array.from({ length: b - a + 1 }, (_, i) => a - 1 + i);
    });
  if (!groups.length) throw new Error('Enter at least one page or range.');
  return groups;
};

/** Size of a page as the reader sees it (rotation applied). */
export const viewSize = (page) => {
  const { width, height } = page.getCropBox();
  const r = ((page.getRotation().angle % 360) + 360) % 360;
  return r % 180 ? { width: height, height: width, r } : { width, height, r };
};

/** Draw a full-page transparent image the way the reader sees the page, whatever its rotation. */
export const drawOverlay = (page, image) => {
  const { x, y, width: w, height: h } = page.getCropBox();
  const { r } = viewSize(page);
  const place = {
    0: { x, y, width: w, height: h },
    90: { x: x + w, y, width: h, height: w },
    180: { x: x + w, y: y + h, width: w, height: h },
    270: { x, y: y + h, width: h, height: w },
  }[r] || { x, y, width: w, height: h };
  page.drawImage(image, { ...place, rotate: degrees(r) });
};

export const copyInto = async (target, source, indices) => (await target.copyPages(source, indices)).forEach((p) => target.addPage(p));
