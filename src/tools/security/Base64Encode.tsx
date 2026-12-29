import { useState, useMemo } from 'react';
import { RotateCcw } from 'lucide-react';
import { CopyButton } from '../../components/ui/CopyButton';

function encodeUtf8Base64(text: string, urlSafe: boolean): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  let encoded = btoa(binary);
  if (urlSafe) {
    encoded = encoded.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  return encoded;
}

export default function Base64Encode() {
  const [input, setInput] = useState('');
  const [urlSafe, setUrlSafe] = useState(false);

  const output = useMemo(() => {
    if (!input) return '';
    return encodeUtf8Base64(input, urlSafe);
  }, [input, urlSafe]);

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <label htmlFor="b64-enc-in" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
          Plain text (Unicode & Vietnamese supported)
        </label>
        <textarea
          id="b64-enc-in"
          rows={5}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Xin chào QUANG TOOLBOX! Type any text to encode..."
          className="w-full p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-slate-900 dark:focus:border-blue-500"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={urlSafe}
            onChange={(e) => setUrlSafe(e.target.checked)}
            className="w-4 h-4 accent-slate-900 dark:accent-blue-500"
          />
          URL-safe Base64 (omit padding)
        </label>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setInput('')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Reset
          </button>
          <CopyButton text={output} label="Copy Base64" variant="primary" />
        </div>
      </div>

      <div className="space-y-1.5">
        <span className="block text-sm font-medium text-slate-700 dark:text-slate-300">Base64 output</span>
        <textarea
          readOnly
          rows={5}
          value={output}
          placeholder="Encoded Base64 string will appear here..."
          className="w-full p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono text-sm focus:outline-none"
        />
      </div>
    </div>
  );
}
