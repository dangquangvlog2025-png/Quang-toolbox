import { type ReactNode, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, AlertTriangle, ArrowRight, CheckCircle2, Info, ShieldCheck } from 'lucide-react';
import { KDP_SPEC_META } from '../../data/kdpSpecs';

export const kdpInputClass =
  'w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-slate-900 dark:focus:border-blue-500';

export const kdpTextareaClass =
  'w-full p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-slate-900 dark:focus:border-blue-500';

export const kdpLabelClass = 'block text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300';

export function KdpError({ message }: { message: string }) {
  if (!message) return null;
  return (
    <div role="alert" className="flex items-start gap-2.5 p-3.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-sm text-rose-700 dark:text-rose-300">
      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}

export function KdpWarning({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-2.5 p-3.5 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 text-xs sm:text-sm text-amber-900 dark:text-amber-200 leading-relaxed">
      <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}

export function KdpComplianceNotice({ children }: { children?: ReactNode }) {
  return (
    <div className="flex items-start gap-2.5 p-3.5 rounded-lg border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30 text-xs text-blue-900 dark:text-blue-200 leading-relaxed">
      <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" aria-hidden="true" />
      <div className="space-y-1">
        {children}
        <p className="opacity-85">
          Specs referenced against official Amazon KDP documentation (verified {KDP_SPEC_META.lastVerified}). Final approval is determined solely by Amazon KDP upload checks.
        </p>
      </div>
    </div>
  );
}

export function KdpCopyrightAttestation({
  checked,
  onChange,
  label = 'I confirm that I own the rights or hold a commercial license for all uploaded images/content, and that this project does not infringe third-party copyrights or trademarks.',
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
}) {
  return (
    <label className="flex items-start gap-2.5 p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-900/60 cursor-pointer text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="w-4 h-4 mt-0.5 accent-slate-900 dark:accent-blue-500 shrink-0"
      />
      <span>{label}</span>
    </label>
  );
}

export function KdpStatGrid({ stats }: { stats: Array<{ label: string; value: string | number; highlight?: boolean }> }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      {stats.map((s) => (
        <div
          key={s.label}
          className={`p-3.5 rounded-xl border ${
            s.highlight
              ? 'bg-slate-900 dark:bg-blue-600 border-slate-900 dark:border-blue-600 text-white'
              : 'bg-slate-50/70 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white'
          }`}
        >
          <div className={`text-xs ${s.highlight ? 'text-slate-200' : 'text-slate-500 dark:text-slate-400'}`}>{s.label}</div>
          <div className="mt-1 font-mono text-base sm:text-lg font-bold tabular-nums truncate">{s.value}</div>
        </div>
      ))}
    </div>
  );
}

export function KdpKvTable({ rows }: { rows: Array<{ label: string; value: ReactNode; mono?: boolean }> }) {
  return (
    <dl className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden text-sm">
      {rows.map((row) => (
        <div key={row.label} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 bg-white dark:bg-slate-950">
          <dt className="text-slate-500 dark:text-slate-400 shrink-0">{row.label}</dt>
          <dd className={`text-slate-900 dark:text-slate-100 break-all sm:text-right ${row.mono ? 'font-mono text-xs sm:text-sm tabular-nums' : ''}`}>
            {row.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function KdpNextStepLink({
  label,
  to,
  onSaveBeforeNavigate,
}: {
  label: string;
  to: string;
  onSaveBeforeNavigate?: () => void;
}) {
  const [saved, setSaved] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
      {onSaveBeforeNavigate && (
        <button
          type="button"
          onClick={() => {
            onSaveBeforeNavigate();
            setSaved(true);
            setTimeout(() => setSaved(false), 2500);
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          {saved ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <ShieldCheck className="w-4 h-4 text-blue-600" />}
          {saved ? 'Saved to KDP Studio Project' : 'Save to Studio Project'}
        </button>
      )}
      <Link
        to={to}
        onClick={() => onSaveBeforeNavigate?.()}
        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs sm:text-sm font-medium hover:bg-slate-800 dark:hover:bg-blue-500"
      >
        {label}
        <ArrowRight className="w-4 h-4" />
      </Link>
    </div>
  );
}
