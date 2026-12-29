import { useMemo, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import {
  KDP_CONSTANTS,
  KDP_INSIDE_MARGIN_TIERS,
  KDP_PAPER_TYPES,
  KDP_TRIM_SIZES,
  calcCoverDimensions,
  calcMinimumMargins,
  calcSpineWidth,
  cmToIn,
  inToCm,
  inToMm,
  inToPt,
  mmToIn,
  type KdpBookFormat,
  type KdpPaperTypeId,
} from '../../data/kdpSpecs';
import { getStudioProject, updateStudioProject } from '../../utils/kdpStudioStore';
import { downloadBlob, downloadDataUrl } from '../../utils/browser';
import {
  KdpComplianceNotice,
  KdpKvTable,
  KdpNextStepLink,
  KdpStatGrid,
  KdpWarning,
  kdpInputClass,
  kdpLabelClass,
} from '../../components/kdp/KdpPrimitives';

// ============================================================================
// 4. KDP TRIM SIZE CALCULATOR
// ============================================================================

export function KdpTrimSizeCalculatorTool() {
  const initial = useMemo(() => getStudioProject(), []);
  const [format, setFormat] = useState<KdpBookFormat>(initial.format);
  const [presetId, setPresetId] = useState<string>(initial.trimId || '6x9');
  const [unit, setUnit] = useState<'in' | 'mm' | 'cm'>('in');
  const [widthIn, setWidthIn] = useState<number>(initial.trimWidthIn);
  const [heightIn, setHeightIn] = useState<number>(initial.trimHeightIn);
  const [bleed, setBleed] = useState<boolean>(initial.bleed);

  const applyPreset = (id: string) => {
    setPresetId(id);
    if (id === 'custom') return;
    const found = KDP_TRIM_SIZES.find((t) => t.id === id);
    if (found) {
      setWidthIn(found.widthIn);
      setHeightIn(found.heightIn);
    }
  };

  const displayDim = (inches: number) => {
    if (unit === 'mm') return inToMm(inches);
    if (unit === 'cm') return inToCm(inches);
    return inches;
  };

  const updateFromUnit = (axis: 'w' | 'h', val: number) => {
    const safe = Math.max(1, val || 1);
    const inches = unit === 'mm' ? mmToIn(safe) : unit === 'cm' ? cmToIn(safe) : safe;
    setPresetId('custom');
    if (axis === 'w') setWidthIn(Number(inches.toFixed(4)));
    else setHeightIn(Number(inches.toFixed(4)));
  };

  const safeW = Math.max(2, Math.min(18, widthIn || 6));
  const safeH = Math.max(2, Math.min(24, heightIn || 9));
  const pageWithBleedW = safeW + (bleed ? KDP_CONSTANTS.bleedExtensionIn : 0);
  const pageWithBleedH = safeH + (bleed ? KDP_CONSTANTS.bleedExtensionIn * 2 : 0);
  const mins = calcMinimumMargins(initial.pageCount, bleed);
  const printableW = Math.max(0.5, safeW - mins.insideIn - mins.outsideIn);
  const printableH = Math.max(0.5, safeH - mins.topIn - mins.bottomIn);

  const saveToStudio = () => {
    updateStudioProject({
      format,
      trimId: presetId,
      trimWidthIn: Number(safeW.toFixed(3)),
      trimHeightIn: Number(safeH.toFixed(3)),
      bleed,
      insideMarginIn: mins.insideIn,
      outsideMarginIn: mins.outsideIn,
      topMarginIn: mins.topIn,
      bottomMarginIn: mins.bottomIn,
    });
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="trim-fmt" className={kdpLabelClass}>Book Format</label>
          <select id="trim-fmt" value={format} onChange={(e) => setFormat(e.target.value as KdpBookFormat)} className={kdpInputClass}>
            <option value="paperback">Paperback</option>
            <option value="hardcover">Hardcover</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="trim-preset" className={kdpLabelClass}>KDP Trim Preset</label>
          <select id="trim-preset" value={presetId} onChange={(e) => applyPreset(e.target.value)} className={kdpInputClass}>
            {KDP_TRIM_SIZES.filter((t) => t.formats.includes(format)).map((t) => (
              <option key={t.id} value={t.id}>{t.label}</option>
            ))}
            <option value="custom">Custom Trim Dimensions</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="trim-unit" className={kdpLabelClass}>Input Unit</label>
          <select id="trim-unit" value={unit} onChange={(e) => setUnit(e.target.value as 'in' | 'mm' | 'cm')} className={kdpInputClass}>
            <option value="in">Inches (in)</option>
            <option value="mm">Millimeters (mm)</option>
            <option value="cm">Centimeters (cm)</option>
          </select>
        </div>

        <label className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer self-end">
          <input type="checkbox" checked={bleed} onChange={(e) => setBleed(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
          <span className="text-sm text-slate-700 dark:text-slate-200">Include Bleed (+0.125&quot;)</span>
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="trim-w" className={kdpLabelClass}>Trim Width ({unit})</label>
          <input
            id="trim-w"
            type="number"
            step={unit === 'in' ? 0.01 : 0.1}
            value={Number(displayDim(safeW).toFixed(3))}
            onChange={(e) => updateFromUnit('w', Number(e.target.value))}
            className={`${kdpInputClass} font-mono tabular-nums`}
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="trim-h" className={kdpLabelClass}>Trim Height ({unit})</label>
          <input
            id="trim-h"
            type="number"
            step={unit === 'in' ? 0.01 : 0.1}
            value={Number(displayDim(safeH).toFixed(3))}
            onChange={(e) => updateFromUnit('h', Number(e.target.value))}
            className={`${kdpInputClass} font-mono tabular-nums`}
          />
        </div>
      </div>

      <KdpStatGrid
        stats={[
          { label: 'Trim Size (Inches)', value: `${safeW.toFixed(2)}" × ${safeH.toFixed(2)}"`, highlight: true },
          { label: 'Trim Size (mm)', value: `${inToMm(safeW).toFixed(1)} × ${inToMm(safeH).toFixed(1)} mm` },
          { label: 'Trim Size (cm)', value: `${inToCm(safeW).toFixed(2)} × ${inToCm(safeH).toFixed(2)} cm` },
          { label: '300 DPI Canvas', value: `${Math.round(pageWithBleedW * 300)} × ${Math.round(pageWithBleedH * 300)} px` },
        ]}
      />

      <KdpKvTable
        rows={[
          { label: 'Required Interior PDF Page Size', value: `${pageWithBleedW.toFixed(3)}" × ${pageWithBleedH.toFixed(3)}" (${inToPt(pageWithBleedW).toFixed(1)} × ${inToPt(pageWithBleedH).toFixed(1)} pt)`, mono: true },
          { label: 'Safe Printable Area (using min margins)', value: `${printableW.toFixed(3)}" × ${printableH.toFixed(3)}" (${inToMm(printableW).toFixed(1)} × ${inToMm(printableH).toFixed(1)} mm)`, mono: true },
          { label: 'Layout Mode', value: bleed ? 'Full-Bleed (+0.125" outside, +0.125" top & bottom)' : 'No-Bleed (exact trim dimensions)' },
        ]}
      />

      <KdpComplianceNotice>
        <p>Standard KDP paperback widths range from 4&quot; to 8.5&quot; and heights from 6&quot; to 11.69&quot;; hardcover supports a curated subset of trim presets.</p>
      </KdpComplianceNotice>

      <KdpNextStepLink label="Use Trim in Interior PDF Builder" to="/tool/kdp-interior-pdf-builder" onSaveBeforeNavigate={saveToStudio} />
    </div>
  );
}

// ============================================================================
// 5. KDP MARGIN & BLEED CALCULATOR
// ============================================================================

export function KdpMarginBleedCalculatorTool() {
  const initial = useMemo(() => getStudioProject(), []);
  const [pageCount, setPageCount] = useState(initial.pageCount);
  const [trimWidthIn, setTrimWidthIn] = useState(initial.trimWidthIn);
  const [trimHeightIn, setTrimHeightIn] = useState(initial.trimHeightIn);
  const [bleed, setBleed] = useState(initial.bleed);
  const [extraInsideIn, setExtraInsideIn] = useState(0.125);
  const [extraOuterIn, setExtraOuterIn] = useState(0.125);

  const safePages = Math.max(24, Math.min(828, Number(pageCount) || 24));
  const mins = calcMinimumMargins(safePages, bleed);
  const recInside = Number((mins.insideIn + extraInsideIn).toFixed(3));
  const recOutside = Number((mins.outsideIn + extraOuterIn).toFixed(3));
  const recTop = Number((mins.topIn + extraOuterIn).toFixed(3));
  const recBottom = Number((mins.bottomIn + extraOuterIn).toFixed(3));

  const docW = trimWidthIn + (bleed ? KDP_CONSTANTS.bleedExtensionIn : 0);
  const docH = trimHeightIn + (bleed ? KDP_CONSTANTS.bleedExtensionIn * 2 : 0);
  const safeW = Math.max(0.5, trimWidthIn - recInside - recOutside);
  const safeH = Math.max(0.5, trimHeightIn - recTop - recBottom);

  const saveToStudio = () => {
    updateStudioProject({
      pageCount: safePages,
      trimWidthIn,
      trimHeightIn,
      bleed,
      insideMarginIn: recInside,
      outsideMarginIn: recOutside,
      topMarginIn: recTop,
      bottomMarginIn: recBottom,
    });
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="mb-pages" className={kdpLabelClass}>Total Page Count</label>
          <input id="mb-pages" type="number" min={24} max={828} value={pageCount} onChange={(e) => setPageCount(Number(e.target.value))} className={`${kdpInputClass} font-mono`} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="mb-trim" className={kdpLabelClass}>Trim Size</label>
          <select
            id="mb-trim"
            value={`${trimWidthIn}x${trimHeightIn}`}
            onChange={(e) => {
              const found = KDP_TRIM_SIZES.find((t) => `${t.widthIn}x${t.heightIn}` === e.target.value || t.id === e.target.value);
              if (found) {
                setTrimWidthIn(found.widthIn);
                setTrimHeightIn(found.heightIn);
              }
            }}
            className={kdpInputClass}
          >
            {KDP_TRIM_SIZES.map((t) => (
              <option key={t.id} value={`${t.widthIn}x${t.heightIn}`}>{t.label}</option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="mb-comfort-in" className={kdpLabelClass}>Extra Comfort Gutter (in)</label>
          <input id="mb-comfort-in" type="number" min={0} max={1} step={0.05} value={extraInsideIn} onChange={(e) => setExtraInsideIn(Number(e.target.value))} className={`${kdpInputClass} font-mono`} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="mb-comfort-out" className={kdpLabelClass}>Extra Top/Outer Comfort (in)</label>
          <input id="mb-comfort-out" type="number" min={0} max={1} step={0.05} value={extraOuterIn} onChange={(e) => setExtraOuterIn(Number(e.target.value))} className={`${kdpInputClass} font-mono`} />
        </div>
      </div>

      <label className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer">
        <input type="checkbox" checked={bleed} onChange={(e) => setBleed(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
        <span className="text-sm text-slate-700 dark:text-slate-200">Full-Bleed Interior (artwork extends to trim edge)</span>
      </label>

      <KdpStatGrid
        stats={[
          { label: 'Inside Gutter (Min / Rec)', value: `${mins.insideIn}" / ${recInside}"`, highlight: true },
          { label: 'Outside Margin (Min / Rec)', value: `${mins.outsideIn}" / ${recOutside}"` },
          { label: 'Top & Bottom (Min / Rec)', value: `${mins.topIn}" / ${recTop}"` },
          { label: 'Export PDF Size', value: `${docW.toFixed(3)}" × ${docH.toFixed(3)}"` },
        ]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex flex-col items-center">
          <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-3">Recto (Right-Hand) Page Boundary Blueprint</div>
          <svg viewBox="0 0 320 420" className="w-full max-w-[280px] rounded border border-slate-300 dark:border-slate-700 bg-white">
            {/* Outer Bleed Box */}
            <rect x="20" y="20" width="280" height="380" fill={bleed ? '#fef2f2' : '#ffffff'} stroke="#dc2626" strokeDasharray="4 3" strokeWidth="1.5" />
            {/* Trim Box */}
            <rect
              x={bleed ? 20 : 20}
              y={bleed ? 30 : 20}
              width={bleed ? 270 : 280}
              height={bleed ? 360 : 380}
              fill="#ffffff"
              stroke="#0f172a"
              strokeWidth="1.5"
            />
            {/* Safe Area */}
            <rect x={20 + recInside * 32} y={30 + recTop * 32} width={Math.max(80, 270 - (recInside + recOutside) * 32)} height={Math.max(120, 360 - (recTop + recBottom) * 32)} fill="#eff6ff" stroke="#2563eb" strokeDasharray="5 3" strokeWidth="1.5" />
            <text x="160" y="195" textAnchor="middle" fontSize="12" fontWeight="bold" fill="#1e40af">Safe Content Zone</text>
            <text x="160" y="214" textAnchor="middle" fontSize="10" fill="#3b82f6">{safeW.toFixed(2)}&quot; × {safeH.toFixed(2)}&quot;</text>
            <text x="30" y="45" fontSize="9" fill="#0f172a">Trim Edge</text>
            {bleed && <text x="292" y="34" textAnchor="end" fontSize="9" fill="#dc2626">Bleed (+0.125&quot;)</text>}
            <text x="26" y="220" fontSize="9" fill="#475569" transform="rotate(-90 26 220)">Spine Gutter ({recInside}&quot;)</text>
          </svg>
        </div>

        <div className="lg:col-span-6 space-y-4">
          <KdpKvTable
            rows={[
              { label: 'Applicable Page-Count Tier', value: `${KDP_INSIDE_MARGIN_TIERS.find((t) => safePages >= t.minPages && safePages <= t.maxPages)?.minPages ?? 24}–${KDP_INSIDE_MARGIN_TIERS.find((t) => safePages >= t.minPages && safePages <= t.maxPages)?.maxPages ?? 828} pages` },
              { label: 'Safe Printable Frame', value: `${safeW.toFixed(3)}" × ${safeH.toFixed(3)}" (${inToMm(safeW).toFixed(1)} × ${inToMm(safeH).toFixed(1)} mm)`, mono: true },
              { label: 'Bleed Allowance', value: bleed ? '+0.125" on top, bottom, and outside edge (0" inside gutter)' : 'None (0.000")', mono: true },
            ]}
          />
          <KdpNextStepLink label="Apply Margins in Interior PDF Builder" to="/tool/kdp-interior-pdf-builder" onSaveBeforeNavigate={saveToStudio} />
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 7. KDP SPINE WIDTH CALCULATOR
// ============================================================================

export function KdpSpineWidthCalculatorTool() {
  const initial = useMemo(() => getStudioProject(), []);
  const [format, setFormat] = useState<KdpBookFormat>(initial.format);
  const [paperType, setPaperType] = useState<KdpPaperTypeId>(initial.paperType);
  const [pageCount, setPageCount] = useState<number>(initial.pageCount);
  const [customThickness, setCustomThickness] = useState<number>(0.002252);
  const [hardcoverAllowance, setHardcoverAllowance] = useState<number>(0.09);

  const safePages = Math.max(1, Math.round(pageCount || 1));
  const res = calcSpineWidth(safePages, paperType, customThickness, format, hardcoverAllowance);

  const saveToStudio = () => {
    const dims = calcCoverDimensions({
      trimWidthIn: initial.trimWidthIn,
      trimHeightIn: initial.trimHeightIn,
      pageCount: safePages,
      paperType,
      customThicknessPerPageIn: customThickness,
      format,
    });
    updateStudioProject({
      format,
      paperType,
      pageCount: safePages,
      spineWidthIn: Number(res.spineWidthIn.toFixed(4)),
      coverFullWidthIn: Number(dims.fullWidthIn.toFixed(4)),
      coverFullHeightIn: Number(dims.fullHeightIn.toFixed(4)),
    });
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="sp-fmt" className={kdpLabelClass}>Book Format</label>
          <select id="sp-fmt" value={format} onChange={(e) => setFormat(e.target.value as KdpBookFormat)} className={kdpInputClass}>
            <option value="paperback">Paperback</option>
            <option value="hardcover">Hardcover</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="sp-paper" className={kdpLabelClass}>Paper Stock</label>
          <select id="sp-paper" value={paperType} onChange={(e) => setPaperType(e.target.value as KdpPaperTypeId)} className={kdpInputClass}>
            {Object.values(KDP_PAPER_TYPES).map((p) => (
              <option key={p.id} value={p.id}>{p.label}</option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="sp-pages" className={kdpLabelClass}>Page Count</label>
          <input id="sp-pages" type="number" min={24} max={828} value={pageCount} onChange={(e) => setPageCount(Number(e.target.value))} className={`${kdpInputClass} font-mono`} />
        </div>
      </div>

      {(paperType === 'custom' || format === 'hardcover') && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
          {paperType === 'custom' && (
            <div className="space-y-1.5">
              <label htmlFor="sp-caliper" className={kdpLabelClass}>Thickness per Page (inches)</label>
              <input id="sp-caliper" type="number" step={0.00001} min={0.001} max={0.02} value={customThickness} onChange={(e) => setCustomThickness(Number(e.target.value))} className={`${kdpInputClass} font-mono`} />
            </div>
          )}
          {format === 'hardcover' && (
            <div className="space-y-1.5">
              <label htmlFor="sp-board" className={kdpLabelClass}>Hardcover Hinge / Board Variance (inches)</label>
              <input id="sp-board" type="number" step={0.01} min={0} max={0.5} value={hardcoverAllowance} onChange={(e) => setHardcoverAllowance(Number(e.target.value))} className={`${kdpInputClass} font-mono`} />
            </div>
          )}
        </div>
      )}

      <KdpStatGrid
        stats={[
          { label: 'Spine Width (in)', value: `${res.spineWidthIn.toFixed(4)}"`, highlight: true },
          { label: 'Spine Width (mm)', value: `${inToMm(res.spineWidthIn).toFixed(2)} mm` },
          { label: 'Spine Width (300 DPI)', value: `${Math.round(res.spineWidthIn * 300)} px` },
          { label: 'Spine Text Allowed', value: res.spineTextAllowed ? 'Yes (≥79 pages)' : 'No (<79 pages)' },
        ]}
      />

      {res.warnings.map((w, i) => (
        <KdpWarning key={i}>{w}</KdpWarning>
      ))}

      <KdpKvTable
        rows={[
          { label: 'Paper Caliper Used', value: `${res.perPageIn.toFixed(6)}" / page`, mono: true },
          { label: 'Interior Text Block Formula', value: `${safePages} pages × ${res.perPageIn.toFixed(6)}" = ${res.interiorBlockIn.toFixed(4)}"`, mono: true },
          ...(format === 'hardcover'
            ? [{ label: 'Hardcover Spine Formula', value: `${res.interiorBlockIn.toFixed(4)}" + ${hardcoverAllowance.toFixed(3)}" case board = ${res.spineWidthIn.toFixed(4)}"`, mono: true }]
            : []),
          { label: 'Supported Page Range', value: `${res.minPages} – ${res.maxPages} pages` },
        ]}
      />

      <KdpComplianceNotice>
        <p>KDP spine measurements vary slightly by printing facility and hardcover binding tolerances; always compare with the official KDP Cover Calculator before locking fine spine typography.</p>
      </KdpComplianceNotice>

      <KdpNextStepLink label="Send Spine to Cover Size Calculator" to="/tool/kdp-cover-size-calculator" onSaveBeforeNavigate={saveToStudio} />
    </div>
  );
}

// ============================================================================
// 6. KDP COVER SIZE CALCULATOR
// ============================================================================

export function KdpCoverSizeCalculatorTool() {
  const initial = useMemo(() => getStudioProject(), []);
  const [format, setFormat] = useState<KdpBookFormat>(initial.format);
  const [paperType, setPaperType] = useState<KdpPaperTypeId>(initial.paperType);
  const [trimId, setTrimId] = useState<string>(initial.trimId || '6x9');
  const [trimW, setTrimW] = useState<number>(initial.trimWidthIn);
  const [trimH, setTrimH] = useState<number>(initial.trimHeightIn);
  const [pageCount, setPageCount] = useState<number>(initial.pageCount);
  const [customCaliper, setCustomCaliper] = useState<number>(0.002252);

  const dims = calcCoverDimensions({
    trimWidthIn: trimW,
    trimHeightIn: trimH,
    pageCount: Math.max(24, pageCount || 24),
    paperType,
    customThicknessPerPageIn: customCaliper,
    format,
  });

  const handleTrimSelect = (id: string) => {
    setTrimId(id);
    const found = KDP_TRIM_SIZES.find((t) => t.id === id);
    if (found) {
      setTrimW(found.widthIn);
      setTrimH(found.heightIn);
    }
  };

  const syncFromStudio = () => {
    const p = getStudioProject();
    setFormat(p.format);
    setPaperType(p.paperType);
    setTrimId(p.trimId);
    setTrimW(p.trimWidthIn);
    setTrimH(p.trimHeightIn);
    setPageCount(p.pageCount);
  };

  const saveToStudio = () => {
    updateStudioProject({
      format,
      paperType,
      trimId,
      trimWidthIn: trimW,
      trimHeightIn: trimH,
      pageCount,
      spineWidthIn: Number(dims.spineWidthIn.toFixed(4)),
      coverFullWidthIn: Number(dims.fullWidthIn.toFixed(4)),
      coverFullHeightIn: Number(dims.fullHeightIn.toFixed(4)),
    });
  };

  // Visual proportions for SVG diagram
  const totalW = dims.fullWidthIn;
  const scale = 520 / totalW;
  const svgH = Math.max(190, dims.fullHeightIn * scale + 36);
  const bleedW = dims.bleedOrWrapSideIn * scale;
  const bleedH = dims.bleedOrWrapTopBottomIn * scale;
  const panelW = trimW * scale;
  const spineW = Math.max(4, dims.spineWidthIn * scale);
  const coverInnerH = trimH * scale;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Computes full wrap-around cover artwork dimensions from trim, spine width, and {format === 'hardcover' ? 'caseboard wrap' : 'bleed'}.
        </p>
        <button
          type="button"
          onClick={syncFromStudio}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Load Studio Spine &amp; Trim
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="cov-fmt" className={kdpLabelClass}>Format</label>
          <select
            id="cov-fmt"
            value={format}
            onChange={(e) => {
              const nextFmt = e.target.value as KdpBookFormat;
              setFormat(nextFmt);
              const supported = KDP_TRIM_SIZES.filter((t) => t.formats.includes(nextFmt));
              if (!supported.some((t) => t.id === trimId) && supported.length > 0) {
                const fallback = supported.find((t) => t.id === '6x9') || supported[0];
                setTrimId(fallback.id);
                setTrimW(fallback.widthIn);
                setTrimH(fallback.heightIn);
              }
            }}
            className={kdpInputClass}
          >
            <option value="paperback">Paperback</option>
            <option value="hardcover">Hardcover</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="cov-trim" className={kdpLabelClass}>Trim Size</label>
          <select id="cov-trim" value={trimId} onChange={(e) => handleTrimSelect(e.target.value)} className={kdpInputClass}>
            {KDP_TRIM_SIZES.filter((t) => t.formats.includes(format)).map((t) => (
              <option key={t.id} value={t.id}>{t.label}</option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="cov-paper" className={kdpLabelClass}>Paper Stock</label>
          <select id="cov-paper" value={paperType} onChange={(e) => setPaperType(e.target.value as KdpPaperTypeId)} className={kdpInputClass}>
            {Object.values(KDP_PAPER_TYPES).map((p) => (
              <option key={p.id} value={p.id}>{p.label}</option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="cov-pages" className={kdpLabelClass}>Page Count</label>
          <input id="cov-pages" type="number" min={24} max={828} value={pageCount} onChange={(e) => setPageCount(Number(e.target.value))} className={`${kdpInputClass} font-mono`} />
        </div>
      </div>

      {paperType === 'custom' && (
        <div className="max-w-xs space-y-1.5">
          <label htmlFor="cov-caliper" className={kdpLabelClass}>Custom Thickness / Page (in)</label>
          <input id="cov-caliper" type="number" step={0.00001} value={customCaliper} onChange={(e) => setCustomCaliper(Number(e.target.value))} className={`${kdpInputClass} font-mono`} />
        </div>
      )}

      <KdpStatGrid
        stats={[
          { label: 'Full Cover Size (in)', value: `${dims.fullWidthIn.toFixed(3)}" × ${dims.fullHeightIn.toFixed(3)}"`, highlight: true },
          { label: 'Full Cover Size (mm)', value: `${inToMm(dims.fullWidthIn).toFixed(1)} × ${inToMm(dims.fullHeightIn).toFixed(1)}` },
          { label: 'Spine Width', value: `${dims.spineWidthIn.toFixed(3)}" (${inToMm(dims.spineWidthIn).toFixed(1)} mm)` },
          { label: '300 DPI Pixels', value: `${dims.fullWidthPx300} × ${dims.fullHeightPx300} px` },
        ]}
      />

      {dims.warnings.map((w, i) => (
        <KdpWarning key={i}>{w}</KdpWarning>
      ))}

      <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 overflow-x-auto">
        <svg viewBox={`0 0 560 ${svgH}`} className="w-full max-w-[680px] mx-auto">
          <g transform="translate(20, 18)">
            {/* Full Bleed Outer */}
            <rect x="0" y="0" width={totalW * scale} height={dims.fullHeightIn * scale} fill="#fee2e2" stroke="#dc2626" strokeWidth="1.5" strokeDasharray="4 3" />
            {/* Back Cover */}
            <rect x={bleedW} y={bleedH} width={panelW} height={coverInnerH} fill="#ffffff" stroke="#0f172a" strokeWidth="1.2" />
            <text x={bleedW + panelW / 2} y={bleedH + coverInnerH / 2 - 6} textAnchor="middle" fontSize="11" fontWeight="700" fill="#0f172a">BACK COVER</text>
            <text x={bleedW + panelW / 2} y={bleedH + coverInnerH / 2 + 10} textAnchor="middle" fontSize="9" fill="#475569">{trimW}&quot; × {trimH}&quot;</text>
            {/* Barcode Reserve Box */}
            <rect
              x={bleedW + panelW - (KDP_CONSTANTS.barcodeWidthIn + KDP_CONSTANTS.barcodeSafeOffsetIn) * scale}
              y={bleedH + coverInnerH - (KDP_CONSTANTS.barcodeHeightIn + KDP_CONSTANTS.barcodeSafeOffsetIn) * scale}
              width={KDP_CONSTANTS.barcodeWidthIn * scale}
              height={KDP_CONSTANTS.barcodeHeightIn * scale}
              fill="#fef3c7"
              stroke="#d97706"
              strokeDasharray="3 2"
            />
            <text
              x={bleedW + panelW - (KDP_CONSTANTS.barcodeWidthIn / 2 + KDP_CONSTANTS.barcodeSafeOffsetIn) * scale}
              y={bleedH + coverInnerH - (KDP_CONSTANTS.barcodeHeightIn / 2 + KDP_CONSTANTS.barcodeSafeOffsetIn) * scale + 3}
              textAnchor="middle"
              fontSize="7"
              fill="#92400e"
            >
              Barcode Zone
            </text>
            {/* Spine */}
            <rect x={bleedW + panelW} y={bleedH} width={spineW} height={coverInnerH} fill="#dbeafe" stroke="#1d4ed8" strokeWidth="1.2" />
            {/* Front Cover */}
            <rect x={bleedW + panelW + spineW} y={bleedH} width={panelW} height={coverInnerH} fill="#ffffff" stroke="#0f172a" strokeWidth="1.2" />
            <text x={bleedW + panelW + spineW + panelW / 2} y={bleedH + coverInnerH / 2 - 6} textAnchor="middle" fontSize="11" fontWeight="700" fill="#0f172a">FRONT COVER</text>
            <text x={bleedW + panelW + spineW + panelW / 2} y={bleedH + coverInnerH / 2 + 10} textAnchor="middle" fontSize="9" fill="#475569">{trimW}&quot; × {trimH}&quot;</text>
          </g>
        </svg>
      </div>

      <KdpNextStepLink label="Generate Printable Cover Template" to="/tool/kdp-cover-template-generator" onSaveBeforeNavigate={saveToStudio} />
    </div>
  );
}

// ============================================================================
// 8. KDP COVER TEMPLATE GENERATOR
// ============================================================================

export function KdpCoverTemplateGeneratorTool() {
  const initial = useMemo(() => getStudioProject(), []);
  const [format, setFormat] = useState<KdpBookFormat>(initial.format);
  const [paperType, setPaperType] = useState<KdpPaperTypeId>(initial.paperType);
  const [trimW, setTrimW] = useState<number>(initial.trimWidthIn);
  const [trimH, setTrimH] = useState<number>(initial.trimHeightIn);
  const [pageCount, setPageCount] = useState<number>(initial.pageCount);
  const [showBarcodeBox, setShowBarcodeBox] = useState<boolean>(true);
  const [busy, setBusy] = useState(false);

  const dims = calcCoverDimensions({ trimWidthIn: trimW, trimHeightIn: trimH, pageCount, paperType, format });

  const saveToStudio = () => {
    updateStudioProject({
      format,
      paperType,
      trimWidthIn: trimW,
      trimHeightIn: trimH,
      pageCount,
      spineWidthIn: Number(dims.spineWidthIn.toFixed(4)),
      coverFullWidthIn: Number(dims.fullWidthIn.toFixed(4)),
      coverFullHeightIn: Number(dims.fullHeightIn.toFixed(4)),
    });
  };

  const syncFromStudio = () => {
    const p = getStudioProject();
    setFormat(p.format);
    setPaperType(p.paperType);
    setTrimW(p.trimWidthIn);
    setTrimH(p.trimHeightIn);
    setPageCount(p.pageCount);
  };

  const exportPng = () => {
    const dpi = 300;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(dims.fullWidthIn * dpi);
    canvas.height = Math.round(dims.fullHeightIn * dpi);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bleedX = dims.bleedOrWrapSideIn * dpi;
    const bleedY = dims.bleedOrWrapTopBottomIn * dpi;
    const panelW = trimW * dpi;
    const spineW = dims.spineWidthIn * dpi;
    const panelH = trimH * dpi;
    const safeIn = 0.125 * dpi;

    // White sheet
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Bleed shading on perimeter
    ctx.fillStyle = '#ffe4e6';
    ctx.fillRect(0, 0, canvas.width, bleedY);
    ctx.fillRect(0, canvas.height - bleedY, canvas.width, bleedY);
    ctx.fillRect(0, 0, bleedX, canvas.height);
    ctx.fillRect(canvas.width - bleedX, 0, bleedX, canvas.height);

    // Spine tint
    ctx.fillStyle = '#eff6ff';
    ctx.fillRect(bleedX + panelW, bleedY, spineW, panelH);

    // Trim outline
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.strokeRect(bleedX, bleedY, panelW * 2 + spineW, panelH);

    // Spine guides
    ctx.setLineDash([12, 8]);
    ctx.strokeStyle = '#2563eb';
    ctx.beginPath();
    ctx.moveTo(bleedX + panelW, 0);
    ctx.lineTo(bleedX + panelW, canvas.height);
    ctx.moveTo(bleedX + panelW + spineW, 0);
    ctx.lineTo(bleedX + panelW + spineW, canvas.height);
    ctx.stroke();

    // Safe boxes
    ctx.strokeStyle = '#059669';
    ctx.lineWidth = 2;
    ctx.strokeRect(bleedX + safeIn, bleedY + safeIn, panelW - safeIn * 2, panelH - safeIn * 2);
    ctx.strokeRect(bleedX + panelW + spineW + safeIn, bleedY + safeIn, panelW - safeIn * 2, panelH - safeIn * 2);
    ctx.setLineDash([]);

    // Labels
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 46px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BACK COVER SAFE AREA', bleedX + panelW / 2, bleedY + panelH / 2 - 40);
    ctx.fillText('FRONT COVER SAFE AREA', bleedX + panelW + spineW + panelW / 2, bleedY + panelH / 2 - 40);
    ctx.font = '32px monospace';
    ctx.fillStyle = '#334155';
    ctx.fillText(`${dims.fullWidthIn.toFixed(3)}" × ${dims.fullHeightIn.toFixed(3)}" @ 300 DPI | Spine: ${dims.spineWidthIn.toFixed(3)}"`, canvas.width / 2, bleedY + 80);

    if (showBarcodeBox) {
      const bx = bleedX + panelW - (KDP_CONSTANTS.barcodeWidthIn + KDP_CONSTANTS.barcodeSafeOffsetIn) * dpi;
      const by = bleedY + panelH - (KDP_CONSTANTS.barcodeHeightIn + KDP_CONSTANTS.barcodeSafeOffsetIn) * dpi;
      const bw = KDP_CONSTANTS.barcodeWidthIn * dpi;
      const bh = KDP_CONSTANTS.barcodeHeightIn * dpi;
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 3;
      ctx.strokeRect(bx, by, bw, bh);
      ctx.fillStyle = '#92400e';
      ctx.font = 'bold 28px sans-serif';
      ctx.fillText('ISBN BARCODE PLACEMENT (2.0" × 1.2")', bx + bw / 2, by + bh / 2);
    }

    downloadDataUrl(`kdp-cover-template-${trimW}x${trimH}-${pageCount}p.png`, canvas.toDataURL('image/png'));
  };

  const exportPdf = async () => {
    setBusy(true);
    try {
      const pdf = await PDFDocument.create();
      const font = await pdf.embedFont(StandardFonts.HelveticaBold);
      const wPt = inToPt(dims.fullWidthIn);
      const hPt = inToPt(dims.fullHeightIn);
      const bleedX = inToPt(dims.bleedOrWrapSideIn);
      const bleedY = inToPt(dims.bleedOrWrapTopBottomIn);
      const panelW = inToPt(trimW);
      const panelH = inToPt(trimH);
      const spineW = inToPt(dims.spineWidthIn);
      const safePt = inToPt(0.125);

      const page = pdf.addPage([wPt, hPt]);
      // Bleed boundary
      page.drawRectangle({ x: 0, y: 0, width: wPt, height: hPt, borderColor: rgb(0.86, 0.15, 0.15), borderWidth: 1, color: rgb(1, 0.96, 0.96) });
      // Trim rectangle
      page.drawRectangle({ x: bleedX, y: bleedY, width: panelW * 2 + spineW, height: panelH, borderColor: rgb(0.06, 0.09, 0.16), borderWidth: 1, color: rgb(1, 1, 1) });
      // Spine band
      page.drawRectangle({ x: bleedX + panelW, y: bleedY, width: spineW, height: panelH, color: rgb(0.93, 0.96, 1), borderColor: rgb(0.15, 0.39, 0.92), borderWidth: 0.75 });
      // Safe rectangles
      page.drawRectangle({ x: bleedX + safePt, y: bleedY + safePt, width: panelW - safePt * 2, height: panelH - safePt * 2, borderColor: rgb(0.02, 0.59, 0.41), borderWidth: 0.75 });
      page.drawRectangle({ x: bleedX + panelW + spineW + safePt, y: bleedY + safePt, width: panelW - safePt * 2, height: panelH - safePt * 2, borderColor: rgb(0.02, 0.59, 0.41), borderWidth: 0.75 });

      page.drawText('BACK COVER', { x: bleedX + panelW / 2 - 42, y: bleedY + panelH / 2, size: 13, font, color: rgb(0.1, 0.12, 0.18) });
      page.drawText('FRONT COVER', { x: bleedX + panelW + spineW + panelW / 2 - 46, y: bleedY + panelH / 2, size: 13, font, color: rgb(0.1, 0.12, 0.18) });
      page.drawText(`Full: ${dims.fullWidthIn.toFixed(3)}" x ${dims.fullHeightIn.toFixed(3)}" | Spine: ${dims.spineWidthIn.toFixed(3)}"`, {
        x: bleedX + 14,
        y: hPt - bleedY - 22,
        size: 9,
        font,
        color: rgb(0.25, 0.3, 0.4),
      });

      if (showBarcodeBox) {
        const bx = bleedX + panelW - inToPt(KDP_CONSTANTS.barcodeWidthIn + KDP_CONSTANTS.barcodeSafeOffsetIn);
        const by = bleedY + inToPt(KDP_CONSTANTS.barcodeSafeOffsetIn);
        page.drawRectangle({
          x: bx,
          y: by,
          width: inToPt(KDP_CONSTANTS.barcodeWidthIn),
          height: inToPt(KDP_CONSTANTS.barcodeHeightIn),
          color: rgb(1, 0.96, 0.8),
          borderColor: rgb(0.85, 0.47, 0.02),
          borderWidth: 1,
        });
        page.drawText('BARCODE ZONE (2.0"x1.2")', { x: bx + 12, y: by + 38, size: 8, font, color: rgb(0.57, 0.25, 0.05) });
      }

      const bytes = await pdf.save();
      downloadBlob(`kdp-cover-template-${trimW}x${trimH}-${pageCount}p.pdf`, new Blob([bytes as BlobPart], { type: 'application/pdf' }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Printable guide sheet with bleed margin, trim line, safe text frames, spine crease marks, and optional ISBN barcode reserve.
        </p>
        <button
          type="button"
          onClick={syncFromStudio}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Load Studio Cover Specs
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="tpl-fmt" className={kdpLabelClass}>Format</label>
          <select id="tpl-fmt" value={format} onChange={(e) => setFormat(e.target.value as KdpBookFormat)} className={kdpInputClass}>
            <option value="paperback">Paperback</option>
            <option value="hardcover">Hardcover</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="tpl-trim" className={kdpLabelClass}>Trim Size</label>
          <select
            id="tpl-trim"
            value={`${trimW}x${trimH}`}
            onChange={(e) => {
              const found = KDP_TRIM_SIZES.find((t) => `${t.widthIn}x${t.heightIn}` === e.target.value);
              if (found) {
                setTrimW(found.widthIn);
                setTrimH(found.heightIn);
              }
            }}
            className={kdpInputClass}
          >
            {KDP_TRIM_SIZES.map((t) => (
              <option key={t.id} value={`${t.widthIn}x${t.heightIn}`}>{t.label}</option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="tpl-paper" className={kdpLabelClass}>Paper Stock</label>
          <select id="tpl-paper" value={paperType} onChange={(e) => setPaperType(e.target.value as KdpPaperTypeId)} className={kdpInputClass}>
            {Object.values(KDP_PAPER_TYPES).map((p) => (
              <option key={p.id} value={p.id}>{p.label}</option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="tpl-pages" className={kdpLabelClass}>Page Count</label>
          <input id="tpl-pages" type="number" min={24} max={828} value={pageCount} onChange={(e) => setPageCount(Number(e.target.value))} className={`${kdpInputClass} font-mono`} />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
          <input type="checkbox" checked={showBarcodeBox} onChange={(e) => setShowBarcodeBox(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
          Include ISBN Barcode Reserve Box (2.0&quot; × 1.2&quot;)
        </label>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={exportPng}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Download className="w-4 h-4" /> Export 300 DPI PNG Template
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={exportPdf}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-4 h-4" /> {busy ? 'Generating...' : 'Export Vector PDF Template'}
          </button>
        </div>
      </div>

      <KdpStatGrid
        stats={[
          { label: 'Template Full Width', value: `${dims.fullWidthIn.toFixed(3)}"`, highlight: true },
          { label: 'Template Full Height', value: `${dims.fullHeightIn.toFixed(3)}"` },
          { label: 'Spine Width', value: `${dims.spineWidthIn.toFixed(3)}"` },
          { label: '300 DPI Canvas', value: `${dims.fullWidthPx300} × ${dims.fullHeightPx300} px` },
        ]}
      />

      <KdpComplianceNotice>
        <p>Use an ISBN you own or an Amazon KDP-assigned ISBN during publishing. Keep text and essential graphics out of the yellow barcode reserve box on the lower-right back cover.</p>
      </KdpComplianceNotice>

      <KdpNextStepLink label="Design Cover in Book Cover Designer" to="/tool/kdp-book-cover-designer" onSaveBeforeNavigate={saveToStudio} />
    </div>
  );
}
