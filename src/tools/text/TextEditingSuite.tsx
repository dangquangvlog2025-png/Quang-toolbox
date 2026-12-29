import { useState, useMemo } from 'react';
import { Shuffle } from 'lucide-react';
import {
  addPrefixSuffixLines,
  repeatText,
  reverseTextGraphemeSafe,
  reverseWords,
  safeFindAndReplace,
  sortTextLines,
  type SortLinesMode,
} from '../../utils/text';
import {
  TextActionBar,
  TextFileUploadButton,
  TextNoticeBanner,
  textAreaClass,
  textInputClass,
  textLabelClass,
} from '../../components/text/TextSharedUi';

// 1. Sort Text Lines
export function SortTextLinesTool() {
  const [input, setInput] = useState('Item 10\nItem 2\nAn\nẢnh\nÁnh\nItem 1\nĐà Nẵng');
  const [mode, setMode] = useState<SortLinesMode>('natural');
  const [locale, setLocale] = useState<'en' | 'vi'>('vi');
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [deduplicate, setDeduplicate] = useState(false);
  const [ignoreEmpty, setIgnoreEmpty] = useState(true);
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const [fileError, setFileError] = useState('');

  const result = useMemo(
    () => {
      void shuffleSeed;
      return sortTextLines(input, { mode, locale, caseSensitive, deduplicate, ignoreEmpty });
    },
    [input, mode, locale, caseSensitive, deduplicate, ignoreEmpty, shuffleSeed]
  );

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
        <div className="space-y-1">
          <label htmlFor="sort-mode" className="text-xs font-medium text-slate-600 dark:text-slate-300">
            Sort order
          </label>
          <select
            id="sort-mode"
            value={mode}
            onChange={(e) => setMode(e.target.value as SortLinesMode)}
            className={textInputClass}
          >
            <option value="alpha-asc">Alphabetical (A → Z)</option>
            <option value="alpha-desc">Alphabetical (Z → A)</option>
            <option value="natural">Natural Number Order (Item 2 &lt; Item 10)</option>
            <option value="numeric-asc">Leading Number (Low → High)</option>
            <option value="numeric-desc">Leading Number (High → Low)</option>
            <option value="length-asc">Line Length (Shortest → Longest)</option>
            <option value="length-desc">Line Length (Longest → Shortest)</option>
            <option value="random">Random Shuffle</option>
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor="sort-locale" className="text-xs font-medium text-slate-600 dark:text-slate-300">
            Collation locale
          </label>
          <select
            id="sort-locale"
            value={locale}
            onChange={(e) => setLocale(e.target.value as 'en' | 'vi')}
            className={textInputClass}
          >
            <option value="vi">Vietnamese (Tiếng Việt)</option>
            <option value="en">English (en)</option>
          </select>
        </div>

        <div className="flex flex-col gap-2">
          <label className="inline-flex items-center gap-2 text-xs sm:text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={caseSensitive}
              onChange={(e) => setCaseSensitive(e.target.checked)}
              className="w-4 h-4 accent-slate-900 dark:accent-blue-500"
            />
            Case-sensitive
          </label>
          <label className="inline-flex items-center gap-2 text-xs sm:text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={deduplicate}
              onChange={(e) => setDeduplicate(e.target.checked)}
              className="w-4 h-4 accent-slate-900 dark:accent-blue-500"
            />
            Remove duplicates
          </label>
        </div>

        <div className="flex flex-col gap-2 items-start">
          <label className="inline-flex items-center gap-2 text-xs sm:text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={ignoreEmpty}
              onChange={(e) => setIgnoreEmpty(e.target.checked)}
              className="w-4 h-4 accent-slate-900 dark:accent-blue-500"
            />
            Ignore empty lines
          </label>
          {mode === 'random' && (
            <button
              type="button"
              onClick={() => setShuffleSeed((s) => s + 1)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-900 dark:bg-blue-600 text-white cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" />
              Reshuffle
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="sort-in" className={textLabelClass}>Input lines</label>
            <TextFileUploadButton onLoaded={(f) => setInput(f.text)} onError={setFileError} />
          </div>
          {fileError && <p className="text-xs text-rose-600 dark:text-rose-400">{fileError}</p>}
          <textarea
            id="sort-in"
            rows={10}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className={textAreaClass}
          />
        </div>
        <div className="space-y-1.5">
          <span className={textLabelClass}>Sorted output</span>
          <textarea readOnly rows={10} value={result.output} aria-label="Sorted output" className={textAreaClass} />
        </div>
      </div>

      <TextActionBar
        copyText={result.output}
        downloadFilename="sorted-lines.txt"
        downloadContent={result.output}
        onReset={() => {
          setInput('');
          setFileError('');
        }}
        statsText={`${result.lineCount} sorted line(s)`}
      />
    </div>
  );
}

// 2. Reverse Text (Grapheme-safe!)
export function ReverseTextTool() {
  const [input, setInput] = useState('Hello 👋 Tiếng Việt 👨‍👩‍👧‍👦');
  const [mode, setMode] = useState<'entire' | 'per-line'>('entire');
  const [fileError, setFileError] = useState('');

  const output = useMemo(() => reverseTextGraphemeSafe(input, mode), [input, mode]);

  return (
    <div className="space-y-5">
      <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
        {(
          [
            { id: 'entire', label: 'Reverse Entire Text' },
            { id: 'per-line', label: 'Reverse Each Line Separately' },
          ] as const
        ).map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => setMode(opt.id)}
            className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md cursor-pointer ${
              mode === opt.id
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="rev-in" className={textLabelClass}>Original text</label>
            <TextFileUploadButton onLoaded={(f) => setInput(f.text)} onError={setFileError} />
          </div>
          {fileError && <p className="text-xs text-rose-600 dark:text-rose-400">{fileError}</p>}
          <textarea
            id="rev-in"
            rows={9}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className={textAreaClass}
          />
        </div>
        <div className="space-y-1.5">
          <span className={textLabelClass}>Reversed text (grapheme-safe)</span>
          <textarea readOnly rows={9} value={output} aria-label="Reversed text" className={textAreaClass} />
        </div>
      </div>

      <TextNoticeBanner>
        Uses <span className="font-mono">Intl.Segmenter</span> grapheme clustering so multi-codepoint Emoji (such as <span className="font-mono">👨‍👩‍👧‍👦</span>) and decomposed Unicode combining diacritics never tear apart when reversed.
      </TextNoticeBanner>

      <TextActionBar
        copyText={output}
        downloadFilename="reversed-text.txt"
        downloadContent={output}
        onReset={() => {
          setInput('');
          setFileError('');
        }}
        statsText={`${output.length} code units`}
      />
    </div>
  );
}

// 3. Reverse Words
export function ReverseWordsTool() {
  const [input, setInput] = useState('One two three four\nXin chào các bạn');
  const [preserveLines, setPreserveLines] = useState(true);
  const [fileError, setFileError] = useState('');

  const output = useMemo(() => reverseWords(input, preserveLines), [input, preserveLines]);

  return (
    <div className="space-y-5">
      <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
        <input
          type="checkbox"
          checked={preserveLines}
          onChange={(e) => setPreserveLines(e.target.checked)}
          className="w-4 h-4 accent-slate-900 dark:accent-blue-500"
        />
        Reverse word order within each line separately (keep line breaks)
      </label>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="rw-in" className={textLabelClass}>Original text</label>
            <TextFileUploadButton onLoaded={(f) => setInput(f.text)} onError={setFileError} />
          </div>
          {fileError && <p className="text-xs text-rose-600 dark:text-rose-400">{fileError}</p>}
          <textarea
            id="rw-in"
            rows={9}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className={textAreaClass}
          />
        </div>
        <div className="space-y-1.5">
          <span className={textLabelClass}>Reversed word order</span>
          <textarea readOnly rows={9} value={output} aria-label="Reversed words" className={textAreaClass} />
        </div>
      </div>

      <TextActionBar
        copyText={output}
        downloadFilename="reversed-words.txt"
        downloadContent={output}
        onReset={() => {
          setInput('');
          setFileError('');
        }}
        statsText={`${input.trim() ? input.trim().split(/\s+/).length : 0} words`}
      />
    </div>
  );
}

// 4. Text Repeater
export function TextRepeaterTool() {
  const [input, setInput] = useState('Hello world!');
  const [count, setCount] = useState(5);
  const [sepPreset, setSepPreset] = useState<'newline' | 'space' | 'comma' | 'none' | 'custom'>('newline');
  const [customSep, setCustomSep] = useState(' | ');
  const [prefix, setPrefix] = useState('');
  const [suffix, setSuffix] = useState('');
  const [numberItems, setNumberItems] = useState(false);

  const separator =
    sepPreset === 'newline'
      ? '\n'
      : sepPreset === 'space'
      ? ' '
      : sepPreset === 'comma'
      ? ', '
      : sepPreset === 'none'
      ? ''
      : customSep;

  const result = useMemo(
    () => repeatText(input, { count, separator, prefix, suffix, numberItems }),
    [input, count, separator, prefix, suffix, numberItems]
  );

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
        <div className="space-y-1">
          <label htmlFor="rep-count" className="text-xs font-medium text-slate-600 dark:text-slate-300">
            Repetitions (max 5,000)
          </label>
          <input
            id="rep-count"
            type="number"
            min={1}
            max={5000}
            value={count}
            onChange={(e) => setCount(Math.max(1, Number(e.target.value) || 1))}
            className={`${textInputClass} font-mono tabular-nums`}
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="rep-sep" className="text-xs font-medium text-slate-600 dark:text-slate-300">
            Separator
          </label>
          <select
            id="rep-sep"
            value={sepPreset}
            onChange={(e) => setSepPreset(e.target.value as typeof sepPreset)}
            className={textInputClass}
          >
            <option value="newline">New line (\n)</option>
            <option value="space">Single space</option>
            <option value="comma">Comma + space (, )</option>
            <option value="none">No separator</option>
            <option value="custom">Custom separator</option>
          </select>
        </div>
        {sepPreset === 'custom' ? (
          <div className="space-y-1">
            <label htmlFor="rep-csep" className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Custom separator
            </label>
            <input
              id="rep-csep"
              type="text"
              value={customSep}
              onChange={(e) => setCustomSep(e.target.value)}
              className={`${textInputClass} font-mono`}
            />
          </div>
        ) : (
          <div className="space-y-1">
            <label htmlFor="rep-pref" className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Prefix (optional)
            </label>
            <input
              id="rep-pref"
              type="text"
              value={prefix}
              onChange={(e) => setPrefix(e.target.value)}
              className={textInputClass}
            />
          </div>
        )}
        <div className="space-y-1">
          <label htmlFor="rep-suf" className="text-xs font-medium text-slate-600 dark:text-slate-300">
            Suffix (optional)
          </label>
          <input
            id="rep-suf"
            type="text"
            value={suffix}
            onChange={(e) => setSuffix(e.target.value)}
            className={textInputClass}
          />
        </div>
      </div>

      <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
        <input
          type="checkbox"
          checked={numberItems}
          onChange={(e) => setNumberItems(e.target.checked)}
          className="w-4 h-4 accent-slate-900 dark:accent-blue-500"
        />
        Add sequential line numbering (1. 2. 3...)
      </label>

      {result.warning && <TextNoticeBanner tone="warning">{result.warning}</TextNoticeBanner>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="rep-in" className={textLabelClass}>Text to repeat</label>
          <textarea
            id="rep-in"
            rows={8}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className={textAreaClass}
          />
        </div>
        <div className="space-y-1.5">
          <span className={textLabelClass}>Repeated output</span>
          <textarea readOnly rows={8} value={result.output} aria-label="Repeated output" className={textAreaClass} />
        </div>
      </div>

      <TextActionBar
        copyText={result.output}
        downloadFilename="repeated-text.txt"
        downloadContent={result.output}
        onReset={() => setInput('')}
        statsText={`${result.output.length.toLocaleString()} output characters`}
      />
    </div>
  );
}

// 5. Find and Replace (with ReDoS safety)
export function FindAndReplaceTool() {
  const [input, setInput] = useState(
    'Product A costs $19.99.\nProduct B costs $24.50.\nVisit product support for Product A.'
  );
  const [find, setFind] = useState('Product');
  const [replace, setReplace] = useState('Service');
  const [useRegex, setUseRegex] = useState(false);
  const [caseSensitive, setCaseSensitive] = useState(true);
  const [wholeWord, setWholeWord] = useState(false);
  const [fileError, setFileError] = useState('');

  const result = useMemo(
    () =>
      safeFindAndReplace(input, {
        find,
        replace,
        useRegex,
        caseSensitive,
        wholeWord,
      }),
    [input, find, replace, useRegex, caseSensitive, wholeWord]
  );

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
        <div className="space-y-1.5">
          <label htmlFor="far-find" className={textLabelClass}>Find</label>
          <input
            id="far-find"
            type="text"
            value={find}
            onChange={(e) => setFind(e.target.value)}
            placeholder={useRegex ? 'Regular expression pattern...' : 'Text to find...'}
            className={`${textInputClass} font-mono`}
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="far-rep" className={textLabelClass}>Replace with</label>
          <input
            id="far-rep"
            type="text"
            value={replace}
            onChange={(e) => setReplace(e.target.value)}
            placeholder="Replacement text (supports \n, \t, and $1 in regex mode)"
            className={`${textInputClass} font-mono`}
          />
        </div>

        <div className="md:col-span-2 flex flex-wrap gap-5 pt-1">
          {[
            { label: 'Regular expression (Regex)', checked: useRegex, onChange: setUseRegex },
            { label: 'Case-sensitive', checked: caseSensitive, onChange: setCaseSensitive },
            { label: 'Whole word only', checked: wholeWord, onChange: setWholeWord },
          ].map((opt) => (
            <label key={opt.label} className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={opt.checked}
                onChange={(e) => opt.onChange(e.target.checked)}
                className="w-4 h-4 accent-slate-900 dark:accent-blue-500"
              />
              {opt.label}
            </label>
          ))}
        </div>
      </div>

      {result.error && <TextNoticeBanner tone="error">{result.error}</TextNoticeBanner>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="far-in" className={textLabelClass}>Input text</label>
            <TextFileUploadButton onLoaded={(f) => setInput(f.text)} onError={setFileError} />
          </div>
          {fileError && <p className="text-xs text-rose-600 dark:text-rose-400">{fileError}</p>}
          <textarea
            id="far-in"
            rows={10}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className={textAreaClass}
          />
        </div>
        <div className="space-y-1.5">
          <span className={textLabelClass}>Replaced output</span>
          <textarea readOnly rows={10} value={result.output} aria-label="Replaced output" className={textAreaClass} />
        </div>
      </div>

      <TextActionBar
        copyText={result.output}
        downloadFilename="replaced-text.txt"
        downloadContent={result.output}
        onReset={() => {
          setInput('');
          setFileError('');
        }}
        statsText={`${result.matchCount} replacement(s) applied`}
        extraActions={
          <button
            type="button"
            disabled={!result.output || Boolean(result.error)}
            onClick={() => setInput(result.output)}
            className="px-3.5 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-45 cursor-pointer"
          >
            Apply to Input
          </button>
        }
      />
    </div>
  );
}

// 6. Add Prefix / Suffix & Line Numbers (Replacement non-overlapping tool)
export function ListPrefixSuffixTool() {
  const [input, setInput] = useState('red\ngreen\nblue');
  const [prefix, setPrefix] = useState('');
  const [suffix, setSuffix] = useState(',');
  const [addLineNumbers, setAddLineNumbers] = useState(false);
  const [startNumber, setStartNumber] = useState(1);
  const [numberSeparator, setNumberSeparator] = useState('. ');
  const [skipEmptyLines, setSkipEmptyLines] = useState(true);
  const [wrapQuote, setWrapQuote] = useState<'' | '"' | "'" | '`'>('"');
  const [fileError, setFileError] = useState('');

  const result = useMemo(
    () =>
      addPrefixSuffixLines(input, {
        prefix,
        suffix,
        addLineNumbers,
        startNumber,
        numberSeparator,
        skipEmptyLines,
        wrapQuote,
      }),
    [input, prefix, suffix, addLineNumbers, startNumber, numberSeparator, skipEmptyLines, wrapQuote]
  );

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
        <div className="space-y-1">
          <label htmlFor="lps-pre" className="text-xs font-medium text-slate-600 dark:text-slate-300">Line prefix</label>
          <input id="lps-pre" type="text" value={prefix} onChange={(e) => setPrefix(e.target.value)} placeholder="e.g. - " className={`${textInputClass} font-mono`} />
        </div>
        <div className="space-y-1">
          <label htmlFor="lps-suf" className="text-xs font-medium text-slate-600 dark:text-slate-300">Line suffix</label>
          <input id="lps-suf" type="text" value={suffix} onChange={(e) => setSuffix(e.target.value)} placeholder="e.g. ," className={`${textInputClass} font-mono`} />
        </div>
        <div className="space-y-1">
          <label htmlFor="lps-quote" className="text-xs font-medium text-slate-600 dark:text-slate-300">Wrap quotes</label>
          <select id="lps-quote" value={wrapQuote} onChange={(e) => setWrapQuote(e.target.value as '' | '"' | "'" | '`')} className={textInputClass}>
            <option value="">None</option>
            <option value='"'>Double quotes (&quot;x&quot;)</option>
            <option value="'">Single quotes (&apos;x&apos;)</option>
            <option value="`">Backticks (`x`)</option>
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="lps-start" className="text-xs font-medium text-slate-600 dark:text-slate-300">Start #</label>
          <input id="lps-start" type="number" value={startNumber} onChange={(e) => setStartNumber(Number(e.target.value) || 0)} className={`${textInputClass} font-mono tabular-nums`} />
        </div>
        <div className="space-y-1">
          <label htmlFor="lps-nsep" className="text-xs font-medium text-slate-600 dark:text-slate-300">Number separator</label>
          <input id="lps-nsep" type="text" value={numberSeparator} onChange={(e) => setNumberSeparator(e.target.value)} className={`${textInputClass} font-mono`} />
        </div>

        <div className="sm:col-span-2 lg:col-span-5 flex flex-wrap gap-5 pt-1">
          <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
            <input type="checkbox" checked={addLineNumbers} onChange={(e) => setAddLineNumbers(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
            Prepend line numbers
          </label>
          <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
            <input type="checkbox" checked={skipEmptyLines} onChange={(e) => setSkipEmptyLines(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
            Skip empty lines
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="lps-in" className={textLabelClass}>Input lines</label>
            <TextFileUploadButton onLoaded={(f) => setInput(f.text)} onError={setFileError} />
          </div>
          {fileError && <p className="text-xs text-rose-600 dark:text-rose-400">{fileError}</p>}
          <textarea id="lps-in" rows={9} value={input} onChange={(e) => setInput(e.target.value)} className={textAreaClass} />
        </div>
        <div className="space-y-1.5">
          <span className={textLabelClass}>Formatted lines</span>
          <textarea readOnly rows={9} value={result.output} aria-label="Formatted lines" className={textAreaClass} />
        </div>
      </div>

      <TextActionBar
        copyText={result.output}
        downloadFilename="wrapped-lines.txt"
        downloadContent={result.output}
        onReset={() => {
          setInput('');
          setFileError('');
        }}
        statsText={`${result.processedLines} line(s) formatted`}
      />
    </div>
  );
}
