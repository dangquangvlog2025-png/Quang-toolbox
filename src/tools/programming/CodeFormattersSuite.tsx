import { useState } from 'react';
import { CheckCircle2, Sparkles, Wand2 } from 'lucide-react';
import {
  analyzeEnvConfig,
  diffEnvConfigs,
  formatCss,
  formatHtml,
  formatJavaScript,
  formatSql,
  formatXml,
  formatYaml,
  generateStarterSchemaFromJson,
  parseXml,
  parseYaml,
  validateJsonAgainstSchema,
  type IndentOption,
  type KeywordCase,
  type SqlDialect,
} from '../../utils/programming';
import {
  DevCodeStats,
  DevOutputActions,
  DevStatGrid,
  DevStatusBanner,
  devBtnPrimary,
  devBtnSecondary,
  devSelectClass,
  devTextareaClass,
} from '../../components/programming/ProgrammingSharedUi';

// 1. JavaScript Formatter
const SAMPLE_JS = `// Calculate order total with tax
function calculateOrder(items,taxRate=0.08){if(!Array.isArray(items))return 0;const subtotal=items.reduce((sum,item)=>{return sum+item.price*item.qty},0);return Number((subtotal*(1+taxRate)).toFixed(2));}`;

export function JavaScriptFormatterTool() {
  const [code, setCode] = useState(SAMPLE_JS);
  const [indent, setIndent] = useState<IndentOption>('2');
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; message: string } | null>(null);

  const handleFormat = () => {
    const res = formatJavaScript(code, indent);
    if (!res.ok && res.error) {
      setStatus({ type: 'err', message: `${res.error.message} (Line ${res.error.line}, Col ${res.error.column})` });
      return;
    }
    setCode(res.output);
    setStatus({ type: 'ok', message: `Formatted JavaScript (${indent === 'tab' ? 'tabs' : `${indent} spaces`}).` });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={handleFormat} className={devBtnPrimary}>
          <Sparkles className="w-4 h-4" />
          Format JS
        </button>
        <select aria-label="Indentation" value={indent} onChange={(e) => setIndent(e.target.value as IndentOption)} className={devSelectClass}>
          <option value="2">2 spaces</option>
          <option value="4">4 spaces</option>
          <option value="tab">Tabs</option>
        </select>
        <DevOutputActions output={code} filename="formatted.js" mime="application/javascript" onReset={() => { setCode(SAMPLE_JS); setStatus(null); }} />
      </div>
      <DevStatusBanner status={status} />
      <textarea rows={16} value={code} onChange={(e) => { setCode(e.target.value); if (status) setStatus(null); }} spellCheck={false} aria-label="JavaScript code" className={devTextareaClass} />
      <DevCodeStats text={code} label="JS" />
    </div>
  );
}

// 2. CSS Formatter
const SAMPLE_CSS = `.card-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px;}/* Card hover */.card{background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:20px;}`;

export function CssFormatterTool() {
  const [code, setCode] = useState(SAMPLE_CSS);
  const [indent, setIndent] = useState<IndentOption>('2');
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; message: string } | null>(null);

  const handleFormat = () => {
    const res = formatCss(code, indent);
    if (!res.ok && res.error) {
      setStatus({ type: 'err', message: `${res.error.message} (Line ${res.error.line}, Col ${res.error.column})` });
      return;
    }
    setCode(res.output);
    setStatus({ type: 'ok', message: 'CSS formatted and brace structure verified.' });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={handleFormat} className={devBtnPrimary}>
          <Sparkles className="w-4 h-4" />
          Format CSS
        </button>
        <select aria-label="Indentation" value={indent} onChange={(e) => setIndent(e.target.value as IndentOption)} className={devSelectClass}>
          <option value="2">2 spaces</option>
          <option value="4">4 spaces</option>
          <option value="tab">Tabs</option>
        </select>
        <DevOutputActions output={code} filename="styles.css" mime="text/css" onReset={() => { setCode(SAMPLE_CSS); setStatus(null); }} />
      </div>
      <DevStatusBanner status={status} />
      <textarea rows={16} value={code} onChange={(e) => { setCode(e.target.value); if (status) setStatus(null); }} spellCheck={false} aria-label="CSS stylesheet" className={devTextareaClass} />
      <DevCodeStats text={code} label="CSS" />
    </div>
  );
}

