import { useState, useMemo } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { CopyButton } from '../../components/ui/CopyButton';

export interface UnitSpec {
  id: string;
  label: string;
  symbol: string;
  group?: string;
  toBase: (val: number) => number;
  fromBase: (base: number) => number;
}

interface UnitConverterBaseProps {
  units: UnitSpec[];
  defaultFrom: string;
  defaultTo: string;
  defaultValue?: string;
  warningCheck?: (fromId: string, val: number) => string | null;
}

function formatSmart(n: number): string {
  if (!Number.isFinite(n)) return '—';
  if (n === 0) return '0';
  const abs = Math.abs(n);
  if (abs >= 1e12 || abs < 1e-6) return n.toExponential(6).replace(/\.?0+e/, 'e');
  return Number(n.toPrecision(10)).toString();
}

export function UnitConverterBase({
  units,
  defaultFrom,
  defaultTo,
  defaultValue = '1',
  warningCheck,
}: UnitConverterBaseProps) {
  const [raw, setRaw] = useState(defaultValue);
  const [fromId, setFromId] = useState(defaultFrom);
  const [toId, setToId] = useState(defaultTo);

  const fromUnit = units.find((u) => u.id === fromId) || units[0];
  const toUnit = units.find((u) => u.id === toId) || units[1];

  const { numeric, valid, result, warning, table } = useMemo(() => {
    const num = Number(raw);
    const isValid = raw.trim() !== '' && Number.isFinite(num);
    if (!isValid) {
      return { numeric: NaN, valid: false, result: '', warning: null, table: [] as { unit: UnitSpec; formatted: string }[] };
    }
    const warn = warningCheck ? warningCheck(fromUnit.id, num) : null;
    const base = fromUnit.toBase(num);
    const targetVal = toUnit.fromBase(base);
    return {
      numeric: num,
      valid: true,
      result: formatSmart(targetVal),
      warning: warn,
      table: units.map((u) => ({
        unit: u,
        formatted: formatSmart(u.fromBase(base)),
      })),
    };
  }, [raw, fromUnit, toUnit, units, warningCheck]);

  const swap = () => {
    setFromId(toId);
    setToId(fromId);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-11 gap-3 items-end">
        <div className="md:col-span-5 space-y-1.5">
          <label htmlFor="uc-val" className="block text-sm font-medium text-slate-700 dark:text-slate-300">From</label>
          <div className="flex gap-2">
            <input
              id="uc-val"
              type="number"
              step="any"
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
              className="w-1/2 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-base tabular-nums"
            />
            <select
              aria-label="Source unit"
              value={fromId}
              onChange={(e) => setFromId(e.target.value)}
              className="w-1/2 px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            >
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.label} ({u.symbol})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="md:col-span-1 flex justify-center">
          <button
            type="button"
            onClick={swap}
            aria-label="Swap units"
            title="Swap units"
            className="w-10 h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 inline-flex items-center justify-center cursor-pointer"
          >
            <ArrowLeftRight className="w-4 h-4" />
          </button>
        </div>

        <div className="md:col-span-5 space-y-1.5">
          <label htmlFor="uc-out" className="block text-sm font-medium text-slate-700 dark:text-slate-300">To</label>
          <div className="flex gap-2">
            <input
              id="uc-out"
              readOnly
              value={valid ? result : ''}
              className="w-1/2 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 font-mono text-base font-semibold text-slate-900 dark:text-white tabular-nums"
            />
            <select
              aria-label="Target unit"
              value={toId}
              onChange={(e) => setToId(e.target.value)}
              className="w-1/2 px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            >
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.label} ({u.symbol})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {warning && (
        <p className="text-sm text-amber-700 dark:text-amber-400" role="alert">
          {warning}
        </p>
      )}

      <div className="p-5 rounded-xl bg-slate-900 dark:bg-blue-600 text-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="font-mono text-lg sm:text-2xl font-bold tabular-nums break-all">
          {valid ? `${numeric} ${fromUnit.symbol} = ${result} ${toUnit.symbol}` : 'Enter a valid number'}
        </div>
        <CopyButton
          text={valid ? `${result} ${toUnit.symbol}` : ''}
          label="Copy Result"
          className="!bg-white/15 !text-white !border-white/25 hover:!bg-white/25"
        />
      </div>

      {valid && (
        <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-2.5 text-left font-medium">Unit</th>
                <th className="px-4 py-2.5 text-left font-medium hidden sm:table-cell">System</th>
                <th className="px-4 py-2.5 text-right font-medium">Equivalent Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {table.map(({ unit, formatted }) => (
                <tr
                  key={unit.id}
                  className={unit.id === toId ? 'bg-blue-50/70 dark:bg-blue-950/30 font-semibold' : ''}
                >
                  <td className="px-4 py-2.5 text-slate-800 dark:text-slate-200">
                    {unit.label} <span className="text-slate-400 font-mono text-xs">({unit.symbol})</span>
                  </td>
                  <td className="px-4 py-2.5 text-xs text-slate-500 dark:text-slate-400 hidden sm:table-cell">
                    {unit.group || 'Standard'}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-900 dark:text-white">
                    {formatted} {unit.symbol}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
