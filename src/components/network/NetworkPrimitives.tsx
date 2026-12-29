import { type ReactNode } from 'react';
import { AlertCircle, Loader2, RotateCcw } from 'lucide-react';
import { CopyButton } from '../ui/CopyButton';

export async function networkApiGet<T>(path: string, params?: Record<string, string | number>): Promise<T> {
  const qs = params
    ? '?' + new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)])).toString()
    : '';
  const resp = await fetch(`/api/network${path}${qs}`);
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error((data as { error?: string }).error || `Request failed with HTTP ${resp.status}.`);
  }
  return data as T;
}

export async function networkApiPost<T>(path: string, body: unknown): Promise<T> {
  const resp = await fetch(`/api/network${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error((data as { error?: string }).error || `Request failed with HTTP ${resp.status}.`);
  }
  return data as T;
}

export function NetError({ message }: { message: string }) {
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

export function NetNotice({ children }: { children: ReactNode }) {
  return (
    <div className="p-3.5 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 text-xs sm:text-sm text-amber-900 dark:text-amber-200 leading-relaxed">
      {children}
    </div>
  );
}

export function NetActions({
  loading,
  onRun,
  onClear,
  runLabel = 'Run Check',
  copyText,
  disabled,
}: {
  loading?: boolean;
  onRun: () => void;
  onClear?: () => void;
  runLabel?: string;
  copyText?: string;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={onRun}
        disabled={loading || disabled}
        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
      >
        {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
        {runLabel}
      </button>
      {copyText && <CopyButton text={copyText} />}
      {onClear && (
        <button
          type="button"
          onClick={onClear}
          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          Clear
        </button>
      )}
    </div>
  );
}

export function NetKvTable({ rows }: { rows: Array<{ label: string; value: ReactNode; mono?: boolean }> }) {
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

export function NetStatGrid({ stats }: { stats: Array<{ label: string; value: string | number }> }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      {stats.map((s) => (
        <div
          key={s.label}
          className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60"
        >
          <div className="text-xs text-slate-500 dark:text-slate-400">{s.label}</div>
          <div className="mt-1 font-mono text-lg font-bold text-slate-900 dark:text-white tabular-nums truncate">
            {s.value}
          </div>
        </div>
      ))}
    </div>
  );
}

export const netInputClass =
  'w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-slate-900 dark:focus:border-blue-500';