// 3. HTML Formatter
const SAMPLE_HTML = `<!doctype html><html lang="en"><head><meta charset="UTF-8"><title>Dashboard</title></head><body><main class="container"><h1>System Metrics</h1><p>Status: <strong>Operational</strong></p></main></body></html>`;

export function HtmlFormatterTool() {
  const [code, setCode] = useState(SAMPLE_HTML);
  const [indent, setIndent] = useState<IndentOption>('2');
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; message: string } | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);

  const handleFormat = () => {
    const res = formatHtml(code, indent);
    setWarnings(res.warnings);
    if (!res.ok && res.error) {
      setStatus({ type: 'err', message: res.error.message });
      return;
    }
    setCode(res.output);
    setStatus({ type: 'ok', message: 'HTML formatted cleanly.' });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={handleFormat} className={devBtnPrimary}>
          <Sparkles className="w-4 h-4" />
          Format HTML
        </button>
        <select aria-label="Indentation" value={indent} onChange={(e) => setIndent(e.target.value as IndentOption)} className={devSelectClass}>
          <option value="2">2 spaces</option>
          <option value="4">4 spaces</option>
          <option value="tab">Tabs</option>
        </select>
        <DevOutputActions output={code} filename="index.html" mime="text/html" onReset={() => { setCode(SAMPLE_HTML); setStatus(null); setWarnings([]); }} />
      </div>
      <DevStatusBanner status={status} warnings={warnings} />
      <textarea rows={16} value={code} onChange={(e) => { setCode(e.target.value); if (status) setStatus(null); }} spellCheck={false} aria-label="HTML document" className={devTextareaClass} />
      <DevCodeStats text={code} label="HTML" />
    </div>
  );
}

// 4. XML Formatter & Validator
const SAMPLE_XML = `<?xml version="1.0" encoding="UTF-8"?>\n<catalog><book id="bk101"><author>Gambardella, Matthew</author><title>XML Developer Guide</title><price currency="USD">44.95</price></book></catalog>`;

export function XmlFormatterValidatorTool() {
  const [code, setCode] = useState(SAMPLE_XML);
  const [indent, setIndent] = useState<IndentOption>('2');
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; message: string } | null>(null);

  const handleValidate = () => {
    const res = parseXml(code);
    if (!res.ok && res.error) {
      setStatus({ type: 'err', message: `${res.error.message} (Line ${res.error.line}, Column ${res.error.column})` });
      return;
    }
    setStatus({ type: 'ok', message: `Well-formed XML document (root element: <${res.root?.name}>).` });
  };

  const handleFormat = () => {
    const res = formatXml(code, indent);
    if (!res.ok && res.error) {
      setStatus({ type: 'err', message: `${res.error.message} (Line ${res.error.line}, Column ${res.error.column})` });
      return;
    }
    setCode(res.output);
    setStatus({ type: 'ok', message: 'Valid XML formatted cleanly.' });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={handleFormat} className={devBtnPrimary}>
          <Sparkles className="w-4 h-4" />
          Format XML
        </button>
        <button type="button" onClick={handleValidate} className={devBtnSecondary}>
          <CheckCircle2 className="w-4 h-4" />
          Validate
        </button>
        <select aria-label="Indentation" value={indent} onChange={(e) => setIndent(e.target.value as IndentOption)} className={devSelectClass}>
          <option value="2">2 spaces</option>
          <option value="4">4 spaces</option>
          <option value="tab">Tabs</option>
        </select>
        <DevOutputActions output={code} filename="document.xml" mime="application/xml" onReset={() => { setCode(SAMPLE_XML); setStatus(null); }} />
      </div>
      <DevStatusBanner status={status} />
      <textarea rows={16} value={code} onChange={(e) => { setCode(e.target.value); if (status) setStatus(null); }} spellCheck={false} aria-label="XML input" className={devTextareaClass} />
      <DevCodeStats text={code} label="XML" />
    </div>
  );
}

// 5. YAML Formatter & Validator
const SAMPLE_YAML = `service:\n  name: billing-worker\n  replicas: 3\n  enabled: true\n  ports:\n    - 8080\n    - 9090\n  env:\n    LOG_LEVEL: info\n    REGION: "us-east-1"`;

