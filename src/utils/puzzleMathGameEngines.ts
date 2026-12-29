import { cryptoRandomInt } from './browser';

export type GameDifficulty = 'easy' | 'medium' | 'hard';

// ============================================================================
// 1. MATH PUZZLE GENERATOR (Arithmetic, Missing Number, Equations, Riddles)
// ============================================================================

export type MathPuzzleMode = 'arithmetic' | 'equations' | 'missing-number' | 'riddles';

export interface GeneratedMathPuzzle {
  id: number;
  mode: MathPuzzleMode;
  prompt: string;
  answer: number | string;
  explanation: string;
}

export function generateMathPuzzles(
  mode: MathPuzzleMode,
  difficulty: GameDifficulty,
  count = 8
): GeneratedMathPuzzle[] {
  const out: GeneratedMathPuzzle[] = [];
  const maxN = difficulty === 'easy' ? 20 : difficulty === 'medium' ? 60 : 140;

  for (let i = 0; i < count; i++) {
    const id = i + 1;
    if (mode === 'arithmetic') {
      const a = 2 + cryptoRandomInt(maxN);
      const b = 2 + cryptoRandomInt(Math.max(8, Math.floor(maxN / 2)));
      const opPick = cryptoRandomInt(difficulty === 'easy' ? 3 : 4);
      if (opPick === 0) {
        out.push({
          id,
          mode,
          prompt: `${a} + ${b} = ?`,
          answer: a + b,
          explanation: `Add ${a} and ${b} to get ${a + b}.`,
        });
      } else if (opPick === 1) {
        const hi = Math.max(a, b) + 3;
        const lo = Math.min(a, b);
        out.push({
          id,
          mode,
          prompt: `${hi} − ${lo} = ?`,
          answer: hi - lo,
          explanation: `Subtract ${lo} from ${hi} to get ${hi - lo}.`,
        });
      } else if (opPick === 2) {
        const f1 = 2 + cryptoRandomInt(difficulty === 'easy' ? 9 : 15);
        const f2 = 2 + cryptoRandomInt(difficulty === 'easy' ? 9 : 14);
        out.push({
          id,
          mode,
          prompt: `${f1} × ${f2} = ?`,
          answer: f1 * f2,
          explanation: `Multiply ${f1} groups of ${f2} to get ${f1 * f2}.`,
        });
      } else {
        const divisor = 2 + cryptoRandomInt(11);
        const quotient = 2 + cryptoRandomInt(difficulty === 'medium' ? 12 : 20);
        const dividend = divisor * quotient;
        out.push({
          id,
          mode,
          prompt: `${dividend} ÷ ${divisor} = ?`,
          answer: quotient,
          explanation: `Since ${divisor} × ${quotient} = ${dividend}, ${dividend} ÷ ${divisor} = ${quotient}.`,
        });
      }
    } else if (mode === 'equations') {
      const x = 2 + cryptoRandomInt(difficulty === 'easy' ? 12 : 25);
      const coef = difficulty === 'easy' ? 1 : 2 + cryptoRandomInt(difficulty === 'medium' ? 4 : 7);
      const c = 1 + cryptoRandomInt(difficulty === 'easy' ? 15 : 35);
      const rhs = coef * x + c;
      const lhsStr = coef === 1 ? `x + ${c}` : `${coef}x + ${c}`;
      out.push({
        id,
        mode,
        prompt: `Solve for x:  ${lhsStr} = ${rhs}`,
        answer: x,
        explanation: `Subtract ${c} from ${rhs} to get ${rhs - c}${coef > 1 ? `, then divide by ${coef}` : ''} ⇒ x = ${x}.`,
      });
    } else if (mode === 'missing-number') {
      const a = 3 + cryptoRandomInt(difficulty === 'easy' ? 12 : 30);
      const b = 2 + cryptoRandomInt(difficulty === 'easy' ? 12 : 25);
      if (i % 2 === 0) {
        const sum = a + b;
        out.push({
          id,
          mode,
          prompt: `${a} + [ ? ] = ${sum}`,
          answer: b,
          explanation: `${sum} − ${a} = ${b}, so the missing number is ${b}.`,
        });
      } else {
        const prod = a * b;
        out.push({
          id,
          mode,
          prompt: `[ ? ] × ${b} = ${prod}`,
          answer: a,
          explanation: `${prod} ÷ ${b} = ${a}, so the missing factor is ${a}.`,
        });
      }
    } else {
      // Number riddles
      const x = 4 + cryptoRandomInt(difficulty === 'easy' ? 15 : 40);
      const mult = 2 + cryptoRandomInt(difficulty === 'easy' ? 2 : 4);
      const add = 3 + cryptoRandomInt(15);
      const total = x * mult + add;
      out.push({
        id,
        mode,
        prompt: `I am thinking of a number. Multiply it by ${mult} and add ${add} to get ${total}. What is my number?`,
        answer: x,
        explanation: `Work backwards: (${total} − ${add}) ÷ ${mult} = ${total - add} ÷ ${mult} = ${x}.`,
      });
    }
  }

  return out;
}

