import { useState, useMemo } from 'react';
import {
  NetActions,
  NetError,
  NetKvTable,
  NetStatGrid,
  netInputClass,
  networkApiGet,
} from '../../components/network/NetworkPrimitives';

// ---------------- Pure IPv4 / IPv6 Math Helpers ----------------
export function parseIpv4(input: string): number[] | null {
  const trimmed = input.trim();
  const parts = trimmed.split('.');
  if (parts.length !== 4) return null;
  const nums = parts.map((p) => {
    if (p === '0') return 0;
    if (!/^[1-9]\d{0,2}$/.test(p)) return -1;
    return Number(p);
  });
  if (nums.some((n) => n < 0 || n > 255)) return null;
  return nums;
}

export function parseCidrInput(input: string): { ip: string; cidr?: number } {
  const trimmed = input.trim();
  const match = /^([^/\s]+)\/(\d{1,2})$/.exec(trimmed);
  if (!match) return { ip: trimmed };
  const prefix = Number(match[2]);
  if (prefix >= 0 && prefix <= 32) {
    return { ip: match[1], cidr: prefix };
  }
  return { ip: trimmed };
}

export function analyzeMacLocal(raw: string): {
  clean: string;
  formatted: string;
  oui: string;
  transmission: string;
  administration: string;
} | null {
  const clean = raw.trim().toUpperCase().replace(/[^0-9A-F]/g, '');
  if (!/^[0-9A-F]+$/.test(clean) || clean.length < 6 || clean.length > 12) return null;
  // Reject unexpected stray characters other than valid separators (: - .)
  if (/[^0-9a-fA-F:.\-\s]/.test(raw.trim())) return null;
  const firstByte = parseInt(clean.slice(0, 2), 16);
  const isMulticast = (firstByte & 0x01) === 1;
  const isLocal = (firstByte & 0x02) === 2;
  return {
    clean,
    formatted: clean.match(/.{1,2}/g)!.join(':'),
    oui: clean.slice(0, 6).match(/.{1,2}/g)!.join(':'),
    transmission: isMulticast ? 'Multicast' : 'Unicast',
    administration: isLocal ? 'Locally Administered (randomized/virtual)' : 'Universally Administered (IEEE OUI)',
  };
}

export function octetsToInt(octets: number[]): number {
  return (((octets[0] << 24) >>> 0) + (octets[1] << 16) + (octets[2] << 8) + octets[3]) >>> 0;
}

export function intToIpv4(val: number): string {
  const u = val >>> 0;
  return `${(u >>> 24) & 255}.${(u >>> 16) & 255}.${(u >>> 8) & 255}.${u & 255}`;
}

export function classifyIpv4(octets: number[]): { ipClass: string; scope: string } {
  const [a, b] = octets;
  const ipClass =
    a < 128 ? 'Class A' : a < 192 ? 'Class B' : a < 224 ? 'Class C' : a < 240 ? 'Class D (Multicast)' : 'Class E (Reserved)';
  let scope = 'Public / Global';
  if (a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)) scope = 'Private (RFC 1918)';
  else if (a === 127) scope = 'Loopback (RFC 1122)';
  else if (a === 169 && b === 254) scope = 'Link-Local (RFC 3927)';
  else if (a === 100 && b >= 64 && b <= 127) scope = 'Carrier-Grade NAT (RFC 6598)';
  else if (a === 0) scope = 'Unspecified (RFC 1122)';
  else if (a >= 224 && a <= 239) scope = 'Multicast (RFC 5771)';
  else if (a >= 240) scope = 'Reserved (RFC 1112)';
  return { ipClass, scope };
}

export function convertIpv4ToIpv6(ipv4: string) {
  const octets = parseIpv4(ipv4);
  if (!octets) return null;
  const hex = octets.map((o) => o.toString(16).padStart(2, '0'));
  const g1 = `${hex[0]}${hex[1]}`;
  const g2 = `${hex[2]}${hex[3]}`;
  return {
    mappedShort: `::ffff:${ipv4.trim()}`,
    mappedHex: `::ffff:${g1}:${g2}`,
    mappedExpanded: `0000:0000:0000:0000:0000:ffff:${g1}:${g2}`,
    sixToFour: `2002:${g1}:${g2}::`,
    nat64: `64:ff9b::${g1}:${g2}`,
    nat64Dotted: `64:ff9b::${ipv4.trim()}`,
  };
}

