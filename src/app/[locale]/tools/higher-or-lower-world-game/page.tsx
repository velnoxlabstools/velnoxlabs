'use client';

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import {
  SIZE_ITEMS,
  SizeItem,
  getItemLocalized,
  formatRealSize,
  seededRandom,
} from '../size-it-up-game/sizeData';
import {
  WEIGHT_ITEMS,
  WeightItem,
  getWeightItemLocalized,
  formatWeight,
} from '../weigh-it-up-game/weightData';
import {
  ArrowUp,
  ArrowDown,
  Trophy,
  Flame,
  Copy,
  Check,
  Calendar,
  Infinity as InfinityIcon,
  HelpCircle,
  X,
  Play,
  ArrowRight,
  Sparkles,
} from 'lucide-react';

type DuelMode = 'unlimited' | 'daily';
type DuelDeck = 'all' | 'animals' | 'planets' | 'world';

type DuelPair =
  | { kind: 'size'; left: SizeItem; right: SizeItem }
  | { kind: 'weight'; left: WeightItem; right: WeightItem };

interface StoredDuelStats {
  bestStreak: number;
  dailyStreak: number;
  lastDailyDate: string;
}

const STORAGE_KEY = 'velnoxlabs_higher_lower_stats_v1';
const DAILY_DUELS = 10;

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

function generateDuel(rng: () => number, deck: DuelDeck): DuelPair {
  const useSize = rng() < 0.6;
  if (useSize) {
    const pool = SIZE_ITEMS.filter((i) => {
      if (deck === 'animals') return i.category === 'animals';
      if (deck === 'planets') return i.category === 'planets';
      if (deck === 'world') return i.category === 'geography' || i.category === 'objects';
      return true;
    });
    for (let t = 0; t < 60; t++) {
      const left = pool[Math.floor(rng() * pool.length)];
      const cands = pool.filter((c) => c.id !== left.id && c.sizeMeters !== left.sizeMeters);
      if (cands.length > 0) {
        return { kind: 'size', left, right: cands[Math.floor(rng() * cands.length)] };
      }
    }
    return { kind: 'size', left: SIZE_ITEMS[1], right: SIZE_ITEMS[8] };
  } else {
    const pool = WEIGHT_ITEMS.filter((i) => {
      if (deck === 'animals') return i.category === 'animals';
      if (deck === 'planets') return i.category === 'planets';
      if (deck === 'world') return i.category === 'objects' || i.category === 'food';
      return true;
    });
    for (let t = 0; t < 60; t++) {
      const left = pool[Math.floor(rng() * pool.length)];
      const cands = pool.filter((c) => c.id !== left.id && c.weightKg !== left.weightKg);
      if (cands.length > 0) {
        return { kind: 'weight', left, right: cands[Math.floor(rng() * cands.length)] };
      }
    }
    return { kind: 'weight', left: WEIGHT_ITEMS[5], right: WEIGHT_ITEMS[10] };
  }
}