// ============================================================================
// 2. NUMBER SEQUENCE PUZZLE GENERATOR
// ============================================================================

export type SequencePatternType = 'arithmetic' | 'geometric' | 'fibonacci' | 'mixed';

export interface GeneratedSequencePuzzle {
  id: number;
  patternType: Exclude<SequencePatternType, 'mixed'>;
  terms: Array<number | null>; // null = missing slot
  missingIndex: number;
  answer: number;
  explanation: string;
}

export function generateNumberSequencePuzzles(
  type: SequencePatternType,
  difficulty: GameDifficulty,
  count = 6
): GeneratedSequencePuzzle[] {
  const out: GeneratedSequencePuzzle[] = [];
  const kinds: Array<Exclude<SequencePatternType, 'mixed'>> = ['arithmetic', 'geometric', 'fibonacci'];

  for (let i = 0; i < count; i++) {
    const patternType = type === 'mixed' ? kinds[i % kinds.length] : type;
    const len = difficulty === 'easy' ? 5 : 6;
    const seq: number[] = [];
    let explanation = '';

    if (patternType === 'arithmetic') {
      const start = 2 + cryptoRandomInt(difficulty === 'easy' ? 10 : 30);
      const step = (difficulty === 'hard' && i % 2 === 1 ? -1 : 1) * (2 + cryptoRandomInt(difficulty === 'easy' ? 6 : 15));
      for (let k = 0; k < len; k++) seq.push(start + step * k);
      explanation = `Arithmetic progression: ${step >= 0 ? 'add +' + step : 'subtract ' + Math.abs(step)} each step.`;
    } else if (patternType === 'geometric') {
      const start = 1 + cryptoRandomInt(difficulty === 'easy' ? 4 : 7);
      const ratio = difficulty === 'easy' ? 2 : 2 + cryptoRandomInt(2); // 2 or 3
      let cur = start;
      for (let k = 0; k < len; k++) {
        seq.push(cur);
        cur *= ratio;
      }
      explanation = `Geometric progression: multiply each term by ×${ratio}.`;
    } else {
      const a = 1 + cryptoRandomInt(difficulty === 'easy' ? 5 : 12);
      const b = a + cryptoRandomInt(difficulty === 'easy' ? 5 : 12);
      seq.push(a, b);
      for (let k = 2; k < len; k++) seq.push(seq[k - 1] + seq[k - 2]);
      explanation = `Fibonacci-style rule: each term equals the sum of the two previous terms.`;
    }

    const missingIndex = difficulty === 'easy' ? len - 1 : Math.min(len - 1, Math.max(2, len - 1 - (i % 2)));
    const answer = seq[missingIndex];
    const terms = seq.map((v, idx) => (idx === missingIndex ? null : v));

    out.push({ id: i + 1, patternType, terms, missingIndex, answer, explanation });
  }

  return out;
}

// ============================================================================
// 3. 2048 GAME ENGINE
// ============================================================================

export type Direction2048 = 'up' | 'down' | 'left' | 'right';

export function createEmpty2048Board(): number[][] {
  return Array.from({ length: 4 }, () => Array(4).fill(0));
}

