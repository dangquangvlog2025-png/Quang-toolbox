import { useState, useEffect } from 'react';
import { Shuffle, Trash2 } from 'lucide-react';
import { cryptoRandomInt } from '../../utils/browser';

const POPULAR_CRYPTO = ['BTC', 'ETH', 'SOL', 'BNB', 'XRP', 'ADA', 'AVAX', 'DOGE', 'DOT', 'LINK', 'MATIC', 'LTC', 'UNI', 'ATOM'];
const HISTORY_KEY = 'qt-crypto-history';

interface CryptoHistory {
  symbol: string;
  at: string;
}

export default function RandomCryptoPicker() {
  const [listText, setListText] = useState(POPULAR_CRYPTO.join('\n'));
  const [selected, setSelected] = useState('');
  const [spinning, setSpinning] = useState(false);
  const [history, setHistory] = useState<CryptoHistory[]>(() => {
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

  const coins = listText
    .split(/[\n,]+/)
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);

  const pick = () => {
    if (coins.length === 0 || spinning) return;
    setSpinning(true);
    let ticks = 0;
    const timer = setInterval(() => {
      setSelected(coins[cryptoRandomInt(coins.length)]);
      ticks++;
      if (ticks >= 10) {
        clearInterval(timer);
        const winner = coins[cryptoRandomInt(coins.length)];
        setSelected(winner);
        setHistory((prev) => [{ symbol: winner, at: new Date().toLocaleTimeString() }, ...prev].slice(0, 15));
        setSpinning(false);
      }
    }, 60);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="crypto-list" className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Cryptocurrency list ({coins.length})
            </label>
            <button
              type="button"
              onClick={() => setListText(POPULAR_CRYPTO.join('\n'))}
              className="text-xs text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
            >
              Restore popular coins
            </button>
          </div>
          <textarea
            id="crypto-list"
            rows={8}
            value={listText}
            onChange={(e) => setListText(e.target.value)}
            className="w-full p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono text-sm uppercase"
          />
          <button
            type="button"
            onClick={pick}
            disabled={coins.length === 0 || spinning}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-semibold hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-50 cursor-pointer"
          >
            <Shuffle className="w-4 h-4" />
            {spinning ? 'Picking...' : 'Pick Random Crypto'}
          </button>
        </div>

        <div className="flex flex-col gap-4">
          <div className="flex-1 flex flex-col items-center justify-center p-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-center">
            <span className="text-xs text-slate-500 dark:text-slate-400 mb-2">Picked Asset</span>
            <div className={`font-mono text-4xl sm:text-5xl font-bold transition-transform ${spinning ? 'scale-105 text-blue-600 dark:text-blue-400' : 'text-slate-900 dark:text-white'}`}>
              {selected || '—'}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">History</span>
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
                <div className="p-3 text-slate-400 font-sans">No picks recorded yet.</div>
              ) : (
                history.map((h, i) => (
                  <div key={`${h.symbol}-${i}`} className="px-3 py-2 flex justify-between">
                    <span className="font-semibold text-slate-900 dark:text-white">{h.symbol}</span>
                    <span className="text-slate-500 tabular-nums">{h.at}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      <p className="text-xs text-slate-500 dark:text-slate-400">
        Disclaimer: Pure random selector for fun and brainstorming. Does not provide financial or cryptocurrency investment advice.
      </p>
    </div>
  );
}
