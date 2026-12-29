import { useMemo, useState } from 'react';
import { Clock, GitCompare, ShieldAlert, Wand2 } from 'lucide-react';
import {
  REGEX_TEMPLATES,
  analyzeJsComplexity,
  computeLineDiff,
  parseCronExpression,
  testRegexSafely,
} from '../../utils/programming';
import {
  DevOutputActions,
  DevStatGrid,
  DevStatusBanner,
  devBtnPrimary,
  devBtnSecondary,
  devInputClass,
  devTextareaClass,
} from '../../components/programming/ProgrammingSharedUi';
import { CopyButton } from '../../components/ui/CopyButton';

// 1. Regex Tester
const SAMPLE_REGEX_TEXT = `Order #A1042 confirmed for alice@example.com ($128.50)\nOrder #B2099 confirmed for dev-ops@company.org ($42.00)\nPending refund for bob+test@domain.co.uk`;

export function RegexTesterTool() {
  const [pattern, setPattern] = useState('([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,})');
  const [flags, setFlags] = useState('g');
  const [testText, setTestText] = useState(SAMPLE_REGEX_TEXT);

  const toggleFlag = (f: string) => {
    setFlags((prev) => (prev.includes(f) ? prev.replace(f, '') : prev + f));
  };

  const result = useMemo(() => testRegexSafely(pattern, flags, testText), [pattern, flags, testText]);

  const highlightedParts = useMemo(() => {
    if (!result.ok || result.matches.length === 0) return null;
    const segments: Array<{ text: string; matched: boolean }> = [];
    let cursor = 0;
    for (const m of result.matches.slice(0, 300)) {
      if (m.index > cursor) {
        segments.push({ text: testText.slice(cursor, m.index), matched: false });
      }
      if (m.length > 0) {
        segments.push({ text: testText.slice(m.index, m.index + m.length), matched: true });
      }
      cursor = Math.max(cursor, m.index + m.length);
    }
    if (cursor < testText.length) {
      segments.push({ text: testText.slice(cursor), matched: false });
    }
    return segments;
  }, [result, testText]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-3 items-center">
        <div className="flex items-center gap-2">
          <span className="font-mono text-slate-400 text-lg">/</span>
          <input
            type="text"
            value={pattern}
            onChange={(e) => setPattern(e.target.value)}
            placeholder="Regular expression pattern"
            aria-label="Regular expression pattern"
            className={`${devInputClass} font-mono`}
          />
          <span className="font-mono text-slate-400 text-lg">/{flags}</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { f: 'g', label: 'g global' },
            { f: 'i', label: 'i case' },
            { f: 'm', label: 'm multiline' },
            { f: 's', label: 's dotAll' },
          ].map((item) => (
            <button
              key={item.f}
              type="button"
              onClick={() => toggleFlag(item.f)}
              className={`px-2.5 py-1.5 text-xs font-mono rounded-lg border cursor-pointer ${
                flags.includes(item.f)
                  ? 'border-slate-900 dark:border-blue-500 bg-slate-900 dark:bg-blue-600 text-white'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <DevStatusBanner
        status={
          result.ok
            ? { type: 'ok', message: `Found ${result.matches.length} match(es).` }
            : { type: 'err', message: result.error || 'Invalid regular expression.' }
        }
        warnings={result.warnings}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="regex-test-text" className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Test String
          </label>
          <textarea id="regex-test-text" rows={10} value={testText} onChange={(e) => setTestText(e.target.value)} spellCheck={false} className={devTextareaClass} />
        </div>

        <div className="space-y-1.5">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block">Highlighted Matches</span>
          <div className="h-[234px] overflow-y-auto p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs sm:text-sm whitespace-pre-wrap break-words leading-relaxed">
            {highlightedParts
              ? highlightedParts.map((seg, i) =>
                  seg.matched ? (
                    <mark key={i} className="bg-amber-200 dark:bg-amber-500/35 text-slate-900 dark:text-amber-100 rounded px-0.5">
                      {seg.text}
                    </mark>
                  ) : (
                    <span key={i}>{seg.text}</span>
                  )
                )
              : <span className="text-slate-400">No matches highlighted.</span>}
          </div>
        </div>
      </div>

      {result.ok && result.matches.length > 0 && (
        <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
          <table className="w-full text-xs sm:text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-left text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-3.5 py-2 font-medium">#</th>
                <th className="px-3.5 py-2 font-medium">Match</th>
                <th className="px-3.5 py-2 font-medium">Index</th>
                <th className="px-3.5 py-2 font-medium">Capture Groups</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
              {result.matches.slice(0, 50).map((m, idx) => (
                <tr key={idx}>
                  <td className="px-3.5 py-2 text-slate-500 tabular-nums">{idx + 1}</td>
                  <td className="px-3.5 py-2 text-slate-900 dark:text-white">{m.match || '(empty string)'}</td>
                  <td className="px-3.5 py-2 text-slate-500 tabular-nums">{m.index}</td>
                  <td className="px-3.5 py-2 text-slate-600 dark:text-slate-300">
                    {m.groups.length > 0 ? m.groups.map((g, gi) => `$${gi + 1}: ${g}`).join(' · ') : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// 2. Regex Generator
export function RegexGeneratorTool() {
  const [selectedId, setSelectedId] = useState(REGEX_TEMPLATES[0].id);
  const [customTest, setCustomTest] = useState(REGEX_TEMPLATES[0].sampleMatch);

  const template = REGEX_TEMPLATES.find((t) => t.id === selectedId) || REGEX_TEMPLATES[0];
  const check = testRegexSafely(template.pattern, template.flags, customTest, 10);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {REGEX_TEMPLATES.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setSelectedId(t.id);
              setCustomTest(t.sampleMatch);
            }}
            className={`text-left p-3 rounded-lg border text-sm transition-colors cursor-pointer ${
              t.id === selectedId
                ? 'border-slate-900 dark:border-blue-500 bg-slate-900 dark:bg-blue-600 text-white'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <div className="font-medium">{t.label}</div>
          </button>
        ))}
      </div>

      <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Generated Pattern</span>
          <CopyButton text={`/${template.pattern}/${template.flags}`} label="Copy Regex Literal" variant="primary" />
        </div>
        <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-xs sm:text-sm break-all text-slate-900 dark:text-slate-100">
          /{template.pattern}/{template.flags}
        </div>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">{template.explanation}</p>
        <p className="text-xs text-amber-700 dark:text-amber-300 inline-flex items-start gap-1.5">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <span>Template caveat: {template.caveat}</span>
        </p>
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="gen-test-input" className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Verify Pattern Against Sample
          </label>
          <div className="flex gap-2">
            <button type="button" onClick={() => setCustomTest(template.sampleMatch)} className={devBtnSecondary}>
              Load Valid Sample
            </button>
            <button type="button" onClick={() => setCustomTest(template.sampleNonMatch)} className={devBtnSecondary}>
              Load Invalid Sample
            </button>
          </div>
        </div>
        <input id="gen-test-input" type="text" value={customTest} onChange={(e) => setCustomTest(e.target.value)} className={`${devInputClass} font-mono`} />
        <DevStatusBanner
          status={
            check.ok && check.matches.length > 0
              ? { type: 'ok', message: 'Input matches the generated template.' }
              : { type: 'err', message: 'Input does NOT match the generated template.' }
          }
        />
      </div>
    </div>
  );
}