export function spawn2048Tile(board: number[][]): number[][] {
  const next = board.map((r) => [...r]);
  const empties: Array<[number, number]> = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (next[r][c] === 0) empties.push([r, c]);
    }
  }
  if (empties.length === 0) return next;
  const [r, c] = empties[cryptoRandomInt(empties.length)];
  next[r][c] = cryptoRandomInt(10) === 0 ? 4 : 2;
  return next;
}

export function init2048Board(): number[][] {
  return spawn2048Tile(spawn2048Tile(createEmpty2048Board()));
}

function slideRowLeft(row: number[]): { nextRow: number[]; gained: number } {
  const nonZero = row.filter((v) => v !== 0);
  const merged: number[] = [];
  let gained = 0;
  for (let i = 0; i < nonZero.length; i++) {
    if (i + 1 < nonZero.length && nonZero[i] === nonZero[i + 1]) {
      const val = nonZero[i] * 2;
      merged.push(val);
      gained += val;
      i++;
    } else {
      merged.push(nonZero[i]);
    }
  }
  while (merged.length < 4) merged.push(0);
  return { nextRow: merged, gained };
}

export function move2048(
  board: number[][],
  dir: Direction2048
): { board: number[][]; gained: number; moved: boolean } {
  let working = board.map((r) => [...r]);
  const rotateCW = (m: number[][]) => m[0].map((_, c) => m.map((row) => row[c]).reverse());

  const rotations = dir === 'left' ? 0 : dir === 'down' ? 1 : dir === 'right' ? 2 : 3;
  for (let i = 0; i < rotations; i++) working = rotateCW(working);

  let gained = 0;
  const slid = working.map((row) => {
    const res = slideRowLeft(row);
    gained += res.gained;
    return res.nextRow;
  });

  let restored = slid;
  for (let i = 0; i < (4 - rotations) % 4; i++) restored = rotateCW(restored);

  let moved = false;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (restored[r][c] !== board[r][c]) moved = true;
    }
  }

  return {
    board: moved ? spawn2048Tile(restored) : board,
    gained,
    moved,
  };
}

export function canMove2048(board: number[][]): boolean {
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (board[r][c] === 0) return true;
      if (r + 1 < 4 && board[r][c] === board[r + 1][c]) return true;
      if (c + 1 < 4 && board[r][c] === board[r][c + 1]) return true;
    }
  }
  return false;
}

// ============================================================================
// 4. TIC TAC TOE ENGINE + MINIMAX AI
// ============================================================================

export type TttMark = 'X' | 'O' | null;

const TTT_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export function checkTttWinner(board: TttMark[]): { winner: 'X' | 'O' | 'draw' | null; line: number[] } {
  for (const line of TTT_LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line };
    }
  }
  if (board.every((cell) => cell !== null)) return { winner: 'draw', line: [] };
  return { winner: null, line: [] };
}

export function bestTttMove(board: TttMark[], aiMark: 'X' | 'O', difficulty: GameDifficulty): number {
  const empty = board.map((v, i) => (v === null ? i : -1)).filter((i) => i !== -1);
  if (empty.length === 0) return -1;
  if (difficulty === 'easy') return empty[cryptoRandomInt(empty.length)];
  if (difficulty === 'medium' && cryptoRandomInt(100) < 35) return empty[cryptoRandomInt(empty.length)];

  const humanMark: 'X' | 'O' = aiMark === 'X' ? 'O' : 'X';

  function minimax(b: TttMark[], isMax: boolean, depth: number): number {
    const res = checkTttWinner(b);
    if (res.winner === aiMark) return 10 - depth;
    if (res.winner === humanMark) return depth - 10;
    if (res.winner === 'draw') return 0;

    let best = isMax ? -100 : 100;
    for (let i = 0; i < 9; i++) {
      if (b[i] !== null) continue;
      b[i] = isMax ? aiMark : humanMark;
      const score = minimax(b, !isMax, depth + 1);
      b[i] = null;
      best = isMax ? Math.max(best, score) : Math.min(best, score);
    }
    return best;
  }

  let bestScore = -100;
  let bestMoves: number[] = [];
  for (const idx of empty) {
    const copy = [...board];
    copy[idx] = aiMark;
    const score = minimax(copy, false, 0);
    if (score > bestScore) {
      bestScore = score;
      bestMoves = [idx];
    } else if (score === bestScore) {
      bestMoves.push(idx);
    }
  }
  return bestMoves[cryptoRandomInt(bestMoves.length)];
}

