import { useState, useMemo } from 'react';
import { Download, Eye, EyeOff, RefreshCw, Send } from 'lucide-react';
import { jsPDF } from 'jspdf';
import { cryptoRandomInt, downloadDataUrl } from '../../utils/browser';
import { addStudioAsset } from '../../utils/kdpStudioStore';

const DEFAULT_LIST = 'TOOLBOX\nPUZZLE\nNOTEBOOK\nCALENDAR\nSECURITY\nFINANCE';

function scrambleWord(word: string, seed: number): string {
  const chars = word.toUpperCase().split('');
  if (chars.length <= 2) return chars.join('');
  for (let attempt = 0; attempt < 8; attempt++) {
    const arr = [...chars];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = (cryptoRandomInt(i + 1) + seed) % (i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    if (arr.join('') !== word.toUpperCase()) return arr.join('');
  }
  return chars.reverse().join('');
}

export default function WordTilePuzzle() {
  const [text, setText] = useState(DEFAULT_LIST);
  const [difficulty, setDifficulty] = useState<'Easy' | 'Medium' | 'Hard'>('Medium');
  const [showKey, setShowKey] = useState(false);
  const [seed, setSeed] = useState(1);
  const [queuedMsg, setQueuedMsg] = useState(false);

  const items = useMemo(() => {
    const words = text
      .split(/\n+/)
      .map((w) => w.replace(/[^a-zA-Z]/g, '').toUpperCase())
      .filter((w) => w.length >= 2);

    return words.map((word, idx) => ({
      original: word,
      scrambled: scrambleWord(word, seed + idx),
      hintCount: difficulty === 'Easy' ? Math.max(1, Math.floor(word.length / 3)) : difficulty === 'Medium' ? 1 : 0,
    }));
  }, [text, difficulty, seed]);

  const buildCanvas = (withAnswers: boolean) => {
    const canvas = document.createElement('canvas');
    canvas.width = 900;
    canvas.height = Math.max(400, 140 + items.length * 95);
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(withAnswers ? 'Word Tile Puzzle — Answer Key' : 'Word Tile Puzzle', 450, 52);

    items.forEach((it, idx) => {
      const y = 110 + idx * 95;
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#475569';
      ctx.fillText(`${idx + 1}.`, 48, y + 26);

      const letters = it.scrambled.split('');
      letters.forEach((ch, li) => {
        const x = 90 + li * 48;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, 40, 40);
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 20px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(ch, x + 20, y + 27);
      });

      ctx.font = '18px monospace';
      ctx.textAlign = 'left';
      ctx.fillStyle = withAnswers ? '#1d4ed8' : '#64748b';
      const rightText = withAnswers
        ? `= ${it.original}`
        : `= ${it.original
            .split('')
            .map((ch, i) => (i < it.hintCount ? ch : '_'))
            .join(' ')}`;
      ctx.fillText(rightText, 90 + letters.length * 48 + 24, y + 26);
    });

    return canvas;
  };

  const exportPng = () => {
    downloadDataUrl('word-tile-puzzle.png', buildCanvas(showKey).toDataURL('image/png'));
  };

  const exportPdf = () => {
    const pdf = new jsPDF({ unit: 'pt', format: 'letter' });
    const c1 = buildCanvas(false);
    const c2 = buildCanvas(true);
    const w = 520;
    pdf.addImage(c1.toDataURL('image/png'), 'PNG', 46, 40, w, Math.min(700, w * (c1.height / c1.width)));
    pdf.addPage();
    pdf.addImage(c2.toDataURL('image/png'), 'PNG', 46, 40, w, Math.min(700, w * (c2.height / c2.width)));
    pdf.save('word-tile-puzzle.pdf');
  };

  const queueForKdp = () => {
    addStudioAsset({
      sourceTool: 'Word Tile Puzzle',
      title: `Word Tile Puzzle (${items.length} words)`,
      kind: 'activity',
      dataUrl: buildCanvas(false).toDataURL('image/png'),
      answerDataUrl: buildCanvas(true).toDataURL('image/png'),
    });
    setQueuedMsg(true);
    setTimeout(() => setQueuedMsg(false), 3000);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-4 space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="wt-words" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Words (one per line)
          </label>
          <textarea
            id="wt-words"
            rows={7}
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="w-full p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm uppercase"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="wt-diff" className="block text-xs font-medium text-slate-600 dark:text-slate-400">Difficulty</label>
          <select id="wt-diff" value={difficulty} onChange={(e) => setDifficulty(e.target.value as 'Easy' | 'Medium' | 'Hard')} className="w-full px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm">
            <option value="Easy">Easy (multiple hint letters)</option>
            <option value="Medium">Medium (first letter hint)</option>
            <option value="Hard">Hard (no hints)</option>
          </select>
        </div>

        <div className="flex flex-col gap-2">
          <button type="button" onClick={() => setSeed((s) => s + 1)} className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium cursor-pointer">
            <RefreshCw className="w-4 h-4" /> Reshuffle Tiles
          </button>
          <div className="grid grid-cols-3 gap-2">
            <button type="button" onClick={() => setShowKey((k) => !k)} className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer">
              {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              {showKey ? 'Hide' : 'Key'}
            </button>
            <button type="button" onClick={exportPng} className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer">
              <Download className="w-3.5 h-3.5" /> PNG
            </button>
            <button type="button" onClick={exportPdf} className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer">
              <Download className="w-3.5 h-3.5" /> PDF
            </button>
          </div>
          <button
            type="button"
            onClick={queueForKdp}
            disabled={items.length === 0}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-xs font-medium disabled:opacity-40 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" /> {queuedMsg ? 'Queued to KDP!' : 'Send to KDP Interior'}
          </button>
        </div>
      </div>

      <div className="lg:col-span-8 space-y-4">
        {items.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-400 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl">
            Enter at least one word (2+ letters) to generate tiles.
          </div>
        ) : (
          items.map((it, idx) => (
            <div
              key={`${it.original}-${idx}`}
              className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex flex-col sm:flex-row sm:items-center gap-4"
            >
              <span className="font-mono text-xs text-slate-400 w-6 shrink-0">{idx + 1}.</span>
              <div className="flex flex-wrap gap-1.5">
                {it.scrambled.split('').map((ch, i) => (
                  <span
                    key={i}
                    className="w-9 h-9 rounded-md border-2 border-slate-800 dark:border-slate-400 bg-white dark:bg-slate-900 font-mono font-bold text-base flex items-center justify-center text-slate-900 dark:text-white"
                  >
                    {ch}
                  </span>
                ))}
              </div>
              <div className="sm:ml-auto font-mono text-sm tracking-widest">
                {showKey ? (
                  <span className="font-bold text-blue-700 dark:text-blue-400">{it.original}</span>
                ) : (
                  <span className="text-slate-500">
                    {it.original
                      .split('')
                      .map((ch, i) => (i < it.hintCount ? ch : '_'))
                      .join(' ')}
                  </span>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
