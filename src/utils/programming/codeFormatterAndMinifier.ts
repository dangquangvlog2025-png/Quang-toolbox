export const MAX_CODE_INPUT_BYTES = 2 * 1024 * 1024; // 2 MB guard

export type IndentOption = '2' | '4' | 'tab';

export function resolveIndentUnit(indent: IndentOption): string {
  if (indent === 'tab') return '\t';
  if (indent === '4') return '    ';
  return '  ';
}

export function checkInputSize(input: string, maxBytes = MAX_CODE_INPUT_BYTES): string | null {
  const bytes = new Blob([input]).size;
  if (bytes > maxBytes) {
    return `Input exceeds the ${(maxBytes / (1024 * 1024)).toFixed(1)} MB browser safety limit (${(bytes / (1024 * 1024)).toFixed(2)} MB).`;
  }
  return null;
}

export interface CodeSyntaxError {
  message: string;
  line: number;
  column: number;
}

export interface CodeFormatResult {
  ok: boolean;
  output: string;
  error?: CodeSyntaxError;
  warnings: string[];
}

interface JsToken {
  type: 'ws' | 'nl' | 'lineComment' | 'blockComment' | 'string' | 'template' | 'regex' | 'ident' | 'number' | 'punct';
  value: string;
  line: number;
  col: number;
}

const REGEX_PREV_KEYWORDS = new Set([
  'return', 'throw', 'case', 'delete', 'void', 'typeof', 'instanceof', 'in', 'of', 'new', 'yield', 'await', 'else', 'do',
]);

