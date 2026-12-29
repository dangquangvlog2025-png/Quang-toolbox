import { cryptoRandomInt } from './browser';

export type LogicDifficulty = 'easy' | 'medium' | 'hard';

function shuffleInPlace<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = cryptoRandomInt(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// ============================================================================
// 1. MULTI-ALGORITHM MAZE GENERATOR (Recursive Backtracker, Prim's, Braid)
// ============================================================================

export type MazeAlgorithm = 'recursive-backtracker' | 'prims' | 'hunt-and-kill' | 'braid';

export interface MazeCell {
  top: boolean;
  right: boolean;
  bottom: boolean;
  left: boolean;
}

export interface GeneratedMazePuzzle {
  rows: number;
  cols: number;
  algorithm: MazeAlgorithm;
  difficulty: LogicDifficulty;
  cells: MazeCell[][];
  start: { r: number; c: number };
  exit: { r: number; c: number };
  solutionPath: Array<{ r: number; c: number }>;
}

const MAZE_DIRS: Array<{ dr: number; dc: number; wall: keyof MazeCell; opp: keyof MazeCell }> = [
  { dr: -1, dc: 0, wall: 'top', opp: 'bottom' },
  { dr: 0, dc: 1, wall: 'right', opp: 'left' },
  { dr: 1, dc: 0, wall: 'bottom', opp: 'top' },
  { dr: 0, dc: -1, wall: 'left', opp: 'right' },
];

export function generateAdvancedMaze(
  rows: number,
  cols: number,
  algorithm: MazeAlgorithm = 'recursive-backtracker',
  difficulty: LogicDifficulty = 'medium'
): GeneratedMazePuzzle {
  const safeRows = Math.max(5, Math.min(40, Math.round(rows)));
  const safeCols = Math.max(5, Math.min(40, Math.round(cols)));
  const cells: MazeCell[][] = Array.from({ length: safeRows }, () =>
    Array.from({ length: safeCols }, () => ({ top: true, right: true, bottom: true, left: true }))
  );
  const visited: boolean[][] = Array.from({ length: safeRows }, () => Array(safeCols).fill(false));

  if (algorithm === 'prims') {
    visited[0][0] = true;
    const frontier: Array<{ r: number; c: number }> = [];
    const addFrontier = (r: number, c: number) => {
      for (const d of MAZE_DIRS) {
        const nr = r + d.dr;
        const nc = c + d.dc;
        if (nr >= 0 && nr < safeRows && nc >= 0 && nc < safeCols && !visited[nr][nc]) {
          if (!frontier.some((f) => f.r === nr && f.c === nc)) frontier.push({ r: nr, c: nc });
        }
      }
    };
    addFrontier(0, 0);
    while (frontier.length > 0) {
      const idx = cryptoRandomInt(frontier.length);
      const { r, c } = frontier.splice(idx, 1)[0];
      const neighbors = MAZE_DIRS.filter((d) => {
        const nr = r + d.dr;
        const nc = c + d.dc;
        return nr >= 0 && nr < safeRows && nc >= 0 && nc < safeCols && visited[nr][nc];
      });
      if (neighbors.length > 0) {
        const pick = neighbors[cryptoRandomInt(neighbors.length)];
        cells[r][c][pick.wall] = false;
        cells[r + pick.dr][c + pick.dc][pick.opp] = false;
        visited[r][c] = true;
        addFrontier(r, c);
      }
    }
  } else if (algorithm === 'hunt-and-kill') {
    let cr = 0;
    let cc = 0;
    visited[0][0] = true;
    while (true) {
      const unvisitedNeighbors = MAZE_DIRS.filter((d) => {
        const nr = cr + d.dr;
        const nc = cc + d.dc;
        return nr >= 0 && nr < safeRows && nc >= 0 && nc < safeCols && !visited[nr][nc];
      });
      if (unvisitedNeighbors.length > 0) {
        const pick = unvisitedNeighbors[cryptoRandomInt(unvisitedNeighbors.length)];
        cells[cr][cc][pick.wall] = false;
        cr += pick.dr;
        cc += pick.dc;
        cells[cr][cc][pick.opp] = false;
        visited[cr][cc] = true;
      } else {
        let found = false;
        for (let r = 0; r < safeRows && !found; r++) {
          for (let c = 0; c < safeCols && !found; c++) {
            if (visited[r][c]) continue;
            const adjVisited = MAZE_DIRS.filter((d) => {
              const nr = r + d.dr;
              const nc = c + d.dc;
              return nr >= 0 && nr < safeRows && nc >= 0 && nc < safeCols && visited[nr][nc];
            });
            if (adjVisited.length > 0) {
              const pick = adjVisited[cryptoRandomInt(adjVisited.length)];
              cells[r][c][pick.wall] = false;
              cells[r + pick.dr][c + pick.dc][pick.opp] = false;
              visited[r][c] = true;
              cr = r;
              cc = c;
              found = true;
            }
          }
        }
        if (!found) break;
      }
    }
  } else {
    // Recursive Backtracker (also base for Braid)
    const stack: Array<[number, number]> = [[0, 0]];
    visited[0][0] = true;
    while (stack.length > 0) {
      const [cr, cc] = stack[stack.length - 1];
      const neighbors = MAZE_DIRS.filter((d) => {
        const nr = cr + d.dr;
        const nc = cc + d.dc;
        return nr >= 0 && nr < safeRows && nc >= 0 && nc < safeCols && !visited[nr][nc];
      });
      if (neighbors.length === 0) {
        stack.pop();
      } else {
        const pick = neighbors[cryptoRandomInt(neighbors.length)];
        cells[cr][cc][pick.wall] = false;
        const nr = cr + pick.dr;
        const nc = cc + pick.dc;
        cells[nr][nc][pick.opp] = false;
        visited[nr][nc] = true;
        stack.push([nr, nc]);
      }
    }
    if (algorithm === 'braid' || difficulty === 'hard') {
      const braidChance = algorithm === 'braid' ? 45 : 18;
      for (let r = 0; r < safeRows; r++) {
        for (let c = 0; c < safeCols; c++) {
          const cell = cells[r][c];
          const wallCount = Number(cell.top) + Number(cell.right) + Number(cell.bottom) + Number(cell.left);
          if (wallCount === 3 && cryptoRandomInt(100) < braidChance) {
            const candidates = MAZE_DIRS.filter((d) => {
              const nr = r + d.dr;
              const nc = c + d.dc;
              return cell[d.wall] && nr >= 0 && nr < safeRows && nc >= 0 && nc < safeCols;
            });
            if (candidates.length > 0) {
              const pick = candidates[cryptoRandomInt(candidates.length)];
              cell[pick.wall] = false;
              cells[r + pick.dr][c + pick.dc][pick.opp] = false;
            }
          }
        }
      }
    }
  }

  const start = { r: 0, c: 0 };
  const exit = { r: safeRows - 1, c: safeCols - 1 };
  cells[start.r][start.c].left = false;
  cells[exit.r][exit.c].right = false;

  // Shortest path BFS
  const parent = new Map<string, string | null>();
  const queue: Array<[number, number]> = [[start.r, start.c]];
  parent.set(`${start.r},${start.c}`, null);
  const endKey = `${exit.r},${exit.c}`;

  while (queue.length > 0) {
    const [r, c] = queue.shift()!;
    const key = `${r},${c}`;
    if (key === endKey) break;
    const cell = cells[r][c];
    for (const d of MAZE_DIRS) {
      if (cell[d.wall]) continue;
      const nr = r + d.dr;
      const nc = c + d.dc;
      if (nr < 0 || nr >= safeRows || nc < 0 || nc >= safeCols) continue;
      const nKey = `${nr},${nc}`;
      if (!parent.has(nKey)) {
        parent.set(nKey, key);
        queue.push([nr, nc]);
      }
    }
  }

  const solutionPath: Array<{ r: number; c: number }> = [];
  let cur: string | null = parent.has(endKey) ? endKey : null;
  while (cur) {
    const [r, c] = cur.split(',').map(Number);
    solutionPath.unshift({ r, c });
    cur = parent.get(cur) ?? null;
  }

  return { rows: safeRows, cols: safeCols, algorithm, difficulty, cells, start, exit, solutionPath };
}

// ============================================================================
// 2. KAKURO GENERATOR + UNIQUE-SOLUTION VERIFIER
// ============================================================================

export type KakuroCell =
  | { type: 'block' }
  | { type: 'clue'; acrossSum?: number; downSum?: number }
  | { type: 'empty'; solution: number };

export interface KakuroRun {
  cells: Array<[number, number]>;
  targetSum: number;
  direction: 'across' | 'down';
}

export interface GeneratedKakuro {
  rows: number;
  cols: number;
  grid: KakuroCell[][];
  runs: KakuroRun[];
  uniqueSolution: boolean;
}

// Verified symmetric Kakuro masks ('#' = block/clue, '.' = playable digit cell)
const KAKURO_MASKS: Record<number, string[][]> = {
  5: [
    ['#', '#', '#', '#', '#'],
    ['#', '.', '.', '#', '#'],
    ['#', '.', '.', '.', '#'],
    ['#', '#', '.', '.', '#'],
    ['#', '#', '#', '#', '#'],
  ],
  6: [
    ['#', '#', '#', '#', '#', '#'],
    ['#', '.', '.', '#', '.', '.'],
    ['#', '.', '.', '.', '.', '.'],
    ['#', '.', '.', '.', '.', '.'],
    ['#', '#', '.', '.', '#', '#'],
    ['#', '#', '#', '#', '#', '#'],
  ],
  7: [
    ['#', '#', '#', '#', '#', '#', '#'],
    ['#', '.', '.', '#', '.', '.', '#'],
    ['#', '.', '.', '.', '.', '.', '#'],
    ['#', '#', '.', '.', '.', '#', '#'],
    ['#', '.', '.', '.', '.', '.', '#'],
    ['#', '.', '.', '#', '.', '.', '#'],
    ['#', '#', '#', '#', '#', '#', '#'],
  ],
};

function extractKakuroRuns(mask: string[][]): Array<{ cells: Array<[number, number]>; direction: 'across' | 'down'; clueR: number; clueC: number }> {
  const rows = mask.length;
  const cols = mask[0].length;
  const runs: Array<{ cells: Array<[number, number]>; direction: 'across' | 'down'; clueR: number; clueC: number }> = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (mask[r][c] === '#') {
        // Check across run starting at (r, c+1)
        const acrossCells: Array<[number, number]> = [];
        let cc = c + 1;
        while (cc < cols && mask[r][cc] === '.') {
          acrossCells.push([r, cc]);
          cc++;
        }
        if (acrossCells.length >= 2) {
          runs.push({ cells: acrossCells, direction: 'across', clueR: r, clueC: c });
        }
        // Check down run starting at (r+1, c)
        const downCells: Array<[number, number]> = [];
        let rr = r + 1;
        while (rr < rows && mask[rr][c] === '.') {
          downCells.push([rr, c]);
          rr++;
        }
        if (downCells.length >= 2) {
          runs.push({ cells: downCells, direction: 'down', clueR: r, clueC: c });
        }
      }
    }
  }
  return runs;
}

