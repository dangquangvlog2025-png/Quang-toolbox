import { useState, type ChangeEvent } from 'react';
import { jsPDF } from 'jspdf';
import { AlertCircle, Download, Printer, Upload } from 'lucide-react';

const SAMPLE_HTML = `<!doctype html>
<html>
  <head><title>Sample Article</title></head>
  <body style="font-family: system-ui, sans-serif; line-height: 1.6; color: #0f172a; padding: 20px;">
    <h1>Quarterly Engineering Update</h1>
    <p>This sample webpage HTML can be edited, replaced by a saved .html file, and exported to PDF directly in your browser.</p>
    <ul>
      <li>Consistent page margins and orientation</li>
      <li>Optional header and footer metadata</li>
      <li>Sandboxed live preview</li>
    </ul>
  </body>
</html>`;

export default function WebpageToPdf() {
  const [tab, setTab] = useState<'html' | 'url'>('html');
  const [urlInput, setUrlInput] = useState('https://example.com');
  const [html, setHtml] = useState(SAMPLE_HTML);
  const [pageSize, setPageSize] = useState<'a4' | 'letter'>('a4');
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [margin, setMargin] = useState(40);
  const [showHeaderFooter, setShowHeaderFooter] = useState(true);
  const [urlError, setUrlError] = useState('');

  const handleUploadHtml = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => setHtml(String(reader.result));
    reader.readAsText(f);
    e.target.value = '';
  };

  const extractReadableText = (markup: string) => {
    const doc = new DOMParser().parseFromString(markup, 'text/html');
    doc.querySelectorAll('script, style, noscript').forEach((el) => el.remove());
    return {
      title: doc.title || 'Webpage Document',
      text: (doc.body?.innerText || doc.body?.textContent || '').trim(),
    };
  };

  const exportPdfFromHtml = () => {
    const parsed = extractReadableText(html);
    const pdf = new jsPDF({ orientation, unit: 'pt', format: pageSize });
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const maxW = pageW - margin * 2;
    let y = margin + 12;
    let page = 1;

    const drawChrome = (p: number) => {
      if (!showHeaderFooter) return;
      pdf.setFontSize(8.5);
      pdf.setTextColor(100, 116, 139);
      pdf.text(parsed.title, margin, 24);
      pdf.text(`Page ${p}`, pageW - margin, pageH - 20, { align: 'right' });
      pdf.setTextColor(15, 23, 42);
    };
    drawChrome(page);

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(18);
    pdf.text(parsed.title, margin, y);
    y += 28;

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(11);
    const lines = pdf.splitTextToSize(parsed.text || '(Empty HTML body)', maxW) as string[];
    for (const line of lines) {
      if (y > pageH - margin) {
        pdf.addPage();
        page++;
        drawChrome(page);
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(11);
        y = margin + 12;
      }
      pdf.text(line, margin, y);
      y += 16;
    }
    pdf.save(`${parsed.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'webpage'}.pdf`);
  };

  const handleUrlCheck = () => {
    try {
      const parsed = new URL(urlInput.trim());
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        setUrlError('Only http:// and https:// URLs are valid.');
        return;
      }
      setUrlError(
        `Direct live-URL rendering requires a headless browser backend service, which is not enabled in this local-only workspace. To convert "${parsed.hostname}" without faking the output, save the page in your browser (Ctrl/Cmd + S → Webpage, HTML Only) and upload the .html file in the "HTML Source to PDF" tab.`
      );
    } catch {
      setUrlError('Enter a valid URL starting with https:// or http://.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="inline-flex gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
        <button
          type="button"
          onClick={() => setTab('html')}
          className={`px-4 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
            tab === 'html' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          HTML Source to PDF
        </button>
        <button
          type="button"
          onClick={() => setTab('url')}
          className={`px-4 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
            tab === 'url' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Live URL
        </button>
      </div>

      {tab === 'url' ? (
        <div className="space-y-4 max-w-2xl">
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="url"
              value={urlInput}
              onChange={(e) => { setUrlInput(e.target.value); setUrlError(''); }}
              placeholder="https://example.com"
              className="flex-1 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm"
            />
            <button type="button" onClick={handleUrlCheck} className="px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium cursor-pointer whitespace-nowrap">
              Check URL Conversion
            </button>
          </div>

          {urlError && (
            <div role="alert" className="flex items-start gap-2.5 p-4 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 text-sm text-amber-900 dark:text-amber-200">
              <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <p>{urlError}</p>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-end">
            <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
              Paper Size
              <select value={pageSize} onChange={(e) => setPageSize(e.target.value as 'a4' | 'letter')} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white">
                <option value="a4">A4</option>
                <option value="letter">Letter</option>
              </select>
            </label>
            <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
              Orientation
              <select value={orientation} onChange={(e) => setOrientation(e.target.value as 'portrait' | 'landscape')} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white">
                <option value="portrait">Portrait</option>
                <option value="landscape">Landscape</option>
              </select>
            </label>
            <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
              Margin ({margin}pt)
              <input type="number" min={16} max={90} value={margin} onChange={(e) => setMargin(Number(e.target.value) || 40)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm tabular-nums" />
            </label>
            <label className="flex items-center gap-2 pb-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input type="checkbox" checked={showHeaderFooter} onChange={(e) => setShowHeaderFooter(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
              Header &amp; Footer
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800">
              <Upload className="w-4 h-4" /> Upload .HTML File
              <input type="file" accept=".html,.htm,text/html" onChange={handleUploadHtml} className="hidden" />
            </label>
            <button type="button" onClick={exportPdfFromHtml} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium cursor-pointer">
              <Download className="w-4 h-4" /> Export PDF
            </button>
            <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm cursor-pointer">
              <Printer className="w-4 h-4" /> Print
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <textarea
              rows={14}
              value={html}
              onChange={(e) => setHtml(e.target.value)}
              spellCheck={false}
              aria-label="Webpage HTML source"
              className="w-full p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs leading-relaxed"
            />
            <iframe
              title="Sandboxed HTML preview"
              sandbox=""
              srcDoc={html}
              className="w-full h-[320px] lg:h-auto min-h-[320px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white"
            />
          </div>
        </div>
      )}
    </div>
  );
}
