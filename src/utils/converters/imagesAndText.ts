import { marked, type Token, type Tokens } from 'marked';
import UTIF from 'utif';
import heic2any from 'heic2any';
import {
  renderBlocksToPdf,
  renderImagesToPdf,
  type DocBlock,
  type DocThemeId,
  type FontChoiceId,
  type OrientationId,
  type PageSizeId,
  type PdfOutputResult,
} from './pdfRenderer';

function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error('Could not read file data.'));
    r.readAsDataURL(blob);
  });
}

function getImageSize(src: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth || img.width, height: img.naturalHeight || img.height });
    img.onerror = () => reject(new Error('Could not decode image dimensions.'));
    img.src = src;
  });
}

export async function convertRasterImageToPdf(
  file: File,
  opts?: {
    pageSize?: PageSizeId;
    orientation?: OrientationId;
    marginMm?: number;
    bgColor?: string;
    rotation?: number;
    fitMode?: 'contain' | 'cover';
  }
): Promise<PdfOutputResult> {
  const dataUrl = await readBlobAsDataUrl(file);
  const { width, height } = await getImageSize(dataUrl);
  return renderImagesToPdf(
    [{ src: dataUrl, width, height, rotation: opts?.rotation ?? 0 }],
    file.name,
    opts
  );
}

/**
 * Sanitizes an SVG string via DOMParser before rendering to a high-DPI canvas and exporting to PDF.
 */
export async function convertSvgToPdf(
  file: File,
  opts?: {
    pageSize?: PageSizeId;
    orientation?: OrientationId;
    marginMm?: number;
    bgColor?: string;
    scale?: number;
  }
): Promise<PdfOutputResult> {
  const raw = await file.text();
  const parser = new DOMParser();
  const doc = parser.parseFromString(raw, 'image/svg+xml');
  const parserError = doc.querySelector('parsererror');
  if (parserError) {
    throw new Error('Invalid SVG XML file.');
  }
  const svg = doc.documentElement;
  if (!svg || svg.tagName.toLowerCase() !== 'svg') {
    throw new Error('File does not contain a valid <svg> root element.');
  }

  // Remove active content and unsafe attributes
  svg.querySelectorAll('script, foreignObject, iframe, object, embed').forEach((el) => el.remove());
  svg.querySelectorAll('*').forEach((el) => {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      const val = attr.value.trim().toLowerCase();
      if (name.startsWith('on')) {
        el.removeAttribute(attr.name);
      } else if ((name === 'href' || name === 'xlink:href') && !val.startsWith('#') && !val.startsWith('data:image/')) {
        el.removeAttribute(attr.name);
      }
    }
  });

  const vb = svg.getAttribute('viewBox')?.split(/[\s,]+/).map(Number);
  const widthAttr = parseFloat(svg.getAttribute('width') || '');
  const heightAttr = parseFloat(svg.getAttribute('height') || '');
  const baseW = Number.isFinite(widthAttr) && widthAttr > 0 ? widthAttr : vb && vb.length === 4 && vb[2] > 0 ? vb[2] : 800;
  const baseH = Number.isFinite(heightAttr) && heightAttr > 0 ? heightAttr : vb && vb.length === 4 && vb[3] > 0 ? vb[3] : 600;
  const scale = Math.max(1, Math.min(4, opts?.scale ?? 2));
  svg.setAttribute('width', String(Math.round(baseW * scale)));
  svg.setAttribute('height', String(Math.round(baseH * scale)));

  const serialized = new XMLSerializer().serializeToString(svg);
  const svgBlob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
  const blobUrl = URL.createObjectURL(svgBlob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not rasterize SVG image.'));
      el.src = blobUrl;
    });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(baseW * scale));
    canvas.height = Math.max(1, Math.round(baseH * scale));
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = opts?.bgColor ?? '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const pngData = canvas.toDataURL('image/png');
    canvas.width = 0;
    canvas.height = 0;
    return renderImagesToPdf(
      [{ src: pngData, width: Math.round(baseW * scale), height: Math.round(baseH * scale) }],
      file.name,
      opts
    );
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}

export async function convertTiffToPdf(
  file: File,
  opts?: {
    pageSize?: PageSizeId;
    orientation?: OrientationId;
    marginMm?: number;
    bgColor?: string;
  }
): Promise<PdfOutputResult> {
  const buf = await file.arrayBuffer();
  const ifds = UTIF.decode(buf);
  if (!ifds || ifds.length === 0) {
    throw new Error('Could not decode any pages from this TIFF file.');
  }
  const items: { src: string; width: number; height: number }[] = [];
  for (const ifd of ifds) {
    UTIF.decodeImage(buf, ifd);
    const rgba = UTIF.toRGBA8(ifd);
    const w = ifd.width;
    const h = ifd.height;
    if (!w || !h) continue;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    const imageData = new ImageData(new Uint8ClampedArray(rgba), w, h);
    ctx.putImageData(imageData, 0, 0);
    items.push({ src: canvas.toDataURL('image/png'), width: w, height: h });
    canvas.width = 0;
    canvas.height = 0;
  }
  if (items.length === 0) throw new Error('TIFF file contained no readable image frames.');
  return renderImagesToPdf(items, file.name, opts);
}

