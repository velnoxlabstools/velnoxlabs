'use client';

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import { NextStepTools } from '@/features/tools/sections/NextStepTools';
import {
  WeightCategory,
  WeightItem,
  WeightPair,
  getWeightItemLocalized,
  formatWeight,
  seededRandomWeight,
  generateWeightRounds,
  calculateWeightScore,
} from './weightData';
import {
  Scale,
  Lock,
  ArrowRight,
  Trophy,
  Flame,
  Copy,
  Check,
  Sparkles,
  Calendar,
  Infinity as InfinityIcon,
  Archive,
  Info,
  HelpCircle,
  X,
  Calculator,
  RotateCcw,
} from 'lucide-react';

type GameMode = 'daily' | 'unlimited' | 'archive';

interface RoundResult {
  ref: WeightItem;
  target: WeightItem;
  guessCount: number;
  actualCount: number;
  score: number;
  pctOff: number;
}

interface StoredWeightStats {
  streak: number;
  maxStreak: number;
  lastDailyDate: string;
  dailyScores: Record<string, number>;
  bestScore?: number;
}

const STORAGE_KEY = 'velnoxlabs_weigh_it_up_stats_v1';
const DAILY_ROUNDS = 3;

function getTodayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getPastDates(days: number): string[] {
  const list: string[] = [];
  const now = new Date();
  for (let i = 1; i <= days; i++) {
    const dt = new Date(now);
    dt.setDate(now.getDate() - i);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const d = String(dt.getDate()).padStart(2, '0');
    list.push(`${y}-${m}-${d}`);
  }
  return list;
}

function getScoreEmoji(score: number): string {
  if (score >= 90) return '🟩';
  if (score >= 65) return '🟨';
  if (score >= 35) return '🟧';
  return '🟥';
}

