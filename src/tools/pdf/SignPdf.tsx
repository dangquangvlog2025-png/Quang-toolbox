import { useState, useRef, type ChangeEvent, type PointerEvent } from 'react';
import { PDFDocument } from 'pdf-lib';
import { Download, Eraser, Info, Loader2, RotateCcw, Upload } from 'lucide-react';
import { FileDropzone } from '../../components/ui/FileDropzone';
import { downloadBlob } from '../../utils/browser';
import { loadPdfDocument, renderPdfPageToCanvas } from '../../utils/pdfjs';

type SigMode = 'draw' | 'type' | 'upload';

export default function SignPdf() {
  const [file, setFile] = useState<File | null>(null);
  const [previews, setPreviews] = useState<string[]>([]);
  const [pageIdx, setPageIdx] = useState(0);
  const [sigMode, setSigMode] = useState<SigMode>('draw');
  const [typedName, setTypedName] = useState('Nguyen Quang');
  const [sigColor, setSigColor] = useState('#0f172a');
  const [sigDataUrl, setSigDataUrl] = useState('');
  const [posX, setPosX] = useState(60);
  const [posY, setPosY] = useState(78);
  const [sigWidth, setSigWidth] = useState(26);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const drawCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);

  const handleFiles = async (files: File[]) => {
    const f = files[0];
    if (!f || (f.type !== 'application/pdf' && !f.name.toLowerCase().endsWith('.pdf'))) {
      setError('Please upload a valid PDF file.');
      return;
    }
    if (f.size > 30 * 1024 * 1024) {
      setError('File exceeds 30 MB limit.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const doc = await loadPdfDocument(await f.arrayBuffer());
      const imgs: string[] = [];
      for (let i = 1; i <= doc.numPages; i++) {
        const c = await renderPdfPageToCanvas(doc, i, 1.1);
        imgs.push(c.toDataURL('image/png'));
      }
      await doc.cleanup();
      setFile(f);
      setPreviews(imgs);
      setPageIdx(imgs.length - 1);
    } catch {
      setError('Could not load PDF file.');
    } finally {
      setBusy(false);
    }
  };

  const startDraw = (e: PointerEvent<HTMLCanvasElement>) => {
    const c = drawCanvasRef.current;
    if (!c) return;
    const rect = c.getBoundingClientRect();
    const ctx = c.getContext('2d');
    if (!ctx) return;
    drawingRef.current = true;
    ctx.strokeStyle = sigColor;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(((e.clientX - rect.left) / rect.width) * c.width, ((e.clientY - rect.top) / rect.height) * c.height);
  };

  const moveDraw = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !drawCanvasRef.current) return;
    const c = drawCanvasRef.current;
    const rect = c.getBoundingClientRect();
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.lineTo(((e.clientX - rect.left) / rect.width) * c.width, ((e.clientY - rect.top) / rect.height) * c.height);
    ctx.stroke();
  };

  const endDraw = () => {
    if (!drawingRef.current || !drawCanvasRef.current) return;
    drawingRef.current = false;
    setSigDataUrl(drawCanvasRef.current.toDataURL('image/png'));
  };

  const clearPad = () => {
    const c = drawCanvasRef.current;
    if (!c) return;
    c.getContext('2d')?.clearRect(0, 0, c.width, c.height);
    setSigDataUrl('');
  };

  const buildTypedSig = (name: string, col: string) => {
    setTypedName(name);
    if (!name.trim()) {
      setSigDataUrl('');
      return;
    }
    const c = document.createElement('canvas');
    c.width = 480;
    c.height = 140;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = col;
    ctx.font = 'italic 58px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, 240, 70);
    setSigDataUrl(c.toDataURL('image/png'));
  };

  const handleSigUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f || !f.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => setSigDataUrl(String(reader.result));
    reader.readAsDataURL(f);
  };

  const exportSignedPdf = async () => {
    if (!file || !sigDataUrl) {
      setError('Create or upload a signature first.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const pdfDoc = await PDFDocument.load(await file.arrayBuffer());
      const page = pdfDoc.getPage(pageIdx);
      const { width, height } = page.getSize();
      const sigBytes = await fetch(sigDataUrl).then((r) => r.arrayBuffer());
      const img = sigDataUrl.includes('image/png')
        ? await pdfDoc.embedPng(sigBytes)
        : await pdfDoc.embedJpg(sigBytes);

      const drawW = (sigWidth / 100) * width;
      const drawH = (img.height / img.width) * drawW;
      const x = (posX / 100) * width;
      const y = height - (posY / 100) * height - drawH;
      page.drawImage(img, { x, y, width: drawW, height: drawH });

      const outBytes = await pdfDoc.save();
      downloadBlob(`${file.name.replace(/\.pdf$/i, '')}-signed.pdf`, new Blob([outBytes.buffer as ArrayBuffer], { type: 'application/pdf' }));
    } catch {
      setError('Failed to embed signature. Use a PNG or JPG signature image.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3 p-3.5 rounded-lg border border-blue-200 dark:border-blue-900/60 bg-blue-50 dark:bg-blue-950/30 text-xs sm:text-sm text-blue-900 dark:text-blue-200">
        <Info className="w-4 h-4 shrink-0 mt-0.5 text-blue-600" />
        <p>
          Places a <strong>visual signature image</strong> on your PDF locally in your browser. It is not a cryptographic PKI digital certificate.
        </p>
      </div>

      {!file ? (
        <FileDropzone
          accept="application/pdf,.pdf"
          label="Drop a PDF here to sign"
          hint="Maximum 30 MB · Draw, type, or upload your signature"
          onFiles={handleFiles}
          disabled={busy}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-5">
            <div className="flex items-center justify-between">
              <div className="inline-flex gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                {(['draw', 'type', 'upload'] as SigMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setSigMode(m);
                      if (m === 'type') buildTypedSig(typedName, sigColor);
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize cursor-pointer ${
                      sigMode === m ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
              <input type="color" value={sigColor} onChange={(e) => { setSigColor(e.target.value); if (sigMode === 'type') buildTypedSig(typedName, e.target.value); }} aria-label="Signature ink color" className="w-9 h-8 rounded cursor-pointer" />
            </div>

            {sigMode === 'draw' && (
              <div className="space-y-2">
                <canvas
                  ref={drawCanvasRef}
                  width={420}
                  height={140}
                  onPointerDown={startDraw}
                  onPointerMove={moveDraw}
                  onPointerUp={endDraw}
                  onPointerLeave={endDraw}
                  className="w-full h-36 rounded-lg border-2 border-dashed border-slate-300 dark:border-slate-700 bg-white touch-none cursor-crosshair"
                />
                <button type="button" onClick={clearPad} className="inline-flex items-center gap-1 text-xs text-slate-600 hover:text-rose-600 cursor-pointer">
                  <Eraser className="w-3.5 h-3.5" /> Clear pad
                </button>
              </div>
            )}

            {sigMode === 'type' && (
              <input
                type="text"
                value={typedName}
                onChange={(e) => buildTypedSig(e.target.value, sigColor)}
                placeholder="Type your signature name"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-serif italic text-xl"
              />
            )}

            {sigMode === 'upload' && (
              <label className="flex items-center justify-center gap-2 p-4 rounded-lg border-2 border-dashed border-slate-300 dark:border-slate-700 cursor-pointer text-sm">
                <Upload className="w-4 h-4" /> Upload PNG/JPG signature
                <input type="file" accept="image/png,image/jpeg" onChange={handleSigUpload} className="hidden" />
              </label>
            )}

            <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-600 dark:text-slate-400">
              <label className="block space-y-1">
                Target Page
                <select value={pageIdx} onChange={(e) => setPageIdx(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white">
                  {previews.map((_, i) => (
                    <option key={i} value={i}>Page {i + 1} of {previews.length}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                Horizontal Position ({posX}%)
                <input type="range" min={0} max={85} value={posX} onChange={(e) => setPosX(Number(e.target.value))} className="w-full accent-slate-900 dark:accent-blue-500" />
              </label>
              <label className="block">
                Vertical Position ({posY}%)
                <input type="range" min={0} max={90} value={posY} onChange={(e) => setPosY(Number(e.target.value))} className="w-full accent-slate-900 dark:accent-blue-500" />
              </label>
              <label className="block">
                Signature Width ({sigWidth}%)
                <input type="range" min={10} max={60} value={sigWidth} onChange={(e) => setSigWidth(Number(e.target.value))} className="w-full accent-slate-900 dark:accent-blue-500" />
              </label>
            </div>

            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={exportSignedPdf} disabled={busy || !sigDataUrl} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium disabled:opacity-50 cursor-pointer">
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                Download Signed PDF
              </button>
              <button type="button" onClick={() => { setFile(null); setPreviews([]); }} className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm cursor-pointer">
                <RotateCcw className="w-4 h-4" /> Reset
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 flex justify-center overflow-auto">
            {previews[pageIdx] && (
              <div className="relative inline-block bg-white shadow">
                <img src={previews[pageIdx]} alt={`Page ${pageIdx + 1}`} className="block max-w-full max-h-[580px] h-auto" />
                {sigDataUrl && (
                  <img
                    src={sigDataUrl}
                    alt="Signature overlay"
                    className="absolute pointer-events-none select-none"
                    style={{ left: `${posX}%`, top: `${posY}%`, width: `${sigWidth}%` }}
                  />
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {error && (
        <div role="alert" className="p-3.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}
    </div>
  );
}
