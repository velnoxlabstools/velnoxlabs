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

const EXAMPLE_TASKS_BY_LOCALE: Readonly<Record<string, [string, string, string]>> = {
  en: ['Organic Chemistry Ch. 4', 'Linear Algebra Problem Set', 'Flashcard Review'],
  zh: ['有机化学 第4章', '线性代数习题集', '记忆卡片复习'],
  ja: ['有機化学 第4章', '線形代数の演習', '単語カード復習'],
  ko: ['유기화학 4장', '선형대수 문제풀이', '플래시카드 복습'],
  es: ['Química orgánica cap. 4', 'Ejercicios de álgebra lineal', 'Repaso de tarjetas'],
  de: ['Organische Chemie Kap. 4', 'Lineare Algebra Übungsblatt', 'Karteikarten wiederholen'],
  fr: ['Chimie organique ch. 4', 'Exercices d’algèbre linéaire', 'Révision des fiches'],
  it: ['Chimica organica cap. 4', 'Esercizi di algebra lineare', 'Ripasso schede'],
  pt: ['Química orgânica cap. 4', 'Lista de álgebra linear', 'Revisão de cartões'],
  ru: ['Органическая химия гл. 4', 'Задачи по линейной алгебре', 'Повторение карточек'],
};

export function buildExamplePomodoroState(todayKey: string, locale = 'en'): PersistedPomodoroState {
  const short = locale.split('-')[0].toLowerCase();
  const [t1, t2, t3] = EXAMPLE_TASKS_BY_LOCALE[short] ?? EXAMPLE_TASKS_BY_LOCALE.en;
  return {
    themeId: 'emerald',
    dailyGoalMinutes: 120,
    tasks: [
      {
        id: 'ex-1',
        title: t1,
        targetSessions: 3,
        completedSessions: 2,
        done: false,
      },
      {
        id: 'ex-2',
        title: t2,
        targetSessions: 2,
        completedSessions: 1,
        done: false,
      },
      {
        id: 'ex-3',
        title: t3,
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
        taskTitle: t1,
      },
      {
        id: 'log-2',
        dateKey: todayKey,
        completedAt: '10:00',
        phase: 'focus',
        minutes: 25,
        taskTitle: t1,
      },
      {
        id: 'log-3',
        dateKey: todayKey,
        completedAt: '11:15',
        phase: 'focus',
        minutes: 25,
        taskTitle: t2,
      },
      {
        id: 'log-4',
        dateKey: todayKey,
        completedAt: '11:45',
        phase: 'focus',
        minutes: 25,
        taskTitle: t3,
      },
    ],
  };
}