function tokenizeJavaScript(code: string): { tokens: JsToken[]; error?: CodeSyntaxError } {
  const tokens: JsToken[] = [];
  let i = 0;
  let line = 1;
  let col = 1;

  const advance = (count = 1): string => {
    const slice = code.slice(i, i + count);
    for (let k = 0; k < slice.length; k++) {
      if (slice[k] === '\n') {
        line++;
        col = 1;
      } else {
        col++;
      }
    }
    i += count;
    return slice;
  };

  const canRegexFollow = (): boolean => {
    for (let k = tokens.length - 1; k >= 0; k--) {
      const t = tokens[k];
      if (t.type === 'ws' || t.type === 'nl' || t.type === 'lineComment' || t.type === 'blockComment') continue;
      if (t.type === 'ident') return REGEX_PREV_KEYWORDS.has(t.value);
      if (t.type === 'number' || t.type === 'string' || t.type === 'template' || t.type === 'regex') return false;
      if (t.value === ')' || t.value === ']' || t.value === '++' || t.value === '--') return false;
      return true;
    }
    return true;
  };

  while (i < code.length) {
    const startLine = line;
    const startCol = col;
    const ch = code[i];

    if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && code[i + 1] === '\n') advance(2);
      else advance(1);
      tokens.push({ type: 'nl', value: '\n', line: startLine, col: startCol });
      continue;
    }

    if (ch === ' ' || ch === '\t' || ch === '\v' || ch === '\f') {
      let val = '';
      while (i < code.length && (code[i] === ' ' || code[i] === '\t' || code[i] === '\v' || code[i] === '\f')) {
        val += advance(1);
      }
      tokens.push({ type: 'ws', value: val, line: startLine, col: startCol });
      continue;
    }

    if (ch === '/' && code[i + 1] === '/') {
      let val = '';
      while (i < code.length && code[i] !== '\n' && code[i] !== '\r') {
        val += advance(1);
      }
      tokens.push({ type: 'lineComment', value: val, line: startLine, col: startCol });
      continue;
    }

    if (ch === '/' && code[i + 1] === '*') {
      let val = advance(2);
      let closed = false;
      while (i < code.length) {
        if (code[i] === '*' && code[i + 1] === '/') {
          val += advance(2);
          closed = true;
          break;
        }
        val += advance(1);
      }
      if (!closed) {
        return { tokens, error: { message: 'Unclosed block comment (missing "*/").', line: startLine, column: startCol } };
      }
      tokens.push({ type: 'blockComment', value: val, line: startLine, col: startCol });
      continue;
    }

    if (ch === '"' || ch === "'") {
      const quote = ch;
      let val = advance(1);
      let closed = false;
      while (i < code.length) {
        const c = code[i];
        if (c === '\\') {
          val += advance(Math.min(2, code.length - i));
          continue;
        }
        if (c === '\n' || c === '\r') break;
        val += advance(1);
        if (c === quote) {
          closed = true;
          break;
        }
      }
      if (!closed) {
        return { tokens, error: { message: `Unterminated string literal (${quote}).`, line: startLine, column: startCol } };
      }
      tokens.push({ type: 'string', value: val, line: startLine, col: startCol });
      continue;
    }

    if (ch === '`') {
      let val = advance(1);
      let closed = false;
      let braceDepth = 0;
      while (i < code.length) {
        const c = code[i];
        if (c === '\\') {
          val += advance(Math.min(2, code.length - i));
          continue;
        }
        if (c === '$' && code[i + 1] === '{') {
          braceDepth++;
          val += advance(2);
          continue;
        }
        if (c === '}' && braceDepth > 0) {
          braceDepth--;
          val += advance(1);
          continue;
        }
        if (c === '`' && braceDepth === 0) {
          val += advance(1);
          closed = true;
          break;
        }
        val += advance(1);
      }
      if (!closed) {
        return { tokens, error: { message: 'Unterminated template literal (`).', line: startLine, column: startCol } };
      }
      tokens.push({ type: 'template', value: val, line: startLine, col: startCol });
      continue;
    }

    if (ch === '/' && canRegexFollow()) {
      let val = advance(1);
      let inClass = false;
      let closed = false;
      while (i < code.length) {
        const c = code[i];
        if (c === '\\') {
          val += advance(Math.min(2, code.length - i));
          continue;
        }
        if (c === '\n' || c === '\r') break;
        if (c === '[' && !inClass) inClass = true;
        else if (c === ']' && inClass) inClass = false;
        else if (c === '/' && !inClass) {
          val += advance(1);
          while (i < code.length && /[a-zA-Z]/.test(code[i])) val += advance(1);
          closed = true;
          break;
        }
        val += advance(1);
      }
      if (!closed) {
        return { tokens, error: { message: 'Unterminated regular expression literal.', line: startLine, column: startCol } };
      }
      tokens.push({ type: 'regex', value: val, line: startLine, col: startCol });
      continue;
    }

    if (/[a-zA-Z_$]/.test(ch)) {
      let val = '';
      while (i < code.length && /[a-zA-Z0-9_$]/.test(code[i])) val += advance(1);
      tokens.push({ type: 'ident', value: val, line: startLine, col: startCol });
      continue;
    }

    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(code[i + 1] || ''))) {
      let val = '';
      while (i < code.length && /[0-9a-fA-FxXoObBn._]/.test(code[i])) val += advance(1);
      tokens.push({ type: 'number', value: val, line: startLine, col: startCol });
      continue;
    }

    // Multi-char operators
    const three = code.slice(i, i + 3);
    const two = code.slice(i, i + 2);
    if (three === '===' || three === '!==' || three === '>>>' || three === '...' || three === '**=' || three === '??=' || three === '&&=' || three === '||=') {
      tokens.push({ type: 'punct', value: advance(3), line: startLine, col: startCol });
    } else if (
      two === '==' || two === '!=' || two === '<=' || two === '>=' || two === '=>' ||
      two === '&&' || two === '||' || two === '??' || two === '++' || two === '--' ||
      two === '+=' || two === '-=' || two === '*=' || two === '/=' || two === '%=' ||
      two === '<<' || two === '>>' || two === '**' || two === '?.'
    ) {
      tokens.push({ type: 'punct', value: advance(2), line: startLine, col: startCol });
    } else {
      tokens.push({ type: 'punct', value: advance(1), line: startLine, col: startCol });
    }
  }

  // Balance brackets, parens, braces
  const stack: Array<{ open: string; expect: string; line: number; col: number }> = [];
  const pairs: Record<string, string> = { '{': '}', '(': ')', '[': ']' };
  const closers = new Set(['}', ')', ']']);

  for (const t of tokens) {
    if (t.type !== 'punct') continue;
    if (pairs[t.value]) {
      stack.push({ open: t.value, expect: pairs[t.value], line: t.line, col: t.col });
    } else if (closers.has(t.value)) {
      const top = stack.pop();
      if (!top) {
        return { tokens, error: { message: `Unexpected closing "${t.value}".`, line: t.line, column: t.col } };
      }
      if (top.expect !== t.value) {
        return {
          tokens,
          error: {
            message: `Mismatched delimiter: expected "${top.expect}" for "${top.open}" from Line ${top.line}, but found "${t.value}".`,
            line: t.line,
            column: t.col,
          },
        };
      }
    }
  }
  if (stack.length > 0) {
    const unclosed = stack[stack.length - 1];
    return {
      tokens,
      error: {
        message: `Unclosed "${unclosed.open}" (expected closing "${unclosed.expect}").`,
        line: unclosed.line,
        column: unclosed.col,
      },
    };
  }

  return { tokens };
}