export default function HigherOrLowerWorldGamePage() {
  const tUI = useTranslations('ToolUI.higherOrLowerGame');
  const locale = useLocale();

  const [mode, setMode] = useState<DuelMode>('unlimited');
  const [deck, setDeck] = useState<DuelDeck>('all');
  const [unitSystem, setUnitSystem] = useState<'metric' | 'us'>('metric');
  const [showGuide, setShowGuide] = useState<boolean>(true);
  const [copiedShare, setCopiedShare] = useState<boolean>(false);

  const [stats, setStats] = useState<StoredDuelStats>({
    bestStreak: 0,
    dailyStreak: 0,
    lastDailyDate: '',
  });

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setStats(JSON.parse(raw));
    } catch {
      // Ignore
    }
  }, []);

  const saveStats = useCallback((next: StoredDuelStats) => {
    setStats(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  }, []);

  const todayStr = useMemo(() => getTodayStr(), []);
  const [seedCounter, setSeedCounter] = useState<number>(() => Date.now());
  const [streak, setStreak] = useState<number>(0);
  const [dailyIdx, setDailyIdx] = useState<number>(0);
  const [dailyResults, setDailyResults] = useState<boolean[]>([]);
  const [revealState, setRevealState] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [gameOver, setGameOver] = useState<boolean>(false);

  const dailyDuels = useMemo(() => {
    const rng = seededRandom(`hl-daily-${todayStr}`);
    return Array.from({ length: DAILY_DUELS }, () => generateDuel(rng, 'all'));
  }, [todayStr]);

  const unlimitedDuel = useMemo(() => {
    const rng = seededRandom(`hl-unlim-${seedCounter}-${deck}`);
    return generateDuel(rng, deck);
  }, [seedCounter, deck]);

  const currentDuel = mode === 'daily' ? dailyDuels[dailyIdx] || dailyDuels[0] : unlimitedDuel;

  const handleModeSwitch = (nextMode: DuelMode) => {
    setMode(nextMode);
    setStreak(0);
    setDailyIdx(0);
    setDailyResults([]);
    setRevealState('idle');
    setGameOver(false);
    setSeedCounter(Date.now());
  };

  const handleGuess = (choice: 'higher' | 'lower') => {
    if (revealState !== 'idle' || gameOver) return;

    const leftVal =
      currentDuel.kind === 'size' ? currentDuel.left.sizeMeters : currentDuel.left.weightKg;
    const rightVal =
      currentDuel.kind === 'size' ? currentDuel.right.sizeMeters : currentDuel.right.weightKg;

    const isHigher = rightVal >= leftVal;
    const isCorrect = (choice === 'higher' && isHigher) || (choice === 'lower' && !isHigher);

    setRevealState(isCorrect ? 'correct' : 'wrong');

    if (mode === 'unlimited') {
      if (isCorrect) {
        const nextStreak = streak + 1;
        setStreak(nextStreak);
        if (nextStreak > stats.bestStreak) {
          saveStats({ ...stats, bestStreak: nextStreak });
        }
      } else {
        setGameOver(true);
      }
    } else {
      const nextResults = [...dailyResults, isCorrect];
      setDailyResults(nextResults);
      if (nextResults.length === DAILY_DUELS) {
        const yesterday = getYesterdayStr();
        if (stats.lastDailyDate !== todayStr) {
          const nextDailyStreak = stats.lastDailyDate === yesterday ? stats.dailyStreak + 1 : 1;
          saveStats({
            ...stats,
            dailyStreak: nextDailyStreak,
            lastDailyDate: todayStr,
          });
        }
      }
    }
  };

  const handleNext = () => {
    setRevealState('idle');
    if (mode === 'daily') {
      if (dailyIdx + 1 >= DAILY_DUELS) {
        setGameOver(true);
      } else {
        setDailyIdx((i) => i + 1);
      }
    } else {
      setSeedCounter((s) => s + 1);
    }
  };

  const handleRestartUnlimited = () => {
    setStreak(0);
    setRevealState('idle');
    setGameOver(false);
    setSeedCounter(Date.now());
  };

  const handleCopyShare = () => {
    const text =
      mode === 'daily'
        ? `VelnoxLabs Higher or Lower (${todayStr})\nScore: ${dailyResults.filter(Boolean).length}/${DAILY_DUELS} ${dailyResults.map((r) => (r ? '🟩' : '🟥')).join('')}\nPlay free at velnoxlabs.com/tools/higher-or-lower-world-game`
        : `VelnoxLabs Higher or Lower Streak: ${streak} 🔥\nPlay free at velnoxlabs.com/tools/higher-or-lower-world-game`;
    navigator.clipboard.writeText(text);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2000);
  };

  const leftName =
    currentDuel.kind === 'size'
      ? getItemLocalized(currentDuel.left, locale).name
      : getWeightItemLocalized(currentDuel.left, locale).name;
  const rightName =
    currentDuel.kind === 'size'
      ? getItemLocalized(currentDuel.right, locale).name
      : getWeightItemLocalized(currentDuel.right, locale).name;

  const leftValFormatted =
    currentDuel.kind === 'size'
      ? formatRealSize(currentDuel.left.sizeMeters, unitSystem)
      : formatWeight(currentDuel.left.weightKg, unitSystem);
  const rightValFormatted =
    currentDuel.kind === 'size'
      ? formatRealSize(currentDuel.right.sizeMeters, unitSystem)
      : formatWeight(currentDuel.right.weightKg, unitSystem);

  return (
    <GlobalContainer maxWidth="2xl">
      <div style={{ paddingTop: 'var(--space-8)', paddingBottom: 'var(--space-16)' }}>
        <SectionHeading
          title={tUI('title')}
          subtitle={tUI('subtitle')}
          toolSlug="higher-or-lower-world-game"
        />

        {/* Top Bar */}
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
              { id: 'unlimited', label: tUI('modeUnlimited'), icon: InfinityIcon },
              { id: 'daily', label: tUI('modeDaily'), icon: Calendar },
            ].map((m) => {
              const Icon = m.icon;
              const active = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleModeSwitch(m.id as DuelMode)}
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
                {mode === 'daily'
                  ? `${tUI('dailyStreakLabel')}: ${stats.dailyStreak}`
                  : `${tUI('bestStreakLabel')}: ${stats.bestStreak}`}
              </span>
            </div>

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

        {/* Deck Pills (Unlimited) */}
        {mode === 'unlimited' && (
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '14px' }}>
            {[
              { id: 'all', label: tUI('deckAll') },
              { id: 'animals', label: `🐾 ${tUI('deckAnimals')}` },
              { id: 'planets', label: `🪐 ${tUI('deckPlanets')}` },
              { id: 'world', label: `🌍 ${tUI('deckWorld')}` },
            ].map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => {
                  setDeck(d.id as DuelDeck);
                  setStreak(0);
                  setRevealState('idle');
                  setGameOver(false);
                  setSeedCounter(Date.now());
                }}
                style={{
                  padding: '5px 12px',
                  borderRadius: '16px',
                  fontSize: '0.76rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  border: '1px solid var(--border-color)',
                  backgroundColor: deck === d.id ? '#10b981' : 'var(--bg-card)',
                  color: deck === d.id ? '#ffffff' : 'var(--text-muted)',
                }}
              >
                {d.label}
              </button>
            ))}
          </div>
        )}

        {/* Beginner Guide */}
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
            <div style={{ fontSize: '0.82rem', color: 'var(--text-main)' }}>
              <strong style={{ color: '#3b82f6' }}>⚡ {tUI('quickGuideTitle')}: </strong>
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

        {/* GAME OVER SUMMARY (Daily Complete or Unlimited Wrong) */}
        {gameOver ? (
          <div
            style={{
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              borderRadius: '16px',
              padding: '28px',
              textAlign: 'center',
            }}
          >
            <Trophy size={44} style={{ color: '#f59e0b', margin: '0 auto 10px auto' }} />
            <h2 style={{ fontSize: '1.5rem', fontWeight: 800, margin: 0 }}>
              {mode === 'daily' ? tUI('dailySummaryTitle') : tUI('gameOverTitle')}
            </h2>
            <div
              style={{
                fontSize: '2.4rem',
                fontWeight: 900,
                color: '#10b981',
                margin: '10px 0 6px 0',
              }}
            >
              {mode === 'daily'
                ? `${dailyResults.filter(Boolean).length} / ${DAILY_DUELS}`
                : `${tUI('streakScoreLabel')}: ${streak}`}
            </div>
            {mode === 'unlimited' && (
              <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: '16px' }}>
                {rightName}: <strong style={{ color: '#ef4444' }}>{rightValFormatted}</strong> vs{' '}
                {leftName}: <strong>{leftValFormatted}</strong>
              </p>
            )}
            {mode === 'daily' && (
              <p style={{ fontSize: '1.1rem', marginBottom: '18px' }}>
                {dailyResults.map((r) => (r ? '🟩' : '🟥')).join(' ')}
              </p>
            )}

            <div
              style={{ display: 'flex', justifyContent: 'center', gap: '10px', flexWrap: 'wrap' }}
            >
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
                onClick={
                  mode === 'daily' ? () => handleModeSwitch('unlimited') : handleRestartUnlimited
                }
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
                <Play size={15} />
                {mode === 'daily' ? tUI('playUnlimitedBtn') : tUI('playAgainBtn')}
              </button>
            </div>
          </div>
        ) : (
          /* ACTIVE DUEL STAGE */
          <div
            style={{
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              borderRadius: '16px',
              padding: '22px',
            }}
          >
            {/* Header */}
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
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  padding: '4px 12px',
                  borderRadius: '12px',
                  backgroundColor: 'rgba(59, 130, 246, 0.12)',
                  color: '#3b82f6',
                }}
              >
                {currentDuel.kind === 'size'
                  ? `📐 ${tUI('metricSize')}`
                  : `⚖️ ${tUI('metricWeight')}`}
                {mode === 'daily' ? ` • ${dailyIdx + 1}/${DAILY_DUELS}` : ''}
              </span>

              <span style={{ fontSize: '0.9rem', fontWeight: 800, color: '#10b981' }}>
                {mode === 'daily'
                  ? `${tUI('scoreLabel')}: ${dailyResults.filter(Boolean).length}`
                  : `${tUI('currentStreakLabel')}: ${streak} 🔥`}
              </span>
            </div>

            {/* Two Duel Cards */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                gap: '14px',
                marginBottom: '18px',
              }}
            >
              {/* Left Known Card */}
              <div
                style={{
                  backgroundColor: '#0b1120',
                  border: '2px solid rgba(59, 130, 246, 0.45)',
                  borderRadius: '14px',
                  padding: '22px 16px',
                  textAlign: 'center',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  minHeight: '210px',
                }}
              >
                {currentDuel.kind === 'size' ? (
                  <svg
                    viewBox="0 0 100 100"
                    style={{ width: '76px', height: '76px', marginBottom: '10px' }}
                  >
                    <path d={currentDuel.left.svgPath} fill="#3b82f6" />
                  </svg>
                ) : (
                  <div style={{ fontSize: '3rem', marginBottom: '10px' }}>
                    {currentDuel.left.emoji}
                  </div>
                )}
                <div
                  style={{
                    fontSize: '1.05rem',
                    fontWeight: 800,
                    color: '#f8fafc',
                    marginBottom: '6px',
                  }}
                >
                  {leftName}
                </div>
                <div style={{ fontSize: '1.45rem', fontWeight: 900, color: '#60a5fa' }}>
                  {leftValFormatted}
                </div>
              </div>

              {/* Right Target Card */}
              <div
                style={{
                  backgroundColor: '#0b1120',
                  border:
                    revealState === 'correct'
                      ? '2px solid #10b981'
                      : revealState === 'wrong'
                        ? '2px solid #ef4444'
                        : '2px solid rgba(245, 158, 11, 0.45)',
                  borderRadius: '14px',
                  padding: '22px 16px',
                  textAlign: 'center',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  minHeight: '210px',
                }}
              >
                {currentDuel.kind === 'size' ? (
                  <svg
                    viewBox="0 0 100 100"
                    style={{ width: '76px', height: '76px', marginBottom: '10px' }}
                  >
                    <path
                      d={currentDuel.right.svgPath}
                      fill={revealState === 'correct' ? '#10b981' : '#f59e0b'}
                    />
                  </svg>
                ) : (
                  <div style={{ fontSize: '3rem', marginBottom: '10px' }}>
                    {currentDuel.right.emoji}
                  </div>
                )}
                <div
                  style={{
                    fontSize: '1.05rem',
                    fontWeight: 800,
                    color: '#f8fafc',
                    marginBottom: '10px',
                  }}
                >
                  {rightName}
                </div>

                {revealState === 'idle' ? (
                  <div style={{ display: 'flex', gap: '10px', width: '100%', maxWidth: '240px' }}>
                    <button
                      type="button"
                      onClick={() => handleGuess('higher')}
                      style={{
                        flex: 1,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '5px',
                        padding: '10px',
                        borderRadius: '8px',
                        border: 'none',
                        backgroundColor: '#10b981',
                        color: '#ffffff',
                        fontSize: '0.88rem',
                        fontWeight: 800,
                        cursor: 'pointer',
                      }}
                    >
                      <ArrowUp size={16} />
                      {currentDuel.kind === 'size' ? tUI('higherBtn') : tUI('heavierBtn')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleGuess('lower')}
                      style={{
                        flex: 1,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '5px',
                        padding: '10px',
                        borderRadius: '8px',
                        border: 'none',
                        backgroundColor: '#ef4444',
                        color: '#ffffff',
                        fontSize: '0.88rem',
                        fontWeight: 800,
                        cursor: 'pointer',
                      }}
                    >
                      <ArrowDown size={16} />
                      {currentDuel.kind === 'size' ? tUI('lowerBtn') : tUI('lighterBtn')}
                    </button>
                  </div>
                ) : (
                  <div>
                    <div
                      style={{
                        fontSize: '1.5rem',
                        fontWeight: 900,
                        color: revealState === 'correct' ? '#10b981' : '#ef4444',
                        marginBottom: '10px',
                      }}
                    >
                      {rightValFormatted}
                    </div>
                    <button
                      type="button"
                      onClick={handleNext}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        backgroundColor: '#3b82f6',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: '8px',
                        padding: '8px 18px',
                        fontSize: '0.85rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      <Sparkles size={14} />
                      {mode === 'daily' && dailyIdx + 1 >= DAILY_DUELS
                        ? tUI('viewSummaryBtn')
                        : tUI('nextDuelBtn')}
                      <ArrowRight size={14} />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* SEO Structured Content */}
        <ToolSeoContent
          includeBreadcrumb
          toolSlug="higher-or-lower-world-game"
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
