import { useState, useEffect } from 'react';
import { Shuffle, Trash2 } from 'lucide-react';
import { cryptoRandomInt } from '../../utils/browser';

const DEFAULT_TICKERS = 'AAPL\nMSFT\nNVDA\nAMZN\nGOOGL\nMETA\nTSLA\nBRK.B';
const HISTORY_KEY = 'qt-stock-history';

interface PickRecord {
  ticker: string;
  at: string;
}

export default function RandomStockPicker() {
  const [listText, setListText] = useState(DEFAULT_TICKERS);
  const [spinning, setSpinning] = useState(false);
  const [selected, setSelected] = useState<string>('');
  const [history, setHistory] = useState<PickRecord[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
    } catch {
      // ignore
    }
  }, [history]);

  const tickers = listText
    .split(/[\n,]+/)
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);

  const pickRandom = () => {
    if (tickers.length === 0 || spinning) return;
    setSpinning(true);
    let ticks = 0;
    const interval = setInterval(() => {
      setSelected(tickers[cryptoRandomInt(tickers.length)]);
      ticks++;
      if (ticks >= 12) {
        clearInterval(interval);
        const winner = tickers[cryptoRandomInt(tickers.length)];
        setSelected(winner);
        setHistory((prev) => [{ ticker: winner, at: new Date().toLocaleTimeString() }, ...prev].slice(0, 15));
        setSpinning(false);
      }
    }, 60);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-2">
          <label htmlFor="stock-list" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Stock tickers ({tickers.length} loaded)
          </label>
          <textarea
            id="stock-list"
            rows={8}
            value={listText}
            onChange={(e) => setListText(e.target.value)}
            placeholder="AAPL, MSFT, GOOGL..."
            className="w-full p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono text-sm uppercase"
          />
          <button
            type="button"
            onClick={pickRandom}
            disabled={tickers.length === 0 || spinning}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-semibold hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-50 cursor-pointer"
          >
            <Shuffle className="w-4 h-4" />
            {spinning ? 'Selecting...' : 'Pick Random Stock'}
          </button>
        </div>

        <div className="flex flex-col gap-4">
          <div className="flex-1 flex flex-col items-center justify-center p-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-center">
            <span className="text-xs text-slate-500 dark:text-slate-400 mb-2">Selected Ticker</span>
            <div className={`font-mono text-4xl sm:text-5xl font-bold tracking-tight transition-transform ${spinning ? 'scale-105 text-blue-600 dark:text-blue-400' : 'text-slate-900 dark:text-white'}`}>
              {selected || '—'}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">Pick History</span>
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={() => setHistory([])}
                  className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-rose-600 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Clear
                </button>
              )}
            </div>
            <div className="max-h-36 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-100 dark:divide-slate-800 text-xs font-mono">
              {history.length === 0 ? (
                <div className="p-3 text-slate-400 font-sans">No picks yet.</div>
              ) : (
                history.map((h, i) => (
                  <div key={`${h.ticker}-${i}`} className="px-3 py-2 flex justify-between">
                    <span className="font-semibold text-slate-900 dark:text-white">{h.ticker}</span>
                    <span className="text-slate-500 tabular-nums">{h.at}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      <p className="text-xs text-slate-500 dark:text-slate-400">
        Disclaimer: This tool performs pure random selection for simulation or entertainment purposes only and does not constitute financial or investment advice.
      </p>
    </div>
  );
}