// 3. Cron Expression Parser
export function CronExpressionParserTool() {
  const [expr, setExpr] = useState('*/15 9-17 * * 1-5');
  const [count, setCount] = useState(8);
  const parsed = useMemo(() => parseCronExpression(expr, count), [expr, count]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row gap-3">
        <input
          type="text"
          value={expr}
          onChange={(e) => setExpr(e.target.value)}
          placeholder="*/15 9-17 * * 1-5"
          aria-label="5-field cron expression"
          className={`${devInputClass} font-mono text-base flex-1`}
        />
        <select
          aria-label="Next execution count"
          value={count}
          onChange={(e) => setCount(Number(e.target.value))}
          className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200"
        >
          <option value={5}>Next 5 runs</option>
          <option value={8}>Next 8 runs</option>
          <option value={12}>Next 12 runs</option>
        </select>
        <CopyButton text={expr} label="Copy Cron" />
      </div>

      <div className="flex flex-wrap gap-2 text-xs">
        {[
          { label: 'Every 15m (Work Hours)', val: '*/15 9-17 * * 1-5' },
          { label: 'Daily Midnight UTC', val: '0 0 * * *' },
          { label: 'Weekly Sunday 03:30', val: '30 3 * * 0' },
          { label: 'Monthly 1st @ 06:00', val: '0 6 1 * *' },
          { label: '@hourly', val: '@hourly' },
        ].map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => setExpr(p.val)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            {p.label}
          </button>
        ))}
      </div>

      <DevStatusBanner
        status={
          parsed.ok
            ? { type: 'ok', message: parsed.humanSummary }
            : { type: 'err', message: parsed.error || 'Invalid cron expression.' }
        }
        warnings={parsed.warnings}
      />

      {parsed.ok && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/70 text-xs font-semibold text-slate-600 dark:text-slate-300">
              Field Breakdown ({parsed.normalizedExpression})
            </div>
            <table className="w-full text-xs sm:text-sm">
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {parsed.fields.map((f) => (
                  <tr key={f.field}>
                    <td className="px-4 py-2.5 font-medium text-slate-700 dark:text-slate-200">{f.field}</td>
                    <td className="px-4 py-2.5 font-mono text-blue-700 dark:text-blue-400">{f.raw}</td>
                    <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">{f.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/70 text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              Upcoming Scheduled Executions (UTC)
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-xs sm:text-sm">
              {parsed.nextRunsUtc.length === 0 ? (
                <div className="p-4 text-slate-500">No upcoming matching timestamps found in range.</div>
              ) : (
                parsed.nextRunsUtc.map((utc, idx) => (
                  <div key={utc} className="px-4 py-2 flex items-center justify-between gap-2 tabular-nums">
                    <span className="text-slate-400">#{idx + 1}</span>
                    <span className="text-slate-900 dark:text-slate-100">{utc}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// 4. Diff Checker
const SAMPLE_DIFF_A = `export interface Config {\n  host: string;\n  port: number;\n  retries: number;\n}\n\nexport const defaults = {\n  host: "localhost",\n  port: 3000,\n  retries: 2,\n};`;
const SAMPLE_DIFF_B = `export interface Config {\n  host: string;\n  port: number;\n  timeoutMs: number;\n}\n\nexport const defaults = {\n  host: "0.0.0.0",\n  port: 8080,\n  timeoutMs: 5000,\n};`;

export function DiffCheckerTool() {
  const [originalText, setOriginalText] = useState(SAMPLE_DIFF_A);
  const [modifiedText, setModifiedText] = useState(SAMPLE_DIFF_B);
  const [ignoreWhitespace, setIgnoreWhitespace] = useState(false);
  const [ignoreCase, setIgnoreCase] = useState(false);

  const diff = useMemo(
    () => computeLineDiff(originalText, modifiedText, { ignoreWhitespace, ignoreCase }),
    [originalText, modifiedText, ignoreWhitespace, ignoreCase]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-800 dark:text-slate-200">
          <GitCompare className="w-4 h-4" />
          Line Diff
        </span>
        <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
          <input type="checkbox" checked={ignoreWhitespace} onChange={(e) => setIgnoreWhitespace(e.target.checked)} />
          Ignore whitespace
        </label>
        <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
          <input type="checkbox" checked={ignoreCase} onChange={(e) => setIgnoreCase(e.target.checked)} />
          Ignore case
        </label>
        <DevOutputActions
          output={diff.unifiedPatch}
          filename="changes.patch"
          onReset={() => { setOriginalText(SAMPLE_DIFF_A); setModifiedText(SAMPLE_DIFF_B); }}
        />
      </div>

      <DevStatGrid
        items={[
          { label: 'Added Lines (+)', value: diff.additions },
          { label: 'Removed Lines (-)', value: diff.deletions },
          { label: 'Unchanged Lines', value: diff.unchanged },
          { label: 'Total Diff Rows', value: diff.lines.length },
        ]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-500 dark:text-slate-400">Original Text</label>
          <textarea rows={9} value={originalText} onChange={(e) => setOriginalText(e.target.value)} spellCheck={false} className={devTextareaClass} />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-500 dark:text-slate-400">Modified Text</label>
          <textarea rows={9} value={modifiedText} onChange={(e) => setModifiedText(e.target.value)} spellCheck={false} className={devTextareaClass} />
        </div>
      </div>

      <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden font-mono text-xs">
        <div className="px-4 py-2 bg-slate-50 dark:bg-slate-800/70 font-sans text-xs font-semibold text-slate-600 dark:text-slate-300">
          Unified Comparison View
        </div>
        <div className="max-h-96 overflow-y-auto divide-y divide-slate-100/80 dark:divide-slate-800/70">
          {diff.lines.map((line, idx) => (
            <div
              key={idx}
              className={`grid grid-cols-[44px_44px_24px_1fr] items-start ${
                line.type === 'add'
                  ? 'bg-emerald-50/90 dark:bg-emerald-950/35 text-emerald-900 dark:text-emerald-200'
                  : line.type === 'remove'
                  ? 'bg-rose-50/90 dark:bg-rose-950/35 text-rose-900 dark:text-rose-200'
                  : 'text-slate-700 dark:text-slate-300'
              }`}
            >
              <span className="px-2 py-1 text-right text-slate-400 select-none tabular-nums">{line.leftLineNo ?? ''}</span>
              <span className="px-2 py-1 text-right text-slate-400 select-none tabular-nums border-r border-slate-200/70 dark:border-slate-800">{line.rightLineNo ?? ''}</span>
              <span className="px-2 py-1 text-center font-bold select-none">
                {line.type === 'add' ? '+' : line.type === 'remove' ? '-' : ' '}
              </span>
              <span className="px-2 py-1 whitespace-pre-wrap break-all">{line.text || ' '}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// 5. JS/TS Static Complexity Analyzer (Replacement #8)
const SAMPLE_COMPLEXITY_JS = `import { parse } from "./parser";\n\nexport function evaluateRules(items, strictMode) {\n  if (!Array.isArray(items) || items.length === 0) return [];\n  const out = [];\n  for (const item of items) {\n    if (item.enabled && (strictMode || item.priority > 5)) {\n      out.push(item.score > 10 ? "high" : "normal");\n    } else if (item.fallback) {\n      out.push("fallback");\n    }\n  }\n  return out;\n}`;

export function JsComplexityAnalyzerTool() {
  const [code, setCode] = useState(SAMPLE_COMPLEXITY_JS);
  const report = useMemo(() => analyzeJsComplexity(code), [code]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-800 dark:text-slate-200">
          <Wand2 className="w-4 h-4" />
          Static Complexity Metrics (Zero Execution)
        </span>
        <button type="button" onClick={() => setCode(SAMPLE_COMPLEXITY_JS)} className={devBtnSecondary}>
          Reset Sample
        </button>
      </div>

      <DevStatGrid
        items={[
          { label: 'Cyclomatic Complexity', value: report.cyclomaticComplexity },
          { label: 'Maintainability Rating', value: report.rating },
          { label: 'Functions Detected', value: report.functionCount },
          { label: 'Max Brace Nesting', value: report.maxBraceDepth },
        ]}
      />

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs font-mono">
        <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800">Total Lines: {report.totalLines}</div>
        <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800">Code Lines: {report.codeLines}</div>
        <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800">Comments: {report.commentLines}</div>
        <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800">Imports/Exports: {report.importCount}/{report.exportCount}</div>
        <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800">TODO/FIXME: {report.todoCount}</div>
      </div>

      <textarea rows={14} value={code} onChange={(e) => setCode(e.target.value)} spellCheck={false} aria-label="JS/TS code to analyze" className={devTextareaClass} />
    </div>
  );
}
