import { PDFDocument, PDFDict, PDFName, PDFRawStream, PDFRef, StandardFonts, rgb } from 'pdf-lib';
import { inToPt, ptToIn, KDP_CONSTANTS, calcMinimumMargins } from '../data/kdpSpecs';

export function kdpRandInt(max: number): number {
  if (max <= 0) return 0;
  const arr = new Uint32Array(1);
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(arr);
  } else {
    throw new Error('Secure Web Crypto API is unavailable in this environment.');
  }
  return arr[0] % max;
}

export function kdpShuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = kdpRandInt(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return [1, 1, 1];
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

// ============================================================================
// 1. SUDOKU ENGINE (UNIQUE-SOLUTION VERIFIED)
// ============================================================================

export type SudokuDifficulty = 'easy' | 'medium' | 'hard' | 'expert';

export interface GeneratedSudoku {
  puzzle: number[][];
  solution: number[][];
  difficulty: SudokuDifficulty;
  clueCount: number;
}

function isValidSudokuPlacement(grid: number[][], r: number, c: number, val: number): boolean {
  for (let i = 0; i < 9; i++) {
    if (grid[r][i] === val || grid[i][c] === val) return false;
  }
  const br = Math.floor(r / 3) * 3;
  const bc = Math.floor(c / 3) * 3;
  for (let dr = 0; dr < 3; dr++) {
    for (let dc = 0; dc < 3; dc++) {
      if (grid[br + dr][bc + dc] === val) return false;
    }
  }
  return true;
}

export function countSudokuSolutions(grid: number[][], limit = 2): number {
  const clone = grid.map((row) => [...row]);
  let count = 0;

  function findBestEmpty(): [number, number, number[]] | null {
    let bestCell: [number, number, number[]] | null = null;
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (clone[r][c] === 0) {
          const candidates: number[] = [];
          for (let v = 1; v <= 9; v++) {
            if (isValidSudokuPlacement(clone, r, c, v)) candidates.push(v);
          }
          if (candidates.length === 0) return [r, c, []];
          if (!bestCell || candidates.length < bestCell[2].length) {
            bestCell = [r, c, candidates];
            if (candidates.length === 1) return bestCell;
          }
        }
      }
    }
    return bestCell;
  }

  function backtrack() {
    if (count >= limit) return;
    const next = findBestEmpty();
    if (!next) {
      count++;
      return;
    }
    const [r, c, candidates] = next;
    if (candidates.length === 0) return;
    for (const v of candidates) {
      clone[r][c] = v;
      backtrack();
      clone[r][c] = 0;
      if (count >= limit) return;
    }
  }

  backtrack();
  return count;
}

function generateSolvedSudoku(): number[][] {
  const grid = Array.from({ length: 9 }, () => Array(9).fill(0));
  const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9];

  function fill(pos: number): boolean {
    if (pos === 81) return true;
    const r = Math.floor(pos / 9);
    const c = pos % 9;
    for (const val of kdpShuffle(digits)) {
      if (isValidSudokuPlacement(grid, r, c, val)) {
        grid[r][c] = val;
        if (fill(pos + 1)) return true;
        grid[r][c] = 0;
      }
    }
    return false;
  }

  fill(0);
  return grid;
}

export function generateUniqueSudoku(difficulty: SudokuDifficulty): GeneratedSudoku {
  const solution = generateSolvedSudoku();
  const puzzle = solution.map((r) => [...r]);

  const targetClues: Record<SudokuDifficulty, number> = {
    easy: 42,
    medium: 34,
    hard: 28,
    expert: 24,
  };

  let clues = 81;
  const positions = kdpShuffle(Array.from({ length: 81 }, (_, i) => i));

  for (const pos of positions) {
    if (clues <= targetClues[difficulty]) break;
    const r = Math.floor(pos / 9);
    const c = pos % 9;
    const backup = puzzle[r][c];
    if (backup === 0) continue;
    puzzle[r][c] = 0;
    if (countSudokuSolutions(puzzle, 2) !== 1) {
      puzzle[r][c] = backup;
    } else {
      clues--;
    }
  }

  return { puzzle, solution, difficulty, clueCount: clues };
}

export function validateSudokuBoard(puzzle: number[][], solution: number[][]): boolean {
  if (puzzle.length !== 9 || solution.length !== 9) return false;
  for (let r = 0; r < 9; r++) {
    if (puzzle[r].length !== 9 || solution[r].length !== 9) return false;
    const rowSet = new Set<number>();
    for (let c = 0; c < 9; c++) {
      const sv = solution[r][c];
      if (sv < 1 || sv > 9) return false;
      rowSet.add(sv);
      if (puzzle[r][c] !== 0 && puzzle[r][c] !== sv) return false;
    }
    if (rowSet.size !== 9) return false;
  }
  for (let c = 0; c < 9; c++) {
    const colSet = new Set<number>();
    for (let r = 0; r < 9; r++) colSet.add(solution[r][c]);
    if (colSet.size !== 9) return false;
  }
  for (let br = 0; br < 3; br++) {
    for (let bc = 0; bc < 3; bc++) {
      const box = new Set<number>();
      for (let dr = 0; dr < 3; dr++) {
        for (let dc = 0; dc < 3; dc++) box.add(solution[br * 3 + dr][bc * 3 + dc]);
      }
      if (box.size !== 9) return false;
    }
  }
  return countSudokuSolutions(puzzle, 2) === 1;
}

