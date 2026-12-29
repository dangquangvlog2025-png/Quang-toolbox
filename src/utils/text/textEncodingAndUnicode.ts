/**
 * Encoding & Unicode Inspection Utilities:
 * International Morse Code, NATO Phonetic Alphabet, Unicode Code-Point Inspector,
 * and Text Columns / Delimiter Formatter.
 */

import { splitGraphemes, stripVietnameseDiacritics } from './textNormalization';

export const MORSE_TABLE: Record<string, string> = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....',
  I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.',
  Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-',
  Y: '-.--', Z: '--..',
  '0': '-----', '1': '.----', '2': '..---', '3': '...--', '4': '....-',
  '5': '.....', '6': '-....', '7': '--...', '8': '---..', '9': '----.',
  '.': '.-.-.-', ',': '--..--', '?': '..--..', "'": '.----.', '!': '-.-.--',
  '/': '-..-.', '(': '-.--.', ')': '-.--.-', '&': '.-...', ':': '---...',
  ';': '-.-.-.', '=': '-...-', '+': '.-.-.', '-': '-....-', '_': '..--.-',
  '"': '.-..-.', '$': '...-..-', '@': '.--.-.',
};

const REVERSE_MORSE_TABLE: Record<string, string> = Object.entries(MORSE_TABLE).reduce(
  (acc, [ch, code]) => {
    acc[code] = ch;
    return acc;
  },
  {} as Record<string, string>
);

export function textToMorse(
  text: string,
  options: {
    letterSeparator?: string;
    wordSeparator?: string;
    transliterateAccents?: boolean;
  } = {}
): {
  output: string;
  unmapped: string[];
  transliteratedUsed: boolean;
} {
  const {
    letterSeparator = ' ',
    wordSeparator = ' / ',
    transliterateAccents = false,
  } = options;

  if (!text.trim()) return { output: '', unmapped: [], transliteratedUsed: false };

  let source = text;
  let transliteratedUsed = false;
  if (transliterateAccents) {
    const stripped = stripVietnameseDiacritics(text);
    if (stripped !== text) transliteratedUsed = true;
    source = stripped;
  }

  const unmappedSet = new Set<string>();
  const words = source.trim().split(/\s+/);
  const encodedWords: string[] = [];

  for (const word of words) {
    const letters: string[] = [];
    for (const ch of Array.from(word.toUpperCase())) {
      const code = MORSE_TABLE[ch];
      if (code) {
        letters.push(code);
      } else {
        unmappedSet.add(ch);
      }
    }
    if (letters.length > 0) encodedWords.push(letters.join(letterSeparator));
  }

  return {
    output: encodedWords.join(wordSeparator),
    unmapped: Array.from(unmappedSet),
    transliteratedUsed,
  };
}

export function morseToText(morse: string): {
  output: string;
  invalidTokens: string[];
} {
  const trimmed = morse.trim();
  if (!trimmed) return { output: '', invalidTokens: [] };

  // Normalize unicode dots/dashes if pasted from rich text
  const normalized = trimmed
    .replace(/[·•]/g, '.')
    .replace(/[—–−]/g, '-');

  const invalidSet = new Set<string>();
  const wordGroups = normalized.split(/\s*\/\s*|\s{3,}/);
  const decodedWords: string[] = [];

  for (const group of wordGroups) {
    const tokens = group.trim().split(/\s+/).filter(Boolean);
    const chars: string[] = [];
    for (const tok of tokens) {
      const ch = REVERSE_MORSE_TABLE[tok];
      if (ch) {
        chars.push(ch);
      } else {
        invalidSet.add(tok);
        chars.push('?');
      }
    }
    if (chars.length > 0) decodedWords.push(chars.join(''));
  }

  return {
    output: decodedWords.join(' '),
    invalidTokens: Array.from(invalidSet),
  };
}

export const NATO_ALPHABET: Record<string, string> = {
  A: 'Alfa', B: 'Bravo', C: 'Charlie', D: 'Delta', E: 'Echo', F: 'Foxtrot', G: 'Golf',
  H: 'Hotel', I: 'India', J: 'Juliett', K: 'Kilo', L: 'Lima', M: 'Mike', N: 'November',
  O: 'Oscar', P: 'Papa', Q: 'Quebec', R: 'Romeo', S: 'Sierra', T: 'Tango', U: 'Uniform',
  V: 'Victor', W: 'Whiskey', X: 'X-ray', Y: 'Yankee', Z: 'Zulu',
  '0': 'Zero', '1': 'One', '2': 'Two', '3': 'Three', '4': 'Four',
  '5': 'Five', '6': 'Six', '7': 'Seven', '8': 'Eight', '9': 'Nine',
};

