import { checkInputSize, resolveIndentUnit, type CodeSyntaxError, type IndentOption } from './codeFormatterAndMinifier';

// =============================================================================
// SQL DIALECT-AWARE FORMATTER & STRUCTURAL VALIDATOR
// =============================================================================

export type SqlDialect = 'standard' | 'postgresql' | 'mysql' | 'sqlite';
export type KeywordCase = 'upper' | 'lower' | 'preserve';

interface SqlToken {
  type: 'ws' | 'lineComment' | 'blockComment' | 'string' | 'identQuoted' | 'word' | 'number' | 'punct';
  value: string;
  line: number;
  col: number;
}

const SQL_CLAUSE_KEYWORDS = new Set([
  'SELECT', 'FROM', 'WHERE', 'GROUP', 'ORDER', 'HAVING', 'LIMIT', 'OFFSET', 'FETCH',
  'INNER', 'LEFT', 'RIGHT', 'FULL', 'CROSS', 'JOIN', 'ON', 'USING',
  'UNION', 'INTERSECT', 'EXCEPT', 'VALUES', 'SET', 'INTO',
  'INSERT', 'UPDATE', 'DELETE', 'CREATE', 'ALTER', 'DROP', 'TRUNCATE', 'WITH',
  'RETURNING', 'CONFLICT', 'DO',
]);

const SQL_ALL_KEYWORDS = new Set([
  ...SQL_CLAUSE_KEYWORDS,
  'ALL', 'AND', 'AS', 'ASC', 'BEGIN', 'BETWEEN', 'BY', 'CASE', 'CAST', 'CHECK',
  'COALESCE', 'COLUMN', 'COMMIT', 'CONSTRAINT', 'COUNT', 'AVG', 'SUM', 'MIN', 'MAX',
  'DEFAULT', 'DESC', 'DISTINCT', 'ELSE', 'END', 'EXISTS', 'EXPLAIN', 'FALSE', 'FOR',
  'FOREIGN', 'IF', 'ILIKE', 'IN', 'INDEX', 'IS', 'KEY', 'LIKE', 'NOT', 'NULL',
  'OR', 'OUTER', 'OVER', 'PARTITION', 'PRIMARY', 'REFERENCES', 'ROLLBACK',
  'TABLE', 'TEMPORARY', 'THEN', 'TRUE', 'UNIQUE', 'VIEW', 'WHEN', 'WINDOW',
  'INT', 'INTEGER', 'BIGINT', 'TEXT', 'VARCHAR', 'BOOLEAN', 'TIMESTAMP', 'NUMERIC', 'JSONB',
]);

const SQL_STATEMENT_STARTERS = new Set([
  'SELECT', 'WITH', 'INSERT', 'UPDATE', 'DELETE', 'CREATE', 'ALTER', 'DROP',
  'TRUNCATE', 'EXPLAIN', 'BEGIN', 'COMMIT', 'ROLLBACK', 'PRAGMA', 'SHOW', 'DESCRIBE',
]);

