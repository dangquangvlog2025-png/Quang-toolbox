import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  HelpCircle,
  RefreshCw,
  RotateCw,
  Shuffle,
  Upload,
} from 'lucide-react';
import { createPrintCanvas, drawPrintHeader, exportCanvasPng, exportCanvasesToPdf } from '../../utils/puzzleExportHelpers';
import { PuzzleStudioActionBar } from '../../components/puzzles/PuzzleStudioControls';
import { cryptoRandomInt } from '../../utils/browser';
import { playPuzzleTone } from '../../utils/puzzleSoundFx';

// ============================================================================
// SAMPLE ARTWORK GENERATOR (Zero network dependency)
// ============================================================================

function createSampleArtworkDataUrl(theme: 'mountain' | 'space' | 'garden'): string {
  const { canvas, ctx } = createPrintCanvas(900, 600);
  if (theme === 'mountain') {
    const grad = ctx.createLinearGradient(0, 0, 0, 600);
    grad.addColorStop(0, '#0284c7');
    grad.addColorStop(0.65, '#bae6fd');
    grad.addColorStop(1, '#dcfce7');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 900, 600);

    // Sun
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(720, 120, 56, 0, Math.PI * 2);
    ctx.fill();

    // Mountains
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.moveTo(0, 480);
    ctx.lineTo(240, 210);
    ctx.lineTo(480, 480);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(310, 480);
    ctx.lineTo(590, 170);
    ctx.lineTo(900, 480);
    ctx.closePath();
    ctx.fill();

    // Snow peaks
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(590, 170);
    ctx.lineTo(525, 250);
    ctx.lineTo(575, 238);
    ctx.lineTo(615, 258);
    ctx.lineTo(655, 244);
    ctx.closePath();
    ctx.fill();

    // Lake & foreground hills
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(0, 470, 900, 130);
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.ellipse(180, 570, 260, 75, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (theme === 'space') {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 900, 600);
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = i % 3 === 0 ? '#fde68a' : '#e2e8f0';
      ctx.beginPath();
      ctx.arc((i * 137) % 880 + 10, (i * 97) % 580 + 10, (i % 3) + 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.arc(320, 310, 120, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.ellipse(320, 310, 210, 44, -0.32, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(690, 180, 62, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#ecfccb';
    ctx.fillRect(0, 0, 900, 600);
    const colors = ['#e11d48', '#2563eb', '#d97706', '#7c3aed', '#059669'];
    for (let i = 0; i < 15; i++) {
      const cx = 120 + (i % 5) * 165;
      const cy = 120 + Math.floor(i / 5) * 180;
      ctx.fillStyle = colors[i % colors.length];
      for (let p = 0; p < 6; p++) {
        const ang = (p * Math.PI) / 3;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(ang) * 34, cy + Math.sin(ang) * 34, 24, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(cx, cy, 22, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return canvas.toDataURL('image/png');
}

// ============================================================================
// TOOL 23: JIGSAW PUZZLE MAKER
// ============================================================================

interface JigsawPieceState {
  pieceId: number; // 0 .. rows*cols - 1
  rotation: number; // 0, 90, 180, 270
}

export function JigsawPuzzleMakerTool() {
  const [sampleTheme, setSampleTheme] = useState<'mountain' | 'space' | 'garden'>('mountain');
  const [imageSrc, setImageSrc] = useState<string>(() => createSampleArtworkDataUrl('mountain'));
  const [rows, setRows] = useState(3);
  const [cols, setCols] = useState(4);
  const [allowRotation, setAllowRotation] = useState(false);
  const [tiles, setTiles] = useState<JigsawPieceState[]>([]);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [moves, setMoves] = useState(0);
  const [showGuide, setShowGuide] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const totalPieces = rows * cols;

  const initPuzzle = useCallback(() => {
    const order = Array.from({ length: totalPieces }, (_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = cryptoRandomInt(i + 1);
      [order[i], order[j]] = [order[j], order[i]];
    }
    setTiles(
      order.map((pieceId) => ({
        pieceId,
        rotation: allowRotation ? cryptoRandomInt(4) * 90 : 0,
      }))
    );
    setSelectedIdx(null);
    setMoves(0);
  }, [allowRotation, totalPieces]);

  useEffect(() => {
    initPuzzle();
  }, [initPuzzle]);

  const isSolved = useMemo(
    () =>
      tiles.length === totalPieces &&
      tiles.every((t, idx) => t.pieceId === idx && t.rotation % 360 === 0),
    [tiles, totalPieces]
  );

  const handleUpload = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setUploadError('Please select a PNG, JPEG, or WebP image.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setUploadError('Image exceeds 10 MB limit.');
      return;
    }
    setUploadError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageSrc(reader.result);
        initPuzzle();
      }
    };
    reader.readAsDataURL(file);
  };

  const swapPositions = (a: number, b: number) => {
    if (a === b) return;
    setTiles((prev) => {
      const next = [...prev];
      [next[a], next[b]] = [next[b], next[a]];
      return next;
    });
    setMoves((m) => m + 1);
    playPuzzleTone('move', true);
  };

  const handleSlotClick = (idx: number) => {
    if (isSolved) return;
    if (selectedIdx === null) {
      setSelectedIdx(idx);
      return;
    }
    if (selectedIdx === idx) {
      if (allowRotation) {
        setTiles((prev) =>
          prev.map((t, i) => (i === idx ? { ...t, rotation: (t.rotation + 90) % 360 } : t))
        );
        setMoves((m) => m + 1);
      }
      setSelectedIdx(null);
      return;
    }
    swapPositions(selectedIdx, idx);
    setSelectedIdx(null);
  };

  const rotateSelected = () => {
    if (selectedIdx === null || !allowRotation) return;
    setTiles((prev) =>
      prev.map((t, i) => (i === selectedIdx ? { ...t, rotation: (t.rotation + 90) % 360 } : t))
    );
    setMoves((m) => m + 1);
  };

  const buildPrintableCutoutCanvas = (withImageCutLines: boolean): Promise<HTMLCanvasElement> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const { canvas, ctx } = createPrintCanvas(1200, 960);
        const topY = drawPrintHeader(
          ctx,
          1200,
          `Printable Jigsaw Puzzle (${cols}×${rows} Pieces)`,
          withImageCutLines ? 'Cut along the black puzzle lines' : 'Reference Preview'
        );
        const boardW = 960;
        const boardH = Math.round((img.height / img.width) * boardW);
        const drawH = Math.min(720, boardH);
        const drawW = Math.round(drawH * (img.width / img.height));
        const ox = Math.round((1200 - drawW) / 2);
        const oy = topY + 24;

        ctx.drawImage(img, ox, oy, drawW, drawH);

        if (withImageCutLines) {
          const cw = drawW / cols;
          const ch = drawH / rows;
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 3;
          ctx.strokeRect(ox, oy, drawW, drawH);
          for (let r = 1; r < rows; r++) {
            ctx.beginPath();
            ctx.moveTo(ox, oy + r * ch);
            for (let c = 0; c < cols; c++) {
              const midX = ox + c * cw + cw / 2;
              const yLine = oy + r * ch;
              const knob = (r + c) % 2 === 0 ? -12 : 12;
              ctx.lineTo(midX - 10, yLine);
              ctx.arc(midX, yLine + knob, 10, knob > 0 ? Math.PI : 0, knob > 0 ? 0 : Math.PI, knob < 0);
              ctx.lineTo(ox + (c + 1) * cw, yLine);
            }
            ctx.stroke();
          }
          for (let c = 1; c < cols; c++) {
            ctx.beginPath();
            ctx.moveTo(ox + c * cw, oy);
            for (let r = 0; r < rows; r++) {
              const midY = oy + r * ch + ch / 2;
              const xLine = ox + c * cw;
              const knob = (r + c) % 2 === 0 ? 12 : -12;
              ctx.lineTo(xLine, midY - 10);
              ctx.arc(xLine + knob, midY, 10, knob > 0 ? -Math.PI / 2 : Math.PI / 2, knob > 0 ? Math.PI / 2 : -Math.PI / 2, knob < 0);
              ctx.lineTo(xLine, oy + (r + 1) * ch);
            }
            ctx.stroke();
          }
        }
        resolve(canvas);
      };
      img.src = imageSrc;
    });
  };

  const handleExportPng = async () => {
    const c = await buildPrintableCutoutCanvas(true);
    exportCanvasPng(`jigsaw-${cols}x${rows}.png`, c);
  };

  const handleExportPdf = async () => {
    const sheet = await buildPrintableCutoutCanvas(true);
    exportCanvasesToPdf(`jigsaw-cutout-${cols}x${rows}.pdf`, [sheet], { widthIn: 11, heightIn: 8.5 });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
          <Upload className="w-4 h-4" /> Upload Image
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => handleUpload(e.target.files?.[0])}
          />
        </label>

        <div className="space-y-1">
          <label htmlFor="jig-theme" className="block text-[11px] font-medium text-slate-500">Sample Art</label>
          <select
            id="jig-theme"
            value={sampleTheme}
            onChange={(e) => {
              const t = e.target.value as 'mountain' | 'space' | 'garden';
              setSampleTheme(t);
              setImageSrc(createSampleArtworkDataUrl(t));
            }}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
          >
            <option value="mountain">Alpine Peaks</option>
            <option value="space">Cosmic Rings</option>
            <option value="garden">Floral Mosaic</option>
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor="jig-grid" className="block text-[11px] font-medium text-slate-500">Grid Cut</label>
          <select
            id="jig-grid"
            value={`${rows}x${cols}`}
            onChange={(e) => {
              const [r, c] = e.target.value.split('x').map(Number);
              setRows(r);
              setCols(c);
            }}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
          >
            <option value="3x3">3 × 3 (9 pcs)</option>
            <option value="3x4">3 × 4 (12 pcs)</option>
            <option value="4x4">4 × 4 (16 pcs)</option>
            <option value="4x5">4 × 5 (20 pcs)</option>
            <option value="5x6">5 × 6 (30 pcs)</option>
          </select>
        </div>

        <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300 pb-2 cursor-pointer">
          <input
            type="checkbox"
            checked={allowRotation}
            onChange={(e) => setAllowRotation(e.target.checked)}
            className="accent-blue-600"
          />
          Piece Rotation
        </label>

        <button
          type="button"
          onClick={initPuzzle}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold cursor-pointer"
        >
          <Shuffle className="w-3.5 h-3.5" /> Reshuffle
        </button>

        {allowRotation && (
          <button
            type="button"
            disabled={selectedIdx === null}
            onClick={rotateSelected}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" /> Rotate Selected
          </button>
        )}

        <button
          type="button"
          onClick={() => setShowGuide((g) => !g)}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
        >
          {showGuide ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          Preview Target
        </button>

        <button
          type="button"
          onClick={handleExportPng}
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
        >
          Cutout PNG
        </button>
        <button
          type="button"
          onClick={handleExportPdf}
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
        >
          Cutout PDF
        </button>
      </div>

      {uploadError && <p className="text-xs text-rose-600 dark:text-rose-400">{uploadError}</p>}

      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <span>Drag pieces onto each other or tap two tiles to swap{allowRotation ? ' (tap selected piece again to rotate 90°)' : ''}.</span>
        <span className="font-mono tabular-nums">Moves: <strong>{moves}</strong></span>
      </div>

      {isSolved && (
        <div className="p-3.5 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 text-sm font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5" /> Jigsaw Completed in {moves} moves!
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className={showGuide ? 'lg:col-span-8' : 'lg:col-span-12'}>
          <div
            className="grid gap-1 p-2 rounded-xl border-2 border-slate-300 dark:border-slate-700 bg-slate-200 dark:bg-slate-900 max-w-3xl mx-auto"
            style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
          >
            {tiles.map((tile, slotIdx) => {
              const srcR = Math.floor(tile.pieceId / cols);
              const srcC = tile.pieceId % cols;
              const bgPosX = cols === 1 ? 0 : (srcC / (cols - 1)) * 100;
              const bgPosY = rows === 1 ? 0 : (srcR / (rows - 1)) * 100;
              const correctHere = tile.pieceId === slotIdx && tile.rotation % 360 === 0;
              const isSelected = selectedIdx === slotIdx;

              return (
                <button
                  key={slotIdx}
                  type="button"
                  draggable={!isSolved}
                  onDragStart={(e) => e.dataTransfer.setData('text/plain', String(slotIdx))}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const fromIdx = Number(e.dataTransfer.getData('text/plain'));
                    if (Number.isInteger(fromIdx) && !isSolved) swapPositions(fromIdx, slotIdx);
                  }}
                  onClick={() => handleSlotClick(slotIdx)}
                  aria-label={`Jigsaw slot ${slotIdx + 1}`}
                  className={`relative aspect-[3/2] rounded overflow-hidden cursor-pointer transition-all ${
                    isSelected
                      ? 'ring-4 ring-blue-500 scale-[0.97] z-10'
                      : correctHere
                      ? 'ring-1 ring-emerald-400/70'
                      : 'ring-1 ring-slate-900/20'
                  }`}
                >
                  <div
                    className="w-full h-full transition-transform duration-150"
                    style={{
                      backgroundImage: `url(${imageSrc})`,
                      backgroundSize: `${cols * 100}% ${rows * 100}%`,
                      backgroundPosition: `${bgPosX}% ${bgPosY}%`,
                      transform: `rotate(${tile.rotation}deg)`,
                    }}
                  />
                </button>
              );
            })}
          </div>
        </div>

        {showGuide && (
          <div className="lg:col-span-4 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2">
            <div className="text-xs font-semibold text-slate-500">Original Reference</div>
            <img src={imageSrc} alt="Reference target" className="w-full rounded-lg border border-slate-200 dark:border-slate-700" />
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// TOOL 24: SPOT THE DIFFERENCE CREATOR
// ============================================================================

interface SpotDiffItem {
  id: number;
  nx: number; // normalized 0..1
  ny: number;
  radiusNorm: number;
  label: string;
}

interface GeneratedSpotPair {
  sceneAUrl: string;
  sceneBUrl: string;
  diffs: SpotDiffItem[];
  activeSet: Set<number>;
}

const SPOT_W = 900;
const SPOT_H = 620;

function drawSpotScene(ctx: CanvasRenderingContext2D, activeMask: Set<number>) {
  const W = SPOT_W;
  const H = SPOT_H;
  // Crisp sky & meadow scene
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#38bdf8');
  sky.addColorStop(0.6, '#e0f2fe');
  sky.addColorStop(1, '#bbf7d0');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

    // Grass horizon
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(0, 390, W, 230);

    // House base
    ctx.fillStyle = activeMask.has(1) ? '#f59e0b' : '#fbbf24';
    ctx.fillRect(280, 260, 260, 175);
    ctx.fillStyle = activeMask.has(2) ? '#1d4ed8' : '#dc2626';
    ctx.beginPath();
    ctx.moveTo(255, 260);
    ctx.lineTo(410, 160);
    ctx.lineTo(565, 260);
    ctx.closePath();
    ctx.fill();

    // Door & Windows
    ctx.fillStyle = '#78350f';
    ctx.fillRect(382, 345, 56, 90);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(310, 295, 48, 48);
    if (!activeMask.has(3)) {
      ctx.fillRect(464, 295, 48, 48);
    }

    // Sun & Extra cloud
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(135, 110, activeMask.has(4) ? 28 : 48, 0, Math.PI * 2);
    ctx.fill();

    // Tree left
    ctx.fillStyle = '#7c2d12';
    ctx.fillRect(110, 325, 28, 115);
    ctx.fillStyle = '#16a34a';
    ctx.beginPath();
    ctx.arc(124, 300, 56, 0, Math.PI * 2);
    ctx.fill();
    if (activeMask.has(5)) {
      // Apple on tree
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(138, 290, 12, 0, Math.PI * 2);
      ctx.fill();
    }

    // Chimney & Smoke
    if (!activeMask.has(6)) {
      ctx.fillStyle = '#475569';
      ctx.fillRect(470, 175, 32, 65);
    }

    // Pond on right
    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.ellipse(735, 485, 110, 48, 0, 0, Math.PI * 2);
    ctx.fill();
    if (activeMask.has(7)) {
      // Sailboat or duck dot
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(735, 478, 16, 0, Math.PI * 2);
      ctx.fill();
    }

    // Clouds
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(650, 115, 34, 0, Math.PI * 2);
    ctx.arc(690, 110, 40, 0, Math.PI * 2);
    ctx.arc(730, 118, 30, 0, Math.PI * 2);
    ctx.fill();
    if (activeMask.has(8)) {
      ctx.fillStyle = '#1e293b';
      ctx.font = 'bold 28px sans-serif';
      ctx.fillText('★', 678, 120);
    }

    // Fence posts right
    ctx.fillStyle = '#ffffff';
    [590, 620, 650].forEach((fx) => ctx.fillRect(fx, 385, 12, 52));
    if (!activeMask.has(9)) {
      ctx.fillRect(680, 385, 12, 52);
    }

    // Bird in sky
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    if (!activeMask.has(10)) {
      ctx.beginPath();
      ctx.arc(310, 95, 14, Math.PI, 0);
      ctx.arc(338, 95, 14, Math.PI, 0);
      ctx.stroke();
    }
}

function generateSpotDifferencePair(count: number, seed: number): GeneratedSpotPair {
  const W = SPOT_W;
  const H = SPOT_H;

  const catalog: SpotDiffItem[] = [
    { id: 1, nx: 330 / W, ny: 380 / H, radiusNorm: 0.07, label: 'Wall hue' },
    { id: 2, nx: 410 / W, ny: 215 / H, radiusNorm: 0.075, label: 'Roof color' },
    { id: 3, nx: 488 / W, ny: 319 / H, radiusNorm: 0.06, label: 'Missing right window' },
    { id: 4, nx: 135 / W, ny: 110 / H, radiusNorm: 0.07, label: 'Sun size' },
    { id: 5, nx: 138 / W, ny: 290 / H, radiusNorm: 0.055, label: 'Fruit on tree' },
    { id: 6, nx: 486 / W, ny: 200 / H, radiusNorm: 0.065, label: 'Missing chimney' },
    { id: 7, nx: 735 / W, ny: 478 / H, radiusNorm: 0.065, label: 'Pond duck' },
    { id: 8, nx: 690 / W, ny: 112 / H, radiusNorm: 0.065, label: 'Cloud star' },
    { id: 9, nx: 686 / W, ny: 410 / H, radiusNorm: 0.055, label: 'Fence post' },
    { id: 10, nx: 324 / W, ny: 95 / H, radiusNorm: 0.06, label: 'Flying bird' },
  ];

  // Deterministic pseudo-shuffle based on seed
  const rotated = [...catalog];
  for (let i = rotated.length - 1; i > 0; i--) {
    const j = (seed * 7 + i * 3 + cryptoRandomInt(i + 1)) % (i + 1);
    [rotated[i], rotated[j]] = [rotated[j], rotated[i]];
  }
  const activeDiffs = rotated.slice(0, count);
  const activeSet = new Set(activeDiffs.map((d) => d.id));

  const a = createPrintCanvas(W, H);
  drawSpotScene(a.ctx, new Set());
  const b = createPrintCanvas(W, H);
  drawSpotScene(b.ctx, activeSet);

  return {
    sceneAUrl: a.canvas.toDataURL('image/png'),
    sceneBUrl: b.canvas.toDataURL('image/png'),
    diffs: activeDiffs,
    activeSet,
  };
}

export function SpotTheDifferenceTool() {
  const [diffCount, setDiffCount] = useState(6);
  const [seed, setSeed] = useState(1);
  const [pair, setPair] = useState(() => generateSpotDifferencePair(6, 1));
  const [foundIds, setFoundIds] = useState<number[]>([]);
  const [showKey, setShowKey] = useState(false);
  const [hintId, setHintId] = useState<number | null>(null);

  const regen = useCallback(() => {
    setPair(generateSpotDifferencePair(diffCount, seed + 1));
    setSeed((s) => s + 1);
    setFoundIds([]);
    setShowKey(false);
    setHintId(null);
  }, [diffCount, seed]);

  const handleImageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (showKey) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;

    const hit = pair.diffs.find((d) => {
      if (foundIds.includes(d.id)) return false;
      const dist = Math.hypot(nx - d.nx, ny - d.ny);
      return dist <= d.radiusNorm + 0.02;
    });

    if (hit) {
      setFoundIds((prev) => [...prev, hit.id]);
      setHintId(null);
      playPuzzleTone(foundIds.length + 1 === pair.diffs.length ? 'win' : 'match', true);
    } else {
      playPuzzleTone('move', true);
    }
  };

  const buildPrintableSheet = (withAnswerKey: boolean): HTMLCanvasElement => {
    const { canvas, ctx } = createPrintCanvas(1200, 1550);
    const topY = drawPrintHeader(
      ctx,
      1200,
      `Spot ${pair.diffs.length} Differences`,
      withAnswerKey ? 'Answer Key — Circled Differences' : 'Compare both pictures closely and circle every difference'
    );

    const drawSceneVector = (activeMask: Set<number>, yOff: number, drawCircles: boolean) => {
      const targetW = 920;
      const targetH = 634;
      ctx.save();
      ctx.translate(140, yOff);
      ctx.scale(targetW / SPOT_W, targetH / SPOT_H);
      drawSpotScene(ctx, activeMask);
      ctx.restore();

      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.strokeRect(140, yOff, targetW, targetH);
      if (drawCircles) {
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 5;
        pair.diffs.forEach((d) => {
          ctx.beginPath();
          ctx.arc(140 + d.nx * targetW, yOff + d.ny * targetH, d.radiusNorm * targetW, 0, Math.PI * 2);
          ctx.stroke();
        });
      }
    };

    drawSceneVector(new Set(), topY + 12, false);
    drawSceneVector(pair.activeSet, topY + 678, withAnswerKey);
    return canvas;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <label htmlFor="spot-cnt" className="block text-xs font-medium text-slate-600 dark:text-slate-400">Differences</label>
          <select
            id="spot-cnt"
            value={diffCount}
            onChange={(e) => {
              const n = Number(e.target.value);
              setDiffCount(n);
              setPair(generateSpotDifferencePair(n, seed));
              setFoundIds([]);
            }}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
          >
            <option value={5}>5 Differences</option>
            <option value={6}>6 Differences</option>
            <option value={8}>8 Differences</option>
            <option value={10}>10 Differences</option>
          </select>
        </div>

        <button
          type="button"
          onClick={regen}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" /> New Scene
        </button>

        <button
          type="button"
          onClick={() => {
            const rem = pair.diffs.filter((d) => !foundIds.includes(d.id));
            if (rem.length > 0) setHintId(rem[0].id);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
        >
          <HelpCircle className="w-3.5 h-3.5" /> Hint
        </button>

        <button
          type="button"
          onClick={() => setShowKey((s) => !s)}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
        >
          {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          {showKey ? 'Hide Key' : 'Answer Key'}
        </button>

        <div className="text-xs font-mono text-slate-600 dark:text-slate-300 ml-auto">
          Found: <strong>{foundIds.length}/{pair.diffs.length}</strong>
        </div>
      </div>

      <PuzzleStudioActionBar
        sourceTool="Spot the Difference Creator"
        puzzleTitle={`Spot ${pair.diffs.length} Differences`}
        fileSlug="spot-the-difference"
        buildPuzzleCanvas={() => buildPrintableSheet(false)}
        buildAnswerCanvas={() => buildPrintableSheet(true)}
      />

      {foundIds.length === pair.diffs.length && (
        <div className="p-3 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 text-sm font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5" /> Sharp Eyes! You spotted all {pair.diffs.length} differences.
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[
          { label: 'Original Scene A', src: pair.sceneAUrl },
          { label: 'Modified Scene B (Tap spots)', src: pair.sceneBUrl },
        ].map((panel, pIdx) => (
          <div key={pIdx} className="space-y-1.5">
            <div className="text-xs font-semibold text-slate-600 dark:text-slate-400">{panel.label}</div>
            <div
              className="relative rounded-xl overflow-hidden border-2 border-slate-300 dark:border-slate-700 cursor-crosshair select-none"
              onClick={handleImageClick}
            >
              <img src={panel.src} alt={panel.label} className="w-full h-auto block" />
              {pair.diffs.map((d) => {
                const isFound = foundIds.includes(d.id);
                const isHint = hintId === d.id;
                const visible = showKey || isFound || isHint;
                if (!visible) return null;
                return (
                  <div
                    key={d.id}
                    className={`absolute rounded-full border-4 pointer-events-none -translate-x-1/2 -translate-y-1/2 ${
                      isHint && !isFound
                        ? 'border-amber-400 animate-ping'
                        : isFound
                        ? 'border-emerald-500 bg-emerald-400/15'
                        : 'border-rose-500 bg-rose-400/15'
                    }`}
                    style={{
                      left: `${d.nx * 100}%`,
                      top: `${d.ny * 100}%`,
                      width: `${d.radiusNorm * 200}%`,
                      aspectRatio: '1',
                    }}
                  />
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
