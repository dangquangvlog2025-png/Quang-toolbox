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

// 1. SSL Checker (real Node TLS handshake)
interface SslResponse {
  hostname: string;
  port: number;
  ip: string;
  authorized: boolean;
  authError: string | null;
  protocol: string;
  cipher: string;
  handshakeMs: number;
  subject: Record<string, string>;
  issuer: Record<string, string>;
  validFrom: string;
  validTo: string;
  daysRemaining: number | null;
  serialNumber: string;
  fingerprint256: string;
  sans: string[];
  chain: Array<{ subject: string; issuer: string; validTo: string }>;
}

export function SslCheckerTool() {
  const [host, setHost] = useState('example.com');
  const [port, setPort] = useState(443);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<SslResponse | null>(null);

  const run = async () => {
    setError('');
    setLoading(true);
    try {
      const data = await networkApiGet<SslResponse>('/ssl', { host: host.trim(), port });
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'SSL inspection failed.');
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid sm:grid-cols-[1fr_120px] gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Domain</label>
          <input value={host} onChange={(e) => setHost(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && run()} className={netInputClass} />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Port</label>
          <input type="number" min={1} max={65535} value={port} onChange={(e) => setPort(Number(e.target.value))} className={netInputClass} />
        </div>
      </div>

      <NetActions loading={loading} onRun={run} runLabel="Inspect SSL Certificate" copyText={result ? JSON.stringify(result, null, 2) : undefined} onClear={() => { setResult(null); setError(''); }} />
      <NetError message={error} />

      {result && (
        <div className="space-y-4">
          <NetStatGrid
            stats={[
              { label: 'Trust', value: result.authorized ? 'Valid' : 'Untrusted' },
              { label: 'Days Remaining', value: result.daysRemaining ?? '—' },
              { label: 'Protocol', value: result.protocol },
              { label: 'Handshake', value: `${result.handshakeMs} ms` },
            ]}
          />
          {!result.authorized && result.authError && (
            <NetNotice>Certificate verification warning: {result.authError}</NetNotice>
          )}
          <NetKvTable
            rows={[
              { label: 'Common Name (CN)', value: result.subject.CN || '—', mono: true },
              { label: 'Organization', value: result.subject.O || '—' },
              { label: 'Issuer', value: result.issuer.CN || result.issuer.O || '—' },
              { label: 'Valid From', value: result.validFrom, mono: true },
              { label: 'Valid To', value: result.validTo, mono: true },
              { label: 'Cipher Suite', value: result.cipher, mono: true },
              { label: 'Serial Number', value: result.serialNumber, mono: true },
              { label: 'SHA-256 Fingerprint', value: result.fingerprint256, mono: true },
              { label: 'SANs', value: result.sans.length ? result.sans.join(', ') : '—', mono: true },
            ]}
          />
          {result.chain.length > 0 && (
            <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-900 text-xs font-semibold uppercase text-slate-500 border-b border-slate-200 dark:border-slate-800">
                Certificate Chain ({result.chain.length})
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-950 text-xs sm:text-sm">
                {result.chain.map((c, idx) => (
                  <div key={idx} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                    <span className="font-medium text-slate-900 dark:text-white">
                      {idx === 0 ? 'Leaf' : idx === result.chain.length - 1 ? 'Root' : 'Intermediate'}: {c.subject}
                    </span>
                    <span className="font-mono text-xs text-slate-500">Issuer: {c.issuer}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// 2. SSL Certificate Decoder (client-side ASN.1 DER X.509 parser)
interface Asn1Node {
  tag: number;
  headerLen: number;
  length: number;
  valueStart: number;
  valueEnd: number;
  children?: Asn1Node[];
}

function parseAsn1(bytes: Uint8Array, offset: number, limit: number): Asn1Node {
  const tag = bytes[offset];
  let lenByte = bytes[offset + 1];
  let headerLen = 2;
  let length = 0;
  if (lenByte < 0x80) {
    length = lenByte;
  } else {
    const numOctets = lenByte & 0x7f;
    headerLen = 2 + numOctets;
    for (let i = 0; i < numOctets; i++) {
      length = (length << 8) | bytes[offset + 2 + i];
    }
  }
  const valueStart = offset + headerLen;
  const valueEnd = Math.min(limit, valueStart + length);
  const node: Asn1Node = { tag, headerLen, length, valueStart, valueEnd };
  if ((tag & 0x20) !== 0) {
    node.children = [];
    let cursor = valueStart;
    while (cursor < valueEnd) {
      const child = parseAsn1(bytes, cursor, valueEnd);
      node.children.push(child);
      if (child.valueEnd <= cursor) break;
      cursor = child.valueEnd;
    }
  }
  return node;
}

function decodeOid(bytes: Uint8Array, start: number, end: number): string {
  if (start >= end) return '';
  const first = bytes[start];
  const parts = [Math.floor(first / 40), first % 40];
  let val = 0;
  for (let i = start + 1; i < end; i++) {
    val = (val << 7) | (bytes[i] & 0x7f);
    if ((bytes[i] & 0x80) === 0) {
      parts.push(val);
      val = 0;
    }
  }
  return parts.join('.');
}

const OID_LABELS: Record<string, string> = {
  '2.5.4.3': 'CN',
  '2.5.4.6': 'C',
  '2.5.4.7': 'L',
  '2.5.4.8': 'ST',
  '2.5.4.10': 'O',
  '2.5.4.11': 'OU',
  '1.2.840.113549.1.1.1': 'RSA',
  '1.2.840.113549.1.1.11': 'SHA256withRSA',
  '1.2.840.113549.1.1.12': 'SHA384withRSA',
  '1.2.840.113549.1.1.13': 'SHA512withRSA',
  '1.2.840.10045.2.1': 'EC',
  '1.2.840.10045.4.3.2': 'ECDSAwithSHA256',
  '1.2.840.10045.4.3.3': 'ECDSAwithSHA384',
};

function decodeName(bytes: Uint8Array, node: Asn1Node): string {
  const parts: string[] = [];
  const td = new TextDecoder();
  for (const rdn of node.children || []) {
    for (const atv of rdn.children || []) {
      const oidNode = atv.children?.[0];
      const valNode = atv.children?.[1];
      if (!oidNode || !valNode) continue;
      const oid = decodeOid(bytes, oidNode.valueStart, oidNode.valueEnd);
      const label = OID_LABELS[oid] || oid;
      const val = td.decode(bytes.subarray(valNode.valueStart, valNode.valueEnd));
      parts.push(`${label}=${val}`);
    }
  }
  return parts.join(', ');
}

function decodeTime(bytes: Uint8Array, node: Asn1Node): string {
  const raw = new TextDecoder().decode(bytes.subarray(node.valueStart, node.valueEnd));
  if (node.tag === 0x17 && raw.length >= 13) {
    const yy = Number(raw.slice(0, 2));
    const yyyy = yy >= 50 ? 1900 + yy : 2000 + yy;
    return `${yyyy}-${raw.slice(2, 4)}-${raw.slice(4, 6)} ${raw.slice(6, 8)}:${raw.slice(8, 10)}:${raw.slice(10, 12)} UTC`;
  }
  if (node.tag === 0x18 && raw.length >= 15) {
    return `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)} ${raw.slice(8, 10)}:${raw.slice(10, 12)}:${raw.slice(12, 14)} UTC`;
  }
  return raw;
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join(':');
}

async function decodePemCert(pem: string) {
  if (!pem.trim()) {
    throw new Error('Paste a PEM certificate block or upload a .pem/.crt file.');
  }
  const match = pem.match(/-----BEGIN CERTIFICATE-----([\s\S]+?)-----END CERTIFICATE-----/);
  if (!match) throw new Error('Invalid format. Certificate must include -----BEGIN CERTIFICATE----- and -----END CERTIFICATE----- markers.');
  const b64 = match[1].replace(/\s+/g, '');
  if (!b64 || !/^[A-Za-z0-9+/=]+$/.test(b64)) {
    throw new Error('Certificate body contains invalid Base64 characters.');
  }
  let bin: string;
  try {
    bin = atob(b64);
  } catch {
    throw new Error('Unable to Base64-decode the certificate payload.');
  }
  if (bin.length < 16) throw new Error('Decoded certificate payload is too short to be a valid X.509 certificate.');
  const der = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) der[i] = bin.charCodeAt(i);

  const root = parseAsn1(der, 0, der.length);
  if (root.tag !== 0x30) throw new Error('Certificate root ASN.1 element is not a valid SEQUENCE.');
  const tbs = root.children?.[0];
  if (!tbs?.children || tbs.children.length < 6) throw new Error('Invalid X.509 TBSCertificate structure.');

  let idx = 0;
  let version = 'v1';
  if (tbs.children[0].tag === 0xa0) {
    const vNode = tbs.children[0].children?.[0];
    version = vNode ? `v${der[vNode.valueStart] + 1}` : 'v3';
    idx = 1;
  }
  const serialNode = tbs.children[idx];
  const sigAlgNode = tbs.children[idx + 1];
  const issuerNode = tbs.children[idx + 2];
  const validityNode = tbs.children[idx + 3];
  const subjectNode = tbs.children[idx + 4];
  const spkiNode = tbs.children[idx + 5];

  const sigOid = sigAlgNode?.children?.[0]
    ? decodeOid(der, sigAlgNode.children[0].valueStart, sigAlgNode.children[0].valueEnd)
    : '';
  const keyOid = spkiNode?.children?.[0]?.children?.[0]
    ? decodeOid(der, spkiNode.children[0].children[0].valueStart, spkiNode.children[0].children[0].valueEnd)
    : '';

  const digest = await crypto.subtle.digest('SHA-256', der);
  const fingerprint = toHex(new Uint8Array(digest));

  return {
    version,
    serialNumber: serialNode ? toHex(der.subarray(serialNode.valueStart, serialNode.valueEnd)) : '—',
    signatureAlgorithm: OID_LABELS[sigOid] || sigOid || 'Unknown',
    publicKeyAlgorithm: OID_LABELS[keyOid] || keyOid || 'Unknown',
    issuer: issuerNode ? decodeName(der, issuerNode) : '—',
    subject: subjectNode ? decodeName(der, subjectNode) : '—',
    notBefore: validityNode?.children?.[0] ? decodeTime(der, validityNode.children[0]) : '—',
    notAfter: validityNode?.children?.[1] ? decodeTime(der, validityNode.children[1]) : '—',
    sha256Fingerprint: fingerprint,
    derBytes: der.length,
  };
}

export function SslCertDecoderTool() {
  const [pem, setPem] = useState('');
  const [error, setError] = useState('');
  const [decoded, setDecoded] = useState<Awaited<ReturnType<typeof decodePemCert>> | null>(null);

  const run = async (source?: string) => {
    setError('');
    try {
      const info = await decodePemCert(source ?? pem);
      setDecoded(info);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to decode certificate.');
      setDecoded(null);
    }
  };

  const handleFileUpload = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 512 * 1024) {
      setError('Certificate file must be smaller than 512 KB.');
      return;
    }
    const text = await file.text();
    setPem(text);
    await run(text);
  };

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
            PEM X.509 Certificate (decoded locally in your browser)
          </label>
          <label className="px-2.5 py-1 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
            Upload .pem / .crt
            <input
              type="file"
              accept=".pem,.crt,.cer,.txt"
              className="sr-only"
              onChange={(e) => {
                void handleFileUpload(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
        </div>
        <textarea
          rows={7}
          value={pem}
          onChange={(e) => {
            setPem(e.target.value);
            setError('');
          }}
          placeholder={'-----BEGIN CERTIFICATE-----\nMII...\n-----END CERTIFICATE-----'}
          className={`${netInputClass} font-mono text-xs`}
        />
      </div>
      <NetActions onRun={() => void run()} runLabel="Decode Certificate" copyText={decoded ? JSON.stringify(decoded, null, 2) : undefined} onClear={() => { setPem(''); setDecoded(null); setError(''); }} />
      <NetError message={error} />

      {decoded && (
        <NetKvTable
          rows={[
            { label: 'Version', value: decoded.version, mono: true },
            { label: 'Subject', value: decoded.subject, mono: true },
            { label: 'Issuer', value: decoded.issuer, mono: true },
            { label: 'Valid From', value: decoded.notBefore, mono: true },
            { label: 'Valid To', value: decoded.notAfter, mono: true },
            { label: 'Serial Number', value: decoded.serialNumber, mono: true },
            { label: 'Signature Algorithm', value: decoded.signatureAlgorithm, mono: true },
            { label: 'Public Key Algorithm', value: decoded.publicKeyAlgorithm, mono: true },
            { label: 'DER Size', value: `${decoded.derBytes} bytes`, mono: true },
            { label: 'SHA-256 Fingerprint', value: decoded.sha256Fingerprint, mono: true },
          ]}
        />
      )}
    </div>
  );
}

// 3. HTTP Headers Checker
const SECURITY_HEADERS = [
  'strict-transport-security',
  'content-security-policy',
  'x-content-type-options',
  'x-frame-options',
  'referrer-policy',
  'permissions-policy',
];

export function HttpHeadersCheckerTool() {
  const [url, setUrl] = useState('https://example.com');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ status: number; statusText: string; latencyMs: number; headers: Record<string, string> } | null>(null);

  const run = async () => {
    setError('');
    setLoading(true);
    try {
      const data = await networkApiGet<{ status: number; statusText: string; latencyMs: number; headers: Record<string, string> }>('/http-probe', { url: url.trim() });
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Header inspection failed.');
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  const lowerHeaders = result
    ? Object.fromEntries(Object.entries(result.headers).map(([k, v]) => [k.toLowerCase(), v]))
    : {};

  return (
    <div className="space-y-5">
      <div>
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">URL</label>
        <input value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && run()} className={netInputClass} />
      </div>
      <NetActions loading={loading} onRun={run} runLabel="Inspect Headers" copyText={result ? JSON.stringify(result.headers, null, 2) : undefined} onClear={() => { setResult(null); setError(''); }} />
      <NetError message={error} />

      {result && (
        <div className="space-y-4">
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Key Security Headers</h3>
            <NetKvTable
              rows={SECURITY_HEADERS.map((h) => ({
                label: h,
                value: lowerHeaders[h] ? lowerHeaders[h] : <span className="text-amber-600 dark:text-amber-400">Missing</span>,
                mono: true,
              }))}
            />
          </div>
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              All Response Headers ({Object.keys(result.headers).length}) — HTTP {result.status} ({result.latencyMs} ms)
            </h3>
            <NetKvTable rows={Object.entries(result.headers).map(([k, v]) => ({ label: k, value: v, mono: true }))} />
          </div>
        </div>
      )}
    </div>
  );
}

// 4. IP Blacklist Checker
interface BlacklistResponse {
  target: string;
  ip: string;
  checks: Array<{ name: string; zone: string; listed: boolean | null; response: string; status: string }>;
}

export function IpBlacklistCheckerTool() {
  const [ip, setIp] = useState('1.1.1.1');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<BlacklistResponse | null>(null);

  const run = async () => {
    setError('');
    setLoading(true);
    try {
      const data = await networkApiGet<BlacklistResponse>('/blacklist', { ip: ip.trim() });
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Blacklist check failed.');
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Public IPv4 Address or Domain</label>
        <input value={ip} onChange={(e) => setIp(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && run()} className={netInputClass} />
      </div>
      <NetActions loading={loading} onRun={run} runLabel="Check DNSBL Lists" onClear={() => { setResult(null); setError(''); }} />
      <NetError message={error} />

      {result && (
        <div className="space-y-3">
          <div className="text-xs font-mono text-slate-500">Checked IP: {result.ip}</div>
          <NetKvTable
            rows={result.checks.map((c) => ({
              label: c.name,
              value:
                c.listed === true ? (
                  <span className="text-rose-600 dark:text-rose-400 font-semibold">LISTED ({c.response})</span>
                ) : c.listed === false ? (
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Clean</span>
                ) : (
                  <span className="text-slate-500">{c.response}</span>
                ),
            }))}
          />
        </div>
      )}
    </div>
  );
}

// 5. Proxy Checker
interface ProxyCheckResponse {
  detectedIp: string;
  isPublic: boolean;
  proxyHeadersFound: string[];
  headers: Record<string, string>;
  note: string;
}

export function ProxyCheckerTool() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ProxyCheckResponse | null>(null);

  const run = async () => {
    setError('');
    setLoading(true);
    try {
      const data = await networkApiGet<ProxyCheckResponse>('/proxy-check');
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Proxy check failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <NetNotice>Inspects HTTP forwarding headers observed by this server on your request. Reverse proxies or CDNs in front of hosting may legitimately add headers such as x-forwarded-for.</NetNotice>
      <NetActions loading={loading} onRun={run} runLabel="Inspect Proxy Headers" onClear={() => { setResult(null); setError(''); }} />
      <NetError message={error} />

      {result && (
        <div className="space-y-4">
          <NetKvTable
            rows={[
              { label: 'Observed Client IP', value: result.detectedIp, mono: true },
              { label: 'Public IP Range', value: result.isPublic ? 'Yes' : 'No (Private/Local)' },
              { label: 'Proxy Headers Detected', value: String(result.proxyHeadersFound.length), mono: true },
              ...Object.entries(result.headers).map(([k, v]) => ({ label: k, value: v, mono: true })),
            ]}
          />
        </div>
      )}
    </div>
  );
}

// 6. VPN Leak Test (Client IP + DNS/Proxy comparison)
export function VpnLeakTestTool() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{
    browserIp: string;
    isp: string;
    country: string;
    serverSeenIp: string;
    proxyHeaders: string[];
    timezone: string;
  } | null>(null);

  const run = async () => {
    setError('');
    setLoading(true);
    try {
      const [ipRes, proxyRes] = await Promise.all([
        fetch('https://ipwho.is/').then((r) => r.json() as Promise<{ ip?: string; country?: string; connection?: { isp?: string } }>),
        networkApiGet<ProxyCheckResponse>('/proxy-check'),
      ]);
      setResult({
        browserIp: ipRes.ip || 'Unavailable',
        isp: ipRes.connection?.isp || 'Unknown',
        country: ipRes.country || 'Unknown',
        serverSeenIp: proxyRes.detectedIp,
        proxyHeaders: proxyRes.proxyHeadersFound,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'VPN leak check failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <NetNotice>Compares your direct browser egress IP, system time zone, and forwarding headers seen by our server. Pair with WebRTC Leak Test for deeper leak screening.</NetNotice>
      <NetActions loading={loading} onRun={run} runLabel="Run VPN Leak Check" onClear={() => { setResult(null); setError(''); }} />
      <NetError message={error} />

      {result && (
        <NetKvTable
          rows={[
            { label: 'Public Egress IP', value: result.browserIp, mono: true },
            { label: 'ISP / Network', value: result.isp },
            { label: 'Country', value: result.country },
            { label: 'Server Observed IP', value: result.serverSeenIp, mono: true },
            { label: 'Browser Time Zone', value: result.timezone, mono: true },
            { label: 'Proxy Headers', value: result.proxyHeaders.length ? result.proxyHeaders.join(', ') : 'None', mono: true },
          ]}
        />
      )}
    </div>
  );
}

// 7. WebRTC Leak Test (pure client-side RTCPeerConnection ICE gathering)
export function WebRtcLeakTestTool() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [candidates, setCandidates] = useState<Array<{ ip: string; kind: string; scope: string }> | null>(null);

  const run = async () => {
    setError('');
    setLoading(true);
    setCandidates(null);
    if (typeof RTCPeerConnection === 'undefined') {
      setError('WebRTC is disabled or not supported by this browser.');
      setLoading(false);
      return;
    }

    const found = new Map<string, { ip: string; kind: string; scope: string }>();
    const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
    try {
      pc.createDataChannel('qt-probe');
      pc.onicecandidate = (ev) => {
        const line = ev.candidate?.candidate;
        if (!line) return;
        const parts = line.split(' ');
        const ip = parts[4];
        const typIdx = parts.indexOf('typ');
        const kind = typIdx !== -1 ? parts[typIdx + 1] : 'unknown';
        if (!ip || found.has(ip)) return;
        const isLocal = ip.endsWith('.local') || ip.startsWith('10.') || ip.startsWith('192.168.') || /^172\.(1[6-9]|2\d|3[01])\./.test(ip) || ip.startsWith('fe80:');
        found.set(ip, {
          ip,
          kind,
          scope: ip.endsWith('.local') ? 'mDNS Obfuscated' : isLocal ? 'Local / Private' : 'Public',
        });
      };
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await new Promise((res) => setTimeout(res, 2200));
      setCandidates(Array.from(found.values()));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'WebRTC probe failed.');
    } finally {
      pc.close();
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <NetNotice>Gathers ICE candidates locally inside your browser using a standard STUN check. Modern browsers obfuscate LAN IPs with .local mDNS addresses.</NetNotice>
      <NetActions loading={loading} onRun={run} runLabel="Test WebRTC Candidates" onClear={() => { setCandidates(null); setError(''); }} />
      <NetError message={error} />

      {candidates && (
        candidates.length === 0 ? (
          <NetNotice>No WebRTC IP candidates were exposed (WebRTC may be restricted by browser policy or extension).</NetNotice>
        ) : (
          <NetKvTable
            rows={candidates.map((c) => ({
              label: `${c.scope} (${c.kind})`,
              value: c.ip,
              mono: true,
            }))}
          />
        )
      )}
    </div>
  );
}

// 8. CORS Checker
interface CorsResponse {
  url: string;
  origin: string;
  method: string;
  preflight: { status: number; headers: Record<string, string> };
  actual: { status: number; headers: Record<string, string> };
}

export function CorsCheckerTool() {
  const [url, setUrl] = useState('https://api.github.com');
  const [origin, setOrigin] = useState('https://example.org');
  const [method, setMethod] = useState('GET');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<CorsResponse | null>(null);

  const run = async () => {
    setError('');
    setLoading(true);
    try {
      const data = await networkApiPost<CorsResponse>('/cors-check', {
        url: url.trim(),
        origin: origin.trim(),
        method,
      });
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'CORS check failed.');
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid sm:grid-cols-[1fr_1fr_120px] gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Target URL</label>
          <input value={url} onChange={(e) => setUrl(e.target.value)} className={netInputClass} />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Origin Header</label>
          <input value={origin} onChange={(e) => setOrigin(e.target.value)} className={netInputClass} />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Method</label>
          <select value={method} onChange={(e) => setMethod(e.target.value)} className={netInputClass}>
            {['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </div>
      </div>

      <NetActions loading={loading} onRun={run} runLabel="Check CORS Headers" copyText={result ? JSON.stringify(result, null, 2) : undefined} onClear={() => { setResult(null); setError(''); }} />
      <NetError message={error} />

      {result && (
        <div className="grid md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Preflight OPTIONS (HTTP {result.preflight.status})
            </h3>
            {Object.keys(result.preflight.headers).length === 0 ? (
              <NetNotice>No Access-Control-* headers returned on OPTIONS.</NetNotice>
            ) : (
              <NetKvTable rows={Object.entries(result.preflight.headers).map(([k, v]) => ({ label: k, value: v, mono: true }))} />
            )}
          </div>
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Actual {result.method} (HTTP {result.actual.status})
            </h3>
            {Object.keys(result.actual.headers).length === 0 ? (
              <NetNotice>No Access-Control-* headers returned on {result.method}.</NetNotice>
            ) : (
              <NetKvTable rows={Object.entries(result.actual.headers).map(([k, v]) => ({ label: k, value: v, mono: true }))} />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
