import { useState, useCallback, useEffect } from 'react';
import { Download, Eye, EyeOff, RefreshCw, Send } from 'lucide-react';
import { jsPDF } from 'jspdf';
import { cryptoRandomInt, downloadDataUrl } from '../../utils/browser';
import { addStudioAsset } from '../../utils/kdpStudioStore';

type Diff = 'Easy' | 'Medium' | 'Hard';

interface Placement {
  word: string;
  cells: [number, number][];
}

const DEFAULT_WORDS = 'PLANET\nGALAXY\nROCKET\nCOMET\nORBIT\nNEBULA\nSATURN\nASTEROID\nECLIPSE\nGRAVITY';
const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function buildWordSearch(wordsRaw: string[], size: number, diff: Diff) {
  const grid = Array.from({ length: size }, () => Array<string>(size).fill(''));
  const placed: Placement[] = [];
  const skipped: string[] = [];

  const dirs: [number, number][] =
    diff === 'Easy'
      ? [
          [0, 1],
          [1, 0],
        ]
      : diff === 'Medium'
      ? [
          [0, 1],
          [1, 0],
          [1, 1],
          [-1, 1],
        ]
      : [
          [0, 1],
          [0, -1],
          [1, 0],
          [-1, 0],
          [1, 1],
          [-1, -1],
          [1, -1],
          [-1, 1],
        ];

  const sorted = [...wordsRaw].sort((a, b) => b.length - a.length);

  for (const word of sorted) {
    if (word.length > size) {
      skipped.push(word);
      continue;
    }
    let ok = false;
    for (let attempt = 0; attempt < 200; attempt++) {
      const [dr, dc] = dirs[cryptoRandomInt(dirs.length)];
      const sr = cryptoRandomInt(size);
      const sc = cryptoRandomInt(size);
      const er = sr + dr * (word.length - 1);
      const ec = sc + dc * (word.length - 1);
      if (er < 0 || er >= size || ec < 0 || ec >= size) continue;

      let fits = true;
      for (let i = 0; i < word.length; i++) {
        const cur = grid[sr + dr * i][sc + dc * i];
        if (cur !== '' && cur !== word[i]) {
          fits = false;
          break;
        }
      }
      if (!fits) continue;

      const cells: [number, number][] = [];
      for (let i = 0; i < word.length; i++) {
        const r = sr + dr * i;
        const c = sc + dc * i;
        grid[r][c] = word[i];
        cells.push([r, c]);
      }
      placed.push({ word, cells });
      ok = true;
      break;
    }
    if (!ok) skipped.push(word);
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (grid[r][c] === '') grid[r][c] = ALPHA[cryptoRandomInt(ALPHA.length)];
    }
  }

  return { grid, placed, skipped };
}

