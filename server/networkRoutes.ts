import { Router, type Request, type Response } from 'express';
import dns from 'node:dns/promises';
import net from 'node:net';
import tls from 'node:tls';
import crypto from 'node:crypto';
import {
  assertPublicUrlDns,
  createRateLimiter,
  isPublicIp,
  readLimitedBody,
  resolvePublicHost,
  sanitizeHostname,
} from './ssrfGuard.ts';

const ALLOWED_DNS_TYPES = new Set(['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SOA', 'SRV', 'CAA', 'PTR']);
const ALLOWED_HTTP_METHODS = new Set(['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']);
const MAX_SCAN_PORTS = 15;
const MAX_REDIRECT_HOPS = 10;
const MAX_DOWNLOAD_BYTES = 5 * 1024 * 1024;
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
const SPEED_CHUNK = crypto.randomBytes(64 * 1024);

const DOH_RESOLVERS = [
  { id: 'cloudflare', name: 'Cloudflare', ip: '1.1.1.1', url: 'https://cloudflare-dns.com/dns-query' },
  { id: 'google', name: 'Google DNS', ip: '8.8.8.8', url: 'https://dns.google/resolve' },
  { id: 'alidns', name: 'AliDNS', ip: '223.5.5.5', url: 'https://dns.alidns.com/resolve' },
  { id: 'dnssb', name: 'DNS.SB', ip: '185.222.222.222', url: 'https://doh.dns.sb/dns-query' },
];

const DNSBL_LISTS = [
  { name: 'Spamhaus ZEN', zone: 'zen.spamhaus.org' },
  { name: 'SpamCop', zone: 'bl.spamcop.net' },
  { name: 'Barracuda', zone: 'b.barracudacentral.org' },
  { name: 'SORBS', zone: 'dnsbl.sorbs.net' },
];

const checkGeneralRate = createRateLimiter(45, 60_000);
const checkHeavyRate = createRateLimiter(12, 60_000);
const macCache = new Map<string, { vendor: string; ts: number }>();
let rdapBootstrapCache: { ts: number; map: Map<string, string> } | null = null;

async function resolveRdapEndpoint(domain: string): Promise<{ url: string; source: string }> {
  const tld = domain.split('.').pop()?.toLowerCase() || '';
  if (!rdapBootstrapCache || Date.now() - rdapBootstrapCache.ts > 86_400_000) {
    try {
      const resp = await fetch('https://data.iana.org/rdap/dns.json', {
        headers: { 'User-Agent': 'QuangToolbox/1.0', accept: 'application/json' },
        signal: AbortSignal.timeout(5000),
      });
      if (resp.ok) {
        const json = (await resp.json()) as { services?: Array<[string[], string[]]> };
        const map = new Map<string, string>();
        for (const [tlds, urls] of json.services || []) {
          const base = urls.find((u) => u.startsWith('https://'));
          if (!base) continue;
          for (const t of tlds) {
            map.set(t.toLowerCase(), base.endsWith('/') ? base : `${base}/`);
          }
        }
        rdapBootstrapCache = { ts: Date.now(), map };
      }
    } catch {
      // fall through to rdap.org fallback
    }
  }
  const directBase = rdapBootstrapCache?.map.get(tld);
  if (directBase) {
    const parsed = new URL(`${directBase}domain/${encodeURIComponent(domain)}`);
    if (parsed.protocol === 'https:') {
      return { url: parsed.toString(), source: `RDAP (${parsed.hostname})` };
    }
  }
  return { url: `https://rdap.org/domain/${encodeURIComponent(domain)}`, source: 'RDAP (rdap.org)' };
}

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) return fwd.split(',')[0].trim();
  return req.socket.remoteAddress || 'unknown';
}

function enforceRate(req: Request, res: Response, heavy = false): boolean {
  const ip = getClientIp(req);
  const verdict = heavy ? checkHeavyRate(ip) : checkGeneralRate(ip);
  res.setHeader('X-RateLimit-Limit', String(heavy ? 12 : 45));
  if (!verdict.allowed) {
    res.setHeader('Retry-After', String(verdict.retryAfterSec));
    res.status(429).json({
      error: `Too many requests. Please wait ${verdict.retryAfterSec}s before trying again.`,
    });
    return false;
  }
  return true;
}

