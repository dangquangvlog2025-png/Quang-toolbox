import JSZip from 'jszip';
import mammoth from 'mammoth';
import {
  htmlToDocBlocks,
  renderBlocksToPdf,
  renderImagesToPdf,
  renderSheetsToPdf,
  renderSlidesToPdf,
  type DocBlock,
  type OrientationId,
  type PageSizeId,
  type PdfOutputResult,
  type SlideData,
  type SpreadsheetSheet,
} from './pdfRenderer';

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function guessMimeFromName(name: string): string {
  const ext = name.split('.').pop()?.toLowerCase() || '';
  if (ext === 'png') return 'image/png';
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'gif') return 'image/gif';
  if (ext === 'bmp') return 'image/bmp';
  return 'application/octet-stream';
}

export async function isOle2CompoundFile(file: File): Promise<boolean> {
  const head = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  return (
    head.length >= 4 &&
    head[0] === 0xd0 &&
    head[1] === 0xcf &&
    head[2] === 0x11 &&
    head[3] === 0xe0
  );
}

export async function isZipFile(file: File): Promise<boolean> {
  const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  return head.length >= 2 && head[0] === 0x50 && head[1] === 0x4b;
}

function colLettersToIndex(ref: string): number {
  const match = ref.match(/^([A-Z]+)/i);
  if (!match) return 0;
  const letters = match[1].toUpperCase();
  let idx = 0;
  for (let i = 0; i < letters.length; i++) {
    idx = idx * 26 + (letters.charCodeAt(i) - 64);
  }
  return idx - 1;
}

function resolveZipPath(baseFile: string, target: string): string {
  if (target.startsWith('/')) return target.slice(1);
  const parts = baseFile.split('/').slice(0, -1);
  for (const seg of target.split('/')) {
    if (!seg || seg === '.') continue;
    if (seg === '..') parts.pop();
    else parts.push(seg);
  }
  return parts.join('/');
}

/**
 * DOCX -> PDF using mammoth (preserves headings, lists, tables, bold/italic, and embedded images).
 */
export async function convertDocxToPdf(
  file: File,
  opts?: { pageSize?: Exclude<PageSizeId, 'fit'>; orientation?: OrientationId }
): Promise<PdfOutputResult> {
  if (await isOle2CompoundFile(file)) {
    throw new Error(
      'This file is a legacy binary Microsoft Word (.doc) document, which requires a server-side LibreOffice backend to preserve full layout. Save it as .docx to convert directly in your browser.'
    );
  }
  const buf = await file.arrayBuffer();
  const result = await mammoth.convertToHtml(
    { arrayBuffer: buf },
    {
      convertImage: mammoth.images.imgElement((image) =>
        image.read('base64').then((b64) => ({
          src: `data:${image.contentType};base64,${b64}`,
        }))
      ),
    }
  );
  const blocks = htmlToDocBlocks(result.value);
  if (blocks.length === 0) throw new Error('No readable content found in this DOCX file.');
  return renderBlocksToPdf(blocks, file.name, {
    pageSize: opts?.pageSize ?? 'a4',
    orientation: opts?.orientation ?? 'portrait',
    theme: 'modern',
  });
}

/**
 * Parses .xlsx workbooks safely via JSZip + DOMParser (no vulnerable legacy spreadsheet dependencies).
 */
