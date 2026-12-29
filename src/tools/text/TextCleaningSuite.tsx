import { useState, useMemo } from 'react';
import {
  removeDuplicateLines,
  removeExtraSpaces,
  removeLineBreaks,
  removeSpecialCharacters,
  trimText,
  type LineBreakMode,
} from '../../utils/text';
import {
  TextActionBar,
  TextFileUploadButton,
  TextNoticeBanner,
  textAreaClass,
  textInputClass,
  textLabelClass,
} from '../../components/text/TextSharedUi';

// 1. Remove Duplicate Lines
export function RemoveDuplicateLinesTool() {
  const [input, setInput] = useState(
    'Apple\nBanana\napple\nCherry\nBanana\n  Cherry  \nDate'
  );
  const [caseSensitive, setCaseSensitive] = useState(true);
  const [trimBeforeCompare, setTrimBeforeCompare] = useState(true);
  const [ignoreEmptyLines, setIgnoreEmptyLines] = useState(false);
  const [preserveOrder, setPreserveOrder] = useState(true);
  const [fileError, setFileError] = useState('');

  const result = useMemo(
    () =>
      removeDuplicateLines(input, {
        caseSensitive,
        trimBeforeCompare,
        ignoreEmptyLines,
        preserveOrder,
      }),
    [input, caseSensitive, trimBeforeCompare, ignoreEmptyLines, preserveOrder]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-4 p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
        {[
          { label: 'Case-sensitive', checked: caseSensitive, onChange: setCaseSensitive },
          { label: 'Trim whitespace before comparing', checked: trimBeforeCompare, onChange: setTrimBeforeCompare },
          { label: 'Remove empty lines', checked: ignoreEmptyLines, onChange: setIgnoreEmptyLines },
          { label: 'Preserve first-seen order', checked: preserveOrder, onChange: setPreserveOrder },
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="rdl-in" className={textLabelClass}>Input lines</label>
            <TextFileUploadButton onLoaded={(f) => setInput(f.text)} onError={setFileError} />
          </div>
          {fileError && <p className="text-xs text-rose-600 dark:text-rose-400">{fileError}</p>}
          <textarea
            id="rdl-in"
            rows={11}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Paste lines here (one item per line)..."
            className={textAreaClass}
          />
        </div>
        <div className="space-y-1.5">
          <span className={textLabelClass}>Unique lines output</span>
          <textarea
            readOnly
            rows={11}
            value={result.output}
            aria-label="Unique lines output"
            className={textAreaClass}
          />
        </div>
      </div>

      <TextActionBar
        copyText={result.output}
        downloadFilename="unique-lines.txt"
        downloadContent={result.output}
        onReset={() => {
          setInput('');
          setFileError('');
        }}
        statsText={`${result.totalLines} input lines · ${result.uniqueLines} unique · ${result.removedCount} duplicate(s) removed`}
      />
    </div>
  );
}

// 2. Remove Extra Spaces
export function RemoveExtraSpacesTool() {
  const [input, setInput] = useState(
    'This   sentence   has\t\tmany    extra   spaces.\n   Indented   line   with   gaps.   \n\n\n\nTrailing gap.'
  );
  const [normalizeTabs, setNormalizeTabs] = useState(true);
  const [trimLines, setTrimLines] = useState(true);
  const [preserveIndentation, setPreserveIndentation] = useState(false);
  const [collapseBlankLines, setCollapseBlankLines] = useState(true);
  const [fileError, setFileError] = useState('');

  const result = useMemo(
    () =>
      removeExtraSpaces(input, {
        normalizeTabs,
        trimLines,
        preserveIndentation,
        collapseBlankLines,
      }),
    [input, normalizeTabs, trimLines, preserveIndentation, collapseBlankLines]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-4 p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
        {[
          { label: 'Convert tabs to spaces', checked: normalizeTabs, onChange: setNormalizeTabs },
          { label: 'Trim line ends', checked: trimLines, onChange: setTrimLines },
          { label: 'Preserve leading indentation', checked: preserveIndentation, onChange: setPreserveIndentation },
          { label: 'Collapse multiple blank lines', checked: collapseBlankLines, onChange: setCollapseBlankLines },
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="res-in" className={textLabelClass}>Source text</label>
            <TextFileUploadButton onLoaded={(f) => setInput(f.text)} onError={setFileError} />
          </div>
          {fileError && <p className="text-xs text-rose-600 dark:text-rose-400">{fileError}</p>}
          <textarea
            id="res-in"
            rows={10}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Paste text with irregular spacing..."
            className={textAreaClass}
          />
        </div>
        <div className="space-y-1.5">
          <span className={textLabelClass}>Cleaned text</span>
          <textarea
            readOnly
            rows={10}
            value={result.output}
            aria-label="Cleaned text"
            className={textAreaClass}
          />
        </div>
      </div>

      <TextActionBar
        copyText={result.output}
        downloadFilename="cleaned-spaces.txt"
        downloadContent={result.output}
        onReset={() => {
          setInput('');
          setFileError('');
        }}
        statsText={`${result.savedChars} whitespace character(s) removed`}
      />
    </div>
  );
}

// 3. Remove Line Breaks
export function RemoveLineBreaksTool() {
  const [input, setInput] = useState(
    'First line of text\nwrapped mid-sentence across lines.\n\nSecond paragraph starts here\nand continues cleanly.'
  );
  const [mode, setMode] = useState<LineBreakMode>('preserve-paragraphs');
  const [fileError, setFileError] = useState('');

  const result = useMemo(() => removeLineBreaks(input, mode), [input, mode]);

  const modes: { id: LineBreakMode; label: string }[] = [
    { id: 'preserve-paragraphs', label: 'Unwrap (Keep Paragraphs)' },
    { id: 'space', label: 'Replace All with Space' },
    { id: 'comma', label: 'Join with Comma' },
    { id: 'none', label: 'Remove Completely' },
    { id: 'normalize-lf', label: 'Normalize LF (\\n)' },
    { id: 'normalize-crlf', label: 'Normalize CRLF (\\r\\n)' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {modes.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setMode(m.id)}
            className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg border transition-colors cursor-pointer ${
              mode === m.id
                ? 'bg-slate-900 dark:bg-blue-600 text-white border-slate-900 dark:border-blue-600'
                : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="rlb-in" className={textLabelClass}>Input text</label>
            <TextFileUploadButton onLoaded={(f) => setInput(f.text)} onError={setFileError} />
          </div>
          {fileError && <p className="text-xs text-rose-600 dark:text-rose-400">{fileError}</p>}
          <textarea
            id="rlb-in"
            rows={10}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Paste wrapped text or PDF copy..."
            className={textAreaClass}
          />
        </div>
        <div className="space-y-1.5">
          <span className={textLabelClass}>Converted output</span>
          <textarea
            readOnly
            rows={10}
            value={result.output}
            aria-label="Converted output"
            className={textAreaClass}
          />
        </div>
      </div>

      <TextActionBar
        copyText={result.output}
        downloadFilename="line-breaks-cleaned.txt"
        downloadContent={result.output}
        onReset={() => {
          setInput('');
          setFileError('');
        }}
        statsText={`${result.affectedBreaks} source line break(s) processed`}
      />
    </div>
  );
}

// 4. Remove Special Characters
export function RemoveSpecialCharactersTool() {
  const [input, setInput] = useState('Hello, World! #2026 — Giá: 150,000₫ (Tiếng Việt) @user_1');
  const [keepLetters, setKeepLetters] = useState(true);
  const [keepNumbers, setKeepNumbers] = useState(true);
  const [keepSpaces, setKeepSpaces] = useState(true);
  const [keepNewlines, setKeepNewlines] = useState(true);
  const [keepPunctuation, setKeepPunctuation] = useState(false);
  const [customKeep, setCustomKeep] = useState('-_');
  const [replaceWith, setReplaceWith] = useState('');
  const [fileError, setFileError] = useState('');

  const result = useMemo(
    () =>
      removeSpecialCharacters(input, {
        keepLetters,
        keepNumbers,
        keepSpaces,
        keepNewlines,
        keepPunctuation,
        customKeep,
        replaceWith,
      }),
    [input, keepLetters, keepNumbers, keepSpaces, keepNewlines, keepPunctuation, customKeep, replaceWith]
  );

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
        <div className="flex flex-wrap gap-4 items-center">
          {[
            { label: 'Keep letters (Unicode/VI)', checked: keepLetters, onChange: setKeepLetters },
            { label: 'Keep numbers', checked: keepNumbers, onChange: setKeepNumbers },
            { label: 'Keep spaces', checked: keepSpaces, onChange: setKeepSpaces },
            { label: 'Keep line breaks', checked: keepNewlines, onChange: setKeepNewlines },
            { label: 'Keep punctuation', checked: keepPunctuation, onChange: setKeepPunctuation },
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

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label htmlFor="rsc-keep" className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Custom allowed characters
            </label>
            <input
              id="rsc-keep"
              type="text"
              value={customKeep}
              onChange={(e) => setCustomKeep(e.target.value)}
              placeholder="e.g. -_./"
              className={`${textInputClass} font-mono`}
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="rsc-rep" className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Replace removed with
            </label>
            <input
              id="rsc-rep"
              type="text"
              value={replaceWith}
              onChange={(e) => setReplaceWith(e.target.value)}
              placeholder="(empty deletes)"
              className={`${textInputClass} font-mono`}
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="rsc-in" className={textLabelClass}>Source text</label>
            <TextFileUploadButton onLoaded={(f) => setInput(f.text)} onError={setFileError} />
          </div>
          {fileError && <p className="text-xs text-rose-600 dark:text-rose-400">{fileError}</p>}
          <textarea
            id="rsc-in"
            rows={9}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className={textAreaClass}
          />
        </div>
        <div className="space-y-1.5">
          <span className={textLabelClass}>Filtered output</span>
          <textarea readOnly rows={9} value={result.output} aria-label="Filtered output" className={textAreaClass} />
        </div>
      </div>

      <TextNoticeBanner>
        Unicode-aware filtering preserves accented Latin and Vietnamese letters (<span className="font-mono">\p&#123;L&#125;</span>) when &ldquo;Keep letters&rdquo; is checked.
      </TextNoticeBanner>

      <TextActionBar
        copyText={result.output}
        downloadFilename="filtered-text.txt"
        downloadContent={result.output}
        onReset={() => {
          setInput('');
          setFileError('');
        }}
        statsText={`${result.removedCount} special character(s) removed`}
      />
    </div>
  );
}

// 5. Text Trimmer
export function TextTrimmerTool() {
  const [input, setInput] = useState(
    '   "Alpha item"   \n   "Beta item"   \n\n   "Gamma item"   '
  );
  const [trimStart, setTrimStart] = useState(true);
  const [trimEnd, setTrimEnd] = useState(true);
  const [perLine, setPerLine] = useState(true);
  const [removeBlankLines, setRemoveBlankLines] = useState(true);
  const [stripChars, setStripChars] = useState('"');
  const [fileError, setFileError] = useState('');

  const result = useMemo(
    () =>
      trimText(input, {
        trimStart,
        trimEnd,
        perLine,
        removeBlankLines,
        stripChars,
      }),
    [input, trimStart, trimEnd, perLine, removeBlankLines, stripChars]
  );

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-[1fr_240px] gap-4 p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 items-end">
        <div className="flex flex-wrap gap-4">
          {[
            { label: 'Trim leading', checked: trimStart, onChange: setTrimStart },
            { label: 'Trim trailing', checked: trimEnd, onChange: setTrimEnd },
            { label: 'Trim every line', checked: perLine, onChange: setPerLine },
            { label: 'Remove blank lines', checked: removeBlankLines, onChange: setRemoveBlankLines },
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
        <div className="space-y-1">
          <label htmlFor="trim-chars" className="text-xs font-medium text-slate-600 dark:text-slate-300">
            Also strip edge characters (optional)
          </label>
          <input
            id="trim-chars"
            type="text"
            value={stripChars}
            onChange={(e) => setStripChars(e.target.value)}
            placeholder='e.g. ",;'
            className={`${textInputClass} font-mono`}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="trim-in" className={textLabelClass}>Input text</label>
            <TextFileUploadButton onLoaded={(f) => setInput(f.text)} onError={setFileError} />
          </div>
          {fileError && <p className="text-xs text-rose-600 dark:text-rose-400">{fileError}</p>}
          <textarea
            id="trim-in"
            rows={10}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className={textAreaClass}
          />
        </div>
        <div className="space-y-1.5">
          <span className={textLabelClass}>Trimmed output</span>
          <textarea readOnly rows={10} value={result.output} aria-label="Trimmed output" className={textAreaClass} />
        </div>
      </div>

      <TextActionBar
        copyText={result.output}
        downloadFilename="trimmed-text.txt"
        downloadContent={result.output}
        onReset={() => {
          setInput('');
          setFileError('');
        }}
        statsText={`${result.charsRemoved} edge character(s) trimmed`}
      />
    </div>
  );
}
