'use client';

import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import {
  SizeCategory,
  SizeItem,
  PuzzlePair,
  getItemLocalized,
  formatRealSize,
  seededRandom,
  generatePuzzleRounds,
  calculateSizeScore,
} from './sizeData';
import {
  Maximize2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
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
  Minus,
  Plus,
  Move,
} from 'lucide-react';

type GameMode = 'daily' | 'unlimited' | 'archive';

interface RoundResult {
  ref: SizeItem;
  target: SizeItem;
  guessMeters: number;
  score: number;
  pctOff: number;
}

interface StoredStats {
  streak: number;
  maxStreak: number;
  lastDailyDate: string;
  dailyScores: Record<string, number>;
  bestUnlimitedStreak: number;
}

const STORAGE_KEY = 'velnoxlabs_size_it_up_stats_v1';
const BASE_REF_PX = 125;
const DAILY_ROUNDS = 5;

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

export default function SizeItUpGamePage() {
  const tUI = useTranslations('ToolUI.sizeItUpGame');
  const locale = useLocale();

  const [mode, setMode] = useState<GameMode>('daily');
  const [deckCategory, setDeckCategory] = useState<'all' | SizeCategory>('all');
  const [unitSystem, setUnitSystem] = useState<'metric' | 'us'>('metric');
  const [archiveDate, setArchiveDate] = useState<string>(() => getPastDates(1)[0]);

  const [showGuide, setShowGuide] = useState<boolean>(true);
  const [infoItem, setInfoItem] = useState<SizeItem | null>(null);
  const [copiedShare, setCopiedShare] = useState<boolean>(false);

  // Stats in localStorage
  const [stats, setStats] = useState<StoredStats>({
    streak: 0,
    maxStreak: 0,
    lastDailyDate: '',
    dailyScores: {},
    bestUnlimitedStreak: 0,
  });

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        setStats(JSON.parse(raw));
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const saveStats = useCallback((next: StoredStats) => {
    setStats(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Round & Puzzle State
  const todayStr = useMemo(() => getTodayStr(), []);
  const pastDates = useMemo(() => getPastDates(14), []);

  const [unlimitedSeed, setUnlimitedSeed] = useState<number>(() => Date.now());
  const [roundIdx, setRoundIdx] = useState<number>(0);
  const [results, setResults] = useState<RoundResult[]>([]);
  const [isLocked, setIsLocked] = useState<boolean>(false);
  const [gameComplete, setGameComplete] = useState<boolean>(false);

  const rounds: PuzzlePair[] = useMemo(() => {
    if (mode === 'daily') {
      return generatePuzzleRounds(DAILY_ROUNDS, 'all', seededRandom(`daily-${todayStr}`));
    }
    if (mode === 'archive') {
      return generatePuzzleRounds(DAILY_ROUNDS, 'all', seededRandom(`daily-${archiveDate}`));
    }
    // Unlimited: generate 1 round per seed increment or batch
    return generatePuzzleRounds(
      1,
      deckCategory,
      seededRandom(`unlimited-${unlimitedSeed}-${deckCategory}`)
    );
  }, [mode, todayStr, archiveDate, deckCategory, unlimitedSeed]);

  const currentPair = rounds[mode === 'unlimited' ? 0 : roundIdx] || rounds[0];

  // Interactive Stage State
  const [zoom, setZoom] = useState<number>(1.0);
  const [targetScaleFactor, setTargetScaleFactor] = useState<number>(0.85);
  const [targetOffset, setTargetOffset] = useState<{ x: number; y: number }>({ x: 110, y: 0 });

  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    type: 'move' | 'resize' | null;
    startX: number;
    startY: number;
    startOffsetX: number;
    startOffsetY: number;
    startScale: number;
  }>({
    type: null,
    startX: 0,
    startY: 0,
    startOffsetX: 0,
    startOffsetY: 0,
    startScale: 1,
  });

  // Reset stage for a new round
  const resetStageForRound = useCallback((pair: PuzzlePair) => {
    // Pick a neutral starting scale (not spoiling the actual ratio!)
    const initialGuessFactor = pair.target.sizeMeters > pair.ref.sizeMeters ? 0.75 : 1.25;
    setTargetScaleFactor(initialGuessFactor);
    setTargetOffset({ x: 95, y: 0 });
    setZoom(1.0);
    setIsLocked(false);
  }, []);

  useEffect(() => {
    if (currentPair) {
      resetStageForRound(currentPair);
    }
  }, [currentPair, resetStageForRound]);

  // Switch Modes cleanly
  const handleModeSwitch = (nextMode: GameMode) => {
    setMode(nextMode);
    setRoundIdx(0);
    setResults([]);
    setGameComplete(false);
    setIsLocked(false);
    if (nextMode === 'unlimited') {
      setUnlimitedSeed(Date.now());
    }
  };

  // Pointer Drag & Resize Handlers
  const handlePointerDownMove = (e: React.PointerEvent) => {
    if (isLocked) return;
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragStateRef.current = {
      type: 'move',
      startX: e.clientX,
      startY: e.clientY,
      startOffsetX: targetOffset.x,
      startOffsetY: targetOffset.y,
      startScale: targetScaleFactor,
    };
  };

  const handlePointerDownResize = (e: React.PointerEvent) => {
    if (isLocked) return;
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragStateRef.current = {
      type: 'resize',
      startX: e.clientX,
      startY: e.clientY,
      startOffsetX: targetOffset.x,
      startOffsetY: targetOffset.y,
      startScale: targetScaleFactor,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const st = dragStateRef.current;
    if (!st.type || isLocked) return;

    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;

    if (st.type === 'move') {
      setTargetOffset({
        x: Math.max(-220, Math.min(240, st.startOffsetX + dx)),
        y: Math.max(-140, Math.min(140, st.startOffsetY + dy)),
      });
    } else if (st.type === 'resize') {
      // Diagonal drag outward increases size; inward decreases
      const delta = (dx - dy) * 0.008;
      const factor = Math.exp(delta);
      const nextScale = Math.max(0.06, Math.min(18, st.startScale * factor));
      setTargetScaleFactor(nextScale);
    }
  };

  const handlePointerUp = () => {
    dragStateRef.current.type = null;
  };

  // Logarithmic Slider helpers (0 to 1000 -> 0.06x to 16x)
  const MIN_LOG = Math.log(0.06);
  const MAX_LOG = Math.log(16);
  const sliderVal = Math.round(
    ((Math.log(targetScaleFactor) - MIN_LOG) / (MAX_LOG - MIN_LOG)) * 1000
  );

  const handleSliderChange = (val: number) => {
    if (isLocked) return;
    const ratio = val / 1000;
    const nextScale = Math.exp(MIN_LOG + ratio * (MAX_LOG - MIN_LOG));
    setTargetScaleFactor(nextScale);
  };

  const adjustScaleStep = (multiplier: number) => {
    if (isLocked) return;
    setTargetScaleFactor((prev) => Math.max(0.06, Math.min(18, prev * multiplier)));
  };

  // Lock In Guess
  const currentGuessMeters = currentPair ? currentPair.ref.sizeMeters * targetScaleFactor : 0;
  const latestResult = isLocked && results.length > 0 ? results[results.length - 1] : null;

  const handleLockIn = () => {
    if (!currentPair || isLocked) return;
    const { score, pctOff } = calculateSizeScore(currentGuessMeters, currentPair.target.sizeMeters);
    const entry: RoundResult = {
      ref: currentPair.ref,
      target: currentPair.target,
      guessMeters: currentGuessMeters,
      score,
      pctOff,
    };

    const nextResults = [...results, entry];
    setResults(nextResults);
    setIsLocked(true);

    // Auto-fit zoom so both actual and guess are visible
    const actualRatio = currentPair.target.sizeMeters / currentPair.ref.sizeMeters;
    const maxFactor = Math.max(1, targetScaleFactor, actualRatio);
    if (maxFactor > 2.0) {
      setZoom(Math.max(0.18, Math.min(1.0, 1.9 / maxFactor)));
    }

    // Check daily completion
    if (mode === 'daily' && nextResults.length === DAILY_ROUNDS) {
      const total = nextResults.reduce((acc, r) => acc + r.score, 0);
      const alreadyPlayedToday = Boolean(stats.dailyScores[todayStr]);
      if (!alreadyPlayedToday) {
        const yesterday = getPastDates(1)[0];
        const nextStreak = stats.lastDailyDate === yesterday ? stats.streak + 1 : 1;
        saveStats({
          ...stats,
          streak: nextStreak,
          maxStreak: Math.max(stats.maxStreak, nextStreak),
          lastDailyDate: todayStr,
          dailyScores: { ...stats.dailyScores, [todayStr]: total },
        });
      }
    } else if (mode === 'unlimited') {
      const nextBest = Math.max(stats.bestUnlimitedStreak, nextResults.length);
      if (nextBest > stats.bestUnlimitedStreak) {
        saveStats({ ...stats, bestUnlimitedStreak: nextBest });
      }
    }
  };

  const handleNextRound = () => {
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

  const handleFitBoth = () => {
    if (!currentPair) return;
    const actualRatio = currentPair.target.sizeMeters / currentPair.ref.sizeMeters;
    const maxFactor = Math.max(1, targetScaleFactor, actualRatio);
    setZoom(Math.max(0.14, Math.min(1.3, 1.85 / maxFactor)));
  };

  const totalScore = results.reduce((acc, r) => acc + r.score, 0);
  const maxPossible = results.length * 100;

  const handleCopyShare = () => {
    const emojis = results.map((r) => getScoreEmoji(r.score)).join('');
    const header =
      mode === 'daily'
        ? `VelnoxLabs Size It Up (${todayStr})`
        : mode === 'archive'
          ? `VelnoxLabs Size It Up Archive (${archiveDate})`
          : `VelnoxLabs Size It Up Unlimited`;
    const text = `${header}\nScore: ${totalScore}/${maxPossible} ${emojis}\nPlay free at velnoxlabs.com/tools/size-it-up-game`;
    navigator.clipboard.writeText(text);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2000);
  };

  // Visual dimensions on stage
  const refHeightPx = BASE_REF_PX * zoom;
  const refWidthPx = refHeightPx * currentPair.ref.aspectRatio;

  const guessHeightPx = BASE_REF_PX * targetScaleFactor * zoom;
  const guessWidthPx = guessHeightPx * currentPair.target.aspectRatio;

  const actualRatio = currentPair.target.sizeMeters / currentPair.ref.sizeMeters;
  const actualHeightPx = BASE_REF_PX * actualRatio * zoom;
  const actualWidthPx = actualHeightPx * currentPair.target.aspectRatio;

  const refLoc = getItemLocalized(currentPair.ref, locale);
  const targetLoc = getItemLocalized(currentPair.target, locale);

  const getDimLabel = (dim: string) => {
    switch (dim) {
      case 'height':
        return tUI('dimHeight');
      case 'diameter':
        return tUI('dimDiameter');
      case 'width':
        return tUI('dimWidth');
      default:
        return tUI('dimLength');
    }
  };

  return (
    <GlobalContainer maxWidth="2xl">
      <div style={{ paddingTop: 'var(--space-8)', paddingBottom: 'var(--space-16)' }}>
        <SectionHeading
          title={tUI('title')}
          subtitle={tUI('subtitle')}
          toolSlug="size-it-up-game"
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
          {/* Mode Switcher */}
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

          {/* Right Controls: Unit Toggle & Streak */}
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
              title={tUI('howToPlayBtn')}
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

        {/* Category Deck Pills (Unlimited) or Date Picker (Archive) */}
        {mode === 'unlimited' && (
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '14px' }}>
            {[
              { id: 'all', label: tUI('deckAll') },
              { id: 'animals', label: `🐾 ${tUI('deckAnimals')}` },
              { id: 'geography', label: `🌍 ${tUI('deckGeography')}` },
              { id: 'planets', label: `🪐 ${tUI('deckPlanets')}` },
              { id: 'objects', label: `🗽 ${tUI('deckObjects')}` },
            ].map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => {
                  setDeckCategory(d.id as 'all' | SizeCategory);
                  setUnlimitedSeed(Date.now());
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
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              flexWrap: 'wrap',
              marginBottom: '14px',
            }}
          >
            <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)' }}>
              {tUI('selectArchiveDate')}:
            </span>
            <select
              value={archiveDate}
              onChange={(e) => {
                setArchiveDate(e.target.value);
                setRoundIdx(0);
                setResults([]);
                setGameComplete(false);
                setIsLocked(false);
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

        {/* 3-Second Beginner Onboarding Banner */}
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
              <strong style={{ color: '#3b82f6' }}>💡 {tUI('quickGuideTitle')}: </strong>
              {tUI('quickGuideBody')}
            </div>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              aria-label="Close guide"
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--text-muted)',
                cursor: 'pointer',
                padding: '2px',
              }}
            >
              <X size={16} />
            </button>
          </div>
        )}

        {/* END OF GAME SUMMARY SCREEN */}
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
            <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: '20px' }}>
              {results.map((r) => getScoreEmoji(r.score)).join(' ')}
            </p>

            {/* Round Breakdown */}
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
                const tLoc = getItemLocalized(r.target, locale);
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
                        {i + 1}. {tLoc.name}
                      </strong>
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                        {tUI('actualLabel')}: {formatRealSize(r.target.sizeMeters, unitSystem)} •{' '}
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
          /* ACTIVE GAMEPLAY STAGE */
          <div
            style={{
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              borderRadius: '16px',
              padding: '20px',
            }}
          >
            {/* Round Header & Score */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '10px',
                marginBottom: '12px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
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
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                  {tUI('scoreLabel')}: <strong style={{ color: '#10b981' }}>{totalScore}</strong>
                  {mode !== 'unlimited' ? ` / ${DAILY_ROUNDS * 100}` : ''}
                </span>
              </div>

              {/* Zoom & Fit Controls */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.12, +(z * 0.8).toFixed(2)))}
                  style={{
                    padding: '5px 9px',
                    borderRadius: '6px',
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-page)',
                    color: 'var(--text-main)',
                    fontSize: '0.75rem',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  <ZoomOut size={13} />
                </button>
                <span
                  style={{
                    fontSize: '0.74rem',
                    fontWeight: 600,
                    color: 'var(--text-muted)',
                    minWidth: '42px',
                    textAlign: 'center',
                  }}
                >
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(2.5, +(z * 1.25).toFixed(2)))}
                  style={{
                    padding: '5px 9px',
                    borderRadius: '6px',
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-page)',
                    color: 'var(--text-main)',
                    fontSize: '0.75rem',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  <ZoomIn size={13} />
                </button>
                <button
                  type="button"
                  onClick={handleFitBoth}
                  style={{
                    padding: '5px 10px',
                    borderRadius: '6px',
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-page)',
                    color: 'var(--text-main)',
                    fontSize: '0.74rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  <Maximize2 size={12} />
                  {tUI('fitBothBtn')}
                </button>
                {!isLocked && (
                  <button
                    type="button"
                    onClick={() => resetStageForRound(currentPair)}
                    title={tUI('resetBtn')}
                    style={{
                      padding: '5px 9px',
                      borderRadius: '6px',
                      border: '1px solid var(--border-color)',
                      backgroundColor: 'var(--bg-page)',
                      color: 'var(--text-muted)',
                      cursor: 'pointer',
                    }}
                  >
                    <RotateCcw size={13} />
                  </button>
                )}
              </div>
            </div>

            {/* Reference vs Target Legend Cards */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: '10px',
                marginBottom: '12px',
              }}
            >
              {/* Blue Reference Card */}
              <div
                style={{
                  backgroundColor: 'rgba(59, 130, 246, 0.08)',
                  border: '1px solid rgba(59, 130, 246, 0.3)',
                  borderRadius: '10px',
                  padding: '10px 14px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div>
                  <div
                    style={{
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      color: '#3b82f6',
                      textTransform: 'uppercase',
                    }}
                  >
                    {tUI('referenceLabel')} • {getDimLabel(currentPair.ref.dimension)}
                  </div>
                  <div style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-main)' }}>
                    {refLoc.name}
                  </div>
                  <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#3b82f6' }}>
                    {formatRealSize(currentPair.ref.sizeMeters, unitSystem)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setInfoItem(currentPair.ref)}
                  style={{
                    background: 'transparent',
                    border: '1px solid rgba(59, 130, 246, 0.35)',
                    borderRadius: '6px',
                    padding: '4px 8px',
                    color: '#3b82f6',
                    fontSize: '0.72rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  <Info size={12} />
                  {tUI('aboutBtn')}
                </button>
              </div>

              {/* Red Target Card */}
              <div
                style={{
                  backgroundColor: 'rgba(239, 68, 68, 0.08)',
                  border: '1px solid rgba(239, 68, 68, 0.3)',
                  borderRadius: '10px',
                  padding: '10px 14px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div>
                  <div
                    style={{
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      color: '#ef4444',
                      textTransform: 'uppercase',
                    }}
                  >
                    {tUI('targetLabel')} • {getDimLabel(currentPair.target.dimension)}
                  </div>
                  <div style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-main)' }}>
                    {targetLoc.name}
                  </div>
                  <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#ef4444' }}>
                    {tUI('yourEstimateLabel')}: {formatRealSize(currentGuessMeters, unitSystem)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setInfoItem(currentPair.target)}
                  style={{
                    background: 'transparent',
                    border: '1px solid rgba(239, 68, 68, 0.35)',
                    borderRadius: '6px',
                    padding: '4px 8px',
                    color: '#ef4444',
                    fontSize: '0.72rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  <Info size={12} />
                  {tUI('aboutBtn')}
                </button>
              </div>
            </div>

            {/* INTERACTIVE VISUAL COMPARISON STAGE */}
            <div
              ref={stageRef}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              style={{
                position: 'relative',
                width: '100%',
                height: '360px',
                backgroundColor: '#0b1120',
                backgroundImage:
                  'linear-gradient(rgba(148, 163, 184, 0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(148, 163, 184, 0.08) 1px, transparent 1px)',
                backgroundSize: '28px 28px',
                borderRadius: '12px',
                border: '1px solid var(--border-color)',
                overflow: 'hidden',
                touchAction: 'none',
                userSelect: 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {/* Blue Reference Silhouette (Fixed Left-Center) */}
              <div
                style={{
                  position: 'absolute',
                  left: '34%',
                  top: '50%',
                  transform: 'translate(-50%, -50%)',
                  width: `${Math.max(12, refWidthPx)}px`,
                  height: `${Math.max(12, refHeightPx)}px`,
                  border: '1.5px dashed rgba(59, 130, 246, 0.65)',
                  borderRadius: '6px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  pointerEvents: 'none',
                }}
              >
                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  style={{
                    width: '100%',
                    height: '100%',
                    filter: 'drop-shadow(0 0 8px rgba(59,130,246,0.35))',
                  }}
                >
                  <path d={currentPair.ref.svgPath} fill="rgba(59, 130, 246, 0.88)" />
                </svg>
                <span
                  style={{
                    position: 'absolute',
                    bottom: '-22px',
                    whiteSpace: 'nowrap',
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    color: '#60a5fa',
                    backgroundColor: 'rgba(15, 23, 42, 0.85)',
                    padding: '1px 6px',
                    borderRadius: '4px',
                  }}
                >
                  {formatRealSize(currentPair.ref.sizeMeters, unitSystem)}
                </span>
              </div>

              {/* Actual White Overlay (Shown after Lock In) */}
              {isLocked && (
                <div
                  style={{
                    position: 'absolute',
                    left: '58%',
                    top: '50%',
                    transform: 'translate(-50%, -50%)',
                    width: `${Math.max(10, actualWidthPx)}px`,
                    height: `${Math.max(10, actualHeightPx)}px`,
                    border: '2px solid rgba(255, 255, 255, 0.9)',
                    borderRadius: '6px',
                    pointerEvents: 'none',
                    zIndex: 4,
                  }}
                >
                  <svg
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                    style={{
                      width: '100%',
                      height: '100%',
                      filter: 'drop-shadow(0 0 12px rgba(255,255,255,0.4))',
                    }}
                  >
                    <path d={currentPair.target.svgPath} fill="rgba(255, 255, 255, 0.85)" />
                  </svg>
                  <span
                    style={{
                      position: 'absolute',
                      top: '-22px',
                      left: '50%',
                      transform: 'translateX(-50%)',
                      whiteSpace: 'nowrap',
                      fontSize: '0.7rem',
                      fontWeight: 800,
                      color: '#0f172a',
                      backgroundColor: '#ffffff',
                      padding: '1px 7px',
                      borderRadius: '4px',
                    }}
                  >
                    {tUI('actualLabel')}:{' '}
                    {formatRealSize(currentPair.target.sizeMeters, unitSystem)}
                  </span>
                </div>
              )}

              {/* Red Target Silhouette (Draggable + Resizable) */}
              <div
                onPointerDown={handlePointerDownMove}
                style={{
                  position: 'absolute',
                  left: `calc(50% + ${targetOffset.x}px)`,
                  top: `calc(50% + ${targetOffset.y}px)`,
                  transform: 'translate(-50%, -50%)',
                  width: `${Math.max(14, guessWidthPx)}px`,
                  height: `${Math.max(14, guessHeightPx)}px`,
                  border: isLocked
                    ? '1.5px dashed rgba(239, 68, 68, 0.6)'
                    : '2px solid rgba(239, 68, 68, 0.9)',
                  borderRadius: '6px',
                  cursor: isLocked ? 'default' : 'grab',
                  zIndex: 5,
                }}
              >
                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  style={{
                    width: '100%',
                    height: '100%',
                    filter: 'drop-shadow(0 0 8px rgba(239,68,68,0.35))',
                  }}
                >
                  <path
                    d={currentPair.target.svgPath}
                    fill={isLocked ? 'rgba(239, 68, 68, 0.45)' : 'rgba(239, 68, 68, 0.85)'}
                  />
                </svg>

                {/* Resize Handle (Top-Right Corner) */}
                {!isLocked && (
                  <div
                    onPointerDown={handlePointerDownResize}
                    title={tUI('stageDragHint')}
                    style={{
                      position: 'absolute',
                      right: '-9px',
                      top: '-9px',
                      width: '18px',
                      height: '18px',
                      borderRadius: '50%',
                      backgroundColor: '#ef4444',
                      border: '2px solid #ffffff',
                      cursor: 'nesw-resize',
                      boxShadow: '0 2px 6px rgba(0,0,0,0.45)',
                    }}
                  />
                )}
              </div>

              {/* Stage Hint Overlay */}
              {!isLocked && (
                <div
                  style={{
                    position: 'absolute',
                    bottom: '10px',
                    left: '12px',
                    fontSize: '0.7rem',
                    color: 'rgba(226, 232, 240, 0.75)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '5px',
                    pointerEvents: 'none',
                  }}
                >
                  <Move size={12} />
                  {tUI('stageDragHint')}
                </div>
              )}
            </div>

            {/* Mobile-Friendly Precision Size Slider + Lock In Bar */}
            {!isLocked ? (
              <div
                style={{
                  marginTop: '14px',
                  backgroundColor: 'var(--bg-page)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '12px',
                  padding: '14px 16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span
                    style={{
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      color: 'var(--text-muted)',
                      minWidth: '88px',
                    }}
                  >
                    {tUI('resizeSliderLabel')}:
                  </span>
                  <button
                    type="button"
                    onClick={() => adjustScaleStep(0.92)}
                    style={{
                      padding: '5px 8px',
                      borderRadius: '6px',
                      border: '1px solid var(--border-color)',
                      backgroundColor: 'var(--bg-card)',
                      color: 'var(--text-main)',
                      cursor: 'pointer',
                    }}
                  >
                    <Minus size={14} />
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1000}
                    value={sliderVal}
                    onChange={(e) => handleSliderChange(Number(e.target.value))}
                    style={{ flex: 1, accentColor: '#ef4444', cursor: 'pointer' }}
                  />
                  <button
                    type="button"
                    onClick={() => adjustScaleStep(1.08)}
                    style={{
                      padding: '5px 8px',
                      borderRadius: '6px',
                      border: '1px solid var(--border-color)',
                      backgroundColor: 'var(--bg-card)',
                      color: 'var(--text-main)',
                      cursor: 'pointer',
                    }}
                  >
                    <Plus size={14} />
                  </button>
                </div>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '10px',
                  }}
                >
                  <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                    {tUI('yourEstimateLabel')}:{' '}
                    <strong style={{ color: '#ef4444', fontSize: '0.95rem' }}>
                      {formatRealSize(currentGuessMeters, unitSystem)}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={handleLockIn}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '7px',
                      backgroundColor: '#10b981',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '8px',
                      padding: '10px 22px',
                      fontSize: '0.9rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    <Lock size={15} />
                    {tUI('lockInBtn')}
                  </button>
                </div>
              </div>
            ) : (
              /* Round Result Reveal Card */
              latestResult && (
                <div
                  style={{
                    marginTop: '14px',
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
                          fontSize: '1.3rem',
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
                        style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-muted)' }}
                      >
                        • {tUI('offByLabel', { pct: latestResult.pctOff })}
                      </span>
                    </div>
                    <div
                      style={{
                        fontSize: '0.84rem',
                        color: 'var(--text-main)',
                        marginBottom: '4px',
                      }}
                    >
                      {tUI('yourEstimateLabel')}:{' '}
                      <strong>{formatRealSize(latestResult.guessMeters, unitSystem)}</strong> |{' '}
                      {tUI('actualLabel')}:{' '}
                      <strong style={{ color: '#10b981' }}>
                        {formatRealSize(latestResult.target.sizeMeters, unitSystem)}
                      </strong>
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      <Sparkles
                        size={12}
                        style={{ display: 'inline', marginRight: '4px', color: '#3b82f6' }}
                      />
                      {targetLoc.fact}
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
                  {getItemLocalized(infoItem, locale).name}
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
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: '0 0 8px 0' }}>
                {tUI('dimensionLabel')}: <strong>{getDimLabel(infoItem.dimension)}</strong>
              </p>
              {infoItem.id === currentPair.ref.id || isLocked ? (
                <p
                  style={{
                    fontSize: '0.85rem',
                    color: 'var(--text-main)',
                    margin: 0,
                    lineHeight: 1.5,
                  }}
                >
                  {getItemLocalized(infoItem, locale).fact}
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
        <ToolSeoContent
          includeBreadcrumb
          toolSlug="size-it-up-game"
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
