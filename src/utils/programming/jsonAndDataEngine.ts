import { checkInputSize, type CodeSyntaxError } from './codeFormatterAndMinifier';
import { escapeXmlText } from './xmlAndYamlEngine';

export function parseJsonWithPosition(raw: string): { ok: true; value: unknown } | { ok: false; error: CodeSyntaxError } {
  const sizeErr = checkInputSize(raw);
  if (sizeErr) return { ok: false, error: { message: sizeErr, line: 1, column: 1 } };
  if (!raw.trim()) return { ok: false, error: { message: 'JSON input is empty.', line: 1, column: 1 } };
  try {
    return { ok: true, value: JSON.parse(raw) };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid JSON';
    const match = message.match(/position\s+(\d+)/i);
    if (match) {
      const pos = Number(match[1]);
      const upTo = raw.slice(0, pos);
      const line = upTo.split('\n').length;
      const col = pos - upTo.lastIndexOf('\n');
      return { ok: false, error: { message: `${message} (Line ${line}, Column ${col})`, line, column: col } };
    }
    return { ok: false, error: { message, line: 1, column: 1 } };
  }
}

// =============================================================================
// JSON TO XML
// =============================================================================

function sanitizeXmlTag(name: string): string {
  const cleaned = name.replace(/[^a-zA-Z0-9_.-]/g, '_');
  if (!cleaned || /^[^a-zA-Z_]/.test(cleaned)) return `_${cleaned || 'item'}`;
  return cleaned;
}

export interface JsonToXmlOptions {
  rootName?: string;
  itemName?: string;
  includeDeclaration?: boolean;
  indentSpaces?: number;
}

export function convertJsonToXml(
  jsonRaw: string,
  options: JsonToXmlOptions = {}
): { ok: boolean; output: string; error?: CodeSyntaxError } {
  const parsed = parseJsonWithPosition(jsonRaw);
  if (!parsed.ok) return { ok: false, output: '', error: parsed.error };

  const rootName = sanitizeXmlTag(options.rootName?.trim() || 'root');
  const itemName = sanitizeXmlTag(options.itemName?.trim() || 'item');
  const padUnit = ' '.repeat(options.indentSpaces ?? 2);

  const renderVal = (tag: string, val: unknown, depth: number): string => {
    const pad = padUnit.repeat(depth);
    const safeTag = sanitizeXmlTag(tag);

    if (val === null || val === undefined) {
      return `${pad}<${safeTag} nil="true" />`;
    }
    if (typeof val !== 'object') {
      return `${pad}<${safeTag}>${escapeXmlText(String(val))}</${safeTag}>`;
    }
    if (Array.isArray(val)) {
      if (val.length === 0) return `${pad}<${safeTag} />`;
      return val.map((item) => renderVal(safeTag, item, depth)).join('\n');
    }

    const entries = Object.entries(val as Record<string, unknown>);
    if (entries.length === 0) return `${pad}<${safeTag} />`;
    const children = entries
      .map(([k, v]) => {
        if (Array.isArray(v)) {
          if (v.length === 0) return `${padUnit.repeat(depth + 1)}<${sanitizeXmlTag(k)} />`;
          return renderVal(k, v, depth + 1);
        }
        return renderVal(k, v, depth + 1);
      })
      .join('\n');
    return `${pad}<${safeTag}>\n${children}\n${pad}</${safeTag}>`;
  };

  let body: string;
  if (Array.isArray(parsed.value)) {
    const items = parsed.value.map((el) => renderVal(itemName, el, 1)).join('\n');
    body = `<${rootName}>\n${items}\n</${rootName}>`;
  } else if (parsed.value !== null && typeof parsed.value === 'object') {
    const entries = Object.entries(parsed.value as Record<string, unknown>);
    if (entries.length === 1 && !Array.isArray(entries[0][1]) && !options.rootName?.trim()) {
      body = renderVal(entries[0][0], entries[0][1], 0);
    } else {
      body = renderVal(rootName, parsed.value, 0);
    }
  } else {
    body = renderVal(rootName, parsed.value, 0);
  }

  const decl = options.includeDeclaration !== false ? '<?xml version="1.0" encoding="UTF-8"?>\n' : '';
  return { ok: true, output: decl + body };
}

// =============================================================================
// JSON <-> CSV (RFC 4180)
// =============================================================================