export function formatJavaScript(code: string, indent: IndentOption = '2'): CodeFormatResult {
  const warnings: string[] = [];
  const sizeErr = checkInputSize(code);
  if (sizeErr) return { ok: false, output: code, error: { message: sizeErr, line: 1, column: 1 }, warnings };
  if (!code.trim()) return { ok: false, output: '', error: { message: 'Input is empty.', line: 1, column: 1 }, warnings };

  const { tokens, error } = tokenizeJavaScript(code);
  if (error) {
    return { ok: false, output: code, error, warnings };
  }

  const indentUnit = resolveIndentUnit(indent);
  const meaningful = tokens.filter((t) => t.type !== 'ws' && t.type !== 'nl');
  const lines: string[] = [];
  let current = '';
  let depth = 0;
  let parenDepth = 0;

  const pushLine = () => {
    const trimmed = current.trimEnd();
    if (trimmed.length > 0) {
      lines.push(indentUnit.repeat(Math.max(0, depth)) + trimmed);
    }
    current = '';
  };

  const binaryOps = new Set([
    '=', '+=', '-=', '*=', '/=', '%=', '??=', '&&=', '||=',
    '==', '===', '!=', '!==', '<', '<=', '>', '>=',
    '+', '-', '*', '/', '%', '**', '&&', '||', '??', '=>',
    'in', 'of', 'instanceof',
  ]);
  const spaceAfterKeyword = new Set([
    'if', 'for', 'while', 'switch', 'catch', 'with', 'return', 'throw', 'case',
    'const', 'let', 'var', 'function', 'class', 'extends', 'import', 'export', 'from',
    'default', 'await', 'yield', 'async', 'new', 'typeof', 'delete', 'void', 'else', 'try', 'finally', 'do',
  ]);

  for (let i = 0; i < meaningful.length; i++) {
    const t = meaningful[i];
    const prev = i > 0 ? meaningful[i - 1] : null;
    const next = i + 1 < meaningful.length ? meaningful[i + 1] : null;

    if (t.type === 'lineComment') {
      if (current.trim().length > 0) {
        current = current.trimEnd() + ' ' + t.value;
        pushLine();
      } else {
        lines.push(indentUnit.repeat(Math.max(0, depth)) + t.value);
      }
      continue;
    }

    if (t.type === 'blockComment') {
      if (t.value.includes('\n')) {
        pushLine();
        const blockLines = t.value.split('\n').map((l) => indentUnit.repeat(Math.max(0, depth)) + l.trimStart());
        lines.push(...blockLines);
      } else {
        if (current && !current.endsWith(' ')) current += ' ';
        current += t.value + ' ';
      }
      continue;
    }

    if (t.value === '{') {
      // Distinguish block vs object inline when empty "{}"
      if (next && next.value === '}') {
        if (current && !current.endsWith(' ') && !current.endsWith('(') && !current.endsWith('[')) {
          current += ' ';
        }
        current += '{}';
        i++; // skip '}'
        continue;
      }
      if (current && !current.endsWith(' ') && !current.endsWith('(') && !current.endsWith('[')) {
        current += ' ';
      }
      current += '{';
      pushLine();
      depth++;
      continue;
    }

    if (t.value === '}') {
      pushLine();
      depth = Math.max(0, depth - 1);
      current += '}';
      if (next && (next.value === ';' || next.value === ',' || next.value === ')' || next.value === 'else' || next.value === 'catch' || next.value === 'finally' || next.value === 'while')) {
        if (next.value === 'else' || next.value === 'catch' || next.value === 'finally' || next.value === 'while') {
          current += ' ';
        }
      } else {
        pushLine();
      }
      continue;
    }

    if (t.value === '(') {
      parenDepth++;
      if (prev && prev.type === 'ident' && spaceAfterKeyword.has(prev.value) && !current.endsWith(' ')) {
        current += ' ';
      }
      current += '(';
      continue;
    }

    if (t.value === ')') {
      parenDepth = Math.max(0, parenDepth - 1);
      current = current.trimEnd() + ')';
      continue;
    }

    if (t.value === ';') {
      current = current.trimEnd() + ';';
      if (parenDepth === 0) {
        pushLine();
      } else {
        current += ' ';
      }
      continue;
    }

    if (t.value === ',') {
      current = current.trimEnd() + ',';
      if (parenDepth === 0 && depth > 0 && next && next.value !== '}') {
        pushLine();
      } else {
        current += ' ';
      }
      continue;
    }

    if (t.value === ':') {
      current = current.trimEnd() + ': ';
      continue;
    }

    if (t.value === '.' || t.value === '?.' || t.value === '[' || t.value === ']') {
      current = current.trimEnd() + t.value;
      continue;
    }

    if (binaryOps.has(t.value)) {
      // Unary +/- after operator or opener
      const isUnary =
        (t.value === '+' || t.value === '-') &&
        (!prev || (prev.type === 'punct' && prev.value !== ')' && prev.value !== ']' && prev.value !== '++' && prev.value !== '--') ||
          (prev.type === 'ident' && REGEX_PREV_KEYWORDS.has(prev.value)));
      if (isUnary) {
        if (current && !current.endsWith(' ') && !current.endsWith('(') && !current.endsWith('[')) {
          current += ' ';
        }
        current += t.value;
      } else {
        current = current.trimEnd() + ' ' + t.value + ' ';
      }
      continue;
    }

    if (
      current.length > 0 &&
      !current.endsWith(' ') &&
      !current.endsWith('(') &&
      !current.endsWith('[') &&
      !current.endsWith('.') &&
      !current.endsWith('?.') &&
      !current.endsWith('!') &&
      t.value !== '++' &&
      t.value !== '--'
    ) {
      const lastChar = current[current.length - 1];
      if (!(lastChar === '+' || lastChar === '-') || t.type !== 'number') {
        if (prev && (prev.type === 'ident' || prev.type === 'number' || prev.type === 'string' || prev.type === 'template' || prev.value === ')' || prev.value === '}' || prev.value === ']')) {
          current += ' ';
        }
      }
    }

    current += t.value;
    if (t.type === 'ident' && spaceAfterKeyword.has(t.value) && next && next.type === 'ident') {
      current += ' ';
    }
  }

  pushLine();
  return { ok: true, output: lines.join('\n'), warnings };
}

