import dns from 'node:dns/promises';
import net from 'node:net';

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'ip6-loopback',
  'metadata.google.internal',
  'metadata.goog',
  'instance-data',
]);

const BLOCKED_SUFFIXES = [
  '.localhost',
  '.local',
  '.internal',
  '.home.arpa',
  '.arpa',
];

function ipv4ToInt(ip: string): number {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return -1;
  }
  return (((parts[0] << 24) >>> 0) + (parts[1] << 16) + (parts[2] << 8) + parts[3]) >>> 0;
}

function inCidr4(ip: string, base: string, maskBits: number): boolean {
  const ipNum = ipv4ToInt(ip);
  const baseNum = ipv4ToInt(base);
  if (ipNum < 0 || baseNum < 0) return false;
  const mask = maskBits === 0 ? 0 : (~0 << (32 - maskBits)) >>> 0;
  return (ipNum & mask) === (baseNum & mask);
}

const PRIVATE_CIDRS_V4: Array<[string, number]> = [
  ['0.0.0.0', 8],       // Unspecified / current network
  ['10.0.0.0', 8],      // RFC1918 private
  ['100.64.0.0', 10],   // Carrier-grade NAT
  ['127.0.0.0', 8],     // Loopback
  ['169.254.0.0', 16],  // Link-local / cloud metadata (169.254.169.254)
  ['172.16.0.0', 12],   // RFC1918 private
  ['192.0.0.0', 24],    // IETF protocol assignments
  ['192.0.2.0', 24],    // TEST-NET-1
  ['192.168.0.0', 16],  // RFC1918 private
  ['198.18.0.0', 15],   // Benchmarking
  ['198.51.100.0', 24], // TEST-NET-2
  ['203.0.113.0', 24],  // TEST-NET-3
  ['224.0.0.0', 4],     // Multicast
  ['240.0.0.0', 4],     // Reserved / broadcast
];

function extractMappedIpv4(ip6: string): string | null {
  const lower = ip6.toLowerCase();
  const mappedMatch = lower.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/);
  if (mappedMatch) return mappedMatch[1];
  const hexMatch = lower.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (hexMatch) {
    const hi = parseInt(hexMatch[1], 16);
    const lo = parseInt(hexMatch[2], 16);
    return `${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`;
  }
  return null;
}

export function isPublicIp(rawIp: string): boolean {
  const ip = rawIp.trim().split('%')[0]; // strip IPv6 zone id
  const family = net.isIP(ip);
  if (family === 4) {
    return !PRIVATE_CIDRS_V4.some(([base, mask]) => inCidr4(ip, base, mask));
  }
  if (family === 6) {
    const lower = ip.toLowerCase();
    const mapped4 = extractMappedIpv4(lower);
    if (mapped4) return isPublicIp(mapped4);
    if (lower === '::' || lower === '::1') return false;
    if (lower.startsWith('fc') || lower.startsWith('fd')) return false; // Unique local fc00::/7
    if (lower.startsWith('fe8') || lower.startsWith('fe9') || lower.startsWith('fea') || lower.startsWith('feb')) {
      return false; // Link-local fe80::/10
    }
    if (lower.startsWith('ff')) return false; // Multicast ff00::/8
    if (lower.startsWith('2001:db8') || lower.startsWith('2001:0db8')) return false; // Documentation
    if (lower.startsWith('100:')) return false; // Discard prefix
    return true;
  }
  return false;
}

export function sanitizeHostname(input: string, options?: { allowUnderscoreLabels?: boolean }): string {
  let host = String(input || '').trim().toLowerCase();
  if (!host) throw new Error('Please enter a valid domain name or IP address.');
  if (host.startsWith('http://') || host.startsWith('https://')) {
    const parsed = new URL(host);
    host = parsed.hostname.toLowerCase();
  }
  host = host.replace(/\.+$/, '');
  if (host.startsWith('[') && host.endsWith(']')) {
    host = host.slice(1, -1);
  }
  if (host.length > 253) throw new Error('Hostname is too long.');
  if (/[\s\x00-\x1f\x7f@/?#\\]/.test(host)) {
    throw new Error('Hostname contains invalid characters.');
  }
  if (BLOCKED_HOSTNAMES.has(host) || BLOCKED_SUFFIXES.some((s) => host.endsWith(s))) {
    throw new Error('Internal, local, or reserved hostnames are blocked for safety.');
  }
  if (net.isIP(host)) {
    if (!isPublicIp(host)) {
      throw new Error('Private, loopback, link-local, and cloud metadata IP addresses are blocked.');
    }
    return host;
  }
  const labelRegex = options?.allowUnderscoreLabels
    ? /^([a-z0-9_]([a-z0-9_-]{0,61}[a-z0-9_])?\.)+[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/
    : /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/;
  if (!labelRegex.test(host)) {
    throw new Error('Please enter a valid public domain name (e.g. example.com).');
  }
  return host;
}

export function validatePublicUrl(rawUrl: string): URL {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) throw new Error('Please enter a URL.');
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(withScheme);
  } catch {
    throw new Error('Invalid URL format. Example: https://example.com');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http:// and https:// URLs are supported.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('URLs containing embedded credentials are not allowed.');
  }
  sanitizeHostname(parsed.hostname);
  return parsed;
}

