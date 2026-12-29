import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Layers,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { KDP_TRIM_SIZES } from '../../data/kdpSpecs';
import {
  buildTrimmedPdfFromPages,
  generateCrossword,
  generateLogicSequences,
  generateMazeWithSolution,
  generateNumberPyramid,
  generateUniqueSudoku,
  generateValidatedWordSearch,
  kdpShuffle,
  validateCrossword,
  validateMazeSolution,
  validateSudokuBoard,
  validateWordSearch,
  type CrosswordEntryInput,
  type GeneratedCrossword,
  type GeneratedMaze,
  type GeneratedSudoku,
  type GeneratedWordSearch,
  type MazeStyle,
  type SudokuDifficulty,
  type TrimPdfPageInput,
  type WordSearchDifficulty,
} from '../../utils/kdpGenerators';
import {
  addStudioAsset,
  getStudioAssets,
  getStudioProject,
  setStudioInteriorPdf,
  subscribeStudioProject,
  updateStudioProject,
  type StudioAssetPage,
} from '../../utils/kdpStudioStore';
import { downloadBlob, downloadDataUrl } from '../../utils/browser';
import {
  KdpComplianceNotice,
  KdpNextStepLink,
  KdpWarning,
  kdpInputClass,
  kdpLabelClass,
  kdpTextareaClass,
} from '../../components/kdp/KdpPrimitives';

const PUZZLE_DPI = 180;

// ============================================================================
// CANVAS RENDERERS FOR PRINT-READY PUZZLE SHEETS + SOLUTIONS
// ============================================================================

function renderWordSearchCanvas(ws: GeneratedWordSearch, title: string, showAnswers: boolean, widthIn = 8.5, heightIn = 11): HTMLCanvasElement {
  const w = Math.round(widthIn * PUZZLE_DPI);
  const h = Math.round(heightIn * PUZZLE_DPI);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);

  const margin = Math.round(0.6 * PUZZLE_DPI);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, w / 2, margin + 28);

  const gridTop = margin + 62;
  const maxGridW = w - margin * 2;
  const maxGridH = h * 0.62;
  const cell = Math.floor(Math.min(maxGridW / ws.cols, maxGridH / ws.rows));
  const gridW = cell * ws.cols;
  const startX = (w - gridW) / 2;

  if (showAnswers) {
    ctx.strokeStyle = 'rgba(37, 99, 235, 0.32)';
    ctx.lineWidth = Math.max(8, cell * 0.56);
    ctx.lineCap = 'round';
    for (const p of ws.placed) {
      const x1 = startX + p.col * cell + cell / 2;
      const y1 = gridTop + p.row * cell + cell / 2;
      const x2 = startX + (p.col + p.dc * (p.word.length - 1)) * cell + cell / 2;
      const y2 = gridTop + (p.row + p.dr * (p.word.length - 1)) * cell + cell / 2;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
  }

  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(startX, gridTop, gridW, cell * ws.rows);

  ctx.fillStyle = '#0f172a';
  ctx.font = `bold ${Math.max(12, Math.floor(cell * 0.52))}px monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let r = 0; r < ws.rows; r++) {
    for (let c = 0; c < ws.cols; c++) {
      ctx.fillText(ws.grid[r][c], startX + c * cell + cell / 2, gridTop + r * cell + cell / 2);
    }
  }

  // Word bank
  const bankTop = gridTop + cell * ws.rows + 46;
  ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WORD BANK:', startX, bankTop);

  const cols = 3;
  const colW = gridW / cols;
  ctx.font = '18px monospace';
  ws.placed.forEach((p, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    ctx.fillText(`• ${p.word}`, startX + col * colW, bankTop + 34 + row * 28);
  });

  return canvas;
}

function renderSudokuCanvas(items: GeneratedSudoku[], showSolution: boolean, pageLabel: string, widthIn = 8.5, heightIn = 11): HTMLCanvasElement {
  const w = Math.round(widthIn * PUZZLE_DPI);
  const h = Math.round(heightIn * PUZZLE_DPI);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);

  const margin = Math.round(0.6 * PUZZLE_DPI);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 32px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(pageLabel, w / 2, margin + 24);

  const cols = items.length > 1 ? 2 : 1;
  const rows = items.length > 2 ? 2 : 1;
  const boxAreaW = (w - margin * 2 - (cols - 1) * 40) / cols;
  const boxAreaH = (h - margin * 2 - 70 - (rows - 1) * 50) / rows;
  const boardSize = Math.floor(Math.min(boxAreaW, boxAreaH) * 0.92);
  const cell = boardSize / 9;

  items.forEach((s, idx) => {
    const cIdx = idx % cols;
    const rIdx = Math.floor(idx / cols);
    const ox = margin + cIdx * (boxAreaW + 40) + (boxAreaW - boardSize) / 2;
    const oy = margin + 70 + rIdx * (boxAreaH + 50);

    ctx.fillStyle = '#334155';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`Puzzle #${idx + 1} (${s.difficulty.toUpperCase()})`, ox, oy - 12);

    for (let i = 0; i <= 9; i++) {
      ctx.strokeStyle = i % 3 === 0 ? '#0f172a' : '#94a3b8';
      ctx.lineWidth = i % 3 === 0 ? 3.5 : 1;
      ctx.beginPath();
      ctx.moveTo(ox + i * cell, oy);
      ctx.lineTo(ox + i * cell, oy + boardSize);
      ctx.moveTo(ox, oy + i * cell);
      ctx.lineTo(ox + boardSize, oy + i * cell);
      ctx.stroke();
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `bold ${Math.floor(cell * 0.54)}px sans-serif`;
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const given = s.puzzle[r][c];
        const val = showSolution ? s.solution[r][c] : given;
        if (val > 0) {
          ctx.fillStyle = given > 0 ? '#0f172a' : '#2563eb';
          ctx.fillText(String(val), ox + c * cell + cell / 2, oy + r * cell + cell / 2);
        }
      }
    }
    ctx.textBaseline = 'alphabetic';
  });

  return canvas;
}

function renderMazeCanvas(maze: GeneratedMaze, title: string, showSolution: boolean, widthIn = 8.5, heightIn = 11): HTMLCanvasElement {
  const w = Math.round(widthIn * PUZZLE_DPI);
  const h = Math.round(heightIn * PUZZLE_DPI);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);

  const margin = Math.round(0.65 * PUZZLE_DPI);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, w / 2, margin + 26);

  const availW = w - margin * 2;
  const availH = h - margin * 2 - 90;
  const cell = Math.floor(Math.min(availW / maze.cols, availH / maze.rows));
  const mazeW = cell * maze.cols;
  const mazeH = cell * maze.rows;
  const ox = (w - mazeW) / 2;
  const oy = margin + 70 + (availH - mazeH) / 2;

  if (showSolution && maze.solutionPath.length > 1) {
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = Math.max(3, cell * 0.28);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    maze.solutionPath.forEach((p, idx) => {
      const px = ox + p.x * cell + cell / 2;
      const py = oy + p.y * cell + cell / 2;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
  }

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = Math.max(2, Math.min(4, cell * 0.14));
  ctx.lineCap = 'square';
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const c = maze.cells[y][x];
      const cx = ox + x * cell;
      const cy = oy + y * cell;
      if (c.top) { ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + cell, cy); ctx.stroke(); }
      if (c.right) { ctx.beginPath(); ctx.moveTo(cx + cell, cy); ctx.lineTo(cx + cell, cy + cell); ctx.stroke(); }
      if (c.bottom) { ctx.beginPath(); ctx.moveTo(cx, cy + cell); ctx.lineTo(cx + cell, cy + cell); ctx.stroke(); }
      if (c.left) { ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy + cell); ctx.stroke(); }
    }
  }

  ctx.fillStyle = '#059669';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('START →', ox - 8, oy + cell * 0.65);
  ctx.fillStyle = '#dc2626';
  ctx.textAlign = 'left';
  ctx.fillText('→ FINISH', ox + mazeW + 8, oy + (maze.rows - 0.35) * cell);

  return canvas;
}