// ============================================================================
// 2. WORD SEARCH ENGINE
// ============================================================================

export type WordSearchDifficulty = 'easy' | 'medium' | 'hard';

export interface PlacedWordSearchWord {
  word: string;
  row: number;
  col: number;
  dr: number;
  dc: number;
}

export interface GeneratedWordSearch {
  rows: number;
  cols: number;
  grid: string[][];
  placed: PlacedWordSearchWord[];
  skipped: string[];
}

export function generateValidatedWordSearch(
  rawWords: string[],
  rows: number,
  cols: number,
  difficulty: WordSearchDifficulty
): GeneratedWordSearch {
  const cleanWords = Array.from(
    new Set(
      rawWords
        .map((w) => w.toUpperCase().replace(/[^A-Z]/g, ''))
        .filter((w) => w.length >= 2 && w.length <= Math.max(rows, cols))
    )
  ).sort((a, b) => b.length - a.length);

  const dirsByDiff: Record<WordSearchDifficulty, Array<[number, number]>> = {
    easy: [
      [0, 1],
      [1, 0],
    ],
    medium: [
      [0, 1],
      [1, 0],
      [1, 1],
      [-1, 1],
    ],
    hard: [
      [0, 1],
      [1, 0],
      [0, -1],
      [-1, 0],
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ],
  };

  const grid: string[][] = Array.from({ length: rows }, () => Array(cols).fill(''));
  const placed: PlacedWordSearchWord[] = [];
  const skipped: string[] = [];
  const allowedDirs = dirsByDiff[difficulty];

  for (const word of cleanWords) {
    let wasPlaced = false;
    const candidates: Array<{ r: number; c: number; dr: number; dc: number }> = [];
    for (const [dr, dc] of allowedDirs) {
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const endR = r + dr * (word.length - 1);
          const endC = c + dc * (word.length - 1);
          if (endR < 0 || endR >= rows || endC < 0 || endC >= cols) continue;
          let fits = true;
          for (let i = 0; i < word.length; i++) {
            const cell = grid[r + dr * i][c + dc * i];
            if (cell !== '' && cell !== word[i]) {
              fits = false;
              break;
            }
          }
          if (fits) candidates.push({ r, c, dr, dc });
        }
      }
    }
    if (candidates.length > 0) {
      const pick = candidates[kdpRandInt(candidates.length)];
      for (let i = 0; i < word.length; i++) {
        grid[pick.r + pick.dr * i][pick.c + pick.dc * i] = word[i];
      }
      placed.push({ word, row: pick.r, col: pick.c, dr: pick.dr, dc: pick.dc });
      wasPlaced = true;
    }
    if (!wasPlaced) skipped.push(word);
  }

  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r][c] === '') {
        grid[r][c] = alphabet[kdpRandInt(alphabet.length)];
      }
    }
  }

  return { rows, cols, grid, placed, skipped };
}

export function validateWordSearch(result: GeneratedWordSearch): boolean {
  for (const p of result.placed) {
    for (let i = 0; i < p.word.length; i++) {
      const r = p.row + p.dr * i;
      const c = p.col + p.dc * i;
      if (r < 0 || r >= result.rows || c < 0 || c >= result.cols) return false;
      if (result.grid[r][c] !== p.word[i]) return false;
    }
  }
  return true;
}

// ============================================================================
// 3. MAZE ENGINE + BFS SHORTEST PATH SOLVER
// ============================================================================

export type MazeStyle = 'classic' | 'braid';

export interface MazeCell {
  top: boolean;
  right: boolean;
  bottom: boolean;
  left: boolean;
}

export interface GeneratedMaze {
  cols: number;
  rows: number;
  style: MazeStyle;
  cells: MazeCell[][]; // [row][col]
  solutionPath: Array<{ x: number; y: number }>;
}

