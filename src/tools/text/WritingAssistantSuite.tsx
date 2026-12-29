import { useState, useMemo } from 'react';
import { Check, Loader2, Sparkles, X } from 'lucide-react';
import {
  analyzeTextStatistics,
  segmentSentences,
  tokenizeWords,
} from '../../utils/text';
import {
  TextActionBar,
  TextFileUploadButton,
  TextNoticeBanner,
  textAreaClass,
  textInputClass,
  textLabelClass,
} from '../../components/text/TextSharedUi';

interface GrammarIssue {
  original: string;
  suggestion: string;
  category: string;
  explanation: string;
}

interface GrammarAiPayload {
  correctedText: string;
  summary: string;
  issues: GrammarIssue[];
}

async function callTextAiAssist<T>(
  task: 'summarize' | 'generate-paragraph' | 'rewrite' | 'expand' | 'simplify' | 'grammar-check',
  text: string,
  options: Record<string, unknown> = {}
): Promise<T> {
  const res = await fetch('/api/text/ai-assist', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ task, text, options }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : `Request failed (${res.status}).`);
  }
  return data as T;
}

function summarizeExtractiveLocal(text: string, ratio: 'short' | 'medium' | 'detailed', asBullets: boolean): string {
  const sentences = segmentSentences(text);
  if (sentences.length <= 1) return text.trim();

  const words = tokenizeWords(text).map((w) => w.toLowerCase());
  const freq = new Map<string, number>();
  for (const w of words) {
    if (w.length < 3) continue;
    freq.set(w, (freq.get(w) || 0) + 1);
  }

  const scored = sentences.map((sentence, idx) => {
    const sWords = tokenizeWords(sentence).map((w) => w.toLowerCase());
    const score =
      sWords.reduce((sum, w) => sum + (freq.get(w) || 0), 0) / Math.max(1, Math.sqrt(sWords.length));
    // Slight lead boost for opening topic sentence
    return { sentence, idx, score: idx === 0 ? score * 1.15 : score };
  });

  const targetCount =
    ratio === 'short'
      ? Math.max(1, Math.min(2, Math.ceil(sentences.length * 0.25)))
      : ratio === 'medium'
      ? Math.max(2, Math.min(4, Math.ceil(sentences.length * 0.45)))
      : Math.max(3, Math.min(6, Math.ceil(sentences.length * 0.65)));

  const top = [...scored]
    .sort((a, b) => b.score - a.score)
    .slice(0, targetCount)
    .sort((a, b) => a.idx - b.idx);

  return asBullets
    ? top.map((t) => `- ${t.sentence}`).join('\n')
    : top.map((t) => t.sentence).join(' ');
}

function checkGrammarLocalRules(text: string): GrammarIssue[] {
  const issues: GrammarIssue[] = [];
  let match: RegExpExecArray | null;

  const repeatedWord = /\b([A-Za-zÀ-ỹ]+)\s+\1\b/giu;
  while ((match = repeatedWord.exec(text)) !== null) {
    issues.push({
      original: match[0],
      suggestion: match[1],
      category: 'Repeated word',
      explanation: `Word "${match[1]}" appears twice consecutively.`,
    });
  }

  const doubleSpace = / {2,}/g;
  while ((match = doubleSpace.exec(text)) !== null) {
    issues.push({
      original: match[0],
      suggestion: ' ',
      category: 'Spacing',
      explanation: 'Multiple consecutive spaces between words.',
    });
  }

  const spaceBeforePunct = /\s+([,.;!?])/g;
  while ((match = spaceBeforePunct.exec(text)) !== null) {
    issues.push({
      original: match[0],
      suggestion: match[1],
      category: 'Punctuation spacing',
      explanation: `Remove extra space before "${match[1]}".`,
    });
  }

  const lowerSentenceStart = /(^|[.!?]\s+)([a-zà-ỹ])/gmu;
  while ((match = lowerSentenceStart.exec(text)) !== null) {
    issues.push({
      original: match[0],
      suggestion: `${match[1]}${match[2].toUpperCase()}`,
      category: 'Capitalization',
      explanation: 'Sentence begins with a lowercase letter.',
    });
  }

  return issues.slice(0, 40);
}