export function minifyJavaScript(code: string): CodeFormatResult {
  const warnings: string[] = [];
  const sizeErr = checkInputSize(code);
  if (sizeErr) return { ok: false, output: code, error: { message: sizeErr, line: 1, column: 1 }, warnings };
  if (!code.trim()) return { ok: false, output: '', error: { message: 'Input is empty.', line: 1, column: 1 }, warnings };

  const { tokens, error } = tokenizeJavaScript(code);
  if (error) return { ok: false, output: code, error, warnings };

  const stripped = tokens.filter((t) => t.type !== 'lineComment' && t.type !== 'blockComment' && t.type !== 'ws');
  let out = '';
  let prevMeaningful: JsToken | null = null;
  let sawNewline = false;

  const isWordToken = (t: JsToken) => t.type === 'ident' || t.type === 'number';

  for (const t of stripped) {
    if (t.type === 'nl') {
      sawNewline = true;
      continue;
    }

    if (prevMeaningful) {
      const needSpace =
        (isWordToken(prevMeaningful) && isWordToken(t)) ||
        (prevMeaningful.value === '+' && t.value === '+') ||
        (prevMeaningful.value === '-' && t.value === '-') ||
        (prevMeaningful.value === '/' && t.type === 'regex') ||
        (sawNewline &&
          (prevMeaningful.type === 'ident' ||
            prevMeaningful.type === 'number' ||
            prevMeaningful.type === 'string' ||
            prevMeaningful.type === 'template' ||
            prevMeaningful.value === ')' ||
            prevMeaningful.value === ']' ||
            prevMeaningful.value === '}') &&
          t.value !== ';' &&
          t.value !== ',' &&
          t.value !== ')' &&
          t.value !== ']' &&
          t.value !== '}' &&
          t.value !== '.');

      if (needSpace) {
        out += prevMeaningful.value === 'return' || prevMeaningful.value === 'throw' || prevMeaningful.value === 'break' || prevMeaningful.value === 'continue'
          ? (sawNewline ? ';' : ' ')
          : sawNewline && !isWordToken(t)
          ? '\n'
          : ' ';
      }
    }

    out += t.value;
    prevMeaningful = t;
    sawNewline = false;
  }

  return { ok: true, output: out.trim(), warnings };
}

// =============================================================================
// CSS FORMATTER, MINIFIER & SPECIFICITY CALCULATOR
// =============================================================================