export function generateMazeWithSolution(cols: number, rows: number, style: MazeStyle = 'classic'): GeneratedMaze {
  const safeCols = Math.max(5, Math.min(45, Math.round(cols)));
  const safeRows = Math.max(5, Math.min(45, Math.round(rows)));

  const cells: MazeCell[][] = Array.from({ length: safeRows }, () =>
    Array.from({ length: safeCols }, () => ({ top: true, right: true, bottom: true, left: true }))
  );
  const visited: boolean[][] = Array.from({ length: safeRows }, () => Array(safeCols).fill(false));

  const stack: Array<[number, number]> = [[0, 0]];
  visited[0][0] = true;

  const directions: Array<{ dx: number; dy: number; wall: keyof MazeCell; opp: keyof MazeCell }> = [
    { dx: 0, dy: -1, wall: 'top', opp: 'bottom' },
    { dx: 1, dy: 0, wall: 'right', opp: 'left' },
    { dx: 0, dy: 1, wall: 'bottom', opp: 'top' },
    { dx: -1, dy: 0, wall: 'left', opp: 'right' },
  ];

  while (stack.length > 0) {
    const [cx, cy] = stack[stack.length - 1];
    const neighbors = directions
      .map((d) => ({ nx: cx + d.dx, ny: cy + d.dy, wall: d.wall, opp: d.opp }))
      .filter(({ nx, ny }) => nx >= 0 && nx < safeCols && ny >= 0 && ny < safeRows && !visited[ny][nx]);

    if (neighbors.length === 0) {
      stack.pop();
    } else {
      const pick = neighbors[kdpRandInt(neighbors.length)];
      cells[cy][cx][pick.wall] = false;
      cells[pick.ny][pick.nx][pick.opp] = false;
      visited[pick.ny][pick.nx] = true;
      stack.push([pick.nx, pick.ny]);
    }
  }

  // Braid style removes some dead-end walls to create loops and multiple branches
  if (style === 'braid') {
    for (let y = 0; y < safeRows; y++) {
      for (let x = 0; x < safeCols; x++) {
        const c = cells[y][x];
        const wallCount = Number(c.top) + Number(c.right) + Number(c.bottom) + Number(c.left);
        if (wallCount === 3 && kdpRandInt(100) < 40) {
          const intact = directions.filter((d) => {
            const nx = x + d.dx;
            const ny = y + d.dy;
            return c[d.wall] && nx >= 0 && nx < safeCols && ny >= 0 && ny < safeRows;
          });
          if (intact.length > 0) {
            const pick = intact[kdpRandInt(intact.length)];
            c[pick.wall] = false;
            cells[y + pick.dy][x + pick.dx][pick.opp] = false;
          }
        }
      }
    }
  }

  // Open start entrance (top-left) and finish exit (bottom-right)
  cells[0][0].left = false;
  cells[safeRows - 1][safeCols - 1].right = false;

  // BFS shortest path from (0,0) to (safeCols-1, safeRows-1)
  const parent = new Map<string, string | null>();
  const startKey = '0,0';
  const endKey = `${safeCols - 1},${safeRows - 1}`;
  const queue: Array<[number, number]> = [[0, 0]];
  parent.set(startKey, null);

  while (queue.length > 0) {
    const [x, y] = queue.shift()!;
    const key = `${x},${y}`;
    if (key === endKey) break;
    const cell = cells[y][x];
    const moves: Array<[boolean, number, number]> = [
      [!cell.top && y > 0, x, y - 1],
      [!cell.right && x + 1 < safeCols, x + 1, y],
      [!cell.bottom && y + 1 < safeRows, x, y + 1],
      [!cell.left && x > 0, x - 1, y],
    ];
    for (const [open, nx, ny] of moves) {
      if (!open) continue;
      const nKey = `${nx},${ny}`;
      if (!parent.has(nKey)) {
        parent.set(nKey, key);
        queue.push([nx, ny]);
      }
    }
  }

  const solutionPath: Array<{ x: number; y: number }> = [];
  let curr: string | null = parent.has(endKey) ? endKey : null;
  while (curr) {
    const [px, py] = curr.split(',').map(Number);
    solutionPath.unshift({ x: px, y: py });
    curr = parent.get(curr) ?? null;
  }

  return { cols: safeCols, rows: safeRows, style, cells, solutionPath };
}

export function validateMazeSolution(maze: GeneratedMaze): boolean {
  if (maze.solutionPath.length < 2) return false;
  const first = maze.solutionPath[0];
  const last = maze.solutionPath[maze.solutionPath.length - 1];
  if (first.x !== 0 || first.y !== 0) return false;
  if (last.x !== maze.cols - 1 || last.y !== maze.rows - 1) return false;
  for (let i = 1; i < maze.solutionPath.length; i++) {
    const a = maze.solutionPath[i - 1];
    const b = maze.solutionPath[i];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    if (Math.abs(dx) + Math.abs(dy) !== 1) return false;
    const cell = maze.cells[a.y][a.x];
    if (dx === 1 && cell.right) return false;
    if (dx === -1 && cell.left) return false;
    if (dy === 1 && cell.bottom) return false;
    if (dy === -1 && cell.top) return false;
  }
  return true;
}

// ============================================================================
// 4. CROSSWORD GENERATOR
// ============================================================================

export interface CrosswordEntryInput {
  word: string;
  clue: string;
}

export interface CrosswordPlaced {
  number: number;
  word: string;
  clue: string;
  row: number;
  col: number;
  direction: 'across' | 'down';
}

export interface GeneratedCrossword {
  rows: number;
  cols: number;
  grid: (string | null)[][];
  cellNumbers: Record<string, number>;
  across: CrosswordPlaced[];
  down: CrosswordPlaced[];
  skipped: string[];
}

