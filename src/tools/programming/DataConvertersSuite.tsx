import { useState } from 'react';
import { ArrowRightLeft, Download, Play, Shield } from 'lucide-react';
import {
  buildExportableMarkdownHtml,
  convertCsvToJson,
  convertJsonToCsv,
  convertJsonToXml,
  convertJsonToYaml,
  convertXmlToJson,
  convertYamlToJson,
  evaluateJsonPath,
  generateTypeScriptInterfaces,
  renderMarkdownSafely,
} from '../../utils/programming';
import { downloadTextFile } from '../../utils/browser';
import {
  DevCodeStats,
  DevOutputActions,
  DevStatusBanner,
  devBtnPrimary,
  devBtnSecondary,
  devInputClass,
  devSelectClass,
  devTextareaClass,
} from '../../components/programming/ProgrammingSharedUi';

// 1. Markdown Editor & Previewer
const SAMPLE_MD = `# Release Notes v2.4

A fast, client-side **developer release summary** with sanitized HTML preview.

## Highlights

- Added schema & YAML validation engines
- Improved SQL formatting across dialects
- Export clean standalone HTML or Markdown files

| Component | Status | Notes |
| --- | --- | --- |
| Parser | Ready | Zero server uploads |
| Preview | Sanitized | Blocks \`javascript:\` & \`<script>\` |

\`\`\`ts
export function greet(user: string): string {
  return \`Hello, \${user}!\`;
}
\`\`\`
`;

