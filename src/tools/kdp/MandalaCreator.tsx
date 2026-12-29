import { useState, useRef, useMemo } from 'react';
import { Download, Send, Shuffle } from 'lucide-react';
import { cryptoRandomInt, downloadDataUrl } from '../../utils/browser';
import { addStudioAsset } from '../../utils/kdpStudioStore';
import { KdpNextStepLink } from '../../components/kdp/KdpPrimitives';

type Motif = 'lotus' | 'geometric' | 'starburst' | 'scallop';

export default function MandalaCreator() {
  const [petals, setPetals] = useState(12);
  const [rings, setRings] = useState(5);
  const [motif, setMotif] = useState<Motif>('lotus');
  const [strokeWidth, setStrokeWidth] = useState(2);
  const [strokeColor, setStrokeColor] = useState('#0f172a');
  const [bgColor, setBgColor] = useState('#ffffff');
  const [fillOpacity, setFillOpacity] = useState(0);
  const [accentColor, setAccentColor] = useState('#3b82f6');
  const [coloringBookMode, setColoringBookMode] = useState(true);
  const [sentNote, setSentNote] = useState('');
  const svgRef = useRef<SVGSVGElement | null>(null);

  const effectiveStroke = coloringBookMode ? '#000000' : strokeColor;
  const effectiveBg = coloringBookMode ? '#ffffff' : bgColor;
  const effectiveFillOpacity = coloringBookMode ? 0 : fillOpacity / 100;

  const layers = useMemo(() => {
    const cx = 300;
    const cy = 300;
    const maxR = 265;
    const elements: { d: string; key: string; radius: number }[] = [];

    for (let rIdx = rings; rIdx >= 1; rIdx--) {
      const outerR = (maxR / rings) * rIdx;
      const innerR = (maxR / rings) * (rIdx - 1) * 0.85;
      const step = (Math.PI * 2) / petals;

      for (let i = 0; i < petals; i++) {
        const angle = i * step + (rIdx % 2 === 0 ? step / 2 : 0);
        const half = step * 0.48;
        const x1 = cx + Math.cos(angle - half) * innerR;
        const y1 = cy + Math.sin(angle - half) * innerR;
        const x2 = cx + Math.cos(angle + half) * innerR;
        const y2 = cy + Math.sin(angle + half) * innerR;
        const tipX = cx + Math.cos(angle) * outerR;
        const tipY = cy + Math.sin(angle) * outerR;

        let d = '';
        if (motif === 'lotus') {
          const cp1x = cx + Math.cos(angle - half * 1.15) * (innerR + (outerR - innerR) * 0.65);
          const cp1y = cy + Math.sin(angle - half * 1.15) * (innerR + (outerR - innerR) * 0.65);
          const cp2x = cx + Math.cos(angle + half * 1.15) * (innerR + (outerR - innerR) * 0.65);
          const cp2y = cy + Math.sin(angle + half * 1.15) * (innerR + (outerR - innerR) * 0.65);
          d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${cp1x.toFixed(1)} ${cp1y.toFixed(1)} ${tipX.toFixed(1)} ${tipY.toFixed(1)} Q ${cp2x.toFixed(1)} ${cp2y.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)} Z`;
        } else if (motif === 'geometric') {
          const midR = (innerR + outerR) / 2;
          const mx1 = cx + Math.cos(angle - half * 0.85) * midR;
          const my1 = cy + Math.sin(angle - half * 0.85) * midR;
          const mx2 = cx + Math.cos(angle + half * 0.85) * midR;
          const my2 = cy + Math.sin(angle + half * 0.85) * midR;
          d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${mx1.toFixed(1)} ${my1.toFixed(1)} L ${tipX.toFixed(1)} ${tipY.toFixed(1)} L ${mx2.toFixed(1)} ${my2.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)} Z`;
        } else if (motif === 'starburst') {
          const baseX = cx + Math.cos(angle) * innerR;
          const baseY = cy + Math.sin(angle) * innerR;
          const sx1 = cx + Math.cos(angle - half * 0.5) * (innerR + (outerR - innerR) * 0.35);
          const sy1 = cy + Math.sin(angle - half * 0.5) * (innerR + (outerR - innerR) * 0.35);
          const sx2 = cx + Math.cos(angle + half * 0.5) * (innerR + (outerR - innerR) * 0.35);
          const sy2 = cy + Math.sin(angle + half * 0.5) * (innerR + (outerR - innerR) * 0.35);
          d = `M ${baseX.toFixed(1)} ${baseY.toFixed(1)} L ${sx1.toFixed(1)} ${sy1.toFixed(1)} L ${tipX.toFixed(1)} ${tipY.toFixed(1)} L ${sx2.toFixed(1)} ${sy2.toFixed(1)} Z`;
        } else {
          // scallop
          const arcR = Math.max(8, (outerR - innerR) * 0.6);
          d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${arcR.toFixed(1)} ${arcR.toFixed(1)} 0 1 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`;
        }
        elements.push({ d, key: `${rIdx}-${i}`, radius: outerR });
      }
    }
    return elements;
  }, [petals, rings, motif]);

  const randomize = () => {
    const motifs: Motif[] = ['lotus', 'geometric', 'starburst', 'scallop'];
    setMotif(motifs[cryptoRandomInt(motifs.length)]);
    setPetals(6 + cryptoRandomInt(15));
    setRings(3 + cryptoRandomInt(6));
    setStrokeWidth(1.5 + cryptoRandomInt(3) * 0.75);
  };

  const exportPng = () => {
    const svg = svgRef.current;
    if (!svg) return;
    const size = 2400; // crisp 8x8 in at 300 DPI for KDP
    const serializer = new XMLSerializer();
    const svgString = serializer.serializeToString(svg);
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = effectiveBg;
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, 0, 0, size, size);
        downloadDataUrl(`mandala-${motif}-${petals}x${rings}.png`, canvas.toDataURL('image/png'));
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const sendToColoringBuilder = () => {
    const svg = svgRef.current;
    if (!svg) return;
    const size = 1800;
    const serializer = new XMLSerializer();
    const svgString = serializer.serializeToString(svg);
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = effectiveBg;
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, 0, 0, size, size);
        addStudioAsset({
          sourceTool: 'Mandala Creator',
          title: `Mandala (${motif}, ${petals}p/${rings}r)`,
          kind: 'coloring',
          dataUrl: canvas.toDataURL('image/png'),
        });
        setSentNote('Mandala added to Coloring Book Interior Builder queue.');
        setTimeout(() => setSentNote(''), 3000);
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-5 space-y-5">
        <div className="space-y-1.5">
          <label htmlFor="m-motif" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Geometric Motif
          </label>
          <select
            id="m-motif"
            value={motif}
            onChange={(e) => setMotif(e.target.value as Motif)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm"
          >
            <option value="lotus">Lotus Petals</option>
            <option value="geometric">Geometric Facets</option>
            <option value="starburst">Starburst Rays</option>
            <option value="scallop">Scallop Arches</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-sm">
            <label htmlFor="m-petals" className="font-medium text-slate-700 dark:text-slate-300">Petals</label>
            <span className="font-mono tabular-nums text-slate-500">{petals}</span>
          </div>
          <input id="m-petals" type="range" min={6} max={24} value={petals} onChange={(e) => setPetals(Number(e.target.value))} className="w-full accent-slate-900 dark:accent-blue-500" />
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-sm">
            <label htmlFor="m-rings" className="font-medium text-slate-700 dark:text-slate-300">Concentric Rings</label>
            <span className="font-mono tabular-nums text-slate-500">{rings}</span>
          </div>
          <input id="m-rings" type="range" min={2} max={9} value={rings} onChange={(e) => setRings(Number(e.target.value))} className="w-full accent-slate-900 dark:accent-blue-500" />
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-sm">
            <label htmlFor="m-stroke" className="font-medium text-slate-700 dark:text-slate-300">Line Thickness</label>
            <span className="font-mono tabular-nums text-slate-500">{strokeWidth.toFixed(1)}px</span>
          </div>
          <input id="m-stroke" type="range" min={1} max={5} step={0.5} value={strokeWidth} onChange={(e) => setStrokeWidth(Number(e.target.value))} className="w-full accent-slate-900 dark:accent-blue-500" />
        </div>

        <label className="flex items-center gap-2.5 p-3 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={coloringBookMode}
            onChange={(e) => setColoringBookMode(e.target.checked)}
            className="w-4 h-4 accent-slate-900 dark:accent-blue-500"
          />
          <span className="text-sm text-slate-700 dark:text-slate-200">KDP Coloring Book Mode (Black on White)</span>
        </label>

        {!coloringBookMode && (
          <div className="grid grid-cols-2 gap-3 pt-1">
            <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
              Stroke Color
              <input type="color" value={strokeColor} onChange={(e) => setStrokeColor(e.target.value)} className="w-full h-9 rounded cursor-pointer" />
            </label>
            <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
              Background Color
              <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} className="w-full h-9 rounded cursor-pointer" />
            </label>
            <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
              Petal Fill Color
              <input type="color" value={accentColor} onChange={(e) => setAccentColor(e.target.value)} className="w-full h-9 rounded cursor-pointer" />
            </label>
            <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
              Fill Opacity ({fillOpacity}%)
              <input type="range" min={0} max={80} value={fillOpacity} onChange={(e) => setFillOpacity(Number(e.target.value))} className="w-full mt-2 accent-slate-900 dark:accent-blue-500" />
            </label>
          </div>
        )}

        <div className="flex flex-wrap gap-2 pt-2">
          <button
            type="button"
            onClick={randomize}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
          >
            <Shuffle className="w-4 h-4" /> Random Design
          </button>
          <button
            type="button"
            onClick={exportPng}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium hover:bg-slate-800 dark:hover:bg-blue-500 cursor-pointer"
          >
            <Download className="w-4 h-4" /> Export PNG (2400px)
          </button>
          <button
            type="button"
            onClick={sendToColoringBuilder}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 text-sm font-medium cursor-pointer"
          >
            <Send className="w-4 h-4" /> Send to Coloring Book Builder
          </button>
        </div>
        {sentNote && <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">{sentNote}</p>}
        <KdpNextStepLink label="Assemble Coloring Book PDF" to="/tool/kdp-coloring-book-interior-builder" />
      </div>

      <div className="lg:col-span-7 flex justify-center">
        <div
          className="w-full max-w-[520px] aspect-square rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-sm"
          style={{ backgroundColor: effectiveBg }}
        >
          <svg
            ref={svgRef}
            viewBox="0 0 600 600"
            width="100%"
            height="100%"
            xmlns="http://www.w3.org/2000/svg"
          >
            <rect width="600" height="600" fill={effectiveBg} />
            {Array.from({ length: rings }, (_, i) => (
              <circle
                key={`ring-${i}`}
                cx="300"
                cy="300"
                r={((265 / rings) * (i + 1)).toFixed(1)}
                fill="none"
                stroke={effectiveStroke}
                strokeWidth={strokeWidth * 0.7}
                opacity={0.45}
              />
            ))}
            {layers.map((item) => (
              <path
                key={item.key}
                d={item.d}
                fill={coloringBookMode ? '#ffffff' : accentColor}
                fillOpacity={coloringBookMode ? (motif === 'scallop' ? 0 : 1) : effectiveFillOpacity}
                stroke={effectiveStroke}
                strokeWidth={strokeWidth}
                strokeLinejoin="round"
              />
            ))}
            <circle cx="300" cy="300" r="18" fill={effectiveBg} stroke={effectiveStroke} strokeWidth={strokeWidth} />
            <circle cx="300" cy="300" r="8" fill={effectiveStroke} />
          </svg>
        </div>
      </div>
    </div>
  );
}
