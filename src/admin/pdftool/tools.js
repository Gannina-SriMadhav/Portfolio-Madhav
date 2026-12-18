/**
 * Tool catalogue. `view` picks the screen:
 *   run (files + options) | pages (thumbnail grid) | editor | crop | compare | forms | html | unavailable
 */
import * as ops from './engine/ops';
import * as conv from './engine/convert';

const PDF = '.pdf,application/pdf';
const IMG = 'image/*';
const sel = (key, label, options, def = options[0][0], showIf) => ({ key, label, type: 'select', options, def, showIf });
const txt = (key, label, def = '', showIf, placeholder) => ({ key, label, type: 'text', def, showIf, placeholder });
const num = (key, label, def, showIf) => ({ key, label, type: 'number', def, showIf });
const chk = (key, label, def = false, showIf) => ({ key, label, type: 'checkbox', def, showIf });

const orientation = sel('orientation', 'Orientation', [['portrait', 'Portrait'], ['landscape', 'Landscape']]);
const fonts = sel('font', 'Font', [['sans', 'Arial'], ['serif', 'Times'], ['mono', 'Courier'], ['impact', 'Impact']]);
const imageFields = (size) => [
  sel('size', 'Page size', [['a4', 'A4'], ['letter', 'US Letter'], ['fit', 'Fit to image']], size),
  sel('orientation', 'Orientation', [['auto', 'Automatic'], ['portrait', 'Portrait'], ['landscape', 'Landscape']], 'auto', (o) => o.size !== 'fit'),
  sel('margin', 'Margin', [['none', 'None'], ['small', 'Small'], ['big', 'Big']]),
  chk('merge', 'Merge all images into one PDF', true),
];
/** Run a single-file operation over every uploaded file. */
const each = (fn) => async (files, o, progress) => {
  const out = [];
  for (const f of files) out.push(...[await fn(f, o, progress)].flat());
  return out;
};

const LANGS = [['en', 'English'], ['te', 'Telugu'], ['hi', 'Hindi'], ['ta', 'Tamil'], ['kn', 'Kannada'], ['fr', 'French'], ['de', 'German'], ['es', 'Spanish'], ['ja', 'Japanese'], ['zh', 'Chinese'], ['ar', 'Arabic']];
const OCR_LANGS = [['eng', 'English'], ['tel', 'Telugu'], ['hin', 'Hindi'], ['tam', 'Tamil'], ['kan', 'Kannada'], ['fra', 'French'], ['deu', 'German'], ['spa', 'Spanish']];

export const GROUPS = ['Organize', 'Optimize', 'Convert to PDF', 'Convert from PDF', 'Edit', 'Security', 'Intelligence'];

const tool = (id, group, name, desc, extra) => ({ id, group, name, desc, view: 'run', accept: PDF, multiple: false, fields: [], action: name, ...extra });

