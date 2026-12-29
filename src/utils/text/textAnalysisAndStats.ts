/**
 * Text Analysis & Statistics Engine:
 * Unicode/English/Vietnamese word tokenization, abbreviation-safe sentence segmentation,
 * paragraph analysis, reading/speaking time, character frequency, keyword density (n-grams),
 * and readability scoring (Flesch, Flesch-Kincaid, Gunning Fog).
 */

import { splitGraphemes } from './textNormalization';

const ABBREVIATIONS = new Set([
  'mr', 'mrs', 'ms', 'dr', 'prof', 'sr', 'jr', 'st', 'vs', 'etc', 'eg', 'ie',
  'e.g', 'i.e', 'u.s', 'u.k', 'inc', 'ltd', 'corp', 'fig', 'no', 'vol', 'pp',
  'tp', 'th.s', 'ts', 'pgs', 'gs', 'bs', 'ks', 'cn',
]);

export function tokenizeWords(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  const IntlAny = Intl as unknown as {
    Segmenter?: new (
      locale?: string,
      options?: { granularity: 'grapheme' | 'word' | 'sentence' }
    ) => { segment(input: string): Iterable<{ segment: string; isWordLike?: boolean }> };
  };

  if (typeof IntlAny.Segmenter === 'function') {
    const seg = new IntlAny.Segmenter(undefined, { granularity: 'word' });
    const raw = Array.from(seg.segment(trimmed));
    // Re-join English contractions like don't / it's where Segmenter might split apostrophe
    const words: string[] = [];
    for (let i = 0; i < raw.length; i++) {
      const cur = raw[i];
      if (!cur.isWordLike) continue;
      if (
        i + 2 < raw.length &&
        (raw[i + 1].segment === "'" || raw[i + 1].segment === '’') &&
        raw[i + 2].isWordLike
      ) {
        words.push(`${cur.segment}${raw[i + 1].segment}${raw[i + 2].segment}`);
        i += 2;
      } else {
        words.push(cur.segment);
      }
    }
    return words;
  }

  return trimmed.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) || [];
}

export function segmentSentences(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  // Mask decimal numbers (3.14) and dotted abbreviations (e.g., Mr., Dr.) before splitting
  const DOT_PLACEHOLDER = '\uE000';
  let masked = trimmed
    .replace(/(\d)\.(\d)/g, `$1${DOT_PLACEHOLDER}$2`)
    .replace(/\b([A-Za-zÀ-ỹ]{1,5})\./g, (full, stem: string) => {
      return ABBREVIATIONS.has(stem.toLowerCase()) ? `${stem}${DOT_PLACEHOLDER}` : full;
    })
    .replace(/\b(e\.g|i\.e|U\.S|U\.K)\./gi, (full) => full.replace(/\./g, DOT_PLACEHOLDER));

  const chunks = masked
    .split(/(?<=[.!?…]+)(?:\s+|$)|(?:\r?\n){2,}/)
    .map((s) => s.replace(new RegExp(DOT_PLACEHOLDER, 'g'), '.').trim())
    .filter((s) => /[\p{L}\p{N}]/u.test(s));

  return chunks;
}

export function segmentParagraphs(
  text: string,
  mode: 'blank-line' | 'single-newline' = 'blank-line'
): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  const splitter = mode === 'blank-line' ? /\r?\n\s*\r?\n/ : /\r?\n/;
  return trimmed
    .split(splitter)
    .map((p) => p.trim())
    .filter(Boolean);
}

export function estimateSyllablesEnglish(word: string): number {
  const clean = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!clean) return 1;
  if (clean.length <= 3) return 1;
  const trimmed = clean.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
  const matches = trimmed.match(/[aeiouy]{1,2}/g);
  return Math.max(1, matches ? matches.length : 1);
}

export interface TextStatisticsResult {
  characters: number;
  charactersNoSpaces: number;
  graphemes: number;
  utf8Bytes: number;
  words: number;
  uniqueWords: number;
  lexicalDiversityPct: number;
  sentences: number;
  paragraphs: number;
  lines: number;
  nonEmptyLines: number;
  avgWordLength: number;
  avgWordsPerSentence: number;
  avgSentenceCharLength: number;
  longestWord: string;
  shortestWord: string;
  readingSeconds: number;
  speakingSeconds: number;
  estimatedSyllables: number;
  fleschReadingEase: number;
  fleschKincaidGrade: number;
  gunningFogIndex: number;
}

