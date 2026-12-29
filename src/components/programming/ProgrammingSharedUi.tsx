import type { ReactNode } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Download, RotateCcw } from 'lucide-react';
import { CopyButton } from '../ui/CopyButton';
import { downloadTextFile } from '../../utils/browser';

export const devInputClass =
  'w-full px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-slate-900 dark:focus:border-blue-500';

export const devTextareaClass =
  'w-full p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono text-xs sm:text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-slate-900 dark:focus:border-blue-500';

export const devSelectClass =
  'px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/20';

export const devBtnPrimary =
  'inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 dark:bg-blue-600 text-white hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap';

export const devBtnSecondary =
  'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap';

export function DevStatusBanner({
  status,
  warnings = [],
}: {
  status: { type: 'ok' | 'err'; message: string } | null;
  warnings?: string[];
}) {
  if (!status && warnings.length === 0) return null;
  return (
    <div className="space-y-2">
      {status && (
        <div
          role={status.type === 'err' ? 'alert' : 'status'}
          className={`flex items-start gap-2.5 p-3.5 rounded-lg border text-sm ${
            status.type === 'ok'
              ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300'
              : 'border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300'
          }`}
        >
          {status.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span className="font-mono text-xs sm:text-sm break-words">{status.message}</span>
        </div>
      )}
      {warnings.map((w, idx) => (
        <div
          key={idx}
          className="flex items-start gap-2.5 p-3 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 text-xs sm:text-sm"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{w}</span>
        </div>
      ))}
    </div>
  );
}

export function DevOutputActions({
  output,
  filename,
  mime = 'text/plain;charset=utf-8',
  onReset,
  extra,
}: {
  output: string;
  filename: string;
  mime?: string;
  onReset?: () => void;
  extra?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
      {extra}
      <CopyButton text={output} />
      <button
        type="button"
        onClick={() => downloadTextFile(filename, output, mime)}
        disabled={!output.trim()}
        className={devBtnSecondary}
      >
        <Download className="w-4 h-4" />
        Download
      </button>
      {onReset && (
        <button type="button" onClick={onReset} className={devBtnSecondary}>
          <RotateCcw className="w-4 h-4" />
          Reset
        </button>
      )}
    </div>
  );
}

export function DevCodeStats({ text, label }: { text: string; label?: string }) {
  const bytes = new Blob([text]).size;
  const lines = text ? text.split('\n').length : 0;
  return (
    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
      <span>
        {label ? `${label} · ` : ''}
        {lines} lines · {text.length} chars
      </span>
      <span>{(bytes / 1024).toFixed(2)} KB</span>
    </div>
  );
}

export function DevStatGrid({ items }: { items: Array<{ label: string; value: string | number }> }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      {items.map((item) => (
        <div
          key={item.label}
          className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60"
        >
          <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">{item.label}</div>
          <div className="font-mono text-base sm:text-lg font-bold text-slate-900 dark:text-white tabular-nums truncate">
            {item.value}
          </div>
        </div>
      ))}
    </div>
  );
}