export function generateCrossword(rawEntries: CrosswordEntryInput[], maxSize = 21): GeneratedCrossword {
  const cleaned = rawEntries
    .map((e) => ({
      word: e.word.toUpperCase().replace(/[^A-Z]/g, ''),
      clue: e.clue.trim() || `Clue for ${e.word.trim()}`,
    }))
    .filter((e) => e.word.length >= 2 && e.word.length <= maxSize);

  const uniqueMap = new Map<string, CrosswordEntryInput>();
  for (const item of cleaned) {
    if (!uniqueMap.has(item.word)) uniqueMap.set(item.word, item);
  }
  const entries = Array.from(uniqueMap.values()).sort((a, b) => b.word.length - a.word.length);

  const boardSize = maxSize * 2 + 3;
  const board: (string | null)[][] = Array.from({ length: boardSize }, () => Array(boardSize).fill(null));
  const placedRaw: Array<{ word: string; clue: string; r: number; c: number; dir: 'across' | 'down' }> = [];
  const skipped: string[] = [];

  function canPlace(word: string, r: number, c: number, dir: 'across' | 'down'): { ok: boolean; intersections: number } {
    const dr = dir === 'down' ? 1 : 0;
    const dc = dir === 'across' ? 1 : 0;
    if (r < 1 || c < 1 || r + dr * (word.length - 1) >= boardSize - 1 || c + dc * (word.length - 1) >= boardSize - 1) {
      return { ok: false, intersections: 0 };
    }
    // Cell immediately before start and after end must be empty
    if (board[r - dr][c - dc] !== null) return { ok: false, intersections: 0 };
    if (board[r + dr * word.length][c + dc * word.length] !== null) return { ok: false, intersections: 0 };

    let intersections = 0;
    for (let i = 0; i < word.length; i++) {
      const cr = r + dr * i;
      const cc = c + dc * i;
      const existing = board[cr][cc];
      if (existing !== null && existing !== word[i]) return { ok: false, intersections: 0 };
      if (existing === word[i]) {
        // Ensure we aren't overlapping in the SAME direction (checking previous cell in same dir inside word or adjacent parallel)
        intersections++;
      } else {
        // Orthogonal neighbors must be empty if this cell is newly placed
        if (dir === 'across') {
          if (board[cr - 1][cc] !== null || board[cr + 1][cc] !== null) return { ok: false, intersections: 0 };
        } else {
          if (board[cr][cc - 1] !== null || board[cr][cc + 1] !== null) return { ok: false, intersections: 0 };
        }
      }
    }
    return { ok: true, intersections };
  }

  function writeWord(word: string, clue: string, r: number, c: number, dir: 'across' | 'down') {
    const dr = dir === 'down' ? 1 : 0;
    const dc = dir === 'across' ? 1 : 0;
    for (let i = 0; i < word.length; i++) {
      board[r + dr * i][c + dc * i] = word[i];
    }
    placedRaw.push({ word, clue, r, c, dir });
  }

  if (entries.length > 0) {
    const first = entries[0];
    const startR = Math.floor(boardSize / 2);
    const startC = Math.max(1, Math.floor((boardSize - first.word.length) / 2));
    writeWord(first.word, first.clue, startR, startC, 'across');

    for (let idx = 1; idx < entries.length; idx++) {
      const entry = entries[idx];
      let best: { r: number; c: number; dir: 'across' | 'down'; score: number } | null = null;

      for (const prev of placedRaw) {
        const nextDir: 'across' | 'down' = prev.dir === 'across' ? 'down' : 'across';
        for (let pi = 0; pi < prev.word.length; pi++) {
          const pr = prev.r + (prev.dir === 'down' ? pi : 0);
          const pc = prev.c + (prev.dir === 'across' ? pi : 0);
          for (let ei = 0; ei < entry.word.length; ei++) {
            if (entry.word[ei] !== prev.word[pi]) continue;
            const r = nextDir === 'down' ? pr - ei : pr;
            const c = nextDir === 'across' ? pc - ei : pc;
            const check = canPlace(entry.word, r, c, nextDir);
            if (check.ok && check.intersections > 0) {
              const distFromCenter = Math.abs(r - boardSize / 2) + Math.abs(c - boardSize / 2);
              const score = check.intersections * 10 - distFromCenter * 0.1;
              if (!best || score > best.score) best = { r, c, dir: nextDir, score };
            }
          }
        }
      }

      if (best) {
        writeWord(entry.word, entry.clue, best.r, best.c, best.dir);
      } else {
        skipped.push(entry.word);
      }
    }
  }

  // Crop bounding box
  let minR = boardSize;
  let maxR = -1;
  let minC = boardSize;
  let maxC = -1;
  for (let r = 0; r < boardSize; r++) {
    for (let c = 0; c < boardSize; c++) {
      if (board[r][c] !== null) {
        if (r < minR) minR = r;
        if (r > maxR) maxR = r;
        if (c < minC) minC = c;
        if (c > maxC) maxC = c;
      }
    }
  }

  if (maxR < minR) {
    return { rows: 1, cols: 1, grid: [[null]], cellNumbers: {}, across: [], down: [], skipped: entries.map((e) => e.word) };
  }

  const rows = maxR - minR + 1;
  const cols = maxC - minC + 1;
  const grid: (string | null)[][] = Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => board[minR + r][minC + c])
  );

  const cellNumbers: Record<string, number> = {};
  const sortedStarts = Array.from(
    new Set(placedRaw.map((p) => `${p.r - minR},${p.c - minC}`))
  ).sort((a, b) => {
    const [ar, ac] = a.split(',').map(Number);
    const [br, bc] = b.split(',').map(Number);
    return ar - br || ac - bc;
  });

  sortedStarts.forEach((key, i) => {
    cellNumbers[key] = i + 1;
  });

  const across: CrosswordPlaced[] = [];
  const down: CrosswordPlaced[] = [];

  for (const p of placedRaw) {
    const row = p.r - minR;
    const col = p.c - minC;
    const number = cellNumbers[`${row},${col}`];
    const obj: CrosswordPlaced = { number, word: p.word, clue: p.clue, row, col, direction: p.dir };
    if (p.dir === 'across') across.push(obj);
    else down.push(obj);
  }

  across.sort((a, b) => a.number - b.number);
  down.sort((a, b) => a.number - b.number);

  return { rows, cols, grid, cellNumbers, across, down, skipped };
}

