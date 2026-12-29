import { jsPDF } from 'jspdf';
import { PDFDocument } from 'pdf-lib';

export type PageSizeId = 'a4' | 'letter' | 'legal' | 'fit';
export type OrientationId = 'portrait' | 'landscape';
export type DocThemeId = 'classic' | 'modern' | 'compact';
export type FontChoiceId = 'sans' | 'serif' | 'mono';

export interface PdfOutputResult {
  blob: Blob;
  filename: string;
  pageCount: number;
  sizeBytes: number;
}

export type DocBlock =
  | { type: 'heading'; level: number; text: string }
  | { type: 'paragraph'; text: string; bold?: boolean; italic?: boolean }
  | { type: 'quote'; text: string }
  | { type: 'code'; text: string }
  | { type: 'listItem'; text: string; marker: string; indent?: number }
  | { type: 'table'; rows: string[][] }
  | { type: 'image'; src: string; alt?: string; maxHeight?: number }
  | { type: 'hr' }
  | { type: 'pageBreak' };

export interface SpreadsheetSheet {
  name: string;
  rows: string[][];
}

export interface SlideData {
  title: string;
  bullets: string[];
  images: { src: string; x?: number; y?: number; w?: number; h?: number }[];
  notes?: string;
}

export const PAGE_SIZES_MM: Record<Exclude<PageSizeId, 'fit'>, { w: number; h: number }> = {
  a4: { w: 210, h: 297 },
  letter: { w: 215.9, h: 279.4 },
  legal: { w: 215.9, h: 355.6 },
};

const DPI_W_PX = 1240; // ~150 DPI for A4 width

export function getPagePixels(
  pageSize: Exclude<PageSizeId, 'fit'>,
  orientation: OrientationId
): { w: number; h: number; mmW: number; mmH: number } {
  const base = PAGE_SIZES_MM[pageSize];
  const mmW = orientation === 'portrait' ? base.w : base.h;
  const mmH = orientation === 'portrait' ? base.h : base.w;
  const scale = DPI_W_PX / Math.max(210, base.w);
  return {
    w: Math.round(mmW * scale),
    h: Math.round(mmH * scale),
    mmW,
    mmH,
  };
}

export function sanitizeOutputFilename(inputName: string): string {
  const stripped = inputName.replace(/\.[^.]+$/, '');
  const safe = stripped
    .replace(/[<>:"/\\|?*\x00-\x1F]+/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
  return `${safe || 'converted'}.pdf`;
}

function getFontFamilyCss(choice: FontChoiceId): string {
  if (choice === 'serif') return 'Georgia, "Times New Roman", "Noto Serif", serif';
  if (choice === 'mono') return '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';
  return '"DM Sans", "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
}

function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  const paragraphs = text.replace(/\r\n/g, '\n').split('\n');
  for (const para of paragraphs) {
    if (!para.trim()) {
      lines.push('');
      continue;
    }
    const words = para.split(/(\s+)/);
    let current = '';
    for (const part of words) {
      if (!part) continue;
      const test = current + part;
      if (ctx.measureText(test).width > maxWidth && current.trim().length > 0) {
        lines.push(current.trimEnd());
        current = part.trimStart();
        // Handle extremely long single tokens (URLs, hashes)
        while (ctx.measureText(current).width > maxWidth && current.length > 1) {
          let cut = current.length - 1;
          while (cut > 1 && ctx.measureText(current.slice(0, cut)).width > maxWidth) {
            cut--;
          }
          lines.push(current.slice(0, cut));
          current = current.slice(cut);
        }
      } else {
        current = test;
      }
    }
    if (current.trim().length > 0 || current === '') {
      lines.push(current.trimEnd());
    }
  }
  return lines;
}

async function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  if (!src) return null;
  if (!src.startsWith('data:image/') && !src.startsWith('blob:')) return null;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function flushCanvasToPdf(
  pdf: jsPDF | null,
  canvas: HTMLCanvasElement,
  mmW: number,
  mmH: number,
  orientation: OrientationId,
  pageSize: Exclude<PageSizeId, 'fit'>
): jsPDF {
  const doc = pdf ?? new jsPDF({ orientation, unit: 'mm', format: pageSize });
  if (pdf) {
    doc.addPage(pageSize, orientation);
  }
  doc.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, mmW, mmH);
  return doc;
}

