'use client';

import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useTranslations, useLocale } from 'next-intl';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import {
  Difficulty,
  BrainMode,
  CognitiveCategory,
  ColorId,
  seededRng,
  generateStroopQuestion,
  generateMemoryPuzzle,
  generateLogicQuestion,
  generateSpeedQuestion,
  StroopQuestion,
  MemoryPuzzle,
  LogicQuestion,
  SpeedQuestion,
} from './brainGamesEngine';
import {
  Brain,
  Flame,
  Trophy,
  Calendar,
  Infinity as InfinityIcon,
  HelpCircle,
  X,
  RotateCcw,
  Copy,
  Check,
  Target,
  Grid3X3,
  Hash,
  Zap,
  ArrowRight,
  Sparkles,
  Timer,
} from 'lucide-react';

interface StoredBrainStats {
  played: number;
  bestScore: number;
  streak: number;
  lastDailyDate: string | null;
}

const STORAGE_KEY = 'velnoxlabs_brain_games_stats_v1';
const CATEGORIES: CognitiveCategory[] = ['focus', 'memory', 'logic', 'speed'];
const DAILY_QUESTIONS_PER_STAGE: Record<CognitiveCategory, number> = {
  focus: 5,
  memory: 2,
  logic: 4,
  speed: 5,
};
const TIME_LIMITS: Record<CognitiveCategory, Record<Difficulty, number>> = {
  focus: { kids: 12, adults: 8, genius: 5 },
  memory: { kids: 15, adults: 12, genius: 9 },
  logic: { kids: 20, adults: 15, genius: 10 },
  speed: { kids: 15, adults: 10, genius: 7 },
};

function getTodayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function BrainGamesOnlinePage() {
  const tUI = useTranslations('ToolUI.brainGamesOnline');
  const locale = useLocale();

  const [mode, setMode] = useState<BrainMode>('daily');
  const [difficulty, setDifficulty] = useState<Difficulty>('adults');
  const [activeCat, setActiveCat] = useState<CognitiveCategory>('focus');
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);

  const [stats, setStats] = useState<StoredBrainStats>({
    played: 0,
    bestScore: 0,
    streak: 0,
    lastDailyDate: null,
  });

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setStats(JSON.parse(raw));
    } catch {
      // Ignore
    }
  }, []);

  const saveStats = useCallback((next: StoredBrainStats) => {
    setStats(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  }, []);

  // Session state
  const [sessionId, setSessionId] = useState<number>(() => Date.now());
  const [dailyStageIdx, setDailyStageIdx] = useState(0);
  const [questionIdx, setQuestionIdx] = useState(0);
  const [dailyDone, setDailyDone] = useState(false);
  const [scores, setScores] = useState<
    Record<CognitiveCategory, { correct: number; total: number }>
  >({
    focus: { correct: 0, total: 0 },
    memory: { correct: 0, total: 0 },
    logic: { correct: 0, total: 0 },
    speed: { correct: 0, total: 0 },
  });

  // Unlimited streak, score & progressive level
  const [unlimScore, setUnlimScore] = useState(0);
  const [unlimStreak, setUnlimStreak] = useState(0);
  const [unlimLevel, setUnlimLevel] = useState(1);
  const [unlimLevelProgress, setUnlimLevelProgress] = useState(0);
  const [justLeveledUp, setJustLeveledUp] = useState(false);

  // Feedback flash & countdown timer
  const [feedback, setFeedback] = useState<'correct' | 'wrong' | null>(null);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [timerEnabled, setTimerEnabled] = useState(true);
  const [timeLeft, setTimeLeft] = useState<number>(TIME_LIMITS.focus.adults);
  const isAdvancingRef = useRef(false);

  const todayStr = useMemo(() => getTodayStr(), []);
  const currentCat = mode === 'daily' ? CATEGORIES[dailyStageIdx] : activeCat;
  const currentLevel = mode === 'daily' ? questionIdx + 1 : unlimLevel;
  const maxTimeForQuestion = Math.max(
    4,
    TIME_LIMITS[currentCat][difficulty] - Math.floor((currentLevel - 1) / 2)
  );

  const currentRng = useMemo(() => {
    const seed =
      mode === 'daily'
        ? `brain-daily-${todayStr}-${difficulty}-${currentCat}-${questionIdx}`
        : `brain-unlim-${sessionId}-${difficulty}-${currentCat}-${questionIdx}`;
    return seededRng(seed);
  }, [mode, todayStr, sessionId, difficulty, currentCat, questionIdx]);

  const stroopQ: StroopQuestion | null = useMemo(
    () =>
      currentCat === 'focus' ? generateStroopQuestion(difficulty, currentRng, currentLevel) : null,
    [currentCat, difficulty, currentRng, currentLevel]
  );

  const memoryP: MemoryPuzzle | null = useMemo(
    () =>
      currentCat === 'memory' ? generateMemoryPuzzle(difficulty, currentLevel, currentRng) : null,
    [currentCat, difficulty, currentLevel, currentRng]
  );

  const logicQ: LogicQuestion | null = useMemo(
    () =>
      currentCat === 'logic' ? generateLogicQuestion(difficulty, currentRng, currentLevel) : null,
    [currentCat, difficulty, currentRng, currentLevel]
  );

  const speedQ: SpeedQuestion | null = useMemo(
    () =>
      currentCat === 'speed' ? generateSpeedQuestion(difficulty, currentRng, currentLevel) : null,
    [currentCat, difficulty, currentRng, currentLevel]
  );

  // Memory phase state
  const [memoryPhase, setMemoryPhase] = useState<'preview' | 'input' | 'review'>('preview');
  const [memorySelected, setMemorySelected] = useState<number[]>([]);

  useEffect(() => {
    if (currentCat !== 'memory' || !memoryP || dailyDone) return;
    setMemorySelected([]);
    setMemoryPhase('preview');
    const timer = setTimeout(() => {
      setMemoryPhase('input');
    }, memoryP.previewMs);
    return () => clearTimeout(timer);
  }, [currentCat, memoryP, dailyDone]);

  const triggerFeedback = useCallback((type: 'correct' | 'wrong') => {
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    setFeedback(type);
    feedbackTimerRef.current = setTimeout(() => setFeedback(null), 380);
  }, []);

  const resetSession = useCallback(
    (
      nextMode: BrainMode = mode,
      nextDiff: Difficulty = difficulty,
      nextCat: CognitiveCategory = activeCat
    ) => {
      setMode(nextMode);
      setDifficulty(nextDiff);
      setActiveCat(nextCat);
      setDailyStageIdx(0);
      setQuestionIdx(0);
      setDailyDone(false);
      setUnlimScore(0);
      setUnlimStreak(0);
      setUnlimLevel(1);
      setUnlimLevelProgress(0);
      setJustLeveledUp(false);
      setScores({
        focus: { correct: 0, total: 0 },
        memory: { correct: 0, total: 0 },
        logic: { correct: 0, total: 0 },
        speed: { correct: 0, total: 0 },
      });
      setSessionId(Date.now());
      setFeedback(null);
    },
    [mode, difficulty, activeCat]
  );

  const advanceQuestion = useCallback(
    (cat: CognitiveCategory, isCorrect: boolean) => {
      if (isAdvancingRef.current) return;
      isAdvancingRef.current = true;
      triggerFeedback(isCorrect ? 'correct' : 'wrong');

      if (mode === 'unlimited') {
        if (isCorrect) {
          setUnlimScore((s) => s + 10 * unlimLevel);
          setUnlimStreak((st) => st + 1);
          const neededForLevelUp = cat === 'memory' ? 1 : 3;
          const nextProg = unlimLevelProgress + 1;
          if (nextProg >= neededForLevelUp) {
            setUnlimLevel((lv) => lv + 1);
            setUnlimLevelProgress(0);
            setJustLeveledUp(true);
            setTimeout(() => setJustLeveledUp(false), 1200);
          } else {
            setUnlimLevelProgress(nextProg);
          }
        } else {
          setUnlimStreak(0);
        }
        setTimeout(() => {
          isAdvancingRef.current = false;
          setQuestionIdx((q) => q + 1);
        }, 280);
        return;
      }

      // Daily Quiz progression
      const updatedScores = {
        ...scores,
        [cat]: {
          correct: scores[cat].correct + (isCorrect ? 1 : 0),
          total: scores[cat].total + 1,
        },
      };
      setScores(updatedScores);

      const maxQ = DAILY_QUESTIONS_PER_STAGE[cat];
      setTimeout(() => {
        isAdvancingRef.current = false;
        if (questionIdx + 1 < maxQ) {
          setQuestionIdx((q) => q + 1);
        } else if (dailyStageIdx + 1 < CATEGORIES.length) {
          setDailyStageIdx((s) => s + 1);
          setQuestionIdx(0);
        } else {
          // Daily quiz completed!
          setDailyDone(true);
          const totalCorrect = CATEGORIES.reduce((acc, c) => acc + updatedScores[c].correct, 0);
          const totalCount = CATEGORIES.reduce((acc, c) => acc + updatedScores[c].total, 0);
          const finalPct = totalCount > 0 ? Math.round((totalCorrect / totalCount) * 100) : 0;

          const isNewDay = stats.lastDailyDate !== todayStr;
          const nextStreak = isNewDay ? stats.streak + 1 : stats.streak;
          saveStats({
            played: stats.played + 1,
            bestScore: Math.max(stats.bestScore, finalPct),
            streak: Math.max(1, nextStreak),
            lastDailyDate: todayStr,
          });
        }
      }, 320);
    },
    [
      mode,
      scores,
      questionIdx,
      dailyStageIdx,
      stats,
      todayStr,
      saveStats,
      triggerFeedback,
      unlimLevel,
      unlimLevelProgress,
    ]
  );

  // Reset countdown whenever a new question starts
  useEffect(() => {
    isAdvancingRef.current = false;
    setTimeLeft(maxTimeForQuestion);
  }, [maxTimeForQuestion, questionIdx, dailyStageIdx, mode, sessionId]);

  // Live countdown tick
  useEffect(() => {
    if (!timerEnabled || dailyDone || showGuide) return;
    if (currentCat === 'memory' && memoryPhase !== 'input') return;

    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          advanceQuestion(currentCat, false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [timerEnabled, dailyDone, showGuide, currentCat, memoryPhase, advanceQuestion]);

  const handleMemoryCellClick = (idx: number) => {
    if (memoryPhase !== 'input' || !memoryP) return;
    if (memorySelected.includes(idx)) return;

    const nextSelected = [...memorySelected, idx];
    setMemorySelected(nextSelected);

    const isTarget = memoryP.targets.includes(idx);
    if (!isTarget) {
      setMemoryPhase('review');
      advanceQuestion('memory', false);
      return;
    }

    if (nextSelected.length === memoryP.targets.length) {
      setMemoryPhase('review');
      advanceQuestion('memory', true);
    }
  };

  const getColorLabel = (id: ColorId): string => {
    switch (id) {
      case 'red':
        return tUI('colorRed');
      case 'blue':
        return tUI('colorBlue');
      case 'green':
        return tUI('colorGreen');
      case 'yellow':
        return tUI('colorYellow');
      case 'purple':
        return tUI('colorPurple');
      case 'orange':
        return tUI('colorOrange');
    }
  };

  const getCategoryLabel = (cat: CognitiveCategory): string => {
    switch (cat) {
      case 'focus':
        return tUI('catFocus');
      case 'memory':
        return tUI('catMemory');
      case 'logic':
        return tUI('catLogic');
      case 'speed':
        return tUI('catSpeed');
    }
  };

  const dailySummary = useMemo(() => {
    const perCat = CATEGORIES.map((c) => {
      const s = scores[c];
      const pct = s.total > 0 ? Math.round((s.correct / s.total) * 100) : 0;
      return { cat: c, pct, correct: s.correct, total: s.total };
    });
    const totalCorrect = perCat.reduce((a, b) => a + b.correct, 0);
    const totalQ = perCat.reduce((a, b) => a + b.total, 0);
    const overall = totalQ > 0 ? Math.round((totalCorrect / totalQ) * 100) : 0;
    return { perCat, overall };
  }, [scores]);

  const handleShareResult = async () => {
    const bars = dailySummary.perCat
      .map((item) => {
        const icon =
          item.cat === 'focus'
            ? '🎯'
            : item.cat === 'memory'
              ? '🧩'
              : item.cat === 'logic'
                ? '🔢'
                : '⚡';
        const filled = Math.round(item.pct / 20);
        return `${icon} ${getCategoryLabel(item.cat)}: ${'🟩'.repeat(filled)}${'⬜'.repeat(5 - filled)} ${item.pct}%`;
      })
      .join('\n');

    const text = `🧠 VelnoxLabs Brain Games (${todayStr})\nScore: ${dailySummary.overall}/100 | ${tUI(`diff_${difficulty}`)}\n${bars}\nhttps://velnoxlabs.com/tools/brain-games-online`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore
    }
  };

  const borderFlash =
    feedback === 'correct'
      ? '2px solid #10b981'
      : feedback === 'wrong'
        ? '2px solid #ef4444'
        : '1px solid var(--border-color)';

  return (
    <GlobalContainer>
      <div
        style={{
          paddingTop: 'var(--space-4)',
          paddingBottom: 'var(--space-12)',
          maxWidth: '920px',
          margin: '0 auto',
        }}
      >
        <SectionHeading title={tUI('title')} subtitle={tUI('subtitle')} />

        {/* Top Bar: Mode + Difficulty + Stats */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            padding: '10px 14px',
            borderRadius: '14px',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            marginBottom: '10px',
          }}
        >
          {/* Mode Tabs */}
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => resetSession('daily', difficulty, activeCat)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '7px 12px',
                borderRadius: '10px',
                border: mode === 'daily' ? '1px solid #3b82f6' : '1px solid var(--border-color)',
                background: mode === 'daily' ? '#2563eb' : 'transparent',
                color: mode === 'daily' ? '#ffffff' : 'var(--text-main)',
                fontWeight: 600,
                fontSize: '0.85rem',
                cursor: 'pointer',
              }}
            >
              <Calendar size={15} />
              {tUI('modeDaily')}
            </button>
            <button
              type="button"
              onClick={() => resetSession('unlimited', difficulty, activeCat)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '7px 12px',
                borderRadius: '10px',
                border:
                  mode === 'unlimited' ? '1px solid #10b981' : '1px solid var(--border-color)',
                background: mode === 'unlimited' ? '#059669' : 'transparent',
                color: mode === 'unlimited' ? '#ffffff' : 'var(--text-main)',
                fontWeight: 600,
                fontSize: '0.85rem',
                cursor: 'pointer',
              }}
            >
              <InfinityIcon size={15} />
              {tUI('modeUnlimited')}
            </button>
          </div>

          {/* Difficulty Toggle */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            {(['kids', 'adults', 'genius'] as Difficulty[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => resetSession(mode, d, activeCat)}
                style={{
                  padding: '6px 11px',
                  borderRadius: '999px',
                  border: difficulty === d ? '1px solid #8b5cf6' : '1px solid #475569',
                  background: difficulty === d ? '#7c3aed' : 'transparent',
                  color: difficulty === d ? '#ffffff' : 'var(--text-main)',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {tUI(`diff_${d}`)}
              </button>
            ))}
          </div>

          {/* Stats & Help */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '5px 10px',
                borderRadius: '999px',
                background: 'rgba(245, 158, 11, 0.14)',
                color: '#f59e0b',
                fontSize: '0.8rem',
                fontWeight: 700,
              }}
            >
              <Flame size={14} />
              {mode === 'unlimited' ? unlimStreak : stats.streak}
            </span>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '5px 10px',
                borderRadius: '999px',
                background: 'rgba(59, 130, 246, 0.14)',
                color: '#3b82f6',
                fontSize: '0.8rem',
                fontWeight: 700,
              }}
            >
              <Trophy size={14} />
              {mode === 'unlimited' ? unlimScore : `${stats.bestScore}%`}
            </span>
            <button
              type="button"
              onClick={() => setTimerEnabled((t) => !t)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '6px 10px',
                borderRadius: '10px',
                border: timerEnabled ? '1px solid #3b82f6' : '1px solid #475569',
                background: timerEnabled ? 'rgba(59, 130, 246, 0.14)' : 'transparent',
                color: timerEnabled ? '#3b82f6' : 'var(--text-main)',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <Timer size={14} />
              {timerEnabled ? tUI('timerOn') : tUI('timerOff')}
            </button>
            <button
              type="button"
              onClick={() => setShowGuide(true)}
              aria-label={tUI('howToPlay')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '6px 10px',
                borderRadius: '10px',
                border: '1px solid #475569',
                background: 'transparent',
                color: 'var(--text-main)',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <HelpCircle size={14} />
              {tUI('howToPlay')}
            </button>
          </div>
        </div>

        {/* Category Stepper / Picker */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
            gap: '8px',
            marginBottom: '12px',
          }}
        >
          {CATEGORIES.map((cat, idx) => {
            const isActive = currentCat === cat && !dailyDone;
            const isCompleted = mode === 'daily' && (dailyDone || idx < dailyStageIdx);
            const Icon =
              cat === 'focus' ? Target : cat === 'memory' ? Grid3X3 : cat === 'logic' ? Hash : Zap;

            return (
              <button
                key={cat}
                type="button"
                disabled={mode === 'daily'}
                onClick={() => mode === 'unlimited' && resetSession('unlimited', difficulty, cat)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  padding: '8px 6px',
                  borderRadius: '10px',
                  border: isActive
                    ? '2px solid #3b82f6'
                    : isCompleted
                      ? '1px solid #10b981'
                      : '1px solid #475569',
                  background: isActive
                    ? 'rgba(59, 130, 246, 0.16)'
                    : isCompleted
                      ? 'rgba(16, 185, 129, 0.12)'
                      : 'var(--bg-card)',
                  color: 'var(--text-main)',
                  fontWeight: 600,
                  fontSize: '0.82rem',
                  cursor: mode === 'unlimited' ? 'pointer' : 'default',
                  opacity: mode === 'daily' && !isActive && !isCompleted ? 0.65 : 1,
                }}
              >
                <Icon size={15} />
                <span>{getCategoryLabel(cat)}</span>
              </button>
            );
          })}
        </div>

        {/* Main 1-Screen Game Stage */}
        <div
          style={{
            borderRadius: '16px',
            background: 'var(--bg-card)',
            border: borderFlash,
            padding: '18px 16px',
            minHeight: '340px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'border-color 0.2s ease',
          }}
        >
          {dailyDone ? (
            /* Daily Quiz Results Screen */
            <div style={{ width: '100%', maxWidth: '520px', textAlign: 'center' }}>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '6px 14px',
                  borderRadius: '999px',
                  background: 'rgba(16, 185, 129, 0.15)',
                  color: '#10b981',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  marginBottom: '10px',
                }}
              >
                <Brain size={16} />
                {tUI('dailyComplete')}
              </div>

              <div
                style={{
                  fontSize: '2.6rem',
                  fontWeight: 800,
                  lineHeight: 1.1,
                  marginBottom: '4px',
                }}
              >
                {dailySummary.overall}
                <span style={{ fontSize: '1.1rem', opacity: 0.7 }}>/100</span>
              </div>
              <p style={{ fontSize: '0.9rem', opacity: 0.8, marginBottom: '16px' }}>
                {dailySummary.overall >= 85
                  ? tUI('rankGenius')
                  : dailySummary.overall >= 60
                    ? tUI('rankSharp')
                    : tUI('rankWarmup')}
              </p>

              {/* 4-Category Breakdown */}
              <div style={{ display: 'grid', gap: '8px', marginBottom: '16px', textAlign: 'left' }}>
                {dailySummary.perCat.map((item) => (
                  <div key={item.cat}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: '0.82rem',
                        fontWeight: 600,
                        marginBottom: '4px',
                      }}
                    >
                      <span>{getCategoryLabel(item.cat)}</span>
                      <span>
                        {item.correct}/{item.total} ({item.pct}%)
                      </span>
                    </div>
                    <div
                      style={{
                        height: '8px',
                        borderRadius: '999px',
                        background: 'rgba(148, 163, 184, 0.2)',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          width: `${item.pct}%`,
                          height: '100%',
                          borderRadius: '999px',
                          background:
                            item.pct >= 75 ? '#10b981' : item.pct >= 50 ? '#3b82f6' : '#f59e0b',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Actions */}
              <div
                style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '8px' }}
              >
                <button
                  type="button"
                  onClick={handleShareResult}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '9px 16px',
                    borderRadius: '10px',
                    border: 'none',
                    background: '#2563eb',
                    color: '#ffffff',
                    fontWeight: 600,
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                  }}
                >
                  {copied ? <Check size={15} /> : <Copy size={15} />}
                  {copied ? tUI('copied') : tUI('shareResult')}
                </button>
                <button
                  type="button"
                  onClick={() => resetSession('unlimited', difficulty, 'focus')}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '9px 16px',
                    borderRadius: '10px',
                    border: '1px solid #475569',
                    background: 'transparent',
                    color: 'var(--text-main)',
                    fontWeight: 600,
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                  }}
                >
                  <InfinityIcon size={15} />
                  {tUI('playUnlimited')}
                </button>
                <button
                  type="button"
                  onClick={() => resetSession('daily', difficulty, activeCat)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '9px 14px',
                    borderRadius: '10px',
                    border: '1px solid #475569',
                    background: 'transparent',
                    color: 'var(--text-main)',
                    fontWeight: 600,
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                  }}
                >
                  <RotateCcw size={15} />
                  {tUI('retry')}
                </button>
              </div>
            </div>
          ) : (
            /* Active Mini-Game Stage */
            <div style={{ width: '100%', maxWidth: '520px', textAlign: 'center' }}>
              {/* Stage Progress & Countdown Timer */}
              <div style={{ marginBottom: '12px' }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    marginBottom: '6px',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ opacity: 0.75 }}>
                      {mode === 'daily'
                        ? `${tUI('roundLabel')} ${dailyStageIdx + 1}/4 • ${questionIdx + 1}/${DAILY_QUESTIONS_PER_STAGE[currentCat]}`
                        : `${getCategoryLabel(currentCat)} • ${tUI('levelLabel')} ${unlimLevel}`}
                    </span>
                    {mode === 'unlimited' && justLeveledUp && (
                      <span
                        style={{
                          padding: '2px 8px',
                          borderRadius: '999px',
                          background: 'rgba(168, 85, 247, 0.2)',
                          color: '#a855f7',
                          fontWeight: 700,
                          fontSize: '0.75rem',
                        }}
                      >
                        ⬆️ {tUI('levelUp')}
                      </span>
                    )}
                  </span>
                  {timerEnabled && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '2px 9px',
                        borderRadius: '999px',
                        fontWeight: 700,
                        background:
                          timeLeft <= 3
                            ? 'rgba(239, 68, 68, 0.18)'
                            : timeLeft <= Math.ceil(maxTimeForQuestion / 2)
                              ? 'rgba(245, 158, 11, 0.18)'
                              : 'rgba(16, 185, 129, 0.16)',
                        color:
                          timeLeft <= 3
                            ? '#ef4444'
                            : timeLeft <= Math.ceil(maxTimeForQuestion / 2)
                              ? '#f59e0b'
                              : '#10b981',
                      }}
                    >
                      <Timer size={13} />
                      {timeLeft}s
                    </span>
                  )}
                </div>
                {timerEnabled && (
                  <div
                    style={{
                      width: '100%',
                      height: '6px',
                      borderRadius: '999px',
                      background: 'rgba(148, 163, 184, 0.2)',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${Math.max(0, Math.min(100, (timeLeft / maxTimeForQuestion) * 100))}%`,
                        height: '100%',
                        borderRadius: '999px',
                        transition: 'width 0.35s linear, background-color 0.25s ease',
                        background:
                          timeLeft <= 3
                            ? '#ef4444'
                            : timeLeft <= Math.ceil(maxTimeForQuestion / 2)
                              ? '#f59e0b'
                              : '#10b981',
                      }}
                    />
                  </div>
                )}
              </div>

              {/* 1. FOCUS (Stroop) */}
              {currentCat === 'focus' && stroopQ && (
                <div>
                  <p style={{ fontSize: '0.88rem', opacity: 0.85, marginBottom: '12px' }}>
                    {tUI('focusPrompt')}
                  </p>
                  <div
                    style={{
                      fontSize: '2.5rem',
                      fontWeight: 900,
                      letterSpacing: '0.06em',
                      color: stroopQ.inkHex,
                      padding: '16px',
                      borderRadius: '12px',
                      background: 'rgba(15, 23, 42, 0.35)',
                      border: '1px solid #475569',
                      marginBottom: '16px',
                      textTransform: 'uppercase',
                    }}
                  >
                    {getColorLabel(stroopQ.wordColor)}
                  </div>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                      gap: '10px',
                    }}
                  >
                    {stroopQ.options.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => advanceQuestion('focus', opt.id === stroopQ.inkColor)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '8px',
                          padding: '12px',
                          borderRadius: '10px',
                          border: '1px solid #475569',
                          background: 'rgba(15, 23, 42, 0.25)',
                          color: 'var(--text-main)',
                          fontWeight: 700,
                          fontSize: '0.95rem',
                          cursor: 'pointer',
                        }}
                      >
                        <span
                          style={{
                            width: '16px',
                            height: '16px',
                            borderRadius: '999px',
                            background: opt.hex,
                            display: 'inline-block',
                          }}
                        />
                        {getColorLabel(opt.id)}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 2. MEMORY (Pattern Matrix) */}
              {currentCat === 'memory' && memoryP && (
                <div>
                  <p style={{ fontSize: '0.88rem', opacity: 0.85, marginBottom: '12px' }}>
                    {memoryPhase === 'preview' ? tUI('memoryWatch') : tUI('memoryTap')}
                  </p>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: `repeat(${memoryP.gridSize}, minmax(0, 1fr))`,
                      gap: '8px',
                      maxWidth: memoryP.gridSize >= 5 ? '290px' : '250px',
                      margin: '0 auto',
                    }}
                  >
                    {Array.from({ length: memoryP.gridSize * memoryP.gridSize }, (_, idx) => {
                      const isTarget = memoryP.targets.includes(idx);
                      const isPicked = memorySelected.includes(idx);

                      let bg = 'rgba(15, 23, 42, 0.35)';
                      let border = '2px solid #475569';
                      if (memoryPhase === 'preview' && isTarget) {
                        bg = '#3b82f6';
                        border = '2px solid #60a5fa';
                      } else if (isPicked && isTarget) {
                        bg = '#10b981';
                        border = '2px solid #34d399';
                      } else if (isPicked && !isTarget) {
                        bg = '#ef4444';
                        border = '2px solid #f87171';
                      } else if (memoryPhase === 'review' && isTarget) {
                        bg = 'rgba(59, 130, 246, 0.45)';
                        border = '2px solid #60a5fa';
                      }

                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleMemoryCellClick(idx)}
                          style={{
                            aspectRatio: '1 / 1',
                            borderRadius: '10px',
                            background: bg,
                            border,
                            cursor: memoryPhase === 'input' ? 'pointer' : 'default',
                            transition: 'all 0.15s ease',
                          }}
                        />
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 3. LOGIC (Number Sequence) */}
              {currentCat === 'logic' && logicQ && (
                <div>
                  <p style={{ fontSize: '0.88rem', opacity: 0.85, marginBottom: '12px' }}>
                    {tUI('logicPrompt')}
                  </p>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'center',
                      alignItems: 'center',
                      gap: '8px',
                      flexWrap: 'wrap',
                      marginBottom: '18px',
                    }}
                  >
                    {logicQ.sequence.map((val, i) => (
                      <div
                        key={i}
                        style={{
                          minWidth: '48px',
                          height: '48px',
                          padding: '0 10px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          borderRadius: '10px',
                          border: val === '?' ? '2px dashed #3b82f6' : '1px solid #475569',
                          background:
                            val === '?' ? 'rgba(59, 130, 246, 0.14)' : 'rgba(15, 23, 42, 0.35)',
                          fontWeight: 800,
                          fontSize: '1.15rem',
                        }}
                      >
                        {val}
                      </div>
                    ))}
                  </div>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                      gap: '10px',
                    }}
                  >
                    {logicQ.options.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => advanceQuestion('logic', opt === logicQ.answer)}
                        style={{
                          padding: '12px',
                          borderRadius: '10px',
                          border: '1px solid #475569',
                          background: 'rgba(15, 23, 42, 0.25)',
                          color: 'var(--text-main)',
                          fontWeight: 700,
                          fontSize: '1.05rem',
                          cursor: 'pointer',
                        }}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 4. SPEED (Quick Mental Math) */}
              {currentCat === 'speed' && speedQ && (
                <div>
                  <p style={{ fontSize: '0.88rem', opacity: 0.85, marginBottom: '12px' }}>
                    {tUI('speedPrompt')}
                  </p>
                  <div
                    style={{
                      fontSize: '2.1rem',
                      fontWeight: 800,
                      padding: '16px',
                      borderRadius: '12px',
                      background: 'rgba(15, 23, 42, 0.35)',
                      border: '1px solid #475569',
                      marginBottom: '16px',
                    }}
                  >
                    {speedQ.prompt}
                  </div>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                      gap: '10px',
                    }}
                  >
                    {speedQ.options.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => advanceQuestion('speed', opt === speedQ.answer)}
                        style={{
                          padding: '12px',
                          borderRadius: '10px',
                          border: '1px solid #475569',
                          background: 'rgba(15, 23, 42, 0.25)',
                          color: 'var(--text-main)',
                          fontWeight: 700,
                          fontSize: '1.05rem',
                          cursor: 'pointer',
                        }}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Cross-link strip to Wordle Unlimited & All Games */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            marginTop: '12px',
            padding: '10px 14px',
            borderRadius: '12px',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            fontSize: '0.85rem',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', opacity: 0.85 }}>
            <Sparkles size={15} color="#a855f7" />
            {tUI('crossPromoText')}
          </span>
          <Link
            prefetch={false}
            href={`/${locale}/tools/wordle-unlimited-game`}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              color: '#3b82f6',
              fontWeight: 600,
              textDecoration: 'none',
            }}
          >
            {tUI('crossPromoCta')}
            <ArrowRight size={14} />
          </Link>
        </div>

        {/* How to Play Modal */}
        {showGuide && (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 60,
              background: 'rgba(0,0,0,0.6)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '16px',
            }}
          >
            <div
              style={{
                width: '100%',
                maxWidth: '440px',
                borderRadius: '16px',
                background: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                padding: '20px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '12px',
                }}
              >
                <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700 }}>
                  {tUI('howToPlay')}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--text-main)',
                    cursor: 'pointer',
                  }}
                >
                  <X size={18} />
                </button>
              </div>
              <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '0.88rem', lineHeight: 1.6 }}>
                <li>{tUI('guide1')}</li>
                <li>{tUI('guide2')}</li>
                <li>{tUI('guide3')}</li>
                <li>{tUI('guide4')}</li>
              </ul>
            </div>
          </div>
        )}

        <div style={{ marginTop: 'var(--space-10)' }}>
          <ToolSeoContent
            includeBreadcrumb
            toolSlug="brain-games-online"
            toolName={tUI('title')}
            description={tUI('subtitle')}
            customAbout={tUI('aboutText')}
            customFeatures={[tUI('feature1'), tUI('feature2'), tUI('feature3'), tUI('feature4')]}
            customSteps={[
              { title: tUI('step1Title'), body: tUI('step1Body') },
              { title: tUI('step2Title'), body: tUI('step2Body') },
              { title: tUI('step3Title'), body: tUI('step3Body') },
            ]}
            customFaqs={[
              { q: tUI('faq1Q'), a: tUI('faq1A') },
              { q: tUI('faq2Q'), a: tUI('faq2A') },
              { q: tUI('faq3Q'), a: tUI('faq3A') },
            ]}
          />
        </div>
      </div>
    </GlobalContainer>
  );
}
