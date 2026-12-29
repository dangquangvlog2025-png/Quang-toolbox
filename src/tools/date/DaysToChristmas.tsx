import { useState, useEffect } from 'react';

function getNextChristmas(now: Date): Date {
  const year = now.getFullYear();
  const target = new Date(year, 11, 25, 0, 0, 0, 0);
  if (now >= target) {
    // Roll over to next year once Dec 25 starts if past end of Christmas day, or show Christmas message on Dec 25
    const endOfDay = new Date(year, 11, 26, 0, 0, 0, 0);
    if (now >= endOfDay) {
      return new Date(year + 1, 11, 25, 0, 0, 0, 0);
    }
  }
  return target;
}

export default function DaysToChristmas() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const target = getNextChristmas(now);
  const diffMs = target.getTime() - now.getTime();
  const isToday = diffMs <= 0;

  const days = Math.max(0, Math.floor(diffMs / 86400000));
  const hours = Math.max(0, Math.floor((diffMs % 86400000) / 3600000));
  const minutes = Math.max(0, Math.floor((diffMs % 3600000) / 60000));
  const seconds = Math.max(0, Math.floor((diffMs % 60000) / 1000));

  return (
    <div className="space-y-6 text-center py-4">
      <div className="space-y-1">
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
          {isToday
            ? `Merry Christmas ${now.getFullYear()}!`
            : `Countdown to Christmas Day · December 25, ${target.getFullYear()}`}
        </p>
        <p className="text-xs text-slate-400 dark:text-slate-500">
          {target.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-2xl mx-auto">
        {[
          { label: 'Days', value: String(days) },
          { label: 'Hours', value: String(hours).padStart(2, '0') },
          { label: 'Minutes', value: String(minutes).padStart(2, '0') },
          { label: 'Seconds', value: String(seconds).padStart(2, '0') },
        ].map((box) => (
          <div
            key={box.label}
            className="p-6 rounded-xl bg-slate-900 dark:bg-blue-600 text-white"
          >
            <div className="font-mono text-4xl sm:text-5xl font-bold tabular-nums">{box.value}</div>
            <div className="text-xs text-slate-300 dark:text-blue-100 mt-1.5">{box.label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