function tokenizeSql(raw: string): { tokens: SqlToken[]; error?: CodeSyntaxError } {
  const tokens: SqlToken[] = [];
  let i = 0;
  let line = 1;
  let col = 1;

  const adv = (n = 1) => {
    const s = raw.slice(i, i + n);
    for (const c of s) {
      if (c === '\n') { line++; col = 1; } else col++;
    }
    i += n;
    return s;
  };

  while (i < raw.length) {
    const startLine = line;
    const startCol = col;
    const ch = raw[i];

    if (/\s/.test(ch)) {
      let ws = '';
      while (i < raw.length && /\s/.test(raw[i])) ws += adv(1);
      tokens.push({ type: 'ws', value: ws, line: startLine, col: startCol });
      continue;
    }

    if (ch === '-' && raw[i + 1] === '-') {
      let c = '';
      while (i < raw.length && raw[i] !== '\n') c += adv(1);
      tokens.push({ type: 'lineComment', value: c, line: startLine, col: startCol });
      continue;
    }

    if (ch === '/' && raw[i + 1] === '*') {
      let c = adv(2);
      let closed = false;
      while (i < raw.length) {
        if (raw[i] === '*' && raw[i + 1] === '/') { c += adv(2); closed = true; break; }
        c += adv(1);
      }
      if (!closed) return { tokens, error: { message: 'Unclosed SQL block comment (missing "*/").', line: startLine, column: startCol } };
      tokens.push({ type: 'blockComment', value: c, line: startLine, col: startCol });
      continue;
    }

    if (ch === "'") {
      let s = adv(1);
      let closed = false;
      while (i < raw.length) {
        if (raw[i] === '\\' && raw[i + 1]) { s += adv(2); continue; }
        if (raw[i] === "'" && raw[i + 1] === "'") { s += adv(2); continue; }
        const c = adv(1);
        s += c;
        if (c === "'") { closed = true; break; }
      }
      if (!closed) return { tokens, error: { message: "Unterminated SQL string literal (').", line: startLine, column: startCol } };
      tokens.push({ type: 'string', value: s, line: startLine, col: startCol });
      continue;
    }

    if (ch === '"' || ch === '`') {
      const q = ch;
      let s = adv(1);
      let closed = false;
      while (i < raw.length) {
        if (raw[i] === q && raw[i + 1] === q) { s += adv(2); continue; }
        const c = adv(1);
        s += c;
        if (c === q) { closed = true; break; }
      }
      if (!closed) return { tokens, error: { message: `Unterminated quoted identifier (${q}).`, line: startLine, column: startCol } };
      tokens.push({ type: 'identQuoted', value: s, line: startLine, col: startCol });
      continue;
    }

    if (/[a-zA-Z_$@]/.test(ch)) {
      let w = '';
      while (i < raw.length && /[a-zA-Z0-9_$@]/.test(raw[i])) w += adv(1);
      tokens.push({ type: 'word', value: w, line: startLine, col: startCol });
      continue;
    }

    if (/[0-9]/.test(ch)) {
      let num = '';
      while (i < raw.length && /[0-9.]/.test(raw[i])) num += adv(1);
      tokens.push({ type: 'number', value: num, line: startLine, col: startCol });
      continue;
    }

    const two = raw.slice(i, i + 2);
    if (two === '<>' || two === '!=' || two === '<=' || two === '>=' || two === '||' || two === '::' || two === '->>' || two === '->') {
      tokens.push({ type: 'punct', value: adv(2), line: startLine, col: startCol });
    } else {
      tokens.push({ type: 'punct', value: adv(1), line: startLine, col: startCol });
    }
  }

  return { tokens };
}

