import { useState, useMemo } from 'react';
import { CopyButton } from '../../components/ui/CopyButton';
import {
  convertNumberToWords,
  type NumberWordLang,
  type NumberWordMode,
} from '../../utils/text/numberToWordsEngine';

const QUICK_EXAMPLES = [
  { label: '0', value: '0' },
  { label: '1,250,450', value: '1250450' },
  { label: '0.05 (leading zero)', value: '0.05' },
  { label: '12.50 (trailing zero)', value: '12.50' },
  { label: '-405.09', value: '-405.09' },
  { label: 'Large (21 digits)', value: '123456789012345678901' },
];

export default function NumberToWords() {
  const [input, setInput] = useState('1250450');
  const [lang, setLang] = useState<NumberWordLang>('en');
  const [mode, setMode] = useState<NumberWordMode>('general');

  const result = useMemo(() => convertNumberToWords(input, lang, mode), [input, lang, mode]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-3.5 py-1.5 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                lang === 'en'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLang('vi')}
              className={`px-3.5 py-1.5 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                lang === 'vi'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Vietnamese (Tiếng Việt)
            </button>
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
            {(
              [
                { id: 'general', label: 'Number & Exact Decimal' },
                { id: 'usd', label: 'USD Currency' },
                { id: 'vnd', label: 'VND Currency' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMode(opt.id)}
                className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer ${
                  mode === opt.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <CopyButton text={result.words} label="Copy Words" variant="primary" />
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="ntw-in" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Enter number (up to 36 integer digits, exact decimals supported)
          </label>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {result.integerDigits} int digits · {result.decimalDigits} decimal digits
          </span>
        </div>
        <input
          id="ntw-in"
          type="text"
          inputMode="decimal"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="e.g. 1250450, 0.05, 12.50, or -42.5"
          className="w-full px-4 py-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono text-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600/20"
        />
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>Examples:</span>
          {QUICK_EXAMPLES.map((ex) => (
            <button
              key={ex.value}
              type="button"
              onClick={() => setInput(ex.value)}
              className="underline decoration-slate-300 dark:decoration-slate-600 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              {ex.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <span className="block text-sm font-medium text-slate-700 dark:text-slate-300">Written form</span>
        <div className="p-5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-lg font-medium text-slate-900 dark:text-white min-h-[84px] flex items-center leading-relaxed">
          {result.isValid ? (
            result.words
          ) : (
            <span className="text-slate-500 dark:text-slate-400 text-base font-normal">
              {result.error || 'Enter a valid numeric value above.'}
            </span>
          )}
        </div>
      </div>

      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
        Uses exact string-based integer chunking (no floating-point rounding) and preserves leading and trailing fractional digits in General Number &amp; Exact Decimal mode (for example, <span className="font-mono">0.05</span> reads as &ldquo;Zero point zero five&rdquo; / &ldquo;Không phẩy không năm&rdquo;). USD Currency mode formats cents to two decimal places for check/invoice writing.
      </p>
    </div>
  );
}