export async function renderBlocksToPdf(
  blocks: DocBlock[],
  filename: string,
  opts?: {
    pageSize?: Exclude<PageSizeId, 'fit'>;
    orientation?: OrientationId;
    marginMm?: number;
    fontSizePt?: number;
    font?: FontChoiceId;
    theme?: DocThemeId;
    headerTitle?: string;
  }
): Promise<PdfOutputResult> {
  const pageSize = opts?.pageSize ?? 'a4';
  const orientation = opts?.orientation ?? 'portrait';
  const theme = opts?.theme ?? 'classic';
  const fontChoice = opts?.font ?? 'sans';
  const marginMm = opts?.marginMm ?? 16;
  const fontSizePx = Math.round(((opts?.fontSizePt ?? 11) / 11) * 21);

  const { w: pageW, h: pageH, mmW, mmH } = getPagePixels(pageSize, orientation);
  const pxPerMm = pageW / mmW;
  const padX = Math.round(marginMm * pxPerMm);
  const padTop = Math.round(marginMm * pxPerMm);
  const padBottom = Math.round((marginMm + 6) * pxPerMm);
  const contentW = Math.max(120, pageW - padX * 2);

  const bodyFont = getFontFamilyCss(fontChoice);
  const headFont =
    theme === 'classic'
      ? 'Georgia, "Times New Roman", serif'
      : '"Plus Jakarta Sans", "DM Sans", system-ui, sans-serif';
  const monoFont = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';
  const accent = theme === 'modern' ? '#1e3a5f' : theme === 'compact' ? '#0f172a' : '#334155';

  const makePage = () => {
    const c = document.createElement('canvas');
    c.width = pageW;
    c.height = pageH;
    const cx = c.getContext('2d')!;
    cx.fillStyle = '#ffffff';
    cx.fillRect(0, 0, pageW, pageH);
    cx.textBaseline = 'top';
    if (theme === 'modern') {
      cx.fillStyle = accent;
      cx.fillRect(0, 0, pageW, 12);
    }
    return { canvas: c, ctx: cx };
  };

  let { canvas, ctx } = makePage();
  let pdf: jsPDF | null = null;
  let pageCount = 1;
  let y = padTop;

  const drawFooter = () => {
    ctx.save();
    ctx.fillStyle = '#94a3b8';
    ctx.font = `400 15px ${bodyFont}`;
    ctx.textAlign = 'center';
    ctx.fillText(`Page ${pageCount}`, pageW / 2, pageH - Math.round(padBottom * 0.62));
    ctx.restore();
  };

  const nextPage = () => {
    drawFooter();
    pdf = flushCanvasToPdf(pdf, canvas, mmW, mmH, orientation, pageSize);
    pageCount++;
    const np = makePage();
    canvas = np.canvas;
    ctx = np.ctx;
    y = padTop;
  };

  const ensureSpace = (needed: number) => {
    if (y + needed > pageH - padBottom && y > padTop + 10) {
      nextPage();
    }
  };

  if (opts?.headerTitle) {
    ctx.fillStyle = accent;
    ctx.font = `700 ${Math.round(fontSizePx * 1.45)}px ${headFont}`;
    const hLines = wrapTextLines(ctx, opts.headerTitle, contentW);
    for (const l of hLines) {
      ensureSpace(fontSizePx * 1.8);
      ctx.fillText(l, padX, y);
      y += fontSizePx * 1.75;
    }
    ctx.strokeStyle = theme === 'modern' ? accent : '#e2e8f0';
    ctx.lineWidth = theme === 'modern' ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(padX, y + 4);
    ctx.lineTo(padX + contentW, y + 4);
    ctx.stroke();
    y += 26;
  }

  for (const block of blocks) {
    if (block.type === 'pageBreak') {
      nextPage();
      continue;
    }

    if (block.type === 'hr') {
      ensureSpace(26);
      y += 10;
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(padX, y);
      ctx.lineTo(padX + contentW, y);
      ctx.stroke();
      y += 18;
      continue;
    }

    if (block.type === 'heading') {
      const sizeScale = block.level === 1 ? 1.75 : block.level === 2 ? 1.4 : block.level === 3 ? 1.18 : 1.05;
      const fs = Math.round(fontSizePx * sizeScale);
      const lineH = Math.round(fs * 1.32);
      ctx.font = `700 ${fs}px ${headFont}`;
      const lines = wrapTextLines(ctx, block.text, contentW);
      y += block.level <= 2 ? 16 : 10;
      ensureSpace(lineH * Math.min(2, lines.length));
      ctx.fillStyle = block.level === 1 ? '#0f172a' : accent;
      for (const l of lines) {
        ensureSpace(lineH);
        ctx.fillText(l, padX, y);
        y += lineH;
      }
      if (block.level === 1 && theme === 'modern') {
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(padX, y + 4, contentW, 2);
        y += 10;
      }
      y += 8;
      continue;
    }

    if (block.type === 'paragraph') {
      const weight = block.bold ? '700' : '400';
      const style = block.italic ? 'italic' : 'normal';
      ctx.font = `${style} ${weight} ${fontSizePx}px ${bodyFont}`;
      const lineH = Math.round(fontSizePx * (theme === 'compact' ? 1.38 : 1.54));
      const lines = wrapTextLines(ctx, block.text, contentW);
      ctx.fillStyle = '#1e293b';
      for (const l of lines) {
        ensureSpace(lineH);
        if (l) ctx.fillText(l, padX, y);
        y += lineH;
      }
      y += theme === 'compact' ? 7 : 12;
      continue;
    }

    if (block.type === 'quote') {
      const fs = Math.max(15, Math.round(fontSizePx * 0.96));
      const lineH = Math.round(fs * 1.48);
      ctx.font = `italic 400 ${fs}px ${bodyFont}`;
      const lines = wrapTextLines(ctx, block.text, contentW - 36);
      for (const l of lines) {
        ensureSpace(lineH);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(padX, y - 2, contentW, lineH + 2);
        ctx.fillStyle = accent;
        ctx.fillRect(padX, y - 2, 5, lineH + 2);
        ctx.fillStyle = '#475569';
        ctx.fillText(l, padX + 20, y);
        y += lineH;
      }
      y += 12;
      continue;
    }

    if (block.type === 'code') {
      const fs = Math.max(13, Math.round(fontSizePx * 0.8));
      const lineH = Math.round(fs * 1.46);
      ctx.font = `400 ${fs}px ${monoFont}`;
      const lines = wrapTextLines(ctx, block.text, contentW - 32);
      ensureSpace(Math.min(lineH * 3, lineH * lines.length) + 16);
      y += 4;
      for (let i = 0; i < lines.length; i++) {
        ensureSpace(lineH + 6);
        const topPad = i === 0 ? 8 : 0;
        const botPad = i === lines.length - 1 ? 8 : 0;
        ctx.fillStyle = '#f1f5f9';
        ctx.fillRect(padX, y - topPad, contentW, lineH + topPad + botPad);
        ctx.fillStyle = '#0f172a';
        ctx.fillText(lines[i], padX + 16, y);
        y += lineH;
      }
      y += 16;
      continue;
    }

    if (block.type === 'listItem') {
      const indentPx = (block.indent ?? 0) * 28;
      const startX = padX + indentPx + 24;
      const lineH = Math.round(fontSizePx * (theme === 'compact' ? 1.36 : 1.48));
      ctx.font = `400 ${fontSizePx}px ${bodyFont}`;
      const lines = wrapTextLines(ctx, block.text, contentW - indentPx - 24);
      ctx.fillStyle = '#1e293b';
      for (let i = 0; i < lines.length; i++) {
        ensureSpace(lineH);
        if (i === 0) {
          ctx.fillStyle = accent;
          ctx.font = `700 ${fontSizePx}px ${bodyFont}`;
          ctx.fillText(block.marker, padX + indentPx + 2, y);
          ctx.fillStyle = '#1e293b';
          ctx.font = `400 ${fontSizePx}px ${bodyFont}`;
        }
        ctx.fillText(lines[i], startX, y);
        y += lineH;
      }
      y += theme === 'compact' ? 4 : 6;
      continue;
    }

    if (block.type === 'table') {
      const rows = block.rows;
      if (!rows.length) continue;
      const cols = Math.max(1, ...rows.map((r) => r.length));
      const colW = contentW / cols;
      const fs = Math.max(12, Math.min(18, Math.round(fontSizePx * 0.84)));
      const cellPad = 9;
      const lineH = Math.round(fs * 1.35);

      for (let rIdx = 0; rIdx < rows.length; rIdx++) {
        const row = rows[rIdx];
        const isHead = rIdx === 0;
        ctx.font = `${isHead ? '700' : '400'} ${fs}px ${bodyFont}`;
        const cellLines = Array.from({ length: cols }, (_, cIdx) =>
          wrapTextLines(ctx, String(row[cIdx] ?? ''), Math.max(24, colW - cellPad * 2))
        );
        const maxLines = Math.max(1, ...cellLines.map((cl) => Math.min(8, cl.length)));
        const rowH = maxLines * lineH + cellPad * 2;
        ensureSpace(rowH);

        if (isHead) {
          ctx.fillStyle = theme === 'modern' ? accent : '#f1f5f9';
          ctx.fillRect(padX, y, contentW, rowH);
        } else if (rIdx % 2 === 0) {
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(padX, y, contentW, rowH);
        }

        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1;
        for (let cIdx = 0; cIdx < cols; cIdx++) {
          const cx = padX + cIdx * colW;
          ctx.strokeRect(cx, y, colW, rowH);
          ctx.fillStyle = isHead && theme === 'modern' ? '#ffffff' : '#0f172a';
          const lines = cellLines[cIdx].slice(0, 8);
          for (let li = 0; li < lines.length; li++) {
            ctx.fillText(lines[li], cx + cellPad, y + cellPad + li * lineH);
          }
        }
        y += rowH;
      }
      y += 14;
      continue;
    }

    if (block.type === 'image') {
      const img = await loadImageSafe(block.src);
      if (!img) continue;
      const maxH = block.maxHeight ?? Math.round((pageH - padTop - padBottom) * 0.65);
      const scale = Math.min(1, contentW / img.width, maxH / img.height);
      const dw = Math.max(1, Math.round(img.width * scale));
      const dh = Math.max(1, Math.round(img.height * scale));
      ensureSpace(dh + 16);
      ctx.drawImage(img, padX, y, dw, dh);
      y += dh + 16;
    }
  }

  drawFooter();
  pdf = flushCanvasToPdf(pdf, canvas, mmW, mmH, orientation, pageSize);
  const outBlob = pdf.output('blob');
  return {
    blob: outBlob,
    filename: sanitizeOutputFilename(filename),
    pageCount,
    sizeBytes: outBlob.size,
  };
}