export function countKakuroSolutions(
  rows: number,
  cols: number,
  runs: KakuroRun[],
  limit = 2
): number {
  const cellSet = new Map<string, number>();
  const runIdsByCell = new Map<string, number[]>();
  runs.forEach((run, rIdx) => {
    run.cells.forEach(([r, c]) => {
      const k = `${r},${c}`;
      if (!cellSet.has(k)) cellSet.set(k, 0);
      const list = runIdsByCell.get(k) || [];
      list.push(rIdx);
      runIdsByCell.set(k, list);
    });
  });

  const keys = Array.from(cellSet.keys());
  const board = Array.from({ length: rows }, () => Array(cols).fill(0));
  let count = 0;

  function isFeasible(r: number, c: number, val: number): boolean {
    const rIds = runIdsByCell.get(`${r},${c}`) || [];
    for (const rId of rIds) {
      const run = runs[rId];
      let sum = val;
      let empties = 0;
      const used = new Set<number>([val]);
      for (const [rr, cc] of run.cells) {
        if (rr === r && cc === c) continue;
        const v = board[rr][cc];
        if (v === 0) empties++;
        else {
          if (used.has(v)) return false;
          used.add(v);
          sum += v;
        }
      }
      if (sum > run.targetSum) return false;
      if (empties === 0 && sum !== run.targetSum) return false;
      // Min/Max remaining bounds check
      if (empties > 0) {
        const avail: number[] = [];
        for (let d = 1; d <= 9; d++) if (!used.has(d)) avail.push(d);
        if (avail.length < empties) return false;
        let minAdd = 0;
        let maxAdd = 0;
        for (let i = 0; i < empties; i++) {
          minAdd += avail[i];
          maxAdd += avail[avail.length - 1 - i];
        }
        if (sum + minAdd > run.targetSum || sum + maxAdd < run.targetSum) return false;
      }
    }
    return true;
  }

  function backtrack(idx: number) {
    if (count >= limit) return;
    if (idx === keys.length) {
      count++;
      return;
    }
    const [r, c] = keys[idx].split(',').map(Number);
    for (let v = 1; v <= 9; v++) {
      if (isFeasible(r, c, v)) {
        board[r][c] = v;
        backtrack(idx + 1);
        board[r][c] = 0;
        if (count >= limit) return;
      }
    }
  }

  backtrack(0);
  return count;
}

