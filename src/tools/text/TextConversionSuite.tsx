import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeftRight } from 'lucide-react';
import {
  escapeUnicodeText,
  formatTextTable,
  generateSlug,
  inspectUnicodeText,
  morseToText,
  natoToText,
  normalizeUnicode,
  stripVietnameseDiacritics,
  textToMorse,
  textToNato,
  unescapeUnicodeText,
  type DelimiterOption,
  type TableOutputFormat,
  type UnicodeEscapeFormat,
  type UnicodeNormalizationForm,
} from '../../utils/text';
import {
  TextActionBar,
  TextFileUploadButton,
  TextMetricGrid,
  TextNoticeBanner,
  textAreaClass,
  textInputClass,
  textLabelClass,
  textMonoAreaClass,
} from '../../components/text/TextSharedUi';

// 1. Morse Code Translator
export function MorseCodeTranslatorTool() {
  const [direction, setDirection] = useState<'encode' | 'decode'>('encode');
  const [input, setInput] = useState('SOS QUANG TOOLBOX 2026');
  const [wordSep, setWordSep] = useState<' / ' | '   '>(' / ');
  const [transliterateAccents, setTransliterateAccents] = useState(true);

  const encoded = useMemo(
    () =>
      direction === 'encode'
        ? textToMorse(input, { letterSeparator: ' ', wordSeparator: wordSep, transliterateAccents })
        : null,
    [direction, input, wordSep, transliterateAccents]
  );

  const decoded = useMemo(
    () => (direction === 'decode' ? morseToText(input) : null),
    [direction, input]
  );

  const output = direction === 'encode' ? encoded?.output ?? '' : decoded?.output ?? '';

  const swap = () => {
    const nextDir = direction === 'encode' ? 'decode' : 'encode';
    setDirection(nextDir);
    setInput(output);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
          {(['encode', 'decode'] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDirection(d)}
              className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md cursor-pointer ${
                direction === d
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {d === 'encode' ? 'Text → Morse Code' : 'Morse Code → Text'}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={swap}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <ArrowLeftRight className="w-3.5 h-3.5" />
          Swap
        </button>
      </div>

      {direction === 'encode' && (
        <div className="flex flex-wrap items-center gap-5 p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
          <div className="flex items-center gap-2">
            <label htmlFor="morse-wsep" className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Word separator
            </label>
            <select
              id="morse-wsep"
              value={wordSep}
              onChange={(e) => setWordSep(e.target.value as ' / ' | '   ')}
              className={`${textInputClass} w-auto`}
            >
              <option value=" / ">Slash ( / )</option>
              <option value="   ">Triple space</option>
            </select>
          </div>
          <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={transliterateAccents}
              onChange={(e) => setTransliterateAccents(e.target.checked)}
              className="w-4 h-4 accent-slate-900 dark:accent-blue-500"
            />
            Transliterate accented Latin/Vietnamese characters before encoding
          </label>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="morse-in" className={textLabelClass}>
            {direction === 'encode' ? 'Plain text' : 'Morse code (dots ., dashes -, spaces, / for words)'}
          </label>
          <textarea
            id="morse-in"
            rows={8}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className={direction === 'decode' ? textMonoAreaClass : textAreaClass}
          />
        </div>
        <div className="space-y-1.5">
          <span className={textLabelClass}>
            {direction === 'encode' ? 'International Morse Code output' : 'Decoded text'}
          </span>
          <textarea
            readOnly
            rows={8}
            value={output}
            aria-label="Morse translation output"
            className={direction === 'encode' ? textMonoAreaClass : textAreaClass}
          />
        </div>
      </div>

      {encoded && encoded.unmapped.length > 0 && (
        <TextNoticeBanner tone="warning">
          Unsupported character(s) omitted from Morse output: <span className="font-mono">{encoded.unmapped.join(' ')}</span>
        </TextNoticeBanner>
      )}
      {encoded && encoded.transliteratedUsed && (
        <TextNoticeBanner>
          Accented Latin/Vietnamese characters were mapped to ASCII base letters before International Morse encoding.
        </TextNoticeBanner>
      )}
      {decoded && decoded.invalidTokens.length > 0 && (
        <TextNoticeBanner tone="warning">
          Unrecognized Morse token(s) replaced with &ldquo;?&rdquo;: <span className="font-mono">{decoded.invalidTokens.join(', ')}</span>
        </TextNoticeBanner>
      )}

      <TextNoticeBanner>
        Looking for binary, hexadecimal, or ROT13 conversion? Use the canonical{' '}
        <Link to="/tool/binary-encoder-decoder" className="underline font-medium">Binary Encoder / Decoder</Link>,{' '}
        <Link to="/tool/hex-encoder-decoder" className="underline font-medium">Hex Encoder / Decoder</Link>, or{' '}
        <Link to="/tool/rot13-encoder-decoder" className="underline font-medium">ROT13 Tool</Link>.
      </TextNoticeBanner>

      <TextActionBar
        copyText={output}
        downloadFilename={direction === 'encode' ? 'morse-code.txt' : 'morse-decoded.txt'}
        downloadContent={output}
        onReset={() => setInput('')}
        statsText={`${output.length} output characters`}
      />
    </div>
  );
}

// 2. NATO Phonetic Alphabet Converter
export function NatoPhoneticConverterTool() {
  const [direction, setDirection] = useState<'encode' | 'decode'>('encode');
  const [input, setInput] = useState('A1B2Z');
  const [includePunctuation, setIncludePunctuation] = useState(true);

  const encoded = useMemo(
    () => (direction === 'encode' ? textToNato(input, { includePunctuation }) : null),
    [direction, input, includePunctuation]
  );
  const decoded = useMemo(
    () => (direction === 'decode' ? natoToText(input) : null),
    [direction, input]
  );

  const output = direction === 'encode' ? encoded?.output ?? '' : decoded?.output ?? '';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
          {(['encode', 'decode'] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDirection(d)}
              className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md cursor-pointer ${
                direction === d
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {d === 'encode' ? 'Text → NATO Phonetic' : 'NATO Phonetic → Text'}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => {
            setDirection((d) => (d === 'encode' ? 'decode' : 'encode'));
            setInput(output);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <ArrowLeftRight className="w-3.5 h-3.5" />
          Swap
        </button>
      </div>

      {direction === 'encode' && (
        <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={includePunctuation}
            onChange={(e) => setIncludePunctuation(e.target.checked)}
            className="w-4 h-4 accent-slate-900 dark:accent-blue-500"
          />
          Preserve common punctuation tokens as <span className="font-mono">[.]</span>
        </label>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="nato-in" className={textLabelClass}>
            {direction === 'encode' ? 'Text / callsign / serial code' : 'NATO codewords (separate words with /)'}
          </label>
          <textarea id="nato-in" rows={7} value={input} onChange={(e) => setInput(e.target.value)} className={textAreaClass} />
        </div>
        <div className="space-y-1.5">
          <span className={textLabelClass}>Converted output</span>
          <textarea readOnly rows={7} value={output} aria-label="NATO phonetic output" className={textAreaClass} />
        </div>
      </div>

      {decoded && decoded.unknownTokens.length > 0 && (
        <TextNoticeBanner tone="warning">
          Skipped unrecognized codeword(s): <span className="font-mono">{decoded.unknownTokens.join(', ')}</span>
        </TextNoticeBanner>
      )}

      <TextActionBar
        copyText={output}
        downloadFilename="nato-phonetic.txt"
        downloadContent={output}
        onReset={() => setInput('')}
        statsText={`${output.length} characters`}
      />
    </div>
  );
}

// 3. Unicode Inspector
export function UnicodeInspectorTool() {
  const [input, setInput] = useState('Tiếng Việt 👨‍👩‍👧‍👦 café');

  const inspection = useMemo(() => inspectUnicodeText(input, 300), [input]);
  const jsonExport = useMemo(() => JSON.stringify(inspection.items, null, 2), [inspection]);

  return (
    <div className="space-y-5">
      <TextMetricGrid
        items={[
          { label: 'Unicode Code Points', value: inspection.totalCodePoints },
          { label: 'Grapheme Clusters', value: inspection.graphemeCount, sub: 'Visual characters' },
          { label: 'UTF-16 Code Units', value: inspection.totalCodeUnitsUtf16, sub: inspection.hasSurrogatePairs ? 'Includes surrogate pairs' : 'BMP only' },
          { label: 'UTF-8 Byte Length', value: `${inspection.totalBytesUtf8} B` },
        ]}
      />

      <div className="space-y-1.5">
        <label htmlFor="uni-in" className={textLabelClass}>Text to inspect</label>
        <textarea
          id="uni-in"
          rows={3}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Paste Unicode characters, Emoji, Vietnamese diacritics, or invisible characters..."
          className={textAreaClass}
        />
      </div>

      {inspection.truncated && (
        <TextNoticeBanner tone="warning">
          Showing the first 300 Unicode scalar values out of {inspection.totalCodePoints.toLocaleString()} for responsive rendering.
        </TextNoticeBanner>
      )}

      <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 max-h-[400px]">
        <table className="w-full text-left border-collapse text-sm">
          <thead className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0">
            <tr className="text-xs text-slate-500 dark:text-slate-400">
              <th className="py-2.5 px-3 font-medium">#</th>
              <th className="py-2.5 px-3 font-medium">Glyph</th>
              <th className="py-2.5 px-3 font-medium">Code Point</th>
              <th className="py-2.5 px-3 font-medium">Decimal</th>
              <th className="py-2.5 px-3 font-medium">UTF-8 Bytes</th>
              <th className="py-2.5 px-3 font-medium">UTF-16 Units</th>
              <th className="py-2.5 px-3 font-medium">Type</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {inspection.items.map((item) => (
              <tr key={item.index} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                <td className="py-2 px-3 font-mono text-xs text-slate-400 tabular-nums">{item.index}</td>
                <td className="py-2 px-3 font-mono font-semibold text-base text-slate-900 dark:text-white">{item.display}</td>
                <td className="py-2 px-3 font-mono text-xs text-slate-900 dark:text-slate-200 tabular-nums">{item.codePoint}</td>
                <td className="py-2 px-3 font-mono text-xs text-slate-500 tabular-nums">{item.decimal}</td>
                <td className="py-2 px-3 font-mono text-xs text-slate-700 dark:text-slate-300">{item.utf8Hex}</td>
                <td className="py-2 px-3 font-mono text-xs text-slate-500 dark:text-slate-400">
                  {item.utf16Units}
                  {item.isSurrogatePair ? ' (Surrogate pair)' : ''}
                </td>
                <td className="py-2 px-3 text-xs text-slate-600 dark:text-slate-300">{item.category}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <TextActionBar
        copyText={jsonExport}
        copyLabel="Copy JSON Table"
        downloadFilename="unicode-inspection.json"
        downloadContent={jsonExport}
        downloadMime="application/json;charset=utf-8"
        downloadLabel="Download JSON"
        onReset={() => setInput('')}
        statsText={`${inspection.totalCodePoints} code point(s) · ${inspection.totalBytesUtf8} UTF-8 bytes`}
      />
    </div>
  );
}

// 4. Text to Slug Generator (Replacement non-overlapping tool)
export function SlugUrlGeneratorTool() {
  const [input, setInput] = useState(
    'Hướng dẫn tối ưu SEO & URL sạch cho Tiếng Việt 2026!\nHow to Build Clean Web Slugs'
  );
  const [separator, setSeparator] = useState<'-' | '_'>('-');
  const [lowercase, setLowercase] = useState(true);
  const [removeStopWords, setRemoveStopWords] = useState(false);
  const [maxLength, setMaxLength] = useState(0);
  const [perLine, setPerLine] = useState(true);

  const output = useMemo(() => {
    if (!input.trim()) return '';
    if (perLine) {
      return input
        .split(/\r?\n/)
        .map((line) =>
          line.trim()
            ? generateSlug(line, { separator, lowercase, removeStopWords, maxLength })
            : ''
        )
        .filter(Boolean)
        .join('\n');
    }
    return generateSlug(input, { separator, lowercase, removeStopWords, maxLength });
  }, [input, separator, lowercase, removeStopWords, maxLength, perLine]);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
        <div className="space-y-1">
          <label htmlFor="slug-sep" className="text-xs font-medium text-slate-600 dark:text-slate-300">Separator</label>
          <select id="slug-sep" value={separator} onChange={(e) => setSeparator(e.target.value as '-' | '_')} className={textInputClass}>
            <option value="-">Hyphen (kebab-case)</option>
            <option value="_">Underscore (snake_case)</option>
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="slug-max" className="text-xs font-medium text-slate-600 dark:text-slate-300">Max length (0 = unlimited)</label>
          <input id="slug-max" type="number" min={0} max={300} value={maxLength} onChange={(e) => setMaxLength(Math.max(0, Number(e.target.value) || 0))} className={`${textInputClass} font-mono tabular-nums`} />
        </div>
        <div className="flex flex-col gap-2">
          <label className="inline-flex items-center gap-2 text-xs sm:text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
            <input type="checkbox" checked={lowercase} onChange={(e) => setLowercase(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
            Force lowercase
          </label>
          <label className="inline-flex items-center gap-2 text-xs sm:text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
            <input type="checkbox" checked={removeStopWords} onChange={(e) => setRemoveStopWords(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
            Strip stop words
          </label>
        </div>
        <label className="inline-flex items-center gap-2 text-xs sm:text-sm text-slate-700 dark:text-slate-200 pb-1 cursor-pointer">
          <input type="checkbox" checked={perLine} onChange={(e) => setPerLine(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
          Convert each line separately
        </label>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="slug-in" className={textLabelClass}>Title or heading text</label>
          <textarea id="slug-in" rows={7} value={input} onChange={(e) => setInput(e.target.value)} className={textAreaClass} />
        </div>
        <div className="space-y-1.5">
          <span className={textLabelClass}>Generated URL slug(s)</span>
          <textarea readOnly rows={7} value={output} aria-label="Generated URL slugs" className={textMonoAreaClass} />
        </div>
      </div>

      <TextActionBar
        copyText={output}
        downloadFilename="slugs.txt"
        downloadContent={output}
        onReset={() => setInput('')}
        statsText={`${output ? output.split('\n').length : 0} slug(s) generated`}
      />
    </div>
  );
}

// 5. Unicode Escape & Normalization Converter (Replacement non-overlapping tool)
export function AsciiUnicodeConverterTool() {
  const [mode, setMode] = useState<'escape' | 'unescape' | 'normalize'>('escape');
  const [input, setInput] = useState('Tiếng Việt 🚀');
  const [escapeFormat, setEscapeFormat] = useState<UnicodeEscapeFormat>('js-u');
  const [onlyNonAscii, setOnlyNonAscii] = useState(true);
  const [normForm, setNormForm] = useState<UnicodeNormalizationForm>('NFC');

  const output = useMemo(() => {
    if (!input) return '';
    if (mode === 'escape') return escapeUnicodeText(input, escapeFormat, onlyNonAscii);
    if (mode === 'unescape') return unescapeUnicodeText(input);
    return normalizeUnicode(input, normForm);
  }, [input, mode, escapeFormat, onlyNonAscii, normForm]);

  return (
    <div className="space-y-5">
      <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
        {(
          [
            { id: 'escape', label: 'Text → Escapes' },
            { id: 'unescape', label: 'Escapes → Text' },
            { id: 'normalize', label: 'Unicode Normalization' },
          ] as const
        ).map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setMode(m.id)}
            className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md cursor-pointer ${
              mode === m.id
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {mode === 'escape' && (
        <div className="flex flex-wrap items-center gap-4 p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
          <div className="flex items-center gap-2">
            <label htmlFor="auc-fmt" className="text-xs font-medium text-slate-600 dark:text-slate-300">Escape syntax</label>
            <select id="auc-fmt" value={escapeFormat} onChange={(e) => setEscapeFormat(e.target.value as UnicodeEscapeFormat)} className={`${textInputClass} w-auto`}>
              <option value="js-u">JavaScript / JSON (\uXXXX)</option>
              <option value="es6-u">ES6 Code Point (\u&#123;XXXXX&#125;)</option>
              <option value="html-dec">HTML Decimal (&amp;#...;)</option>
              <option value="html-hex">HTML Hex (&amp;#x...;)</option>
            </select>
          </div>
          <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
            <input type="checkbox" checked={onlyNonAscii} onChange={(e) => setOnlyNonAscii(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
            Escape non-ASCII characters only
          </label>
        </div>
      )}

      {mode === 'normalize' && (
        <div className="flex flex-wrap items-center gap-3 p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
          <label htmlFor="auc-norm" className="text-xs font-medium text-slate-600 dark:text-slate-300">Form</label>
          <select id="auc-norm" value={normForm} onChange={(e) => setNormForm(e.target.value as UnicodeNormalizationForm)} className={`${textInputClass} w-auto`}>
            <option value="NFC">NFC (Canonical Composition — standard web UTF-8)</option>
            <option value="NFD">NFD (Canonical Decomposition)</option>
            <option value="NFKC">NFKC (Compatibility Composition)</option>
            <option value="NFKD">NFKD (Compatibility Decomposition)</option>
          </select>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="auc-in" className={textLabelClass}>Input</label>
          <textarea id="auc-in" rows={8} value={input} onChange={(e) => setInput(e.target.value)} className={textMonoAreaClass} />
        </div>
        <div className="space-y-1.5">
          <span className={textLabelClass}>Output</span>
          <textarea readOnly rows={8} value={output} aria-label="Converted Unicode output" className={textMonoAreaClass} />
        </div>
      </div>

      <TextActionBar
        copyText={output}
        downloadFilename="unicode-converted.txt"
        downloadContent={output}
        onReset={() => setInput('')}
        statsText={`Input: ${input.length} UTF-16 units · Output: ${output.length} UTF-16 units`}
      />
    </div>
  );
}

// 6. Vietnamese Accent & Diacritics Remover (Replacement non-overlapping tool)
export function VietnameseDiacriticsRemoverTool() {
  const [input, setInput] = useState(
    'Cộng hòa Xã hội Chủ nghĩa Việt Nam — Độc lập, Tự do, Hạnh phúc!\nXin chào Nguyễn Văn Đăng.'
  );
  const [preserveCase, setPreserveCase] = useState(true);
  const [stripAllCombining, setStripAllCombining] = useState(true);
  const [fileError, setFileError] = useState('');

  const output = useMemo(
    () => stripVietnameseDiacritics(input, { preserveCase, stripAllCombining }),
    [input, preserveCase, stripAllCombining]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-5 p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
        <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
          <input type="checkbox" checked={preserveCase} onChange={(e) => setPreserveCase(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
          Preserve uppercase/lowercase
        </label>
        <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
          <input type="checkbox" checked={stripAllCombining} onChange={(e) => setStripAllCombining(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
          Strip combining Latin accents too (é, ñ, ü)
        </label>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="vdr-in" className={textLabelClass}>Vietnamese / accented text</label>
            <TextFileUploadButton onLoaded={(f) => setInput(f.text)} onError={setFileError} />
          </div>
          {fileError && <p className="text-xs text-rose-600 dark:text-rose-400">{fileError}</p>}
          <textarea id="vdr-in" rows={9} value={input} onChange={(e) => setInput(e.target.value)} className={textAreaClass} />
        </div>
        <div className="space-y-1.5">
          <span className={textLabelClass}>Plain ASCII output (không dấu)</span>
          <textarea readOnly rows={9} value={output} aria-label="Plain ASCII Vietnamese output" className={textAreaClass} />
        </div>
      </div>

      <TextActionBar
        copyText={output}
        downloadFilename="tieng-viet-khong-dau.txt"
        downloadContent={output}
        onReset={() => {
          setInput('');
          setFileError('');
        }}
        statsText={`${output.length} characters`}
      />
    </div>
  );
}

// 7. Text Columns / Delimiter Formatter (Replacement non-overlapping tool)
export function TextToTableFormatterTool() {
  const [input, setInput] = useState(
    'Name, Role, City\nAn Nguyen, Engineer, Ho Chi Minh\nMinh Tran, Designer, Hanoi\nLinh Le, Editor, Da Nang'
  );
  const [delimiter, setDelimiter] = useState<DelimiterOption>('auto');
  const [hasHeader, setHasHeader] = useState(true);
  const [outputFormat, setOutputFormat] = useState<TableOutputFormat>('markdown');
  const [fileError, setFileError] = useState('');

  const result = useMemo(
    () => formatTextTable(input, { delimiter, hasHeader, outputFormat }),
    [input, delimiter, hasHeader, outputFormat]
  );

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
        <div className="space-y-1">
          <label htmlFor="ttf-del" className="text-xs font-medium text-slate-600 dark:text-slate-300">Input delimiter</label>
          <select id="ttf-del" value={delimiter} onChange={(e) => setDelimiter(e.target.value as DelimiterOption)} className={textInputClass}>
            <option value="auto">Auto-detect ({result.detectedDelimiter})</option>
            <option value=",">Comma (,)</option>
            <option value={'\t'}>Tab (\t)</option>
            <option value="|">Pipe (|)</option>
            <option value=";">Semicolon (;)</option>
            <option value="whitespace">Whitespace</option>
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor="ttf-out" className="text-xs font-medium text-slate-600 dark:text-slate-300">Output format</label>
          <select id="ttf-out" value={outputFormat} onChange={(e) => setOutputFormat(e.target.value as TableOutputFormat)} className={textInputClass}>
            <option value="markdown">Markdown Table</option>
            <option value="aligned">Aligned Plain Text Columns</option>
            <option value="csv">Standard CSV</option>
            <option value="tsv">Tab-Separated (TSV)</option>
            <option value="json">JSON Array</option>
          </select>
        </div>

        <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 pb-2 cursor-pointer">
          <input type="checkbox" checked={hasHeader} onChange={(e) => setHasHeader(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
          First row is header
        </label>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="ttf-in" className={textLabelClass}>Raw delimited lines</label>
            <TextFileUploadButton onLoaded={(f) => setInput(f.text)} onError={setFileError} />
          </div>
          {fileError && <p className="text-xs text-rose-600 dark:text-rose-400">{fileError}</p>}
          <textarea id="ttf-in" rows={9} value={input} onChange={(e) => setInput(e.target.value)} className={textMonoAreaClass} />
        </div>
        <div className="space-y-1.5">
          <span className={textLabelClass}>Formatted table output</span>
          <textarea readOnly rows={9} value={result.output} aria-label="Formatted table output" className={textMonoAreaClass} />
        </div>
      </div>

      <TextActionBar
        copyText={result.output}
        downloadFilename={outputFormat === 'json' ? 'table.json' : outputFormat === 'csv' ? 'table.csv' : 'table.txt'}
        downloadContent={result.output}
        onReset={() => {
          setInput('');
          setFileError('');
        }}
        statsText={`${result.rowCount} rows × ${result.colCount} columns`}
      />
    </div>
  );
}
