import { useState, useMemo } from 'react';
import { RotateCcw } from 'lucide-react';
import { CopyButton } from '../../components/ui/CopyButton';

export default function WordCounter() {
  const [text, setText] = useState('');

  const stats = useMemo(() => {
    const trimmed = text.trim();
    const words = trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0;
    const chars = text.length;
    const charsNoSpaces = text.replace(/\s/g, '').length;
    const sentences = trimmed
      ? trimmed.split(/[.!?]+/).filter((s) => s.trim().length > 0).length
      : 0;
    const paragraphs = trimmed
      ? trimmed.split(/\n\s*\n/).filter((p) => p.trim().length > 0).length
      : 0;
    const readMinutes = words === 0 ? 0 : Math.ceil(words / 200);
    const readSeconds = words === 0 ? 0 : Math.round((words / 200) * 60);

    return { words, chars, charsNoSpaces, sentences, paragraphs, readMinutes, readSeconds };
  }, [text]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {[
          { label: 'Words', value: stats.words.toLocaleString() },
          { label: 'Characters', value: stats.chars.toLocaleString() },
          { label: 'No Spaces', value: stats.charsNoSpaces.toLocaleString() },
          { label: 'Sentences', value: stats.sentences.toLocaleString() },
          { label: 'Paragraphs', value: stats.paragraphs.toLocaleString() },
          {
            label: 'Reading Time',
            value:
              stats.words === 0
                ? '0 sec'
                : stats.readSeconds < 60
                ? `${stats.readSeconds} sec`
                : `~${stats.readMinutes} min`,
          },
        ].map((item) => (
          <div
            key={item.label}
            className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60"
          >
            <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">{item.label}</div>
            <div className="font-mono text-xl font-bold text-slate-900 dark:text-white tabular-nums">
              {item.value}
            </div>
          </div>
        ))}
      </div>

      <textarea
        rows={11}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Type or paste your text here to count words, characters, sentences, paragraphs, and reading time..."
        aria-label="Text to analyze"
        className="w-full p-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-slate-900 dark:focus:border-blue-500"
      />

      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => setText('')}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          Clear
        </button>
        <CopyButton text={text} label="Copy Text" variant="primary" />
      </div>
    </div>
  );
}
