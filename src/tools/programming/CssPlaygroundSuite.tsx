import { useId, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { CopyButton } from '../../components/ui/CopyButton';
import { DevOutputActions, devBtnSecondary, devSelectClass, devTextareaClass } from '../../components/programming/ProgrammingSharedUi';

// 1. Flexbox Playground
export function FlexboxPlaygroundTool() {
  const uid = useId().replace(/:/g, '');
  const [direction, setDirection] = useState<'row' | 'row-reverse' | 'column' | 'column-reverse'>('row');
  const [justify, setJustify] = useState<'flex-start' | 'center' | 'flex-end' | 'space-between' | 'space-around' | 'space-evenly'>('space-between');
  const [align, setAlign] = useState<'stretch' | 'flex-start' | 'center' | 'flex-end' | 'baseline'>('center');
  const [wrap, setWrap] = useState<'nowrap' | 'wrap' | 'wrap-reverse'>('wrap');
  const [gap, setGap] = useState(12);
  const [itemCount, setItemCount] = useState(4);

  const cssOutput = `.flex-container {\n  display: flex;\n  flex-direction: ${direction};\n  justify-content: ${justify};\n  align-items: ${align};\n  flex-wrap: ${wrap};\n  gap: ${gap}px;\n}`;
  const htmlOutput = `<div class="flex-container">\n${Array.from({ length: itemCount }, (_, i) => `  <div class="flex-item">${i + 1}</div>`).join('\n')}\n</div>`;

  return (
    <div className="space-y-5">
      <style>{`.qt-flex-${uid} { display: flex; flex-direction: ${direction}; justify-content: ${justify}; align-items: ${align}; flex-wrap: ${wrap}; gap: ${gap}px; }`}</style>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">flex-direction</label>
          <select value={direction} onChange={(e) => setDirection(e.target.value as typeof direction)} className={`${devSelectClass} w-full`}>
            <option value="row">row</option>
            <option value="row-reverse">row-reverse</option>
            <option value="column">column</option>
            <option value="column-reverse">column-reverse</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">justify-content</label>
          <select value={justify} onChange={(e) => setJustify(e.target.value as typeof justify)} className={`${devSelectClass} w-full`}>
            <option value="flex-start">flex-start</option>
            <option value="center">center</option>
            <option value="flex-end">flex-end</option>
            <option value="space-between">space-between</option>
            <option value="space-around">space-around</option>
            <option value="space-evenly">space-evenly</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">align-items</label>
          <select value={align} onChange={(e) => setAlign(e.target.value as typeof align)} className={`${devSelectClass} w-full`}>
            <option value="stretch">stretch</option>
            <option value="flex-start">flex-start</option>
            <option value="center">center</option>
            <option value="flex-end">flex-end</option>
            <option value="baseline">baseline</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">flex-wrap</label>
          <select value={wrap} onChange={(e) => setWrap(e.target.value as typeof wrap)} className={`${devSelectClass} w-full`}>
            <option value="nowrap">nowrap</option>
            <option value="wrap">wrap</option>
            <option value="wrap-reverse">wrap-reverse</option>
          </select>
        </div>
        <div className="space-y-1">
          <div className="flex justify-between text-xs text-slate-600 dark:text-slate-400">
            <span>gap: {gap}px</span>
            <span>items: {itemCount}</span>
          </div>
          <input type="range" min={0} max={40} value={gap} onChange={(e) => setGap(Number(e.target.value))} aria-label="Gap pixels" className="w-full" />
          <input type="range" min={2} max={8} value={itemCount} onChange={(e) => setItemCount(Number(e.target.value))} aria-label="Item count" className="w-full" />
        </div>
      </div>

      <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100/70 dark:bg-slate-950 min-h-[220px]">
        <div className={`qt-flex-${uid} min-h-[188px] rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-3`}>
          {Array.from({ length: itemCount }, (_, i) => (
            <div
              key={i}
              className="px-5 py-4 rounded-lg bg-blue-600 text-white font-mono text-sm font-semibold shadow-sm flex items-center justify-center min-w-[64px]"
            >
              Item {i + 1}
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">CSS Code</span>
            <CopyButton text={cssOutput} label="Copy CSS" />
          </div>
          <textarea rows={8} readOnly value={cssOutput} className={devTextareaClass} />
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">HTML Markup</span>
            <CopyButton text={htmlOutput} label="Copy HTML" />
          </div>
          <textarea rows={8} readOnly value={htmlOutput} className={devTextareaClass} />
        </div>
      </div>
    </div>
  );
}

// 2. CSS Grid Generator
export function CssGridGeneratorTool() {
  const uid = useId().replace(/:/g, '');
  const [cols, setCols] = useState(3);
  const [rows, setRows] = useState(2);
  const [colGap, setColGap] = useState(16);
  const [rowGap, setRowGap] = useState(16);

  const totalCells = cols * rows;
  const cssOutput = `.grid-layout {\n  display: grid;\n  grid-template-columns: repeat(${cols}, minmax(0, 1fr));\n  grid-template-rows: repeat(${rows}, minmax(80px, auto));\n  column-gap: ${colGap}px;\n  row-gap: ${rowGap}px;\n}`;
  const htmlOutput = `<div class="grid-layout">\n${Array.from({ length: totalCells }, (_, i) => `  <div class="grid-cell">Cell ${i + 1}</div>`).join('\n')}\n</div>`;

  return (
    <div className="space-y-5">
      <style>{`.qt-grid-${uid} { display: grid; grid-template-columns: repeat(${cols}, minmax(0, 1fr)); grid-template-rows: repeat(${rows}, minmax(72px, auto)); column-gap: ${colGap}px; row-gap: ${rowGap}px; }`}</style>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Columns: {cols}</label>
          <input type="range" min={1} max={8} value={cols} onChange={(e) => setCols(Number(e.target.value))} className="w-full" />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Rows: {rows}</label>
          <input type="range" min={1} max={6} value={rows} onChange={(e) => setRows(Number(e.target.value))} className="w-full" />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Column Gap: {colGap}px</label>
          <input type="range" min={0} max={48} value={colGap} onChange={(e) => setColGap(Number(e.target.value))} className="w-full" />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Row Gap: {rowGap}px</label>
          <input type="range" min={0} max={48} value={rowGap} onChange={(e) => setRowGap(Number(e.target.value))} className="w-full" />
        </div>
      </div>

      <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100/70 dark:bg-slate-950">
        <div className={`qt-grid-${uid}`}>
          {Array.from({ length: totalCells }, (_, i) => (
            <div key={i} className="rounded-lg bg-indigo-600/90 text-white font-mono text-xs font-semibold flex items-center justify-center p-3">
              {i + 1}
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Generated CSS</span>
            <CopyButton text={cssOutput} label="Copy CSS" />
          </div>
          <textarea rows={7} readOnly value={cssOutput} className={devTextareaClass} />
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">HTML Template</span>
            <CopyButton text={htmlOutput} label="Copy HTML" />
          </div>
          <textarea rows={7} readOnly value={htmlOutput} className={devTextareaClass} />
        </div>
      </div>
    </div>
  );
}

// 3. Box Shadow Generator
function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const r = Number.parseInt(clean.slice(0, 2), 16) || 0;
  const g = Number.parseInt(clean.slice(2, 4), 16) || 0;
  const b = Number.parseInt(clean.slice(4, 6), 16) || 0;
  return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(2)})`;
}

export function BoxShadowGeneratorTool() {
  const uid = useId().replace(/:/g, '');
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(14);
  const [blur, setBlur] = useState(28);
  const [spread, setSpread] = useState(-6);
  const [color, setColor] = useState('#0F172A');
  const [opacity, setOpacity] = useState(0.24);
  const [inset, setInset] = useState(false);

  const shadowValue = `${inset ? 'inset ' : ''}${offsetX}px ${offsetY}px ${blur}px ${spread}px ${hexToRgba(color, opacity)}`;
  const cssDecl = `box-shadow: ${shadowValue};`;

  return (
    <div className="space-y-5">
      <style>{`.qt-shadow-${uid} { box-shadow: ${shadowValue}; }`}</style>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-6 p-10 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex items-center justify-center min-h-[260px]">
          <div className={`qt-shadow-${uid} w-44 h-44 rounded-2xl bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 flex items-center justify-center text-xs font-mono text-slate-500 dark:text-slate-300`}>
            Preview Card
          </div>
        </div>

        <div className="lg:col-span-6 space-y-3">
          {[
            { label: 'Horizontal Offset (X)', val: offsetX, min: -60, max: 60, set: setOffsetX, unit: 'px' },
            { label: 'Vertical Offset (Y)', val: offsetY, min: -60, max: 60, set: setOffsetY, unit: 'px' },
            { label: 'Blur Radius', val: blur, min: 0, max: 100, set: setBlur, unit: 'px' },
            { label: 'Spread Radius', val: spread, min: -40, max: 40, set: setSpread, unit: 'px' },
          ].map((ctrl) => (
            <div key={ctrl.label}>
              <div className="flex justify-between text-xs text-slate-600 dark:text-slate-400 mb-1">
                <span>{ctrl.label}</span>
                <span className="font-mono tabular-nums">{ctrl.val}{ctrl.unit}</span>
              </div>
              <input type="range" min={ctrl.min} max={ctrl.max} value={ctrl.val} onChange={(e) => ctrl.set(Number(e.target.value))} className="w-full" />
            </div>
          ))}

          <div>
            <div className="flex justify-between text-xs text-slate-600 dark:text-slate-400 mb-1">
              <span>Opacity</span>
              <span className="font-mono tabular-nums">{Math.round(opacity * 100)}%</span>
            </div>
            <input type="range" min={0} max={100} value={Math.round(opacity * 100)} onChange={(e) => setOpacity(Number(e.target.value) / 100)} className="w-full" />
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
              <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="w-9 h-8 rounded border border-slate-200 dark:border-slate-700 cursor-pointer" />
              Shadow Color
            </label>
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input type="checkbox" checked={inset} onChange={(e) => setInset(e.target.checked)} />
              Inset shadow
            </label>
            <button
              type="button"
              onClick={() => { setOffsetX(0); setOffsetY(14); setBlur(28); setSpread(-6); setColor('#0F172A'); setOpacity(0.24); setInset(false); }}
              className={devBtnSecondary}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input readOnly value={cssDecl} aria-label="CSS box-shadow output" className={`${devTextareaClass} flex-1 py-2.5`} />
        <DevOutputActions output={cssDecl} filename="box-shadow.css" mime="text/css" />
      </div>
    </div>
  );
}

// 4. Border Radius Generator
export function BorderRadiusGeneratorTool() {
  const uid = useId().replace(/:/g, '');
  const [unit, setUnit] = useState<'px' | '%'>('px');
  const [linked, setLinked] = useState(false);
  const [tl, setTl] = useState(24);
  const [tr, setTr] = useState(8);
  const [br, setBr] = useState(24);
  const [bl, setBl] = useState(8);

  const setCorner = (setter: (v: number) => void, val: number) => {
    if (linked) { setTl(val); setTr(val); setBr(val); setBl(val); }
    else setter(val);
  };

  const valueStr = tl === tr && tr === br && br === bl ? `${tl}${unit}` : `${tl}${unit} ${tr}${unit} ${br}${unit} ${bl}${unit}`;
  const cssDecl = `border-radius: ${valueStr};`;

  return (
    <div className="space-y-5">
      <style>{`.qt-radius-${uid} { border-radius: ${valueStr}; }`}</style>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-6 p-10 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex items-center justify-center min-h-[250px]">
          <div className={`qt-radius-${uid} w-48 h-48 bg-indigo-600 text-white font-mono text-xs flex items-center justify-center shadow-sm`}>
            {valueStr}
          </div>
        </div>

        <div className="lg:col-span-6 space-y-3">
          <div className="flex flex-wrap items-center gap-3 pb-1">
            <select aria-label="Radius unit" value={unit} onChange={(e) => setUnit(e.target.value as 'px' | '%')} className={devSelectClass}>
              <option value="px">Pixels (px)</option>
              <option value="%">Percent (%)</option>
            </select>
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input type="checkbox" checked={linked} onChange={(e) => setLinked(e.target.checked)} />
              Lock all corners
            </label>
          </div>

          {[
            { label: 'Top Left', val: tl, set: setTl },
            { label: 'Top Right', val: tr, set: setTr },
            { label: 'Bottom Right', val: br, set: setBr },
            { label: 'Bottom Left', val: bl, set: setBl },
          ].map((c) => (
            <div key={c.label}>
              <div className="flex justify-between text-xs text-slate-600 dark:text-slate-400 mb-1">
                <span>{c.label}</span>
                <span className="font-mono tabular-nums">{c.val}{unit}</span>
              </div>
              <input type="range" min={0} max={unit === '%' ? 50 : 120} value={c.val} onChange={(e) => setCorner(c.set, Number(e.target.value))} className="w-full" />
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input readOnly value={cssDecl} aria-label="CSS border-radius output" className={`${devTextareaClass} flex-1 py-2.5`} />
        <DevOutputActions
          output={cssDecl}
          filename="border-radius.css"
          mime="text/css"
          onReset={() => { setUnit('px'); setLinked(false); setTl(24); setTr(8); setBr(24); setBl(8); }}
        />
      </div>
    </div>
  );
}
