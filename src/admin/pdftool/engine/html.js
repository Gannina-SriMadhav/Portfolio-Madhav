/** HTML → PDF: sanitise, lay out on A4 pages in the browser (so every script/language renders), then snapshot. */
import DOMPurify from 'dompurify';
import html2canvas from 'html2canvas';
import { PDFDocument, canvasBytes } from './pdf';

const PAD = 56;
const SIZES = { portrait: [794, 1123], landscape: [1123, 794] };

export async function htmlToPdf(html, { orientation = 'portrait' } = {}, progress = () => {}) {
  const [W, H] = SIZES[orientation];
  // Uploaded markup is untrusted: strip scripts, event handlers, forms and frames before it touches the page.
  const clean = DOMPurify.sanitize(html, { FORBID_TAGS: ['form', 'input', 'button', 'iframe', 'object', 'embed', 'video', 'audio'], ADD_TAGS: ['style'], FORCE_BODY: true });

  const stage = document.createElement('div');
  stage.style.cssText = 'position:fixed;left:-20000px;top:0;';
  const shadowSafe = document.createElement('div');
  stage.appendChild(shadowSafe);
  document.body.appendChild(stage);

  const source = document.createElement('div');
  source.innerHTML = clean;
  // A document's own <style> must not restyle the app: scope each rule to the page element.
  source.querySelectorAll('style').forEach((s) => {
    s.textContent = s.textContent.replace(/(^|\})\s*([^{}@]+)\{/g, (m, close, sel) => `${close} ${sel.split(',').map((x) => `.pt-doc ${x.trim().replace(/^(html|body)\b/i, '')}`).join(',')} {`);
  });
  const styles = [...source.querySelectorAll('style')];
  const blocks = [...source.childNodes].filter((n) => !(n.nodeName === 'STYLE') && (n.nodeType === 1 || n.textContent.trim()));

  const newPage = () => {
    const page = document.createElement('div');
    page.className = 'pt-doc';
    page.style.cssText = `width:${W}px;padding:${PAD}px;`;
    styles.forEach((s) => page.appendChild(s.cloneNode(true)));
    const body = document.createElement('div');
    page.appendChild(body);
    shadowSafe.appendChild(page);
    return { page, body };
  };

  try {
    const pages = [];
    let current = newPage();
    pages.push(current);
    for (const node of blocks) {
      const copy = node.cloneNode(true);
      current.body.appendChild(copy);
      if (current.body.offsetHeight > H - PAD * 2 && current.body.childNodes.length > 1) {
        current.body.removeChild(copy);
        current = newPage();
        pages.push(current);
        current.body.appendChild(copy);
      }
    }
    await Promise.all([...stage.querySelectorAll('img')].map((img) => img.decode().catch(() => {})));

    const pdf = await PDFDocument.create();
    for (let i = 0; i < pages.length; i += 1) {
      progress(`Rendering page ${i + 1} of ${pages.length}`);
      const shot = await html2canvas(pages[i].page, { scale: 1.6, backgroundColor: '#fff', useCORS: true, logging: false });
      // A single block taller than a page (long table, big image) is sliced.
      const sliceHeight = Math.round((H / W) * shot.width);
      for (let y = 0; y < shot.height - 4; y += sliceHeight) {
        const slice = document.createElement('canvas');
        slice.width = shot.width;
        slice.height = sliceHeight;
        const ctx = slice.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, slice.width, slice.height);
        ctx.drawImage(shot, 0, -y);
        const image = await pdf.embedJpg(await canvasBytes(slice, 'image/jpeg', 0.92));
        pdf.addPage([W * 0.75, H * 0.75]).drawImage(image, { x: 0, y: 0, width: W * 0.75, height: H * 0.75 });
      }
    }
    return pdf;
  } finally {
    stage.remove();
  }
}

export const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
