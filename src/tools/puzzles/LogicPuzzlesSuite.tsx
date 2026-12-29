import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, RefreshCw, RotateCcw } from 'lucide-react';
import {
  generateAdvancedMaze,
  generateFutoshiki,
  generateHashi,
  generateHidato,
  generateKakuro,
  generateKenKen,
  generateSlitherlink,
  validateHashiGraph,
  validateSlitherlinkLoop,
  type GeneratedFutoshiki,
  type GeneratedHashi,
  type GeneratedHidato,
  type GeneratedKakuro,
  type GeneratedKenKen,
  type GeneratedMazePuzzle,
  type GeneratedSlitherlink,
  type HashiBridge,
  type HidatoShape,
  type LogicDifficulty,
  type MazeAlgorithm,
} from '../../utils/puzzleLogicEngines';
import { createPrintCanvas, drawPrintHeader } from '../../utils/puzzleExportHelpers';
import { PuzzleStudioActionBar } from '../../components/puzzles/PuzzleStudioControls';

// ============================================================================
// TOOL 13: MAZE GENERATOR (Multi-Algorithm + Printable PNG/SVG/PDF + KDP)
// ============================================================================

function renderMazeCanvas(maze: GeneratedMazePuzzle, showSolution: boolean): HTMLCanvasElement {
  const { canvas, ctx } = createPrintCanvas(1200, 1450);
  const topY = drawPrintHeader(
    ctx,
    1200,
    `Maze Challenge (${maze.rows}×${maze.cols})`,
    showSolution ? 'Answer Key — Shortest Solution Path' : `Algorithm: ${maze.algorithm} · Start (top-left) → Exit (bottom-right)`
  );

  const areaW = 1040;
  const areaH = 1140;
  const cell = Math.floor(Math.min(areaW / maze.cols, areaH / maze.rows));
  const ox = Math.round((1200 - cell * maze.cols) / 2);
  const oy = topY + 20;

  if (showSolution && maze.solutionPath.length > 1) {
    ctx.strokeStyle = '#2563eb';
    ctx.lineWidth = Math.max(3, cell * 0.3);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    maze.solutionPath.forEach((pt, i) => {
      const px = ox + pt.c * cell + cell / 2;
      const py = oy + pt.r * cell + cell / 2;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
  }

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = Math.max(2, Math.round(cell * 0.09));
  ctx.lineCap = 'square';
  for (let r = 0; r < maze.rows; r++) {
    for (let c = 0; c < maze.cols; c++) {
      const x = ox + c * cell;
      const y = oy + r * cell;
      const cellWalls = maze.cells[r][c];
      ctx.beginPath();
      if (cellWalls.top) {
        ctx.moveTo(x, y);
        ctx.lineTo(x + cell, y);
      }
      if (cellWalls.right) {
        ctx.moveTo(x + cell, y);
        ctx.lineTo(x + cell, y + cell);
      }
      if (cellWalls.bottom) {
        ctx.moveTo(x, y + cell);
        ctx.lineTo(x + cell, y + cell);
      }
      if (cellWalls.left) {
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + cell);
      }
      ctx.stroke();
    }
  }

  ctx.fillStyle = '#059669';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('IN →', ox - 8, oy + cell / 2 + 5);
  ctx.fillStyle = '#dc2626';
  ctx.textAlign = 'left';
  ctx.fillText('→ OUT', ox + maze.cols * cell + 8, oy + (maze.rows - 1) * cell + cell / 2 + 5);

  return canvas;
}

function buildMazeSvg(maze: GeneratedMazePuzzle, showSolution: boolean): string {
  const cell = 24;
  const pad = 28;
  const w = maze.cols * cell + pad * 2;
  const h = maze.rows * cell + pad * 2;
  const segs: string[] = [];

  for (let r = 0; r < maze.rows; r++) {
    for (let c = 0; c < maze.cols; c++) {
      const x = pad + c * cell;
      const y = pad + r * cell;
      const cellWalls = maze.cells[r][c];
      if (cellWalls.top) segs.push(`M${x},${y} h${cell}`);
      if (cellWalls.right) segs.push(`M${x + cell},${y} v${cell}`);
      if (cellWalls.bottom) segs.push(`M${x},${y + cell} h${cell}`);
      if (cellWalls.left) segs.push(`M${x},${y} v${cell}`);
    }
  }

  const solPts = maze.solutionPath.map((p) => `${pad + p.c * cell + cell / 2},${pad + p.r * cell + cell / 2}`).join(' ');
  const solEl = showSolution
    ? `<polyline points="${solPts}" fill="none" stroke="#2563eb" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`
    : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="#ffffff"/>${solEl}<path d="${segs.join(' ')}" stroke="#0f172a" stroke-width="2.2" fill="none" stroke-linecap="square"/></svg>`;
}

export function MazePuzzleTool() {
  const [size, setSize] = useState(16);
  const [algorithm, setAlgorithm] = useState<MazeAlgorithm>('recursive-backtracker');
  const [difficulty, setDifficulty] = useState<LogicDifficulty>('medium');
  const [showSolution, setShowSolution] = useState(false);
  const [maze, setMaze] = useState(() => generateAdvancedMaze(16, 16, 'recursive-backtracker', 'medium'));

  const regen = useCallback(() => {
    setMaze(generateAdvancedMaze(size, size, algorithm, difficulty));
    setShowSolution(false);
  }, [size, algorithm, difficulty]);

  useEffect(() => {
    regen();
  }, [regen]);

  const svgCell = 22;
  const svgPad = 24;
  const svgW = maze.cols * svgCell + svgPad * 2;
  const svgH = maze.rows * svgCell + svgPad * 2;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <label htmlFor="mz-alg" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
            Algorithm
          </label>
          <select
            id="mz-alg"
            value={algorithm}
            onChange={(e) => setAlgorithm(e.target.value as MazeAlgorithm)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
          >
            <option value="recursive-backtracker">Recursive Backtracker</option>
            <option value="prims">Randomized Prim&apos;s</option>
            <option value="hunt-and-kill">Hunt-and-Kill</option>
            <option value="braid">Braid (Multi-Loop)</option>
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor="mz-size" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
            Grid Size
          </label>
          <select
            id="mz-size"
            value={size}
            onChange={(e) => setSize(Number(e.target.value))}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
          >
            {[10, 12, 16, 20, 25, 30].map((n) => (
              <option key={n} value={n}>{n} × {n}</option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor="mz-diff" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
            Difficulty
          </label>
          <select
            id="mz-diff"
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as LogicDifficulty)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
          >
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </div>

        <button
          type="button"
          onClick={regen}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" /> Generate Maze
        </button>

        <button
          type="button"
          onClick={() => setShowSolution((s) => !s)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {showSolution ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          {showSolution ? 'Hide Path' : 'Show Solution'}
        </button>
      </div>

      <PuzzleStudioActionBar
        sourceTool="Maze Generator"
        puzzleTitle={`Maze (${maze.rows}×${maze.cols} · ${maze.algorithm})`}
        fileSlug={`maze-${maze.rows}x${maze.cols}`}
        buildPuzzleCanvas={() => renderMazeCanvas(maze, false)}
        buildAnswerCanvas={() => renderMazeCanvas(maze, true)}
        buildSvgString={() => buildMazeSvg(maze, showSolution)}
      />

      <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white flex justify-center overflow-x-auto">
        <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full max-w-[540px] h-auto">
          <rect width={svgW} height={svgH} fill="#ffffff" />
          <text x={svgPad - 4} y={svgPad + svgCell * 0.68} textAnchor="end" fontSize="9" fontWeight="700" fill="#059669">
            START
          </text>
          <text
            x={svgPad + maze.cols * svgCell + 4}
            y={svgPad + (maze.rows - 1) * svgCell + svgCell * 0.68}
            textAnchor="start"
            fontSize="9"
            fontWeight="700"
            fill="#dc2626"
          >
            EXIT
          </text>
          {showSolution && (
            <polyline
              points={maze.solutionPath
                .map((p) => `${svgPad + p.c * svgCell + svgCell / 2},${svgPad + p.r * svgCell + svgCell / 2}`)
                .join(' ')}
              fill="none"
              stroke="#2563eb"
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
          {maze.cells.map((row, r) =>
            row.map((cell, c) => {
              const x = svgPad + c * svgCell;
              const y = svgPad + r * svgCell;
              return (
                <g key={`${r}-${c}`} stroke="#0f172a" strokeWidth="2.2" strokeLinecap="square">
                  {cell.top && <line x1={x} y1={y} x2={x + svgCell} y2={y} />}
                  {cell.right && <line x1={x + svgCell} y1={y} x2={x + svgCell} y2={y + svgCell} />}
                  {cell.bottom && <line x1={x} y1={y + svgCell} x2={x + svgCell} y2={y + svgCell} />}
                  {cell.left && <line x1={x} y1={y} x2={x} y2={y + svgCell} />}
                </g>
              );
            })
          )}
        </svg>
      </div>
    </div>
  );
}

// ============================================================================
// TOOL 14: KAKURO GENERATOR (Valid Clues + Unique-Solution Verified)
// ============================================================================

function renderKakuroCanvas(kakuro: GeneratedKakuro, showSolution: boolean): HTMLCanvasElement {
  const { canvas, ctx } = createPrintCanvas(1200, 1400);
  const topY = drawPrintHeader(
    ctx,
    1200,
    `Kakuro Cross-Sums (${kakuro.rows}×${kakuro.cols})`,
    showSolution ? 'Answer Key' : 'Fill digits 1–9 so runs add to clues with no repeats'
  );
  const cell = Math.floor(Math.min(920 / kakuro.cols, 920 / kakuro.rows));
  const ox = Math.round((1200 - cell * kakuro.cols) / 2);
  const oy = topY + 40;

  for (let r = 0; r < kakuro.rows; r++) {
    for (let c = 0; c < kakuro.cols; c++) {
      const item = kakuro.grid[r][c];
      const x = ox + c * cell;
      const y = oy + r * cell;
      if (item.type === 'block') {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(x, y, cell, cell);
      } else if (item.type === 'clue') {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(x, y, cell, cell);
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + cell, y + cell);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = `bold ${Math.round(cell * 0.24)}px monospace`;
        if (item.acrossSum) {
          ctx.textAlign = 'right';
          ctx.fillText(String(item.acrossSum), x + cell - 8, y + Math.round(cell * 0.34));
        }
        if (item.downSum) {
          ctx.textAlign = 'left';
          ctx.fillText(String(item.downSum), x + 8, y + cell - 10);
        }
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x, y, cell, cell);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, cell, cell);
        if (showSolution) {
          ctx.fillStyle = '#1d4ed8';
          ctx.font = `bold ${Math.round(cell * 0.48)}px monospace`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(item.solution), x + cell / 2, y + cell / 2);
        }
      }
    }
  }
  return canvas;
}

export function KakuroGeneratorTool() {
  const [size, setSize] = useState<5 | 6 | 7>(6);
  const [difficulty, setDifficulty] = useState<LogicDifficulty>('medium');
  const [showSolution, setShowSolution] = useState(false);
  const [kakuro, setKakuro] = useState<GeneratedKakuro>(() => generateKakuro(6, 'medium'));
  const [entries, setEntries] = useState<Record<string, string>>({});

  const regen = useCallback(() => {
    setKakuro(generateKakuro(size, difficulty));
    setEntries({});
    setShowSolution(false);
  }, [size, difficulty]);

  useEffect(() => {
    regen();
  }, [regen]);

  const isSolved = useMemo(() => {
    for (let r = 0; r < kakuro.rows; r++) {
      for (let c = 0; c < kakuro.cols; c++) {
        const cell = kakuro.grid[r][c];
        if (cell.type === 'empty' && Number(entries[`${r},${c}`]) !== cell.solution) return false;
      }
    }
    return true;
  }, [kakuro, entries]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <label htmlFor="kk-size" className="block text-xs font-medium text-slate-600 dark:text-slate-400">Grid Size</label>
          <select id="kk-size" value={size} onChange={(e) => setSize(Number(e.target.value) as 5 | 6 | 7)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100">
            <option value={5}>5 × 5</option>
            <option value={6}>6 × 6</option>
            <option value={7}>7 × 7</option>
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="kk-diff" className="block text-xs font-medium text-slate-600 dark:text-slate-400">Difficulty</label>
          <select id="kk-diff" value={difficulty} onChange={(e) => setDifficulty(e.target.value as LogicDifficulty)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100">
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </div>
        <button type="button" onClick={regen} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer">
          <RefreshCw className="w-4 h-4" /> New Kakuro
        </button>
        <button type="button" onClick={() => setShowSolution((s) => !s)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer">
          {showSolution ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          {showSolution ? 'Hide Key' : 'Answer Key'}
        </button>
        <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 ml-auto">
          {kakuro.uniqueSolution ? '● Unique Solution Verified' : '● Valid Solution'}
        </span>
      </div>

      <PuzzleStudioActionBar
        sourceTool="Kakuro Generator"
        puzzleTitle={`Kakuro (${kakuro.rows}×${kakuro.cols})`}
        fileSlug={`kakuro-${kakuro.rows}x${kakuro.cols}`}
        buildPuzzleCanvas={() => renderKakuroCanvas(kakuro, false)}
        buildAnswerCanvas={() => renderKakuroCanvas(kakuro, true)}
      />

      {isSolved && !showSolution && (
        <div className="p-3 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 text-sm font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> Kakuro Complete! Every across and down sum is exact.
        </div>
      )}

      <div className="overflow-x-auto flex justify-center py-2">
        <div
          className="grid border-2 border-slate-900 dark:border-slate-500 bg-slate-900"
          style={{ gridTemplateColumns: `repeat(${kakuro.cols}, minmax(48px, 60px))` }}
        >
          {kakuro.grid.map((row, r) =>
            row.map((cell, c) => {
              const key = `${r},${c}`;
              if (cell.type === 'block') {
                return <div key={key} className="aspect-square bg-slate-900 border border-slate-800" />;
              }
              if (cell.type === 'clue') {
                return (
                  <div
                    key={key}
                    className="relative aspect-square bg-slate-800 border border-slate-700 text-white font-mono text-[11px] font-bold select-none overflow-hidden"
                  >
                    <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full pointer-events-none">
                      <line x1="0" y1="0" x2="100" y2="100" stroke="#64748b" strokeWidth="2.5" />
                    </svg>
                    {cell.acrossSum && <span className="absolute top-1 right-1.5">{cell.acrossSum}</span>}
                    {cell.downSum && <span className="absolute bottom-1 left-1.5">{cell.downSum}</span>}
                  </div>
                );
              }
              const val = entries[key] || '';
              return (
                <div key={key} className="aspect-square bg-white dark:bg-slate-950 border border-slate-400 dark:border-slate-700">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    aria-label={`Kakuro row ${r + 1} col ${c + 1}`}
                    value={showSolution ? String(cell.solution) : val}
                    readOnly={showSolution}
                    onChange={(e) => {
                      const d = e.target.value.replace(/[^1-9]/g, '');
                      setEntries((prev) => ({ ...prev, [key]: d }));
                    }}
                    className={`w-full h-full text-center font-mono text-lg font-bold bg-transparent focus:outline-none focus:bg-blue-50 dark:focus:bg-blue-950/50 ${
                      showSolution ? 'text-blue-600 dark:text-blue-400' : 'text-slate-900 dark:text-white'
                    }`}
                  />
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// TOOL 15: KENKEN GENERATOR (4x4 - 6x6, + - × ÷ Cages, Unique Verified)
// ============================================================================

function renderKenKenCanvas(kk: GeneratedKenKen, showSolution: boolean): HTMLCanvasElement {
  const { canvas, ctx } = createPrintCanvas(1200, 1400);
  const topY = drawPrintHeader(
    ctx,
    1200,
    `KenKen® Math Grid (${kk.size}×${kk.size})`,
    showSolution ? 'Answer Key' : `Fill 1–${kk.size} once per row & column matching cage targets`
  );
  const cell = Math.floor(880 / kk.size);
  const ox = Math.round((1200 - cell * kk.size) / 2);
  const oy = topY + 40;

  const cageIdAt = Array.from({ length: kk.size }, () => Array(kk.size).fill(0));
  const cageLabelAt = new Map<string, string>();
  kk.cages.forEach((cg) => {
    const sorted = [...cg.cells].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    cageLabelAt.set(`${sorted[0][0]},${sorted[0][1]}`, cg.op === '=' ? String(cg.target) : `${cg.target}${cg.op}`);
    cg.cells.forEach(([r, c]) => {
      cageIdAt[r][c] = cg.id;
    });
  });

  for (let r = 0; r < kk.size; r++) {
    for (let c = 0; c < kk.size; c++) {
      const x = ox + c * cell;
      const y = oy + r * cell;
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, y, cell, cell);

      const label = cageLabelAt.get(`${r},${c}`);
      if (label) {
        ctx.fillStyle = '#0f172a';
        ctx.font = `bold ${Math.round(cell * 0.22)}px sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(label, x + 8, y + 6);
      }

      if (showSolution) {
        ctx.fillStyle = '#1d4ed8';
        ctx.font = `bold ${Math.round(cell * 0.44)}px monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(kk.solution[r][c]), x + cell / 2, y + cell / 2 + 8);
      }

      // Draw bold borders on cage boundaries
      const id = cageIdAt[r][c];
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      if (r === 0 || cageIdAt[r - 1][c] !== id) {
        ctx.moveTo(x, y);
        ctx.lineTo(x + cell, y);
      }
      if (r === kk.size - 1 || cageIdAt[r + 1][c] !== id) {
        ctx.moveTo(x, y + cell);
        ctx.lineTo(x + cell, y + cell);
      }
      if (c === 0 || cageIdAt[r][c - 1] !== id) {
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + cell);
      }
      if (c === kk.size - 1 || cageIdAt[r][c + 1] !== id) {
        ctx.moveTo(x + cell, y);
        ctx.lineTo(x + cell, y + cell);
      }
      ctx.stroke();
    }
  }
  return canvas;
}

export function KenKenGeneratorTool() {
  const [size, setSize] = useState<4 | 5 | 6>(5);
  const [difficulty, setDifficulty] = useState<LogicDifficulty>('medium');
  const [showSolution, setShowSolution] = useState(false);
  const [puzzle, setPuzzle] = useState<GeneratedKenKen>(() => generateKenKen(5, 'medium'));
  const [entries, setEntries] = useState<Record<string, string>>({});

  const regen = useCallback(() => {
    setPuzzle(generateKenKen(size, difficulty));
    setEntries({});
    setShowSolution(false);
  }, [size, difficulty]);

  useEffect(() => {
    regen();
  }, [regen]);

  const { cageIdGrid, topLeftLabels } = useMemo(() => {
    const idGrid = Array.from({ length: puzzle.size }, () => Array(puzzle.size).fill(0));
    const labels = new Map<string, string>();
    puzzle.cages.forEach((cg) => {
      const sorted = [...cg.cells].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      labels.set(`${sorted[0][0]},${sorted[0][1]}`, cg.op === '=' ? String(cg.target) : `${cg.target}${cg.op}`);
      cg.cells.forEach(([r, c]) => {
        idGrid[r][c] = cg.id;
      });
    });
    return { cageIdGrid: idGrid, topLeftLabels: labels };
  }, [puzzle]);

  const isSolved = useMemo(() => {
    for (let r = 0; r < puzzle.size; r++) {
      for (let c = 0; c < puzzle.size; c++) {
        if (Number(entries[`${r},${c}`]) !== puzzle.solution[r][c]) return false;
      }
    }
    return true;
  }, [puzzle, entries]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <label htmlFor="ken-size" className="block text-xs font-medium text-slate-600 dark:text-slate-400">Grid Size</label>
          <select id="ken-size" value={size} onChange={(e) => setSize(Number(e.target.value) as 4 | 5 | 6)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100">
            <option value={4}>4 × 4</option>
            <option value={5}>5 × 5</option>
            <option value={6}>6 × 6</option>
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="ken-diff" className="block text-xs font-medium text-slate-600 dark:text-slate-400">Difficulty</label>
          <select id="ken-diff" value={difficulty} onChange={(e) => setDifficulty(e.target.value as LogicDifficulty)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100">
            <option value="easy">Easy (+ / −)</option>
            <option value="medium">Medium (+ / − / ×)</option>
            <option value="hard">Hard (+ / − / × / ÷)</option>
          </select>
        </div>
        <button type="button" onClick={regen} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer">
          <RefreshCw className="w-4 h-4" /> New KenKen
        </button>
        <button type="button" onClick={() => setShowSolution((s) => !s)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer">
          {showSolution ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          {showSolution ? 'Hide Key' : 'Answer Key'}
        </button>
        <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 ml-auto">
          {puzzle.uniqueSolution ? '● Unique Solution Verified' : '● Valid Solution'}
        </span>
      </div>

      <PuzzleStudioActionBar
        sourceTool="KenKen Generator"
        puzzleTitle={`KenKen (${puzzle.size}×${puzzle.size})`}
        fileSlug={`kenken-${puzzle.size}x${puzzle.size}`}
        buildPuzzleCanvas={() => renderKenKenCanvas(puzzle, false)}
        buildAnswerCanvas={() => renderKenKenCanvas(puzzle, true)}
      />

      {isSolved && !showSolution && (
        <div className="p-3 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 text-sm font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> Solved! Every cage arithmetic constraint &amp; row/column uniqueness satisfied.
        </div>
      )}

      <div className="overflow-x-auto flex justify-center py-2">
        <div
          className="grid border-2 border-slate-900 dark:border-slate-300 bg-white dark:bg-slate-950"
          style={{ gridTemplateColumns: `repeat(${puzzle.size}, minmax(56px, 72px))` }}
        >
          {puzzle.solution.map((row, r) =>
            row.map((solVal, c) => {
              const id = cageIdGrid[r][c];
              const bTop = r === 0 || cageIdGrid[r - 1][c] !== id;
              const bBottom = r === puzzle.size - 1 || cageIdGrid[r + 1][c] !== id;
              const bLeft = c === 0 || cageIdGrid[r][c - 1] !== id;
              const bRight = c === puzzle.size - 1 || cageIdGrid[r][c + 1] !== id;
              const label = topLeftLabels.get(`${r},${c}`);
              const key = `${r},${c}`;
              return (
                <div
                  key={key}
                  className={`relative aspect-square border-slate-300 dark:border-slate-700 ${
                    bTop ? 'border-t-2 border-t-slate-900 dark:border-t-slate-200' : 'border-t'
                  } ${
                    bBottom ? 'border-b-2 border-b-slate-900 dark:border-b-slate-200' : 'border-b'
                  } ${
                    bLeft ? 'border-l-2 border-l-slate-900 dark:border-l-slate-200' : 'border-l'
                  } ${
                    bRight ? 'border-r-2 border-r-slate-900 dark:border-r-slate-200' : 'border-r'
                  }`}
                >
                  {label && (
                    <span className="absolute top-1 left-1.5 text-[11px] font-bold text-slate-800 dark:text-slate-200 pointer-events-none select-none">
                      {label}
                    </span>
                  )}
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    aria-label={`KenKen row ${r + 1} col ${c + 1}`}
                    value={showSolution ? String(solVal) : entries[key] || ''}
                    readOnly={showSolution}
                    onChange={(e) => {
                      const d = e.target.value.replace(/[^1-9]/g, '');
                      if (!d || Number(d) <= puzzle.size) {
                        setEntries((prev) => ({ ...prev, [key]: d }));
                      }
                    }}
                    className={`w-full h-full pt-3 text-center font-mono text-xl font-bold bg-transparent focus:outline-none focus:bg-blue-50 dark:focus:bg-blue-950/40 ${
                      showSolution ? 'text-blue-600 dark:text-blue-400' : 'text-slate-900 dark:text-white'
                    }`}
                  />
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// TOOL 16: FUTOSHIKI GENERATOR (Inequality Constraints + Unique Solution)
// ============================================================================

function renderFutoshikiCanvas(fut: GeneratedFutoshiki, showSolution: boolean): HTMLCanvasElement {
  const { canvas, ctx } = createPrintCanvas(1200, 1400);
  const topY = drawPrintHeader(
    ctx,
    1200,
    `Futoshiki Inequality Puzzle (${fut.size}×${fut.size})`,
    showSolution ? 'Answer Key' : `Fill 1–${fut.size} per row & column obeying all < and > signs`
  );
  const step = Math.floor(860 / fut.size);
  const cell = Math.round(step * 0.72);
  const gap = step - cell;
  const totalSpan = fut.size * cell + (fut.size - 1) * gap;
  const ox = Math.round((1200 - totalSpan) / 2);
  const oy = topY + 45;

  for (let r = 0; r < fut.size; r++) {
    for (let c = 0; c < fut.size; c++) {
      const x = ox + c * step;
      const y = oy + r * step;
      ctx.fillStyle = fut.givens[r][c] > 0 ? '#f8fafc' : '#ffffff';
      ctx.fillRect(x, y, cell, cell);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(x, y, cell, cell);

      const val = showSolution ? fut.solution[r][c] : fut.givens[r][c];
      if (val > 0) {
        ctx.fillStyle = showSolution && fut.givens[r][c] === 0 ? '#1d4ed8' : '#0f172a';
        ctx.font = `bold ${Math.round(cell * 0.46)}px monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(val), x + cell / 2, y + cell / 2);
      }
    }
  }

  ctx.fillStyle = '#0f172a';
  ctx.font = `bold ${Math.max(22, Math.round(gap * 0.9))}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const iq of fut.inequalities) {
    if (iq.r1 === iq.r2) {
      const x = ox + iq.c1 * step + cell + gap / 2;
      const y = oy + iq.r1 * step + cell / 2;
      ctx.fillText(iq.relation, x, y);
    } else {
      const x = ox + iq.c1 * step + cell / 2;
      const y = oy + iq.r1 * step + cell + gap / 2;
      ctx.fillText(iq.relation === '<' ? '∧' : '∨', x, y);
    }
  }

  return canvas;
}

export function FutoshikiGeneratorTool() {
  const [size, setSize] = useState<4 | 5 | 6>(5);
  const [difficulty, setDifficulty] = useState<LogicDifficulty>('medium');
  const [showSolution, setShowSolution] = useState(false);
  const [puzzle, setPuzzle] = useState<GeneratedFutoshiki>(() => generateFutoshiki(5, 'medium'));
  const [entries, setEntries] = useState<Record<string, string>>({});

  const regen = useCallback(() => {
    setPuzzle(generateFutoshiki(size, difficulty));
    setEntries({});
    setShowSolution(false);
  }, [size, difficulty]);

  useEffect(() => {
    regen();
  }, [regen]);

  const iqLookup = useMemo(() => {
    const map = new Map<string, '<' | '>'>();
    puzzle.inequalities.forEach((iq) => {
      map.set(`${iq.r1},${iq.c1}->${iq.r2},${iq.c2}`, iq.relation);
    });
    return map;
  }, [puzzle]);

  const isSolved = useMemo(() => {
    for (let r = 0; r < puzzle.size; r++) {
      for (let c = 0; c < puzzle.size; c++) {
        const v = puzzle.givens[r][c] || Number(entries[`${r},${c}`]);
        if (v !== puzzle.solution[r][c]) return false;
      }
    }
    return true;
  }, [puzzle, entries]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <label htmlFor="fut-size" className="block text-xs font-medium text-slate-600 dark:text-slate-400">Grid Size</label>
          <select id="fut-size" value={size} onChange={(e) => setSize(Number(e.target.value) as 4 | 5 | 6)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100">
            <option value={4}>4 × 4</option>
            <option value={5}>5 × 5</option>
            <option value={6}>6 × 6</option>
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="fut-diff" className="block text-xs font-medium text-slate-600 dark:text-slate-400">Difficulty</label>
          <select id="fut-diff" value={difficulty} onChange={(e) => setDifficulty(e.target.value as LogicDifficulty)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100">
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </div>
        <button type="button" onClick={regen} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer">
          <RefreshCw className="w-4 h-4" /> New Futoshiki
        </button>
        <button type="button" onClick={() => setShowSolution((s) => !s)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer">
          {showSolution ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          {showSolution ? 'Hide Key' : 'Answer Key'}
        </button>
        <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 ml-auto">
          {puzzle.uniqueSolution ? '● Unique Solution Verified' : '● Valid Solution'}
        </span>
      </div>

      <PuzzleStudioActionBar
        sourceTool="Futoshiki Generator"
        puzzleTitle={`Futoshiki (${puzzle.size}×${puzzle.size})`}
        fileSlug={`futoshiki-${puzzle.size}x${puzzle.size}`}
        buildPuzzleCanvas={() => renderFutoshikiCanvas(puzzle, false)}
        buildAnswerCanvas={() => renderFutoshikiCanvas(puzzle, true)}
      />

      {isSolved && !showSolution && (
        <div className="p-3 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 text-sm font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> Solved! All Latin square &amp; inequality clues satisfied.
        </div>
      )}

      <div className="overflow-x-auto flex justify-center py-3">
        <div className="space-y-1">
          {puzzle.solution.map((row, r) => (
            <div key={r} className="space-y-1">
              <div className="flex items-center gap-1">
                {row.map((solVal, c) => {
                  const given = puzzle.givens[r][c];
                  const hSign = iqLookup.get(`${r},${c}->${r},${c + 1}`);
                  const key = `${r},${c}`;
                  return (
                    <div key={key} className="flex items-center gap-1">
                      <div
                        className={`w-12 h-12 sm:w-14 sm:h-14 rounded-lg border-2 flex items-center justify-center ${
                          given > 0
                            ? 'border-slate-900 dark:border-slate-400 bg-slate-100 dark:bg-slate-800'
                            : 'border-slate-400 dark:border-slate-700 bg-white dark:bg-slate-950'
                        }`}
                      >
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={1}
                          readOnly={showSolution || given > 0}
                          aria-label={`Futoshiki row ${r + 1} col ${c + 1}`}
                          value={given > 0 ? String(given) : showSolution ? String(solVal) : entries[key] || ''}
                          onChange={(e) => {
                            const d = e.target.value.replace(/[^1-9]/g, '');
                            if (!d || Number(d) <= puzzle.size) {
                              setEntries((prev) => ({ ...prev, [key]: d }));
                            }
                          }}
                          className={`w-full h-full text-center font-mono text-xl font-bold bg-transparent focus:outline-none ${
                            given > 0
                              ? 'text-slate-900 dark:text-white'
                              : showSolution
                              ? 'text-blue-600 dark:text-blue-400'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        />
                      </div>
                      {c + 1 < puzzle.size && (
                        <span className="w-5 text-center font-mono text-lg font-extrabold text-rose-600 dark:text-rose-400 select-none">
                          {hSign || ''}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
              {r + 1 < puzzle.size && (
                <div className="flex items-center gap-1 h-5">
                  {row.map((_, c) => {
                    const vSign = iqLookup.get(`${r},${c}->${r + 1},${c}`);
                    return (
                      <div key={`v-${r}-${c}`} className="flex items-center gap-1">
                        <span className="w-12 sm:w-14 text-center font-mono text-base font-extrabold text-rose-600 dark:text-rose-400 select-none">
                          {vSign === '<' ? '∧' : vSign === '>' ? '∨' : ''}
                        </span>
                        {c + 1 < puzzle.size && <span className="w-5" />}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// TOOL 17: HIDATO GENERATOR (Grid Shapes + Consecutive King Sequence)
// ============================================================================

function renderHidatoCanvas(hidato: GeneratedHidato, showSolution: boolean): HTMLCanvasElement {
  const { canvas, ctx } = createPrintCanvas(1200, 1400);
  const topY = drawPrintHeader(
    ctx,
    1200,
    `Hidato Number Path (${hidato.shape} · 1 to ${hidato.maxNum})`,
    showSolution ? 'Answer Key' : 'Connect consecutive numbers orthogonally or diagonally'
  );
  const cell = Math.floor(880 / hidato.cols);
  const ox = Math.round((1200 - cell * hidato.cols) / 2);
  const oy = topY + 40;

  for (let r = 0; r < hidato.rows; r++) {
    for (let c = 0; c < hidato.cols; c++) {
      if (!hidato.activeMask[r][c]) continue;
      const x = ox + c * cell;
      const y = oy + r * cell;
      const given = hidato.puzzle[r][c];
      const val = showSolution ? hidato.solution[r][c] : given;
      ctx.fillStyle = given === 1 || given === hidato.maxNum ? '#dbeafe' : given > 0 ? '#f1f5f9' : '#ffffff';
      ctx.fillRect(x, y, cell, cell);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, cell, cell);
      if (val > 0) {
        ctx.fillStyle = showSolution && given === 0 ? '#1d4ed8' : '#0f172a';
        ctx.font = `bold ${Math.round(cell * 0.36)}px monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(val), x + cell / 2, y + cell / 2);
      }
    }
  }
  return canvas;
}

export function HidatoGeneratorTool() {
  const [size, setSize] = useState<5 | 6 | 7>(5);
  const [shape, setShape] = useState<HidatoShape>('square');
  const [difficulty, setDifficulty] = useState<LogicDifficulty>('medium');
  const [showSolution, setShowSolution] = useState(false);
  const [puzzle, setPuzzle] = useState<GeneratedHidato>(() => generateHidato(5, 'square', 'medium'));
  const [entries, setEntries] = useState<Record<string, string>>({});

  const regen = useCallback(() => {
    setPuzzle(generateHidato(size, shape, difficulty));
    setEntries({});
    setShowSolution(false);
  }, [size, shape, difficulty]);

  useEffect(() => {
    regen();
  }, [regen]);

  const isSolved = useMemo(() => {
    for (let r = 0; r < puzzle.rows; r++) {
      for (let c = 0; c < puzzle.cols; c++) {
        if (!puzzle.activeMask[r][c]) continue;
        const val = puzzle.puzzle[r][c] > 0 ? puzzle.puzzle[r][c] : Number(entries[`${r},${c}`]);
        if (val !== puzzle.solution[r][c]) return false;
      }
    }
    return true;
  }, [puzzle, entries]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <label htmlFor="hid-shape" className="block text-xs font-medium text-slate-600 dark:text-slate-400">Grid Shape</label>
          <select id="hid-shape" value={shape} onChange={(e) => setShape(e.target.value as HidatoShape)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100">
            <option value="square">Square Grid</option>
            <option value="diamond">Diamond Grid</option>
            <option value="cross">Plus / Cross</option>
            <option value="donut">Donut (Center Ring)</option>
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="hid-size" className="block text-xs font-medium text-slate-600 dark:text-slate-400">Size</label>
          <select id="hid-size" value={size} onChange={(e) => setSize(Number(e.target.value) as 5 | 6 | 7)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100">
            <option value={5}>5 × 5</option>
            <option value={6}>6 × 6</option>
            <option value={7}>7 × 7</option>
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="hid-diff" className="block text-xs font-medium text-slate-600 dark:text-slate-400">Difficulty</label>
          <select id="hid-diff" value={difficulty} onChange={(e) => setDifficulty(e.target.value as LogicDifficulty)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100">
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </div>
        <button type="button" onClick={regen} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer">
          <RefreshCw className="w-4 h-4" /> New Hidato
        </button>
        <button type="button" onClick={() => setShowSolution((s) => !s)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer">
          {showSolution ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          {showSolution ? 'Hide Key' : 'Answer Key'}
        </button>
        <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 ml-auto">
          {puzzle.isValidChain ? `● Consecutive Chain Verified (1→${puzzle.maxNum})` : 'Checking...'}
        </span>
      </div>

      <PuzzleStudioActionBar
        sourceTool="Hidato Generator"
        puzzleTitle={`Hidato (${puzzle.shape} · ${puzzle.rows}×${puzzle.cols})`}
        fileSlug={`hidato-${puzzle.shape}-${puzzle.rows}x${puzzle.cols}`}
        buildPuzzleCanvas={() => renderHidatoCanvas(puzzle, false)}
        buildAnswerCanvas={() => renderHidatoCanvas(puzzle, true)}
      />

      {isSolved && !showSolution && (
        <div className="p-3 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 text-sm font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> Sequence Complete from 1 to {puzzle.maxNum}!
        </div>
      )}

      <div className="overflow-x-auto flex justify-center py-2">
        <div
          className="grid gap-1"
          style={{ gridTemplateColumns: `repeat(${puzzle.cols}, minmax(48px, 58px))` }}
        >
          {puzzle.solution.map((row, r) =>
            row.map((solVal, c) => {
              const key = `${r},${c}`;
              if (!puzzle.activeMask[r][c]) {
                return <div key={key} className="aspect-square" />;
              }
              const given = puzzle.puzzle[r][c];
              const isEndpoint = given === 1 || given === puzzle.maxNum;
              return (
                <div
                  key={key}
                  className={`aspect-square rounded-lg border-2 flex items-center justify-center ${
                    isEndpoint
                      ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60'
                      : given > 0
                      ? 'border-slate-700 dark:border-slate-400 bg-slate-100 dark:bg-slate-800'
                      : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950'
                  }`}
                >
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={2}
                    readOnly={showSolution || given > 0}
                    aria-label={`Hidato row ${r + 1} col ${c + 1}`}
                    value={given > 0 ? String(given) : showSolution ? String(solVal) : entries[key] || ''}
                    onChange={(e) => {
                      const d = e.target.value.replace(/[^0-9]/g, '');
                      setEntries((prev) => ({ ...prev, [key]: d }));
                    }}
                    className={`w-full h-full text-center font-mono text-base font-bold bg-transparent focus:outline-none ${
                      isEndpoint
                        ? 'text-blue-700 dark:text-blue-300'
                        : given > 0
                        ? 'text-slate-900 dark:text-white'
                        : showSolution
                        ? 'text-blue-600 dark:text-blue-400'
                        : 'text-slate-900 dark:text-white'
                    }`}
                  />
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// TOOL 18: SLITHERLINK GENERATOR (Closed Loop Interactive + Printable)
// ============================================================================

function renderSlitherlinkCanvas(sl: GeneratedSlitherlink, showSolution: boolean): HTMLCanvasElement {
  const { canvas, ctx } = createPrintCanvas(1200, 1400);
  const topY = drawPrintHeader(
    ctx,
    1200,
    `Slitherlink Loop Puzzle (${sl.rows}×${sl.cols})`,
    showSolution ? 'Answer Key — Closed Loop' : 'Draw one continuous closed loop matching cell numbers (0–3)'
  );
  const cell = Math.floor(840 / Math.max(sl.rows, sl.cols));
  const ox = Math.round((1200 - cell * sl.cols) / 2);
  const oy = topY + 45;

  // Light dotted guide
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  for (let r = 0; r <= sl.rows; r++) {
    ctx.beginPath();
    ctx.moveTo(ox, oy + r * cell);
    ctx.lineTo(ox + sl.cols * cell, oy + r * cell);
    ctx.stroke();
  }
  for (let c = 0; c <= sl.cols; c++) {
    ctx.beginPath();
    ctx.moveTo(ox + c * cell, oy);
    ctx.lineTo(ox + c * cell, oy + sl.rows * cell);
    ctx.stroke();
  }

  if (showSolution) {
    ctx.strokeStyle = '#2563eb';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    for (let r = 0; r <= sl.rows; r++) {
      for (let c = 0; c < sl.cols; c++) {
        if (sl.hEdges[r][c]) {
          ctx.beginPath();
          ctx.moveTo(ox + c * cell, oy + r * cell);
          ctx.lineTo(ox + (c + 1) * cell, oy + r * cell);
          ctx.stroke();
        }
      }
    }
    for (let r = 0; r < sl.rows; r++) {
      for (let c = 0; c <= sl.cols; c++) {
        if (sl.vEdges[r][c]) {
          ctx.beginPath();
          ctx.moveTo(ox + c * cell, oy + r * cell);
          ctx.lineTo(ox + c * cell, oy + (r + 1) * cell);
          ctx.stroke();
        }
      }
    }
  }

  // Dots & clues
  for (let r = 0; r <= sl.rows; r++) {
    for (let c = 0; c <= sl.cols; c++) {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(ox + c * cell, oy + r * cell, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#0f172a';
  ctx.font = `bold ${Math.round(cell * 0.44)}px monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let r = 0; r < sl.rows; r++) {
    for (let c = 0; c < sl.cols; c++) {
      const clue = sl.clues[r][c];
      if (clue !== null) ctx.fillText(String(clue), ox + c * cell + cell / 2, oy + r * cell + cell / 2);
    }
  }

  return canvas;
}

export function SlitherlinkGeneratorTool() {
  const [size, setSize] = useState(5);
  const [difficulty, setDifficulty] = useState<LogicDifficulty>('medium');
  const [showSolution, setShowSolution] = useState(false);
  const [puzzle, setPuzzle] = useState<GeneratedSlitherlink>(() => generateSlitherlink(5, 5, 'medium'));
  const [userH, setUserH] = useState<boolean[][]>(() => Array.from({ length: 6 }, () => Array(5).fill(false)));
  const [userV, setUserV] = useState<boolean[][]>(() => Array.from({ length: 5 }, () => Array(6).fill(false)));

  const regen = useCallback(() => {
    const next = generateSlitherlink(size, size, difficulty);
    setPuzzle(next);
    setUserH(Array.from({ length: next.rows + 1 }, () => Array(next.cols).fill(false)));
    setUserV(Array.from({ length: next.rows }, () => Array(next.cols + 1).fill(false)));
    setShowSolution(false);
  }, [size, difficulty]);

  useEffect(() => {
    regen();
  }, [regen]);

  const isLoopSolved = useMemo(
    () => validateSlitherlinkLoop(puzzle.rows, puzzle.cols, userH, userV, puzzle.clues),
    [puzzle, userH, userV]
  );

  const cell = 58;
  const pad = 28;
  const svgW = puzzle.cols * cell + pad * 2;
  const svgH = puzzle.rows * cell + pad * 2;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <label htmlFor="sl-size" className="block text-xs font-medium text-slate-600 dark:text-slate-400">Grid Size</label>
          <select id="sl-size" value={size} onChange={(e) => setSize(Number(e.target.value))} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100">
            {[4, 5, 6, 7].map((n) => (
              <option key={n} value={n}>{n} × {n}</option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="sl-diff" className="block text-xs font-medium text-slate-600 dark:text-slate-400">Difficulty</label>
          <select id="sl-diff" value={difficulty} onChange={(e) => setDifficulty(e.target.value as LogicDifficulty)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100">
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </div>
        <button type="button" onClick={regen} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer">
          <RefreshCw className="w-4 h-4" /> New Slitherlink
        </button>
        <button type="button" onClick={() => setShowSolution((s) => !s)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer">
          {showSolution ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          {showSolution ? 'Hide Key' : 'Answer Key'}
        </button>
        <button
          type="button"
          onClick={() => {
            setUserH(Array.from({ length: puzzle.rows + 1 }, () => Array(puzzle.cols).fill(false)));
            setUserV(Array.from({ length: puzzle.rows }, () => Array(puzzle.cols + 1).fill(false)));
          }}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Clear Edges
        </button>
      </div>

      <PuzzleStudioActionBar
        sourceTool="Slitherlink Generator"
        puzzleTitle={`Slitherlink (${puzzle.rows}×${puzzle.cols})`}
        fileSlug={`slitherlink-${puzzle.rows}x${puzzle.cols}`}
        buildPuzzleCanvas={() => renderSlitherlinkCanvas(puzzle, false)}
        buildAnswerCanvas={() => renderSlitherlinkCanvas(puzzle, true)}
      />

      {isLoopSolved && !showSolution && (
        <div className="p-3 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 text-sm font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> Valid Closed Loop! Every clue and single-loop rule is satisfied.
        </div>
      )}

      <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white flex flex-col items-center">
        <p className="text-xs text-slate-500 mb-3">Click between dots to toggle loop edges.</p>
        <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full max-w-[460px] h-auto select-none">
          {/* Clue numbers */}
          {puzzle.clues.map((row, r) =>
            row.map((clue, c) =>
              clue !== null ? (
                <text
                  key={`cl-${r}-${c}`}
                  x={pad + c * cell + cell / 2}
                  y={pad + r * cell + cell / 2 + 7}
                  textAnchor="middle"
                  fontSize="22"
                  fontWeight="700"
                  fontFamily="monospace"
                  fill="#0f172a"
                >
                  {clue}
                </text>
              ) : null
            )
          )}

          {/* Horizontal clickable edges */}
          {puzzle.hEdges.map((row, r) =>
            row.map((solEdge, c) => {
              const active = showSolution ? solEdge : userH[r]?.[c];
              const x1 = pad + c * cell;
              const y = pad + r * cell;
              return (
                <g
                  key={`h-${r}-${c}`}
                  className="cursor-pointer"
                  onClick={() => {
                    if (showSolution) return;
                    setUserH((prev) => prev.map((rw, ri) => (ri === r ? rw.map((v, ci) => (ci === c ? !v : v)) : rw)));
                  }}
                >
                  <line x1={x1} y1={y} x2={x1 + cell} y2={y} stroke="transparent" strokeWidth="18" />
                  <line
                    x1={x1}
                    y1={y}
                    x2={x1 + cell}
                    y2={y}
                    stroke={active ? '#2563eb' : '#cbd5e1'}
                    strokeWidth={active ? 5 : 1.5}
                    strokeDasharray={active ? undefined : '3 4'}
                    strokeLinecap="round"
                  />
                </g>
              );
            })
          )}

          {/* Vertical clickable edges */}
          {puzzle.vEdges.map((row, r) =>
            row.map((solEdge, c) => {
              const active = showSolution ? solEdge : userV[r]?.[c];
              const x = pad + c * cell;
              const y1 = pad + r * cell;
              return (
                <g
                  key={`v-${r}-${c}`}
                  className="cursor-pointer"
                  onClick={() => {
                    if (showSolution) return;
                    setUserV((prev) => prev.map((rw, ri) => (ri === r ? rw.map((v, ci) => (ci === c ? !v : v)) : rw)));
                  }}
                >
                  <line x1={x} y1={y1} x2={x} y2={y1 + cell} stroke="transparent" strokeWidth="18" />
                  <line
                    x1={x}
                    y1={y1}
                    x2={x}
                    y2={y1 + cell}
                    stroke={active ? '#2563eb' : '#cbd5e1'}
                    strokeWidth={active ? 5 : 1.5}
                    strokeDasharray={active ? undefined : '3 4'}
                    strokeLinecap="round"
                  />
                </g>
              );
            })
          )}

          {/* Dot vertices */}
          {Array.from({ length: puzzle.rows + 1 }).map((_, r) =>
            Array.from({ length: puzzle.cols + 1 }).map((__, c) => (
              <circle key={`d-${r}-${c}`} cx={pad + c * cell} cy={pad + r * cell} r="4.2" fill="#0f172a" />
            ))
          )}
        </svg>
      </div>
    </div>
  );
}

// ============================================================================
// TOOL 19: HASHI (BRIDGES) GENERATOR + CONNECTIVITY & UNIQUENESS SOLVER
// ============================================================================

function renderHashiCanvas(hashi: GeneratedHashi, showSolution: boolean): HTMLCanvasElement {
  const { canvas, ctx } = createPrintCanvas(1200, 1400);
  const topY = drawPrintHeader(
    ctx,
    1200,
    `Hashi Bridges (${hashi.size}×${hashi.size})`,
    showSolution ? 'Answer Key — Connected Islands' : 'Connect islands with 1 or 2 bridges (no crossing bridges)'
  );
  const cell = Math.floor(860 / hashi.size);
  const ox = Math.round((1200 - cell * hashi.size) / 2);
  const oy = topY + 45;
  const byId = new Map(hashi.islands.map((i) => [i.id, i]));

  // Subtle grid lines
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  for (let i = 0; i < hashi.size; i++) {
    ctx.beginPath();
    ctx.moveTo(ox + i * cell + cell / 2, oy + cell / 2);
    ctx.lineTo(ox + i * cell + cell / 2, oy + (hashi.size - 1) * cell + cell / 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(ox + cell / 2, oy + i * cell + cell / 2);
    ctx.lineTo(ox + (hashi.size - 1) * cell + cell / 2, oy + i * cell + cell / 2);
    ctx.stroke();
  }

  if (showSolution) {
    ctx.strokeStyle = '#2563eb';
    ctx.lineWidth = 4;
    for (const br of hashi.solutionBridges) {
      const a = byId.get(br.aId)!;
      const b = byId.get(br.bId)!;
      const ax = ox + a.c * cell + cell / 2;
      const ay = oy + a.r * cell + cell / 2;
      const bx = ox + b.c * cell + cell / 2;
      const by = oy + b.r * cell + cell / 2;
      if (br.count === 1) {
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
      } else {
        const off = 5;
        ctx.beginPath();
        if (br.orientation === 'H') {
          ctx.moveTo(ax, ay - off);
          ctx.lineTo(bx, by - off);
          ctx.moveTo(ax, ay + off);
          ctx.lineTo(bx, by + off);
        } else {
          ctx.moveTo(ax - off, ay);
          ctx.lineTo(bx - off, by);
          ctx.moveTo(ax + off, ay);
          ctx.lineTo(bx + off, by);
        }
        ctx.stroke();
      }
    }
  }

  for (const isl of hashi.islands) {
    const cx = ox + isl.c * cell + cell / 2;
    const cy = oy + isl.r * cell + cell / 2;
    const r = Math.max(20, Math.round(cell * 0.34));
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.font = `bold ${Math.round(r * 0.95)}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(isl.requiredBridges), cx, cy);
  }

  return canvas;
}

export function HashiGeneratorTool() {
  const [size, setSize] = useState<6 | 7 | 8>(7);
  const [difficulty, setDifficulty] = useState<LogicDifficulty>('medium');
  const [showSolution, setShowSolution] = useState(false);
  const [puzzle, setPuzzle] = useState<GeneratedHashi>(() => generateHashi(7, 'medium'));
  const [userBridges, setUserBridges] = useState<HashiBridge[]>([]);
  const [selectedIslandId, setSelectedIslandId] = useState<number | null>(null);

  const regen = useCallback(() => {
    setPuzzle(generateHashi(size, difficulty));
    setUserBridges([]);
    setSelectedIslandId(null);
    setShowSolution(false);
  }, [size, difficulty]);

  useEffect(() => {
    regen();
  }, [regen]);

  const byId = useMemo(() => new Map(puzzle.islands.map((i) => [i.id, i])), [puzzle]);

  const degreeMap = useMemo(() => {
    const m = new Map<number, number>();
    const active = showSolution ? puzzle.solutionBridges : userBridges;
    active.forEach((b) => {
      m.set(b.aId, (m.get(b.aId) || 0) + b.count);
      m.set(b.bId, (m.get(b.bId) || 0) + b.count);
    });
    return m;
  }, [puzzle, showSolution, userBridges]);

  const isSolved = useMemo(
    () => validateHashiGraph(puzzle.islands, userBridges),
    [puzzle.islands, userBridges]
  );

  const handleIslandClick = (id: number) => {
    if (showSolution) return;
    if (selectedIslandId === null) {
      setSelectedIslandId(id);
      return;
    }
    if (selectedIslandId === id) {
      setSelectedIslandId(null);
      return;
    }
    const a = byId.get(selectedIslandId);
    const b = byId.get(id);
    setSelectedIslandId(null);
    if (!a || !b || (a.r !== b.r && a.c !== b.c)) return;

    // Ensure no intermediate island blocks them
    const blocked = puzzle.islands.some((mid) => {
      if (mid.id === a.id || mid.id === b.id) return false;
      if (a.r === b.r && mid.r === a.r) {
        return mid.c > Math.min(a.c, b.c) && mid.c < Math.max(a.c, b.c);
      }
      if (a.c === b.c && mid.c === a.c) {
        return mid.r > Math.min(a.r, b.r) && mid.r < Math.max(a.r, b.r);
      }
      return false;
    });
    if (blocked) return;

    const minId = Math.min(a.id, b.id);
    const maxId = Math.max(a.id, b.id);
    setUserBridges((prev) => {
      const idx = prev.findIndex((br) => Math.min(br.aId, br.bId) === minId && Math.max(br.aId, br.bId) === maxId);
      if (idx === -1) {
        return [...prev, { aId: minId, bId: maxId, count: 1, orientation: a.r === b.r ? 'H' : 'V' }];
      }
      if (prev[idx].count === 1) {
        return prev.map((br, i) => (i === idx ? { ...br, count: 2 } : br));
      }
      return prev.filter((_, i) => i !== idx);
    });
  };

  const cell = 64;
  const pad = 26;
  const svgSize = puzzle.size * cell + pad * 2;
  const displayedBridges = showSolution ? puzzle.solutionBridges : userBridges;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <label htmlFor="hs-size" className="block text-xs font-medium text-slate-600 dark:text-slate-400">Grid Size</label>
          <select id="hs-size" value={size} onChange={(e) => setSize(Number(e.target.value) as 6 | 7 | 8)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100">
            <option value={6}>6 × 6</option>
            <option value={7}>7 × 7</option>
            <option value={8}>8 × 8</option>
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="hs-diff" className="block text-xs font-medium text-slate-600 dark:text-slate-400">Difficulty</label>
          <select id="hs-diff" value={difficulty} onChange={(e) => setDifficulty(e.target.value as LogicDifficulty)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100">
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </div>
        <button type="button" onClick={regen} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer">
          <RefreshCw className="w-4 h-4" /> New Hashi
        </button>
        <button type="button" onClick={() => setShowSolution((s) => !s)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer">
          {showSolution ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          {showSolution ? 'Hide Key' : 'Answer Key'}
        </button>
        <button type="button" onClick={() => setUserBridges([])} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
          <RotateCcw className="w-3.5 h-3.5" /> Reset
        </button>
        <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 ml-auto">
          {puzzle.uniqueSolution ? '● Connected & Unique Verified' : '● Connected Graph Verified'}
        </span>
      </div>

      <PuzzleStudioActionBar
        sourceTool="Hashi Puzzle Generator"
        puzzleTitle={`Hashi Bridges (${puzzle.size}×${puzzle.size})`}
        fileSlug={`hashi-${puzzle.size}x${puzzle.size}`}
        buildPuzzleCanvas={() => renderHashiCanvas(puzzle, false)}
        buildAnswerCanvas={() => renderHashiCanvas(puzzle, true)}
      />

      {isSolved && !showSolution && (
        <div className="p-3 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 text-sm font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> Bridges Complete! All islands are connected with exact bridge counts.
        </div>
      )}

      <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white flex flex-col items-center">
        <p className="text-xs text-slate-500 mb-3">Click two aligned islands in sequence to cycle 1 bridge → 2 bridges → remove.</p>
        <svg viewBox={`0 0 ${svgSize} ${svgSize}`} className="w-full max-w-[490px] h-auto select-none">
          {Array.from({ length: puzzle.size }).map((_, i) => (
            <g key={`grid-${i}`} stroke="#e2e8f0" strokeWidth="1">
              <line x1={pad + cell / 2} y1={pad + i * cell + cell / 2} x2={pad + (puzzle.size - 1) * cell + cell / 2} y2={pad + i * cell + cell / 2} />
              <line x1={pad + i * cell + cell / 2} y1={pad + cell / 2} x2={pad + i * cell + cell / 2} y2={pad + (puzzle.size - 1) * cell + cell / 2} />
            </g>
          ))}

          {displayedBridges.map((br, idx) => {
            const a = byId.get(br.aId);
            const b = byId.get(br.bId);
            if (!a || !b) return null;
            const ax = pad + a.c * cell + cell / 2;
            const ay = pad + a.r * cell + cell / 2;
            const bx = pad + b.c * cell + cell / 2;
            const by = pad + b.r * cell + cell / 2;
            if (br.count === 1) {
              return <line key={idx} x1={ax} y1={ay} x2={bx} y2={by} stroke="#2563eb" strokeWidth="4" />;
            }
            const off = 4.5;
            return br.orientation === 'H' ? (
              <g key={idx} stroke="#2563eb" strokeWidth="3.2">
                <line x1={ax} y1={ay - off} x2={bx} y2={by - off} />
                <line x1={ax} y1={ay + off} x2={bx} y2={by + off} />
              </g>
            ) : (
              <g key={idx} stroke="#2563eb" strokeWidth="3.2">
                <line x1={ax - off} y1={ay} x2={bx - off} y2={by} />
                <line x1={ax + off} y1={ay} x2={bx + off} y2={by} />
              </g>
            );
          })}

          {puzzle.islands.map((isl) => {
            const cx = pad + isl.c * cell + cell / 2;
            const cy = pad + isl.r * cell + cell / 2;
            const cur = degreeMap.get(isl.id) || 0;
            const satisfied = cur === isl.requiredBridges;
            const over = cur > isl.requiredBridges;
            const isSel = selectedIslandId === isl.id;
            return (
              <g key={isl.id} className="cursor-pointer" onClick={() => handleIslandClick(isl.id)}>
                <circle
                  cx={cx}
                  cy={cy}
                  r="20"
                  fill={isSel ? '#dbeafe' : satisfied ? '#ecfdf5' : '#ffffff'}
                  stroke={isSel ? '#2563eb' : over ? '#dc2626' : satisfied ? '#059669' : '#0f172a'}
                  strokeWidth={isSel ? 3.5 : 2.5}
                />
                <text
                  x={cx}
                  y={cy + 6}
                  textAnchor="middle"
                  fontSize="18"
                  fontWeight="800"
                  fontFamily="monospace"
                  fill={over ? '#dc2626' : satisfied ? '#047857' : '#0f172a'}
                >
                  {isl.requiredBridges}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
