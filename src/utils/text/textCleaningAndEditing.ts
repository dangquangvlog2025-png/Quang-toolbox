/**
 * Text Cleaning & Editing Engines:
 * deduplication, whitespace normalization, line breaks, sorting, repeater,
 * ReDoS-safe find/replace, special character removal, trimming, and line prefix/suffix wrapping.
 */

export function removeDuplicateLines(
  text: string,
  options: {
    caseSensitive?: boolean;
    trimBeforeCompare?: boolean;
    ignoreEmptyLines?: boolean;
    preserveOrder?: boolean;
  } = {}
): {
  output: string;
  totalLines: number;
  uniqueLines: number;
  removedCount: number;
} {
  if (!text) {
    return { output: '', totalLines: 0, uniqueLines: 0, removedCount: 0 };
  }
  const {
    caseSensitive = true,
    trimBeforeCompare = false,
    ignoreEmptyLines = false,
    preserveOrder = true,
  } = options;

  const lines = text.split(/\r?\n/);
  const seen = new Set<string>();
  const kept: string[] = [];

  for (const rawLine of lines) {
    const comparedSource = trimBeforeCompare ? rawLine.trim() : rawLine;
    if (ignoreEmptyLines && comparedSource === '') continue;
    const key = caseSensitive ? comparedSource : comparedSource.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      kept.push(trimBeforeCompare ? rawLine.trim() : rawLine);
    }
  }

  const finalLines = preserveOrder
    ? kept
    : [...kept].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: caseSensitive ? 'variant' : 'base' }));

  return {
    output: finalLines.join('\n'),
    totalLines: lines.length,
    uniqueLines: finalLines.length,
    removedCount: lines.length - finalLines.length,
  };
}

export function removeExtraSpaces(
  text: string,
  options: {
    normalizeTabs?: boolean;
    trimLines?: boolean;
    preserveIndentation?: boolean;
    collapseBlankLines?: boolean;
  } = {}
): { output: string; savedChars: number } {
  const {
    normalizeTabs = true,
    trimLines = true,
    preserveIndentation = false,
    collapseBlankLines = false,
  } = options;

  const lines = text.split(/\r?\n/).map((line) => {
    let working = normalizeTabs ? line.replace(/\t/g, ' ') : line;
    if (preserveIndentation) {
      const indentMatch = working.match(/^([ \t]*)(.*)$/);
      const indent = indentMatch ? indentMatch[1] : '';
      let rest = indentMatch ? indentMatch[2] : working;
      rest = rest.replace(/ {2,}/g, ' ');
      if (trimLines) rest = rest.replace(/[ ]+$/g, '');
      return indent + rest;
    }
    working = working.replace(/ {2,}/g, ' ');
    if (trimLines) working = working.trim();
    return working;
  });

  let output = lines.join('\n');
  if (collapseBlankLines) {
    output = output.replace(/\n{3,}/g, '\n\n');
  }

  return {
    output,
    savedChars: Math.max(0, text.length - output.length),
  };
}

export type LineBreakMode =
  | 'space'
  | 'comma'
  | 'none'
  | 'preserve-paragraphs'
  | 'normalize-lf'
  | 'normalize-crlf';

export function removeLineBreaks(
  text: string,
  mode: LineBreakMode = 'space'
): { output: string; affectedBreaks: number } {
  const totalBreaks = (text.match(/\r\n|\r|\n/g) || []).length;
  let output = text;

  switch (mode) {
    case 'space':
      output = text
        .replace(/(?:\r\n|\r|\n)+/g, ' ')
        .replace(/ {2,}/g, ' ')
        .trim();
      break;
    case 'comma':
      output = text
        .split(/\r\n|\r|\n/)
        .map((l) => l.trim())
        .filter(Boolean)
        .join(', ');
      break;
    case 'none':
      output = text.replace(/\r\n|\r|\n/g, '');
      break;
    case 'preserve-paragraphs':
      output = text
        .replace(/\r\n|\r/g, '\n')
        .split(/\n{2,}/)
        .map((para) => para.replace(/\n+/g, ' ').replace(/ {2,}/g, ' ').trim())
        .filter(Boolean)
        .join('\n\n');
      break;
    case 'normalize-lf':
      output = text.replace(/\r\n|\r/g, '\n');
      break;
    case 'normalize-crlf':
      output = text.replace(/\r\n|\r|\n/g, '\r\n');
      break;
  }

  return { output, affectedBreaks: totalBreaks };
}