function AiTransmissionBanner() {
  return (
    <TextNoticeBanner>
      AI Writing features submit your entered text to the server-side Gemini API (<span className="font-mono">store: false</span>). Review output for accuracy and avoid pasting confidential secrets or credentials.
    </TextNoticeBanner>
  );
}

// 1. Text Summarizer (AI Abstractive + Local Extractive mode)
export function TextSummarizerTool() {
  const [input, setInput] = useState(
    'Clear documentation saves teams significant onboarding time and reduces support tickets. When engineers write concise guides with concrete examples, new contributors ship their first changes faster. However, documentation quickly goes stale unless updates happen alongside code changes. Treating docs as part of the definition of done keeps accuracy high across releases.'
  );
  const [engineMode, setEngineMode] = useState<'ai' | 'extractive'>('ai');
  const [format, setFormat] = useState<'paragraph' | 'bullets'>('bullets');
  const [length, setLength] = useState<'short' | 'medium' | 'detailed'>('medium');
  const [output, setOutput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSummarize = async () => {
    setError('');
    if (!input.trim()) {
      setError('Enter or upload text to summarize.');
      return;
    }
    if (engineMode === 'extractive') {
      setOutput(summarizeExtractiveLocal(input, length, format === 'bullets'));
      return;
    }
    setLoading(true);
    try {
      const res = await callTextAiAssist<{ output: string }>('summarize', input, { format, length });
      setOutput(res.output);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Summarization failed.');
    } finally {
      setLoading(false);
    }
  };

  const inWords = tokenizeWords(input).length;
  const outWords = tokenizeWords(output).length;
  const reductionPct = inWords > 0 && outWords > 0 ? Math.max(0, Math.round(((inWords - outWords) / inWords) * 100)) : 0;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
        <div className="space-y-1">
          <label htmlFor="sum-eng" className="text-xs font-medium text-slate-600 dark:text-slate-300">Mode</label>
          <select id="sum-eng" value={engineMode} onChange={(e) => setEngineMode(e.target.value as 'ai' | 'extractive')} className={textInputClass}>
            <option value="ai">AI Abstractive Summary (Server Gemini)</option>
            <option value="extractive">Local Extractive Summary (Offline)</option>
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="sum-fmt" className="text-xs font-medium text-slate-600 dark:text-slate-300">Format</label>
          <select id="sum-fmt" value={format} onChange={(e) => setFormat(e.target.value as 'paragraph' | 'bullets')} className={textInputClass}>
            <option value="bullets">Key Bullet Points</option>
            <option value="paragraph">Summary Paragraph</option>
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="sum-len" className="text-xs font-medium text-slate-600 dark:text-slate-300">Target length</label>
          <select id="sum-len" value={length} onChange={(e) => setLength(e.target.value as 'short' | 'medium' | 'detailed')} className={textInputClass}>
            <option value="short">Short</option>
            <option value="medium">Medium</option>
            <option value="detailed">Detailed</option>
          </select>
        </div>
      </div>

      {engineMode === 'ai' && <AiTransmissionBanner />}
      {error && <TextNoticeBanner tone="error">{error}</TextNoticeBanner>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="sum-in" className={textLabelClass}>Source text ({inWords} words)</label>
            <TextFileUploadButton onLoaded={(f) => setInput(f.text)} onError={setError} />
          </div>
          <textarea id="sum-in" rows={9} value={input} onChange={(e) => setInput(e.target.value)} className={textAreaClass} />
        </div>
        <div className="space-y-1.5">
          <span className={textLabelClass}>
            Summary output {outWords > 0 ? `(${outWords} words · ${reductionPct}% shorter)` : ''}
          </span>
          <textarea readOnly rows={9} value={output} placeholder="Click Summarize Text to generate..." className={textAreaClass} />
        </div>
      </div>

      <TextActionBar
        copyText={output}
        downloadFilename="summary.txt"
        downloadContent={output}
        onReset={() => {
          setInput('');
          setOutput('');
          setError('');
        }}
        statsText={outWords > 0 ? `Reduced ${inWords} → ${outWords} words` : `${inWords} source words`}
        extraActions={
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleSummarize()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 dark:bg-blue-600 text-white hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-50 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {loading ? 'Summarizing...' : 'Summarize Text'}
          </button>
        }
      />
    </div>
  );
}

// 2. Paragraph Generator
export function ParagraphGeneratorTool() {
  const [topic, setTopic] = useState('Why typography and spacing improve reading comprehension in web tools');
  const [tone, setTone] = useState('Informative & Clear');
  const [audience, setAudience] = useState('General readers');
  const [language, setLanguage] = useState('English');
  const [paragraphs, setParagraphs] = useState(2);
  const [length, setLength] = useState<'short' | 'medium' | 'long'>('medium');
  const [output, setOutput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleGenerate = async () => {
    setError('');
    if (!topic.trim()) {
      setError('Enter a topic or key points first.');
      return;
    }
    setLoading(true);
    try {
      const res = await callTextAiAssist<{ output: string }>('generate-paragraph', topic, {
        tone,
        audience,
        language,
        paragraphs,
        length,
      });
      setOutput(res.output);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Generation failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
        <div className="space-y-1">
          <label htmlFor="pg-tone" className="text-xs font-medium text-slate-600 dark:text-slate-300">Tone</label>
          <select id="pg-tone" value={tone} onChange={(e) => setTone(e.target.value)} className={textInputClass}>
            <option value="Informative & Clear">Informative &amp; Clear</option>
            <option value="Professional">Professional</option>
            <option value="Conversational">Conversational</option>
            <option value="Academic">Academic</option>
            <option value="Persuasive">Persuasive</option>
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="pg-aud" className="text-xs font-medium text-slate-600 dark:text-slate-300">Target audience</label>
          <input id="pg-aud" type="text" value={audience} onChange={(e) => setAudience(e.target.value)} className={textInputClass} />
        </div>
        <div className="space-y-1">
          <label htmlFor="pg-lang" className="text-xs font-medium text-slate-600 dark:text-slate-300">Language</label>
          <select id="pg-lang" value={language} onChange={(e) => setLanguage(e.target.value)} className={textInputClass}>
            <option value="English">English</option>
            <option value="Vietnamese">Vietnamese (Tiếng Việt)</option>
          </select>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label htmlFor="pg-cnt" className="text-xs font-medium text-slate-600 dark:text-slate-300">Count</label>
            <select id="pg-cnt" value={paragraphs} onChange={(e) => setParagraphs(Number(e.target.value))} className={textInputClass}>
              {[1, 2, 3, 4].map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="pg-len" className="text-xs font-medium text-slate-600 dark:text-slate-300">Length</label>
            <select id="pg-len" value={length} onChange={(e) => setLength(e.target.value as 'short' | 'medium' | 'long')} className={textInputClass}>
              <option value="short">Short</option>
              <option value="medium">Medium</option>
              <option value="long">Long</option>
            </select>
          </div>
        </div>
      </div>

      <AiTransmissionBanner />
      {error && <TextNoticeBanner tone="error">{error}</TextNoticeBanner>}

      <div className="space-y-1.5">
        <label htmlFor="pg-topic" className={textLabelClass}>Topic or key bullet points</label>
        <textarea id="pg-topic" rows={3} value={topic} onChange={(e) => setTopic(e.target.value)} className={textAreaClass} />
      </div>

      <div className="space-y-1.5">
        <span className={textLabelClass}>Generated paragraph(s)</span>
        <textarea readOnly rows={9} value={output} placeholder="Click Generate Paragraphs to draft copy..." className={textAreaClass} />
      </div>

      <TextActionBar
        copyText={output}
        downloadFilename="generated-paragraphs.txt"
        downloadContent={output}
        onReset={() => {
          setTopic('');
          setOutput('');
          setError('');
        }}
        statsText={output ? `${tokenizeWords(output).length} words generated` : ''}
        extraActions={
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleGenerate()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 dark:bg-blue-600 text-white hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-50 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {loading ? 'Generating...' : 'Generate Paragraphs'}
          </button>
        }
      />
    </div>
  );
}

// 3. Sentence Rewriter
export function SentenceRewriterTool() {
  const [input, setInput] = useState(
    'Hey team, sorry for the delay on this update — we hit a minor bug in the export button but we got it fixed and it should be live soon.'
  );
  const [tone, setTone] = useState('Professional');
  const [output, setOutput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleRewrite = async () => {
    setError('');
    if (!input.trim()) {
      setError('Enter sentences or text to rewrite.');
      return;
    }
    setLoading(true);
    try {
      const res = await callTextAiAssist<{ output: string }>('rewrite', input, { tone });
      setOutput(res.output);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Rewrite failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2 p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
        <span className="text-xs font-medium text-slate-600 dark:text-slate-300 mr-1">Target tone:</span>
        {['Professional', 'Formal', 'Casual', 'Concise', 'Creative', 'Academic'].map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTone(t)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md border cursor-pointer ${
              tone === t
                ? 'bg-slate-900 dark:bg-blue-600 text-white border-slate-900 dark:border-blue-600'
                : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <AiTransmissionBanner />
      {error && <TextNoticeBanner tone="error">{error}</TextNoticeBanner>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="rew-in" className={textLabelClass}>Original text</label>
          <textarea id="rew-in" rows={8} value={input} onChange={(e) => setInput(e.target.value)} className={textAreaClass} />
        </div>
        <div className="space-y-1.5">
          <span className={textLabelClass}>Rewritten ({tone})</span>
          <textarea readOnly rows={8} value={output} placeholder="Click Rewrite Text to preview..." className={textAreaClass} />
        </div>
      </div>

      <TextActionBar
        copyText={output}
        downloadFilename="rewritten-text.txt"
        downloadContent={output}
        onReset={() => {
          setInput('');
          setOutput('');
          setError('');
        }}
        statsText={output ? `${tokenizeWords(output).length} words` : ''}
        extraActions={
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleRewrite()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 dark:bg-blue-600 text-white hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-50 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {loading ? 'Rewriting...' : 'Rewrite Text'}
          </button>
        }
      />
    </div>
  );
}

// 4. Text Expander
export function TextExpanderTool() {
  const [input, setInput] = useState(
    '- Always validate user input on the server.\n- Return clear error messages without leaking stack traces.'
  );
  const [depth, setDepth] = useState<'moderate' | 'detailed'>('moderate');
  const [tone, setTone] = useState('Clear & Instructional');
  const [output, setOutput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleExpand = async () => {
    setError('');
    if (!input.trim()) {
      setError('Enter a short draft or bullet outline first.');
      return;
    }
    setLoading(true);
    try {
      const res = await callTextAiAssist<{ output: string }>('expand', input, { depth, tone });
      setOutput(res.output);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Expansion failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
        <div className="space-y-1">
          <label htmlFor="exp-depth" className="text-xs font-medium text-slate-600 dark:text-slate-300">Expansion level</label>
          <select id="exp-depth" value={depth} onChange={(e) => setDepth(e.target.value as 'moderate' | 'detailed')} className={textInputClass}>
            <option value="moderate">Moderate (2×–3× elaboration)</option>
            <option value="detailed">Detailed (Full multi-sentence explanation)</option>
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="exp-tone" className="text-xs font-medium text-slate-600 dark:text-slate-300">Writing style</label>
          <select id="exp-tone" value={tone} onChange={(e) => setTone(e.target.value)} className={textInputClass}>
            <option value="Clear & Instructional">Clear &amp; Instructional</option>
            <option value="Professional">Professional</option>
            <option value="Friendly & Accessible">Friendly &amp; Accessible</option>
          </select>
        </div>
      </div>

      <AiTransmissionBanner />
      {error && <TextNoticeBanner tone="error">{error}</TextNoticeBanner>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="exp-in" className={textLabelClass}>Short outline or draft</label>
          <textarea id="exp-in" rows={9} value={input} onChange={(e) => setInput(e.target.value)} className={textAreaClass} />
        </div>
        <div className="space-y-1.5">
          <span className={textLabelClass}>Expanded prose</span>
          <textarea readOnly rows={9} value={output} placeholder="Click Expand Text to generate..." className={textAreaClass} />
        </div>
      </div>

      <TextActionBar
        copyText={output}
        downloadFilename="expanded-text.txt"
        downloadContent={output}
        onReset={() => {
          setInput('');
          setOutput('');
          setError('');
        }}
        statsText={
          output
            ? `${tokenizeWords(input).length} → ${tokenizeWords(output).length} words`
            : `${tokenizeWords(input).length} input words`
        }
        extraActions={
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleExpand()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 dark:bg-blue-600 text-white hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-50 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {loading ? 'Expanding...' : 'Expand Text'}
          </button>
        }
      />
    </div>
  );
}

// 5. Text Simplifier
export function TextSimplifierTool() {
  const [input, setInput] = useState(
    'Notwithstanding the aforementioned architectural stipulations, asynchronous reconciliation mechanisms necessitate deterministic idempotency keys to ameliorate transient network bifurcations.'
  );
  const [level, setLevel] = useState('Plain English (General audience)');
  const [output, setOutput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const inStats = useMemo(() => analyzeTextStatistics(input), [input]);
  const outStats = useMemo(() => analyzeTextStatistics(output), [output]);

  const handleSimplify = async () => {
    setError('');
    if (!input.trim()) {
      setError('Enter complex text to simplify.');
      return;
    }
    setLoading(true);
    try {
      const res = await callTextAiAssist<{ output: string }>('simplify', input, { level });
      setOutput(res.output);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Simplification failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3 p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
        <label htmlFor="simp-lvl" className="text-xs font-medium text-slate-600 dark:text-slate-300">Target reading level</label>
        <select id="simp-lvl" value={level} onChange={(e) => setLevel(e.target.value)} className={`${textInputClass} w-auto`}>
          <option value="Plain English (General audience)">Plain Language (General Audience)</option>
          <option value="Easy-to-Read (Short simple sentences)">Easy-to-Read (Short Sentences)</option>
          <option value="Middle school reading level">Student / Beginner Friendly</option>
        </select>
        <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums ml-auto">
          Source Flesch Ease: {inStats.fleschReadingEase}
          {output ? ` → Simplified: ${outStats.fleschReadingEase}` : ''}
        </span>
      </div>

      <AiTransmissionBanner />
      {error && <TextNoticeBanner tone="error">{error}</TextNoticeBanner>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="simp-in" className={textLabelClass}>Complex source text</label>
          <textarea id="simp-in" rows={8} value={input} onChange={(e) => setInput(e.target.value)} className={textAreaClass} />
        </div>
        <div className="space-y-1.5">
          <span className={textLabelClass}>Simplified output</span>
          <textarea readOnly rows={8} value={output} placeholder="Click Simplify Text to improve clarity..." className={textAreaClass} />
        </div>
      </div>

      <TextActionBar
        copyText={output}
        downloadFilename="simplified-text.txt"
        downloadContent={output}
        onReset={() => {
          setInput('');
          setOutput('');
          setError('');
        }}
        statsText={output ? `Readability score: ${inStats.fleschReadingEase} → ${outStats.fleschReadingEase}` : ''}
        extraActions={
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleSimplify()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 dark:bg-blue-600 text-white hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-50 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {loading ? 'Simplifying...' : 'Simplify Text'}
          </button>
        }
      />
    </div>
  );
}

// 6. Grammar & Punctuation Checker (Local Rule Check + Gemini AI Structured Fixes)
export function GrammarPunctuationCheckerTool() {
  const [input, setInput] = useState(
    'this report have two  extra spaces and a repeated the the word , plus a missing ending period'
  );
  const [checkMode, setCheckMode] = useState<'ai' | 'local'>('ai');
  const [issues, setIssues] = useState<GrammarIssue[]>([]);
  const [correctedDraft, setCorrectedDraft] = useState('');
  const [summary, setSummary] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleCheck = async () => {
    setError('');
    if (!input.trim()) {
      setError('Enter text to check.');
      return;
    }
    if (checkMode === 'local') {
      const localIssues = checkGrammarLocalRules(input);
      setIssues(localIssues);
      let cleaned = input;
      for (const issue of localIssues) {
        cleaned = cleaned.replace(issue.original, issue.suggestion);
      }
      setCorrectedDraft(cleaned);
      setSummary(
        localIssues.length === 0
          ? 'No mechanical spacing, capitalization, or repeated-word issues detected by local rules.'
          : `Detected ${localIssues.length} mechanical rule issue(s) locally in your browser.`
      );
      return;
    }

    setLoading(true);
    try {
      const res = await callTextAiAssist<{ result: GrammarAiPayload }>('grammar-check', input);
      setIssues(Array.isArray(res.result.issues) ? res.result.issues : []);
      setCorrectedDraft(res.result.correctedText || input);
      setSummary(res.result.summary || 'Review complete.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Grammar check failed.');
    } finally {
      setLoading(false);
    }
  };

  const acceptSingleFix = (idx: number) => {
    const issue = issues[idx];
    if (!issue) return;
    setInput((prev) => prev.replace(issue.original, issue.suggestion));
    setIssues((prev) => prev.filter((_, i) => i !== idx));
  };

  const rejectSingleFix = (idx: number) => {
    setIssues((prev) => prev.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setCheckMode('ai')}
            className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md cursor-pointer ${
              checkMode === 'ai'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            AI Grammar &amp; Spelling Review
          </button>
          <button
            type="button"
            onClick={() => setCheckMode('local')}
            className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md cursor-pointer ${
              checkMode === 'local'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Local Mechanical Rules (Offline)
          </button>
        </div>
        <TextFileUploadButton onLoaded={(f) => setInput(f.text)} onError={setError} />
      </div>

      {checkMode === 'ai' && <AiTransmissionBanner />}
      {error && <TextNoticeBanner tone="error">{error}</TextNoticeBanner>}

      <div className="space-y-1.5">
        <label htmlFor="gpc-in" className={textLabelClass}>Draft text</label>
        <textarea id="gpc-in" rows={7} value={input} onChange={(e) => setInput(e.target.value)} className={textAreaClass} />
      </div>

      {summary && <TextNoticeBanner>{summary}</TextNoticeBanner>}

      {issues.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className={textLabelClass}>Suggested corrections ({issues.length})</span>
            {correctedDraft && (
              <button
                type="button"
                onClick={() => {
                  setInput(correctedDraft);
                  setIssues([]);
                }}
                className="px-3 py-1.5 text-xs font-medium rounded-lg bg-emerald-700 text-white hover:bg-emerald-600 cursor-pointer"
              >
                Apply Full Corrected Version
              </button>
            )}
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800">
            {issues.map((issue, idx) => (
              <div key={`${idx}-${issue.original}`} className="p-3.5 flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{issue.category}</div>
                  <div className="text-sm">
                    <span className="line-through text-rose-700 dark:text-rose-400 font-mono">{issue.original}</span>
                    <span className="mx-2 text-slate-400">→</span>
                    <span className="text-emerald-700 dark:text-emerald-400 font-mono font-medium">{issue.suggestion}</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{issue.explanation}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => acceptSingleFix(idx)}
                    title="Accept fix"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Accept
                  </button>
                  <button
                    type="button"
                    onClick={() => rejectSingleFix(idx)}
                    title="Dismiss suggestion"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    Dismiss
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <TextActionBar
        copyText={input}
        copyLabel="Copy Text"
        downloadFilename="proofread-text.txt"
        downloadContent={input}
        onReset={() => {
          setInput('');
          setIssues([]);
          setCorrectedDraft('');
          setSummary('');
          setError('');
        }}
        statsText={`${tokenizeWords(input).length} words · ${issues.length} open suggestion(s)`}
        extraActions={
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleCheck()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 dark:bg-blue-600 text-white hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-50 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {loading ? 'Checking...' : 'Check Grammar & Punctuation'}
          </button>
        }
      />
    </div>
  );
}