export function calculateSubnet(ipStr: string, cidr: number) {
  const octets = parseIpv4(ipStr);
  if (!octets || !Number.isInteger(cidr) || cidr < 0 || cidr > 32) return null;
  const ipInt = octetsToInt(octets);
  const maskInt = cidr === 0 ? 0 : (~0 << (32 - cidr)) >>> 0;
  const wildcardInt = (~maskInt) >>> 0;
  const networkInt = (ipInt & maskInt) >>> 0;
  const broadcastInt = (networkInt | wildcardInt) >>> 0;
  const totalHosts = Math.pow(2, 32 - cidr);
  const usableHosts = cidr >= 31 ? totalHosts : Math.max(0, totalHosts - 2);
  const firstUsable = cidr >= 31 ? networkInt : (networkInt + 1) >>> 0;
  const lastUsable = cidr >= 31 ? broadcastInt : (broadcastInt - 1) >>> 0;
  return {
    network: intToIpv4(networkInt),
    broadcast: intToIpv4(broadcastInt),
    mask: intToIpv4(maskInt),
    wildcard: intToIpv4(wildcardInt),
    firstUsable: intToIpv4(firstUsable),
    lastUsable: intToIpv4(lastUsable),
    totalHosts,
    usableHosts,
    binaryMask: maskInt.toString(2).padStart(32, '0').match(/.{8}/g)!.join('.'),
  };
}

// ---------------- 1. IP Lookup ----------------
interface IpLookupResult {
  ip: string;
  type: string;
  country: string;
  countryCode: string;
  region: string;
  city: string;
  postal: string;
  latitude: number | null;
  longitude: number | null;
  timezone: string;
  isp: string;
  org: string;
  asn: string;
  domain: string;
  source: string;
}

export function IpLookupTool() {
  const [input, setInput] = useState('8.8.8.8');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [data, setData] = useState<IpLookupResult | null>(null);

  const run = async () => {
    const target = input.trim();
    if (/\s/.test(target)) {
      setError('Enter a single IPv4 address, IPv6 address, or domain name without spaces.');
      setData(null);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await networkApiGet<IpLookupResult>('/ip-lookup', { ip: target });
      setData(res);
    } catch (e) {
      setData(null);
      setError(e instanceof Error ? e.message : 'Lookup failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
          Public IP Address or Domain
        </label>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="e.g. 8.8.8.8 or cloudflare.com"
          className={netInputClass}
          onKeyDown={(e) => e.key === 'Enter' && run()}
        />
      </div>
      <NetActions
        loading={loading}
        onRun={run}
        runLabel="Look Up IP"
        copyText={data ? JSON.stringify(data, null, 2) : undefined}
        onClear={() => {
          setInput('');
          setData(null);
          setError('');
        }}
      />
      <NetError message={error} />
      {data && (
        <div className="space-y-4">
          <NetStatGrid
            stats={[
              { label: 'IP Address', value: data.ip },
              { label: 'Type', value: data.type || 'IPv4' },
              { label: 'Country', value: data.country || '—' },
              { label: 'ASN', value: data.asn || '—' },
            ]}
          />
          <NetKvTable
            rows={[
              { label: 'ISP', value: data.isp },
              { label: 'Organization', value: data.org },
              { label: 'City / Region', value: [data.city, data.region, data.postal].filter(Boolean).join(', ') },
              { label: 'Coordinates', value: data.latitude !== null ? `${data.latitude}, ${data.longitude}` : '—', mono: true },
              { label: 'Time Zone', value: data.timezone, mono: true },
              { label: 'Data Source', value: data.source },
            ]}
          />
        </div>
      )}
    </div>
  );
}

// ---------------- 3. IPv4 to IPv6 Converter ----------------
export function Ipv4ToIpv6ConverterTool() {
  const [input, setInput] = useState('192.0.2.128');
  const [error, setError] = useState('');
  const result = useMemo(() => {
    const res = convertIpv4ToIpv6(input);
    return res;
  }, [input]);

  const handleRun = () => {
    if (!input.trim()) {
      setError('Please enter an IPv4 address to convert.');
    } else if (!parseIpv4(input)) {
      setError('Enter a valid IPv4 address (four octets from 0 to 255 without leading zeros, e.g. 192.0.2.128).');
    } else {
      setError('');
    }
  };

  const copyPayload = result
    ? `IPv4: ${input}\nMapped: ${result.mappedShort}\nExpanded: ${result.mappedExpanded}\n6to4: ${result.sixToFour}\nNAT64: ${result.nat64}`
    : undefined;

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">IPv4 Address</label>
        <input
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            setError('');
          }}
          placeholder="e.g. 192.0.2.128"
          className={`${netInputClass} font-mono`}
        />
      </div>
      <NetActions
        onRun={handleRun}
        runLabel="Convert"
        copyText={copyPayload}
        onClear={() => {
          setInput('');
          setError('');
        }}
      />
      <NetError
        message={
          error ||
          (input.trim() && !result
            ? 'Invalid IPv4 format. Use four octets from 0–255 without leading zeros (e.g. 192.0.2.128).'
            : '')
        }
      />
      {result && (
        <NetKvTable
          rows={[
            { label: 'IPv4-Mapped (Dotted)', value: result.mappedShort, mono: true },
            { label: 'IPv4-Mapped (Hex Short)', value: result.mappedHex, mono: true },
            { label: 'IPv4-Mapped (Full Expanded)', value: result.mappedExpanded, mono: true },
            { label: '6to4 Prefix (RFC 3056)', value: result.sixToFour, mono: true },
            { label: 'NAT64 Well-Known (RFC 6052)', value: result.nat64, mono: true },
            { label: 'NAT64 Dotted Form', value: result.nat64Dotted, mono: true },
          ]}
        />
      )}
    </div>
  );
}

