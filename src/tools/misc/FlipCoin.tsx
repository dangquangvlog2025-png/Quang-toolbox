import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { cryptoRandomInt } from '../../utils/browser';

type Side = 'Heads' | 'Tails';

export default function FlipCoin() {
  const [result, setResult] = useState<Side>('Heads');
  const [flipping, setFlipping] = useState(false);
  const [history, setHistory] = useState<Side[]>([]);

  const flip = () => {
    if (flipping) return;
    setFlipping(true);
    const next: Side = cryptoRandomInt(2) === 0 ? 'Heads' : 'Tails';
    setTimeout(() => {
      setResult(next);
      setHistory((prev) => [next, ...prev].slice(0, 50));
      setFlipping(false);
    }, 750);
  };

  const headsCount = history.filter((h) => h === 'Heads').length;
  const tailsCount = history.filter((h) => h === 'Tails').length;
  const total = history.length;

  return (
    <div className="space-y-8">
      <div className="flex flex-col items-center justify-center py-6 gap-6">
        <div
          className={`w-40 h-40 rounded-full flex items-center justify-center border-4 shadow-md font-display text-2xl font-extrabold select-none ${
            result === 'Heads'
              ? 'bg-slate-900 dark:bg-blue-600 border-amber-400 text-white'
              : 'bg-slate-100 dark:bg-slate-800 border-slate-400 dark:border-slate-500 text-slate-900 dark:text-white'
          } ${flipping ? 'animate-coin-spin' : ''}`}
        >
          {flipping ? '...' : result.toUpperCase()}
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={flip}
            disabled={flipping}
            className="px-8 py-3 rounded-lg bg-slate-900 dark:bg-blue-600 text-white font-semibold text-sm hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-60 cursor-pointer"
          >
            {flipping ? 'Flipping...' : 'Flip Coin'}
          </button>
          {total > 0 && (
            <button
              type="button"
              onClick={() => setHistory([])}
              className="inline-flex items-center gap-1.5 px-4 py-3 rounded-lg border border-slate-200 dark:border-slate-700 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" /> Reset Stats
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-center">
          <div className="text-xs text-slate-500 mb-1">Total Flips</div>
          <div className="font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">{total}</div>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-center">
          <div className="text-xs text-slate-500 mb-1">Heads</div>
          <div className="font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {headsCount}{' '}
            <span className="text-sm font-normal text-slate-500">
              ({total ? ((headsCount / total) * 100).toFixed(1) : '0.0'}%)
            </span>
          </div>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-center">
          <div className="text-xs text-slate-500 mb-1">Tails</div>
          <div className="font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {tailsCount}{' '}
            <span className="text-sm font-normal text-slate-500">
              ({total ? ((tailsCount / total) * 100).toFixed(1) : '0.0'}%)
            </span>
          </div>
        </div>
      </div>

      {history.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-slate-600 dark:text-slate-400">Recent Tosses</h3>
          <div className="flex flex-wrap gap-2 text-xs font-mono">
            {history.map((h, i) => (
              <span
                key={i}
                className={`px-2.5 py-1 rounded border ${
                  h === 'Heads'
                    ? 'bg-slate-900 dark:bg-blue-600 text-white border-transparent'
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                }`}
              >
                {h === 'Heads' ? 'H' : 'T'}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