export async function parseXlsxSheets(file: File): Promise<SpreadsheetSheet[]> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const parser = new DOMParser();

  // Shared strings
  const sharedStrings: string[] = [];
  const ssFile = zip.file('xl/sharedStrings.xml');
  if (ssFile) {
    const doc = parser.parseFromString(await ssFile.async('string'), 'application/xml');
    doc.querySelectorAll('si').forEach((si) => {
      const texts = Array.from(si.querySelectorAll('t')).map((t) => t.textContent || '');
      sharedStrings.push(texts.join(''));
    });
  }

  // Workbook relationships
  const relMap: Record<string, string> = {};
  const relsFile = zip.file('xl/_rels/workbook.xml.rels');
  if (relsFile) {
    const doc = parser.parseFromString(await relsFile.async('string'), 'application/xml');
    doc.querySelectorAll('Relationship').forEach((rel) => {
      const id = rel.getAttribute('Id');
      const target = rel.getAttribute('Target');
      if (id && target) {
        relMap[id] = resolveZipPath('xl/workbook.xml', target);
      }
    });
  }

  const wbFile = zip.file('xl/workbook.xml');
  if (!wbFile) throw new Error('Invalid XLSX file: missing xl/workbook.xml.');
  const wbDoc = parser.parseFromString(await wbFile.async('string'), 'application/xml');
  const sheetEls = Array.from(wbDoc.getElementsByTagNameNS('*', 'sheet'));
  const sheets: SpreadsheetSheet[] = [];

  for (let i = 0; i < sheetEls.length; i++) {
    const el = sheetEls[i];
    const name = el.getAttribute('name') || `Sheet ${i + 1}`;
    const rId =
      el.getAttribute('r:id') ||
      el.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') ||
      '';
    const path = relMap[rId] || `xl/worksheets/sheet${i + 1}.xml`;
    const sf = zip.file(path);
    if (!sf) continue;
    const sDoc = parser.parseFromString(await sf.async('string'), 'application/xml');
    const rowEls = Array.from(sDoc.getElementsByTagNameNS('*', 'row'));
    const rows: string[][] = [];

    for (const rowEl of rowEls.slice(0, 500)) {
      const rowArr: string[] = [];
      const cells = Array.from(rowEl.getElementsByTagNameNS('*', 'c'));
      for (const c of cells) {
        const ref = c.getAttribute('r') || '';
        const colIdx = ref ? colLettersToIndex(ref) : rowArr.length;
        const type = c.getAttribute('t') || '';
        let val = '';
        if (type === 's') {
          const idx = Number(c.getElementsByTagNameNS('*', 'v')[0]?.textContent || '-1');
          val = idx >= 0 && sharedStrings[idx] !== undefined ? sharedStrings[idx] : '';
        } else if (type === 'inlineStr') {
          val = Array.from(c.getElementsByTagNameNS('*', 't'))
            .map((t) => t.textContent || '')
            .join('');
        } else if (type === 'b') {
          val = c.getElementsByTagNameNS('*', 'v')[0]?.textContent === '1' ? 'TRUE' : 'FALSE';
        } else {
          val = c.getElementsByTagNameNS('*', 'v')[0]?.textContent || '';
        }
        while (rowArr.length <= colIdx) rowArr.push('');
        rowArr[colIdx] = val;
      }
      rows.push(rowArr.slice(0, 40));
    }
    sheets.push({ name, rows });
  }

  if (sheets.length === 0) throw new Error('No worksheets found inside XLSX archive.');
  return sheets;
}

/**
 * Parses OpenDocument Spreadsheet (.ods) safely via JSZip + DOMParser.
 */
export async function parseOdsSheets(file: File): Promise<SpreadsheetSheet[]> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const contentFile = zip.file('content.xml');
  if (!contentFile) throw new Error('Invalid ODS file: missing content.xml.');
  const doc = new DOMParser().parseFromString(await contentFile.async('string'), 'application/xml');
  const tableEls = Array.from(doc.getElementsByTagNameNS('*', 'table'));
  const sheets: SpreadsheetSheet[] = [];

  for (let i = 0; i < tableEls.length; i++) {
    const tbl = tableEls[i];
    const name = tbl.getAttribute('table:name') || `Sheet ${i + 1}`;
    const rows: string[][] = [];
    const rowEls = Array.from(tbl.getElementsByTagNameNS('*', 'table-row'));
    for (const rEl of rowEls.slice(0, 500)) {
      const cells = Array.from(rEl.children).filter((c) => c.localName === 'table-cell' || c.localName === 'covered-table-cell');
      const rowArr: string[] = [];
      for (const cell of cells) {
        const repeat = Math.min(20, Number(cell.getAttribute('table:number-columns-repeated') || '1') || 1);
        const text = Array.from(cell.getElementsByTagNameNS('*', 'p'))
          .map((p) => (p.textContent || '').trim())
          .join(' ')
          .trim();
        for (let r = 0; r < repeat; r++) {
          if (rowArr.length >= 40) break;
          rowArr.push(text);
        }
      }
      while (rowArr.length > 0 && rowArr[rowArr.length - 1] === '') rowArr.pop();
      if (rowArr.length > 0) rows.push(rowArr);
    }
    sheets.push({ name, rows });
  }
  if (sheets.length === 0) throw new Error('No tables found in this ODS spreadsheet.');
  return sheets;
}

/**
 * Parses spreadsheets across .xlsx, .ods, and XML/HTML/TSV-saved .xls (honestly rejecting binary BIFF8 .xls).
 */
export async function parseSpreadsheetFile(file: File): Promise<SpreadsheetSheet[]> {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  if (ext === 'ods') return parseOdsSheets(file);
  if (await isZipFile(file)) {
    const zip = await JSZip.loadAsync(await file.arrayBuffer());
    if (zip.file('xl/workbook.xml')) return parseXlsxSheets(file);
    if (zip.file('content.xml')) return parseOdsSheets(file);
  }
  if (await isOle2CompoundFile(file)) {
    throw new Error(
      'Legacy binary Excel (.xls BIFF8) files require a server-side LibreOffice backend. Save the workbook as .xlsx or .ods to convert directly in your browser.'
    );
  }
  // Check for SpreadsheetML XML / HTML table / TSV exported with .xls extension
  const text = await file.text();
  if (/<table[\s>]/i.test(text)) {
    const doc = new DOMParser().parseFromString(text, 'text/html');
    const tables = Array.from(doc.querySelectorAll('table'));
    if (tables.length > 0) {
      return tables.map((tbl, idx) => ({
        name: `Sheet ${idx + 1}`,
        rows: Array.from(tbl.querySelectorAll('tr')).map((tr) =>
          Array.from(tr.querySelectorAll('th, td')).map((td) => (td.textContent || '').trim())
        ),
      }));
    }
  }
  if (/<Row[\s>]/i.test(text) && /<Data[\s>]/i.test(text)) {
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    const ws = Array.from(doc.getElementsByTagNameNS('*', 'Worksheet'));
    if (ws.length > 0) {
      return ws.map((w, idx) => ({
        name: w.getAttribute('ss:Name') || `Sheet ${idx + 1}`,
        rows: Array.from(w.getElementsByTagNameNS('*', 'Row')).map((r) =>
          Array.from(r.getElementsByTagNameNS('*', 'Data')).map((d) => (d.textContent || '').trim())
        ),
      }));
    }
  }
  throw new Error('Unsupported or invalid spreadsheet format.');
}

