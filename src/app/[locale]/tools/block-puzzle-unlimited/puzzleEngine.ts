export type GameMode = '8x8' | '10x10' | 'daily';

export type PieceColor =
  'cyan' | 'blue' | 'emerald' | 'amber' | 'rose' | 'violet' | 'orange' | 'teal';

export type BoardGrid = (PieceColor | null)[][];

export interface PieceDefinition {
  id: string;
  matrix: number[][];
  color: PieceColor;
  weight: number;
  isLarge?: boolean;
}

export interface TrayPiece {
  uid: string;
  shapeId: string;
  matrix: number[][];
  color: PieceColor;
  cells: number;
}

export interface PlacementOutcome {
  nextBoard: BoardGrid;
  clearedRows: number[];
  clearedCols: number[];
  totalClearedLines: number;
  cellsPlaced: number;
  pointsEarned: number;
  allClearBonus: boolean;
  nextCombo: number;
}

export interface GameSnapshot {
  board: BoardGrid;
  tray: (TrayPiece | null)[];
  score: number;
  combo: number;
  bestCombo: number;
  linesCleared: number;
  piecesPlaced: number;
  rngState: number;
  trayCounter: number;
}

export const PIECE_PALETTE: Record<
  PieceColor,
  { fill: string; highlight: string; border: string; glow: string }
> = {
  cyan: {
    fill: '#06b6d4',
    highlight: '#67e8f9',
    border: '#0e7490',
    glow: 'rgba(6, 182, 212, 0.35)',
  },
  blue: {
    fill: '#3b82f6',
    highlight: '#93c5fd',
    border: '#1d4ed8',
    glow: 'rgba(59, 130, 246, 0.35)',
  },
  emerald: {
    fill: '#10b981',
    highlight: '#6ee7b7',
    border: '#047857',
    glow: 'rgba(16, 185, 129, 0.35)',
  },
  amber: {
    fill: '#f59e0b',
    highlight: '#fcd34d',
    border: '#b45309',
    glow: 'rgba(245, 158, 11, 0.35)',
  },
  rose: {
    fill: '#f43f5e',
    highlight: '#fda4af',
    border: '#be123c',
    glow: 'rgba(244, 63, 94, 0.35)',
  },
  violet: {
    fill: '#8b5cf6',
    highlight: '#c4b5fd',
    border: '#6d28d9',
    glow: 'rgba(139, 92, 246, 0.35)',
  },
  orange: {
    fill: '#f97316',
    highlight: '#fdba74',
    border: '#c2410c',
    glow: 'rgba(249, 115, 22, 0.35)',
  },
  teal: {
    fill: '#14b8a6',
    highlight: '#5eead4',
    border: '#0f766e',
    glow: 'rgba(20, 184, 166, 0.35)',
  },
};