export default function WordSearchGenerator() {
  const [wordsText, setWordsText] = useState(DEFAULT_WORDS);
  const [size, setSize] = useState(12);
  const [diff, setDiff] = useState<Diff>('Medium');
  const [showKey, setShowKey] = useState(false);
  const [queuedMsg, setQueuedMsg] = useState(false);
  const [data, setData] = useState(() =>
    buildWordSearch(DEFAULT_WORDS.split('\n'), 12, 'Medium')
  );

  const generate = useCallback(() => {
    const clean = Array.from(
      new Set(
        wordsText
          .split(/[\n,]+/)
          .map((w) => w.replace(/[^a-zA-Z]/g, '').toUpperCase())
          .filter((w) => w.length >= 2)
      )
    );
    setData(buildWordSearch(clean, size, diff));
  }, [wordsText, size, diff]);

  useEffect(() => {
    generate();
  }, [generate]);

  const highlighted = new Set<string>();
  if (showKey) {
    data.placed.forEach((p) => p.cells.forEach(([r, c]) => highlighted.add(`${r}-${c}`)));
  }

  const renderCanvas = (withKey: boolean): HTMLCanvasElement => {
    const cell = 42;
    const pad = 40;
    const canvas = document.createElement('canvas');
    canvas.width = size * cell + pad * 2;
    canvas.height = size * cell + pad * 2 + 120;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(withKey ? 'Word Search — Answer Key' : 'Word Search Puzzle', canvas.width / 2, 28);

    const keySet = new Set<string>();
    if (withKey) {
      data.placed.forEach((p) => p.cells.forEach(([r, c]) => keySet.add(`${r}-${c}`)));
    }

    ctx.font = 'bold 18px monospace';
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const x = pad + c * cell;
        const y = pad + 16 + r * cell;
        if (keySet.has(`${r}-${c}`)) {
          ctx.fillStyle = '#dbeafe';
          ctx.fillRect(x + 2, y + 2, cell - 4, cell - 4);
        }
        ctx.strokeStyle = '#cbd5e1';
        ctx.strokeRect(x, y, cell, cell);
        ctx.fillStyle = keySet.has(`${r}-${c}`) ? '#1d4ed8' : '#0f172a';
        ctx.fillText(data.grid[r][c], x + cell / 2, y + cell / 2 + 6);
      }
    }

    ctx.fillStyle = '#334155';
    ctx.font = '14px monospace';
    ctx.textAlign = 'left';
    const wordList = data.placed.map((p) => p.word).join('   ·   ');
    ctx.fillText(wordList.slice(0, 70), pad, size * cell + pad + 56);
    if (wordList.length > 70) {
      ctx.fillText(wordList.slice(70), pad, size * cell + pad + 80);
    }
    return canvas;
  };

  const exportPng = () => {
    downloadDataUrl('word-search.png', renderCanvas(showKey).toDataURL('image/png'));
  };

  const exportPdf = () => {
    const pdf = new jsPDF({ unit: 'pt', format: 'letter' });
    const c1 = renderCanvas(false);
    const c2 = renderCanvas(true);
    const w = 510;
    pdf.addImage(c1.toDataURL('image/png'), 'PNG', 51, 40, w, w * (c1.height / c1.width));
    pdf.addPage();
    pdf.addImage(c2.toDataURL('image/png'), 'PNG', 51, 40, w, w * (c2.height / c2.width));
    pdf.save('word-search-puzzle.pdf');
  };

  const queueForKdp = () => {
    addStudioAsset({
      sourceTool: 'Word Search Generator',
      title: `Word Search (${size}×${size} · ${data.placed.length} words)`,
      kind: 'activity',
      dataUrl: renderCanvas(false).toDataURL('image/png'),
      answerDataUrl: renderCanvas(true).toDataURL('image/png'),
    });
    setQueuedMsg(true);
    setTimeout(() => setQueuedMsg(false), 3000);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-4 space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="ws-words" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Word List (one per line)
          </label>
          <textarea
            id="ws-words"
            rows={8}
            value={wordsText}
            onChange={(e) => setWordsText(e.target.value)}
            className="w-full p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm uppercase"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label htmlFor="ws-size" className="block text-xs font-medium text-slate-600 dark:text-slate-400">Grid Size</label>
            <select id="ws-size" value={size} onChange={(e) => setSize(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm">
              {[8, 10, 12, 14, 16].map((n) => (
                <option key={n} value={n}>{n} × {n}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="ws-diff" className="block text-xs font-medium text-slate-600 dark:text-slate-400">Difficulty</label>
            <select id="ws-diff" value={diff} onChange={(e) => setDiff(e.target.value as Diff)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm">
              <option value="Easy">Easy</option>
              <option value="Medium">Medium</option>
              <option value="Hard">Hard</option>
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <button type="button" onClick={generate} className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium hover:bg-slate-800 dark:hover:bg-blue-500 cursor-pointer">
            <RefreshCw className="w-4 h-4" /> Regenerate Grid
          </button>
          <div className="grid grid-cols-3 gap-2">
            <button type="button" onClick={() => setShowKey((k) => !k)} className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800">
              {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              {showKey ? 'Hide' : 'Key'}
            </button>
            <button type="button" onClick={exportPng} className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800">
              <Download className="w-3.5 h-3.5" /> PNG
            </button>
            <button type="button" onClick={exportPdf} className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800">
              <Download className="w-3.5 h-3.5" /> PDF
            </button>
          </div>
          <button type="button" onClick={queueForKdp} className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-xs font-semibold cursor-pointer">
            <Send className="w-3.5 h-3.5" /> {queuedMsg ? 'Queued to KDP!' : 'Send to KDP Interior'}
          </button>
        </div>

        {data.skipped.length > 0 && (
          <p className="text-xs text-amber-700 dark:text-amber-400">
            Could not fit: {data.skipped.join(', ')}. Try increasing the grid size.
          </p>
        )}
      </div>

      <div className="lg:col-span-8 space-y-5">
        <div className="overflow-x-auto">
          <div
            className="grid border border-slate-300 dark:border-slate-700 w-fit mx-auto bg-white dark:bg-slate-950"
            style={{ gridTemplateColumns: `repeat(${size}, minmax(26px, 36px))` }}
          >
            {data.grid.map((row, r) =>
              row.map((letter, c) => {
                const active = highlighted.has(`${r}-${c}`);
                return (
                  <div
                    key={`${r}-${c}`}
                    className={`aspect-square flex items-center justify-center font-mono text-sm font-bold border border-slate-200 dark:border-slate-800 ${
                      active
                        ? 'bg-blue-100 dark:bg-blue-900/60 text-blue-800 dark:text-blue-200'
                        : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {letter}
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="space-y-2 border-t border-slate-100 dark:border-slate-800 pt-4">
          <h3 className="text-xs font-semibold text-slate-600 dark:text-slate-400">
            Words to find ({data.placed.length})
          </h3>
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 font-mono text-sm text-slate-800 dark:text-slate-200">
            {data.placed.map((p) => (
              <span key={p.word}>{p.word}</span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
