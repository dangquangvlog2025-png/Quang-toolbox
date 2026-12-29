import { useState, useMemo } from 'react';

function todayIso(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function nextNewYearIso(): string {
  const y = new Date().getFullYear() + 1;
  return `${y}-01-01`;
}

export default function DaysToDate() {
  const [target, setTarget] = useState(nextNewYearIso);

  const stats = useMemo(() => {
    if (!target) return null;
    const [ty, tm, td] = target.split('-').map(Number);
    const targetDate = new Date(ty, tm - 1, td);
    const [cy, cm, cd] = todayIso().split('-').map(Number);
    const currentDate = new Date(cy, cm - 1, cd);

    const diffMs = targetDate.getTime() - currentDate.getTime();
    const diffDays = Math.round(diffMs / 86400000);
    const absDays = Math.abs(diffDays);
    const weeks = absDays / 7;
    const months = absDays / 30.4375;
    const years = absDays / 365.25;

    return {
      diffDays,
      absDays,
      weeks: weeks.toFixed(1),
      months: months.toFixed(1),
      years: years.toFixed(2),
      weekday: targetDate.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }),
    };
  }, [target]);

  return (
    <div className="space-y-6">
      <div className="max-w-sm space-y-1.5">
        <label htmlFor="target-date" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
          Select target date
        </label>
        <input
          id="target-date"
          type="date"
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          className="w-full px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono text-sm"
        />
      </div>

      {stats && (
        <div className="space-y-5">
          <div className="p-6 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-center sm:text-left">
            <div className="text-xs text-slate-300 dark:text-blue-100 mb-1">
              {stats.diffDays === 0
                ? 'That date is today'
                : stats.diffDays > 0
                ? `Time remaining until ${stats.weekday}`
                : `Time elapsed since ${stats.weekday}`}
            </div>
            <div className="font-mono text-4xl sm:text-5xl font-bold tabular-nums">
              {stats.absDays.toLocaleString()} {stats.absDays === 1 ? 'day' : 'days'}
              <span className="text-xl sm:text-2xl font-medium text-slate-300 dark:text-blue-100 ml-3">
                {stats.diffDays === 0 ? '' : stats.diffDays > 0 ? 'away' : 'ago'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
              <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Approximate Weeks</div>
              <div className="font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">{stats.weeks}</div>
            </div>
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
              <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Approximate Months</div>
              <div className="font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">{stats.months}</div>
            </div>
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
              <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Approximate Years</div>
              <div className="font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">{stats.years}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
