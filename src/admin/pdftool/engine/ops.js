/** PDF-to-PDF operations. */
import { PDFDocument, baseName, canvasBytes, copyInto, degrees, drawOverlay, openEdit, openView, output, parseRanges, pdfBlob, renderPage, viewSize } from './pdf';

export async function merge(files) {
  if (files.length < 2) throw new Error('Add at least two PDFs to merge.');
  const doc = await PDFDocument.create();
  for (const f of files) {
    const src = await openEdit(f);
    await copyInto(doc, src, src.getPageIndices());
  }
  return [await output(doc, 'merged.pdf')];
}

export async function split(file, { mode = 'ranges', ranges, every = 1, pages, mergeAll, maxMb = 1 }, progress) {
  const src = await openEdit(file);
  const count = src.getPageCount();
  const name = baseName(file.name);
  const build = async (indices) => {
    const d = await PDFDocument.create();
    await copyInto(d, src, indices);
    return d;
  };
  let groups;
  if (mode === 'ranges') groups = parseRanges(ranges, count);
  else if (mode === 'fixed') {
    const n = Math.max(1, Math.floor(Number(every) || 1));
    groups = [];
    for (let i = 0; i < count; i += n) groups.push(Array.from({ length: Math.min(n, count - i) }, (_, k) => i + k));
  } else if (mode === 'all') groups = src.getPageIndices().map((i) => [i]);
  else if (mode === 'select') groups = parseRanges(pages, count).flat().map((i) => [i]);
  else {
    // by size: pack pages until the next one would exceed the limit
    const limit = Math.max(0.05, Number(maxMb) || 1) * 1024 * 1024;
    groups = [];
    let current = [];
    for (let i = 0; i < count; i += 1) {
      progress(`Measuring page ${i + 1} of ${count}`);
      const trial = await (await build([...current, i])).save();
      if (trial.length > limit && current.length) { groups.push(current); current = [i]; } else current.push(i);
    }
    groups.push(current);
  }
  if (mergeAll && (mode === 'ranges' || mode === 'select')) return [await output(await build(groups.flat()), `${name}-extracted.pdf`)];
  const out = [];
  for (const g of groups) out.push(await output(await build(g), `${name}-${g.length === 1 ? g[0] + 1 : `${g[0] + 1}-${g[g.length - 1] + 1}`}.pdf`));
  return out;
}

/** pages: [{ source: index|null (blank), rotate }] — used by Organize / Remove / Extract. */
export async function assemble(file, pages, suffix) {
  if (!pages.length) throw new Error('The result would have no pages.');
  const src = await openEdit(file);
  const doc = await PDFDocument.create();
  for (const p of pages) {
    if (p.source === null) { doc.addPage(); continue; }
    const [copy] = await doc.copyPages(src, [p.source]);
    if (p.rotate) copy.setRotation(degrees((copy.getRotation().angle + p.rotate) % 360));
    doc.addPage(copy);
  }
  return output(doc, `${baseName(file.name)}-${suffix}.pdf`);
}

export async function rotate(file, { angle = '90' }) {
  const doc = await openEdit(file);
  doc.getPages().forEach((p) => p.setRotation(degrees((p.getRotation().angle + Number(angle)) % 360)));
  return output(doc, `${baseName(file.name)}-rotated.pdf`);
}

/** Rebuild every page as a JPEG: the only reliable way to shrink scans in the browser. */
export async function rasterize(file, scale, quality, progress) {
  const view = await openView(file);
  const doc = await PDFDocument.create();
  for (let n = 1; n <= view.numPages; n += 1) {
    progress(`Page ${n} of ${view.numPages}`);
    const { width, height } = (await view.getPage(n)).getViewport({ scale: 1 });
    const image = await doc.embedJpg(await canvasBytes(await renderPage(view, n, scale), 'image/jpeg', quality));
    doc.addPage([width, height]).drawImage(image, { x: 0, y: 0, width, height });
  }
  return doc;
}

