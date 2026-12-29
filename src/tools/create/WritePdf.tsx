import { useRef, useState, type ChangeEvent } from 'react';
import { jsPDF } from 'jspdf';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Download,
  ImagePlus,
  Italic,
  List,
  ListOrdered,
  Printer,
  Table,
  Underline,
} from 'lucide-react';

export default function WritePdf() {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const [docTitle, setDocTitle] = useState('Untitled Document');
  const [pageNumbers, setPageNumbers] = useState(true);
  const [busy, setBusy] = useState(false);

  const exec = (cmd: string, value?: string) => {
    editorRef.current?.focus();
    document.execCommand(cmd, false, value);
  };

  const insertImage = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      exec('insertImage', String(reader.result));
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const insertTable = () => {
    const html = `<table border="1" style="border-collapse:collapse;width:100%;margin:12px 0"><tr><th style="padding:6px;border:1px solid #94a3b8">Column 1</th><th style="padding:6px;border:1px solid #94a3b8">Column 2</th></tr><tr><td style="padding:6px;border:1px solid #94a3b8">Item A</td><td style="padding:6px;border:1px solid #94a3b8">Value A</td></tr></table><p><br></p>`;
    exec('insertHTML', html);
  };

  const exportPdf = async () => {
    const el = editorRef.current;
    if (!el) return;
    setBusy(true);
    try {
      const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
      const maxW = 515;
      const pageH = pdf.internal.pageSize.getHeight();
      let y = 52;

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(18);
      pdf.text(docTitle || 'Document', 40, y);
      y += 28;

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(11);
      const rawText = el.innerText || '';
      const lines = pdf.splitTextToSize(rawText, maxW) as string[];
      let page = 1;

      const drawFooter = (p: number) => {
        if (!pageNumbers) return;
        pdf.setFontSize(9);
        pdf.setTextColor(100, 116, 139);
        pdf.text(`Page ${p}`, 555, pageH - 22, { align: 'right' });
        pdf.setTextColor(15, 23, 42);
        pdf.setFontSize(11);
      };
      drawFooter(page);

      for (const line of lines) {
        if (y > pageH - 52) {
          pdf.addPage();
          page++;
          drawFooter(page);
          y = 52;
        }
        pdf.text(line, 40, y);
        y += 16;
      }

      // Also embed any pasted images below text if present
      const imgs = Array.from(el.querySelectorAll('img'));
      for (const img of imgs) {
        if (!img.src.startsWith('data:image/')) continue;
        try {
          const props = pdf.getImageProperties(img.src);
          const w = Math.min(460, props.width);
          const h = (props.height / props.width) * w;
          if (y + h > pageH - 52) {
            pdf.addPage();
            page++;
            drawFooter(page);
            y = 52;
          }
          pdf.addImage(img.src, img.src.includes('png') ? 'PNG' : 'JPEG', 40, y, w, h);
          y += h + 16;
        } catch {
          // skip unsupported inline images
        }
      }

      const safe = (docTitle || 'document').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      pdf.save(`${safe}.pdf`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <input
          value={docTitle}
          onChange={(e) => setDocTitle(e.target.value)}
          aria-label="Document title"
          className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold text-sm w-64"
        />
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
            <input type="checkbox" checked={pageNumbers} onChange={(e) => setPageNumbers(e.target.checked)} className="w-3.5 h-3.5 accent-slate-900 dark:accent-blue-500" />
            Page numbers
          </label>
          <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer">
            <Printer className="w-3.5 h-3.5" /> Print Rich PDF
          </button>
          <button type="button" onClick={exportPdf} disabled={busy} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium cursor-pointer">
            <Download className="w-4 h-4" /> Export PDF
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1 p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900">
        {[
          { icon: Bold, label: 'Bold', action: () => exec('bold') },
          { icon: Italic, label: 'Italic', action: () => exec('italic') },
          { icon: Underline, label: 'Underline', action: () => exec('underline') },
          { icon: List, label: 'Bullet List', action: () => exec('insertUnorderedList') },
          { icon: ListOrdered, label: 'Numbered List', action: () => exec('insertOrderedList') },
          { icon: AlignLeft, label: 'Align Left', action: () => exec('justifyLeft') },
          { icon: AlignCenter, label: 'Align Center', action: () => exec('justifyCenter') },
          { icon: AlignRight, label: 'Align Right', action: () => exec('justifyRight') },
          { icon: Table, label: 'Insert Table', action: insertTable },
        ].map((btn) => (
          <button
            key={btn.label}
            type="button"
            onClick={btn.action}
            title={btn.label}
            aria-label={btn.label}
            className="p-2 rounded-md text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
          >
            <btn.icon className="w-4 h-4" />
          </button>
        ))}
        <label title="Insert Image" className="p-2 rounded-md text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer">
          <ImagePlus className="w-4 h-4" />
          <input type="file" accept="image/png,image/jpeg,image/webp" onChange={insertImage} className="hidden" />
        </label>
      </div>

      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        className="min-h-[380px] p-6 sm:p-8 rounded-xl border border-slate-200 dark:border-slate-700 bg-white text-slate-900 shadow-sm text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-600/20"
      >
        <p>Start writing your document here. Use the toolbar above to apply formatting, insert lists, tables, or images.</p>
      </div>
      <p className="text-xs text-slate-500">
        Tip: Use &ldquo;Print Rich PDF&rdquo; (&rarr; Save as PDF) to preserve full table borders and rich HTML styles, or &ldquo;Export PDF&rdquo; for direct file download.
      </p>
    </div>
  );
}