export function analyzeTextStatistics(text: string, wpm = 200): TextStatisticsResult {
  const graphemes = splitGraphemes(text);
  const wordsArr = tokenizeWords(text);
  const sentencesArr = segmentSentences(text);
  const paragraphsArr = segmentParagraphs(text, 'blank-line');
  const linesArr = text ? text.split(/\r?\n/) : [];
  const nonEmptyLines = linesArr.filter((l) => l.trim().length > 0).length;
  const utf8Bytes = new TextEncoder().encode(text).length;

  const lowerWords = wordsArr.map((w) => w.toLowerCase());
  const uniqueSet = new Set(lowerWords);
  const wordCount = wordsArr.length;
  const sentenceCount = sentencesArr.length;

  let totalWordChars = 0;
  let longestWord = '';
  let shortestWord = '';
  let totalSyllables = 0;
  let complexWords = 0;

  for (const w of wordsArr) {
    const gLen = splitGraphemes(w).length;
    totalWordChars += gLen;
    if (!longestWord || gLen > splitGraphemes(longestWord).length) longestWord = w;
    if (!shortestWord || gLen < splitGraphemes(shortestWord).length) shortestWord = w;
    const syl = estimateSyllablesEnglish(w);
    totalSyllables += syl;
    if (syl >= 3) complexWords++;
  }

  const safeWpm = Math.max(50, wpm || 200);
  const readingSeconds = wordCount === 0 ? 0 : Math.round((wordCount / safeWpm) * 60);
  const speakingSeconds = wordCount === 0 ? 0 : Math.round((wordCount / 130) * 60);

  const safeWords = Math.max(1, wordCount);
  const safeSentences = Math.max(1, sentenceCount);
  const avgWordsPerSentence = wordCount === 0 ? 0 : wordCount / safeSentences;
  const avgSyllablesPerWord = wordCount === 0 ? 0 : totalSyllables / safeWords;

  const fleschReadingEase =
    wordCount === 0
      ? 0
      : Math.max(
          0,
          Math.min(100, 206.835 - 1.015 * avgWordsPerSentence - 84.6 * avgSyllablesPerWord)
        );
  const fleschKincaidGrade =
    wordCount === 0
      ? 0
      : Math.max(0, 0.39 * avgWordsPerSentence + 11.8 * avgSyllablesPerWord - 15.59);
  const gunningFogIndex =
    wordCount === 0
      ? 0
      : Math.max(0, 0.4 * (avgWordsPerSentence + 100 * (complexWords / safeWords)));

  return {
    characters: text.length,
    charactersNoSpaces: text.replace(/\s/g, '').length,
    graphemes: graphemes.length,
    utf8Bytes,
    words: wordCount,
    uniqueWords: uniqueSet.size,
    lexicalDiversityPct: wordCount === 0 ? 0 : Number(((uniqueSet.size / wordCount) * 100).toFixed(1)),
    sentences: sentenceCount,
    paragraphs: paragraphsArr.length,
    lines: linesArr.length,
    nonEmptyLines,
    avgWordLength: wordCount === 0 ? 0 : Number((totalWordChars / wordCount).toFixed(2)),
    avgWordsPerSentence: Number(avgWordsPerSentence.toFixed(2)),
    avgSentenceCharLength:
      sentenceCount === 0
        ? 0
        : Number((sentencesArr.reduce((acc, s) => acc + s.length, 0) / sentenceCount).toFixed(1)),
    longestWord,
    shortestWord,
    readingSeconds,
    speakingSeconds,
    estimatedSyllables: totalSyllables,
    fleschReadingEase: Number(fleschReadingEase.toFixed(1)),
    fleschKincaidGrade: Number(fleschKincaidGrade.toFixed(1)),
    gunningFogIndex: Number(gunningFogIndex.toFixed(1)),
  };
}

export interface CharacterFrequencyRow {
  char: string;
  displayLabel: string;
  codePoint: string;
  count: number;
  percentage: number;
  category: 'Letter' | 'Digit' | 'Whitespace' | 'Punctuation' | 'Symbol';
}

export function analyzeCharacterFrequency(
  text: string,
  options: {
    caseSensitive?: boolean;
    ignoreWhitespace?: boolean;
    sortBy?: 'freq-desc' | 'freq-asc' | 'char-asc';
  } = {}
): CharacterFrequencyRow[] {
  const { caseSensitive = true, ignoreWhitespace = false, sortBy = 'freq-desc' } = options;
  if (!text) return [];

  const tokens = splitGraphemes(text);
  const counts = new Map<string, number>();
  let total = 0;

  for (const raw of tokens) {
    if (ignoreWhitespace && /\s/.test(raw)) continue;
    const key = caseSensitive ? raw : raw.toLowerCase();
    counts.set(key, (counts.get(key) || 0) + 1);
    total++;
  }

  const categorize = (ch: string): CharacterFrequencyRow['category'] => {
    if (/\s/.test(ch)) return 'Whitespace';
    if (/\p{L}/u.test(ch)) return 'Letter';
    if (/\p{N}/u.test(ch)) return 'Digit';
    if (/\p{P}/u.test(ch)) return 'Punctuation';
    return 'Symbol';
  };

  const labelFor = (ch: string): string => {
    if (ch === ' ') return 'Space';
    if (ch === '\n') return 'Newline (\\n)';
    if (ch === '\r') return 'CR (\\r)';
    if (ch === '\t') return 'Tab (\\t)';
    return ch;
  };

  const rows: CharacterFrequencyRow[] = Array.from(counts.entries()).map(([ch, count]) => {
    const cp = ch.codePointAt(0);
    return {
      char: ch,
      displayLabel: labelFor(ch),
      codePoint: cp !== undefined ? `U+${cp.toString(16).toUpperCase().padStart(4, '0')}` : '-',
      count,
      percentage: total === 0 ? 0 : Number(((count / total) * 100).toFixed(2)),
      category: categorize(ch),
    };
  });

  if (sortBy === 'freq-desc') rows.sort((a, b) => b.count - a.count || a.char.localeCompare(b.char));
  else if (sortBy === 'freq-asc') rows.sort((a, b) => a.count - b.count || a.char.localeCompare(b.char));
  else rows.sort((a, b) => a.char.localeCompare(b.char));

  return rows;
}