export async function compress(file, { level = 'recommended' }, progress) {
  const name = `${baseName(file.name)}-compressed.pdf`;
  let best;
  if (level === 'less') best = await (await openEdit(file)).save({ useObjectStreams: true });
  else {
    const [scale, quality] = level === 'extreme' ? [1, 0.5] : [1.6, 0.72];
    best = await (await rasterize(file, scale, quality, progress)).save();
  }
  const before = file.size;
  if (best.length >= before) {
    return { name, blob: pdfBlob(await file.arrayBuffer()), note: 'This file is already well compressed, so it was left unchanged.' };
  }
  const note = `${Math.round((1 - best.length / before) * 100)}% smaller.${level === 'less' ? '' : ' Pages are now images, so text can no longer be selected.'}`;
  return { name, blob: pdfBlob(best), note };
}

export async function repair(file, opts, progress) {
  const name = `${baseName(file.name)}-repaired.pdf`;
  try {
    const src = await PDFDocument.load(await file.arrayBuffer(), { throwOnInvalidObject: false, ignoreEncryption: false });
    const doc = await PDFDocument.create();
    await copyInto(doc, src, src.getPageIndices());
    return { ...(await output(doc, name)), note: `Recovered ${doc.getPageCount()} page(s).` };
  } catch {
    try {
      const doc = await rasterize(file, 2, 0.9, progress);
      return { ...(await output(doc, name)), note: `Recovered ${doc.getPageCount()} page(s) as images.` };
    } catch {
      throw new Error('This file is too damaged to recover.');
    }
  }
}

export async function protect(file, { password = '', confirm = '' }) {
  if (password.length < 4) throw new Error('Use a password of at least 4 characters.');
  if (password !== confirm) throw new Error('The passwords do not match.');
  const doc = await openEdit(file);
  await doc.encrypt({ userPassword: password, ownerPassword: password, permissions: { printing: 'highResolution', copying: false, modifying: false } });
  return output(doc, `${baseName(file.name)}-protected.pdf`);
}

export async function unlock(file, { password = '' }) {
  let src;
  try {
    src = await PDFDocument.load(await file.arrayBuffer(), { password });
  } catch (err) {
    throw new Error(/password/i.test(err.message) ? 'That password is not correct.' : 'This file could not be unlocked.', { cause: err });
  }
  // Copying into a new document drops the encryption entry.
  const doc = await PDFDocument.create();
  await copyInto(doc, src, src.getPageIndices());
  return output(doc, `${baseName(file.name)}-unlocked.pdf`);
}

/* ── page numbers and watermark: drawn on a canvas so any language and font works ── */

const overlayCanvas = (width, height, k = 2) => {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * k);
  canvas.height = Math.round(height * k);
  const ctx = canvas.getContext('2d');
  ctx.scale(k, k);
  return { canvas, ctx };
};

const FONTS = { sans: 'Arial, sans-serif', serif: '"Times New Roman", serif', mono: '"Courier New", monospace', impact: 'Impact, sans-serif' };

export async function pageNumbers(file, o) {
  const { position = 'bottom-center', margin = 'recommended', first = 1, from = 1, to, format = '{n}', custom = '', font = 'sans', size = 12, color = '#000000' } = o;
  const doc = await openEdit(file);
  const pages = doc.getPages();
  const start = Math.max(1, Number(from) || 1);
  const end = Math.min(pages.length, Number(to) || pages.length);
  if (start > end) throw new Error('The page range is empty.');
  const pad = { small: 14, recommended: 28, big: 52 }[margin];
  const template = format === 'custom' ? custom || '{n}' : format;
  const [v, h] = position.split('-');
  for (let i = start; i <= end; i += 1) {
    const page = pages[i - 1];
    const { width, height } = viewSize(page);
    const { canvas, ctx } = overlayCanvas(width, height);
    const number = Number(first) + (i - start);
    const text = template.replaceAll('{n}', number).replaceAll('{p}', Number(first) + (end - start));
    ctx.font = `${Number(size)}px ${FONTS[font]}`;
    ctx.fillStyle = color;
    ctx.textAlign = h === 'left' ? 'left' : h === 'right' ? 'right' : 'center';
    ctx.textBaseline = v === 'top' ? 'top' : 'bottom';
    ctx.fillText(text, h === 'left' ? pad : h === 'right' ? width - pad : width / 2, v === 'top' ? pad : height - pad);
    drawOverlay(page, await doc.embedPng(await canvasBytes(canvas)));
  }
  return output(doc, `${baseName(file.name)}-numbered.pdf`);
}