function flattenObject(obj: Record<string, unknown>, prefix = ''): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
      const nested = flattenObject(v as Record<string, unknown>, path);
      Object.assign(out, nested);
    } else if (Array.isArray(v)) {
      out[path] = JSON.stringify(v);
    } else {
      out[path] = v;
    }
  }
  return out;
}

function escapeCsvCell(value: unknown, delimiter: string): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (str.includes(delimiter) || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function convertJsonToCsv(
  jsonRaw: string,
  delimiter = ',',
  includeHeader = true
): { ok: boolean; output: string; rowCount: number; headers: string[]; error?: CodeSyntaxError } {
  const parsed = parseJsonWithPosition(jsonRaw);
  if (!parsed.ok) return { ok: false, output: '', rowCount: 0, headers: [], error: parsed.error };

  const rowsInput = Array.isArray(parsed.value) ? parsed.value : [parsed.value];
  if (rowsInput.length === 0) return { ok: true, output: '', rowCount: 0, headers: [] };

  const flatRows: Array<Record<string, unknown>> = rowsInput.map((item) => {
    if (item !== null && typeof item === 'object' && !Array.isArray(item)) {
      return flattenObject(item as Record<string, unknown>);
    }
    return { value: item };
  });

  const headers: string[] = [];
  const headerSet = new Set<string>();
  for (const row of flatRows) {
    for (const k of Object.keys(row)) {
      if (!headerSet.has(k)) {
        headerSet.add(k);
        headers.push(k);
      }
    }
  }

  const lines: string[] = [];
  if (includeHeader) {
    lines.push(headers.map((h) => escapeCsvCell(h, delimiter)).join(delimiter));
  }
  for (const row of flatRows) {
    lines.push(headers.map((h) => escapeCsvCell(row[h], delimiter)).join(delimiter));
  }

  return { ok: true, output: lines.join('\n'), rowCount: flatRows.length, headers };
}

export function parseCsvRows(csvText: string, delimiter = ','): { ok: boolean; rows: string[][]; error?: string } {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;
  const input = csvText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"' && cell.length === 0) {
      inQuotes = true;
      continue;
    }
    if (ch === delimiter) {
      row.push(cell);
      cell = '';
      continue;
    }
    if (ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      continue;
    }
    cell += ch;
  }

  if (inQuotes) {
    return { ok: false, rows: [], error: 'Unclosed double quote in CSV input.' };
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return { ok: true, rows: rows.filter((r) => r.length > 1 || (r.length === 1 && r[0] !== '')) };
}

export function convertCsvToJson(
  csvText: string,
  options: { delimiter?: string; hasHeader?: boolean; inferTypes?: boolean } = {}
): { ok: boolean; output: string; rowCount: number; error?: string } {
  const sizeErr = checkInputSize(csvText);
  if (sizeErr) return { ok: false, output: '', rowCount: 0, error: sizeErr };
  if (!csvText.trim()) return { ok: false, output: '', rowCount: 0, error: 'CSV input is empty.' };

  const delimiter = options.delimiter || ',';
  const hasHeader = options.hasHeader ?? true;
  const inferTypes = options.inferTypes ?? true;

  const parsed = parseCsvRows(csvText, delimiter);
  if (!parsed.ok) return { ok: false, output: '', rowCount: 0, error: parsed.error };
  if (parsed.rows.length === 0) return { ok: true, output: '[]', rowCount: 0 };

  const coerce = (val: string): unknown => {
    if (!inferTypes) return val;
    const t = val.trim();
    if (t === '') return '';
    if (t === 'true') return true;
    if (t === 'false') return false;
    if (t === 'null') return null;
    if (/^-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?$/.test(t)) {
      const n = Number(t);
      if (Number.isFinite(n)) return n;
    }
    return val;
  };

  if (!hasHeader) {
    const out = parsed.rows.map((r) => r.map(coerce));
    return { ok: true, output: JSON.stringify(out, null, 2), rowCount: out.length };
  }

  const headers = parsed.rows[0].map((h, idx) => h.trim() || `column_${idx + 1}`);
  const objects = parsed.rows.slice(1).map((r) => {
    const obj: Record<string, unknown> = {};
    headers.forEach((h, idx) => {
      obj[h] = coerce(r[idx] ?? '');
    });
    return obj;
  });

  return { ok: true, output: JSON.stringify(objects, null, 2), rowCount: objects.length };
}

// =============================================================================
// TYPESCRIPT INTERFACE GENERATOR
// =============================================================================