export function formatCss(code: string, indent: IndentOption = '2'): CodeFormatResult {
  const warnings: string[] = [];
  const sizeErr = checkInputSize(code);
  if (sizeErr) return { ok: false, output: code, error: { message: sizeErr, line: 1, column: 1 }, warnings };
  if (!code.trim()) return { ok: false, output: '', error: { message: 'CSS input is empty.', line: 1, column: 1 }, warnings };

  const indentUnit = resolveIndentUnit(indent);
  let i = 0;
  let line = 1;
  let col = 1;
  let depth = 0;
  let out = '';
  let buf = '';

  const adv = (n = 1) => {
    const s = code.slice(i, i + n);
    for (const c of s) {
      if (c === '\n') { line++; col = 1; } else col++;
    }
    i += n;
    return s;
  };

  const flushBuf = () => {
    const t = buf.trim().replace(/\s+/g, ' ');
    buf = '';
    return t;
  };

  while (i < code.length) {
    const startLine = line;
    const startCol = col;
    const ch = code[i];

    if (ch === '/' && code[i + 1] === '*') {
      const pending = flushBuf();
      if (pending) out += indentUnit.repeat(depth) + pending + '\n';
      let comment = adv(2);
      let closed = false;
      while (i < code.length) {
        if (code[i] === '*' && code[i + 1] === '/') {
          comment += adv(2);
          closed = true;
          break;
        }
        comment += adv(1);
      }
      if (!closed) {
        return { ok: false, output: code, error: { message: 'Unclosed CSS comment.', line: startLine, column: startCol }, warnings };
      }
      out += indentUnit.repeat(depth) + comment.trim() + '\n';
      continue;
    }

    if (ch === '"' || ch === "'") {
      const q = ch;
      let str = adv(1);
      let closed = false;
      while (i < code.length) {
        const c = code[i];
        if (c === '\\') { str += adv(Math.min(2, code.length - i)); continue; }
        str += adv(1);
        if (c === q) { closed = true; break; }
      }
      if (!closed) {
        return { ok: false, output: code, error: { message: `Unclosed CSS string (${q}).`, line: startLine, column: startCol }, warnings };
      }
      buf += str;
      continue;
    }

    if (ch === '{') {
      adv(1);
      const sel = flushBuf().replace(/\s*,\s*/g, ', ');
      out += `${indentUnit.repeat(depth)}${sel} {\n`;
      depth++;
      continue;
    }

    if (ch === '}') {
      adv(1);
      const rem = flushBuf();
      if (rem) {
        const colon = rem.indexOf(':');
        if (colon > 0 && !rem.startsWith('@')) {
          out += `${indentUnit.repeat(depth)}${rem.slice(0, colon).trim()}: ${rem.slice(colon + 1).trim()};\n`;
        } else {
          out += `${indentUnit.repeat(depth)}${rem}\n`;
        }
      }
      if (depth === 0) {
        return { ok: false, output: code, error: { message: 'Unexpected closing "}".', line: startLine, column: startCol }, warnings };
      }
      depth--;
      out += `${indentUnit.repeat(depth)}}\n${depth === 0 ? '\n' : ''}`;
      continue;
    }

    if (ch === ';') {
      adv(1);
      const decl = flushBuf();
      if (decl) {
        const colon = decl.indexOf(':');
        if (colon > 0 && !decl.startsWith('@')) {
          out += `${indentUnit.repeat(depth)}${decl.slice(0, colon).trim()}: ${decl.slice(colon + 1).trim()};\n`;
        } else {
          out += `${indentUnit.repeat(depth)}${decl};\n`;
        }
      }
      continue;
    }

    buf += adv(1);
  }

  if (depth > 0) {
    return { ok: false, output: code, error: { message: `Missing ${depth} closing "}" brace(s).`, line, column: col }, warnings };
  }
  const tail = flushBuf();
  if (tail) out += tail + '\n';

  return { ok: true, output: out.replace(/\n{3,}/g, '\n\n').trimEnd() + '\n', warnings };
}

export function minifyCss(code: string): CodeFormatResult {
  const warnings: string[] = [];
  const sizeErr = checkInputSize(code);
  if (sizeErr) return { ok: false, output: code, error: { message: sizeErr, line: 1, column: 1 }, warnings };
  if (!code.trim()) return { ok: false, output: '', error: { message: 'CSS input is empty.', line: 1, column: 1 }, warnings };

  let i = 0;
  let line = 1;
  let col = 1;
  let out = '';
  let depth = 0;

  const adv = (n = 1) => {
    const s = code.slice(i, i + n);
    for (const c of s) {
      if (c === '\n') { line++; col = 1; } else col++;
    }
    i += n;
    return s;
  };

  while (i < code.length) {
    const startLine = line;
    const startCol = col;
    const ch = code[i];

    if (ch === '/' && code[i + 1] === '*') {
      adv(2);
      let closed = false;
      while (i < code.length) {
        if (code[i] === '*' && code[i + 1] === '/') { adv(2); closed = true; break; }
        adv(1);
      }
      if (!closed) {
        return { ok: false, output: code, error: { message: 'Unclosed CSS comment.', line: startLine, column: startCol }, warnings };
      }
      continue;
    }

    if (ch === '"' || ch === "'") {
      const q = ch;
      let str = adv(1);
      let closed = false;
      while (i < code.length) {
        const c = code[i];
        if (c === '\\') { str += adv(Math.min(2, code.length - i)); continue; }
        str += adv(1);
        if (c === q) { closed = true; break; }
      }
      if (!closed) {
        return { ok: false, output: code, error: { message: `Unclosed CSS string (${q}).`, line: startLine, column: startCol }, warnings };
      }
      out += str;
      continue;
    }

    if (/\s/.test(ch)) {
      while (i < code.length && /\s/.test(code[i])) adv(1);
      const prev = out[out.length - 1] || '';
      const next = code[i] || '';
      const punct = new Set(['{', '}', ':', ';', ',', '>', '+', '~', '(', '']);
      if (prev && next && !punct.has(prev) && !punct.has(next)) {
        out += ' ';
      }
      continue;
    }

    if (ch === '{') depth++;
    else if (ch === '}') {
      if (depth === 0) {
        return { ok: false, output: code, error: { message: 'Unexpected closing "}".', line: startLine, column: startCol }, warnings };
      }
      depth--;
      if (out.endsWith(';')) out = out.slice(0, -1);
    }

    out += adv(1);
  }

  if (depth > 0) {
    return { ok: false, output: code, error: { message: `Missing ${depth} closing "}" brace(s).`, line, column: col }, warnings };
  }

  return { ok: true, output: out.trim(), warnings };
}

