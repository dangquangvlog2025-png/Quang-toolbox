import { useState } from 'react';
import { jsPDF } from 'jspdf';
import { Download } from 'lucide-react';

export default function CreatePdf() {
  const [title, setTitle] = useState('Project Summary Report');
  const [body, setBody] = useState(
    'This PDF document was generated directly inside your browser using QUANG TOOLBOX.\n\nCustomize the page size, typography, margins, header, and footer before exporting.'
  );
  const [pageSize, setPageSize] = useState<'a4' | 'letter'>('a4');
  const [font, setFont] = useState<'helvetica' | 'times' | 'courier'>('helvetica');
  const [margin, setMargin] = useState(48);
  const [headerText, setHeaderText] = useState('QUANG TOOLBOX');
  const [footerText, setFooterText] = useState('Generated locally');
  const [fontSize, setFontSize] = useState(12);

  const exportPdf = () => {
    const pdf = new jsPDF({ unit: 'pt', format: pageSize });
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const maxW = pageW - margin * 2;
    let y = margin + 12;

    const drawHeaderFooter = (pageNum: number) => {
      pdf.setFont(font, 'normal');
      pdf.setFontSize(9);
      pdf.setTextColor(100, 116, 139);
      if (headerText.trim()) pdf.text(headerText.trim(), margin, 26);
      const footLeft = footerText.trim();
      if (footLeft) pdf.text(footLeft, margin, pageH - 22);
      pdf.text(`Page ${pageNum}`, pageW - margin, pageH - 22, { align: 'right' });
      pdf.setTextColor(15, 23, 42);
    };

    let pageNum = 1;
    drawHeaderFooter(pageNum);

    if (title.trim()) {
      pdf.setFont(font, 'bold');
      pdf.setFontSize(22);
      const titleLines = pdf.splitTextToSize(title.trim(), maxW) as string[];
      pdf.text(titleLines, margin, y);
      y += titleLines.length * 28 + 14;
    }

    pdf.setFont(font, 'normal');
    pdf.setFontSize(fontSize);
    const lineHeight = fontSize * 1.5;
    const paragraphs = body.split('\n');

    for (const para of paragraphs) {
      if (!para.trim()) {
        y += lineHeight * 0.7;
        continue;
      }
      const lines = pdf.splitTextToSize(para, maxW) as string[];
      for (const line of lines) {
        if (y + lineHeight > pageH - margin) {
          pdf.addPage();
          pageNum++;
          drawHeaderFooter(pageNum);
          pdf.setFont(font, 'normal');
          pdf.setFontSize(fontSize);
          y = margin + 12;
        }
        pdf.text(line, margin, y);
        y += lineHeight;
      }
    }

    const safeName = (title.trim() || 'document').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    pdf.save(`${safeName || 'document'}.pdf`);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-7 space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="cp-title" className="block text-sm font-medium text-slate-700 dark:text-slate-300">Document Title</label>
          <input id="cp-title" value={title} onChange={(e) => setTitle(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm" />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="cp-body" className="block text-sm font-medium text-slate-700 dark:text-slate-300">Body Content</label>
          <textarea id="cp-body" rows={10} value={body} onChange={(e) => setBody(e.target.value)} className="w-full p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm leading-relaxed" />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
            Paper Size
            <select value={pageSize} onChange={(e) => setPageSize(e.target.value as 'a4' | 'letter')} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white">
              <option value="a4">A4</option>
              <option value="letter">Letter</option>
            </select>
          </label>
          <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
            Font
            <select value={font} onChange={(e) => setFont(e.target.value as 'helvetica' | 'times' | 'courier')} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white">
              <option value="helvetica">Sans-serif</option>
              <option value="times">Serif</option>
              <option value="courier">Monospace</option>
            </select>
          </label>
          <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
            Font Size ({fontSize}pt)
            <input type="number" min={8} max={24} value={fontSize} onChange={(e) => setFontSize(Number(e.target.value) || 12)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono tabular-nums" />
          </label>
          <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
            Margin ({margin}pt)
            <input type="number" min={20} max={96} value={margin} onChange={(e) => setMargin(Number(e.target.value) || 48)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono tabular-nums" />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
            Header Text
            <input value={headerText} onChange={(e) => setHeaderText(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm" />
          </label>
          <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
            Footer Text
            <input value={footerText} onChange={(e) => setFooterText(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm" />
          </label>
        </div>

        <button type="button" onClick={exportPdf} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium hover:bg-slate-800 dark:hover:bg-blue-500 cursor-pointer">
          <Download className="w-4 h-4" /> Export PDF
        </button>
      </div>

      <div className="lg:col-span-5">
        <div
          className="aspect-[210/297] w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white text-slate-900 shadow-sm flex flex-col justify-between overflow-hidden"
          style={{
            padding: `${Math.round(margin * 0.45)}px`,
            fontFamily: font === 'times' ? 'Georgia, serif' : font === 'courier' ? 'monospace' : 'system-ui, sans-serif',
          }}
        >
          <div className="space-y-3 overflow-hidden">
            {headerText && <div className="text-[10px] text-slate-400 border-b border-slate-100 pb-1">{headerText}</div>}
            {title && <h3 className="text-lg font-bold leading-snug">{title}</h3>}
            <p className="text-xs leading-relaxed whitespace-pre-wrap text-slate-700 line-clamp-[18]">{body}</p>
          </div>
          <div className="flex justify-between text-[10px] text-slate-400 border-t border-slate-100 pt-1">
            <span>{footerText}</span>
            <span>Page 1</span>
          </div>
        </div>
      </div>
    </div>
  );
}
