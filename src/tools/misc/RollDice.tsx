import { useState } from 'react';
import { Dices } from 'lucide-react';
import { cryptoRandomInt } from '../../utils/browser';

const DIE_TYPES = [4, 6, 8, 10, 12, 20];

interface RollRecord {
  label: string;
  values: number[];
  sum: number;
}

export default function RollDice() {
  const [sides, setSides] = useState(6);
  const [count, setCount] = useState(2);
  const [values, setValues] = useState<number[]>([4, 2]);
  const [rolling, setRolling] = useState(false);
  const [history, setHistory] = useState<RollRecord[]>([]);

  const roll = () => {
    if (rolling) return;
    setRolling(true);
    setTimeout(() => {
      const next = Array.from({ length: count }, () => cryptoRandomInt(sides) + 1);
      const sum = next.reduce((a, b) => a + b, 0);
      setValues(next);
      setHistory((prev) => [{ label: `${count}×D${sides}`, values: next, sum }, ...prev].slice(0, 12));
      setRolling(false);
    }, 450);
  };

  const total = values.reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-4">
        <div className="space-y-1.5">
          <span className="block text-sm font-medium text-slate-700 dark:text-slate-300">Die Type</span>
          <div className="flex flex-wrap gap-1.5">
            {DIE_TYPES.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setSides(d)}
                className={`px-3.5 py-2 text-sm font-mono font-semibold rounded-lg border cursor-pointer transition-colors ${
                  sides === d
                    ? 'bg-slate-900 dark:bg-blue-600 text-white border-transparent'
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                D{d}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5 w-32">
          <label htmlFor="dice-count" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Quantity
          </label>
          <input
            id="dice-count"
            type="number"
            min={1}
            max={12}
            value={count}
            onChange={(e) => setCount(Math.min(12, Math.max(1, Number(e.target.value) || 1)))}
            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm tabular-nums"
          />
        </div>

        <button
          type="button"
          onClick={roll}
          disabled={rolling}
          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-semibold hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-60 cursor-pointer"
        >
          <Dices className="w-4 h-4" />
          {rolling ? 'Rolling...' : `Roll ${count}×D${sides}`}
        </button>
      </div>

      <div className="p-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-6">
        <div className="flex flex-wrap justify-center gap-4">
          {values.map((val, idx) => (
            <div
              key={idx}
              className={`w-20 h-20 rounded-xl border-2 border-slate-900 dark:border-blue-500 bg-white dark:bg-slate-900 shadow-sm flex flex-col items-center justify-center ${
                rolling ? 'animate-dice-shake' : ''
              }`}
            >
              <span className="font-mono text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
                {val}
              </span>
              <span className="text-[10px] font-mono text-slate-400">D{sides}</span>
            </div>
          ))}
        </div>

        <div className="text-center border-t border-slate-200 dark:border-slate-800 pt-4">
          <span className="text-xs text-slate-500 dark:text-slate-400 mr-2">Total Sum</span>
          <span className="font-mono text-3xl font-bold text-slate-900 dark:text-white tabular-nums">{total}</span>
        </div>
      </div>

      {history.length > 0 && (
        <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
          <table className="w-full text-sm font-mono tabular-nums">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-500 font-sans">
              <tr>
                <th className="px-4 py-2 text-left font-medium">Roll</th>
                <th className="px-4 py-2 text-left font-medium">Values</th>
                <th className="px-4 py-2 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {history.map((h, i) => (
                <tr key={i}>
                  <td className="px-4 py-2 text-slate-600 dark:text-slate-400">{h.label}</td>
                  <td className="px-4 py-2 text-slate-800 dark:text-slate-200">{h.values.join(', ')}</td>
                  <td className="px-4 py-2 text-right font-semibold text-slate-900 dark:text-white">{h.sum}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