export async function watermark(file, o) {
  const { type = 'text', text = '', image, font = 'sans', size = 60, color = '#e10600', position = 'center', opacity = '0.5', angle = '45', from = 1, to, layer = 'over' } = o;
  if (type === 'text' && !text.trim()) throw new Error('Enter the watermark text.');
  if (type === 'image' && !image) throw new Error('Choose the watermark image.');
  const bitmap = type === 'image' ? await createImageBitmap(image) : null;
  const doc = await openEdit(file);
  const pages = doc.getPages();
  const cache = new Map();
  const end = Math.min(pages.length, Number(to) || pages.length);
  for (let i = Math.max(1, Number(from) || 1); i <= end; i += 1) {
    const page = pages[i - 1];
    const { width, height } = viewSize(page);
    const key = `${width}x${height}`;
    if (!cache.has(key)) {
      const { canvas, ctx } = overlayCanvas(width, height, 1.6);
      ctx.globalAlpha = Number(opacity);
      ctx.font = `bold ${Number(size)}px ${FONTS[font]}`;
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const w = bitmap ? Math.min(width * 0.4, bitmap.width) : ctx.measureText(text).width;
      const h = bitmap ? (w * bitmap.height) / bitmap.width : Number(size);
      const stamp = (x, y) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate((-Number(angle) * Math.PI) / 180);
        if (bitmap) ctx.drawImage(bitmap, -w / 2, -h / 2, w, h);
        else ctx.fillText(text, 0, 0);
        ctx.restore();
      };
      if (position === 'mosaic') {
        for (let y = h * 1.5; y < height + h; y += Math.max(h * 3, 120)) for (let x = w / 2; x < width + w; x += w + 60) stamp(x, y);
      } else {
        const [v, hz] = position === 'center' ? ['middle', 'center'] : position.split('-');
        // half-extent of the rotated stamp, so corner positions stay on the page
        const a = (Number(angle) * Math.PI) / 180;
        const ex = (Math.abs(w * Math.cos(a)) + Math.abs(h * Math.sin(a))) / 2 + 20;
        const ey = (Math.abs(w * Math.sin(a)) + Math.abs(h * Math.cos(a))) / 2 + 20;
        stamp(hz === 'left' ? ex : hz === 'right' ? width - ex : width / 2, v === 'top' ? ey : v === 'bottom' ? height - ey : height / 2);
      }
      cache.set(key, await doc.embedPng(await canvasBytes(canvas)));
    }
    drawOverlay(page, cache.get(key));
    if (layer === 'below') {
      // move the stamp's content stream in front of the page content
      const contents = page.node.Contents();
      if (contents?.size?.() > 1) {
        const last = contents.get(contents.size() - 1);
        contents.remove(contents.size() - 1);
        contents.insert(0, last);
      }
    }
  }
  return output(doc, `${baseName(file.name)}-watermarked.pdf`);
}

export async function ocr(file, { lang = 'eng' }, progress) {
  const { createWorker } = await import('tesseract.js');
  progress('Loading the text recogniser (first time downloads the language)…');
  const worker = await createWorker(lang);
  try {
    const view = await openView(file);
    const doc = await PDFDocument.create();
    let text = '';
    for (let n = 1; n <= view.numPages; n += 1) {
      progress(`Reading page ${n} of ${view.numPages}`);
      const canvas = await renderPage(view, n, 2);
      const { data } = await worker.recognize(canvas, {}, { text: true, pdf: true });
      text += `${data.text}\n`;
      const layer = await PDFDocument.load(new Uint8Array(data.pdf));
      await copyInto(doc, layer, layer.getPageIndices());
    }
    const name = baseName(file.name);
    return [await output(doc, `${name}-searchable.pdf`), { name: `${name}.txt`, blob: new Blob([text], { type: 'text/plain' }) }];
  } finally {
    await worker.terminate();
  }
}
