import { useState } from 'react';
import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import JSZip from 'jszip';
import { AlertTriangle, Download, FileText, Loader2, RotateCcw } from 'lucide-react';
import { FileDropzone } from '../../components/ui/FileDropzone';
import { downloadBlob, downloadTextFile } from '../../utils/browser';
import { extractPdfPageText, formatBytes, loadPdfDocument, renderPdfPageToCanvas } from '../../utils/pdfjs';
import { sanitizeOutputFilename } from '../../utils/converters/pdfRenderer';

type OutputFormat = 'docx' | 'pptx' | 'xlsx' | 'csv' | 'md' | 'rtf' | 'txt' | 'html' | 'png' | 'jpg' | 'svg';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
}

function toRtfUnicode(text: string): string {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const code = text.charCodeAt(i);
    if (ch === '\\' || ch === '{' || ch === '}') out += `\\${ch}`;
    else if (ch === '\n') out += '\\par\n';
    else if (ch === '\r') continue;
    else if (code >= 32 && code <= 126) out += ch;
    else if (code < 65536) out += `\\u${code > 32767 ? code - 65536 : code}?`;
  }
  return out;
}

function colLetters(idx: number): string {
  let n = idx + 1;
  let s = '';
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function dataUrlToUint8(dataUrl: string): Uint8Array {
  const bin = atob(dataUrl.split(',')[1] || '');
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function splitRows(text: string): string[][] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => l.split(/\t+|\s{2,}/).map((c) => c.trim()).filter(Boolean));
}