export async function convertHeicToPdf(
  file: File,
  opts?: {
    pageSize?: PageSizeId;
    orientation?: OrientationId;
    marginMm?: number;
    bgColor?: string;
  }
): Promise<PdfOutputResult> {
  const converted = await heic2any({
    blob: file,
    toType: 'image/jpeg',
    quality: 0.92,
  });
  const blobs = Array.isArray(converted) ? converted : [converted];
  const items: { src: string; width: number; height: number }[] = [];
  for (const b of blobs) {
    const src = await readBlobAsDataUrl(b);
    const { width, height } = await getImageSize(src);
    items.push({ src, width, height });
  }
  return renderImagesToPdf(items, file.name, opts);
}

export async function convertTextToPdf(
  text: string,
  filename: string,
  opts?: {
    pageSize?: Exclude<PageSizeId, 'fit'>;
    orientation?: OrientationId;
    marginMm?: number;
    fontSizePt?: number;
    font?: FontChoiceId;
  }
): Promise<PdfOutputResult> {
  if (!text.trim()) throw new Error('Enter or upload some text before converting.');
  const blocks: DocBlock[] = text
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((p) => ({ type: 'paragraph' as const, text: p }));
  return renderBlocksToPdf(blocks, filename, {
    pageSize: opts?.pageSize ?? 'a4',
    orientation: opts?.orientation ?? 'portrait',
    marginMm: opts?.marginMm ?? 16,
    fontSizePt: opts?.fontSizePt ?? 11,
    font: opts?.font ?? 'sans',
    theme: 'classic',
  });
}

function stripInlineMarkdown(raw: string): string {
  return raw
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1')
    .replace(/(`+)([^`]+)\1/g, '$2')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/_([^_]+)_/g, '$1')
    .replace(/~~([^~]+)~~/g, '$1');
}

function markdownTokensToBlocks(tokens: Token[], out: DocBlock[], listDepth = 0) {
  for (const token of tokens) {
    switch (token.type) {
      case 'heading': {
        const h = token as Tokens.Heading;
        out.push({ type: 'heading', level: h.depth, text: stripInlineMarkdown(h.text) });
        break;
      }
      case 'paragraph': {
        const p = token as Tokens.Paragraph;
        const text = stripInlineMarkdown(p.text);
        if (text.trim()) out.push({ type: 'paragraph', text });
        break;
      }
      case 'code': {
        const c = token as Tokens.Code;
        out.push({ type: 'code', text: c.text });
        break;
      }
      case 'blockquote': {
        const b = token as Tokens.Blockquote;
        out.push({ type: 'quote', text: stripInlineMarkdown(b.text) });
        break;
      }
      case 'list': {
        const l = token as Tokens.List;
        l.items.forEach((item, idx) => {
          const nestedLists = item.tokens?.filter((t) => t.type === 'list') ?? [];
          const cleanText = stripInlineMarkdown(
            item.text.split('\n')[0] || item.text
          );
          out.push({
            type: 'listItem',
            text: cleanText,
            marker: l.ordered ? `${Number(l.start || 1) + idx}.` : '•',
            indent: listDepth,
          });
          if (nestedLists.length > 0) {
            markdownTokensToBlocks(nestedLists, out, listDepth + 1);
          }
        });
        break;
      }
      case 'table': {
        const tbl = token as Tokens.Table;
        const rows: string[][] = [
          tbl.header.map((c) => stripInlineMarkdown(c.text)),
          ...tbl.rows.map((r) => r.map((c) => stripInlineMarkdown(c.text))),
        ];
        out.push({ type: 'table', rows });
        break;
      }
      case 'hr':
        out.push({ type: 'hr' });
        break;
      default:
        break;
    }
  }
}

export async function convertMarkdownToPdf(
  markdown: string,
  filename: string,
  opts?: {
    pageSize?: Exclude<PageSizeId, 'fit'>;
    orientation?: OrientationId;
    theme?: DocThemeId;
    fontSizePt?: number;
  }
): Promise<PdfOutputResult> {
  if (!markdown.trim()) throw new Error('Enter or upload Markdown content before converting.');
  const tokens = marked.lexer(markdown, { gfm: true, breaks: true });
  const blocks: DocBlock[] = [];
  markdownTokensToBlocks(tokens, blocks);
  if (blocks.length === 0) throw new Error('No renderable Markdown content found.');
  return renderBlocksToPdf(blocks, filename, {
    pageSize: opts?.pageSize ?? 'a4',
    orientation: opts?.orientation ?? 'portrait',
    theme: opts?.theme ?? 'modern',
    fontSizePt: opts?.fontSizePt ?? 11,
  });
}
