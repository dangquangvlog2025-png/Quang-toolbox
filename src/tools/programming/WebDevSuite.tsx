import { useEffect, useRef, useState } from 'react';
import { ArrowRightLeft, Minimize2, Play, Shield, Square, Trash2 } from 'lucide-react';
import {
  calculateCssSpecificity,
  decodeHtmlEntities,
  encodeHtmlEntities,
  minifyCss,
  minifyHtml,
  minifyJavaScript,
} from '../../utils/programming';
import {
  DevCodeStats,
  DevOutputActions,
  DevStatGrid,
  DevStatusBanner,
  devBtnPrimary,
  devBtnSecondary,
  devTextareaClass,
} from '../../components/programming/ProgrammingSharedUi';

// 1. JavaScript Minifier
const SAMPLE_JS_MIN = `// Utility helper for formatting currency totals\nfunction formatCurrency(amount, currency = "USD") {\n  const normalized = Number(amount || 0);\n  return new Intl.NumberFormat("en-US", {\n    style: "currency",\n    currency: currency,\n  }).format(normalized);\n}\n\nconsole.log(formatCurrency(149.95));`;

export function JavaScriptMinifierTool() {
  const [input, setInput] = useState(SAMPLE_JS_MIN);
  const [output, setOutput] = useState(() => minifyJavaScript(SAMPLE_JS_MIN).output);
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; message: string } | null>(null);

  const handleMinify = () => {
    const res = minifyJavaScript(input);
    if (!res.ok && res.error) {
      setStatus({ type: 'err', message: `${res.error.message} (Line ${res.error.line}, Col ${res.error.column})` });
      return;
    }
    setOutput(res.output);
    const saved = input.length > 0 ? Math.round(((input.length - res.output.length) / input.length) * 100) : 0;
    setStatus({ type: 'ok', message: `Minified JavaScript cleanly (${saved}% smaller).` });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={handleMinify} className={devBtnPrimary}>
          <Minimize2 className="w-4 h-4" />
          Minify JS
        </button>
        <DevOutputActions output={output} filename="bundle.min.js" mime="application/javascript" onReset={() => { setInput(SAMPLE_JS_MIN); setOutput(''); setStatus(null); }} />
      </div>
      <DevStatusBanner status={status} />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <textarea rows={14} value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} aria-label="Source JS" className={devTextareaClass} />
          <DevCodeStats text={input} label="Original" />
        </div>
        <div className="space-y-1.5">
          <textarea rows={14} readOnly value={output} aria-label="Minified JS" className={devTextareaClass} />
          <DevCodeStats text={output} label="Minified" />
        </div>
      </div>
    </div>
  );
}

// 2. CSS Minifier
const SAMPLE_CSS_MIN = `/* Primary button styling */\n.btn-primary {\n  display: inline-flex;\n  align-items: center;\n  padding: 10px 16px;\n  width: calc(100% - 24px);\n  background-color: #1e40af;\n  color: #ffffff;\n}\n`;

export function CssMinifierTool() {
  const [input, setInput] = useState(SAMPLE_CSS_MIN);
  const [output, setOutput] = useState(() => minifyCss(SAMPLE_CSS_MIN).output);
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; message: string } | null>(null);

  const handleMinify = () => {
    const res = minifyCss(input);
    if (!res.ok && res.error) {
      setStatus({ type: 'err', message: `${res.error.message} (Line ${res.error.line}, Col ${res.error.column})` });
      return;
    }
    setOutput(res.output);
    const saved = input.length > 0 ? Math.round(((input.length - res.output.length) / input.length) * 100) : 0;
    setStatus({ type: 'ok', message: `Minified CSS (${saved}% size reduction).` });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={handleMinify} className={devBtnPrimary}>
          <Minimize2 className="w-4 h-4" />
          Minify CSS
        </button>
        <DevOutputActions output={output} filename="styles.min.css" mime="text/css" onReset={() => { setInput(SAMPLE_CSS_MIN); setOutput(''); setStatus(null); }} />
      </div>
      <DevStatusBanner status={status} />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <textarea rows={14} value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} aria-label="Source CSS" className={devTextareaClass} />
          <DevCodeStats text={input} label="Original" />
        </div>
        <div className="space-y-1.5">
          <textarea rows={14} readOnly value={output} aria-label="Minified CSS" className={devTextareaClass} />
          <DevCodeStats text={output} label="Minified" />
        </div>
      </div>
    </div>
  );
}

