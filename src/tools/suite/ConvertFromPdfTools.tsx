import { useState } from 'react';
import JSZip from 'jszip';
import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import { PDFDocument } from 'pdf-lib';
import { Download, Loader2, Copy, Check } from 'lucide-react';
import { FileDropzone } from '../../components/ui/FileDropzone';
import {
  extractPdfPageText,
  formatBytes,
  loadPdfDocument,
  renderPdfPageToCanvas,
} from '../../utils/pdfjs';
import { downloadBlob } from '../../utils/browser';
import { sanitizeOutputFilename } from '../../utils/converters/pdfRenderer';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
    // Strip invalid XML 1.0 control chars
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
}

function baseName(file: File): string {
  return sanitizeOutputFilename(file.name.replace(/\.pdf$/i, '') || 'document');
}

function dataUrlToUint8(dataUrl: string): Uint8Array {
  const b64 = dataUrl.split(',')[1] || '';
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function toRtfUnicode(text: string): string {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const code = text.charCodeAt(i);
    if (ch === '\\' || ch === '{' || ch === '}') {
      out += `\\${ch}`;
    } else if (ch === '\n') {
      out += '\\par\n';
    } else if (ch === '\r') {
      continue;
    } else if (code >= 32 && code <= 126) {
      out += ch;
    } else if (code < 65536) {
      const signed = code > 32767 ? code - 65536 : code;
      out += `\\u${signed}?`;
    }
  }
  return out;
}

async function extractAllPagesText(file: File, onProgress?: (pct: number) => void): Promise<string[]> {
  const doc = await loadPdfDocument(await file.arrayBuffer());
  const pages: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    pages.push(await extractPdfPageText(doc, i));
    onProgress?.(Math.round((i / doc.numPages) * 100));
  }
  await doc.cleanup();
  return pages;
}

function splitTextIntoRows(text: string): string[][] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.split(/\t+|\s{2,}/).map((c) => c.trim()).filter(Boolean));
}

function buildColLetters(colIndex: number): string {
  let n = colIndex + 1;
  let letters = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters;
}

/** Multi-page uncompressed RGB baseline TIFF encoder */
function encodeMultiPageTiff(canvases: HTMLCanvasElement[]): Uint8Array {
  interface PageData {
    width: number;
    height: number;
    rgb: Uint8Array;
    ifdOffset: number;
    stripOffset: number;
    bpsOffset: number;
  }

  const pages: PageData[] = canvases.map((c) => {
    const ctx = c.getContext('2d')!;
    const rgba = ctx.getImageData(0, 0, c.width, c.height).data;
    const rgb = new Uint8Array(c.width * c.height * 3);
    for (let i = 0, j = 0; i < rgba.length; i += 4, j += 3) {
      rgb[j] = rgba[i];
      rgb[j + 1] = rgba[i + 1];
      rgb[j + 2] = rgba[i + 2];
    }
    return {
      width: c.width,
      height: c.height,
      rgb,
      ifdOffset: 0,
      stripOffset: 0,
      bpsOffset: 0,
    };
  });

  // Header (8 bytes) + per page: IFD (2 + 10*12 + 4 = 126) + BPS (6) + RGB pixels
  const IFD_ENTRIES = 10;
  const IFD_SIZE = 2 + IFD_ENTRIES * 12 + 4;
  let cursor = 8;
  for (const p of pages) {
    p.ifdOffset = cursor;
    cursor += IFD_SIZE;
    p.bpsOffset = cursor;
    cursor += 6;
    p.stripOffset = cursor;
    cursor += p.rgb.byteLength;
    if (cursor % 2 !== 0) cursor += 1;
  }

  const buf = new ArrayBuffer(cursor);
  const view = new DataView(buf);
  const bytes = new Uint8Array(buf);

  // Little-endian TIFF header
  view.setUint8(0, 0x49); // 'I'
  view.setUint8(1, 0x49); // 'I'
  view.setUint16(2, 42, true);
  view.setUint32(4, pages[0].ifdOffset, true);

  pages.forEach((p, idx) => {
    let o = p.ifdOffset;
    const writeEntry = (tag: number, type: number, count: number, value: number) => {
      view.setUint16(o, tag, true);
      view.setUint16(o + 2, type, true);
      view.setUint32(o + 4, count, true);
      if (type === 3 && count === 1) {
        view.setUint16(o + 8, value, true);
        view.setUint16(o + 10, 0, true);
      } else {
        view.setUint32(o + 8, value, true);
      }
      o += 12;
    };

    view.setUint16(o, IFD_ENTRIES, true);
    o += 2;
    writeEntry(256, 4, 1, p.width); // ImageWidth
    writeEntry(257, 4, 1, p.height); // ImageLength
    writeEntry(258, 3, 3, p.bpsOffset); // BitsPerSample (8,8,8)
    writeEntry(259, 3, 1, 1); // Compression = None
    writeEntry(262, 3, 1, 2); // PhotometricInterpretation = RGB
    writeEntry(273, 4, 1, p.stripOffset); // StripOffsets
    writeEntry(277, 3, 1, 3); // SamplesPerPixel = 3
    writeEntry(278, 4, 1, p.height); // RowsPerStrip
    writeEntry(279, 4, 1, p.rgb.byteLength); // StripByteCounts
    writeEntry(284, 3, 1, 1); // PlanarConfiguration = Chunky

    const nextIfd = idx < pages.length - 1 ? pages[idx + 1].ifdOffset : 0;
    view.setUint32(o, nextIfd, true);

    // BitsPerSample values
    view.setUint16(p.bpsOffset, 8, true);
    view.setUint16(p.bpsOffset + 2, 8, true);
    view.setUint16(p.bpsOffset + 4, 8, true);

    // Pixel data
    bytes.set(p.rgb, p.stripOffset);
  });

  return bytes;
}