const STOP_WORDS_EN = new Set([
  'the', 'be', 'to', 'of', 'and', 'a', 'in', 'that', 'have', 'i', 'it', 'for', 'not', 'on', 'with',
  'he', 'as', 'you', 'do', 'at', 'this', 'but', 'his', 'by', 'from', 'they', 'we', 'say', 'her',
  'she', 'or', 'an', 'will', 'my', 'one', 'all', 'would', 'there', 'their', 'what', 'so', 'up',
  'out', 'if', 'about', 'who', 'get', 'which', 'go', 'me', 'when', 'make', 'can', 'like', 'time',
  'no', 'just', 'him', 'know', 'take', 'into', 'your', 'good', 'some', 'could', 'them', 'see',
  'other', 'than', 'then', 'now', 'look', 'only', 'come', 'its', 'over', 'think', 'also', 'back',
  'after', 'use', 'two', 'how', 'our', 'work', 'first', 'well', 'way', 'even', 'new', 'want',
  'because', 'any', 'these', 'give', 'day', 'most', 'us', 'is', 'are', 'was', 'were', 'been',
  'has', 'had', 'am',
]);

const STOP_WORDS_VI = new Set([
  'và', 'của', 'là', 'có', 'trong', 'cho', 'được', 'với', 'một', 'những', 'các', 'này', 'đó',
  'khi', 'để', 'như', 'không', 'từ', 'trên', 'tại', 'về', 'cũng', 'nhưng', 'hoặc', 'nếu', 'thì',
  'mà', 'bởi', 'vì', 'đã', 'đang', 'sẽ', 'rất', 'hơn', 'nhiều', 'làm', 'người', 'theo',
]);

export interface KeywordDensityRow {
  keyword: string;
  count: number;
  densityPct: number;
}

export function analyzeKeywordDensity(
  text: string,
  options: {
    nGram?: 1 | 2 | 3;
    ignoreStopWords?: boolean;
    stopWordLang?: 'en' | 'vi' | 'both';
    minWordLength?: number;
    limit?: number;
  } = {}
): {
  totalWords: number;
  totalGrams: number;
  items: KeywordDensityRow[];
} {
  const {
    nGram = 1,
    ignoreStopWords = true,
    stopWordLang = 'both',
    minWordLength = 1,
    limit = 50,
  } = options;

  const rawWords = tokenizeWords(text).map((w) => w.toLowerCase());
  if (rawWords.length === 0) return { totalWords: 0, totalGrams: 0, items: [] };

  const isStopWord = (w: string): boolean => {
    if (!ignoreStopWords) return false;
    if (stopWordLang === 'en') return STOP_WORDS_EN.has(w);
    if (stopWordLang === 'vi') return STOP_WORDS_VI.has(w);
    return STOP_WORDS_EN.has(w) || STOP_WORDS_VI.has(w);
  };

  const counts = new Map<string, number>();
  let totalGrams = 0;

  if (nGram === 1) {
    for (const w of rawWords) {
      if (w.length < minWordLength || isStopWord(w)) continue;
      counts.set(w, (counts.get(w) || 0) + 1);
      totalGrams++;
    }
  } else {
    for (let i = 0; i <= rawWords.length - nGram; i++) {
      const slice = rawWords.slice(i, i + nGram);
      if (slice.some((w) => w.length < minWordLength)) continue;
      if (ignoreStopWords && slice.every(isStopWord)) continue;
      const phrase = slice.join(' ');
      counts.set(phrase, (counts.get(phrase) || 0) + 1);
      totalGrams++;
    }
  }

  const denominator = Math.max(1, nGram === 1 ? totalGrams : rawWords.length - nGram + 1);
  const items: KeywordDensityRow[] = Array.from(counts.entries())
    .map(([keyword, count]) => ({
      keyword,
      count,
      densityPct: Number(((count / denominator) * 100).toFixed(2)),
    }))
    .sort((a, b) => b.count - a.count || a.keyword.localeCompare(b.keyword))
    .slice(0, limit);

  return {
    totalWords: rawWords.length,
    totalGrams,
    items,
  };
}

export function formatDurationSeconds(seconds: number): string {
  if (seconds <= 0) return '0 sec';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  const parts: string[] = [];
  if (hrs > 0) parts.push(`${hrs} hr`);
  if (mins > 0) parts.push(`${mins} min`);
  if (secs > 0 || parts.length === 0) parts.push(`${secs} sec`);
  return parts.join(' ');
}