export async function convertSpreadsheetToPdf(
  file: File,
  opts?: {
    selectedSheets?: string[];
    orientation?: OrientationId;
    pageSize?: Exclude<PageSizeId, 'fit'>;
    fitToPage?: boolean;
    scalePct?: number;
  }
): Promise<PdfOutputResult> {
  const sheets = await parseSpreadsheetFile(file);
  return renderSheetsToPdf(sheets, file.name, opts);
}

/**
 * PPTX -> PDF via JSZip + DOMParser (extracts slide title, body text, and embedded media images).
 */
export async function convertPptxToPdf(
  file: File,
  opts?: { pageSize?: Exclude<PageSizeId, 'fit'>; orientation?: OrientationId }
): Promise<PdfOutputResult> {
  if (await isOle2CompoundFile(file)) {
    throw new Error(
      'Legacy binary PowerPoint (.ppt) files require a server-side LibreOffice backend. Save the presentation as .pptx or .odp to convert directly in your browser.'
    );
  }
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const parser = new DOMParser();
  const slidePaths = Object.keys(zip.files)
    .filter((p) => /^ppt\/slides\/slide\d+\.xml$/i.test(p))
    .sort((a, b) => {
      const na = Number(a.match(/slide(\d+)\.xml/i)?.[1] || 0);
      const nb = Number(b.match(/slide(\d+)\.xml/i)?.[1] || 0);
      return na - nb;
    });

  if (slidePaths.length === 0) throw new Error('No slides found inside PPTX archive.');
  const slides: SlideData[] = [];

  for (const sp of slidePaths) {
    const xmlStr = await zip.file(sp)!.async('string');
    const doc = parser.parseFromString(xmlStr, 'application/xml');
    const shapes = Array.from(doc.getElementsByTagNameNS('*', 'sp'));
    const textBlocks: string[] = [];
    for (const shp of shapes) {
      const paras = Array.from(shp.getElementsByTagNameNS('*', 'p'));
      for (const p of paras) {
        const line = Array.from(p.getElementsByTagNameNS('*', 't'))
          .map((t) => t.textContent || '')
          .join('')
          .trim();
        if (line) textBlocks.push(line);
      }
    }

    // Embedded images via slide relationships
    const relsPath = sp.replace('ppt/slides/', 'ppt/slides/_rels/') + '.rels';
    const images: { src: string }[] = [];
    const relsFile = zip.file(relsPath);
    if (relsFile) {
      const rDoc = parser.parseFromString(await relsFile.async('string'), 'application/xml');
      const rels = Array.from(rDoc.getElementsByTagNameNS('*', 'Relationship'));
      for (const rel of rels) {
        const target = rel.getAttribute('Target') || '';
        const type = rel.getAttribute('Type') || '';
        if (type.endsWith('/image') || /\.(png|jpe?g|webp|gif)$/i.test(target)) {
          const imgPath = resolveZipPath(sp, target);
          const f = zip.file(imgPath);
          if (f) {
            const bytes = await f.async('uint8array');
            const mime = guessMimeFromName(imgPath);
            if (mime.startsWith('image/')) {
              images.push({ src: `data:${mime};base64,${bytesToBase64(bytes)}` });
            }
          }
        }
      }
    }

    slides.push({
      title: textBlocks[0] || `Slide ${slides.length + 1}`,
      bullets: textBlocks.slice(1),
      images,
    });
  }

  return renderSlidesToPdf(slides, file.name, opts);
}

/**
 * ODT -> PDF via JSZip + DOMParser reading OpenDocument content.xml + embedded Pictures/*.
 */
