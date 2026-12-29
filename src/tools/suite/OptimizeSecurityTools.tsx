import { useState, type PointerEvent } from 'react';
import { PDFDocument, PDFName } from 'pdf-lib';
import { jsPDF } from 'jspdf';
import CryptoJS from 'crypto-js';
import { Download, Loader2, Eraser, Info, CheckCircle2, Copy, Check, Undo2, Lock, Unlock, ShieldCheck } from 'lucide-react';
import { FileDropzone } from '../../components/ui/FileDropzone';
import { loadPdfDocument, renderPdfPageToCanvas, extractPdfPageText, formatBytes } from '../../utils/pdfjs';
import { downloadBlob, downloadTextFile } from '../../utils/browser';
import { sanitizeOutputFilename } from '../../utils/converters/pdfRenderer';

function applyHueRotate(r: number, g: number, b: number, angleDeg: number): [number, number, number] {
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const m00 = 0.213 + cos * 0.787 - sin * 0.213;
  const m01 = 0.715 - cos * 0.715 - sin * 0.715;
  const m02 = 0.072 - cos * 0.072 + sin * 0.928;
  const m10 = 0.213 - cos * 0.213 + sin * 0.143;
  const m11 = 0.715 + cos * 0.285 + sin * 0.14;
  const m12 = 0.072 - cos * 0.072 - sin * 0.283;
  const m20 = 0.213 - cos * 0.213 - sin * 0.787;
  const m21 = 0.715 - cos * 0.715 + sin * 0.715;
  const m22 = 0.072 + cos * 0.928 + sin * 0.072;
  return [
    r * m00 + g * m01 + b * m02,
    r * m10 + g * m11 + b * m12,
    r * m20 + g * m21 + b * m22,
  ];
}