export function formatSql(
  sql: string,
  options: { dialect?: SqlDialect; keywordCase?: KeywordCase; indent?: IndentOption } = {}
): { ok: boolean; output: string; error?: CodeSyntaxError } {
  const sizeErr = checkInputSize(sql);
  if (sizeErr) return { ok: false, output: sql, error: { message: sizeErr, line: 1, column: 1 } };
  if (!sql.trim()) return { ok: false, output: '', error: { message: 'SQL input is empty.', line: 1, column: 1 } };

  const { tokens, error } = tokenizeSql(sql);
  if (error) return { ok: false, output: sql, error };

  const kwCase = options.keywordCase || 'upper';
  const indentUnit = resolveIndentUnit(options.indent || '2');
  const meaningful = tokens.filter((t) => t.type !== 'ws');

  const formatKw = (w: string) => {
    const up = w.toUpperCase();
    if (!SQL_ALL_KEYWORDS.has(up)) return w;
    if (kwCase === 'upper') return up;
    if (kwCase === 'lower') return w.toLowerCase();
    return w;
  };

  const lines: string[] = [];
  let lineBuf = '';
  let parenDepth = 0;

  const flush = () => {
    const trimmed = lineBuf.trim();
    if (trimmed) lines.push(trimmed);
    lineBuf = '';
  };

  const majorNewlineClauses = new Set([
    'SELECT', 'FROM', 'WHERE', 'HAVING', 'LIMIT', 'OFFSET', 'VALUES', 'SET',
    'UNION', 'INTERSECT', 'EXCEPT', 'RETURNING', 'INSERT', 'UPDATE', 'DELETE', 'WITH',
  ]);
  const twoWordClauses = new Set(['GROUP', 'ORDER', 'INNER', 'LEFT', 'RIGHT', 'FULL', 'CROSS']);

  for (let i = 0; i < meaningful.length; i++) {
    const t = meaningful[i];
    const next = i + 1 < meaningful.length ? meaningful[i + 1] : null;
    const prev = i > 0 ? meaningful[i - 1] : null;

    if (t.type === 'lineComment' || t.type === 'blockComment') {
      flush();
      lines.push(indentUnit.repeat(parenDepth) + t.value);
      continue;
    }

    if (t.value === '(') {
      if (prev && prev.type === 'word' && SQL_ALL_KEYWORDS.has(prev.value.toUpperCase())) {
        lineBuf += ' (';
      } else {
        lineBuf += '(';
      }
      parenDepth++;
      continue;
    }

    if (t.value === ')') {
      parenDepth = Math.max(0, parenDepth - 1);
      lineBuf = lineBuf.trimEnd() + ')';
      continue;
    }

    if (t.value === ';') {
      lineBuf = lineBuf.trimEnd() + ';';
      flush();
      if (i + 1 < meaningful.length) lines.push('');
      continue;
    }

    if (t.value === ',') {
      lineBuf = lineBuf.trimEnd() + ',';
      if (parenDepth === 0) {
        flush();
        lineBuf = indentUnit;
      } else {
        lineBuf += ' ';
      }
      continue;
    }

    if (t.value === '.' || t.value === '::') {
      lineBuf = lineBuf.trimEnd() + t.value;
      continue;
    }

    if (t.type === 'word') {
      const up = t.value.toUpperCase();
      if (parenDepth === 0) {
        if (majorNewlineClauses.has(up)) {
          flush();
          lineBuf = formatKw(t.value);
          if (up === 'SELECT') {
            flush();
            lineBuf = indentUnit;
          }
          continue;
        }
        if (twoWordClauses.has(up) && next && next.type === 'word' && (next.value.toUpperCase() === 'BY' || next.value.toUpperCase() === 'JOIN')) {
          flush();
          lineBuf = `${formatKw(t.value)} ${formatKw(next.value)}`;
          i++;
          continue;
        }
        if (up === 'JOIN' || ((up === 'AND' || up === 'OR') && lineBuf.trim().length > 0)) {
          flush();
          lineBuf = `${up === 'JOIN' ? '' : indentUnit}${formatKw(t.value)}`;
          continue;
        }
      }
      const rendered = formatKw(t.value);
      if (lineBuf && !lineBuf.endsWith(' ') && !lineBuf.endsWith('(') && !lineBuf.endsWith('.') && !lineBuf.endsWith('::')) {
        lineBuf += ' ';
      }
      lineBuf += rendered;
      continue;
    }

    if (lineBuf && !lineBuf.endsWith(' ') && !lineBuf.endsWith('(') && !lineBuf.endsWith('.') && !lineBuf.endsWith('::')) {
      lineBuf += ' ';
    }
    lineBuf += t.value;
  }

  flush();
  return { ok: true, output: lines.join('\n') };
}

export interface SqlValidationReport {
  valid: boolean;
  dialect: SqlDialect;
  statementCount: number;
  statementTypes: string[];
  errors: CodeSyntaxError[];
  warnings: string[];
}