export async function convertOdtToPdf(
  file: File,
  opts?: { pageSize?: Exclude<PageSizeId, 'fit'>; orientation?: OrientationId }
): Promise<PdfOutputResult> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const contentFile = zip.file('content.xml');
  if (!contentFile) throw new Error('Invalid ODT file: missing content.xml.');
  const doc = new DOMParser().parseFromString(await contentFile.async('string'), 'application/xml');
  const body = doc.getElementsByTagNameNS('*', 'text')[0];
  if (!body) throw new Error('Could not find document text body in ODT.');

  const blocks: DocBlock[] = [];
  for (const node of Array.from(body.children)) {
    const tag = node.localName;
    if (tag === 'h') {
      const level = Math.min(6, Math.max(1, Number(node.getAttribute('text:outline-level') || '1') || 1));
      const t = (node.textContent || '').trim();
      if (t) blocks.push({ type: 'heading', level, text: t });
    } else if (tag === 'p') {
      const imgEls = Array.from(node.getElementsByTagNameNS('*', 'image'));
      for (const im of imgEls) {
        const href = im.getAttribute('xlink:href') || im.getAttribute('href') || '';
        const f = zip.file(href);
        if (f) {
          const mime = guessMimeFromName(href);
          if (mime.startsWith('image/')) {
            blocks.push({ type: 'image', src: `data:${mime};base64,${bytesToBase64(await f.async('uint8array'))}` });
          }
        }
      }
      const t = (node.textContent || '').trim();
      if (t) blocks.push({ type: 'paragraph', text: t });
    } else if (tag === 'list') {
      const items = Array.from(node.getElementsByTagNameNS('*', 'list-item'));
      for (const it of items) {
        const t = (it.textContent || '').replace(/\s+/g, ' ').trim();
        if (t) blocks.push({ type: 'listItem', text: t, marker: '•' });
      }
    } else if (tag === 'table') {
      const rows = Array.from(node.getElementsByTagNameNS('*', 'table-row')).map((r) =>
        Array.from(r.getElementsByTagNameNS('*', 'table-cell')).map((c) =>
          (c.textContent || '').replace(/\s+/g, ' ').trim()
        )
      );
      if (rows.length > 0) blocks.push({ type: 'table', rows });
    }
  }

  if (blocks.length === 0) throw new Error('ODT document contains no readable content.');
  return renderBlocksToPdf(blocks, file.name, {
    pageSize: opts?.pageSize ?? 'a4',
    orientation: opts?.orientation ?? 'portrait',
    theme: 'modern',
  });
}

/**
 * ODP / ODG -> PDF via JSZip + DOMParser reading draw:page nodes + embedded Pictures/*.
 */
export async function convertOdpOrOdgToPdf(
  file: File,
  opts?: { pageSize?: Exclude<PageSizeId, 'fit'>; orientation?: OrientationId }
): Promise<PdfOutputResult> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const contentFile = zip.file('content.xml');
  if (!contentFile) throw new Error('Invalid OpenDocument file: missing content.xml.');
  const doc = new DOMParser().parseFromString(await contentFile.async('string'), 'application/xml');
  const pages = Array.from(doc.getElementsByTagNameNS('*', 'page'));
  if (pages.length === 0) throw new Error('No pages or slides found inside OpenDocument archive.');

  const slides: SlideData[] = [];
  for (let i = 0; i < pages.length; i++) {
    const pg = pages[i];
    const texts: string[] = [];
    Array.from(pg.getElementsByTagNameNS('*', 'p')).forEach((p) => {
      const t = (p.textContent || '').trim();
      if (t) texts.push(t);
    });
    const images: { src: string }[] = [];
    for (const im of Array.from(pg.getElementsByTagNameNS('*', 'image'))) {
      const href = im.getAttribute('xlink:href') || im.getAttribute('href') || '';
      const f = zip.file(href);
      if (f) {
        const mime = guessMimeFromName(href);
        if (mime.startsWith('image/')) {
          images.push({ src: `data:${mime};base64,${bytesToBase64(await f.async('uint8array'))}` });
        }
      }
    }
    slides.push({
      title: pg.getAttribute('draw:name') || texts[0] || `Page ${i + 1}`,
      bullets: texts[0] === pg.getAttribute('draw:name') ? texts.slice(1) : texts,
      images,
    });
  }
  return renderSlidesToPdf(slides, file.name, opts);
}

/**
 * Real client-side RTF parser (skips destination groups, decodes \par, \line, \tab, \uN Unicode, and \'XX hex bytes).
 */
