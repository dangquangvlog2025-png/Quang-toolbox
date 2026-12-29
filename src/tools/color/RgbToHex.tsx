import { useState } from 'react';
import { CopyButton } from '../../components/ui/CopyButton';
import { clampByte, parseHex, rgbToHex } from '../../utils/color';

export default function RgbToHex() {
  const [r, setR] = useState(30);
  const [g, setG] = useState(58);
  const [b, setB] = useState(138);
  const [hexInput, setHexInput] = useState('#1E3A8A');
  const [hexErr, setHexErr] = useState('');

  const updateRgb = (nr: number, ng: number, nb: number) => {
    const cr = clampByte(nr);
    const cg = clampByte(ng);
    const cb = clampByte(nb);
    setR(cr);
    setG(cg);
    setB(cb);
    setHexInput(rgbToHex(cr, cg, cb));
    setHexErr('');
  };

  const handleHexChange = (val: string) => {
    setHexInput(val);
    const parsed = parseHex(val, { allowAlpha: false });
    if (parsed.ok) {
      setR(parsed.rgba.r);
      setG(parsed.rgba.g);
      setB(parsed.rgba.b);
      setHexErr('');
    } else {
      setHexErr(parsed.error);
    }
  };

  const canonicalHex = rgbToHex(r, g, b);
  const rgbCss = `rgb(${r}, ${g}, ${b})`;

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
      <div className="md:col-span-5">
        <div
          className="w-full h-52 rounded-xl border border-slate-200 dark:border-slate-700 shadow-inner"
          style={{ backgroundColor: canonicalHex }}
        />
      </div>

      <div className="md:col-span-7 space-y-5">
        <div className="space-y-2">
          <span className="block text-sm font-medium text-slate-700 dark:text-slate-300">RGB Channels (0–255)</span>
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: 'R', value: r, set: (v: number) => updateRgb(v, g, b) },
              { label: 'G', value: g, set: (v: number) => updateRgb(r, v, b) },
              { label: 'B', value: b, set: (v: number) => updateRgb(r, g, v) },
            ].map((ch) => (
              <div key={ch.label} className="space-y-1">
                <label className="text-xs font-mono text-slate-500">{ch.label}</label>
                <input
                  type="number"
                  min={0}
                  max={255}
                  value={ch.value}
                  onChange={(e) => ch.set(Number(e.target.value))}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-base tabular-nums"
                />
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between pt-1">
            <code className="font-mono text-sm text-slate-600 dark:text-slate-400">{rgbCss}</code>
            <CopyButton text={rgbCss} label="Copy RGB" />
          </div>
        </div>

        <div className="space-y-2 pt-4 border-t border-slate-200 dark:border-slate-800">
          <label htmlFor="hex-in" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            HEX Color Code
          </label>
          <div className="flex items-center gap-2">
            <input
              id="hex-in"
              type="text"
              value={hexInput}
              onChange={(e) => handleHexChange(e.target.value)}
              className="flex-1 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-base uppercase"
            />
            <CopyButton text={canonicalHex} label="Copy HEX" variant="primary" />
          </div>
          {hexErr && <p className="text-xs text-rose-600 dark:text-rose-400">{hexErr}</p>}
        </div>
      </div>
    </div>
  );
}
