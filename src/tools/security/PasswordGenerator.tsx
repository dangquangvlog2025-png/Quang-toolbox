import { useState, useCallback, useEffect } from 'react';
import { RefreshCw, ShieldCheck } from 'lucide-react';
import { CopyButton } from '../../components/ui/CopyButton';
import { cryptoRandomInt } from '../../utils/browser';

const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const LOWER = 'abcdefghijklmnopqrstuvwxyz';
const NUMS = '0123456789';
const SYMS = '!@#$%^&*()_+-=[]{}|;:,.<>?';
const AMBIGUOUS = /[O0Il1]/g;

export default function PasswordGenerator() {
  const [length, setLength] = useState(16);
  const [useUpper, setUseUpper] = useState(true);
  const [useLower, setUseLower] = useState(true);
  const [useNumbers, setUseNumbers] = useState(true);
  const [useSymbols, setUseSymbols] = useState(true);
  const [excludeAmbiguous, setExcludeAmbiguous] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const generate = useCallback(() => {
    let upper = useUpper ? UPPER : '';
    let lower = useLower ? LOWER : '';
    let nums = useNumbers ? NUMS : '';
    let syms = useSymbols ? SYMS : '';

    if (excludeAmbiguous) {
      upper = upper.replace(AMBIGUOUS, '');
      lower = lower.replace(AMBIGUOUS, '');
      nums = nums.replace(AMBIGUOUS, '');
    }

    const pool = upper + lower + nums + syms;
    if (!pool) {
      setError('Select at least one character type to generate a password.');
      setPassword('');
      return;
    }

    setError('');
    const guaranteed: string[] = [];
    if (upper) guaranteed.push(upper[cryptoRandomInt(upper.length)]);
    if (lower) guaranteed.push(lower[cryptoRandomInt(lower.length)]);
    if (nums) guaranteed.push(nums[cryptoRandomInt(nums.length)]);
    if (syms) guaranteed.push(syms[cryptoRandomInt(syms.length)]);

    const chars: string[] = [];
    for (let i = 0; i < Math.max(length, guaranteed.length); i++) {
      chars.push(pool[cryptoRandomInt(pool.length)]);
    }
    guaranteed.forEach((ch, idx) => {
      chars[idx] = ch;
    });
    // Fisher-Yates shuffle
    for (let i = chars.length - 1; i > 0; i--) {
      const j = cryptoRandomInt(i + 1);
      [chars[i], chars[j]] = [chars[j], chars[i]];
    }
    setPassword(chars.slice(0, length).join(''));
  }, [length, useUpper, useLower, useNumbers, useSymbols, excludeAmbiguous]);

  useEffect(() => {
    generate();
  }, [generate]);

  const poolSize =
    (useUpper ? (excludeAmbiguous ? 24 : 26) : 0) +
    (useLower ? (excludeAmbiguous ? 25 : 26) : 0) +
    (useNumbers ? (excludeAmbiguous ? 8 : 10) : 0) +
    (useSymbols ? SYMS.length : 0);
  const entropy = poolSize > 0 ? Math.round(length * Math.log2(poolSize)) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
        <div className="flex-1 min-w-0 px-4 py-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 font-mono text-base sm:text-lg text-slate-900 dark:text-slate-100 break-all select-all">
          {password || '—'}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={generate}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-3 text-sm font-medium rounded-lg bg-slate-900 dark:bg-blue-600 text-white hover:bg-slate-800 dark:hover:bg-blue-500 transition-colors cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="w-4 h-4" />
            Generate
          </button>
          <CopyButton text={password} className="py-3" />
        </div>
      </div>

      {error && (
        <p className="text-sm text-rose-600 dark:text-rose-400" role="alert">
          {error}
        </p>
      )}

      {password && (() => {
        const meta =
          entropy < 40
            ? { label: 'Weak', pct: 25, bar: 'bg-rose-500', text: 'text-rose-600 dark:text-rose-400' }
            : entropy < 60
              ? { label: 'Fair', pct: 50, bar: 'bg-amber-500', text: 'text-amber-600 dark:text-amber-400' }
              : entropy < 80
                ? { label: 'Good', pct: 72, bar: 'bg-blue-500', text: 'text-blue-600 dark:text-blue-400' }
                : entropy < 105
                  ? { label: 'Strong', pct: 88, bar: 'bg-emerald-500', text: 'text-emerald-600 dark:text-emerald-400' }
                  : { label: 'Very Strong', pct: 100, bar: 'bg-emerald-600', text: 'text-emerald-700 dark:text-emerald-400' };
        return (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-slate-400">Password strength</span>
              <span className={`font-semibold ${meta.text}`}>{meta.label} ({entropy} bits)</span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div className={`h-full transition-all duration-300 ${meta.bar}`} style={{ width: `${meta.pct}%` }} />
            </div>
          </div>
        );
      })()}

      <div className="space-y-3">
        <div className="flex items-center justify-between text-sm">
          <label htmlFor="pw-length" className="font-medium text-slate-700 dark:text-slate-300">
            Password length
          </label>
          <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
            {length} characters
          </span>
        </div>
        <input
          id="pw-length"
          type="range"
          min={6}
          max={64}
          value={length}
          onChange={(e) => setLength(Number(e.target.value))}
          className="w-full accent-slate-900 dark:accent-blue-500 cursor-pointer"
        />
        <div className="flex justify-between text-xs text-slate-400 font-mono tabular-nums">
          <span>6</span>
          <span>16</span>
          <span>32</span>
          <span>64</span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
        {[
          { label: 'Uppercase (A–Z)', checked: useUpper, onChange: setUseUpper },
          { label: 'Lowercase (a–z)', checked: useLower, onChange: setUseLower },
          { label: 'Numbers (0–9)', checked: useNumbers, onChange: setUseNumbers },
          { label: 'Symbols (!@#$%...)', checked: useSymbols, onChange: setUseSymbols },
          { label: 'Exclude ambiguous (0, O, 1, l, I)', checked: excludeAmbiguous, onChange: setExcludeAmbiguous },
        ].map((opt) => (
          <label
            key={opt.label}
            className="flex items-center gap-3 px-4 py-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 cursor-pointer hover:border-slate-300 dark:hover:border-slate-600 transition-colors"
          >
            <input
              type="checkbox"
              checked={opt.checked}
              onChange={(e) => opt.onChange(e.target.checked)}
              className="w-4 h-4 accent-slate-900 dark:accent-blue-500 rounded cursor-pointer"
            />
            <span className="text-sm text-slate-700 dark:text-slate-200">{opt.label}</span>
          </label>
        ))}
      </div>

      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
        <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
        <span>
          Generated locally using Web Crypto randomness · Estimated entropy:{' '}
          <strong className="font-mono text-slate-800 dark:text-slate-200 tabular-nums">{entropy} bits</strong>
        </span>
      </div>
    </div>
  );
}