export async function convertRtfToPdf(
  file: File,
  opts?: { pageSize?: Exclude<PageSizeId, 'fit'>; orientation?: OrientationId }
): Promise<PdfOutputResult> {
  const raw = await file.text();
  if (!raw.trimStart().startsWith('{\\rtf')) {
    throw new Error('File does not appear to be a valid RTF document (missing {\\rtf header).');
  }

  const skipGroups = new Set([
    'fonttbl',
    'colortbl',
    'stylesheet',
    'info',
    'pict',
    'object',
    'header',
    'footer',
    'xmlnstbl',
    'generator',
    'themedata',
    'colorschememapping',
    'latentstyles',
    'datastore',
    'mmathPr',
  ]);
  const stack: { skip: boolean; uc: number }[] = [];
  let skip = false;
  let uc = 1;
  let output = '';
  let i = 0;

  while (i < raw.length) {
    const ch = raw[i];
    if (ch === '{') {
      stack.push({ skip, uc });
      i++;
      continue;
    }
    if (ch === '}') {
      const prev = stack.pop();
      if (prev) {
        skip = prev.skip;
        uc = prev.uc;
      }
      i++;
      continue;
    }
    if (ch === '\\') {
      i++;
      if (i >= raw.length) break;
      const next = raw[i];
      if (next === '*' && raw[i + 1] === '\\') {
        skip = true;
        i++;
        continue;
      }
      if (next === '\\' || next === '{' || next === '}') {
        if (!skip) output += next;
        i++;
        continue;
      }
      if (next === '\n' || next === '\r') {
        if (!skip) output += '\n';
        i++;
        continue;
      }
      if (next === "'") {
        const hex = raw.slice(i + 1, i + 3);
        const code = parseInt(hex, 16);
        if (!skip && Number.isFinite(code)) {
          output += String.fromCharCode(code);
        }
        i += 3;
        continue;
      }
      if (/[a-zA-Z]/.test(next)) {
        let word = '';
        while (i < raw.length && /[a-zA-Z]/.test(raw[i])) {
          word += raw[i++];
        }
        let sign = 1;
        if (raw[i] === '-') {
          sign = -1;
          i++;
        }
        let numStr = '';
        while (i < raw.length && /[0-9]/.test(raw[i])) {
          numStr += raw[i++];
        }
        const num = numStr ? sign * parseInt(numStr, 10) : undefined;
        if (raw[i] === ' ') i++;

        if (skipGroups.has(word)) {
          skip = true;
        } else if (word === 'par' || word === 'line' || word === 'sect') {
          if (!skip) output += '\n';
        } else if (word === 'tab') {
          if (!skip) output += '    ';
        } else if (word === 'emdash') {
          if (!skip) output += '—';
        } else if (word === 'endash') {
          if (!skip) output += '–';
        } else if (word === 'lquote' || word === 'rquote') {
          if (!skip) output += "'";
        } else if (word === 'ldblquote' || word === 'rdblquote') {
          if (!skip) output += '"';
        } else if (word === 'uc' && num !== undefined) {
          uc = num;
        } else if (word === 'u' && num !== undefined) {
          const cp = num < 0 ? num + 65536 : num;
          if (!skip) output += String.fromCharCode(cp);
          // Skip fallback ANSI characters
          let skipped = 0;
          while (skipped < uc && i < raw.length) {
            if (raw[i] === '\\' && raw[i + 1] === "'") {
              i += 4;
            } else {
              i++;
            }
            skipped++;
          }
        }
        continue;
      }
      i++;
      continue;
    }
    if (ch === '\r' || ch === '\n') {
      i++;
      continue;
    }
    if (!skip) output += ch;
    i++;
  }

  const clean = output.replace(/\n{3,}/g, '\n\n').trim();
  if (!clean) throw new Error('Could not extract readable text from this RTF document.');
  const blocks: DocBlock[] = clean.split(/\n{2,}/).map((p) => ({ type: 'paragraph', text: p }));
  return renderBlocksToPdf(blocks, file.name, {
    pageSize: opts?.pageSize ?? 'a4',
    orientation: opts?.orientation ?? 'portrait',
    theme: 'classic',
  });
}

/**
 * EPUB -> PDF via JSZip + DOMParser following META-INF/container.xml -> OPF spine order + embedded images.
 */
export async function convertEpubToPdf(
  file: File,
  opts?: { pageSize?: Exclude<PageSizeId, 'fit'>; orientation?: OrientationId }
): Promise<PdfOutputResult> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const parser = new DOMParser();

  const containerFile = zip.file('META-INF/container.xml');
  if (!containerFile) throw new Error('Invalid EPUB archive: missing META-INF/container.xml.');
  const cDoc = parser.parseFromString(await containerFile.async('string'), 'application/xml');
  const rootPath = cDoc.querySelector('rootfile')?.getAttribute('full-path');
  if (!rootPath) throw new Error('Invalid EPUB: missing OPF rootfile path.');
  const opfFile = zip.file(rootPath);
  if (!opfFile) throw new Error('Invalid EPUB: OPF package file not found.');
  const opfDoc = parser.parseFromString(await opfFile.async('string'), 'application/xml');

  const bookTitle =
    opfDoc.getElementsByTagNameNS('*', 'title')[0]?.textContent?.trim() || file.name.replace(/\.epub$/i, '');

  const manifest: Record<string, { href: string; mediaType: string }> = {};
  Array.from(opfDoc.getElementsByTagNameNS('*', 'item')).forEach((it) => {
    const id = it.getAttribute('id');
    const href = it.getAttribute('href');
    const mediaType = it.getAttribute('media-type') || '';
    if (id && href) {
      manifest[id] = { href: resolveZipPath(rootPath, decodeURIComponent(href)), mediaType };
    }
  });

  // Preload images into data URLs
  const imageMap: Record<string, string> = {};
  for (const entry of Object.values(manifest)) {
    if (entry.mediaType.startsWith('image/')) {
      const f = zip.file(entry.href);
      if (f) {
        const url = `data:${entry.mediaType};base64,${bytesToBase64(await f.async('uint8array'))}`;
        imageMap[entry.href] = url;
        imageMap[entry.href.split('/').pop() || entry.href] = url;
      }
    }
  }

  const spineIds = Array.from(opfDoc.getElementsByTagNameNS('*', 'itemref'))
    .map((ir) => ir.getAttribute('idref') || '')
    .filter(Boolean);

  const blocks: DocBlock[] = [{ type: 'heading', level: 1, text: bookTitle }];

  for (let i = 0; i < spineIds.length; i++) {
    const item = manifest[spineIds[i]];
    if (!item) continue;
    const f = zip.file(item.href);
    if (!f) continue;
    const xhtml = await f.async('string');
    const chBlocks = htmlToDocBlocks(xhtml, imageMap);
    if (chBlocks.length > 0) {
      if (i > 0) blocks.push({ type: 'pageBreak' });
      blocks.push(...chBlocks);
    }
  }

  if (blocks.length <= 1) throw new Error('EPUB contained no readable chapters.');
  return renderBlocksToPdf(blocks, file.name, {
    pageSize: opts?.pageSize ?? 'a4',
    orientation: opts?.orientation ?? 'portrait',
    theme: 'classic',
  });
}

