/**
 * Pure Pomodoro study timer, task tracker, and session stats engine.
 * 100% browser-local (localStorage guarded by caller).
 */

export type TimerPhase = 'focus' | 'shortBreak' | 'longBreak';
export type AestheticThemeId = 'emerald' | 'ocean' | 'amber' | 'lavender' | 'rose';

export interface TimerPreset {
  id: string;
  focusMin: number;
  shortBreakMin: number;
  longBreakMin: number;
}

export const TIMER_PRESETS: readonly TimerPreset[] = [
  { id: 'classic', focusMin: 25, shortBreakMin: 5, longBreakMin: 15 },
  { id: 'deep', focusMin: 50, shortBreakMin: 10, longBreakMin: 20 },
  { id: 'sprint', focusMin: 15, shortBreakMin: 3, longBreakMin: 10 },
  { id: 'ultradian', focusMin: 90, shortBreakMin: 20, longBreakMin: 30 },
];

export interface AestheticTheme {
  id: AestheticThemeId;
  accent: string;
  glow: string;
  softBg: string;
}

export const AESTHETIC_THEMES: readonly AestheticTheme[] = [
  {
    id: 'emerald',
    accent: '#10b981',
    glow: 'rgba(16,185,129,0.28)',
    softBg: 'rgba(16,185,129,0.12)',
  },
  {
    id: 'ocean',
    accent: '#3b82f6',
    glow: 'rgba(59,130,246,0.28)',
    softBg: 'rgba(59,130,246,0.12)',
  },
  {
    id: 'amber',
    accent: '#f59e0b',
    glow: 'rgba(245,158,11,0.28)',
    softBg: 'rgba(245,158,11,0.12)',
  },
  {
    id: 'lavender',
    accent: '#8b5cf6',
    glow: 'rgba(139,92,246,0.28)',
    softBg: 'rgba(139,92,246,0.12)',
  },
  { id: 'rose', accent: '#ec4899', glow: 'rgba(236,72,153,0.28)', softBg: 'rgba(236,72,153,0.12)' },
];

export interface StudyTask {
  id: string;
  title: string;
  targetSessions: number;
  completedSessions: number;
  done: boolean;
}

export interface StudySessionLog {
  id: string;
  dateKey: string; // YYYY-MM-DD
  completedAt: string; // HH:MM
  phase: TimerPhase;
  minutes: number;
  taskTitle: string;
}

export interface PersistedPomodoroState {
  tasks: StudyTask[];
  logs: StudySessionLog[];
  dailyGoalMinutes: number;
  themeId: AestheticThemeId;
}

export function getTodayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatClockMMSS(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function getNextPhase(
  current: TimerPhase,
  completedFocusCount: number,
  longBreakInterval = 4
): TimerPhase {
  if (current === 'focus') {
    const nextCount = completedFocusCount + 1;
    return nextCount % Math.max(2, longBreakInterval) === 0 ? 'longBreak' : 'shortBreak';
  }
  return 'focus';
}

export function summarizeTodayStats(logs: readonly StudySessionLog[], todayKey: string) {
  const todayFocusLogs = logs.filter((l) => l.dateKey === todayKey && l.phase === 'focus');
  const totalMinutes = todayFocusLogs.reduce((acc, l) => acc + l.minutes, 0);
  const focusSessions = todayFocusLogs.length;

  // Compute day streak ending today (or yesterday if none yet today)
  const daySet = new Set(logs.filter((l) => l.phase === 'focus').map((l) => l.dateKey));
  let streakDays = 0;
  const cursor = new Date(`${todayKey}T12:00:00`);
  if (!daySet.has(todayKey)) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (streakDays < 365) {
    const k = getTodayKey(cursor);
    if (!daySet.has(k)) break;
    streakDays += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return { totalMinutes, focusSessions, streakDays, todayFocusLogs };
}

export function buildExamplePomodoroState(todayKey: string): PersistedPomodoroState {
  return {
    themeId: 'emerald',
    dailyGoalMinutes: 120,
    tasks: [
      {
        id: 'ex-1',
        title: 'Organic Chemistry Ch. 4',
        targetSessions: 3,
        completedSessions: 2,
        done: false,
      },
      {
        id: 'ex-2',
        title: 'Linear Algebra Problem Set',
        targetSessions: 2,
        completedSessions: 1,
        done: false,
      },
      {
        id: 'ex-3',
        title: 'Flashcard Review',
        targetSessions: 1,
        completedSessions: 1,
        done: true,
      },
    ],
    logs: [
      {
        id: 'log-1',
        dateKey: todayKey,
        completedAt: '09:25',
        phase: 'focus',
        minutes: 25,
        taskTitle: 'Organic Chemistry Ch. 4',
      },
      {
        id: 'log-2',
        dateKey: todayKey,
        completedAt: '10:00',
        phase: 'focus',
        minutes: 25,
        taskTitle: 'Organic Chemistry Ch. 4',
      },
      {
        id: 'log-3',
        dateKey: todayKey,
        completedAt: '11:15',
        phase: 'focus',
        minutes: 25,
        taskTitle: 'Linear Algebra Problem Set',
      },
      {
        id: 'log-4',
        dateKey: todayKey,
        completedAt: '11:45',
        phase: 'focus',
        minutes: 25,
        taskTitle: 'Flashcard Review',
      },
    ],
  };
}
