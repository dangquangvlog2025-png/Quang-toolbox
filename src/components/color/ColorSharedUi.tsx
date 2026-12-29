import { AlertCircle, Check } from 'lucide-react';
import { CopyButton } from '../ui/CopyButton';
import { getRelativeLuminance, hexToRgb } from '../../utils/color';

export function ColorValidationError({ error }: { error: string | null | undefined }) {
  if (!error) return null;
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-lg border border-rose-200 dark:border-rose-800/80 bg-rose-50 dark:bg-rose-950/50 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300"
    >
      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
      <span>{error}</span>
    </div>
  );
}

export function ColorPreviewSwatch({
  hex,
  alpha = 1,
  label,
  heightClass = 'h-44',
}: {
  hex: string;
  alpha?: number;
  label?: string;
  heightClass?: string;
}) {
  const rgb = hexToRgb(hex) || { r: 30, g: 58, b: 138 };
  const isDark = getRelativeLuminance(rgb) < 0.25 && alpha > 0.45;
  const rgbaStr = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;

  return (
    <div
      className={`relative w-full ${heightClass} rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-inner`}
      style={{
        backgroundImage:
          'linear-gradient(45deg, #e2e8f0 25%, transparent 25%), linear-gradient(-45deg, #e2e8f0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e2e8f0 75%), linear-gradient(-45deg, transparent 75%, #e2e8f0 75%)',
        backgroundSize: '16px 16px',
        backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
      }}
    >
      <div
        className="w-full h-full flex flex-col justify-end p-4"
        style={{ backgroundColor: rgbaStr }}
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className={`font-mono text-sm font-semibold tabular-nums ${
              isDark ? 'text-white' : 'text-slate-900'
            }`}
          >
            {label || hex.toUpperCase()}
          </span>
          {alpha < 1 && (
            <span
              className={`font-mono text-xs tabular-nums ${
                isDark ? 'text-slate-200' : 'text-slate-700'
              }`}
            >
              {Math.round(alpha * 100)}% opacity
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

export function ColorOutputRow({
  label,
  value,
  hint,
  primaryCopy = false,
}: {
  label: string;
  value: string;
  hint?: string;
  primaryCopy?: boolean;
}) {
  return (
    <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex items-center justify-between gap-3">
      <div className="min-w-0">
        <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
          {label}
          {hint && <span className="ml-2 text-slate-400 dark:text-slate-500">· {hint}</span>}
        </div>
        <div className="font-mono text-sm sm:text-base font-semibold text-slate-900 dark:text-white tabular-nums truncate mt-0.5">
          {value}
        </div>
      </div>
      <CopyButton text={value} variant={primaryCopy ? 'primary' : 'default'} />
    </div>
  );
}

export function PassFailBadge({ pass, label }: { pass: boolean; label: string }) {
  return (
    <div
      className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
        pass ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'
      }`}
    >
      {pass ? <Check className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
      <span>{label}:</span>
      <span>{pass ? 'PASS' : 'FAIL'}</span>
    </div>
  );
}