export function validateSqlQuery(sql: string, dialect: SqlDialect = 'standard'): SqlValidationReport {
  const errors: CodeSyntaxError[] = [];
  const warnings: string[] = [];
  const sizeErr = checkInputSize(sql);
  if (sizeErr) {
    return { valid: false, dialect, statementCount: 0, statementTypes: [], errors: [{ message: sizeErr, line: 1, column: 1 }], warnings };
  }
  if (!sql.trim()) {
    return { valid: false, dialect, statementCount: 0, statementTypes: [], errors: [{ message: 'SQL query is empty.', line: 1, column: 1 }], warnings };
  }

  const { tokens, error } = tokenizeSql(sql);
  if (error) {
    return { valid: false, dialect, statementCount: 0, statementTypes: [], errors: [error], warnings };
  }

  const codeTokens = tokens.filter((t) => t.type !== 'ws' && t.type !== 'lineComment' && t.type !== 'blockComment');
  if (codeTokens.length === 0) {
    return {
      valid: false,
      dialect,
      statementCount: 0,
      statementTypes: [],
      errors: [{ message: 'Query contains only comments/whitespace and no SQL statements.', line: 1, column: 1 }],
      warnings,
    };
  }

  // Split by semicolon into individual statements
  const statements: SqlToken[][] = [];
  let curStmt: SqlToken[] = [];
  for (const t of codeTokens) {
    if (t.value === ';') {
      if (curStmt.length > 0) statements.push(curStmt);
      curStmt = [];
    } else {
      curStmt.push(t);
    }
  }
  if (curStmt.length > 0) statements.push(curStmt);

  const statementTypes: string[] = [];

  for (const stmt of statements) {
    // Check parens balance
    const pStack: SqlToken[] = [];
    for (const t of stmt) {
      if (t.value === '(') pStack.push(t);
      else if (t.value === ')') {
        if (pStack.length === 0) errors.push({ message: 'Unexpected closing parenthesis ")".', line: t.line, column: t.col });
        else pStack.pop();
      }
    }
    for (const open of pStack) {
      errors.push({ message: 'Unclosed opening parenthesis "(".', line: open.line, column: open.col });
    }

    const first = stmt[0];
    const firstUp = first.type === 'word' ? first.value.toUpperCase() : '';
    if (!SQL_STATEMENT_STARTERS.has(firstUp)) {
      errors.push({
        message: `Unrecognized SQL statement starter "${first.value}". Expected SELECT, INSERT, UPDATE, DELETE, CREATE, WITH, etc.`,
        line: first.line,
        column: first.col,
      });
      continue;
    }
    statementTypes.push(firstUp);

    // Dialect-specific identifier quote hints
    if (dialect === 'postgresql' && stmt.some((t) => t.type === 'identQuoted' && t.value.startsWith('`'))) {
      warnings.push('Backtick (`) identifiers are MySQL/SQLite style; PostgreSQL expects double quotes (").');
    }

    // Structural clause checks
    for (let i = 0; i < stmt.length; i++) {
      const t = stmt[i];
      const next = i + 1 < stmt.length ? stmt[i + 1] : null;
      const up = t.type === 'word' ? t.value.toUpperCase() : '';

      if (t.value === ',' && next && (next.value === ')' || (next.type === 'word' && SQL_CLAUSE_KEYWORDS.has(next.value.toUpperCase())))) {
        errors.push({ message: `Trailing comma before "${next.value}".`, line: t.line, column: t.col });
      }
      if ((up === 'SELECT' || up === 'FROM' || up === 'WHERE' || up === 'JOIN') && (!next || (next.type === 'word' && SQL_CLAUSE_KEYWORDS.has(next.value.toUpperCase()) && !(up === 'SELECT' && next.value.toUpperCase() === 'DISTINCT') && !(up === 'SELECT' && next.value.toUpperCase() === 'ALL')))) {
        errors.push({ message: `SQL clause "${up}" is missing its expression or target.`, line: t.line, column: t.col });
      }
    }

    if ((firstUp === 'UPDATE' || firstUp === 'DELETE') && !stmt.some((t) => t.type === 'word' && t.value.toUpperCase() === 'WHERE')) {
      warnings.push(`${firstUp} statement has no WHERE clause and would affect all rows in the target table.`);
    }
    if (firstUp === 'SELECT' && stmt.some((t) => t.value === '*')) {
      warnings.push('Uses SELECT *; consider listing explicit columns in production queries.');
    }
  }

  return {
    valid: errors.length === 0,
    dialect,
    statementCount: statements.length,
    statementTypes,
    errors,
    warnings: Array.from(new Set(warnings)),
  };
}

