import { type ChangeEvent, type ReactNode } from 'react';
import { Download, RotateCcw, Upload } from 'lucide-react';
import { CopyButton } from '../ui/CopyButton';
import { downloadTextFile } from '../../utils/browser';
import {
  readAndValidateTextFile,
  type LoadedTextFile,
} from '../../utils/text/textExportAndFiles';

export const textAreaClass =
  'w-full p-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-slate-900 dark:focus:border-blue-500';

export const textMonoAreaClass =
  'w-full p-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono text-xs sm:text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-slate-900 dark:focus:border-blue-500';

export const textInputClass =
  'w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-slate-900 dark:focus:border-blue-500';

export const textLabelClass =
  'block text-sm font-medium text-slate-700 dark:text-slate-300';

export function TextFileUploadButton({
  onLoaded,
  onError,
  label = 'Upload .txt / .md / .csv',
}: {
  onLoaded: (result: LoadedTextFile) => void;
  onError: (message: string) => void;
  label?: string;
}) {
  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const loaded = await readAndValidateTextFile(file);
      onError('');
      onLoaded(loaded);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to read file.');
    }
  };

  return (
    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer transition-colors">
      <Upload className="w-3.5 h-3.5" />
      <span>{label}</span>
      <input
        type="file"
        accept=".txt,.md,.csv,.log,text/plain,text/markdown,text/csv"
        onChange={(e) => void handleFile(e)}
        className="sr-only"
      />
    </label>
  );
}

export function TextActionBar({
  copyText,
  copyLabel = 'Copy Output',
  downloadFilename,
  downloadContent,
  downloadMime = 'text/plain;charset=utf-8',
  downloadLabel = 'Download TXT',
  onReset,
  resetLabel = 'Clear',
  statsText,
  extraActions,
}: {
  copyText?: string;
  copyLabel?: string;
  downloadFilename?: string;
  downloadContent?: string;
  downloadMime?: string;
  downloadLabel?: string;
  onReset?: () => void;
  resetLabel?: string;
  statsText?: string;
  extraActions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
      <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
        {statsText || ''}
      </span>
      <div className="flex flex-wrap items-center gap-2">
        {extraActions}
        {downloadFilename && downloadContent !== undefined && (
          <button
            type="button"
            disabled={!downloadContent}
            onClick={() => downloadTextFile(downloadFilename, downloadContent, downloadMime)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-45 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            {downloadLabel}
          </button>
        )}
        {onReset && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            {resetLabel}
          </button>
        )}
        {copyText !== undefined && (
          <CopyButton text={copyText} label={copyLabel} variant="primary" />
        )}
      </div>
    </div>
  );
}

export function TextNoticeBanner({
  tone = 'info',
  children,
}: {
  tone?: 'info' | 'warning' | 'error';
  children: ReactNode;
}) {
  const styles =
    tone === 'error'
      ? 'border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200'
      : tone === 'warning'
      ? 'border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200'
      : 'border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 text-slate-600 dark:text-slate-300';

  return (
    <div className={`p-3.5 rounded-lg border text-xs sm:text-sm leading-relaxed ${styles}`}>
      {children}
    </div>
  );
}

export function TextMetricGrid({
  items,
}: {
  items: { label: string; value: string | number; sub?: string }[];
}) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
      {items.map((item) => (
        <div
          key={item.label}
          className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60"
        >
          <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">{item.label}</div>
          <div className="font-mono text-lg sm:text-xl font-bold text-slate-900 dark:text-white tabular-nums">
            {item.value}
          </div>
          {item.sub && (
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              {item.sub}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
