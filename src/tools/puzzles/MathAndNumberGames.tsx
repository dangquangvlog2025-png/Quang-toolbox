import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Eye,
  EyeOff,
  RefreshCw,
  RotateCcw,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  canMove2048,
  generateMathPuzzles,
  generateNumberSequencePuzzles,
  init2048Board,
  move2048,
  type Direction2048,
  type GameDifficulty,
  type GeneratedMathPuzzle,
  type GeneratedSequencePuzzle,
  type MathPuzzleMode,
  type SequencePatternType,
} from '../../utils/puzzleMathGameEngines';
import { createPrintCanvas, drawPrintHeader } from '../../utils/puzzleExportHelpers';
import { PuzzleStudioActionBar } from '../../components/puzzles/PuzzleStudioControls';
import { playPuzzleTone } from '../../utils/puzzleSoundFx';

// ============================================================================
// TOOL 20: MATH PUZZLE GENERATOR
// ============================================================================

function renderMathWorksheetCanvas(
  items: GeneratedMathPuzzle[],
  showAnswers: boolean,
  modeLabel: string
): HTMLCanvasElement {
  const height = Math.max(1450, 260 + items.length * 105);
  const { canvas, ctx } = createPrintCanvas(1200, height);
  const topY = drawPrintHeader(
    ctx,
    1200,
    `Math Challenge (${modeLabel})`,
    showAnswers ? 'Answer Key & Step Explanations' : 'Solve each problem and show your work'
  );

  items.forEach((it, idx) => {
    const y = topY + 28 + idx * 102;
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${it.id}.  ${it.prompt.slice(0, 74)}`, 72, y);
    if (it.prompt.length > 74) {
      ctx.font = '18px sans-serif';
      ctx.fillText(it.prompt.slice(74), 104, y + 24);
    }

    if (showAnswers) {
      ctx.fillStyle = '#1d4ed8';
      ctx.font = 'bold 20px monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`Answer: ${it.answer}`, 1128, y);

      ctx.fillStyle = '#475569';
      ctx.font = '15px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`Explanation: ${it.explanation}`.slice(0, 92), 104, y + 48);
    } else {
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(940, y + 4);
      ctx.lineTo(1128, y + 4);
      ctx.stroke();
    }

    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(72, y + 66);
    ctx.lineTo(1128, y + 66);
    ctx.stroke();
  });

  return canvas;
}

export function MathPuzzleGeneratorTool() {
  const [mode, setMode] = useState<MathPuzzleMode>('arithmetic');
  const [difficulty, setDifficulty] = useState<GameDifficulty>('medium');
  const [count, setCount] = useState(8);
  const [showAnswers, setShowAnswers] = useState(false);
  const [items, setItems] = useState(() => generateMathPuzzles('arithmetic', 'medium', 8));
  const [answers, setAnswers] = useState<Record<number, string>>({});

  const regen = useCallback(() => {
    setItems(generateMathPuzzles(mode, difficulty, count));
    setAnswers({});
    setShowAnswers(false);
  }, [mode, difficulty, count]);

  useEffect(() => {
    regen();
  }, [regen]);

  const correctCount = useMemo(
    () => items.filter((it) => String(answers[it.id] || '').trim() === String(it.answer)).length,
    [items, answers]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <label htmlFor="mp-mode" className="block text-xs font-medium text-slate-600 dark:text-slate-400">Puzzle Style</label>
          <select id="mp-mode" value={mode} onChange={(e) => setMode(e.target.value as MathPuzzleMode)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100">
            <option value="arithmetic">Arithmetic Drill</option>
            <option value="equations">Algebraic Equations</option>
            <option value="missing-number">Missing Number</option>
            <option value="riddles">Number Riddles</option>
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="mp-diff" className="block text-xs font-medium text-slate-600 dark:text-slate-400">Difficulty</label>
          <select id="mp-diff" value={difficulty} onChange={(e) => setDifficulty(e.target.value as GameDifficulty)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100">
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </div>
        <div className="space-y-1 w-24">
          <label htmlFor="mp-cnt" className="block text-xs font-medium text-slate-600 dark:text-slate-400">Problems</label>
          <input id="mp-cnt" type="number" min={4} max={14} value={count} onChange={(e) => setCount(Math.max(4, Math.min(14, Number(e.target.value) || 8)))} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm text-slate-900 dark:text-slate-100" />
        </div>
        <button type="button" onClick={regen} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer">
          <RefreshCw className="w-4 h-4" /> New Set
        </button>
        <button type="button" onClick={() => setShowAnswers((s) => !s)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer">
          {showAnswers ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          {showAnswers ? 'Hide Answers' : 'Answer Key'}
        </button>
        <span className="text-xs font-mono text-slate-600 dark:text-slate-300 ml-auto tabular-nums">
          Score: <strong>{correctCount}/{items.length}</strong>
        </span>
      </div>

      <PuzzleStudioActionBar
        sourceTool="Math Puzzle Generator"
        puzzleTitle={`Math Puzzles (${mode} · ${items.length} items)`}
        fileSlug={`math-puzzles-${mode}`}
        buildPuzzleCanvas={() => renderMathWorksheetCanvas(items, false, mode)}
        buildAnswerCanvas={() => renderMathWorksheetCanvas(items, true, mode)}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {items.map((it) => {
          const userVal = answers[it.id] || '';
          const ok = userVal.trim() !== '' && userVal.trim() === String(it.answer);
          return (
            <div key={it.id} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2.5">
              <div className="flex items-start justify-between gap-3">
                <div className="text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                  <span className="font-mono text-slate-400 mr-2">{it.id}.</span>
                  {it.prompt}
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Ans"
                  aria-label={`Answer for problem ${it.id}`}
                  value={showAnswers ? String(it.answer) : userVal}
                  readOnly={showAnswers}
                  onChange={(e) => setAnswers((p) => ({ ...p, [it.id]: e.target.value }))}
                  className={`w-20 px-2.5 py-1.5 rounded-lg border font-mono text-sm font-bold text-center shrink-0 focus:outline-none ${
                    showAnswers
                      ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-300 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                      : ok
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-400 text-emerald-700 dark:text-emerald-300'
                      : 'bg-slate-50 dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white'
                  }`}
                />
              </div>
              {showAnswers && (
                <p className="text-xs text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800 pt-2">
                  {it.explanation}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================================
// TOOL 21: NUMBER SEQUENCE PUZZLE
// ============================================================================

function renderSequenceCanvas(items: GeneratedSequencePuzzle[], showAnswers: boolean): HTMLCanvasElement {
  const height = Math.max(1400, 260 + items.length * 140);
  const { canvas, ctx } = createPrintCanvas(1200, height);
  const topY = drawPrintHeader(
    ctx,
    1200,
    'Number Sequence Patterns',
    showAnswers ? 'Answer Key & Pattern Explanations' : 'Find the missing number in each sequence'
  );

  items.forEach((it, idx) => {
    const y = topY + 32 + idx * 140;
    ctx.fillStyle = '#475569';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`#${it.id} (${it.patternType.toUpperCase()})`, 76, y);

    it.terms.forEach((t, ti) => {
      const bx = 76 + ti * 172;
      const by = y + 14;
      ctx.fillStyle = t === null ? '#eff6ff' : '#ffffff';
      ctx.fillRect(bx, by, 140, 56);
      ctx.strokeStyle = t === null ? '#2563eb' : '#334155';
      ctx.lineWidth = t === null ? 2.5 : 1.5;
      ctx.strokeRect(bx, by, 140, 56);

      ctx.fillStyle = t === null && showAnswers ? '#1d4ed8' : '#0f172a';
      ctx.font = 'bold 24px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(t === null ? (showAnswers ? String(it.answer) : '?') : String(t), bx + 70, by + 28);
    });

    if (showAnswers) {
      ctx.fillStyle = '#475569';
      ctx.font = '15px sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(it.explanation, 76, y + 96);
    }
  });

  return canvas;
}

