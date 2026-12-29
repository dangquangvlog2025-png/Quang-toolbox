import { useState, useEffect, useMemo } from 'react';
import { Pause, Play } from 'lucide-react';
import { CopyButton } from '../../components/ui/CopyButton';

export default function UnixTimestampNow() {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [paused, setPaused] = useState(false);
  const [tsInput, setTsInput] = useState(() => String(Math.floor(Date.now() / 1000)));
  const [dateInput, setDateInput] = useState(() => {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  });

  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => setNowMs(Date.now()), 250);
    return () => clearInterval(id);
  }, [paused]);

  const nowSec = Math.floor(nowMs / 1000);

  const parsedTs = useMemo(() => {
    const raw = tsInput.trim();
    if (!raw || !/^-?\d+$/.test(raw)) return { error: 'Enter a valid integer timestamp.' };
    const n = Number(raw);
    const ms = Math.abs(n) > 1e11 ? n : n * 1000;
    const d = new Date(ms);
    if (Number.isNaN(d.getTime())) return { error: 'Timestamp out of valid date range.' };
    return {
      unit: Math.abs(n) > 1e11 ? 'milliseconds' : 'seconds',
      utc: d.toUTCString(),
      iso: d.toISOString(),
      local: d.toLocaleString(),
    };
  }, [tsInput]);

  const parsedDate = useMemo(() => {
    if (!dateInput) return null;
    const d = new Date(dateInput);
    if (Number.isNaN(d.getTime())) return null;
    return { seconds: Math.floor(d.getTime() / 1000), ms: d.getTime() };
  }, [dateInput]);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">Current Unix Epoch</h2>
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
          {paused ? 'Resume' : 'Pause'}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Seconds</div>
            <div className="font-mono text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
              {nowSec}
            </div>
          </div>
          <CopyButton text={String(nowSec)} />
        </div>

        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Milliseconds</div>
            <div className="font-mono text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
              {nowMs}
            </div>
          </div>
          <CopyButton text={String(nowMs)} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-4 border-t border-slate-200 dark:border-slate-800">
        <div className="space-y-3">
          <h3 className="font-semibold text-sm text-slate-900 dark:text-white">Timestamp to Date</h3>
          <input
            type="text"
            inputMode="numeric"
            value={tsInput}
            onChange={(e) => setTsInput(e.target.value)}
            placeholder="e.g. 1735689600"
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono text-sm tabular-nums"
          />
          {'error' in parsedTs ? (
            <p className="text-sm text-rose-600 dark:text-rose-400">{parsedTs.error}</p>
          ) : (
            <dl className="space-y-2 text-sm pt-1">
              <div className="flex justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-2">
                <dt className="text-slate-500">Detected unit</dt>
                <dd className="font-mono text-slate-900 dark:text-white">{parsedTs.unit}</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-2">
                <dt className="text-slate-500">UTC</dt>
                <dd className="font-mono text-slate-900 dark:text-white text-right">{parsedTs.utc}</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-2">
                <dt className="text-slate-500">ISO 8601</dt>
                <dd className="font-mono text-slate-900 dark:text-white text-right">{parsedTs.iso}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Local time</dt>
                <dd className="font-mono text-slate-900 dark:text-white text-right">{parsedTs.local}</dd>
              </div>
            </dl>
          )}
        </div>

        <div className="space-y-3">
          <h3 className="font-semibold text-sm text-slate-900 dark:text-white">Date to Timestamp</h3>
          <input
            type="datetime-local"
            value={dateInput}
            onChange={(e) => setDateInput(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono text-sm"
          />
          {parsedDate && (
            <div className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                <div>
                  <div className="text-xs text-slate-500">Seconds</div>
                  <div className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                    {parsedDate.seconds}
                  </div>
                </div>
                <CopyButton text={String(parsedDate.seconds)} />
              </div>
              <div className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                <div>
                  <div className="text-xs text-slate-500">Milliseconds</div>
                  <div className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                    {parsedDate.ms}
                  </div>
                </div>
                <CopyButton text={String(parsedDate.ms)} />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