interface ProgressState {
  busy: boolean;
  progress: number;
  status: string;
  error: string;
  resultUrl?: string;
  resultBlob?: Blob;
  resultName?: string;
  previewText?: string;
}

function useConverterState() {
  const [state, setState] = useState<ProgressState>({
    busy: false,
    progress: 0,
    status: '',
    error: '',
  });
  return { state, setState };
}

function ResultBanner({
  state,
  onCopy,
  copied,
}: {
  state: ProgressState;
  onCopy?: () => void;
  copied?: boolean;
}) {
  if (state.error) {
    return (
      <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
        {state.error}
      </div>
    );
  }
  if (state.busy) {
    return (
      <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
          <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
          <span>{state.status || 'Converting...'}</span>
          <span className="ml-auto tabular-nums">{state.progress}%</span>
        </div>
        <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-slate-900 dark:bg-blue-500 transition-all duration-150"
            style={{ width: `${state.progress}%` }}
          />
        </div>
      </div>
    );
  }
  if (!state.resultBlob && state.previewText === undefined) return null;

  return (
    <div className="p-4 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/60 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs text-slate-700 dark:text-slate-200">
          <span className="font-semibold text-emerald-700 dark:text-emerald-400">Ready:</span>{' '}
          {state.status}{' '}
          {state.resultBlob && (
            <span className="text-slate-500 tabular-nums">({formatBytes(state.resultBlob.size)})</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {onCopy && (
            <button
              type="button"
              onClick={onCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy text'}
            </button>
          )}
          {state.resultBlob && state.resultName && (
            <button
              type="button"
              onClick={() => downloadBlob(state.resultName!, state.resultBlob!)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold hover:bg-slate-800 dark:hover:bg-blue-700 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download {state.resultName}
            </button>
          )}
        </div>
      </div>
      {state.previewText !== undefined && (
        <textarea
          readOnly
          value={state.previewText}
          rows={10}
          className="w-full p-3 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-xs text-slate-800 dark:text-slate-200"
        />
      )}
    </div>
  );
}

/* =========================== DOCX / WORD =========================== */
function PdfToDocxBase({ label }: { label: string }) {
  const { state, setState } = useConverterState();

  const handleFile = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    setState({ busy: true, progress: 5, status: 'Extracting text from PDF pages...', error: '' });
    try {
      const pages = await extractAllPagesText(file, (p) =>
        setState((s) => ({ ...s, progress: Math.min(80, p) }))
      );
      setState((s) => ({ ...s, progress: 88, status: 'Building DOCX document...' }));

      const children: Paragraph[] = [];
      pages.forEach((pageText, idx) => {
        children.push(
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            children: [new TextRun({ text: `Page ${idx + 1}`, bold: true })],
            spacing: { before: idx === 0 ? 0 : 280, after: 120 },
          })
        );
        const lines = pageText.split(/\r?\n/).filter((l) => l.trim().length > 0);
        if (lines.length === 0) {
          children.push(
            new Paragraph({
              children: [new TextRun({ text: '[No selectable text detected on this page]', italics: true, color: '64748B' })],
            })
          );
        } else {
          lines.forEach((line) => {
            children.push(new Paragraph({ children: [new TextRun({ text: line })], spacing: { after: 80 } }));
          });
        }
      });

      const doc = new Document({ sections: [{ children }] });
      const blob = await Packer.toBlob(doc);
      const name = `${baseName(file)}.docx`;
      setState({
        busy: false,
        progress: 100,
        status: `${pages.length} page(s) exported to editable Word format`,
        error: '',
        resultBlob: blob,
        resultName: name,
      });
    } catch (err) {
      setState({
        busy: false,
        progress: 0,
        status: '',
        error: err instanceof Error ? err.message : 'Failed to convert PDF to DOCX.',
      });
    }
  };

  return (
    <div className="space-y-4">
      <FileDropzone
        accept=".pdf,application/pdf"
        label={label}
        hint="Extracts text structure into an editable Microsoft Word (.docx) file locally."
        onFiles={handleFile}
        disabled={state.busy}
      />
      <ResultBanner state={state} />
    </div>
  );
}

export function PdfToWordTool() {
  return <PdfToDocxBase label="Drop a PDF to convert to Word (.docx)" />;
}

export function PdfToDocxTool() {
  return <PdfToDocxBase label="Drop a PDF to convert to DOCX" />;
}

/* =========================== PPTX / POWERPOINT =========================== */
function PdfToPptxBase({ label }: { label: string }) {
  const { state, setState } = useConverterState();
  const [scale, setScale] = useState(1.5);

  const handleFile = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    setState({ busy: true, progress: 5, status: 'Rendering PDF pages to slides...', error: '' });
    try {
      const pdfDoc = await loadPdfDocument(await file.arrayBuffer());
      const numPages = pdfDoc.numPages;
      const zip = new JSZip();

      // EMU dimensions (16:9 standard 9144000 x 6858000 = 4:3, compute from page 1 aspect)
      const firstCanvas = await renderPdfPageToCanvas(pdfDoc, 1, scale);
      const slideW = 9144000;
      const slideH = Math.max(4000000, Math.round(slideW * (firstCanvas.height / firstCanvas.width)));

      const slideRels: string[] = [];
      const sldIds: string[] = [];
      const contentTypeOverrides: string[] = [];

      for (let i = 1; i <= numPages; i++) {
        const canvas = i === 1 ? firstCanvas : await renderPdfPageToCanvas(pdfDoc, i, scale);
        const pngData = dataUrlToUint8(canvas.toDataURL('image/png'));
        zip.file(`ppt/media/slide${i}.png`, pngData);

        const slideXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
      <p:pic>
        <p:nvPicPr>
          <p:cNvPr id="${i + 1}" name="SlideImage${i}"/>
          <p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr>
          <p:nvPr/>
        </p:nvPicPr>
        <p:blipFill>
          <a:blip r:embed="rId1"/>
          <a:stretch><a:fillRect/></a:stretch>
        </p:blipFill>
        <p:spPr>
          <a:xfrm><a:off x="0" y="0"/><a:ext cx="${slideW}" cy="${slideH}"/></a:xfrm>
          <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
        </p:spPr>
      </p:pic>
    </p:spTree>
  </p:cSld>
  <p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sld>`;
        zip.file(`ppt/slides/slide${i}.xml`, slideXml);
        zip.file(
          `ppt/slides/_rels/slide${i}.xml.rels`,
          `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/slide${i}.png"/>
</Relationships>`
        );
        slideRels.push(
          `<Relationship Id="rId${i}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i}.xml"/>`
        );
        sldIds.push(`<p:sldId id="${255 + i}" r:id="rId${i}"/>`);
        contentTypeOverrides.push(
          `<Override PartName="/ppt/slides/slide${i}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`
        );
        setState((s) => ({ ...s, progress: Math.round((i / numPages) * 85) }));
      }
      await pdfDoc.cleanup();

      zip.file(
        '[Content_Types].xml',
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  ${contentTypeOverrides.join('\n  ')}
</Types>`
      );
      zip.file(
        '_rels/.rels',
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>`
      );
      zip.file(
        'ppt/presentation.xml',
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:sldIdLst>${sldIds.join('')}</p:sldIdLst>
  <p:sldSz cx="${slideW}" cy="${slideH}" type="custom"/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>`
      );
      zip.file(
        'ppt/_rels/presentation.xml.rels',
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${slideRels.join('\n  ')}
</Relationships>`
      );

      setState((s) => ({ ...s, progress: 94, status: 'Packaging PPTX archive...' }));
      const blob = await zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' });
      setState({
        busy: false,
        progress: 100,
        status: `${numPages} visual slide(s) converted to PPTX`,
        error: '',
        resultBlob: blob,
        resultName: `${baseName(file)}.pptx`,
      });
    } catch (err) {
      setState({
        busy: false,
        progress: 0,
        status: '',
        error: err instanceof Error ? err.message : 'Failed to convert PDF to PPTX.',
      });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
        <label className="font-medium">Slide Resolution:</label>
        <select
          value={scale}
          onChange={(e) => setScale(Number(e.target.value))}
          className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
        >
          <option value={1}>Standard (1x)</option>
          <option value={1.5}>High (1.5x)</option>
          <option value={2}>Sharp (2x)</option>
        </select>
      </div>
      <FileDropzone
        accept=".pdf,application/pdf"
        label={label}
        hint="Renders every PDF page into a crisp full-bleed slide inside a PowerPoint (.pptx) file."
        onFiles={handleFile}
        disabled={state.busy}
      />
      <ResultBanner state={state} />
    </div>
  );
}