// ---------------- 4. IP Calculator ----------------
export function IpCalculatorTool() {
  const [input, setInput] = useState('10.24.16.5');
  const [error, setError] = useState('');
  const octets = useMemo(() => parseIpv4(input), [input]);
  const info = useMemo(() => {
    if (!octets) return null;
    const intVal = octetsToInt(octets);
    const cls = classifyIpv4(octets);
    return {
      intVal,
      hex: '0x' + intVal.toString(16).padStart(8, '0').toUpperCase(),
      binary: octets.map((o) => o.toString(2).padStart(8, '0')).join('.'),
      reversePtr: `${[...octets].reverse().join('.')}.in-addr.arpa`,
      ...cls,
    };
  }, [octets]);

  const handleRun = () => {
    if (!input.trim()) setError('Please enter an IPv4 address.');
    else if (!octets) setError('Enter a valid IPv4 address with four octets from 0 to 255.');
    else setError('');
  };

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">IPv4 Address</label>
        <input
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            setError('');
          }}
          onKeyDown={(e) => e.key === 'Enter' && handleRun()}
          placeholder="e.g. 10.24.16.5"
          className={`${netInputClass} font-mono`}
        />
      </div>
      <NetActions
        onRun={handleRun}
        runLabel="Calculate"
        copyText={info ? JSON.stringify({ ip: input.trim(), ...info }, null, 2) : undefined}
        onClear={() => {
          setInput('');
          setError('');
        }}
      />
      <NetError
        message={
          error ||
          (input.trim() && !info ? 'Enter a valid IPv4 address with four octets from 0 to 255.' : '')
        }
      />
      {info && (
        <div className="space-y-4">
          <NetStatGrid
            stats={[
              { label: 'Class', value: info.ipClass },
              { label: 'Decimal Int', value: info.intVal.toLocaleString() },
              { label: 'Hexadecimal', value: info.hex },
              { label: 'Scope', value: info.scope },
            ]}
          />
          <NetKvTable
            rows={[
              { label: 'Binary Representation', value: info.binary, mono: true },
              { label: 'Reverse DNS (PTR)', value: info.reversePtr, mono: true },
              { label: 'Octets', value: octets!.join(' · '), mono: true },
            ]}
          />
        </div>
      )}
    </div>
  );
}