function decodeQuotedPrintable(input: string): string {
  const joined = input.replace(/=\r?\n/g, '');
  const bytes: number[] = [];
  for (let i = 0; i < joined.length; i++) {
    if (joined[i] === '=' && /^[0-9A-Fa-f]{2}$/.test(joined.slice(i + 1, i + 3))) {
      bytes.push(parseInt(joined.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      bytes.push(joined.charCodeAt(i));
    }
  }
  try {
    return new TextDecoder('utf-8').decode(new Uint8Array(bytes));
  } catch {
    return joined;
  }
}

function decodeMimeWord(raw: string): string {
  return raw.replace(/=\?([^?]+)\?([BQ])\?([^?]+)\?=/gi, (_, charset, enc, text) => {
    try {
      if (enc.toUpperCase() === 'B') {
        const bin = atob(text.replace(/\s+/g, ''));
        const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
        return new TextDecoder(charset).decode(bytes);
      }
      return decodeQuotedPrintable(text.replace(/_/g, ' '));
    } catch {
      return text;
    }
  });
}

function parseHeaders(headerBlock: string): Record<string, string> {
  const unfolded = headerBlock.replace(/\r?\n[ \t]+/g, ' ');
  const out: Record<string, string> = {};
  for (const line of unfolded.split(/\r?\n/)) {
    const idx = line.indexOf(':');
    if (idx <= 0) continue;
    const key = line.slice(0, idx).trim().toLowerCase();
    const val = decodeMimeWord(line.slice(idx + 1).trim());
    out[key] = val;
  }
  return out;
}

/**
 * EML -> PDF RFC 822 / MIME parser. Attached images are NOT embedded unless includeAttachments is explicitly true.
 */
export async function convertEmlToPdf(
  file: File,
  opts?: { includeAttachments?: boolean; pageSize?: Exclude<PageSizeId, 'fit'> }
): Promise<PdfOutputResult> {
  const raw = await file.text();
  const sep = raw.match(/\r?\n\r?\n/);
  if (!sep || sep.index === undefined) throw new Error('Invalid EML file: missing header separator.');
  const headers = parseHeaders(raw.slice(0, sep.index));
  const bodyRaw = raw.slice(sep.index + sep[0].length);

  let textBody = '';
  let htmlBody = '';
  const attachedImages: { name: string; src: string }[] = [];

  const parsePart = (partHeadersRaw: string, partBodyRaw: string) => {
    const ph = parseHeaders(partHeadersRaw);
    const ct = (ph['content-type'] || 'text/plain').toLowerCase();
    const cte = (ph['content-transfer-encoding'] || '').toLowerCase();
    const cd = (ph['content-disposition'] || '').toLowerCase();
    const boundaryMatch = (ph['content-type'] || '').match(/boundary="?([^";]+)"?/i);

    if (boundaryMatch) {
      const boundary = `--${boundaryMatch[1]}`;
      const pieces = partBodyRaw.split(boundary).slice(1);
      for (const piece of pieces) {
        if (piece.startsWith('--')) break;
        const trimmed = piece.replace(/^\r?\n/, '');
        const pSep = trimmed.match(/\r?\n\r?\n/);
        if (!pSep || pSep.index === undefined) continue;
        parsePart(trimmed.slice(0, pSep.index), trimmed.slice(pSep.index + pSep[0].length));
      }
      return;
    }

    if (ct.startsWith('image/')) {
      const isAttachment = cd.includes('attachment');
      if (isAttachment && !opts?.includeAttachments) return;
      if (cte.includes('base64')) {
        const cleanB64 = partBodyRaw.replace(/\s+/g, '');
        const mime = ct.split(';')[0].trim();
        const nameMatch = (ph['content-disposition'] || ph['content-type'] || '').match(/name="?([^";]+)"?/i);
        attachedImages.push({
          name: nameMatch ? nameMatch[1] : 'Image',
          src: `data:${mime};base64,${cleanB64}`,
        });
      }
      return;
    }

    let decoded = partBodyRaw;
    if (cte.includes('quoted-printable')) {
      decoded = decodeQuotedPrintable(partBodyRaw);
    } else if (cte.includes('base64')) {
      try {
        const bin = atob(partBodyRaw.replace(/\s+/g, ''));
        decoded = new TextDecoder('utf-8').decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
      } catch {
        decoded = partBodyRaw;
      }
    }

    if (ct.includes('text/html') && !htmlBody) {
      htmlBody = decoded;
    } else if (ct.includes('text/plain') && !textBody) {
      textBody = decoded;
    }
  };

  parsePart(raw.slice(0, sep.index), bodyRaw);

  const blocks: DocBlock[] = [
    { type: 'heading', level: 1, text: headers['subject'] || '(No Subject)' },
  ];
  const metaRows: string[][] = [
    ['From', headers['from'] || '—'],
    ['To', headers['to'] || '—'],
  ];
  if (headers['cc']) metaRows.push(['Cc', headers['cc']]);
  if (headers['date']) metaRows.push(['Date', headers['date']]);
  blocks.push({ type: 'table', rows: metaRows });
  blocks.push({ type: 'hr' });

  if (htmlBody) {
    blocks.push(...htmlToDocBlocks(htmlBody));
  } else if (textBody) {
    textBody
      .replace(/\r\n/g, '\n')
      .split(/\n{2,}/)
      .forEach((p) => {
        if (p.trim()) blocks.push({ type: 'paragraph', text: p });
      });
  } else {
    blocks.push({ type: 'paragraph', text: '(Empty email body)' });
  }

  if (attachedImages.length > 0) {
    blocks.push({ type: 'hr' });
    blocks.push({ type: 'heading', level: 3, text: 'Attached / Inline Images' });
    attachedImages.forEach((img) => {
      blocks.push({ type: 'image', src: img.src, alt: img.name });
    });
  }

  return renderBlocksToPdf(blocks, file.name, {
    pageSize: opts?.pageSize ?? 'a4',
    orientation: 'portrait',
    theme: 'modern',
  });
}

