'use client';

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import {
  QUIZ_QUESTIONS,
  QuizQuestion,
  getQuizLocalized,
  seededRandomQuiz,
  formatLargeNumber,
  calculateQuizScore,
  calculateSurvivalLifeLoss,
} from './quizData';
import {
  Brain,
  Lock,
  ArrowRight,
  Trophy,
  Flame,
  Copy,
  Check,
  Sparkles,
  Calendar,
  Infinity as InfinityIcon,
  Heart,
  Timer,
  HelpCircle,
  X,
  Calculator,
  Play,
} from 'lucide-react';

type QuizMode = 'daily' | 'unlimited' | 'survival';

interface StoredQuizStats {
  streak: number;
  lastDailyDate: string;
  dailyScores: Record<string, number>;
  bestSurvivalAnswered: number;
}

const STORAGE_KEY = 'velnoxlabs_estimation_quiz_stats_v1';
const SURVIVAL_TIME_SEC = 15;

function getTodayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getYesterdayStr(): string {
  const now = new Date();
  now.setDate(now.getDate() - 1);
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function DailyEstimationQuizPage() {
  const tUI = useTranslations('ToolUI.dailyEstimationQuiz');
  const locale = useLocale();

  const [mode, setMode] = useState<QuizMode>('daily');
  const [showGuide, setShowGuide] = useState<boolean>(true);
  const [showCalc, setShowCalc] = useState<boolean>(false);
  const [copiedShare, setCopiedShare] = useState<boolean>(false);

  // Calculator state
  const [calcExpr, setCalcExpr] = useState<string>('');
  const [calcResult, setCalcResult] = useState<string>('');
  const [scratchNotes, setScratchNotes] = useState<string>('');

  // Stats
  const [stats, setStats] = useState<StoredQuizStats>({
    streak: 0,
    lastDailyDate: '',
    dailyScores: {},
    bestSurvivalAnswered: 0,
  });

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setStats(JSON.parse(raw));
    } catch {
      // Ignore
    }
  }, []);

  const saveStats = useCallback((next: StoredQuizStats) => {
    setStats(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  }, []);

  const todayStr = useMemo(() => getTodayStr(), []);
  const [seedCounter, setSeedCounter] = useState<number>(() => Date.now());
  const [guessInput, setGuessInput] = useState<string>('');
  const [isLocked, setIsLocked] = useState<boolean>(false);
  const [lastScore, setLastScore] = useState<number>(0);
  const [lastOom, setLastOom] = useState<number>(0);

  // Survival State
  const [survivalStarted, setSurvivalStarted] = useState<boolean>(false);
  const [survivalLife, setSurvivalLife] = useState<number>(10.0);
  const [survivalTimeLeft, setSurvivalTimeLeft] = useState<number>(SURVIVAL_TIME_SEC);
  const [survivalAnswered, setSurvivalAnswered] = useState<number>(0);
  const [survivalLastLoss, setSurvivalLastLoss] = useState<number>(0);
  const [survivalGameOver, setSurvivalGameOver] = useState<boolean>(false);

  const currentQuestion: QuizQuestion = useMemo(() => {
    if (mode === 'daily') {
      const rng = seededRandomQuiz(`quiz-daily-${todayStr}`);
      const idx = Math.floor(rng() * QUIZ_QUESTIONS.length);
      return QUIZ_QUESTIONS[idx];
    }
    const rng = seededRandomQuiz(`quiz-${mode}-${seedCounter}`);
    const idx = Math.floor(rng() * QUIZ_QUESTIONS.length);
    return QUIZ_QUESTIONS[idx];
  }, [mode, todayStr, seedCounter]);

  const qLoc = getQuizLocalized(currentQuestion, locale);

  // Survival countdown timer
  useEffect(() => {
    if (mode !== 'survival' || !survivalStarted || isLocked || survivalGameOver) return;
    if (survivalTimeLeft <= 0) {
      // Time expired -> deduct 2.5 life
      const loss = 2.5;
      const nextLife = Math.max(0, +(survivalLife - loss).toFixed(1));
      setSurvivalLastLoss(loss);
      setSurvivalLife(nextLife);
      setLastScore(0);
      setLastOom(2.5);
      setIsLocked(true);
      if (nextLife <= 0) {
        setSurvivalGameOver(true);
      }
      return;
    }
    const timer = setTimeout(() => setSurvivalTimeLeft((t) => t - 1), 1000);
    return () => clearTimeout(timer);
  }, [mode, survivalStarted, isLocked, survivalGameOver, survivalTimeLeft, survivalLife]);

  const handleModeSwitch = (nextMode: QuizMode) => {
    setMode(nextMode);
    setGuessInput('');
    setIsLocked(false);
    setSurvivalStarted(false);
    setSurvivalLife(10.0);
    setSurvivalTimeLeft(SURVIVAL_TIME_SEC);
    setSurvivalAnswered(0);
    setSurvivalGameOver(false);
    setSeedCounter(Date.now());
  };

  const applyMultiplier = (mult: number) => {
    if (isLocked) return;
    const base = parseFloat(guessInput) || 1;
    setGuessInput(String(Math.round(base * mult)));
  };

  const handleCalcButton = (val: string) => {
    if (val === 'C') {
      setCalcExpr('');
      setCalcResult('');
      return;
    }
    if (val === '=') {
      try {
        const sanitized = calcExpr.replace(/[^0-9+\-*/().\s]/g, '');
        if (!sanitized) return;
        const fn = new Function(`return (${sanitized})`);
        const res = Number(fn());
        if (Number.isFinite(res)) {
          setCalcResult(res >= 100 ? Math.round(res).toLocaleString() : res.toFixed(2));
        }
      } catch {
        setCalcResult('Err');
      }
      return;
    }
    setCalcExpr((prev) => prev + val);
  };

  const handleLockIn = () => {
    if (isLocked) return;
    const parsedGuess = parseFloat(guessInput);
    if (!guessInput || Number.isNaN(parsedGuess) || parsedGuess <= 0) return;

    const { score, oomError } = calculateQuizScore(parsedGuess, currentQuestion.answer);
    setLastScore(score);
    setLastOom(Number(oomError.toFixed(2)));
    setIsLocked(true);

    if (mode === 'daily') {
      if (!stats.dailyScores[todayStr]) {
        const yesterday = getYesterdayStr();
        const nextStreak = stats.lastDailyDate === yesterday ? stats.streak + 1 : 1;
        saveStats({
          ...stats,
          streak: nextStreak,
          lastDailyDate: todayStr,
          dailyScores: { ...stats.dailyScores, [todayStr]: score },
        });
      }
    } else if (mode === 'survival') {
      const loss = calculateSurvivalLifeLoss(parsedGuess, currentQuestion.answer);
      const nextLife = Math.max(0, +(survivalLife - loss).toFixed(1));
      const nextCount = survivalAnswered + 1;
      setSurvivalLastLoss(loss);
      setSurvivalLife(nextLife);
      setSurvivalAnswered(nextCount);

      if (nextLife <= 0) {
        setSurvivalGameOver(true);
        if (nextCount > stats.bestSurvivalAnswered) {
          saveStats({ ...stats, bestSurvivalAnswered: nextCount });
        }
      } else if (nextCount > stats.bestSurvivalAnswered) {
        saveStats({ ...stats, bestSurvivalAnswered: nextCount });
      }
    }
  };

  const handleNextQuestion = () => {
    setGuessInput('');
    setIsLocked(false);
    setSeedCounter((s) => s + 1);
    if (mode === 'survival') {
      setSurvivalTimeLeft(SURVIVAL_TIME_SEC);
    }
  };

  const handleStartSurvival = () => {
    setSurvivalStarted(true);
    setSurvivalLife(10.0);
    setSurvivalTimeLeft(SURVIVAL_TIME_SEC);
    setSurvivalAnswered(0);
    setSurvivalGameOver(false);
    setGuessInput('');
    setIsLocked(false);
    setSeedCounter(Date.now());
  };

  const handleCopyShare = () => {
    const text =
      mode === 'survival'
        ? `VelnoxLabs Survival Quiz\nQuestions Survived: ${survivalAnswered}\nPlay free at velnoxlabs.com/tools/daily-estimation-quiz`
        : `VelnoxLabs Daily Question (${todayStr})\nScore: ${lastScore}/100 (${lastOom} orders of magnitude off)\nPlay free at velnoxlabs.com/tools/daily-estimation-quiz`;
    navigator.clipboard.writeText(text);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2000);
  };

  return (
    <GlobalContainer maxWidth="2xl">
      <div style={{ paddingTop: 'var(--space-8)', paddingBottom: 'var(--space-16)' }}>
        <SectionHeading
          title={tUI('title')}
          subtitle={tUI('subtitle')}
          toolSlug="daily-estimation-quiz"
        />

        {/* Top Mode & Stats Bar */}
        <div
          style={{
            marginTop: 'var(--space-6)',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: '12px',
            padding: '12px 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
            marginBottom: '14px',
          }}
        >
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {[
              { id: 'daily', label: tUI('modeDaily'), icon: Calendar },
              { id: 'unlimited', label: tUI('modeUnlimited'), icon: InfinityIcon },
              { id: 'survival', label: tUI('modeSurvival'), icon: Flame },
            ].map((m) => {
              const Icon = m.icon;
              const active = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleModeSwitch(m.id as QuizMode)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '6px 12px',
                    borderRadius: '8px',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    border: active ? '1px solid #3b82f6' : '1px solid var(--border-color)',
                    backgroundColor: active ? '#3b82f6' : 'var(--bg-page)',
                    color: active ? '#ffffff' : 'var(--text-main)',
                  }}
                >
                  <Icon size={14} />
                  {m.label}
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                fontSize: '0.78rem',
                fontWeight: 700,
                color: '#f59e0b',
                backgroundColor: 'rgba(245, 158, 11, 0.1)',
                padding: '4px 10px',
                borderRadius: '16px',
              }}
            >
              <Flame size={14} />
              <span>
                {mode === 'survival'
                  ? `${tUI('bestSurvivalLabel')}: ${stats.bestSurvivalAnswered}`
                  : `${tUI('streakLabel')}: ${stats.streak}`}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setShowCalc((v) => !v)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '4px 10px',
                borderRadius: '8px',
                border: '1px solid var(--border-color)',
                backgroundColor: showCalc ? '#8b5cf6' : 'var(--bg-page)',
                color: showCalc ? '#ffffff' : 'var(--text-main)',
                fontSize: '0.75rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <Calculator size={13} />
              {tUI('calcBtn')}
            </button>

            <button
              type="button"
              onClick={() => setShowGuide((v) => !v)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '4px 10px',
                borderRadius: '8px',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--bg-page)',
                color: 'var(--text-main)',
                fontSize: '0.75rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <HelpCircle size={13} />
              {tUI('howToPlayBtn')}
            </button>
          </div>
        </div>

        {/* 3-Second Beginner Guide */}
        {showGuide && (
          <div
            style={{
              backgroundColor: 'rgba(59, 130, 246, 0.08)',
              border: '1px solid rgba(59, 130, 246, 0.28)',
              borderRadius: '10px',
              padding: '10px 14px',
              marginBottom: '14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
            }}
          >
            <div style={{ fontSize: '0.82rem', color: 'var(--text-main)', lineHeight: 1.5 }}>
              <strong style={{ color: '#3b82f6' }}>🧠 {tUI('quickGuideTitle')}: </strong>
              {tUI('quickGuideBody')}
            </div>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--text-muted)',
                cursor: 'pointer',
              }}
            >
              <X size={16} />
            </button>
          </div>
        )}

        {/* SURVIVAL START GATE */}
        {mode === 'survival' && !survivalStarted ? (
          <div
            style={{
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              borderRadius: '16px',
              padding: '32px',
              textAlign: 'center',
            }}
          >
            <Flame size={44} style={{ color: '#ef4444', margin: '0 auto 12px auto' }} />
            <h2
              style={{
                fontSize: '1.4rem',
                fontWeight: 800,
                color: 'var(--text-main)',
                margin: '0 0 8px 0',
              }}
            >
              {tUI('survivalTitle')}
            </h2>
            <p
              style={{
                fontSize: '0.9rem',
                color: 'var(--text-muted)',
                maxWidth: '480px',
                margin: '0 auto 20px auto',
              }}
            >
              {tUI('survivalDesc')}
            </p>
            <button
              type="button"
              onClick={handleStartSurvival}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                backgroundColor: '#ef4444',
                color: '#ffffff',
                border: 'none',
                borderRadius: '10px',
                padding: '12px 26px',
                fontSize: '0.95rem',
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              <Play size={16} />
              {tUI('startSurvivalBtn')}
            </button>
          </div>
        ) : (
          /* ACTIVE QUESTION CARD */
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: showCalc ? 'repeat(auto-fit, minmax(300px, 1fr))' : '1fr',
              gap: '16px',
            }}
          >
            <div
              style={{
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                borderRadius: '16px',
                padding: '24px',
              }}
            >
              {/* Status Bar */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '10px',
                  marginBottom: '18px',
                }}
              >
                <span
                  style={{
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    padding: '3px 10px',
                    borderRadius: '12px',
                    backgroundColor: 'rgba(59, 130, 246, 0.12)',
                    color: '#3b82f6',
                  }}
                >
                  {mode === 'daily'
                    ? `${tUI('modeDaily')} • ${todayStr}`
                    : mode === 'survival'
                      ? `${tUI('modeSurvival')} • #${survivalAnswered + (isLocked ? 0 : 1)}`
                      : tUI('modeUnlimited')}
                </span>

                {mode === 'survival' && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        fontSize: '0.85rem',
                        fontWeight: 800,
                        color: survivalLife > 4 ? '#10b981' : '#ef4444',
                      }}
                    >
                      <Heart size={15} /> {survivalLife.toFixed(1)}
                    </span>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        fontSize: '0.85rem',
                        fontWeight: 800,
                        color: survivalTimeLeft <= 5 ? '#ef4444' : '#3b82f6',
                      }}
                    >
                      <Timer size={15} /> {survivalTimeLeft}s
                    </span>
                  </div>
                )}
              </div>

              {/* Question Text */}
              <div
                style={{
                  backgroundColor: 'var(--bg-page)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '12px',
                  padding: '20px',
                  marginBottom: '18px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    marginBottom: '8px',
                    color: '#8b5cf6',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                  }}
                >
                  <Brain size={15} />
                  <span>
                    {tUI('unitLabel')}: {qLoc.unit}
                  </span>
                </div>
                <h2
                  style={{
                    fontSize: '1.25rem',
                    fontWeight: 800,
                    color: 'var(--text-main)',
                    margin: 0,
                    lineHeight: 1.4,
                  }}
                >
                  {qLoc.question}
                </h2>
              </div>

              {/* Input + Quick Multipliers OR Reveal */}
              {!isLocked ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div
                    style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}
                  >
                    <input
                      type="number"
                      step="any"
                      placeholder={tUI('inputPlaceholder')}
                      value={guessInput}
                      onChange={(e) => setGuessInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleLockIn();
                      }}
                      style={{
                        flex: 1,
                        minWidth: '170px',
                        padding: '11px 14px',
                        borderRadius: '8px',
                        border: '1px solid var(--border-color)',
                        backgroundColor: 'var(--bg-page)',
                        color: 'var(--text-main)',
                        fontSize: '1.15rem',
                        fontWeight: 700,
                        fontFamily: 'monospace',
                        outline: 'none',
                      }}
                    />

                    {[
                      { label: '×1K', val: 1e3 },
                      { label: '×1M', val: 1e6 },
                      { label: '×1B', val: 1e9 },
                      { label: '×1T', val: 1e12 },
                    ].map((m) => (
                      <button
                        key={m.label}
                        type="button"
                        onClick={() => applyMultiplier(m.val)}
                        style={{
                          padding: '10px 12px',
                          borderRadius: '8px',
                          border: '1px solid var(--border-color)',
                          backgroundColor: 'var(--bg-page)',
                          color: '#3b82f6',
                          fontSize: '0.8rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        {m.label}
                      </button>
                    ))}

                    <button
                      type="button"
                      onClick={handleLockIn}
                      disabled={!guessInput || parseFloat(guessInput) <= 0}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        backgroundColor: guessInput ? '#10b981' : '#64748b',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: '8px',
                        padding: '11px 22px',
                        fontSize: '0.9rem',
                        fontWeight: 700,
                        cursor: guessInput ? 'pointer' : 'not-allowed',
                      }}
                    >
                      <Lock size={15} />
                      {tUI('lockInBtn')}
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  style={{
                    backgroundColor: survivalGameOver
                      ? 'rgba(239, 68, 68, 0.08)'
                      : 'rgba(16, 185, 129, 0.08)',
                    border: `1px solid ${survivalGameOver ? 'rgba(239, 68, 68, 0.35)' : 'rgba(16, 185, 129, 0.35)'}`,
                    borderRadius: '12px',
                    padding: '18px',
                  }}
                >
                  {survivalGameOver ? (
                    <div style={{ textAlign: 'center', marginBottom: '14px' }}>
                      <Trophy size={36} style={{ color: '#f59e0b', margin: '0 auto 6px auto' }} />
                      <h3
                        style={{ margin: 0, fontSize: '1.3rem', fontWeight: 800, color: '#ef4444' }}
                      >
                        {tUI('survivalGameOverTitle')}
                      </h3>
                      <p
                        style={{
                          fontSize: '0.9rem',
                          color: 'var(--text-main)',
                          margin: '4px 0 0 0',
                        }}
                      >
                        {tUI('questionsSurvivedLabel')}: <strong>{survivalAnswered}</strong>
                      </p>
                    </div>
                  ) : null}

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '12px',
                    }}
                  >
                    <div style={{ flex: 1, minWidth: '220px' }}>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '10px',
                          marginBottom: '6px',
                        }}
                      >
                        <span
                          style={{
                            fontSize: '1.35rem',
                            fontWeight: 900,
                            color:
                              lastScore >= 80 ? '#10b981' : lastScore >= 50 ? '#f59e0b' : '#ef4444',
                          }}
                        >
                          {lastScore} / 100
                        </span>
                        {mode === 'survival' ? (
                          <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#ef4444' }}>
                            • -{survivalLastLoss.toFixed(1)} ❤️
                          </span>
                        ) : (
                          <span
                            style={{
                              fontSize: '0.82rem',
                              fontWeight: 700,
                              color: 'var(--text-muted)',
                            }}
                          >
                            • {tUI('oomErrorLabel', { oom: lastOom })}
                          </span>
                        )}
                      </div>

                      <div
                        style={{
                          fontSize: '0.88rem',
                          color: 'var(--text-main)',
                          marginBottom: '6px',
                        }}
                      >
                        {tUI('yourEstimateLabel')}:{' '}
                        <strong>
                          {guessInput ? formatLargeNumber(parseFloat(guessInput)) : '0'}
                        </strong>{' '}
                        | {tUI('actualLabel')}:{' '}
                        <strong style={{ color: '#10b981' }}>
                          {formatLargeNumber(currentQuestion.answer)} {qLoc.unit}
                        </strong>
                      </div>

                      <div
                        style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.5 }}
                      >
                        <Sparkles
                          size={12}
                          style={{ display: 'inline', marginRight: '4px', color: '#3b82f6' }}
                        />
                        <strong>{tUI('behindAnswerLabel')}:</strong> {qLoc.explanation}
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={handleCopyShare}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          backgroundColor: copiedShare ? '#10b981' : '#3b82f6',
                          color: '#ffffff',
                          border: 'none',
                          borderRadius: '8px',
                          padding: '9px 15px',
                          fontSize: '0.82rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        {copiedShare ? <Check size={14} /> : <Copy size={14} />}
                        {copiedShare ? tUI('copied') : tUI('shareResultBtn')}
                      </button>

                      {mode === 'unlimited' && (
                        <button
                          type="button"
                          onClick={handleNextQuestion}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            backgroundColor: '#8b5cf6',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '8px',
                            padding: '9px 16px',
                            fontSize: '0.82rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          {tUI('nextQuestionBtn')}
                          <ArrowRight size={14} />
                        </button>
                      )}

                      {mode === 'survival' && !survivalGameOver && (
                        <button
                          type="button"
                          onClick={handleNextQuestion}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            backgroundColor: '#10b981',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '8px',
                            padding: '9px 16px',
                            fontSize: '0.82rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          {tUI('nextQuestionBtn')}
                          <ArrowRight size={14} />
                        </button>
                      )}

                      {mode === 'survival' && survivalGameOver && (
                        <button
                          type="button"
                          onClick={handleStartSurvival}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            backgroundColor: '#ef4444',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '8px',
                            padding: '9px 16px',
                            fontSize: '0.82rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          <Play size={14} />
                          {tUI('playAgainBtn')}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Mini Calculator & Scratchpad */}
            {showCalc && (
              <div
                style={{
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '16px',
                  padding: '18px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-main)' }}>
                  {tUI('calcTitle')}
                </div>
                <div
                  style={{
                    backgroundColor: 'var(--bg-page)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '8px',
                    padding: '10px',
                    fontFamily: 'monospace',
                    textAlign: 'right',
                  }}
                >
                  <div
                    style={{ fontSize: '0.8rem', color: 'var(--text-muted)', minHeight: '18px' }}
                  >
                    {calcExpr || '0'}
                  </div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#10b981' }}>
                    {calcResult || '0'}
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
                  {[
                    '7',
                    '8',
                    '9',
                    '/',
                    '4',
                    '5',
                    '6',
                    '*',
                    '1',
                    '2',
                    '3',
                    '-',
                    'C',
                    '0',
                    '=',
                    '+',
                  ].map((btn) => (
                    <button
                      key={btn}
                      type="button"
                      onClick={() => handleCalcButton(btn)}
                      style={{
                        padding: '10px',
                        borderRadius: '6px',
                        border: '1px solid var(--border-color)',
                        backgroundColor: btn === '=' ? '#8b5cf6' : 'var(--bg-page)',
                        color: btn === '=' ? '#ffffff' : 'var(--text-main)',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {btn}
                    </button>
                  ))}
                </div>
                <textarea
                  rows={3}
                  value={scratchNotes}
                  onChange={(e) => setScratchNotes(e.target.value)}
                  placeholder={tUI('notesPlaceholder')}
                  style={{
                    width: '100%',
                    padding: '8px',
                    borderRadius: '8px',
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-page)',
                    color: 'var(--text-main)',
                    fontSize: '0.8rem',
                    resize: 'vertical',
                  }}
                />
              </div>
            )}
          </div>
        )}

        {/* SEO Structured Content */}
        <ToolSeoContent
          includeBreadcrumb
          toolSlug="daily-estimation-quiz"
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
            { q: tUI('faq4Q'), a: tUI('faq4A') },
            { q: tUI('faq5Q'), a: tUI('faq5A') },
          ]}
        />
      </div>
    </GlobalContainer>
  );
}
