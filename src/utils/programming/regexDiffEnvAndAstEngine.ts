import { checkInputSize } from './codeFormatterAndMinifier';

// =============================================================================
// SAFE REGEX TESTER (REDOS HEURISTICS + BOUNDED MATCHING)
// =============================================================================

export interface RegexMatchDetail {
  index: number;
  length: number;
  match: string;
  groups: string[];
  namedGroups: Record<string, string>;
}

export interface RegexTestResult {
  ok: boolean;
  matches: RegexMatchDetail[];
  truncated: boolean;
  warnings: string[];
  safetyRisk: 'safe' | 'caution' | 'blocked';
  error?: string;
}

export function assessRegexSafety(pattern: string): { risk: 'safe' | 'caution' | 'blocked'; reason?: string } {
  if (pattern.length > 500) {
    return { risk: 'blocked', reason: 'Pattern exceeds 500 character safety limit.' };
  }
  // Detect nested quantifiers like (a+)+, (.*)*, ([a-z]+)*, (a|aa)+
  if (/\((?:[^()\\]|\\.)*[+*](?:[^()\\]|\\.)*\)[+*{]/.test(pattern)) {
    return {
      risk: 'blocked',
      reason: 'Potential catastrophic backtracking detected (nested quantifiers inside a quantified group). Simplify quantifiers before testing.',
    };
  }
  if (/\((?:[^()\\|]|\\.)*\|(?:[^()\\]|\\.)*\)[+*{]/.test(pattern)) {
    return {
      risk: 'caution',
      reason: 'Alternation inside a quantified group may backtrack heavily on long non-matching inputs.',
    };
  }
  return { risk: 'safe' };
}

export function testRegexSafely(
  pattern: string,
  flags: string,
  testText: string,
  maxMatches = 2000
): RegexTestResult {
  const warnings: string[] = [];
  if (!pattern) {
    return { ok: false, matches: [], truncated: false, warnings, safetyRisk: 'safe', error: 'Enter a regular expression pattern.' };
  }
  const sizeErr = checkInputSize(testText, 512 * 1024);
  if (sizeErr) {
    return { ok: false, matches: [], truncated: false, warnings, safetyRisk: 'blocked', error: sizeErr };
  }

  const safety = assessRegexSafety(pattern);
  if (safety.risk === 'blocked') {
    return { ok: false, matches: [], truncated: false, warnings, safetyRisk: 'blocked', error: safety.reason };
  }
  if (safety.reason) warnings.push(safety.reason);

  const cleanFlags = Array.from(new Set(flags.split('').filter((f) => 'gimsuy'.includes(f)))).join('');

  let regex: RegExp;
  try {
    regex = new RegExp(pattern, cleanFlags);
  } catch (err) {
    return {
      ok: false,
      matches: [],
      truncated: false,
      warnings,
      safetyRisk: safety.risk,
      error: err instanceof Error ? err.message : 'Invalid regular expression.',
    };
  }

  const matches: RegexMatchDetail[] = [];
  let truncated = false;
  const startTime = performance.now();

  if (!cleanFlags.includes('g')) {
    const m = regex.exec(testText);
    if (m) {
      matches.push({
        index: m.index,
        length: m[0].length,
        match: m[0],
        groups: m.slice(1).map((g) => g ?? ''),
        namedGroups: m.groups ? { ...m.groups } : {},
      });
    }
  } else {
    let m: RegExpExecArray | null;
    while ((m = regex.exec(testText)) !== null) {
      matches.push({
        index: m.index,
        length: m[0].length,
        match: m[0],
        groups: m.slice(1).map((g) => g ?? ''),
        namedGroups: m.groups ? { ...m.groups } : {},
      });
      if (m[0].length === 0) {
        regex.lastIndex++;
      }
      if (matches.length >= maxMatches) {
        truncated = true;
        warnings.push(`Stopped after ${maxMatches} matches to preserve browser responsiveness.`);
        break;
      }
      if (performance.now() - startTime > 350) {
        truncated = true;
        warnings.push('Execution exceeded 350 ms budget and stopped early to prevent UI freeze.');
        break;
      }
    }
  }

  return { ok: true, matches, truncated, warnings, safetyRisk: safety.risk };
}

export interface RegexTemplateOption {
  id: string;
  label: string;
  pattern: string;
  flags: string;
  explanation: string;
  sampleMatch: string;
  sampleNonMatch: string;
  caveat: string;
}

export const REGEX_TEMPLATES: RegexTemplateOption[] = [
  {
    id: 'email',
    label: 'Email Address (Standard Web)',
    pattern: '^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$',
    flags: 'i',
    explanation: 'Matches practical local@domain.tld email formats without catastrophic backtracking.',
    sampleMatch: 'dev.team@example.com',
    sampleNonMatch: 'missing-at-domain.com',
    caveat: 'Full RFC 5322 grammar allows quoted locals; always verify deliverability via confirmation email.',
  },
  {
    id: 'url',
    label: 'HTTP / HTTPS URL',
    pattern: '^https?:\\/\\/(?:[a-zA-Z0-9-]+\\.)+[a-zA-Z]{2,}(?::\\d{1,5})?(?:\\/[^\\s]*)?$',
    flags: 'i',
    explanation: 'Matches http:// or https:// URLs with domain, optional port, and path/query.',
    sampleMatch: 'https://api.example.com:8443/v2/users?active=true',
    sampleNonMatch: 'javascript:alert(1)',
    caveat: 'Does not match IPv6 bracket hosts or localhost without custom domain rules.',
  },
  {
    id: 'phone-e164',
    label: 'Phone Number (E.164 International)',
    pattern: '^\\+[1-9]\\d{6,14}$',
    flags: '',
    explanation: 'Validates compact international E.164 format (+ country code and 7 to 15 total digits).',
    sampleMatch: '+14155550199',
    sampleNonMatch: '415-555-0199',
    caveat: 'Strip spaces, dashes, and parentheses before matching, or customize for national formatting.',
  },
  {
    id: 'number-decimal',
    label: 'Signed Integer or Decimal',
    pattern: '^-?(?:0|[1-9]\\d*)(?:\\.\\d+)?$',
    flags: '',
    explanation: 'Matches standard base-10 numbers with optional negative sign and decimal fraction.',
    sampleMatch: '-42.75',
    sampleNonMatch: '007.',
    caveat: 'Does not allow thousands separators or scientific notation unless extended.',
  },
  {
    id: 'iso-date',
    label: 'ISO Date (YYYY-MM-DD)',
    pattern: '^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])$',
    flags: '',
    explanation: 'Matches YYYY-MM-DD dates with month 01-12 and day 01-31 bounds.',
    sampleMatch: '2026-12-28',
    sampleNonMatch: '2026-13-45',
    caveat: 'Regex alone cannot reject Feb 30; parse with Date/calendar validation afterwards.',
  },
  {
    id: 'slug',
    label: 'URL Slug (lowercase kebab-case)',
    pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$',
    flags: '',
    explanation: 'Matches SEO-safe lowercase alphanumeric slugs separated by single hyphens.',
    sampleMatch: 'json-schema-validator',
    sampleNonMatch: 'Invalid--Slug-',
    caveat: 'Disallow leading/trailing/consecutive hyphens cleanly.',
  },
  {
    id: 'ipv4',
    label: 'IPv4 Address (0.0.0.0 – 255.255.255.255)',
    pattern: '^(?:(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)\\.){3}(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)$',
    flags: '',
    explanation: 'Validates four dotted octets each bounded strictly between 0 and 255.',
    sampleMatch: '192.168.10.254',
    sampleNonMatch: '256.10.1.1',
    caveat: 'Rejects CIDR masks and IPv6 addresses by design.',
  },
  {
    id: 'uuid-v4',
    label: 'UUID (RFC 4122 v1–v5)',
    pattern: '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$',
    flags: 'i',
    explanation: 'Matches canonical 36-character hyphenated UUID strings with version & variant nibbles.',
    sampleMatch: '550e8400-e29b-41d4-a716-446655440000',
    sampleNonMatch: '550e8400-e29b-01d4-0716-446655440000',
    caveat: 'Adjust version nibble [1-5] if matching UUIDv7.',
  },
  {
    id: 'hex-color',
    label: 'HEX Color (#RGB or #RRGGBB)',
    pattern: '^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$',
    flags: '',
    explanation: 'Matches CSS 3-digit or 6-digit hexadecimal color codes.',
    sampleMatch: '#1E40AF',
    sampleNonMatch: '#12345',
    caveat: 'Include {8} if supporting 8-digit RGBA hex colors.',
  },
  {
    id: 'semver',
    label: 'Semantic Version (SemVer 2.0.0)',
    pattern: '^(0|[1-9]\\d*)\\.(0|[1-9]\\d*)\\.(0|[1-9]\\d*)(?:-[0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*)?(?:\\+[0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*)?$',
    flags: '',
    explanation: 'Validates major.minor.patch with optional pre-release and build metadata.',
    sampleMatch: '2.14.0-rc.1+build.45',
    sampleNonMatch: 'v01.2.3',
    caveat: 'Does not allow leading "v" unless prefixed optionally.',
  },
];

// =============================================================================
// TEXT DIFF CHECKER (LCS LINE DIFF + UNIFIED PATCH)
// =============================================================================

export interface DiffLine {
  type: 'equal' | 'add' | 'remove';
  leftLineNo: number | null;
  rightLineNo: number | null;
  text: string;
}

export interface DiffResult {
  lines: DiffLine[];
  additions: number;
  deletions: number;
  unchanged: number;
  unifiedPatch: string;
}

export function computeLineDiff(
  originalText: string,
  modifiedText: string,
  options: { ignoreWhitespace?: boolean; ignoreCase?: boolean } = {}
): DiffResult {
  const left = originalText.replace(/\r\n?/g, '\n').split('\n');
  const right = modifiedText.replace(/\r\n?/g, '\n').split('\n');

  const norm = (s: string) => {
    let v = s;
    if (options.ignoreWhitespace) v = v.trim().replace(/\s+/g, ' ');
    if (options.ignoreCase) v = v.toLowerCase();
    return v;
  };

  const n = left.length;
  const m = right.length;
  const normL = left.map(norm);
  const normR = right.map(norm);

  // Bounded DP table when inputs are reasonable; fallback line-by-line beyond 2000x2000
  const diffLines: DiffLine[] = [];
  if (n * m <= 2_500_000) {
    const dp = new Int32Array((n + 1) * (m + 1));
    const cols = m + 1;
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        if (normL[i] === normR[j]) {
          dp[i * cols + j] = dp[(i + 1) * cols + (j + 1)] + 1;
        } else {
          const a = dp[(i + 1) * cols + j];
          const b = dp[i * cols + (j + 1)];
          dp[i * cols + j] = a >= b ? a : b;
        }
      }
    }

    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (normL[i] === normR[j]) {
        diffLines.push({ type: 'equal', leftLineNo: i + 1, rightLineNo: j + 1, text: right[j] });
        i++;
        j++;
      } else if (dp[(i + 1) * cols + j] >= dp[i * cols + (j + 1)]) {
        diffLines.push({ type: 'remove', leftLineNo: i + 1, rightLineNo: null, text: left[i] });
        i++;
      } else {
        diffLines.push({ type: 'add', leftLineNo: null, rightLineNo: j + 1, text: right[j] });
        j++;
      }
    }
    while (i < n) {
      diffLines.push({ type: 'remove', leftLineNo: i + 1, rightLineNo: null, text: left[i++] });
    }
    while (j < m) {
      diffLines.push({ type: 'add', leftLineNo: null, rightLineNo: j + 1, text: right[j++] });
    }
  } else {
    const maxLen = Math.max(n, m);
    for (let i = 0; i < maxLen; i++) {
      if (i < n && i < m && normL[i] === normR[i]) {
        diffLines.push({ type: 'equal', leftLineNo: i + 1, rightLineNo: i + 1, text: right[i] });
      } else {
        if (i < n) diffLines.push({ type: 'remove', leftLineNo: i + 1, rightLineNo: null, text: left[i] });
        if (i < m) diffLines.push({ type: 'add', leftLineNo: null, rightLineNo: i + 1, text: right[i] });
      }
    }
  }

  let additions = 0;
  let deletions = 0;
  let unchanged = 0;
  const patchLines = ['--- original', '+++ modified', `@@ -1,${n} +1,${m} @@`];
  for (const dl of diffLines) {
    if (dl.type === 'add') { additions++; patchLines.push(`+${dl.text}`); }
    else if (dl.type === 'remove') { deletions++; patchLines.push(`-${dl.text}`); }
    else { unchanged++; patchLines.push(` ${dl.text}`); }
  }

  return { lines: diffLines, additions, deletions, unchanged, unifiedPatch: patchLines.join('\n') };
}