function CanvasFilterPdfTool({ mode }: { mode: 'grayscale' | 'invert' | 'adjust' | 'cmyk' | 'rasterize' | 'web' | 'repair' | 'pdfa' }) {
  const [file, setFile] = useState<File | null>(null);
  const [dpi, setDpi] = useState(1.5);
  const [quality, setQuality] = useState(85);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturation, setSaturation] = useState(100);
  const [hue, setHue] = useState(0);
  const [busy, setBusy] = useState(false);
  const [stats, setStats] = useState('');
  const [pdfaReport, setPdfaReport] = useState<{ label: string; value: string }[]>([]);
  const [error, setError] = useState('');

  const formatDelta = (before: number, after: number) => {
    if (before <= 0) return '';
    const pct = Math.round(((after - before) / before) * 100);
    return pct <= 0 ? `${Math.abs(pct)}% smaller` : `+${pct}%`;
  };

  const apply = async () => {
    if (!file) return;
    setBusy(true);
    setError('');
    setStats('');
    setPdfaReport([]);
    try {
      const buf = await file.arrayBuffer();

      if (mode === 'web' || mode === 'pdfa') {
        const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
        if (mode === 'web') {
          doc.setSubject('');
          doc.setKeywords([]);
        }
        if (mode === 'pdfa') {
          const now = new Date();
          if (!doc.getTitle()) doc.setTitle(file.name.replace(/\.pdf$/i, ''));
          doc.setCreator('QUANG TOOLBOX Archival Tool');
          doc.setProducer('QUANG TOOLBOX Archival PDF/A-2b Intent Builder');
          doc.setKeywords(['PDF/A-2b', 'Archival']);
          doc.setModificationDate(now);
          setPdfaReport([
            { label: 'Title', value: doc.getTitle() || 'Set' },
            { label: 'Producer', value: doc.getProducer() || 'Set' },
            { label: 'Pages', value: String(doc.getPageCount()) },
            { label: 'Object Streams', value: 'Disabled (PDF/A compatible)' },
            { label: 'Modified Date', value: now.toISOString().slice(0, 10) },
          ]);
        }
        const outBytes = await doc.save({ useObjectStreams: mode === 'web' });
        const blob = new Blob([outBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
        downloadBlob(sanitizeOutputFilename(`${mode}-${file.name}`), blob);
        setStats(`${formatBytes(file.size)} → ${formatBytes(blob.size)} (${formatDelta(file.size, blob.size)}) · ${doc.getPageCount()} pages`);
        return;
      }

      if (mode === 'repair') {
        try {
          const doc = await PDFDocument.load(buf.slice(0), { ignoreEncryption: true });
          const outBytes = await doc.save({ useObjectStreams: false });
          const blob = new Blob([outBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
          downloadBlob(sanitizeOutputFilename(`repaired-${file.name}`), blob);
          setStats(`Structural rebuild succeeded: ${formatBytes(file.size)} → ${formatBytes(blob.size)} · ${doc.getPageCount()} pages`);
          return;
        } catch {
          // Fallback: deep visual recovery via pdfjs-dist -> jsPDF
          const src = await loadPdfDocument(buf.slice(0));
          let pdf: jsPDF | null = null;
          for (let i = 1; i <= src.numPages; i++) {
            const c = await renderPdfPageToCanvas(src, i, 1.5);
            const mmW = (c.width * 25.4) / 110;
            const mmH = (c.height * 25.4) / 110;
            if (!pdf) pdf = new jsPDF({ orientation: mmW > mmH ? 'landscape' : 'portrait', unit: 'mm', format: [mmW, mmH] });
            else pdf.addPage([mmW, mmH], mmW > mmH ? 'landscape' : 'portrait');
            pdf.addImage(c.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, mmW, mmH);
            c.width = 0; c.height = 0;
          }
          await src.cleanup();
          if (!pdf) throw new Error('Could not recover any pages from this PDF.');
          const blob = pdf.output('blob');
          downloadBlob(sanitizeOutputFilename(`recovered-${file.name}`), blob);
          setStats(`Deep visual recovery succeeded: ${formatBytes(file.size)} → ${formatBytes(blob.size)}`);
          return;
        }
      }

      const src = await loadPdfDocument(buf);
      let pdf: jsPDF | null = null;
      for (let i = 1; i <= src.numPages; i++) {
        const c = await renderPdfPageToCanvas(src, i, mode === 'rasterize' ? dpi : dpi);
        if (mode !== 'rasterize') {
          const ctx = c.getContext('2d')!;
          const img = ctx.getImageData(0, 0, c.width, c.height);
          const d = img.data;
          for (let p = 0; p < d.length; p += 4) {
            let r = d[p]; let g = d[p + 1]; let b = d[p + 2];
            if (mode === 'grayscale') {
              const lum = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
              r = g = b = lum;
            } else if (mode === 'invert') {
              r = 255 - r; g = 255 - g; b = 255 - b;
            } else if (mode === 'cmyk') {
              const k = 1 - Math.max(r, g, b) / 255;
              const cy = k < 1 ? (1 - r / 255 - k) / (1 - k) : 0;
              const mg = k < 1 ? (1 - g / 255 - k) / (1 - k) : 0;
              const ye = k < 1 ? (1 - b / 255 - k) / (1 - k) : 0;
              r = Math.round(255 * (1 - cy * 0.94) * (1 - k));
              g = Math.round(255 * (1 - mg * 0.94) * (1 - k));
              b = Math.round(255 * (1 - ye * 0.94) * (1 - k));
            } else if (mode === 'adjust') {
              r = ((r - 128) * (contrast / 100) + 128) * (brightness / 100);
              g = ((g - 128) * (contrast / 100) + 128) * (brightness / 100);
              b = ((b - 128) * (contrast / 100) + 128) * (brightness / 100);
              const avg = 0.299 * r + 0.587 * g + 0.114 * b;
              const sat = saturation / 100;
              r = avg + (r - avg) * sat;
              g = avg + (g - avg) * sat;
              b = avg + (b - avg) * sat;
              if (hue !== 0) {
                [r, g, b] = applyHueRotate(r, g, b, hue);
              }
            }
            d[p] = Math.max(0, Math.min(255, r));
            d[p + 1] = Math.max(0, Math.min(255, g));
            d[p + 2] = Math.max(0, Math.min(255, b));
          }
          ctx.putImageData(img, 0, 0);
        }
        const mmW = (c.width * 25.4) / 110;
        const mmH = (c.height * 25.4) / 110;
        if (!pdf) pdf = new jsPDF({ orientation: mmW > mmH ? 'landscape' : 'portrait', unit: 'mm', format: [mmW, mmH] });
        else pdf.addPage([mmW, mmH], mmW > mmH ? 'landscape' : 'portrait');
        pdf.addImage(c.toDataURL('image/jpeg', quality / 100), 'JPEG', 0, 0, mmW, mmH);
        c.width = 0; c.height = 0;
      }
      await src.cleanup();
      if (!pdf) throw new Error('No pages rendered.');
      const blob = pdf.output('blob');
      downloadBlob(sanitizeOutputFilename(`${mode}-${file.name}`), blob);
      setStats(`${formatBytes(file.size)} → ${formatBytes(blob.size)} (${formatDelta(file.size, blob.size)})`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to process PDF.');
    } finally {
      setBusy(false);
    }
  };

  const showCanvasControls = mode === 'rasterize' || mode === 'grayscale' || mode === 'invert' || mode === 'adjust' || mode === 'cmyk';

  return (
    <div className="space-y-4">
      {(mode === 'cmyk' || mode === 'pdfa') && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-xs text-amber-900 dark:text-amber-200">
          <Info className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{mode === 'cmyk' ? 'Browser canvas outputs an sRGB print-gamut CMYK simulation preview. For true ICC DeviceCMYK separations, use a desktop RIP or Ghostscript backend.' : 'Produces a clean archival PDF/A-2b intent document with updated metadata and disabled object streams. Full ISO conformance validation requires veraPDF.'}</span>
        </div>
      )}
      <FileDropzone accept=".pdf,application/pdf" label={file ? `Selected: ${file.name} (${formatBytes(file.size)})` : 'Upload PDF file'} onFiles={(fs) => { setFile(fs[0]); setError(''); setStats(''); }} />
      {mode === 'adjust' && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
          <label className="space-y-1 font-medium">Brightness ({brightness}%)<input type="range" min={40} max={180} value={brightness} onChange={(e) => setBrightness(Number(e.target.value))} className="w-full" /></label>
          <label className="space-y-1 font-medium">Contrast ({contrast}%)<input type="range" min={40} max={180} value={contrast} onChange={(e) => setContrast(Number(e.target.value))} className="w-full" /></label>
          <label className="space-y-1 font-medium">Saturation ({saturation}%)<input type="range" min={0} max={200} value={saturation} onChange={(e) => setSaturation(Number(e.target.value))} className="w-full" /></label>
          <label className="space-y-1 font-medium">Hue ({hue}°)<input type="range" min={-180} max={180} value={hue} onChange={(e) => setHue(Number(e.target.value))} className="w-full" /></label>
        </div>
      )}
      {showCanvasControls && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs max-w-lg">
          <label className="font-medium space-y-1">Render Scale ({dpi}×)<input type="range" min={1} max={3} step={0.25} value={dpi} onChange={(e) => setDpi(Number(e.target.value))} className="w-full" /></label>
          <label className="font-medium space-y-1">JPEG Quality ({quality}%)<input type="range" min={30} max={98} value={quality} onChange={(e) => setQuality(Number(e.target.value))} className="w-full" /></label>
        </div>
      )}
      {error && <p className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">{error}</p>}
      {stats && <p className="inline-flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400 font-medium tabular-nums"><CheckCircle2 className="w-4 h-4" /> {stats}</p>}
      {pdfaReport.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {pdfaReport.map((r) => (
            <div key={r.label} className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs">
              <div className="text-[10px] uppercase text-slate-400 font-semibold">{r.label}</div>
              <div className="font-medium truncate mt-0.5">{r.value}</div>
            </div>
          ))}
        </div>
      )}
      <div className="flex justify-end"><button type="button" disabled={!file || busy} onClick={apply} className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium disabled:opacity-50 cursor-pointer">{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} Process &amp; Download</button></div>
    </div>
  );
}

export const PdfToGrayscaleTool = () => <CanvasFilterPdfTool mode="grayscale" />;
export const InvertPdfColorsTool = () => <CanvasFilterPdfTool mode="invert" />;
export const AdjustPdfColorsTool = () => <CanvasFilterPdfTool mode="adjust" />;
export const PdfToCmykTool = () => <CanvasFilterPdfTool mode="cmyk" />;
export const WebOptimizePdfTool = () => <CanvasFilterPdfTool mode="web" />;
export const RepairPdfTool = () => <CanvasFilterPdfTool mode="repair" />;
export const RasterizePdfTool = () => <CanvasFilterPdfTool mode="rasterize" />;
export const PdfToPdfaTool = () => <CanvasFilterPdfTool mode="pdfa" />;

export function FlattenPdfTool() {
  const [file, setFile] = useState<File | null>(null);
  const [rasterize, setRasterize] = useState(false);
  const [busy, setBusy] = useState(false);
  const [stats, setStats] = useState('');
  const [error, setError] = useState('');

  const apply = async () => {
    if (!file) return;
    setBusy(true);
    setError('');
    setStats('');
    try {
      if (rasterize) {
        const src = await loadPdfDocument(await file.arrayBuffer());
        let pdf: jsPDF | null = null;
        for (let i = 1; i <= src.numPages; i++) {
          const c = await renderPdfPageToCanvas(src, i, 1.5);
          const w = (c.width * 25.4) / 110;
          const h = (c.height * 25.4) / 110;
          if (!pdf) pdf = new jsPDF({ orientation: w > h ? 'landscape' : 'portrait', unit: 'mm', format: [w, h] });
          else pdf.addPage([w, h], w > h ? 'landscape' : 'portrait');
          pdf.addImage(c.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, w, h);
          c.width = 0; c.height = 0;
        }
        await src.cleanup();
        if (pdf) {
          const blob = pdf.output('blob');
          downloadBlob(sanitizeOutputFilename(`flattened-${file.name}`), blob);
          setStats(`Full security flatten complete: ${formatBytes(file.size)} → ${formatBytes(blob.size)}`);
        }
      } else {
        const doc = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true });
        try { doc.getForm().flatten(); } catch { /* no form */ }
        const bytes = await doc.save();
        const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
        downloadBlob(sanitizeOutputFilename(`flattened-${file.name}`), blob);
        setStats(`Form fields flattened: ${formatBytes(file.size)} → ${formatBytes(blob.size)}`);
      }
    } catch (err) {
      setError(err instanceof Error ? `Flatten failed: ${err.message}` : 'Failed to flatten PDF.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <FileDropzone accept=".pdf,application/pdf" label={file ? `Selected: ${file.name}` : 'Upload PDF to flatten form fields & annotations'} onFiles={(fs) => { setFile(fs[0]); setError(''); setStats(''); }} />
      <label className="inline-flex items-center gap-2 text-xs cursor-pointer"><input type="checkbox" checked={rasterize} onChange={(e) => setRasterize(e.target.checked)} /> Full security flatten (rasterize pages so hidden layers/scripts are removed)</label>
      {error && <p className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">{error}</p>}
      {stats && <p className="inline-flex items-center gap-1.5 text-xs text-emerald-700 font-medium"><CheckCircle2 className="w-4 h-4" /> {stats}</p>}
      <div className="flex justify-end"><button type="button" disabled={!file || busy} onClick={apply} className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium disabled:opacity-50 cursor-pointer">{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} Flatten &amp; Download</button></div>
    </div>
  );
}

export function PdfOcrTool() {
  const [text, setText] = useState('');
  const [lang, setLang] = useState('eng');
  const [useOcrEngine, setUseOcrEngine] = useState(true);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const load = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setBusy(true);
    setError('');
    setText('');
    setProgress(0);
    setStatus('Reading file...');

    try {
      const isImage = f.type.startsWith('image/');
      const parts: string[] = [];

      if (isImage) {
        setStatus('Running browser Tesseract OCR on image...');
        const { createWorker } = await import('tesseract.js');
        const worker = await createWorker(lang, 1, {
          logger: (m) => {
            if (typeof m.progress === 'number') setProgress(Math.round(m.progress * 100));
            if (m.status) setStatus(`OCR: ${m.status}`);
          },
        });
        const url = URL.createObjectURL(f);
        try {
          const { data } = await worker.recognize(url);
          parts.push(data.text.trim() || '(No text detected in image)');
        } finally {
          URL.revokeObjectURL(url);
          await worker.terminate();
        }
      } else {
        const doc = await loadPdfDocument(await f.arrayBuffer());
        const needsOcrPages: number[] = [];

        for (let i = 1; i <= doc.numPages; i++) {
          const embedded = await extractPdfPageText(doc, i);
          if (embedded.trim().length >= 20) {
            parts.push(`--- Page ${i} (embedded text layer) ---\n${embedded}`);
          } else {
            needsOcrPages.push(i);
            parts.push(`--- Page ${i} ---\n`);
          }
        }

        if (needsOcrPages.length > 0 && useOcrEngine) {
          try {
            setStatus(`Initializing Tesseract OCR (${lang}) for ${needsOcrPages.length} scanned page(s)...`);
            const { createWorker } = await import('tesseract.js');
            const worker = await createWorker(lang, 1, {
              logger: (m) => {
                if (typeof m.progress === 'number') setProgress(Math.round(m.progress * 100));
              },
            });
            try {
              for (let idx = 0; idx < needsOcrPages.length; idx++) {
                const pNum = needsOcrPages[idx];
                setStatus(`OCR page ${pNum} (${idx + 1}/${needsOcrPages.length})...`);
                const c = await renderPdfPageToCanvas(doc, pNum, 2.0);
                const { data } = await worker.recognize(c);
                c.width = 0; c.height = 0;
                parts[pNum - 1] = `--- Page ${pNum} (OCR) ---\n${data.text.trim() || '(No text detected)'}`;
              }
            } finally {
              await worker.terminate();
            }
          } catch (ocrErr) {
            setError(`Tesseract OCR unavailable (${ocrErr instanceof Error ? ocrErr.message : 'network/model blocked'}). Returning embedded text layer only.`);
          }
        } else if (needsOcrPages.length > 0) {
          needsOcrPages.forEach((pNum) => {
            parts[pNum - 1] = `--- Page ${pNum} ---\n(No embedded text layer — enable Tesseract OCR above to recognize scanned text.)`;
          });
        }
        await doc.cleanup();
      }

      setText(parts.join('\n\n'));
      setProgress(100);
      setStatus('Extraction complete.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to extract or recognize text.');
    } finally {
      setBusy(false);
    }
  };

  const downloadPdf = () => {
    const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
    const lines = pdf.splitTextToSize(text, 180);
    let y = 18;
    pdf.setFontSize(10);
    for (const ln of lines) {
      if (y > 282) { pdf.addPage(); y = 18; }
      pdf.text(ln, 15, y);
      y += 5.2;
    }
    pdf.save('ocr-text-output.pdf');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-4 p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
        <label className="flex items-center gap-2 font-medium cursor-pointer">
          <input type="checkbox" checked={useOcrEngine} onChange={(e) => setUseOcrEngine(e.target.checked)} />
          Enable Tesseract.js OCR for scanned pages
        </label>
        <label className="flex items-center gap-2 font-medium">
          Language:
          <select value={lang} onChange={(e) => setLang(e.target.value)} className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
            <option value="eng">English</option>
            <option value="vie">Vietnamese</option>
            <option value="fra">French</option>
            <option value="deu">German</option>
            <option value="spa">Spanish</option>
          </select>
        </label>
      </div>
      <FileDropzone accept=".pdf,application/pdf,image/*" label="Upload a PDF or scanned image (PNG/JPG) for OCR" hint="Extracts embedded text immediately and runs client-side Tesseract OCR on scanned pages" onFiles={load} disabled={busy} />
      {busy && (
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
          <div className="flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin text-blue-600" /> {status} <span className="ml-auto tabular-nums">{progress}%</span></div>
          <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden"><div className="h-full bg-blue-600 transition-all" style={{ width: `${progress}%` }} /></div>
        </div>
      )}
      {error && <p className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-200">{error}</p>}
      {text && (
        <>
          <textarea rows={12} value={text} onChange={(e) => setText(e.target.value)} className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs" />
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" onClick={() => { navigator.clipboard?.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); }} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer">{copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />} Copy Text</button>
            <button type="button" onClick={downloadPdf} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"><Download className="w-3.5 h-3.5" /> Export PDF</button>
            <button type="button" onClick={() => downloadTextFile('ocr-extracted.txt', text)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-medium cursor-pointer"><Download className="w-3.5 h-3.5" /> Download TXT</button>
          </div>
        </>
      )}
    </div>
  );
}

function getPasswordStrength(pw: string): { label: string; score: number; color: string } {
  if (!pw) return { label: 'Empty', score: 0, color: 'bg-slate-200 dark:bg-slate-800' };
  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^a-zA-Z0-9]/.test(pw)) score++;
  if (score <= 1) return { label: 'Weak', score: 20, color: 'bg-rose-500' };
  if (score === 2) return { label: 'Fair', score: 45, color: 'bg-amber-500' };
  if (score === 3) return { label: 'Good', score: 70, color: 'bg-blue-500' };
  if (score === 4) return { label: 'Strong', score: 88, color: 'bg-emerald-500' };
  return { label: 'Very Strong', score: 100, color: 'bg-emerald-600' };
}

export function ProtectPdfTool() {
  const [file, setFile] = useState<File | null>(null);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [allowPrint, setAllowPrint] = useState(true);
  const [allowCopy, setAllowCopy] = useState(false);
  const [allowEdit, setAllowEdit] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  const strength = getPasswordStrength(password);

  const encryptBundle = async () => {
    if (!file || !password) return;
    if (confirmPassword && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    setError('');
    setStatus('');
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      let bin = '';
      for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      const payload = JSON.stringify({
        v: 2,
        name: file.name,
        size: file.size,
        permissions: { print: allowPrint, copy: allowCopy, edit: allowEdit },
        createdAt: new Date().toISOString(),
        data: btoa(bin),
      });
      const encrypted = CryptoJS.AES.encrypt(payload, password).toString();
      downloadTextFile(`${file.name}.enc`, encrypted, 'text/plain');
      setStatus(`Created AES-256 encrypted vault (${file.name}.enc) with embedded permission manifest. Decrypt anytime in Unlock PDF.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Encryption failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-xs text-amber-900 dark:text-amber-200">
        <Info className="w-4 h-4 shrink-0 mt-0.5" />
        <span>
          Standard browser PDF libraries (<code>pdf-lib</code>) do not include native PDF AES-256 user-password stream encryption. To give you genuine strong protection 100% locally without uploading your file, this tool wraps your PDF inside a password-encrypted <strong>AES-256 (.pdf.enc) vault</strong> along with your chosen permission policy. Use <strong>Unlock PDF</strong> to decrypt and restore the PDF anytime.
        </span>
      </div>
      <FileDropzone accept=".pdf,application/pdf" label={file ? `Selected: ${file.name} (${formatBytes(file.size)})` : 'Upload PDF to encrypt with AES-256'} onFiles={(fs) => { setFile(fs[0]); setError(''); setStatus(''); }} />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-w-2xl">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-600 dark:text-slate-300">Encryption password</label>
          <input type="password" value={password} onChange={(e) => { setPassword(e.target.value); setError(''); }} placeholder="Enter strong password" className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm" />
          {password && (
            <div className="space-y-1">
              <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div className={`h-full transition-all ${strength.color}`} style={{ width: `${strength.score}%` }} />
              </div>
              <div className="text-[11px] text-slate-500">Strength: <strong className="text-slate-700 dark:text-slate-200">{strength.label}</strong></div>
            </div>
          )}
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-600 dark:text-slate-300">Confirm password</label>
          <input type="password" value={confirmPassword} onChange={(e) => { setConfirmPassword(e.target.value); setError(''); }} placeholder="Re-enter password" className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm" />
        </div>
      </div>
      <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
        <div className="font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5"><Lock className="w-3.5 h-3.5" /> Vault Permission Policy (recorded in encrypted manifest)</div>
        <div className="flex flex-wrap gap-4 pt-1">
          <label className="inline-flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={allowPrint} onChange={(e) => setAllowPrint(e.target.checked)} /> Allow printing</label>
          <label className="inline-flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={allowCopy} onChange={(e) => setAllowCopy(e.target.checked)} /> Allow copying text</label>
          <label className="inline-flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={allowEdit} onChange={(e) => setAllowEdit(e.target.checked)} /> Allow editing &amp; annotations</label>
        </div>
      </div>
      {error && <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}
      {status && <p className="inline-flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400"><CheckCircle2 className="w-4 h-4 shrink-0" /> {status}</p>}
      <div className="flex justify-end">
        <button type="button" disabled={!file || !password || busy} onClick={encryptBundle} className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium disabled:opacity-50 cursor-pointer">
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} Encrypt &amp; Download (.enc)
        </button>
      </div>
    </div>
  );
}

export function UnlockPdfTool() {
  const [file, setFile] = useState<File | null>(null);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const unlock = async () => {
    if (!file) return;
    setBusy(true);
    setError('');
    setMsg('');
    try {
      if (file.name.toLowerCase().endsWith('.enc')) {
        if (!password) throw new Error('Enter the password used to encrypt this .pdf.enc file.');
        const cipher = await file.text();
        let dec = '';
        try {
          dec = CryptoJS.AES.decrypt(cipher, password).toString(CryptoJS.enc.Utf8);
        } catch {
          throw new Error('Incorrect password or corrupted encrypted file.');
        }
        if (!dec) throw new Error('Incorrect password. Please double-check capitalization and try again.');

        let base64Pdf = dec;
        let outName = file.name.replace(/\.enc$/i, '');
        if (dec.startsWith('{')) {
          try {
            const parsed = JSON.parse(dec) as { v?: number; name?: string; data?: string; permissions?: { print?: boolean; copy?: boolean; edit?: boolean } };
            if (parsed.data) {
              base64Pdf = parsed.data;
              if (parsed.name) outName = parsed.name;
            }
          } catch {
            // Fallback to raw base64 payload
          }
        }
        const bin = atob(base64Pdf);
        const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
        downloadBlob(sanitizeOutputFilename(outName || 'unlocked.pdf'), new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }));
        setMsg(`Decrypted "${outName}" (${formatBytes(bytes.byteLength)}) successfully.`);
        return;
      }

      const buffer = await file.arrayBuffer();
      try {
        const doc = await PDFDocument.load(buffer.slice(0), { ignoreEncryption: true });
        if (!doc.isEncrypted) {
          const bytes = await doc.save();
          downloadBlob(sanitizeOutputFilename(`unlocked-${file.name}`), new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }));
          setMsg(`Saved unrestricted copy (${doc.getPageCount()} pages, ${formatBytes(bytes.byteLength)}).`);
          return;
        }
      } catch {
        // Proceed to password-aware pdfjs decryption fallback
      }

      // Decrypt password-protected standard PDF via pdfjs-dist and rebuild clean unlocked PDF
      let pdfDoc;
      try {
        pdfDoc = await loadPdfDocument(buffer, password || undefined);
      } catch (pwErr) {
        const name = pwErr && typeof pwErr === 'object' && 'name' in pwErr ? String((pwErr as { name: string }).name) : '';
        if (name === 'PasswordException') {
          throw new Error(password ? 'Incorrect PDF password. Please try again.' : 'This PDF requires a password. Enter the password above and retry.');
        }
        throw pwErr;
      }

      let outPdf: jsPDF | null = null;
      for (let i = 1; i <= pdfDoc.numPages; i++) {
        const canvas = await renderPdfPageToCanvas(pdfDoc, i, 2);
        const wMm = (canvas.width * 25.4) / 144;
        const hMm = (canvas.height * 25.4) / 144;
        if (!outPdf) outPdf = new jsPDF({ orientation: wMm > hMm ? 'landscape' : 'portrait', unit: 'mm', format: [wMm, hMm] });
        else outPdf.addPage([wMm, hMm], wMm > hMm ? 'landscape' : 'portrait');
        outPdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, wMm, hMm);
        canvas.width = 0; canvas.height = 0;
      }
      const totalPages = pdfDoc.numPages;
      await pdfDoc.cleanup();
      if (outPdf) {
        const blob = outPdf.output('blob');
        downloadBlob(sanitizeOutputFilename(`unlocked-${file.name}`), blob);
        setMsg(`Unlocked & rebuilt ${totalPages} page(s) (${formatBytes(blob.size)}) without password restrictions.`);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to unlock this file.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
        <Unlock className="w-4 h-4 shrink-0 mt-0.5 text-blue-600" />
        <span>Supports both AES-256 <strong>.pdf.enc</strong> vaults created by Protect PDF and standard password-protected PDF files. Wrong passwords are reported clearly without uploading your file.</span>
      </div>
      <FileDropzone accept=".pdf,.enc,application/pdf" label={file ? `Selected: ${file.name} (${formatBytes(file.size)})` : 'Upload encrypted .pdf.enc or password-protected PDF'} onFiles={(fs) => { setFile(fs[0]); setError(''); setMsg(''); }} />
      <input type="password" value={password} onChange={(e) => { setPassword(e.target.value); setError(''); }} placeholder="Enter password to decrypt / unlock" className="w-full max-w-md px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm" />
      {error && <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}
      {msg && <p className="inline-flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400"><CheckCircle2 className="w-4 h-4 shrink-0" /> {msg}</p>}
      <div className="flex justify-end">
        <button type="button" disabled={!file || busy} onClick={unlock} className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium disabled:opacity-50 cursor-pointer">
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} Unlock &amp; Download
        </button>
      </div>
    </div>
  );
}

export function RedactPdfTool() {
  const [file, setFile] = useState<File | null>(null);
  const [pages, setPages] = useState<string[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [boxes, setBoxes] = useState<Record<number, { x: number; y: number; w: number; h: number }[]>>({});
  const [start, setStart] = useState<[number, number] | null>(null);
  const [busy, setBusy] = useState(false);
  const [doneMsg, setDoneMsg] = useState('');
  const [error, setError] = useState('');

  const load = async (files: File[]) => {
    setError('');
    setDoneMsg('');
    setBusy(true);
    try {
      const f = files[0];
      const doc = await loadPdfDocument(await f.arrayBuffer());
      const imgs: string[] = [];
      for (let i = 1; i <= doc.numPages; i++) imgs.push((await renderPdfPageToCanvas(doc, i, 1.5)).toDataURL('image/png'));
      await doc.cleanup();
      setFile(f); setPages(imgs); setActiveIdx(0); setBoxes({});
    } catch (err) {
      setError(err instanceof Error ? `Could not load PDF: ${err.message}` : 'Invalid PDF file.');
    } finally {
      setBusy(false);
    }
  };

  const rel = (e: PointerEvent<HTMLDivElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect();
    return [Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))];
  };

  const exportRedacted = async () => {
    if (!file) return;
    setError('');
    setDoneMsg('');
    setBusy(true);
    try {
      let pdf: jsPDF | null = null;
      let totalBoxes = 0;
      for (let i = 0; i < pages.length; i++) {
        const img = await new Promise<HTMLImageElement>((res, rej) => { const el = new Image(); el.onload = () => res(el); el.onerror = rej; el.src = pages[i]; });
        const c = document.createElement('canvas');
        c.width = img.width; c.height = img.height;
        const ctx = c.getContext('2d')!;
        ctx.drawImage(img, 0, 0);
        ctx.fillStyle = '#000000';
        for (const b of boxes[i] || []) {
          ctx.fillRect(b.x * c.width, b.y * c.height, b.w * c.width, b.h * c.height);
          totalBoxes++;
        }
        const w = (c.width * 25.4) / 110;
        const h = (c.height * 25.4) / 110;
        if (!pdf) pdf = new jsPDF({ orientation: w > h ? 'landscape' : 'portrait', unit: 'mm', format: [w, h] });
        else pdf.addPage([w, h], w > h ? 'landscape' : 'portrait');
        pdf.addImage(c.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, w, h);
        c.width = 0; c.height = 0;
      }
      if (pdf) {
        pdf.setProperties({ title: '', author: '', subject: '', keywords: '', creator: '' });
        const blob = pdf.output('blob');
        downloadBlob(sanitizeOutputFilename(`redacted-${file.name}`), blob);
        setDoneMsg(`Exported permanently redacted PDF (${totalBoxes} box(es) burned in, ${formatBytes(blob.size)}). Underlying text and metadata removed.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to export redacted PDF.');
    } finally {
      setBusy(false);
    }
  };

  const undoBox = () => setBoxes((p) => ({ ...p, [activeIdx]: (p[activeIdx] || []).slice(0, -1) }));
  const totalBoxesAll = Object.values(boxes).reduce((acc, list) => acc + list.length, 0);

  return (
    <div className="space-y-4">
      {!file ? (
        <FileDropzone accept=".pdf,application/pdf" label="Upload PDF to permanently redact sensitive areas" hint="Pages are rasterized so hidden text beneath black redaction boxes is permanently removed" onFiles={load} disabled={busy} />
      ) : (
        <>
          <div className="flex flex-wrap justify-between items-center gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <span className="text-xs text-slate-600 dark:text-slate-300">
              Drag to draw permanent black redaction boxes. <strong className="tabular-nums">{totalBoxesAll}</strong> box(es) total.
            </span>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={undoBox} disabled={(boxes[activeIdx] || []).length === 0} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs disabled:opacity-40 cursor-pointer"><Undo2 className="w-3.5 h-3.5" /> Undo</button>
              <button type="button" onClick={() => setBoxes((p) => ({ ...p, [activeIdx]: [] }))} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs cursor-pointer"><Eraser className="w-3.5 h-3.5" /> Clear Page</button>
              <button type="button" onClick={() => { setFile(null); setPages([]); setBoxes({}); setDoneMsg(''); }} className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs cursor-pointer">New PDF</button>
              <button type="button" disabled={busy} onClick={exportRedacted} className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-medium disabled:opacity-50 cursor-pointer">
                {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />} Export Redacted PDF
              </button>
            </div>
          </div>
          <div className="flex justify-center p-4 rounded-xl bg-slate-100 dark:bg-slate-950">
            <div
              onPointerDown={(e) => { const p = rel(e); setStart(p); setBoxes((prev) => ({ ...prev, [activeIdx]: [...(prev[activeIdx] || []), { x: p[0], y: p[1], w: 0, h: 0 }] })); }}
              onPointerMove={(e) => { if (!start) return; const p = rel(e); setBoxes((prev) => { const list = [...(prev[activeIdx] || [])]; list[list.length - 1] = { x: Math.min(start[0], p[0]), y: Math.min(start[1], p[1]), w: Math.abs(p[0] - start[0]), h: Math.abs(p[1] - start[1]) }; return { ...prev, [activeIdx]: list }; }); }}
              onPointerUp={() => setStart(null)}
              onPointerLeave={() => setStart(null)}
              onPointerCancel={() => setStart(null)}
              className="relative inline-block cursor-crosshair touch-none select-none shadow bg-white"
            >
              <img src={pages[activeIdx]} alt="Redact page" draggable={false} className="max-w-full max-h-[520px] block" />
              {(boxes[activeIdx] || []).map((b, i) => <div key={i} style={{ left: `${b.x * 100}%`, top: `${b.y * 100}%`, width: `${b.w * 100}%`, height: `${b.h * 100}%` }} className="absolute bg-black pointer-events-none" />)}
            </div>
          </div>
          {pages.length > 1 && (
            <div className="flex flex-wrap gap-1 justify-center">
              {pages.map((_, i) => (
                <button key={i} type="button" onClick={() => setActiveIdx(i)} className={`px-2.5 py-1 rounded text-xs cursor-pointer ${activeIdx === i ? 'bg-slate-900 dark:bg-blue-600 text-white' : 'border border-slate-200 dark:border-slate-700'}`}>
                  P{i + 1}{(boxes[i]?.length || 0) > 0 ? ` (${boxes[i].length})` : ''}
                </button>
              ))}
            </div>
          )}
        </>
      )}
      {busy && !file && <div className="flex items-center gap-2 text-xs text-slate-500"><Loader2 className="w-4 h-4 animate-spin text-blue-600" /> Rendering pages...</div>}
      {doneMsg && <p className="inline-flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400"><CheckCircle2 className="w-4 h-4 shrink-0" /> {doneMsg}</p>}
      {error && <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}
    </div>
  );
}

export function RemovePdfMetadataTool() {
  const [file, setFile] = useState<File | null>(null);
  const [meta, setMeta] = useState<{ label: string; value: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  const inspectFile = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    setDone(false);
    setError('');
    try {
      const doc = await PDFDocument.load(await f.arrayBuffer(), { ignoreEncryption: true });
      const hasXmp = doc.catalog.has(PDFName.of('Metadata'));
      setMeta([
        { label: 'Title', value: doc.getTitle() || '—' },
        { label: 'Author', value: doc.getAuthor() || '—' },
        { label: 'Subject', value: doc.getSubject() || '—' },
        { label: 'Keywords', value: doc.getKeywords() || '—' },
        { label: 'Creator', value: doc.getCreator() || '—' },
        { label: 'Producer', value: doc.getProducer() || '—' },
        { label: 'XMP Packet', value: hasXmp ? 'Present (will be stripped)' : 'None' },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not inspect PDF metadata.');
      setMeta([]);
    }
  };

  const scrub = async () => {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const doc = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true });
      doc.setTitle('');
      doc.setAuthor('');
      doc.setSubject('');
      doc.setKeywords([]);
      doc.setCreator('');
      doc.setProducer('');
      if (doc.catalog.has(PDFName.of('Metadata'))) {
        doc.catalog.delete(PDFName.of('Metadata'));
      }
      const bytes = await doc.save();
      downloadBlob(sanitizeOutputFilename(`clean-${file.name}`), new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }));
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to strip metadata.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <FileDropzone accept=".pdf,application/pdf" label={file ? `Selected: ${file.name} (${formatBytes(file.size)})` : 'Upload PDF to inspect & scrub hidden document metadata'} onFiles={inspectFile} />
      {meta.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-blue-600" /> Detected Metadata (will be cleared)
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {meta.map((row) => (
              <div key={row.label} className="px-4 py-2 flex items-center justify-between gap-4">
                <span className="font-medium text-slate-500">{row.label}</span>
                <span className="font-mono text-slate-800 dark:text-slate-200 truncate">{row.value}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      {error && <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}
      {done && <p className="inline-flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400"><CheckCircle2 className="w-4 h-4" /> Clean metadata-free PDF downloaded (Title, Author, Subject, Keywords, Creator, Producer, and XMP packet stripped).</p>}
      <div className="flex justify-end">
        <button type="button" disabled={!file || busy} onClick={scrub} className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium disabled:opacity-50 cursor-pointer">
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} Remove Metadata &amp; Download
        </button>
      </div>
    </div>
  );
}