export interface CssSpecificityEntry {
  selector: string;
  idCount: number;
  classAttrPseudoCount: number;
  typePseudoElemCount: number;
  tuple: string;
  numericWeight: number;
}

function splitTopLevelCommas(input: string): string[] {
  const parts: string[] = [];
  let current = '';
  let paren = 0;
  let bracket = 0;
  let quote: string | null = null;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quote) {
      current += ch;
      if (ch === '\\' && i + 1 < input.length) { current += input[++i]; continue; }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") { quote = ch; current += ch; continue; }
    if (ch === '(') paren++;
    else if (ch === ')' && paren > 0) paren--;
    else if (ch === '[') bracket++;
    else if (ch === ']' && bracket > 0) bracket--;
    else if (ch === ',' && paren === 0 && bracket === 0) {
      if (current.trim()) parts.push(current.trim());
      current = '';
      continue;
    }
    current += ch;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function computeSingleSelectorSpecificity(sel: string): [number, number, number] {
  let a = 0;
  let b = 0;
  let c = 0;
  let i = 0;

  const isIdentChar = (ch: string) => /[a-zA-Z0-9_-]/.test(ch) || ch.charCodeAt(0) >= 128;

  while (i < sel.length) {
    const ch = sel[i];
    if (/\s|>|\+|~|\*/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '[') {
      b++;
      let bracketQuote: string | null = null;
      i++;
      while (i < sel.length) {
        const sc = sel[i];
        if (bracketQuote) {
          if (sc === '\\') i += 2;
          else if (sc === bracketQuote) { bracketQuote = null; i++; }
          else i++;
        } else if (sc === '"' || sc === "'") {
          bracketQuote = sc;
          i++;
        } else if (sc === ']') {
          i++;
          break;
        } else {
          i++;
        }
      }
      continue;
    }
    if (ch === '#') {
      a++;
      i++;
      while (i < sel.length && isIdentChar(sel[i])) i++;
      continue;
    }
    if (ch === '.') {
      b++;
      i++;
      while (i < sel.length && isIdentChar(sel[i])) i++;
      continue;
    }
    if (ch === ':') {
      if (sel[i + 1] === ':') {
        c++;
        i += 2;
        while (i < sel.length && isIdentChar(sel[i])) i++;
        continue;
      }
      i++;
      let name = '';
      while (i < sel.length && isIdentChar(sel[i])) {
        name += sel[i];
        i++;
      }
      const lower = name.toLowerCase();
      if (sel[i] === '(') {
        // Read balanced parens
        let depth = 1;
        i++;
        const innerStart = i;
        let pQuote: string | null = null;
        while (i < sel.length && depth > 0) {
          const sc = sel[i];
          if (pQuote) {
            if (sc === '\\') i += 2;
            else if (sc === pQuote) { pQuote = null; i++; }
            else i++;
          } else if (sc === '"' || sc === "'") {
            pQuote = sc;
            i++;
          } else if (sc === '(') {
            depth++;
            i++;
          } else if (sc === ')') {
            depth--;
            if (depth === 0) break;
            i++;
          } else {
            i++;
          }
        }
        const inner = sel.slice(innerStart, i);
        if (sel[i] === ')') i++;

        if (lower === 'where') {
          // :where() always contributes 0 specificity
        } else if (lower === 'is' || lower === 'not' || lower === 'has' || lower === 'matches') {
          const args = splitTopLevelCommas(inner);
          let best: [number, number, number] = [0, 0, 0];
          for (const arg of args) {
            const sp = computeSingleSelectorSpecificity(arg);
            if (sp[0] > best[0] || (sp[0] === best[0] && (sp[1] > best[1] || (sp[1] === best[1] && sp[2] > best[2])))) {
              best = sp;
            }
          }
          a += best[0];
          b += best[1];
          c += best[2];
        } else {
          b++;
        }
      } else if (lower === 'before' || lower === 'after' || lower === 'first-line' || lower === 'first-letter') {
        c++;
      } else {
        b++;
      }
      continue;
    }
    if (isIdentChar(ch)) {
      c++;
      while (i < sel.length && isIdentChar(sel[i])) i++;
      continue;
    }
    i++;
  }

  return [a, b, c];
}

export function calculateCssSpecificity(selectorInput: string): CssSpecificityEntry[] {
  const selectors = selectorInput
    .split('\n')
    .flatMap((line) => splitTopLevelCommas(line))
    .map((s) => s.trim())
    .filter(Boolean);

  return selectors
    .map((selector) => {
      const [idCount, classAttrPseudoCount, typePseudoElemCount] = computeSingleSelectorSpecificity(selector);
      return {
        selector,
        idCount,
        classAttrPseudoCount,
        typePseudoElemCount,
        tuple: `(${idCount}, ${classAttrPseudoCount}, ${typePseudoElemCount})`,
        numericWeight: idCount * 10000 + classAttrPseudoCount * 100 + typePseudoElemCount,
      };
    })
    .sort((x, y) => y.numericWeight - x.numericWeight);
}

// =============================================================================
// HTML FORMATTER, MINIFIER & ENTITY CODEC
// =============================================================================

const VOID_HTML_TAGS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr',
]);