// ============================================================================
// 5. CONNECT FOUR ENGINE + ALPHA-BETA AI
// ============================================================================

export type C4Cell = 0 | 1 | 2; // 1 = Red (P1), 2 = Yellow (P2/AI)
export const C4_ROWS = 6;
export const C4_COLS = 7;

export function createEmptyC4Board(): C4Cell[][] {
  return Array.from({ length: C4_ROWS }, () => Array<C4Cell>(C4_COLS).fill(0));
}

export function dropC4Piece(board: C4Cell[][], col: number, player: 1 | 2): { nextBoard: C4Cell[][]; row: number } | null {
  if (col < 0 || col >= C4_COLS) return null;
  for (let r = C4_ROWS - 1; r >= 0; r--) {
    if (board[r][col] === 0) {
      const nextBoard = board.map((row) => [...row]);
      nextBoard[r][col] = player;
      return { nextBoard, row: r };
    }
  }
  return null;
}

export function checkC4Winner(board: C4Cell[][]): { winner: 1 | 2 | 'draw' | null; cells: Array<[number, number]> } {
  const dirs = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];
  for (let r = 0; r < C4_ROWS; r++) {
    for (let c = 0; c < C4_COLS; c++) {
      const p = board[r][c];
      if (p === 0) continue;
      for (const [dr, dc] of dirs) {
        const line: Array<[number, number]> = [[r, c]];
        for (let k = 1; k < 4; k++) {
          const nr = r + dr * k;
          const nc = c + dc * k;
          if (nr < 0 || nr >= C4_ROWS || nc < 0 || nc >= C4_COLS || board[nr][nc] !== p) break;
          line.push([nr, nc]);
        }
        if (line.length === 4) return { winner: p, cells: line };
      }
    }
  }
  if (board[0].every((v) => v !== 0)) return { winner: 'draw', cells: [] };
  return { winner: null, cells: [] };
}

function scoreC4Window(win: C4Cell[], aiPlayer: 1 | 2): number {
  const opp: 1 | 2 = aiPlayer === 1 ? 2 : 1;
  const aiCount = win.filter((v) => v === aiPlayer).length;
  const oppCount = win.filter((v) => v === opp).length;
  const emptyCount = win.filter((v) => v === 0).length;
  if (aiCount === 4) return 10000;
  if (oppCount === 4) return -10000;
  if (aiCount === 3 && emptyCount === 1) return 12;
  if (aiCount === 2 && emptyCount === 2) return 3;
  if (oppCount === 3 && emptyCount === 1) return -18;
  return 0;
}

function evaluateC4Board(board: C4Cell[][], aiPlayer: 1 | 2): number {
  let score = 0;
  // Center preference
  for (let r = 0; r < C4_ROWS; r++) {
    if (board[r][3] === aiPlayer) score += 4;
  }
  for (let r = 0; r < C4_ROWS; r++) {
    for (let c = 0; c <= C4_COLS - 4; c++) {
      score += scoreC4Window([board[r][c], board[r][c + 1], board[r][c + 2], board[r][c + 3]], aiPlayer);
    }
  }
  for (let c = 0; c < C4_COLS; c++) {
    for (let r = 0; r <= C4_ROWS - 4; r++) {
      score += scoreC4Window([board[r][c], board[r + 1][c], board[r + 2][c], board[r + 3][c]], aiPlayer);
    }
  }
  for (let r = 0; r <= C4_ROWS - 4; r++) {
    for (let c = 0; c <= C4_COLS - 4; c++) {
      score += scoreC4Window([board[r][c], board[r + 1][c + 1], board[r + 2][c + 2], board[r + 3][c + 3]], aiPlayer);
    }
    for (let c = 3; c < C4_COLS; c++) {
      score += scoreC4Window([board[r][c], board[r + 1][c - 1], board[r + 2][c - 2], board[r + 3][c - 3]], aiPlayer);
    }
  }
  return score;
}