export function validateCrossword(cw: GeneratedCrossword): boolean {
  for (const item of [...cw.across, ...cw.down]) {
    const dr = item.direction === 'down' ? 1 : 0;
    const dc = item.direction === 'across' ? 1 : 0;
    for (let i = 0; i < item.word.length; i++) {
      const r = item.row + dr * i;
      const c = item.col + dc * i;
      if (r < 0 || r >= cw.rows || c < 0 || c >= cw.cols) return false;
      if (cw.grid[r][c] !== item.word[i]) return false;
    }
  }
  return true;
}

// ============================================================================
// 5. ACTIVITY BOOK MODULE GENERATORS
// ============================================================================

export interface NumberPyramidPuzzle {
  rows: number[][]; // solved values top->bottom
  masked: (number | null)[][]; // null = blank cell for kid
}

export function generateNumberPyramid(height = 4, maxBase = 9): NumberPyramidPuzzle {
  const base = Array.from({ length: height }, () => 1 + kdpRandInt(maxBase));
  const pyramid: number[][] = [base];
  for (let r = 1; r < height; r++) {
    const prev = pyramid[0];
    const next: number[] = [];
    for (let i = 0; i < prev.length - 1; i++) next.push(prev[i] + prev[i + 1]);
    pyramid.unshift(next);
  }
  // Keep bottom row mostly visible + 1 hint higher up
  const masked: (number | null)[][] = pyramid.map((row, idx) =>
    row.map((val, cIdx) => {
      if (idx === pyramid.length - 1) return val;
      if (idx === pyramid.length - 2 && cIdx === 0) return val;
      return null;
    })
  );
  return { rows: pyramid, masked };
}

export interface LogicSequenceQuestion {
  prompt: string;
  sequence: (number | string)[]; // '?' for missing
  answer: number;
  rule: string;
}

export function generateLogicSequences(difficulty: 'ages-4-6' | 'ages-7-9' | 'ages-10-12'): LogicSequenceQuestion[] {
  const stepOptions = difficulty === 'ages-4-6' ? [1, 2, 5] : difficulty === 'ages-7-9' ? [3, 4, 6, 10] : [7, 9, 11, 12];
  const questions: LogicSequenceQuestion[] = [];
  for (let i = 0; i < 4; i++) {
    const start = 1 + kdpRandInt(difficulty === 'ages-4-6' ? 6 : 15);
    const step = stepOptions[i % stepOptions.length];
    const terms = [start, start + step, start + step * 2, start + step * 3, start + step * 4];
    const missingIdx = i % 2 === 0 ? 4 : 3;
    const answer = terms[missingIdx];
    const seq: (number | string)[] = terms.map((t, idx) => (idx === missingIdx ? '?' : t));
    questions.push({
      prompt: `Fill in the missing number:`,
      sequence: seq,
      answer,
      rule: `Add +${step} each step`,
    });
  }
  return questions;
}

// ============================================================================
// 6. PDF & PREFLIGHT ENGINE (pdf-lib)
// ============================================================================

export interface TrimPdfPageInput {
  kind: 'image' | 'text';
  title?: string;
  body?: string;
  imageDataUrl?: string;
  backgroundHex?: string;
}

export async function buildTrimmedPdfFromPages(
  pages: TrimPdfPageInput[],
  opts: {
    widthIn: number;
    heightIn: number;
    marginIn: number;
    bleedIn?: number;
    backgroundHex?: string;
    onProgress?: (done: number, total: number) => void;
  }
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const helvetica = await pdf.embedFont(StandardFonts.Helvetica);
  const helveticaBold = await pdf.embedFont(StandardFonts.HelveticaBold);

  const pageW = inToPt(opts.widthIn + (opts.bleedIn ? opts.bleedIn : 0));
  const pageH = inToPt(opts.heightIn + (opts.bleedIn ? opts.bleedIn * 2 : 0));
  const marginPt = inToPt(opts.marginIn);
  const defaultBg = hexToRgbTuple(opts.backgroundHex || '#ffffff');
  const imageCache = new Map<string, Awaited<ReturnType<typeof pdf.embedPng>>>();

  for (let i = 0; i < pages.length; i++) {
    const item = pages[i];
    const page = pdf.addPage([pageW, pageH]);
    const bg = item.backgroundHex ? hexToRgbTuple(item.backgroundHex) : defaultBg;
    if (bg[0] < 0.999 || bg[1] < 0.999 || bg[2] < 0.999) {
      page.drawRectangle({ x: 0, y: 0, width: pageW, height: pageH, color: rgb(bg[0], bg[1], bg[2]) });
    }

    if (item.kind === 'image' && item.imageDataUrl) {
      let embedded = imageCache.get(item.imageDataUrl);
      if (!embedded) {
        const isPng = item.imageDataUrl.startsWith('data:image/png');
        const res = await fetch(item.imageDataUrl);
        const bytes = await res.arrayBuffer();
        embedded = isPng ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes);
        imageCache.set(item.imageDataUrl, embedded);
      }
      const availW = Math.max(36, pageW - marginPt * 2);
      const availH = Math.max(36, pageH - marginPt * 2);
      const scale = Math.min(availW / embedded.width, availH / embedded.height);
      const drawW = embedded.width * scale;
      const drawH = embedded.height * scale;
      page.drawImage(embedded, {
        x: (pageW - drawW) / 2,
        y: (pageH - drawH) / 2,
        width: drawW,
        height: drawH,
      });
    } else {
      let y = pageH - marginPt - 24;
      if (item.title) {
        page.drawText(item.title, {
          x: marginPt,
          y,
          size: 18,
          font: helveticaBold,
          color: rgb(0.08, 0.09, 0.12),
          maxWidth: Math.max(100, pageW - marginPt * 2),
        });
        y -= 34;
      }
      if (item.body) {
        const lines = item.body.split('\n');
        for (const para of lines) {
          if (y < marginPt + 16) break;
          page.drawText(para || ' ', {
            x: marginPt,
            y,
            size: 11,
            lineHeight: 16,
            font: helvetica,
            color: rgb(0.15, 0.18, 0.22),
            maxWidth: Math.max(100, pageW - marginPt * 2),
          });
          const wrappedEstimate = Math.max(1, Math.ceil((para.length * 5.8) / Math.max(100, pageW - marginPt * 2)));
          y -= wrappedEstimate * 16 + 4;
        }
      }
    }
    opts.onProgress?.(i + 1, pages.length);
  }

  return await pdf.save();
}