export const TOOLS = [
  tool('merge', 'Organize', 'Merge PDF', 'Combine several PDFs in the order you choose.', { multiple: true, sortable: true, run: (f) => ops.merge(f) }),
  tool('split', 'Organize', 'Split PDF', 'Split by ranges, every N pages, single pages or file size.', {
    fields: [
      sel('mode', 'Split mode', [['ranges', 'Custom ranges'], ['fixed', 'Fixed ranges'], ['all', 'Every page'], ['select', 'Selected pages'], ['size', 'By file size']]),
      txt('ranges', 'Ranges', '', (o) => o.mode === 'ranges', 'e.g. 1-3, 4-6'),
      num('every', 'Pages per file', 2, (o) => o.mode === 'fixed'),
      txt('pages', 'Pages', '', (o) => o.mode === 'select', 'e.g. 1, 3, 5-7'),
      num('maxMb', 'Max size per file (MB)', 1, (o) => o.mode === 'size'),
      chk('mergeAll', 'Merge the result into one PDF', false, (o) => o.mode === 'ranges' || o.mode === 'select'),
    ],
    run: ([f], o, p) => ops.split(f, o, p),
  }),
  tool('remove', 'Organize', 'Remove pages', 'Tap the pages you want to delete.', { view: 'pages', mode: 'remove' }),
  tool('extract', 'Organize', 'Extract pages', 'Tap the pages you want to keep as a new PDF.', { view: 'pages', mode: 'extract' }),
  tool('organize', 'Organize', 'Organize PDF', 'Reorder, rotate, delete or add pages.', { view: 'pages', mode: 'organize' }),
  tool('scan', 'Organize', 'Scan to PDF', 'Photograph documents with your camera and save them as a PDF.', { accept: IMG, capture: true, multiple: true, sortable: true, fields: imageFields('a4'), run: (f, o) => conv.imagesToPdf(f, o) }),

  tool('compress', 'Optimize', 'Compress PDF', 'Make a PDF smaller.', {
    multiple: true,
    fields: [sel('level', 'Compression', [['recommended', 'Recommended: good quality'], ['extreme', 'Extreme: smallest file'], ['less', 'Less: keeps text selectable']])],
    run: each(ops.compress),
  }),
  tool('repair', 'Optimize', 'Repair PDF', 'Try to recover a damaged PDF.', { multiple: true, run: each(ops.repair) }),
  tool('ocr', 'Optimize', 'OCR PDF', 'Turn a scanned PDF into searchable, selectable text.', { fields: [sel('lang', 'Document language', OCR_LANGS)], run: ([f], o, p) => ops.ocr(f, o, p) }),

  tool('jpg-to-pdf', 'Convert to PDF', 'JPG to PDF', 'Turn JPG, PNG or WebP images into a PDF.', { accept: IMG, multiple: true, sortable: true, fields: imageFields('a4'), run: (f, o) => conv.imagesToPdf(f, o) }),
  tool('word-to-pdf', 'Convert to PDF', 'Word to PDF', 'Convert .docx documents. Complex layouts may shift.', { accept: '.docx', multiple: true, fields: [orientation], run: each(conv.wordToPdf) }),
  tool('ppt-to-pdf', 'Convert to PDF', 'PowerPoint to PDF', 'Convert .pptx text and pictures, one page per slide (slide design is not kept).', { accept: '.pptx', multiple: true, run: each(conv.pptToPdf) }),
  tool('excel-to-pdf', 'Convert to PDF', 'Excel to PDF', 'Convert .xlsx or .csv sheets into tables.', { accept: '.xlsx,.csv', multiple: true, fields: [{ ...orientation, def: 'landscape' }], run: each(conv.excelToPdf) }),
  tool('html-to-pdf', 'Convert to PDF', 'HTML to PDF', 'Convert an HTML file or pasted HTML.', { view: 'html', accept: '.html,.htm', fields: [orientation] }),

  tool('pdf-to-jpg', 'Convert from PDF', 'PDF to JPG', 'Save every page as a JPG image.', { multiple: true, fields: [sel('quality', 'Image quality', [['normal', 'Normal'], ['high', 'High']])], run: each(conv.pdfToJpg) }),
  tool('pdf-to-word', 'Convert from PDF', 'PDF to Word', 'Extract the text into an editable .docx.', { multiple: true, run: each(conv.pdfToWord) }),
  tool('pdf-to-ppt', 'Convert from PDF', 'PDF to PowerPoint', 'One slide per page (slides are pictures of the pages).', { multiple: true, run: each(conv.pdfToPpt) }),
  tool('pdf-to-excel', 'Convert from PDF', 'PDF to Excel', 'Pull text tables into an .xlsx workbook.', { multiple: true, run: each(conv.pdfToExcel) }),
  tool('pdf-to-pdfa', 'Convert from PDF', 'PDF to PDF/A', 'ISO archival format.', { view: 'unavailable', reason: 'A valid PDF/A file needs embedded fonts and colour profiles that cannot be produced reliably inside the browser. Offering it would create files that fail archive checks, so this tool is not included.' }),

  tool('rotate', 'Edit', 'Rotate PDF', 'Rotate all pages of one or more PDFs.', { multiple: true, fields: [sel('angle', 'Rotate', [['90', '90° right'], ['180', '180°'], ['270', '90° left']])], run: each(ops.rotate) }),
  tool('page-numbers', 'Edit', 'Add page numbers', 'Number pages with your choice of position and style.', {
    multiple: true,
    fields: [
      sel('position', 'Position', [['bottom-center', 'Bottom centre'], ['bottom-right', 'Bottom right'], ['bottom-left', 'Bottom left'], ['top-center', 'Top centre'], ['top-right', 'Top right'], ['top-left', 'Top left']]),
      sel('margin', 'Margin', [['small', 'Small'], ['recommended', 'Recommended'], ['big', 'Big']], 'recommended'),
      num('first', 'First number', 1), num('from', 'From page', 1), num('to', 'To page (blank = last)', ''),
      sel('format', 'Text', [['{n}', 'Number only'], ['Page {n}', 'Page {n}'], ['Page {n} of {p}', 'Page {n} of {p}'], ['custom', 'Custom']]),
      txt('custom', 'Custom text', '{n} / {p}', (o) => o.format === 'custom'),
      fonts, num('size', 'Font size', 12), { key: 'color', label: 'Colour', type: 'color', def: '#000000' },
    ],
    run: each(ops.pageNumbers),
  }),
  tool('watermark', 'Edit', 'Add watermark', 'Stamp text or an image across pages.', {
    multiple: true,
    fields: [
      sel('type', 'Watermark type', [['text', 'Text'], ['image', 'Image']]),
      txt('text', 'Text', 'CONFIDENTIAL', (o) => o.type === 'text'),
      { key: 'image', label: 'Image', type: 'file', accept: 'image/png,image/jpeg,image/webp', showIf: (o) => o.type === 'image' },
      { ...fonts, showIf: (o) => o.type === 'text' },
      num('size', 'Font size', 60, (o) => o.type === 'text'),
      { key: 'color', label: 'Colour', type: 'color', def: '#e10600', showIf: (o) => o.type === 'text' },
      sel('position', 'Position', [['center', 'Centre'], ['mosaic', 'Mosaic'], ['top-left', 'Top left'], ['top-center', 'Top centre'], ['top-right', 'Top right'], ['bottom-left', 'Bottom left'], ['bottom-center', 'Bottom centre'], ['bottom-right', 'Bottom right']]),
      sel('opacity', 'Transparency', [['1', 'None'], ['0.75', '25%'], ['0.5', '50%'], ['0.25', '75%']], '0.5'),
      sel('angle', 'Rotation', [['0', 'Do not rotate'], ['45', '45°'], ['90', '90°'], ['180', '180°'], ['270', '270°']], '45'),
      num('from', 'From page', 1), num('to', 'To page (blank = last)', ''),
      sel('layer', 'Layer', [['over', 'Over the content'], ['below', 'Below the content']]),
    ],
    run: each(ops.watermark),
  }),
  tool('crop', 'Edit', 'Crop PDF', 'Draw the area you want to keep.', { view: 'editor', mode: 'crop' }),
  tool('edit', 'Edit', 'Edit PDF', 'Add text, images, shapes, highlights and drawings.', { view: 'editor', mode: 'edit' }),
  tool('forms', 'Edit', 'PDF Forms', 'Fill in the fields of a PDF form.', { view: 'forms' }),

  tool('unlock', 'Security', 'Unlock PDF', 'Remove the password from a PDF you have the password for.', { fields: [{ key: 'password', label: 'Current password', type: 'password', def: '' }], run: ([f], o) => ops.unlock(f, o) }),
  tool('protect', 'Security', 'Protect PDF', 'Encrypt a PDF with a password.', {
    fields: [{ key: 'password', label: 'Password', type: 'password', def: '' }, { key: 'confirm', label: 'Repeat password', type: 'password', def: '' }],
    run: ([f], o) => ops.protect(f, o),
  }),
  tool('sign', 'Security', 'Sign PDF', 'Draw your signature and place it on the page.', { view: 'editor', mode: 'sign' }),
  tool('redact', 'Security', 'Redact PDF', 'Permanently remove sensitive text and areas.', { view: 'editor', mode: 'redact' }),
  tool('compare', 'Security', 'Compare PDF', 'See what changed between two versions.', { view: 'compare' }),

  tool('summarize', 'Intelligence', 'Summarizer', 'Key points of a document.', { fields: [sel('length', 'Length', [['short', 'Short'], ['medium', 'Medium'], ['long', 'Long']], 'medium')], run: ([f], o, p) => conv.summarize(f, o, p) }),
  tool('translate', 'Intelligence', 'Translate PDF', 'Translate the text (needs desktop Chrome or Edge).', { fields: [sel('from', 'From', LANGS), sel('to', 'To', LANGS, 'te')], run: ([f], o, p) => conv.translatePdf(f, o, p) }),
  tool('pdf-to-md', 'Intelligence', 'PDF to Markdown', 'Convert to Markdown with headings and lists.', { multiple: true, run: each(conv.pdfToMarkdown) }),
];