export function bestC4Move(board: C4Cell[][], aiPlayer: 1 | 2, difficulty: GameDifficulty): number {
  const validCols = [3, 2, 4, 1, 5, 0, 6].filter((c) => board[0][c] === 0);
  if (validCols.length === 0) return -1;
  if (difficulty === 'easy') return validCols[cryptoRandomInt(validCols.length)];

  const maxDepth = difficulty === 'medium' ? 2 : 4;
  const opp: 1 | 2 = aiPlayer === 1 ? 2 : 1;

  function alphabeta(b: C4Cell[][], depth: number, alpha: number, beta: number, maximizing: boolean): [number, number] {
    const status = checkC4Winner(b);
    if (status.winner === aiPlayer) return [-1, 100000 + depth];
    if (status.winner === opp) return [-1, -100000 - depth];
    if (status.winner === 'draw') return [-1, 0];
    if (depth === 0) return [-1, evaluateC4Board(b, aiPlayer)];

    const cols = [3, 2, 4, 1, 5, 0, 6].filter((c) => b[0][c] === 0);
    let bestCol = cols[0];
    if (maximizing) {
      let value = -Infinity;
      for (const col of cols) {
        const res = dropC4Piece(b, col, aiPlayer)!;
        const [, nextScore] = alphabeta(res.nextBoard, depth - 1, alpha, beta, false);
        if (nextScore > value) {
          value = nextScore;
          bestCol = col;
        }
        alpha = Math.max(alpha, value);
        if (alpha >= beta) break;
      }
      return [bestCol, value];
    } else {
      let value = Infinity;
      for (const col of cols) {
        const res = dropC4Piece(b, col, opp)!;
        const [, nextScore] = alphabeta(res.nextBoard, depth - 1, alpha, beta, true);
        if (nextScore < value) {
          value = nextScore;
          bestCol = col;
        }
        beta = Math.min(beta, value);
        if (alpha >= beta) break;
      }
      return [bestCol, value];
    }
  }

  return alphabeta(board, maxDepth, -Infinity, Infinity, true)[0];
}

// ============================================================================
// 6. CHECKERS (8x8 AMERICAN DRAUGHTS) ENGINE + MANDATORY JUMPS + KING + AI
// ============================================================================

export type CheckersPiece = 'r' | 'R' | 'b' | 'B' | null; // Red (bottom moves up), Black (top moves down)
export type CheckersSide = 'r' | 'b';

export interface CheckersMove {
  fromR: number;
  fromC: number;
  toR: number;
  toC: number;
  captured?: { r: number; c: number };
}

export function createInitialCheckersBoard(): CheckersPiece[][] {
  const board: CheckersPiece[][] = Array.from({ length: 8 }, () => Array<CheckersPiece>(8).fill(null));
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 === 1) {
        if (r < 3) board[r][c] = 'b';
        else if (r > 4) board[r][c] = 'r';
      }
    }
  }
  return board;
}

export function pieceSide(p: CheckersPiece): CheckersSide | null {
  if (!p) return null;
  return p === 'r' || p === 'R' ? 'r' : 'b';
}

export function isKingPiece(p: CheckersPiece): boolean {
  return p === 'R' || p === 'B';
}

function moveDirectionsForPiece(p: NonNullable<CheckersPiece>): Array<[number, number]> {
  if (p === 'R' || p === 'B') {
    return [
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1],
    ];
  }
  return p === 'r'
    ? [
        [-1, -1],
        [-1, 1],
      ]
    : [
        [1, -1],
        [1, 1],
      ];
}