function tcpProbe(ip: string, port: number, timeoutMs = 2500): Promise<{ open: boolean; rttMs: number; error?: string }> {
  return new Promise((resolve) => {
    const start = performance.now();
    const socket = new net.Socket();
    let settled = false;

    const done = (result: { open: boolean; rttMs: number; error?: string }) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(result);
    };

    socket.setTimeout(timeoutMs);
    socket.once('connect', () => {
      done({ open: true, rttMs: Math.round((performance.now() - start) * 100) / 100 });
    });
    socket.once('timeout', () => {
      done({ open: false, rttMs: Math.round((performance.now() - start) * 100) / 100, error: 'Timed out' });
    });
    socket.once('error', (err) => {
      done({ open: false, rttMs: Math.round((performance.now() - start) * 100) / 100, error: err.message });
    });

    socket.connect(port, ip);
  });
}

function tlsInspect(hostname: string, ip: string, port: number, timeoutMs = 5000): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const start = performance.now();
    const socket = tls.connect(
      {
        host: ip,
        port,
        servername: hostname,
        rejectUnauthorized: false, // inspect even expired/self-signed certs to report issues honestly
      },
      () => {
        const handshakeMs = Math.round((performance.now() - start) * 100) / 100;
        const cert = socket.getPeerCertificate(true);
        if (!cert || Object.keys(cert).length === 0) {
          socket.destroy();
          reject(new Error('Server did not present an SSL/TLS certificate.'));
          return;
        }
        const authorized = socket.authorized;
        const authError = socket.authorizationError || null;
        const protocol = socket.getProtocol() || 'Unknown';
        const cipher = socket.getCipher();
        const validFrom = cert.valid_from;
        const validTo = cert.valid_to;
        const expiryMs = Date.parse(validTo);
        const daysRemaining = Number.isNaN(expiryMs)
          ? null
          : Math.floor((expiryMs - Date.now()) / (1000 * 60 * 60 * 24));
        const sanRaw = typeof cert.subjectaltname === 'string' ? cert.subjectaltname : '';
        const sans = sanRaw
          ? sanRaw.split(',').map((s) => s.trim().replace(/^DNS:/, '').replace(/^IP Address:/, ''))
          : [];

        const chain: Array<{ subject: string; issuer: string; validTo: string }> = [];
        let cur: tls.DetailedPeerCertificate | undefined = cert;
        const seenFp = new Set<string>();
        while (cur && chain.length < 6) {
          if (cur.fingerprint && seenFp.has(cur.fingerprint)) break;
          if (cur.fingerprint) seenFp.add(cur.fingerprint);
          const certField = (v: string | string[] | undefined): string =>
            Array.isArray(v) ? v.join(', ') : v || '';
          chain.push({
            subject: certField(cur.subject?.CN) || certField(cur.subject?.O) || 'Certificate',
            issuer: certField(cur.issuer?.CN) || certField(cur.issuer?.O) || 'Unknown',
            validTo: cur.valid_to || '',
          });
          cur = cur.issuerCertificate && cur.issuerCertificate !== cur ? cur.issuerCertificate : undefined;
        }

        socket.destroy();
        resolve({
          hostname,
          port,
          ip,
          authorized,
          authError: authError ? String(authError) : null,
          protocol,
          cipher: cipher?.name || 'Unknown',
          handshakeMs,
          subject: cert.subject || {},
          issuer: cert.issuer || {},
          validFrom,
          validTo,
          daysRemaining,
          serialNumber: cert.serialNumber || '',
          fingerprint256: cert.fingerprint256 || '',
          sans,
          chain,
        });
      }
    );

    socket.setTimeout(timeoutMs, () => {
      socket.destroy();
      reject(new Error('TLS connection timed out.'));
    });
    socket.once('error', (err) => {
      socket.destroy();
      reject(new Error(err.message || 'TLS handshake failed.'));
    });
  });
}

function sendError(res: Response, err: unknown, status = 400) {
  const msg = err instanceof Error ? err.message : 'Request failed.';
  res.status(status).json({ error: msg });
}

function sanitizeSafeHeaders(input: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!input || typeof input !== 'object') return out;
  const blocked = new Set(['host', 'content-length', 'connection', 'transfer-encoding', 'cookie', 'set-cookie']);
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    const key = k.trim();
    if (!key || blocked.has(key.toLowerCase())) continue;
    if (!/^[a-zA-Z0-9-]+$/.test(key)) continue;
    if (typeof v !== 'string') continue;
    if (/[\r\n]/.test(v)) continue;
    out[key] = v.slice(0, 2000);
  }
  return out;
}