export function YamlFormatterValidatorTool() {
  const [code, setCode] = useState(SAMPLE_YAML);
  const [indentSpaces, setIndentSpaces] = useState(2);
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; message: string } | null>(null);

  const handleValidate = () => {
    const res = parseYaml(code);
    if (!res.ok && res.error) {
      setStatus({ type: 'err', message: `${res.error.message} (Line ${res.error.line}, Column ${res.error.column})` });
      return;
    }
    setStatus({ type: 'ok', message: 'Valid YAML syntax.' });
  };

  const handleFormat = () => {
    const res = formatYaml(code, indentSpaces);
    if (!res.ok && res.error) {
      setStatus({ type: 'err', message: `${res.error.message} (Line ${res.error.line}, Column ${res.error.column})` });
      return;
    }
    setCode(res.output);
    setStatus({ type: 'ok', message: `Valid YAML formatted (${indentSpaces} spaces).` });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={handleFormat} className={devBtnPrimary}>
          <Sparkles className="w-4 h-4" />
          Format YAML
        </button>
        <button type="button" onClick={handleValidate} className={devBtnSecondary}>
          <CheckCircle2 className="w-4 h-4" />
          Validate
        </button>
        <select aria-label="Indentation spaces" value={indentSpaces} onChange={(e) => setIndentSpaces(Number(e.target.value))} className={devSelectClass}>
          <option value={2}>2 spaces</option>
          <option value={4}>4 spaces</option>
        </select>
        <DevOutputActions output={code} filename="config.yaml" mime="text/yaml" onReset={() => { setCode(SAMPLE_YAML); setStatus(null); }} />
      </div>
      <DevStatusBanner status={status} />
      <textarea rows={16} value={code} onChange={(e) => { setCode(e.target.value); if (status) setStatus(null); }} spellCheck={false} aria-label="YAML input" className={devTextareaClass} />
      <DevCodeStats text={code} label="YAML" />
    </div>
  );
}

// 6. SQL Formatter
const SAMPLE_SQL = `select u.id, u.email, count(o.id) as order_count, sum(o.total_cents) as spend from users u left join orders o on o.user_id = u.id where u.active = true and o.created_at >= '2026-01-01' group by u.id, u.email having count(o.id) > 0 order by spend desc limit 25;`;

export function SqlFormatterTool() {
  const [sql, setSql] = useState(SAMPLE_SQL);
  const [dialect, setDialect] = useState<SqlDialect>('postgresql');
  const [keywordCase, setKeywordCase] = useState<KeywordCase>('upper');
  const [indent, setIndent] = useState<IndentOption>('2');
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; message: string } | null>(null);

  const handleFormat = () => {
    const res = formatSql(sql, { dialect, keywordCase, indent });
    if (!res.ok && res.error) {
      setStatus({ type: 'err', message: `${res.error.message} (Line ${res.error.line}, Column ${res.error.column})` });
      return;
    }
    setSql(res.output);
    setStatus({ type: 'ok', message: `Formatted SQL (${dialect}, keywords: ${keywordCase}).` });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={handleFormat} className={devBtnPrimary}>
          <Sparkles className="w-4 h-4" />
          Format SQL
        </button>
        <select aria-label="SQL dialect" value={dialect} onChange={(e) => setDialect(e.target.value as SqlDialect)} className={devSelectClass}>
          <option value="standard">Standard SQL</option>
          <option value="postgresql">PostgreSQL</option>
          <option value="mysql">MySQL</option>
          <option value="sqlite">SQLite</option>
        </select>
        <select aria-label="Keyword case" value={keywordCase} onChange={(e) => setKeywordCase(e.target.value as KeywordCase)} className={devSelectClass}>
          <option value="upper">UPPERCASE keywords</option>
          <option value="lower">lowercase keywords</option>
          <option value="preserve">Preserve case</option>
        </select>
        <select aria-label="Indentation" value={indent} onChange={(e) => setIndent(e.target.value as IndentOption)} className={devSelectClass}>
          <option value="2">2 spaces</option>
          <option value="4">4 spaces</option>
        </select>
        <DevOutputActions output={sql} filename="query.sql" mime="application/sql" onReset={() => { setSql(SAMPLE_SQL); setStatus(null); }} />
      </div>
      <DevStatusBanner status={status} />
      <textarea rows={15} value={sql} onChange={(e) => { setSql(e.target.value); if (status) setStatus(null); }} spellCheck={false} aria-label="SQL query" className={devTextareaClass} />
      <DevCodeStats text={sql} label="SQL" />
    </div>
  );
}

