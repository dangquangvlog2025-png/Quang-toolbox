/**
 * Arbitrary-precision String-based Number to Words Engine (English & Vietnamese)
 * Supports up to 36 integer digits, negative numbers, exact decimal fractional digits
 * (preserving leading/trailing zeros), and optional USD / VND currency modes.
 */

export type NumberWordLang = 'en' | 'vi';
export type NumberWordMode = 'general' | 'usd' | 'vnd';

const EN_ONES = [
  '', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
  'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen',
  'seventeen', 'eighteen', 'nineteen',
];
const EN_TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const EN_SCALES = [
  '', 'thousand', 'million', 'billion', 'trillion', 'quadrillion',
  'quintillion', 'sextillion', 'septillion', 'octillion', 'nonillion', 'decillion',
];

function chunkToEnglish(n: number): string {
  const parts: string[] = [];
  if (n >= 100) {
    parts.push(`${EN_ONES[Math.floor(n / 100)]} hundred`);
    n %= 100;
  }
  if (n >= 20) {
    const tens = EN_TENS[Math.floor(n / 10)];
    const rem = n % 10;
    parts.push(rem ? `${tens}-${EN_ONES[rem]}` : tens);
  } else if (n > 0) {
    parts.push(EN_ONES[n]);
  }
  return parts.join(' ');
}

const VI_DIGITS = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
const VI_BASE_SCALES = ['', 'nghìn', 'triệu', 'tỷ', 'nghìn tỷ', 'triệu tỷ'];

function getVietnameseScale(scaleIndex: number): string {
  if (scaleIndex < VI_BASE_SCALES.length) return VI_BASE_SCALES[scaleIndex];
  const group = scaleIndex % 3;
  const tyRepeat = Math.floor(scaleIndex / 3);
  const prefix = group === 0 ? '' : group === 1 ? 'nghìn ' : 'triệu ';
  return `${prefix}${Array(tyRepeat).fill('tỷ').join(' ')}`;
}

function chunkToVietnamese(n: number, showZeroHundred: boolean): string {
  const tram = Math.floor(n / 100);
  const chuc = Math.floor((n % 100) / 10);
  const donvi = n % 10;
  const parts: string[] = [];

  if (tram > 0 || showZeroHundred) {
    parts.push(`${VI_DIGITS[tram]} trăm`);
  }
  if (chuc > 1) {
    parts.push(`${VI_DIGITS[chuc]} mươi`);
    if (donvi === 1) parts.push('mốt');
    else if (donvi === 4) parts.push('tư');
    else if (donvi === 5) parts.push('lăm');
    else if (donvi > 0) parts.push(VI_DIGITS[donvi]);
  } else if (chuc === 1) {
    parts.push('mười');
    if (donvi === 5) parts.push('lăm');
    else if (donvi > 0) parts.push(VI_DIGITS[donvi]);
  } else if (chuc === 0 && donvi > 0) {
    if (tram > 0 || showZeroHundred) parts.push('lẻ');
    parts.push(VI_DIGITS[donvi]);
  }
  return parts.join(' ');
}

function integerStringToEnglish(strippedInt: string): string {
  if (strippedInt === '0') return 'zero';
  const chunks: string[] = [];
  for (let i = strippedInt.length; i > 0; i -= 3) {
    chunks.unshift(strippedInt.slice(Math.max(0, i - 3), i));
  }
  const parts: string[] = [];
  chunks.forEach((chunk, idx) => {
    const val = Number(chunk);
    if (val > 0) {
      const scale = EN_SCALES[chunks.length - 1 - idx];
      parts.push(scale ? `${chunkToEnglish(val)} ${scale}` : chunkToEnglish(val));
    }
  });
  return parts.join(' ');
}

function integerStringToVietnamese(strippedInt: string): string {
  if (strippedInt === '0') return 'không';
  const chunks: string[] = [];
  for (let i = strippedInt.length; i > 0; i -= 3) {
    chunks.unshift(strippedInt.slice(Math.max(0, i - 3), i));
  }
  const parts: string[] = [];
  chunks.forEach((chunk, idx) => {
    const val = Number(chunk);
    if (val > 0) {
      const showZeroHundred = idx > 0 && val < 100;
      const scale = getVietnameseScale(chunks.length - 1 - idx);
      const phrase = chunkToVietnamese(val, showZeroHundred);
      parts.push(scale ? `${phrase} ${scale}` : phrase);
    }
  });
  return parts.join(' ');
}

