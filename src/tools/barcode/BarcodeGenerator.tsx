import { useState, useRef, useEffect } from 'react';
import JsBarcode from 'jsbarcode';
import { Download } from 'lucide-react';
import { downloadDataUrl, downloadTextFile } from '../../utils/browser';

type Format = 'CODE128' | 'EAN13' | 'EAN8' | 'UPC';

const DEFAULT_VALUES: Record<Format, string> = {
  CODE128: 'QUANG-TOOLBOX-2026',
  EAN13: '5901234123457',
  EAN8: '96385074',
  UPC: '012345678905',
};

export default function BarcodeGenerator() {
  const [format, setFormat] = useState<Format>('CODE128');
  const [value, setValue] = useState(DEFAULT_VALUES.CODE128);
  const [width, setWidth] = useState(2);
  const [height, setHeight] = useState(90);
  const [lineColor, setLineColor] = useState('#0f172a');
  const [bgColor, setBgColor] = useState('#ffffff');
  const [displayValue, setDisplayValue] = useState(true);
  const [error, setError] = useState('');
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    if (!value.trim()) {
      setError('Enter barcode content.');
      return;
    }
    try {
      JsBarcode(svg, value.trim(), {
        format,
        width,
        height,
        lineColor,
        background: bgColor,
        displayValue,
        margin: 14,
      });
      setError('');
    } catch {
      setError(
        format === 'EAN13'
          ? 'EAN-13 requires 12 digits (checksum auto-added) or 13 valid digits.'
          : format === 'EAN8'
          ? 'EAN-8 requires 7 or 8 valid numeric digits.'
          : format === 'UPC'
          ? 'UPC-A requires 11 or 12 valid numeric digits.'
          : 'Invalid characters for selected barcode format.'
      );
    }
  }, [format, value, width, height, lineColor, bgColor, displayValue]);

  const downloadSvg = () => {
    if (!svgRef.current || error) return;
    const xml = new XMLSerializer().serializeToString(svgRef.current);
    downloadTextFile(`barcode-${format.toLowerCase()}.svg`, xml, 'image/svg+xml;charset=utf-8');
  };

  const downloadPng = () => {
    if (!svgRef.current || error) return;
    const xml = new XMLSerializer().serializeToString(svgRef.current);
    const blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width * 2;
      canvas.height = img.height * 2;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        downloadDataUrl(`barcode-${format.toLowerCase()}.png`, canvas.toDataURL('image/png'));
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="bc-fmt" className="block text-sm font-medium text-slate-700 dark:text-slate-300">Format</label>
          <select
            id="bc-fmt"
            value={format}
            onChange={(e) => {
              const f = e.target.value as Format;
              setFormat(f);
              setValue(DEFAULT_VALUES[f]);
            }}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
          >
            <option value="CODE128">CODE128 (alphanumeric)</option>
            <option value="EAN13">EAN-13 (12–13 digits)</option>
            <option value="EAN8">EAN-8 (7–8 digits)</option>
            <option value="UPC">UPC-A (11–12 digits)</option>
          </select>
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <label htmlFor="bc-val" className="block text-sm font-medium text-slate-700 dark:text-slate-300">Barcode Value</label>
          <input
            id="bc-val"
            type="text"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 items-end">
        <div className="space-y-1">
          <label htmlFor="bc-w" className="block text-xs font-medium text-slate-600 dark:text-slate-400">Bar Width ({width})</label>
          <input id="bc-w" type="range" min={1} max={4} step={0.5} value={width} onChange={(e) => setWidth(Number(e.target.value))} className="w-full accent-slate-900 dark:accent-blue-500" />
        </div>
        <div className="space-y-1">
          <label htmlFor="bc-h" className="block text-xs font-medium text-slate-600 dark:text-slate-400">Height ({height}px)</label>
          <input id="bc-h" type="range" min={40} max={180} value={height} onChange={(e) => setHeight(Number(e.target.value))} className="w-full accent-slate-900 dark:accent-blue-500" />
        </div>
        <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
          Bar Color
          <input type="color" value={lineColor} onChange={(e) => setLineColor(e.target.value)} className="w-full h-9 rounded cursor-pointer" />
        </label>
        <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
          Background
          <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} className="w-full h-9 rounded cursor-pointer" />
        </label>
        <label className="flex items-center gap-2 pb-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
          <input type="checkbox" checked={displayValue} onChange={(e) => setDisplayValue(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
          Show text
        </label>
      </div>

      {error && (
        <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">
          {error}
        </p>
      )}

      <div className="p-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white flex items-center justify-center overflow-x-auto min-h-[160px]">
        <svg ref={svgRef} className={error ? 'hidden' : 'max-w-full h-auto'} />
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={downloadPng} disabled={!!error} className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium disabled:opacity-50 cursor-pointer">
          <Download className="w-4 h-4" /> Download PNG
        </button>
        <button type="button" onClick={downloadSvg} disabled={!!error} className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-medium disabled:opacity-50 cursor-pointer">
          <Download className="w-4 h-4" /> Download SVG
        </button>
      </div>
    </div>
  );
}