const RAW_HTML_TAGS = new Set(['script', 'style', 'pre', 'textarea', 'code']);

export function formatHtml(html: string, indent: IndentOption = '2'): CodeFormatResult {
  const warnings: string[] = [];
  const sizeErr = checkInputSize(html);
  if (sizeErr) return { ok: false, output: html, error: { message: sizeErr, line: 1, column: 1 }, warnings };
  if (!html.trim()) return { ok: false, output: '', error: { message: 'HTML input is empty.', line: 1, column: 1 }, warnings };

  const indentUnit = resolveIndentUnit(indent);
  const tokens: Array<{ kind: 'tag' | 'comment' | 'doctype' | 'text'; raw: string }> = [];

  let i = 0;
  while (i < html.length) {
    if (html.startsWith('<!--', i)) {
      const end = html.indexOf('-->', i + 4);
      if (end === -1) {
        return { ok: false, output: html, error: { message: 'Unclosed HTML comment (missing "-->").', line: 1, column: 1 }, warnings };
      }
      tokens.push({ kind: 'comment', raw: html.slice(i, end + 3) });
      i = end + 3;
      continue;
    }

    if (html[i] === '<' && /^<![a-zA-Z]/i.test(html.slice(i, i + 12))) {
      const end = html.indexOf('>', i);
      if (end === -1) break;
      tokens.push({ kind: 'doctype', raw: html.slice(i, end + 1) });
      i = end + 1;
      continue;
    }

    if (html[i] === '<' && (html[i + 1] === '/' || /[a-zA-Z]/.test(html[i + 1] || ''))) {
      let j = i + 1;
      let q: string | null = null;
      while (j < html.length) {
        const c = html[j];
        if (q) {
          if (c === q) q = null;
        } else if (c === '"' || c === "'") {
          q = c;
        } else if (c === '>') {
          break;
        }
        j++;
      }
      if (j >= html.length) {
        return { ok: false, output: html, error: { message: 'Unclosed HTML tag bracket "<".', line: 1, column: 1 }, warnings };
      }
      const tagRaw = html.slice(i, j + 1);
      tokens.push({ kind: 'tag', raw: tagRaw });
      i = j + 1;

      const openMatch = tagRaw.match(/^<([a-zA-Z0-9-]+)/);
      if (openMatch && !tagRaw.endsWith('/>')) {
        const tagName = openMatch[1].toLowerCase();
        if (RAW_HTML_TAGS.has(tagName)) {
          const closeRe = new RegExp(`</${tagName}\\s*>`, 'i');
          const rest = html.slice(i);
          const closeMatch = closeRe.exec(rest);
          if (closeMatch) {
            const innerRaw = rest.slice(0, closeMatch.index);
            if (innerRaw) tokens.push({ kind: 'text', raw: innerRaw });
            tokens.push({ kind: 'tag', raw: closeMatch[0] });
            i += closeMatch.index + closeMatch[0].length;
          }
        }
      }
      continue;
    }

    const nextLt = html.indexOf('<', i + 1);
    const slice = nextLt === -1 ? html.slice(i) : html.slice(i, nextLt);
    tokens.push({ kind: 'text', raw: slice });
    i = nextLt === -1 ? html.length : nextLt;
  }

  const out: string[] = [];
  let depth = 0;
  const openStack: string[] = [];
  let insideRawPre = false;

  for (let idx = 0; idx < tokens.length; idx++) {
    const tok = tokens[idx];
    if (tok.kind === 'doctype' || tok.kind === 'comment') {
      out.push(indentUnit.repeat(depth) + tok.raw.trim());
      continue;
    }

    if (tok.kind === 'text') {
      if (insideRawPre) {
        out.push(tok.raw.replace(/^\n+|\n+$/g, ''));
      } else {
        const cleaned = tok.raw.replace(/\s+/g, ' ').trim();
        if (cleaned) out.push(indentUnit.repeat(depth) + cleaned);
      }
      continue;
    }

    const raw = tok.raw.trim();
    if (raw.startsWith('</')) {
      const nameMatch = raw.match(/^<\/([a-zA-Z0-9-]+)/);
      const tagName = nameMatch ? nameMatch[1].toLowerCase() : '';
      insideRawPre = false;
      if (openStack.length > 0 && openStack[openStack.length - 1] === tagName) {
        openStack.pop();
      } else if (tagName && openStack.includes(tagName)) {
        warnings.push(`Closing tag </${tagName}> skipped an unclosed inner element.`);
        while (openStack.length > 0 && openStack[openStack.length - 1] !== tagName) openStack.pop();
        openStack.pop();
      } else if (tagName) {
        warnings.push(`Unexpected closing tag </${tagName}>.`);
      }
      depth = Math.max(0, depth - 1);
      out.push(indentUnit.repeat(depth) + `</${tagName || raw.slice(2, -1).trim()}>`);
      continue;
    }

    const openMatch = raw.match(/^<([a-zA-Z0-9-]+)/);
    const tagName = openMatch ? openMatch[1].toLowerCase() : '';
    const selfClosing = raw.endsWith('/>') || VOID_HTML_TAGS.has(tagName);
    out.push(indentUnit.repeat(depth) + raw);
    if (!selfClosing && tagName) {
      openStack.push(tagName);
      depth++;
      insideRawPre = RAW_HTML_TAGS.has(tagName);
    }
  }

  if (openStack.length > 0) {
    warnings.push(`Potentially unclosed HTML tag(s): ${openStack.join(', ')}`);
  }

  return { ok: true, output: out.join('\n'), warnings };
}