function toPascalCase(name: string): string {
  const words = name.replace(/[^a-zA-Z0-9]+/g, ' ').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'RootObject';
  const joined = words.map((w) => w[0].toUpperCase() + w.slice(1)).join('');
  return /^[0-9]/.test(joined) ? `T${joined}` : joined;
}

export function generateTypeScriptInterfaces(
  jsonRaw: string,
  rootName = 'RootPayload',
  useExport = true
): { ok: boolean; output: string; error?: CodeSyntaxError } {
  const parsed = parseJsonWithPosition(jsonRaw);
  if (!parsed.ok) return { ok: false, output: '', error: parsed.error };

  const defs = new Map<string, string>();
  const prefix = useExport ? 'export ' : '';

  const uniqueName = (desired: string): string => {
    const base = toPascalCase(desired);
    if (!defs.has(base)) return base;
    let c = 2;
    while (defs.has(`${base}${c}`)) c++;
    return `${base}${c}`;
  };

  const inferType = (val: unknown, suggestedName: string): string => {
    if (val === null) return 'null';
    if (val === undefined) return 'undefined';
    if (typeof val === 'string') return 'string';
    if (typeof val === 'number') return 'number';
    if (typeof val === 'boolean') return 'boolean';

    if (Array.isArray(val)) {
      if (val.length === 0) return 'unknown[]';
      const elemTypes = new Set<string>();
      const objectSamples: Record<string, unknown>[] = [];
      for (const item of val) {
        if (item !== null && typeof item === 'object' && !Array.isArray(item)) {
          objectSamples.push(item as Record<string, unknown>);
        } else {
          elemTypes.add(inferType(item, suggestedName + 'Item'));
        }
      }
      if (objectSamples.length > 0) {
        const merged: Record<string, unknown[]> = {};
        const counts: Record<string, number> = {};
        for (const obj of objectSamples) {
          for (const [k, v] of Object.entries(obj)) {
            if (!merged[k]) merged[k] = [];
            merged[k].push(v);
            counts[k] = (counts[k] || 0) + 1;
          }
        }
        const ifaceName = uniqueName(suggestedName.replace(/s$/i, '') || 'Item');
        const fields = Object.entries(merged).map(([k, samples]) => {
          const optional = counts[k] < objectSamples.length ? '?' : '';
          const fieldTypes = Array.from(new Set(samples.map((s) => inferType(s, k))));
          const propKey = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(k) ? k : JSON.stringify(k);
          return `  ${propKey}${optional}: ${fieldTypes.join(' | ')};`;
        });
        defs.set(ifaceName, `${prefix}interface ${ifaceName} {\n${fields.join('\n')}\n}`);
        elemTypes.add(ifaceName);
      }
      const union = Array.from(elemTypes).join(' | ');
      return elemTypes.size > 1 ? `Array<${union}>` : `${union}[]`;
    }

    const ifaceName = uniqueName(suggestedName);
    const entries = Object.entries(val as Record<string, unknown>);
    const fields = entries.map(([k, v]) => {
      const propKey = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(k) ? k : JSON.stringify(k);
      return `  ${propKey}: ${inferType(v, k)};`;
    });
    defs.set(ifaceName, `${prefix}interface ${ifaceName} {\n${fields.join('\n')}\n}`);
    return ifaceName;
  };

  const cleanRoot = toPascalCase(rootName || 'RootPayload');
  const rootType = inferType(parsed.value, cleanRoot);
  const blocks = Array.from(defs.values());
  if (!defs.has(cleanRoot)) {
    blocks.unshift(`${prefix}type ${cleanRoot} = ${rootType};`);
  }

  return { ok: true, output: blocks.join('\n\n') };
}

// =============================================================================
// JSON SCHEMA VALIDATOR (DRAFT-07 / 2020-12 SUBSET)
// =============================================================================

export interface SchemaValidationIssue {
  path: string;
  keyword: string;
  message: string;
}

function getJsonType(val: unknown): string {
  if (val === null) return 'null';
  if (Array.isArray(val)) return 'array';
  return typeof val;
}