export function NumberSequencePuzzleTool() {
  const [patternType, setPatternType] = useState<SequencePatternType>('mixed');
  const [difficulty, setDifficulty] = useState<GameDifficulty>('medium');
  const [showAnswers, setShowAnswers] = useState(false);
  const [items, setItems] = useState(() => generateNumberSequencePuzzles('mixed', 'medium', 6));
  const [guesses, setGuesses] = useState<Record<number, string>>({});

  const regen = useCallback(() => {
    setItems(generateNumberSequencePuzzles(patternType, difficulty, 6));
    setGuesses({});
    setShowAnswers(false);
  }, [patternType, difficulty]);

  useEffect(() => {
    regen();
  }, [regen]);

  const solvedCount = useMemo(
    () => items.filter((it) => Number(guesses[it.id]) === it.answer).length,
    [items, guesses]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <label htmlFor="ns-type" className="block text-xs font-medium text-slate-600 dark:text-slate-400">Pattern Rule</label>
          <select id="ns-type" value={patternType} onChange={(e) => setPatternType(e.target.value as SequencePatternType)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100">
            <option value="mixed">Mixed Patterns</option>
            <option value="arithmetic">Arithmetic</option>
            <option value="geometric">Geometric</option>
            <option value="fibonacci">Fibonacci-Style</option>
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="ns-diff" className="block text-xs font-medium text-slate-600 dark:text-slate-400">Difficulty</label>
          <select id="ns-diff" value={difficulty} onChange={(e) => setDifficulty(e.target.value as GameDifficulty)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100">
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </div>
        <button type="button" onClick={regen} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer">
          <RefreshCw className="w-4 h-4" /> New Sequences
        </button>
        <button type="button" onClick={() => setShowAnswers((s) => !s)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer">
          {showAnswers ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          {showAnswers ? 'Hide Explanations' : 'Show Answers'}
        </button>
        <span className="text-xs font-mono text-slate-600 dark:text-slate-300 ml-auto tabular-nums">
          Solved: <strong>{solvedCount}/{items.length}</strong>
        </span>
      </div>

      <PuzzleStudioActionBar
        sourceTool="Number Sequence Puzzle"
        puzzleTitle={`Number Sequences (${patternType})`}
        fileSlug={`number-sequence-${patternType}`}
        buildPuzzleCanvas={() => renderSequenceCanvas(items, false)}
        buildAnswerCanvas={() => renderSequenceCanvas(items, true)}
      />

      <div className="space-y-3.5">
        {items.map((it) => {
          const val = guesses[it.id] || '';
          const isMatch = val.trim() !== '' && Number(val) === it.answer;
          return (
            <div key={it.id} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Sequence #{it.id} · {it.patternType}
                </span>
                {isMatch && !showAnswers && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Correct
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {it.terms.map((t, ti) =>
                  t === null ? (
                    <input
                      key={ti}
                      type="text"
                      inputMode="numeric"
                      placeholder="?"
                      aria-label={`Missing number for sequence ${it.id}`}
                      value={showAnswers ? String(it.answer) : val}
                      readOnly={showAnswers}
                      onChange={(e) => setGuesses((p) => ({ ...p, [it.id]: e.target.value }))}
                      className={`w-20 h-12 rounded-lg border-2 text-center font-mono text-lg font-bold focus:outline-none ${
                        showAnswers
                          ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                          : isMatch
                          ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                          : 'border-blue-400 bg-white dark:bg-slate-950 text-slate-900 dark:text-white'
                      }`}
                    />
                  ) : (
                    <span
                      key={ti}
                      className="min-w-[3.5rem] h-12 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 flex items-center justify-center font-mono text-lg font-bold text-slate-900 dark:text-white tabular-nums"
                    >
                      {t}
                    </span>
                  )
                )}
              </div>

              {showAnswers && (
                <p className="text-xs text-slate-600 dark:text-slate-300 border-t border-slate-100 dark:border-slate-800 pt-2">
                  {it.explanation}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================================
// TOOL 22: 2048 GAME (Keyboard + Mobile Swipe + Best Score + Undo)
// ============================================================================

const TILE_STYLES: Record<number, string> = {
  0: 'bg-slate-200/70 dark:bg-slate-800/80 text-transparent',
  2: 'bg-slate-50 dark:bg-slate-700 text-slate-900 dark:text-white',
  4: 'bg-amber-50 dark:bg-amber-950/70 text-slate-900 dark:text-amber-100',
  8: 'bg-orange-300 text-slate-950',
  16: 'bg-orange-400 text-white',
  32: 'bg-rose-400 text-white',
  64: 'bg-rose-600 text-white',
  128: 'bg-amber-300 text-slate-950',
  256: 'bg-amber-400 text-slate-950',
  512: 'bg-amber-500 text-white',
  1024: 'bg-emerald-500 text-white',
  2048: 'bg-blue-600 text-white',
};

const BEST_SCORE_KEY = 'quang_2048_best_score_v1';

export function Game2048Tool() {
  const [board, setBoard] = useState<number[][]>(() => init2048Board());
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState<number>(() => {
    try {
      return Number(window.localStorage.getItem(BEST_SCORE_KEY) || '0') || 0;
    } catch {
      return 0;
    }
  });
  const [history, setHistory] = useState<Array<{ board: number[][]; score: number }>>([]);
  const [soundOn, setSoundOn] = useState(true);
  const [keepPlayingAfter2048, setKeepPlayingAfter2048] = useState(false);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  const has2048 = useMemo(() => board.some((row) => row.some((v) => v >= 2048)), [board]);
  const gameOver = useMemo(() => !canMove2048(board), [board]);

  const applyMove = useCallback(
    (dir: Direction2048) => {
      if (gameOver) return;
      const res = move2048(board, dir);
      if (!res.moved) return;
      setHistory((prev) => [...prev.slice(-14), { board, score }]);
      const nextScore = score + res.gained;
      setBoard(res.board);
      setScore(nextScore);
      if (nextScore > bestScore) {
        setBestScore(nextScore);
        try {
          window.localStorage.setItem(BEST_SCORE_KEY, String(nextScore));
        } catch {
          // ignore storage lock
        }
      }
      playPuzzleTone(res.gained > 0 ? 'match' : 'move', soundOn);
    },
    [bestScore, board, gameOver, score, soundOn]
  );

  const handleUndo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setBoard(prev.board);
    setScore(prev.score);
  };

  const resetGame = () => {
    setBoard(init2048Board());
    setScore(0);
    setHistory([]);
    setKeepPlayingAfter2048(false);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (document.activeElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
      const keyMap: Record<string, Direction2048> = {
        ArrowUp: 'up',
        ArrowDown: 'down',
        ArrowLeft: 'left',
        ArrowRight: 'right',
        w: 'up',
        W: 'up',
        s: 'down',
        S: 'down',
        a: 'left',
        A: 'left',
        d: 'right',
        D: 'right',
      };
      const dir = keyMap[e.key];
      if (dir) {
        e.preventDefault();
        applyMove(dir);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [applyMove]);

  return (
    <div className="max-w-lg mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-center min-w-[84px]">
            <div className="text-[10px] uppercase tracking-wider text-slate-300">Score</div>
            <div className="font-mono text-lg font-extrabold tabular-nums">{score}</div>
          </div>
          <div className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-center min-w-[84px]">
            <div className="text-[10px] uppercase tracking-wider text-slate-500">Best</div>
            <div className="font-mono text-lg font-extrabold text-slate-900 dark:text-white tabular-nums">{bestScore}</div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleUndo}
            disabled={history.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" /> Undo
          </button>
          <button
            type="button"
            onClick={resetGame}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> New Game
          </button>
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

      {has2048 && !keepPlayingAfter2048 && (
        <div className="p-3.5 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 flex items-center justify-between gap-3">
          <span className="text-sm font-bold text-emerald-800 dark:text-emerald-200">You reached 2048!</span>
          <button
            type="button"
            onClick={() => setKeepPlayingAfter2048(true)}
            className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
          >
            Keep Playing
          </button>
        </div>
      )}

      {gameOver && (
        <div className="p-3.5 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/60 flex items-center justify-between gap-3">
          <span className="text-sm font-bold text-rose-800 dark:text-rose-200">No moves left — Game Over!</span>
          <button
            type="button"
            onClick={resetGame}
            className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
          >
            Play Again
          </button>
        </div>
      )}

      <div
        className="p-3 rounded-2xl bg-slate-300 dark:bg-slate-900 border border-slate-300 dark:border-slate-800 touch-none select-none shadow-inner"
        onTouchStart={(e) => {
          const t = e.touches[0];
          touchStart.current = { x: t.clientX, y: t.clientY };
        }}
        onTouchEnd={(e) => {
          if (!touchStart.current) return;
          const t = e.changedTouches[0];
          const dx = t.clientX - touchStart.current.x;
          const dy = t.clientY - touchStart.current.y;
          touchStart.current = null;
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
          if (Math.abs(dx) > Math.abs(dy)) applyMove(dx > 0 ? 'right' : 'left');
          else applyMove(dy > 0 ? 'down' : 'up');
        }}
      >
        <div className="grid grid-cols-4 gap-2.5">
          {board.map((row, r) =>
            row.map((val, c) => (
              <div
                key={`${r}-${c}`}
                className={`aspect-square rounded-xl flex items-center justify-center font-mono font-extrabold tabular-nums transition-transform duration-150 ${
                  val >= 1024 ? 'text-2xl' : val >= 128 ? 'text-3xl' : 'text-3xl sm:text-4xl'
                } ${TILE_STYLES[val] || 'bg-indigo-600 text-white'}`}
              >
                {val > 0 ? val : ''}
              </div>
            ))
          )}
        </div>
      </div>

      <div className="flex flex-col items-center gap-1.5 pt-1">
        <button
          type="button"
          aria-label="Slide Up"
          onClick={() => applyMove('up')}
          className="w-11 h-11 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
        >
          <ArrowUp className="w-4 h-4" />
        </button>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Slide Left"
            onClick={() => applyMove('left')}
            className="w-11 h-11 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Slide Down"
            onClick={() => applyMove('down')}
            className="w-11 h-11 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <ArrowDown className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Slide Right"
            onClick={() => applyMove('right')}
            className="w-11 h-11 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">Use arrow keys, WASD, swipe gestures, or tap controls.</p>
      </div>
    </div>
  );
}