export function PdfToPowerPointTool() {
  return <PdfToPptxBase label="Drop a PDF to convert to PowerPoint (.pptx)" />;
}

export function PdfToPptxTool() {
  return <PdfToPptxBase label="Drop a PDF to convert to PPTX" />;
}

/* =========================== XLSX / EXCEL =========================== */
function PdfToXlsxBase({ label }: { label: string }) {
  const { state, setState } = useConverterState();

  const handleFile = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    setState({ busy: true, progress: 10, status: 'Scanning PDF pages for rows & columns...', error: '' });
    try {
      const pages = await extractAllPagesText(file, (p) =>
        setState((s) => ({ ...s, progress: Math.min(80, p) }))
      );

      const zip = new JSZip();
      const sheetEntries: { name: string; rows: string[][] }[] = pages.map((text, idx) => ({
        name: `Page_${idx + 1}`,
        rows: splitTextIntoRows(text),
      }));

      const sheetOverrides: string[] = [];
      const workbookSheets: string[] = [];
      const workbookRels: string[] = [];

      sheetEntries.forEach((entry, idx) => {
        const sheetNum = idx + 1;
        const rowsXml = entry.rows
          .map((cells, rIdx) => {
            const cellsXml = cells
              .map((val, cIdx) => {
                const ref = `${buildColLetters(cIdx)}${rIdx + 1}`;
                const clean = val.replace(/,/g, '');
                const isNum = /^-?\d+(\.\d+)?$/.test(clean) && clean.length < 15;
                if (isNum) {
                  return `<c r="${ref}"><v>${clean}</v></c>`;
                }
                return `<c r="${ref}" t="inlineStr"><is><t>${escapeXml(val)}</t></is></c>`;
              })
              .join('');
            return `<row r="${rIdx + 1}">${cellsXml}</row>`;
          })
          .join('\n');

        zip.file(
          `xl/worksheets/sheet${sheetNum}.xml`,
          `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>${rowsXml}</sheetData>
</worksheet>`
        );
        sheetOverrides.push(
          `<Override PartName="/xl/worksheets/sheet${sheetNum}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
        );
        workbookSheets.push(`<sheet name="${entry.name}" sheetId="${sheetNum}" r:id="rId${sheetNum}"/>`);
        workbookRels.push(
          `<Relationship Id="rId${sheetNum}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${sheetNum}.xml"/>`
        );
      });

      zip.file(
        '[Content_Types].xml',
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  ${sheetOverrides.join('\n  ')}
</Types>`
      );
      zip.file(
        '_rels/.rels',
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`
      );
      zip.file(
        'xl/workbook.xml',
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>${workbookSheets.join('')}</sheets>
</workbook>`
      );
      zip.file(
        'xl/_rels/workbook.xml.rels',
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${workbookRels.join('\n  ')}
</Relationships>`
      );

      const totalRows = sheetEntries.reduce((sum, s) => sum + s.rows.length, 0);
      const blob = await zip.generateAsync({
        type: 'blob',
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      setState({
        busy: false,
        progress: 100,
        status: `${sheetEntries.length} sheet(s), ${totalRows} extracted row(s)`,
        error: '',
        resultBlob: blob,
        resultName: `${baseName(file)}.xlsx`,
      });
    } catch (err) {
      setState({
        busy: false,
        progress: 0,
        status: '',
        error: err instanceof Error ? err.message : 'Failed to convert PDF to Excel.',
      });
    }
  };

  return (
    <div className="space-y-4">
      <FileDropzone
        accept=".pdf,application/pdf"
        label={label}
        hint="Parses PDF lines and tabular whitespace into separate Excel (.xlsx) worksheets using OpenXML."
        onFiles={handleFile}
        disabled={state.busy}
      />
      <ResultBanner state={state} />
    </div>
  );
}

export function PdfToExcelTool() {
  return <PdfToXlsxBase label="Drop a PDF to convert to Excel (.xlsx)" />;
}

export function PdfToXlsxTool() {
  return <PdfToXlsxBase label="Drop a PDF to convert to XLSX" />;
}

/* =========================== RASTER / VECTOR IMAGES =========================== */
function PdfToRasterBase({ format }: { format: 'jpg' | 'png' | 'svg' }) {
  const { state, setState } = useConverterState();
  const [scale, setScale] = useState(2);
  const [quality, setQuality] = useState(90);

  const handleFile = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    setState({ busy: true, progress: 5, status: `Rendering PDF pages to ${format.toUpperCase()}...`, error: '' });
    try {
      const pdfDoc = await loadPdfDocument(await file.arrayBuffer());
      const numPages = pdfDoc.numPages;
      const zip = new JSZip();
      let singleBlob: Blob | null = null;
      let singleName = '';

      for (let i = 1; i <= numPages; i++) {
        const canvas = await renderPdfPageToCanvas(pdfDoc, i, scale);
        let blob: Blob;
        if (format === 'svg') {
          const dataUrl = canvas.toDataURL('image/png');
          const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${canvas.width}" height="${canvas.height}" viewBox="0 0 ${canvas.width} ${canvas.height}">
  <image width="${canvas.width}" height="${canvas.height}" xlink:href="${dataUrl}" href="${dataUrl}"/>
</svg>`;
          blob = new Blob([svg], { type: 'image/svg+xml' });
        } else {
          const mime = format === 'jpg' ? 'image/jpeg' : 'image/png';
          blob = await new Promise<Blob>((res, rej) =>
            canvas.toBlob((b) => (b ? res(b) : rej(new Error('Canvas export failed'))), mime, quality / 100)
          );
        }
        const filename = `${baseName(file)}_page_${i}.${format}`;
        if (numPages === 1) {
          singleBlob = blob;
          singleName = filename;
        } else {
          zip.file(filename, blob);
        }
        setState((s) => ({ ...s, progress: Math.round((i / numPages) * 90) }));
      }
      await pdfDoc.cleanup();

      const resultBlob = numPages === 1 ? singleBlob! : await zip.generateAsync({ type: 'blob' });
      const resultName = numPages === 1 ? singleName : `${baseName(file)}_${format}.zip`;
      setState({
        busy: false,
        progress: 100,
        status: numPages === 1 ? `1 ${format.toUpperCase()} image ready` : `${numPages} ${format.toUpperCase()} files bundled in ZIP`,
        error: '',
        resultBlob,
        resultName,
      });
    } catch (err) {
      setState({
        busy: false,
        progress: 0,
        status: '',
        error: err instanceof Error ? err.message : `Failed to convert PDF to ${format.toUpperCase()}.`,
      });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
        <div className="flex items-center gap-2">
          <label className="font-medium">Scale:</label>
          <select
            value={scale}
            onChange={(e) => setScale(Number(e.target.value))}
            className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            <option value={1}>1x (72 DPI)</option>
            <option value={1.5}>1.5x (108 DPI)</option>
            <option value={2}>2x (144 DPI)</option>
            <option value={3}>3x (216 DPI)</option>
          </select>
        </div>
        {format === 'jpg' && (
          <div className="flex items-center gap-2">
            <label className="font-medium tabular-nums">Quality: {quality}%</label>
            <input type="range" min={30} max={100} value={quality} onChange={(e) => setQuality(Number(e.target.value))} />
          </div>
        )}
      </div>
      <FileDropzone
        accept=".pdf,application/pdf"
        label={`Drop a PDF to export as ${format.toUpperCase()}`}
        hint={`Single-page PDFs download directly; multi-page PDFs download as a ${format.toUpperCase()} ZIP bundle.`}
        onFiles={handleFile}
        disabled={state.busy}
      />
      <ResultBanner state={state} />
    </div>
  );
}

export function PdfToJpgTool() {
  return <PdfToRasterBase format="jpg" />;
}
export function PdfToPngTool() {
  return <PdfToRasterBase format="png" />;
}
export function PdfToSvgTool() {
  return <PdfToRasterBase format="svg" />;
}

/* =========================== TIFF =========================== */
export function PdfToTiffTool() {
  const { state, setState } = useConverterState();
  const [scale, setScale] = useState(1.5);

  const handleFile = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    setState({ busy: true, progress: 10, status: 'Encoding multi-page binary TIFF...', error: '' });
    try {
      const pdfDoc = await loadPdfDocument(await file.arrayBuffer());
      const canvases: HTMLCanvasElement[] = [];
      for (let i = 1; i <= pdfDoc.numPages; i++) {
        canvases.push(await renderPdfPageToCanvas(pdfDoc, i, scale));
        setState((s) => ({ ...s, progress: Math.round((i / pdfDoc.numPages) * 85) }));
      }
      await pdfDoc.cleanup();
      const tiffBytes = encodeMultiPageTiff(canvases);
      const blob = new Blob([tiffBytes.buffer as ArrayBuffer], { type: 'image/tiff' });
      setState({
        busy: false,
        progress: 100,
        status: `${canvases.length}-page uncompressed RGB TIFF ready`,
        error: '',
        resultBlob: blob,
        resultName: `${baseName(file)}.tiff`,
      });
    } catch (err) {
      setState({
        busy: false,
        progress: 0,
        status: '',
        error: err instanceof Error ? err.message : 'Failed to encode TIFF.',
      });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
        <label className="font-medium">Resolution:</label>
        <select
          value={scale}
          onChange={(e) => setScale(Number(e.target.value))}
          className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
        >
          <option value={1}>Standard (1x)</option>
          <option value={1.5}>Medium (1.5x)</option>
          <option value={2}>High (2x — larger file)</option>
        </select>
      </div>
      <FileDropzone
        accept=".pdf,application/pdf"
        label="Drop a PDF to convert to multi-page TIFF"
        hint="Produces a standards-compliant baseline RGB TIFF containing all pages."
        onFiles={handleFile}
        disabled={state.busy}
      />
      <ResultBanner state={state} />
    </div>
  );
}

/* =========================== ODF: ODT / ODS / ODP =========================== */
async function buildOdfZip(mime: string, contentXml: string): Promise<Blob> {
  const zip = new JSZip();
  zip.file('mimetype', mime, { compression: 'STORE' });
  zip.file(
    'META-INF/manifest.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.2">
  <manifest:file-entry manifest:full-path="/" manifest:media-type="${mime}"/>
  <manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/>
</manifest:manifest>`
  );
  zip.file('content.xml', contentXml);
  return zip.generateAsync({ type: 'blob', mimeType: mime });
}

export function PdfToOdtTool() {
  const { state, setState } = useConverterState();
  const handleFile = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    setState({ busy: true, progress: 10, status: 'Creating OpenDocument Text (.odt)...', error: '' });
    try {
      const pages = await extractAllPagesText(file, (p) => setState((s) => ({ ...s, progress: Math.min(85, p) })));
      const body = pages
        .map((txt, i) => {
          const lines = txt.split(/\r?\n/).filter((l) => l.trim());
          return `<text:h text:outline-level="2">Page ${i + 1}</text:h>${lines
            .map((l) => `<text:p>${escapeXml(l)}</text:p>`)
            .join('')}`;
        })
        .join('');
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" office:version="1.2">
  <office:body><office:text>${body}</office:text></office:body>
</office:document-content>`;
      const blob = await buildOdfZip('application/vnd.oasis.opendocument.text', xml);
      setState({ busy: false, progress: 100, status: `${pages.length} page(s) exported to ODT`, error: '', resultBlob: blob, resultName: `${baseName(file)}.odt` });
    } catch (err) {
      setState({ busy: false, progress: 0, status: '', error: err instanceof Error ? err.message : 'ODT export failed.' });
    }
  };
  return (
    <div className="space-y-4">
      <FileDropzone accept=".pdf,application/pdf" label="Drop a PDF to convert to ODT (LibreOffice Writer)" onFiles={handleFile} disabled={state.busy} />
      <ResultBanner state={state} />
    </div>
  );
}