export function minifyHtml(html: string, removeComments = true): CodeFormatResult {
  const warnings: string[] = [];
  const sizeErr = checkInputSize(html);
  if (sizeErr) return { ok: false, output: html, error: { message: sizeErr, line: 1, column: 1 }, warnings };
  if (!html.trim()) return { ok: false, output: '', error: { message: 'HTML input is empty.', line: 1, column: 1 }, warnings };

  let out = '';
  let i = 0;
  while (i < html.length) {
    if (html.startsWith('<!--', i)) {
      const end = html.indexOf('-->', i + 4);
      if (end === -1) break;
      if (!removeComments) out += html.slice(i, end + 3);
      i = end + 3;
      continue;
    }

    const rawMatch = html.slice(i).match(/^<(pre|textarea|script|style|code)\b[^>]*>/i);
    if (rawMatch) {
      const tag = rawMatch[1].toLowerCase();
      out += rawMatch[0];
      i += rawMatch[0].length;
      const closeRe = new RegExp(`</${tag}\\s*>`, 'i');
      const rest = html.slice(i);
      const closeMatch = closeRe.exec(rest);
      if (closeMatch) {
        const inner = rest.slice(0, closeMatch.index);
        out += tag === 'style' ? (minifyCss(inner).ok ? minifyCss(inner).output : inner) : inner;
        out += closeMatch[0];
        i += closeMatch.index + closeMatch[0].length;
      }
      continue;
    }

    if (/\s/.test(html[i])) {
      while (i < html.length && /\s/.test(html[i])) i++;
      const prev = out[out.length - 1] || '';
      const next = html[i] || '';
      if (prev !== '>' && next !== '<') {
        out += ' ';
      } else if (prev === '>' && next && next !== '<') {
        out += '';
      }
      continue;
    }

    out += html[i++];
  }

  return { ok: true, output: out.trim(), warnings };
}

const NAMED_HTML_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: '\u00a0',
  copy: '\u00a9',
  reg: '\u00ae',
  trade: '\u2122',
  euro: '\u20ac',
  pound: '\u00a3',
  yen: '\u00a5',
  cent: '\u00a2',
  mdash: '\u2014',
  ndash: '\u2013',
  hellip: '\u2026',
  laquo: '\u00ab',
  raquo: '\u00bb',
  times: '\u00d7',
  divide: '\u00f7',
  plusmn: '\u00b1',
  deg: '\u00b0',
  bull: '\u2022',
  lsquo: '\u2018',
  rsquo: '\u2019',
  ldquo: '\u201c',
  rdquo: '\u201d',
};

export function encodeHtmlEntities(input: string, encodeAllNonAscii = false): string {
  let out = '';
  for (const ch of input) {
    if (ch === '&') out += '&amp;';
    else if (ch === '<') out += '&lt;';
    else if (ch === '>') out += '&gt;';
    else if (ch === '"') out += '&quot;';
    else if (ch === "'") out += '&#39;';
    else if (encodeAllNonAscii && (ch.codePointAt(0) ?? 0) > 127) {
      out += `&#${ch.codePointAt(0)};`;
    } else {
      out += ch;
    }
  }
  return out;
}

export function decodeHtmlEntities(input: string): string {
  return input.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z]+);/g, (full, entity: string) => {
    if (entity.startsWith('#x') || entity.startsWith('#X')) {
      const code = Number.parseInt(entity.slice(2), 16);
      if (Number.isInteger(code) && code >= 0 && code <= 0x10ffff) {
        return String.fromCodePoint(code);
      }
      return full;
    }
    if (entity.startsWith('#')) {
      const code = Number.parseInt(entity.slice(1), 10);
      if (Number.isInteger(code) && code >= 0 && code <= 0x10ffff) {
        return String.fromCodePoint(code);
      }
      return full;
    }
    return NAMED_HTML_ENTITIES[entity] ?? full;
  });
}