/**
 * XPS / OXPS -> PDF (parses FixedPage XML <Glyphs> and embedded images via JSZip).
 */
export async function convertXpsToPdf(file: File): Promise<PdfOutputResult> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const fpages = Object.keys(zip.files)
    .filter((p) => /\.fpage$/i.test(p))
    .sort();
  if (fpages.length === 0) {
    throw new Error('Invalid XPS/OXPS file: no FixedPage (.fpage) entries found.');
  }

  const parser = new DOMParser();
  const images: { src: string; width: number; height: number }[] = [];

  for (const fp of fpages) {
    const xml = await zip.file(fp)!.async('string');
    const doc = parser.parseFromString(xml, 'application/xml');
    const root = doc.documentElement;
    const w = Math.max(400, Math.round(parseFloat(root.getAttribute('Width') || '816') || 816));
    const h = Math.max(400, Math.round(parseFloat(root.getAttribute('Height') || '1056') || 1056));

    const canvas = document.createElement('canvas');
    const scale = Math.min(2, 1400 / w);
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(scale, scale);

    // Draw embedded ImageBrush resources if present
    for (const brush of Array.from(doc.getElementsByTagNameNS('*', 'ImageBrush'))) {
      const srcAttr = brush.getAttribute('ImageSource') || '';
      const cleanPath = srcAttr.replace(/^\//, '');
      const imFile = zip.file(cleanPath);
      const vb = (brush.getAttribute('Viewport') || '').split(',').map(Number);
      if (imFile && vb.length === 4 && vb[2] > 0 && vb[3] > 0) {
        const mime = guessMimeFromName(cleanPath);
        if (mime.startsWith('image/')) {
          const dataUrl = `data:${mime};base64,${bytesToBase64(await imFile.async('uint8array'))}`;
          const img = await new Promise<HTMLImageElement | null>((resolve) => {
            const el = new Image();
            el.onload = () => resolve(el);
            el.onerror = () => resolve(null);
            el.src = dataUrl;
          });
          if (img) ctx.drawImage(img, vb[0], vb[1], vb[2], vb[3]);
        }
      }
    }

    // Draw text glyphs
    for (const g of Array.from(doc.getElementsByTagNameNS('*', 'Glyphs'))) {
      const txt = g.getAttribute('UnicodeString') || '';
      if (!txt) continue;
      const x = parseFloat(g.getAttribute('OriginX') || '0') || 0;
      const y = parseFloat(g.getAttribute('OriginY') || '0') || 0;
      const size = Math.max(6, parseFloat(g.getAttribute('FontRenderingEmSize') || '12') || 12);
      const fillRaw = g.getAttribute('Fill') || '#0f172a';
      ctx.fillStyle = /^#[0-9a-fA-F]{6}$/.test(fillRaw)
        ? fillRaw
        : /^#[0-9a-fA-F]{8}$/.test(fillRaw)
        ? `#${fillRaw.slice(3)}`
        : '#0f172a';
      ctx.font = `${size}px "DM Sans", sans-serif`;
      ctx.fillText(txt, x, y);
    }

    images.push({ src: canvas.toDataURL('image/jpeg', 0.92), width: canvas.width, height: canvas.height });
    canvas.width = 0;
    canvas.height = 0;
  }

  return renderImagesToPdf(images, file.name, { pageSize: 'fit', marginMm: 0 });
}

