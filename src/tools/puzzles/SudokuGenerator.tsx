import { useState, useCallback, useEffect } from 'react';
import { Download, Eye, EyeOff, Printer, RefreshCw, Send } from 'lucide-react';
import { jsPDF } from 'jspdf';
import { cryptoRandomInt } from '../../utils/browser';
import { addStudioAsset } from '../../utils/kdpStudioStore';

type Difficulty = 'Easy' | 'Medium' | 'Hard' | 'Expert';

const REMOVALS: Record<Difficulty, number> = {
  Easy: 34,
  Medium: 44,
  Hard: 52,
  Expert: 57,
};

function shuffledDigits(): number[] {
  const arr = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = cryptoRandomInt(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function isValid(grid: number[][], row: number, col: number, num: number): boolean {
  for (let i = 0; i < 9; i++) {
    if (grid[row][i] === num || grid[i][col] === num) return false;
  }
  const br = Math.floor(row / 3) * 3;
  const bc = Math.floor(col / 3) * 3;
  for (let r = br; r < br + 3; r++) {
    for (let c = bc; c < bc + 3; c++) {
      if (grid[r][c] === num) return false;
    }
  }
  return true;
}

function solveFill(grid: number[][]): boolean {
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (grid[r][c] === 0) {
        for (const n of shuffledDigits()) {
          if (isValid(grid, r, c, n)) {
            grid[r][c] = n;
            if (solveFill(grid)) return true;
            grid[r][c] = 0;
          }
        }
        return false;
      }
    }
  }
  return true;
}

function generateSudoku(diff: Difficulty): { puzzle: number[][]; solution: number[][] } {
  const solution = Array.from({ length: 9 }, () => Array(9).fill(0));
  solveFill(solution);
  const puzzle = solution.map((row) => [...row]);

  const positions = Array.from({ length: 81 }, (_, i) => i);
  for (let i = positions.length - 1; i > 0; i--) {
    const j = cryptoRandomInt(i + 1);
    [positions[i], positions[j]] = [positions[j], positions[i]];
  }

  let removed = 0;
  for (const pos of positions) {
    if (removed >= REMOVALS[diff]) break;
    const r = Math.floor(pos / 9);
    const c = pos % 9;
    puzzle[r][c] = 0;
    removed++;
  }
  return { puzzle, solution };
}

function drawGridPdf(pdf: jsPDF, grid: number[][], title: string, offsetY: number) {
  pdf.setFontSize(18);
  pdf.text(title, 306, offsetY, { align: 'center' });
  const cell = 48;
  const startX = (612 - cell * 9) / 2;
  const startY = offsetY + 30;

  for (let r = 0; r <= 9; r++) {
    pdf.setLineWidth(r % 3 === 0 ? 2 : 0.6);
    pdf.line(startX, startY + r * cell, startX + cell * 9, startY + r * cell);
    pdf.line(startX + r * cell, startY, startX + r * cell, startY + cell * 9);
  }

  pdf.setFontSize(18);
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const val = grid[r][c];
      if (val !== 0) {
        pdf.text(String(val), startX + c * cell + cell / 2, startY + r * cell + cell / 2 + 6, {
          align: 'center',
        });
      }
    }
  }
}

function renderSudokuPrintCanvas(grid: number[][], title: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 1100;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 550, 90);
  const cell = 96;
  const ox = (1100 - cell * 9) / 2;
  const oy = 170;
  for (let i = 0; i <= 9; i++) {
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = i % 3 === 0 ? 4 : 1.5;
    ctx.beginPath();
    ctx.moveTo(ox, oy + i * cell);
    ctx.lineTo(ox + cell * 9, oy + i * cell);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(ox + i * cell, oy);
    ctx.lineTo(ox + i * cell, oy + cell * 9);
    ctx.stroke();
  }
  ctx.font = 'bold 42px monospace';
  ctx.textBaseline = 'middle';
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const v = grid[r][c];
      if (v !== 0) ctx.fillText(String(v), ox + c * cell + cell / 2, oy + r * cell + cell / 2);
    }
  }
  return canvas;
}