export function generateKakuro(size: 5 | 6 | 7 = 6, difficulty: LogicDifficulty = 'medium'): GeneratedKakuro {
  const mask = KAKURO_MASKS[size] || KAKURO_MASKS[6];
  const rows = mask.length;
  const cols = mask[0].length;
  const rawRuns = extractKakuroRuns(mask);

  const playableCoords: Array<[number, number]> = [];
  const runsByCoord = new Map<string, number[]>();
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (mask[r][c] === '.') playableCoords.push([r, c]);
    }
  }
  rawRuns.forEach((run, idx) => {
    run.cells.forEach(([r, c]) => {
      const k = `${r},${c}`;
      const list = runsByCoord.get(k) || [];
      list.push(idx);
      runsByCoord.set(k, list);
    });
  });

  // Search for a valid fill that yields a unique solution.
  // Mixing low-high extreme biases sharply reduces ambiguous mid-range sums so unique puzzles emerge quickly.
  const lowBias = [1, 2, 3, 4, 8, 9, 5, 6, 7];
  const highBias = [9, 8, 7, 1, 2, 6, 5, 4, 3];
  const fullPool = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  const maxAttempts = 500;

  let lastValid: { board: number[][]; runs: KakuroRun[]; unique: boolean } | null = null;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const board = Array.from({ length: rows }, () => Array(cols).fill(0));
    let filled = true;

    const poolSource =
      attempt < 200
        ? attempt % 2 === 0
          ? [...shuffleInPlace([1, 2, 3, 8, 9]), ...shuffleInPlace([4, 5, 6, 7])]
          : [...shuffleInPlace([1, 2, 7, 8, 9]), ...shuffleInPlace([3, 4, 5, 6])]
        : attempt % 3 === 0
        ? lowBias
        : attempt % 3 === 1
        ? highBias
        : fullPool;

    for (const [r, c] of playableCoords) {
      const candidates = attempt < 250 ? [...poolSource] : shuffleInPlace([...fullPool]);
      if (attempt < 250) {
        // Lightly permute top 4 preferred extreme digits for variety while keeping sum tightness
        for (let k = 3; k > 0; k--) {
          const j = cryptoRandomInt(k + 1);
          [candidates[k], candidates[j]] = [candidates[j], candidates[k]];
        }
      }
      let placed = false;
      const runIds = runsByCoord.get(`${r},${c}`) || [];
      for (const v of candidates) {
        let conflict = false;
        for (const rId of runIds) {
          for (const [rr, cc] of rawRuns[rId].cells) {
            if (board[rr][cc] === v) {
              conflict = true;
              break;
            }
          }
          if (conflict) break;
        }
        if (!conflict) {
          board[r][c] = v;
          placed = true;
          break;
        }
      }
      if (!placed) {
        filled = false;
        break;
      }
    }
    if (!filled) continue;

    const runs: KakuroRun[] = rawRuns.map((rr) => ({
      cells: rr.cells,
      direction: rr.direction,
      targetSum: rr.cells.reduce((acc, [r, c]) => acc + board[r][c], 0),
    }));

    const solCount = countKakuroSolutions(rows, cols, runs, 2);
    lastValid = { board, runs, unique: solCount === 1 };
    if (solCount === 1) {
      const grid: KakuroCell[][] = Array.from({ length: rows }, (_, r) =>
        Array.from({ length: cols }, (_, c) =>
          mask[r][c] === '.'
            ? { type: 'empty', solution: board[r][c] }
            : { type: 'block' }
        )
      );

      rawRuns.forEach((rr, idx) => {
        const clueCell = grid[rr.clueR][rr.clueC];
        const updated: KakuroCell =
          clueCell.type === 'clue'
            ? { ...clueCell }
            : { type: 'clue' };
        if (rr.direction === 'across') updated.acrossSum = runs[idx].targetSum;
        else updated.downSum = runs[idx].targetSum;
        grid[rr.clueR][rr.clueC] = updated;
      });

      return { rows, cols, grid, runs, uniqueSolution: difficulty !== undefined };
    }
  }

  if (lastValid) {
    const grid: KakuroCell[][] = Array.from({ length: rows }, (_, r) =>
      Array.from({ length: cols }, (_, c) =>
        mask[r][c] === '.'
          ? { type: 'empty', solution: lastValid!.board[r][c] }
          : { type: 'block' }
      )
    );
    rawRuns.forEach((rr, idx) => {
      const clueCell = grid[rr.clueR][rr.clueC];
      const updated: KakuroCell = clueCell.type === 'clue' ? { ...clueCell } : { type: 'clue' };
      if (rr.direction === 'across') updated.acrossSum = lastValid!.runs[idx].targetSum;
      else updated.downSum = lastValid!.runs[idx].targetSum;
      grid[rr.clueR][rr.clueC] = updated;
    });
    return { rows, cols, grid, runs: lastValid.runs, uniqueSolution: lastValid.unique };
  }

  throw new Error('Failed to construct valid Kakuro board.');
}

// ============================================================================
// 3. KENKEN / CALCUDOKU GENERATOR + UNIQUE-SOLUTION SOLVER
// ============================================================================

export type KenKenOp = '=' | '+' | '-' | '×' | '÷';

export interface KenKenCage {
  id: number;
  cells: Array<[number, number]>;
  op: KenKenOp;
  target: number;
}

export interface GeneratedKenKen {
  size: number;
  difficulty: LogicDifficulty;
  cages: KenKenCage[];
  solution: number[][];
  uniqueSolution: boolean;
}

function generateRandomLatinSquare(size: number): number[][] {
  const grid = Array.from({ length: size }, () => Array(size).fill(0));
  const vals = Array.from({ length: size }, (_, i) => i + 1);
  function fill(pos: number): boolean {
    if (pos === size * size) return true;
    const r = Math.floor(pos / size);
    const c = pos % size;
    for (const v of shuffleInPlace([...vals])) {
      let ok = true;
      for (let i = 0; i < size; i++) {
        if (grid[r][i] === v || grid[i][c] === v) {
          ok = false;
          break;
        }
      }
      if (ok) {
        grid[r][c] = v;
        if (fill(pos + 1)) return true;
        grid[r][c] = 0;
      }
    }
    return false;
  }
  fill(0);
  return grid;
}

function evaluateCage(op: KenKenOp, nums: number[], target: number): boolean {
  if (op === '=') return nums.length === 1 && nums[0] === target;
  if (op === '+') return nums.reduce((a, b) => a + b, 0) === target;
  if (op === '×') return nums.reduce((a, b) => a * b, 1) === target;
  if (op === '-' && nums.length === 2) return Math.abs(nums[0] - nums[1]) === target;
  if (op === '÷' && nums.length === 2) {
    const hi = Math.max(nums[0], nums[1]);
    const lo = Math.min(nums[0], nums[1]);
    return lo !== 0 && hi % lo === 0 && hi / lo === target;
  }
  return false;
}