// =============================================================================
// JS/TS STATIC COMPLEXITY ANALYZER
// =============================================================================

export interface JsComplexityReport {
  totalLines: number;
  codeLines: number;
  commentLines: number;
  blankLines: number;
  functionCount: number;
  importCount: number;
  exportCount: number;
  decisionPoints: number;
  cyclomaticComplexity: number;
  maxBraceDepth: number;
  todoCount: number;
  rating: 'Low (Clean)' | 'Moderate' | 'High (Refactor Recommended)';
}

export function analyzeJsComplexity(code: string): JsComplexityReport {
  const lines = code.replace(/\r\n?/g, '\n').split('\n');
  let commentLines = 0;
  let blankLines = 0;
  let todoCount = 0;
  let inBlock = false;

  for (const rawLine of lines) {
    const t = rawLine.trim();
    if (!t) { blankLines++; continue; }
    if (/\b(TODO|FIXME)\b/i.test(t)) todoCount++;
    if (inBlock) {
      commentLines++;
      if (t.includes('*/')) inBlock = false;
      continue;
    }
    if (t.startsWith('//')) { commentLines++; continue; }
    if (t.startsWith('/*')) {
      commentLines++;
      if (!t.includes('*/')) inBlock = true;
      continue;
    }
  }

  // Strip strings and comments before scanning control keywords
  const stripped = code
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\/\/[^\n]*/g, ' ')
    .replace(/(["'`])(?:\\.|(?!\1)[^\\])*\1/g, '""');

  let depth = 0;
  let maxBraceDepth = 0;
  for (const ch of stripped) {
    if (ch === '{') { depth++; if (depth > maxBraceDepth) maxBraceDepth = depth; }
    else if (ch === '}' && depth > 0) depth--;
  }

  const countMatches = (re: RegExp) => (stripped.match(re) || []).length;
  const functionCount =
    countMatches(/\bfunction\b/g) +
    countMatches(/=>/g) +
    countMatches(/\b(?:async\s+)?[a-zA-Z_$][a-zA-Z0-9_$]*\s*\([^)]*\)\s*\{/g);
  const importCount = countMatches(/^\s*import\b/gm);
  const exportCount = countMatches(/^\s*export\b/gm);
  const decisionPoints =
    countMatches(/\b(if|else\s+if|for|while|case|catch)\b/g) +
    countMatches(/&&|\|\||\?\?|\?(?=[^.:])/g);

  const cyclomaticComplexity = 1 + decisionPoints;
  const rating: JsComplexityReport['rating'] =
    cyclomaticComplexity <= 10 && maxBraceDepth <= 4
      ? 'Low (Clean)'
      : cyclomaticComplexity <= 20
      ? 'Moderate'
      : 'High (Refactor Recommended)';

  return {
    totalLines: lines.length,
    codeLines: lines.length - commentLines - blankLines,
    commentLines,
    blankLines,
    functionCount,
    importCount,
    exportCount,
    decisionPoints,
    cyclomaticComplexity,
    maxBraceDepth,
    todoCount,
    rating,
  };
}

// =============================================================================
// .ENV VALIDATOR & DIFF ENGINE
// =============================================================================

export interface EnvIssue {
  line: number;
  severity: 'error' | 'warning';
  key?: string;
  message: string;
}

export interface EnvParseReport {
  entries: Array<{ key: string; value: string; line: number; quoted: boolean }>;
  issues: EnvIssue[];
  exampleTemplate: string;
}

export function analyzeEnvConfig(raw: string): EnvParseReport {
  const lines = raw.replace(/\r\n?/g, '\n').split('\n');
  const entries: Array<{ key: string; value: string; line: number; quoted: boolean }> = [];
  const issues: EnvIssue[] = [];
  const seenKeys = new Map<string, number>();

  lines.forEach((rawLine, idx) => {
    const lineNo = idx + 1;
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) return;

    const cleanLine = trimmed.startsWith('export ') ? trimmed.slice(7).trimStart() : trimmed;
    const eqIdx = cleanLine.indexOf('=');
    if (eqIdx === -1) {
      issues.push({ line: lineNo, severity: 'error', message: 'Missing "=" assignment separator.' });
      return;
    }

    const key = cleanLine.slice(0, eqIdx).trim();
    const valRaw = cleanLine.slice(eqIdx + 1).trim();

    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) {
      issues.push({ line: lineNo, severity: 'error', key, message: `Invalid environment variable key "${key}". Use uppercase letters, digits, and underscores.` });
    }

    if (seenKeys.has(key)) {
      issues.push({ line: lineNo, severity: 'warning', key, message: `Duplicate key "${key}" (previously defined on Line ${seenKeys.get(key)}).` });
    } else {
      seenKeys.set(key, lineNo);
    }

    const isQuoted = (valRaw.startsWith('"') && valRaw.endsWith('"')) || (valRaw.startsWith("'") && valRaw.endsWith("'"));
    if ((valRaw.startsWith('"') && !valRaw.endsWith('"')) || (valRaw.startsWith("'") && !valRaw.endsWith("'"))) {
      issues.push({ line: lineNo, severity: 'error', key, message: `Unclosed quote in value for "${key}".` });
    }
    if (!isQuoted && /\s/.test(valRaw.split('#')[0].trim())) {
      issues.push({ line: lineNo, severity: 'warning', key, message: `Unquoted value containing spaces for "${key}" may fail in strict dotenv parsers.` });
    }

    const unwrapped = isQuoted && valRaw.length >= 2 ? valRaw.slice(1, -1) : valRaw;
    if (/(SECRET|TOKEN|PASSWORD|PRIVATE_KEY|API_KEY)/i.test(key) && unwrapped.length >= 8 && !/^your_|example|changeme|placeholder/i.test(unwrapped)) {
      issues.push({ line: lineNo, severity: 'warning', key, message: `Sensitive key "${key}" contains a non-placeholder value — keep out of version control.` });
    }

    entries.push({ key, value: unwrapped, line: lineNo, quoted: isQuoted });
  });

  const exampleTemplate = lines
    .map((line) => {
      const t = line.trim();
      if (!t || t.startsWith('#')) return line;
      const clean = t.startsWith('export ') ? t.slice(7).trimStart() : t;
      const eq = clean.indexOf('=');
      if (eq === -1) return line;
      const k = clean.slice(0, eq).trim();
      return `${k}=`;
    })
    .join('\n');

  return { entries, issues, exampleTemplate };
}

