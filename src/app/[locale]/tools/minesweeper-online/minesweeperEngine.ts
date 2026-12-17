export type MinesweeperMode = 'beginner' | 'intermediate' | 'expert' | 'endless' | 'infinite1000';

export interface BoundedCell {
  row: number;
  col: number;
  isMine: boolean;
  isRevealed: boolean;
  isFlagged: boolean;
  adjacent: number;
  exploded?: boolean;
}

export interface BoundedBoardConfig {
  rows: number;
  cols: number;
  mines: number;
}

export interface InfiniteWorldState {
  seed: number;
  startX: number;
  startY: number;
  initialized: boolean;
  revealed: Set<string>;
  flagged: Set<string>;
  explodedKey: string | null;
  score: number;
  minesDefused: number;
}

export const INFINITE_WORLD_SIZE = 1000;
export const INFINITE_VIEW_COLS = 14;
export const INFINITE_VIEW_ROWS = 12;

export function getModeConfig(mode: MinesweeperMode, endlessStage = 1): BoundedBoardConfig {
  switch (mode) {
    case 'beginner':
      return { rows: 9, cols: 9, mines: 10 };
    case 'intermediate':
      return { rows: 16, cols: 16, mines: 40 };
    case 'expert':
      return { rows: 16, cols: 30, mines: 99 };
    case 'endless': {
      const s = Math.max(1, endlessStage);
      const rows = Math.min(20, 7 + Math.floor((s - 1) / 2));
      const cols = Math.min(24, 8 + Math.floor(s / 2));
      const total = rows * cols;
      const ratio = Math.min(0.24, 0.12 + (s - 1) * 0.012);
      const mines = Math.max(6, Math.round(total * ratio));
      return { rows, cols, mines };
    }
    default:
      return { rows: 9, cols: 9, mines: 10 };
  }
}

export function createEmptyBoundedGrid(rows: number, cols: number): BoundedCell[][] {
  return Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => ({
      row: r,
      col: c,
      isMine: false,
      isRevealed: false,
      isFlagged: false,
      adjacent: 0,
    }))
  );
}

export function cloneBoundedGrid(grid: BoundedCell[][]): BoundedCell[][] {
  return grid.map((row) => row.map((cell) => ({ ...cell })));
}

function getNeighbors(row: number, col: number, rows: number, cols: number): [number, number][] {
  const out: [number, number][] = [];
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      if (dr === 0 && dc === 0) continue;
      const nr = row + dr;
      const nc = col + dc;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
        out.push([nr, nc]);
      }
    }
  }
  return out;
}

/**
 * Generates mines while guaranteeing a 3x3 safe clearing around the user's first click.
 */
export function populateMinesSafe(
  baseGrid: BoundedCell[][],
  totalMines: number,
  safeRow: number,
  safeCol: number
): BoundedCell[][] {
  const rows = baseGrid.length;
  const cols = baseGrid[0]?.length ?? 0;
  const grid = cloneBoundedGrid(baseGrid);

  const candidates: [number, number][] = [];
  const fallbackCandidates: [number, number][] = [];

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      if (r === safeRow && c === safeCol) continue;
      if (Math.abs(r - safeRow) <= 1 && Math.abs(c - safeCol) <= 1) {
        fallbackCandidates.push([r, c]);
      } else {
        candidates.push([r, c]);
      }
    }
  }

  // Fisher-Yates shuffle on primary candidates
  for (let i = candidates.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = candidates[i];
    candidates[i] = candidates[j];
    candidates[j] = tmp;
  }

  const ordered = candidates.concat(fallbackCandidates);
  const count = Math.min(totalMines, ordered.length);
  for (let i = 0; i < count; i += 1) {
    const [mr, mc] = ordered[i];
    grid[mr][mc].isMine = true;
  }

  // Compute adjacent mine numbers
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      if (grid[r][c].isMine) continue;
      let minesAround = 0;
      for (const [nr, nc] of getNeighbors(r, c, rows, cols)) {
        if (grid[nr][nc].isMine) minesAround += 1;
      }
      grid[r][c].adjacent = minesAround;
    }
  }

  return grid;
}

