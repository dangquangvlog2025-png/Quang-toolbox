import { marked } from 'marked';
import { formatHtml } from './codeFormatterAndMinifier';
import { formatXml, parseXml } from './xmlAndYamlEngine';
import { parseJsonWithPosition, parseCsvRows } from './jsonAndDataEngine';

// =============================================================================
// MARKDOWN SAFE RENDERER & HTML EXPORT
// =============================================================================

export function sanitizeRenderedHtml(html: string): string {
  // Remove dangerous tags completely (including inner bodies of script/style/iframe/object/embed)
  let clean = html
    .replace(/<(script|style|iframe|object|embed|form|meta|base|link)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|style|iframe|object|embed|form|meta|base|link)\b[^>]*\/?>/gi, '');

  // Strip inline event handlers (onclick=, onerror=, onload=, etc.)
  clean = clean.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');

  // Neutralize javascript:, vbscript:, and data:text/html URIs in href/src/xlink:href
  clean = clean.replace(
    /\s+(href|src|xlink:href)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/gi,
    (_full, attr: string, _rawVal: string, dQuoted?: string, sQuoted?: string, unQuoted?: string) => {
      const val = (dQuoted ?? sQuoted ?? unQuoted ?? '').trim();
      const lower = val.replace(/[\s\u0000-\u001F]+/g, '').toLowerCase();
      if (lower.startsWith('javascript:') || lower.startsWith('vbscript:') || lower.startsWith('data:text/html')) {
        return ` ${attr}="#"`;
      }
      return ` ${attr}="${val.replace(/"/g, '&quot;')}"`;
    }
  );

  return clean;
}

export function renderMarkdownSafely(markdown: string): { html: string; plainTextWords: number } {
  const rawHtml = marked.parse(markdown, { gfm: true, breaks: false, async: false }) as string;
  const html = sanitizeRenderedHtml(rawHtml);
  const textOnly = markdown.replace(/```[\s\S]*?```/g, ' ').replace(/[#*_`>\[\]()!-]/g, ' ').trim();
  const plainTextWords = textOnly ? textOnly.split(/\s+/).filter(Boolean).length : 0;
  return { html, plainTextWords };
}

export function buildExportableMarkdownHtml(markdown: string, title = 'Markdown Export'): string {
  const { html } = renderMarkdownSafely(markdown);
  const escapedTitle = title.replace(/[<>&"]/g, '');
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapedTitle}</title>
    <style>
      body { font-family: system-ui, -apple-system, sans-serif; max-width: 820px; margin: 40px auto; padding: 0 20px; color: #0f172a; line-height: 1.65; }
      pre, code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; background: #f1f5f9; border-radius: 6px; }
      pre { padding: 14px; overflow-x: auto; }
      code { padding: 2px 5px; font-size: 0.9em; }
      table { border-collapse: collapse; width: 100%; margin: 16px 0; }
      th, td { border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; }
      blockquote { border-left: 3px solid #94a3b8; margin: 16px 0; padding-left: 16px; color: #475569; }
    </style>
  </head>
  <body>
${html}
  </body>
</html>`;
}

// =============================================================================
// API RESPONSE FORMATTER
// =============================================================================

export type ResponseFormatType = 'auto' | 'json' | 'xml' | 'html' | 'csv' | 'text';

export interface FormattedApiResponse {
  ok: boolean;
  detectedType: Exclude<ResponseFormatType, 'auto'>;
  formatted: string;
  minified: string;
  stats: {
    bytes: number;
    lines: number;
    chars: number;
    summary: string;
  };
  error?: string;
}

export function formatApiResponsePayload(raw: string, hint: ResponseFormatType = 'auto'): FormattedApiResponse {
  const bytes = new Blob([raw]).size;
  const lines = raw ? raw.split('\n').length : 0;
  const chars = raw.length;

  if (!raw.trim()) {
    return {
      ok: false,
      detectedType: 'text',
      formatted: '',
      minified: '',
      stats: { bytes, lines, chars, summary: 'Empty response payload' },
      error: 'Paste an HTTP response payload to inspect and format.',
    };
  }

  let target: Exclude<ResponseFormatType, 'auto'> = hint === 'auto' ? 'text' : hint;
  const trimmed = raw.trim();

  if (hint === 'auto') {
    if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
      target = 'json';
    } else if (/^<!doctype\s+html/i.test(trimmed) || /^<html\b/i.test(trimmed)) {
      target = 'html';
    } else if (trimmed.startsWith('<')) {
      target = 'xml';
    } else if (trimmed.includes(',') && trimmed.includes('\n')) {
      target = 'csv';
    } else {
      target = 'text';
    }
  }

  if (target === 'json') {
    const parsed = parseJsonWithPosition(raw);
    if (!parsed.ok) {
      return {
        ok: false,
        detectedType: 'json',
        formatted: raw,
        minified: raw,
        stats: { bytes, lines, chars, summary: 'Invalid JSON payload' },
        error: parsed.error.message,
      };
    }
    const summary = Array.isArray(parsed.value)
      ? `JSON Array (${parsed.value.length} items)`
      : parsed.value && typeof parsed.value === 'object'
      ? `JSON Object (${Object.keys(parsed.value as Record<string, unknown>).length} keys)`
      : `JSON ${typeof parsed.value}`;
    return {
      ok: true,
      detectedType: 'json',
      formatted: JSON.stringify(parsed.value, null, 2),
      minified: JSON.stringify(parsed.value),
      stats: { bytes, lines, chars, summary },
    };
  }

  if (target === 'xml') {
    const parsed = parseXml(raw);
    if (!parsed.ok) {
      return {
        ok: false,
        detectedType: 'xml',
        formatted: raw,
        minified: raw,
        stats: { bytes, lines, chars, summary: 'Malformed XML' },
        error: `${parsed.error?.message} (Line ${parsed.error?.line})`,
      };
    }
    const fmt = formatXml(raw, '2');
    return {
      ok: true,
      detectedType: 'xml',
      formatted: fmt.output,
      minified: raw.replace(/>\s+</g, '><').trim(),
      stats: { bytes, lines, chars, summary: `XML document (root: <${parsed.root?.name}>)` },
    };
  }

  if (target === 'html') {
    const fmt = formatHtml(raw, '2');
    return {
      ok: fmt.ok,
      detectedType: 'html',
      formatted: fmt.output,
      minified: raw.replace(/>\s+</g, '><').trim(),
      stats: { bytes, lines, chars, summary: 'HTML markup payload' },
      error: fmt.error?.message,
    };
  }

  if (target === 'csv') {
    const csv = parseCsvRows(raw);
    return {
      ok: csv.ok,
      detectedType: 'csv',
      formatted: raw.trim(),
      minified: raw.trim(),
      stats: {
        bytes,
        lines,
        chars,
        summary: csv.ok ? `CSV table (${csv.rows.length} rows, ${csv.rows[0]?.length || 0} columns)` : 'Malformed CSV',
      },
      error: csv.error,
    };
  }

  return {
    ok: true,
    detectedType: 'text',
    formatted: raw,
    minified: raw.replace(/\s+/g, ' ').trim(),
    stats: { bytes, lines, chars, summary: 'Plain text response' },
  };
}
