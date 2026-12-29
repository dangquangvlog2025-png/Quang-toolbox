import { useState } from 'react';
import { CheckCircle2, AlertCircle, Download, Minimize2, Sparkles, RotateCcw } from 'lucide-react';
import { CopyButton } from '../../components/ui/CopyButton';
import { downloadTextFile } from '../../utils/browser';

const SAMPLE_JSON = `{
  "app": "QUANG TOOLBOX",
  "version": "1.0.0",
  "categories": ["security", "programming", "text", "finance"],
  "clientSideOnly": true,
  "toolsCount": 51
}`;

function parseJsonWithPosition(raw: string): { ok: true; value: unknown } | { ok: false; error: string } {
  try {
    return { ok: true, value: JSON.parse(raw) };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid JSON';
    const match = message.match(/position\s+(\d+)/i);
    if (match) {
      const pos = Number(match[1]);
      const upTo = raw.slice(0, pos);
      const line = upTo.split('\n').length;
      const col = pos - upTo.lastIndexOf('\n');
      return { ok: false, error: `${message} (Line ${line}, Column ${col})` };
    }
    return { ok: false, error: message };
  }
}

export default function JsonFormatter() {
  const [input, setInput] = useState(SAMPLE_JSON);
  const [indent, setIndent] = useState(2);
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; message: string } | null>(null);

  const handleFormat = () => {
    if (!input.trim()) {
      setStatus({ type: 'err', message: 'Please enter JSON data first.' });
      return;
    }
    const res = parseJsonWithPosition(input);
    if (!res.ok) {
      setStatus({ type: 'err', message: res.error });
      return;
    }
    setInput(JSON.stringify(res.value, null, indent));
    setStatus({ type: 'ok', message: `Valid JSON formatted with ${indent}-space indentation.` });
  };

  const handleMinify = () => {
    if (!input.trim()) {
      setStatus({ type: 'err', message: 'Please enter JSON data first.' });
      return;
    }
    const res = parseJsonWithPosition(input);
    if (!res.ok) {
      setStatus({ type: 'err', message: res.error });
      return;
    }
    setInput(JSON.stringify(res.value));
    setStatus({ type: 'ok', message: 'Valid JSON minified successfully.' });
  };

  const handleValidate = () => {
    if (!input.trim()) {
      setStatus({ type: 'err', message: 'Input is empty.' });
      return;
    }
    const res = parseJsonWithPosition(input);
    if (!res.ok) {
      setStatus({ type: 'err', message: res.error });
      return;
    }
    setStatus({ type: 'ok', message: 'Valid JSON syntax.' });
  };

  const byteSize = new Blob([input]).size;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleFormat}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 dark:bg-blue-600 text-white hover:bg-slate-800 dark:hover:bg-blue-500 cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          Format
        </button>
        <button
          type="button"
          onClick={handleMinify}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
        >
          <Minimize2 className="w-4 h-4" />
          Minify
        </button>
        <button
          type="button"
          onClick={handleValidate}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
        >
          <CheckCircle2 className="w-4 h-4" />
          Validate
        </button>
        <select
          aria-label="Indentation spaces"
          value={indent}
          onChange={(e) => setIndent(Number(e.target.value))}
          className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200"
        >
          <option value={2}>2 spaces</option>
          <option value={4}>4 spaces</option>
        </select>

        <div className="flex items-center gap-2 sm:ml-auto">
          <CopyButton text={input} />
          <button
            type="button"
            onClick={() => downloadTextFile('formatted.json', input, 'application/json')}
            disabled={!input.trim()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Download
          </button>
          <button
            type="button"
            onClick={() => {
              setInput('');
              setStatus(null);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Reset
          </button>
        </div>
      </div>

      {status && (
        <div
          role={status.type === 'err' ? 'alert' : 'status'}
          className={`flex items-start gap-2.5 p-3.5 rounded-lg border text-sm ${
            status.type === 'ok'
              ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300'
              : 'border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300'
          }`}
        >
          {status.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span className="font-mono text-xs sm:text-sm break-words">{status.message}</span>
        </div>
      )}

      <textarea
        rows={16}
        value={input}
        onChange={(e) => {
          setInput(e.target.value);
          if (status) setStatus(null);
        }}
        spellCheck={false}
        aria-label="JSON editor"
        placeholder='{"key": "value"}'
        className="w-full p-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-slate-900 dark:focus:border-blue-500"
      />

      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
        <span>{input.split('\n').length} lines · {input.length} chars</span>
        <span>{(byteSize / 1024).toFixed(2)} KB</span>
      </div>
    </div>
  );
}
