import { useState } from 'react';
import { CheckCircle2, Loader2, PackageSearch, Play, Shield, Terminal } from 'lucide-react';
import {
  buildCurlCommand,
  extractDependenciesFromPackageJson,
  formatApiResponsePayload,
  inspectNpmPackageLive,
  parseCurlCommand,
  parseJsonWithPosition,
  validatePackageJson,
  validateSqlQuery,
  type DependencyEntry,
  type ResponseFormatType,
  type SqlDialect,
} from '../../utils/programming';
import { networkApiPost } from '../../components/network/NetworkPrimitives';
import {
  DevCodeStats,
  DevOutputActions,
  DevStatGrid,
  DevStatusBanner,
  devBtnPrimary,
  devBtnSecondary,
  devInputClass,
  devSelectClass,
  devTextareaClass,
} from '../../components/programming/ProgrammingSharedUi';
import { CopyButton } from '../../components/ui/CopyButton';

// 1. GraphQL Query Tester
const SAMPLE_GQL_QUERY = `query CountryInfo($code: ID!) {\n  country(code: $code) {\n    name\n    capital\n    currency\n    languages {\n      name\n    }\n  }\n}`;
const SAMPLE_GQL_VARS = `{\n  "code": "US"\n}`;

export function GraphqlQueryTesterTool() {
  const [endpoint, setEndpoint] = useState('https://countries.trevorblades.com/graphql');
  const [query, setQuery] = useState(SAMPLE_GQL_QUERY);
  const [variablesRaw, setVariablesRaw] = useState(SAMPLE_GQL_VARS);
  const [authHeader, setAuthHeader] = useState(''); // Ephemeral in-memory only; never persisted
  const [useProxy, setUseProxy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [responseMeta, setResponseMeta] = useState<{ status: number; latencyMs: number; via: string } | null>(null);
  const [responseBody, setResponseBody] = useState('');

  const handleRun = async () => {
    setError('');
    setResponseMeta(null);
    setResponseBody('');

    const trimmedUrl = endpoint.trim();
    if (!/^https?:\/\//i.test(trimmedUrl)) {
      setError('Enter a valid http:// or https:// GraphQL endpoint URL.');
      return;
    }

    let variables: unknown = undefined;
    if (variablesRaw.trim()) {
      const parsedVars = parseJsonWithPosition(variablesRaw);
      if (!parsedVars.ok) {
        setError(`Variables JSON error: ${parsedVars.error.message}`);
        return;
      }
      variables = parsedVars.value;
    }

    const payload = JSON.stringify({ query, variables });
    const headers: Record<string, string> = { 'Content-Type': 'application/json', Accept: 'application/json' };
    if (authHeader.trim()) {
      headers.Authorization = authHeader.trim();
    }

    setLoading(true);
    const t0 = performance.now();
    try {
      if (useProxy) {
        const res = await networkApiPost<{
          status: number;
          latencyMs: number;
          body: string;
        }>('/http-request', {
          url: trimmedUrl,
          method: 'POST',
          headers,
          body: payload,
        });
        setResponseMeta({ status: res.status, latencyMs: res.latencyMs, via: 'Safe Server Proxy' });
        try {
          setResponseBody(JSON.stringify(JSON.parse(res.body), null, 2));
        } catch {
          setResponseBody(res.body);
        }
      } else {
        const resp = await fetch(trimmedUrl, {
          method: 'POST',
          headers,
          body: payload,
        });
        const latencyMs = Math.round((performance.now() - t0) * 100) / 100;
        const text = await resp.text();
        setResponseMeta({ status: resp.status, latencyMs, via: 'Direct Browser Fetch' });
        try {
          setResponseBody(JSON.stringify(JSON.parse(text), null, 2));
        } catch {
          setResponseBody(text);
        }
      }
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : 'GraphQL request failed.';
      setError(
        !useProxy && /failed to fetch|networkerror|cors/i.test(rawMsg)
          ? 'Browser blocked direct request (likely missing CORS headers on the target API). Enable "Use Safe Server Proxy" for public endpoints, or verify the endpoint URL.'
          : rawMsg
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-3">
        <input
          type="url"
          value={endpoint}
          onChange={(e) => setEndpoint(e.target.value)}
          placeholder="https://api.example.com/graphql"
          aria-label="GraphQL endpoint URL"
          className={`${devInputClass} font-mono`}
        />
        <button type="button" onClick={handleRun} disabled={loading} className={devBtnPrimary}>
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
          Execute Query
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-center">
        <div>
          <label htmlFor="gql-auth" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
            Authorization Header (optional, memory-only — never stored)
          </label>
          <input
            id="gql-auth"
            type="password"
            value={authHeader}
            onChange={(e) => setAuthHeader(e.target.value)}
            placeholder="Bearer <ephemeral-token>"
            autoComplete="off"
            className={`${devInputClass} font-mono`}
          />
        </div>
        <label className="inline-flex items-center gap-2 text-xs sm:text-sm text-slate-700 dark:text-slate-300 cursor-pointer pt-4">
          <input type="checkbox" checked={useProxy} onChange={(e) => setUseProxy(e.target.checked)} />
          Use SSRF-protected server proxy (for public APIs without CORS headers)
        </label>
      </div>

      {error && <DevStatusBanner status={{ type: 'err', message: error }} />}
      {responseMeta && (
        <DevStatGrid
          items={[
            { label: 'HTTP Status', value: responseMeta.status },
            { label: 'Latency', value: `${responseMeta.latencyMs} ms` },
            { label: 'Transport', value: responseMeta.via },
            { label: 'Response Size', value: `${(new Blob([responseBody]).size / 1024).toFixed(2)} KB` },
          ]}
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-3">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-500 dark:text-slate-400">GraphQL Query / Mutation</label>
            <textarea rows={10} value={query} onChange={(e) => setQuery(e.target.value)} spellCheck={false} className={devTextareaClass} />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-500 dark:text-slate-400">Variables (JSON)</label>
            <textarea rows={4} value={variablesRaw} onChange={(e) => setVariablesRaw(e.target.value)} spellCheck={false} className={devTextareaClass} />
          </div>
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-slate-500 dark:text-slate-400">Response JSON</label>
            <CopyButton text={responseBody} label="Copy Response" />
          </div>
          <textarea rows={16} readOnly value={responseBody} placeholder="Execute a query to inspect JSON data and GraphQL errors." className={devTextareaClass} />
        </div>
      </div>

      <div className="flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400">
        <Shield className="w-4 h-4 shrink-0 mt-0.5" />
        <span>Proxy mode rejects private/loopback/internal URLs and enforces strict size & timeout caps. Authorization headers are cleared on page reload.</span>
      </div>
    </div>
  );
}

// 2. SQL Query Validator
const SAMPLE_SQL_CHECK = `SELECT o.id, o.total_amount, c.email\nFROM orders o\nINNER JOIN customers c ON c.id = o.customer_id\nWHERE o.status = 'paid'\nORDER BY o.created_at DESC\nLIMIT 50;`;

export function SqlQueryValidatorTool() {
  const [sql, setSql] = useState(SAMPLE_SQL_CHECK);
  const [dialect, setDialect] = useState<SqlDialect>('postgresql');
  const [report, setReport] = useState(() => validateSqlQuery(SAMPLE_SQL_CHECK, 'postgresql'));

  const handleValidate = () => {
    setReport(validateSqlQuery(sql, dialect));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={handleValidate} className={devBtnPrimary}>
          <CheckCircle2 className="w-4 h-4" />
          Validate SQL Structure
        </button>
        <select aria-label="SQL dialect" value={dialect} onChange={(e) => setDialect(e.target.value as SqlDialect)} className={devSelectClass}>
          <option value="standard">Standard SQL</option>
          <option value="postgresql">PostgreSQL</option>
          <option value="mysql">MySQL</option>
          <option value="sqlite">SQLite</option>
        </select>
        <DevOutputActions output={sql} filename="validated.sql" mime="application/sql" onReset={() => { setSql(SAMPLE_SQL_CHECK); setReport(validateSqlQuery(SAMPLE_SQL_CHECK, dialect)); }} />
      </div>

      <DevStatusBanner
        status={
          report.valid
            ? {
                type: 'ok',
                message: `Structural syntax valid (${report.statementCount} statement(s): ${report.statementTypes.join(', ')}). Note: checks SQL syntax locally without executing against a database.`,
              }
            : {
                type: 'err',
                message: report.errors.map((e) => `Line ${e.line}, Col ${e.column}: ${e.message}`).join(' | '),
              }
        }
        warnings={report.warnings}
      />

      <textarea rows={14} value={sql} onChange={(e) => setSql(e.target.value)} spellCheck={false} aria-label="SQL query" className={devTextareaClass} />
      <DevCodeStats text={sql} label="SQL" />
    </div>
  );
}

// 3. NPM Dependency Analyzer
const SAMPLE_PKG_DEPS = `{\n  "name": "sample-web-app",\n  "version": "1.2.0",\n  "dependencies": {\n    "react": "^19.0.0",\n    "marked": "^18.0.0",\n    "lucide-react": "^0.546.0"\n  },\n  "devDependencies": {\n    "typescript": "^5.7.0",\n    "vite": "^6.2.0"\n  }\n}`;

export function NpmDependencyAnalyzerTool() {
  const [rawJson, setRawJson] = useState(SAMPLE_PKG_DEPS);
  const [entries, setEntries] = useState<DependencyEntry[]>(() => extractDependenciesFromPackageJson(SAMPLE_PKG_DEPS).entries);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleParseOnly = () => {
    setError('');
    const parsed = extractDependenciesFromPackageJson(rawJson);
    if (!parsed.ok) {
      setError(parsed.error || 'Unable to parse package.json.');
      return;
    }
    setEntries(parsed.entries);
  };

  const handleFetchRegistry = async () => {
    setError('');
    const parsed = extractDependenciesFromPackageJson(rawJson);
    if (!parsed.ok) {
      setError(parsed.error || 'Unable to parse package.json.');
      return;
    }
    const capped = parsed.entries.slice(0, 25);
    setEntries(capped);
    setLoading(true);
    try {
      const updated = [...capped];
      for (let i = 0; i < capped.length; i += 5) {
        const batch = capped.slice(i, i + 5);
        const results = await Promise.all(batch.map((item) => inspectNpmPackageLive(item)));
        results.forEach((res, offset) => {
          updated[i + offset] = res;
        });
        setEntries([...updated]);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={handleFetchRegistry} disabled={loading} className={devBtnPrimary}>
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <PackageSearch className="w-4 h-4" />}
          Analyze & Check NPM Registry (up to 25)
        </button>
        <button type="button" onClick={handleParseOnly} className={devBtnSecondary}>
          Parse Dependencies Locally
        </button>
      </div>

      {error && <DevStatusBanner status={{ type: 'err', message: error }} />}

      <textarea rows={10} value={rawJson} onChange={(e) => setRawJson(e.target.value)} spellCheck={false} aria-label="package.json contents" className={devTextareaClass} />

      {entries.length > 0 && (
        <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
          <table className="w-full text-xs sm:text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-left text-slate-600 dark:text-slate-300">
              <tr>
                <th className="px-3.5 py-2.5 font-medium">Package</th>
                <th className="px-3.5 py-2.5 font-medium">Scope</th>
                <th className="px-3.5 py-2.5 font-medium">Declared</th>
                <th className="px-3.5 py-2.5 font-medium">Latest</th>
                <th className="px-3.5 py-2.5 font-medium">License</th>
                <th className="px-3.5 py-2.5 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
              {entries.map((dep) => (
                <tr key={`${dep.scope}-${dep.name}`}>
                  <td className="px-3.5 py-2 text-slate-900 dark:text-white">{dep.name}</td>
                  <td className="px-3.5 py-2 text-slate-500">{dep.scope}</td>
                  <td className="px-3.5 py-2 text-slate-700 dark:text-slate-300">{dep.declaredRange}</td>
                  <td className="px-3.5 py-2 text-blue-700 dark:text-blue-400">{dep.latestVersion ?? '—'}</td>
                  <td className="px-3.5 py-2 text-slate-600 dark:text-slate-300">{dep.license ?? '—'}</td>
                  <td className="px-3.5 py-2 text-xs">
                    {dep.deprecated ? (
                      <span className="text-rose-600 dark:text-rose-400">Deprecated: {dep.deprecated}</span>
                    ) : dep.status === 'checked' ? (
                      <span className="text-emerald-700 dark:text-emerald-400">{dep.outdatedNote}</span>
                    ) : dep.status === 'not-found' ? (
                      <span className="text-rose-600">Not found on npmjs.org</span>
                    ) : dep.status === 'error' ? (
                      <span className="text-amber-600">Lookup failed</span>
                    ) : (
                      <span className="text-slate-400">Local only</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="text-xs text-slate-500 dark:text-slate-400">
        Live lookups read public metadata directly from registry.npmjs.org (no CVE vulnerability database is simulated).
      </p>
    </div>
  );
}

// 4. package.json Validator
const SAMPLE_PKG_VALIDATE = `{\n  "name": "@acme/toolkit",\n  "version": "1.4.2",\n  "description": "Shared TypeScript developer utilities",\n  "type": "module",\n  "license": "MIT",\n  "scripts": {\n    "build": "vite build",\n    "test": "vitest run"\n  },\n  "dependencies": {\n    "zod": "^3.24.0",\n    "axios": "^1.8.0"\n  }\n}`;

export function PackageJsonValidatorTool() {
  const [raw, setRaw] = useState(SAMPLE_PKG_VALIDATE);
  const report = validatePackageJson(raw);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
          Manifest & SemVer Inspector
        </span>
        <DevOutputActions output={report.cleanedJson || raw} filename="package.json" mime="application/json" onReset={() => setRaw(SAMPLE_PKG_VALIDATE)} />
      </div>

      {report.stats && (
        <DevStatGrid
          items={[
            { label: 'Package Name', value: report.stats.name },
            { label: 'Version', value: report.stats.version },
            { label: 'Runtime / Dev Deps', value: `${report.stats.depCount} / ${report.stats.devDepCount}` },
            { label: 'Scripts', value: report.stats.scriptCount },
          ]}
        />
      )}

      <DevStatusBanner
        status={
          report.validManifest
            ? { type: 'ok', message: `Valid package.json manifest (${report.issues.length} notice(s)).` }
            : { type: 'err', message: `Validation failed with ${report.issues.filter((i) => i.severity === 'error').length} error(s).` }
        }
      />

      {report.issues.length > 0 && (
        <div className="space-y-1.5">
          {report.issues.map((iss, idx) => (
            <div
              key={idx}
              className={`p-2.5 rounded-lg border text-xs font-mono ${
                iss.severity === 'error'
                  ? 'border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300'
                  : iss.severity === 'warning'
                  ? 'border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300'
              }`}
            >
              [{iss.severity.toUpperCase()}] {iss.field}: {iss.message}
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-500 dark:text-slate-400">Input package.json</label>
          <textarea rows={14} value={raw} onChange={(e) => setRaw(e.target.value)} spellCheck={false} className={devTextareaClass} />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-500 dark:text-slate-400">Sorted Clean Preview (Non-Destructive)</label>
          <textarea rows={14} readOnly value={report.cleanedJson} className={devTextareaClass} />
        </div>
      </div>
    </div>
  );
}

// 5. API Response Formatter
const SAMPLE_API_RESP = `{"status":"ok","meta":{"page":1,"total":42,"latencyMs":18.4},"data":[{"id":101,"name":"API Gateway","healthy":true},{"id":102,"name":"Worker Pool","healthy":true}]}`;

export function ApiResponseFormatterTool() {
  const [raw, setRaw] = useState(SAMPLE_API_RESP);
  const [hint, setHint] = useState<ResponseFormatType>('auto');
  const [compact, setCompact] = useState(false);

  const formatted = formatApiResponsePayload(raw, hint);
  const displayOut = compact ? formatted.minified : formatted.formatted;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label="Payload format" value={hint} onChange={(e) => setHint(e.target.value as ResponseFormatType)} className={devSelectClass}>
          <option value="auto">Auto-detect payload</option>
          <option value="json">JSON</option>
          <option value="xml">XML</option>
          <option value="html">HTML</option>
          <option value="csv">CSV</option>
          <option value="text">Plain Text</option>
        </select>
        <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer px-2">
          <input type="checkbox" checked={compact} onChange={(e) => setCompact(e.target.checked)} />
          Compact / Minified view
        </label>
        <DevOutputActions output={displayOut} filename={`response.${formatted.detectedType}`} onReset={() => { setRaw(SAMPLE_API_RESP); setHint('auto'); setCompact(false); }} />
      </div>

      <DevStatGrid
        items={[
          { label: 'Detected Type', value: formatted.detectedType.toUpperCase() },
          { label: 'Payload Size', value: `${(formatted.stats.bytes / 1024).toFixed(2)} KB` },
          { label: 'Lines', value: formatted.stats.lines },
          { label: 'Summary', value: formatted.stats.summary },
        ]}
      />

      {!formatted.ok && formatted.error && <DevStatusBanner status={{ type: 'err', message: formatted.error }} />}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <textarea rows={14} value={raw} onChange={(e) => setRaw(e.target.value)} spellCheck={false} aria-label="Raw response payload" className={devTextareaClass} />
        <textarea rows={14} readOnly value={displayOut} aria-label="Formatted response output" className={devTextareaClass} />
      </div>
    </div>
  );
}

// 6. cURL Command Parser & Builder (Replacement #9)
const SAMPLE_CURL = `curl -X POST "https://api.example.com/v1/webhooks" \\\n  -H "Content-Type: application/json" \\\n  -H "X-Request-Id: req-9012" \\\n  --data-raw '{"event":"invoice.paid","amount":4900}'`;

export function CurlCommandConverterTool() {
  const [curlInput, setCurlInput] = useState(SAMPLE_CURL);
  const parsed = parseCurlCommand(curlInput);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-800 dark:text-slate-200">
          <Terminal className="w-4 h-4" />
          Parse cURL Command → Request Spec & JavaScript fetch()
        </span>
        <div className="flex gap-2">
          {parsed.ok && (
            <button
              type="button"
              onClick={() => setCurlInput(buildCurlCommand({ method: parsed.method, url: parsed.url, headers: parsed.headers, body: parsed.body }))}
              className={devBtnSecondary}
            >
              Reformat cURL
            </button>
          )}
          <DevOutputActions output={parsed.fetchSnippet} filename="request.js" mime="application/javascript" onReset={() => setCurlInput(SAMPLE_CURL)} />
        </div>
      </div>

      <DevStatusBanner
        status={
          parsed.ok
            ? { type: 'ok', message: `Parsed ${parsed.method} ${parsed.url} (${Object.keys(parsed.headers).length} header(s)).` }
            : { type: 'err', message: parsed.error || 'Could not parse cURL command.' }
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-500 dark:text-slate-400">cURL Command</label>
          <textarea rows={12} value={curlInput} onChange={(e) => setCurlInput(e.target.value)} spellCheck={false} className={devTextareaClass} />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-500 dark:text-slate-400">Generated fetch() Code</label>
          <textarea rows={12} readOnly value={parsed.fetchSnippet} className={devTextareaClass} />
        </div>
      </div>

      {parsed.ok && (
        <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-2 text-xs font-mono">
          <div><span className="text-slate-500">Method:</span> {parsed.method}</div>
          <div className="break-all"><span className="text-slate-500">URL:</span> {parsed.url}</div>
          <div><span className="text-slate-500">Headers:</span> {Object.keys(parsed.headers).length ? JSON.stringify(parsed.headers) : 'None'}</div>
          {parsed.body && <div className="break-all"><span className="text-slate-500">Body:</span> {parsed.body}</div>}
        </div>
      )}
    </div>
  );
}