export function PdfToOdsTool() {
  const { state, setState } = useConverterState();
  const handleFile = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    setState({ busy: true, progress: 10, status: 'Creating OpenDocument Spreadsheet (.ods)...', error: '' });
    try {
      const pages = await extractAllPagesText(file, (p) => setState((s) => ({ ...s, progress: Math.min(85, p) })));
      const tables = pages
        .map((txt, i) => {
          const rows = splitTextIntoRows(txt)
            .map(
              (cells) =>
                `<table:table-row>${cells
                  .map((c) => `<table:table-cell office:value-type="string"><text:p>${escapeXml(c)}</text:p></table:table-cell>`)
                  .join('')}</table:table-row>`
            )
            .join('');
          return `<table:table table:name="Page_${i + 1}">${rows}</table:table>`;
        })
        .join('');
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" office:version="1.2">
  <office:body><office:spreadsheet>${tables}</office:spreadsheet></office:body>
</office:document-content>`;
      const blob = await buildOdfZip('application/vnd.oasis.opendocument.spreadsheet', xml);
      setState({ busy: false, progress: 100, status: `${pages.length} sheet(s) exported to ODS`, error: '', resultBlob: blob, resultName: `${baseName(file)}.ods` });
    } catch (err) {
      setState({ busy: false, progress: 0, status: '', error: err instanceof Error ? err.message : 'ODS export failed.' });
    }
  };
  return (
    <div className="space-y-4">
      <FileDropzone accept=".pdf,application/pdf" label="Drop a PDF to convert to ODS (LibreOffice Calc)" onFiles={handleFile} disabled={state.busy} />
      <ResultBanner state={state} />
    </div>
  );
}

export function PdfToOdpTool() {
  const { state, setState } = useConverterState();
  const handleFile = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    setState({ busy: true, progress: 10, status: 'Creating OpenDocument Presentation (.odp)...', error: '' });
    try {
      const pages = await extractAllPagesText(file, (p) => setState((s) => ({ ...s, progress: Math.min(85, p) })));
      const slides = pages
        .map((txt, i) => {
          const paras = txt
            .split(/\r?\n/)
            .filter((l) => l.trim())
            .map((l) => `<text:p>${escapeXml(l)}</text:p>`)
            .join('');
          return `<draw:page draw:name="Slide_${i + 1}"><draw:frame svg:width="24cm" svg:height="16cm" svg:x="1cm" svg:y="1cm"><draw:text-box>${paras}</draw:text-box></draw:frame></draw:page>`;
        })
        .join('');
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:draw="urn:oasis:names:tc:opendocument:xmlns:drawing:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:svg="urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0" office:version="1.2">
  <office:body><office:presentation>${slides}</office:presentation></office:body>
</office:document-content>`;
      const blob = await buildOdfZip('application/vnd.oasis.opendocument.presentation', xml);
      setState({ busy: false, progress: 100, status: `${pages.length} slide(s) exported to ODP`, error: '', resultBlob: blob, resultName: `${baseName(file)}.odp` });
    } catch (err) {
      setState({ busy: false, progress: 0, status: '', error: err instanceof Error ? err.message : 'ODP export failed.' });
    }
  };
  return (
    <div className="space-y-4">
      <FileDropzone accept=".pdf,application/pdf" label="Drop a PDF to convert to ODP (LibreOffice Impress)" onFiles={handleFile} disabled={state.busy} />
      <ResultBanner state={state} />
    </div>
  );
}