// 7. JSON Schema Validator (Replacement #1)
const SAMPLE_DATA_JSON = `{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "email": "engineer@example.com",
  "role": "admin",
  "maxSeats": 10,
  "tags": ["dev", "ops"]
}`;

const SAMPLE_SCHEMA_JSON = `{
  "type": "object",
  "required": ["id", "email", "role", "maxSeats"],
  "additionalProperties": false,
  "properties": {
    "id": { "type": "string", "format": "uuid" },
    "email": { "type": "string", "format": "email" },
    "role": { "type": "string", "enum": ["admin", "editor", "viewer"] },
    "maxSeats": { "type": "integer", "minimum": 1, "maximum": 500 },
    "tags": { "type": "array", "uniqueItems": true, "items": { "type": "string", "minLength": 2 } }
  }
}`;

export function JsonSchemaValidatorTool() {
  const [dataRaw, setDataRaw] = useState(SAMPLE_DATA_JSON);
  const [schemaRaw, setSchemaRaw] = useState(SAMPLE_SCHEMA_JSON);
  const [report, setReport] = useState<ReturnType<typeof validateJsonAgainstSchema> | null>(null);

  const handleValidate = () => {
    setReport(validateJsonAgainstSchema(dataRaw, schemaRaw));
  };

  const handleGenerateSchema = () => {
    const res = generateStarterSchemaFromJson(dataRaw);
    if (res.ok) {
      setSchemaRaw(res.output);
      setReport(validateJsonAgainstSchema(dataRaw, res.output));
    } else {
      setReport({ valid: false, issues: [], parseError: res.error });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={handleValidate} className={devBtnPrimary}>
          <CheckCircle2 className="w-4 h-4" />
          Validate Against Schema
        </button>
        <button type="button" onClick={handleGenerateSchema} className={devBtnSecondary}>
          <Wand2 className="w-4 h-4" />
          Infer Starter Schema from Data
        </button>
        <DevOutputActions
          output={schemaRaw}
          filename="schema.json"
          mime="application/json"
          onReset={() => {
            setDataRaw(SAMPLE_DATA_JSON);
            setSchemaRaw(SAMPLE_SCHEMA_JSON);
            setReport(null);
          }}
        />
      </div>

      {report && (
        <DevStatusBanner
          status={
            report.parseError
              ? { type: 'err', message: report.parseError }
              : report.valid
              ? { type: 'ok', message: 'Valid JSON payload — all schema constraints passed.' }
              : { type: 'err', message: `Schema validation failed with ${report.issues.length} issue(s).` }
          }
        />
      )}

      {report && report.issues.length > 0 && (
        <div className="overflow-x-auto border border-rose-200 dark:border-rose-900/60 rounded-lg">
          <table className="w-full text-xs sm:text-sm">
            <thead className="bg-rose-50 dark:bg-rose-950/30 text-left text-rose-800 dark:text-rose-200">
              <tr>
                <th className="px-3.5 py-2 font-medium">Path</th>
                <th className="px-3.5 py-2 font-medium">Keyword</th>
                <th className="px-3.5 py-2 font-medium">Message</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {report.issues.map((iss, idx) => (
                <tr key={idx}>
                  <td className="px-3.5 py-2 font-mono text-slate-900 dark:text-slate-100">{iss.path}</td>
                  <td className="px-3.5 py-2 font-mono text-rose-700 dark:text-rose-300">{iss.keyword}</td>
                  <td className="px-3.5 py-2 text-slate-700 dark:text-slate-300">{iss.message}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="schema-data" className="text-xs font-medium text-slate-500 dark:text-slate-400">JSON Payload</label>
          <textarea id="schema-data" rows={15} value={dataRaw} onChange={(e) => setDataRaw(e.target.value)} spellCheck={false} className={devTextareaClass} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="schema-def" className="text-xs font-medium text-slate-500 dark:text-slate-400">JSON Schema (Draft-07 / 2020-12)</label>
          <textarea id="schema-def" rows={15} value={schemaRaw} onChange={(e) => setSchemaRaw(e.target.value)} spellCheck={false} className={devTextareaClass} />
        </div>
      </div>
    </div>
  );
}

// 8. .env Config Validator & Diff (Replacement #2)
const SAMPLE_ENV_A = `PORT=3000\nNODE_ENV=production\nAPP_URL=https://app.example.com\nDATABASE_URL=postgres://user:pass@db.internal:5432/app\nLOG_LEVEL=info`;
const SAMPLE_ENV_B = `PORT=3000\nNODE_ENV=staging\nAPP_URL=https://staging.example.com\nCACHE_TTL=300`;

export function EnvConfigValidatorTool() {
  const [envA, setEnvA] = useState(SAMPLE_ENV_A);
  const [envB, setEnvB] = useState(SAMPLE_ENV_B);
  const [mode, setMode] = useState<'lint' | 'diff'>('lint');

  const analysis = analyzeEnvConfig(envA);
  const diff = diffEnvConfigs(envA, envB);
  const errors = analysis.issues.filter((i) => i.severity === 'error');
  const warnings = analysis.issues.filter((i) => i.severity === 'warning');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setMode('lint')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${mode === 'lint' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}
          >
            Validate & Export .env.example
          </button>
          <button
            type="button"
            onClick={() => setMode('diff')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${mode === 'diff' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}
          >
            Compare Two .env Files
          </button>
        </div>
        <DevOutputActions
          output={analysis.exampleTemplate}
          filename=".env.example"
          onReset={() => { setEnvA(SAMPLE_ENV_A); setEnvB(SAMPLE_ENV_B); }}
        />
      </div>

      <DevStatGrid
        items={[
          { label: 'Variables Parsed', value: analysis.entries.length },
          { label: 'Syntax Errors', value: errors.length },
          { label: 'Security/Lint Warnings', value: warnings.length },
          { label: 'Unique Keys (B diff)', value: mode === 'diff' ? `${diff.added.length}+ / ${diff.removed.length}-` : analysis.entries.length },
        ]}
      />

      {mode === 'lint' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-500 dark:text-slate-400">.env Input (evaluated locally only)</label>
            <textarea rows={13} value={envA} onChange={(e) => setEnvA(e.target.value)} spellCheck={false} className={devTextareaClass} />
          </div>
          <div className="space-y-3">
            <div>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block mb-1.5">Scrubbed .env.example Output</span>
              <textarea rows={7} readOnly value={analysis.exampleTemplate} className={devTextareaClass} />
            </div>
            <div className="space-y-2">
              {analysis.issues.length === 0 ? (
                <DevStatusBanner status={{ type: 'ok', message: 'No syntax errors or secret warnings detected.' }} />
              ) : (
                analysis.issues.map((iss, idx) => (
                  <div
                    key={idx}
                    className={`p-2.5 rounded-lg border text-xs font-mono ${
                      iss.severity === 'error'
                        ? 'border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300'
                        : 'border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    Line {iss.line} [{iss.severity.toUpperCase()}]: {iss.message}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-500 dark:text-slate-400">Base .env (A)</label>
              <textarea rows={10} value={envA} onChange={(e) => setEnvA(e.target.value)} spellCheck={false} className={devTextareaClass} />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-500 dark:text-slate-400">Target .env (B)</label>
              <textarea rows={10} value={envB} onChange={(e) => setEnvB(e.target.value)} spellCheck={false} className={devTextareaClass} />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono">
            <div className="p-3 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/20">
              <div className="font-semibold text-emerald-800 dark:text-emerald-300 mb-1">Added in B ({diff.added.length})</div>
              {diff.added.length ? diff.added.map((k) => <div key={k}>+ {k}</div>) : <div className="text-slate-500">None</div>}
            </div>
            <div className="p-3 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/20">
              <div className="font-semibold text-rose-800 dark:text-rose-300 mb-1">Missing from B ({diff.removed.length})</div>
              {diff.removed.length ? diff.removed.map((k) => <div key={k}>- {k}</div>) : <div className="text-slate-500">None</div>}
            </div>
            <div className="p-3 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/20">
              <div className="font-semibold text-amber-800 dark:text-amber-300 mb-1">Changed Values ({diff.changed.length})</div>
              {diff.changed.length ? diff.changed.map((k) => <div key={k}>~ {k}</div>) : <div className="text-slate-500">None</div>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