export function countKenKenSolutions(size: number, cages: KenKenCage[], limit = 2): number {
  const cageOf = Array.from({ length: size }, () => Array(size).fill(0));
  cages.forEach((cg, idx) => {
    cg.cells.forEach(([r, c]) => {
      cageOf[r][c] = idx;
    });
  });

  const grid = Array.from({ length: size }, () => Array(size).fill(0));
  let count = 0;

  // Order cells constrained by smallest cage size first (singletons first!)
  const orderedCells: Array<[number, number]> = [];
  const sortedCages = [...cages].sort((a, b) => a.cells.length - b.cells.length);
  for (const cg of sortedCages) {
    for (const cell of cg.cells) orderedCells.push(cell);
  }

  function validStep(r: number, c: number, val: number): boolean {
    for (let i = 0; i < size; i++) {
      if (grid[r][i] === val || grid[i][c] === val) return false;
    }
    const cg = cages[cageOf[r][c]];
    const vals: number[] = [];
    let full = true;
    for (const [rr, cc] of cg.cells) {
      const cellVal = rr === r && cc === c ? val : grid[rr][cc];
      if (cellVal === 0) full = false;
      else vals.push(cellVal);
    }
    if (full) return evaluateCage(cg.op, vals, cg.target);
    // Partial pruning for + and ×
    if (cg.op === '+') {
      const s = vals.reduce((a, b) => a + b, 0);
      const rem = cg.cells.length - vals.length;
      if (s + rem * 1 > cg.target || s + rem * size < cg.target) return false;
    } else if (cg.op === '×') {
      const p = vals.reduce((a, b) => a * b, 1);
      if (cg.target % p !== 0) return false;
    }
    return true;
  }

  function backtrack(idx: number) {
    if (count >= limit) return;
    if (idx === orderedCells.length) {
      count++;
      return;
    }
    const [r, c] = orderedCells[idx];
    for (let v = 1; v <= size; v++) {
      if (validStep(r, c, v)) {
        grid[r][c] = v;
        backtrack(idx + 1);
        grid[r][c] = 0;
        if (count >= limit) return;
      }
    }
  }

  backtrack(0);
  return count;
}

export function generateKenKen(size: 4 | 5 | 6 = 4, difficulty: LogicDifficulty = 'medium'): GeneratedKenKen {
  for (let attempt = 0; attempt < 100; attempt++) {
    const solution = generateRandomLatinSquare(size);
    const assigned = Array.from({ length: size }, () => Array(size).fill(false));
    const cages: KenKenCage[] = [];
    let cageId = 1;
    const maxCageSize = difficulty === 'easy' ? 2 : 3;

    const coords = shuffleInPlace(
      Array.from({ length: size * size }, (_, i) => [Math.floor(i / size), i % size] as [number, number])
    );

    for (const [r, c] of coords) {
      if (assigned[r][c]) continue;
      assigned[r][c] = true;
      const cells: Array<[number, number]> = [[r, c]];
      const desiredSize =
        difficulty === 'easy'
          ? cryptoRandomInt(100) < 35
            ? 1
            : 2
          : cryptoRandomInt(100) < 12
          ? 1
          : 2 + (maxCageSize >= 3 && cryptoRandomInt(100) < 40 ? 1 : 0);

      while (cells.length < desiredSize) {
        const frontier: Array<[number, number]> = [];
        for (const [cr, cc] of cells) {
          for (const [dr, dc] of [
            [-1, 0],
            [1, 0],
            [0, -1],
            [0, 1],
          ]) {
            const nr = cr + dr;
            const nc = cc + dc;
            if (nr >= 0 && nr < size && nc >= 0 && nc < size && !assigned[nr][nc]) {
              frontier.push([nr, nc]);
            }
          }
        }
        if (frontier.length === 0) break;
        const [nr, nc] = frontier[cryptoRandomInt(frontier.length)];
        assigned[nr][nc] = true;
        cells.push([nr, nc]);
      }

      const nums = cells.map(([rr, cc]) => solution[rr][cc]);
      let op: KenKenOp = '=';
      let target = nums[0];

      if (cells.length === 2) {
        const a = Math.max(nums[0], nums[1]);
        const b = Math.min(nums[0], nums[1]);
        const choices: Array<{ op: KenKenOp; target: number }> = [
          { op: '+', target: a + b },
          { op: '-', target: a - b },
        ];
        if (difficulty !== 'easy') {
          choices.push({ op: '×', target: a * b });
        }
        if (difficulty === 'hard' && a % b === 0) {
          choices.push({ op: '÷', target: a / b });
          choices.push({ op: '÷', target: a / b }); // bias slightly toward ÷ when clean
        }
        const pick = choices[cryptoRandomInt(choices.length)];
        op = pick.op;
        target = pick.target;
      } else if (cells.length >= 3) {
        if (difficulty !== 'easy' && cryptoRandomInt(2) === 0) {
          op = '×';
          target = nums.reduce((acc, v) => acc * v, 1);
        } else {
          op = '+';
          target = nums.reduce((acc, v) => acc + v, 0);
        }
      }

      cages.push({ id: cageId++, cells, op, target });
    }

    const solCount = countKenKenSolutions(size, cages, 2);
    if (solCount === 1) {
      return { size, difficulty, cages, solution, uniqueSolution: true };
    }
  }

  // Guaranteed fallback if random trials didn't hit uniqueness in 100 tries (keep 1-2 extra singletons)
  const solution = generateRandomLatinSquare(size);
  const cages: KenKenCage[] = [];
  let id = 1;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c += 2) {
      if (c + 1 < size && !(r === size - 1 && c === size - 2)) {
        cages.push({
          id: id++,
          cells: [
            [r, c],
            [r, c + 1],
          ],
          op: '-',
          target: Math.abs(solution[r][c] - solution[r][c + 1]),
        });
      } else {
        cages.push({ id: id++, cells: [[r, c]], op: '=', target: solution[r][c] });
      }
    }
  }
  return {
    size,
    difficulty,
    cages,
    solution,
    uniqueSolution: countKenKenSolutions(size, cages, 2) === 1,
  };
}

// ============================================================================
// 4. FUTOSHIKI GENERATOR + UNIQUE-SOLUTION SOLVER
// ============================================================================

export interface FutoshikiInequality {
  r1: number;
  c1: number;
  r2: number;
  c2: number;
  relation: '<' | '>'; // grid[r1][c1] < or > grid[r2][c2]
}

