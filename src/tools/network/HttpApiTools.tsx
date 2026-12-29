import { useState } from 'react';
import {
  NetActions,
  NetError,
  NetKvTable,
  NetNotice,
  NetStatGrid,
  netInputClass,
  networkApiGet,
  networkApiPost,
} from '../../components/network/NetworkPrimitives';

const HTTP_METHODS = ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'] as const;

function parseHeaderLines(raw: string): Record<string, string> {
  const out: Record<string, string> = {};
  raw.split('\n').forEach((line) => {
    const idx = line.indexOf(':');
    if (idx <= 0) return;
    const k = line.slice(0, idx).trim();
    const v = line.slice(idx + 1).trim();
    if (k) out[k] = v;
  });
  return out;
}

// 1. HTTP Status Checker
export function HttpStatusCheckerTool() {
  const [url, setUrl] = useState('https://example.com');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ url: string; ip: string; status: number; statusText: string; ok: boolean; latencyMs: number; headers: Record<string, string> } | null>(null);

  const run = async () => {
    setError('');
    setLoading(true);
    try {
      const data = await networkApiGet<{ url: string; ip: string; status: number; statusText: string; ok: boolean; latencyMs: number; headers: Record<string, string> }>('/http-probe', { url: url.trim() });
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Status check failed.');
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">URL</label>
        <input value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && run()} className={netInputClass} />
      </div>
      <NetActions loading={loading} onRun={run} runLabel="Check HTTP Status" onClear={() => { setResult(null); setError(''); }} />
      <NetError message={error} />

      {result && (
        <div className="space-y-4">
          <NetStatGrid
            stats={[
              { label: 'Status Code', value: result.status },
              { label: 'Category', value: `${Math.floor(result.status / 100)}xx` },
              { label: 'Latency', value: `${result.latencyMs} ms` },
              { label: 'IP', value: result.ip },
            ]}
          />
          <NetKvTable
            rows={[
              { label: 'URL', value: result.url, mono: true },
              { label: 'Status Line', value: `${result.status} ${result.statusText}`, mono: true },
              { label: 'Content-Type', value: result.headers['content-type'] || '—', mono: true },
              { label: 'Location', value: result.headers.location || 'None', mono: true },
            ]}
          />
        </div>
      )}
    </div>
  );
}

// 2. HTTP Request Tester (server proxy with SSRF protection)
interface HttpRequestResponse {
  url: string;
  method: string;
  status: number;
  statusText: string;
  latencyMs: number;
  headers: Record<string, string>;
  body: string;
  bytes: number;
  truncated: boolean;
}