export function createNetworkRouter(): Router {
  const router = Router();

  // 1. IP Lookup (via free ipwho.is, fallback ipapi.co)
  router.get('/ip-lookup', async (req, res) => {
    if (!enforceRate(req, res)) return;
    try {
      const rawIp = String(req.query.ip || '').trim();
      let target = rawIp;
      if (!target) {
        target = getClientIp(req);
        if (!isPublicIp(target)) {
          return res.status(400).json({ error: 'Enter a public IPv4 or IPv6 address to look up.' });
        }
      } else if (!net.isIP(target)) {
        const resolved = await resolvePublicHost(target);
        target = resolved.primaryIp;
      } else if (!isPublicIp(target)) {
        return res.status(400).json({ error: 'Private, loopback, and reserved IP addresses cannot be geolocated.' });
      }

      const resp = await fetch(`https://ipwho.is/${encodeURIComponent(target)}`, {
        signal: AbortSignal.timeout(5000),
      });
      if (resp.ok) {
        const data = (await resp.json()) as Record<string, unknown>;
        if (data.success !== false) {
          return res.json({
            ip: target,
            type: data.type || (net.isIP(target) === 6 ? 'IPv6' : 'IPv4'),
            country: data.country || '',
            countryCode: data.country_code || '',
            region: data.region || '',
            city: data.city || '',
            postal: data.postal || '',
            latitude: data.latitude ?? null,
            longitude: data.longitude ?? null,
            timezone: (data.timezone as Record<string, unknown>)?.id || '',
            isp: (data.connection as Record<string, unknown>)?.isp || '',
            org: (data.connection as Record<string, unknown>)?.org || '',
            asn: (data.connection as Record<string, unknown>)?.asn ? `AS${(data.connection as Record<string, unknown>).asn}` : '',
            domain: (data.connection as Record<string, unknown>)?.domain || '',
            source: 'ipwho.is',
          });
        }
      }

      const fb = await fetch(`https://ipapi.co/${encodeURIComponent(target)}/json/`, {
        signal: AbortSignal.timeout(5000),
      });
      if (!fb.ok) throw new Error('IP geolocation service returned HTTP ' + fb.status);
      const fbData = (await fb.json()) as Record<string, unknown>;
      res.json({
        ip: target,
        type: net.isIP(target) === 6 ? 'IPv6' : 'IPv4',
        country: fbData.country_name || '',
        countryCode: fbData.country_code || '',
        region: fbData.region || '',
        city: fbData.city || '',
        postal: fbData.postal || '',
        latitude: fbData.latitude ?? null,
        longitude: fbData.longitude ?? null,
        timezone: fbData.timezone || '',
        isp: fbData.org || '',
        org: fbData.org || '',
        asn: fbData.asn || '',
        domain: '',
        source: 'ipapi.co',
      });
    } catch (err) {
      sendError(res, err, 400);
    }
  });

  // 2. MAC Vendor Lookup (cached, free api.macvendors.com)
  router.get('/mac-lookup', async (req, res) => {
    if (!enforceRate(req, res)) return;
    try {
      const mac = String(req.query.mac || '').trim().toUpperCase().replace(/[^0-9A-F]/g, '');
      if (mac.length < 6 || mac.length > 12) {
        return res.status(400).json({ error: 'Enter at least 6 hexadecimal characters (OUI prefix) or a full MAC address.' });
      }
      const oui = mac.slice(0, 6);
      const cached = macCache.get(oui);
      if (cached && Date.now() - cached.ts < 86_400_000) {
        return res.json({ oui, vendor: cached.vendor, cached: true });
      }
      const resp = await fetch(`https://api.macvendors.com/${oui}`, {
        signal: AbortSignal.timeout(4500),
      });
      if (resp.status === 404) {
        return res.status(404).json({ error: `No registered vendor found for OUI prefix ${oui}.` });
      }
      if (!resp.ok) {
        return res.status(502).json({ error: `Vendor lookup service returned HTTP ${resp.status}.` });
      }
      const vendor = (await resp.text()).trim().slice(0, 200);
      macCache.set(oui, { vendor, ts: Date.now() });
      res.json({ oui, vendor, cached: false });
    } catch (err) {
      sendError(res, err, 502);
    }
  });

  // 3. DNS Lookup (A, AAAA, CNAME, MX, TXT, NS, SOA, SRV, CAA, PTR)
  router.get('/dns', async (req, res) => {
    if (!enforceRate(req, res)) return;
    try {
      const host = sanitizeHostname(String(req.query.host || ''), { allowUnderscoreLabels: true });
      const type = String(req.query.type || 'A').toUpperCase();
      if (!ALLOWED_DNS_TYPES.has(type)) {
        return res.status(400).json({ error: `Unsupported DNS record type: ${type}` });
      }

      const start = performance.now();
      let records: unknown = [];
      try {
        if (type === 'PTR') {
          if (!net.isIP(host)) throw new Error('PTR lookup requires an IPv4 or IPv6 address.');
          records = await dns.reverse(host);
        } else {
          records = await dns.resolve(host, type as Parameters<typeof dns.resolve>[1]);
        }
      } catch (e: unknown) {
        const code = (e as NodeJS.ErrnoException)?.code;
        if (code === 'ENODATA' || code === 'ENOTFOUND' || code === 'ESERVFAIL') {
          records = [];
        } else {
          throw e;
        }
      }
      const durationMs = Math.round((performance.now() - start) * 100) / 100;
      res.json({ host, type, durationMs, records });
    } catch (err) {
      sendError(res, err);
    }
  });

  // 4. Reverse DNS Lookup
  router.get('/reverse-dns', async (req, res) => {
    if (!enforceRate(req, res)) return;
    try {
      const ip = String(req.query.ip || '').trim();
      if (!net.isIP(ip)) return res.status(400).json({ error: 'Please enter a valid IPv4 or IPv6 address.' });
      if (!isPublicIp(ip)) return res.status(400).json({ error: 'Private, loopback, and reserved IP addresses are blocked.' });
      const start = performance.now();
      let hostnames: string[] = [];
      try {
        hostnames = await dns.reverse(ip);
      } catch {
        hostnames = [];
      }
      res.json({ ip, hostnames, durationMs: Math.round((performance.now() - start) * 100) / 100 });
    } catch (err) {
      sendError(res, err);
    }
  });

  // 5. DNS Propagation Checker (multi-resolver DoH)
  router.get('/dns-propagation', async (req, res) => {
    if (!enforceRate(req, res)) return;
    try {
      const host = sanitizeHostname(String(req.query.host || ''));
      const type = String(req.query.type || 'A').toUpperCase();
      if (!ALLOWED_DNS_TYPES.has(type)) {
        return res.status(400).json({ error: `Unsupported DNS record type: ${type}` });
      }
      const results = await Promise.all(
        DOH_RESOLVERS.map(async (r) => {
          const start = performance.now();
          try {
            const url = `${r.url}?name=${encodeURIComponent(host)}&type=${encodeURIComponent(type)}`;
            const resp = await fetch(url, {
              headers: { accept: 'application/dns-json' },
              signal: AbortSignal.timeout(4500),
            });
            const latencyMs = Math.round((performance.now() - start) * 100) / 100;
            if (!resp.ok) {
              return { resolver: r.name, ip: r.ip, status: 'error', latencyMs, answers: [], error: `HTTP ${resp.status}` };
            }
            const json = (await resp.json()) as { Status?: number; Answer?: Array<{ data: string; TTL: number; type: number }> };
            return {
              resolver: r.name,
              ip: r.ip,
              status: json.Status === 0 ? 'ok' : `rcode-${json.Status}`,
              latencyMs,
              answers: (json.Answer || []).map((a) => ({ value: a.data, ttl: a.TTL })),
            };
          } catch (e) {
            return {
              resolver: r.name,
              ip: r.ip,
              status: 'error',
              latencyMs: Math.round((performance.now() - start) * 100) / 100,
              answers: [],
              error: e instanceof Error ? e.message : 'Timeout',
            };
          }
        })
      );
      res.json({ host, type, results });
    } catch (err) {
      sendError(res, err);
    }
  });

  // 6. DNS Speed Test (real DoH latency benchmark)
  router.get('/dns-speed', async (req, res) => {
    if (!enforceRate(req, res)) return;
    try {
      const host = sanitizeHostname(String(req.query.host || 'example.com'));
      const results = await Promise.all(
        DOH_RESOLVERS.map(async (r) => {
          const start = performance.now();
          try {
            const resp = await fetch(`${r.url}?name=${encodeURIComponent(host)}&type=A`, {
              headers: { accept: 'application/dns-json' },
              signal: AbortSignal.timeout(4000),
            });
            const latencyMs = Math.round((performance.now() - start) * 100) / 100;
            if (!resp.ok) return { resolver: r.name, ip: r.ip, latencyMs: null, ok: false, error: `HTTP ${resp.status}` };
            await resp.json();
            return { resolver: r.name, ip: r.ip, latencyMs, ok: true };
          } catch (e) {
            return { resolver: r.name, ip: r.ip, latencyMs: null, ok: false, error: e instanceof Error ? e.message : 'Timeout' };
          }
        })
      );
      results.sort((a, b) => (a.latencyMs ?? 99999) - (b.latencyMs ?? 99999));
      res.json({ host, results });
    } catch (err) {
      sendError(res, err);
    }
  });

  // 7. WHOIS / RDAP Lookup (and Domain Age)
  router.get('/whois', async (req, res) => {
    if (!enforceRate(req, res)) return;
    try {
      const host = sanitizeHostname(String(req.query.domain || ''));
      if (net.isIP(host)) {
        return res.status(400).json({ error: 'Enter a domain name (e.g. example.com), not an IP address.' });
      }
      const endpoint = await resolveRdapEndpoint(host);
      const resp = await fetch(endpoint.url, {
        headers: {
          accept: 'application/rdap+json, application/json',
          'User-Agent': 'QuangToolbox/1.0',
        },
        signal: AbortSignal.timeout(6500),
      });
      if (resp.status === 404) {
        return res.status(404).json({ error: `Domain "${host}" was not found in RDAP records.` });
      }
      if (!resp.ok) {
        return res.status(502).json({ error: `RDAP registry returned HTTP ${resp.status}.` });
      }
      const rdap = (await resp.json()) as {
        ldhName?: string;
        handle?: string;
        status?: string[];
        events?: Array<{ eventAction: string; eventDate: string }>;
        nameservers?: Array<{ ldhName?: string }>;
        entities?: Array<{ roles?: string[]; vcardArray?: [string, Array<[string, Record<string, unknown>, string, string]>] }>;
      };
      const events = rdap.events || [];
      const getEvent = (action: string) => events.find((e) => e.eventAction === action)?.eventDate || null;
      const registrarEnt = (rdap.entities || []).find((e) => e.roles?.includes('registrar'));
      const fnEntry = registrarEnt?.vcardArray?.[1]?.find((row) => row[0] === 'fn');
      const registrar = fnEntry ? String(fnEntry[3]) : 'Unavailable';

      res.json({
        domain: rdap.ldhName || host,
        handle: rdap.handle || '',
        registrar,
        status: rdap.status || [],
        registeredAt: getEvent('registration'),
        updatedAt: getEvent('last changed') || getEvent('last update of RDAP database'),
        expiresAt: getEvent('expiration'),
        nameservers: (rdap.nameservers || []).map((n) => n.ldhName).filter(Boolean),
        source: endpoint.source,
      });
    } catch (err) {
      sendError(res, err, 502);
    }
  });

  // 8. Ping Test (TCP RTT probe — safe, zero shell execution)
  router.get('/ping', async (req, res) => {
    if (!enforceRate(req, res, true)) return;
    try {
      const resolved = await resolvePublicHost(String(req.query.host || ''));
      const portRaw = Number(req.query.port || 443);
      const port = Number.isInteger(portRaw) && portRaw >= 1 && portRaw <= 65535 ? portRaw : 443;
      const countRaw = Number(req.query.count || 4);
      const count = Math.min(6, Math.max(1, Number.isInteger(countRaw) ? countRaw : 4));

      const probes = [];
      for (let i = 0; i < count; i++) {
        const result = await tcpProbe(resolved.primaryIp, port, 3000);
        probes.push({ seq: i + 1, ...result });
      }

      const okRtts = probes.filter((p) => p.open).map((p) => p.rttMs);
      const minMs = okRtts.length ? Math.min(...okRtts) : null;
      const maxMs = okRtts.length ? Math.max(...okRtts) : null;
      const avgMs = okRtts.length ? Math.round((okRtts.reduce((a, b) => a + b, 0) / okRtts.length) * 100) / 100 : null;
      const jitterMs =
        okRtts.length > 1
          ? Math.round(
              (okRtts.slice(1).reduce((sum, v, i) => sum + Math.abs(v - okRtts[i]), 0) / (okRtts.length - 1)) * 100
            ) / 100
          : 0;
      const packetLossPct = Math.round(((count - okRtts.length) / count) * 100);

      res.json({
        hostname: resolved.hostname,
        ip: resolved.primaryIp,
        port,
        method: 'TCP RTT probe',
        probes,
        stats: { sent: count, received: okRtts.length, packetLossPct, minMs, avgMs, maxMs, jitterMs },
      });
    } catch (err) {
      sendError(res, err);
    }
  });

  // 9. Traceroute (honest stage timing; ICMP raw sockets unavailable in container)
  router.get('/timing', async (req, res) => {
    if (!enforceRate(req, res)) return;
    try {
      const { url, resolved } = await assertPublicUrlDns(String(req.query.url || ''));
      const port = url.port ? Number(url.port) : url.protocol === 'https:' ? 443 : 80;

      const t0 = performance.now();
      await dns.lookup(url.hostname, { all: false });
      const dnsMs = Math.round((performance.now() - t0) * 100) / 100;

      const tcp = await tcpProbe(resolved.primaryIp, port, 3500);

      const tFetchStart = performance.now();
      const resp = await fetch(url.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(6000),
      });
      const ttfbMs = Math.round((performance.now() - tFetchStart) * 100) / 100;
      const body = await readLimitedBody(resp, 128 * 1024);
      const totalMs = Math.round((performance.now() - t0) * 100) / 100;

      res.json({
        url: url.toString(),
        hostname: resolved.hostname,
        ip: resolved.primaryIp,
        port,
        status: resp.status,
        statusText: resp.statusText,
        dnsMs,
        tcpMs: tcp.open ? tcp.rttMs : null,
        ttfbMs,
        totalMs,
        bytes: body.bytes,
        rawIcmpNote: 'Containerized runtimes restrict raw ICMP traceroute packets. Displaying verified DNS, TCP handshake, TTFB, and total response timing stages.',
      });
    } catch (err) {
      sendError(res, err);
    }
  });

  // 10. Single Port Checker
  router.get('/port-check', async (req, res) => {
    if (!enforceRate(req, res, true)) return;
    try {
      const resolved = await resolvePublicHost(String(req.query.host || ''));
      const port = Number(req.query.port);
      if (!Number.isInteger(port) || port < 1 || port > 65535) {
        return res.status(400).json({ error: 'Port must be an integer between 1 and 65535.' });
      }
      const probe = await tcpProbe(resolved.primaryIp, port, 2500);
      res.json({ hostname: resolved.hostname, ip: resolved.primaryIp, port, ...probe });
    } catch (err) {
      sendError(res, err);
    }
  });

  // 11. Authorized Common Port Scanner (strictly capped to 15 ports on 1 public host)
  router.post('/port-scan', async (req, res) => {
    if (!enforceRate(req, res, true)) return;
    try {
      const { host, ports, authorized } = req.body as { host?: string; ports?: number[]; authorized?: boolean };
      if (authorized !== true) {
        return res.status(400).json({ error: 'Please confirm you own or are authorized to test the target host.' });
      }
      const resolved = await resolvePublicHost(String(host || ''));
      if (!Array.isArray(ports) || ports.length === 0) {
        return res.status(400).json({ error: 'Select at least one port to check.' });
      }
      const uniquePorts = Array.from(
        new Set(ports.map(Number).filter((p) => Number.isInteger(p) && p >= 1 && p <= 65535))
      ).slice(0, MAX_SCAN_PORTS);
      if (uniquePorts.length === 0) {
        return res.status(400).json({ error: 'No valid ports provided (1–65535).' });
      }

      const results = await Promise.all(
        uniquePorts.map(async (port) => {
          const probe = await tcpProbe(resolved.primaryIp, port, 2000);
          return { port, ...probe };
        })
      );
      res.json({ hostname: resolved.hostname, ip: resolved.primaryIp, maxPorts: MAX_SCAN_PORTS, results });
    } catch (err) {
      sendError(res, err);
    }
  });

  // 12. Speed Test endpoints (capped strictly at 5MB down / 2MB up)
  router.get('/speed-ping', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ts: Date.now() });
  });

  router.get('/speed-download', (req, res) => {
    if (!enforceRate(req, res, true)) return;
    const requested = Number(req.query.bytes || 1024 * 1024);
    const size = Math.min(MAX_DOWNLOAD_BYTES, Math.max(64 * 1024, Number.isFinite(requested) ? Math.floor(requested) : 1024 * 1024));
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Length', String(size));
    let sent = 0;
    while (sent < size) {
      const remaining = size - sent;
      res.write(remaining >= SPEED_CHUNK.length ? SPEED_CHUNK : SPEED_CHUNK.subarray(0, remaining));
      sent += Math.min(SPEED_CHUNK.length, remaining);
    }
    res.end();
  });

  router.post('/speed-upload', (req, res) => {
    if (!enforceRate(req, res, true)) return;
    let total = 0;
    let aborted = false;
    req.on('data', (buf: Buffer) => {
      total += buf.length;
      if (total > MAX_UPLOAD_BYTES && !aborted) {
        aborted = true;
        res.status(413).json({ error: 'Upload payload exceeds 2 MB cap.' });
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!aborted) res.json({ receivedBytes: total, ts: Date.now() });
    });
  });

  // 13. SSL Checker (real Node TLS handshake)
  router.get('/ssl', async (req, res) => {
    if (!enforceRate(req, res)) return;
    try {
      const resolved = await resolvePublicHost(String(req.query.host || ''));
      const portRaw = Number(req.query.port || 443);
      const port = Number.isInteger(portRaw) && portRaw >= 1 && portRaw <= 65535 ? portRaw : 443;
      const certInfo = await tlsInspect(resolved.hostname, resolved.primaryIp, port, 5500);
      res.json(certInfo);
    } catch (err) {
      sendError(res, err);
    }
  });

  // 14. HTTP Headers / Status / Uptime Probe
  router.get('/http-probe', async (req, res) => {
    if (!enforceRate(req, res)) return;
    try {
      const { url, resolved } = await assertPublicUrlDns(String(req.query.url || ''));
      const start = performance.now();
      const resp = await fetch(url.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(6000),
      });
      const latencyMs = Math.round((performance.now() - start) * 100) / 100;
      const headers: Record<string, string> = {};
      resp.headers.forEach((value, key) => {
        headers[key] = value;
      });
      res.json({
        url: url.toString(),
        ip: resolved.primaryIp,
        status: resp.status,
        statusText: resp.statusText,
        ok: resp.ok,
        latencyMs,
        headers,
      });
    } catch (err) {
      sendError(res, err);
    }
  });

  // 15. Redirect Chain Checker (re-validates SSRF on EVERY hop)
  router.get('/redirects', async (req, res) => {
    if (!enforceRate(req, res)) return;
    try {
      let currentUrl = String(req.query.url || '');
      const hops: Array<{ step: number; url: string; status: number; statusText: string; location: string | null; latencyMs: number }> = [];
      const visited = new Set<string>();

      for (let step = 1; step <= MAX_REDIRECT_HOPS; step++) {
        const { url } = await assertPublicUrlDns(currentUrl);
        if (visited.has(url.toString())) {
          hops.push({ step, url: url.toString(), status: 0, statusText: 'Redirect loop detected', location: null, latencyMs: 0 });
          break;
        }
        visited.add(url.toString());

        const start = performance.now();
        const resp = await fetch(url.toString(), {
          method: 'GET',
          redirect: 'manual',
          signal: AbortSignal.timeout(5000),
        });
        const latencyMs = Math.round((performance.now() - start) * 100) / 100;
        const location = resp.headers.get('location');

        hops.push({
          step,
          url: url.toString(),
          status: resp.status,
          statusText: resp.statusText,
          location,
          latencyMs,
        });

        if (resp.status >= 300 && resp.status < 400 && location) {
          currentUrl = new URL(location, url).toString();
        } else {
          break;
        }
      }

      res.json({ hops, finalUrl: hops[hops.length - 1]?.url || currentUrl });
    } catch (err) {
      sendError(res, err);
    }
  });

  // 16. CORS Checker
  router.post('/cors-check', async (req, res) => {
    if (!enforceRate(req, res)) return;
    try {
      const { url: rawUrl, origin, method } = req.body as { url?: string; origin?: string; method?: string };
      const { url } = await assertPublicUrlDns(String(rawUrl || ''));
      const testOrigin = String(origin || 'https://example.org').trim();
      if (!/^https?:\/\//i.test(testOrigin)) {
        return res.status(400).json({ error: 'Origin must start with http:// or https://.' });
      }
      const reqMethod = ALLOWED_HTTP_METHODS.has(String(method || 'GET').toUpperCase())
        ? String(method || 'GET').toUpperCase()
        : 'GET';

      const [preflight, actual] = await Promise.all([
        fetch(url.toString(), {
          method: 'OPTIONS',
          redirect: 'manual',
          headers: {
            Origin: testOrigin,
            'Access-Control-Request-Method': reqMethod,
          },
          signal: AbortSignal.timeout(5000),
        }),
        fetch(url.toString(), {
          method: reqMethod === 'OPTIONS' ? 'GET' : reqMethod,
          redirect: 'manual',
          headers: { Origin: testOrigin },
          signal: AbortSignal.timeout(5000),
        }),
      ]);

      const extractCors = (r: globalThis.Response) => {
        const out: Record<string, string> = {};
        r.headers.forEach((v, k) => {
          if (k.toLowerCase().startsWith('access-control-') || k.toLowerCase() === 'vary') {
            out[k] = v;
          }
        });
        return { status: r.status, headers: out };
      };

      res.json({
        url: url.toString(),
        origin: testOrigin,
        method: reqMethod,
        preflight: extractCors(preflight),
        actual: extractCors(actual),
      });
    } catch (err) {
      sendError(res, err);
    }
  });

  // 17. IP Blacklist (DNSBL) Checker
  router.get('/blacklist', async (req, res) => {
    if (!enforceRate(req, res, true)) return;
    try {
      const resolved = await resolvePublicHost(String(req.query.ip || ''));
      const targetIp = resolved.primaryIp;
      if (net.isIP(targetIp) !== 4) {
        return res.status(400).json({ error: 'DNSBL checks currently support IPv4 addresses or domains resolving to IPv4.' });
      }
      const reversed = targetIp.split('.').reverse().join('.');
      const checks = await Promise.all(
        DNSBL_LISTS.map(async (bl) => {
          const query = `${reversed}.${bl.zone}`;
          try {
            const addrs = await dns.resolve4(query);
            return { name: bl.name, zone: bl.zone, listed: addrs.length > 0, response: addrs.join(', '), status: 'checked' };
          } catch (e: unknown) {
            const code = (e as NodeJS.ErrnoException)?.code;
            if (code === 'ENOTFOUND' || code === 'ENODATA') {
              return { name: bl.name, zone: bl.zone, listed: false, response: 'Not listed', status: 'checked' };
            }
            return { name: bl.name, zone: bl.zone, listed: null, response: code || 'Lookup unavailable', status: 'unavailable' };
          }
        })
      );
      res.json({ target: resolved.hostname, ip: targetIp, checks });
    } catch (err) {
      sendError(res, err);
    }
  });

  // 18. Proxy Header Checker
  router.get('/proxy-check', async (req, res) => {
    if (!enforceRate(req, res)) return;
    const proxyHeaderNames = [
      'x-forwarded-for',
      'x-real-ip',
      'forwarded',
      'via',
      'x-proxy-id',
      'cf-connecting-ip',
      'cf-ipcountry',
      'true-client-ip',
      'client-ip',
    ];
    const detectedHeaders: Record<string, string> = {};
    for (const h of proxyHeaderNames) {
      const val = req.headers[h];
      if (val) detectedHeaders[h] = Array.isArray(val) ? val.join(', ') : val;
    }
    const clientIp = getClientIp(req);
    res.json({
      detectedIp: clientIp,
      isPublic: isPublicIp(clientIp),
      proxyHeadersFound: Object.keys(detectedHeaders),
      headers: detectedHeaders,
      note: 'Proxy/load-balancer headers reflect the path between your browser and this app server.',
    });
  });

  // 19. Custom HTTP Request Tester (SSRF-guarded, body/response capped)
  router.post('/http-request', async (req, res) => {
    if (!enforceRate(req, res, true)) return;
    try {
      const { url: rawUrl, method, headers, body } = req.body as {
        url?: string;
        method?: string;
        headers?: Record<string, string>;
        body?: string;
      };
      const { url } = await assertPublicUrlDns(String(rawUrl || ''));
      const reqMethod = String(method || 'GET').toUpperCase();
      if (!ALLOWED_HTTP_METHODS.has(reqMethod)) {
        return res.status(400).json({ error: `HTTP method "${reqMethod}" is not allowed.` });
      }
      const safeHeaders = sanitizeSafeHeaders(headers);
      let reqBody: string | undefined;
      if (body && reqMethod !== 'GET' && reqMethod !== 'HEAD') {
        if (Buffer.byteLength(body, 'utf8') > 256 * 1024) {
          return res.status(413).json({ error: 'Request body exceeds 256 KB limit.' });
        }
        reqBody = body;
      }

      const start = performance.now();
      const resp = await fetch(url.toString(), {
        method: reqMethod,
        redirect: 'manual',
        headers: safeHeaders,
        body: reqBody,
        signal: AbortSignal.timeout(7000),
      });
      const latencyMs = Math.round((performance.now() - start) * 100) / 100;
      const resHeaders: Record<string, string> = {};
      resp.headers.forEach((v, k) => {
        resHeaders[k] = v;
      });
      const payload = await readLimitedBody(resp, 512 * 1024);

      res.json({
        url: url.toString(),
        method: reqMethod,
        status: resp.status,
        statusText: resp.statusText,
        latencyMs,
        headers: resHeaders,
        body: payload.text,
        bytes: payload.bytes,
        truncated: payload.truncated,
      });
    } catch (err) {
      sendError(res, err);
    }
  });

  return router;
}
