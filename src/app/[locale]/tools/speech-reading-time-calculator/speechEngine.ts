/**
 * Pure speech duration, reading time & book reading plan engine.
 * Handles both space-delimited languages and CJK character counting cleanly.
 * References Brysbaert (2019) ~238 WPM silent English reading average.
 */

export type SpeechPacePresetId = 'slow' | 'clear' | 'conversational' | 'fast' | 'silent' | 'speed';

export interface PacePreset {
  id: SpeechPacePresetId;
  wpm: number;
}

export const PACE_PRESETS: readonly PacePreset[] = [
  { id: 'slow', wpm: 110 },
  { id: 'clear', wpm: 130 },
  { id: 'conversational', wpm: 150 },
  { id: 'fast', wpm: 180 },
  { id: 'silent', wpm: 238 },
  { id: 'speed', wpm: 350 },
];

export interface TextMetrics {
  words: number;
  characters: number;
  charactersNoSpaces: number;
  sentences: number;
  paragraphs: number;
  avgWordLength: number;
  cjkChars: number;
}

const CJK_REGEX = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]/g;

export function analyzeTextMetrics(raw: string): TextMetrics {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      words: 0,
      characters: 0,
      charactersNoSpaces: 0,
      sentences: 0,
      paragraphs: 0,
      avgWordLength: 0,
      cjkChars: 0,
    };
  }
  const cjkMatches = trimmed.match(CJK_REGEX) ?? [];
  const cjkChars = cjkMatches.length;
  // Remove CJK chars before counting whitespace-delimited words
  const nonCjk = trimmed.replace(CJK_REGEX, ' ');
  const latinTokens = nonCjk
    .split(/\s+/)
    .filter((t) => /[A-Za-z0-9\u00C0-\u024F\u0400-\u04FF]/.test(t));
  // Standard readability heuristic: ~2 CJK characters correspond to ~1 English-equivalent word
  const words = latinTokens.length + Math.round(cjkChars / 2);
  const characters = trimmed.length;
  const charactersNoSpaces = trimmed.replace(/\s+/g, '').length;
  const sentences = trimmed
    .split(/[.!?。！？]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0).length;
  const paragraphs = trimmed
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0).length;
  const latinChars = latinTokens.reduce(
    (acc, w) => acc + w.replace(/[^A-Za-z0-9\u00C0-\u04FF]/g, '').length,
    0
  );
  const avgWordLength =
    latinTokens.length > 0 ? latinChars / latinTokens.length : cjkChars > 0 ? 2 : 0;

  return {
    words,
    characters,
    charactersNoSpaces,
    sentences: Math.max(sentences, trimmed.length > 0 ? 1 : 0),
    paragraphs: Math.max(paragraphs, trimmed.length > 0 ? 1 : 0),
    avgWordLength,
    cjkChars,
  };
}

export function estimateDurationSeconds(words: number, wpm: number, pauseBufferPct = 0): number {
  if (words <= 0 || wpm <= 0) return 0;
  const baseSec = (words / wpm) * 60;
  return baseSec * (1 + Math.max(0, pauseBufferPct) / 100);
}

export function formatDurationReadable(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  if (s < 60) return `${s}s`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const remS = s % 60;
  if (h > 0) return `${h}h ${m}m`;
  return remS === 0 ? `${m}m` : `${m}m ${remS}s`;
}

export function computeTargetWordBudget(targetMinutes: number, pauseBufferPct = 0) {
  const safeMin = Math.max(0, targetMinutes);
  const effMin = safeMin / (1 + Math.max(0, pauseBufferPct) / 100);
  return {
    slow: Math.round(effMin * 110),
    clear: Math.round(effMin * 130),
    conversational: Math.round(effMin * 150),
    fast: Math.round(effMin * 180),
    silent: Math.round(safeMin * 238),
  };
}

export interface PacingCheckpoint {
  minute: number;
  wordStart: number;
  wordEnd: number;
  preview: string;
}

export function buildScriptCheckpoints(
  rawText: string,
  wpm: number,
  pauseBufferPct = 0
): PacingCheckpoint[] {
  const trimmed = rawText.trim();
  if (!trimmed || wpm <= 0) return [];
  const words = trimmed.split(/\s+/).filter(Boolean);
  const effWpm = Math.max(40, Math.round(wpm / (1 + Math.max(0, pauseBufferPct) / 100)));
  const checkpoints: PacingCheckpoint[] = [];
  let idx = 0;
  let min = 1;
  while (idx < words.length && min <= 60) {
    const end = Math.min(words.length, idx + effWpm);
    const slice = words.slice(idx, Math.min(end, idx + 14)).join(' ');
    checkpoints.push({
      minute: min,
      wordStart: idx + 1,
      wordEnd: end,
      preview: slice + (end - idx > 14 ? '…' : ''),
    });
    idx = end;
    min += 1;
  }
  return checkpoints;
}

export function calculateBookPlan(
  pages: number,
  wordsPerPage: number,
  readingWpm: number,
  minutesPerDay: number
) {
  const safePages = Math.max(0, pages);
  const safeWpp = Math.max(50, wordsPerPage);
  const safeWpm = Math.max(60, readingWpm);
  const safeDaily = Math.max(5, minutesPerDay);
  const totalWords = safePages * safeWpp;
  const totalMinutes = totalWords / safeWpm;
  const daysToFinish = Math.ceil(totalMinutes / safeDaily);
  const pagesPerHour = (safeWpm * 60) / safeWpp;
  return { totalWords, totalMinutes, daysToFinish, pagesPerHour };
}

export const SAMPLE_SPEECH_TEXT = `Good morning everyone, and thank you for joining today.

Over the past year, our small team discovered something surprising: most delays did not come from difficult engineering problems. They came from unclear handoffs and oversized meetings that tried to solve five topics at once.

So we tried a simple experiment. We replaced hour-long status calls with brief written updates, protected two uninterrupted focus blocks every morning, and trimmed every presentation down to three clear decisions.

Within eight weeks, delivery time dropped by nearly a third while stress levels fell across the whole group. Today I want to share the exact framework we used—so you can try one small piece with your own team next Monday.`;