/* =========================== TEXT / RTF / MD / HTML / EPUB / PDFA =========================== */
export function PdfToTextTool() {
  const { state, setState } = useConverterState();
  const [copied, setCopied] = useState(false);

  const handleFile = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    setState({ busy: true, progress: 10, status: 'Extracting plain text...', error: '' });
    try {
      const pages = await extractAllPagesText(file, (p) => setState((s) => ({ ...s, progress: Math.min(95, p) })));
      const text = pages.map((p, i) => `--- Page ${i + 1} ---\n${p}`).join('\n\n');
      const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
      setState({
        busy: false,
        progress: 100,
        status: `${pages.length} page(s), ${text.length.toLocaleString()} characters`,
        error: '',
        resultBlob: blob,
        resultName: `${baseName(file)}.txt`,
        previewText: text,
      });
    } catch (err) {
      setState({ busy: false, progress: 0, status: '', error: err instanceof Error ? err.message : 'Text extraction failed.' });
    }
  };

  const handleCopy = async () => {
    if (!state.previewText) return;
    await navigator.clipboard.writeText(state.previewText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-4">
      <FileDropzone accept=".pdf,application/pdf" label="Drop a PDF to extract plain text (.txt)" onFiles={handleFile} disabled={state.busy} />
      <ResultBanner state={state} onCopy={handleCopy} copied={copied} />
    </div>
  );
}