export type SortLinesMode =
  | 'alpha-asc'
  | 'alpha-desc'
  | 'natural'
  | 'length-asc'
  | 'length-desc'
  | 'numeric-asc'
  | 'numeric-desc'
  | 'random';

export function sortTextLines(
  text: string,
  options: {
    mode?: SortLinesMode;
    locale?: 'en' | 'vi';
    caseSensitive?: boolean;
    deduplicate?: boolean;
    ignoreEmpty?: boolean;
  } = {}
): { output: string; lineCount: number } {
  if (!text) return { output: '', lineCount: 0 };
  const {
    mode = 'alpha-asc',
    locale = 'en',
    caseSensitive = false,
    deduplicate = false,
    ignoreEmpty = false,
  } = options;

  let lines = text.split(/\r?\n/);
  if (ignoreEmpty) lines = lines.filter((l) => l.trim().length > 0);
  if (deduplicate) {
    const seen = new Set<string>();
    lines = lines.filter((l) => {
      const k = caseSensitive ? l : l.toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }

  const sensitivity = caseSensitive ? 'variant' : 'base';
  const sorted = [...lines];

  switch (mode) {
    case 'alpha-asc':
      sorted.sort((a, b) => a.localeCompare(b, locale, { sensitivity }));
      break;
    case 'alpha-desc':
      sorted.sort((a, b) => b.localeCompare(a, locale, { sensitivity }));
      break;
    case 'natural':
      sorted.sort((a, b) => a.localeCompare(b, locale, { numeric: true, sensitivity }));
      break;
    case 'length-asc':
      sorted.sort((a, b) => a.length - b.length || a.localeCompare(b, locale, { sensitivity }));
      break;
    case 'length-desc':
      sorted.sort((a, b) => b.length - a.length || a.localeCompare(b, locale, { sensitivity }));
      break;
    case 'numeric-asc':
    case 'numeric-desc': {
      const parseNum = (s: string) => {
        const m = s.trim().match(/^-?\d+(?:\.\d+)?/);
        return m ? Number(m[0]) : Number.NaN;
      };
      sorted.sort((a, b) => {
        const na = parseNum(a);
        const nb = parseNum(b);
        if (Number.isNaN(na) && Number.isNaN(nb)) return a.localeCompare(b, locale, { sensitivity });
        if (Number.isNaN(na)) return 1;
        if (Number.isNaN(nb)) return -1;
        return mode === 'numeric-asc' ? na - nb : nb - na;
      });
      break;
    }
    case 'random': {
      for (let i = sorted.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [sorted[i], sorted[j]] = [sorted[j], sorted[i]];
      }
      break;
    }
  }

  return { output: sorted.join('\n'), lineCount: sorted.length };
}

export const MAX_REPEAT_COUNT = 5000;
export const MAX_REPEAT_CHARS = 500_000;

export function repeatText(
  text: string,
  options: {
    count: number;
    separator?: string;
    prefix?: string;
    suffix?: string;
    numberItems?: boolean;
  }
): { output: string; warning?: string } {
  const { count, separator = '\n', prefix = '', suffix = '', numberItems = false } = options;
  if (!text) return { output: '' };

  const safeCount = Math.max(1, Math.min(MAX_REPEAT_COUNT, Math.floor(count || 1)));
  let warning: string | undefined;
  if (count > MAX_REPEAT_COUNT) {
    warning = `Repeat count clamped to ${MAX_REPEAT_COUNT.toLocaleString()} for browser responsiveness.`;
  }

  const singleSize = prefix.length + text.length + suffix.length + separator.length + (numberItems ? 8 : 0);
  const maxAllowedBySize = Math.max(1, Math.floor(MAX_REPEAT_CHARS / Math.max(1, singleSize)));
  const finalCount = Math.min(safeCount, maxAllowedBySize);
  if (finalCount < safeCount) {
    warning = `Output capped at ${finalCount.toLocaleString()} repetitions (${MAX_REPEAT_CHARS.toLocaleString()} chars max) to prevent memory exhaustion.`;
  }

  const items: string[] = [];
  for (let i = 0; i < finalCount; i++) {
    const numPrefix = numberItems ? `${i + 1}. ` : '';
    items.push(`${numPrefix}${prefix}${text}${suffix}`);
  }
  return { output: items.join(separator), warning };
}

/**
 * Detect nested quantifiers / catastrophic backtracking patterns before building RegExp.
 */
export function isPotentiallyUnsafeRegex(pattern: string): string | null {
  if (pattern.length > 500) {
    return 'Regular expression is too long (max 500 characters).';
  }
  // Detect nested quantifiers like (a+)+, (.*)+, ([a-z]+)*, (a|a)+, (.+){2,}
  const nestedQuantifier = /\([^)]*[+*{][^)]*\)\s*[+*{]/;
  if (nestedQuantifier.test(pattern)) {
    return 'Pattern rejected: nested quantifiers (such as "(a+)+") can cause catastrophic backtracking (ReDoS).';
  }
  const overlappingWildcard = /\.\*\.\*/;
  if (overlappingWildcard.test(pattern)) {
    return 'Pattern rejected: repeated adjacent ".*.*" wildcards may cause slow backtracking.';
  }
  return null;
}

function escapeRegExpLiteral(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function safeFindAndReplace(
  text: string,
  options: {
    find: string;
    replace: string;
    useRegex?: boolean;
    caseSensitive?: boolean;
    wholeWord?: boolean;
    multiline?: boolean;
  }
): { output: string; matchCount: number; error?: string } {
  const {
    find,
    replace,
    useRegex = false,
    caseSensitive = true,
    wholeWord = false,
    multiline = true,
  } = options;

  if (!find) return { output: text, matchCount: 0 };

  let pattern = useRegex ? find : escapeRegExpLiteral(find);
  if (useRegex) {
    const safetyIssue = isPotentiallyUnsafeRegex(find);
    if (safetyIssue) {
      return { output: text, matchCount: 0, error: safetyIssue };
    }
  }

  if (wholeWord) {
    pattern = `(?<![\\p{L}\\p{N}_])(?:${pattern})(?![\\p{L}\\p{N}_])`;
  }

  const flags = `g${caseSensitive ? '' : 'i'}${multiline ? 'm' : ''}u`;
  let regex: RegExp;
  try {
    regex = new RegExp(pattern, flags);
  } catch (err) {
    return {
      output: text,
      matchCount: 0,
      error: err instanceof Error ? err.message : 'Invalid regular expression.',
    };
  }

  let matchCount = 0;
  // Decode \n and \t in literal replacement strings if user typed escape tokens
  const resolvedReplace = replace.replace(/\\n/g, '\n').replace(/\\t/g, '\t');
  const output = text.replace(regex, (...args) => {
    matchCount += 1;
    if (!useRegex) return resolvedReplace;
    // Let native replace handle $1, $2 when regex mode is enabled
    const fullMatch = args[0] as string;
    return fullMatch.replace(new RegExp(pattern, flags.replace('g', '')), resolvedReplace);
  });

  return { output, matchCount };
}

export function removeSpecialCharacters(
  text: string,
  options: {
    keepLetters?: boolean;
    keepNumbers?: boolean;
    keepSpaces?: boolean;
    keepNewlines?: boolean;
    keepPunctuation?: boolean;
    customKeep?: string;
    replaceWith?: string;
  } = {}
): { output: string; removedCount: number } {
  const {
    keepLetters = true,
    keepNumbers = true,
    keepSpaces = true,
    keepNewlines = true,
    keepPunctuation = false,
    customKeep = '',
    replaceWith = '',
  } = options;

  const customSet = new Set(Array.from(customKeep));
  const punctRe = /[\p{P}]/u;
  const letterRe = /[\p{L}\p{M}]/u;
  const numberRe = /\p{N}/u;

  let removedCount = 0;
  const out: string[] = [];

  for (const ch of text) {
    if (customSet.has(ch)) {
      out.push(ch);
      continue;
    }
    if (ch === '\n' || ch === '\r') {
      if (keepNewlines) out.push(ch);
      else {
        removedCount++;
        if (replaceWith) out.push(replaceWith);
      }
      continue;
    }
    if (ch === ' ' || ch === '\t') {
      if (keepSpaces) out.push(ch);
      else {
        removedCount++;
        if (replaceWith) out.push(replaceWith);
      }
      continue;
    }
    if (letterRe.test(ch) && keepLetters) {
      out.push(ch);
      continue;
    }
    if (numberRe.test(ch) && keepNumbers) {
      out.push(ch);
      continue;
    }
    if (punctRe.test(ch) && keepPunctuation) {
      out.push(ch);
      continue;
    }
    removedCount++;
    if (replaceWith) out.push(replaceWith);
  }

  return { output: out.join(''), removedCount };
}

export function trimText(
  text: string,
  options: {
    trimStart?: boolean;
    trimEnd?: boolean;
    perLine?: boolean;
    removeBlankLines?: boolean;
    stripChars?: string;
  } = {}
): { output: string; charsRemoved: number } {
  const {
    trimStart = true,
    trimEnd = true,
    perLine = true,
    removeBlankLines = false,
    stripChars = '',
  } = options;

  const customEscape = stripChars ? escapeRegExpLiteral(stripChars) : '';
  const trimSingle = (val: string) => {
    let out = val;
    if (customEscape) {
      if (trimStart) out = out.replace(new RegExp(`^[${customEscape}\\s]+`, 'u'), '');
      if (trimEnd) out = out.replace(new RegExp(`[${customEscape}\\s]+$`, 'u'), '');
    } else {
      if (trimStart) out = out.trimStart();
      if (trimEnd) out = out.trimEnd();
    }
    return out;
  };

  let output: string;
  if (perLine) {
    let lines = text.split(/\r?\n/).map(trimSingle);
    if (removeBlankLines) lines = lines.filter((l) => l.length > 0);
    output = lines.join('\n');
  } else {
    output = trimSingle(text);
  }

  return {
    output,
    charsRemoved: Math.max(0, text.length - output.length),
  };
}

export function addPrefixSuffixLines(
  text: string,
  options: {
    prefix?: string;
    suffix?: string;
    addLineNumbers?: boolean;
    startNumber?: number;
    numberSeparator?: string;
    skipEmptyLines?: boolean;
    wrapQuote?: '' | '"' | "'" | '`';
  }
): { output: string; processedLines: number } {
  const {
    prefix = '',
    suffix = '',
    addLineNumbers = false,
    startNumber = 1,
    numberSeparator = '. ',
    skipEmptyLines = true,
    wrapQuote = '',
  } = options;

  if (!text) return { output: '', processedLines: 0 };

  const lines = text.split(/\r?\n/);
  let num = Math.floor(startNumber);
  let processedLines = 0;

  const out = lines.map((line) => {
    if (skipEmptyLines && line.trim() === '') return '';
    processedLines++;
    const numPrefix = addLineNumbers ? `${num++}${numberSeparator}` : '';
    const wrapped = wrapQuote ? `${wrapQuote}${line}${wrapQuote}` : line;
    return `${numPrefix}${prefix}${wrapped}${suffix}`;
  });

  return { output: out.join('\n'), processedLines };
}