export default function WeighItUpGamePage() {
  const tUI = useTranslations('ToolUI.weighItUpGame');
  const locale = useLocale();

  const [mode, setMode] = useState<GameMode>('daily');
  const [deckCategory, setDeckCategory] = useState<'all' | WeightCategory>('all');
  const [unitSystem, setUnitSystem] = useState<'metric' | 'us'>('metric');
  const [archiveDate, setArchiveDate] = useState<string>(() => getPastDates(1)[0]);

  const [showGuide, setShowGuide] = useState<boolean>(true);
  const [showCalc, setShowCalc] = useState<boolean>(false);
  const [infoItem, setInfoItem] = useState<WeightItem | null>(null);
  const [copiedShare, setCopiedShare] = useState<boolean>(false);

  // Mini Calculator state
  const [calcExpr, setCalcExpr] = useState<string>('');
  const [calcResult, setCalcResult] = useState<string>('');
  const [scratchNotes, setScratchNotes] = useState<string>('');

  // Stats
  const [stats, setStats] = useState<StoredWeightStats>({
    streak: 0,
    maxStreak: 0,
    lastDailyDate: '',
    dailyScores: {},
  });

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setStats(JSON.parse(raw));
    } catch {
      // Ignore
    }
  }, []);

  const saveStats = useCallback((next: StoredWeightStats) => {
    setStats(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  }, []);

  const todayStr = useMemo(() => getTodayStr(), []);
  const pastDates = useMemo(() => getPastDates(14), []);

  const [unlimitedSeed, setUnlimitedSeed] = useState<number>(() => Date.now());
  const [roundIdx, setRoundIdx] = useState<number>(0);
  const [results, setResults] = useState<RoundResult[]>([]);
  const [guessInput, setGuessInput] = useState<string>('');
  const [isLocked, setIsLocked] = useState<boolean>(false);
  const [gameComplete, setGameComplete] = useState<boolean>(false);

  const rounds: WeightPair[] = useMemo(() => {
    if (mode === 'daily') {
      return generateWeightRounds(
        DAILY_ROUNDS,
        'all',
        seededRandomWeight(`weight-daily-${todayStr}`)
      );
    }
    if (mode === 'archive') {
      return generateWeightRounds(
        DAILY_ROUNDS,
        'all',
        seededRandomWeight(`weight-daily-${archiveDate}`)
      );
    }
    return generateWeightRounds(
      1,
      deckCategory,
      seededRandomWeight(`weight-unlim-${unlimitedSeed}-${deckCategory}`)
    );
  }, [mode, todayStr, archiveDate, deckCategory, unlimitedSeed]);

  const currentPair = rounds[mode === 'unlimited' ? 0 : roundIdx] || rounds[0];

  const handleModeSwitch = (nextMode: GameMode) => {
    setMode(nextMode);
    setRoundIdx(0);
    setResults([]);
    setGuessInput('');
    setIsLocked(false);
    setGameComplete(false);
    if (nextMode === 'unlimited') setUnlimitedSeed(Date.now());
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

  const latestResult = isLocked && results.length > 0 ? results[results.length - 1] : null;

  const handleLockIn = () => {
    if (!currentPair || isLocked) return;
    const parsedGuess = Math.max(1, Math.round(parseFloat(guessInput) || 0));
    if (!guessInput || parsedGuess <= 0) return;

    const { score, pctOff } = calculateWeightScore(parsedGuess, currentPair.actualCount);
    const entry: RoundResult = {
      ref: currentPair.ref,
      target: currentPair.target,
      guessCount: parsedGuess,
      actualCount: currentPair.actualCount,
      score,
      pctOff,
    };

    const nextResults = [...results, entry];
    setResults(nextResults);
    setIsLocked(true);

    if (mode === 'daily' && nextResults.length === DAILY_ROUNDS) {
      const total = nextResults.reduce((acc, r) => acc + r.score, 0);
      const prevBest = Math.max(stats.bestScore ?? 0, ...Object.values(stats.dailyScores));
      if (!stats.dailyScores[todayStr]) {
        const yesterday = getPastDates(1)[0];
        const nextStreak = stats.lastDailyDate === yesterday ? stats.streak + 1 : 1;
        saveStats({
          ...stats,
          streak: nextStreak,
          maxStreak: Math.max(stats.maxStreak, nextStreak),
          lastDailyDate: todayStr,
          dailyScores: { ...stats.dailyScores, [todayStr]: total },
          bestScore: Math.max(prevBest, total),
        });
      } else if (total > prevBest) {
        saveStats({ ...stats, bestScore: total });
      }
    } else if (mode === 'archive' && nextResults.length === DAILY_ROUNDS) {
      const total = nextResults.reduce((acc, r) => acc + r.score, 0);
      const prevBest = Math.max(stats.bestScore ?? 0, ...Object.values(stats.dailyScores));
      if (total > prevBest) {
        saveStats({ ...stats, bestScore: total });
      }
    }
  };

  const personalBest = useMemo(
    () => Math.max(stats.bestScore ?? 0, 0, ...Object.values(stats.dailyScores)),
    [stats]
  );

  const handlePlayAgain = () => {
    setRoundIdx(0);
    setResults([]);
    setGuessInput('');
    setIsLocked(false);
    setGameComplete(false);
    if (mode === 'unlimited') setUnlimitedSeed(Date.now());
  };

  const handleNextRound = () => {
    setGuessInput('');
    setIsLocked(false);
    if (mode === 'unlimited') {
      setUnlimitedSeed((s) => s + 1);
      return;
    }
    if (roundIdx + 1 >= DAILY_ROUNDS) {
      setGameComplete(true);
    } else {
      setRoundIdx((r) => r + 1);
    }
  };

  const totalScore = results.reduce((acc, r) => acc + r.score, 0);
  const maxPossible = results.length * 100;

  const handleCopyShare = () => {
    const emojis = results.map((r) => getScoreEmoji(r.score)).join('');
    const header =
      mode === 'daily'
        ? `VelnoxLabs Weigh It Up (${todayStr})`
        : mode === 'archive'
          ? `VelnoxLabs Weigh It Up Archive (${archiveDate})`
          : `VelnoxLabs Weigh It Up Unlimited`;
    const text = `${header}\nScore: ${totalScore}/${maxPossible} ${emojis}\nPlay free at velnoxlabs.com/tools/weigh-it-up-game`;
    try {
      navigator.clipboard?.writeText(text);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  // Scale tilt angle (-13 deg = left heavier, +13 deg = right heavier, 0 deg = balanced)
  let tiltDeg = 0;
  let scaleBalanced = false;
  if (latestResult) {
    const ratio = latestResult.guessCount / latestResult.actualCount;
    if (ratio >= 0.9 && ratio <= 1.1) {
      tiltDeg = 0;
      scaleBalanced = true;
    } else if (ratio < 0.9) {
      tiltDeg = -13; // Left (reference) is heavier
    } else {
      tiltDeg = 13; // Right (user guess) is heavier
    }
  }

  const refLoc = getWeightItemLocalized(currentPair.ref, locale);
  const targetLoc = getWeightItemLocalized(currentPair.target, locale);

  return (
    <GlobalContainer maxWidth="2xl">
      <div style={{ paddingTop: 'var(--space-8)', paddingBottom: 'var(--space-16)' }}>
        <SectionHeading
          title={tUI('title')}
          subtitle={tUI('subtitle')}
          toolSlug="weigh-it-up-game"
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
              { id: 'archive', label: tUI('modeArchive'), icon: Archive },
            ].map((m) => {
              const Icon = m.icon;
              const active = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleModeSwitch(m.id as GameMode)}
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
                {tUI('streakLabel')}: {stats.streak}
              </span>
            </div>

            {personalBest > 0 && (
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  color: '#10b981',
                  backgroundColor: 'rgba(16, 185, 129, 0.1)',
                  padding: '4px 10px',
                  borderRadius: '16px',
                }}
              >
                <Trophy size={13} />
                <span>
                  {tUI('bestScoreLabel')}: {personalBest}/{DAILY_ROUNDS * 100}
                </span>
              </div>
            )}

            <div
              style={{
                display: 'inline-flex',
                borderRadius: '8px',
                border: '1px solid var(--border-color)',
                overflow: 'hidden',
              }}
            >
              {(['metric', 'us'] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setUnitSystem(u)}
                  style={{
                    padding: '4px 10px',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    border: 'none',
                    backgroundColor: unitSystem === u ? '#10b981' : 'var(--bg-page)',
                    color: unitSystem === u ? '#ffffff' : 'var(--text-muted)',
                  }}
                >
                  {u === 'metric' ? tUI('unitMetric') : tUI('unitUs')}
                </button>
              ))}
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

        {/* Category Pills (Unlimited) / Date Picker (Archive) */}
        {mode === 'unlimited' && (
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '14px' }}>
            {[
              { id: 'all', label: tUI('deckAll') },
              { id: 'animals', label: `🐾 ${tUI('deckAnimals')}` },
              { id: 'planets', label: `🪐 ${tUI('deckPlanets')}` },
              { id: 'objects', label: `🚗 ${tUI('deckObjects')}` },
              { id: 'food', label: `🍎 ${tUI('deckFood')}` },
            ].map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => {
                  setDeckCategory(d.id as 'all' | WeightCategory);
                  setUnlimitedSeed(Date.now());
                  setGuessInput('');
                  setIsLocked(false);
                }}
                style={{
                  padding: '5px 12px',
                  borderRadius: '16px',
                  fontSize: '0.76rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  border: '1px solid var(--border-color)',
                  backgroundColor: deckCategory === d.id ? '#10b981' : 'var(--bg-card)',
                  color: deckCategory === d.id ? '#ffffff' : 'var(--text-muted)',
                }}
              >
                {d.label}
              </button>
            ))}
          </div>
        )}

        {mode === 'archive' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)' }}>
              {tUI('selectArchiveDate')}:
            </span>
            <select
              value={archiveDate}
              onChange={(e) => {
                setArchiveDate(e.target.value);
                setRoundIdx(0);
                setResults([]);
                setGuessInput('');
                setIsLocked(false);
                setGameComplete(false);
              }}
              style={{
                padding: '6px 12px',
                borderRadius: '8px',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--bg-card)',
                color: 'var(--text-main)',
                fontSize: '0.82rem',
                fontWeight: 600,
              }}
            >
              {pastDates.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        )}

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
              <strong style={{ color: '#3b82f6' }}>⚖️ {tUI('quickGuideTitle')}: </strong>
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

        {/* SUMMARY SCREEN */}
        {gameComplete ? (
          <div
            style={{
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              borderRadius: '16px',
              padding: '28px',
              textAlign: 'center',
            }}
          >
            <Trophy size={42} style={{ color: '#f59e0b', margin: '0 auto 10px auto' }} />
            <h2
              style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-main)', margin: 0 }}
            >
              {tUI('summaryTitle')}
            </h2>
            <div
              style={{
                fontSize: '2.4rem',
                fontWeight: 900,
                color: '#10b981',
                margin: '10px 0 4px 0',
              }}
            >
              {totalScore} / {maxPossible}
            </div>
            {personalBest > 0 && (
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  color: '#f59e0b',
                  marginBottom: '6px',
                }}
              >
                <Trophy size={14} />
                {tUI('bestScoreLabel')}: {personalBest} / {DAILY_ROUNDS * 100}
              </div>
            )}
            <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: '20px' }}>
              {results.map((r) => getScoreEmoji(r.score)).join(' ')}
            </p>

            <div
              style={{
                maxWidth: '540px',
                margin: '0 auto 20px auto',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                textAlign: 'left',
              }}
            >
              {results.map((r, i) => {
                const rLoc = getWeightItemLocalized(r.ref, locale);
                const tLoc = getWeightItemLocalized(r.target, locale);
                return (
                  <div
                    key={i}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '10px 14px',
                      backgroundColor: 'var(--bg-page)',
                      borderRadius: '8px',
                      border: '1px solid var(--border-color)',
                      fontSize: '0.82rem',
                    }}
                  >
                    <div>
                      <strong>
                        {i + 1}. 1 × {rLoc.name} = {r.actualCount.toLocaleString()} × {tLoc.name}
                      </strong>
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                        {tUI('yourEstimateLabel')}: {r.guessCount.toLocaleString()} •{' '}
                        {tUI('offByLabel', { pct: r.pctOff })}
                      </div>
                    </div>
                    <span
                      style={{
                        fontWeight: 800,
                        color: r.score >= 80 ? '#10b981' : r.score >= 50 ? '#f59e0b' : '#ef4444',
                      }}
                    >
                      {r.score}/100
                    </span>
                  </div>
                );
              })}
            </div>

            <div
              style={{ display: 'flex', justifyContent: 'center', gap: '10px', flexWrap: 'wrap' }}
            >
              <button
                type="button"
                onClick={handlePlayAgain}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  backgroundColor: '#10b981',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '10px 18px',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <RotateCcw size={15} />
                {tUI('playAgainBtn')}
              </button>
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
                  padding: '10px 18px',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {copiedShare ? <Check size={15} /> : <Copy size={15} />}
                {copiedShare ? tUI('copied') : tUI('shareResultBtn')}
              </button>
              <button
                type="button"
                onClick={() => handleModeSwitch('unlimited')}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  backgroundColor: '#8b5cf6',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '10px 18px',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <InfinityIcon size={15} />
                {tUI('playUnlimitedBtn')}
              </button>
            </div>
          </div>
        ) : (
          /* ACTIVE GAMEPLAY CARD */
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
                padding: '22px',
              }}
            >
              {/* Round Header */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '16px',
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
                  {mode === 'unlimited'
                    ? `${tUI('modeUnlimited')} • #${results.length + (isLocked ? 0 : 1)}`
                    : `${tUI('roundLabel')} ${roundIdx + 1} / ${DAILY_ROUNDS}`}
                </span>
                <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                  {tUI('scoreLabel')}: <strong style={{ color: '#10b981' }}>{totalScore}</strong>
                  {mode !== 'unlimited' ? ` / ${DAILY_ROUNDS * 100}` : ''}
                </span>
              </div>

              {/* Prompt Headline */}
              <div style={{ textAlign: 'center', marginBottom: '18px' }}>
                <h2
                  style={{
                    fontSize: '1.15rem',
                    fontWeight: 800,
                    color: 'var(--text-main)',
                    margin: 0,
                  }}
                >
                  {tUI('questionPrompt', { ref: refLoc.name, target: targetLoc.name })}
                </h2>
              </div>

              {/* ANIMATED BALANCE SCALE STAGE */}
              <div
                style={{
                  backgroundColor: '#0b1120',
                  borderRadius: '14px',
                  border: '1px solid var(--border-color)',
                  padding: '24px 16px',
                  position: 'relative',
                  marginBottom: '18px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                }}
              >
                {/* Scale Beam */}
                <div
                  style={{
                    width: '100%',
                    maxWidth: '520px',
                    position: 'relative',
                    transition: 'transform 0.7s cubic-bezier(0.34, 1.56, 0.64, 1)',
                    transform: `rotate(${tiltDeg}deg)`,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-end',
                    paddingBottom: '12px',
                    borderBottom: `4px solid ${scaleBalanced ? '#10b981' : '#64748b'}`,
                  }}
                >
                  {/* Left Pan (1x Reference) */}
                  <div
                    style={{
                      width: '44%',
                      backgroundColor: 'rgba(59, 130, 246, 0.12)',
                      border: '1.5px solid rgba(59, 130, 246, 0.45)',
                      borderRadius: '12px',
                      padding: '12px 10px',
                      textAlign: 'center',
                    }}
                  >
                    <div style={{ fontSize: '2.1rem', lineHeight: 1.1 }}>
                      {currentPair.ref.emoji}
                    </div>
                    <div
                      style={{
                        fontSize: '0.85rem',
                        fontWeight: 800,
                        color: '#60a5fa',
                        marginTop: '4px',
                      }}
                    >
                      1 × {refLoc.name}
                    </div>
                    <button
                      type="button"
                      onClick={() => setInfoItem(currentPair.ref)}
                      style={{
                        marginTop: '6px',
                        background: 'transparent',
                        border: 'none',
                        color: '#94a3b8',
                        fontSize: '0.7rem',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '3px',
                      }}
                    >
                      <Info size={11} /> {tUI('aboutBtn')}
                    </button>
                  </div>

                  {/* Right Pan (Nx Target) */}
                  <div
                    style={{
                      width: '44%',
                      backgroundColor: 'rgba(239, 68, 68, 0.12)',
                      border: '1.5px solid rgba(239, 68, 68, 0.45)',
                      borderRadius: '12px',
                      padding: '12px 10px',
                      textAlign: 'center',
                    }}
                  >
                    <div style={{ fontSize: '2.1rem', lineHeight: 1.1 }}>
                      {currentPair.target.emoji}
                    </div>
                    <div
                      style={{
                        fontSize: '0.85rem',
                        fontWeight: 800,
                        color: '#f87171',
                        marginTop: '4px',
                      }}
                    >
                      {guessInput ? Number(guessInput).toLocaleString() : '?'} × {targetLoc.name}
                    </div>
                    <button
                      type="button"
                      onClick={() => setInfoItem(currentPair.target)}
                      style={{
                        marginTop: '6px',
                        background: 'transparent',
                        border: 'none',
                        color: '#94a3b8',
                        fontSize: '0.7rem',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '3px',
                      }}
                    >
                      <Info size={11} /> {tUI('aboutBtn')}
                    </button>
                  </div>
                </div>

                {/* Fulcrum Triangle */}
                <div
                  style={{
                    width: 0,
                    height: 0,
                    borderLeft: '18px solid transparent',
                    borderRight: '18px solid transparent',
                    borderBottom: `28px solid ${scaleBalanced ? '#10b981' : '#475569'}`,
                    marginTop: '2px',
                  }}
                />
                <div
                  style={{
                    width: '90px',
                    height: '6px',
                    borderRadius: '4px',
                    backgroundColor: '#334155',
                  }}
                />
              </div>

              {/* Input & Multiplier Bar OR Result Card */}
              {!isLocked ? (
                <div
                  style={{
                    backgroundColor: 'var(--bg-page)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '12px',
                    padding: '14px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                  }}
                >
                  <div
                    style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}
                  >
                    <input
                      type="number"
                      min="1"
                      placeholder={tUI('inputPlaceholder')}
                      value={guessInput}
                      onChange={(e) => setGuessInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleLockIn();
                      }}
                      style={{
                        flex: 1,
                        minWidth: '160px',
                        padding: '10px 14px',
                        borderRadius: '8px',
                        border: '1px solid var(--border-color)',
                        backgroundColor: 'var(--bg-card)',
                        color: 'var(--text-main)',
                        fontSize: '1.1rem',
                        fontWeight: 700,
                        fontFamily: 'monospace',
                        outline: 'none',
                      }}
                    />

                    {[
                      { label: '×10', val: 10 },
                      { label: '×100', val: 100 },
                      { label: '×1K', val: 1000 },
                    ].map((m) => (
                      <button
                        key={m.label}
                        type="button"
                        onClick={() => applyMultiplier(m.val)}
                        style={{
                          padding: '9px 12px',
                          borderRadius: '8px',
                          border: '1px solid var(--border-color)',
                          backgroundColor: 'var(--bg-card)',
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
                        padding: '10px 20px',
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
                latestResult && (
                  <div
                    style={{
                      backgroundColor: 'rgba(16, 185, 129, 0.08)',
                      border: '1px solid rgba(16, 185, 129, 0.35)',
                      borderRadius: '12px',
                      padding: '16px',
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
                          marginBottom: '4px',
                        }}
                      >
                        <span
                          style={{
                            fontSize: '1.35rem',
                            fontWeight: 900,
                            color:
                              latestResult.score >= 80
                                ? '#10b981'
                                : latestResult.score >= 50
                                  ? '#f59e0b'
                                  : '#ef4444',
                          }}
                        >
                          {latestResult.score} / 100
                        </span>
                        <span
                          style={{
                            fontSize: '0.82rem',
                            fontWeight: 700,
                            color: 'var(--text-muted)',
                          }}
                        >
                          • {tUI('offByLabel', { pct: latestResult.pctOff })}
                        </span>
                      </div>
                      <div
                        style={{
                          fontSize: '0.86rem',
                          color: 'var(--text-main)',
                          marginBottom: '4px',
                        }}
                      >
                        {tUI('actualLabel')}:{' '}
                        <strong style={{ color: '#10b981' }}>
                          {latestResult.actualCount.toLocaleString()} × {targetLoc.name}
                        </strong>{' '}
                        ({formatWeight(currentPair.ref.weightKg, unitSystem)} vs{' '}
                        {formatWeight(currentPair.target.weightKg, unitSystem)})
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        <Sparkles
                          size={12}
                          style={{ display: 'inline', marginRight: '4px', color: '#3b82f6' }}
                        />
                        {refLoc.fact}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleNextRound}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        backgroundColor: '#3b82f6',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: '8px',
                        padding: '10px 20px',
                        fontSize: '0.88rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {mode !== 'unlimited' && roundIdx + 1 >= DAILY_ROUNDS
                        ? tUI('viewSummaryBtn')
                        : tUI('nextRoundBtn')}
                      <ArrowRight size={15} />
                    </button>
                  </div>
                )
              )}
            </div>

            {/* Built-In Estimator's Calculator + Scratchpad */}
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
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontWeight: 700,
                    fontSize: '0.9rem',
                  }}
                >
                  <Scale size={16} style={{ color: '#8b5cf6' }} />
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

        {/* Info Modal */}
        {infoItem && (
          <div
            onClick={() => setInfoItem(null)}
            style={{
              position: 'fixed',
              inset: 0,
              backgroundColor: 'rgba(0,0,0,0.6)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 50,
              padding: '16px',
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                borderRadius: '14px',
                padding: '20px',
                maxWidth: '420px',
                width: '100%',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '10px',
                }}
              >
                <strong style={{ fontSize: '1.05rem', color: 'var(--text-main)' }}>
                  {infoItem.emoji} {getWeightItemLocalized(infoItem, locale).name}
                </strong>
                <button
                  type="button"
                  onClick={() => setInfoItem(null)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                  }}
                >
                  <X size={18} />
                </button>
              </div>
              {isLocked ? (
                <p
                  style={{
                    fontSize: '0.85rem',
                    color: 'var(--text-main)',
                    margin: 0,
                    lineHeight: 1.5,
                  }}
                >
                  {getWeightItemLocalized(infoItem, locale).fact}
                </p>
              ) : (
                <p style={{ fontSize: '0.82rem', color: '#f59e0b', margin: 0 }}>
                  {tUI('factHiddenHint')}
                </p>
              )}
            </div>
          </div>
        )}

        {/* SEO Structured Content */}
        <NextStepTools currentSlug="weigh-it-up-game" />
        <ToolSeoContent
          includeBreadcrumb
          toolSlug="weigh-it-up-game"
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