export function MarkdownEditorPreviewerTool() {
  const [markdown, setMarkdown] = useState(SAMPLE_MD);
  const [view, setView] = useState<'split' | 'edit' | 'preview'>('split');
  const rendered = renderMarkdownSafely(markdown);
  const exportHtml = buildExportableMarkdownHtml(markdown, 'Document Export');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
          {([
            { id: 'split', label: 'Split View' },
            { id: 'edit', label: 'Markdown' },
            { id: 'preview', label: 'Preview' },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setView(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                view === tab.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => downloadTextFile('document.md', markdown, 'text/markdown;charset=utf-8')}
            disabled={!markdown.trim()}
            className={devBtnSecondary}
          >
            <Download className="w-4 h-4" />
            Export .md
          </button>
          <button
            type="button"
            onClick={() => downloadTextFile('document.html', exportHtml, 'text/html;charset=utf-8')}
            disabled={!markdown.trim()}
            className={devBtnPrimary}
          >
            <Download className="w-4 h-4" />
            Export HTML
          </button>
        </div>
      </div>

      <div className={`grid gap-4 ${view === 'split' ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'}`}>
        {view !== 'preview' && (
          <div className="space-y-1.5">
            <label htmlFor="md-editor" className="text-xs font-medium text-slate-500 dark:text-slate-400">Markdown Source</label>
            <textarea
              id="md-editor"
              rows={18}
              value={markdown}
              onChange={(e) => setMarkdown(e.target.value)}
              spellCheck={false}
              className={devTextareaClass}
            />
          </div>
        )}
        {view !== 'edit' && (
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block">Sanitized Live Preview</span>
            <div
              className="h-[420px] overflow-y-auto p-5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 prose prose-slate dark:prose-invert max-w-none text-sm [&_h1]:text-2xl [&_h1]:font-bold [&_h1]:mb-3 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:mt-5 [&_h2]:mb-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_pre]:p-3 [&_pre]:rounded-lg [&_pre]:bg-slate-100 [&_pre]:dark:bg-slate-950 [&_pre]:overflow-x-auto [&_code]:font-mono [&_code]:text-xs [&_table]:w-full [&_table]:border-collapse [&_th]:border [&_th]:border-slate-200 [&_th]:dark:border-slate-700 [&_th]:px-3 [&_th]:py-1.5 [&_td]:border [&_td]:border-slate-200 [&_td]:dark:border-slate-700 [&_td]:px-3 [&_td]:py-1.5"
              dangerouslySetInnerHTML={{ __html: rendered.html }}
            />
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <Shield className="w-4 h-4 shrink-0" />
          Preview strips unsafe tags, event handlers, and script URLs automatically.
        </span>
        <span className="font-mono tabular-nums">{rendered.plainTextWords} words · {markdown.length} chars</span>
      </div>
    </div>
  );
}

// 2. JSON to XML
const SAMPLE_JSON_OBJ = `{
  "invoice": {
    "id": "INV-2026-041",
    "currency": "USD",
    "paid": true,
    "items": [
      { "sku": "PRO-01", "qty": 2, "price": 49.0 },
      { "sku": "ADD-09", "qty": 1, "price": 19.5 }
    ]
  }
}`;

export function JsonToXmlTool() {
  const [input, setInput] = useState(SAMPLE_JSON_OBJ);
  const [rootName, setRootName] = useState('root');
  const [output, setOutput] = useState(() => convertJsonToXml(SAMPLE_JSON_OBJ, { rootName: 'root' }).output);
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; message: string } | null>(null);

  const handleConvert = () => {
    const res = convertJsonToXml(input, { rootName });
    if (!res.ok && res.error) {
      setStatus({ type: 'err', message: res.error.message });
      return;
    }
    setOutput(res.output);
    setStatus({ type: 'ok', message: 'Converted JSON payload to well-formed XML.' });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={handleConvert} className={devBtnPrimary}>
          <ArrowRightLeft className="w-4 h-4" />
          Convert to XML
        </button>
        <input
          type="text"
          value={rootName}
          onChange={(e) => setRootName(e.target.value)}
          placeholder="Root element name"
          aria-label="Root element name"
          className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 w-40"
        />
        <DevOutputActions output={output} filename="converted.xml" mime="application/xml" onReset={() => { setInput(SAMPLE_JSON_OBJ); setOutput(''); setStatus(null); }} />
      </div>
      <DevStatusBanner status={status} />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-500 dark:text-slate-400">JSON Input</label>
          <textarea rows={15} value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} className={devTextareaClass} />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-500 dark:text-slate-400">XML Output</label>
          <textarea rows={15} readOnly value={output} className={devTextareaClass} />
        </div>
      </div>
    </div>
  );
}

// 3. XML to JSON
const SAMPLE_XML_CONVERT = `<?xml version="1.0" encoding="UTF-8"?>\n<library section="engineering">\n  <book id="101"><title>Clean Architecture</title><year>2017</year></book>\n  <book id="102"><title>Designing Data-Intensive Applications</title><year>2017</year></book>\n</library>`;

export function XmlToJsonTool() {
  const [input, setInput] = useState(SAMPLE_XML_CONVERT);
  const [includeAttributes, setIncludeAttributes] = useState(true);
  const [stripNamespaces, setStripNamespaces] = useState(false);
  const [output, setOutput] = useState(() => convertXmlToJson(SAMPLE_XML_CONVERT, { includeAttributes: true }).output);
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; message: string } | null>(null);

  const handleConvert = () => {
    const res = convertXmlToJson(input, { includeAttributes, stripNamespaces });
    if (!res.ok && res.error) {
      setStatus({ type: 'err', message: `${res.error.message} (Line ${res.error.line}, Col ${res.error.column})` });
      return;
    }
    setOutput(res.output);
    setStatus({ type: 'ok', message: 'Converted XML to structured JSON (@attributes / #text preserved).' });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={handleConvert} className={devBtnPrimary}>
          <ArrowRightLeft className="w-4 h-4" />
          Convert to JSON
        </button>
        <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
          <input type="checkbox" checked={includeAttributes} onChange={(e) => setIncludeAttributes(e.target.checked)} className="rounded" />
          Preserve @attributes
        </label>
        <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
          <input type="checkbox" checked={stripNamespaces} onChange={(e) => setStripNamespaces(e.target.checked)} className="rounded" />
          Strip XML namespaces
        </label>
        <DevOutputActions output={output} filename="converted.json" mime="application/json" onReset={() => { setInput(SAMPLE_XML_CONVERT); setOutput(''); setStatus(null); }} />
      </div>
      <DevStatusBanner status={status} />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <textarea rows={15} value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} aria-label="XML input" className={devTextareaClass} />
        <textarea rows={15} readOnly value={output} aria-label="JSON output" className={devTextareaClass} />
      </div>
    </div>
  );
}

// 4. JSON to CSV
const SAMPLE_JSON_ARRAY = `[\n  { "id": 1, "name": "Alice, M.", "profile": { "role": "admin", "city": "Seattle" } },\n  { "id": 2, "name": "Bob", "profile": { "role": "developer", "city": "Austin" } }\n]`;

export function JsonToCsvTool() {
  const [input, setInput] = useState(SAMPLE_JSON_ARRAY);
  const [delimiter, setDelimiter] = useState(',');
  const [includeHeader, setIncludeHeader] = useState(true);
  const [output, setOutput] = useState(() => convertJsonToCsv(SAMPLE_JSON_ARRAY, ',', true).output);
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; message: string } | null>(null);

  const handleConvert = () => {
    const res = convertJsonToCsv(input, delimiter, includeHeader);
    if (!res.ok && res.error) {
      setStatus({ type: 'err', message: res.error.message });
      return;
    }
    setOutput(res.output);
    setStatus({ type: 'ok', message: `Exported ${res.rowCount} row(s) and ${res.headers.length} column(s) to CSV.` });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={handleConvert} className={devBtnPrimary}>
          <ArrowRightLeft className="w-4 h-4" />
          Convert to CSV
        </button>
        <select aria-label="CSV delimiter" value={delimiter} onChange={(e) => setDelimiter(e.target.value)} className={devSelectClass}>
          <option value=",">Comma (,)</option>
          <option value=";">Semicolon (;)</option>
          <option value="\t">Tab (TSV)</option>
        </select>
        <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer px-2">
          <input type="checkbox" checked={includeHeader} onChange={(e) => setIncludeHeader(e.target.checked)} className="rounded" />
          Include header row
        </label>
        <DevOutputActions output={output} filename="export.csv" mime="text/csv" onReset={() => { setInput(SAMPLE_JSON_ARRAY); setOutput(''); setStatus(null); }} />
      </div>
      <DevStatusBanner status={status} />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <textarea rows={14} value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} aria-label="JSON array input" className={devTextareaClass} />
        <textarea rows={14} readOnly value={output} aria-label="CSV output" className={devTextareaClass} />
      </div>
    </div>
  );
}

