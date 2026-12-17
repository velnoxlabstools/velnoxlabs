export type ConnectionsMode = 'daily' | 'unlimited' | 'relaxed' | 'custom';

export type GroupDifficulty = 'yellow' | 'green' | 'blue' | 'purple';

export interface CategorySpec {
  id: string;
  difficulty: GroupDifficulty;
}

export interface PuzzleGroup {
  id: string;
  difficulty: GroupDifficulty;
  title: string;
  words: string[];
}

export interface TileItem {
  id: string;
  word: string;
  groupId: string;
  difficulty: GroupDifficulty;
}

export interface ConnectionsPuzzle {
  seedKey: string;
  groups: PuzzleGroup[];
  tiles: TileItem[];
}

export interface GuessRecord {
  tileIds: string[];
  difficulties: GroupDifficulty[];
}

export const CATEGORY_SPECS: CategorySpec[] = [
  // Yellow (Straightforward / Everyday)
  { id: 'y1', difficulty: 'yellow' },
  { id: 'y2', difficulty: 'yellow' },
  { id: 'y3', difficulty: 'yellow' },
  { id: 'y4', difficulty: 'yellow' },
  { id: 'y5', difficulty: 'yellow' },
  { id: 'y6', difficulty: 'yellow' },
  { id: 'y7', difficulty: 'yellow' },
  { id: 'y8', difficulty: 'yellow' },
  // Green (Sports, Games & Hobbies)
  { id: 'g1', difficulty: 'green' },
  { id: 'g2', difficulty: 'green' },
  { id: 'g3', difficulty: 'green' },
  { id: 'g4', difficulty: 'green' },
  { id: 'g5', difficulty: 'green' },
  { id: 'g6', difficulty: 'green' },
  { id: 'g7', difficulty: 'green' },
  { id: 'g8', difficulty: 'green' },
  // Blue (World, Pop Culture & Knowledge)
  { id: 'b1', difficulty: 'blue' },
  { id: 'b2', difficulty: 'blue' },
  { id: 'b3', difficulty: 'blue' },
  { id: 'b4', difficulty: 'blue' },
  { id: 'b5', difficulty: 'blue' },
  { id: 'b6', difficulty: 'blue' },
  { id: 'b7', difficulty: 'blue' },
  { id: 'b8', difficulty: 'blue' },
  // Purple (Science, Tech & Brainy)
  { id: 'p1', difficulty: 'purple' },
  { id: 'p2', difficulty: 'purple' },
  { id: 'p3', difficulty: 'purple' },
  { id: 'p4', difficulty: 'purple' },
  { id: 'p5', difficulty: 'purple' },
  { id: 'p6', difficulty: 'purple' },
  { id: 'p7', difficulty: 'purple' },
  { id: 'p8', difficulty: 'purple' },
];

export const DIFFICULTY_STYLES: Record<
  GroupDifficulty,
  { bg: string; border: string; text: string; emoji: string }
> = {
  yellow: {
    bg: '#facc15',
    border: '#eab308',
    text: '#1e293b',
    emoji: '🟨',
  },
  green: {
    bg: '#4ade80',
    border: '#22c55e',
    text: '#0f172a',
    emoji: '🟩',
  },
  blue: {
    bg: '#60a5fa',
    border: '#3b82f6',
    text: '#0f172a',
    emoji: '🟦',
  },
  purple: {
    bg: '#c084fc',
    border: '#a855f7',
    text: '#0f172a',
    emoji: '🟪',
  },
};