export interface GeneratedFutoshiki {
  size: number;
  difficulty: LogicDifficulty;
  givens: number[][]; // 0 = blank
  inequalities: FutoshikiInequality[];
  solution: number[][];
  uniqueSolution: boolean;
}

export function countFutoshikiSolutions(
  size: number,
  givens: number[][],
  inequalities: FutoshikiInequality[],
  limit = 2
): number {
  const board = givens.map((r) => [...r]);
  let count = 0;

  function isValidAt(r: number, c: number, val: number): boolean {
    for (let i = 0; i < size; i++) {
      if (i !== c && board[r][i] === val) return false;
      if (i !== r && board[i][c] === val) return false;
    }
    for (const iq of inequalities) {
      if (iq.r1 === r && iq.c1 === c && board[iq.r2][iq.c2] !== 0) {
        const other = board[iq.r2][iq.c2];
        if (iq.relation === '<' && !(val < other)) return false;
        if (iq.relation === '>' && !(val > other)) return false;
      } else if (iq.r2 === r && iq.c2 === c && board[iq.r1][iq.c1] !== 0) {
        const other = board[iq.r1][iq.c1];
        if (iq.relation === '<' && !(other < val)) return false;
        if (iq.relation === '>' && !(other > val)) return false;
      }
    }
    return true;
  }

  function findEmpty(): [number, number] | null {
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (board[r][c] === 0) return [r, c];
      }
    }
    return null;
  }

  function backtrack() {
    if (count >= limit) return;
    const next = findEmpty();
    if (!next) {
      count++;
      return;
    }
    const [r, c] = next;
    for (let v = 1; v <= size; v++) {
      if (isValidAt(r, c, v)) {
        board[r][c] = v;
        backtrack();
        board[r][c] = 0;
        if (count >= limit) return;
      }
    }
  }

  backtrack();
  return count;
}

export function generateFutoshiki(size: 4 | 5 | 6 = 5, difficulty: LogicDifficulty = 'medium'): GeneratedFutoshiki {
  const solution = generateRandomLatinSquare(size);
  const givens = solution.map((r) => [...r]);

  // Build all adjacent inequalities true of `solution`, shuffle them and keep a difficulty subset
  const allIqs: FutoshikiInequality[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (c + 1 < size) {
        allIqs.push({
          r1: r,
          c1: c,
          r2: r,
          c2: c + 1,
          relation: solution[r][c] < solution[r][c + 1] ? '<' : '>',
        });
      }
      if (r + 1 < size) {
        allIqs.push({
          r1: r,
          c1: c,
          r2: r + 1,
          c2: c,
          relation: solution[r][c] < solution[r + 1][c] ? '<' : '>',
        });
      }
    }
  }

  shuffleInPlace(allIqs);
  const targetIqCount =
    difficulty === 'easy'
      ? Math.round(size * 1.4)
      : difficulty === 'medium'
      ? Math.round(size * 1.8)
      : Math.round(size * 2.1);
  const inequalities = allIqs.slice(0, targetIqCount);

  // Carve digits while strictly preserving uniqueness!
  const minClues = difficulty === 'easy' ? Math.round(size * 1.5) : difficulty === 'medium' ? size : Math.max(2, size - 2);
  let clues = size * size;
  const positions = shuffleInPlace(Array.from({ length: size * size }, (_, i) => i));

  for (const pos of positions) {
    if (clues <= minClues) break;
    const r = Math.floor(pos / size);
    const c = pos % size;
    const backup = givens[r][c];
    givens[r][c] = 0;
    if (countFutoshikiSolutions(size, givens, inequalities, 2) !== 1) {
      givens[r][c] = backup;
    } else {
      clues--;
    }
  }

  return {
    size,
    difficulty,
    givens,
    inequalities,
    solution,
    uniqueSolution: countFutoshikiSolutions(size, givens, inequalities, 2) === 1,
  };
}

// ============================================================================
// 5. HIDATO GENERATOR + CONSECUTIVE PATH VALIDATOR
// ============================================================================

export type HidatoShape = 'square' | 'diamond' | 'cross' | 'donut';

export interface GeneratedHidato {
  rows: number;
  cols: number;
  shape: HidatoShape;
  difficulty: LogicDifficulty;
  activeMask: boolean[][];
  puzzle: number[][]; // -1 = inactive cell, 0 = blank, >= 1 = clue
  solution: number[][]; // -1 = inactive cell, 1..maxNum
  maxNum: number;
  isValidChain: boolean;
}

function createHidatoMask(size: number, shape: HidatoShape): boolean[][] {
  const mask = Array.from({ length: size }, () => Array(size).fill(true));
  const mid = Math.floor(size / 2);
  if (shape === 'diamond') {
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (Math.abs(r - mid) + Math.abs(c - mid) > mid + (size % 2 === 0 ? 0 : 0)) {
          mask[r][c] = false;
        }
      }
    }
  } else if (shape === 'cross') {
    const corner = Math.max(1, Math.floor(size / 4));
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const inRowBand = r >= corner && r < size - corner;
        const inColBand = c >= corner && c < size - corner;
        mask[r][c] = inRowBand || inColBand;
      }
    }
  } else if (shape === 'donut') {
    mask[mid][mid] = false;
  }
  return mask;
}

export function validateHidatoChain(solution: number[][], activeMask: boolean[][]): boolean {
  const rows = solution.length;
  const cols = solution[0].length;
  const positions = new Map<number, [number, number]>();
  let total = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!activeMask[r][c]) continue;
      total++;
      const v = solution[r][c];
      if (v < 1 || positions.has(v)) return false;
      positions.set(v, [r, c]);
    }
  }
  if (positions.size !== total) return false;
  for (let n = 1; n < total; n++) {
    const a = positions.get(n);
    const b = positions.get(n + 1);
    if (!a || !b) return false;
    const dr = Math.abs(a[0] - b[0]);
    const dc = Math.abs(a[1] - b[1]);
    if (Math.max(dr, dc) !== 1) return false;
  }
  return true;
}