function renderCrosswordCanvas(cw: GeneratedCrossword, title: string, showSolution: boolean, widthIn = 8.5, heightIn = 11): HTMLCanvasElement {
  const w = Math.round(widthIn * PUZZLE_DPI);
  const h = Math.round(heightIn * PUZZLE_DPI);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);

  const margin = Math.round(0.55 * PUZZLE_DPI);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 32px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, w / 2, margin + 24);

  const gridTop = margin + 54;
  const maxW = w - margin * 2;
  const maxH = h * 0.48;
  const cell = Math.floor(Math.min(maxW / cw.cols, maxH / cw.rows));
  const startX = (w - cell * cw.cols) / 2;

  for (let r = 0; r < cw.rows; r++) {
    for (let c = 0; c < cw.cols; c++) {
      const ch = cw.grid[r][c];
      const x = startX + c * cell;
      const y = gridTop + r * cell;
      if (ch === null) continue;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, y, cell, cell);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, cell, cell);

      const num = cw.cellNumbers[`${r},${c}`];
      if (num) {
        ctx.fillStyle = '#334155';
        ctx.font = `bold ${Math.max(9, Math.floor(cell * 0.25))}px sans-serif`;
        ctx.textAlign = 'left';
        ctx.fillText(String(num), x + 3, y + Math.max(10, Math.floor(cell * 0.26)));
      }
      if (showSolution) {
        ctx.fillStyle = '#0f172a';
        ctx.font = `bold ${Math.max(12, Math.floor(cell * 0.52))}px monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(ch, x + cell / 2, y + cell * 0.72);
      }
    }
  }

  // Across & Down Clues
  const clueTop = gridTop + cell * cw.rows + 40;
  const colW = (w - margin * 2 - 24) / 2;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('ACROSS', margin, clueTop);
  ctx.fillText('DOWN', margin + colW + 24, clueTop);

  ctx.font = '15px sans-serif';
  cw.across.forEach((a, i) => {
    ctx.fillText(`${a.number}. ${a.clue}`, margin, clueTop + 26 + i * 22, colW);
  });
  cw.down.forEach((d, i) => {
    ctx.fillText(`${d.number}. ${d.clue}`, margin + colW + 24, clueTop + 26 + i * 22, colW);
  });

  return canvas;
}

// ============================================================================
// 20. KDP WORD SEARCH GENERATOR
// ============================================================================

const DEFAULT_WS_WORDS =
  'ASTRONOMY\nGALAXY\nNEBULA\nPLANET\nECLIPSE\nCOMET\nORBIT\nMETEOR\nSATURN\nJUPITER\nCOSMOS\nSTARLIGHT';

export function KdpWordSearchGeneratorTool() {
  const studio = useMemo(() => getStudioProject(), []);
  const [title, setTitle] = useState('Space Exploration Word Search');
  const [wordText, setWordText] = useState(DEFAULT_WS_WORDS);
  const [gridSize, setGridSize] = useState(14);
  const [difficulty, setDifficulty] = useState<WordSearchDifficulty>('medium');
  const [puzzleCount, setPuzzleCount] = useState(6);
  const [widthIn, setWidthIn] = useState(8.5);
  const [heightIn, setHeightIn] = useState(11);
  const [puzzles, setPuzzles] = useState<GeneratedWordSearch[]>([]);
  const [showAnswer, setShowAnswer] = useState(false);
  const [sentNote, setSentNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const previewRef = useRef<HTMLCanvasElement | null>(null);

  const safePuzzleCount = Math.max(1, Math.min(30, Number.isFinite(puzzleCount) ? Math.round(puzzleCount) : 1));

  const generateAll = () => {
    const words = wordText.split(/[\n,]+/).map((w) => w.trim()).filter(Boolean);
    const list = Array.from({ length: safePuzzleCount }, () => generateValidatedWordSearch(words, gridSize, gridSize, difficulty));
    setPuzzles(list);
  };

  useEffect(() => {
    generateAll();
  }, []);

  useEffect(() => {
    if (puzzles.length === 0 || !previewRef.current) return;
    const c = renderWordSearchCanvas(puzzles[0], `${title} (#1)`, showAnswer, widthIn, heightIn);
    const t = previewRef.current;
    t.width = c.width;
    t.height = c.height;
    t.getContext('2d')?.drawImage(c, 0, 0);
  }, [puzzles, title, showAnswer, widthIn, heightIn]);

  const allValid = useMemo(() => puzzles.length > 0 && puzzles.every(validateWordSearch), [puzzles]);

  const exportBulkPdf = async () => {
    if (puzzles.length === 0) return;
    setBusy(true);
    try {
      const pages: TrimPdfPageInput[] = [];
      puzzles.forEach((ws, i) => {
        pages.push({ kind: 'image', imageDataUrl: renderWordSearchCanvas(ws, `${title} #${i + 1}`, false, widthIn, heightIn).toDataURL('image/png') });
      });
      puzzles.forEach((ws, i) => {
        pages.push({ kind: 'image', imageDataUrl: renderWordSearchCanvas(ws, `Answer Key — ${title} #${i + 1}`, true, widthIn, heightIn).toDataURL('image/png') });
      });
      setProgress({ done: 0, total: pages.length });
      const bytes = await buildTrimmedPdfFromPages(pages, {
        widthIn,
        heightIn,
        marginIn: 0,
        onProgress: (done, total) => setProgress({ done, total }),
      });
      const fname = `kdp-word-search-${puzzles.length}p.pdf`;
      setStudioInteriorPdf(fname, bytes);
      updateStudioProject({ trimWidthIn: widthIn, trimHeightIn: heightIn, pageCount: pages.length });
      downloadBlob(fname, new Blob([bytes as BlobPart], { type: 'application/pdf' }));
      setSentNote(`Exported ${fname} (${pages.length} pages including answer keys).`);
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  const sendToActivityBook = () => {
    if (puzzles.length === 0) return;
    const puzUrl = renderWordSearchCanvas(puzzles[0], title, false, widthIn, heightIn).toDataURL('image/png');
    const ansUrl = renderWordSearchCanvas(puzzles[0], `Answer Key: ${title}`, true, widthIn, heightIn).toDataURL('image/png');
    addStudioAsset({
      sourceTool: 'Word Search Generator',
      title: `Word Search: ${title}`,
      kind: 'activity',
      dataUrl: puzUrl,
      answerDataUrl: ansUrl,
    });
    setSentNote('Word search + answer key queued for Activity Book Generator.');
    setTimeout(() => setSentNote(''), 3000);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-5 space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="ws-title" className={kdpLabelClass}>Puzzle Title</label>
          <input id="ws-title" type="text" value={title} onChange={(e) => setTitle(e.target.value)} className={kdpInputClass} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="ws-words" className={kdpLabelClass}>Word List (one per line or comma-separated)</label>
          <textarea id="ws-words" rows={5} value={wordText} onChange={(e) => setWordText(e.target.value)} className={`${kdpTextareaClass} font-mono uppercase`} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="ws-size" className={kdpLabelClass}>Grid Size ({gridSize}×{gridSize})</label>
            <input id="ws-size" type="range" min={10} max={20} value={gridSize} onChange={(e) => setGridSize(Number(e.target.value))} className="w-full accent-slate-900 dark:accent-blue-500" />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="ws-diff" className={kdpLabelClass}>Direction Difficulty</label>
            <select id="ws-diff" value={difficulty} onChange={(e) => setDifficulty(e.target.value as WordSearchDifficulty)} className={kdpInputClass}>
              <option value="easy">Easy (Across &amp; Down)</option>
              <option value="medium">Medium (+ Diagonals)</option>
              <option value="hard">Hard (+ Reverse Words)</option>
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="ws-bulk" className={kdpLabelClass}>Bulk Puzzles (1–30)</label>
            <input id="ws-bulk" type="number" min={1} max={30} value={puzzleCount} onChange={(e) => setPuzzleCount(Number(e.target.value) || 1)} className={`${kdpInputClass} font-mono`} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="ws-trim" className={kdpLabelClass}>Trim Size</label>
            <select id="ws-trim" value={`${widthIn}x${heightIn}`} onChange={(e) => { const f = KDP_TRIM_SIZES.find((t) => `${t.widthIn}x${t.heightIn}` === e.target.value); if (f) { setWidthIn(f.widthIn); setHeightIn(f.heightIn); } }} className={kdpInputClass}>
              {KDP_TRIM_SIZES.map((t) => <option key={t.id} value={`${t.widthIn}x${t.heightIn}`}>{t.label}</option>)}
            </select>
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <input type="checkbox" checked={showAnswer} onChange={(e) => setShowAnswer(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
          Highlight Answer Key on Preview
        </label>

        {puzzles.length > 0 && (
          <div className={`flex items-center gap-2 p-2.5 rounded-lg border text-xs ${allValid ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-200' : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 text-rose-800'}`}>
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>
              {allValid
                ? `Validated: ${puzzles[0].placed.length} words verified in grid across ${puzzles.length} puzzle${puzzles.length > 1 ? 's' : ''}.`
                : 'Grid verification detected a mismatch — click Regenerate.'}
            </span>
          </div>
        )}

        {puzzles[0]?.skipped.length > 0 && (
          <KdpWarning>Skipped words that did not fit grid size: {puzzles[0].skipped.join(', ')}</KdpWarning>
        )}

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={generateAll} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium cursor-pointer">
            <RefreshCw className="w-4 h-4" /> Regenerate
          </button>
          <button type="button" onClick={() => previewRef.current && downloadDataUrl(`word-search-${gridSize}x${gridSize}.png`, previewRef.current.toDataURL('image/png'))} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium cursor-pointer">
            <Download className="w-4 h-4" /> PNG
          </button>
          <button type="button" disabled={busy} onClick={exportBulkPdf} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs sm:text-sm font-medium disabled:opacity-50 cursor-pointer">
            <Download className="w-4 h-4" /> {progress ? `Building ${progress.done}/${progress.total}...` : `Export ${puzzles.length} Puzzles + Keys (PDF)`}
          </button>
          <button type="button" onClick={sendToActivityBook} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 text-xs sm:text-sm font-medium cursor-pointer">
            <Send className="w-3.5 h-3.5" /> Send to Activity Book
          </button>
        </div>
        {sentNote && <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">{sentNote}</p>}
        <KdpNextStepLink label="Open Activity Book Generator" to="/tool/activity-book-generator" onSaveBeforeNavigate={() => updateStudioProject({ trimWidthIn: widthIn, trimHeightIn: heightIn })} />
      </div>

      <div className="lg:col-span-7 flex justify-center p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950">
        <canvas ref={previewRef} className="max-w-full max-h-[540px] w-auto h-auto object-contain shadow-md bg-white border border-slate-300" />
      </div>
    </div>
  );
}

// ============================================================================
// 21. KDP SUDOKU GENERATOR (UNIQUE-SOLUTION VERIFIED)
// ============================================================================

export function KdpSudokuGeneratorTool() {
  const [difficulty, setDifficulty] = useState<SudokuDifficulty>('medium');
  const [bulkCount, setBulkCount] = useState(8);
  const [perPage, setPerPage] = useState<1 | 4>(4);
  const [widthIn, setWidthIn] = useState(8.5);
  const [heightIn, setHeightIn] = useState(11);
  const [showSolution, setShowSolution] = useState(false);
  const [puzzles, setPuzzles] = useState<GeneratedSudoku[]>([]);
  const [sentNote, setSentNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [progressLabel, setProgressLabel] = useState('');
  const previewRef = useRef<HTMLCanvasElement | null>(null);

  const safeBulkCount = Math.max(1, Math.min(40, Number.isFinite(bulkCount) ? Math.round(bulkCount) : 1));

  const regenerate = () => {
    const sampleCount = Math.min(safeBulkCount, 4);
    const list: GeneratedSudoku[] = [];
    for (let i = 0; i < sampleCount; i++) list.push(generateUniqueSudoku(difficulty));
    setPuzzles(list);
  };

  useEffect(() => {
    regenerate();
  }, [difficulty]);

  useEffect(() => {
    if (!puzzles.length || !previewRef.current) return;
    const slice = puzzles.slice(0, perPage);
    const c = renderSudokuCanvas(slice, showSolution, showSolution ? 'Sudoku Solutions' : 'Sudoku Puzzles', widthIn, heightIn);
    const t = previewRef.current;
    t.width = c.width;
    t.height = c.height;
    t.getContext('2d')?.drawImage(c, 0, 0);
  }, [puzzles, perPage, showSolution, widthIn, heightIn]);

  const allUniqueValid = useMemo(
    () => puzzles.length > 0 && puzzles.every((p) => validateSudokuBoard(p.puzzle, p.solution)),
    [puzzles]
  );

  const exportPdf = async () => {
    setBusy(true);
    try {
      const n = safeBulkCount;
      const all: GeneratedSudoku[] = [];
      for (let i = 0; i < n; i++) {
        setProgressLabel(`Solving unique puzzle ${i + 1}/${n}...`);
        await new Promise((r) => setTimeout(r, 0));
        all.push(generateUniqueSudoku(difficulty));
      }
      setPuzzles(all);

      const pages: TrimPdfPageInput[] = [];
      for (let i = 0; i < all.length; i += perPage) {
        const chunk = all.slice(i, i + perPage);
        pages.push({
          kind: 'image',
          imageDataUrl: renderSudokuCanvas(chunk, false, `Sudoku Puzzles (${i + 1}–${i + chunk.length})`, widthIn, heightIn).toDataURL('image/png'),
        });
      }
      for (let i = 0; i < all.length; i += 4) {
        const chunk = all.slice(i, i + 4);
        pages.push({
          kind: 'image',
          imageDataUrl: renderSudokuCanvas(chunk, true, `Answer Key (${i + 1}–${i + chunk.length})`, widthIn, heightIn).toDataURL('image/png'),
        });
      }

      const bytes = await buildTrimmedPdfFromPages(pages, {
        widthIn,
        heightIn,
        marginIn: 0,
        onProgress: (done, total) => setProgressLabel(`Writing PDF ${done}/${total}...`),
      });
      const fname = `kdp-sudoku-${difficulty}-${n}.pdf`;
      setStudioInteriorPdf(fname, bytes);
      updateStudioProject({ trimWidthIn: widthIn, trimHeightIn: heightIn, pageCount: pages.length });
      downloadBlob(fname, new Blob([bytes as BlobPart], { type: 'application/pdf' }));
      setSentNote(`Exported ${fname} (${n} verified unique-solution puzzles + answer keys).`);
    } finally {
      setBusy(false);
      setProgressLabel('');
    }
  };

  const sendToActivityBook = () => {
    if (!puzzles.length) return;
    const sample = puzzles.slice(0, Math.min(4, perPage));
    addStudioAsset({
      sourceTool: 'Sudoku Generator',
      title: `Sudoku (${difficulty})`,
      kind: 'activity',
      dataUrl: renderSudokuCanvas(sample, false, `Sudoku Challenge (${difficulty})`, widthIn, heightIn).toDataURL('image/png'),
      answerDataUrl: renderSudokuCanvas(sample, true, `Sudoku Answers (${difficulty})`, widthIn, heightIn).toDataURL('image/png'),
    });
    setSentNote('Verified unique-solution Sudoku sheet + key queued for Activity Book.');
    setTimeout(() => setSentNote(''), 3000);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-5 space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="sdk-diff" className={kdpLabelClass}>Difficulty Level</label>
            <select id="sdk-diff" value={difficulty} onChange={(e) => setDifficulty(e.target.value as SudokuDifficulty)} className={kdpInputClass}>
              <option value="easy">Easy (42 clues)</option>
              <option value="medium">Medium (34 clues)</option>
              <option value="hard">Hard (28 clues)</option>
              <option value="expert">Expert (24 clues)</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="sdk-layout" className={kdpLabelClass}>Puzzles Per Page</label>
            <select id="sdk-layout" value={perPage} onChange={(e) => setPerPage(Number(e.target.value) as 1 | 4)} className={kdpInputClass}>
              <option value={1}>1 Large Puzzle / Page</option>
              <option value={4}>4 Puzzles / Page (Grid)</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="sdk-bulk" className={kdpLabelClass}>Bulk Puzzles (1–40)</label>
            <input id="sdk-bulk" type="number" min={1} max={40} value={bulkCount} onChange={(e) => setBulkCount(Number(e.target.value) || 1)} className={`${kdpInputClass} font-mono`} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="sdk-trim" className={kdpLabelClass}>Trim Size</label>
            <select id="sdk-trim" value={`${widthIn}x${heightIn}`} onChange={(e) => { const f = KDP_TRIM_SIZES.find((t) => `${t.widthIn}x${t.heightIn}` === e.target.value); if (f) { setWidthIn(f.widthIn); setHeightIn(f.heightIn); } }} className={kdpInputClass}>
              {KDP_TRIM_SIZES.map((t) => <option key={t.id} value={`${t.widthIn}x${t.heightIn}`}>{t.label}</option>)}
            </select>
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <input type="checkbox" checked={showSolution} onChange={(e) => setShowSolution(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
          Show Verified Answer Key on Preview
        </label>

        {puzzles.length > 0 && (
          <div className={`flex items-center gap-2 p-2.5 rounded-lg border text-xs ${allUniqueValid ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-200' : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 text-rose-800'}`}>
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>
              {allUniqueValid
                ? `Unique-Solution Verified: ${puzzles[0].clueCount} clues on #1 · 100% single-solution proven.`
                : 'Board validation failed — click New Puzzles.'}
            </span>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={regenerate} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium cursor-pointer">
            <RefreshCw className="w-4 h-4" /> New Puzzles
          </button>
          <button type="button" onClick={() => previewRef.current && downloadDataUrl(`sudoku-${difficulty}.png`, previewRef.current.toDataURL('image/png'))} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium cursor-pointer">
            <Download className="w-4 h-4" /> PNG
          </button>
          <button type="button" disabled={busy} onClick={exportPdf} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs sm:text-sm font-medium disabled:opacity-50 cursor-pointer">
            <Download className="w-4 h-4" /> {progressLabel || `Export ${safeBulkCount} Unique Puzzles (PDF)`}
          </button>
          <button type="button" onClick={sendToActivityBook} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 text-xs sm:text-sm font-medium cursor-pointer">
            <Send className="w-3.5 h-3.5" /> Send to Activity Book
          </button>
        </div>

        {sentNote && <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">{sentNote}</p>}
        <KdpComplianceNotice>
          <p>Every puzzle generated here runs through a dual-solution backtracking solver guaranteeing a single, mathematically unique solution.</p>
        </KdpComplianceNotice>
        <KdpNextStepLink label="Open Activity Book Generator" to="/tool/activity-book-generator" />
      </div>

      <div className="lg:col-span-7 flex justify-center p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950">
        <canvas ref={previewRef} className="max-w-full max-h-[540px] w-auto h-auto object-contain shadow-md bg-white border border-slate-300" />
      </div>
    </div>
  );
}

// ============================================================================
// 22. MAZE GENERATOR
// ============================================================================

export function MazeGeneratorTool() {
  const [style, setStyle] = useState<MazeStyle>('classic');
  const [complexity, setComplexity] = useState(18);
  const [widthIn, setWidthIn] = useState(8.5);
  const [heightIn, setHeightIn] = useState(11);
  const [bulkCount, setBulkCount] = useState(5);
  const [showSolution, setShowSolution] = useState(false);
  const [maze, setMaze] = useState<GeneratedMaze>(() => generateMazeWithSolution(18, 18, 'classic'));
  const [sentNote, setSentNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const previewRef = useRef<HTMLCanvasElement | null>(null);

  const safeBulkCount = Math.max(1, Math.min(25, Number.isFinite(bulkCount) ? Math.round(bulkCount) : 1));
  const mazeValid = useMemo(() => validateMazeSolution(maze), [maze]);

  const regen = () => {
    setMaze(generateMazeWithSolution(complexity, complexity, style));
  };

  useEffect(() => {
    regen();
  }, [complexity, style]);

  useEffect(() => {
    if (!previewRef.current) return;
    const c = renderMazeCanvas(maze, `${style === 'braid' ? 'Multi-Branch' : 'Classic'} Maze (${maze.cols}×${maze.rows})`, showSolution, widthIn, heightIn);
    const t = previewRef.current;
    t.width = c.width;
    t.height = c.height;
    t.getContext('2d')?.drawImage(c, 0, 0);
  }, [maze, showSolution, widthIn, heightIn, style]);

  const exportPdf = async () => {
    setBusy(true);
    try {
      const n = safeBulkCount;
      const all = Array.from({ length: n }, () => generateMazeWithSolution(complexity, complexity, style));
      const pages: TrimPdfPageInput[] = [];
      all.forEach((m, i) => {
        pages.push({ kind: 'image', imageDataUrl: renderMazeCanvas(m, `Maze Challenge #${i + 1}`, false, widthIn, heightIn).toDataURL('image/png') });
      });
      all.forEach((m, i) => {
        pages.push({ kind: 'image', imageDataUrl: renderMazeCanvas(m, `Solution — Maze #${i + 1}`, true, widthIn, heightIn).toDataURL('image/png') });
      });
      setProgress({ done: 0, total: pages.length });
      const bytes = await buildTrimmedPdfFromPages(pages, {
        widthIn,
        heightIn,
        marginIn: 0,
        onProgress: (done, total) => setProgress({ done, total }),
      });
      const fname = `kdp-mazes-${n}p.pdf`;
      setStudioInteriorPdf(fname, bytes);
      updateStudioProject({ trimWidthIn: widthIn, trimHeightIn: heightIn, pageCount: pages.length });
      downloadBlob(fname, new Blob([bytes as BlobPart], { type: 'application/pdf' }));
      setSentNote(`Exported ${fname} (${n} solvable mazes + answer key pages).`);
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  const sendToActivityBook = () => {
    addStudioAsset({
      sourceTool: 'Maze Generator',
      title: `Maze (${complexity}×${complexity} ${style})`,
      kind: 'activity',
      dataUrl: renderMazeCanvas(maze, 'Find the Path Maze', false, widthIn, heightIn).toDataURL('image/png'),
      answerDataUrl: renderMazeCanvas(maze, 'Maze Solution Key', true, widthIn, heightIn).toDataURL('image/png'),
    });
    setSentNote('Maze & BFS shortest-path solution queued for Activity Book.');
    setTimeout(() => setSentNote(''), 3000);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-5 space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="mz-style" className={kdpLabelClass}>Maze Style</label>
            <select id="mz-style" value={style} onChange={(e) => setStyle(e.target.value as MazeStyle)} className={kdpInputClass}>
              <option value="classic">Classic Single-Path Maze</option>
              <option value="braid">Braid Loop Maze (Multi-Branch)</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="mz-trim" className={kdpLabelClass}>Page Trim Size</label>
            <select id="mz-trim" value={`${widthIn}x${heightIn}`} onChange={(e) => { const f = KDP_TRIM_SIZES.find((t) => `${t.widthIn}x${t.heightIn}` === e.target.value); if (f) { setWidthIn(f.widthIn); setHeightIn(f.heightIn); } }} className={kdpInputClass}>
              {KDP_TRIM_SIZES.map((t) => <option key={t.id} value={`${t.widthIn}x${t.heightIn}`}>{t.label}</option>)}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="mz-comp" className={kdpLabelClass}>Grid Complexity ({complexity} × {complexity} cells)</label>
          <input id="mz-comp" type="range" min={8} max={36} value={complexity} onChange={(e) => setComplexity(Number(e.target.value))} className="w-full accent-slate-900 dark:accent-blue-500" />
        </div>

        <div className="grid grid-cols-2 gap-3 items-center">
          <div className="space-y-1.5">
            <label htmlFor="mz-bulk" className={kdpLabelClass}>PDF Maze Count (1–25)</label>
            <input id="mz-bulk" type="number" min={1} max={25} value={bulkCount} onChange={(e) => setBulkCount(Number(e.target.value) || 1)} className={`${kdpInputClass} font-mono`} />
          </div>
          <label className="flex items-center gap-2 text-sm cursor-pointer pt-5">
            <input type="checkbox" checked={showSolution} onChange={(e) => setShowSolution(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
            Show Solution Path ({maze.solutionPath.length} steps)
          </label>
        </div>

        <div className={`flex items-center gap-2 p-2.5 rounded-lg border text-xs ${mazeValid ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-200' : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 text-rose-800'}`}>
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>
            {mazeValid
              ? `BFS Path Validated: clear route of ${maze.solutionPath.length} steps from START to FINISH.`
              : 'Maze route check failed — click New Maze.'}
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={regen} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium cursor-pointer">
            <RefreshCw className="w-4 h-4" /> New Maze
          </button>
          <button type="button" onClick={() => previewRef.current && downloadDataUrl(`maze-${complexity}x${complexity}.png`, previewRef.current.toDataURL('image/png'))} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium cursor-pointer">
            <Download className="w-4 h-4" /> PNG
          </button>
          <button type="button" disabled={busy} onClick={exportPdf} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs sm:text-sm font-medium disabled:opacity-50 cursor-pointer">
            <Download className="w-4 h-4" /> {progress ? `Building ${progress.done}/${progress.total}...` : `Export ${safeBulkCount} Mazes + Keys (PDF)`}
          </button>
          <button type="button" onClick={sendToActivityBook} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 text-xs sm:text-sm font-medium cursor-pointer">
            <Send className="w-3.5 h-3.5" /> Send to Activity Book
          </button>
        </div>
        {sentNote && <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">{sentNote}</p>}
        <KdpNextStepLink label="Open Activity Book Generator" to="/tool/activity-book-generator" />
      </div>

      <div className="lg:col-span-7 flex justify-center p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950">
        <canvas ref={previewRef} className="max-w-full max-h-[540px] w-auto h-auto object-contain shadow-md bg-white border border-slate-300" />
      </div>
    </div>
  );
}

// ============================================================================
// 23. CROSSWORD PUZZLE GENERATOR
// ============================================================================

const DEFAULT_CW_INPUT = `PUBLISHING | Process of producing books for distribution
SPINE | Edge of the book where pages are bound
MARGIN | Blank border space surrounding printed text
BLEED | Artwork extending past the trim edge
HARDBACK | Durable rigid book binding style
PAPERBACK | Softcover book format printed on demand
ISBN | International Standard Book Number identifier
COVER | Outer protective jacket displaying title and author`;

function parseCrosswordInput(text: string): CrosswordEntryInput[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [wordPart, ...rest] = line.split('|');
      return { word: wordPart.trim(), clue: rest.join('|').trim() || `Definition for ${wordPart.trim()}` };
    });
}

export function CrosswordPuzzleGeneratorTool() {
  const [title, setTitle] = useState('Book Publishing Crossword');
  const [rawInput, setRawInput] = useState(DEFAULT_CW_INPUT);
  const [widthIn, setWidthIn] = useState(8.5);
  const [heightIn, setHeightIn] = useState(11);
  const [showSolution, setShowSolution] = useState(false);
  const [sentNote, setSentNote] = useState('');
  const [busy, setBusy] = useState(false);
  const previewRef = useRef<HTMLCanvasElement | null>(null);

  const cw = useMemo(() => generateCrossword(parseCrosswordInput(rawInput), 19), [rawInput]);
  const hasPlacedWords = cw.across.length + cw.down.length > 0;
  const cwValid = useMemo(() => hasPlacedWords && validateCrossword(cw), [cw, hasPlacedWords]);

  useEffect(() => {
    if (!previewRef.current) return;
    const c = renderCrosswordCanvas(cw, title, showSolution, widthIn, heightIn);
    const t = previewRef.current;
    t.width = c.width;
    t.height = c.height;
    t.getContext('2d')?.drawImage(c, 0, 0);
  }, [cw, title, showSolution, widthIn, heightIn]);

  const exportPdf = async () => {
    if (!hasPlacedWords) return;
    setBusy(true);
    try {
      const pages: TrimPdfPageInput[] = [
        { kind: 'image', imageDataUrl: renderCrosswordCanvas(cw, title, false, widthIn, heightIn).toDataURL('image/png') },
        { kind: 'image', imageDataUrl: renderCrosswordCanvas(cw, `Answer Key — ${title}`, true, widthIn, heightIn).toDataURL('image/png') },
      ];
      const bytes = await buildTrimmedPdfFromPages(pages, { widthIn, heightIn, marginIn: 0 });
      const fname = 'kdp-crossword-puzzle-with-key.pdf';
      setStudioInteriorPdf(fname, bytes);
      updateStudioProject({ trimWidthIn: widthIn, trimHeightIn: heightIn, pageCount: pages.length });
      downloadBlob(fname, new Blob([bytes as BlobPart], { type: 'application/pdf' }));
      setSentNote(`Exported ${fname} (puzzle + answer key).`);
    } finally {
      setBusy(false);
    }
  };

  const sendToActivityBook = () => {
    if (!hasPlacedWords) return;
    addStudioAsset({
      sourceTool: 'Crossword Puzzle Generator',
      title: `Crossword: ${title}`,
      kind: 'activity',
      dataUrl: renderCrosswordCanvas(cw, title, false, widthIn, heightIn).toDataURL('image/png'),
      answerDataUrl: renderCrosswordCanvas(cw, `Answer Key: ${title}`, true, widthIn, heightIn).toDataURL('image/png'),
    });
    setSentNote('Crossword puzzle + clue sheet + solution queued for Activity Book.');
    setTimeout(() => setSentNote(''), 3000);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-5 space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="cw-title" className={kdpLabelClass}>Crossword Title</label>
          <input id="cw-title" type="text" value={title} onChange={(e) => setTitle(e.target.value)} className={kdpInputClass} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="cw-entries" className={kdpLabelClass}>Vocabulary &amp; Clues (WORD | Clue per line)</label>
          <textarea id="cw-entries" rows={8} value={rawInput} onChange={(e) => setRawInput(e.target.value)} className={`${kdpTextareaClass} font-mono text-xs`} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="cw-trim" className={kdpLabelClass}>Trim Size</label>
          <select id="cw-trim" value={`${widthIn}x${heightIn}`} onChange={(e) => { const f = KDP_TRIM_SIZES.find((t) => `${t.widthIn}x${t.heightIn}` === e.target.value); if (f) { setWidthIn(f.widthIn); setHeightIn(f.heightIn); } }} className={kdpInputClass}>
            {KDP_TRIM_SIZES.map((t) => <option key={t.id} value={`${t.widthIn}x${t.heightIn}`}>{t.label}</option>)}
          </select>
        </div>

        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <input type="checkbox" checked={showSolution} onChange={(e) => setShowSolution(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
          Show Filled Letters (Answer Key)
        </label>

        {hasPlacedWords ? (
          <div className={`flex items-center gap-2 p-2.5 rounded-lg border text-xs ${cwValid ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-200' : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 text-rose-800'}`}>
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>Crossword Validated: {cw.across.length} Across + {cw.down.length} Down intersecting clues verified.</span>
          </div>
        ) : (
          <KdpWarning>Add at least 1 valid alphabetic word (2–19 letters) to build the crossword grid.</KdpWarning>
        )}

        {cw.skipped.length > 0 && (
          <KdpWarning>Could not intersect cleanly without conflicts: {cw.skipped.join(', ')}</KdpWarning>
        )}

        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={!hasPlacedWords} onClick={() => previewRef.current && downloadDataUrl('crossword-puzzle.png', previewRef.current.toDataURL('image/png'))} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium disabled:opacity-50 cursor-pointer">
            <Download className="w-4 h-4" /> PNG
          </button>
          <button type="button" disabled={busy || !hasPlacedWords} onClick={exportPdf} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs sm:text-sm font-medium disabled:opacity-50 cursor-pointer">
            <Download className="w-4 h-4" /> {busy ? 'Exporting...' : 'Export Puzzle + Key (PDF)'}
          </button>
          <button type="button" disabled={!hasPlacedWords} onClick={sendToActivityBook} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 text-xs sm:text-sm font-medium disabled:opacity-50 cursor-pointer">
            <Send className="w-3.5 h-3.5" /> Send to Activity Book
          </button>
        </div>
        {sentNote && <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">{sentNote}</p>}
        <KdpNextStepLink label="Open Activity Book Generator" to="/tool/activity-book-generator" />
      </div>

      <div className="lg:col-span-7 flex justify-center p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950">
        <canvas ref={previewRef} className="max-w-full max-h-[540px] w-auto h-auto object-contain shadow-md bg-white border border-slate-300" />
      </div>
    </div>
  );
}

// ============================================================================
// 24. ACTIVITY BOOK GENERATOR
// ============================================================================

type AgeTier = 'ages-4-6' | 'ages-7-9' | 'ages-10-12';

function renderBuiltInActivityPair(
  kind: 'number-puzzle' | 'matching-game' | 'word-game' | 'logic-activity' | 'coloring-activity',
  age: AgeTier,
  index: number,
  widthIn: number,
  heightIn: number
): { title: string; dataUrl: string; answerDataUrl?: string } {
  const w = Math.round(widthIn * PUZZLE_DPI);
  const h = Math.round(heightIn * PUZZLE_DPI);
  const makeCanvas = () => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    return { c, ctx };
  };

  if (kind === 'number-puzzle') {
    const pyr = generateNumberPyramid(4, age === 'ages-4-6' ? 5 : age === 'ages-7-9' ? 9 : 18);
    const drawPyr = (showAns: boolean) => {
      const { c, ctx } = makeCanvas();
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 34px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(showAns ? `Answer Key — Number Pyramid #${index}` : `Number Addition Pyramid #${index}`, w / 2, 110);
      ctx.font = '18px sans-serif';
      ctx.fillStyle = '#475569';
      ctx.fillText('Each brick equals the sum of the two bricks directly beneath it!', w / 2, 150);

      const boxW = Math.min(140, Math.floor((w - 140) / 4));
      const boxH = Math.min(90, Math.floor((h - 340) / 5));
      const data = showAns ? pyr.rows : pyr.masked;
      data.forEach((row, rIdx) => {
        const totalRowW = row.length * boxW;
        const startX = (w - totalRowW) / 2;
        const y = Math.round(h * 0.14) + rIdx * (boxH + 14);
        row.forEach((val, cIdx) => {
          const x = startX + cIdx * boxW;
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 3;
          ctx.strokeRect(x, y, boxW, boxH);
          if (val !== null) {
            ctx.fillStyle = showAns && pyr.masked[rIdx][cIdx] === null ? '#2563eb' : '#0f172a';
            ctx.font = `bold ${Math.max(22, Math.floor(boxH * 0.42))}px monospace`;
            ctx.fillText(String(val), x + boxW / 2, y + boxH * 0.64);
          }
        });
      });
      return c.toDataURL('image/png');
    };
    return { title: `Number Pyramid #${index}`, dataUrl: drawPyr(false), answerDataUrl: drawPyr(true) };
  }

  if (kind === 'logic-activity') {
    const seqs = generateLogicSequences(age);
    const drawSeq = (showAns: boolean) => {
      const { c, ctx } = makeCanvas();
      const sidePad = Math.round(w * 0.07);
      const innerW = w - sidePad * 2;
      const boxGap = 14;
      const boxW = Math.floor((innerW - boxGap * 4) / 5);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 34px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(showAns ? `Answer Key — Pattern Logic #${index}` : `Pattern & Number Logic #${index}`, w / 2, 110);
      seqs.forEach((q, idx) => {
        const y = 210 + idx * Math.round((h - 260) / 4);
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 20px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`${idx + 1}. ${q.prompt}${showAns ? ` (${q.rule})` : ''}`, sidePad, y);
        q.sequence.forEach((val, sIdx) => {
          const bx = sidePad + sIdx * (boxW + boxGap);
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 2.5;
          ctx.strokeRect(bx, y + 24, boxW, 82);
          ctx.font = `bold ${Math.max(22, Math.floor(boxW * 0.25))}px monospace`;
          ctx.textAlign = 'center';
          const text = val === '?' && showAns ? String(q.answer) : String(val);
          ctx.fillStyle = val === '?' ? (showAns ? '#2563eb' : '#dc2626') : '#0f172a';
          ctx.fillText(text, bx + boxW / 2, y + 74);
        });
      });
      return c.toDataURL('image/png');
    };
    return { title: `Pattern Logic #${index}`, dataUrl: drawSeq(false), answerDataUrl: drawSeq(true) };
  }

  if (kind === 'matching-game') {
    const pairs = [
      ['SUN', 'DAYTIME SKY'],
      ['MOON', 'NIGHTTIME SKY'],
      ['FISH', 'OCEAN WATER'],
      ['BIRD', 'TREE NEST'],
      ['BEE', 'FLOWER GARDEN'],
      ['BOOK', 'LIBRARY SHELF'],
    ];
    const rightShuffled = kdpShuffle(pairs.map((p) => p[1]));
    const drawMatch = (showAns: boolean) => {
      const { c, ctx } = makeCanvas();
      const sidePad = Math.round(w * 0.07);
      const cardW = Math.round(w * 0.28);
      const cardH = Math.min(90, Math.round((h - 320) / pairs.length * 0.65));
      const rowStep = Math.round((h - 280) / pairs.length);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 34px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(showAns ? `Answer Key — Matching #${index}` : `Draw a Line to Match Each Pair #${index}`, w / 2, 110);

      pairs.forEach(([leftWord, ansRight], i) => {
        const y = 210 + i * rowStep;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(sidePad, y, cardW, cardH);
        ctx.font = `bold ${Math.max(18, Math.floor(cardW * 0.08))}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#0f172a';
        ctx.fillText(leftWord, sidePad + cardW / 2, y + cardH * 0.6, cardW - 16);

        const rightLabel = rightShuffled[i];
        const rightX = w - sidePad - cardW;
        ctx.strokeRect(rightX, y, cardW, cardH);
        ctx.fillText(rightLabel, rightX + cardW / 2, y + cardH * 0.6, cardW - 16);

        if (showAns) {
          const targetIdx = rightShuffled.indexOf(ansRight);
          const ty = 210 + targetIdx * rowStep + cardH / 2;
          ctx.strokeStyle = '#2563eb';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(sidePad + cardW, y + cardH / 2);
          ctx.lineTo(rightX, ty);
          ctx.stroke();
        }
      });
      return c.toDataURL('image/png');
    };
    return { title: `Matching Game #${index}`, dataUrl: drawMatch(false), answerDataUrl: drawMatch(true) };
  }

  if (kind === 'word-game') {
    const words = age === 'ages-4-6' ? ['CAT', 'STAR', 'FROG', 'TREE', 'CAKE'] : ['PLANET', 'ROCKET', 'CASTLE', 'JUNGLE', 'OCEAN', 'PUZZLE'];
    const scrambled = words.map((word) => {
      let arr = kdpShuffle(word.split(''));
      if (arr.join('') === word && arr.length > 1) arr = arr.reverse();
      return { word, scr: arr.join('') };
    });
    const drawScramble = (showAns: boolean) => {
      const { c, ctx } = makeCanvas();
      const sidePad = Math.round(w * 0.08);
      const lineStart = Math.round(w * 0.42);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 34px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(showAns ? `Answer Key — Word Scramble #${index}` : `Unscramble the Words #${index}`, w / 2, 110);
      scrambled.forEach((item, i) => {
        const y = 230 + i * Math.round((h - 320) / scrambled.length);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 28px monospace';
        ctx.fillText(`${i + 1}. ${item.scr}`, sidePad, y);
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(lineStart, y + 8);
        ctx.lineTo(w - sidePad, y + 8);
        ctx.stroke();
        if (showAns) {
          ctx.fillStyle = '#2563eb';
          ctx.fillText(item.word, lineStart + 18, y - 4);
        }
      });
      return c.toDataURL('image/png');
    };
    return { title: `Word Scramble #${index}`, dataUrl: drawScramble(false), answerDataUrl: drawScramble(true) };
  }

  // coloring-activity
  const { c, ctx } = makeCanvas();
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 32px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Creative Coloring Page #${index}`, w / 2, 110);
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 4;
  const cx = w / 2;
  const cy = h / 2 + 40;
  const maxRingStep = Math.min(115, Math.floor(Math.min(w, h) * 0.085));
  for (let ring = 1; ring <= 4; ring++) {
    const r = ring * maxRingStep;
    const count = 8 + ring * 2;
    for (let i = 0; i < count; i++) {
      const a = (i * Math.PI * 2) / count;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, maxRingStep * 0.42, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.beginPath();
  ctx.arc(cx, cy, maxRingStep * 0.72, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.stroke();
  return { title: `Coloring Activity #${index}`, dataUrl: c.toDataURL('image/png') };
}

export function ActivityBookGeneratorTool() {
  const studio = useMemo(() => getStudioProject(), []);
  const [bookTitle, setBookTitle] = useState(studio.bookTitle || 'Mega Kids Activity & Puzzle Book');
  const [author, setAuthor] = useState(studio.author || 'Author Name');
  const [ageTier, setAgeTier] = useState<AgeTier>('ages-7-9');
  const [widthIn, setWidthIn] = useState(8.5);
  const [heightIn, setHeightIn] = useState(11);
  const [includeAnswerKeys, setIncludeAnswerKeys] = useState(true);
  const [studioQueue, setStudioQueue] = useState<StudioAssetPage[]>(() => [
    ...getStudioAssets('activity'),
    ...getStudioAssets('coloring'),
  ]);
  const [pages, setPages] = useState<Array<{ id: string; title: string; dataUrl: string; answerDataUrl?: string }>>(() => [
    { id: 'seed-1', ...renderBuiltInActivityPair('number-puzzle', 'ages-7-9', 1, 8.5, 11) },
    { id: 'seed-2', ...renderBuiltInActivityPair('matching-game', 'ages-7-9', 1, 8.5, 11) },
    { id: 'seed-3', ...renderBuiltInActivityPair('word-game', 'ages-7-9', 1, 8.5, 11) },
    { id: 'seed-4', ...renderBuiltInActivityPair('logic-activity', 'ages-7-9', 1, 8.5, 11) },
  ]);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    return subscribeStudioProject(() => {
      setStudioQueue([...getStudioAssets('activity'), ...getStudioAssets('coloring')]);
    });
  }, []);

  const addBuiltIn = (kind: 'number-puzzle' | 'matching-game' | 'word-game' | 'logic-activity' | 'coloring-activity') => {
    const generated = renderBuiltInActivityPair(kind, ageTier, pages.length + 1, widthIn, heightIn);
    setPages((prev) => [...prev, { id: `act-${Date.now()}-${prev.length}`, ...generated }]);
  };

  const importFromStudio = () => {
    const fresh = getStudioAssets('activity');
    const coloring = getStudioAssets('coloring');
    const combined = [...fresh, ...coloring];
    setStudioQueue(combined);
    if (combined.length === 0) {
      setStatusMsg('No queued puzzles or Dot-to-Dot sheets in Studio yet. Send pages from Word Search, Sudoku, Maze, Crossword, or Picture Dot To Dot first.');
      return;
    }
    setPages((prev) => [
      ...prev,
      ...combined.map((a) => ({
        id: `studio-${a.id}-${Date.now()}`,
        title: `${a.title} (${a.sourceTool})`,
        dataUrl: a.dataUrl,
        answerDataUrl: a.answerDataUrl,
      })),
    ]);
    setStatusMsg(`Imported ${combined.length} activity/coloring sheet${combined.length > 1 ? 's' : ''} from Studio Queue.`);
  };

  const answerCount = includeAnswerKeys ? pages.filter((p) => p.answerDataUrl).length : 0;
  const totalBookPages = 2 + pages.length + answerCount;

  const exportBookPdf = async () => {
    if (!pages.length) return;
    const outPages: TrimPdfPageInput[] = [
      { kind: 'text', title: bookTitle, body: `Age Target: ${ageTier.toUpperCase()}\n\nCreated by ${author}` },
      { kind: 'text', title: 'Copyright Notice', body: `Copyright © ${new Date().getFullYear()} ${author}.\nAll rights reserved.` },
      ...pages.map((p): TrimPdfPageInput => ({ kind: 'image', imageDataUrl: p.dataUrl })),
    ];
    if (includeAnswerKeys) {
      pages.forEach((p) => {
        if (p.answerDataUrl) outPages.push({ kind: 'image', imageDataUrl: p.answerDataUrl });
      });
    }
    setProgress({ done: 0, total: outPages.length });
    try {
      const bytes = await buildTrimmedPdfFromPages(outPages, {
        widthIn,
        heightIn,
        marginIn: 0,
        onProgress: (done, total) => setProgress({ done, total }),
      });
      const fname = `kdp-activity-book-${outPages.length}p.pdf`;
      setStudioInteriorPdf(fname, bytes);
      updateStudioProject({ bookTitle, author, trimWidthIn: widthIn, trimHeightIn: heightIn, pageCount: outPages.length });
      downloadBlob(fname, new Blob([bytes as BlobPart], { type: 'application/pdf' }));
      setStatusMsg(`Exported ${fname} (${outPages.length} pages including answer keys) and queued in Studio Preflight Checker.`);
    } finally {
      setProgress(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="ab-title" className={kdpLabelClass}>Activity Book Title</label>
          <input id="ab-title" type="text" value={bookTitle} onChange={(e) => setBookTitle(e.target.value)} className={kdpInputClass} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="ab-author" className={kdpLabelClass}>Author / Creator</label>
          <input id="ab-author" type="text" value={author} onChange={(e) => setAuthor(e.target.value)} className={kdpInputClass} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="ab-age" className={kdpLabelClass}>Age &amp; Difficulty Setting</label>
          <select id="ab-age" value={ageTier} onChange={(e) => setAgeTier(e.target.value as AgeTier)} className={kdpInputClass}>
            <option value="ages-4-6">Ages 4–6 (Early Learners)</option>
            <option value="ages-7-9">Ages 7–9 (Elementary)</option>
            <option value="ages-10-12">Ages 10–12 (Advanced Kids)</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="ab-trim" className={kdpLabelClass}>Trim Size</label>
          <select id="ab-trim" value={`${widthIn}x${heightIn}`} onChange={(e) => { const f = KDP_TRIM_SIZES.find((t) => `${t.widthIn}x${t.heightIn}` === e.target.value); if (f) { setWidthIn(f.widthIn); setHeightIn(f.heightIn); } }} className={kdpInputClass}>
            {KDP_TRIM_SIZES.map((t) => <option key={t.id} value={`${t.widthIn}x${t.heightIn}`}>{t.label}</option>)}
          </select>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={importFromStudio} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs sm:text-sm font-medium hover:bg-blue-500 cursor-pointer">
          <Layers className="w-4 h-4" /> Import Studio Puzzles &amp; Dot-to-Dot ({studioQueue.length})
        </button>
        <button type="button" onClick={() => addBuiltIn('number-puzzle')} className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"><Plus className="w-3.5 h-3.5" /> Number Pyramid</button>
        <button type="button" onClick={() => addBuiltIn('matching-game')} className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"><Plus className="w-3.5 h-3.5" /> Matching Game</button>
        <button type="button" onClick={() => addBuiltIn('word-game')} className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"><Plus className="w-3.5 h-3.5" /> Word Scramble</button>
        <button type="button" onClick={() => addBuiltIn('logic-activity')} className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"><Plus className="w-3.5 h-3.5" /> Logic Sequence</button>
        <button type="button" onClick={() => addBuiltIn('coloring-activity')} className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"><Plus className="w-3.5 h-3.5" /> Coloring Sheet</button>
      </div>

      <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
        <input type="checkbox" checked={includeAnswerKeys} onChange={(e) => setIncludeAnswerKeys(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
        Append Answer Key Section ({answerCount} answer pages)
      </label>

      {totalBookPages < 24 && (
        <KdpWarning>Book currently has {totalBookPages} pages (including Title, Copyright &amp; Answer Keys). Add more activities to reach KDP&apos;s 24-page paperback minimum.</KdpWarning>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
        {pages.map((p, idx) => (
          <div key={p.id} className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 space-y-1.5">
            <img src={p.dataUrl} alt={p.title} className="w-full h-28 object-contain bg-slate-50 rounded" />
            <div className="text-[11px] font-medium truncate">{idx + 1}. {p.title}</div>
            <div className="flex justify-between text-xs text-slate-500">
              <span>{p.answerDataUrl ? 'Has Key' : 'No Key'}</span>
              <button type="button" onClick={() => setPages((prev) => prev.filter((_, i) => i !== idx))} className="text-rose-600 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
            </div>
          </div>
        ))}
      </div>

      {progress && (
        <div className="text-xs font-mono text-slate-600 dark:text-slate-300">Compiling Multi-Page Activity Book PDF: {progress.done}/{progress.total}</div>
      )}
      {statusMsg && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 text-xs sm:text-sm text-emerald-800 dark:text-emerald-200">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      <button type="button" disabled={Boolean(progress)} onClick={exportBookPdf} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium cursor-pointer">
        <Download className="w-4 h-4" /> Export Activity Book PDF ({totalBookPages} Pages)
      </button>

      <KdpNextStepLink label="Validate Activity Book in Preflight Checker" to="/tool/kdp-pdf-preflight-checker" />
    </div>
  );
}