const REVERSE_NATO_ALPHABET: Record<string, string> = Object.entries(NATO_ALPHABET).reduce(
  (acc, [ch, word]) => {
    acc[word.toLowerCase()] = ch;
    return acc;
  },
  { alpha: 'A', juliet: 'J', xray: 'X', 'x ray': 'X', niner: '9' } as Record<string, string>
);

export function textToNato(
  text: string,
  options: { includePunctuation?: boolean; wordSeparator?: string } = {}
): {
  output: string;
  unmapped: string[];
} {
  const { includePunctuation = true, wordSeparator = ' / ' } = options;
  if (!text.trim()) return { output: '', unmapped: [] };

  const cleaned = stripVietnameseDiacritics(text);
  const unmappedSet = new Set<string>();
  const words = cleaned.trim().split(/\s+/);
  const outWords: string[] = [];

  for (const w of words) {
    const tokens: string[] = [];
    for (const ch of Array.from(w.toUpperCase())) {
      if (NATO_ALPHABET[ch]) {
        tokens.push(NATO_ALPHABET[ch]);
      } else if (/[.,!?;:\-/@#]/.test(ch)) {
        if (includePunctuation) tokens.push(`[${ch}]`);
      } else {
        unmappedSet.add(ch);
      }
    }
    if (tokens.length > 0) outWords.push(tokens.join(' '));
  }

  return {
    output: outWords.join(wordSeparator),
    unmapped: Array.from(unmappedSet),
  };
}

export function natoToText(nato: string): {
  output: string;
  unknownTokens: string[];
} {
  if (!nato.trim()) return { output: '', unknownTokens: [] };
  const groups = nato.trim().split(/\s*\/\s*|\n+/);
  const unknownSet = new Set<string>();
  const decodedWords: string[] = [];

  for (const group of groups) {
    const parts = group.trim().split(/\s+/).filter(Boolean);
    const chars: string[] = [];
    for (const p of parts) {
      if (p.startsWith('[') && p.endsWith(']') && p.length === 3) {
        chars.push(p[1]);
        continue;
      }
      const mapped = REVERSE_NATO_ALPHABET[p.toLowerCase()];
      if (mapped) chars.push(mapped);
      else {
        unknownSet.add(p);
      }
    }
    if (chars.length > 0) decodedWords.push(chars.join(''));
  }

  return {
    output: decodedWords.join(' '),
    unknownTokens: Array.from(unknownSet),
  };
}

export interface UnicodeScalarInfo {
  index: number;
  char: string;
  display: string;
  codePoint: string;
  decimal: number;
  utf8Hex: string;
  utf16Units: string;
  isSurrogatePair: boolean;
  isCombiningMark: boolean;
  category: string;
}

export function inspectUnicodeText(text: string, limit = 300): {
  totalCodePoints: number;
  totalCodeUnitsUtf16: number;
  totalBytesUtf8: number;
  graphemeCount: number;
  hasSurrogatePairs: boolean;
  truncated: boolean;
  items: UnicodeScalarInfo[];
} {
  const encoder = new TextEncoder();
  const totalBytesUtf8 = encoder.encode(text).length;
  const graphemeCount = splitGraphemes(text).length;
  const codePoints = Array.from(text);

  let hasSurrogatePairs = false;
  const items: UnicodeScalarInfo[] = [];

  for (let i = 0; i < codePoints.length; i++) {
    const ch = codePoints[i];
    const cp = ch.codePointAt(0)!;
    const isSurrogate = cp > 0xffff;
    if (isSurrogate) hasSurrogatePairs = true;

    if (items.length < limit) {
      const utf8Bytes = Array.from(encoder.encode(ch))
        .map((b) => b.toString(16).toUpperCase().padStart(2, '0'))
        .join(' ');
      const utf16: string[] = [];
      for (let u = 0; u < ch.length; u++) {
        utf16.push('0x' + ch.charCodeAt(u).toString(16).toUpperCase().padStart(4, '0'));
      }
      const isCombining = /\p{M}/u.test(ch);
      let category = 'Symbol';
      if (/\p{L}/u.test(ch)) category = 'Letter';
      else if (/\p{M}/u.test(ch)) category = 'Combining Mark';
      else if (/\p{N}/u.test(ch)) category = 'Number';
      else if (/\s/.test(ch)) category = 'Whitespace';
      else if (/\p{P}/u.test(ch)) category = 'Punctuation';
      else if (/\p{C}/u.test(ch)) category = 'Control';

      let display = ch;
      if (ch === ' ') display = '␣ (Space)';
      else if (ch === '\n') display = '↵ (LF)';
      else if (ch === '\r') display = '⇤ (CR)';
      else if (ch === '\t') display = '⇥ (Tab)';
      else if (isCombining) display = `◌${ch}`;

      items.push({
        index: i,
        char: ch,
        display,
        codePoint: `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`,
        decimal: cp,
        utf8Hex: utf8Bytes,
        utf16Units: utf16.join(' '),
        isSurrogatePair: isSurrogate,
        isCombiningMark: isCombining,
        category,
      });
    }
  }

  return {
    totalCodePoints: codePoints.length,
    totalCodeUnitsUtf16: text.length,
    totalBytesUtf8,
    graphemeCount,
    hasSurrogatePairs,
    truncated: codePoints.length > limit,
    items,
  };
}

export type DelimiterOption = 'auto' | ',' | '\t' | '|' | ';' | 'whitespace';
export type TableOutputFormat = 'markdown' | 'aligned' | 'tsv' | 'csv' | 'json';

export function formatTextTable(
  text: string,
  options: {
    delimiter?: DelimiterOption;
    hasHeader?: boolean;
    outputFormat?: TableOutputFormat;
  } = {}
): {
  output: string;
  rowCount: number;
  colCount: number;
  detectedDelimiter: string;
} {
  const { delimiter = 'auto', hasHeader = true, outputFormat = 'markdown' } = options;
  const rawLines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (rawLines.length === 0) {
    return { output: '', rowCount: 0, colCount: 0, detectedDelimiter: ',' };
  }

  let effectiveDelim: Exclude<DelimiterOption, 'auto'> = ',';
  if (delimiter !== 'auto') {
    effectiveDelim = delimiter;
  } else {
    const sample = rawLines[0];
    if (sample.includes('\t')) effectiveDelim = '\t';
    else if (sample.includes('|')) effectiveDelim = '|';
    else if (sample.includes(';')) effectiveDelim = ';';
    else if (sample.includes(',')) effectiveDelim = ',';
    else effectiveDelim = 'whitespace';
  }

  const parseLine = (line: string): string[] => {
    if (effectiveDelim === 'whitespace') return line.split(/\s+/).filter(Boolean);
    if (effectiveDelim === '|') {
      return line
        .replace(/^\|/, '')
        .replace(/\|$/, '')
        .split('|')
        .map((c) => c.trim());
    }
    return line.split(effectiveDelim).map((c) => c.trim());
  };

  const parsedRows = rawLines.map(parseLine);
  const colCount = Math.max(...parsedRows.map((r) => r.length));
  const normalizedRows = parsedRows.map((r) => {
    const copy = [...r];
    while (copy.length < colCount) copy.push('');
    return copy;
  });

  const colWidths = Array.from({ length: colCount }, (_, cIdx) =>
    Math.max(3, ...normalizedRows.map((r) => r[cIdx].length))
  );

  let output = '';
  if (outputFormat === 'markdown') {
    const fmtRow = (r: string[]) =>
      `| ${r.map((cell, i) => cell.replace(/\|/g, '\\|').padEnd(colWidths[i], ' ')).join(' | ')} |`;
    const headerRow = hasHeader
      ? normalizedRows[0]
      : Array.from({ length: colCount }, (_, i) => `Column ${i + 1}`);
    const dataRows = hasHeader ? normalizedRows.slice(1) : normalizedRows;
    const separator = `| ${colWidths.map((w) => '-'.repeat(w)).join(' | ')} |`;
    output = [fmtRow(headerRow), separator, ...dataRows.map(fmtRow)].join('\n');
  } else if (outputFormat === 'aligned') {
    output = normalizedRows
      .map((r) => r.map((cell, i) => cell.padEnd(colWidths[i], ' ')).join('  '))
      .join('\n');
  } else if (outputFormat === 'tsv') {
    output = normalizedRows.map((r) => r.join('\t')).join('\n');
  } else if (outputFormat === 'csv') {
    const csvCell = (val: string) =>
      /[",\n]/.test(val) ? `"${val.replace(/"/g, '""')}"` : val;
    output = normalizedRows.map((r) => r.map(csvCell).join(',')).join('\n');
  } else {
    const headers = hasHeader
      ? normalizedRows[0].map((h, i) => h || `col_${i + 1}`)
      : Array.from({ length: colCount }, (_, i) => `col_${i + 1}`);
    const body = hasHeader ? normalizedRows.slice(1) : normalizedRows;
    const objects = body.map((row) =>
      headers.reduce((obj, h, idx) => {
        obj[h] = row[idx] ?? '';
        return obj;
      }, {} as Record<string, string>)
    );
    output = JSON.stringify(objects, null, 2);
  }

  return {
    output,
    rowCount: normalizedRows.length,
    colCount,
    detectedDelimiter:
      effectiveDelim === '\t'
        ? 'Tab (\\t)'
        : effectiveDelim === 'whitespace'
        ? 'Whitespace'
        : effectiveDelim,
  };
}
