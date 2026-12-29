import { useCallback, useEffect, useMemo, useState } from 'react';
import { Crown, RotateCcw, Undo2, Users, Bot, Volume2, VolumeX } from 'lucide-react';
import {
  applyCheckersMove,
  bestC4Move,
  bestTttMove,
  C4_COLS,
  C4_ROWS,
  checkC4Winner,
  checkTttWinner,
  chooseCheckersAiMove,
  createEmptyC4Board,
  createInitialCheckersBoard,
  dropC4Piece,
  getLegalCheckersMoves,
  isKingPiece,
  pieceSide,
  type C4Cell,
  type CheckersMove,
  type CheckersPiece,
  type CheckersSide,
  type GameDifficulty,
  type TttMark,
} from '../../utils/puzzleMathGameEngines';
import { playPuzzleTone } from '../../utils/puzzleSoundFx';

// ============================================================================
// TOOL 25: TIC TAC TOE (2P + Minimax AI + Scoreboard)
// ============================================================================

export function TicTacToeGameTool() {
  const [mode, setMode] = useState<'cpu' | '2p'>('cpu');
  const [difficulty, setDifficulty] = useState<GameDifficulty>('hard');
  const [board, setBoard] = useState<TttMark[]>(Array(9).fill(null));
  const [turn, setTurn] = useState<'X' | 'O'>('X');
  const [score, setScore] = useState({ X: 0, O: 0, draws: 0 });
  const [soundOn, setSoundOn] = useState(true);

  const result = useMemo(() => checkTttWinner(board), [board]);

  const makeMove = useCallback(
    (idx: number) => {
      if (board[idx] !== null || result.winner !== null) return;
      const next = [...board];
      next[idx] = turn;
      const nextRes = checkTttWinner(next);
      setBoard(next);
      if (nextRes.winner === 'X' || nextRes.winner === 'O') {
        playPuzzleTone('win', soundOn);
        setScore((s) => ({ ...s, [nextRes.winner as 'X' | 'O']: s[nextRes.winner as 'X' | 'O'] + 1 }));
      } else if (nextRes.winner === 'draw') {
        playPuzzleTone('error', soundOn);
        setScore((s) => ({ ...s, draws: s.draws + 1 }));
      } else {
        playPuzzleTone('move', soundOn);
        setTurn(turn === 'X' ? 'O' : 'X');
      }
    },
    [board, result.winner, soundOn, turn]
  );

  useEffect(() => {
    if (mode === 'cpu' && turn === 'O' && result.winner === null) {
      const timer = setTimeout(() => {
        const aiIdx = bestTttMove(board, 'O', difficulty);
        if (aiIdx !== -1) makeMove(aiIdx);
      }, 320);
      return () => clearTimeout(timer);
    }
  }, [board, difficulty, makeMove, mode, result.winner, turn]);

  const resetBoard = () => {
    setBoard(Array(9).fill(null));
    setTurn('X');
  };

  return (
    <div className="max-w-md mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => {
              setMode('cpu');
              resetBoard();
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
              mode === 'cpu' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Bot className="w-3.5 h-3.5" /> Vs Computer
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('2p');
              resetBoard();
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
              mode === '2p' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Users className="w-3.5 h-3.5" /> 2 Players
          </button>
        </div>

        {mode === 'cpu' && (
          <select
            aria-label="AI Difficulty"
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as GameDifficulty)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-medium text-slate-900 dark:text-slate-100"
          >
            <option value="easy">Easy AI</option>
            <option value="medium">Medium AI</option>
            <option value="hard">Unbeatable AI</option>
          </select>
        )}

        <button
          type="button"
          onClick={() => setSoundOn((s) => !s)}
          aria-label="Toggle Sound"
          className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
        >
          {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
        </button>
      </div>

      <div className="grid grid-cols-3 gap-3 text-center">
        <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Player X</div>
          <div className="font-mono text-xl font-extrabold text-blue-600 dark:text-blue-400 tabular-nums">{score.X}</div>
        </div>
        <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Draws</div>
          <div className="font-mono text-xl font-extrabold text-slate-600 dark:text-slate-300 tabular-nums">{score.draws}</div>
        </div>
        <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">{mode === 'cpu' ? 'CPU (O)' : 'Player O'}</div>
          <div className="font-mono text-xl font-extrabold text-rose-600 dark:text-rose-400 tabular-nums">{score.O}</div>
        </div>
      </div>

      <div className="text-center text-sm font-semibold text-slate-700 dark:text-slate-200">
        {result.winner === 'draw'
          ? 'Round Draw!'
          : result.winner
          ? `${result.winner === 'O' && mode === 'cpu' ? 'Computer (O)' : `Player ${result.winner}`} Wins!`
          : `Turn: ${turn === 'O' && mode === 'cpu' ? 'Computer thinking...' : `Player ${turn}`}`}
      </div>

      <div className="grid grid-cols-3 gap-3 max-w-[340px] mx-auto">
        {board.map((cell, idx) => {
          const isWinCell = result.line.includes(idx);
          return (
            <button
              key={idx}
              type="button"
              disabled={cell !== null || result.winner !== null || (mode === 'cpu' && turn === 'O')}
              onClick={() => makeMove(idx)}
              aria-label={`Square ${idx + 1}`}
              className={`aspect-square rounded-2xl border-2 font-display text-5xl font-black flex items-center justify-center transition-all cursor-pointer ${
                isWinCell
                  ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 scale-[1.03]'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-blue-400'
              } ${cell === 'X' ? 'text-blue-600 dark:text-blue-400' : 'text-rose-600 dark:text-rose-400'}`}
            >
              {cell || ''}
            </button>
          );
        })}
      </div>

      <div className="flex justify-center gap-3">
        <button
          type="button"
          onClick={resetBoard}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" /> New Round
        </button>
        <button
          type="button"
          onClick={() => {
            resetBoard();
            setScore({ X: 0, O: 0, draws: 0 });
          }}
          className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer"
        >
          Reset Scores
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// TOOL 26: CONNECT FOUR (7x6 Grid + 2P / Alpha-Beta AI)
// ============================================================================

export function ConnectFourGameTool() {
  const [mode, setMode] = useState<'cpu' | '2p'>('cpu');
  const [difficulty, setDifficulty] = useState<GameDifficulty>('medium');
  const [board, setBoard] = useState<C4Cell[][]>(() => createEmptyC4Board());
  const [history, setHistory] = useState<Array<{ board: C4Cell[][]; turn: 1 | 2 }>>([]);
  const [turn, setTurn] = useState<1 | 2>(1);
  const [hoverCol, setHoverCol] = useState<number | null>(null);
  const [score, setScore] = useState({ p1: 0, p2: 0, draws: 0 });
  const [soundOn, setSoundOn] = useState(true);

  const status = useMemo(() => checkC4Winner(board), [board]);
  const winSet = useMemo(() => new Set(status.cells.map(([r, c]) => `${r},${c}`)), [status.cells]);

  const dropCol = useCallback(
    (col: number) => {
      if (status.winner !== null) return;
      const res = dropC4Piece(board, col, turn);
      if (!res) return;
      setHistory((h) => [...h, { board, turn }]);
      const nextStatus = checkC4Winner(res.nextBoard);
      setBoard(res.nextBoard);
      if (nextStatus.winner === 1 || nextStatus.winner === 2) {
        playPuzzleTone('win', soundOn);
        setScore((s) => ({
          ...s,
          p1: nextStatus.winner === 1 ? s.p1 + 1 : s.p1,
          p2: nextStatus.winner === 2 ? s.p2 + 1 : s.p2,
        }));
      } else if (nextStatus.winner === 'draw') {
        playPuzzleTone('error', soundOn);
        setScore((s) => ({ ...s, draws: s.draws + 1 }));
      } else {
        playPuzzleTone('move', soundOn);
        setTurn(turn === 1 ? 2 : 1);
      }
    },
    [board, soundOn, status.winner, turn]
  );

  useEffect(() => {
    if (mode === 'cpu' && turn === 2 && status.winner === null) {
      const timer = setTimeout(() => {
        const col = bestC4Move(board, 2, difficulty);
        if (col !== -1) dropCol(col);
      }, 360);
      return () => clearTimeout(timer);
    }
  }, [board, difficulty, dropCol, mode, status.winner, turn]);

  const resetBoard = () => {
    setBoard(createEmptyC4Board());
    setHistory([]);
    setTurn(1);
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const stepsBack = mode === 'cpu' && turn === 1 && history.length >= 2 ? 2 : 1;
    const target = history[history.length - stepsBack];
    if (!target) return;
    setHistory((h) => h.slice(0, h.length - stepsBack));
    setBoard(target.board);
    setTurn(target.turn);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => {
              setMode('cpu');
              resetBoard();
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
              mode === 'cpu' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Bot className="w-3.5 h-3.5" /> Vs Computer
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('2p');
              resetBoard();
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
              mode === '2p' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Users className="w-3.5 h-3.5" /> 2 Players
          </button>
        </div>

        {mode === 'cpu' && (
          <select
            aria-label="Connect Four AI Level"
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as GameDifficulty)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-medium text-slate-900 dark:text-slate-100"
          >
            <option value="easy">Easy AI</option>
            <option value="medium">Medium AI</option>
            <option value="hard">Hard AI</option>
          </select>
        )}

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleUndo}
            disabled={history.length === 0 || status.winner !== null}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" /> Undo
          </button>
          <button
            type="button"
            onClick={resetBoard}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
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

      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm">
        <div className="flex items-center gap-2 font-semibold">
          <span className="w-3.5 h-3.5 rounded-full bg-rose-600 inline-block" />
          <span className="text-slate-800 dark:text-slate-200">Red: {score.p1}</span>
        </div>
        <div className="font-bold text-slate-900 dark:text-white">
          {status.winner === 'draw'
            ? 'Board Full — Draw!'
            : status.winner
            ? `${status.winner === 1 ? 'Red' : mode === 'cpu' ? 'Yellow CPU' : 'Yellow'} Connects 4!`
            : `${turn === 1 ? 'Red' : mode === 'cpu' ? 'Yellow CPU...' : 'Yellow'} Turn`}
        </div>
        <div className="flex items-center gap-2 font-semibold">
          <span className="w-3.5 h-3.5 rounded-full bg-amber-400 inline-block" />
          <span className="text-slate-800 dark:text-slate-200">{mode === 'cpu' ? 'CPU' : 'Yellow'}: {score.p2}</span>
        </div>
      </div>

      <div className="p-3 sm:p-4 rounded-2xl bg-blue-700 dark:bg-blue-900 shadow-lg border-4 border-blue-800 dark:border-blue-950 select-none">
        <div className="grid grid-cols-7 gap-2 mb-2">
          {Array.from({ length: C4_COLS }).map((_, c) => (
            <button
              key={`col-btn-${c}`}
              type="button"
              disabled={board[0][c] !== 0 || status.winner !== null || (mode === 'cpu' && turn === 2)}
              onMouseEnter={() => setHoverCol(c)}
              onMouseLeave={() => setHoverCol(null)}
              onClick={() => dropCol(c)}
              className={`h-8 rounded-lg font-mono text-xs font-bold transition-colors cursor-pointer ${
                hoverCol === c && board[0][c] === 0 && status.winner === null
                  ? turn === 1
                    ? 'bg-rose-500 text-white'
                    : 'bg-amber-400 text-slate-900'
                  : 'bg-blue-800/70 text-blue-100 hover:bg-blue-600'
              } disabled:opacity-40`}
            >
              ▼
            </button>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-2">
          {board.map((row, r) =>
            row.map((cell, c) => {
              const isWin = winSet.has(`${r},${c}`);
              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  disabled={board[0][c] !== 0 || status.winner !== null || (mode === 'cpu' && turn === 2)}
                  onClick={() => dropCol(c)}
                  aria-label={`Column ${c + 1} Row ${C4_ROWS - r}`}
                  className={`aspect-square rounded-full transition-all cursor-pointer ${
                    cell === 1
                      ? 'bg-rose-600 shadow-inner'
                      : cell === 2
                      ? 'bg-amber-400 shadow-inner'
                      : 'bg-slate-900/80 dark:bg-slate-950'
                  } ${isWin ? 'ring-4 ring-white scale-105' : ''}`}
                />
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// TOOL 27: CHECKERS GAME (8x8 Mandatory Jumps + Multi-Jump + King + 2P/CPU)
// ============================================================================

export function CheckersGameTool() {
  const [mode, setMode] = useState<'cpu' | '2p'>('cpu');
  const [difficulty, setDifficulty] = useState<GameDifficulty>('medium');
  const [board, setBoard] = useState<CheckersPiece[][]>(() => createInitialCheckersBoard());
  const [turn, setTurn] = useState<CheckersSide>('r'); // Red moves first (bottom)
  const [chainSquare, setChainSquare] = useState<{ r: number; c: number } | null>(null);
  const [selected, setSelected] = useState<{ r: number; c: number } | null>(null);
  const [soundOn, setSoundOn] = useState(true);

  const legalMoves = useMemo(
    () => getLegalCheckersMoves(board, turn, chainSquare),
    [board, chainSquare, turn]
  );

  const winnerSide = useMemo<CheckersSide | null>(() => {
    if (legalMoves.length === 0) return turn === 'r' ? 'b' : 'r';
    return null;
  }, [legalMoves.length, turn]);

  const counts = useMemo(() => {
    let rCount = 0;
    let bCount = 0;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const s = pieceSide(board[r][c]);
        if (s === 'r') rCount++;
        else if (s === 'b') bCount++;
      }
    }
    return { rCount, bCount };
  }, [board]);

  const executeMove = useCallback(
    (move: CheckersMove) => {
      const res = applyCheckersMove(board, move);
      setBoard(res.nextBoard);
      playPuzzleTone(move.captured ? 'match' : 'move', soundOn);
      if (res.canChainMore) {
        const nextPos = { r: move.toR, c: move.toC };
        setChainSquare(nextPos);
        setSelected(nextPos);
      } else {
        setChainSquare(null);
        setSelected(null);
        setTurn(turn === 'r' ? 'b' : 'r');
      }
    },
    [board, soundOn, turn]
  );

  useEffect(() => {
    if (mode === 'cpu' && turn === 'b' && !winnerSide) {
      const timer = setTimeout(() => {
        const move = chooseCheckersAiMove(board, 'b', difficulty, chainSquare);
        if (move) executeMove(move);
      }, 420);
      return () => clearTimeout(timer);
    }
  }, [board, chainSquare, difficulty, executeMove, mode, turn, winnerSide]);

  const resetGame = () => {
    setBoard(createInitialCheckersBoard());
    setTurn('r');
    setChainSquare(null);
    setSelected(null);
  };

  const selectedTargets = useMemo(() => {
    if (!selected) return [];
    return legalMoves.filter((m) => m.fromR === selected.r && m.fromC === selected.c);
  }, [legalMoves, selected]);

  const mandatoryCaptureActive = legalMoves.some((m) => Boolean(m.captured));

  return (
    <div className="max-w-xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => {
              setMode('cpu');
              resetGame();
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
              mode === 'cpu' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Bot className="w-3.5 h-3.5" /> Vs Computer
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('2p');
              resetBoardOrCheckers();
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
              mode === '2p' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Users className="w-3.5 h-3.5" /> 2 Players
          </button>
        </div>

        {mode === 'cpu' && (
          <select
            aria-label="Checkers AI Level"
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as GameDifficulty)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-medium text-slate-900 dark:text-slate-100"
          >
            <option value="easy">Easy AI</option>
            <option value="medium">Medium AI</option>
            <option value="hard">Hard AI</option>
          </select>
        )}

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={resetGame}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Restart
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

      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs sm:text-sm">
        <span className="font-semibold text-rose-600 dark:text-rose-400">
          Red Pieces: {counts.rCount}
        </span>
        <span className="font-bold text-slate-900 dark:text-white">
          {winnerSide
            ? `${winnerSide === 'r' ? 'Red' : mode === 'cpu' ? 'Black CPU' : 'Black'} Wins!`
            : chainSquare
            ? 'Multi-Jump Capture Required!'
            : mandatoryCaptureActive
            ? `${turn === 'r' ? 'Red' : 'Black'} Must Capture`
            : `${turn === 'r' ? 'Red' : mode === 'cpu' ? 'Black CPU...' : 'Black'} Turn`}
        </span>
        <span className="font-semibold text-slate-800 dark:text-slate-200">
          Black Pieces: {counts.bCount}
        </span>
      </div>

      <div className="aspect-square max-w-[480px] mx-auto grid grid-cols-8 border-4 border-slate-800 dark:border-slate-600 rounded-xl overflow-hidden shadow-md">
        {board.map((row, r) =>
          row.map((piece, c) => {
            const dark = (r + c) % 2 === 1;
            const isSel = selected?.r === r && selected?.c === c;
            const destMove = selectedTargets.find((m) => m.toR === r && m.toC === c);
            const canSelectPiece =
              !winnerSide &&
              !(mode === 'cpu' && turn === 'b') &&
              pieceSide(piece) === turn &&
              legalMoves.some((m) => m.fromR === r && m.fromC === c);

            return (
              <button
                key={`${r}-${c}`}
                type="button"
                aria-label={`Checkers row ${r + 1} col ${c + 1}`}
                onClick={() => {
                  if (destMove) {
                    executeMove(destMove);
                  } else if (canSelectPiece) {
                    setSelected({ r, c });
                  }
                }}
                className={`relative flex items-center justify-center ${
                  dark ? 'bg-slate-700 dark:bg-slate-800' : 'bg-amber-100 dark:bg-amber-200/80'
                } ${isSel ? 'ring-4 ring-inset ring-blue-400' : ''}`}
              >
                {destMove && (
                  <span
                    className={`w-4 h-4 rounded-full ${
                      destMove.captured ? 'bg-emerald-400 ring-2 ring-white' : 'bg-blue-400/80'
                    }`}
                  />
                )}
                {piece && (
                  <span
                    className={`w-[74%] h-[74%] rounded-full border-2 shadow flex items-center justify-center ${
                      pieceSide(piece) === 'r'
                        ? 'bg-rose-600 border-rose-300 text-amber-200'
                        : 'bg-slate-950 border-slate-400 text-amber-300'
                    } ${canSelectPiece ? 'cursor-pointer hover:scale-105 transition-transform' : ''}`}
                  >
                    {isKingPiece(piece) && <Crown className="w-4 h-4 sm:w-5 sm:h-5" />}
                  </span>
                )}
              </button>
            );
          })
        )}
      </div>
    </div>
  );

  function resetBoardOrCheckers() {
    resetGame();
  }
}