export function revealBoundedCell(
  currentGrid: BoundedCell[][],
  startRow: number,
  startCol: number
): { nextGrid: BoundedCell[][]; hitMine: boolean; revealedDelta: number } {
  const rows = currentGrid.length;
  const cols = currentGrid[0]?.length ?? 0;
  const target = currentGrid[startRow]?.[startCol];
  if (!target || target.isRevealed || target.isFlagged) {
    return { nextGrid: currentGrid, hitMine: false, revealedDelta: 0 };
  }

  const nextGrid = cloneBoundedGrid(currentGrid);
  if (nextGrid[startRow][startCol].isMine) {
    nextGrid[startRow][startCol].isRevealed = true;
    nextGrid[startRow][startCol].exploded = true;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        if (nextGrid[r][c].isMine) {
          nextGrid[r][c].isRevealed = true;
        }
      }
    }
    return { nextGrid, hitMine: true, revealedDelta: 0 };
  }

  let revealedDelta = 0;
  const queue: [number, number][] = [[startRow, startCol]];
  nextGrid[startRow][startCol].isRevealed = true;
  revealedDelta += 1;

  while (queue.length > 0) {
    const [r, c] = queue.shift()!;
    if (nextGrid[r][c].adjacent !== 0) continue;
    for (const [nr, nc] of getNeighbors(r, c, rows, cols)) {
      const nb = nextGrid[nr][nc];
      if (!nb.isRevealed && !nb.isFlagged && !nb.isMine) {
        nb.isRevealed = true;
        revealedDelta += 1;
        if (nb.adjacent === 0) {
          queue.push([nr, nc]);
        }
      }
    }
  }

  return { nextGrid, hitMine: false, revealedDelta };
}

export function chordBoundedCell(
  currentGrid: BoundedCell[][],
  row: number,
  col: number
): { nextGrid: BoundedCell[][]; hitMine: boolean; revealedDelta: number } {
  const rows = currentGrid.length;
  const cols = currentGrid[0]?.length ?? 0;
  const cell = currentGrid[row]?.[col];
  if (!cell || !cell.isRevealed || cell.adjacent === 0) {
    return { nextGrid: currentGrid, hitMine: false, revealedDelta: 0 };
  }

  const neighbors = getNeighbors(row, col, rows, cols);
  let flagCount = 0;
  for (const [nr, nc] of neighbors) {
    if (currentGrid[nr][nc].isFlagged) flagCount += 1;
  }

  if (flagCount !== cell.adjacent) {
    return { nextGrid: currentGrid, hitMine: false, revealedDelta: 0 };
  }

  let working = currentGrid;
  let totalDelta = 0;
  for (const [nr, nc] of neighbors) {
    const nb = working[nr][nc];
    if (!nb.isRevealed && !nb.isFlagged) {
      const res = revealBoundedCell(working, nr, nc);
      working = res.nextGrid;
      totalDelta += res.revealedDelta;
      if (res.hitMine) {
        return { nextGrid: working, hitMine: true, revealedDelta: totalDelta };
      }
    }
  }

  return { nextGrid: working, hitMine: false, revealedDelta: totalDelta };
}

export function checkBoundedWin(grid: BoundedCell[][]): boolean {
  for (const row of grid) {
    for (const cell of row) {
      if (!cell.isMine && !cell.isRevealed) {
        return false;
      }
    }
  }
  return true;
}

export function findSafeHintCell(grid: BoundedCell[][]): [number, number] | null {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  const zeroChoices: [number, number][] = [];
  const otherChoices: [number, number][] = [];

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const cell = grid[r][c];
      if (!cell.isMine && !cell.isRevealed && !cell.isFlagged) {
        if (cell.adjacent === 0) zeroChoices.push([r, c]);
        else otherChoices.push([r, c]);
      }
    }
  }

  if (zeroChoices.length > 0) {
    return zeroChoices[Math.floor(Math.random() * zeroChoices.length)];
  }
  if (otherChoices.length > 0) {
    return otherChoices[Math.floor(Math.random() * otherChoices.length)];
  }
  return null;
}

// ============================================================================
// Infinite 1000x1000 Sparse Deterministic World Engine (1,000,000 cells)
// ============================================================================

export function coordKey(x: number, y: number): string {
  return `${x},${y}`;
}