export async function renderImagesToPdf(
  items: { src: string; width: number; height: number; rotation?: number }[],
  filename: string,
  opts?: {
    pageSize?: PageSizeId;
    orientation?: OrientationId;
    marginMm?: number;
    bgColor?: string;
    fitMode?: 'contain' | 'cover';
  }
): Promise<PdfOutputResult> {
  if (items.length === 0) throw new Error('No images to convert.');
  const pageSize = opts?.pageSize ?? 'a4';
  const orientation = opts?.orientation ?? 'portrait';
  const marginMm = opts?.marginMm ?? 8;
  const bgColor = opts?.bgColor ?? '#ffffff';
  const fitMode = opts?.fitMode ?? 'contain';

  let pdf: jsPDF | null = null;
  let pageCount = 0;

  for (const item of items) {
    const img = await loadImageSafe(item.src);
    if (!img) continue;
    const rot = ((item.rotation ?? 0) % 360 + 360) % 360;
    const swap = rot === 90 || rot === 270;
    const effW = swap ? img.height : img.width;
    const effH = swap ? img.width : img.height;

    const canvas = document.createElement('canvas');
    let mmW: number;
    let mmH: number;
    let pageOrientation: OrientationId = orientation;

    if (pageSize === 'fit') {
      const pxToMm = 25.4 / 96;
      mmW = Math.max(20, effW * pxToMm);
      mmH = Math.max(20, effH * pxToMm);
      pageOrientation = mmW >= mmH ? 'landscape' : 'portrait';
      const maxDim = 2000;
      const sc = Math.min(1, maxDim / Math.max(effW, effH));
      canvas.width = Math.max(1, Math.round(effW * sc));
      canvas.height = Math.max(1, Math.round(effH * sc));
    } else {
      const dims = getPagePixels(pageSize, orientation);
      canvas.width = dims.w;
      canvas.height = dims.h;
      mmW = dims.mmW;
      mmH = dims.mmH;
    }

    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const padPx = pageSize === 'fit' ? 0 : Math.round((marginMm / mmW) * canvas.width);
    const boxW = Math.max(1, canvas.width - padPx * 2);
    const boxH = Math.max(1, canvas.height - padPx * 2);
    const sc =
      fitMode === 'cover'
        ? Math.max(boxW / effW, boxH / effH)
        : Math.min(boxW / effW, boxH / effH);

    ctx.save();
    ctx.beginPath();
    ctx.rect(padPx, padPx, boxW, boxH);
    ctx.clip();
    ctx.translate(padPx + boxW / 2, padPx + boxH / 2);
    ctx.rotate((rot * Math.PI) / 180);
    ctx.drawImage(img, -(img.width * sc) / 2, -(img.height * sc) / 2, img.width * sc, img.height * sc);
    ctx.restore();

    if (!pdf) {
      pdf = new jsPDF({
        orientation: pageOrientation,
        unit: 'mm',
        format: pageSize === 'fit' ? [mmW, mmH] : pageSize,
      });
    } else {
      pdf.addPage(pageSize === 'fit' ? [mmW, mmH] : pageSize, pageOrientation);
    }
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, mmW, mmH);
    canvas.width = 0;
    canvas.height = 0;
    pageCount++;
  }

  if (!pdf || pageCount === 0) throw new Error('Failed to decode any images.');
  const blob = pdf.output('blob');
  return {
    blob,
    filename: sanitizeOutputFilename(filename),
    pageCount,
    sizeBytes: blob.size,
  };
}