export default function SudokuGenerator() {
  const [difficulty, setDifficulty] = useState<Difficulty>('Medium');
  const [showSolution, setShowSolution] = useState(false);
  const [queuedMsg, setQueuedMsg] = useState(false);
  const [board, setBoard] = useState<{ puzzle: number[][]; solution: number[][] }>(() =>
    generateSudoku('Medium')
  );

  const regenerate = useCallback(() => {
    setBoard(generateSudoku(difficulty));
    setShowSolution(false);
  }, [difficulty]);

  useEffect(() => {
    regenerate();
  }, [regenerate]);

  const exportPdf = () => {
    const pdf = new jsPDF({ unit: 'pt', format: 'letter' });
    drawGridPdf(pdf, board.puzzle, `Sudoku (${difficulty})`, 80);
    pdf.addPage();
    drawGridPdf(pdf, board.solution, `Sudoku Solution (${difficulty})`, 80);
    pdf.save(`sudoku-${difficulty.toLowerCase()}.pdf`);
  };

  const queueForKdp = () => {
    addStudioAsset({
      sourceTool: 'Sudoku Generator',
      title: `Sudoku (${difficulty})`,
      kind: 'activity',
      dataUrl: renderSudokuPrintCanvas(board.puzzle, `Sudoku (${difficulty})`).toDataURL('image/png'),
      answerDataUrl: renderSudokuPrintCanvas(board.solution, `Sudoku Solution (${difficulty})`).toDataURL('image/png'),
    });
    setQueuedMsg(true);
    setTimeout(() => setQueuedMsg(false), 3000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2 no-print">
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
          {(['Easy', 'Medium', 'Hard', 'Expert'] as Difficulty[]).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDifficulty(d)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                difficulty === d
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {d}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={regenerate}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 dark:bg-blue-600 text-white hover:bg-slate-800 dark:hover:bg-blue-500 cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" /> New Puzzle
        </button>

        <button
          type="button"
          onClick={() => setShowSolution((s) => !s)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
        >
          {showSolution ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          {showSolution ? 'Hide Solution' : 'Show Solution'}
        </button>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
        >
          <Printer className="w-4 h-4" /> Print
        </button>

        <button
          type="button"
          onClick={exportPdf}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
        >
          <Download className="w-4 h-4" /> Export PDF
        </button>

        <button
          type="button"
          onClick={queueForKdp}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 hover:bg-blue-100 cursor-pointer"
        >
          <Send className="w-4 h-4" /> {queuedMsg ? 'Queued to KDP!' : 'Send to KDP Interior'}
        </button>
      </div>

      <div className="flex justify-center">
        <div className="grid grid-cols-9 w-full max-w-[468px] aspect-square border-2 border-slate-900 dark:border-slate-300 rounded-md overflow-hidden bg-white dark:bg-slate-950">
          {board.puzzle.map((row, r) =>
            row.map((cell, c) => {
              const val = showSolution ? board.solution[r][c] : cell;
              const isGiven = cell !== 0;
              const rightThick = c === 2 || c === 5;
              const bottomThick = r === 2 || r === 5;
              return (
                <div
                  key={`${r}-${c}`}
                  className={`flex items-center justify-center font-mono text-lg sm:text-xl tabular-nums border-slate-300 dark:border-slate-700 ${
                    c < 8 ? (rightThick ? 'border-r-2 border-r-slate-900 dark:border-r-slate-300' : 'border-r') : ''
                  } ${
                    r < 8 ? (bottomThick ? 'border-b-2 border-b-slate-900 dark:border-b-slate-300' : 'border-b') : ''
                  } ${
                    isGiven
                      ? 'font-bold text-slate-900 dark:text-white'
                      : showSolution
                      ? 'font-medium text-blue-600 dark:text-blue-400'
                      : 'text-transparent'
                  }`}
                >
                  {val !== 0 ? val : ''}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
