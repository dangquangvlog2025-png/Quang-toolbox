import { Router, type Request, type Response } from 'express';
import {
  assertPublicUrlDns,
  createRateLimiter,
  readLimitedBody,
} from './ssrfGuard.ts';

const MAX_REDIRECT_HOPS = 5;
const MAX_HTML_BYTES = 768 * 1024;
const MAX_CSS_BYTES = 384 * 1024;
const MAX_EXTERNAL_STYLESHEETS = 3;
const FETCH_TIMEOUT_MS = 7000;

const checkColorExtractRate = createRateLimiter(12, 60_000);

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) return fwd.split(',')[0].trim();
  return req.socket.remoteAddress || 'unknown';
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(Number.isFinite(n) ? n : 0)));
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [clampByte(r), clampByte(g), clampByte(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function hslToRgb(h: number, s: number, l: number): { r: number; g: number; b: number } {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(100, s)) / 100;
  const light = Math.max(0, Math.min(100, l)) / 100;
  if (sat === 0) {
    const v = clampByte(light * 255);
    return { r: v, g: v, b: v };
  }
  const c = (1 - Math.abs(2 * light - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = light - c / 2;
  let rp = 0;
  let gp = 0;
  let bp = 0;
  if (hue < 60) { rp = c; gp = x; }
  else if (hue < 120) { rp = x; gp = c; }
  else if (hue < 180) { gp = c; bp = x; }
  else if (hue < 240) { gp = x; bp = c; }
  else if (hue < 300) { rp = x; bp = c; }
  else { rp = c; bp = x; }
  return {
    r: clampByte((rp + m) * 255),
    g: clampByte((gp + m) * 255),
    b: clampByte((bp + m) * 255),
  };
}

function parseColorTokenToHex(token: string): string | null {
  const clean = token.trim();
  if (clean.startsWith('#')) {
    const hexBody = clean.slice(1);
    if (/^[0-9a-fA-F]{3}$/.test(hexBody) || /^[0-9a-fA-F]{4}$/.test(hexBody)) {
      const r = parseInt(hexBody[0] + hexBody[0], 16);
      const g = parseInt(hexBody[1] + hexBody[1], 16);
      const b = parseInt(hexBody[2] + hexBody[2], 16);
      return rgbToHex(r, g, b);
    }
    if (/^[0-9a-fA-F]{6}$/.test(hexBody) || /^[0-9a-fA-F]{8}$/.test(hexBody)) {
      return `#${hexBody.slice(0, 6).toUpperCase()}`;
    }
    return null;
  }

  const rgbMatch = clean.match(
    /^rgba?\(\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})(?:\s*[,/]\s*[\d.%]+)?\s*\)$/i
  );
  if (rgbMatch) {
    const r = Number(rgbMatch[1]);
    const g = Number(rgbMatch[2]);
    const b = Number(rgbMatch[3]);
    if (r <= 255 && g <= 255 && b <= 255) {
      return rgbToHex(r, g, b);
    }
    return null;
  }

  const hslMatch = clean.match(
    /^hsla?\(\s*([-+]?\d*\.?\d+)(?:deg)?\s*[,\s]\s*(\d{1,3})%\s*[,\s]\s*(\d{1,3})%(?:\s*[,/]\s*[\d.%]+)?\s*\)$/i
  );
  if (hslMatch) {
    const h = Number(hslMatch[1]);
    const s = Number(hslMatch[2]);
    const l = Number(hslMatch[3]);
    if (s <= 100 && l <= 100) {
      const { r, g, b } = hslToRgb(h, s, l);
      return rgbToHex(r, g, b);
    }
    return null;
  }

  return null;
}

type RoleKind = 'background' | 'text' | 'border' | 'css-variable' | 'other';

function classifyCssProperty(propName: string): RoleKind {
  const p = propName.trim().toLowerCase();
  if (p.startsWith('--')) return 'css-variable';
  if (p === 'color' || p === 'fill' || p === 'text-decoration-color') return 'text';
  if (p.includes('background') || p === 'accent-color') return 'background';
  if (p.includes('border') || p.includes('outline') || p === 'stroke' || p.includes('shadow')) return 'border';
  return 'other';
}

interface ColorTallies {
  hex: string;
  count: number;
  roles: Set<RoleKind>;
}

function scanStylesText(cssText: string, map: Map<string, ColorTallies>, defaultRole: RoleKind = 'other') {
  // Scan CSS declaration-style "property: value;" first for role classification
  const declRegex = /([a-zA-Z_-][a-zA-Z0-9_-]*)\s*:\s*([^;}{]{1,350})/g;
  const colorTokenRegex = /#[0-9a-fA-F]{3,8}\b|rgba?\([^)]{3,60}\)|hsla?\([^)]{3,60}\)/gi;

  let m: RegExpExecArray | null;
  while ((m = declRegex.exec(cssText)) !== null) {
    const role = classifyCssProperty(m[1]);
    const value = m[2];
    const tokens = value.match(colorTokenRegex);
    if (!tokens) continue;
    for (const tok of tokens) {
      const hex = parseColorTokenToHex(tok);
      if (!hex) continue;
      const entry = map.get(hex);
      if (entry) {
        entry.count += 1;
        entry.roles.add(role);
      } else {
        map.set(hex, { hex, count: 1, roles: new Set([role]) });
      }
    }
  }

  // Fallback sweep if CSS lacked colons or had raw tokens (e.g. meta theme-color / SVG attributes)
  if (defaultRole !== 'other') {
    const rawTokens = cssText.match(colorTokenRegex);
    if (rawTokens) {
      for (const tok of rawTokens) {
        const hex = parseColorTokenToHex(tok);
        if (!hex) continue;
        const entry = map.get(hex);
        if (entry) {
          entry.count += 1;
          entry.roles.add(defaultRole);
        } else {
          map.set(hex, { hex, count: 1, roles: new Set([defaultRole]) });
        }
      }
    }
  }
}

async function safeFetchPublicResource(
  rawUrl: string,
  acceptHeader: string,
  maxBytes: number
): Promise<{ finalUrl: string; status: number; contentType: string; body: string; truncated: boolean }> {
  let currentUrl = rawUrl;
  const visited = new Set<string>();

  for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop++) {
    const { url } = await assertPublicUrlDns(currentUrl);
    const canonical = url.toString();
    if (visited.has(canonical)) {
      throw new Error('Redirect loop detected while fetching the URL.');
    }
    visited.add(canonical);

    const resp = await fetch(canonical, {
      method: 'GET',
      redirect: 'manual',
      headers: {
        'User-Agent': 'QuangToolboxColorInspector/1.0',
        Accept: acceptHeader,
      },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    if (resp.status >= 300 && resp.status < 400) {
      const location = resp.headers.get('location');
      if (!location) {
        throw new Error(`Website returned redirect status ${resp.status} without a Location header.`);
      }
      if (hop === MAX_REDIRECT_HOPS) {
        throw new Error(`Exceeded maximum redirect hops (${MAX_REDIRECT_HOPS}).`);
      }
      currentUrl = new URL(location, canonical).toString();
      continue;
    }

    if (resp.status === 401 || resp.status === 403) {
      throw new Error(`Website denied access (HTTP ${resp.status}). Private or protected pages cannot be inspected.`);
    }
    if (!resp.ok) {
      throw new Error(`Website responded with HTTP ${resp.status} (${resp.statusText || 'Error'}).`);
    }

    const contentType = (resp.headers.get('content-type') || '').toLowerCase();
    const { text, truncated } = await readLimitedBody(resp, maxBytes);
    return {
      finalUrl: canonical,
      status: resp.status,
      contentType,
      body: text,
      truncated,
    };
  }

  throw new Error('Exceeded maximum redirect limit.');
}

export function createColorRouter(): Router {
  const router = Router();

  router.get('/extract-website', async (req: Request, res: Response) => {
    const clientIp = getClientIp(req);
    const verdict = checkColorExtractRate(clientIp);
    res.setHeader('X-RateLimit-Limit', '12');
    if (!verdict.allowed) {
      res.setHeader('Retry-After', String(verdict.retryAfterSec));
      res.status(429).json({
        error: `Too many extraction requests. Please wait ${verdict.retryAfterSec}s before trying again.`,
      });
      return;
    }

    try {
      const rawUrl = String(req.query.url || '').trim();
      const page = await safeFetchPublicResource(
        rawUrl,
        'text/html,text/css,application/xhtml+xml;q=0.9,*/*;q=0.5',
        MAX_HTML_BYTES
      );

      const tallies = new Map<string, ColorTallies>();

      if (page.contentType.includes('text/css')) {
        scanStylesText(page.body, tallies);
      } else {
        // 1. <style> blocks
        const styleBlocks = page.body.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi);
        for (const match of styleBlocks) {
          scanStylesText(match[1], tallies);
        }

        // 2. Inline style="..." attributes
        const inlineStyles = page.body.matchAll(/\sstyle\s*=\s*(?:"([^"]{1,600})"|'([^']{1,600})')/gi);
        for (const match of inlineStyles) {
          scanStylesText(match[1] || match[2] || '', tallies);
        }

        // 3. <meta name="theme-color" content="...">
        const themeMetas = page.body.matchAll(
          /<meta[^>]+name=["']theme-color["'][^>]+content=["']([^"']+)["']/gi
        );
        for (const match of themeMetas) {
          scanStylesText(`background: ${match[1]};`, tallies);
        }

        // 4. HTML legacy bgcolor / SVG fill & stroke attributes
        const svgAttrs = page.body.matchAll(/\b(fill|stroke|bgcolor)\s*=\s*["']([^"']{3,40})["']/gi);
        for (const match of svgAttrs) {
          scanStylesText(`${match[1]}: ${match[2]};`, tallies);
        }

        // 5. External linked stylesheets (up to 3, SSRF-validated per URL)
        const stylesheetHrefs: string[] = [];
        const linkTags = page.body.matchAll(/<link\b([^>]+)>/gi);
        for (const tagMatch of linkTags) {
          if (stylesheetHrefs.length >= MAX_EXTERNAL_STYLESHEETS) break;
          const attrs = tagMatch[1];
          if (!/\brel\s*=\s*["'][^"']*stylesheet[^"']*["']/i.test(attrs)) continue;
          const hrefMatch = attrs.match(/\bhref\s*=\s*(?:"([^"]+)"|'([^']+)')/i);
          const rawHref = hrefMatch?.[1] || hrefMatch?.[2];
          if (!rawHref || rawHref.startsWith('data:')) continue;
          try {
            const resolvedCssUrl = new URL(rawHref, page.finalUrl).toString();
            if (!stylesheetHrefs.includes(resolvedCssUrl)) {
              stylesheetHrefs.push(resolvedCssUrl);
            }
          } catch {
            // Skip malformed stylesheet URL
          }
        }

        let stylesheetsScanned = 0;
        for (const cssUrl of stylesheetHrefs) {
          try {
            const cssResp = await safeFetchPublicResource(cssUrl, 'text/css,*/*;q=0.1', MAX_CSS_BYTES);
            scanStylesText(cssResp.body, tallies);
            stylesheetsScanned++;
          } catch {
            // Skip inaccessible external stylesheets gracefully
          }
        }

        const totalOccurrences = Array.from(tallies.values()).reduce((sum, x) => sum + x.count, 0);
        const colors = Array.from(tallies.values())
          .sort((a, b) => b.count - a.count)
          .slice(0, 60)
          .map((item) => ({
            hex: item.hex,
            count: item.count,
            percentage: totalOccurrences > 0 ? Math.round((item.count / totalOccurrences) * 1000) / 10 : 0,
            roles: Array.from(item.roles),
          }));

        res.json({
          url: page.finalUrl,
          status: page.status,
          truncated: page.truncated,
          stylesheetsScanned,
          totalOccurrences,
          uniqueColors: tallies.size,
          colors,
        });
        return;
      }

      const totalOccurrences = Array.from(tallies.values()).reduce((sum, x) => sum + x.count, 0);
      const colors = Array.from(tallies.values())
        .sort((a, b) => b.count - a.count)
        .slice(0, 60)
        .map((item) => ({
          hex: item.hex,
          count: item.count,
          percentage: totalOccurrences > 0 ? Math.round((item.count / totalOccurrences) * 1000) / 10 : 0,
          roles: Array.from(item.roles),
        }));

      res.json({
        url: page.finalUrl,
        status: page.status,
        truncated: page.truncated,
        stylesheetsScanned: 1,
        totalOccurrences,
        uniqueColors: tallies.size,
        colors,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to extract colors from this URL.';
      res.status(400).json({ error: msg });
    }
  });

  return router;
}
