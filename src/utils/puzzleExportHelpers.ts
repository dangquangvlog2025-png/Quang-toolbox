import { jsPDF } from 'jspdf';
import { addStudioAsset, getStudioProject } from './kdpStudioStore';
import { downloadBlob, downloadDataUrl, downloadTextFile } from './browser';

/**
 * Normalize text safely while preserving Vietnamese and Unicode letters.
 * Converts to uppercase NFC form without stripping diacritics unless asciiOnly is requested.
 */
export function normalizeUnicodeWord(input: string, asciiOnly = false): string {
  const nfc = input.normalize('NFC').trim();
  if (asciiOnly) {
    return nfc
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .replace(/[^A-Za-z]/g, '')
      .toUpperCase();
  }
  return nfc.replace(/[^\p{L}]/gu, '').toLocaleUpperCase('vi-VN');
}

export function splitUnicodeGraphemes(text: string): string[] {
  return Array.from(text.normalize('NFC'));
}

export function isAsciiWordOnly(text: string): boolean {
  return /^[A-Za-z]+$/.test(text.trim());
}

/**
 * Download an SVG string as an .svg file cleanly without raw DOM hacks.
 */
export function downloadSvgString(filename: string, svgContent: string): void {
  const safeName = filename.endsWith('.svg') ? filename : `${filename}.svg`;
  const blob = new Blob([svgContent], { type: 'image/svg+xml;charset=utf-8' });
  downloadBlob(safeName, blob);
}

/**
 * Convert an HTMLCanvasElement or SVG XML string into a crisp PNG data URL.
 */
export function canvasToPngDataUrl(canvas: HTMLCanvasElement): string {
  return canvas.toDataURL('image/png');
}

export function exportCanvasPng(filename: string, canvas: HTMLCanvasElement): void {
  const safeName = filename.endsWith('.png') ? filename : `${filename}.png`;
  downloadDataUrl(safeName, canvas.toDataURL('image/png'));
}

export function exportJsonData(filename: string, data: unknown): void {
  const safeName = filename.endsWith('.json') ? filename : `${filename}.json`;
  downloadTextFile(safeName, JSON.stringify(data, null, 2), 'application/json;charset=utf-8');
}

export function exportTxtData(filename: string, content: string): void {
  const safeName = filename.endsWith('.txt') ? filename : `${filename}.txt`;
  downloadTextFile(safeName, content, 'text/plain;charset=utf-8');
}

/**
 * Export paired puzzle + solution canvases as a multi-page Letter or KDP-trim PDF.
 */
export function exportPairedPuzzlePdf(
  filename: string,
  pages: Array<{ puzzleCanvas: HTMLCanvasElement; answerCanvas?: HTMLCanvasElement }>,
  opts?: { widthIn?: number; heightIn?: number }
): void {
  const project = getStudioProject();
  const widthIn = opts?.widthIn ?? project.trimWidthIn ?? 8.5;
  const heightIn = opts?.heightIn ?? project.trimHeightIn ?? 11;
  const wPt = Math.round(widthIn * 72);
  const hPt = Math.round(heightIn * 72);

  const pdf = new jsPDF({
    unit: 'pt',
    format: [wPt, hPt],
  });

  const allCanvases: HTMLCanvasElement[] = [];
  pages.forEach((p) => allCanvases.push(p.puzzleCanvas));
  pages.forEach((p) => {
    if (p.answerCanvas) allCanvases.push(p.answerCanvas);
  });

  allCanvases.forEach((canvas, idx) => {
    if (idx > 0) pdf.addPage([wPt, hPt]);
    const marginPt = Math.min(36, Math.round(wPt * 0.06));
    const availW = wPt - marginPt * 2;
    const availH = hPt - marginPt * 2;
    const ratio = Math.min(availW / canvas.width, availH / canvas.height);
    const drawW = canvas.width * ratio;
    const drawH = canvas.height * ratio;
    const x = (wPt - drawW) / 2;
    const y = (hPt - drawH) / 2;
    pdf.addImage(canvas.toDataURL('image/png'), 'PNG', x, y, drawW, drawH);
  });

  const safeName = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  pdf.save(safeName);
}

/**
 * Export arbitrary array of canvases as sequential PDF pages (useful for bulk Bingo cards or worksheets).
 */
export function exportCanvasesToPdf(
  filename: string,
  canvases: HTMLCanvasElement[],
  opts?: { widthIn?: number; heightIn?: number }
): void {
  if (canvases.length === 0) return;
  const widthIn = opts?.widthIn ?? 8.5;
  const heightIn = opts?.heightIn ?? 11;
  const wPt = Math.round(widthIn * 72);
  const hPt = Math.round(heightIn * 72);
  const pdf = new jsPDF({ unit: 'pt', format: [wPt, hPt] });

  canvases.forEach((canvas, idx) => {
    if (idx > 0) pdf.addPage([wPt, hPt]);
    const marginPt = Math.min(32, Math.round(wPt * 0.05));
    const availW = wPt - marginPt * 2;
    const availH = hPt - marginPt * 2;
    const ratio = Math.min(availW / canvas.width, availH / canvas.height);
    const drawW = canvas.width * ratio;
    const drawH = canvas.height * ratio;
    pdf.addImage(canvas.toDataURL('image/png'), 'PNG', (wPt - drawW) / 2, (hPt - drawH) / 2, drawW, drawH);
  });

  const safeName = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  pdf.save(safeName);
}

/**
 * Push a puzzle + optional answer canvas directly into the active KDP Interior Studio queue.
 */
export function queuePuzzleForKdpStudio(params: {
  sourceTool: string;
  title: string;
  puzzleCanvas: HTMLCanvasElement;
  answerCanvas?: HTMLCanvasElement;
}): string {
  const asset = addStudioAsset({
    sourceTool: params.sourceTool,
    title: params.title,
    kind: 'activity',
    dataUrl: params.puzzleCanvas.toDataURL('image/png'),
    ...(params.answerCanvas ? { answerDataUrl: params.answerCanvas.toDataURL('image/png') } : {}),
  });
  return asset.id;
}

/**
 * Create a clean high-contrast offscreen print canvas seeded with white paper background.
 */
export function createPrintCanvas(width = 1200, height = 1550): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  return { canvas, ctx };
}

/**
 * Helper to draw a standard header & footer onto printable puzzle canvases.
 */
export function drawPrintHeader(
  ctx: CanvasRenderingContext2D,
  width: number,
  title: string,
  subtitle?: string
): number {
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 36px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, width / 2, 72);

  if (subtitle) {
    ctx.fillStyle = '#475569';
    ctx.font = '600 18px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(subtitle, width / 2, 106);
    return 140;
  }
  return 115;
}