export const PIECE_CATALOG: PieceDefinition[] = [
  // Single & short bars
  { id: 'dot_1', matrix: [[1]], color: 'amber', weight: 4 },
  { id: 'bar_2h', matrix: [[1, 1]], color: 'cyan', weight: 6 },
  { id: 'bar_2v', matrix: [[1], [1]], color: 'cyan', weight: 6 },
  { id: 'bar_3h', matrix: [[1, 1, 1]], color: 'blue', weight: 5 },
  { id: 'bar_3v', matrix: [[1], [1], [1]], color: 'blue', weight: 5 },
  { id: 'bar_4h', matrix: [[1, 1, 1, 1]], color: 'violet', weight: 3 },
  { id: 'bar_4v', matrix: [[1], [1], [1], [1]], color: 'violet', weight: 3 },
  { id: 'bar_5h', matrix: [[1, 1, 1, 1, 1]], color: 'rose', weight: 2, isLarge: true },
  { id: 'bar_5v', matrix: [[1], [1], [1], [1], [1]], color: 'rose', weight: 2, isLarge: true },

  // Squares
  {
    id: 'sq_2x2',
    matrix: [
      [1, 1],
      [1, 1],
    ],
    color: 'emerald',
    weight: 6,
  },
  {
    id: 'sq_3x3',
    matrix: [
      [1, 1, 1],
      [1, 1, 1],
      [1, 1, 1],
    ],
    color: 'orange',
    weight: 2,
    isLarge: true,
  },

  // Small 2x2 corners
  {
    id: 'corner_tl',
    matrix: [
      [1, 1],
      [1, 0],
    ],
    color: 'teal',
    weight: 4,
  },
  {
    id: 'corner_tr',
    matrix: [
      [1, 1],
      [0, 1],
    ],
    color: 'teal',
    weight: 4,
  },
  {
    id: 'corner_bl',
    matrix: [
      [1, 0],
      [1, 1],
    ],
    color: 'teal',
    weight: 4,
  },
  {
    id: 'corner_br',
    matrix: [
      [0, 1],
      [1, 1],
    ],
    color: 'teal',
    weight: 4,
  },

  // 3x2 L shapes
  {
    id: 'l_3a',
    matrix: [
      [1, 0],
      [1, 0],
      [1, 1],
    ],
    color: 'amber',
    weight: 3,
  },
  {
    id: 'l_3b',
    matrix: [
      [0, 1],
      [0, 1],
      [1, 1],
    ],
    color: 'amber',
    weight: 3,
  },
  {
    id: 'l_3c',
    matrix: [
      [1, 1, 1],
      [1, 0, 0],
    ],
    color: 'orange',
    weight: 3,
  },
  {
    id: 'l_3d',
    matrix: [
      [1, 1, 1],
      [0, 0, 1],
    ],
    color: 'orange',
    weight: 3,
  },

  // 3x3 big corners
  {
    id: 'big_l1',
    matrix: [
      [1, 0, 0],
      [1, 0, 0],
      [1, 1, 1],
    ],
    color: 'rose',
    weight: 2,
    isLarge: true,
  },
  {
    id: 'big_l2',
    matrix: [
      [0, 0, 1],
      [0, 0, 1],
      [1, 1, 1],
    ],
    color: 'rose',
    weight: 2,
    isLarge: true,
  },
  {
    id: 'big_l3',
    matrix: [
      [1, 1, 1],
      [1, 0, 0],
      [1, 0, 0],
    ],
    color: 'violet',
    weight: 2,
    isLarge: true,
  },
  {
    id: 'big_l4',
    matrix: [
      [1, 1, 1],
      [0, 0, 1],
      [0, 0, 1],
    ],
    color: 'violet',
    weight: 2,
    isLarge: true,
  },

  // T shapes & Z shapes
  {
    id: 't_up',
    matrix: [
      [0, 1, 0],
      [1, 1, 1],
    ],
    color: 'blue',
    weight: 3,
  },
  {
    id: 't_down',
    matrix: [
      [1, 1, 1],
      [0, 1, 0],
    ],
    color: 'blue',
    weight: 3,
  },
  {
    id: 't_left',
    matrix: [
      [0, 1],
      [1, 1],
      [0, 1],
    ],
    color: 'cyan',
    weight: 3,
  },
  {
    id: 't_right',
    matrix: [
      [1, 0],
      [1, 1],
      [1, 0],
    ],
    color: 'cyan',
    weight: 3,
  },
  {
    id: 'z_a',
    matrix: [
      [1, 1, 0],
      [0, 1, 1],
    ],
    color: 'emerald',
    weight: 2,
  },
  {
    id: 'z_b',
    matrix: [
      [0, 1, 1],
      [1, 1, 0],
    ],
    color: 'emerald',
    weight: 2,
  },
];

export function countMatrixCells(matrix: number[][]): number {
  let count = 0;
  for (const row of matrix) {
    for (const val of row) {
      if (val === 1) count += 1;
    }
  }
  return count;
}

export function createEmptyBoard(size: number): BoardGrid {
  return Array.from({ length: size }, () => Array<PieceColor | null>(size).fill(null));
}

export function cloneBoard(board: BoardGrid): BoardGrid {
  return board.map((row) => [...row]);
}

export function nextPrng(state: number): { value: number; nextState: number } {
  let t = (state + 0x6d2b79f5) | 0;
  const nextState = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, nextState };
}

export function hashSeedString(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getUtcDateKey(date: Date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function generateTray(
  rngState: number,
  trayCounter: number
): { tray: TrayPiece[]; nextRngState: number } {
  let state = rngState;
  const picked: TrayPiece[] = [];
  let hasLargePiece = false;

  for (let slot = 0; slot < 3; slot += 1) {
    const pool = hasLargePiece ? PIECE_CATALOG.filter((p) => !p.isLarge) : PIECE_CATALOG;
    const totalWeight = pool.reduce((sum, item) => sum + item.weight, 0);
    const roll = nextPrng(state);
    state = roll.nextState;

    let threshold = roll.value * totalWeight;
    let chosen = pool[pool.length - 1];
    for (const candidate of pool) {
      threshold -= candidate.weight;
      if (threshold <= 0) {
        chosen = candidate;
        break;
      }
    }

    if (chosen.isLarge) {
      hasLargePiece = true;
    }

    picked.push({
      uid: `p-${trayCounter}-${slot}-${chosen.id}`,
      shapeId: chosen.id,
      matrix: chosen.matrix,
      color: chosen.color,
      cells: countMatrixCells(chosen.matrix),
    });
  }

  return { tray: picked, nextRngState: state };
}

export function canPlacePiece(
  board: BoardGrid,
  piece: Pick<TrayPiece, 'matrix'>,
  anchorRow: number,
  anchorCol: number
): boolean {
  const size = board.length;
  const rows = piece.matrix.length;
  const cols = piece.matrix[0]?.length ?? 0;

  if (anchorRow < 0 || anchorCol < 0 || anchorRow + rows > size || anchorCol + cols > size) {
    return false;
  }

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      if (piece.matrix[r][c] === 1 && board[anchorRow + r][anchorCol + c] !== null) {
        return false;
      }
    }
  }
  return true;
}