function validateNodeAgainstSchema(
  val: unknown,
  schema: Record<string, unknown>,
  path: string,
  issues: SchemaValidationIssue[],
  depth = 0
): void {
  if (depth > 32) {
    issues.push({ path, keyword: 'depth', message: 'Maximum schema validation depth (32) reached.' });
    return;
  }

  const actualType = getJsonType(val);

  if (schema.type !== undefined) {
    const allowed = Array.isArray(schema.type) ? schema.type : [schema.type];
    const matches = allowed.some((t) => {
      if (t === 'integer') return typeof val === 'number' && Number.isInteger(val);
      if (t === 'number') return typeof val === 'number' && Number.isFinite(val);
      return actualType === t;
    });
    if (!matches) {
      issues.push({ path, keyword: 'type', message: `Expected type ${allowed.join(' | ')}, received ${actualType}.` });
      return;
    }
  }

  if (Object.prototype.hasOwnProperty.call(schema, 'const')) {
    if (JSON.stringify(val) !== JSON.stringify(schema.const)) {
      issues.push({ path, keyword: 'const', message: `Value must equal ${JSON.stringify(schema.const)}.` });
    }
  }

  if (Array.isArray(schema.enum)) {
    const match = schema.enum.some((e) => JSON.stringify(e) === JSON.stringify(val));
    if (!match) {
      issues.push({ path, keyword: 'enum', message: `Value must be one of: ${schema.enum.map((x) => JSON.stringify(x)).join(', ')}.` });
    }
  }

  if (typeof val === 'string') {
    if (typeof schema.minLength === 'number' && val.length < schema.minLength) {
      issues.push({ path, keyword: 'minLength', message: `String length ${val.length} is shorter than minLength ${schema.minLength}.` });
    }
    if (typeof schema.maxLength === 'number' && val.length > schema.maxLength) {
      issues.push({ path, keyword: 'maxLength', message: `String length ${val.length} exceeds maxLength ${schema.maxLength}.` });
    }
    if (typeof schema.pattern === 'string') {
      try {
        const re = new RegExp(schema.pattern);
        if (!re.test(val)) {
          issues.push({ path, keyword: 'pattern', message: `String does not match pattern /${schema.pattern}/.` });
        }
      } catch {
        issues.push({ path, keyword: 'pattern', message: `Invalid schema regex pattern "${schema.pattern}".` });
      }
    }
    if (typeof schema.format === 'string') {
      const f = schema.format;
      if (f === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
        issues.push({ path, keyword: 'format', message: 'String is not a valid email format.' });
      } else if (f === 'uuid' && !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(val)) {
        issues.push({ path, keyword: 'format', message: 'String is not a valid UUID format.' });
      } else if ((f === 'uri' || f === 'url') && !/^https?:\/\/\S+$/i.test(val)) {
        issues.push({ path, keyword: 'format', message: 'String is not a valid HTTP/HTTPS URI.' });
      } else if (f === 'date-time' && Number.isNaN(Date.parse(val))) {
        issues.push({ path, keyword: 'format', message: 'String is not a valid ISO date-time.' });
      }
    }
  }

  if (typeof val === 'number') {
    if (typeof schema.minimum === 'number' && val < schema.minimum) {
      issues.push({ path, keyword: 'minimum', message: `Value ${val} is less than minimum ${schema.minimum}.` });
    }
    if (typeof schema.maximum === 'number' && val > schema.maximum) {
      issues.push({ path, keyword: 'maximum', message: `Value ${val} exceeds maximum ${schema.maximum}.` });
    }
    if (typeof schema.exclusiveMinimum === 'number' && val <= schema.exclusiveMinimum) {
      issues.push({ path, keyword: 'exclusiveMinimum', message: `Value ${val} must be strictly greater than ${schema.exclusiveMinimum}.` });
    }
    if (typeof schema.exclusiveMaximum === 'number' && val >= schema.exclusiveMaximum) {
      issues.push({ path, keyword: 'exclusiveMaximum', message: `Value ${val} must be strictly less than ${schema.exclusiveMaximum}.` });
    }
    if (typeof schema.multipleOf === 'number' && schema.multipleOf > 0) {
      const rem = Math.abs(val % schema.multipleOf);
      if (rem > 1e-9 && Math.abs(rem - schema.multipleOf) > 1e-9) {
        issues.push({ path, keyword: 'multipleOf', message: `Value ${val} is not a multiple of ${schema.multipleOf}.` });
      }
    }
  }

  if (Array.isArray(val)) {
    if (typeof schema.minItems === 'number' && val.length < schema.minItems) {
      issues.push({ path, keyword: 'minItems', message: `Array has ${val.length} item(s), minimum is ${schema.minItems}.` });
    }
    if (typeof schema.maxItems === 'number' && val.length > schema.maxItems) {
      issues.push({ path, keyword: 'maxItems', message: `Array has ${val.length} item(s), maximum is ${schema.maxItems}.` });
    }
    if (schema.uniqueItems === true) {
      const seen = new Set<string>();
      for (const item of val) {
        const key = JSON.stringify(item);
        if (seen.has(key)) {
          issues.push({ path, keyword: 'uniqueItems', message: 'Array items must be unique.' });
          break;
        }
        seen.add(key);
      }
    }
    if (schema.items && typeof schema.items === 'object' && !Array.isArray(schema.items)) {
      val.forEach((item, idx) => {
        validateNodeAgainstSchema(item, schema.items as Record<string, unknown>, `${path}[${idx}]`, issues, depth + 1);
      });
    }
  }

  if (val !== null && typeof val === 'object' && !Array.isArray(val)) {
    const record = val as Record<string, unknown>;
    if (Array.isArray(schema.required)) {
      for (const reqKey of schema.required) {
        if (typeof reqKey === 'string' && !Object.prototype.hasOwnProperty.call(record, reqKey)) {
          issues.push({ path: `${path}.${reqKey}`, keyword: 'required', message: `Missing required property "${reqKey}".` });
        }
      }
    }
    const props = (schema.properties && typeof schema.properties === 'object' ? schema.properties : {}) as Record<string, unknown>;
    for (const [key, propSchema] of Object.entries(props)) {
      if (Object.prototype.hasOwnProperty.call(record, key) && propSchema && typeof propSchema === 'object') {
        validateNodeAgainstSchema(record[key], propSchema as Record<string, unknown>, `${path}.${key}`, issues, depth + 1);
      }
    }
    if (schema.additionalProperties === false) {
      for (const k of Object.keys(record)) {
        if (!Object.prototype.hasOwnProperty.call(props, k)) {
          issues.push({ path: `${path}.${k}`, keyword: 'additionalProperties', message: `Additional property "${k}" is not allowed.` });
        }
      }
    }
  }

  if (Array.isArray(schema.allOf)) {
    for (const sub of schema.allOf) {
      if (sub && typeof sub === 'object') {
        validateNodeAgainstSchema(val, sub as Record<string, unknown>, path, issues, depth + 1);
      }
    }
  }
  if (Array.isArray(schema.anyOf)) {
    const okAny = schema.anyOf.some((sub) => {
      if (!sub || typeof sub !== 'object') return false;
      const tmp: SchemaValidationIssue[] = [];
      validateNodeAgainstSchema(val, sub as Record<string, unknown>, path, tmp, depth + 1);
      return tmp.length === 0;
    });
    if (!okAny) issues.push({ path, keyword: 'anyOf', message: 'Value does not match any schema in anyOf.' });
  }
  if (Array.isArray(schema.oneOf)) {
    let matches = 0;
    for (const sub of schema.oneOf) {
      if (!sub || typeof sub !== 'object') continue;
      const tmp: SchemaValidationIssue[] = [];
      validateNodeAgainstSchema(val, sub as Record<string, unknown>, path, tmp, depth + 1);
      if (tmp.length === 0) matches++;
    }
    if (matches !== 1) issues.push({ path, keyword: 'oneOf', message: `Value must match exactly 1 schema in oneOf (matched ${matches}).` });
  }
}