export async function renderSheetsToPdf(
  sheets: SpreadsheetSheet[],
  filename: string,
  opts?: {
    selectedSheets?: string[];
    orientation?: OrientationId;
    pageSize?: Exclude<PageSizeId, 'fit'>;
    fitToPage?: boolean;
    scalePct?: number;
  }
): Promise<PdfOutputResult> {
  const orientation = opts?.orientation ?? 'landscape';
  const pageSize = opts?.pageSize ?? 'a4';
  const fitToPage = opts?.fitToPage ?? true;
  const scaleFactor = Math.max(0.4, Math.min(1.5, (opts?.scalePct ?? 100) / 100));
  const active = sheets.filter((s) =>
    opts?.selectedSheets && opts.selectedSheets.length > 0
      ? opts.selectedSheets.includes(s.name)
      : true
  );
  if (active.length === 0) throw new Error('No sheets selected for export.');

  const { w: pageW, h: pageH, mmW, mmH } = getPagePixels(pageSize, orientation);
  const padX = 48;
  const padTop = 52;
  const padBottom = 56;
  const contentW = pageW - padX * 2;
  const font = '"DM Sans", system-ui, sans-serif';

  let pdf: jsPDF | null = null;
  let pageCount = 0;

  for (const sheet of active) {
    const rows = sheet.rows.filter((r) => r.some((c) => c.trim() !== ''));
    const maxCols = Math.max(1, ...rows.map((r) => r.length));
    const fsBase = Math.round(14 * scaleFactor);
    const fs = fitToPage
      ? Math.max(9, Math.min(fsBase, Math.floor((contentW / Math.max(1, maxCols)) * 0.14)))
      : fsBase;
    const rowH = Math.max(20, Math.round(fs * 2.1));
    const colW = fitToPage ? contentW / maxCols : Math.max(90, Math.round(130 * scaleFactor));
    const visibleCols = fitToPage ? maxCols : Math.max(1, Math.floor(contentW / colW));

    const makeCanvas = () => {
      const c = document.createElement('canvas');
      c.width = pageW;
      c.height = pageH;
      const cx = c.getContext('2d')!;
      cx.fillStyle = '#ffffff';
      cx.fillRect(0, 0, pageW, pageH);
      cx.textBaseline = 'middle';
      cx.fillStyle = '#0f172a';
      cx.font = `700 20px ${font}`;
      cx.fillText(sheet.name, padX, padTop - 22);
      return { c, cx };
    };

    let { c, cx } = makeCanvas();
    let y = padTop;

    const pushPage = () => {
      pageCount++;
      cx.fillStyle = '#94a3b8';
      cx.font = `400 13px ${font}`;
      cx.textAlign = 'center';
      cx.fillText(`${sheet.name} · Page ${pageCount}`, pageW / 2, pageH - 26);
      cx.textAlign = 'left';
      pdf = flushCanvasToPdf(pdf, c, mmW, mmH, orientation, pageSize);
      c.width = 0;
      c.height = 0;
    };

    if (rows.length === 0) {
      cx.fillStyle = '#64748b';
      cx.font = `400 15px ${font}`;
      cx.fillText('(Empty sheet)', padX, y + 18);
      pushPage();
      continue;
    }

    for (let rIdx = 0; rIdx < rows.length; rIdx++) {
      if (y + rowH > pageH - padBottom) {
        pushPage();
        const np = makeCanvas();
        c = np.c;
        cx = np.cx;
        y = padTop;
      }
      const isHead = rIdx === 0;
      cx.fillStyle = isHead ? '#1e3a5f' : rIdx % 2 === 0 ? '#f8fafc' : '#ffffff';
      cx.fillRect(padX, y, Math.min(contentW, visibleCols * colW), rowH);
      cx.font = `${isHead ? '700' : '400'} ${fs}px ${font}`;

      for (let cIdx = 0; cIdx < visibleCols; cIdx++) {
        const x = padX + cIdx * colW;
        cx.strokeStyle = '#cbd5e1';
        cx.lineWidth = 1;
        cx.strokeRect(x, y, colW, rowH);
        const val = String(rows[rIdx][cIdx] ?? '');
        cx.save();
        cx.beginPath();
        cx.rect(x + 4, y, colW - 8, rowH);
        cx.clip();
        cx.fillStyle = isHead ? '#ffffff' : '#0f172a';
        cx.fillText(val, x + 6, y + rowH / 2);
        cx.restore();
      }
      y += rowH;
    }
    pushPage();
  }

  const outPdf = pdf as jsPDF | null;
  if (!outPdf || pageCount === 0) throw new Error('Could not render spreadsheet.');
  const blob = outPdf.output('blob');
  return {
    blob,
    filename: sanitizeOutputFilename(filename),
    pageCount,
    sizeBytes: blob.size,
  };
}