export function hashSeedString(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createRng(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getUtcDateKey(date: Date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function shuffleWithRng<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function buildPuzzleFromSeed(
  seedKey: string,
  resolveCategory: (specId: string) => { title: string; words: string[] }
): ConnectionsPuzzle {
  const rng = createRng(hashSeedString(seedKey));
  const tiers: GroupDifficulty[] = ['yellow', 'green', 'blue', 'purple'];
  const groups: PuzzleGroup[] = [];

  for (const diff of tiers) {
    const pool = CATEGORY_SPECS.filter((c) => c.difficulty === diff);
    const chosen = pool[Math.floor(rng() * pool.length)];
    const data = resolveCategory(chosen.id);
    groups.push({
      id: chosen.id,
      difficulty: diff,
      title: data.title,
      words: data.words.slice(0, 4),
    });
  }

  const rawTiles: TileItem[] = [];
  for (const g of groups) {
    g.words.forEach((word, idx) => {
      rawTiles.push({
        id: `${g.id}-${idx}`,
        word,
        groupId: g.id,
        difficulty: g.difficulty,
      });
    });
  }

  return {
    seedKey,
    groups,
    tiles: shuffleWithRng(rawTiles, rng),
  };
}

export function buildCustomPuzzle(
  rawGroups: { title: string; words: string[] }[]
): ConnectionsPuzzle | null {
  if (rawGroups.length !== 4) return null;
  const tiers: GroupDifficulty[] = ['yellow', 'green', 'blue', 'purple'];
  const groups: PuzzleGroup[] = [];
  const seenWords = new Set<string>();

  for (let i = 0; i < 4; i += 1) {
    const g = rawGroups[i];
    const cleanTitle = g.title.trim();
    const cleanWords = g.words.map((w) => w.trim()).filter(Boolean);
    if (!cleanTitle || cleanWords.length !== 4) return null;
    for (const w of cleanWords) {
      const norm = w.toLowerCase();
      if (seenWords.has(norm)) return null;
      seenWords.add(norm);
    }
    groups.push({
      id: `custom-${i}`,
      difficulty: tiers[i],
      title: cleanTitle,
      words: cleanWords,
    });
  }

  const rawTiles: TileItem[] = [];
  for (const g of groups) {
    g.words.forEach((word, idx) => {
      rawTiles.push({
        id: `${g.id}-${idx}`,
        word,
        groupId: g.id,
        difficulty: g.difficulty,
      });
    });
  }

  const seed = hashSeedString(groups.map((g) => g.title + g.words.join(',')).join('|'));
  return {
    seedKey: 'custom',
    groups,
    tiles: shuffleWithRng(rawTiles, createRng(seed)),
  };
}

export function encodeCustomPayload(groups: { title: string; words: string[] }[]): string {
  const payload = groups.map((g) => ({
    t: g.title.trim(),
    w: g.words.map((x) => x.trim()),
  }));
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  bytes.forEach((b) => {
    bin += String.fromCharCode(b);
  });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeCustomPayload(encoded: string): ConnectionsPuzzle | null {
  try {
    const b64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) {
      bytes[i] = bin.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as { t?: unknown; w?: unknown }[];
    if (!Array.isArray(parsed) || parsed.length !== 4) return null;
    const formatted = parsed.map((item) => ({
      title: typeof item.t === 'string' ? item.t : '',
      words: Array.isArray(item.w) ? item.w.filter((x): x is string => typeof x === 'string') : [],
    }));
    return buildCustomPuzzle(formatted);
  } catch {
    return null;
  }
}

export type GuessEvaluation =
  | { kind: 'solved'; group: PuzzleGroup }
  | { kind: 'oneAway'; difficulties: GroupDifficulty[] }
  | { kind: 'wrong'; difficulties: GroupDifficulty[] };

export function evaluateGuess(
  selectedTiles: TileItem[],
  remainingGroups: PuzzleGroup[]
): GuessEvaluation {
  const counts = new Map<string, number>();
  for (const tile of selectedTiles) {
    counts.set(tile.groupId, (counts.get(tile.groupId) ?? 0) + 1);
  }

  for (const group of remainingGroups) {
    const matchCount = counts.get(group.id) ?? 0;
    if (matchCount === 4) {
      return { kind: 'solved', group };
    }
  }

  for (const group of remainingGroups) {
    const matchCount = counts.get(group.id) ?? 0;
    if (matchCount === 3) {
      return {
        kind: 'oneAway',
        difficulties: selectedTiles.map((t) => t.difficulty),
      };
    }
  }

  return {
    kind: 'wrong',
    difficulties: selectedTiles.map((t) => t.difficulty),
  };
}

export function buildEmojiGridText(history: GuessRecord[]): string {
  return history
    .map((row) => row.difficulties.map((d) => DIFFICULTY_STYLES[d].emoji).join(''))
    .join('\n');
}