export function validateJsonAgainstSchema(
  dataRaw: string,
  schemaRaw: string
): { valid: boolean; issues: SchemaValidationIssue[]; parseError?: string } {
  const dataParsed = parseJsonWithPosition(dataRaw);
  if (!dataParsed.ok) return { valid: false, issues: [], parseError: `JSON Data: ${dataParsed.error.message}` };
  const schemaParsed = parseJsonWithPosition(schemaRaw);
  if (!schemaParsed.ok) return { valid: false, issues: [], parseError: `JSON Schema: ${schemaParsed.error.message}` };
  if (!schemaParsed.value || typeof schemaParsed.value !== 'object' || Array.isArray(schemaParsed.value)) {
    return { valid: false, issues: [], parseError: 'JSON Schema root must be a JSON object.' };
  }

  const issues: SchemaValidationIssue[] = [];
  validateNodeAgainstSchema(dataParsed.value, schemaParsed.value as Record<string, unknown>, '$', issues);
  return { valid: issues.length === 0, issues };
}

export function generateStarterSchemaFromJson(jsonRaw: string): { ok: boolean; output: string; error?: string } {
  const parsed = parseJsonWithPosition(jsonRaw);
  if (!parsed.ok) return { ok: false, output: '', error: parsed.error.message };

  const build = (v: unknown): Record<string, unknown> => {
    if (v === null) return { type: 'null' };
    if (Array.isArray(v)) {
      return { type: 'array', items: v.length > 0 ? build(v[0]) : {} };
    }
    if (typeof v === 'object') {
      const props: Record<string, unknown> = {};
      const keys = Object.keys(v as Record<string, unknown>);
      for (const k of keys) props[k] = build((v as Record<string, unknown>)[k]);
      return { type: 'object', required: keys, properties: props, additionalProperties: false };
    }
    if (typeof v === 'number') return { type: Number.isInteger(v) ? 'integer' : 'number' };
    return { type: typeof v };
  };

  const schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    ...build(parsed.value),
  };
  return { ok: true, output: JSON.stringify(schema, null, 2) };
}

