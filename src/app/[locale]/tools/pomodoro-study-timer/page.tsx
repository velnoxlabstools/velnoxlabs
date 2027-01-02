'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { GlobalContainer } from '@/components/layout';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import { NextStepTools } from '@/features/tools/sections/NextStepTools';
import {
  AESTHETIC_THEMES,
  TIMER_PRESETS,
  buildExamplePomodoroState,
  formatClockMMSS,
  getNextPhase,
  getTodayKey,
  summarizeTodayStats,
  type AestheticThemeId,
  type PersistedPomodoroState,
  type StudySessionLog,
  type StudyTask,
  type TimerPhase,
} from './pomodoroEngine';
import {
  Check,
  CheckCircle2,
  Circle,
  Copy,
  FileSpreadsheet,
  Flame,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipForward,
  Sparkles,
  Timer,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';

const STORAGE_KEY = 'velnoxlabs_pomodoro_v1';

function playSoftChime() {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(523.25, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(659.25, ctx.currentTime + 0.25);
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.9);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.95);
    setTimeout(() => {
      ctx.close().catch(() => undefined);
    }, 1100);
  } catch {
    // ignore audio block
  }
}

async function safeCopy(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback
  }
  if (typeof document === 'undefined') return false;
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

function csvSafeCell(v: string): string {
  const s = String(v);
  const guarded = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${guarded.replace(/"/g, '""')}"`;
}

function downloadCsv(rows: string[][], filename: string) {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const content = '\uFEFF' + rows.map((r) => r.map(csvSafeCell).join(',')).join('\r\n');
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

const cardStyle: React.CSSProperties = {
  padding: '18px',
  borderRadius: '16px',
  backgroundColor: 'var(--bg-card)',
  border: '1px solid var(--border-color)',
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '8px 10px',
  borderRadius: '9px',
  border: '1px solid var(--border-color)',
  backgroundColor: 'var(--bg-page)',
  color: 'var(--text-main)',
  fontSize: '0.88rem',
  outline: 'none',
  boxSizing: 'border-box',
};

const btnSecondary: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
  padding: '8px 12px',
  borderRadius: '9px',
  border: '1px solid var(--border-color)',
  backgroundColor: 'var(--bg-page)',
  color: 'var(--text-main)',
  fontSize: '0.82rem',
  fontWeight: 600,
  cursor: 'pointer',
};

export default function PomodoroStudyTimerPage() {
  const t = useTranslations('ToolUI.pomodoroStudyTimer');
  const locale = useLocale();

  const [focusMin, setFocusMin] = useState<number>(25);
  const [shortBreakMin, setShortBreakMin] = useState<number>(5);
  const [longBreakMin, setLongBreakMin] = useState<number>(15);
  const [phase, setPhase] = useState<TimerPhase>('focus');
  const [secondsLeft, setSecondsLeft] = useState<number>(25 * 60);
  const [running, setRunning] = useState<boolean>(false);
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [autoAdvance, setAutoAdvance] = useState<boolean>(false);
  const [themeId, setThemeId] = useState<AestheticThemeId>('emerald');
  const [dailyGoalMin, setDailyGoalMin] = useState<number>(120);
  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [newTaskTitle, setNewTaskTitle] = useState<string>('');
  const [newTaskTarget, setNewTaskTarget] = useState<number>(2);
  const [logs, setLogs] = useState<StudySessionLog[]>([]);
  const [todayKey, setTodayKey] = useState<string>('2027-01-01');
  const [copied, setCopied] = useState<boolean>(false);
  const [hydrated, setHydrated] = useState<boolean>(false);
  const origTitleRef = useRef<string>('');

  // Load persisted tasks & logs cleanly after mount (SSR-safe)
  useEffect(() => {
    setTodayKey(getTodayKey());
    if (typeof document !== 'undefined') {
      origTitleRef.current = document.title;
    }
    if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<PersistedPomodoroState>;
          if (Array.isArray(parsed.tasks)) setTasks(parsed.tasks);
          if (Array.isArray(parsed.logs)) setLogs(parsed.logs);
          if (typeof parsed.dailyGoalMinutes === 'number') setDailyGoalMin(parsed.dailyGoalMinutes);
          if (parsed.themeId && AESTHETIC_THEMES.some((th) => th.id === parsed.themeId)) {
            setThemeId(parsed.themeId);
          }
          if (parsed.tasks && parsed.tasks.length > 0) {
            setActiveTaskId(parsed.tasks[0].id);
          }
        }
      } catch {
        // ignore corrupted storage
      }
    }
    setHydrated(true);
    return () => {
      if (typeof document !== 'undefined' && origTitleRef.current) {
        document.title = origTitleRef.current;
      }
    };
  }, []);

  // Save state to localStorage once hydrated
  useEffect(() => {
    if (!hydrated || typeof window === 'undefined' || typeof localStorage === 'undefined') return;
    try {
      const payload: PersistedPomodoroState = {
        tasks,
        logs,
        dailyGoalMinutes: dailyGoalMin,
        themeId,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore quota errors
    }
  }, [hydrated, tasks, logs, dailyGoalMin, themeId]);

  const theme = useMemo(
    () => AESTHETIC_THEMES.find((x) => x.id === themeId) ?? AESTHETIC_THEMES[0],
    [themeId]
  );

  const phaseDurationSeconds = useCallback(
    (p: TimerPhase) => {
      if (p === 'shortBreak') return Math.max(1, shortBreakMin) * 60;
      if (p === 'longBreak') return Math.max(1, longBreakMin) * 60;
      return Math.max(1, focusMin) * 60;
    },
    [focusMin, shortBreakMin, longBreakMin]
  );

  const todayStats = useMemo(() => summarizeTodayStats(logs, todayKey), [logs, todayKey]);

  const completePhase = useCallback(() => {
    if (soundOn) playSoftChime();
    const now = new Date();
    const key = getTodayKey(now);
    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const activeTask = tasks.find((tk) => tk.id === activeTaskId);
    const durMin = Math.round(phaseDurationSeconds(phase) / 60);

    if (phase === 'focus') {
      const entry: StudySessionLog = {
        id: `log-${now.getTime()}`,
        dateKey: key,
        completedAt: hhmm,
        phase: 'focus',
        minutes: durMin,
        taskTitle: activeTask?.title ?? t('untitledSession'),
      };
      setLogs((prev) => [entry, ...prev].slice(0, 200));
      if (activeTaskId) {
        setTasks((prev) =>
          prev.map((tk) =>
            tk.id === activeTaskId ? { ...tk, completedSessions: tk.completedSessions + 1 } : tk
          )
        );
      }
    }

    const next = getNextPhase(phase, todayStats.focusSessions);
    setPhase(next);
    setSecondsLeft(phaseDurationSeconds(next));
    setRunning(autoAdvance);
  }, [
    soundOn,
    tasks,
    activeTaskId,
    phase,
    phaseDurationSeconds,
    t,
    todayStats.focusSessions,
    autoAdvance,
  ]);

  // Countdown tick
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  useEffect(() => {
    if (running && secondsLeft === 0) {
      completePhase();
    }
  }, [running, secondsLeft, completePhase]);

  // Update browser tab title during live countdown
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (running) {
      const label =
        phase === 'focus'
          ? t('phaseFocus')
          : phase === 'shortBreak'
            ? t('phaseShort')
            : t('phaseLong');
      document.title = `${formatClockMMSS(secondsLeft)} · ${label} — VelnoxLabs`;
    } else if (origTitleRef.current) {
      document.title = origTitleRef.current;
    }
  }, [running, secondsLeft, phase, t]);

  const switchPhase = useCallback(
    (next: TimerPhase) => {
      setRunning(false);
      setPhase(next);
      setSecondsLeft(phaseDurationSeconds(next));
    },
    [phaseDurationSeconds]
  );

  // Keyboard shortcuts (Space = Start/Pause, R = Reset, 1/2/3 = phases)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        setRunning((r) => !r);
      } else if (e.key.toLowerCase() === 'r') {
        setRunning(false);
        setSecondsLeft(phaseDurationSeconds(phase));
      } else if (e.key === '1') {
        switchPhase('focus');
      } else if (e.key === '2') {
        switchPhase('shortBreak');
      } else if (e.key === '3') {
        switchPhase('longBreak');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, phaseDurationSeconds, switchPhase]);

  const totalSec = phaseDurationSeconds(phase);
  const progress = totalSec > 0 ? Math.min(1, Math.max(0, 1 - secondsLeft / totalSec)) : 0;
  const radius = 104;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);
  const goalPct = Math.min(
    100,
    Math.round((todayStats.totalMinutes / Math.max(15, dailyGoalMin)) * 100)
  );

  const applyPreset = (f: number, sb: number, lb: number) => {
    setRunning(false);
    setFocusMin(f);
    setShortBreakMin(sb);
    setLongBreakMin(lb);
    setPhase('focus');
    setSecondsLeft(f * 60);
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTaskTitle.trim();
    if (!trimmed) return;
    const task: StudyTask = {
      id: `task-${Date.now()}`,
      title: trimmed,
      targetSessions: Math.min(12, Math.max(1, newTaskTarget)),
      completedSessions: 0,
      done: false,
    };
    setTasks((prev) => [task, ...prev]);
    if (!activeTaskId) setActiveTaskId(task.id);
    setNewTaskTitle('');
  };

  const handleLoadExample = () => {
    const key = getTodayKey();
    const ex = buildExamplePomodoroState(key, locale);
    setTodayKey(key);
    setTasks(ex.tasks);
    setLogs(ex.logs);
    setDailyGoalMin(ex.dailyGoalMinutes);
    setThemeId(ex.themeId);
    setActiveTaskId(ex.tasks[0].id);
    setRunning(false);
    setPhase('focus');
    setSecondsLeft(focusMin * 60);
  };

  const handleReset = () => {
    setRunning(false);
    setSecondsLeft(phaseDurationSeconds(phase));
  };

  const handleCopyLog = async () => {
    const lines = [
      `${t('title')} (${todayKey})`,
      `${t('todayMinutesLabel')}: ${todayStats.totalMinutes} / ${dailyGoalMin} min (${goalPct}%)`,
      `${t('sessionsLabel')}: ${todayStats.focusSessions}`,
      `${t('streakLabel')}: ${todayStats.streakDays}`,
      ...todayStats.todayFocusLogs.map(
        (l) => `• ${l.completedAt} — ${l.minutes}m — ${l.taskTitle}`
      ),
    ];
    const ok = await safeCopy(lines.join('\n'));
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleExportCsv = () => {
    const rows: string[][] = [
      ['Date', 'Time', 'Phase', 'Minutes', 'Task'],
      ...logs.map((l) => [l.dateKey, l.completedAt, l.phase, String(l.minutes), l.taskTitle]),
    ];
    downloadCsv(rows, `pomodoro-study-log-${todayKey}.csv`);
  };

  const phaseLabel =
    phase === 'focus' ? t('phaseFocus') : phase === 'shortBreak' ? t('phaseShort') : t('phaseLong');

  const presetLabel = (id: string) => {
    if (id === 'deep') return t('presetDeep');
    if (id === 'sprint') return t('presetSprint');
    if (id === 'ultradian') return t('presetUltradian');
    return t('presetClassic');
  };

  return (
    <GlobalContainer>
      <style>{`
        .pm-wrap { max-width: 1080px; margin: 0 auto; padding: 20px 12px 48px; }
        .pm-grid { display: grid; grid-template-columns: 1.1fr 0.9fr; gap: 16px; align-items: start; }
        .pm-stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
        @media (max-width: 840px) {
          .pm-grid { grid-template-columns: 1fr; }
        }
      `}</style>

      <div className="pm-wrap">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            marginBottom: '18px',
          }}
        >
          <div>
            <h1
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                fontSize: 'clamp(1.4rem, 2.5vw, 1.95rem)',
                fontWeight: 800,
                color: 'var(--text-main)',
                margin: '0 0 6px',
              }}
            >
              <Timer size={26} color={theme.accent} aria-hidden="true" />
              {t('title')}
            </h1>
            <p style={{ margin: 0, fontSize: '0.93rem', color: 'var(--text-muted)' }}>
              {t('subtitle')}
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button type="button" onClick={handleLoadExample} style={btnSecondary}>
              <Sparkles size={14} color={theme.accent} aria-hidden="true" />
              {t('loadExample')}
            </button>
            <button type="button" onClick={handleReset} style={btnSecondary}>
              <RotateCcw size={14} aria-hidden="true" />
              {t('reset')}
            </button>
          </div>
        </div>

        <div className="pm-grid" style={{ marginBottom: '16px' }}>
          {/* Aesthetic Circular Timer Card */}
          <div
            style={{
              ...cardStyle,
              background: `radial-gradient(circle at top, ${theme.softBg}, var(--bg-card) 68%)`,
              textAlign: 'center',
            }}
          >
            {/* Phase tabs */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'center',
                gap: '6px',
                flexWrap: 'wrap',
                marginBottom: '14px',
              }}
            >
              {(
                [
                  { id: 'focus', label: t('phaseFocus') },
                  { id: 'shortBreak', label: t('phaseShort') },
                  { id: 'longBreak', label: t('phaseLong') },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => switchPhase(p.id)}
                  style={{
                    ...btnSecondary,
                    borderColor: phase === p.id ? theme.accent : 'var(--border-color)',
                    backgroundColor: phase === p.id ? theme.accent : 'var(--bg-page)',
                    color: phase === p.id ? '#fff' : 'var(--text-main)',
                  }}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {/* Circular Progress SVG */}
            <div
              style={{
                position: 'relative',
                width: '240px',
                height: '240px',
                margin: '0 auto 14px',
              }}
            >
              <svg viewBox="0 0 240 240" width="240" height="240" aria-hidden="true">
                <circle
                  cx="120"
                  cy="120"
                  r={radius}
                  fill="none"
                  stroke="var(--border-color)"
                  strokeWidth="12"
                />
                <circle
                  cx="120"
                  cy="120"
                  r={radius}
                  fill="none"
                  stroke={theme.accent}
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  transform="rotate(-90 120 120)"
                  style={{ transition: 'stroke-dashoffset 0.35s linear' }}
                />
              </svg>
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <span
                  style={{
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    color: theme.accent,
                    letterSpacing: '0.04em',
                  }}
                >
                  {phaseLabel}
                </span>
                <span
                  style={{
                    fontSize: '3rem',
                    fontWeight: 800,
                    fontVariantNumeric: 'tabular-nums',
                    color: 'var(--text-main)',
                    lineHeight: 1.1,
                  }}
                >
                  {formatClockMMSS(secondsLeft)}
                </span>
                <span
                  style={{
                    fontSize: '0.75rem',
                    color: 'var(--text-muted)',
                    marginTop: '4px',
                    maxWidth: '165px',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {tasks.find((tk) => tk.id === activeTaskId)?.title ?? t('noActiveTask')}
                </span>
              </div>
            </div>

            {/* Playback Controls */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'center',
                gap: '8px',
                flexWrap: 'wrap',
                marginBottom: '16px',
              }}
            >
              <button
                type="button"
                onClick={() => setRunning((r) => !r)}
                style={{
                  ...btnSecondary,
                  padding: '11px 26px',
                  fontSize: '0.96rem',
                  backgroundColor: theme.accent,
                  borderColor: theme.accent,
                  color: '#fff',
                  boxShadow: `0 6px 20px ${theme.glow}`,
                }}
              >
                {running ? (
                  <Pause size={17} aria-hidden="true" />
                ) : (
                  <Play size={17} aria-hidden="true" />
                )}
                {running ? t('pauseBtn') : t('startBtn')}
              </button>
              <button
                type="button"
                onClick={completePhase}
                style={btnSecondary}
                title={t('skipBtn')}
                aria-label={t('skipBtn')}
              >
                <SkipForward size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setSoundOn((s) => !s)}
                style={btnSecondary}
                title={t('soundToggle')}
                aria-label={t('soundToggle')}
              >
                {soundOn ? (
                  <Volume2 size={16} color={theme.accent} aria-hidden="true" />
                ) : (
                  <VolumeX size={16} aria-hidden="true" />
                )}
              </button>
            </div>

            {/* Presets & Aesthetic Colors */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'center',
                flexWrap: 'wrap',
                gap: '6px',
                marginBottom: '12px',
              }}
            >
              {TIMER_PRESETS.map((pr) => (
                <button
                  key={pr.id}
                  type="button"
                  onClick={() => applyPreset(pr.focusMin, pr.shortBreakMin, pr.longBreakMin)}
                  style={{
                    ...btnSecondary,
                    padding: '5px 9px',
                    fontSize: '0.75rem',
                    borderColor:
                      focusMin === pr.focusMin && shortBreakMin === pr.shortBreakMin
                        ? theme.accent
                        : 'var(--border-color)',
                  }}
                >
                  {presetLabel(pr.id)} ({pr.focusMin}/{pr.shortBreakMin})
                </button>
              ))}
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                gap: '8px',
                flexWrap: 'wrap',
                marginBottom: '10px',
              }}
            >
              <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                {t('themeLabel')}:
              </span>
              {AESTHETIC_THEMES.map((th) => (
                <button
                  key={th.id}
                  type="button"
                  onClick={() => setThemeId(th.id)}
                  aria-label={th.id}
                  style={{
                    width: '20px',
                    height: '20px',
                    borderRadius: '999px',
                    border:
                      themeId === th.id
                        ? '2px solid var(--text-main)'
                        : '1px solid var(--border-color)',
                    backgroundColor: th.accent,
                    cursor: 'pointer',
                    padding: 0,
                  }}
                />
              ))}
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  fontSize: '0.75rem',
                  color: 'var(--text-muted)',
                  marginLeft: '10px',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={autoAdvance}
                  onChange={(e) => setAutoAdvance(e.target.checked)}
                  style={{ accentColor: theme.accent }}
                />
                {t('autoAdvanceLabel')}
              </label>
            </div>
            <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: 0 }}>
              {t('shortcutHint')}
            </p>
          </div>

          {/* Right Column: Stats + Tasks + History */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={cardStyle}>
              <div className="pm-stats" style={{ marginBottom: '10px' }}>
                <div
                  style={{
                    padding: '10px',
                    borderRadius: '10px',
                    backgroundColor: 'var(--bg-page)',
                    border: '1px solid var(--border-color)',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    {t('todayMinutesLabel')}
                  </div>
                  <div style={{ fontSize: '1.3rem', fontWeight: 800, color: theme.accent }}>
                    {todayStats.totalMinutes}
                  </div>
                </div>
                <div
                  style={{
                    padding: '10px',
                    borderRadius: '10px',
                    backgroundColor: 'var(--bg-page)',
                    border: '1px solid var(--border-color)',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    {t('sessionsLabel')}
                  </div>
                  <div style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--text-main)' }}>
                    {todayStats.focusSessions}
                  </div>
                </div>
                <div
                  style={{
                    padding: '10px',
                    borderRadius: '10px',
                    backgroundColor: 'var(--bg-page)',
                    border: '1px solid var(--border-color)',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    <Flame
                      size={12}
                      color="#f59e0b"
                      style={{ verticalAlign: '-1px', marginRight: '2px' }}
                      aria-hidden="true"
                    />
                    {t('streakLabel')}
                  </div>
                  <div style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--text-main)' }}>
                    {todayStats.streakDays}d
                  </div>
                </div>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '0.74rem',
                  color: 'var(--text-muted)',
                  marginBottom: '4px',
                }}
              >
                <span>
                  {t('dailyGoalLabel')} ({dailyGoalMin}m)
                </span>
                <span>{goalPct}%</span>
              </div>
              <div
                style={{
                  width: '100%',
                  height: '8px',
                  borderRadius: '999px',
                  backgroundColor: 'var(--border-color)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${goalPct}%`,
                    height: '100%',
                    backgroundColor: theme.accent,
                    transition: 'width 0.3s ease',
                  }}
                />
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '12px' }}>
                <button
                  type="button"
                  onClick={handleCopyLog}
                  style={{ ...btnSecondary, fontSize: '0.76rem', padding: '6px 10px' }}
                >
                  {copied ? (
                    <Check size={13} color={theme.accent} aria-hidden="true" />
                  ) : (
                    <Copy size={13} aria-hidden="true" />
                  )}
                  {copied ? t('copied') : t('copyLog')}
                </button>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  style={{ ...btnSecondary, fontSize: '0.76rem', padding: '6px 10px' }}
                >
                  <FileSpreadsheet size={13} color={theme.accent} aria-hidden="true" />
                  {t('exportCsv')}
                </button>
              </div>
            </div>

            {/* Study Tasks */}
            <div style={cardStyle}>
              <h2
                style={{
                  fontSize: '0.96rem',
                  fontWeight: 700,
                  margin: '0 0 10px',
                  color: 'var(--text-main)',
                }}
              >
                {t('tasksTitle')}
              </h2>
              <form
                onSubmit={handleAddTask}
                style={{ display: 'flex', gap: '6px', marginBottom: '10px' }}
              >
                <input
                  type="text"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder={t('taskPlaceholder')}
                  style={{ ...inputStyle, flex: 1 }}
                />
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={newTaskTarget}
                  onChange={(e) => setNewTaskTarget(Number(e.target.value) || 1)}
                  aria-label={t('targetSessionsLabel')}
                  style={{ ...inputStyle, width: '58px', textAlign: 'center' }}
                />
                <button
                  type="submit"
                  style={{
                    ...btnSecondary,
                    backgroundColor: theme.accent,
                    borderColor: theme.accent,
                    color: '#fff',
                  }}
                  aria-label={t('addTaskBtn')}
                >
                  <Plus size={15} aria-hidden="true" />
                </button>
              </form>
              {tasks.length === 0 ? (
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0 }}>
                  {t('emptyTasks')}
                </p>
              ) : (
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                    maxHeight: '220px',
                    overflowY: 'auto',
                  }}
                >
                  {tasks.map((tk) => {
                    const isActive = tk.id === activeTaskId;
                    return (
                      <div
                        key={tk.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          padding: '8px 10px',
                          borderRadius: '9px',
                          border: `1px solid ${isActive ? theme.accent : 'var(--border-color)'}`,
                          backgroundColor: isActive ? theme.softBg : 'var(--bg-page)',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setTasks((prev) =>
                              prev.map((x) => (x.id === tk.id ? { ...x, done: !x.done } : x))
                            )
                          }
                          style={{
                            background: 'none',
                            border: 'none',
                            padding: 0,
                            cursor: 'pointer',
                            color: tk.done ? theme.accent : 'var(--text-muted)',
                          }}
                          aria-label={t('toggleDone')}
                        >
                          {tk.done ? <CheckCircle2 size={16} /> : <Circle size={16} />}
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveTaskId(tk.id)}
                          style={{
                            flex: 1,
                            textAlign: 'left',
                            background: 'none',
                            border: 'none',
                            padding: 0,
                            cursor: 'pointer',
                            color: 'var(--text-main)',
                            fontSize: '0.84rem',
                            fontWeight: isActive ? 700 : 500,
                            textDecoration: tk.done ? 'line-through' : 'none',
                            opacity: tk.done ? 0.65 : 1,
                          }}
                        >
                          {tk.title}
                        </button>
                        <span
                          style={{
                            fontSize: '0.73rem',
                            color: 'var(--text-muted)',
                            fontWeight: 600,
                          }}
                        >
                          {tk.completedSessions}/{tk.targetSessions}
                        </span>
                        <button
                          type="button"
                          onClick={() => setTasks((prev) => prev.filter((x) => x.id !== tk.id))}
                          style={{
                            background: 'none',
                            border: 'none',
                            padding: 0,
                            cursor: 'pointer',
                            color: 'var(--text-muted)',
                          }}
                          aria-label={t('deleteTask')}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Today's Session History */}
        <div style={{ ...cardStyle, marginBottom: '16px' }}>
          <h2
            style={{
              fontSize: '0.96rem',
              fontWeight: 700,
              margin: '0 0 8px',
              color: 'var(--text-main)',
            }}
          >
            {t('historyTitle')} ({todayStats.todayFocusLogs.length})
          </h2>
          {todayStats.todayFocusLogs.length === 0 ? (
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0 }}>
              {t('emptyHistory')}
            </p>
          ) : (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {todayStats.todayFocusLogs.slice(0, 16).map((l) => (
                <div
                  key={l.id}
                  style={{
                    padding: '6px 10px',
                    borderRadius: '9px',
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-page)',
                    fontSize: '0.78rem',
                  }}
                >
                  <strong style={{ color: theme.accent }}>{l.completedAt}</strong> · {l.minutes}m ·{' '}
                  {l.taskTitle}
                </div>
              ))}
            </div>
          )}
        </div>

        <NextStepTools currentSlug="pomodoro-study-timer" />
        <ToolSeoContent
          toolSlug="pomodoro-study-timer"
          toolName={t('title')}
          description={t('subtitle')}
          customAbout={t('aboutText')}
          customFeatures={[t('feature1'), t('feature2'), t('feature3'), t('feature4')]}
          customSteps={[
            { title: t('step1Title'), body: t('step1Body') },
            { title: t('step2Title'), body: t('step2Body') },
            { title: t('step3Title'), body: t('step3Body') },
          ]}
          customFaqs={[
            { q: t('faq1Q'), a: t('faq1A') },
            { q: t('faq2Q'), a: t('faq2A') },
            { q: t('faq3Q'), a: t('faq3A') },
            { q: t('faq4Q'), a: t('faq4A') },
            { q: t('faq5Q'), a: t('faq5A') },
            { q: t('faq6Q'), a: t('faq6A') },
            { q: t('faq7Q'), a: t('faq7A') },
            { q: t('faq8Q'), a: t('faq8A') },
          ]}
          includeBreadcrumb
        />
      </div>
    </GlobalContainer>
  );
}