export function hashCoords(seed: number, x: number, y: number): number {
  let h = (seed ^ Math.imul(x + 131, 374761393) ^ Math.imul(y + 977, 668265263)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return (h ^ (h >>> 16)) / 4294967296;
}

export function createInfiniteWorld(seed: number): InfiniteWorldState {
  return {
    seed,
    startX: 500,
    startY: 500,
    initialized: false,
    revealed: new Set<string>(),
    flagged: new Set<string>(),
    explodedKey: null,
    score: 0,
    minesDefused: 0,
  };
}

export function isInfiniteMine(world: InfiniteWorldState, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= INFINITE_WORLD_SIZE || y >= INFINITE_WORLD_SIZE) return false;
  if (world.initialized && Math.abs(x - world.startX) <= 1 && Math.abs(y - world.startY) <= 1) {
    return false;
  }
  return hashCoords(world.seed, x, y) < 0.172;
}

export function getInfiniteAdjacent(world: InfiniteWorldState, x: number, y: number): number {
  let count = 0;
  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      if (dx === 0 && dy === 0) continue;
      if (isInfiniteMine(world, x + dx, y + dy)) count += 1;
    }
  }
  return count;
}

export function revealInfiniteCell(
  prev: InfiniteWorldState,
  x: number,
  y: number
): { next: InfiniteWorldState; hitMine: boolean; revealedDelta: number } {
  const key = coordKey(x, y);
  if (prev.revealed.has(key) || prev.flagged.has(key) || prev.explodedKey) {
    return { next: prev, hitMine: false, revealedDelta: 0 };
  }

  const next: InfiniteWorldState = {
    ...prev,
    revealed: new Set(prev.revealed),
    flagged: new Set(prev.flagged),
  };

  if (!next.initialized) {
    next.initialized = true;
    next.startX = x;
    next.startY = y;
  }

  if (isInfiniteMine(next, x, y)) {
    next.explodedKey = key;
    return { next, hitMine: true, revealedDelta: 0 };
  }

  // Bounded BFS flood-fill (up to 320 tiles per click so 1000x1000 world never freezes)
  const queue: [number, number][] = [[x, y]];
  next.revealed.add(key);
  let delta = 1;
  const maxFlood = 320;

  while (queue.length > 0 && delta < maxFlood) {
    const [cx, cy] = queue.shift()!;
    if (getInfiniteAdjacent(next, cx, cy) !== 0) continue;

    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        if (dx === 0 && dy === 0) continue;
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= INFINITE_WORLD_SIZE || ny >= INFINITE_WORLD_SIZE) continue;
        const nKey = coordKey(nx, ny);
        if (!next.revealed.has(nKey) && !next.flagged.has(nKey) && !isInfiniteMine(next, nx, ny)) {
          next.revealed.add(nKey);
          delta += 1;
          if (getInfiniteAdjacent(next, nx, ny) === 0) {
            queue.push([nx, ny]);
          }
        }
      }
    }
  }

  next.score += delta * 10;
  return { next, hitMine: false, revealedDelta: delta };
}

export function chordInfiniteCell(
  prev: InfiniteWorldState,
  x: number,
  y: number
): { next: InfiniteWorldState; hitMine: boolean; revealedDelta: number } {
  const key = coordKey(x, y);
  if (!prev.revealed.has(key) || prev.explodedKey) {
    return { next: prev, hitMine: false, revealedDelta: 0 };
  }

  const adj = getInfiniteAdjacent(prev, x, y);
  if (adj === 0) return { next: prev, hitMine: false, revealedDelta: 0 };

  let flagCount = 0;
  const neighbors: [number, number][] = [];
  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      if (dx === 0 && dy === 0) continue;
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= INFINITE_WORLD_SIZE || ny >= INFINITE_WORLD_SIZE) continue;
      neighbors.push([nx, ny]);
      if (prev.flagged.has(coordKey(nx, ny))) flagCount += 1;
    }
  }

  if (flagCount !== adj) {
    return { next: prev, hitMine: false, revealedDelta: 0 };
  }

  let working = prev;
  let totalDelta = 0;
  for (const [nx, ny] of neighbors) {
    const nKey = coordKey(nx, ny);
    if (!working.revealed.has(nKey) && !working.flagged.has(nKey)) {
      const res = revealInfiniteCell(working, nx, ny);
      working = res.next;
      totalDelta += res.revealedDelta;
      if (res.hitMine) {
        return { next: working, hitMine: true, revealedDelta: totalDelta };
      }
    }
  }

  return { next: working, hitMine: false, revealedDelta: totalDelta };
}