export function PdfToRtfTool() {
  const { state, setState } = useConverterState();
  const handleFile = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    setState({ busy: true, progress: 10, status: 'Converting to Rich Text Format (.rtf)...', error: '' });
    try {
      const pages = await extractAllPagesText(file, (p) => setState((s) => ({ ...s, progress: Math.min(90, p) })));
      const body = pages
        .map((p, i) => `{\\b Page ${i + 1}}\\par\n${toRtfUnicode(p)}`)
        .join('\\par\\page\n');
      const rtf = `{\\rtf1\\ansi\\ansicpg1252\\deff0{\\fonttbl{\\f0 Arial;}}\\fs22\n${body}\n}`;
      const blob = new Blob([rtf], { type: 'application/rtf' });
      setState({ busy: false, progress: 100, status: `${pages.length} page(s) exported to RTF`, error: '', resultBlob: blob, resultName: `${baseName(file)}.rtf` });
    } catch (err) {
      setState({ busy: false, progress: 0, status: '', error: err instanceof Error ? err.message : 'RTF export failed.' });
    }
  };
  return (
    <div className="space-y-4">
      <FileDropzone accept=".pdf,application/pdf" label="Drop a PDF to convert to RTF" hint="Supports Unicode characters including Vietnamese via RTF \\u escapes." onFiles={handleFile} disabled={state.busy} />
      <ResultBanner state={state} />
    </div>
  );
}