export function diffEnvConfigs(baseRaw: string, targetRaw: string): {
  added: string[];
  removed: string[];
  changed: string[];
  unchanged: string[];
} {
  const baseMap = new Map(analyzeEnvConfig(baseRaw).entries.map((e) => [e.key, e.value]));
  const targetMap = new Map(analyzeEnvConfig(targetRaw).entries.map((e) => [e.key, e.value]));

  const added: string[] = [];
  const removed: string[] = [];
  const changed: string[] = [];
  const unchanged: string[] = [];

  for (const [k, v] of baseMap) {
    if (!targetMap.has(k)) removed.push(k);
    else if (targetMap.get(k) !== v) changed.push(k);
    else unchanged.push(k);
  }
  for (const k of targetMap.keys()) {
    if (!baseMap.has(k)) added.push(k);
  }
  return { added, removed, changed, unchanged };
}

// =============================================================================
// CURL COMMAND PARSER & BUILDER
// =============================================================================

export interface ParsedCurlRequest {
  ok: boolean;
  method: string;
  url: string;
  headers: Record<string, string>;
  body: string;
  followRedirects: boolean;
  fetchSnippet: string;
  error?: string;
}

function tokenizeShellArgs(command: string): string[] {
  const normalized = command.replace(/\\\r?\n/g, ' ');
  const args: string[] = [];
  let cur = '';
  let q: string | null = null;
  let hasToken = false;

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    if (q) {
      if (q === '"' && ch === '\\' && i + 1 < normalized.length) {
        cur += normalized[++i];
      } else if (ch === q) {
        q = null;
      } else {
        cur += ch;
      }
      hasToken = true;
      continue;
    }
    if (ch === '"' || ch === "'") {
      q = ch;
      hasToken = true;
      continue;
    }
    if (/\s/.test(ch)) {
      if (hasToken) {
        args.push(cur);
        cur = '';
        hasToken = false;
      }
      continue;
    }
    cur += ch;
    hasToken = true;
  }
  if (hasToken) args.push(cur);
  return args;
}

