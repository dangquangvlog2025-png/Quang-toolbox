import { ArrowRight } from 'lucide-react';

interface ConvertFormatIconProps {
  badge: string;
  colorClass?: string;
}

const DEFAULT_STYLES: Record<string, string> = {
  AUTO: 'bg-sky-700 text-white',
  W: 'bg-blue-700 text-white',
  DOCX: 'bg-blue-600 text-white',
  DOC: 'bg-blue-800 text-white',
  X: 'bg-emerald-700 text-white',
  XLSX: 'bg-emerald-600 text-white',
  XLS: 'bg-emerald-800 text-white',
  P: 'bg-orange-600 text-white',
  PPTX: 'bg-orange-500 text-white',
  PPT: 'bg-orange-700 text-white',
  PUB: 'bg-teal-700 text-white',
  IMG: 'bg-indigo-600 text-white',
  JPG: 'bg-rose-600 text-white',
  PNG: 'bg-cyan-700 text-white',
  WEBP: 'bg-sky-600 text-white',
  HEIC: 'bg-violet-600 text-white',
  SVG: 'bg-amber-600 text-white',
  TIFF: 'bg-fuchsia-700 text-white',
  ODT: 'bg-sky-700 text-white',
  ODG: 'bg-amber-700 text-white',
  ODS: 'bg-emerald-700 text-white',
  ODP: 'bg-orange-600 text-white',
  TXT: 'bg-slate-700 text-white',
  RTF: 'bg-indigo-700 text-white',
  EPUB: 'bg-lime-700 text-white',
  MD: 'bg-slate-900 text-white',
  UDF: 'bg-zinc-700 text-white',
  OFD: 'bg-red-700 text-white',
  XPS: 'bg-blue-700 text-white',
  EML: 'bg-sky-800 text-white',
};

export function ConvertFormatIcon({ badge, colorClass }: ConvertFormatIconProps) {
  const key = badge.toUpperCase();
  const tileClass = colorClass || DEFAULT_STYLES[key] || 'bg-slate-800 text-white';

  return (
    <div className="flex items-center justify-center gap-1.5 select-none">
      <div
        className={`relative min-w-[38px] h-11 px-1.5 rounded-md flex items-center justify-center shadow-xs ${tileClass}`}
      >
        <span className="absolute top-0 right-0 w-2.5 h-2.5 bg-white/30 rounded-bl-sm" />
        <span className={`font-display font-extrabold tracking-tight ${key.length >= 4 ? 'text-[9px]' : key.length === 3 ? 'text-[10px]' : 'text-sm'}`}>
          {key}
        </span>
      </div>
      <ArrowRight className="w-3 h-3 text-slate-400 dark:text-slate-500 shrink-0" />
      <div className="relative w-7 h-9 rounded-[4px] bg-red-600 text-white flex items-center justify-center shadow-xs">
        <span className="font-display font-bold text-[8px] tracking-tight">PDF</span>
      </div>
    </div>
  );
}
