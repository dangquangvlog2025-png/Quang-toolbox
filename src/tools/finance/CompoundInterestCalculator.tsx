import { useState, useMemo } from 'react';

interface YearPoint {
  year: number;
  principal: number;
  interest: number;
  balance: number;
}

const fmtCurrency = (val: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 }).format(val);

export default function CompoundInterestCalculator() {
  const [principal, setPrincipal] = useState(10000);
  const [annualRate, setAnnualRate] = useState(8);
  const [years, setYears] = useState(15);
  const [compoundFreq, setCompoundFreq] = useState(12); // per year
  const [monthlyContribution, setMonthlyContribution] = useState(300);

  const result = useMemo(() => {
    const P = Math.max(0, Number(principal) || 0);
    const r = Math.max(0, Number(annualRate) || 0) / 100;
    const t = Math.min(80, Math.max(1, Math.round(Number(years) || 1)));
    const n = compoundFreq;
    const c = Math.max(0, Number(monthlyContribution) || 0);

    const points: YearPoint[] = [{ year: 0, principal: P, interest: 0, balance: P }];
    let balance = P;
    let totalContributed = P;

    for (let y = 1; y <= t; y++) {
      // Simulate monthly steps with effective compounding
      const periods = 12;
      const effMonthlyRate = Math.pow(1 + r / n, n / 12) - 1;
      for (let m = 1; m <= periods; m++) {
        balance = balance * (1 + effMonthlyRate) + c;
        totalContributed += c;
      }
      points.push({
        year: y,
        principal: totalContributed,
        interest: Math.max(0, balance - totalContributed),
        balance,
      });
    }

    const final = points[points.length - 1];
    return {
      finalBalance: final.balance,
      totalPrincipal: final.principal,
      totalInterest: final.interest,
      points,
    };
  }, [principal, annualRate, years, compoundFreq, monthlyContribution]);

  const maxBal = Math.max(1, result.finalBalance);
  const barStep = result.points.length > 25 ? Math.ceil(result.points.length / 25) : 1;
  const visibleBars = result.points.filter((p, idx) => p.year === 0 || idx % barStep === 0 || p.year === years);

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="ci-principal" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Initial Principal ($)
          </label>
          <input
            id="ci-principal"
            type="number"
            min={0}
            value={principal}
            onChange={(e) => setPrincipal(Number(e.target.value))}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono text-sm tabular-nums"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="ci-rate" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Annual Rate (%)
          </label>
          <input
            id="ci-rate"
            type="number"
            min={0}
            step={0.1}
            value={annualRate}
            onChange={(e) => setAnnualRate(Number(e.target.value))}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono text-sm tabular-nums"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="ci-years" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Years
          </label>
          <input
            id="ci-years"
            type="number"
            min={1}
            max={80}
            value={years}
            onChange={(e) => setYears(Math.min(80, Math.max(1, Number(e.target.value) || 1)))}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono text-sm tabular-nums"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="ci-freq" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Compounding
          </label>
          <select
            id="ci-freq"
            value={compoundFreq}
            onChange={(e) => setCompoundFreq(Number(e.target.value))}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm"
          >
            <option value={365}>Daily (365/yr)</option>
            <option value={12}>Monthly (12/yr)</option>
            <option value={4}>Quarterly (4/yr)</option>
            <option value={2}>Semi-Annually (2/yr)</option>
            <option value={1}>Annually (1/yr)</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="ci-contrib" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Monthly Deposit ($)
          </label>
          <input
            id="ci-contrib"
            type="number"
            min={0}
            value={monthlyContribution}
            onChange={(e) => setMonthlyContribution(Number(e.target.value))}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono text-sm tabular-nums"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-5 rounded-xl bg-slate-900 dark:bg-blue-600 text-white">
          <div className="text-xs text-slate-300 dark:text-blue-100 mb-1">Future Value</div>
          <div className="font-mono text-2xl sm:text-3xl font-bold tabular-nums">{fmtCurrency(result.finalBalance)}</div>
        </div>
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
          <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Total Principal Contributed</div>
          <div className="font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {fmtCurrency(result.totalPrincipal)}
          </div>
        </div>
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
          <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Total Compound Interest</div>
          <div className="font-mono text-2xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
            {fmtCurrency(result.totalInterest)}
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <h3 className="font-semibold text-slate-900 dark:text-white">Growth over time</h3>
          <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-slate-700 dark:bg-slate-500 inline-block" /> Principal
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-emerald-600 dark:bg-emerald-500 inline-block" /> Interest
            </span>
          </div>
        </div>
        <div className="h-64 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50 flex items-end gap-1 sm:gap-2 overflow-x-auto">
          {visibleBars.map((pt) => {
            const pHeight = (pt.principal / maxBal) * 100;
            const iHeight = (pt.interest / maxBal) * 100;
            return (
              <div
                key={pt.year}
                className="flex-1 min-w-[20px] h-full flex flex-col justify-end items-center group"
                title={`Year ${pt.year}: ${fmtCurrency(pt.balance)} (Principal: ${fmtCurrency(pt.principal)}, Interest: ${fmtCurrency(pt.interest)})`}
              >
                <div className="w-full max-w-[32px] h-[88%] flex flex-col justify-end rounded-t overflow-hidden">
                  <div
                    className="w-full bg-emerald-600 dark:bg-emerald-500 transition-all"
                    style={{ height: `${iHeight}%` }}
                  />
                  <div
                    className="w-full bg-slate-700 dark:bg-slate-500 transition-all"
                    style={{ height: `${pHeight}%` }}
                  />
                </div>
                <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                  Y{pt.year}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg max-h-72 overflow-y-auto">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800 text-xs text-slate-600 dark:text-slate-300">
            <tr>
              <th className="px-4 py-2.5 text-left font-medium">Year</th>
              <th className="px-4 py-2.5 text-right font-medium">Principal</th>
              <th className="px-4 py-2.5 text-right font-medium">Interest Earned</th>
              <th className="px-4 py-2.5 text-right font-medium">Ending Balance</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
            {result.points.map((pt) => (
              <tr key={pt.year}>
                <td className="px-4 py-2 text-slate-700 dark:text-slate-300">Year {pt.year}</td>
                <td className="px-4 py-2 text-right text-slate-600 dark:text-slate-400">{fmtCurrency(pt.principal)}</td>
                <td className="px-4 py-2 text-right text-emerald-700 dark:text-emerald-400">{fmtCurrency(pt.interest)}</td>
                <td className="px-4 py-2 text-right font-semibold text-slate-900 dark:text-white">{fmtCurrency(pt.balance)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