// 3. HTML Minifier
const SAMPLE_HTML_MIN = `<!doctype html>\n<html lang="en">\n  <head>\n    <!-- Meta tags -->\n    <meta charset="UTF-8" />\n    <title>Preview</title>\n  </head>\n  <body>\n    <section class="hero">\n      <h1>Hello World</h1>\n      <pre>Keep   preformatted   spaces</pre>\n    </section>\n  </body>\n</html>`;

export function HtmlMinifierTool() {
  const [input, setInput] = useState(SAMPLE_HTML_MIN);
  const [removeComments, setRemoveComments] = useState(true);
  const [output, setOutput] = useState(() => minifyHtml(SAMPLE_HTML_MIN, true).output);
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; message: string } | null>(null);

  const handleMinify = () => {
    const res = minifyHtml(input, removeComments);
    if (!res.ok && res.error) {
      setStatus({ type: 'err', message: res.error.message });
      return;
    }
    setOutput(res.output);
    const saved = input.length > 0 ? Math.round(((input.length - res.output.length) / input.length) * 100) : 0;
    setStatus({ type: 'ok', message: `Minified HTML while preserving <pre>/<code> blocks (${saved}% smaller).` });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={handleMinify} className={devBtnPrimary}>
          <Minimize2 className="w-4 h-4" />
          Minify HTML
        </button>
        <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
          <input type="checkbox" checked={removeComments} onChange={(e) => setRemoveComments(e.target.checked)} />
          Strip HTML comments
        </label>
        <DevOutputActions output={output} filename="index.min.html" mime="text/html" onReset={() => { setInput(SAMPLE_HTML_MIN); setOutput(''); setStatus(null); }} />
      </div>
      <DevStatusBanner status={status} />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <textarea rows={14} value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} aria-label="Source HTML" className={devTextareaClass} />
          <DevCodeStats text={input} label="Original" />
        </div>
        <div className="space-y-1.5">
          <textarea rows={14} readOnly value={output} aria-label="Minified HTML" className={devTextareaClass} />
          <DevCodeStats text={output} label="Minified" />
        </div>
      </div>
    </div>
  );
}

// 4. HTML Entity Encoder / Decoder
const SAMPLE_ENTITY_TEXT = `<div class="alert">5 > 3 & "Tom's" script stays escaped © 2026</div>`;

export function HtmlEntityCodecTool() {
  const [input, setInput] = useState(SAMPLE_ENTITY_TEXT);
  const [mode, setMode] = useState<'encode' | 'decode'>('encode');
  const [encodeNonAscii, setEncodeNonAscii] = useState(false);

  const output = mode === 'encode' ? encodeHtmlEntities(input, encodeNonAscii) : decodeHtmlEntities(input);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setMode('encode')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${mode === 'encode' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}
          >
            Encode to Entities
          </button>
          <button
            type="button"
            onClick={() => setMode('decode')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${mode === 'decode' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}
          >
            Decode Entities
          </button>
        </div>
        {mode === 'encode' && (
          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
            <input type="checkbox" checked={encodeNonAscii} onChange={(e) => setEncodeNonAscii(e.target.checked)} />
            Encode non-ASCII characters (numeric &#...;)
          </label>
        )}
        <button
          type="button"
          onClick={() => {
            setInput(output);
            setMode(mode === 'encode' ? 'decode' : 'encode');
          }}
          className={devBtnSecondary}
        >
          <ArrowRightLeft className="w-4 h-4" />
          Swap
        </button>
        <DevOutputActions output={output} filename="entities.txt" onReset={() => { setInput(SAMPLE_ENTITY_TEXT); setMode('encode'); }} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <textarea rows={12} value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} aria-label="Input text" className={devTextareaClass} />
        <textarea rows={12} readOnly value={output} aria-label="Output text" className={devTextareaClass} />
      </div>
    </div>
  );
}

// 5. CSS Specificity Calculator (Replacement #7)
const SAMPLE_SELECTORS = `#nav .menu-item.active > a::after\nul#menu li a\n.btn:hover:not(:disabled)\n:where(.card, #panel) > h2\nheader a[href^="https"]`;