export function getCapturesFromSquare(
  board: CheckersPiece[][],
  r: number,
  c: number
): CheckersMove[] {
  const p = board[r][c];
  if (!p) return [];
  const side = pieceSide(p)!;
  const dirs = moveDirectionsForPiece(p);
  const captures: CheckersMove[] = [];

  for (const [dr, dc] of dirs) {
    const midR = r + dr;
    const midC = c + dc;
    const dstR = r + dr * 2;
    const dstC = c + dc * 2;
    if (dstR < 0 || dstR >= 8 || dstC < 0 || dstC >= 8) continue;
    const midPiece = board[midR][midC];
    if (midPiece && pieceSide(midPiece) !== side && board[dstR][dstC] === null) {
      captures.push({ fromR: r, fromC: c, toR: dstR, toC: dstC, captured: { r: midR, c: midC } });
    }
  }
  return captures;
}

export function getLegalCheckersMoves(
  board: CheckersPiece[][],
  side: CheckersSide,
  forcedChainSquare?: { r: number; c: number } | null
): CheckersMove[] {
  if (forcedChainSquare) {
    return getCapturesFromSquare(board, forcedChainSquare.r, forcedChainSquare.c);
  }

  const allCaptures: CheckersMove[] = [];
  const quietMoves: CheckersMove[] = [];

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p || pieceSide(p) !== side) continue;
      const caps = getCapturesFromSquare(board, r, c);
      allCaptures.push(...caps);
      if (allCaptures.length === 0) {
        for (const [dr, dc] of moveDirectionsForPiece(p)) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[nr][nc] === null) {
            quietMoves.push({ fromR: r, fromC: c, toR: nr, toC: nc });
          }
        }
      }
    }
  }

  return allCaptures.length > 0 ? allCaptures : quietMoves;
}

export function applyCheckersMove(
  board: CheckersPiece[][],
  move: CheckersMove
): {
  nextBoard: CheckersPiece[][];
  promoted: boolean;
  canChainMore: boolean;
} {
  const nextBoard = board.map((row) => [...row]);
  const moving = nextBoard[move.fromR][move.fromC]!;
  nextBoard[move.fromR][move.fromC] = null;

  if (move.captured) {
    nextBoard[move.captured.r][move.captured.c] = null;
  }

  let promoted = false;
  let placed: NonNullable<CheckersPiece> = moving;
  if (moving === 'r' && move.toR === 0) {
    placed = 'R';
    promoted = true;
  } else if (moving === 'b' && move.toR === 7) {
    placed = 'B';
    promoted = true;
  }
  nextBoard[move.toR][move.toC] = placed;

  // In standard American checkers, a piece stops chaining if just promoted
  const canChainMore = Boolean(
    move.captured && !promoted && getCapturesFromSquare(nextBoard, move.toR, move.toC).length > 0
  );

  return { nextBoard, promoted, canChainMore };
}

export function chooseCheckersAiMove(
  board: CheckersPiece[][],
  aiSide: CheckersSide,
  difficulty: GameDifficulty,
  forcedChainSquare?: { r: number; c: number } | null
): CheckersMove | null {
  const legal = getLegalCheckersMoves(board, aiSide, forcedChainSquare);
  if (legal.length === 0) return null;
  if (difficulty === 'easy') return legal[cryptoRandomInt(legal.length)];

  let bestScore = -Infinity;
  let bestMoves: CheckersMove[] = [];

  for (const m of legal) {
    const res = applyCheckersMove(board, m);
    let score = 0;
    if (m.captured) score += 25;
    if (res.promoted) score += 35;
    if (res.canChainMore) score += 20;
    if (m.toC === 0 || m.toC === 7) score += 2; // safe edge

    // Avoid moving into immediate single-capture reply
    const opp: CheckersSide = aiSide === 'r' ? 'b' : 'r';
    const oppReplies = getLegalCheckersMoves(res.nextBoard, opp);
    if (oppReplies.some((rep) => Boolean(rep.captured))) score -= difficulty === 'hard' ? 28 : 14;

    // Slight forward progress incentive
    score += aiSide === 'b' ? m.toR * 0.4 : (7 - m.toR) * 0.4;

    if (score > bestScore) {
      bestScore = score;
      bestMoves = [m];
    } else if (score === bestScore) {
      bestMoves.push(m);
    }
  }

  return bestMoves[cryptoRandomInt(bestMoves.length)];
}
