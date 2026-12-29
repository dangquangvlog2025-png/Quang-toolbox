import { useState, useMemo } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { CopyButton } from '../../components/ui/CopyButton';
import { downloadTextFile } from '../../utils/browser';

const WORDS = [
  'lorem', 'ipsum', 'dolor', 'sit', 'amet', 'consectetur', 'adipiscing', 'elit', 'sed', 'do',
  'eiusmod', 'tempor', 'incididunt', 'ut', 'labore', 'et', 'dolore', 'magna', 'aliqua', 'enim',
  'ad', 'minim', 'veniam', 'quis', 'nostrud', 'exercitation', 'ullamco', 'laboris', 'nisi',
  'aliquip', 'ex', 'ea', 'commodo', 'consequat', 'duis', 'aute', 'irure', 'in', 'reprehenderit',
  'voluptate', 'velit', 'esse', 'cillum', 'fugiat', 'nulla', 'pariatur', 'excepteur', 'sint',
  'occaecat', 'cupidatat', 'non', 'proident', 'sunt', 'culpa', 'qui', 'officia', 'deserunt',
  'mollit', 'anim', 'id', 'est', 'laborum', 'vitae', 'sapien', 'pellentesque', 'habitant',
  'morbi', 'tristique', 'senectus', 'netus', 'malesuada', 'fames', 'turpis', 'egestas',
];

function makeSentence(wordCount: number, seedOffset: number, startClassic: boolean): string {
  if (startClassic) {
    return 'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.';
  }
  const picked: string[] = [];
  for (let i = 0; i < wordCount; i++) {
    const idx = (seedOffset * 13 + i * 7 + i * i) % WORDS.length;
    picked.push(WORDS[idx]);
  }
  const first = picked[0].charAt(0).toUpperCase() + picked[0].slice(1);
  picked[0] = first;
  return picked.join(' ') + '.';
}

export default function LoremIpsumGenerator() {
  const [unit, setUnit] = useState<'paragraphs' | 'sentences' | 'words'>('paragraphs');
  const [count, setCount] = useState(3);
  const [startClassic, setStartClassic] = useState(true);
  const [seed, setSeed] = useState(1);

  const output = useMemo(() => {
    const safe = Math.min(200, Math.max(1, count || 1));
    if (unit === 'words') {
      const result: string[] = [];
      if (startClassic) {
        const prefix = ['Lorem', 'ipsum', 'dolor', 'sit', 'amet'];
        for (let i = 0; i < Math.min(safe, prefix.length); i++) result.push(prefix[i]);
      }
      while (result.length < safe) {
        result.push(WORDS[(result.length * 11 + seed * 17) % WORDS.length]);
      }
      return result.join(' ');
    }
    if (unit === 'sentences') {
      return Array.from({ length: safe }, (_, i) =>
        makeSentence(10 + ((i + seed) % 6), seed + i * 3, i === 0 && startClassic)
      ).join(' ');
    }
    return Array.from({ length: Math.min(50, safe) }, (_, p) =>
      Array.from({ length: 4 }, (_, s) =>
        makeSentence(11 + ((p + s + seed) % 7), seed * 5 + p * 7 + s * 3, p === 0 && s === 0 && startClassic)
      ).join(' ')
    ).join('\n\n');
  }, [unit, count, startClassic, seed]);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
        <div className="space-y-1.5">
          <label htmlFor="lorem-unit" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Generate by
          </label>
          <select
            id="lorem-unit"
            value={unit}
            onChange={(e) => setUnit(e.target.value as 'paragraphs' | 'sentences' | 'words')}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm"
          >
            <option value="paragraphs">Paragraphs</option>
            <option value="sentences">Sentences</option>
            <option value="words">Words</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="lorem-count" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Amount
          </label>
          <input
            id="lorem-count"
            type="number"
            min={1}
            max={unit === 'paragraphs' ? 50 : 200}
            value={count}
            onChange={(e) => setCount(Math.max(1, Number(e.target.value) || 1))}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono text-sm tabular-nums"
          />
        </div>

        <label className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={startClassic}
            onChange={(e) => setStartClassic(e.target.checked)}
            className="w-4 h-4 accent-slate-900 dark:accent-blue-500"
          />
          <span className="text-sm text-slate-700 dark:text-slate-200">Start with &ldquo;Lorem ipsum...&rdquo;</span>
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSeed((s) => s + 1)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 dark:bg-blue-600 text-white hover:bg-slate-800 dark:hover:bg-blue-500 cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
          Regenerate
        </button>
        <CopyButton text={output} />
        <button
          type="button"
          onClick={() => downloadTextFile('lorem-ipsum.txt', output)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          Download TXT
        </button>
      </div>

      <textarea
        readOnly
        rows={11}
        value={output}
        aria-label="Generated Lorem Ipsum text"
        className="w-full p-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 text-sm leading-relaxed focus:outline-none"
      />
    </div>
  );
}
