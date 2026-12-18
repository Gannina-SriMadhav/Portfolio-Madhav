import { useState } from 'react';
import {
  Archive, ArrowLeft, Camera, Code2, Crop, FileImage, FilePenLine, FileSpreadsheet, FileText, FileType2, Files, FormInput, GitCompare, Hash, Highlighter,
  Images, Languages, LayoutGrid, ListChecks, Lock, LockOpen, Minimize2, PenTool, Presentation, RotateCw, ScanText, Scissors, Sparkles, Stamp, Trash2, Wrench,
} from 'lucide-react';
import './pdftool.css';
import { GROUPS, TOOLS } from './tools';
import { CompareTool, FormsTool, HtmlTool, RunTool } from './ui/RunTool';
import PageGrid from './ui/PageGrid';
import Editor from './ui/Editor';

const ICONS = {
  merge: Files, split: Scissors, remove: Trash2, extract: ListChecks, organize: LayoutGrid, scan: Camera,
  compress: Minimize2, repair: Wrench, ocr: ScanText,
  'jpg-to-pdf': FileImage, 'word-to-pdf': FileText, 'ppt-to-pdf': Presentation, 'excel-to-pdf': FileSpreadsheet, 'html-to-pdf': Code2,
  'pdf-to-jpg': Images, 'pdf-to-word': FileText, 'pdf-to-ppt': Presentation, 'pdf-to-excel': FileSpreadsheet, 'pdf-to-pdfa': Archive,
  rotate: RotateCw, 'page-numbers': Hash, watermark: Stamp, crop: Crop, edit: FilePenLine, forms: FormInput,
  unlock: LockOpen, protect: Lock, sign: PenTool, redact: Highlighter, compare: GitCompare,
  summarize: Sparkles, translate: Languages, 'pdf-to-md': FileType2,
};

function Screen({ tool }) {
  if (tool.view === 'pages') return <PageGrid tool={tool} />;
  if (tool.view === 'editor') return <Editor tool={tool} />;
  if (tool.view === 'compare') return <CompareTool />;
  if (tool.view === 'forms') return <FormsTool />;
  if (tool.view === 'html') return <HtmlTool tool={tool} />;
  if (tool.view === 'unavailable') return <p className="pt-note pt-unavailable">{tool.reason}</p>;
  return <RunTool tool={tool} />;
}

/** PDF Tool: every tool runs inside the browser. `toolId` comes from the URL (#/admin/pdf/<id>). */
export default function PdfTool({ toolId }) {
  const [query, setQuery] = useState('');
  const tool = TOOLS.find((t) => t.id === toolId);

  if (tool) {
    return (
      <div className="pt pt-tool">
        <a href="#/admin/pdf" className="pt-back"><ArrowLeft size={15} /> All tools</a>
        <h1>{tool.name}</h1>
        <p className="pt-desc">{tool.desc}</p>
        <Screen key={tool.id} tool={tool} />
      </div>
    );
  }

  const q = query.trim().toLowerCase();
  return (
    <div className="pt">
      <h1>PDF Tool</h1>
      <p className="pt-desc">Your files are processed on this device and are never uploaded.</p>
      <input className="pt-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search tools" aria-label="Search tools" />
      {GROUPS.map((group) => {
        const items = TOOLS.filter((t) => t.group === group && (!q || `${t.name} ${t.desc}`.toLowerCase().includes(q)));
        if (!items.length) return null;
        return (
          <section key={group}>
            <h2>{group}</h2>
            <div className="pt-grid">
              {items.map((t) => {
                const Icon = ICONS[t.id] || Files;
                return (
                  <a key={t.id} href={`#/admin/pdf/${t.id}`} className={`pt-card${t.view === 'unavailable' ? ' is-off' : ''}`}>
                    <Icon size={22} />
                    <strong>{t.name}</strong>
                    <span>{t.view === 'unavailable' ? 'Not available in the browser' : t.desc}</span>
                  </a>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
