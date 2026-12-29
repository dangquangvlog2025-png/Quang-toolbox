import { useState, useMemo } from 'react';
import { AlertCircle, RotateCcw } from 'lucide-react';
import { CopyButton } from '../../components/ui/CopyButton';

function decodeUtf8Base64(value: string): { result: string; error: string } {
  const cleaned = value.trim().replace(/\s+/g, '');
  if (!cleaned) return { result: '', error: '' };
  try {
    let normalized = cleaned.replace(/-/g, '+').replace(/_/g, '/');
    const mod = normalized.length % 4;
    if (mod === 1) {
      return { result: '', error: 'Invalid Base64 length. Please check for missing or extra characters.' };
    }
    if (mod > 0) {
      normalized += '='.repeat(4 - mod);
    }
    const binary = atob(normalized);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const decoded = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return { result: decoded, error: '' };
  } catch {
    return { result: '', error: 'Invalid Base64 input or corrupted UTF-8 byte sequence.' };
  }
}

export default function Base64Decode() {
  const [input, setInput] = useState('');

  const { result, error } = useMemo(() => decodeUtf8Base64(input), [input]);

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <label htmlFor="b64-dec-in" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
          Base64 string
        </label>
        <textarea
          id="b64-dec-in"
          rows={5}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Paste Base64 string (e.g. WGluIGNow6BvIFFVQU5HIFRPT0xCT1g=)..."
          className="w-full p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-slate-900 dark:focus:border-blue-500"
        />
      </div>

      {error && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-sm text-rose-700 dark:text-rose-300" role="alert">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => setInput('')}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          Reset
        </button>
        <CopyButton text={result} label="Copy Text" variant="primary" />
      </div>

      <div className="space-y-1.5">
        <span className="block text-sm font-medium text-slate-700 dark:text-slate-300">Decoded UTF-8 text</span>
        <textarea
          readOnly
          rows={5}
          value={result}
          placeholder="Decoded text will appear here..."
          className="w-full p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm focus:outline-none"
        />
      </div>
    </div>
  );
}