export function HttpRequestTesterTool() {
  const [url, setUrl] = useState('https://httpbin.org/get');
  const [method, setMethod] = useState<string>('GET');
  const [headersRaw, setHeadersRaw] = useState('Accept: application/json');
  const [body, setBody] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<HttpRequestResponse | null>(null);

  const run = async () => {
    setError('');
    setLoading(true);
    try {
      const data = await networkApiPost<HttpRequestResponse>('/http-request', {
        url: url.trim(),
        method,
        headers: parseHeaderLines(headersRaw),
        body: body || undefined,
      });
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Request failed.');
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid sm:grid-cols-[140px_1fr] gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Method</label>
          <select value={method} onChange={(e) => setMethod(e.target.value)} className={netInputClass}>
            {HTTP_METHODS.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Public URL</label>
          <input value={url} onChange={(e) => setUrl(e.target.value)} className={netInputClass} />
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Headers (Key: Value per line)</label>
          <textarea rows={4} value={headersRaw} onChange={(e) => setHeadersRaw(e.target.value)} className={`${netInputClass} font-mono text-xs`} />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Body (POST/PUT/PATCH)</label>
          <textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} placeholder='{"hello":"world"}' className={`${netInputClass} font-mono text-xs`} />
        </div>
      </div>

      <NetActions loading={loading} onRun={run} runLabel="Send Request" copyText={result ? result.body : undefined} onClear={() => { setResult(null); setError(''); }} />
      <NetError message={error} />

      {result && (
        <div className="space-y-4">
          <NetStatGrid
            stats={[
              { label: 'Status', value: `${result.status}` },
              { label: 'Latency', value: `${result.latencyMs} ms` },
              { label: 'Size', value: `${result.bytes.toLocaleString()} B` },
              { label: 'Headers', value: Object.keys(result.headers).length },
            ]}
          />
          {result.truncated && <NetNotice>Response body exceeded 512 KB and was truncated safely.</NetNotice>}
          <pre className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 font-mono text-xs overflow-x-auto max-h-96 text-slate-900 dark:text-slate-100">
            {result.body || '(Empty response body)'}
          </pre>
          <NetKvTable rows={Object.entries(result.headers).map(([k, v]) => ({ label: k, value: v, mono: true }))} />
        </div>
      )}
    </div>
  );
}

// 3. REST API Tester (client-side browser fetch)
export function RestApiTesterTool() {
  const [url, setUrl] = useState('https://api.github.com/zen');
  const [method, setMethod] = useState<string>('GET');
  const [headersRaw, setHeadersRaw] = useState('Accept: application/json');
  const [body, setBody] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ status: number; statusText: string; latencyMs: number; headers: Record<string, string>; body: string } | null>(null);

  const run = async () => {
    setError('');
    setLoading(true);
    setResult(null);
    try {
      const parsed = new URL(url.trim());
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        throw new Error('Only http:// and https:// URLs are supported.');
      }
      const headers = parseHeaderLines(headersRaw);
      const sendBody = body.trim() && method !== 'GET' && method !== 'HEAD' ? body : undefined;
      const hasJsonHeader = Object.entries(headers).some(
        ([k, v]) => k.toLowerCase() === 'content-type' && v.toLowerCase().includes('application/json')
      );
      if (sendBody && hasJsonHeader) {
        try {
          JSON.parse(sendBody);
        } catch {
          throw new Error('Request body is not valid JSON.');
        }
      }
      const t0 = performance.now();
      const resp = await fetch(parsed.toString(), {
        method,
        headers,
        body: sendBody,
        signal: AbortSignal.timeout(10_000),
      });
      const latencyMs = Math.round((performance.now() - t0) * 100) / 100;
      const text = await resp.text();
      let formatted = text;
      try {
        formatted = JSON.stringify(JSON.parse(text), null, 2);
      } catch {
        // leave plain text as-is
      }
      const resHeaders: Record<string, string> = {};
      resp.headers.forEach((v, k) => {
        resHeaders[k] = v;
      });
      setResult({ status: resp.status, statusText: resp.statusText, latencyMs, headers: resHeaders, body: formatted.slice(0, 200_000) });
    } catch (e) {
      setError(
        e instanceof Error
          ? `${e.message} (If this endpoint blocks browser CORS, try the HTTP Request Tester tool.)`
          : 'API request failed.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <NetNotice>Runs directly from your browser via fetch. APIs without CORS headers must be tested using the server-backed HTTP Request Tester.</NetNotice>
      <div className="grid sm:grid-cols-[140px_1fr] gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Method</label>
          <select value={method} onChange={(e) => setMethod(e.target.value)} className={netInputClass}>
            {HTTP_METHODS.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Endpoint URL</label>
          <input value={url} onChange={(e) => setUrl(e.target.value)} className={netInputClass} />
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Headers (Key: Value per line)</label>
          <textarea rows={4} value={headersRaw} onChange={(e) => setHeadersRaw(e.target.value)} className={`${netInputClass} font-mono text-xs`} />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">JSON Body</label>
          <textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} placeholder='{"key":"value"}' className={`${netInputClass} font-mono text-xs`} />
        </div>
      </div>

      <NetActions loading={loading} onRun={run} runLabel="Call REST API" copyText={result ? result.body : undefined} onClear={() => { setResult(null); setError(''); }} />
      <NetError message={error} />

      {result && (
        <div className="space-y-4">
          <NetStatGrid
            stats={[
              { label: 'Status', value: result.status },
              { label: 'Latency', value: `${result.latencyMs} ms` },
              { label: 'Length', value: `${result.body.length.toLocaleString()} chars` },
              { label: 'Visible Headers', value: Object.keys(result.headers).length },
            ]}
          />
          <pre className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 font-mono text-xs overflow-x-auto max-h-96 text-slate-900 dark:text-slate-100">
            {result.body || '(Empty response)'}
          </pre>
        </div>
      )}
    </div>
  );
}

// 4. Redirect Checker (SSRF-guarded hop-by-hop)
interface RedirectsResponse {
  finalUrl: string;
  hops: Array<{ step: number; url: string; status: number; statusText: string; location: string | null; latencyMs: number }>;
}

export function RedirectCheckerTool() {
  const [url, setUrl] = useState('http://github.com');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<RedirectsResponse | null>(null);

  const run = async () => {
    setError('');
    setLoading(true);
    try {
      const data = await networkApiGet<RedirectsResponse>('/redirects', { url: url.trim() });
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Redirect check failed.');
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Starting URL</label>
        <input value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && run()} placeholder="http://example.com" className={netInputClass} />
      </div>
      <NetActions loading={loading} onRun={run} runLabel="Trace Redirect Chain" copyText={result ? JSON.stringify(result, null, 2) : undefined} onClear={() => { setResult(null); setError(''); }} />
      <NetError message={error} />

      {result && (
        <div className="space-y-3">
          <div className="text-xs text-slate-500">
            {result.hops.length} hop{result.hops.length === 1 ? '' : 's'} traced · Final URL: <span className="font-mono break-all text-slate-900 dark:text-white">{result.finalUrl}</span>
          </div>
          <div className="space-y-2.5">
            {result.hops.map((h) => (
              <div key={h.step} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Hop #{h.step}</span>
                  <span className="font-mono tabular-nums text-slate-500">
                    HTTP {h.status} {h.statusText} · {h.latencyMs} ms
                  </span>
                </div>
                <div className="font-mono text-xs sm:text-sm text-slate-900 dark:text-slate-100 break-all">{h.url}</div>
                {h.location && (
                  <div className="font-mono text-xs text-blue-600 dark:text-blue-400 break-all">→ {h.location}</div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
