import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  HelpCircle,
  Layers,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  generateCrossword,
  validateCrossword,
  type CrosswordEntryInput,
  type GeneratedCrossword,
} from '../../utils/kdpGenerators';
import {
  generateAnagrams,
  generateCryptogram,
  generateWordScrambleSet,
  HANGMAN_WORD_BANK,
  validateDictionaryWord,
  type WordDifficulty,
} from '../../utils/puzzleWordEngines';
import {
  createPrintCanvas,
  drawPrintHeader,
  exportCanvasesToPdf,
  exportJsonData,
  exportTxtData,
} from '../../utils/puzzleExportHelpers';
import { PuzzleStudioActionBar } from '../../components/puzzles/PuzzleStudioControls';
import { cryptoRandomInt } from '../../utils/browser';
import { playPuzzleTone } from '../../utils/puzzleSoundFx';

// ============================================================================
// TOOL 8: CROSSWORD GENERATOR
// ============================================================================

const DEFAULT_CROSSWORD_LINES = [
  'PUZZLE: A game or problem designed to test ingenuity',
  'ALGORITHM: Step-by-step procedure for solving a task',
  'CROSSWORD: Grid puzzle with intersecting across and down clues',
  'CIPHER: Secret way of writing coded messages',
  'ANAGRAM: Word formed by rearranging letters of another',
  'SOLVER: Person or routine that finds the answer',
  'GRID: Network of evenly spaced horizontal and vertical lines',
  'CLUE: Hint that guides you toward the hidden word',
  'LOGIC: Reasoning conducted according to strict validity',
  'SYNTAX: Rules governing structure in language or code',
].join('\n');

function parseCrosswordInput(text: string): CrosswordEntryInput[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const idx = line.indexOf(':');
      if (idx === -1) return { word: line, clue: `Definition for ${line}` };
      return { word: line.slice(0, idx).trim(), clue: line.slice(idx + 1).trim() };
    });
}

function renderCrosswordPrintCanvas(cw: GeneratedCrossword, showAnswers: boolean, title: string): HTMLCanvasElement {
  const { canvas, ctx } = createPrintCanvas(1200, 1550);
  const topY = drawPrintHeader(ctx, 1200, title, showAnswers ? 'Answer Key' : 'Printable Crossword Worksheet');

  const pad = 70;
  const maxGridW = 1200 - pad * 2;
  const maxGridH = 740;
  const cell = Math.max(24, Math.floor(Math.min(maxGridW / cw.cols, maxGridH / cw.rows)));
  const startX = Math.round((1200 - cell * cw.cols) / 2);

  for (let r = 0; r < cw.rows; r++) {
    for (let c = 0; c < cw.cols; c++) {
      const ch = cw.grid[r][c];
      const x = startX + c * cell;
      const y = topY + r * cell;
      if (ch === null) {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(x, y, cell, cell);
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x, y, cell, cell);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x, y, cell, cell);

        const num = cw.cellNumbers[`${r},${c}`];
        if (num) {
          ctx.fillStyle = '#475569';
          ctx.font = `bold ${Math.max(10, Math.round(cell * 0.28))}px sans-serif`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillText(String(num), x + 3, y + 2);
        }
        if (showAnswers) {
          ctx.fillStyle = '#1d4ed8';
          ctx.font = `bold ${Math.max(13, Math.round(cell * 0.52))}px monospace`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(ch, x + cell / 2, y + cell / 2 + 2);
        }
      }
    }
  }

  const clueYStart = topY + cw.rows * cell + 42;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('ACROSS', pad, clueYStart);
  ctx.fillText('DOWN', 620, clueYStart);

  ctx.font = '15px sans-serif';
  ctx.fillStyle = '#334155';
  cw.across.slice(0, 14).forEach((item, i) => {
    ctx.fillText(`${item.number}. ${item.clue}`.slice(0, 56), pad, clueYStart + 28 + i * 24);
  });
  cw.down.slice(0, 14).forEach((item, i) => {
    ctx.fillText(`${item.number}. ${item.clue}`.slice(0, 56), 620, clueYStart + 28 + i * 24);
  });

  return canvas;
}

