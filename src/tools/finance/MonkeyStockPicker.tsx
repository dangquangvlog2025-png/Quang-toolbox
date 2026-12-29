import { useState } from 'react';
import { Shuffle } from 'lucide-react';
import { CopyButton } from '../../components/ui/CopyButton';
import { cryptoRandomInt } from '../../utils/browser';

const DEFAULT_UNIVERSE = 'AAPL\nMSFT\nNVDA\nAMZN\nGOOGL\nMETA\nTSLA\nJPM\nV\nWMT\nJNJ\nPG\nMA\nUNH\nHD';

export default function MonkeyStockPicker() {
  const [text, setText] = useState(DEFAULT_UNIVERSE);
  const [count, setCount] = useState(3);
  const [picks, setPicks] = useState<string[]>([]);

  const tickers = Array.from(
    new Set(
      text
        .split(/[\n,]+/)
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean)
    )
  );

  const runDraw = () => {
    if (tickers.length === 0) {
      setPicks([]);
      return;
    }
    const pool = [...tickers];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = cryptoRandomInt(i + 1);
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    setPicks(pool.slice(0, Math.min(count, pool.length)));
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-3">
          <label htmlFor="monkey-list" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Candidate stock symbols ({tickers.length} unique)
          </label>
          <textarea
            id="monkey-list"
            rows={8}
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="w-full p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono text-sm uppercase"
          />
          <div className="flex items-end gap-3">
            <div className="w-32 space-y-1">
              <label htmlFor="monkey-count" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Picks count
              </label>
              <input
                id="monkey-count"
                type="number"
                min={1}
                max={Math.max(1, tickers.length)}
                value={count}
                onChange={(e) => setCount(Math.max(1, Number(e.target.value) || 1))}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono text-sm tabular-nums"
              />
            </div>
            <button
              type="button"
              onClick={runDraw}
              disabled={tickers.length === 0}
              className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-semibold hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-50 cursor-pointer"
            >
              <Shuffle className="w-4 h-4" />
              Run Monkey Pick
            </button>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Selected basket</span>
            <CopyButton text={picks.join(', ')} label="Copy List" />
          </div>
          <div className="min-h-[240px] p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex flex-col justify-center">
            {picks.length === 0 ? (
              <p className="text-sm text-slate-400 text-center">Click Run Monkey Pick to randomly draft tickers.</p>
            ) : (
              <ul className="divide-y divide-slate-200 dark:divide-slate-800">
                {picks.map((sym, i) => (
                  <li key={sym} className="py-2.5 flex items-center justify-between font-mono">
                    <span className="text-xs text-slate-400 tabular-nums">#{i + 1}</span>
                    <span className="text-xl font-bold text-slate-900 dark:text-white">{sym}</span>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {(100 / picks.length).toFixed(1)}% weight
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      <p className="text-xs text-slate-500 dark:text-slate-400">
        Disclaimer: Inspired by the classic blindfolded dartboard thought experiment. This tool generates random picks only and does not offer investment recommendations.
      </p>
    </div>
  );
}
