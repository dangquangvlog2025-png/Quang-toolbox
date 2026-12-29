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

// 1. Ping Test (TCP RTT)
interface PingResponse {
  hostname: string;
  ip: string;
  port: number;
  method: string;
  probes: Array<{ seq: number; open: boolean; rttMs: number; error?: string }>;
  stats: {
    sent: number;
    received: number;
    packetLossPct: number;
    minMs: number | null;
    avgMs: number | null;
    maxMs: number | null;
    jitterMs: number;
  };
}

export function PingTestTool() {
  const [host, setHost] = useState('cloudflare.com');
  const [port, setPort] = useState(443);
  const [count, setCount] = useState(4);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<PingResponse | null>(null);

  const run = async () => {
    setError('');
    setLoading(true);
    try {
      const data = await networkApiGet<PingResponse>('/ping', { host: host.trim(), port, count });
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ping test failed.');
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid sm:grid-cols-[1fr_120px_120px] gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Public Host or IP</label>
          <input value={host} onChange={(e) => setHost(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && run()} className={netInputClass} />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">TCP Port</label>
          <input type="number" min={1} max={65535} value={port} onChange={(e) => setPort(Number(e.target.value))} className={netInputClass} />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Probes</label>
          <select value={count} onChange={(e) => setCount(Number(e.target.value))} className={netInputClass}>
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </div>
      </div>

      <NetNotice>Uses real server-side TCP handshake round-trip timing (safe alternative where raw ICMP sockets are restricted).</NetNotice>
      <NetActions loading={loading} onRun={run} runLabel="Run Ping Test" copyText={result ? JSON.stringify(result, null, 2) : undefined} onClear={() => { setResult(null); setError(''); }} />
      <NetError message={error} />

      {result && (
        <div className="space-y-4">
          <NetStatGrid
            stats={[
              { label: 'Average RTT', value: result.stats.avgMs !== null ? `${result.stats.avgMs} ms` : '—' },
              { label: 'Min / Max', value: result.stats.minMs !== null ? `${result.stats.minMs} / ${result.stats.maxMs}` : '—' },
              { label: 'Jitter', value: `${result.stats.jitterMs} ms` },
              { label: 'Loss', value: `${result.stats.packetLossPct}%` },
            ]}
          />
          <NetKvTable
            rows={[
              { label: 'Target Host', value: `${result.hostname} (${result.ip}:${result.port})`, mono: true },
              ...result.probes.map((p) => ({
                label: `Probe #${p.seq}`,
                value: p.open ? `Connected in ${p.rttMs} ms` : `Failed (${p.error || 'Closed/Timeout'})`,
                mono: true,
              })),
            ]}
          />
        </div>
      )}
    </div>
  );
}

// 2. Traceroute (Honest stage timing)
interface TimingResponse {
  url: string;
  hostname: string;
  ip: string;
  port: number;
  status: number;
  statusText: string;
  dnsMs: number;
  tcpMs: number | null;
  ttfbMs: number;
  totalMs: number;
  bytes: number;
  rawIcmpNote: string;
}

export function TracerouteTool() {
  const [url, setUrl] = useState('https://example.com');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<TimingResponse | null>(null);

  const run = async () => {
    setError('');
    setLoading(true);
    try {
      const data = await networkApiGet<TimingResponse>('/timing', { url: url.trim() });
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Route timing failed.');
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Target URL</label>
        <input value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && run()} placeholder="https://example.com" className={netInputClass} />
      </div>
      <NetNotice>
        Hosted container environments restrict raw ICMP packets required for hop-by-hop traceroute. This tool measures verified DNS resolution, TCP handshake, Time to First Byte (TTFB), and total transfer timing stages without fabricating fake hops.
      </NetNotice>
      <NetActions loading={loading} onRun={run} runLabel="Trace Timing Stages" onClear={() => { setResult(null); setError(''); }} />
      <NetError message={error} />

      {result && (
        <div className="space-y-4">
          <NetStatGrid
            stats={[
              { label: 'DNS Lookup', value: `${result.dnsMs} ms` },
              { label: 'TCP Connect', value: result.tcpMs !== null ? `${result.tcpMs} ms` : '—' },
              { label: 'TTFB', value: `${result.ttfbMs} ms` },
              { label: 'Total Time', value: `${result.totalMs} ms` },
            ]}
          />
          <NetKvTable
            rows={[
              { label: 'URL', value: result.url, mono: true },
              { label: 'Resolved Endpoint', value: `${result.ip}:${result.port}`, mono: true },
              { label: 'HTTP Response', value: `${result.status} ${result.statusText}`, mono: true },
              { label: 'Sampled Bytes', value: `${result.bytes.toLocaleString()} B`, mono: true },
            ]}
          />
        </div>
      )}
    </div>
  );
}

// 3. DNS Speed Test
interface DnsSpeedResponse {
  host: string;
  results: Array<{ resolver: string; ip: string; latencyMs: number | null; ok: boolean; error?: string }>;
}

export function DnsSpeedTestTool() {
  const [host, setHost] = useState('example.com');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<DnsSpeedResponse | null>(null);

  const run = async () => {
    setError('');
    setLoading(true);
    try {
      const data = await networkApiGet<DnsSpeedResponse>('/dns-speed', { host: host.trim() });
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'DNS speed benchmark failed.');
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  const maxLatency = result ? Math.max(10, ...result.results.map((r) => r.latencyMs ?? 0)) : 100;

  return (
    <div className="space-y-5">
      <div>
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Domain to Benchmark</label>
        <input value={host} onChange={(e) => setHost(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && run()} className={netInputClass} />
      </div>
      <NetActions loading={loading} onRun={run} runLabel="Benchmark Resolvers" onClear={() => { setResult(null); setError(''); }} />
      <NetError message={error} />

      {result && (
        <div className="space-y-3">
          {result.results.map((r, idx) => (
            <div key={r.resolver} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 space-y-2">
              <div className="flex items-center justify-between gap-2 text-sm">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-slate-400">#{idx + 1}</span>
                  <span className="font-semibold text-slate-900 dark:text-white">{r.resolver}</span>
                  <span className="font-mono text-xs text-slate-500">{r.ip}</span>
                </div>
                <span className="font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                  {r.ok && r.latencyMs !== null ? `${r.latencyMs} ms` : r.error || 'Error'}
                </span>
              </div>
              {r.ok && r.latencyMs !== null && (
                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${idx === 0 ? 'bg-emerald-500' : 'bg-blue-500'}`}
                    style={{ width: `${Math.max(6, Math.round((r.latencyMs / maxLatency) * 100))}%` }}
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// 4. Port Checker
interface PortCheckResponse {
  hostname: string;
  ip: string;
  port: number;
  open: boolean;
  rttMs: number;
  error?: string;
}

export function PortCheckerTool() {
  const [host, setHost] = useState('example.com');
  const [port, setPort] = useState(443);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<PortCheckResponse | null>(null);

  const run = async () => {
    setError('');
    setLoading(true);
    try {
      const data = await networkApiGet<PortCheckResponse>('/port-check', { host: host.trim(), port });
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Port check failed.');
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid sm:grid-cols-[1fr_140px] gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Public Host or IP</label>
          <input value={host} onChange={(e) => setHost(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && run()} className={netInputClass} />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Port (1–65535)</label>
          <input type="number" min={1} max={65535} value={port} onChange={(e) => setPort(Number(e.target.value))} className={netInputClass} />
        </div>
      </div>

      <NetActions loading={loading} onRun={run} runLabel="Check Port" onClear={() => { setResult(null); setError(''); }} />
      <NetError message={error} />

      {result && (
        <NetKvTable
          rows={[
            { label: 'Target', value: `${result.hostname} (${result.ip})`, mono: true },
            { label: 'Port', value: String(result.port), mono: true },
            {
              label: 'Status',
              value: (
                <span className={result.open ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-rose-600 dark:text-rose-400 font-semibold'}>
                  {result.open ? 'OPEN' : 'CLOSED / FILTERED'}
                </span>
              ),
            },
            { label: 'Latency', value: `${result.rttMs} ms`, mono: true },
            ...(result.error ? [{ label: 'Detail', value: result.error }] : []),
          ]}
        />
      )}
    </div>
  );
}

// 5. Open Port Scanner (strictly authorized, capped at 15 ports)
const COMMON_PORTS: Array<{ port: number; service: string }> = [
  { port: 21, service: 'FTP' },
  { port: 22, service: 'SSH' },
  { port: 25, service: 'SMTP' },
  { port: 53, service: 'DNS' },
  { port: 80, service: 'HTTP' },
  { port: 110, service: 'POP3' },
  { port: 143, service: 'IMAP' },
  { port: 443, service: 'HTTPS' },
  { port: 465, service: 'SMTPS' },
  { port: 587, service: 'Submission' },
  { port: 993, service: 'IMAPS' },
  { port: 3306, service: 'MySQL' },
  { port: 5432, service: 'PostgreSQL' },
  { port: 6379, service: 'Redis' },
  { port: 8080, service: 'HTTP Alt' },
];

interface PortScanResponse {
  hostname: string;
  ip: string;
  maxPorts: number;
  results: Array<{ port: number; open: boolean; rttMs: number; error?: string }>;
}

export function OpenPortScannerTool() {
  const [host, setHost] = useState('example.com');
  const [selectedPorts, setSelectedPorts] = useState<number[]>([22, 80, 443, 8080]);
  const [authorized, setAuthorized] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<PortScanResponse | null>(null);

  const togglePort = (p: number) => {
    setSelectedPorts((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));
  };

  const run = async () => {
    setError('');
    setLoading(true);
    try {
      const data = await networkApiPost<PortScanResponse>('/port-scan', {
        host: host.trim(),
        ports: selectedPorts,
        authorized,
      });
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Port scan failed.');
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Target Public Host or IP</label>
        <input value={host} onChange={(e) => setHost(e.target.value)} className={netInputClass} />
      </div>

      <div>
        <div className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">Common Ports (up to 15)</div>
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
          {COMMON_PORTS.map((item) => {
            const active = selectedPorts.includes(item.port);
            return (
              <button
                key={item.port}
                type="button"
                onClick={() => togglePort(item.port)}
                className={`px-2.5 py-2 rounded-lg border text-xs font-mono transition-colors cursor-pointer ${
                  active
                    ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-900'
                }`}
              >
                {item.port} <span className="font-sans opacity-70">{item.service}</span>
              </button>
            );
          })}
        </div>
      </div>

      <label className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
        <input
          type="checkbox"
          checked={authorized}
          onChange={(e) => setAuthorized(e.target.checked)}
          className="mt-0.5 rounded border-slate-300"
        />
        <span>I confirm I own or have explicit permission to probe this public host.</span>
      </label>

      <NetActions loading={loading} onRun={run} runLabel="Scan Selected Ports" disabled={!authorized || selectedPorts.length === 0} onClear={() => { setResult(null); setError(''); }} />
      <NetError message={error} />

      {result && (
        <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 dark:bg-slate-900 text-xs uppercase text-slate-500 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-4 py-3 font-semibold">Port</th>
                <th className="px-4 py-3 font-semibold">Service</th>
                <th className="px-4 py-3 font-semibold">State</th>
                <th className="px-4 py-3 font-semibold">Latency</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-950">
              {result.results.map((r) => (
                <tr key={r.port}>
                  <td className="px-4 py-2.5 font-mono tabular-nums">{r.port}</td>
                  <td className="px-4 py-2.5 text-slate-600 dark:text-slate-400">{COMMON_PORTS.find((c) => c.port === r.port)?.service || 'TCP'}</td>
                  <td className={`px-4 py-2.5 font-medium ${r.open ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500'}`}>
                    {r.open ? 'OPEN' : 'Closed / Filtered'}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-xs tabular-nums">{r.rttMs} ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// 6. Network Speed Test
export function NetworkSpeedTestTool() {
  const [phase, setPhase] = useState<'idle' | 'ping' | 'download' | 'upload' | 'done'>('idle');
  const [error, setError] = useState('');
  const [metrics, setMetrics] = useState<{
    pingMs: number | null;
    jitterMs: number | null;
    downMbps: number | null;
    upMbps: number | null;
  }>({ pingMs: null, jitterMs: null, downMbps: null, upMbps: null });

  const run = async () => {
    setError('');
    setMetrics({ pingMs: null, jitterMs: null, downMbps: null, upMbps: null });
    try {
      setPhase('ping');
      const rtts: number[] = [];
      for (let i = 0; i < 4; i++) {
        const t0 = performance.now();
        const r = await fetch(`/api/network/speed-ping?i=${i}&t=${Date.now()}`, { cache: 'no-store' });
        if (!r.ok) throw new Error('Ping endpoint unavailable.');
        await r.json();
        rtts.push(performance.now() - t0);
      }
      const pingMs = Math.round((rtts.reduce((a, b) => a + b, 0) / rtts.length) * 10) / 10;
      const jitterMs = Math.round((rtts.slice(1).reduce((s, v, i) => s + Math.abs(v - rtts[i]), 0) / Math.max(1, rtts.length - 1)) * 10) / 10;
      setMetrics((m) => ({ ...m, pingMs, jitterMs }));

      setPhase('download');
      const downBytes = 2 * 1024 * 1024;
      const td0 = performance.now();
      const dlResp = await fetch(`/api/network/speed-download?bytes=${downBytes}&t=${Date.now()}`, { cache: 'no-store' });
      if (!dlResp.ok) throw new Error('Download test failed.');
      const buf = await dlResp.arrayBuffer();
      const tdSec = Math.max(0.01, (performance.now() - td0) / 1000);
      const downMbps = Math.round(((buf.byteLength * 8) / tdSec / 1_000_000) * 100) / 100;
      setMetrics((m) => ({ ...m, downMbps }));

      setPhase('upload');
      const payload = new Uint8Array(1024 * 1024);
      const tu0 = performance.now();
      const upResp = await fetch('/api/network/speed-upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream' },
        body: payload,
      });
      if (!upResp.ok) throw new Error('Upload test failed.');
      await upResp.json();
      const tuSec = Math.max(0.01, (performance.now() - tu0) / 1000);
      const upMbps = Math.round(((payload.byteLength * 8) / tuSec / 1_000_000) * 100) / 100;
      setMetrics((m) => ({ ...m, upMbps }));

      setPhase('done');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Speed test failed.');
      setPhase('idle');
    }
  };

  const loading = phase === 'ping' || phase === 'download' || phase === 'upload';

  return (
    <div className="space-y-5">
      <NetNotice>Measures throughput between your browser and this app server (2 MB download, 1 MB upload). Results reflect your path to this host.</NetNotice>
      <NetActions
        loading={loading}
        onRun={run}
        runLabel={
          phase === 'ping'
            ? 'Measuring Ping...'
            : phase === 'download'
              ? 'Testing Download...'
              : phase === 'upload'
                ? 'Testing Upload...'
                : 'Start Speed Test'
        }
        onClear={() => {
          setMetrics({ pingMs: null, jitterMs: null, downMbps: null, upMbps: null });
          setPhase('idle');
          setError('');
        }}
      />
      <NetError message={error} />

      <NetStatGrid
        stats={[
          { label: 'Download', value: metrics.downMbps !== null ? `${metrics.downMbps} Mbps` : '—' },
          { label: 'Upload', value: metrics.upMbps !== null ? `${metrics.upMbps} Mbps` : '—' },
          { label: 'Ping', value: metrics.pingMs !== null ? `${metrics.pingMs} ms` : '—' },
          { label: 'Jitter', value: metrics.jitterMs !== null ? `${metrics.jitterMs} ms` : '—' },
        ]}
      />
    </div>
  );
}

// 7. IPv6 Compatibility Test
export function Ipv6CompatibilityTool() {
  const [domain, setDomain] = useState('google.com');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ domain: string; a: string[]; aaaa: string[]; ipv6Ready: boolean } | null>(null);

  const run = async () => {
    setError('');
    setLoading(true);
    try {
      const [resA, resAAAA] = await Promise.all([
        networkApiGet<{ records: string[] }>('/dns', { host: domain.trim(), type: 'A' }),
        networkApiGet<{ records: string[] }>('/dns', { host: domain.trim(), type: 'AAAA' }),
      ]);
      const a = resA.records.map(String);
      const aaaa = resAAAA.records.map(String);
      setResult({ domain: domain.trim(), a, aaaa, ipv6Ready: aaaa.length > 0 });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'IPv6 compatibility check failed.');
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Domain</label>
        <input value={domain} onChange={(e) => setDomain(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && run()} className={netInputClass} />
      </div>
      <NetActions loading={loading} onRun={run} runLabel="Test IPv6 Support" onClear={() => { setResult(null); setError(''); }} />
      <NetError message={error} />

      {result && (
        <NetKvTable
          rows={[
            { label: 'Domain', value: result.domain, mono: true },
            {
              label: 'IPv6 DNS (AAAA)',
              value: (
                <span className={result.ipv6Ready ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-amber-600 dark:text-amber-400 font-semibold'}>
                  {result.ipv6Ready ? 'Supported (Dual-Stack / IPv6)' : 'No AAAA Record Published'}
                </span>
              ),
            },
            { label: 'IPv4 Records (A)', value: result.a.length ? result.a.join(', ') : 'None', mono: true },
            { label: 'IPv6 Records (AAAA)', value: result.aaaa.length ? result.aaaa.join(', ') : 'None', mono: true },
          ]}
        />
      )}
    </div>
  );
}

// 8. Website Uptime Checker
interface HttpProbeResponse {
  url: string;
  ip: string;
  status: number;
  statusText: string;
  ok: boolean;
  latencyMs: number;
  headers: Record<string, string>;
}

export function WebsiteUptimeTool() {
  const [url, setUrl] = useState('https://example.com');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<HttpProbeResponse | null>(null);

  const run = async () => {
    setError('');
    setLoading(true);
    try {
      const data = await networkApiGet<HttpProbeResponse>('/http-probe', { url: url.trim() });
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Uptime check failed.');
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Website URL</label>
        <input value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && run()} placeholder="https://example.com" className={netInputClass} />
      </div>
      <NetActions loading={loading} onRun={run} runLabel="Check Availability" onClear={() => { setResult(null); setError(''); }} />
      <NetError message={error} />

      {result && (
        <div className="space-y-4">
          <NetStatGrid
            stats={[
              { label: 'State', value: result.ok ? 'UP' : result.status < 500 ? 'REACHABLE' : 'DOWN' },
              { label: 'HTTP Status', value: result.status },
              { label: 'Response Time', value: `${result.latencyMs} ms` },
              { label: 'Resolved IP', value: result.ip },
            ]}
          />
          <NetKvTable
            rows={[
              { label: 'URL', value: result.url, mono: true },
              { label: 'Status Text', value: `${result.status} ${result.statusText}` },
              { label: 'Server Header', value: result.headers.server || 'Not disclosed', mono: true },
            ]}
          />
        </div>
      )}
    </div>
  );
}

// 9. Website Response Time
export function WebsiteResponseTimeTool() {
  const [url, setUrl] = useState('https://example.com');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [samples, setSamples] = useState<TimingResponse[]>([]);

  const run = async () => {
    setError('');
    setLoading(true);
    setSamples([]);
    try {
      const collected: TimingResponse[] = [];
      for (let i = 0; i < 3; i++) {
        const data = await networkApiGet<TimingResponse>('/timing', { url: url.trim() });
        collected.push(data);
      }
      setSamples(collected);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Response time check failed.');
    } finally {
      setLoading(false);
    }
  };

  const avgTotal = samples.length
    ? Math.round((samples.reduce((a, b) => a + b.totalMs, 0) / samples.length) * 100) / 100
    : null;
  const avgTtfb = samples.length
    ? Math.round((samples.reduce((a, b) => a + b.ttfbMs, 0) / samples.length) * 100) / 100
    : null;

  return (
    <div className="space-y-5">
      <div>
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Website URL (runs 3 samples)</label>
        <input value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && run()} placeholder="https://example.com" className={netInputClass} />
      </div>
      <NetActions loading={loading} onRun={run} runLabel="Measure Response Time" onClear={() => { setSamples([]); setError(''); }} />
      <NetError message={error} />

      {samples.length > 0 && (
        <div className="space-y-4">
          <NetStatGrid
            stats={[
              { label: 'Avg TTFB', value: `${avgTtfb} ms` },
              { label: 'Avg Total', value: `${avgTotal} ms` },
              { label: 'Last DNS', value: `${samples[samples.length - 1].dnsMs} ms` },
              { label: 'Status', value: samples[samples.length - 1].status },
            ]}
          />
          <NetKvTable
            rows={samples.map((s, idx) => ({
              label: `Sample #${idx + 1}`,
              value: `DNS ${s.dnsMs}ms · TCP ${s.tcpMs ?? '—'}ms · TTFB ${s.ttfbMs}ms · Total ${s.totalMs}ms`,
              mono: true,
            }))}
          />
        </div>
      )}
    </div>
  );
}
