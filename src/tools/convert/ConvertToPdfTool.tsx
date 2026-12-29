import { ConvertToPdfWorkspace, type ConverterMode } from '../../components/converter/ConvertToPdfWorkspace';

interface Config {
  mode: ConverterMode;
  accept: string;
  acceptedLabel: string;
  allowMerge?: boolean;
  notice?: string;
}

export function makeConvertTool(cfg: Config) {
  return function ConvertToolInstance() {
    return (
      <ConvertToPdfWorkspace
        mode={cfg.mode}
        accept={cfg.accept}
        acceptedLabel={cfg.acceptedLabel}
        allowMerge={cfg.allowMerge}
        notice={cfg.notice}
      />
    );
  };
}

export const ConvertToPdfAuto = makeConvertTool({
  mode: 'auto',
  accept: '.jpg,.jpeg,.png,.webp,.heic,.heif,.svg,.tif,.tiff,.docx,.doc,.xlsx,.xls,.pptx,.ppt,.odt,.ods,.odp,.odg,.txt,.md,.rtf,.epub,.eml,.xps,.oxps,.ofd,.udf,.pub',
  acceptedLabel: 'Document / Image',
});

export const WordToPdf = makeConvertTool({
  mode: 'word',
  accept: '.doc,.docx',
  acceptedLabel: 'DOC / DOCX',
});

export const PowerPointToPdf = makeConvertTool({
  mode: 'powerpoint',
  accept: '.ppt,.pptx',
  acceptedLabel: 'PPT / PPTX',
});

export const ExcelToPdf = makeConvertTool({
  mode: 'excel',
  accept: '.xls,.xlsx',
  acceptedLabel: 'XLS / XLSX',
});

export const PublisherToPdf = makeConvertTool({
  mode: 'publisher',
  accept: '.pub',
  acceptedLabel: 'PUB',
});

export const JpgToPdf = makeConvertTool({
  mode: 'jpg',
  accept: '.jpg,.jpeg,image/jpeg',
  acceptedLabel: 'JPG / JPEG',
});

export const PngToPdf = makeConvertTool({
  mode: 'png',
  accept: '.png,image/png',
  acceptedLabel: 'PNG',
});

export const WebpToPdf = makeConvertTool({
  mode: 'webp',
  accept: '.webp,image/webp',
  acceptedLabel: 'WebP',
});

export const HeicToPdf = makeConvertTool({
  mode: 'heic',
  accept: '.heic,.heif,image/heic,image/heif',
  acceptedLabel: 'HEIC / HEIF',
});

export const SvgToPdf = makeConvertTool({
  mode: 'svg',
  accept: '.svg,image/svg+xml',
  acceptedLabel: 'SVG',
});

export const TiffToPdf = makeConvertTool({
  mode: 'tiff',
  accept: '.tif,.tiff,image/tiff',
  acceptedLabel: 'TIFF',
});

export const DocxToPdf = makeConvertTool({
  mode: 'docx',
  accept: '.docx',
  acceptedLabel: 'DOCX',
});

export const PptxToPdf = makeConvertTool({
  mode: 'pptx',
  accept: '.pptx',
  acceptedLabel: 'PPTX',
});

export const XlsxToPdf = makeConvertTool({
  mode: 'xlsx',
  accept: '.xlsx',
  acceptedLabel: 'XLSX',
});

export const DocToPdf = makeConvertTool({
  mode: 'doc',
  accept: '.doc',
  acceptedLabel: 'DOC',
});

export const PptToPdf = makeConvertTool({
  mode: 'ppt',
  accept: '.ppt',
  acceptedLabel: 'PPT',
});

export const XlsToPdf = makeConvertTool({
  mode: 'xls',
  accept: '.xls',
  acceptedLabel: 'XLS',
});

export const OdtToPdf = makeConvertTool({
  mode: 'odt',
  accept: '.odt',
  acceptedLabel: 'ODT',
});

export const OdgToPdf = makeConvertTool({
  mode: 'odg',
  accept: '.odg',
  acceptedLabel: 'ODG',
});

export const OdsToPdf = makeConvertTool({
  mode: 'ods',
  accept: '.ods',
  acceptedLabel: 'ODS',
});

export const OdpToPdf = makeConvertTool({
  mode: 'odp',
  accept: '.odp',
  acceptedLabel: 'ODP',
});

export const TextToPdf = makeConvertTool({
  mode: 'text',
  accept: '.txt,.log,.csv,text/plain',
  acceptedLabel: 'TXT',
});

export const RtfToPdf = makeConvertTool({
  mode: 'rtf',
  accept: '.rtf,application/rtf',
  acceptedLabel: 'RTF',
});

export const EpubToPdf = makeConvertTool({
  mode: 'epub',
  accept: '.epub,application/epub+zip',
  acceptedLabel: 'EPUB',
});

export const MarkdownToPdf = makeConvertTool({
  mode: 'markdown',
  accept: '.md,.markdown,text/markdown',
  acceptedLabel: 'Markdown (.md)',
});

export const PubToPdf = makeConvertTool({
  mode: 'pub',
  accept: '.pub',
  acceptedLabel: 'PUB',
});

export const UdfToPdf = makeConvertTool({
  mode: 'udf',
  accept: '.udf',
  acceptedLabel: 'UDF',
  notice:
    'UDF files are inspected before processing: ZIP-based UYAP XML documents (content.xml) and plain UTF-8 text/XML UDF files convert locally. Binary disk-image or proprietary UDF variants are honestly rejected without fake conversion.',
});

export const OfdToPdf = makeConvertTool({
  mode: 'ofd',
  accept: '.ofd',
  acceptedLabel: 'OFD',
  notice:
    'OFD archives are validated for the required OFD.xml descriptor. Text layers convert locally to PDF; image-only or complex vector signatures require a dedicated OFD rendering engine.',
});

export const XpsToPdf = makeConvertTool({
  mode: 'xps',
  accept: '.xps,.oxps',
  acceptedLabel: 'XPS / OXPS',
});

export const EmlToPdf = makeConvertTool({
  mode: 'eml',
  accept: '.eml,message/rfc822',
  acceptedLabel: 'EML',
  allowMerge: false,
});

export default ConvertToPdfAuto;