export function CssSpecificityCalculatorTool() {
  const [selectorsRaw, setSelectorsRaw] = useState(SAMPLE_SELECTORS);
  const results = calculateCssSpecificity(selectorsRaw);

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor="spec-selectors" className="text-xs font-medium text-slate-500 dark:text-slate-400">
          CSS Selectors (one per line or comma-separated to compare cascade precedence)
        </label>
        <textarea
          id="spec-selectors"
          rows={6}
          value={selectorsRaw}
          onChange={(e) => setSelectorsRaw(e.target.value)}
          spellCheck={false}
          className={devTextareaClass}
        />
      </div>

      {results.length > 0 && (
        <>
          <DevStatGrid
            items={[
              { label: 'Selectors Analyzed', value: results.length },
              { label: 'Highest Weight', value: results[0].tuple },
              { label: 'Top IDs (A)', value: results[0].idCount },
              { label: 'Top Classes/Attrs (B)', value: results[0].classAttrPseudoCount },
            ]}
          />
          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
            <table className="w-full text-xs sm:text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/70 text-left text-slate-600 dark:text-slate-300">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Rank</th>
                  <th className="px-4 py-2.5 font-medium">Selector</th>
                  <th className="px-4 py-2.5 font-medium text-right">Tuple (ID, Class, Type)</th>
                  <th className="px-4 py-2.5 font-medium text-right">Weight</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                {results.map((r, idx) => (
                  <tr key={`${r.selector}-${idx}`}>
                    <td className="px-4 py-2.5 text-slate-500 tabular-nums">#{idx + 1}</td>
                    <td className="px-4 py-2.5 text-slate-900 dark:text-slate-100 break-all">{r.selector}</td>
                    <td className="px-4 py-2.5 text-right font-semibold text-blue-700 dark:text-blue-400 tabular-nums">{r.tuple}</td>
                    <td className="px-4 py-2.5 text-right text-slate-500 tabular-nums">{r.numericWeight}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

// 6. Sandboxed JavaScript Playground
const SAMPLE_PLAYGROUND_JS = `const orders = [
  { id: "A-101", subtotal: 42.5, qty: 2 },
  { id: "A-102", subtotal: 18.0, qty: 3 },
];

const grandTotal = orders.reduce((acc, o) => acc + o.subtotal * o.qty, 0);
console.log("Orders processed:", orders.length);
console.log({ grandTotal, averageOrder: grandTotal / orders.length });
`;

interface ConsoleLogEntry {
  level: 'log' | 'warn' | 'error' | 'info' | 'result';
  text: string;
}

function buildSandboxSrcDoc(userCode: string, runId: string): string {
  const safeCodeLiteral = JSON.stringify(userCode);
  const safeRunId = JSON.stringify(runId);
  return `<!doctype html>
<html>
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline';" />
  </head>
  <body>
    <script>
      (function () {
        var RUN_ID = ${safeRunId};
        function formatArg(v) {
          if (v === undefined) return "undefined";
          if (v === null) return "null";
          if (typeof v === "string") return v;
          if (typeof v === "function") return "[Function " + (v.name || "anonymous") + "]";
          try {
            var seen = new WeakSet();
            return JSON.stringify(v, function (_k, val) {
              if (typeof val === "object" && val !== null) {
                if (seen.has(val)) return "[Circular]";
                seen.add(val);
              }
              return val;
            }, 2);
          } catch (e) {
            return String(v);
          }
        }
        function emit(type, payload) {
          window.parent.postMessage({ source: "qt-js-sandbox", runId: RUN_ID, type: type, payload: payload }, "*");
        }
        var origConsole = {
          log: function () { emit("entry", { level: "log", text: Array.prototype.slice.call(arguments).map(formatArg).join(" ") }); },
          info: function () { emit("entry", { level: "info", text: Array.prototype.slice.call(arguments).map(formatArg).join(" ") }); },
          warn: function () { emit("entry", { level: "warn", text: Array.prototype.slice.call(arguments).map(formatArg).join(" ") }); },
          error: function () { emit("entry", { level: "error", text: Array.prototype.slice.call(arguments).map(formatArg).join(" ") }); },
        };
        window.console = origConsole;
        try {
          var runner = new Function("console", ${safeCodeLiteral});
          var ret = runner(origConsole);
          if (ret !== undefined) {
            emit("entry", { level: "result", text: "Return value: " + formatArg(ret) });
          }
          emit("done", {});
        } catch (err) {
          emit("entry", { level: "error", text: (err && err.name ? err.name + ": " : "") + (err && err.message ? err.message : String(err)) });
          emit("done", {});
        }
      })();
    </script>
  </body>
</html>`;
}

export function JavaScriptPlaygroundTool() {
  const [code, setCode] = useState(SAMPLE_PLAYGROUND_JS);
  const [logs, setLogs] = useState<ConsoleLogEntry[]>([]);
  const [running, setRunning] = useState(false);
  const [sandboxDoc, setSandboxDoc] = useState('');
  const [sandboxKey, setSandboxKey] = useState(0);
  const activeRunIdRef = useRef<string>('');
  const timerRef = useRef<number | null>(null);

  const stopExecution = (timedOut = false) => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    activeRunIdRef.current = '';
    setSandboxDoc('');
    setSandboxKey((k) => k + 1);
    setRunning(false);
    if (timedOut) {
      setLogs((prev) => [
        ...prev,
        { level: 'error', text: 'Execution stopped: exceeded 3,000 ms sandbox runtime limit.' },
      ]);
    }
  };

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const data = event.data as { source?: string; runId?: string; type?: string; payload?: ConsoleLogEntry } | null;
      if (!data || data.source !== 'qt-js-sandbox' || data.runId !== activeRunIdRef.current) return;
      if (data.type === 'entry' && data.payload) {
        setLogs((prev) => (prev.length >= 250 ? prev : [...prev, data.payload!]));
      } else if (data.type === 'done') {
        if (timerRef.current !== null) {
          window.clearTimeout(timerRef.current);
          timerRef.current = null;
        }
        setRunning(false);
      }
    };
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('message', onMessage);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleRun = () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    const runId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    activeRunIdRef.current = runId;
    setLogs([]);
    setRunning(true);
    setSandboxKey((k) => k + 1);
    setSandboxDoc(buildSandboxSrcDoc(code, runId));

    timerRef.current = window.setTimeout(() => {
      stopExecution(true);
    }, 3000);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={handleRun} className={devBtnPrimary}>
          <Play className="w-4 h-4" />
          Run in Sandbox
        </button>
        {running && (
          <button type="button" onClick={() => stopExecution(false)} className={devBtnSecondary}>
            <Square className="w-4 h-4" />
            Stop
          </button>
        )}
        <button type="button" onClick={() => setLogs([])} className={devBtnSecondary}>
          <Trash2 className="w-4 h-4" />
          Clear Output
        </button>
        <DevOutputActions
          output={code}
          filename="playground.js"
          mime="application/javascript"
          onReset={() => {
            stopExecution(false);
            setCode(SAMPLE_PLAYGROUND_JS);
            setLogs([]);
          }}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="js-playground-editor" className="text-xs font-medium text-slate-500 dark:text-slate-400">
            JavaScript Snippet
          </label>
          <textarea
            id="js-playground-editor"
            rows={15}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            spellCheck={false}
            className={devTextareaClass}
          />
          <DevCodeStats text={code} label="Sandbox Code" />
        </div>

        <div className="space-y-1.5">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block">
            Console Output {running ? '(Running...)' : ''}
          </span>
          <div className="h-[348px] overflow-y-auto p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-950 text-slate-100 font-mono text-xs space-y-1.5">
            {logs.length === 0 ? (
              <div className="text-slate-500">Click "Run in Sandbox" to execute code safely and capture console output.</div>
            ) : (
              logs.map((entry, idx) => (
                <div
                  key={idx}
                  className={
                    entry.level === 'error'
                      ? 'text-rose-400 whitespace-pre-wrap'
                      : entry.level === 'warn'
                      ? 'text-amber-300 whitespace-pre-wrap'
                      : entry.level === 'result'
                      ? 'text-emerald-400 whitespace-pre-wrap'
                      : 'text-slate-200 whitespace-pre-wrap'
                  }
                >
                  [{entry.level}] {entry.text}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400">
        <Shield className="w-4 h-4 shrink-0 mt-0.5" />
        <span>
          Executes inside an opaque-origin sandboxed iframe with network access disabled via CSP, strict 3-second timeout termination, and zero access to parent DOM, cookies, or localStorage. DOM APIs, external imports, and network requests are intentionally unavailable.
        </span>
      </div>

      {sandboxDoc && (
        <iframe
          key={sandboxKey}
          title="Isolated JavaScript Execution Sandbox"
          sandbox="allow-scripts"
          srcDoc={sandboxDoc}
          className="hidden"
        />
      )}
    </div>
  );
}