// =============================================================================
// CRON EXPRESSION PARSER & NEXT-RUN CALCULATOR (STANDARD 5-FIELD)
// =============================================================================

const CRON_MACROS: Record<string, string> = {
  '@yearly': '0 0 1 1 *',
  '@annually': '0 0 1 1 *',
  '@monthly': '0 0 1 * *',
  '@weekly': '0 0 * * 0',
  '@daily': '0 0 * * *',
  '@midnight': '0 0 * * *',
  '@hourly': '0 * * * *',
};

const MONTH_NAMES: Record<string, number> = {
  JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, JUN: 6,
  JUL: 7, AUG: 8, SEP: 9, OCT: 10, NOV: 11, DEC: 12,
};

const DOW_NAMES: Record<string, number> = {
  SUN: 0, MON: 1, TUE: 2, WED: 3, THU: 4, FRI: 5, SAT: 6,
};

const DOW_LABELS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTH_LABELS = ['', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function parseCronField(
  rawField: string,
  min: number,
  max: number,
  names?: Record<string, number>,
  isDow = false
): { ok: true; values: Set<number>; summary: string; isWildcard: boolean } | { ok: false; error: string } {
  const field = rawField.trim().toUpperCase();
  if (!field) return { ok: false, error: 'Empty cron field.' };
  if (field === '*') {
    const set = new Set<number>();
    for (let v = min; v <= max; v++) set.add(isDow && v === 7 ? 0 : v);
    return { ok: true, values: set, summary: 'every value', isWildcard: true };
  }

  const values = new Set<number>();
  const resolveAtom = (atom: string): number | null => {
    if (names && Object.prototype.hasOwnProperty.call(names, atom)) return names[atom];
    if (!/^\d+$/.test(atom)) return null;
    const n = Number(atom);
    if (isDow && n === 7) return 7;
    if (n < min || n > max) return null;
    return n;
  };

  for (const part of field.split(',')) {
    const stepParts = part.split('/');
    if (stepParts.length > 2) return { ok: false, error: `Invalid step syntax "${part}".` };
    const [rangePart, stepStr] = stepParts;
    let step = 1;
    if (stepStr !== undefined) {
      if (!/^\d+$/.test(stepStr) || Number(stepStr) <= 0) {
        return { ok: false, error: `Invalid step value "${stepStr}" in "${part}".` };
      }
      step = Number(stepStr);
    }

    let start = min;
    let end = max;
    if (rangePart !== '*') {
      if (rangePart.includes('-')) {
        const bounds = rangePart.split('-');
        if (bounds.length !== 2) return { ok: false, error: `Invalid range "${rangePart}".` };
        const a = resolveAtom(bounds[0]);
        const b = resolveAtom(bounds[1]);
        if (a === null || b === null) return { ok: false, error: `Out-of-range value in "${rangePart}" (${min}–${max}).` };
        if (a > b) return { ok: false, error: `Range start exceeds end in "${rangePart}".` };
        start = a;
        end = b;
      } else {
        const single = resolveAtom(rangePart);
        if (single === null) return { ok: false, error: `Invalid cron token "${rangePart}" (${min}–${max}).` };
        if (stepStr !== undefined) {
          start = single;
          end = max;
        } else {
          values.add(isDow && single === 7 ? 0 : single);
          continue;
        }
      }
    }

    for (let v = start; v <= end; v += step) {
      values.add(isDow && v === 7 ? 0 : v);
    }
  }

  return { ok: true, values, summary: rawField, isWildcard: false };
}

export interface CronFieldBreakdown {
  field: string;
  raw: string;
  description: string;
}

export interface CronParseResult {
  ok: boolean;
  normalizedExpression: string;
  humanSummary: string;
  fields: CronFieldBreakdown[];
  nextRunsUtc: string[];
  nextRunsLocal: string[];
  warnings: string[];
  error?: string;
}

export function parseCronExpression(
  expression: string,
  count = 8,
  fromDate = new Date()
): CronParseResult {
  const trimmed = expression.trim();
  const warnings: string[] = [];
  if (!trimmed) {
    return { ok: false, normalizedExpression: '', humanSummary: '', fields: [], nextRunsUtc: [], nextRunsLocal: [], warnings, error: 'Enter a 5-field cron expression or macro (@daily).' };
  }

  const macroExpanded = CRON_MACROS[trimmed.toLowerCase()];
  const normalized = macroExpanded ?? trimmed.replace(/\s+/g, ' ');
  const parts = normalized.split(' ');

  if (parts.length === 6) {
    return {
      ok: false,
      normalizedExpression: normalized,
      humanSummary: '',
      fields: [],
      nextRunsUtc: [],
      nextRunsLocal: [],
      warnings,
      error: 'Detected 6 fields (seconds-enabled Quartz/Spring dialect). This parser supports standard 5-field Unix/Linux cron (minute hour day-of-month month day-of-week).',
    };
  }
  if (parts.length !== 5) {
    return {
      ok: false,
      normalizedExpression: normalized,
      humanSummary: '',
      fields: [],
      nextRunsUtc: [],
      nextRunsLocal: [],
      warnings,
      error: `Expected 5 space-separated fields (minute hour day-of-month month day-of-week), found ${parts.length}.`,
    };
  }

  if (/[?LW#]/.test(normalized)) {
    return {
      ok: false,
      normalizedExpression: normalized,
      humanSummary: '',
      fields: [],
      nextRunsUtc: [],
      nextRunsLocal: [],
      warnings,
      error: 'Extended tokens (?, L, W, #) belong to Quartz/AWS cron dialects rather than standard 5-field Vixie cron.',
    };
  }

  const [mRaw, hRaw, domRaw, monRaw, dowRaw] = parts;
  const minRes = parseCronField(mRaw, 0, 59);
  if (!minRes.ok) return { ok: false, normalizedExpression: normalized, humanSummary: '', fields: [], nextRunsUtc: [], nextRunsLocal: [], warnings, error: `Minute field: ${minRes.error}` };
  const hrRes = parseCronField(hRaw, 0, 23);
  if (!hrRes.ok) return { ok: false, normalizedExpression: normalized, humanSummary: '', fields: [], nextRunsUtc: [], nextRunsLocal: [], warnings, error: `Hour field: ${hrRes.error}` };
  const domRes = parseCronField(domRaw, 1, 31);
  if (!domRes.ok) return { ok: false, normalizedExpression: normalized, humanSummary: '', fields: [], nextRunsUtc: [], nextRunsLocal: [], warnings, error: `Day-of-month field: ${domRes.error}` };
  const monRes = parseCronField(monRaw, 1, 12, MONTH_NAMES);
  if (!monRes.ok) return { ok: false, normalizedExpression: normalized, humanSummary: '', fields: [], nextRunsUtc: [], nextRunsLocal: [], warnings, error: `Month field: ${monRes.error}` };
  const dowRes = parseCronField(dowRaw, 0, 7, DOW_NAMES, true);
  if (!dowRes.ok) return { ok: false, normalizedExpression: normalized, humanSummary: '', fields: [], nextRunsUtc: [], nextRunsLocal: [], warnings, error: `Day-of-week field: ${dowRes.error}` };

  const formatVals = (set: Set<number>, mapper?: (n: number) => string) => {
    const arr = Array.from(set).sort((a, b) => a - b);
    const strs = mapper ? arr.map(mapper) : arr.map(String);
    return strs.length > 8 ? `${strs.slice(0, 6).join(', ')}, ... (${strs.length} values)` : strs.join(', ');
  };

  const fields: CronFieldBreakdown[] = [
    { field: 'Minute (0–59)', raw: mRaw, description: minRes.isWildcard ? 'Every minute' : `At minute(s) ${formatVals(minRes.values)}` },
    { field: 'Hour (0–23)', raw: hRaw, description: hrRes.isWildcard ? 'Every hour' : `At hour(s) ${formatVals(hrRes.values)}` },
    { field: 'Day of Month (1–31)', raw: domRaw, description: domRes.isWildcard ? 'Every day of month' : `On day(s) ${formatVals(domRes.values)}` },
    { field: 'Month (1–12)', raw: monRaw, description: monRes.isWildcard ? 'Every month' : `In ${formatVals(monRes.values, (n) => MONTH_LABELS[n] || String(n))}` },
    { field: 'Day of Week (0–6)', raw: dowRaw, description: dowRes.isWildcard ? 'Every day of week' : `On ${formatVals(dowRes.values, (n) => DOW_LABELS[n] || String(n))}` },
  ];

  // Note standard Vixie cron OR rule when both DOM and DOW are restricted
  if (!domRes.isWildcard && !dowRes.isWildcard) {
    warnings.push('In standard Vixie cron, when both Day-of-Month and Day-of-Week are restricted, a date matches if EITHER matches (OR semantics).');
  }

  // Compute next runs in UTC deterministically by jumping day/hour/minute
  const nextRunsUtc: string[] = [];
  const nextRunsLocal: string[] = [];
  const cursor = new Date(Date.UTC(
    fromDate.getUTCFullYear(),
    fromDate.getUTCMonth(),
    fromDate.getUTCDate(),
    fromDate.getUTCHours(),
    fromDate.getUTCMinutes() + 1,
    0,
    0
  ));

  const maxIterations = 60 * 24 * 366 * 4; // cap at 4 years of minutes, stepping days quickly when day mismatches
  let steps = 0;

  while (nextRunsUtc.length < count && steps < maxIterations) {
    steps++;
    const mon = cursor.getUTCMonth() + 1;
    const dom = cursor.getUTCDate();
    const dow = cursor.getUTCDay();

    const dayMatches =
      domRes.isWildcard && dowRes.isWildcard
        ? true
        : domRes.isWildcard
        ? dowRes.values.has(dow)
        : dowRes.isWildcard
        ? domRes.values.has(dom)
        : domRes.values.has(dom) || dowRes.values.has(dow);

    if (!monRes.values.has(mon) || !dayMatches) {
      cursor.setUTCDate(cursor.getUTCDate() + 1);
      cursor.setUTCHours(0, 0, 0, 0);
      continue;
    }

    const hr = cursor.getUTCHours();
    if (!hrRes.values.has(hr)) {
      cursor.setUTCHours(hr + 1, 0, 0, 0);
      continue;
    }

    const min = cursor.getUTCMinutes();
    if (!minRes.values.has(min)) {
      cursor.setUTCMinutes(min + 1, 0, 0);
      continue;
    }

    nextRunsUtc.push(cursor.toISOString().replace('.000Z', ' UTC'));
    nextRunsLocal.push(cursor.toLocaleString());
    cursor.setUTCMinutes(min + 1, 0, 0);
  }

  if (nextRunsUtc.length === 0) {
    warnings.push('No matching calendar date occurred within the next 4 years (for example, February 30 never occurs).');
  }

  const timeDesc =
    minRes.isWildcard && hrRes.isWildcard
      ? 'Every minute'
      : minRes.values.size === 1 && hrRes.values.size === 1
      ? `At ${String([...hrRes.values][0]).padStart(2, '0')}:${String([...minRes.values][0]).padStart(2, '0')}`
      : `${fields[0].description}; ${fields[1].description.toLowerCase()}`;

  const dateParts = [
    domRes.isWildcard ? null : fields[2].description,
    monRes.isWildcard ? null : fields[3].description,
    dowRes.isWildcard ? null : fields[4].description,
  ].filter(Boolean);

  const humanSummary = dateParts.length > 0 ? `${timeDesc} · ${dateParts.join(' · ')}` : `${timeDesc} · Every day`;

  return {
    ok: true,
    normalizedExpression: normalized,
    humanSummary,
    fields,
    nextRunsUtc,
    nextRunsLocal,
    warnings,
  };
}