// =============================================================================
// JSONPATH EVALUATOR
// =============================================================================

export interface JsonPathMatch {
  path: string;
  value: unknown;
}

export function evaluateJsonPath(
  jsonRaw: string,
  expression: string
): { ok: boolean; matches: JsonPathMatch[]; error?: string } {
  const parsed = parseJsonWithPosition(jsonRaw);
  if (!parsed.ok) return { ok: false, matches: [], error: parsed.error.message };

  const expr = expression.trim();
  if (!expr || !expr.startsWith('$')) {
    return { ok: false, matches: [], error: 'JSONPath expression must start with "$".' };
  }

  let current: JsonPathMatch[] = [{ path: '$', value: parsed.value }];
  let i = 1;

  const evalFilter = (item: unknown, filterExpr: string): boolean => {
    const m = filterExpr.match(/^@\.([a-zA-Z0-9_.-]+)\s*(==|!=|>=|<=|>|<)\s*(.+)$/);
    if (!m) {
      const existsMatch = filterExpr.match(/^@\.([a-zA-Z0-9_.-]+)$/);
      if (existsMatch && item && typeof item === 'object' && !Array.isArray(item)) {
        const v = (item as Record<string, unknown>)[existsMatch[1]];
        return Boolean(v);
      }
      return false;
    }
    if (!item || typeof item !== 'object' || Array.isArray(item)) return false;
    const [, field, op, rawLit] = m;
    let lhs: unknown = item;
    for (const part of field.split('.')) {
      if (lhs && typeof lhs === 'object' && !Array.isArray(lhs)) lhs = (lhs as Record<string, unknown>)[part];
      else { lhs = undefined; break; }
    }
    const litTrim = rawLit.trim();
    let rhs: unknown = litTrim;
    if ((litTrim.startsWith("'") && litTrim.endsWith("'")) || (litTrim.startsWith('"') && litTrim.endsWith('"'))) {
      rhs = litTrim.slice(1, -1);
    } else if (litTrim === 'true') rhs = true;
    else if (litTrim === 'false') rhs = false;
    else if (litTrim === 'null') rhs = null;
    else if (!Number.isNaN(Number(litTrim))) rhs = Number(litTrim);

    if (op === '==') return lhs === rhs;
    if (op === '!=') return lhs !== rhs;
    if (typeof lhs === 'number' && typeof rhs === 'number') {
      if (op === '>') return lhs > rhs;
      if (op === '<') return lhs < rhs;
      if (op === '>=') return lhs >= rhs;
      if (op === '<=') return lhs <= rhs;
    }
    return false;
  };

  while (i < expr.length) {
    if (expr.startsWith('..', i)) {
      i += 2;
      let key = '';
      if (expr[i] === '*') { key = '*'; i++; }
      else {
        while (i < expr.length && expr[i] !== '.' && expr[i] !== '[') key += expr[i++];
      }
      const nextList: JsonPathMatch[] = [];
      const walk = (val: unknown, path: string) => {
        if (Array.isArray(val)) {
          val.forEach((v, idx) => walk(v, `${path}[${idx}]`));
        } else if (val && typeof val === 'object') {
          for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
            const p = `${path}.${k}`;
            if (key === '*' || k === key) nextList.push({ path: p, value: v });
            walk(v, p);
          }
        }
      };
      for (const node of current) walk(node.value, node.path);
      current = nextList;
      continue;
    }

    if (expr[i] === '.') {
      i++;
      let key = '';
      if (expr[i] === '*') {
        i++;
        const nextList: JsonPathMatch[] = [];
        for (const node of current) {
          if (Array.isArray(node.value)) {
            node.value.forEach((v, idx) => nextList.push({ path: `${node.path}[${idx}]`, value: v }));
          } else if (node.value && typeof node.value === 'object') {
            for (const [k, v] of Object.entries(node.value as Record<string, unknown>)) {
              nextList.push({ path: `${node.path}.${k}`, value: v });
            }
          }
        }
        current = nextList;
        continue;
      }
      while (i < expr.length && expr[i] !== '.' && expr[i] !== '[') key += expr[i++];
      if (!key) return { ok: false, matches: [], error: 'Unexpected "." with empty property name.' };
      const nextList: JsonPathMatch[] = [];
      for (const node of current) {
        if (node.value && typeof node.value === 'object' && !Array.isArray(node.value)) {
          const rec = node.value as Record<string, unknown>;
          if (Object.prototype.hasOwnProperty.call(rec, key)) {
            nextList.push({ path: `${node.path}.${key}`, value: rec[key] });
          }
        }
      }
      current = nextList;
      continue;
    }

    if (expr[i] === '[') {
      const end = expr.indexOf(']', i + 1);
      if (end === -1) return { ok: false, matches: [], error: 'Unclosed "[" bracket in JSONPath expression.' };
      const inside = expr.slice(i + 1, end).trim();
      i = end + 1;

      const nextList: JsonPathMatch[] = [];
      if (inside === '*') {
        for (const node of current) {
          if (Array.isArray(node.value)) {
            node.value.forEach((v, idx) => nextList.push({ path: `${node.path}[${idx}]`, value: v }));
          } else if (node.value && typeof node.value === 'object') {
            for (const [k, v] of Object.entries(node.value as Record<string, unknown>)) {
              nextList.push({ path: `${node.path}.${k}`, value: v });
            }
          }
        }
      } else if (inside.startsWith('?(') && inside.endsWith(')')) {
        const filterExpr = inside.slice(2, -1).trim();
        for (const node of current) {
          if (Array.isArray(node.value)) {
            node.value.forEach((item, idx) => {
              if (evalFilter(item, filterExpr)) nextList.push({ path: `${node.path}[${idx}]`, value: item });
            });
          }
        }
      } else if (inside.includes(':')) {
        const [sStr, eStr] = inside.split(':');
        for (const node of current) {
          if (Array.isArray(node.value)) {
            const len = node.value.length;
            const start = sStr === '' ? 0 : Number(sStr) < 0 ? Math.max(0, len + Number(sStr)) : Number(sStr);
            const stop = eStr === '' ? len : Number(eStr) < 0 ? Math.max(0, len + Number(eStr)) : Number(eStr);
            for (let idx = Math.max(0, start); idx < Math.min(len, stop); idx++) {
              nextList.push({ path: `${node.path}[${idx}]`, value: node.value[idx] });
            }
          }
        }
      } else if ((inside.startsWith("'") && inside.endsWith("'")) || (inside.startsWith('"') && inside.endsWith('"'))) {
        const key = inside.slice(1, -1);
        for (const node of current) {
          if (node.value && typeof node.value === 'object' && !Array.isArray(node.value)) {
            const rec = node.value as Record<string, unknown>;
            if (Object.prototype.hasOwnProperty.call(rec, key)) {
              nextList.push({ path: `${node.path}['${key}']`, value: rec[key] });
            }
          }
        }
      } else {
        const indices = inside.split(',').map((p) => Number(p.trim()));
        if (indices.some((n) => !Number.isInteger(n))) {
          return { ok: false, matches: [], error: `Unsupported JSONPath subscript [${inside}].` };
        }
        for (const node of current) {
          if (Array.isArray(node.value)) {
            for (const rawIdx of indices) {
              const idx = rawIdx < 0 ? node.value.length + rawIdx : rawIdx;
              if (idx >= 0 && idx < node.value.length) {
                nextList.push({ path: `${node.path}[${idx}]`, value: node.value[idx] });
              }
            }
          }
        }
      }
      current = nextList;
      continue;
    }

    return { ok: false, matches: [], error: `Unexpected character "${expr[i]}" at position ${i}.` };
  }

  return { ok: true, matches: current };
}
