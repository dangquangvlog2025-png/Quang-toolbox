import { useState } from 'react';
import { PDFDocument, PageSizes } from 'pdf-lib';
import { Download, Copy, Check, CheckCircle2 } from 'lucide-react';
import { FileDropzone } from '../../components/ui/FileDropzone';
import { loadPdfDocument, renderPdfPageToCanvas, formatBytes } from '../../utils/pdfjs';
import { downloadBlob, downloadTextFile } from '../../utils/browser';
import { sanitizeOutputFilename } from '../../utils/converters/pdfRenderer';

export function PdfOverlayTool() {
  const [baseFile, setBaseFile] = useState<File | null>(null);
  const [overlayFile, setOverlayFile] = useState<File | null>(null);
  const [layer, setLayer] = useState<'under' | 'over'>('under');
  const [applyTo, setApplyTo] = useState<'all' | 'first' | 'odd' | 'even'>('all');
  const [fitMode, setFitMode] = useState<'stretch' | 'fit-center'>('fit-center');
  const [opacity, setOpacity] = useState(0.9);
  const [error, setError] = useState('');

  const apply = async () => {
    if (!baseFile || !overlayFile) return;
    setError('');
    try {
      const baseDoc = await PDFDocument.load(await baseFile.arrayBuffer());
      const overDoc = await PDFDocument.load(await overlayFile.arrayBuffer());
      if (overDoc.getPageCount() === 0) {
        setError('Overlay PDF has no pages.');
        return;
      }
      const outDoc = await PDFDocument.create();
      const basePages = baseDoc.getPages();
      const overPages = overDoc.getPages();
      const embeddedOverlays = await outDoc.embedPages(overPages);

      for (let i = 0; i < basePages.length; i++) {
        const pg = basePages[i];
        const { width, height } = pg.getSize();
        const [embeddedBase] = await outDoc.embedPages([pg]);
        const newPg = outDoc.addPage([width, height]);
        const ov = embeddedOverlays[i < embeddedOverlays.length ? i : 0];

        const matches =
          applyTo === 'all' ||
          (applyTo === 'first' && i === 0) ||
          (applyTo === 'odd' && i % 2 === 0) ||
          (applyTo === 'even' && i % 2 === 1);

        const drawOverlay = () => {
          if (fitMode === 'stretch') {
            newPg.drawPage(ov, { x: 0, y: 0, width, height, opacity });
          } else {
            const sc = Math.min(width / ov.width, height / ov.height);
            const dw = ov.width * sc;
            const dh = ov.height * sc;
            newPg.drawPage(ov, { x: (width - dw) / 2, y: (height - dh) / 2, width: dw, height: dh, opacity });
          }
        };

        if (matches && layer === 'under') drawOverlay();
        newPg.drawPage(embeddedBase, { x: 0, y: 0, width, height });
        if (matches && layer === 'over') drawOverlay();
      }
      const bytes = await outDoc.save();
      downloadBlob(sanitizeOutputFilename(`overlay-${baseFile.name}`), new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }));
    } catch (err) {
      setError(err instanceof Error ? `Overlay failed: ${err.message}` : 'Could not combine overlay PDFs. Ensure both files are valid PDFs.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <FileDropzone accept=".pdf,application/pdf" label={baseFile ? `Base: ${baseFile.name}` : '1. Upload Base PDF'} onFiles={(fs) => { setBaseFile(fs[0]); setError(''); }} />
        <FileDropzone accept=".pdf,application/pdf" label={overlayFile ? `Overlay: ${overlayFile.name}` : '2. Upload Overlay / Letterhead PDF'} onFiles={(fs) => { setOverlayFile(fs[0]); setError(''); }} />
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
        <label className="space-y-1 font-medium">Placement<select value={layer} onChange={(e) => setLayer(e.target.value as 'under' | 'over')} className="block w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"><option value="under">Behind base (Letterhead)</option><option value="over">On top (Stamp/Overlay)</option></select></label>
        <label className="space-y-1 font-medium">Apply to<select value={applyTo} onChange={(e) => setApplyTo(e.target.value as typeof applyTo)} className="block w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"><option value="all">All Pages</option><option value="first">First Page Only</option><option value="odd">Odd Pages</option><option value="even">Even Pages</option></select></label>
        <label className="space-y-1 font-medium">Scaling Mode<select value={fitMode} onChange={(e) => setFitMode(e.target.value as typeof fitMode)} className="block w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"><option value="fit-center">Fit &amp; Center</option><option value="stretch">Stretch to Fill</option></select></label>
        <label className="space-y-1 font-medium">Opacity ({Math.round(opacity * 100)}%)<input type="range" min={0.1} max={1} step={0.05} value={opacity} onChange={(e) => setOpacity(Number(e.target.value))} className="w-full mt-2" /></label>
      </div>
      {error && <p className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">{error}</p>}
      <div className="flex justify-end"><button type="button" disabled={!baseFile || !overlayFile} onClick={apply} className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium disabled:opacity-50 cursor-pointer"><Download className="w-4 h-4" /> Merge Overlay PDF</button></div>
    </div>
  );
}

export function CropPdfTool() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [origDims, setOrigDims] = useState<{ w: number; h: number } | null>(null);
  const [unit, setUnit] = useState<'pct' | 'pt'>('pct');
  const [top, setTop] = useState(5);
  const [bottom, setBottom] = useState(5);
  const [left, setLeft] = useState(5);
  const [right, setRight] = useState(5);
  const [error, setError] = useState('');

  const load = async (files: File[]) => {
    setError('');
    try {
      const f = files[0];
      if (!f) return;
      const buf = await f.arrayBuffer();
      const pdfLibDoc = await PDFDocument.load(buf.slice(0), { ignoreEncryption: true });
      const first = pdfLibDoc.getPages()[0]?.getSize();
      if (first) setOrigDims({ w: Math.round(first.width), h: Math.round(first.height) });
      const doc = await loadPdfDocument(buf.slice(0));
      const c = await renderPdfPageToCanvas(doc, 1, 1.1);
      await doc.cleanup();
      setFile(f);
      setPreviewUrl(c.toDataURL('image/png'));
    } catch (err) {
      setError(err instanceof Error ? `Could not load PDF: ${err.message}` : 'Could not read PDF file.');
    }
  };

  const apply = async () => {
    if (!file) return;
    setError('');
    try {
      const doc = await PDFDocument.load(await file.arrayBuffer());
      for (const pg of doc.getPages()) {
        const { width, height } = pg.getSize();
        const l = unit === 'pct' ? (left / 100) * width : left;
        const r = unit === 'pct' ? (right / 100) * width : right;
        const t = unit === 'pct' ? (top / 100) * height : top;
        const b = unit === 'pct' ? (bottom / 100) * height : bottom;
        const nw = width - l - r;
        const nh = height - t - b;
        if (nw < 36 || nh < 36) {
          setError('Crop margins are too large — resulting page would be smaller than 36 pt.');
          return;
        }
        pg.setCropBox(l, b, nw, nh);
        pg.setMediaBox(l, b, nw, nh);
      }
      const bytes = await doc.save();
      downloadBlob(sanitizeOutputFilename(`cropped-${file.name}`), new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }));
    } catch (err) {
      setError(err instanceof Error ? `Crop failed: ${err.message}` : 'Failed to crop PDF.');
    }
  };

  const topPct = unit === 'pct' ? top : origDims ? Math.min(45, (top / origDims.h) * 100) : 0;
  const botPct = unit === 'pct' ? bottom : origDims ? Math.min(45, (bottom / origDims.h) * 100) : 0;
  const leftPct = unit === 'pct' ? left : origDims ? Math.min(45, (left / origDims.w) * 100) : 0;
  const rightPct = unit === 'pct' ? right : origDims ? Math.min(45, (right / origDims.w) * 100) : 0;

  return (
    <div className="space-y-4">
      <FileDropzone accept=".pdf,application/pdf" label={file ? `Selected: ${file.name}` : 'Upload PDF to crop page margins'} onFiles={load} />
      {error && <p className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">{error}</p>}
      {previewUrl && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 space-y-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-medium">
            <div className="flex items-center justify-between">
              <span>Units</span>
              <div className="inline-flex rounded border border-slate-200 dark:border-slate-700 overflow-hidden">
                <button type="button" onClick={() => setUnit('pct')} className={`px-2.5 py-1 cursor-pointer ${unit === 'pct' ? 'bg-slate-900 text-white' : ''}`}>Percent %</button>
                <button type="button" onClick={() => setUnit('pt')} className={`px-2.5 py-1 cursor-pointer ${unit === 'pt' ? 'bg-slate-900 text-white' : ''}`}>Points pt</button>
              </div>
            </div>
            {origDims && <div className="text-[11px] text-slate-500 tabular-nums">Original page 1: {origDims.w} × {origDims.h} pt</div>}
            <label className="block space-y-1">Top ({top}{unit === 'pct' ? '%' : ' pt'})<input type="range" min={0} max={unit === 'pct' ? 40 : 220} value={top} onChange={(e) => setTop(Number(e.target.value))} className="w-full" /></label>
            <label className="block space-y-1">Bottom ({bottom}{unit === 'pct' ? '%' : ' pt'})<input type="range" min={0} max={unit === 'pct' ? 40 : 220} value={bottom} onChange={(e) => setBottom(Number(e.target.value))} className="w-full" /></label>
            <label className="block space-y-1">Left ({left}{unit === 'pct' ? '%' : ' pt'})<input type="range" min={0} max={unit === 'pct' ? 40 : 220} value={left} onChange={(e) => setLeft(Number(e.target.value))} className="w-full" /></label>
            <label className="block space-y-1">Right ({right}{unit === 'pct' ? '%' : ' pt'})<input type="range" min={0} max={unit === 'pct' ? 40 : 220} value={right} onChange={(e) => setRight(Number(e.target.value))} className="w-full" /></label>
            <button type="button" onClick={apply} className="w-full mt-2 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium cursor-pointer"><Download className="w-4 h-4" /> Crop &amp; Download PDF</button>
          </div>
          <div className="lg:col-span-7 flex justify-center p-4 rounded-xl bg-slate-100 dark:bg-slate-950">
            <div className="relative inline-block shadow bg-white">
              <img src={previewUrl} alt="Crop preview" className="max-w-full max-h-[460px] block" />
              <div style={{ top: `${topPct}%`, bottom: `${botPct}%`, left: `${leftPct}%`, right: `${rightPct}%` }} className="absolute border-2 border-dashed border-rose-600 bg-rose-500/10 pointer-events-none" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const SIZE_PRESETS: Record<string, [number, number]> = {
  a4: PageSizes.A4,
  letter: PageSizes.Letter,
  legal: PageSizes.Legal,
  a3: PageSizes.A3,
  a5: PageSizes.A5,
};

const MM_TO_PT = 72 / 25.4;

export function ChangePdfPageSizeTool() {
  const [file, setFile] = useState<File | null>(null);
  const [preset, setPreset] = useState('a4');
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [scaleMode, setScaleMode] = useState<'fit' | 'fill' | 'center'>('fit');
  const [customW, setCustomW] = useState(210);
  const [customH, setCustomH] = useState(297);
  const [error, setError] = useState('');

  const apply = async () => {
    if (!file) return;
    setError('');
    try {
      const src = await PDFDocument.load(await file.arrayBuffer());
      const out = await PDFDocument.create();
      let bw: number;
      let bh: number;
      if (preset === 'custom') {
        if (customW < 30 || customH < 30) {
          setError('Custom dimensions must be at least 30 × 30 mm.');
          return;
        }
        bw = customW * MM_TO_PT;
        bh = customH * MM_TO_PT;
      } else {
        [bw, bh] = SIZE_PRESETS[preset] || PageSizes.A4;
      }
      const tw = orientation === 'portrait' ? bw : bh;
      const th = orientation === 'portrait' ? bh : bw;

      const srcPages = src.getPages();
      const embedded = await out.embedPages(srcPages);
      embedded.forEach((ep) => {
        const pg = out.addPage([tw, th]);
        let sc = 1;
        if (scaleMode === 'fit') sc = Math.min(tw / ep.width, th / ep.height);
        else if (scaleMode === 'fill') sc = Math.max(tw / ep.width, th / ep.height);
        const dw = ep.width * sc;
        const dh = ep.height * sc;
        pg.drawPage(ep, { x: (tw - dw) / 2, y: (th - dh) / 2, width: dw, height: dh });
      });
      const bytes = await out.save();
      downloadBlob(sanitizeOutputFilename(`resized-${preset}-${file.name}`), new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }));
    } catch (err) {
      setError(err instanceof Error ? `Resize failed: ${err.message}` : 'Failed to resize PDF.');
    }
  };

  return (
    <div className="space-y-4">
      <FileDropzone accept=".pdf,application/pdf" label={file ? `Selected: ${file.name}` : 'Upload PDF to resize page dimensions'} onFiles={(fs) => { setFile(fs[0]); setError(''); }} />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
        <label className="space-y-1 font-medium">Target Page Size<select value={preset} onChange={(e) => setPreset(e.target.value)} className="block w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"><option value="a4">A4 (210 × 297 mm)</option><option value="letter">US Letter (8.5 × 11 in)</option><option value="legal">Legal (8.5 × 14 in)</option><option value="a3">A3 (297 × 420 mm)</option><option value="a5">A5 (148 × 210 mm)</option><option value="custom">Custom (mm)</option></select></label>
        <label className="space-y-1 font-medium">Orientation<select value={orientation} onChange={(e) => setOrientation(e.target.value as 'portrait' | 'landscape')} className="block w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"><option value="portrait">Portrait</option><option value="landscape">Landscape</option></select></label>
        <label className="space-y-1 font-medium">Scaling Mode<select value={scaleMode} onChange={(e) => setScaleMode(e.target.value as typeof scaleMode)} className="block w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"><option value="fit">Fit &amp; Center</option><option value="fill">Fill (Crop Excess)</option><option value="center">Center (No Scaling)</option></select></label>
        {preset === 'custom' && (
          <div className="flex gap-2 items-end">
            <label className="space-y-1 font-medium flex-1">W (mm)<input type="number" min={30} max={2000} value={customW} onChange={(e) => setCustomW(Number(e.target.value))} className="w-full px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums" /></label>
            <label className="space-y-1 font-medium flex-1">H (mm)<input type="number" min={30} max={2000} value={customH} onChange={(e) => setCustomH(Number(e.target.value))} className="w-full px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums" /></label>
          </div>
        )}
      </div>
      {error && <p className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">{error}</p>}
      <div className="flex justify-end"><button type="button" disabled={!file} onClick={apply} className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium disabled:opacity-50 cursor-pointer"><Download className="w-4 h-4" /> Resize &amp; Download PDF</button></div>
    </div>
  );
}

export function ChangePdfInfoTool() {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [subject, setSubject] = useState('');
  const [keywords, setKeywords] = useState('');
  const [creator, setCreator] = useState('');
  const [producer, setProducer] = useState('');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  const load = async (files: File[]) => {
    setError('');
    setSaved(false);
    try {
      const f = files[0];
      if (!f) return;
      const doc = await PDFDocument.load(await f.arrayBuffer(), { ignoreEncryption: true });
      setFile(f);
      setTitle(doc.getTitle() || '');
      setAuthor(doc.getAuthor() || '');
      setSubject(doc.getSubject() || '');
      setKeywords(doc.getKeywords() || '');
      setCreator(doc.getCreator() || '');
      setProducer(doc.getProducer() || '');
    } catch (err) {
      setError(err instanceof Error ? `Could not read PDF metadata: ${err.message}` : 'Could not load PDF file.');
    }
  };

  const save = async () => {
    if (!file) return;
    setError('');
    try {
      const doc = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true });
      doc.setTitle(title);
      doc.setAuthor(author);
      doc.setSubject(subject);
      doc.setKeywords(keywords.split(',').map((k) => k.trim()).filter(Boolean));
      doc.setCreator(creator);
      doc.setProducer(producer);
      doc.setModificationDate(new Date());
      const bytes = await doc.save();
      downloadBlob(sanitizeOutputFilename(`updated-info-${file.name}`), new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }));
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? `Could not save metadata: ${err.message}` : 'Failed to save PDF metadata.');
    }
  };

  return (
    <div className="space-y-4">
      <FileDropzone accept=".pdf,application/pdf" label={file ? `Selected: ${file.name}` : 'Upload PDF to edit document information'} onFiles={load} />
      {error && <p className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">{error}</p>}
      {file && (
        <div className="space-y-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="text-xs font-medium space-y-1">Title<input value={title} onChange={(e) => setTitle(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" /></label>
            <label className="text-xs font-medium space-y-1">Author<input value={author} onChange={(e) => setAuthor(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" /></label>
            <label className="text-xs font-medium space-y-1">Subject<input value={subject} onChange={(e) => setSubject(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" /></label>
            <label className="text-xs font-medium space-y-1">Keywords (comma-separated)<input value={keywords} onChange={(e) => setKeywords(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" /></label>
            <label className="text-xs font-medium space-y-1">Creator<input value={creator} onChange={(e) => setCreator(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" /></label>
            <label className="text-xs font-medium space-y-1">Producer<input value={producer} onChange={(e) => setProducer(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" /></label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            {saved ? <span className="inline-flex items-center gap-1.5 text-xs text-emerald-700"><CheckCircle2 className="w-4 h-4" /> Updated PDF downloaded.</span> : <span />}
            <button type="button" onClick={save} className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium cursor-pointer"><Download className="w-4 h-4" /> Save Metadata PDF</button>
          </div>
        </div>
      )}
    </div>
  );
}

export function PdfInfoTool() {
  const [info, setInfo] = useState<Record<string, unknown> | null>(null);
  const [pageDims, setPageDims] = useState<{ page: number; wPt: number; hPt: number; wMm: number; hMm: number; rot: number }[]>([]);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const load = async (files: File[]) => {
    setError('');
    try {
      const f = files[0];
      if (!f) return;
      const buf = await f.arrayBuffer();
      const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
      const pages = doc.getPages();
      const first = pages[0]?.getSize();
      const formCount = (() => {
        try {
          return doc.getForm().getFields().length;
        } catch {
          return 0;
        }
      })();
      const rawHead = new TextDecoder().decode(new Uint8Array(buf.slice(0, 16)));
      const version = rawHead.match(/%PDF-(\d+\.\d+)/)?.[1] || 'Unknown';
      setInfo({
        fileName: f.name,
        fileSize: formatBytes(f.size),
        pdfVersion: version,
        pageCount: pages.length,
        firstPageSizePt: first ? `${Math.round(first.width)} × ${Math.round(first.height)} pt` : '—',
        orientation: first ? (first.width > first.height ? 'Landscape' : 'Portrait') : '—',
        encrypted: doc.isEncrypted,
        interactiveFormFields: formCount,
        title: doc.getTitle() || '—',
        author: doc.getAuthor() || '—',
        subject: doc.getSubject() || '—',
        keywords: doc.getKeywords() || '—',
        creator: doc.getCreator() || '—',
        producer: doc.getProducer() || '—',
        creationDate: doc.getCreationDate()?.toISOString() || '—',
        modificationDate: doc.getModificationDate()?.toISOString() || '—',
      });
      setPageDims(
        pages.map((p, i) => {
          const { width, height } = p.getSize();
          return {
            page: i + 1,
            wPt: Math.round(width),
            hPt: Math.round(height),
            wMm: Math.round((width * 25.4) / 72),
            hMm: Math.round((height * 25.4) / 72),
            rot: p.getRotation().angle,
          };
        })
      );
    } catch (err) {
      setInfo(null);
      setPageDims([]);
      setError(err instanceof Error ? `Could not inspect PDF: ${err.message}` : 'Invalid or unreadable PDF file.');
    }
  };

  const json = info ? JSON.stringify({ ...info, pages: pageDims }, null, 2) : '';

  return (
    <div className="space-y-4">
      <FileDropzone accept=".pdf,application/pdf" label="Upload PDF to inspect technical metadata" onFiles={load} />
      {error && <p className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">{error}</p>}
      {info && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {Object.entries(info).map(([k, v]) => (
              <div key={k} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <div className="text-[11px] uppercase tracking-wide font-semibold text-slate-500">{k.replace(/([A-Z])/g, ' $1')}</div>
                <div className="text-sm font-medium text-slate-900 dark:text-white mt-0.5 truncate">{String(v)}</div>
              </div>
            ))}
          </div>
          {pageDims.length > 0 && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="px-4 py-2 bg-slate-50 dark:bg-slate-950 text-xs font-semibold text-slate-600 dark:text-slate-300">Page Dimensions</div>
              <div className="max-h-56 overflow-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-100/60 dark:bg-slate-900 text-slate-500">
                    <tr>
                      <th className="px-4 py-2">Page</th>
                      <th className="px-4 py-2">Points (pt)</th>
                      <th className="px-4 py-2">Millimeters (mm)</th>
                      <th className="px-4 py-2">Rotation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 tabular-nums">
                    {pageDims.map((pd) => (
                      <tr key={pd.page}>
                        <td className="px-4 py-1.5 font-medium">#{pd.page}</td>
                        <td className="px-4 py-1.5">{pd.wPt} × {pd.hPt} pt</td>
                        <td className="px-4 py-1.5">{pd.wMm} × {pd.hMm} mm</td>
                        <td className="px-4 py-1.5">{pd.rot}°</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          <div className="flex gap-2 justify-end">
            <button type="button" onClick={() => { navigator.clipboard?.writeText(json); setCopied(true); setTimeout(() => setCopied(false), 1500); }} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer">
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />} {copied ? 'Copied' : 'Copy JSON'}
            </button>
            <button type="button" onClick={() => downloadTextFile('pdf-info.json', json, 'application/json')} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-medium cursor-pointer">
              <Download className="w-3.5 h-3.5" /> Export Report
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