// 5. CSV to JSON Converter (Replacement #3)
const SAMPLE_CSV = `id,name,active,score\n1,"Ada Lovelace",true,98.5\n2,"Alan Turing",true,99.0\n3,"Grace Hopper",true,97.2`;

export function CsvToJsonTool() {
  const [input, setInput] = useState(SAMPLE_CSV);
  const [delimiter, setDelimiter] = useState(',');
  const [hasHeader, setHasHeader] = useState(true);
  const [inferTypes, setInferTypes] = useState(true);
  const [output, setOutput] = useState(() => convertCsvToJson(SAMPLE_CSV).output);
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; message: string } | null>(null);

  const handleConvert = () => {
    const res = convertCsvToJson(input, { delimiter, hasHeader, inferTypes });
    if (!res.ok) {
      setStatus({ type: 'err', message: res.error || 'CSV parse failed.' });
      return;
    }
    setOutput(res.output);
    setStatus({ type: 'ok', message: `Parsed ${res.rowCount} record(s) into JSON.` });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={handleConvert} className={devBtnPrimary}>
          <ArrowRightLeft className="w-4 h-4" />
          Convert to JSON
        </button>
        <select aria-label="CSV delimiter" value={delimiter} onChange={(e) => setDelimiter(e.target.value)} className={devSelectClass}>
          <option value=",">Comma (,)</option>
          <option value=";">Semicolon (;)</option>
          <option value="\t">Tab (TSV)</option>
        </select>
        <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer px-1">
          <input type="checkbox" checked={hasHeader} onChange={(e) => setHasHeader(e.target.checked)} />
          First row headers
        </label>
        <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer px-1">
          <input type="checkbox" checked={inferTypes} onChange={(e) => setInferTypes(e.target.checked)} />
          Infer numbers & booleans
        </label>
        <DevOutputActions output={output} filename="data.json" mime="application/json" onReset={() => { setInput(SAMPLE_CSV); setOutput(''); setStatus(null); }} />
      </div>
      <DevStatusBanner status={status} />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <textarea rows={14} value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} aria-label="CSV input" className={devTextareaClass} />
        <textarea rows={14} readOnly value={output} aria-label="JSON output" className={devTextareaClass} />
      </div>
    </div>
  );
}

// 6. YAML to JSON / JSON to YAML Converter (Replacement #4)
const SAMPLE_BIDI_YAML = `app:\n  name: analytics-api\n  port: 4000\n  corsOrigins:\n    - https://app.example.com\n    - https://admin.example.com`;

export function YamlJsonConverterTool() {
  const [direction, setDirection] = useState<'yaml-to-json' | 'json-to-yaml'>('yaml-to-json');
  const [input, setInput] = useState(SAMPLE_BIDI_YAML);
  const [output, setOutput] = useState(() => convertYamlToJson(SAMPLE_BIDI_YAML).output);
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; message: string } | null>(null);

  const handleConvert = () => {
    const res = direction === 'yaml-to-json' ? convertYamlToJson(input, 2) : convertJsonToYaml(input, 2);
    if (!res.ok && res.error) {
      setStatus({ type: 'err', message: `${res.error.message} (Line ${res.error.line}, Col ${res.error.column})` });
      return;
    }
    setOutput(res.output);
    setStatus({ type: 'ok', message: direction === 'yaml-to-json' ? 'Converted YAML to JSON.' : 'Converted JSON to YAML.' });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={handleConvert} className={devBtnPrimary}>
          <ArrowRightLeft className="w-4 h-4" />
          Convert
        </button>
        <select
          aria-label="Conversion direction"
          value={direction}
          onChange={(e) => setDirection(e.target.value as 'yaml-to-json' | 'json-to-yaml')}
          className={devSelectClass}
        >
          <option value="yaml-to-json">YAML → JSON</option>
          <option value="json-to-yaml">JSON → YAML</option>
        </select>
        <button
          type="button"
          onClick={() => {
            const nextDir = direction === 'yaml-to-json' ? 'json-to-yaml' : 'yaml-to-json';
            setDirection(nextDir);
            if (output.trim()) {
              setInput(output);
              setOutput(input);
            }
            setStatus(null);
          }}
          className={devBtnSecondary}
        >
          Swap Sides
        </button>
        <DevOutputActions
          output={output}
          filename={direction === 'yaml-to-json' ? 'converted.json' : 'converted.yaml'}
          onReset={() => { setInput(SAMPLE_BIDI_YAML); setDirection('yaml-to-json'); setOutput(''); setStatus(null); }}
        />
      </div>
      <DevStatusBanner status={status} />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <textarea rows={14} value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} aria-label="Source payload" className={devTextareaClass} />
        <textarea rows={14} readOnly value={output} aria-label="Converted payload" className={devTextareaClass} />
      </div>
    </div>
  );
}

