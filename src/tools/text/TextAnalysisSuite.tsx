import { useState, useMemo } from 'react';
import {
  analyzeCharacterFrequency,
  analyzeKeywordDensity,
  analyzeTextStatistics,
  formatDurationSeconds,
  rowsToCsv,
  segmentParagraphs,
  segmentSentences,
  tokenizeWords,
} from '../../utils/text';
import {
  TextActionBar,
  TextFileUploadButton,
  TextMetricGrid,
  TextNoticeBanner,
  textAreaClass,
  textInputClass,
  textLabelClass,
} from '../../components/text/TextSharedUi';

// 1. Character Frequency Counter
export function CharacterFrequencyCounterTool() {
  const [input, setInput] = useState(
    'QUANG TOOLBOX analyzes character frequency accurately, including Tiếng Việt diacritics!'
  );
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [ignoreWhitespace, setIgnoreWhitespace] = useState(true);
  const [sortBy, setSortBy] = useState<'freq-desc' | 'freq-asc' | 'char-asc'>('freq-desc');
  const [fileError, setFileError] = useState('');

  const rows = useMemo(
    () => analyzeCharacterFrequency(input, { caseSensitive, ignoreWhitespace, sortBy }),
    [input, caseSensitive, ignoreWhitespace, sortBy]
  );

  const csvExport = useMemo(
    () =>
      rowsToCsv(
        ['Character', 'Code Point', 'Category', 'Count', 'Percentage (%)'],
        rows.map((r) => [r.displayLabel, r.codePoint, r.category, r.count, r.percentage])
      ),
    [rows]
  );

  const jsonExport = useMemo(() => JSON.stringify(rows, null, 2), [rows]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
        <div className="flex flex-wrap gap-4">
          <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={caseSensitive}
              onChange={(e) => setCaseSensitive(e.target.checked)}
              className="w-4 h-4 accent-slate-900 dark:accent-blue-500"
            />
            Case-sensitive
          </label>
          <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={ignoreWhitespace}
              onChange={(e) => setIgnoreWhitespace(e.target.checked)}
              className="w-4 h-4 accent-slate-900 dark:accent-blue-500"
            />
            Ignore whitespace
          </label>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="cfc-sort" className="text-xs font-medium text-slate-600 dark:text-slate-300">Sort</label>
          <select
            id="cfc-sort"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className={`${textInputClass} w-auto`}
          >
            <option value="freq-desc">Highest Frequency</option>
            <option value="freq-asc">Lowest Frequency</option>
            <option value="char-asc">Character Order</option>
          </select>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="cfc-in" className={textLabelClass}>Text to analyze</label>
          <TextFileUploadButton onLoaded={(f) => setInput(f.text)} onError={setFileError} />
        </div>
        {fileError && <p className="text-xs text-rose-600 dark:text-rose-400">{fileError}</p>}
        <textarea
          id="cfc-in"
          rows={6}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          className={textAreaClass}
        />
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 max-h-[380px]">
        <table className="w-full text-left border-collapse text-sm">
          <thead className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0">
            <tr className="text-xs text-slate-500 dark:text-slate-400">
              <th className="py-2.5 px-3 font-medium">Character</th>
              <th className="py-2.5 px-3 font-medium">Code Point</th>
              <th className="py-2.5 px-3 font-medium">Category</th>
              <th className="py-2.5 px-3 font-medium text-right">Count</th>
              <th className="py-2.5 px-3 font-medium text-right">Share</th>
              <th className="py-2.5 px-3 font-medium w-40">Distribution</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-6 text-center text-slate-400 text-sm">
                  Enter text above to compute character frequencies.
                </td>
              </tr>
            ) : (
              rows.slice(0, 200).map((row) => (
                <tr key={`${row.codePoint}-${row.displayLabel}`} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                  <td className="py-2 px-3 font-mono font-semibold text-slate-900 dark:text-white">{row.displayLabel}</td>
                  <td className="py-2 px-3 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">{row.codePoint}</td>
                  <td className="py-2 px-3 text-xs text-slate-600 dark:text-slate-300">{row.category}</td>
                  <td className="py-2 px-3 font-mono text-right tabular-nums text-slate-900 dark:text-white">{row.count}</td>
                  <td className="py-2 px-3 font-mono text-right tabular-nums text-slate-600 dark:text-slate-300">{row.percentage.toFixed(2)}%</td>
                  <td className="py-2 px-3">
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-slate-800 dark:bg-blue-500"
                        style={{ width: `${Math.min(100, row.percentage * 2.5)}%` }}
                      />
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <TextActionBar
        copyText={jsonExport}
        copyLabel="Copy JSON"
        downloadFilename="character-frequency.csv"
        downloadContent={csvExport}
        downloadMime="text/csv;charset=utf-8"
        downloadLabel="Download CSV"
        onReset={() => {
          setInput('');
          setFileError('');
        }}
        statsText={`${rows.length} unique character(s)`}
      />
    </div>
  );
}

// 2. Keyword Density Checker
export function KeywordDensityCheckerTool() {
  const [input, setInput] = useState(
    'Writing clear content helps search engines understand your page. Clear content also keeps readers engaged when keywords fit naturally in writing clear guides.'
  );
  const [nGram, setNGram] = useState<1 | 2 | 3>(1);
  const [ignoreStopWords, setIgnoreStopWords] = useState(true);
  const [stopWordLang, setStopWordLang] = useState<'en' | 'vi' | 'both'>('both');
  const [minWordLength, setMinWordLength] = useState(2);
  const [fileError, setFileError] = useState('');

  const result = useMemo(
    () =>
      analyzeKeywordDensity(input, {
        nGram,
        ignoreStopWords,
        stopWordLang,
        minWordLength,
        limit: 100,
      }),
    [input, nGram, ignoreStopWords, stopWordLang, minWordLength]
  );

  const csvExport = useMemo(
    () =>
      rowsToCsv(
        ['Keyword / Phrase', 'Occurrences', 'Density (%)'],
        result.items.map((item) => [item.keyword, item.count, item.densityPct])
      ),
    [result]
  );

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
        <div className="space-y-1">
          <label htmlFor="kdc-ngram" className="text-xs font-medium text-slate-600 dark:text-slate-300">Phrase length</label>
          <select id="kdc-ngram" value={nGram} onChange={(e) => setNGram(Number(e.target.value) as 1 | 2 | 3)} className={textInputClass}>
            <option value={1}>1-Word Keywords</option>
            <option value={2}>2-Word Phrases (Bigrams)</option>
            <option value={3}>3-Word Phrases (Trigrams)</option>
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor="kdc-stop" className="text-xs font-medium text-slate-600 dark:text-slate-300">Stop-word filter</label>
          <select id="kdc-stop" value={stopWordLang} onChange={(e) => setStopWordLang(e.target.value as 'en' | 'vi' | 'both')} className={textInputClass}>
            <option value="both">English + Vietnamese</option>
            <option value="en">English only</option>
            <option value="vi">Vietnamese only</option>
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor="kdc-min" className="text-xs font-medium text-slate-600 dark:text-slate-300">Min word length</label>
          <input
            id="kdc-min"
            type="number"
            min={1}
            max={12}
            value={minWordLength}
            onChange={(e) => setMinWordLength(Math.max(1, Number(e.target.value) || 1))}
            className={`${textInputClass} font-mono tabular-nums`}
          />
        </div>

        <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 pb-2 cursor-pointer">
          <input
            type="checkbox"
            checked={ignoreStopWords}
            onChange={(e) => setIgnoreStopWords(e.target.checked)}
            className="w-4 h-4 accent-slate-900 dark:accent-blue-500"
          />
          Exclude stop words
        </label>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="kdc-in" className={textLabelClass}>Article or page copy</label>
          <TextFileUploadButton onLoaded={(f) => setInput(f.text)} onError={setFileError} />
        </div>
        {fileError && <p className="text-xs text-rose-600 dark:text-rose-400">{fileError}</p>}
        <textarea id="kdc-in" rows={7} value={input} onChange={(e) => setInput(e.target.value)} className={textAreaClass} />
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 max-h-[360px]">
        <table className="w-full text-left border-collapse text-sm">
          <thead className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0">
            <tr className="text-xs text-slate-500 dark:text-slate-400">
              <th className="py-2.5 px-3 font-medium">#</th>
              <th className="py-2.5 px-3 font-medium">Keyword / Phrase</th>
              <th className="py-2.5 px-3 font-medium text-right">Count</th>
              <th className="py-2.5 px-3 font-medium text-right">Density</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {result.items.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-6 text-center text-slate-400">
                  No matching keywords found with current filters.
                </td>
              </tr>
            ) : (
              result.items.map((item, idx) => (
                <tr key={item.keyword} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                  <td className="py-2 px-3 font-mono text-xs text-slate-400 tabular-nums">{idx + 1}</td>
                  <td className="py-2 px-3 font-medium text-slate-900 dark:text-white">{item.keyword}</td>
                  <td className="py-2 px-3 font-mono text-right tabular-nums">{item.count}</td>
                  <td className="py-2 px-3 font-mono text-right tabular-nums text-slate-600 dark:text-slate-300">{item.densityPct.toFixed(2)}%</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <TextActionBar
        copyText={JSON.stringify(result.items, null, 2)}
        copyLabel="Copy JSON"
        downloadFilename="keyword-density.csv"
        downloadContent={csvExport}
        downloadMime="text/csv;charset=utf-8"
        downloadLabel="Download CSV"
        onReset={() => {
          setInput('');
          setFileError('');
        }}
        statsText={`${result.totalWords} total words · ${result.items.length} unique keyword(s) shown`}
      />
    </div>
  );
}

// 3. Reading Time Calculator
export function ReadingTimeCalculatorTool() {
  const [input, setInput] = useState(
    'Paste an essay, blog post, or speech script here to calculate reading and speaking durations across customizable words-per-minute speeds.'
  );
  const [wpm, setWpm] = useState(200);
  const [speakingWpm, setSpeakingWpm] = useState(130);
  const [fileError, setFileError] = useState('');

  const words = useMemo(() => tokenizeWords(input), [input]);
  const wordCount = words.length;
  const readingSec = wordCount === 0 ? 0 : Math.round((wordCount / Math.max(50, wpm)) * 60);
  const speakingSec = wordCount === 0 ? 0 : Math.round((wordCount / Math.max(50, speakingWpm)) * 60);

  const presets = [
    { label: 'Slow / Technical (150 WPM)', value: 150 },
    { label: 'Average Adult (200 WPM)', value: 200 },
    { label: 'Fast Reader (275 WPM)', value: 275 },
    { label: 'Skimming (380 WPM)', value: 380 },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="rtc-wpm" className={textLabelClass}>Reading speed (WPM)</label>
            <span className="font-mono text-sm font-semibold tabular-nums">{wpm} WPM</span>
          </div>
          <input
            id="rtc-wpm"
            type="range"
            min={80}
            max={450}
            step={5}
            value={wpm}
            onChange={(e) => setWpm(Number(e.target.value))}
            className="w-full accent-slate-900 dark:accent-blue-500"
          />
          <div className="flex flex-wrap gap-1.5">
            {presets.map((p) => (
              <button
                key={p.value}
                type="button"
                onClick={() => setWpm(p.value)}
                className={`px-2.5 py-1 text-xs rounded-md border cursor-pointer ${
                  wpm === p.value
                    ? 'bg-slate-900 dark:bg-blue-600 text-white border-slate-900 dark:border-blue-600'
                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="rtc-swpm" className={textLabelClass}>Speaking / Presentation speed (WPM)</label>
            <span className="font-mono text-sm font-semibold tabular-nums">{speakingWpm} WPM</span>
          </div>
          <input
            id="rtc-swpm"
            type="range"
            min={80}
            max={220}
            step={5}
            value={speakingWpm}
            onChange={(e) => setSpeakingWpm(Number(e.target.value))}
            className="w-full accent-slate-900 dark:accent-blue-500"
          />
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Typical presentation pace ranges between 110 and 150 words per minute.
          </p>
        </div>
      </div>

      <TextMetricGrid
        items={[
          { label: 'Total Words', value: wordCount.toLocaleString() },
          { label: 'Estimated Reading Time', value: formatDurationSeconds(readingSec), sub: `at ${wpm} WPM` },
          { label: 'Estimated Speaking Time', value: formatDurationSeconds(speakingSec), sub: `at ${speakingWpm} WPM` },
          { label: 'Characters', value: input.length.toLocaleString() },
        ]}
      />

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="rtc-in" className={textLabelClass}>Your content</label>
          <TextFileUploadButton onLoaded={(f) => setInput(f.text)} onError={setFileError} />
        </div>
        {fileError && <p className="text-xs text-rose-600 dark:text-rose-400">{fileError}</p>}
        <textarea id="rtc-in" rows={9} value={input} onChange={(e) => setInput(e.target.value)} className={textAreaClass} />
      </div>

      <TextNoticeBanner>
        Reading and speaking durations are practical estimates (<span className="font-mono">words / WPM</span>). Dense technical material, charts, or unfamiliar vocabulary can increase actual reading time.
      </TextNoticeBanner>

      <TextActionBar
        copyText={`Words: ${wordCount}\nReading time (${wpm} WPM): ${formatDurationSeconds(readingSec)}\nSpeaking time (${speakingWpm} WPM): ${formatDurationSeconds(speakingSec)}`}
        copyLabel="Copy Summary"
        onReset={() => {
          setInput('');
          setFileError('');
        }}
        statsText={`${wordCount} words counted`}
      />
    </div>
  );
}

// 4. Text Statistics Analyzer
export function TextStatisticsAnalyzerTool() {
  const [input, setInput] = useState(
    'Dr. Minh reviewed 3.14 reports today! Clear writing improves clarity and comprehension.\n\nSecond paragraph adds extra depth, vocabulary variety, and measurable structure.'
  );
  const [wpm, setWpm] = useState(200);
  const [fileError, setFileError] = useState('');

  const stats = useMemo(() => analyzeTextStatistics(input, wpm), [input, wpm]);
  const jsonExport = useMemo(() => JSON.stringify(stats, null, 2), [stats]);

  return (
    <div className="space-y-5">
      <TextMetricGrid
        items={[
          { label: 'Words', value: stats.words.toLocaleString() },
          { label: 'Unique Words', value: stats.uniqueWords.toLocaleString(), sub: `${stats.lexicalDiversityPct}% lexical diversity` },
          { label: 'Characters', value: stats.characters.toLocaleString(), sub: `${stats.charactersNoSpaces.toLocaleString()} no spaces` },
          { label: 'UTF-8 Size', value: `${stats.utf8Bytes.toLocaleString()} B`, sub: `${stats.graphemes} graphemes` },
          { label: 'Sentences', value: stats.sentences.toLocaleString(), sub: `${stats.avgWordsPerSentence} avg words` },
          { label: 'Paragraphs', value: stats.paragraphs.toLocaleString(), sub: `${stats.nonEmptyLines} non-empty lines` },
          { label: 'Avg Word Length', value: `${stats.avgWordLength} chars`, sub: stats.longestWord ? `Longest: ${stats.longestWord}` : undefined },
          { label: 'Reading Time', value: formatDurationSeconds(stats.readingSeconds), sub: `Speaking: ${formatDurationSeconds(stats.speakingSeconds)}` },
        ]}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <label htmlFor="tsa-wpm" className="text-xs font-medium text-slate-600 dark:text-slate-300">Reading WPM</label>
          <input
            id="tsa-wpm"
            type="number"
            min={50}
            max={600}
            value={wpm}
            onChange={(e) => setWpm(Math.max(50, Number(e.target.value) || 200))}
            className={`${textInputClass} w-24 font-mono tabular-nums`}
          />
        </div>
        <TextFileUploadButton onLoaded={(f) => setInput(f.text)} onError={setFileError} />
      </div>

      {fileError && <p className="text-xs text-rose-600 dark:text-rose-400">{fileError}</p>}

      <textarea
        rows={9}
        value={input}
        onChange={(e) => setInput(e.target.value)}
        aria-label="Text for detailed statistical analysis"
        placeholder="Paste text to compute complete metrics..."
        className={textAreaClass}
      />

      <TextNoticeBanner>
        Longest word: <span className="font-mono font-medium">{stats.longestWord || '—'}</span> · Shortest word:{' '}
        <span className="font-mono font-medium">{stats.shortestWord || '—'}</span> · Total lines:{' '}
        <span className="font-mono font-medium">{stats.lines}</span>.
      </TextNoticeBanner>

      <TextActionBar
        copyText={jsonExport}
        copyLabel="Copy JSON Report"
        downloadFilename="text-statistics.json"
        downloadContent={jsonExport}
        downloadMime="application/json;charset=utf-8"
        downloadLabel="Download JSON"
        onReset={() => {
          setInput('');
          setFileError('');
        }}
        statsText={`${stats.words} words · ${stats.sentences} sentences · ${stats.paragraphs} paragraphs`}
      />
    </div>
  );
}

// 5. Sentence Counter
export function SentenceCounterTool() {
  const [input, setInput] = useState(
    'Dr. Smith visited St. Jude Hospital on Jan. 5th. The bill was $42.50! Did everything go smoothly? Yes, e.g. the lab tests completed fast.'
  );
  const [fileError, setFileError] = useState('');

  const sentences = useMemo(() => segmentSentences(input), [input]);
  const metrics = useMemo(() => {
    const wordCounts = sentences.map((s) => tokenizeWords(s).length);
    const totalWords = wordCounts.reduce((a, b) => a + b, 0);
    const avgWords = sentences.length ? (totalWords / sentences.length).toFixed(1) : '0';
    const longest = sentences.reduce((a, b) => (b.length > a.length ? b : a), '');
    const shortest = sentences.reduce((a, b) => (!a || b.length < a.length ? b : a), '');
    return { wordCounts, avgWords, longest, shortest };
  }, [sentences]);

  return (
    <div className="space-y-5">
      <TextMetricGrid
        items={[
          { label: 'Sentences', value: sentences.length },
          { label: 'Avg Words / Sentence', value: metrics.avgWords },
          { label: 'Shortest Sentence', value: metrics.shortest ? `${tokenizeWords(metrics.shortest).length} words` : '0' },
          { label: 'Longest Sentence', value: metrics.longest ? `${tokenizeWords(metrics.longest).length} words` : '0' },
        ]}
      />

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="sc-in" className={textLabelClass}>Text input</label>
          <TextFileUploadButton onLoaded={(f) => setInput(f.text)} onError={setFileError} />
        </div>
        {fileError && <p className="text-xs text-rose-600 dark:text-rose-400">{fileError}</p>}
        <textarea id="sc-in" rows={7} value={input} onChange={(e) => setInput(e.target.value)} className={textAreaClass} />
      </div>

      {sentences.length > 0 && (
        <div className="space-y-2 max-h-72 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
          {sentences.map((s, idx) => (
            <div key={`${idx}-${s.slice(0, 12)}`} className="p-3 flex items-start justify-between gap-3 text-sm">
              <div className="flex items-start gap-2.5">
                <span className="font-mono text-xs text-slate-400 tabular-nums mt-0.5">{idx + 1}.</span>
                <span className="text-slate-800 dark:text-slate-200">{s}</span>
              </div>
              <span className="font-mono text-xs text-slate-500 shrink-0 tabular-nums">
                {metrics.wordCounts[idx]} words
              </span>
            </div>
          ))}
        </div>
      )}

      <TextNoticeBanner>
        Abbreviation-aware segmentation protects common prefixes (<span className="font-mono">Dr., Mr., e.g., i.e.</span>) and decimal numbers (<span className="font-mono">42.50</span>) from false sentence breaks. Heuristic segmentation may still differ on rare acronyms.
      </TextNoticeBanner>

      <TextActionBar
        copyText={sentences.map((s, i) => `${i + 1}. ${s}`).join('\n')}
        copyLabel="Copy Numbered Sentences"
        onReset={() => {
          setInput('');
          setFileError('');
        }}
        statsText={`${sentences.length} sentence(s) detected`}
      />
    </div>
  );
}

// 6. Paragraph Counter
export function ParagraphCounterTool() {
  const [input, setInput] = useState(
    'First paragraph introducing the topic clearly and setting context for readers.\n\nSecond paragraph breaking down practical steps. Each step stays concise.\n\nThird paragraph wrapping up with clear next actions.'
  );
  const [mode, setMode] = useState<'blank-line' | 'single-newline'>('blank-line');
  const [fileError, setFileError] = useState('');

  const paragraphs = useMemo(() => segmentParagraphs(input, mode), [input, mode]);
  const counts = useMemo(
    () => paragraphs.map((p) => ({ words: tokenizeWords(p).length, sentences: segmentSentences(p).length, chars: p.length })),
    [paragraphs]
  );

  const avgWords =
    paragraphs.length === 0
      ? '0'
      : (counts.reduce((sum, c) => sum + c.words, 0) / paragraphs.length).toFixed(1);

  return (
    <div className="space-y-5">
      <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
        {(
          [
            { id: 'blank-line', label: 'Split on Blank Lines' },
            { id: 'single-newline', label: 'Split Every Newline' },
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

      <TextMetricGrid
        items={[
          { label: 'Paragraphs', value: paragraphs.length },
          { label: 'Avg Words / Paragraph', value: avgWords },
          { label: 'Total Words', value: counts.reduce((a, b) => a + b.words, 0) },
          { label: 'Total Sentences', value: counts.reduce((a, b) => a + b.sentences, 0) },
        ]}
      />

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="pc-in" className={textLabelClass}>Document text</label>
          <TextFileUploadButton onLoaded={(f) => setInput(f.text)} onError={setFileError} />
        </div>
        {fileError && <p className="text-xs text-rose-600 dark:text-rose-400">{fileError}</p>}
        <textarea id="pc-in" rows={7} value={input} onChange={(e) => setInput(e.target.value)} className={textAreaClass} />
      </div>

      {paragraphs.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 max-h-64">
          <table className="w-full text-left border-collapse text-sm">
            <thead className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
              <tr className="text-xs text-slate-500 dark:text-slate-400">
                <th className="py-2 px-3 font-medium">Para #</th>
                <th className="py-2 px-3 font-medium">Preview</th>
                <th className="py-2 px-3 font-medium text-right">Words</th>
                <th className="py-2 px-3 font-medium text-right">Sentences</th>
                <th className="py-2 px-3 font-medium text-right">Chars</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {paragraphs.map((p, idx) => (
                <tr key={idx}>
                  <td className="py-2 px-3 font-mono text-xs text-slate-400 tabular-nums">{idx + 1}</td>
                  <td className="py-2 px-3 text-slate-800 dark:text-slate-200 max-w-md truncate">{p}</td>
                  <td className="py-2 px-3 font-mono text-right tabular-nums">{counts[idx].words}</td>
                  <td className="py-2 px-3 font-mono text-right tabular-nums">{counts[idx].sentences}</td>
                  <td className="py-2 px-3 font-mono text-right tabular-nums">{counts[idx].chars}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <TextActionBar
        copyText={paragraphs.map((p, i) => `Paragraph ${i + 1} (${counts[i].words} words): ${p}`).join('\n\n')}
        copyLabel="Copy Breakdown"
        onReset={() => {
          setInput('');
          setFileError('');
        }}
        statsText={`${paragraphs.length} paragraph(s) found`}
      />
    </div>
  );
}

// 7. Readability & Grade Level Checker (Replacement non-overlapping tool)
export function ReadabilityScoreCheckerTool() {
  const [input, setInput] = useState(
    'Plain language helps readers understand ideas quickly. Short sentences and familiar words keep technical guides easy to scan.'
  );
  const [fileError, setFileError] = useState('');

  const stats = useMemo(() => analyzeTextStatistics(input, 200), [input]);

  const easeBand =
    stats.words === 0
      ? 'Enter text to measure'
      : stats.fleschReadingEase >= 80
      ? 'Very Easy (5th–6th grade)'
      : stats.fleschReadingEase >= 60
      ? 'Standard / Plain (7th–9th grade)'
      : stats.fleschReadingEase >= 40
      ? 'Moderately Difficult (High school / College)'
      : 'Complex / Academic';

  return (
    <div className="space-y-5">
      <TextMetricGrid
        items={[
          { label: 'Flesch Reading Ease', value: stats.fleschReadingEase, sub: easeBand },
          { label: 'Flesch-Kincaid Grade', value: stats.fleschKincaidGrade, sub: 'Estimated US school grade' },
          { label: 'Gunning Fog Index', value: stats.gunningFogIndex, sub: 'Years of education heuristic' },
          { label: 'Estimated Syllables', value: stats.estimatedSyllables.toLocaleString(), sub: `${stats.avgWordsPerSentence} words / sentence` },
        ]}
      />

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="rsc-text" className={textLabelClass}>Text to evaluate</label>
          <TextFileUploadButton onLoaded={(f) => setInput(f.text)} onError={setFileError} />
        </div>
        {fileError && <p className="text-xs text-rose-600 dark:text-rose-400">{fileError}</p>}
        <textarea id="rsc-text" rows={9} value={input} onChange={(e) => setInput(e.target.value)} className={textAreaClass} />
      </div>

      <TextNoticeBanner tone="warning">
        Flesch Reading Ease, Flesch-Kincaid Grade, and Gunning Fog formulas are calibrated for English syllable counting and sentence length heuristics; treat results on non-English or code-heavy text as approximate only.
      </TextNoticeBanner>

      <TextActionBar
        copyText={`Flesch Reading Ease: ${stats.fleschReadingEase} (${easeBand})\nFlesch-Kincaid Grade: ${stats.fleschKincaidGrade}\nGunning Fog Index: ${stats.gunningFogIndex}\nWords: ${stats.words} · Sentences: ${stats.sentences}`}
        copyLabel="Copy Readability Report"
        onReset={() => {
          setInput('');
          setFileError('');
        }}
        statsText={`${stats.words} words · ${stats.sentences} sentences`}
      />
    </div>
  );
}
