'use client';

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import { NextStepTools } from '@/features/tools/sections/NextStepTools';
import {
  SizeItem,
  SIZE_ITEMS,
  getItemLocalized,
  formatRealSize,
  seededRandom,
  calculateSizeScore,
} from '../size-it-up-game/sizeData';
import {
  WeightItem,
  WEIGHT_ITEMS,
  getWeightItemLocalized,
  formatWeight,
  calculateWeightScore,
} from '../weigh-it-up-game/weightData';
import {
  QuizQuestion,
  QUIZ_QUESTIONS,
  getQuizLocalized,
  formatLargeNumber,
  calculateQuizScore,
} from '../daily-estimation-quiz/quizData';
import {
  Trophy,
  Lock,
  ArrowRight,
  Copy,
  Check,
  Calendar,
  Infinity as InfinityIcon,
  HelpCircle,
  X,
  Minus,
  Plus,
  Ruler,
  Scale,
  Brain,
  Sparkles,
} from 'lucide-react';

type WeeklyMode = 'weekly' | 'unlimited';
type ThemeDeck = 'all' | 'animals' | 'space' | 'world';

type RoundItem =
  | { kind: 'size'; ref: SizeItem; target: SizeItem }
  | { kind: 'weigh'; ref: WeightItem; target: WeightItem; actualCount: number }
  | { kind: 'quiz'; question: QuizQuestion };

interface RoundOutcome {
  kind: 'size' | 'weigh' | 'quiz';
  label: string;
  score: number;
  detail: string;
}

const STORAGE_KEY = 'velnoxlabs_weekly_1k_stats_v1';
const TOTAL_ROUNDS = 10;
const BASE_REF_PX = 105;

function getMondayWeekKey(): string {
  const now = new Date();
  const day = now.getDay();
  const diff = now.getDate() - day + (day === 0 ? -6 : 1);
  const monday = new Date(now.setDate(diff));
  const y = monday.getFullYear();
  const m = String(monday.getMonth() + 1).padStart(2, '0');
  const d = String(monday.getDate()).padStart(2, '0');
  return `${y}-W-${m}-${d}`;
}

function getScoreEmoji(score: number): string {
  if (score >= 90) return '🟩';
  if (score >= 65) return '🟨';
  if (score >= 35) return '🟧';
  return '🟥';
}

function build10Rounds(seedStr: string, theme: ThemeDeck): RoundItem[] {
  const rng = seededRandom(seedStr);

  const sizePool = SIZE_ITEMS.filter((i) => {
    if (theme === 'animals') return i.category === 'animals';
    if (theme === 'space') return i.category === 'planets';
    if (theme === 'world') return i.category === 'geography' || i.category === 'objects';
    return true;
  });

  const weightPool = WEIGHT_ITEMS.filter((i) => {
    if (theme === 'animals') return i.category === 'animals';
    if (theme === 'space') return i.category === 'planets';
    if (theme === 'world') return i.category === 'objects' || i.category === 'food';
    return true;
  });

  const rounds: RoundItem[] = [];
  const pattern: ('size' | 'weigh' | 'quiz')[] = [
    'size',
    'weigh',
    'quiz',
    'size',
    'weigh',
    'size',
    'quiz',
    'weigh',
    'size',
    'quiz',
  ];

  for (let idx = 0; idx < TOTAL_ROUNDS; idx++) {
    const kind = pattern[idx];
    if (kind === 'size') {
      let picked: { ref: SizeItem; target: SizeItem } | null = null;
      for (let t = 0; t < 80; t++) {
        const ref = sizePool[Math.floor(rng() * sizePool.length)];
        const cands = sizePool.filter((c) => {
          if (c.id === ref.id) return false;
          const r = Math.max(c.sizeMeters / ref.sizeMeters, ref.sizeMeters / c.sizeMeters);
          return r >= 1.25 && r <= 12;
        });
        if (cands.length > 0) {
          picked = { ref, target: cands[Math.floor(rng() * cands.length)] };
          break;
        }
      }
      if (!picked) picked = { ref: SIZE_ITEMS[1], target: SIZE_ITEMS[8] };
      rounds.push({ kind: 'size', ref: picked.ref, target: picked.target });
    } else if (kind === 'weigh') {
      let picked: { ref: WeightItem; target: WeightItem; actualCount: number } | null = null;
      for (let t = 0; t < 80; t++) {
        const ref = weightPool[Math.floor(rng() * weightPool.length)];
        const cands = weightPool.filter((c) => {
          if (c.id === ref.id) return false;
          const r = ref.weightKg / c.weightKg;
          return r >= 2 && r <= 100000;
        });
        if (cands.length > 0) {
          const target = cands[Math.floor(rng() * cands.length)];
          picked = {
            ref,
            target,
            actualCount: Math.max(1, Math.round(ref.weightKg / target.weightKg)),
          };
          break;
        }
      }
      if (!picked) {
        picked = {
          ref: WEIGHT_ITEMS[9],
          target: WEIGHT_ITEMS[5],
          actualCount: Math.round(WEIGHT_ITEMS[9].weightKg / WEIGHT_ITEMS[5].weightKg),
        };
      }
      rounds.push({ kind: 'weigh', ...picked });
    } else {
      const q = QUIZ_QUESTIONS[Math.floor(rng() * QUIZ_QUESTIONS.length)];
      rounds.push({ kind: 'quiz', question: q });
    }
  }
  return rounds;
}