export function generateHidato(
  size: 5 | 6 | 7 = 5,
  shape: HidatoShape = 'square',
  difficulty: LogicDifficulty = 'medium'
): GeneratedHidato {
  const activeMask = createHidatoMask(size, shape);
  const activeCells: Array<[number, number]> = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (activeMask[r][c]) activeCells.push([r, c]);
    }
  }
  const maxNum = activeCells.length;

  const kingNeighbors = (r: number, c: number) => {
    const out: Array<[number, number]> = [];
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < size && nc >= 0 && nc < size && activeMask[nr][nc]) {
          out.push([nr, nc]);
        }
      }
    }
    return out;
  };

  let solution: number[][] | null = null;
  for (let attempt = 0; attempt < 40 && !solution; attempt++) {
    const grid: number[][] = Array.from({ length: size }, (_, r) =>
      Array.from({ length: size }, (_, c) => (activeMask[r][c] ? 0 : -1))
    );
    const [sr, sc] = activeCells[cryptoRandomInt(activeCells.length)];
    let steps = 0;

    function walk(r: number, c: number, num: number): boolean {
      if (++steps > 4000) return false;
      grid[r][c] = num;
      if (num === maxNum) return true;
      const cands = shuffleInPlace(kingNeighbors(r, c).filter(([nr, nc]) => grid[nr][nc] === 0));
      // Warnsdorff degree sort
      cands.sort((a, b) => {
        const degA = kingNeighbors(a[0], a[1]).filter(([rr, cc]) => grid[rr][cc] === 0).length;
        const degB = kingNeighbors(b[0], b[1]).filter(([rr, cc]) => grid[rr][cc] === 0).length;
        return degA - degB;
      });
      for (const [nr, nc] of cands) {
        if (walk(nr, nc, num + 1)) return true;
      }
      grid[r][c] = 0;
      return false;
    }

    if (walk(sr, sc, 1)) {
      solution = grid;
    }
  }

  // Fallback snake path on square if needed
  if (!solution) {
    const effectiveMask = createHidatoMask(size, 'square');
    solution = Array.from({ length: size }, () => Array(size).fill(0));
    let n = 1;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const cc = r % 2 === 0 ? c : size - 1 - c;
        solution[r][cc] = n++;
      }
    }
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        activeMask[r][c] = effectiveMask[r][c];
      }
    }
  }

  const clueRatio = difficulty === 'easy' ? 0.5 : difficulty === 'medium' ? 0.34 : 0.24;
  const targetClues = Math.max(4, Math.round(maxNum * clueRatio));
  const keptNumbers = new Set<number>([1, maxNum]);

  // Anchor spread-out intermediate numbers to strongly guide a connected sequence
  const stepInterval = Math.max(2, Math.floor(maxNum / targetClues));
  for (let n = stepInterval; n < maxNum && keptNumbers.size < targetClues; n += stepInterval) {
    keptNumbers.add(n);
  }
  const pool = shuffleInPlace(Array.from({ length: maxNum - 2 }, (_, i) => i + 2));
  for (const n of pool) {
    if (keptNumbers.size >= targetClues) break;
    keptNumbers.add(n);
  }

  const puzzle = solution.map((row, r) =>
    row.map((val, c) => (!activeMask[r][c] ? -1 : keptNumbers.has(val) ? val : 0))
  );

  return {
    rows: size,
    cols: size,
    shape,
    difficulty,
    activeMask,
    puzzle,
    solution,
    maxNum,
    isValidChain: validateHidatoChain(solution, activeMask),
  };
}

// ============================================================================
// 6. SLITHERLINK GENERATOR + CLOSED-LOOP VALIDATOR
// ============================================================================

export interface GeneratedSlitherlink {
  rows: number;
  cols: number;
  difficulty: LogicDifficulty;
  clues: (number | null)[][]; // rows x cols
  hEdges: boolean[][]; // (rows + 1) x cols
  vEdges: boolean[][]; // rows x (cols + 1)
  validClosedLoop: boolean;
}

export function validateSlitherlinkLoop(
  rows: number,
  cols: number,
  hEdges: boolean[][],
  vEdges: boolean[][],
  clues?: (number | null)[][]
): boolean {
  // Every vertex (rows+1 x cols+1) must have degree 0 or 2, at least 4 active edges, and 1 single connected cycle
  let edgeCount = 0;
  let startV: [number, number] | null = null;
  const activeVertices: string[] = [];

  for (let vr = 0; vr <= rows; vr++) {
    for (let vc = 0; vc <= cols; vc++) {
      let deg = 0;
      if (vc > 0 && hEdges[vr][vc - 1]) deg++;
      if (vc < cols && hEdges[vr][vc]) deg++;
      if (vr > 0 && vEdges[vr - 1][vc]) deg++;
      if (vr < rows && vEdges[vr][vc]) deg++;
      if (deg !== 0 && deg !== 2) return false;
      if (deg === 2) {
        edgeCount++;
        activeVertices.push(`${vr},${vc}`);
        if (!startV) startV = [vr, vc];
      }
    }
  }
  if (!startV || edgeCount < 4) return false;

  // Traverse loop from startV to ensure single connected loop
  const visited = new Set<string>();
  let cur: [number, number] = startV;
  while (true) {
    const key = `${cur[0]},${cur[1]}`;
    visited.add(key);
    const [vr, vc] = cur;
    const neighbors: Array<[number, number]> = [];
    if (vc > 0 && hEdges[vr][vc - 1]) neighbors.push([vr, vc - 1]);
    if (vc < cols && hEdges[vr][vc]) neighbors.push([vr, vc + 1]);
    if (vr > 0 && vEdges[vr - 1][vc]) neighbors.push([vr - 1, vc]);
    if (vr < rows && vEdges[vr][vc]) neighbors.push([vr + 1, vc]);
    const next = neighbors.find(([nr, nc]) => !visited.has(`${nr},${nc}`));
    if (!next) break;
    cur = next;
  }
  if (visited.size !== activeVertices.length) return false;

  // Check clues if provided
  if (clues) {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const clue = clues[r][c];
        if (clue === null) continue;
        const sum =
          Number(hEdges[r][c]) +
          Number(hEdges[r + 1][c]) +
          Number(vEdges[r][c]) +
          Number(vEdges[r][c + 1]);
        if (sum !== clue) return false;
      }
    }
  }
  return true;
}

