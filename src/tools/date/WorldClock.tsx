import { useState, useEffect } from 'react';
import { Plus, Trash2 } from 'lucide-react';

interface ClockZone {
  city: string;
  tz: string;
}

const ALL_ZONES: ClockZone[] = [
  { city: 'Ho Chi Minh City', tz: 'Asia/Ho_Chi_Minh' },
  { city: 'New York', tz: 'America/New_York' },
  { city: 'London', tz: 'Europe/London' },
  { city: 'Tokyo', tz: 'Asia/Tokyo' },
  { city: 'Singapore', tz: 'Asia/Singapore' },
  { city: 'San Francisco', tz: 'America/Los_Angeles' },
  { city: 'Chicago', tz: 'America/Chicago' },
  { city: 'Toronto', tz: 'America/Toronto' },
  { city: 'Paris', tz: 'Europe/Paris' },
  { city: 'Berlin', tz: 'Europe/Berlin' },
  { city: 'Dubai', tz: 'Asia/Dubai' },
  { city: 'Seoul', tz: 'Asia/Seoul' },
  { city: 'Sydney', tz: 'Australia/Sydney' },
  { city: 'Auckland', tz: 'Pacific/Auckland' },
  { city: 'UTC', tz: 'UTC' },
];

const DEFAULT_SELECTED = ['Asia/Ho_Chi_Minh', 'UTC', 'America/New_York', 'Europe/London', 'Asia/Tokyo', 'Australia/Sydney'];

export default function WorldClock() {
  const [now, setNow] = useState(() => new Date());
  const [selected, setSelected] = useState<string[]>(DEFAULT_SELECTED);
  const [hour24, setHour24] = useState(true);
  const [toAdd, setToAdd] = useState('America/Los_Angeles');

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const addZone = () => {
    if (!selected.includes(toAdd)) {
      setSelected((prev) => [...prev, toAdd]);
    }
  };

  const removeZone = (tz: string) => {
    setSelected((prev) => prev.filter((item) => item !== tz));
  };

  const availableToAdd = ALL_ZONES.filter((z) => !selected.includes(z.tz));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <select
            aria-label="Add timezone"
            value={toAdd}
            onChange={(e) => setToAdd(e.target.value)}
            className="px-3.5 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          >
            {(availableToAdd.length > 0 ? availableToAdd : ALL_ZONES).map((z) => (
              <option key={z.tz} value={z.tz}>
                {z.city} ({z.tz})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={addZone}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 dark:bg-blue-600 text-white hover:bg-slate-800 dark:hover:bg-blue-500 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" /> Add Clock
          </button>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setHour24(true)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
              hour24 ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            24-Hour
          </button>
          <button
            type="button"
            onClick={() => setHour24(false)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
              !hour24 ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            12-Hour
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {selected.map((tz) => {
          const meta = ALL_ZONES.find((z) => z.tz === tz) || { city: tz, tz };
          const timeStr = new Intl.DateTimeFormat('en-US', {
            timeZone: tz,
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: !hour24,
          }).format(now);
          const dateStr = new Intl.DateTimeFormat('en-US', {
            timeZone: tz,
            weekday: 'short',
            year: 'numeric',
            month: 'short',
            day: 'numeric',
          }).format(now);

          return (
            <div
              key={tz}
              className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-display font-semibold text-slate-900 dark:text-white">{meta.city}</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">{tz}</p>
                </div>
                {selected.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeZone(tz)}
                    aria-label={`Remove ${meta.city}`}
                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded-md cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
              <div>
                <div className="font-mono text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tabular-nums tracking-tight">
                  {timeStr}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">{dateStr}</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
