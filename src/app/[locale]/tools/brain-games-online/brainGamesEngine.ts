export type Difficulty = 'kids' | 'adults' | 'genius';
export type BrainMode = 'daily' | 'unlimited';
export type CognitiveCategory = 'focus' | 'memory' | 'logic' | 'speed';

export type ColorId = 'red' | 'blue' | 'green' | 'yellow' | 'purple' | 'orange';

export interface ColorOption {
  id: ColorId;
  hex: string;
}

export const BRAIN_COLORS: ColorOption[] = [
  { id: 'red', hex: '#ef4444' },
  { id: 'blue', hex: '#3b82f6' },
  { id: 'green', hex: '#10b981' },
  { id: 'yellow', hex: '#eab308' },
  { id: 'purple', hex: '#a855f7' },
  { id: 'orange', hex: '#f97316' },
];

export function seededRng(seedStr: string): () => number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRng<T>(arr: T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Effective tier combines starting difficulty + current progressive level (1, 2, 3...) */
function getEffectiveTier(difficulty: Difficulty, level: number): number {
  const base = difficulty === 'kids' ? 0 : difficulty === 'adults' ? 2 : 4;
  return base + Math.max(0, level - 1);
}

// 1. FOCUS (Stroop Color Challenge)
export interface StroopQuestion {
  wordColor: ColorId;
  inkColor: ColorId;
  inkHex: string;
  options: ColorOption[];
}

export function generateStroopQuestion(
  difficulty: Difficulty,
  rng: () => number,
  level = 1
): StroopQuestion {
  const tier = getEffectiveTier(difficulty, level);
  const poolSize = tier <= 1 ? 4 : tier <= 3 ? 5 : 6;
  const pool = BRAIN_COLORS.slice(0, poolSize);
  const ink = pool[Math.floor(rng() * pool.length)];

  // At tier 0 (Kids Level 1), allow occasional matching; higher tiers force Stroop mismatch
  let word = pool[Math.floor(rng() * pool.length)];
  if (tier >= 1 && word.id === ink.id) {
    const others = pool.filter((c) => c.id !== ink.id);
    word = others[Math.floor(rng() * others.length)];
  }

  const distractors = shuffleWithRng(
    pool.filter((c) => c.id !== ink.id),
    rng
  ).slice(0, 3);
  const options = shuffleWithRng([ink, ...distractors], rng);

  return {
    wordColor: word.id,
    inkColor: ink.id,
    inkHex: ink.hex,
    options,
  };
}

// 2. MEMORY (Visual Pattern Matrix)
export interface MemoryPuzzle {
  gridSize: number;
  targets: number[];
  previewMs: number;
}

export function generateMemoryPuzzle(
  difficulty: Difficulty,
  level: number,
  rng: () => number
): MemoryPuzzle {
  const tier = getEffectiveTier(difficulty, level);

  // Auto-expand grid as level climbs: 3x3 -> 4x4 -> 5x5
  const gridSize = tier <= 1 ? 3 : tier <= 4 ? 4 : 5;
  const totalCells = gridSize * gridSize;
  const targetCount = Math.min(totalCells - 3, 3 + Math.floor(tier * 0.9));

  const indices = Array.from({ length: totalCells }, (_, i) => i);
  const targets = shuffleWithRng(indices, rng).slice(0, targetCount);
  const previewMs = Math.max(900, 2200 - tier * 150);

  return {
    gridSize,
    targets,
    previewMs,
  };
}

// 3. LOGIC (Number & Pattern Sequences)
export interface LogicQuestion {
  sequence: string[];
  answer: string;
  options: string[];
}

export function generateLogicQuestion(
  difficulty: Difficulty,
  rng: () => number,
  level = 1
): LogicQuestion {
  const tier = getEffectiveTier(difficulty, level);
  const maxPatternType = tier <= 1 ? 2 : tier <= 3 ? 3 : 4;
  const patternType = Math.floor(rng() * maxPatternType);
  let nums: number[] = [];

  if (patternType === 0) {
    const start = Math.floor(rng() * (10 + tier * 5)) + 1;
    const step = Math.floor(rng() * (4 + tier * 2)) + 2;
    nums = Array.from({ length: 5 }, (_, i) => start + i * step);
  } else if (patternType === 1) {
    const start = Math.floor(rng() * 10) + 1;
    const mult = tier <= 2 ? 1 : Math.floor(rng() * 2) + 1;
    nums = [start];
    for (let i = 1; i < 5; i++) {
      nums.push(nums[i - 1] + i * mult);
    }
  } else if (patternType === 2) {
    const start = Math.floor(rng() * 4) + 1;
    const ratio = tier >= 5 ? (rng() > 0.5 ? 3 : 2) : 2;
    nums = [start];
    for (let i = 1; i < 5; i++) {
      nums.push(nums[i - 1] * ratio);
    }
  } else {
    if (rng() > 0.5) {
      const a = Math.floor(rng() * 5) + 1;
      const b = Math.floor(rng() * 5) + 2;
      nums = [a, b, a + b, b + (a + b), a + b + (b + (a + b))];
    } else {
      const start = Math.floor(rng() * 15) + 10;
      const up = Math.floor(rng() * (5 + tier)) + 4;
      const down = Math.floor(rng() * 3) + 1;
      nums = [
        start,
        start + up,
        start + up - down,
        start + 2 * up - down,
        start + 2 * up - 2 * down,
      ];
    }
  }

  const answerNum = nums[4];
  const sequence = [...nums.slice(0, 4).map(String), '?'];

  const wrongSet = new Set<number>();
  const offsets = [-6, -4, -3, -2, -1, 1, 2, 3, 4, 6, 8, 10];
  for (const off of shuffleWithRng(offsets, rng)) {
    const candidate = answerNum + off;
    if (candidate >= 0 && candidate !== answerNum) {
      wrongSet.add(candidate);
    }
    if (wrongSet.size === 3) break;
  }

  const options = shuffleWithRng([String(answerNum), ...Array.from(wrongSet).map(String)], rng);
  return {
    sequence,
    answer: String(answerNum),
    options,
  };
}

// 4. SPEED (Quick Mental Math)
export interface SpeedQuestion {
  prompt: string;
  answer: number;
  options: number[];
}

export function generateSpeedQuestion(
  difficulty: Difficulty,
  rng: () => number,
  level = 1
): SpeedQuestion {
  const tier = getEffectiveTier(difficulty, level);
  const ops = tier <= 1 ? ['+', '-'] : tier <= 3 ? ['+', '-', '×'] : ['+', '-', '×', '÷'];
  const op = ops[Math.floor(rng() * ops.length)];

  let a = 0;
  let b = 0;
  let answer = 0;

  if (op === '+') {
    const max = 12 + tier * 15;
    a = Math.floor(rng() * max) + 2;
    b = Math.floor(rng() * max) + 2;
    answer = a + b;
  } else if (op === '-') {
    const max = 15 + tier * 18;
    a = Math.floor(rng() * max) + 10;
    b = Math.floor(rng() * (a - 1)) + 1;
    answer = a - b;
  } else if (op === '×') {
    const maxA = Math.min(25, 8 + tier * 2);
    const maxB = Math.min(18, 6 + tier * 2);
    a = Math.floor(rng() * maxA) + 2;
    b = Math.floor(rng() * maxB) + 2;
    answer = a * b;
  } else {
    b = Math.floor(rng() * Math.min(15, 6 + tier)) + 2;
    answer = Math.floor(rng() * Math.min(20, 8 + tier * 2)) + 2;
    a = b * answer;
  }

  const wrongSet = new Set<number>();
  const deltas = [-10, -5, -3, -2, -1, 1, 2, 3, 5, 10];
  for (const d of shuffleWithRng(deltas, rng)) {
    const cand = answer + d;
    if (cand >= 0 && cand !== answer) {
      wrongSet.add(cand);
    }
    if (wrongSet.size === 3) break;
  }

  return {
    prompt: `${a} ${op} ${b} = ?`,
    answer,
    options: shuffleWithRng([answer, ...Array.from(wrongSet)], rng),
  };
}