export async function renderSlidesToPdf(
  slides: SlideData[],
  filename: string,
  opts?: { pageSize?: Exclude<PageSizeId, 'fit'>; orientation?: OrientationId }
): Promise<PdfOutputResult> {
  if (slides.length === 0) throw new Error('No slides found in presentation.');
  const orientation = opts?.orientation ?? 'landscape';
  const pageSize = opts?.pageSize ?? 'a4';
  const { w: pageW, h: pageH, mmW, mmH } = getPagePixels(pageSize, orientation);
  const font = '"Plus Jakarta Sans", "DM Sans", system-ui, sans-serif';
  const bodyFont = '"DM Sans", system-ui, sans-serif';

  let pdf: jsPDF | null = null;

  for (let idx = 0; idx < slides.length; idx++) {
    const slide = slides[idx];
    const c = document.createElement('canvas');
    c.width = pageW;
    c.height = pageH;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, pageW, pageH);
    ctx.fillStyle = '#1e3a5f';
    ctx.fillRect(0, 0, pageW, 14);
    ctx.textBaseline = 'top';

    const padX = 76;
    const maxW = pageW - padX * 2;
    let y = 68;

    ctx.fillStyle = '#0f172a';
    ctx.font = `700 38px ${font}`;
    const tLines = wrapTextLines(ctx, slide.title || `Slide ${idx + 1}`, maxW);
    for (const l of tLines.slice(0, 2)) {
      ctx.fillText(l, padX, y);
      y += 48;
    }

    ctx.fillStyle = '#1e3a5f';
    ctx.fillRect(padX, y + 6, 120, 4);
    y += 36;

    const hasImages = slide.images.length > 0;
    const textMaxW = hasImages ? Math.round(maxW * 0.56) : maxW;

    ctx.fillStyle = '#334155';
    ctx.font = `400 24px ${bodyFont}`;
    for (const b of slide.bullets) {
      if (!b.trim()) continue;
      const lines = wrapTextLines(ctx, b, textMaxW - 28);
      for (let li = 0; li < lines.length; li++) {
        if (y > pageH - 80) break;
        if (li === 0) {
          ctx.fillStyle = '#1e3a5f';
          ctx.fillText('•', padX, y);
          ctx.fillStyle = '#334155';
        }
        ctx.fillText(lines[li], padX + 26, y);
        y += 34;
      }
      y += 10;
    }

    if (hasImages) {
      const imgX = padX + Math.round(maxW * 0.6);
      const imgBoxW = maxW - Math.round(maxW * 0.6);
      let imgY = 160;
      const slotH = Math.max(160, Math.floor((pageH - 240) / Math.min(2, slide.images.length)));
      for (const im of slide.images.slice(0, 2)) {
        const el = await loadImageSafe(im.src);
        if (!el) continue;
        const sc = Math.min(imgBoxW / el.width, (slotH - 16) / el.height);
        ctx.drawImage(el, imgX, imgY, el.width * sc, el.height * sc);
        imgY += el.height * sc + 20;
      }
    }

    ctx.fillStyle = '#94a3b8';
    ctx.font = `500 16px ${bodyFont}`;
    ctx.textAlign = 'right';
    ctx.fillText(`${idx + 1} / ${slides.length}`, pageW - padX, pageH - 44);
    ctx.textAlign = 'left';

    pdf = flushCanvasToPdf(pdf, c, mmW, mmH, orientation, pageSize);
    c.width = 0;
    c.height = 0;
  }

  const blob = pdf!.output('blob');
  return {
    blob,
    filename: sanitizeOutputFilename(filename),
    pageCount: slides.length,
    sizeBytes: blob.size,
  };
}

