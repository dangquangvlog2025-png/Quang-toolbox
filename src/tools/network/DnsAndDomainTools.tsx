import { useState } from 'react';
import {
  NetActions,
  NetError,
  NetKvTable,
  NetNotice,
  NetStatGrid,
  netInputClass,
  networkApiGet,
} from '../../components/network/NetworkPrimitives';

const DNS_TYPES = ['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SOA', 'SRV', 'CAA', 'PTR'] as const;

interface DnsResponse {
  host: string;
  type: string;
  durationMs: number;
  records: unknown[];
}

function formatDnsRecord(rec: unknown): string {
  if (typeof rec === 'string') return rec;
  if (Array.isArray(rec)) return rec.join('');
  if (rec && typeof rec === 'object') {
    const obj = rec as Record<string, unknown>;
    if ('exchange' in obj && 'priority' in obj) {
      return `Priority ${String(obj.priority)} → ${String(obj.exchange)}`;
    }
    return Object.entries(obj)
      .map(([k, v]) => `${k}: ${String(v)}`)
      .join(' · ');
  }
  return String(rec);
}

// 1. DNS Lookup
export function DnsLookupTool() {
  const [host, setHost] = useState('example.com');
  const [type, setType] = useState<string>('A');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<DnsResponse | null>(null);

  const run = async () => {
    setError('');
    setLoading(true);
    try {
      const data = await networkApiGet<DnsResponse>('/dns', { host: host.trim(), type });
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'DNS lookup failed.');
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  const formatted = result
    ? result.records.map((r) => formatDnsRecord(r))
    : [];

  return (
    <div className="space-y-5">
      <div className="grid sm:grid-cols-[1fr_140px] gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Domain or IP (for PTR)</label>
          <input
            value={host}
            onChange={(e) => setHost(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && run()}
            placeholder="example.com"
            className={netInputClass}
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Record Type</label>
          <select value={type} onChange={(e) => setType(e.target.value)} className={netInputClass}>
            {DNS_TYPES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>
      </div>

      <NetActions
        loading={loading}
        onRun={run}
        runLabel="Lookup DNS"
        copyText={result ? JSON.stringify(result, null, 2) : undefined}
        onClear={() => { setResult(null); setError(''); }}
      />
      <NetError message={error} />

      {result && (
        <div className="space-y-4">
          <NetStatGrid
            stats={[
              { label: 'Domain', value: result.host },
              { label: 'Record Type', value: result.type },
              { label: 'Records Found', value: formatted.length },
              { label: 'Query Time', value: `${result.durationMs} ms` },
            ]}
          />
          {formatted.length === 0 ? (
            <NetNotice>No {result.type} records were found for {result.host}.</NetNotice>
          ) : (
            <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800">
              {formatted.map((line, i) => (
                <div key={i} className="px-4 py-3 bg-white dark:bg-slate-950 font-mono text-xs sm:text-sm text-slate-900 dark:text-slate-100 break-all">
                  {line}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// 2. DNS Propagation Checker
interface PropagationResult {
  host: string;
  type: string;
  results: Array<{
    resolver: string;
    ip: string;
    status: string;
    latencyMs: number;
    answers: Array<{ value: string; ttl: number }>;
    error?: string;
  }>;
}

export function DnsPropagationTool() {
  const [host, setHost] = useState('example.com');
  const [type, setType] = useState('A');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<PropagationResult | null>(null);

  const run = async () => {
    setError('');
    setLoading(true);
    try {
      const data = await networkApiGet<PropagationResult>('/dns-propagation', { host: host.trim(), type });
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Propagation check failed.');
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid sm:grid-cols-[1fr_140px] gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Domain</label>
          <input
            value={host}
            onChange={(e) => setHost(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && run()}
            placeholder="example.com"
            className={netInputClass}
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Record Type</label>
          <select value={type} onChange={(e) => setType(e.target.value)} className={netInputClass}>
            {['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS'].map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>
      </div>

      <NetActions
        loading={loading}
        onRun={run}
        runLabel="Check Propagation"
        copyText={result ? JSON.stringify(result, null, 2) : undefined}
        onClear={() => { setResult(null); setError(''); }}
      />
      <NetError message={error} />

      {result && (
        <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 dark:bg-slate-900 text-xs uppercase text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-4 py-3 font-semibold">Resolver</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Latency</th>
                <th className="px-4 py-3 font-semibold">Answers</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-950">
              {result.results.map((r) => (
                <tr key={r.resolver}>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="font-medium text-slate-900 dark:text-white">{r.resolver}</div>
                    <div className="font-mono text-xs text-slate-500">{r.ip}</div>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span
                      className={`inline-block text-xs font-medium px-2 py-0.5 rounded-md ${
                        r.status === 'ok'
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                          : 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                      }`}
                    >
                      {r.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs tabular-nums whitespace-nowrap text-slate-700 dark:text-slate-300">
                    {r.latencyMs} ms
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-900 dark:text-slate-100 break-all">
                    {r.error ? r.error : r.answers.length ? r.answers.map((a) => `${a.value} (TTL ${a.ttl}s)`).join(', ') : 'No answer'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// 3. Reverse DNS Lookup
interface ReverseDnsResponse {
  ip: string;
  hostnames: string[];
  durationMs: number;
}

export function ReverseDnsTool() {
  const [ip, setIp] = useState('8.8.8.8');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ReverseDnsResponse | null>(null);

  const run = async () => {
    setError('');
    setLoading(true);
    try {
      const data = await networkApiGet<ReverseDnsResponse>('/reverse-dns', { ip: ip.trim() });
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Reverse DNS lookup failed.');
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Public IPv4 or IPv6 Address</label>
        <input
          value={ip}
          onChange={(e) => setIp(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && run()}
          placeholder="8.8.8.8"
          className={netInputClass}
        />
      </div>

      <NetActions
        loading={loading}
        onRun={run}
        runLabel="Lookup PTR"
        copyText={result ? result.hostnames.join('\n') || 'No PTR records' : undefined}
        onClear={() => { setResult(null); setError(''); }}
      />
      <NetError message={error} />

      {result && (
        <NetKvTable
          rows={[
            { label: 'IP Address', value: result.ip, mono: true },
            { label: 'Query Time', value: `${result.durationMs} ms`, mono: true },
            {
              label: 'Hostnames (PTR)',
              value: result.hostnames.length ? result.hostnames.join(', ') : 'No PTR records returned',
              mono: true,
            },
          ]}
        />
      )}
    </div>
  );
}

// 4. MX Lookup
export function MxLookupTool() {
  const [domain, setDomain] = useState('gmail.com');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [records, setRecords] = useState<Array<{ priority: number; exchange: string }> | null>(null);
  const [durationMs, setDurationMs] = useState(0);

  const run = async () => {
    setError('');
    setLoading(true);
    try {
      const data = await networkApiGet<DnsResponse>('/dns', { host: domain.trim(), type: 'MX' });
      const mx = (data.records as Array<{ priority: number; exchange: string }>).slice().sort((a, b) => a.priority - b.priority);
      setRecords(mx);
      setDurationMs(data.durationMs);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'MX lookup failed.');
      setRecords(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Domain</label>
        <input
          value={domain}
          onChange={(e) => setDomain(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && run()}
          placeholder="example.com"
          className={netInputClass}
        />
      </div>

      <NetActions
        loading={loading}
        onRun={run}
        runLabel="Lookup MX Records"
        copyText={records ? records.map((r) => `${r.priority} ${r.exchange}`).join('\n') : undefined}
        onClear={() => { setRecords(null); setError(''); }}
      />
      <NetError message={error} />

      {records && (
        records.length === 0 ? (
          <NetNotice>No MX mail exchanger records found for this domain.</NetNotice>
        ) : (
          <div className="space-y-3">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {records.length} record{records.length === 1 ? '' : 's'} sorted by lowest priority first ({durationMs} ms).
            </div>
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 dark:bg-slate-900 text-xs uppercase text-slate-500 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-4 py-3 font-semibold w-28">Priority</th>
                    <th className="px-4 py-3 font-semibold">Mail Server (Exchange)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-950">
                  {records.map((r, i) => (
                    <tr key={i}>
                      <td className="px-4 py-3 font-mono tabular-nums text-slate-900 dark:text-white">{r.priority}</td>
                      <td className="px-4 py-3 font-mono text-slate-900 dark:text-slate-100 break-all">{r.exchange}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}
    </div>
  );
}

// 5. SPF Lookup
export function SpfLookupTool() {
  const [domain, setDomain] = useState('google.com');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [records, setRecords] = useState<string[] | null>(null);

  const run = async () => {
    setError('');
    setLoading(true);
    try {
      const data = await networkApiGet<DnsResponse>('/dns', { host: domain.trim(), type: 'TXT' });
      const txts = data.records.map((r) => (Array.isArray(r) ? r.join('') : String(r)));
      setRecords(txts.filter((t) => t.toLowerCase().startsWith('v=spf1')));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'SPF lookup failed.');
      setRecords(null);
    } finally {
      setLoading(false);
    }
  };

  const mechanisms = records?.[0] ? records[0].split(/\s+/).filter(Boolean) : [];
  const allToken = mechanisms.find((m) => /^[+\-~?]?all$/i.test(m));

  return (
    <div className="space-y-5">
      <div>
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Domain</label>
        <input
          value={domain}
          onChange={(e) => setDomain(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && run()}
          placeholder="example.com"
          className={netInputClass}
        />
      </div>

      <NetActions
        loading={loading}
        onRun={run}
        runLabel="Check SPF Record"
        copyText={records?.join('\n') || undefined}
        onClear={() => { setRecords(null); setError(''); }}
      />
      <NetError message={error} />

      {records && (
        records.length === 0 ? (
          <NetNotice>No SPF record (v=spf1) found in TXT records for {domain}.</NetNotice>
        ) : (
          <div className="space-y-4">
            {records.length > 1 && (
              <NetNotice>Multiple v=spf1 TXT records detected. RFC 7208 recommends exactly one SPF record per domain.</NetNotice>
            )}
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 font-mono text-xs sm:text-sm break-all text-slate-900 dark:text-slate-100">
              {records[0]}
            </div>
            <NetKvTable
              rows={[
                { label: 'Policy Count', value: String(records.length), mono: true },
                { label: 'Mechanisms / Modifiers', value: String(Math.max(0, mechanisms.length - 1)), mono: true },
                { label: 'Default Qualifier (all)', value: allToken || 'Not specified', mono: true },
                {
                  label: 'Tokens',
                  value: mechanisms.join(' · '),
                  mono: true,
                },
              ]}
            />
          </div>
        )
      )}
    </div>
  );
}

// 6. DKIM Lookup
export function DkimLookupTool() {
  const [domain, setDomain] = useState('google.com');
  const [selector, setSelector] = useState('20230601');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [records, setRecords] = useState<string[] | null>(null);
  const [queriedHost, setQueriedHost] = useState('');

  const run = async () => {
    setError('');
    setLoading(true);
    const fqdn = `${selector.trim()}._domainkey.${domain.trim()}`;
    setQueriedHost(fqdn);
    try {
      const data = await networkApiGet<DnsResponse>('/dns', { host: fqdn, type: 'TXT' });
      const txts = data.records.map((r) => (Array.isArray(r) ? r.join('') : String(r)));
      setRecords(txts);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'DKIM lookup failed.');
      setRecords(null);
    } finally {
      setLoading(false);
    }
  };

  const parsedTags = records?.[0]
    ? records[0]
        .split(';')
        .map((p) => p.trim())
        .filter(Boolean)
        .map((pair) => {
          const idx = pair.indexOf('=');
          return idx > 0 ? { label: pair.slice(0, idx).trim(), value: pair.slice(idx + 1).trim(), mono: true } : null;
        })
        .filter((r): r is { label: string; value: string; mono: boolean } => Boolean(r))
    : [];

  return (
    <div className="space-y-5">
      <div className="grid sm:grid-cols-[180px_1fr] gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Selector</label>
          <input value={selector} onChange={(e) => setSelector(e.target.value)} placeholder="default" className={netInputClass} />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Domain</label>
          <input
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && run()}
            placeholder="example.com"
            className={netInputClass}
          />
        </div>
      </div>

      <NetActions
        loading={loading}
        onRun={run}
        runLabel="Lookup DKIM"
        copyText={records?.join('\n') || undefined}
        onClear={() => { setRecords(null); setError(''); }}
      />
      <NetError message={error} />

      {records && (
        records.length === 0 ? (
          <NetNotice>No DKIM TXT record found at {queriedHost}. Check the selector name with your email provider.</NetNotice>
        ) : (
          <div className="space-y-4">
            <div className="text-xs font-mono text-slate-500 break-all">{queriedHost}</div>
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 font-mono text-xs break-all text-slate-900 dark:text-slate-100">
              {records[0]}
            </div>
            {parsedTags.length > 0 && <NetKvTable rows={parsedTags} />}
          </div>
        )
      )}
    </div>
  );
}

// 7. DMARC Lookup
export function DmarcLookupTool() {
  const [domain, setDomain] = useState('google.com');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [records, setRecords] = useState<string[] | null>(null);

  const run = async () => {
    setError('');
    setLoading(true);
    try {
      const data = await networkApiGet<DnsResponse>('/dns', { host: `_dmarc.${domain.trim()}`, type: 'TXT' });
      const txts = data.records.map((r) => (Array.isArray(r) ? r.join('') : String(r)));
      setRecords(txts.filter((t) => t.toLowerCase().startsWith('v=dmarc1')));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'DMARC lookup failed.');
      setRecords(null);
    } finally {
      setLoading(false);
    }
  };

  const tagMap = new Map<string, string>();
  if (records?.[0]) {
    records[0].split(';').forEach((part) => {
      const [k, v] = part.split('=').map((s) => s.trim());
      if (k && v !== undefined) tagMap.set(k.toLowerCase(), v);
    });
  }

  return (
    <div className="space-y-5">
      <div>
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Domain</label>
        <input
          value={domain}
          onChange={(e) => setDomain(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && run()}
          placeholder="example.com"
          className={netInputClass}
        />
      </div>

      <NetActions
        loading={loading}
        onRun={run}
        runLabel="Check DMARC Policy"
        copyText={records?.join('\n') || undefined}
        onClear={() => { setRecords(null); setError(''); }}
      />
      <NetError message={error} />

      {records && (
        records.length === 0 ? (
          <NetNotice>No DMARC record found at _dmarc.{domain}.</NetNotice>
        ) : (
          <div className="space-y-4">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 font-mono text-xs sm:text-sm break-all text-slate-900 dark:text-slate-100">
              {records[0]}
            </div>
            <NetKvTable
              rows={[
                { label: 'Policy (p)', value: tagMap.get('p') || '—', mono: true },
                { label: 'Subdomain Policy (sp)', value: tagMap.get('sp') || 'Inherits p', mono: true },
                { label: 'Percent (pct)', value: tagMap.get('pct') ? `${tagMap.get('pct')}%` : '100%', mono: true },
                { label: 'Aggregate Reports (rua)', value: tagMap.get('rua') || 'None', mono: true },
                { label: 'Forensic Reports (ruf)', value: tagMap.get('ruf') || 'None', mono: true },
                { label: 'DKIM / SPF Alignment', value: `adkim=${tagMap.get('adkim') || 'r'}, aspf=${tagMap.get('aspf') || 'r'}`, mono: true },
              ]}
            />
          </div>
        )
      )}
    </div>
  );
}

// 8. WHOIS / RDAP Lookup
interface WhoisResponse {
  domain: string;
  handle: string;
  registrar: string;
  status: string[];
  registeredAt: string | null;
  updatedAt: string | null;
  expiresAt: string | null;
  nameservers: string[];
  source: string;
}

function fmtDate(val: string | null): string {
  if (!val) return 'Unavailable';
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? val : d.toISOString().slice(0, 10);
}

export function WhoisLookupTool() {
  const [domain, setDomain] = useState('example.com');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<WhoisResponse | null>(null);

  const run = async () => {
    setError('');
    setLoading(true);
    try {
      const data = await networkApiGet<WhoisResponse>('/whois', { domain: domain.trim() });
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'WHOIS/RDAP lookup failed.');
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Domain Name</label>
        <input
          value={domain}
          onChange={(e) => setDomain(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && run()}
          placeholder="example.com"
          className={netInputClass}
        />
      </div>

      <NetActions
        loading={loading}
        onRun={run}
        runLabel="Lookup WHOIS / RDAP"
        copyText={result ? JSON.stringify(result, null, 2) : undefined}
        onClear={() => { setResult(null); setError(''); }}
      />
      <NetError message={error} />

      {result && (
        <NetKvTable
          rows={[
            { label: 'Domain', value: result.domain, mono: true },
            { label: 'Registrar', value: result.registrar },
            { label: 'Registered', value: fmtDate(result.registeredAt), mono: true },
            { label: 'Last Updated', value: fmtDate(result.updatedAt), mono: true },
            { label: 'Expires', value: fmtDate(result.expiresAt), mono: true },
            { label: 'Handle', value: result.handle || '—', mono: true },
            { label: 'Nameservers', value: result.nameservers.length ? result.nameservers.join(', ') : '—', mono: true },
            { label: 'Domain Status', value: result.status.length ? result.status.join(', ') : '—' },
            { label: 'Data Source', value: result.source },
          ]}
        />
      )}
    </div>
  );
}

// 9. Domain Age Checker
export function DomainAgeCheckerTool() {
  const [domain, setDomain] = useState('wikipedia.org');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<WhoisResponse | null>(null);

  const run = async () => {
    setError('');
    setLoading(true);
    try {
      const data = await networkApiGet<WhoisResponse>('/whois', { domain: domain.trim() });
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Domain age check failed.');
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  let ageStats: Array<{ label: string; value: string | number }> = [];
  if (result?.registeredAt) {
    const regTime = Date.parse(result.registeredAt);
    const expTime = result.expiresAt ? Date.parse(result.expiresAt) : NaN;
    if (!Number.isNaN(regTime)) {
      const days = Math.max(0, Math.floor((Date.now() - regTime) / 86_400_000));
      const years = Math.floor(days / 365.25);
      const months = Math.floor((days % 365.25) / 30.44);
      const daysLeft = !Number.isNaN(expTime) ? Math.floor((expTime - Date.now()) / 86_400_000) : null;
      ageStats = [
        { label: 'Age', value: `${years}y ${months}m` },
        { label: 'Total Days', value: days.toLocaleString() },
        { label: 'Registered', value: fmtDate(result.registeredAt) },
        { label: 'Days Until Expiry', value: daysLeft !== null ? daysLeft.toLocaleString() : '—' },
      ];
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Domain Name</label>
        <input
          value={domain}
          onChange={(e) => setDomain(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && run()}
          placeholder="example.com"
          className={netInputClass}
        />
      </div>

      <NetActions
        loading={loading}
        onRun={run}
        runLabel="Check Domain Age"
        onClear={() => { setResult(null); setError(''); }}
      />
      <NetError message={error} />

      {result && ageStats.length > 0 && (
        <div className="space-y-4">
          <NetStatGrid stats={ageStats} />
          <NetKvTable
            rows={[
              { label: 'Domain', value: result.domain, mono: true },
              { label: 'Registrar', value: result.registrar },
              { label: 'Last Updated', value: fmtDate(result.updatedAt), mono: true },
              { label: 'Expiration Date', value: fmtDate(result.expiresAt), mono: true },
            ]}
          />
        </div>
      )}
      {result && ageStats.length === 0 && (
        <NetNotice>The registry for {result.domain} did not publish a registration timestamp via RDAP.</NetNotice>
      )}
    </div>
  );
}