// 7. TypeScript Interface Generator (Replacement #5)
export function TypeScriptInterfaceGeneratorTool() {
  const [input, setInput] = useState(SAMPLE_JSON_OBJ);
  const [rootName, setRootName] = useState('OrderResponse');
  const [output, setOutput] = useState(() => generateTypeScriptInterfaces(SAMPLE_JSON_OBJ, 'OrderResponse').output);
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; message: string } | null>(null);

  const handleGenerate = () => {
    const res = generateTypeScriptInterfaces(input, rootName);
    if (!res.ok && res.error) {
      setStatus({ type: 'err', message: res.error.message });
      return;
    }
    setOutput(res.output);
    setStatus({ type: 'ok', message: 'Generated TypeScript interfaces from JSON payload.' });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={handleGenerate} className={devBtnPrimary}>
          Generate Interfaces
        </button>
        <input
          type="text"
          value={rootName}
          onChange={(e) => setRootName(e.target.value)}
          placeholder="Root interface name"
          aria-label="Root interface name"
          className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 w-44"
        />
        <DevOutputActions output={output} filename="types.ts" mime="text/typescript" onReset={() => { setInput(SAMPLE_JSON_OBJ); setOutput(''); setStatus(null); }} />
      </div>
      <DevStatusBanner status={status} />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <textarea rows={15} value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} aria-label="JSON sample" className={devTextareaClass} />
        <textarea rows={15} readOnly value={output} aria-label="TypeScript interfaces" className={devTextareaClass} />
      </div>
    </div>
  );
}

// 8. JSONPath Evaluator (Replacement #6)
const SAMPLE_JSONPATH_DATA = `{
  "store": {
    "books": [
      { "title": "Sayings of the Century", "price": 8.95, "inStock": true },
      { "title": "Sword of Honour", "price": 12.99, "inStock": false },
      { "title": "Moby Dick", "price": 8.99, "inStock": true }
    ]
  }
}`;

export function JsonPathTesterTool() {
  const [jsonInput, setJsonInput] = useState(SAMPLE_JSONPATH_DATA);
  const [expression, setExpression] = useState('$.store.books[?(@.price < 10)].title');
  const res = evaluateJsonPath(jsonInput, expression);
  const outputStr = res.ok ? JSON.stringify(res.matches.map((m) => m.value), null, 2) : '';

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          value={expression}
          onChange={(e) => setExpression(e.target.value)}
          placeholder="$.store.books[*].title"
          aria-label="JSONPath expression"
          className={`${devInputClass} font-mono flex-1`}
        />
        <DevOutputActions output={outputStr} filename="matches.json" mime="application/json" />
      </div>

      <div className="flex flex-wrap gap-2 text-xs">
        {[
          '$.store.books[*].title',
          '$.store.books[?(@.price < 10)]',
          '$..price',
          '$.store.books[-1]',
        ].map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => setExpression(preset)}
            className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 font-mono text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            {preset}
          </button>
        ))}
      </div>

      <DevStatusBanner
        status={
          res.ok
            ? { type: 'ok', message: `Matched ${res.matches.length} node(s).` }
            : { type: 'err', message: res.error || 'Invalid JSONPath query.' }
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-500 dark:text-slate-400">JSON Document</label>
          <textarea rows={14} value={jsonInput} onChange={(e) => setJsonInput(e.target.value)} spellCheck={false} className={devTextareaClass} />
          <DevCodeStats text={jsonInput} />
        </div>
        <div className="space-y-2">
          <label className="text-xs font-medium text-slate-500 dark:text-slate-400">Matched Values ({res.matches.length})</label>
          <textarea rows={10} readOnly value={outputStr} className={devTextareaClass} />
          {res.ok && res.matches.length > 0 && (
            <div className="max-h-32 overflow-y-auto p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-mono space-y-1 text-slate-600 dark:text-slate-300">
              {res.matches.slice(0, 25).map((m, idx) => (
                <div key={idx} className="truncate">{m.path}</div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
