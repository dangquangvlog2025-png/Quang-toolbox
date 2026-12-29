/**
 * Unicode-safe normalization, grapheme splitting, case conversion, Vietnamese diacritics,
 * slug generation, and escape sequence utilities.
 */

export type UnicodeNormalizationForm = 'NFC' | 'NFD' | 'NFKC' | 'NFKD';

export type CaseTransformMode =
  | 'upper'
  | 'lower'
  | 'title'
  | 'sentence'
  | 'camel'
  | 'pascal'
  | 'snake'
  | 'kebab'
  | 'toggle';

/**
 * Split string into visual grapheme clusters so Emoji (👨‍👩‍👧‍👦), flags, and Vietnamese
 * combining marks do not tear apart during reversals or slicing.
 */
export function splitGraphemes(text: string): string[] {
  if (!text) return [];
  const IntlAny = Intl as unknown as {
    Segmenter?: new (
      locale?: string,
      options?: { granularity: 'grapheme' | 'word' | 'sentence' }
    ) => { segment(input: string): Iterable<{ segment: string }> };
  };
  if (typeof IntlAny.Segmenter === 'function') {
    const segmenter = new IntlAny.Segmenter(undefined, { granularity: 'grapheme' });
    return Array.from(segmenter.segment(text), (s) => s.segment);
  }
  return Array.from(text);
}

export function normalizeUnicode(text: string, form: UnicodeNormalizationForm): string {
  return text.normalize(form);
}

const VIETNAMESE_CHAR_MAP: Record<string, string> = {
  à: 'a', á: 'a', ạ: 'a', ả: 'a', ã: 'a',
  â: 'a', ầ: 'a', ấ: 'a', ậ: 'a', ẩ: 'a', ẫ: 'a',
  ă: 'a', ằ: 'a', ắ: 'a', ặ: 'a', ẳ: 'a', ẵ: 'a',
  è: 'e', é: 'e', ẹ: 'e', ẻ: 'e', ẽ: 'e',
  ê: 'e', ề: 'e', ế: 'e', ệ: 'e', ể: 'e', ễ: 'e',
  ì: 'i', í: 'i', ị: 'i', ỉ: 'i', ĩ: 'i',
  ò: 'o', ó: 'o', ọ: 'o', ỏ: 'o', õ: 'o',
  ô: 'o', ồ: 'o', ố: 'o', ộ: 'o', ổ: 'o', ỗ: 'o',
  ơ: 'o', ờ: 'o', ớ: 'o', ợ: 'o', ở: 'o', ỡ: 'o',
  ù: 'u', ú: 'u', ụ: 'u', ủ: 'u', ũ: 'u',
  ư: 'u', ừ: 'u', ứ: 'u', ự: 'u', ử: 'u', ữ: 'u',
  ỳ: 'y', ý: 'y', ỵ: 'y', ỷ: 'y', ỹ: 'y',
  đ: 'd',
  À: 'A', Á: 'A', Ạ: 'A', Ả: 'A', Ã: 'A',
  Â: 'A', Ầ: 'A', Ấ: 'A', Ậ: 'A', Ẩ: 'A', Ẫ: 'A',
  Ă: 'A', Ằ: 'A', Ắ: 'A', Ặ: 'A', Ẳ: 'A', Ẵ: 'A',
  È: 'E', É: 'E', Ẹ: 'E', Ẻ: 'E', Ẽ: 'E',
  Ê: 'E', Ề: 'E', Ế: 'E', Ệ: 'E', Ể: 'E', Ễ: 'E',
  Ì: 'I', Í: 'I', Ị: 'I', Ỉ: 'I', Ĩ: 'I',
  Ò: 'O', Ó: 'O', Ọ: 'O', Ỏ: 'O', Õ: 'O',
  Ô: 'O', Ồ: 'O', Ố: 'O', Ộ: 'O', Ổ: 'O', Ỗ: 'O',
  Ơ: 'O', Ờ: 'O', Ớ: 'O', Ợ: 'O', Ở: 'O', Ỡ: 'O',
  Ù: 'U', Ú: 'U', Ụ: 'U', Ủ: 'U', Ũ: 'U',
  Ư: 'U', Ừ: 'U', Ứ: 'U', Ự: 'U', Ử: 'U', Ữ: 'U',
  Ỳ: 'Y', Ý: 'Y', Ỵ: 'Y', Ỷ: 'Y', Ỹ: 'Y',
  Đ: 'D',
};

export function stripVietnameseDiacritics(
  text: string,
  options: { stripAllCombining?: boolean; preserveCase?: boolean } = {}
): string {
  const { stripAllCombining = true, preserveCase = true } = options;
  let out = text.normalize('NFC');
  out = Array.from(out)
    .map((ch) => VIETNAMESE_CHAR_MAP[ch] ?? ch)
    .join('');

  if (stripAllCombining) {
    out = out.normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC');
  }
  return preserveCase ? out : out.toLowerCase();
}

