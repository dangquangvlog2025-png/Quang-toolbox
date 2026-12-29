import { useState, useMemo } from 'react';

function todayStr(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export default function AgeCalculator() {
  const [birth, setBirth] = useState('1998-05-15');
  const [asOf, setAsOf] = useState(todayStr);

  const info = useMemo(() => {
    if (!birth || !asOf) return null;
    const [by, bm, bd] = birth.split('-').map(Number);
    const [ay, am, ad] = asOf.split('-').map(Number);
    const birthDate = new Date(by, bm - 1, bd);
    const refDate = new Date(ay, am - 1, ad);

    if (birthDate > refDate) return { error: 'Date of birth cannot be after the reference date.' };

    let years = refDate.getFullYear() - birthDate.getFullYear();
    let months = refDate.getMonth() - birthDate.getMonth();
    let days = refDate.getDate() - birthDate.getDate();

    if (days < 0) {
      months -= 1;
      const prevMonthDays = new Date(refDate.getFullYear(), refDate.getMonth(), 0).getDate();
      days += prevMonthDays;
    }
    if (months < 0) {
      years -= 1;
      months += 12;
    }

    const totalDays = Math.floor((refDate.getTime() - birthDate.getTime()) / 86400000);
    const totalWeeks = Math.floor(totalDays / 7);

    let nextBday = new Date(refDate.getFullYear(), bm - 1, bd);
    if (nextBday < refDate) {
      nextBday = new Date(refDate.getFullYear() + 1, bm - 1, bd);
    }
    const daysUntilNext = Math.ceil((nextBday.getTime() - refDate.getTime()) / 86400000);

    return {
      years,
      months,
      days,
      totalDays,
      totalWeeks,
      daysUntilNext,
      nextBdayLabel: nextBday.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }),
    };
  }, [birth, asOf]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl">
        <div className="space-y-1.5">
          <label htmlFor="dob-in" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Date of birth
          </label>
          <input
            id="dob-in"
            type="date"
            value={birth}
            onChange={(e) => setBirth(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono text-sm"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="asof-in" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Calculate age on
          </label>
          <input
            id="asof-in"
            type="date"
            value={asOf}
            onChange={(e) => setAsOf(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono text-sm"
          />
        </div>
      </div>

      {info && 'error' in info ? (
        <p className="text-sm text-rose-600 dark:text-rose-400">{info.error}</p>
      ) : info ? (
        <div className="space-y-5">
          <div className="p-6 rounded-xl bg-slate-900 dark:bg-blue-600 text-white">
            <div className="text-xs text-slate-300 dark:text-blue-100 mb-1">Exact Age</div>
            <div className="font-mono text-2xl sm:text-4xl font-bold tabular-nums">
              {info.years} years, {info.months} months, {info.days} days
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
              <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Total Days Lived</div>
              <div className="font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                {info.totalDays.toLocaleString()}
              </div>
            </div>
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
              <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Total Weeks Lived</div>
              <div className="font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                {info.totalWeeks.toLocaleString()}
              </div>
            </div>
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
              <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Next Birthday</div>
              <div className="font-mono text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                {info.daysUntilNext === 0 ? 'Today!' : `In ${info.daysUntilNext} days`}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">{info.nextBdayLabel}</div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