export interface ResolvedPublicHost {
  hostname: string;
  addresses: string[];
  primaryIp: string;
  family: 4 | 6;
}

export async function resolvePublicHost(input: string): Promise<ResolvedPublicHost> {
  const hostname = sanitizeHostname(input);
  if (net.isIP(hostname)) {
    if (!isPublicIp(hostname)) {
      throw new Error('Private, loopback, and metadata IP addresses are blocked.');
    }
    return {
      hostname,
      addresses: [hostname],
      primaryIp: hostname,
      family: net.isIP(hostname) as 4 | 6,
    };
  }

  let records: Array<{ address: string; family: number }>;
  try {
    records = await dns.lookup(hostname, { all: true, verbatim: true });
  } catch {
    throw new Error(`Could not resolve DNS records for "${hostname}".`);
  }

  if (!records || records.length === 0) {
    throw new Error(`No IP addresses found for "${hostname}".`);
  }

  for (const rec of records) {
    if (!isPublicIp(rec.address)) {
      throw new Error(`Host "${hostname}" resolved to a blocked private or reserved IP address.`);
    }
  }

  const ipv4 = records.find((r) => r.family === 4);
  const chosen = ipv4 || records[0];
  return {
    hostname,
    addresses: records.map((r) => r.address),
    primaryIp: chosen.address,
    family: (chosen.family === 6 ? 6 : 4) as 4 | 6,
  };
}

export async function assertPublicUrlDns(rawUrl: string): Promise<{ url: URL; resolved: ResolvedPublicHost }> {
  const url = validatePublicUrl(rawUrl);
  const resolved = await resolvePublicHost(url.hostname);
  return { url, resolved };
}

export async function readLimitedBody(res: Response, maxBytes = 512 * 1024): Promise<{ text: string; bytes: number; truncated: boolean }> {
  const reader = res.body?.getReader();
  if (!reader) {
    const text = await res.text();
    const buf = Buffer.from(text, 'utf8');
    if (buf.byteLength > maxBytes) {
      return { text: buf.subarray(0, maxBytes).toString('utf8'), bytes: buf.byteLength, truncated: true };
    }
    return { text, bytes: buf.byteLength, truncated: false };
  }
  const chunks: Uint8Array[] = [];
  let total = 0;
  let truncated = false;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      if (total + value.byteLength > maxBytes) {
        const remaining = maxBytes - total;
        if (remaining > 0) chunks.push(value.subarray(0, remaining));
        total += value.byteLength;
        truncated = true;
        try {
          await reader.cancel();
        } catch {
          // ignore
        }
        break;
      }
      chunks.push(value);
      total += value.byteLength;
    }
  }
  return {
    text: Buffer.concat(chunks).toString('utf8'),
    bytes: total,
    truncated,
  };
}

/**
 * Simple in-memory per-IP sliding-window rate limiter to protect outbound network routes.
 */
export function createRateLimiter(maxRequests: number, windowMs: number) {
  const hits = new Map<string, number[]>();
  return (clientKey: string): { allowed: boolean; retryAfterSec: number } => {
    const now = Date.now();
    const list = (hits.get(clientKey) || []).filter((ts) => now - ts < windowMs);
    if (list.length >= maxRequests) {
      const oldest = list[0];
      return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000)) };
    }
    list.push(now);
    hits.set(clientKey, list);
    // Occasional sweep to prevent unbounded growth
    if (hits.size > 2000) {
      for (const [k, v] of hits.entries()) {
        const active = v.filter((ts) => now - ts < windowMs);
        if (active.length === 0) hits.delete(k);
        else hits.set(k, active);
      }
    }
    return { allowed: true, retryAfterSec: 0 };
  };
}