export function PdfToEpubTool() {
  const { state, setState } = useConverterState();
  const handleFile = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    setState({ busy: true, progress: 10, status: 'Building EPUB e-book...', error: '' });
    try {
      const pages = await extractAllPagesText(file, (p) => setState((s) => ({ ...s, progress: Math.min(80, p) })));
      const title = file.name.replace(/\.pdf$/i, '');
      const uid = `urn:uuid:${typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`}`;
      const zip = new JSZip();

      zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });
      zip.file(
        'META-INF/container.xml',
        `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles>
</container>`
      );

      const manifestItems: string[] = [];
      const spineItems: string[] = [];
      const navPoints: string[] = [];

      pages.forEach((txt, i) => {
        const ch = i + 1;
        const paras = txt
          .split(/\r?\n/)
          .filter((l) => l.trim())
          .map((l) => `<p>${escapeXml(l)}</p>`)
          .join('\n');
        zip.file(
          `OEBPS/page${ch}.xhtml`,
          `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.1//EN" "http://www.w3.org/TR/xhtml11/DTD/xhtml11.dtd">
<html xmlns="http://www.w3.org/1999/xhtml"><head><title>Page ${ch}</title></head><body><h2>Page ${ch}</h2>${paras || '<p></p>'}</body></html>`
        );
        manifestItems.push(`<item id="p${ch}" href="page${ch}.xhtml" media-type="application/xhtml+xml"/>`);
        spineItems.push(`<itemref idref="p${ch}"/>`);
        navPoints.push(
          `<navPoint id="n${ch}" playOrder="${ch}"><navLabel><text>Page ${ch}</text></navLabel><content src="page${ch}.xhtml"/></navPoint>`
        );
      });

      zip.file(
        'OEBPS/content.opf',
        `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="2.0" unique-identifier="uid">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:title>${escapeXml(title)}</dc:title>
    <dc:language>en</dc:language>
    <dc:identifier id="uid">${uid}</dc:identifier>
  </metadata>
  <manifest>
    <item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
    ${manifestItems.join('\n    ')}
  </manifest>
  <spine toc="ncx">${spineItems.join('')}</spine>
</package>`
      );

      zip.file(
        'OEBPS/toc.ncx',
        `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head><meta name="dtb:uid" content="${uid}"/></head>
  <docTitle><text>${escapeXml(title)}</text></docTitle>
  <navMap>${navPoints.join('')}</navMap>
</ncx>`
      );

      const blob = await zip.generateAsync({ type: 'blob', mimeType: 'application/epub+zip' });
      setState({ busy: false, progress: 100, status: `${pages.length} chapter(s) packaged into EPUB`, error: '', resultBlob: blob, resultName: `${baseName(file)}.epub` });
    } catch (err) {
      setState({ busy: false, progress: 0, status: '', error: err instanceof Error ? err.message : 'EPUB export failed.' });
    }
  };
  return (
    <div className="space-y-4">
      <FileDropzone accept=".pdf,application/pdf" label="Drop a PDF to convert to EPUB e-book" onFiles={handleFile} disabled={state.busy} />
      <ResultBanner state={state} />
    </div>
  );
}

export function PdfToHtmlTool() {
  const { state, setState } = useConverterState();
  const handleFile = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    setState({ busy: true, progress: 10, status: 'Generating semantic HTML...', error: '' });
    try {
      const pages = await extractAllPagesText(file, (p) => setState((s) => ({ ...s, progress: Math.min(90, p) })));
      const sections = pages
        .map((txt, i) => {
          const paras = txt
            .split(/\r?\n/)
            .filter((l) => l.trim())
            .map((l) => `<p>${escapeXml(l)}</p>`)
            .join('\n    ');
          return `  <section>\n    <h2>Page ${i + 1}</h2>\n    ${paras}\n  </section>`;
        })
        .join('\n');
      const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeXml(file.name.replace(/\.pdf$/i, ''))}</title>
  <style>body{font-family:system-ui,sans-serif;max-width:780px;margin:2rem auto;padding:0 1rem;line-height:1.6;color:#1e293b}section{padding:1.5rem;border:1px solid #e2e8f0;border-radius:10px;margin-bottom:1.25rem}h2{margin-top:0;font-size:1rem;color:#475569}</style>
</head>
<body>
${sections}
</body>
</html>`;
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      setState({
        busy: false,
        progress: 100,
        status: `${pages.length} page(s) exported as escaped HTML5`,
        error: '',
        resultBlob: blob,
        resultName: `${baseName(file)}.html`,
        previewText: html,
      });
    } catch (err) {
      setState({ busy: false, progress: 0, status: '', error: err instanceof Error ? err.message : 'HTML export failed.' });
    }
  };
  return (
    <div className="space-y-4">
      <FileDropzone accept=".pdf,application/pdf" label="Drop a PDF to convert to HTML" onFiles={handleFile} disabled={state.busy} />
      <ResultBanner state={state} />
    </div>
  );
}