export function getClearPreview(
  board: BoardGrid,
  piece: Pick<TrayPiece, 'matrix'>,
  anchorRow: number,
  anchorCol: number
): { rows: number[]; cols: number[] } {
  if (!canPlacePiece(board, piece, anchorRow, anchorCol)) {
    return { rows: [], cols: [] };
  }

  const size = board.length;
  const simulated = cloneBoard(board);
  for (let r = 0; r < piece.matrix.length; r += 1) {
    for (let c = 0; c < piece.matrix[0].length; c += 1) {
      if (piece.matrix[r][c] === 1) {
        simulated[anchorRow + r][anchorCol + c] = 'cyan';
      }
    }
  }

  const rows: number[] = [];
  const cols: number[] = [];

  for (let r = 0; r < size; r += 1) {
    if (simulated[r].every((cell) => cell !== null)) {
      rows.push(r);
    }
  }

  for (let c = 0; c < size; c += 1) {
    let full = true;
    for (let r = 0; r < size; r += 1) {
      if (simulated[r][c] === null) {
        full = false;
        break;
      }
    }
    if (full) {
      cols.push(c);
    }
  }

  return { rows, cols };
}

export function applyPlacement(
  board: BoardGrid,
  piece: TrayPiece,
  anchorRow: number,
  anchorCol: number,
  currentCombo: number
): PlacementOutcome | null {
  if (!canPlacePiece(board, piece, anchorRow, anchorCol)) {
    return null;
  }

  const size = board.length;
  const nextBoard = cloneBoard(board);

  for (let r = 0; r < piece.matrix.length; r += 1) {
    for (let c = 0; c < piece.matrix[0].length; c += 1) {
      if (piece.matrix[r][c] === 1) {
        nextBoard[anchorRow + r][anchorCol + c] = piece.color;
      }
    }
  }

  const clearedRows: number[] = [];
  const clearedCols: number[] = [];

  for (let r = 0; r < size; r += 1) {
    if (nextBoard[r].every((cell) => cell !== null)) {
      clearedRows.push(r);
    }
  }

  for (let c = 0; c < size; c += 1) {
    let full = true;
    for (let r = 0; r < size; r += 1) {
      if (nextBoard[r][c] === null) {
        full = false;
        break;
      }
    }
    if (full) {
      clearedCols.push(c);
    }
  }

  for (const r of clearedRows) {
    for (let c = 0; c < size; c += 1) {
      nextBoard[r][c] = null;
    }
  }

  for (const c of clearedCols) {
    for (let r = 0; r < size; r += 1) {
      nextBoard[r][c] = null;
    }
  }

  const totalClearedLines = clearedRows.length + clearedCols.length;
  const nextCombo = totalClearedLines > 0 ? currentCombo + 1 : 0;

  let allClearBonus = false;
  if (totalClearedLines > 0) {
    allClearBonus = nextBoard.every((row) => row.every((cell) => cell === null));
  }

  const lineBase =
    totalClearedLines > 0 ? totalClearedLines * totalClearedLines * size * nextCombo : 0;
  const bonusPoints = allClearBonus ? 250 : 0;
  const pointsEarned = piece.cells + lineBase + bonusPoints;

  return {
    nextBoard,
    clearedRows,
    clearedCols,
    totalClearedLines,
    cellsPlaced: piece.cells,
    pointsEarned,
    allClearBonus,
    nextCombo,
  };
}

export function hasAnyValidMove(board: BoardGrid, tray: (TrayPiece | null)[]): boolean {
  const size = board.length;
  for (const piece of tray) {
    if (!piece) continue;
    const maxRow = size - piece.matrix.length;
    const maxCol = size - (piece.matrix[0]?.length ?? 0);
    for (let r = 0; r <= maxRow; r += 1) {
      for (let c = 0; c <= maxCol; c += 1) {
        if (canPlacePiece(board, piece, r, c)) {
          return true;
        }
      }
    }
  }
  return false;
}
