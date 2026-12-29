import { useState, useRef, useEffect, type ChangeEvent } from 'react';
import { jsPDF } from 'jspdf';
import { ArrowLeft, ArrowRight, Camera, Download, Trash2, Upload, VideoOff } from 'lucide-react';
import { downloadDataUrl } from '../../utils/browser';

interface CapturedPage {
  id: string;
  rawUrl: string;
  brightness: number;
  contrast: number;
  cropPct: number;
}

function applyAdjustments(p: CapturedPage): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const margin = (p.cropPct / 100) * 0.2;
      const sx = img.naturalWidth * margin;
      const sy = img.naturalHeight * margin;
      const sw = Math.max(10, img.naturalWidth * (1 - margin * 2));
      const sh = Math.max(10, img.naturalHeight * (1 - margin * 2));
      const canvas = document.createElement('canvas');
      canvas.width = sw;
      canvas.height = sh;
      const ctx = canvas.getContext('2d')!;
      ctx.filter = `brightness(${p.brightness}%) contrast(${p.contrast}%)`;
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
      resolve(canvas.toDataURL('image/jpeg', 0.9));
    };
    img.src = p.rawUrl;
  });
}

export default function CameraToPdf() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [pages, setPages] = useState<CapturedPage[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const startCamera = async () => {
    setCameraError('');
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Camera access is not supported in this browser.');
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });
    } catch (err) {
      setCameraError(
        err instanceof Error
          ? `Unable to open camera (${err.message}). You can upload document photos instead.`
          : 'Camera permission denied. Upload photos directly below.'
      );
    }
  };

  const capturePhoto = () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement('canvas');
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext('2d')?.drawImage(v, 0, 0);
    const url = c.toDataURL('image/jpeg', 0.92);
    setPages((prev) => {
      const next = [...prev, { id: String(Date.now()), rawUrl: url, brightness: 105, contrast: 115, cropPct: 0 }];
      setActiveIdx(next.length - 1);
      return next;
    });
  };

  const uploadFallback = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).filter((f) => f.type.startsWith('image/'));
    files.forEach((f) => {
      const r = new FileReader();
      r.onload = () => {
        setPages((prev) => [
          ...prev,
          { id: `${Date.now()}-${Math.random()}`, rawUrl: String(r.result), brightness: 105, contrast: 115, cropPct: 0 },
        ]);
      };
      r.readAsDataURL(f);
    });
    e.target.value = '';
  };

  const move = (from: number, to: number) => {
    if (to < 0 || to >= pages.length) return;
    setPages((prev) => {
      const next = [...prev];
      const [m] = next.splice(from, 1);
      next.splice(to, 0, m);
      return next;
    });
    setActiveIdx(to);
  };

  const exportPdf = async () => {
    if (pages.length === 0) return;
    const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
    for (let i = 0; i < pages.length; i++) {
      if (i > 0) pdf.addPage();
      const processed = await applyAdjustments(pages[i]);
      const props = pdf.getImageProperties(processed);
      const maxW = 555;
      const maxH = 802;
      const ratio = Math.min(maxW / props.width, maxH / props.height);
      const w = props.width * ratio;
      const h = props.height * ratio;
      pdf.addImage(processed, 'JPEG', (595 - w) / 2, (842 - h) / 2, w, h);
    }
    pdf.save('camera-scan.pdf');
  };

  const active = pages[activeIdx];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {!cameraActive ? (
          <button type="button" onClick={startCamera} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium cursor-pointer">
            <Camera className="w-4 h-4" /> Start Camera
          </button>
        ) : (
          <>
            <button type="button" onClick={capturePhoto} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-700 text-white text-sm font-semibold cursor-pointer">
              <Camera className="w-4 h-4" /> Capture Page
            </button>
            <button type="button" onClick={stopCamera} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm cursor-pointer">
              <VideoOff className="w-4 h-4" /> Stop Camera
            </button>
          </>
        )}

        <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800">
          <Upload className="w-4 h-4" /> Upload Photo
          <input type="file" accept="image/*" multiple onChange={uploadFallback} className="hidden" />
        </label>

        {pages.length > 0 && (
          <button type="button" onClick={exportPdf} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium ml-auto cursor-pointer">
            <Download className="w-4 h-4" /> Export PDF ({pages.length} {pages.length === 1 ? 'page' : 'pages'})
          </button>
        )}
      </div>

      {cameraError && (
        <div role="alert" className="p-3.5 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 text-sm text-amber-900 dark:text-amber-200">
          {cameraError}
        </div>
      )}

      {cameraActive && (
        <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-black flex justify-center">
          <video ref={videoRef} playsInline muted className="max-h-96 w-auto" />
        </div>
      )}

      {active && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-4">
            <div className="text-sm font-semibold text-slate-900 dark:text-white">
              Adjust Page {activeIdx + 1} of {pages.length}
            </div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Brightness ({active.brightness}%)
              <input type="range" min={50} max={160} value={active.brightness} onChange={(e) => setPages((prev) => prev.map((p, i) => (i === activeIdx ? { ...p, brightness: Number(e.target.value) } : p)))} className="w-full accent-slate-900 dark:accent-blue-500" />
            </label>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Contrast ({active.contrast}%)
              <input type="range" min={60} max={200} value={active.contrast} onChange={(e) => setPages((prev) => prev.map((p, i) => (i === activeIdx ? { ...p, contrast: Number(e.target.value) } : p)))} className="w-full accent-slate-900 dark:accent-blue-500" />
            </label>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Edge Crop ({active.cropPct}%)
              <input type="range" min={0} max={100} value={active.cropPct} onChange={(e) => setPages((prev) => prev.map((p, i) => (i === activeIdx ? { ...p, cropPct: Number(e.target.value) } : p)))} className="w-full accent-slate-900 dark:accent-blue-500" />
            </label>

            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => move(activeIdx, activeIdx - 1)} disabled={activeIdx === 0} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs disabled:opacity-40 cursor-pointer">
                <ArrowLeft className="w-3.5 h-3.5" /> Move Left
              </button>
              <button type="button" onClick={() => move(activeIdx, activeIdx + 1)} disabled={activeIdx === pages.length - 1} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs disabled:opacity-40 cursor-pointer">
                Move Right <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={async () => downloadDataUrl(`scan-page-${activeIdx + 1}.jpg`, await applyAdjustments(active))} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs cursor-pointer">
                <Download className="w-3.5 h-3.5" /> JPG
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = pages.filter((_, i) => i !== activeIdx);
                  setPages(next);
                  setActiveIdx(Math.max(0, Math.min(activeIdx, next.length - 1)));
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs text-rose-600 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-3">
            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 flex justify-center overflow-hidden">
              <img
                src={active.rawUrl}
                alt={`Captured page ${activeIdx + 1}`}
                className="max-h-96 object-contain"
                style={{
                  filter: `brightness(${active.brightness}%) contrast(${active.contrast}%)`,
                  clipPath: `inset(${(active.cropPct / 100) * 20}% ${(active.cropPct / 100) * 20}%)`,
                }}
              />
            </div>

            <div className="flex gap-2 overflow-x-auto pb-1">
              {pages.map((p, i) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setActiveIdx(i)}
                  className={`relative shrink-0 w-16 h-20 rounded-md overflow-hidden border-2 cursor-pointer ${
                    i === activeIdx ? 'border-blue-600' : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <img src={p.rawUrl} alt={`Thumb ${i + 1}`} className="w-full h-full object-cover" />
                  <span className="absolute bottom-0 inset-x-0 bg-black/60 text-white text-[10px] font-mono">
                    {i + 1}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