export function PdfToMarkdownTool() {
  const { state, setState } = useConverterState();
  const [copied, setCopied] = useState(false);

  const handleFile = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    setState({ busy: true, progress: 10, status: 'Converting PDF to Markdown...', error: '' });
    try {
      const pages = await extractAllPagesText(file, (p) => setState((s) => ({ ...s, progress: Math.min(92, p) })));
      const md = pages
        .map((txt, i) => `## Page ${i + 1}\n\n${txt.replace(/\n{3,}/g, '\n\n').trim()}`)
        .join('\n\n---\n\n');
      const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
      setState({
        busy: false,
        progress: 100,
        status: `${pages.length} page(s) converted to Markdown`,
        error: '',
        resultBlob: blob,
        resultName: `${baseName(file)}.md`,
        previewText: md,
      });
    } catch (err) {
      setState({ busy: false, progress: 0, status: '', error: err instanceof Error ? err.message : 'Markdown export failed.' });
    }
  };

  const handleCopy = async () => {
    if (!state.previewText) return;
    await navigator.clipboard.writeText(state.previewText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-4">
      <FileDropzone accept=".pdf,application/pdf" label="Drop a PDF to convert to Markdown (.md)" onFiles={handleFile} disabled={state.busy} />
      <ResultBanner state={state} onCopy={handleCopy} copied={copied} />
    </div>
  );
}

export function PdfToPdfaFromTool() {
  const { state, setState } = useConverterState();
  const handleFile = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    setState({ busy: true, progress: 20, status: 'Embedding archival PDF/A-2b metadata...', error: '' });
    try {
      const pdf = await PDFDocument.load(await file.arrayBuffer());
      const now = new Date();
      pdf.setTitle(pdf.getTitle() || file.name.replace(/\.pdf$/i, ''));
      pdf.setProducer('QUANG TOOLBOX Archival Exporter (PDF/A-2b intent)');
      pdf.setCreator('QUANG TOOLBOX');
      pdf.setKeywords(['PDF/A-2b', 'Archival', 'Client-side']);
      pdf.setCreationDate(now);
      pdf.setModificationDate(now);
      const bytes = await pdf.save({ useObjectStreams: false });
      const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
      setState({
        busy: false,
        progress: 100,
        status: `${pdf.getPageCount()} page(s) saved with archival PDF/A-2b metadata (full ICC/font-embedding conformance requires a server validator)`,
        error: '',
        resultBlob: blob,
        resultName: `${baseName(file)}_pdfa.pdf`,
      });
    } catch (err) {
      setState({ busy: false, progress: 0, status: '', error: err instanceof Error ? err.message : 'PDF/A conversion failed.' });
    }
  };
  return (
    <div className="space-y-4">
      <FileDropzone accept=".pdf,application/pdf" label="Drop a PDF to convert to archival PDF/A" onFiles={handleFile} disabled={state.busy} />
      <ResultBanner state={state} />
    </div>
  );
}