/**
 * OFD -> PDF (validates OFD.xml structure and renders TextObject content).
 */
export async function convertOfdToPdf(file: File): Promise<PdfOutputResult> {
  if (!(await isZipFile(file))) {
    throw new Error('Invalid OFD file: expected a valid OFD ZIP container.');
  }
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  if (!zip.file('OFD.xml')) {
    throw new Error('Invalid OFD document: missing OFD.xml descriptor at archive root.');
  }
  const pageContents = Object.keys(zip.files)
    .filter((p) => /Pages\/Page_\d+\/Content\.xml$/i.test(p))
    .sort();
  if (pageContents.length === 0) {
    throw new Error('Valid OFD header found, but no page Content.xml entries could be located.');
  }

  const parser = new DOMParser();
  const blocks: DocBlock[] = [];

  for (let i = 0; i < pageContents.length; i++) {
    if (i > 0) blocks.push({ type: 'pageBreak' });
    const xml = await zip.file(pageContents[i])!.async('string');
    const doc = parser.parseFromString(xml, 'application/xml');
    const textCodes = Array.from(doc.getElementsByTagNameNS('*', 'TextCode'))
      .map((tc) => (tc.textContent || '').trim())
      .filter(Boolean);
    if (textCodes.length > 0) {
      blocks.push({ type: 'paragraph', text: textCodes.join(' ') });
    }
  }
  if (blocks.length === 0) {
    throw new Error('OFD pages contain vector/image-only content that requires a dedicated OFD engine.');
  }
  return renderBlocksToPdf(blocks, file.name, { pageSize: 'a4', orientation: 'portrait', theme: 'classic' });
}

/**
 * UDF -> PDF: inspects structure honestly; converts UYAP ZIP XML or plain XML/text UDFs,
 * and rejects unrecognized binary/disk-image UDF formats without faking conversion.
 */
export async function convertUdfToPdf(file: File): Promise<PdfOutputResult> {
  if (await isZipFile(file)) {
    const zip = await JSZip.loadAsync(await file.arrayBuffer());
    const xmlFile = zip.file('content.xml');
    if (xmlFile) {
      const xmlStr = await xmlFile.async('string');
      const doc = new DOMParser().parseFromString(xmlStr, 'application/xml');
      const contentText = doc.getElementsByTagNameNS('*', 'content')[0]?.textContent || doc.documentElement.textContent || '';
      const trimmed = contentText.trim();
      if (trimmed) {
        const blocks: DocBlock[] = trimmed.split(/\n{2,}/).map((p) => ({ type: 'paragraph', text: p }));
        return renderBlocksToPdf(blocks, file.name, { pageSize: 'a4', orientation: 'portrait' });
      }
    }
    throw new Error('ZIP-based UDF archive does not contain a recognized content.xml document.');
  }

  // Check if plain UTF-8 XML/text document
  const head = new Uint8Array(await file.slice(0, 512).arrayBuffer());
  const nonPrintable = head.filter((b) => b < 9 || (b > 13 && b < 32)).length;
  if (head.length > 0 && nonPrintable / head.length > 0.1) {
    throw new Error(
      'This .udf file appears to be a binary file (e.g., optical disc image or proprietary format) rather than a compatible document. No fake conversion was performed.'
    );
  }
  const text = await file.text();
  if (!text.trim()) throw new Error('UDF file is empty.');
  const blocks: DocBlock[] = text.split(/\n{2,}/).map((p) => ({ type: 'paragraph', text: p }));
  return renderBlocksToPdf(blocks, file.name, { pageSize: 'a4', orientation: 'portrait' });
}

export async function convertPublisherToPdf(file: File): Promise<PdfOutputResult> {
  const isOle = await isOle2CompoundFile(file);
  if (!isOle) {
    throw new Error('This file does not have a valid Microsoft Publisher (.pub) binary signature.');
  }
  throw new Error(
    'Microsoft Publisher (.pub) conversion requires a server-side LibreOffice (libmspub) backend, which is not enabled in this browser-only runtime. Export your .pub file as PDF or DOCX from Publisher to process it locally.'
  );
}
