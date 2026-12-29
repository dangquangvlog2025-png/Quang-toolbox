import { useState, useCallback, useEffect } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { CopyButton } from '../../components/ui/CopyButton';
import { downloadTextFile } from '../../utils/browser';

function createUuidV4(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export default function GuidGenerator() {
  const [count, setCount] = useState(5);
  const [uppercase, setUppercase] = useState(false);
  const [hyphens, setHyphens] = useState(true);
  const [braces, setBraces] = useState(false);
  const [guids, setGuids] = useState<string[]>([]);

  const generate = useCallback(() => {
    const safeCount = Math.min(100, Math.max(1, Number.isFinite(count) ? count : 1));
    const list = Array.from({ length: safeCount }, () => {
      let id = createUuidV4();
      if (!hyphens) id = id.replace(/-/g, '');
      if (uppercase) id = id.toUpperCase();
      if (braces) id = `{${id}}`;
      return id;
    });
    setGuids(list);
  }, [count, uppercase, hyphens, braces]);

  useEffect(() => {
    generate();
  }, [generate]);

  const output = guids.join('\n');

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
        <div className="space-y-1.5">
          <label htmlFor="guid-count" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Quantity (1–100)
          </label>
          <input
            id="guid-count"
            type="number"
            min={1}
            max={100}
            value={count}
            onChange={(e) => setCount(Math.min(100, Math.max(1, Number(e.target.value) || 1)))}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-slate-900 dark:focus:border-blue-500"
          />
        </div>

        <label className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer">
          <input type="checkbox" checked={uppercase} onChange={(e) => setUppercase(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
          <span className="text-sm text-slate-700 dark:text-slate-200">Uppercase</span>
        </label>

        <label className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer">
          <input type="checkbox" checked={hyphens} onChange={(e) => setHyphens(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
          <span className="text-sm text-slate-700 dark:text-slate-200">Include hyphens</span>
        </label>

        <label className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer">
          <input type="checkbox" checked={braces} onChange={(e) => setBraces(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
          <span className="text-sm text-slate-700 dark:text-slate-200">Wrap in braces {'{}'}</span>
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={generate}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 dark:bg-blue-600 text-white hover:bg-slate-800 dark:hover:bg-blue-500 transition-colors cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
          Generate GUIDs
        </button>
        <CopyButton text={output} label="Copy All" />
        <button
          type="button"
          onClick={() => downloadTextFile('guids.txt', output)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
        >
          <Download className="w-4 h-4" />
          Download TXT
        </button>
      </div>

      <textarea
        readOnly
        value={output}
        rows={Math.min(14, Math.max(5, guids.length + 1))}
        aria-label="Generated GUIDs"
        className="w-full p-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono text-sm leading-relaxed focus:outline-none"
      />
    </div>
  );
}
