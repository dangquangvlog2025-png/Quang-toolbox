import { useState } from 'react';
import { RotateCcw, Shield } from 'lucide-react';
import { CopyButton } from '../../components/ui/CopyButton';

const DEFAULT_HTML = `<!doctype html>
<html>
  <head>
    <style>
      body { font-family: system-ui, sans-serif; padding: 24px; color: #0f172a; background: #f8fafc; }
      .card { background: white; padding: 20px; border-radius: 12px; border: 1px solid #e2e8f0; max-width: 480px; }
      h1 { margin: 0 0 8px; font-size: 22px; }
      p { margin: 0; color: #475569; line-height: 1.5; }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>Hello from QUANG TOOLBOX</h1>
      <p>Edit this HTML code on the left to see your sandboxed live preview update immediately.</p>
    </div>
  </body>
</html>`;

type ViewMode = 'split' | 'code' | 'preview';

export default function HtmlEditorViewer() {
  const [code, setCode] = useState(DEFAULT_HTML);
  const [mode, setMode] = useState<ViewMode>('split');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
          {([
            { id: 'split', label: 'Split View' },
            { id: 'code', label: 'Code Only' },
            { id: 'preview', label: 'Preview Only' },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                mode === tab.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCode(DEFAULT_HTML)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Reset
          </button>
          <CopyButton text={code} label="Copy HTML" variant="primary" />
        </div>
      </div>

      <div className={`grid gap-4 ${mode === 'split' ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'}`}>
        {mode !== 'preview' && (
          <div className="space-y-1.5">
            <label htmlFor="html-code" className="text-xs font-medium text-slate-500 dark:text-slate-400">
              HTML Code
            </label>
            <textarea
              id="html-code"
              rows={18}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              spellCheck={false}
              className="w-full p-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono text-xs sm:text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>
        )}

        {mode !== 'code' && (
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block">
              Sandboxed Live Preview
            </span>
            <iframe
              title="HTML Live Preview"
              sandbox=""
              srcDoc={code}
              className="w-full h-[420px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white"
            />
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        <Shield className="w-4 h-4 shrink-0" />
        <span>Preview executes in a strict sandboxed iframe with scripts, forms, and navigation disabled for safety.</span>
      </div>
    </div>
  );
}
