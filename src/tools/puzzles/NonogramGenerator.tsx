import { useState, useCallback, useEffect } from 'react';
import { Download, Eye, EyeOff, RefreshCw, Send } from 'lucide-react';
import { jsPDF } from 'jspdf';
import { cryptoRandomInt } from '../../utils/browser';
import { addStudioAsset } from '../../utils/kdpStudioStore';

function computeClues(line: boolean[]): number[] {
  const runs: number[] = [];
  let run = 0;
  for (const cell of line) {
    if (cell) run++;
    else if (run > 0) {
      runs.push(run);
      run = 0;
    }
  }
  if (run > 0) runs.push(run);
  return runs.length ? runs : [0];
}

function generateNonogram(size: number, densityPct: number) {
  const grid = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => cryptoRandomInt(100) < densityPct)
  );
  // Guarantee at least one filled cell
  if (grid.every((row) => row.every((c) => !c))) {
    grid[Math.floor(size / 2)][Math.floor(size / 2)] = true;
  }
  const rowClues = grid.map((r) => computeClues(r));
  const colClues = Array.from({ length: size }, (_, c) =>
    computeClues(grid.map((r) => r[c]))
  );
  return { grid, rowClues, colClues };
}

export default function NonogramGenerator() {
  const [size, setSize] = useState(8);
  const [density, setDensity] = useState(55);
  const [showSolution, setShowSolution] = useState(false);
  const [queuedMsg, setQueuedMsg] = useState(false);
  const [puzzle, setPuzzle] = useState(() => generateNonogram(8, 55));

  const regen = useCallback(() => {
    setPuzzle(generateNonogram(size, density));
    setShowSolution(false);
  }, [size, density]);

  useEffect(() => {
    regen();
  }, [regen]);

  const exportPdf = () => {
    const pdf = new jsPDF({ unit: 'pt', format: 'letter' });
    const renderPage = (withSol: boolean, label: string) => {
      pdf.setFontSize(18);
      pdf.text(label, 306, 60, { align: 'center' });
      const cell = Math.min(34, Math.floor(380 / size));
      const startX = 160;
      const startY = 160;

      pdf.setFontSize(10);
      // Column clues
      puzzle.colClues.forEach((clues, c) => {
        [...clues].reverse().forEach((n, idx) => {
          pdf.text(String(n), startX + c * cell + cell / 2, startY - 10 - idx * 13, { align: 'center' });
        });
      });
      // Row clues
      puzzle.rowClues.forEach((clues, r) => {
        pdf.text(clues.join(' '), startX - 10, startY + r * cell + cell / 2 + 4, { align: 'right' });
      });

      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          const x = startX + c * cell;
          const y = startY + r * cell;
          if (withSol && puzzle.grid[r][c]) {
            pdf.setFillColor(15, 23, 42);
            pdf.rect(x, y, cell, cell, 'FD');
          } else {
            pdf.rect(x, y, cell, cell);
          }
        }
      }
    };

    renderPage(false, `Nonogram Puzzle (${size}×${size})`);
    pdf.addPage();
    renderPage(true, `Nonogram Solution (${size}×${size})`);
    pdf.save(`nonogram-${size}x${size}.pdf`);
  };

  const renderCanvasForKdp = (withSol: boolean): HTMLCanvasElement => {
    const canvas = document.createElement('canvas');
    canvas.width = 1100;
    canvas.height = 1350;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(withSol ? `Nonogram Solution (${size}×${size})` : `Nonogram Puzzle (${size}×${size})`, 550, 90);

    const cell = Math.floor(680 / size);
    const ox = 270;
    const oy = 290;
    ctx.font = 'bold 18px monospace';
    puzzle.colClues.forEach((clues, c) => {
      [...clues].reverse().forEach((n, idx) => {
        ctx.fillText(String(n), ox + c * cell + cell / 2, oy - 16 - idx * 22);
      });
    });
    ctx.textAlign = 'right';
    puzzle.rowClues.forEach((clues, r) => {
      ctx.fillText(clues.join(' '), ox - 16, oy + r * cell + cell / 2 + 6);
    });
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const x = ox + c * cell;
        const y = oy + r * cell;
        if (withSol && puzzle.grid[r][c]) {
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(x, y, cell, cell);
        }
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, cell, cell);
      }
    }
    return canvas;
  };

  const queueForKdp = () => {
    addStudioAsset({
      sourceTool: 'Nonogram Generator',
      title: `Nonogram (${size}×${size})`,
      kind: 'activity',
      dataUrl: renderCanvasForKdp(false).toDataURL('image/png'),
      answerDataUrl: renderCanvasForKdp(true).toDataURL('image/png'),
    });
    setQueuedMsg(true);
    setTimeout(() => setQueuedMsg(false), 3000);
  };

  const maxColClues = Math.max(...puzzle.colClues.map((c) => c.length));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <label htmlFor="ng-size" className="block text-xs font-medium text-slate-600 dark:text-slate-400">Grid Size</label>
          <select id="ng-size" value={size} onChange={(e) => setSize(Number(e.target.value))} className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm">
            {[5, 8, 10, 12].map((n) => (
              <option key={n} value={n}>{n} × {n}</option>
            ))}
          </select>
        </div>

        <div className="space-y-1 w-40">
          <div className="flex justify-between text-xs text-slate-600 dark:text-slate-400">
            <label htmlFor="ng-dens">Fill Density</label>
            <span className="font-mono tabular-nums">{density}%</span>
          </div>
          <input id="ng-dens" type="range" min={35} max={75} value={density} onChange={(e) => setDensity(Number(e.target.value))} className="w-full accent-slate-900 dark:accent-blue-500" />
        </div>

        <button type="button" onClick={regen} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium hover:bg-slate-800 dark:hover:bg-blue-500 cursor-pointer">
          <RefreshCw className="w-4 h-4" /> Generate
        </button>

        <button type="button" onClick={() => setShowSolution((s) => !s)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
          {showSolution ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          {showSolution ? 'Hide Solution' : 'Show Solution'}
        </button>

        <button type="button" onClick={exportPdf} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
          <Download className="w-4 h-4" /> Export PDF
        </button>

        <button type="button" onClick={queueForKdp} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-xs font-semibold cursor-pointer">
          <Send className="w-3.5 h-3.5" /> {queuedMsg ? 'Queued to KDP!' : 'Send to KDP Interior'}
        </button>
      </div>

      <div className="overflow-x-auto pb-2">
        <table className="mx-auto border-collapse font-mono text-xs tabular-nums">
          <thead>
            <tr>
              <th />
              {puzzle.colClues.map((clues, c) => (
                <th
                  key={c}
                  className="align-bottom px-1 pb-2 text-slate-600 dark:text-slate-400 font-semibold"
                  style={{ height: `${Math.max(40, maxColClues * 16)}px` }}
                >
                  <div className="flex flex-col items-center leading-tight">
                    {clues.map((n, i) => (
                      <span key={i}>{n}</span>
                    ))}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {puzzle.grid.map((row, r) => (
              <tr key={r}>
                <th className="pr-3 text-right text-slate-600 dark:text-slate-400 font-semibold whitespace-nowrap">
                  {puzzle.rowClues[r].join(' ')}
                </th>
                {row.map((filled, c) => (
                  <td
                    key={c}
                    className={`w-7 h-7 sm:w-8 sm:h-8 border border-slate-400 dark:border-slate-600 ${
                      showSolution && filled
                        ? 'bg-slate-900 dark:bg-blue-500'
                        : 'bg-white dark:bg-slate-950'
                    }`}
                  />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