export default function Weekly1kGamePage() {
  const tUI = useTranslations('ToolUI.weekly1kGame');
  const locale = useLocale();

  const [mode, setMode] = useState<WeeklyMode>('weekly');
  const [theme, setTheme] = useState<ThemeDeck>('all');
  const [unitSystem, setUnitSystem] = useState<'metric' | 'us'>('metric');
  const [showGuide, setShowGuide] = useState<boolean>(true);
  const [copiedShare, setCopiedShare] = useState<boolean>(false);

  const [bestWeeklyScore, setBestWeeklyScore] = useState<number>(0);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed.bestScore === 'number') setBestWeeklyScore(parsed.bestScore);
      }
    } catch {
      // Ignore
    }
  }, []);

  const saveBest = useCallback(
    (score: number) => {
      if (score > bestWeeklyScore) {
        setBestWeeklyScore(score);
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify({ bestScore: score }));
        } catch {
          // Ignore
        }
      }
    },
    [bestWeeklyScore]
  );

  const weekKey = useMemo(() => getMondayWeekKey(), []);
  const [unlimitedSeed, setUnlimitedSeed] = useState<number>(() => Date.now());
  const [roundIdx, setRoundIdx] = useState<number>(0);
  const [outcomes, setOutcomes] = useState<RoundOutcome[]>([]);
  const [isLocked, setIsLocked] = useState<boolean>(false);
  const [gameComplete, setGameComplete] = useState<boolean>(false);

  // Per-round inputs
  const [sizeScaleFactor, setSizeScaleFactor] = useState<number>(0.85);
  const [numInput, setNumInput] = useState<string>('');

  const rounds = useMemo(() => {
    const seed = mode === 'weekly' ? `weekly-1k-${weekKey}` : `unlim-1k-${unlimitedSeed}-${theme}`;
    return build10Rounds(seed, mode === 'weekly' ? 'all' : theme);
  }, [mode, weekKey, unlimitedSeed, theme]);

  const currentRound = rounds[roundIdx] || rounds[0];

  const resetInputsForRound = useCallback((r: RoundItem) => {
    setIsLocked(false);
    setNumInput('');
    if (r.kind === 'size') {
      setSizeScaleFactor(r.target.sizeMeters > r.ref.sizeMeters ? 0.75 : 1.25);
    }
  }, []);

  const handleModeSwitch = (nextMode: WeeklyMode) => {
    setMode(nextMode);
    setRoundIdx(0);
    setOutcomes([]);
    setGameComplete(false);
    if (nextMode === 'unlimited') setUnlimitedSeed(Date.now());
    resetInputsForRound(rounds[0]);
  };

  // Logarithmic slider helpers for Size rounds
  const MIN_LOG = Math.log(0.08);
  const MAX_LOG = Math.log(14);
  const sliderVal = Math.round(
    ((Math.log(sizeScaleFactor) - MIN_LOG) / (MAX_LOG - MIN_LOG)) * 1000
  );

  const handleSliderChange = (val: number) => {
    if (isLocked) return;
    setSizeScaleFactor(Math.exp(MIN_LOG + (val / 1000) * (MAX_LOG - MIN_LOG)));
  };

  const handleLockIn = () => {
    if (isLocked) return;
    let outcome: RoundOutcome;

    if (currentRound.kind === 'size') {
      const guessMeters = currentRound.ref.sizeMeters * sizeScaleFactor;
      const { score, pctOff } = calculateSizeScore(guessMeters, currentRound.target.sizeMeters);
      const tLoc = getItemLocalized(currentRound.target, locale);
      outcome = {
        kind: 'size',
        label: tLoc.name,
        score,
        detail: `${tUI('actualLabel')}: ${formatRealSize(currentRound.target.sizeMeters, unitSystem)} • ${tUI('offByLabel', { pct: pctOff })}`,
      };
    } else if (currentRound.kind === 'weigh') {
      const g = Math.max(1, Math.round(parseFloat(numInput) || 0));
      if (!numInput || g <= 0) return;
      const { score, pctOff } = calculateWeightScore(g, currentRound.actualCount);
      const rLoc = getWeightItemLocalized(currentRound.ref, locale);
      const tLoc = getWeightItemLocalized(currentRound.target, locale);
      outcome = {
        kind: 'weigh',
        label: `1 × ${rLoc.name} vs ${tLoc.name}`,
        score,
        detail: `${tUI('actualLabel')}: ${currentRound.actualCount.toLocaleString()} • ${tUI('offByLabel', { pct: pctOff })}`,
      };
    } else {
      const g = parseFloat(numInput);
      if (!numInput || Number.isNaN(g) || g <= 0) return;
      const { score } = calculateQuizScore(g, currentRound.question.answer);
      const qLoc = getQuizLocalized(currentRound.question, locale);
      outcome = {
        kind: 'quiz',
        label: qLoc.question,
        score,
        detail: `${tUI('actualLabel')}: ${formatLargeNumber(currentRound.question.answer)} ${qLoc.unit}`,
      };
    }

    const nextOutcomes = [...outcomes, outcome];
    setOutcomes(nextOutcomes);
    setIsLocked(true);

    if (nextOutcomes.length === TOTAL_ROUNDS) {
      const total = nextOutcomes.reduce((acc, o) => acc + o.score, 0);
      saveBest(total);
    }
  };

  const handleNextRound = () => {
    if (roundIdx + 1 >= TOTAL_ROUNDS) {
      setGameComplete(true);
    } else {
      const nextIdx = roundIdx + 1;
      setRoundIdx(nextIdx);
      resetInputsForRound(rounds[nextIdx]);
    }
  };

  const totalScore = outcomes.reduce((acc, o) => acc + o.score, 0);

  const handleCopyShare = () => {
    const emojis = outcomes.map((o) => getScoreEmoji(o.score)).join('');
    const text = `VelnoxLabs Weekly 1K (${mode === 'weekly' ? weekKey : theme})\nScore: ${totalScore}/1,000\n${emojis}\nPlay free at velnoxlabs.com/tools/weekly-1k-game`;
    navigator.clipboard.writeText(text);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2000);
  };

  return (
    <GlobalContainer maxWidth="2xl">
      <div style={{ paddingTop: 'var(--space-8)', paddingBottom: 'var(--space-16)' }}>
        <SectionHeading title={tUI('title')} subtitle={tUI('subtitle')} toolSlug="weekly-1k-game" />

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
              { id: 'weekly', label: tUI('modeWeekly'), icon: Calendar },
              { id: 'unlimited', label: tUI('modeUnlimited'), icon: InfinityIcon },
            ].map((m) => {
              const Icon = m.icon;
              const active = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleModeSwitch(m.id as WeeklyMode)}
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
              <Trophy size={14} />
              <span>
                {tUI('bestScoreLabel')}: {bestWeeklyScore}/1,000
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

        {/* Unlimited Theme Pills */}
        {mode === 'unlimited' && (
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '14px' }}>
            {[
              { id: 'all', label: tUI('themeAll') },
              { id: 'animals', label: `🐾 ${tUI('themeAnimals')}` },
              { id: 'space', label: `🪐 ${tUI('themeSpace')}` },
              { id: 'world', label: `🌍 ${tUI('themeWorld')}` },
            ].map((th) => (
              <button
                key={th.id}
                type="button"
                onClick={() => {
                  setTheme(th.id as ThemeDeck);
                  setUnlimitedSeed(Date.now());
                  setRoundIdx(0);
                  setOutcomes([]);
                  setGameComplete(false);
                  setIsLocked(false);
                  setNumInput('');
                }}
                style={{
                  padding: '5px 12px',
                  borderRadius: '16px',
                  fontSize: '0.76rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  border: '1px solid var(--border-color)',
                  backgroundColor: theme === th.id ? '#10b981' : 'var(--bg-card)',
                  color: theme === th.id ? '#ffffff' : 'var(--text-muted)',
                }}
              >
                {th.label}
              </button>
            ))}
          </div>
        )}

        {/* 10-Round Progress Tabs */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(10, 1fr)',
            gap: '4px',
            marginBottom: '14px',
          }}
        >
          {rounds.map((r, i) => {
            const done = outcomes[i];
            const isCurr = !gameComplete && i === roundIdx;
            return (
              <div
                key={i}
                style={{
                  padding: '6px 4px',
                  borderRadius: '8px',
                  textAlign: 'center',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  border: isCurr ? '2px solid #3b82f6' : '1px solid var(--border-color)',
                  backgroundColor: done
                    ? done.score >= 80
                      ? 'rgba(16, 185, 129, 0.16)'
                      : 'rgba(245, 158, 11, 0.14)'
                    : 'var(--bg-card)',
                  color: isCurr ? '#3b82f6' : 'var(--text-main)',
                }}
              >
                <div>{i + 1}</div>
                <div style={{ fontSize: '0.65rem', opacity: 0.85 }}>
                  {done ? done.score : r.kind === 'size' ? '📐' : r.kind === 'weigh' ? '⚖️' : '🧠'}
                </div>
              </div>
            );
          })}
        </div>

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
              <strong style={{ color: '#3b82f6' }}>🏆 {tUI('quickGuideTitle')}: </strong>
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
            <Trophy size={44} style={{ color: '#f59e0b', margin: '0 auto 10px auto' }} />
            <h2 style={{ fontSize: '1.5rem', fontWeight: 800, margin: 0 }}>
              {tUI('summaryTitle')}
            </h2>
            <div
              style={{
                fontSize: '2.5rem',
                fontWeight: 900,
                color: '#10b981',
                margin: '10px 0 4px 0',
              }}
            >
              {totalScore} / 1,000
            </div>
            <p style={{ fontSize: '0.9rem', marginBottom: '20px' }}>
              {outcomes.map((o) => getScoreEmoji(o.score)).join('')}
            </p>

            <div
              style={{
                maxWidth: '580px',
                margin: '0 auto 20px auto',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
                textAlign: 'left',
              }}
            >
              {outcomes.map((o, i) => (
                <div
                  key={i}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '9px 12px',
                    backgroundColor: 'var(--bg-page)',
                    borderRadius: '8px',
                    border: '1px solid var(--border-color)',
                    fontSize: '0.8rem',
                  }}
                >
                  <div style={{ flex: 1, paddingRight: '10px' }}>
                    <strong>
                      {i + 1}. {o.label}
                    </strong>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      {o.detail}
                    </div>
                  </div>
                  <span style={{ fontWeight: 800, color: o.score >= 80 ? '#10b981' : '#f59e0b' }}>
                    {o.score}/100
                  </span>
                </div>
              ))}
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
                {tUI('playNew1kBtn')}
              </button>
            </div>
          </div>
        ) : (
          /* ACTIVE ROUND CARD */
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
                marginBottom: '14px',
              }}
            >
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  padding: '4px 12px',
                  borderRadius: '12px',
                  backgroundColor: 'rgba(59, 130, 246, 0.12)',
                  color: '#3b82f6',
                }}
              >
                {currentRound.kind === 'size' ? (
                  <>
                    <Ruler size={14} /> {tUI('roundTypeSize')}
                  </>
                ) : currentRound.kind === 'weigh' ? (
                  <>
                    <Scale size={14} /> {tUI('roundTypeWeigh')}
                  </>
                ) : (
                  <>
                    <Brain size={14} /> {tUI('roundTypeQuiz')}
                  </>
                )}{' '}
                • {roundIdx + 1}/{TOTAL_ROUNDS}
              </span>

              <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                {tUI('totalScoreLabel')}: <strong style={{ color: '#10b981' }}>{totalScore}</strong>{' '}
                / 1,000
              </span>
            </div>

            {/* SIZE ROUND UI */}
            {currentRound.kind === 'size' && (
              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '8px',
                    marginBottom: '10px',
                    fontSize: '0.85rem',
                  }}
                >
                  <span>
                    <strong style={{ color: '#3b82f6' }}>
                      {getItemLocalized(currentRound.ref, locale).name}
                    </strong>{' '}
                    ({formatRealSize(currentRound.ref.sizeMeters, unitSystem)})
                  </span>
                  <span>
                    <strong style={{ color: '#ef4444' }}>
                      {getItemLocalized(currentRound.target, locale).name}
                    </strong>
                    : {formatRealSize(currentRound.ref.sizeMeters * sizeScaleFactor, unitSystem)}
                  </span>
                </div>

                <div
                  style={{
                    height: '240px',
                    backgroundColor: '#0b1120',
                    borderRadius: '12px',
                    border: '1px solid var(--border-color)',
                    position: 'relative',
                    overflow: 'hidden',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-around',
                    marginBottom: '14px',
                  }}
                >
                  {/* Blue Ref */}
                  <div
                    style={{
                      width: `${Math.max(14, BASE_REF_PX * currentRound.ref.aspectRatio)}px`,
                      height: `${BASE_REF_PX}px`,
                      border: '1.5px dashed rgba(59,130,246,0.65)',
                      borderRadius: '6px',
                    }}
                  >
                    <svg
                      viewBox="0 0 100 100"
                      preserveAspectRatio="none"
                      style={{ width: '100%', height: '100%' }}
                    >
                      <path d={currentRound.ref.svgPath} fill="rgba(59,130,246,0.88)" />
                    </svg>
                  </div>

                  {/* Red Target */}
                  <div
                    style={{
                      width: `${Math.max(12, Math.min(240, BASE_REF_PX * sizeScaleFactor * currentRound.target.aspectRatio))}px`,
                      height: `${Math.max(12, Math.min(210, BASE_REF_PX * sizeScaleFactor))}px`,
                      border: '2px solid rgba(239,68,68,0.9)',
                      borderRadius: '6px',
                    }}
                  >
                    <svg
                      viewBox="0 0 100 100"
                      preserveAspectRatio="none"
                      style={{ width: '100%', height: '100%' }}
                    >
                      <path d={currentRound.target.svgPath} fill="rgba(239,68,68,0.85)" />
                    </svg>
                  </div>
                </div>

                {!isLocked && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      marginBottom: '12px',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setSizeScaleFactor((s) => Math.max(0.08, s * 0.9))}
                      style={{
                        padding: '6px',
                        borderRadius: '6px',
                        border: '1px solid var(--border-color)',
                        backgroundColor: 'var(--bg-page)',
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
                      style={{ flex: 1, accentColor: '#ef4444' }}
                    />
                    <button
                      type="button"
                      onClick={() => setSizeScaleFactor((s) => Math.min(14, s * 1.1))}
                      style={{
                        padding: '6px',
                        borderRadius: '6px',
                        border: '1px solid var(--border-color)',
                        backgroundColor: 'var(--bg-page)',
                        cursor: 'pointer',
                      }}
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* WEIGH ROUND UI */}
            {currentRound.kind === 'weigh' && (
              <div style={{ marginBottom: '14px' }}>
                <div
                  style={{
                    backgroundColor: '#0b1120',
                    borderRadius: '12px',
                    padding: '20px',
                    textAlign: 'center',
                    marginBottom: '14px',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div
                    style={{
                      fontSize: '1.05rem',
                      fontWeight: 800,
                      color: '#f8fafc',
                      marginBottom: '10px',
                    }}
                  >
                    {currentRound.ref.emoji} 1 ×{' '}
                    {getWeightItemLocalized(currentRound.ref, locale).name} ={' '}
                    <span style={{ color: '#f87171' }}>
                      {numInput ? Number(numInput).toLocaleString() : '?'}
                    </span>{' '}
                    × {getWeightItemLocalized(currentRound.target, locale).name}{' '}
                    {currentRound.target.emoji}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                    ({formatWeight(currentRound.ref.weightKg, unitSystem)} vs ? ×{' '}
                    {getWeightItemLocalized(currentRound.target, locale).name})
                  </div>
                </div>

                {!isLocked && (
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <input
                      type="number"
                      min="1"
                      value={numInput}
                      onChange={(e) => setNumInput(e.target.value)}
                      placeholder={tUI('enterNumberPlaceholder')}
                      style={{
                        flex: 1,
                        minWidth: '160px',
                        padding: '10px 14px',
                        borderRadius: '8px',
                        border: '1px solid var(--border-color)',
                        backgroundColor: 'var(--bg-page)',
                        color: 'var(--text-main)',
                        fontSize: '1.1rem',
                        fontWeight: 700,
                      }}
                    />
                    {[10, 100, 1000].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() =>
                          setNumInput(String(Math.round((parseFloat(numInput) || 1) * m)))
                        }
                        style={{
                          padding: '9px 12px',
                          borderRadius: '8px',
                          border: '1px solid var(--border-color)',
                          backgroundColor: 'var(--bg-page)',
                          color: '#3b82f6',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        ×{m >= 1000 ? '1K' : m}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* QUIZ ROUND UI */}
            {currentRound.kind === 'quiz' && (
              <div style={{ marginBottom: '14px' }}>
                <div
                  style={{
                    backgroundColor: 'var(--bg-page)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '12px',
                    padding: '18px',
                    marginBottom: '12px',
                  }}
                >
                  <div
                    style={{
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      color: '#8b5cf6',
                      marginBottom: '4px',
                    }}
                  >
                    {tUI('unitLabel')}: {getQuizLocalized(currentRound.question, locale).unit}
                  </div>
                  <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800 }}>
                    {getQuizLocalized(currentRound.question, locale).question}
                  </h3>
                </div>

                {!isLocked && (
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <input
                      type="number"
                      step="any"
                      value={numInput}
                      onChange={(e) => setNumInput(e.target.value)}
                      placeholder={tUI('enterNumberPlaceholder')}
                      style={{
                        flex: 1,
                        minWidth: '160px',
                        padding: '10px 14px',
                        borderRadius: '8px',
                        border: '1px solid var(--border-color)',
                        backgroundColor: 'var(--bg-page)',
                        color: 'var(--text-main)',
                        fontSize: '1.1rem',
                        fontWeight: 700,
                      }}
                    />
                    {[
                      { label: '×1K', v: 1e3 },
                      { label: '×1M', v: 1e6 },
                      { label: '×1B', v: 1e9 },
                    ].map((m) => (
                      <button
                        key={m.label}
                        type="button"
                        onClick={() =>
                          setNumInput(String(Math.round((parseFloat(numInput) || 1) * m.v)))
                        }
                        style={{
                          padding: '9px 12px',
                          borderRadius: '8px',
                          border: '1px solid var(--border-color)',
                          backgroundColor: 'var(--bg-page)',
                          color: '#3b82f6',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Lock In OR Round Outcome */}
            {!isLocked ? (
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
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
            ) : (
              outcomes[outcomes.length - 1] && (
                <div
                  style={{
                    backgroundColor: 'rgba(16, 185, 129, 0.08)',
                    border: '1px solid rgba(16, 185, 129, 0.35)',
                    borderRadius: '12px',
                    padding: '14px 16px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '12px',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '1.25rem', fontWeight: 900, color: '#10b981' }}>
                      {outcomes[outcomes.length - 1].score} / 100
                    </div>
                    <div style={{ fontSize: '0.84rem', color: 'var(--text-main)' }}>
                      <Sparkles
                        size={12}
                        style={{ display: 'inline', marginRight: '4px', color: '#3b82f6' }}
                      />
                      {outcomes[outcomes.length - 1].detail}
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
                    {roundIdx + 1 >= TOTAL_ROUNDS ? tUI('viewSummaryBtn') : tUI('nextRoundBtn')}
                    <ArrowRight size={15} />
                  </button>
                </div>
              )
            )}
          </div>
        )}

        {/* SEO Structured Content */}
        <NextStepTools currentSlug="weekly-1k-game" />
        <ToolSeoContent
          includeBreadcrumb
          toolSlug="weekly-1k-game"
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