export interface PdfPreflightIssue {
  severity: 'error' | 'warning' | 'pass';
  code: string;
  message: string;
}

export interface PdfPreflightReport {
  filename: string;
  pageCount: number;
  detectedTrimWidthIn: number;
  detectedTrimHeightIn: number;
  uniformDimensions: boolean;
  orientationsConsistent: boolean;
  fontsDetected: Array<{ name: string; embedded: boolean | 'standard-14' }>;
  imagesDetected: Array<{ page: number; widthPx: number; heightPx: number; estimatedDpiAtPageWidth: number }>;
  issues: PdfPreflightIssue[];
}

export async function inspectPdfPreflight(
  pdfBytes: Uint8Array,
  opts: {
    filename: string;
    expectedTrimWidthIn: number;
    expectedTrimHeightIn: number;
    bleed: boolean;
    format: 'paperback' | 'hardcover';
  }
): Promise<PdfPreflightReport> {
  const doc = await PDFDocument.load(pdfBytes, { ignoreEncryption: false });
  const pages = doc.getPages();
  const pageCount = pages.length;
  const issues: PdfPreflightIssue[] = [];

  if (pageCount === 0) {
    issues.push({ severity: 'error', code: 'EMPTY_PDF', message: 'The PDF contains 0 pages.' });
    return {
      filename: opts.filename,
      pageCount: 0,
      detectedTrimWidthIn: 0,
      detectedTrimHeightIn: 0,
      uniformDimensions: false,
      orientationsConsistent: false,
      fontsDetected: [],
      imagesDetected: [],
      issues,
    };
  }

  const minPages = opts.format === 'hardcover' ? 75 : 24;
  const maxPages = opts.format === 'hardcover' ? 550 : 828;
  if (pageCount < minPages || pageCount > maxPages) {
    issues.push({
      severity: 'error',
      code: 'PAGE_COUNT_RANGE',
      message: `Detected ${pageCount} pages. Amazon KDP ${opts.format} typically requires ${minPages}–${maxPages} pages.`,
    });
  } else {
    issues.push({
      severity: 'pass',
      code: 'PAGE_COUNT_OK',
      message: `Page count (${pageCount} pages) is within supported ${opts.format} range (${minPages}–${maxPages}).`,
    });
  }

  const firstSize = pages[0].getSize();
  const firstWIn = ptToIn(firstSize.width);
  const firstHIn = ptToIn(firstSize.height);
  let uniformDimensions = true;
  let orientationsConsistent = true;
  const firstPortrait = firstSize.height >= firstSize.width;

  const expectedW = opts.expectedTrimWidthIn + (opts.bleed ? KDP_CONSTANTS.bleedExtensionIn : 0);
  const expectedH = opts.expectedTrimHeightIn + (opts.bleed ? KDP_CONSTANTS.bleedExtensionIn * 2 : 0);

  for (let i = 0; i < pages.length; i++) {
    const sz = pages[i].getSize();
    const wIn = ptToIn(sz.width);
    const hIn = ptToIn(sz.height);
    if (Math.abs(wIn - firstWIn) > 0.04 || Math.abs(hIn - firstHIn) > 0.04) uniformDimensions = false;
    if ((sz.height >= sz.width) !== firstPortrait) orientationsConsistent = false;
  }

  if (!uniformDimensions) {
    issues.push({
      severity: 'error',
      code: 'MIXED_PAGE_SIZES',
      message: 'Inconsistent page dimensions detected across pages. KDP requires uniform page sizes.',
    });
  } else {
    issues.push({
      severity: 'pass',
      code: 'UNIFORM_SIZE',
      message: `All ${pageCount} pages share uniform dimensions (${firstWIn.toFixed(3)}" × ${firstHIn.toFixed(3)}").`,
    });
  }

  if (!orientationsConsistent) {
    issues.push({
      severity: 'warning',
      code: 'MIXED_ORIENTATION',
      message: 'Mixed portrait and landscape page orientations detected.',
    });
  }

  if (Math.abs(firstWIn - expectedW) > 0.08 || Math.abs(firstHIn - expectedH) > 0.08) {
    issues.push({
      severity: 'error',
      code: 'TRIM_BLEED_MISMATCH',
      message: `Page dimensions (${firstWIn.toFixed(3)}" × ${firstHIn.toFixed(3)}") do not match expected ${
        opts.bleed ? 'bleed-adjusted ' : ''
      }target (${expectedW.toFixed(3)}" × ${expectedH.toFixed(3)}").`,
    });
  } else {
    issues.push({
      severity: 'pass',
      code: 'TRIM_BLEED_OK',
      message: `Page dimensions match target ${opts.expectedTrimWidthIn}" × ${opts.expectedTrimHeightIn}" (${opts.bleed ? 'with bleed' : 'no bleed'}).`,
    });
  }

  const mins = calcMinimumMargins(Math.max(24, pageCount), opts.bleed);
  issues.push({
    severity: 'pass',
    code: 'MARGIN_GUIDANCE',
    message: `Verify visually that all live text & elements stay inside minimum margins: inside ${mins.insideIn}", outside/top/bottom ${mins.outsideIn}".`,
  });

  // Inspect Font & Image XObject dictionaries across pages (best-effort static inspection)
  const fontMap = new Map<string, boolean | 'standard-14'>();
  const imagesDetected: PdfPreflightReport['imagesDetected'] = [];
  const context = doc.context;

  for (let i = 0; i < pages.length; i++) {
    const resObj = pages[i].node.Resources();
    if (!(resObj instanceof PDFDict)) continue;

    const fontDict = resObj.lookupMaybe(PDFName.of('Font'), PDFDict);
    if (fontDict) {
      for (const [, val] of fontDict.entries()) {
        const resolved = context.lookup(val);
        if (resolved instanceof PDFDict) {
          const baseNameObj = resolved.lookup(PDFName.of('BaseFont'));
          const baseName = baseNameObj ? baseNameObj.toString().replace(/^\//, '') : 'UnnamedFont';
          const standard14 = [
            'Helvetica',
            'Helvetica-Bold',
            'Helvetica-Oblique',
            'Helvetica-BoldOblique',
            'Times-Roman',
            'Times-Bold',
            'Times-Italic',
            'Times-BoldItalic',
            'Courier',
            'Courier-Bold',
            'Courier-Oblique',
            'Courier-BoldOblique',
            'Symbol',
            'ZapfDingbats',
          ];
          const descRef = resolved.lookupMaybe(PDFName.of('FontDescriptor'), PDFDict);
          const hasEmbeddedStream = descRef
            ? Boolean(
                descRef.get(PDFName.of('FontFile')) ||
                  descRef.get(PDFName.of('FontFile2')) ||
                  descRef.get(PDFName.of('FontFile3'))
              )
            : false;

          if (standard14.includes(baseName)) {
            if (!fontMap.has(baseName)) fontMap.set(baseName, 'standard-14');
          } else {
            fontMap.set(baseName, hasEmbeddedStream);
          }
        }
      }
    }

    const xObjDict = resObj.lookupMaybe(PDFName.of('XObject'), PDFDict);
    if (xObjDict && imagesDetected.length < 100) {
      for (const [, xVal] of xObjDict.entries()) {
        const resolved = xVal instanceof PDFRef ? context.lookup(xVal) : xVal;
        if (resolved instanceof PDFRawStream) {
          const sub = resolved.dict.get(PDFName.of('Subtype'));
          if (sub?.toString() === '/Image') {
            const wObj = resolved.dict.get(PDFName.of('Width'));
            const hObj = resolved.dict.get(PDFName.of('Height'));
            const wPx = wObj ? Number(wObj.toString()) : 0;
            const hPx = hObj ? Number(hObj.toString()) : 0;
            if (wPx > 0 && hPx > 0) {
              const estDpi = Math.round(wPx / Math.max(0.5, firstWIn));
              imagesDetected.push({ page: i + 1, widthPx: wPx, heightPx: hPx, estimatedDpiAtPageWidth: estDpi });
            }
          }
        }
      }
    }
  }

  const fontsDetected = Array.from(fontMap.entries()).map(([name, embedded]) => ({ name, embedded }));
  const unembeddedFonts = fontsDetected.filter((f) => f.embedded === false);
  const std14Fonts = fontsDetected.filter((f) => f.embedded === 'standard-14');

  if (unembeddedFonts.length > 0) {
    issues.push({
      severity: 'error',
      code: 'UNEMBEDDED_FONTS',
      message: `${unembeddedFonts.length} font(s) appear unembedded (${unembeddedFonts.map((f) => f.name).join(', ')}). Embed all fonts before uploading to KDP.`,
    });
  } else if (std14Fonts.length > 0) {
    issues.push({
      severity: 'warning',
      code: 'STANDARD14_FONTS',
      message: `PDF uses standard PDF-14 fonts (${std14Fonts.map((f) => f.name).join(', ')}). KDP recommends embedding subsetted TrueType/OpenType fonts in final print exports.`,
    });
  } else if (fontsDetected.length > 0) {
    issues.push({
      severity: 'pass',
      code: 'FONTS_EMBEDDED',
      message: `All ${fontsDetected.length} detected custom font(s) have embedded font streams.`,
    });
  }

  const lowResImages = imagesDetected.filter((img) => img.estimatedDpiAtPageWidth < KDP_CONSTANTS.minRecommendedDpi);
  if (lowResImages.length > 0) {
    issues.push({
      severity: 'warning',
      code: 'LOW_RES_IMAGES',
      message: `${lowResImages.length} image(s) fall below 300 DPI when scaled across full page width (lowest ~${Math.min(
        ...lowResImages.map((i) => i.estimatedDpiAtPageWidth)
      )} DPI). If placed smaller on page, effective DPI may be higher.`,
    });
  } else if (imagesDetected.length > 0) {
    issues.push({
      severity: 'pass',
      code: 'IMAGES_OK',
      message: `${imagesDetected.length} detected raster image(s) meet ≥300 DPI at full page width.`,
    });
  }

  return {
    filename: opts.filename,
    pageCount,
    detectedTrimWidthIn: firstWIn,
    detectedTrimHeightIn: firstHIn,
    uniformDimensions,
    orientationsConsistent,
    fontsDetected,
    imagesDetected,
    issues,
  };
}

export async function addKdpPageNumbers(
  pdfBytes: Uint8Array,
  opts: {
    skipFirstPages: number;
    startNumber: number;
    position: 'bottom' | 'top';
    alignment: 'center' | 'left' | 'right' | 'mirror-outside';
    fontFamily: 'Helvetica' | 'TimesRoman' | 'Courier';
    fontSize: number;
    marginEdgeIn: number;
  }
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(pdfBytes);
  const fontMap = {
    Helvetica: StandardFonts.Helvetica,
    TimesRoman: StandardFonts.TimesRoman,
    Courier: StandardFonts.Courier,
  };
  const font = await doc.embedFont(fontMap[opts.fontFamily]);
  const pages = doc.getPages();
  const edgePt = inToPt(Math.max(0.15, opts.marginEdgeIn));

  for (let i = 0; i < pages.length; i++) {
    if (i < opts.skipFirstPages) continue;
    const page = pages[i];
    const { width, height } = page.getSize();
    const num = opts.startNumber + (i - opts.skipFirstPages);
    const label = String(num);
    const textWidth = font.widthOfTextAtSize(label, opts.fontSize);

    let align = opts.alignment;
    if (align === 'mirror-outside') {
      // Page 1 (index 0 or odd 1-based page) is recto (right-hand page -> outside is right)
      const oneBased = i + 1;
      align = oneBased % 2 === 1 ? 'right' : 'left';
    }

    let x = (width - textWidth) / 2;
    if (align === 'left') x = edgePt;
    else if (align === 'right') x = width - edgePt - textWidth;

    const y = opts.position === 'bottom' ? edgePt : height - edgePt - opts.fontSize * 0.8;

    page.drawText(label, {
      x,
      y,
      size: opts.fontSize,
      font,
      color: rgb(0.1, 0.1, 0.12),
    });
  }

  return await doc.save();
}

export function parsePageRangeSpec(spec: string, totalPages: number): number[] {
  const clean = spec.trim();
  if (!clean) return Array.from({ length: totalPages }, (_, i) => i);
  const result: number[] = [];
  const parts = clean.split(',');
  for (const raw of parts) {
    const token = raw.trim();
    if (!token) continue;
    if (token.includes('-')) {
      const [aStr, bStr] = token.split('-').map((s) => s.trim());
      const a = Number(aStr);
      const b = Number(bStr);
      if (!Number.isInteger(a) || !Number.isInteger(b) || a < 1 || b < 1 || a > totalPages || b > totalPages) {
        throw new Error(`Invalid range "${token}". Valid pages are 1–${totalPages}.`);
      }
      const step = a <= b ? 1 : -1;
      for (let p = a; step > 0 ? p <= b : p >= b; p += step) result.push(p - 1);
    } else {
      const p = Number(token);
      if (!Number.isInteger(p) || p < 1 || p > totalPages) {
        throw new Error(`Invalid page "${token}". Valid pages are 1–${totalPages}.`);
      }
      result.push(p - 1);
    }
  }
  return result;
}

export async function mergeKdpPdfs(inputs: Uint8Array[]): Promise<Uint8Array> {
  const merged = await PDFDocument.create();
  for (const bytes of inputs) {
    const src = await PDFDocument.load(bytes);
    const copied = await merged.copyPages(src, src.getPageIndices());
    copied.forEach((p) => merged.addPage(p));
  }
  return await merged.save();
}

export async function reorderOrExtractPdfPages(pdfBytes: Uint8Array, zeroBasedIndices: number[]): Promise<Uint8Array> {
  const src = await PDFDocument.load(pdfBytes);
  const out = await PDFDocument.create();
  const copied = await out.copyPages(src, zeroBasedIndices);
  copied.forEach((p) => out.addPage(p));
  return await out.save();
}