// ---------------- 5. Subnet Calculator ----------------
export function SubnetCalculatorTool() {
  const [ip, setIp] = useState('192.168.10.42');
  const [cidr, setCidr] = useState(24);
  const [error, setError] = useState('');
  const sub = useMemo(() => calculateSubnet(ip, cidr), [ip, cidr]);

  const handleIpChange = (val: string) => {
    setError('');
    const parsed = parseCidrInput(val);
    if (parsed.cidr !== undefined) {
      setIp(parsed.ip);
      setCidr(parsed.cidr);
    } else {
      setIp(val);
    }
  };

  const handleRun = () => {
    if (!ip.trim()) setError('Please enter an IPv4 address or CIDR block (e.g. 192.168.10.42/24).');
    else if (!sub) setError('Enter a valid IPv4 address (four octets from 0–255 without leading zeros).');
    else setError('');
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="sm:col-span-2 space-y-2">
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            IPv4 Address (or paste CIDR)
          </label>
          <input
            value={ip}
            onChange={(e) => handleIpChange(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleRun()}
            placeholder="192.168.10.42 or 192.168.10.42/26"
            className={`${netInputClass} font-mono`}
          />
        </div>
        <div className="space-y-2">
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            CIDR Prefix (/{cidr})
          </label>
          <select
            value={cidr}
            onChange={(e) => setCidr(Number(e.target.value))}
            className={`${netInputClass} font-mono`}
          >
            {Array.from({ length: 33 }, (_, i) => i).map((p) => (
              <option key={p} value={p}>/{p}</option>
            ))}
          </select>
        </div>
      </div>

      <NetActions
        onRun={handleRun}
        runLabel="Calculate Subnet"
        copyText={sub ? JSON.stringify({ input: `${ip.trim()}/${cidr}`, ...sub }, null, 2) : undefined}
        onClear={() => {
          setIp('');
          setCidr(24);
          setError('');
        }}
      />
      <NetError
        message={
          error ||
          (ip.trim() && !sub ? 'Enter a valid IPv4 address (0–255 per octet).' : '')
        }
      />
      {sub && (
        <div className="space-y-4">
          <NetStatGrid
            stats={[
              { label: 'Network ID', value: sub.network },
              { label: 'Broadcast', value: sub.broadcast },
              { label: 'Usable Hosts', value: sub.usableHosts.toLocaleString() },
              { label: 'Total Addresses', value: sub.totalHosts.toLocaleString() },
            ]}
          />
          <NetKvTable
            rows={[
              { label: 'CIDR Notation', value: `${sub.network}/${cidr}`, mono: true },
              { label: 'Subnet Mask', value: sub.mask, mono: true },
              { label: 'Wildcard Mask', value: sub.wildcard, mono: true },
              { label: 'Usable Range', value: `${sub.firstUsable} – ${sub.lastUsable}`, mono: true },
              { label: 'Binary Subnet Mask', value: sub.binaryMask, mono: true },
              ...(cidr === 31
                ? [{ label: 'Note', value: 'RFC 3021 point-to-point link (both addresses usable).' }]
                : cidr === 32
                  ? [{ label: 'Note', value: 'Single host route (/32).' }]
                  : []),
            ]}
          />
        </div>
      )}
    </div>
  );
}

// ---------------- 6. MAC Address Lookup ----------------
export function MacAddressLookupTool() {
  const [mac, setMac] = useState('3C:22:FB:1A:2B:3C');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ oui: string; vendor: string; cached: boolean } | null>(null);

  const localAnalysis = useMemo(() => analyzeMacLocal(mac), [mac]);

  const run = async () => {
    if (!localAnalysis) {
      setResult(null);
      setError('Enter 6 to 12 hexadecimal characters (e.g. 3C:22:FB:1A:2B:3C, 3C-22-FB, or 3C22FB).');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await networkApiGet<{ oui: string; vendor: string; cached: boolean }>('/mac-lookup', {
        mac: localAnalysis.clean,
      });
      setResult(res);
    } catch (e) {
      setResult(null);
      setError(e instanceof Error ? e.message : 'MAC lookup failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
          MAC Address or OUI Prefix
        </label>
        <input
          value={mac}
          onChange={(e) => {
            setMac(e.target.value);
            setError('');
          }}
          placeholder="e.g. 3C:22:FB:1A:2B:3C or 3C22FB"
          className={`${netInputClass} font-mono`}
          onKeyDown={(e) => e.key === 'Enter' && run()}
        />
      </div>
      <NetActions
        loading={loading}
        onRun={run}
        runLabel="Look Up Vendor"
        copyText={result ? `${result.oui}: ${result.vendor}` : localAnalysis?.formatted}
        onClear={() => {
          setMac('');
          setResult(null);
          setError('');
        }}
      />
      <NetError
        message={
          error ||
          (mac.trim() && !localAnalysis
            ? 'Invalid MAC/OUI format. Use hex digits 0–9, A–F with optional :, -, or . separators.'
            : '')
        }
      />
      {(result || localAnalysis) && (
        <NetKvTable
          rows={[
            ...(result
              ? [
                  { label: 'Registered Vendor', value: result.vendor },
                  { label: 'Lookup Cache', value: result.cached ? 'Served from server cache' : 'Live IEEE/vendor query' },
                ]
              : []),
            ...(localAnalysis
              ? [
                  { label: 'Normalized Format', value: localAnalysis.formatted, mono: true },
                  { label: 'OUI Prefix', value: localAnalysis.oui, mono: true },
                  { label: 'Transmission Type', value: localAnalysis.transmission },
                  { label: 'Administration Bit', value: localAnalysis.administration },
                ]
              : []),
          ]}
        />
      )}
    </div>
  );
}
