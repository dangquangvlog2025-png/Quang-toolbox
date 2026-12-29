import { type ReactNode } from 'react';
import { AlertCircle, AlertTriangle, Download, RotateCcw, ShieldCheck } from 'lucide-react';
import { CopyButton } from '../ui/CopyButton';
import { downloadTextFile } from '../../utils/browser';

export const secInputClass =
  'w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-slate-900 dark:focus:border-blue-500';

export const secMonoTextareaClass =
  'w-full p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono text-xs sm:text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-slate-900 dark:focus:border-blue-500';

export const secLabelClass = 'block text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300';

export function SecError({ message }: { message: string }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 p-3.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-sm text-rose-700 dark:text-rose-300"
    >
      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}

export function SecWarning({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-2.5 p-3.5 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 text-xs sm:text-sm text-amber-900 dark:text-amber-200 leading-relaxed">
      <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}

export function SecPrivacyNote({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400 pt-3 border-t border-slate-100 dark:border-slate-800">
      <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
      <span>{children}</span>
    </div>
  );
}

export function SecDownloadButton({
  filename,
  content,
  label = 'Download TXT',
  disabled,
}: {
  filename: string;
  content: string;
  label?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled || !content}
      onClick={() => downloadTextFile(filename, content)}
      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
    >
      <Download className="w-4 h-4" aria-hidden="true" />
      {label}
    </button>
  );
}

export function SecActions({
  onRun,
  runLabel,
  copyText,
  copyLabel = 'Copy',
  downloadFilename,
  downloadContent,
  onClear,
  loading,
  disabled,
}: {
  onRun?: () => void;
  runLabel?: string;
  copyText?: string;
  copyLabel?: string;
  downloadFilename?: string;
  downloadContent?: string;
  onClear?: () => void;
  loading?: boolean;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {onRun && runLabel && (
        <button
          type="button"
          onClick={onRun}
          disabled={loading || disabled}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
        >
          {runLabel}
        </button>
      )}
      {copyText && <CopyButton text={copyText} label={copyLabel} variant={onRun ? 'default' : 'primary'} />}
      {downloadFilename && downloadContent && (
        <SecDownloadButton filename={downloadFilename} content={downloadContent} />
      )}
      {onClear && (
        <button
          type="button"
          onClick={onClear}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          Reset
        </button>
      )}
    </div>
  );
}

export function SecKvTable({ rows }: { rows: Array<{ label: string; value: ReactNode; mono?: boolean }> }) {
  return (
    <dl className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden text-sm">
      {rows.map((row) => (
        <div
          key={row.label}
          className="px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 bg-white dark:bg-slate-950"
        >
          <dt className="text-slate-500 dark:text-slate-400 shrink-0">{row.label}</dt>
          <dd className={`text-slate-900 dark:text-slate-100 break-all sm:text-right ${row.mono ? 'font-mono text-xs sm:text-sm tabular-nums' : ''}`}>
            {row.value || '—'}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function SecStatGrid({ stats }: { stats: Array<{ label: string; value: string | number }> }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      {stats.map((s) => (
        <div
          key={s.label}
          className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60"
        >
          <div className="text-xs text-slate-500 dark:text-slate-400">{s.label}</div>
          <div className="mt-1 font-mono text-base sm:text-lg font-bold text-slate-900 dark:text-white tabular-nums truncate">
            {s.value}
          </div>
        </div>
      ))}
    </div>
  );
}