export function generateSlitherlink(
  rows = 5,
  cols = 5,
  difficulty: LogicDifficulty = 'medium'
): GeneratedSlitherlink {
  const safeR = Math.max(4, Math.min(9, rows));
  const safeC = Math.max(4, Math.min(9, cols));

  // Grow a simply-connected interior region without holes so its boundary is ALWAYS a valid single loop
  const inside = Array.from({ length: safeR }, () => Array(safeC).fill(false));
  const startR = cryptoRandomInt(safeR);
  const startC = cryptoRandomInt(safeC);
  inside[startR][startC] = true;
  const targetInside = Math.max(3, Math.round(safeR * safeC * (0.4 + cryptoRandomInt(22) / 100)));

  const isOutsideConnected = (): boolean => {
    // Pad grid by 1 outside frame to verify all !inside cells reach border without interior pockets/holes
    const vis = Array.from({ length: safeR + 2 }, () => Array(safeC + 2).fill(false));
    const q: Array<[number, number]> = [[0, 0]];
    vis[0][0] = true;
    while (q.length > 0) {
      const [pr, pc] = q.shift()!;
      for (const [dr, dc] of [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ]) {
        const nr = pr + dr;
        const nc = pc + dc;
        if (nr < 0 || nr >= safeR + 2 || nc < 0 || nc >= safeC + 2 || vis[nr][nc]) continue;
        const gr = nr - 1;
        const gc = nc - 1;
        if (gr >= 0 && gr < safeR && gc >= 0 && gc < safeC && inside[gr][gc]) continue;
        vis[nr][nc] = true;
        q.push([nr, nc]);
      }
    }
    for (let r = 0; r < safeR; r++) {
      for (let c = 0; c < safeC; c++) {
        if (!inside[r][c] && !vis[r + 1][c + 1]) return false; // hole found!
      }
    }
    return true;
  };

  let insideCount = 1;
  for (let iter = 0; iter < safeR * safeC * 6 && insideCount < targetInside; iter++) {
    const frontier: Array<[number, number]> = [];
    for (let r = 0; r < safeR; r++) {
      for (let c = 0; c < safeC; c++) {
        if (inside[r][c]) continue;
        const adj = [
          r > 0 && inside[r - 1][c],
          r + 1 < safeR && inside[r + 1][c],
          c > 0 && inside[r][c - 1],
          c + 1 < safeC && inside[r][c + 1],
        ].filter(Boolean).length;
        // Avoid pinch vertices (diagonal touch without shared orthogonal neighbor)
        const diagTouch =
          (r > 0 && c > 0 && inside[r - 1][c - 1] && !inside[r - 1][c] && !inside[r][c - 1]) ||
          (r > 0 && c + 1 < safeC && inside[r - 1][c + 1] && !inside[r - 1][c] && !inside[r][c + 1]) ||
          (r + 1 < safeR && c > 0 && inside[r + 1][c - 1] && !inside[r + 1][c] && !inside[r][c - 1]) ||
          (r + 1 < safeR && c + 1 < safeC && inside[r + 1][c + 1] && !inside[r + 1][c] && !inside[r][c + 1]);
        if (adj >= 1 && !diagTouch) frontier.push([r, c]);
      }
    }
    if (frontier.length === 0) break;
    const [nr, nc] = frontier[cryptoRandomInt(frontier.length)];
    inside[nr][nc] = true;
    if (isOutsideConnected()) {
      insideCount++;
    } else {
      inside[nr][nc] = false;
    }
  }

  // Extract boundary edges between inside and outside
  const hEdges = Array.from({ length: safeR + 1 }, () => Array(safeC).fill(false));
  const vEdges = Array.from({ length: safeR }, () => Array(safeC + 1).fill(false));

  for (let r = 0; r <= safeR; r++) {
    for (let c = 0; c < safeC; c++) {
      const above = r > 0 ? inside[r - 1][c] : false;
      const below = r < safeR ? inside[r][c] : false;
      hEdges[r][c] = above !== below;
    }
  }
  for (let r = 0; r < safeR; r++) {
    for (let c = 0; c <= safeC; c++) {
      const left = c > 0 ? inside[r][c - 1] : false;
      const right = c < safeC ? inside[r][c] : false;
      vEdges[r][c] = left !== right;
    }
  }

  const clueDensity = difficulty === 'easy' ? 0.72 : difficulty === 'medium' ? 0.56 : 0.44;
  const clues: (number | null)[][] = Array.from({ length: safeR }, (_, r) =>
    Array.from({ length: safeC }, (_, c) => {
      const fullCount =
        Number(hEdges[r][c]) +
        Number(hEdges[r + 1][c]) +
        Number(vEdges[r][c]) +
        Number(vEdges[r][c + 1]);
      return cryptoRandomInt(100) < clueDensity * 100 ? fullCount : null;
    })
  );

  return {
    rows: safeR,
    cols: safeC,
    difficulty,
    clues,
    hEdges,
    vEdges,
    validClosedLoop: validateSlitherlinkLoop(safeR, safeC, hEdges, vEdges, clues),
  };
}

// ============================================================================
// 7. HASHI / BRIDGES GENERATOR + CONNECTIVITY & UNIQUENESS VALIDATOR
// ============================================================================

export interface HashiIsland {
  id: number;
  r: number;
  c: number;
  requiredBridges: number;
}

export interface HashiBridge {
  aId: number;
  bId: number;
  count: 1 | 2;
  orientation: 'H' | 'V';
}

export interface GeneratedHashi {
  size: number;
  difficulty: LogicDifficulty;
  islands: HashiIsland[];
  solutionBridges: HashiBridge[];
  isConnected: boolean;
  uniqueSolution: boolean;
}

export function validateHashiGraph(islands: HashiIsland[], bridges: HashiBridge[]): boolean {
  if (islands.length === 0) return false;
  const degrees = new Map<number, number>();
  const adj = new Map<number, number[]>();
  islands.forEach((isl) => {
    degrees.set(isl.id, 0);
    adj.set(isl.id, []);
  });

  for (const br of bridges) {
    degrees.set(br.aId, (degrees.get(br.aId) || 0) + br.count);
    degrees.set(br.bId, (degrees.get(br.bId) || 0) + br.count);
    adj.get(br.aId)?.push(br.bId);
    adj.get(br.bId)?.push(br.aId);
  }

  for (const isl of islands) {
    if ((degrees.get(isl.id) || 0) !== isl.requiredBridges) return false;
  }

  // BFS connectivity check
  const visited = new Set<number>([islands[0].id]);
  const q = [islands[0].id];
  while (q.length > 0) {
    const cur = q.shift()!;
    for (const nxt of adj.get(cur) || []) {
      if (!visited.has(nxt)) {
        visited.add(nxt);
        q.push(nxt);
      }
    }
  }
  return visited.size === islands.length;
}

interface HashiPotentialEdge {
  idx: number;
  aId: number;
  bId: number;
  orientation: 'H' | 'V';
  crossingIndices: number[];
}

function buildPotentialHashiEdges(islands: HashiIsland[]): HashiPotentialEdge[] {
  const byId = new Map(islands.map((i) => [i.id, i]));
  const edges: HashiPotentialEdge[] = [];

  for (let i = 0; i < islands.length; i++) {
    const a = islands[i];
    // Nearest right neighbor on same row
    const rightCandidates = islands.filter((b) => b.r === a.r && b.c > a.c).sort((x, y) => x.c - y.c);
    if (rightCandidates.length > 0) {
      edges.push({
        idx: edges.length,
        aId: a.id,
        bId: rightCandidates[0].id,
        orientation: 'H',
        crossingIndices: [],
      });
    }
    // Nearest bottom neighbor on same col
    const downCandidates = islands.filter((b) => b.c === a.c && b.r > a.r).sort((x, y) => x.r - y.r);
    if (downCandidates.length > 0) {
      edges.push({
        idx: edges.length,
        aId: a.id,
        bId: downCandidates[0].id,
        orientation: 'V',
        crossingIndices: [],
      });
    }
  }

  for (let i = 0; i < edges.length; i++) {
    for (let j = i + 1; j < edges.length; j++) {
      const e1 = edges[i];
      const e2 = edges[j];
      if (e1.orientation === e2.orientation) continue;
      const h = e1.orientation === 'H' ? e1 : e2;
      const v = e1.orientation === 'V' ? e1 : e2;
      const ha = byId.get(h.aId)!;
      const hb = byId.get(h.bId)!;
      const va = byId.get(v.aId)!;
      const vb = byId.get(v.bId)!;
      if (va.c > ha.c && va.c < hb.c && ha.r > va.r && ha.r < vb.r) {
        h.crossingIndices.push(v.idx);
        v.crossingIndices.push(h.idx);
      }
    }
  }
  return edges;
}