function buildCrosswordSvg(cw: GeneratedCrossword, showAnswers: boolean): string {
  const cell = 38;
  const pad = 24;
  const w = cw.cols * cell + pad * 2;
  const h = cw.rows * cell + pad * 2;
  const rects: string[] = [];
  for (let r = 0; r < cw.rows; r++) {
    for (let c = 0; c < cw.cols; c++) {
      const ch = cw.grid[r][c];
      const x = pad + c * cell;
      const y = pad + r * cell;
      if (ch === null) {
        rects.push(`<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="#0f172a"/>`);
      } else {
        rects.push(`<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="#ffffff" stroke="#334155" stroke-width="1.2"/>`);
        const num = cw.cellNumbers[`${r},${c}`];
        if (num) {
          rects.push(`<text x="${x + 3}" y="${y + 11}" font-size="10" font-family="sans-serif" font-weight="700" fill="#475569">${num}</text>`);
        }
        if (showAnswers) {
          rects.push(`<text x="${x + cell / 2}" y="${y + cell * 0.68}" font-size="18" font-family="monospace" font-weight="700" text-anchor="middle" fill="#1d4ed8">${ch}</text>`);
        }
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="#ffffff"/>${rects.join('')}</svg>`;
}

export function CrosswordGeneratorTool() {
  const [rawText, setRawText] = useState(DEFAULT_CROSSWORD_LINES);
  const [maxSize, setMaxSize] = useState(17);
  const [difficulty, setDifficulty] = useState<WordDifficulty>('medium');
  const [showSolution, setShowSolution] = useState(false);
  const [userGrid, setUserGrid] = useState<Record<string, string>>({});
  const [seed, setSeed] = useState(0);

  const crossword = useMemo(() => {
    let entries = parseCrosswordInput(rawText);
    if (difficulty === 'easy') {
      entries = entries.filter((e) => e.word.replace(/[^a-zA-Z]/g, '').length <= 8 || entries.length <= 5);
    } else if (difficulty === 'hard') {
      entries = [...entries].sort((a, b) => b.word.length - a.word.length);
    }
    if (seed > 0 && entries.length > 2) {
      const rot = seed % entries.length;
      entries = [...entries.slice(rot), ...entries.slice(0, rot)];
    }
    return generateCrossword(entries, maxSize);
  }, [rawText, maxSize, difficulty, seed]);

  const isValid = useMemo(() => validateCrossword(crossword), [crossword]);

  const solvedCount = useMemo(() => {
    let total = 0;
    let correct = 0;
    for (let r = 0; r < crossword.rows; r++) {
      for (let c = 0; c < crossword.cols; c++) {
        const ch = crossword.grid[r][c];
        if (ch !== null) {
          total++;
          if ((userGrid[`${r},${c}`] || '').toUpperCase() === ch) correct++;
        }
      }
    }
    return { total, correct };
  }, [crossword, userGrid]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-4 space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="cw-input" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Words &amp; Clues (WORD: Clue)
          </label>
          <textarea
            id="cw-input"
            rows={9}
            value={rawText}
            onChange={(e) => {
              setRawText(e.target.value);
              setUserGrid({});
            }}
            className="w-full p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs leading-relaxed text-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label htmlFor="cw-size" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Max Grid Span
            </label>
            <select
              id="cw-size"
              value={maxSize}
              onChange={(e) => setMaxSize(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
            >
              {[13, 15, 17, 19, 21].map((n) => (
                <option key={n} value={n}>{n} × {n}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="cw-diff" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Difficulty
            </label>
            <select
              id="cw-diff"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as WordDifficulty)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
            >
              <option value="easy">Easy (Shorter Words)</option>
              <option value="medium">Medium (Balanced)</option>
              <option value="hard">Hard (Longest Dense)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setSeed((s) => s + 1);
              setUserGrid({});
            }}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium hover:bg-slate-800 dark:hover:bg-blue-500 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" /> Rebuild Layout
          </button>
          <button
            type="button"
            onClick={() => setShowSolution((v) => !v)}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {showSolution ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            {showSolution ? 'Hide Key' : 'Answer Key'}
          </button>
        </div>

        <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-xs text-slate-600 dark:text-slate-400 space-y-1">
          <div className="flex items-center justify-between">
            <span>Grid Status</span>
            <span className="font-semibold text-emerald-700 dark:text-emerald-400">
              {isValid ? '● VERIFIED' : 'INVALID'} · {crossword.rows}×{crossword.cols}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span>Interactive Progress</span>
            <span className="font-mono tabular-nums">{solvedCount.correct}/{solvedCount.total} cells</span>
          </div>
          {crossword.skipped.length > 0 && (
            <p className="text-amber-700 dark:text-amber-400 pt-1">
              Unplaced words ({crossword.skipped.length}): {crossword.skipped.join(', ')}
            </p>
          )}
        </div>
      </div>

      <div className="lg:col-span-8 space-y-5">
        <PuzzleStudioActionBar
          sourceTool="Crossword Generator"
          puzzleTitle={`Crossword Puzzle (${crossword.across.length + crossword.down.length} clues)`}
          fileSlug="crossword-puzzle"
          buildPuzzleCanvas={() => renderCrosswordPrintCanvas(crossword, false, 'Crossword Puzzle')}
          buildAnswerCanvas={() => renderCrosswordPrintCanvas(crossword, true, 'Crossword Puzzle')}
          buildSvgString={() => buildCrosswordSvg(crossword, showSolution)}
        />

        <div className="overflow-x-auto pb-2">
          <div
            className="grid mx-auto w-fit border-2 border-slate-900 dark:border-slate-500 bg-slate-900 dark:bg-slate-950"
            style={{ gridTemplateColumns: `repeat(${crossword.cols}, minmax(28px, 36px))` }}
          >
            {crossword.grid.map((row, r) =>
              row.map((ch, c) => {
                const key = `${r},${c}`;
                const num = crossword.cellNumbers[key];
                if (ch === null) {
                  return <div key={key} className="aspect-square bg-slate-900 dark:bg-slate-950" />;
                }
                const val = userGrid[key] || '';
                const matched = val.toUpperCase() === ch;
                return (
                  <div
                    key={key}
                    className="relative aspect-square bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
                  >
                    {num && (
                      <span className="absolute top-0.5 left-0.5 text-[9px] leading-none font-bold text-slate-500 dark:text-slate-400 pointer-events-none select-none">
                        {num}
                      </span>
                    )}
                    <input
                      type="text"
                      maxLength={1}
                      aria-label={`Crossword row ${r + 1} col ${c + 1}`}
                      value={showSolution ? ch : val}
                      readOnly={showSolution}
                      onChange={(e) => {
                        const letter = e.target.value.replace(/[^a-zA-Z]/g, '').toUpperCase();
                        setUserGrid((prev) => ({ ...prev, [key]: letter }));
                      }}
                      className={`w-full h-full text-center font-mono text-sm font-bold uppercase bg-transparent focus:outline-none focus:bg-blue-50 dark:focus:bg-blue-950/60 ${
                        showSolution
                          ? 'text-blue-600 dark:text-blue-400'
                          : val && matched
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : val
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    />
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-slate-200 dark:border-slate-800 pt-4">
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              Across ({crossword.across.length})
            </h3>
            <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-200">
              {crossword.across.map((item) => (
                <li key={`a-${item.number}`} className="flex gap-2">
                  <span className="font-mono font-bold text-slate-900 dark:text-white shrink-0">{item.number}.</span>
                  <span>
                    {item.clue}
                    {showSolution && (
                      <span className="ml-2 font-mono text-xs text-blue-600 dark:text-blue-400">[{item.word}]</span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              Down ({crossword.down.length})
            </h3>
            <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-200">
              {crossword.down.map((item) => (
                <li key={`d-${item.number}`} className="flex gap-2">
                  <span className="font-mono font-bold text-slate-900 dark:text-white shrink-0">{item.number}.</span>
                  <span>
                    {item.clue}
                    {showSolution && (
                      <span className="ml-2 font-mono text-xs text-blue-600 dark:text-blue-400">[{item.word}]</span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// TOOL 9: ANAGRAM GENERATOR
// ============================================================================

export function AnagramGeneratorTool() {
  const [inputText, setInputText] = useState('LISTEN\nEARTH\nMASTER\nASTRONOMER');
  const [customDictText, setCustomDictText] = useState('');
  const [difficulty, setDifficulty] = useState<WordDifficulty>('medium');
  const [showPermutations, setShowPermutations] = useState(true);

  const customWords = useMemo(
    () =>
      customDictText
        .split(/[\n,]+/)
        .map((w) => w.trim())
        .filter(Boolean),
    [customDictText]
  );

  const results = useMemo(() => {
    const lines = inputText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 12);
    return lines.map((line) => ({
      res: generateAnagrams(line, { difficulty, customDictionary: customWords, maxPermutations: 48 }),
      inDict: validateDictionaryWord(line, customWords),
    }));
  }, [inputText, customWords, difficulty]);

  const exportTxt = () => {
    const lines = results.map(
      ({ res }) =>
        `${res.normalized}:\n  Dictionary Anagrams: ${res.exactAnagrams.join(', ') || 'None'}\n  Multi-Word Phrases: ${
          res.multiWordSplits.slice(0, 10).join(' | ') || 'None'
        }`
    );
    exportTxtData('anagram-results.txt', lines.join('\n\n'));
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-4 space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="ana-input" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Words or Phrases (one per line)
          </label>
          <textarea
            id="ana-input"
            rows={5}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="LISTEN&#10;TOM MARVOLO RIDDLE"
            className="w-full p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm uppercase text-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="ana-dict" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
            Optional Custom Dictionary (Unicode/Vietnamese supported)
          </label>
          <textarea
            id="ana-dict"
            rows={3}
            value={customDictText}
            onChange={(e) => setCustomDictText(e.target.value)}
            placeholder="Extra valid dictionary words..."
            className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs text-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="ana-diff" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
            Difficulty Filter
          </label>
          <select
            id="ana-diff"
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as WordDifficulty)}
            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
          >
            <option value="easy">Easy (All words &amp; short splits)</option>
            <option value="medium">Medium (Balanced matches)</option>
            <option value="hard">Hard (Longer ≥4-letter anagrams)</option>
          </select>
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={showPermutations}
            onChange={(e) => setShowPermutations(e.target.checked)}
            className="rounded accent-blue-600"
          />
          Show raw letter permutations for puzzle creation
        </label>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={exportTxt}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Export TXT
          </button>
          <button
            type="button"
            onClick={() => exportJsonData('anagrams.json', results.map((r) => r.res))}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Export JSON
          </button>
        </div>
      </div>

      <div className="lg:col-span-8 space-y-4">
        {results.map(({ res, inDict }, i) => (
          <div
            key={`${res.normalized}-${i}`}
            className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
              <div className="font-mono text-lg font-bold text-slate-900 dark:text-white tracking-wider">
                {res.normalized || res.input}
              </div>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {inDict ? '● Valid Dictionary Entry' : '○ Custom Input'}
              </span>
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                Dictionary Single-Word Anagrams ({res.exactAnagrams.length})
              </div>
              {res.exactAnagrams.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {res.exactAnagrams.map((word) => (
                    <span
                      key={word}
                      className="px-2.5 py-1 rounded-md bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 font-mono text-sm font-semibold text-blue-700 dark:text-blue-300"
                    >
                      {word}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400">No exact single-word dictionary anagrams found.</p>
              )}
            </div>

            {res.multiWordSplits.length > 0 && (
              <div>
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                  Two-Word Dictionary Solutions ({res.multiWordSplits.length})
                </div>
                <div className="flex flex-wrap gap-2">
                  {res.multiWordSplits.slice(0, 14).map((phrase) => (
                    <span
                      key={phrase}
                      className="px-2.5 py-1 rounded-md bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-300"
                    >
                      {phrase}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {showPermutations && res.permutations.length > 0 && (
              <div>
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                  Letter Permutations (showing {Math.min(24, res.permutations.length)})
                </div>
                <div className="flex flex-wrap gap-1.5 font-mono text-xs text-slate-600 dark:text-slate-300">
                  {res.permutations.slice(0, 24).map((perm) => (
                    <span key={perm} className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                      {perm}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// TOOL 10: WORD SCRAMBLE GENERATOR (with Bulk Worksheet + KDP)
// ============================================================================

const DEFAULT_SCRAMBLE_WORDS = [
  'UNIVERSE: All existing matter and space',
  'SOLAR SYSTEM: Sun and the planets orbiting it',
  'TELESCOPE: Instrument to observe distant stars',
  'ASTEROID: Small rocky body orbiting the sun',
  'METEORITE: Space rock reaching Earth surface',
  'CONSTELLATION: Pattern of stars in the night sky',
  'VIETNAM: Southeast Asian nation',
  'HA LONG BAY: Famous UNESCO bay in northern Vietnam',
].join('\n');

function renderScrambleWorksheetCanvas(
  entries: ReturnType<typeof generateWordScrambleSet>,
  showAnswers: boolean,
  showHints: boolean,
  pageTitle: string
): HTMLCanvasElement {
  const height = Math.max(1500, 260 + entries.length * 105);
  const { canvas, ctx } = createPrintCanvas(1200, height);
  const topY = drawPrintHeader(ctx, 1200, pageTitle, showAnswers ? 'Answer Key' : 'Unscramble the words & phrases');

  entries.forEach((entry, i) => {
    const y = topY + 24 + i * 102;
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 22px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`${entry.index}.  ${entry.scrambled}`, 76, y);

    if (entry.clue) {
      ctx.fillStyle = '#475569';
      ctx.font = '15px sans-serif';
      ctx.fillText(`Hint: ${entry.clue}`, 110, y + 24);
    }

    ctx.textAlign = 'right';
    ctx.font = 'bold 20px monospace';
    if (showAnswers) {
      ctx.fillStyle = '#1d4ed8';
      ctx.fillText(entry.original, 1124, y);
    } else {
      ctx.fillStyle = '#64748b';
      ctx.fillText(showHints ? entry.hintPattern : '_ '.repeat(entry.original.length).trim(), 1124, y);
    }

    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(76, y + 48);
    ctx.lineTo(1124, y + 48);
    ctx.stroke();
  });

  return canvas;
}

export function WordScrambleGeneratorTool() {
  const [rawText, setRawText] = useState(DEFAULT_SCRAMBLE_WORDS);
  const [difficulty, setDifficulty] = useState<WordDifficulty>('medium');
  const [showHints, setShowHints] = useState(true);
  const [showAnswers, setShowAnswers] = useState(false);
  const [bulkPages, setBulkPages] = useState(3);
  const [seed, setSeed] = useState(1);

  const entries = useMemo(() => {
    void seed;
    return generateWordScrambleSet(rawText.split('\n'), difficulty);
  }, [rawText, difficulty, seed]);

  const handleBulkExport = () => {
    const lines = rawText.split('\n').filter((l) => l.trim().length > 0);
    const puzzleCanvases: HTMLCanvasElement[] = [];
    const keyCanvases: HTMLCanvasElement[] = [];

    for (let p = 0; p < bulkPages; p++) {
      const rotated = lines.length > 1 ? [...lines.slice(p % lines.length), ...lines.slice(0, p % lines.length)] : lines;
      const pageEntries = generateWordScrambleSet(rotated, difficulty);
      puzzleCanvases.push(renderScrambleWorksheetCanvas(pageEntries, false, showHints, `Word Scramble Worksheet #${p + 1}`));
      keyCanvases.push(renderScrambleWorksheetCanvas(pageEntries, true, showHints, `Word Scramble Worksheet #${p + 1}`));
    }
    exportCanvasesToPdf(`word-scramble-book-${bulkPages}p.pdf`, [...puzzleCanvases, ...keyCanvases]);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-4 space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="ws-vocab" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Vocabulary &amp; Optional Clues (WORD: Clue)
          </label>
          <textarea
            id="ws-vocab"
            rows={8}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            className="w-full p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs text-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label htmlFor="wsc-diff" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Difficulty
            </label>
            <select
              id="wsc-diff"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as WordDifficulty)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
            >
              <option value="easy">Easy (First/Last Hints)</option>
              <option value="medium">Medium (First Letter)</option>
              <option value="hard">Hard (Full Shuffle)</option>
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="wsc-bulk" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Bulk Pages
            </label>
            <input
              id="wsc-bulk"
              type="number"
              min={1}
              max={20}
              value={bulkPages}
              onChange={(e) => setBulkPages(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-3 text-xs text-slate-700 dark:text-slate-300">
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={showHints} onChange={(e) => setShowHints(e.target.checked)} className="accent-blue-600" />
            Show letter/clue hints
          </label>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSeed((s) => s + 1)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" /> Reshuffle
          </button>
          <button
            type="button"
            onClick={() => setShowAnswers((v) => !v)}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {showAnswers ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            {showAnswers ? 'Hide Key' : 'Answer Key'}
          </button>
        </div>

        <button
          type="button"
          onClick={handleBulkExport}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-xs font-semibold hover:bg-blue-100 dark:hover:bg-blue-900/50 cursor-pointer"
        >
          <Layers className="w-4 h-4" /> Export {bulkPages}-Page Bulk Worksheet PDF + Keys
        </button>
      </div>

      <div className="lg:col-span-8 space-y-4">
        <PuzzleStudioActionBar
          sourceTool="Word Scramble Generator"
          puzzleTitle={`Word Scramble (${entries.length} items)`}
          fileSlug="word-scramble"
          buildPuzzleCanvas={() => renderScrambleWorksheetCanvas(entries, false, showHints, 'Word Scramble Worksheet')}
          buildAnswerCanvas={() => renderScrambleWorksheetCanvas(entries, true, showHints, 'Word Scramble Worksheet')}
        />

        <div className="space-y-2.5">
          {entries.map((item) => (
            <div
              key={`${item.index}-${item.original}`}
              className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="font-mono text-base font-bold tracking-wider text-slate-900 dark:text-white">
                  <span className="text-slate-400 mr-2">{item.index}.</span>
                  {item.scrambled}
                </div>
                {showHints && item.clue && (
                  <div className="text-xs text-slate-500 dark:text-slate-400">Clue: {item.clue}</div>
                )}
              </div>
              <div className="font-mono text-sm tracking-widest text-right">
                {showAnswers ? (
                  <span className="font-bold text-blue-600 dark:text-blue-400">{item.original}</span>
                ) : (
                  <span className="text-slate-500 dark:text-slate-400">
                    {showHints ? item.hintPattern : item.original.replace(/\p{L}/gu, '_ ')}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// TOOL 11: CRYPTOGRAM PUZZLE GENERATOR
// ============================================================================

const DEFAULT_CRYPTO_QUOTE = 'THE ONLY WAY TO DO GREAT WORK IS TO LOVE WHAT YOU DO.';

function renderCryptogramCanvas(
  crypto: ReturnType<typeof generateCryptogram>,
  showSolution: boolean
): HTMLCanvasElement {
  const { canvas, ctx } = createPrintCanvas(1200, 1450);
  let y = drawPrintHeader(
    ctx,
    1200,
    'Cryptogram Cipher Puzzle',
    showSolution ? 'Deciphered Solution Key' : 'Each cipher letter replaces a unique original letter'
  );

  const tokens = crypto.ciphertext.split(' ');
  const plainTokens = crypto.plaintext.split(' ');
  let x = 80;
  y += 30;
  const stepX = 32;

  tokens.forEach((tok, tIdx) => {
    const plainTok = plainTokens[tIdx] || '';
    const chars = Array.from(tok);
    const pChars = Array.from(plainTok);
    if (x + chars.length * stepX > 1120) {
      x = 80;
      y += 110;
    }
    chars.forEach((ch, cIdx) => {
      const origCh = pChars[cIdx] || '';
      const isLetter = /\p{L}/u.test(ch);
      if (isLetter) {
        const revealed = showSolution || crypto.revealedLetters.includes(origCh);
        ctx.fillStyle = revealed ? '#1d4ed8' : '#0f172a';
        ctx.font = 'bold 20px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(revealed ? origCh : '', x + 12, y - 6);

        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x + 2, y + 4);
        ctx.lineTo(x + 24, y + 4);
        ctx.stroke();

        ctx.fillStyle = '#475569';
        ctx.font = 'bold 16px monospace';
        ctx.fillText(ch, x + 12, y + 26);
      } else {
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 22px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(ch, x + 12, y + 10);
      }
      x += stepX;
    });
    x += stepX * 0.7;
  });

  return canvas;
}

export function CryptogramGeneratorTool() {
  const [quote, setQuote] = useState(DEFAULT_CRYPTO_QUOTE);
  const [difficulty, setDifficulty] = useState<WordDifficulty>('medium');
  const [showSolution, setShowSolution] = useState(false);
  const [seed, setSeed] = useState(1);
  const [guesses, setGuesses] = useState<Record<string, string>>({});

  const cryptoData = useMemo(() => {
    void seed;
    return generateCryptogram(quote, difficulty);
  }, [quote, difficulty, seed]);

  useEffect(() => {
    const initial: Record<string, string> = {};
    for (const plainLetter of cryptoData.revealedLetters) {
      const cipherLetter = cryptoData.cipherMap[plainLetter];
      if (cipherLetter) initial[cipherLetter] = plainLetter;
    }
    setGuesses(initial);
  }, [cryptoData]);

  const isSolved = useMemo(() => {
    return Array.from(cryptoData.plaintext).every((ch) => {
      if (!/\p{L}/u.test(ch)) return true;
      const cipherCh = cryptoData.cipherMap[ch];
      return guesses[cipherCh] === ch;
    });
  }, [cryptoData, guesses]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
        <div className="lg:col-span-6 space-y-1.5">
          <label htmlFor="cg-text" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Secret Message / Quote
          </label>
          <input
            id="cg-text"
            type="text"
            value={quote}
            onChange={(e) => setQuote(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm uppercase text-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="lg:col-span-3 space-y-1.5">
          <label htmlFor="cg-diff" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
            Difficulty
          </label>
          <select
            id="cg-diff"
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as WordDifficulty)}
            className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
          >
            <option value="easy">Easy (Pre-filled hints)</option>
            <option value="medium">Medium (1 hint letter)</option>
            <option value="hard">Hard (Zero starter hints)</option>
          </select>
        </div>

        <div className="lg:col-span-3 flex gap-2">
          <button
            type="button"
            onClick={() => setSeed((s) => s + 1)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" /> New Cipher
          </button>
          <button
            type="button"
            onClick={() => setShowSolution((v) => !v)}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {showSolution ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            Key
          </button>
        </div>
      </div>

      <PuzzleStudioActionBar
        sourceTool="Cryptogram Puzzle Generator"
        puzzleTitle="Cryptogram Cipher Sheet"
        fileSlug="cryptogram-puzzle"
        buildPuzzleCanvas={() => renderCryptogramCanvas(cryptoData, false)}
        buildAnswerCanvas={() => renderCryptogramCanvas(cryptoData, true)}
      />

      {isSolved && !showSolution && (
        <div className="p-3 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 text-sm font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> Puzzle Solved! Every cipher symbol matches the secret message.
        </div>
      )}

      <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/70 flex flex-wrap gap-x-6 gap-y-5">
        {cryptoData.ciphertext.split(' ').map((cipherWord, wIdx) => (
          <div key={wIdx} className="flex flex-wrap gap-1.5 items-end">
            {Array.from(cipherWord).map((cipherCh, cIdx) => {
              const isLetter = /\p{L}/u.test(cipherCh);
              if (!isLetter) {
                return (
                  <span key={cIdx} className="font-mono text-xl font-bold text-slate-700 dark:text-slate-300 pb-6 px-0.5">
                    {cipherCh}
                  </span>
                );
              }
              const truePlain = cryptoData.reverseMap[cipherCh];
              const isStarter = cryptoData.revealedLetters.includes(truePlain);
              const val = showSolution ? truePlain : guesses[cipherCh] || '';
              return (
                <div key={cIdx} className="flex flex-col items-center gap-1">
                  <input
                    type="text"
                    maxLength={1}
                    readOnly={showSolution || isStarter}
                    value={val}
                    aria-label={`Decode letter ${cipherCh}`}
                    onChange={(e) => {
                      const next = e.target.value.toLocaleUpperCase('vi-VN').replace(/[^\p{L}]/gu, '');
                      setGuesses((prev) => ({ ...prev, [cipherCh]: next }));
                    }}
                    className={`w-8 h-9 text-center font-mono text-base font-bold rounded border-b-2 focus:outline-none ${
                      showSolution || isStarter
                        ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-400 text-blue-700 dark:text-blue-300'
                        : 'bg-white dark:bg-slate-900 border-slate-400 dark:border-slate-600 text-slate-900 dark:text-white focus:border-blue-500'
                    }`}
                  />
                  <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400 select-none">
                    {cipherCh}
                  </span>
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {showSolution && (
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">Cipher Letter Mapping Key</div>
          <div className="flex flex-wrap gap-2 font-mono text-xs">
            {cryptoData.cipherAlphabet.map((plainCh) => (
              <span
                key={plainCh}
                className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200"
              >
                {cryptoData.cipherMap[plainCh]} → <strong>{plainCh}</strong>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// TOOL 12: HANGMAN GAME (Categories, Difficulty, Hints, Score, Local 2P)
// ============================================================================

const HANGMAN_ALPHABET = Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ');

export function HangmanGameTool() {
  const [mode, setMode] = useState<'solo' | '2p'>('solo');
  const [category, setCategory] = useState<string>('All');
  const [difficulty, setDifficulty] = useState<WordDifficulty>('medium');
  const [customWordInput, setCustomWordInput] = useState('');
  const [customHintInput, setCustomHintInput] = useState('');
  const [secretWord, setSecretWord] = useState('ALGORITHM');
  const [hintText, setHintText] = useState('Finite sequence of well-defined problem-solving steps');
  const [showHint, setShowHint] = useState(false);
  const [guessed, setGuessed] = useState<string[]>([]);
  const [soundOn, setSoundOn] = useState(true);
  const [score, setScore] = useState({ wins: 0, losses: 0, streak: 0 });
  const [awaiting2pSetup, setAwaiting2pSetup] = useState(false);

  const maxMistakes = 6;

  const drawSoloWord = useCallback(() => {
    const pool = HANGMAN_WORD_BANK.filter(
      (item) => (category === 'All' || item.category === category) && item.difficulty === difficulty
    );
    const fallback = pool.length > 0 ? pool : HANGMAN_WORD_BANK;
    const pick = fallback[cryptoRandomInt(fallback.length)];
    setSecretWord(pick.word.normalize('NFC').toLocaleUpperCase('vi-VN'));
    setHintText(pick.hint);
    setGuessed([]);
    setShowHint(false);
    setAwaiting2pSetup(false);
  }, [category, difficulty]);

  useEffect(() => {
    if (mode === 'solo') drawSoloWord();
  }, [mode, drawSoloWord]);

  const targetLetters = useMemo(
    () => Array.from(new Set(Array.from(secretWord).filter((ch) => /\p{L}/u.test(ch)))),
    [secretWord]
  );

  const extraKeyboardLetters = useMemo(() => {
    const extra = targetLetters.filter((ch) => !HANGMAN_ALPHABET.includes(ch));
    return Array.from(new Set([...HANGMAN_ALPHABET, ...extra]));
  }, [targetLetters]);

  const mistakes = useMemo(
    () => guessed.filter((ch) => !targetLetters.includes(ch)).length,
    [guessed, targetLetters]
  );

  const isWon = targetLetters.length > 0 && targetLetters.every((ch) => guessed.includes(ch));
  const isLost = mistakes >= maxMistakes && !isWon;
  const isRoundOver = isWon || isLost;

  const guessLetter = useCallback(
    (ch: string) => {
      if (isRoundOver || awaiting2pSetup || guessed.includes(ch)) return;
      const next = [...guessed, ch];
      setGuessed(next);
      const hit = targetLetters.includes(ch);
      const nowWon = targetLetters.every((l) => next.includes(l));
      const nextMistakes = next.filter((l) => !targetLetters.includes(l)).length;
      if (nowWon) {
        playPuzzleTone('win', soundOn);
        setScore((s) => ({ wins: s.wins + 1, losses: s.losses, streak: s.streak + 1 }));
      } else if (nextMistakes >= maxMistakes) {
        playPuzzleTone('error', soundOn);
        setScore((s) => ({ wins: s.wins, losses: s.losses + 1, streak: 0 }));
      } else {
        playPuzzleTone(hit ? 'match' : 'move', soundOn);
      }
    },
    [awaiting2pSetup, guessed, isRoundOver, soundOn, targetLetters]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (awaiting2pSetup || document.activeElement?.tagName === 'INPUT') return;
      const key = e.key.toLocaleUpperCase('vi-VN');
      if (extraKeyboardLetters.includes(key)) guessLetter(key);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [awaiting2pSetup, extraKeyboardLetters, guessLetter]);

  const revealOneLetter = () => {
    const remaining = targetLetters.filter((ch) => !guessed.includes(ch));
    if (remaining.length === 0 || isRoundOver) return;
    guessLetter(remaining[cryptoRandomInt(remaining.length)]);
  };

  const start2pRound = () => {
    const clean = customWordInput.normalize('NFC').trim().toLocaleUpperCase('vi-VN');
    if (Array.from(clean).filter((c) => /\p{L}/u.test(c)).length < 2) return;
    setSecretWord(clean);
    setHintText(customHintInput.trim() || 'Custom secret challenge set by Player 1');
    setCustomWordInput('');
    setCustomHintInput('');
    setGuessed([]);
    setShowHint(false);
    setAwaiting2pSetup(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => {
                setMode('solo');
                setAwaiting2pSetup(false);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                mode === 'solo' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Solo Mode
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('2p');
                setAwaiting2pSetup(true);
              }}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                mode === '2p' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Users className="w-3.5 h-3.5" /> Local 2-Player
            </button>
          </div>

          {mode === 'solo' && (
            <>
              <select
                aria-label="Word Category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-medium text-slate-800 dark:text-slate-200"
              >
                {['All', 'Animals', 'Countries', 'Science', 'Technology', 'Food', 'Space', 'Vietnamese'].map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
              <select
                aria-label="Difficulty"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as WordDifficulty)}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-medium text-slate-800 dark:text-slate-200"
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </>
          )}
        </div>

        <div className="flex items-center gap-3">
          <div className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-lg">
            Wins: <strong>{score.wins}</strong> · Losses: <strong>{score.losses}</strong> · Streak: <strong>{score.streak}</strong>
          </div>
          <button
            type="button"
            onClick={() => setSoundOn((s) => !s)}
            aria-label="Toggle Sound"
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
          >
            {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {awaiting2pSetup ? (
        <div className="max-w-lg mx-auto p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-4">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Player 1: Set Secret Word</h3>
          <input
            type="password"
            value={customWordInput}
            onChange={(e) => setCustomWordInput(e.target.value)}
            placeholder="Secret word or phrase (hidden while typing)"
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
          />
          <input
            type="text"
            value={customHintInput}
            onChange={(e) => setCustomHintInput(e.target.value)}
            placeholder="Optional category or clue hint for Player 2"
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
          />
          <button
            type="button"
            onClick={start2pRound}
            className="w-full py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-semibold cursor-pointer"
          >
            Start 2-Player Round
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-4 flex flex-col items-center p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/70">
            <svg viewBox="0 0 180 200" className="w-44 h-48 stroke-slate-800 dark:stroke-slate-200" fill="none" strokeWidth="4" strokeLinecap="round">
              <line x1="20" y1="185" x2="120" y2="185" />
              <line x1="50" y1="185" x2="50" y2="20" />
              <line x1="50" y1="20" x2="125" y2="20" />
              <line x1="125" y1="20" x2="125" y2="42" />
              {mistakes >= 1 && <circle cx="125" cy="58" r="16" className="stroke-rose-600 dark:stroke-rose-400" />}
              {mistakes >= 2 && <line x1="125" y1="74" x2="125" y2="122" className="stroke-rose-600 dark:stroke-rose-400" />}
              {mistakes >= 3 && <line x1="125" y1="86" x2="100" y2="106" className="stroke-rose-600 dark:stroke-rose-400" />}
              {mistakes >= 4 && <line x1="125" y1="86" x2="150" y2="106" className="stroke-rose-600 dark:stroke-rose-400" />}
              {mistakes >= 5 && <line x1="125" y1="122" x2="104" y2="156" className="stroke-rose-600 dark:stroke-rose-400" />}
              {mistakes >= 6 && <line x1="125" y1="122" x2="146" y2="156" className="stroke-rose-600 dark:stroke-rose-400" />}
            </svg>
            <div className="text-xs font-mono text-slate-600 dark:text-slate-400 mt-2">
              Wrong guesses: <strong>{mistakes}</strong> / {maxMistakes}
            </div>
          </div>

          <div className="md:col-span-8 space-y-5">
            <div className="flex flex-wrap justify-center gap-2 py-3">
              {Array.from(secretWord).map((ch, idx) => {
                const isLetter = /\p{L}/u.test(ch);
                if (!isLetter) return <span key={idx} className="w-5" />;
                const show = guessed.includes(ch) || isLost;
                return (
                  <span
                    key={idx}
                    className={`w-10 h-12 rounded-lg border-b-4 flex items-center justify-center font-mono text-2xl font-bold ${
                      show
                        ? isLost && !guessed.includes(ch)
                          ? 'bg-rose-50 dark:bg-rose-950/60 border-rose-500 text-rose-600 dark:text-rose-400'
                          : 'bg-white dark:bg-slate-900 border-slate-800 dark:border-blue-500 text-slate-900 dark:text-white'
                        : 'bg-slate-100 dark:bg-slate-800 border-slate-400 dark:border-slate-600 text-transparent'
                    }`}
                  >
                    {show ? ch : '_'}
                  </span>
                );
              })}
            </div>

            {showHint && (
              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 text-center">
                Hint: {hintText}
              </div>
            )}

            {isRoundOver && (
              <div
                className={`p-3 rounded-lg border text-sm font-semibold text-center ${
                  isWon
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                    : 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
                }`}
              >
                {isWon ? `Great job! You solved "${secretWord}".` : `Out of tries! The word was "${secretWord}".`}
              </div>
            )}

            <div className="flex flex-wrap justify-center gap-1.5">
              {extraKeyboardLetters.map((ch) => {
                const used = guessed.includes(ch);
                const hit = used && targetLetters.includes(ch);
                return (
                  <button
                    key={ch}
                    type="button"
                    disabled={used || isRoundOver}
                    onClick={() => guessLetter(ch)}
                    className={`w-10 h-10 rounded-lg font-mono text-sm font-bold transition-colors cursor-pointer ${
                      hit
                        ? 'bg-emerald-600 text-white'
                        : used
                        ? 'bg-slate-200 dark:bg-slate-800 text-slate-400 line-through opacity-60'
                        : 'bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white hover:bg-blue-50 dark:hover:bg-blue-950'
                    }`}
                  >
                    {ch}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowHint(true)}
                disabled={showHint}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 disabled:opacity-50 cursor-pointer"
              >
                <HelpCircle className="w-3.5 h-3.5" /> Show Clue
              </button>
              <button
                type="button"
                onClick={revealOneLetter}
                disabled={isRoundOver}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 disabled:opacity-50 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" /> Reveal 1 Letter
              </button>
              <button
                type="button"
                onClick={() => (mode === 'solo' ? drawSoloWord() : setAwaiting2pSetup(true))}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Play Again
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