export default function PdfConverter() {
  const [file, setFile] = useState<File | null>(null);
  const [format, setFormat] = useState<OutputFormat>('docx');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [previewText, setPreviewText] = useState('');
  const [error, setError] = useState('');
  const [doneMsg, setDoneMsg] = useState('');

  const handleFiles = async (files: File[]) => {
    const f = files[0];
    if (!f || (f.type !== 'application/pdf' && !f.name.toLowerCase().endsWith('.pdf'))) {
      setError('Please upload a valid PDF file.');
      return;
    }
    if (f.size > 30 * 1024 * 1024) {
      setError('Maximum PDF size is 30 MB.');
      return;
    }
    setFile(f);
    setError('');
    setDoneMsg('');
    setPreviewText('');
  };

  const convert = async () => {
    if (!file) return;
    setBusy(true);
    setError('');
    setDoneMsg('');
    setProgress('Reading PDF...');
    const base = sanitizeOutputFilename(file.name.replace(/\.pdf$/i, '') || 'document');

    try {
      const pdfDoc = await loadPdfDocument(await file.arrayBuffer());
      const numPages = pdfDoc.numPages;

      if (format === 'png' || format === 'jpg' || format === 'svg') {
        const mime = format === 'jpg' ? 'image/jpeg' : 'image/png';
        const zip = new JSZip();
        try {
          for (let i = 1; i <= numPages; i++) {
            setProgress(`Rendering page ${i} of ${numPages}...`);
            const canvas = await renderPdfPageToCanvas(pdfDoc, i, 2);
            let blob: Blob;
            if (format === 'svg') {
              const url = canvas.toDataURL('image/png');
              const svg = `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${canvas.width}" height="${canvas.height}" viewBox="0 0 ${canvas.width} ${canvas.height}">\n  <image width="${canvas.width}" height="${canvas.height}" xlink:href="${url}" href="${url}"/>\n</svg>`;
              blob = new Blob([svg], { type: 'image/svg+xml' });
            } else {
              blob = await new Promise<Blob>((res, rej) =>
                canvas.toBlob((b) => (b ? res(b) : rej(new Error('Image export failed'))), mime, 0.92)
              );
            }
            if (numPages === 1) downloadBlob(`${base}.${format}`, blob);
            else zip.file(`${base}-page-${String(i).padStart(3, '0')}.${format}`, blob);
            canvas.width = 0;
            canvas.height = 0;
          }
        } finally {
          await pdfDoc.cleanup();
        }
        if (numPages > 1) {
          const zipBlob = await zip.generateAsync({ type: 'blob' });
          downloadBlob(`${base}-${format}.zip`, zipBlob);
          setDoneMsg(`Exported ${numPages} ${format.toUpperCase()} images in "${base}-${format}.zip".`);
        } else {
          setDoneMsg(`Exported "${base}.${format}".`);
        }
        return;
      }

      if (format === 'pptx') {
        const zip = new JSZip();
        const slideRels: string[] = [];
        const sldIds: string[] = [];
        const overrides: string[] = [];
        let slideW = 9144000;
        let slideH = 6858000;
        try {
          for (let i = 1; i <= numPages; i++) {
            setProgress(`Rendering slide ${i} of ${numPages}...`);
            const canvas = await renderPdfPageToCanvas(pdfDoc, i, 1.5);
            if (i === 1) slideH = Math.max(4000000, Math.round(slideW * (canvas.height / canvas.width)));
            const png = dataUrlToUint8(canvas.toDataURL('image/png'));
            zip.file(`ppt/media/slide${i}.png`, png);
            zip.file(
              `ppt/slides/slide${i}.xml`,
              `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr><p:pic><p:nvPicPr><p:cNvPr id="${i + 1}" name="Slide${i}"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${slideW}" cy="${slideH}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic></p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`
            );
            zip.file(
              `ppt/slides/_rels/slide${i}.xml.rels`,
              `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/slide${i}.png"/></Relationships>`
            );
            slideRels.push(`<Relationship Id="rId${i}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i}.xml"/>`);
            sldIds.push(`<p:sldId id="${255 + i}" r:id="rId${i}"/>`);
            overrides.push(`<Override PartName="/ppt/slides/slide${i}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`);
            canvas.width = 0;
            canvas.height = 0;
          }
        } finally {
          await pdfDoc.cleanup();
        }
        zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>${overrides.join('')}</Types>`);
        zip.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/></Relationships>`);
        zip.file('ppt/presentation.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:sldIdLst>${sldIds.join('')}</p:sldIdLst><p:sldSz cx="${slideW}" cy="${slideH}" type="custom"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`);
        zip.file('ppt/_rels/presentation.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${slideRels.join('')}</Relationships>`);
        const blob = await zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' });
        downloadBlob(`${base}.pptx`, blob);
        setDoneMsg(`Exported "${base}.pptx" (${numPages} visual slides).`);
        return;
      }

      const pageTexts: string[] = [];
      try {
        for (let i = 1; i <= numPages; i++) {
          setProgress(`Extracting text from page ${i} of ${numPages}...`);
          pageTexts.push(await extractPdfPageText(pdfDoc, i));
        }
      } finally {
        await pdfDoc.cleanup();
      }
      const combined = pageTexts.map((t, i) => `--- Page ${i + 1} ---\n${t}`).join('\n\n');
      setPreviewText(combined.slice(0, 4000));

      if (format === 'txt') {
        downloadTextFile(`${base}.txt`, combined);
        setDoneMsg(`Exported "${base}.txt" (${numPages} pages).`);
      } else if (format === 'md') {
        const md = pageTexts.map((t, i) => `## Page ${i + 1}\n\n${t.replace(/\n{3,}/g, '\n\n').trim()}`).join('\n\n---\n\n');
        downloadTextFile(`${base}.md`, md, 'text/markdown;charset=utf-8');
        setPreviewText(md.slice(0, 4000));
        setDoneMsg(`Exported "${base}.md" (${numPages} pages).`);
      } else if (format === 'rtf') {
        const body = pageTexts.map((t, i) => `{\\b Page ${i + 1}}\\par\n${toRtfUnicode(t)}`).join('\\par\\page\n');
        const rtf = `{\\rtf1\\ansi\\ansicpg1252\\deff0{\\fonttbl{\\f0 Arial;}}\\fs22\n${body}\n}`;
        downloadTextFile(`${base}.rtf`, rtf, 'application/rtf');
        setDoneMsg(`Exported "${base}.rtf" (${numPages} pages).`);
      } else if (format === 'csv') {
        const rows = pageTexts.flatMap((t, idx) =>
          splitRows(t).map((cells) => [`Page ${idx + 1}`, ...cells])
        );
        const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n');
        downloadTextFile(`${base}.csv`, csv, 'text/csv;charset=utf-8');
        setPreviewText(csv.slice(0, 4000));
        setDoneMsg(`Exported "${base}.csv" (${rows.length} rows).`);
      } else if (format === 'html') {
        const html = `<!doctype html><html><head><meta charset="utf-8"><title>${escapeXml(base)}</title><style>body{font-family:system-ui,sans-serif;max-width:780px;margin:40px auto;line-height:1.6;padding:0 16px}section{margin-bottom:40px;padding-bottom:24px;border-bottom:1px solid #e2e8f0}</style></head><body>${pageTexts
          .map((t, i) => `<section><h2>Page ${i + 1}</h2>${t.split(/\r?\n/).filter(Boolean).map((l) => `<p>${escapeXml(l)}</p>`).join('')}</section>`)
          .join('')}</body></html>`;
        downloadTextFile(`${base}.html`, html, 'text/html;charset=utf-8');
        setDoneMsg(`Exported "${base}.html" (${numPages} pages).`);
      } else if (format === 'xlsx') {
        const zip = new JSZip();
        const overrides: string[] = [];
        const sheets: string[] = [];
        const rels: string[] = [];
        pageTexts.forEach((txt, idx) => {
          const sn = idx + 1;
          const rowsXml = splitRows(txt)
            .map((cells, r) => `<row r="${r + 1}">${cells.map((v, c) => {
              const ref = `${colLetters(c)}${r + 1}`;
              const clean = v.replace(/,/g, '');
              return /^-?\d+(\.\d+)?$/.test(clean) && clean.length < 15
                ? `<c r="${ref}"><v>${clean}</v></c>`
                : `<c r="${ref}" t="inlineStr"><is><t>${escapeXml(v)}</t></is></c>`;
            }).join('')}</row>`)
            .join('');
          zip.file(`xl/worksheets/sheet${sn}.xml`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rowsXml}</sheetData></worksheet>`);
          overrides.push(`<Override PartName="/xl/worksheets/sheet${sn}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`);
          sheets.push(`<sheet name="Page_${sn}" sheetId="${sn}" r:id="rId${sn}"/>`);
          rels.push(`<Relationship Id="rId${sn}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${sn}.xml"/>`);
        });
        zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${overrides.join('')}</Types>`);
        zip.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
        zip.file('xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.join('')}</sheets></workbook>`);
        zip.file('xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join('')}</Relationships>`);
        const blob = await zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
        downloadBlob(`${base}.xlsx`, blob);
        setDoneMsg(`Exported "${base}.xlsx" (${numPages} sheets).`);
      } else {
        setProgress('Generating DOCX file...');
        const paragraphs: Paragraph[] = [];
        pageTexts.forEach((pText, idx) => {
          paragraphs.push(
            new Paragraph({
              heading: HeadingLevel.HEADING_2,
              children: [new TextRun({ text: `Page ${idx + 1}`, bold: true })],
            })
          );
          pText.split('\n').forEach((line) => {
            if (line.trim()) paragraphs.push(new Paragraph({ children: [new TextRun({ text: line })] }));
          });
          paragraphs.push(new Paragraph({ text: '' }));
        });
        const doc = new Document({ sections: [{ children: paragraphs }] });
        const blob = await Packer.toBlob(doc);
        downloadBlob(`${base}.docx`, blob);
        setDoneMsg(`Exported "${base}.docx" (${numPages} pages).`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Conversion failed.');
    } finally {
      setBusy(false);
      setProgress('');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3 p-3.5 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 text-xs sm:text-sm text-amber-900 dark:text-amber-200">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
        <p>
          Universal PDF converter hub — runs 100% locally in your browser. Export to <strong>DOCX, PPTX, XLSX, CSV, Markdown, RTF, HTML, TXT, PNG, JPG, or SVG</strong>.
        </p>
      </div>

      {!file ? (
        <FileDropzone
          accept="application/pdf,.pdf"
          label="Drop a PDF here to convert to any format"
          hint="DOCX · PPTX · XLSX · CSV · MD · RTF · HTML · TXT · PNG · JPG · SVG (Max 30 MB)"
          onFiles={handleFiles}
        />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
            <div className="flex items-center gap-3 min-w-0">
              <FileText className="w-5 h-5 text-rose-600 shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-medium text-slate-900 dark:text-white truncate">{file.name}</div>
                <div className="text-xs text-slate-500 font-mono tabular-nums">{formatBytes(file.size)}</div>
              </div>
            </div>
            <button type="button" onClick={() => { setFile(null); setPreviewText(''); setDoneMsg(''); }} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer">
              <RotateCcw className="w-3.5 h-3.5" /> Change File
            </button>
          </div>

          <div className="space-y-2">
            <span className="block text-sm font-medium text-slate-700 dark:text-slate-300">Output Format</span>
            <div className="flex flex-wrap gap-2">
              {([
                { id: 'docx', label: 'DOCX (Word)' },
                { id: 'pptx', label: 'PPTX (Slides)' },
                { id: 'xlsx', label: 'XLSX (Excel)' },
                { id: 'csv', label: 'CSV' },
                { id: 'md', label: 'Markdown' },
                { id: 'rtf', label: 'RTF' },
                { id: 'html', label: 'HTML' },
                { id: 'txt', label: 'TXT' },
                { id: 'png', label: 'PNG' },
                { id: 'jpg', label: 'JPG' },
                { id: 'svg', label: 'SVG' },
              ] as const).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFormat(opt.id)}
                  className={`px-3.5 py-2 rounded-lg border text-xs sm:text-sm font-medium cursor-pointer transition-colors ${
                    format === opt.id
                      ? 'bg-slate-900 dark:bg-blue-600 text-white border-transparent'
                      : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={convert}
            disabled={busy}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium disabled:opacity-60 cursor-pointer"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            {busy ? progress || 'Converting...' : `Convert to ${format.toUpperCase()}`}
          </button>

          {previewText && (
            <div className="space-y-1.5">
              <span className="text-xs font-medium text-slate-500">Extracted Content Preview</span>
              <textarea readOnly rows={9} value={previewText} className="w-full p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs" />
            </div>
          )}
        </div>
      )}

      {error && (
        <div role="alert" className="p-3.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}
      {doneMsg && (
        <div role="status" className="p-3.5 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 text-sm text-emerald-800 dark:text-emerald-300">
          {doneMsg}
        </div>
      )}
    </div>
  );
}