export function splitIdentifierWords(text: string): string[] {
  return text
    .replace(/([\p{Ll}\p{Nd}])(\p{Lu})/gu, '$1 $2')
    .replace(/[_\-]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

export function convertCaseValue(text: string, mode: CaseTransformMode): string {
  switch (mode) {
    case 'upper':
      return text.toUpperCase();
    case 'lower':
      return text.toLowerCase();
    case 'title':
      return text
        .toLowerCase()
        .replace(/(^|[\s\-_/])(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toUpperCase());
    case 'sentence':
      return text
        .toLowerCase()
        .replace(/(^\s*|[.!?…]\s+)(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toUpperCase());
    case 'camel':
      return text
        .split('\n')
        .map((line) =>
          splitIdentifierWords(line)
            .map((w, i) =>
              i === 0 ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()
            )
            .join('')
        )
        .join('\n');
    case 'pascal':
      return text
        .split('\n')
        .map((line) =>
          splitIdentifierWords(line)
            .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
            .join('')
        )
        .join('\n');
    case 'snake':
      return text
        .split('\n')
        .map((line) => splitIdentifierWords(line).map((w) => w.toLowerCase()).join('_'))
        .join('\n');
    case 'kebab':
      return text
        .split('\n')
        .map((line) => splitIdentifierWords(line).map((w) => w.toLowerCase()).join('-'))
        .join('\n');
    case 'toggle':
      return splitGraphemes(text)
        .map((ch) => (ch === ch.toUpperCase() ? ch.toLowerCase() : ch.toUpperCase()))
        .join('');
  }
}

export function reverseTextGraphemeSafe(
  text: string,
  mode: 'entire' | 'per-line' = 'entire'
): string {
  if (mode === 'per-line') {
    return text
      .split(/\r?\n/)
      .map((line) => splitGraphemes(line).reverse().join(''))
      .join('\n');
  }
  return splitGraphemes(text).reverse().join('');
}

export function reverseWords(text: string, preserveLines = true): string {
  if (!text.trim()) return '';
  if (preserveLines) {
    return text
      .split(/\r?\n/)
      .map((line) => {
        const leading = line.match(/^\s*/)?.[0] ?? '';
        const trailing = line.match(/\s*$/)?.[0] ?? '';
        const trimmed = line.trim();
        if (!trimmed) return line;
        return leading + trimmed.split(/\s+/).reverse().join(' ') + trailing;
      })
      .join('\n');
  }
  return text.trim().split(/\s+/).reverse().join(' ');
}

const SLUG_STOP_WORDS = new Set([
  'a', 'an', 'and', 'as', 'at', 'by', 'for', 'from', 'in', 'into', 'of', 'on', 'or', 'the', 'to', 'with',
  'và', 'của', 'cho', 'là', 'với', 'trong', 'tại', 'trên', 'một', 'những', 'các',
]);

export function generateSlug(
  text: string,
  options: {
    separator?: '-' | '_';
    lowercase?: boolean;
    removeStopWords?: boolean;
    maxLength?: number;
  } = {}
): string {
  const {
    separator = '-',
    lowercase = true,
    removeStopWords = false,
    maxLength = 0,
  } = options;

  let ascii = stripVietnameseDiacritics(text, { stripAllCombining: true, preserveCase: !lowercase });
  if (lowercase) ascii = ascii.toLowerCase();

  let tokens = ascii
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (removeStopWords && tokens.length > 1) {
    const filtered = tokens.filter((t) => !SLUG_STOP_WORDS.has(t.toLowerCase()));
    if (filtered.length > 0) tokens = filtered;
  }

  let slug = tokens.join(separator);
  if (maxLength > 0 && slug.length > maxLength) {
    slug = slug.slice(0, maxLength).replace(new RegExp(`[${separator}]+$`), '');
  }
  return slug;
}

export type UnicodeEscapeFormat = 'js-u' | 'es6-u' | 'html-dec' | 'html-hex';

export function escapeUnicodeText(
  text: string,
  format: UnicodeEscapeFormat,
  onlyNonAscii = true
): string {
  const out: string[] = [];
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    if (onlyNonAscii && cp <= 0x7f && ch !== '\\') {
      out.push(ch);
      continue;
    }
    if (format === 'js-u') {
      if (cp <= 0xffff) {
        out.push(`\\u${cp.toString(16).toUpperCase().padStart(4, '0')}`);
      } else {
        const hi = Math.floor((cp - 0x10000) / 0x400) + 0xd800;
        const lo = ((cp - 0x10000) % 0x400) + 0xdc00;
        out.push(
          `\\u${hi.toString(16).toUpperCase().padStart(4, '0')}\\u${lo.toString(16).toUpperCase().padStart(4, '0')}`
        );
      }
    } else if (format === 'es6-u') {
      out.push(`\\u{${cp.toString(16).toUpperCase()}}`);
    } else if (format === 'html-dec') {
      out.push(`&#${cp};`);
    } else {
      out.push(`&#x${cp.toString(16).toUpperCase()};`);
    }
  }
  return out.join('');
}

export function unescapeUnicodeText(text: string): string {
  return text
    .replace(/\\u\{([0-9a-fA-F]{1,6})\}/g, (_, hex: string) => {
      const cp = parseInt(hex, 16);
      return cp <= 0x10ffff ? String.fromCodePoint(cp) : _;
    })
    .replace(/\\u([0-9a-fA-F]{4})\\u([0-9a-fA-F]{4})/g, (_, hiHex: string, loHex: string) => {
      const hi = parseInt(hiHex, 16);
      const lo = parseInt(loHex, 16);
      if (hi >= 0xd800 && hi <= 0xdbff && lo >= 0xdc00 && lo <= 0xdfff) {
        return String.fromCharCode(hi, lo);
      }
      return String.fromCharCode(hi) + String.fromCharCode(lo);
    })
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) => {
      const cp = parseInt(hex, 16);
      return cp <= 0x10ffff ? String.fromCodePoint(cp) : _;
    })
    .replace(/&#([0-9]+);/g, (_, dec: string) => {
      const cp = parseInt(dec, 10);
      return cp <= 0x10ffff ? String.fromCodePoint(cp) : _;
    });
}