/**
 * Safely parses HTML into structured DocBlock items using DOMParser without executing scripts or mounting untrusted DOM.
 */
export function htmlToDocBlocks(html: string, imageMap?: Record<string, string>): DocBlock[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  // Strip active/dangerous elements completely
  doc.querySelectorAll('script, style, iframe, object, embed, noscript, meta, link').forEach((el) => el.remove());

  const blocks: DocBlock[] = [];

  const resolveImg = (raw: string | null): string | null => {
    if (!raw) return null;
    if (raw.startsWith('data:image/')) return raw;
    if (imageMap) {
      const key = raw.replace(/^\.?\//, '');
      if (imageMap[key]) return imageMap[key];
      const base = key.split('/').pop() || '';
      if (imageMap[base]) return imageMap[base];
    }
    return null;
  };

  const walk = (node: Node, listDepth = 0) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const t = (node.textContent || '').replace(/\s+/g, ' ').trim();
      if (t) blocks.push({ type: 'paragraph', text: t });
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as Element;
    const tag = el.tagName.toLowerCase();

    if (/^h[1-6]$/.test(tag)) {
      const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (t) blocks.push({ type: 'heading', level: Number(tag[1]), text: t });
      return;
    }
    if (tag === 'hr') {
      blocks.push({ type: 'hr' });
      return;
    }
    if (tag === 'img') {
      const src = resolveImg(el.getAttribute('src'));
      if (src) blocks.push({ type: 'image', src, alt: el.getAttribute('alt') || '' });
      return;
    }
    if (tag === 'pre') {
      const t = (el.textContent || '').trimEnd();
      if (t) blocks.push({ type: 'code', text: t });
      return;
    }
    if (tag === 'blockquote') {
      const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (t) blocks.push({ type: 'quote', text: t });
      return;
    }
    if (tag === 'table') {
      const rows: string[][] = [];
      el.querySelectorAll('tr').forEach((tr) => {
        const cells: string[] = [];
        tr.querySelectorAll('th, td').forEach((cell) => {
          cells.push((cell.textContent || '').replace(/\s+/g, ' ').trim());
        });
        if (cells.length > 0) rows.push(cells);
      });
      if (rows.length > 0) blocks.push({ type: 'table', rows });
      return;
    }
    if (tag === 'ul' || tag === 'ol') {
      let idx = 1;
      Array.from(el.children).forEach((child) => {
        if (child.tagName.toLowerCase() === 'li') {
          const nested = Array.from(child.children).filter(
            (c) => c.tagName.toLowerCase() === 'ul' || c.tagName.toLowerCase() === 'ol'
          );
          const clone = child.cloneNode(true) as Element;
          clone.querySelectorAll('ul, ol').forEach((n) => n.remove());
          const t = (clone.textContent || '').replace(/\s+/g, ' ').trim();
          if (t) {
            blocks.push({
              type: 'listItem',
              text: t,
              marker: tag === 'ol' ? `${idx++}.` : '•',
              indent: listDepth,
            });
          }
          nested.forEach((n) => walk(n, listDepth + 1));
        }
      });
      return;
    }
    if (tag === 'p') {
      // Capture inline images inside paragraphs
      el.querySelectorAll('img').forEach((im) => {
        const src = resolveImg(im.getAttribute('src'));
        if (src) blocks.push({ type: 'image', src, alt: im.getAttribute('alt') || '' });
      });
      const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (t) {
        const isBold = el.querySelector('strong, b')?.textContent?.trim() === t;
        blocks.push({ type: 'paragraph', text: t, bold: isBold });
      }
      return;
    }
    Array.from(el.childNodes).forEach((child) => walk(child, listDepth));
  };

  walk(doc.body);
  return blocks;
}

export async function mergePdfBlobs(
  results: PdfOutputResult[],
  outputName: string
): Promise<PdfOutputResult> {
  const merged = await PDFDocument.create();
  for (const res of results) {
    const bytes = await res.blob.arrayBuffer();
    const doc = await PDFDocument.load(bytes);
    const copied = await merged.copyPages(doc, doc.getPageIndices());
    copied.forEach((p) => merged.addPage(p));
  }
  const outBytes = await merged.save();
  const blob = new Blob([outBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
  return {
    blob,
    filename: sanitizeOutputFilename(outputName),
    pageCount: merged.getPageCount(),
    sizeBytes: blob.size,
  };
}