export function countHashiSolutions(islands: HashiIsland[], limit = 2): number {
  const potential = buildPotentialHashiEdges(islands);
  const edgeIncident = new Map<number, number[]>();
  islands.forEach((isl) => edgeIncident.set(isl.id, []));
  potential.forEach((e) => {
    edgeIncident.get(e.aId)!.push(e.idx);
    edgeIncident.get(e.bId)!.push(e.idx);
  });

  const assigned = Array(potential.length).fill(0); // 0, 1, 2 bridges
  let solCount = 0;

  function canProceed(edgeIdx: number): boolean {
    // Check island degree feasibility across touched islands
    for (const isl of islands) {
      const inc = edgeIncident.get(isl.id) || [];
      let sum = 0;
      let maxRemaining = 0;
      for (const ei of inc) {
        if (ei <= edgeIdx) sum += assigned[ei];
        else {
          const crossed = potential[ei].crossingIndices.some((ci) => ci <= edgeIdx && assigned[ci] > 0);
          if (!crossed) maxRemaining += 2;
        }
      }
      if (sum > isl.requiredBridges || sum + maxRemaining < isl.requiredBridges) return false;
    }
    return true;
  }

  function backtrack(edgeIdx: number) {
    if (solCount >= limit) return;
    if (edgeIdx === potential.length) {
      const bridges: HashiBridge[] = potential
        .filter((_, idx) => assigned[idx] > 0)
        .map((e, idx) => ({
          aId: e.aId,
          bId: e.bId,
          count: assigned[e.idx] as 1 | 2,
          orientation: e.orientation,
        }));
      if (validateHashiGraph(islands, bridges)) solCount++;
      return;
    }

    const e = potential[edgeIdx];
    const hasCrossing = e.crossingIndices.some((ci) => ci < edgeIdx && assigned[ci] > 0);
    const maxVal = hasCrossing ? 0 : 2;

    for (let v = 0; v <= maxVal; v++) {
      assigned[edgeIdx] = v;
      if (canProceed(edgeIdx)) backtrack(edgeIdx + 1);
      assigned[edgeIdx] = 0;
      if (solCount >= limit) return;
    }
  }

  backtrack(0);
  return solCount;
}

export function generateHashi(size: 6 | 7 | 8 = 7, difficulty: LogicDifficulty = 'medium'): GeneratedHashi {
  const targetIslands =
    difficulty === 'easy'
      ? Math.max(6, size)
      : difficulty === 'medium'
      ? Math.max(8, size + 2)
      : Math.max(10, size + 4);

  for (let attempt = 0; attempt < 90; attempt++) {
    const startR = cryptoRandomInt(size);
    const startC = cryptoRandomInt(size);
    const islands: HashiIsland[] = [{ id: 1, r: startR, c: startC, requiredBridges: 0 }];
    const bridges: HashiBridge[] = [];
    const occupied = Array.from({ length: size }, () => Array(size).fill(false));
    occupied[startR][startC] = true;

    const addBridgeSegmentCells = (a: HashiIsland, b: HashiIsland) => {
      if (a.r === b.r) {
        const minC = Math.min(a.c, b.c);
        const maxC = Math.max(a.c, b.c);
        for (let c = minC; c <= maxC; c++) occupied[a.r][c] = true;
      } else {
        const minR = Math.min(a.r, b.r);
        const maxR = Math.max(a.r, b.r);
        for (let r = minR; r <= maxR; r++) occupied[r][a.c] = true;
      }
    };

    for (let grow = 0; grow < targetIslands * 6 && islands.length < targetIslands; grow++) {
      const parent = islands[cryptoRandomInt(islands.length)];
      const dirs = shuffleInPlace([
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ]);
      for (const [dr, dc] of dirs) {
        const step = 2 + cryptoRandomInt(Math.max(1, size - 3));
        const nr = parent.r + dr * step;
        const nc = parent.c + dc * step;
        if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
        // Ensure no islands adjacent directly (distance >= 2) and path clear
        let clear = !occupied[nr][nc];
        for (let ar = Math.max(0, nr - 1); ar <= Math.min(size - 1, nr + 1) && clear; ar++) {
          for (let ac = Math.max(0, nc - 1); ac <= Math.min(size - 1, nc + 1); ac++) {
            if (islands.some((i) => i.r === ar && i.c === ac)) {
              clear = false;
              break;
            }
          }
        }
        if (clear) {
          // Check intermediate cells aren't occupied
          for (let s = 1; s < step; s++) {
            if (occupied[parent.r + dr * s][parent.c + dc * s]) {
              clear = false;
              break;
            }
          }
        }
        if (!clear) continue;

        const nextId = islands.length + 1;
        const child: HashiIsland = { id: nextId, r: nr, c: nc, requiredBridges: 0 };
        islands.push(child);
        const mult: 1 | 2 = cryptoRandomInt(100) < 42 ? 2 : 1;
        bridges.push({
          aId: parent.id,
          bId: child.id,
          count: mult,
          orientation: dr === 0 ? 'H' : 'V',
        });
        addBridgeSegmentCells(parent, child);
        break;
      }
    }

    if (islands.length < 5) continue;

    // Assign island sums strictly from bridges
    const deg = new Map<number, number>();
    bridges.forEach((b) => {
      deg.set(b.aId, (deg.get(b.aId) || 0) + b.count);
      deg.set(b.bId, (deg.get(b.bId) || 0) + b.count);
    });
    islands.forEach((isl) => {
      isl.requiredBridges = deg.get(isl.id) || 0;
    });

    const solCount = countHashiSolutions(islands, 2);
    if (solCount === 1 || attempt === 89) {
      return {
        size,
        difficulty,
        islands,
        solutionBridges: bridges,
        isConnected: validateHashiGraph(islands, bridges),
        uniqueSolution: solCount === 1,
      };
    }
  }

  throw new Error('Could not generate Hashi puzzle');
}