export function parseCurlCommand(cmd: string): ParsedCurlRequest {
  const trimmed = cmd.trim();
  if (!trimmed) {
    return { ok: false, method: 'GET', url: '', headers: {}, body: '', followRedirects: false, fetchSnippet: '', error: 'Paste a curl command first.' };
  }
  const args = tokenizeShellArgs(trimmed);
  let idx = args[0] === 'curl' ? 1 : 0;
  let method = '';
  let url = '';
  const headers: Record<string, string> = {};
  const dataParts: string[] = [];
  let followRedirects = false;

  while (idx < args.length) {
    const arg = args[idx];
    if (arg === '-X' || arg === '--request') {
      method = (args[idx + 1] || 'GET').toUpperCase();
      idx += 2;
    } else if (arg === '-H' || arg === '--header') {
      const h = args[idx + 1] || '';
      const colon = h.indexOf(':');
      if (colon > 0) headers[h.slice(0, colon).trim()] = h.slice(colon + 1).trim();
      idx += 2;
    } else if (arg === '-d' || arg === '--data' || arg === '--data-raw' || arg === '--data-binary') {
      dataParts.push(args[idx + 1] || '');
      idx += 2;
    } else if (arg === '-L' || arg === '--location') {
      followRedirects = true;
      idx++;
    } else if (arg === '--url') {
      url = args[idx + 1] || '';
      idx += 2;
    } else if (!arg.startsWith('-') && !url) {
      url = arg;
      idx++;
    } else {
      idx++;
    }
  }

  if (!url) {
    return { ok: false, method: 'GET', url: '', headers, body: '', followRedirects, fetchSnippet: '', error: 'Could not locate a target URL in the curl command.' };
  }

  const body = dataParts.join('&');
  const resolvedMethod = method || (body ? 'POST' : 'GET');
  const fetchOptions: Record<string, unknown> = { method: resolvedMethod };
  if (Object.keys(headers).length > 0) fetchOptions.headers = headers;
  if (body && resolvedMethod !== 'GET' && resolvedMethod !== 'HEAD') fetchOptions.body = body;

  const fetchSnippet = `const response = await fetch(${JSON.stringify(url)}, ${JSON.stringify(fetchOptions, null, 2)});\nconst data = await response.json();`;
  return { ok: true, method: resolvedMethod, url, headers, body, followRedirects, fetchSnippet };
}

export function buildCurlCommand(spec: { method: string; url: string; headers: Record<string, string>; body?: string }): string {
  const parts = [`curl -X ${spec.method.toUpperCase()} ${JSON.stringify(spec.url)}`];
  for (const [k, v] of Object.entries(spec.headers)) {
    if (k.trim()) parts.push(`  -H ${JSON.stringify(`${k.trim()}: ${v}`)}`);
  }
  if (spec.body && spec.method.toUpperCase() !== 'GET' && spec.method.toUpperCase() !== 'HEAD') {
    parts.push(`  --data-raw ${JSON.stringify(spec.body)}`);
  }
  return parts.join(' \\\n');
}