export interface NumberToWordsResult {
  words: string;
  isValid: boolean;
  error?: string;
  integerDigits: number;
  decimalDigits: number;
}

export function convertNumberToWords(
  raw: string,
  lang: NumberWordLang = 'en',
  mode: NumberWordMode = 'general'
): NumberToWordsResult {
  const clean = raw.replace(/[,\s_]/g, '').trim();
  if (!clean) {
    return { words: '', isValid: false, integerDigits: 0, decimalDigits: 0 };
  }
  if (!/^-?\d+(?:\.\d+)?$/.test(clean)) {
    return {
      words: '',
      isValid: false,
      error:
        lang === 'en'
          ? 'Enter a valid numeric string (optional leading minus and decimal digits).'
          : 'Vui lòng nhập số hợp lệ (có thể có dấu âm hoặc phần thập phân).',
      integerDigits: 0,
      decimalDigits: 0,
    };
  }

  const negative = clean.startsWith('-');
  const [rawInt, decPart = ''] = clean.replace('-', '').split('.');
  const strippedInt = rawInt.replace(/^0+/, '') || '0';

  if (strippedInt.length > 36) {
    return {
      words: '',
      isValid: false,
      error:
        lang === 'en'
          ? 'Number too large (supports up to 36 integer digits / decillion scale).'
          : 'Số quá lớn (hỗ trợ tối đa 36 chữ số phần nguyên).',
      integerDigits: strippedInt.length,
      decimalDigits: decPart.length,
    };
  }

  let body = '';
  if (mode === 'general') {
    if (lang === 'en') {
      body = integerStringToEnglish(strippedInt);
      if (decPart) {
        const decWords = decPart
          .split('')
          .map((d) => (d === '0' ? 'zero' : EN_ONES[Number(d)]))
          .join(' ');
        body += ` point ${decWords}`;
      }
    } else {
      body = integerStringToVietnamese(strippedInt);
      if (decPart) {
        const decWords = decPart
          .split('')
          .map((d) => VI_DIGITS[Number(d)])
          .join(' ');
        body += ` phẩy ${decWords}`;
      }
    }
  } else if (mode === 'usd') {
    const centsRaw = (decPart + '00').slice(0, 2);
    const centsNum = Number(centsRaw);
    if (lang === 'en') {
      const dollarWord = strippedInt === '1' ? 'dollar' : 'dollars';
      const centWord = centsNum === 1 ? 'cent' : 'cents';
      const intPhrase = integerStringToEnglish(strippedInt);
      if (decPart) {
        const centPhrase = centsNum === 0 ? 'zero' : chunkToEnglish(centsNum);
        body = `${intPhrase} ${dollarWord} and ${centPhrase} ${centWord}`;
      } else {
        body = `${intPhrase} ${dollarWord}`;
      }
    } else {
      const intPhrase = integerStringToVietnamese(strippedInt);
      if (decPart && centsNum > 0) {
        const centPhrase = chunkToVietnamese(centsNum, false);
        body = `${intPhrase} đô la Mỹ và ${centPhrase} xu`;
      } else {
        body = `${intPhrase} đô la Mỹ`;
      }
    }
  } else {
    // VND mode
    if (lang === 'en') {
      body = `${integerStringToEnglish(strippedInt)} Vietnamese dong`;
      if (decPart && Number(decPart) > 0) {
        const decWords = decPart
          .split('')
          .map((d) => (d === '0' ? 'zero' : EN_ONES[Number(d)]))
          .join(' ');
        body += ` point ${decWords}`;
      }
    } else {
      body = `${integerStringToVietnamese(strippedInt)} đồng`;
      if (decPart) {
        const decWords = decPart
          .split('')
          .map((d) => VI_DIGITS[Number(d)])
          .join(' ');
        body += ` phẩy ${decWords}`;
      }
    }
  }

  const prefix = negative ? (lang === 'en' ? 'minus ' : 'âm ') : '';
  const full = `${prefix}${body}`;
  return {
    words: full.charAt(0).toUpperCase() + full.slice(1),
    isValid: true,
    integerDigits: strippedInt.length,
    decimalDigits: decPart.length,
  };
}
