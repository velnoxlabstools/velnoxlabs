'use client';

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import {
  CountryEntry,
  getCountryLocalized,
  seededRandomCountry,
  generateCountryRounds,
  calculateCountryScore,
} from './countryData';
import {
  Globe,
  Lock,
  ArrowRight,
  Trophy,
  Flame,
  Copy,
  Check,
  Calendar,
  Infinity as InfinityIcon,
  Archive,
  HelpCircle,
  X,
  Users,
  Map as MapIcon,
} from 'lucide-react';

type CountryMode = 'daily' | 'unlimited' | 'archive';
type MetricType = 'population' | 'area';

interface CountryOutcome {
  country: CountryEntry;
  metric: MetricType;
  guess: number;
  actual: number;
  score: number;
  pctOff: number;
}

const STORAGE_KEY = 'velnoxlabs_country_guessr_stats_v1';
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

function formatMetricNum(val: number, metric: MetricType, unitSystem: 'metric' | 'us'): string {
  if (metric === 'population') {
    if (val >= 1e9) return `${(val / 1e9).toFixed(2)}B`;
    if (val >= 1e6) return `${(val / 1e6).toFixed(1)}M`;
    return Math.round(val).toLocaleString();
  }
  if (unitSystem === 'us') {
    return `${Math.round(val * 0.386102).toLocaleString()} mi²`;
  }
  return `${Math.round(val).toLocaleString()} km²`;
}

export default function CountryPopulationGamePage() {
  const tUI = useTranslations('ToolUI.countryPopulationGame');
  const locale = useLocale();

  const [mode, setMode] = useState<CountryMode>('daily');
  const [metric, setMetric] = useState<MetricType>('population');
  const [unitSystem, setUnitSystem] = useState<'metric' | 'us'>('metric');
  const [archiveDate, setArchiveDate] = useState<string>(() => getPastDates(1)[0]);
  const [showGuide, setShowGuide] = useState<boolean>(true);
  const [copiedShare, setCopiedShare] = useState<boolean>(false);

  const [streak, setStreak] = useState<number>(0);
  const [lastDailyDate, setLastDailyDate] = useState<string>('');

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed.streak === 'number') setStreak(parsed.streak);
        if (typeof parsed.lastDailyDate === 'string') setLastDailyDate(parsed.lastDailyDate);
      }
    } catch {
      // Ignore
    }
  }, []);

  const saveStreak = useCallback((nextStreak: number, dateStr: string) => {
    setStreak(nextStreak);
    setLastDailyDate(dateStr);
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ streak: nextStreak, lastDailyDate: dateStr })
      );
    } catch {
      // Ignore
    }
  }, []);

  const todayStr = useMemo(() => getTodayStr(), []);
  const pastDates = useMemo(() => getPastDates(14), []);

  const [unlimitedSeed, setUnlimitedSeed] = useState<number>(() => Date.now());
  const [roundIdx, setRoundIdx] = useState<number>(0);
  const [guessInput, setGuessInput] = useState<string>('');
  const [outcomes, setOutcomes] = useState<CountryOutcome[]>([]);
  const [isLocked, setIsLocked] = useState<boolean>(false);
  const [gameComplete, setGameComplete] = useState<boolean>(false);

  const rounds = useMemo(() => {
    if (mode === 'daily') {
      return generateCountryRounds(DAILY_ROUNDS, seededRandomCountry(`country-daily-${todayStr}`));
    }
    if (mode === 'archive') {
      return generateCountryRounds(
        DAILY_ROUNDS,
        seededRandomCountry(`country-daily-${archiveDate}`)
      );
    }
    return generateCountryRounds(1, seededRandomCountry(`country-unlim-${unlimitedSeed}`));
  }, [mode, todayStr, archiveDate, unlimitedSeed]);

  const currentCountry = rounds[mode === 'unlimited' ? 0 : roundIdx] || rounds[0];
  const cLoc = getCountryLocalized(currentCountry, locale);

  const handleModeSwitch = (nextMode: CountryMode) => {
    setMode(nextMode);
    setRoundIdx(0);
    setOutcomes([]);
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

  const handleLockIn = () => {
    if (isLocked) return;
    const rawGuess = parseFloat(guessInput);
    if (!guessInput || Number.isNaN(rawGuess) || rawGuess <= 0) return;

    const actual = metric === 'population' ? currentCountry.population : currentCountry.areaKm2;
    const guessNormalized =
      metric === 'area' && unitSystem === 'us' ? rawGuess / 0.386102 : rawGuess;

    const { score, pctOff } = calculateCountryScore(guessNormalized, actual);
    const nextOutcomes = [
      ...outcomes,
      { country: currentCountry, metric, guess: guessNormalized, actual, score, pctOff },
    ];
    setOutcomes(nextOutcomes);
    setIsLocked(true);

    if (mode === 'daily' && nextOutcomes.length === DAILY_ROUNDS && lastDailyDate !== todayStr) {
      const yesterday = getPastDates(1)[0];
      const nextStreak = lastDailyDate === yesterday ? streak + 1 : 1;
      saveStreak(nextStreak, todayStr);
    }
  };

  const handleNext = () => {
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

  const totalScore = outcomes.reduce((acc, o) => acc + o.score, 0);
  const maxPossible = outcomes.length * 100;

  const handleCopyShare = () => {
    const emojis = outcomes.map((o) => getScoreEmoji(o.score)).join('');
    const text = `VelnoxLabs Country Guessr (${mode === 'daily' ? todayStr : mode})\nScore: ${totalScore}/${maxPossible} ${emojis}\nPlay free at velnoxlabs.com/tools/country-population-game`;
    navigator.clipboard.writeText(text);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2000);
  };

  const latestOutcome = isLocked && outcomes.length > 0 ? outcomes[outcomes.length - 1] : null;

  return (
    <GlobalContainer maxWidth="2xl">
      <div style={{ paddingTop: 'var(--space-8)', paddingBottom: 'var(--space-16)' }}>
        <SectionHeading
          title={tUI('title')}
          subtitle={tUI('subtitle')}
          toolSlug="country-population-game"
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
                  onClick={() => handleModeSwitch(m.id as CountryMode)}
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
                {tUI('streakLabel')}: {streak}
              </span>
            </div>

            {/* Metric Switcher: Population vs Area */}
            <div
              style={{
                display: 'inline-flex',
                borderRadius: '8px',
                border: '1px solid var(--border-color)',
                overflow: 'hidden',
              }}
            >
              {[
                { id: 'population', label: tUI('metricPop'), icon: Users },
                { id: 'area', label: tUI('metricArea'), icon: MapIcon },
              ].map((mt) => {
                const Icon = mt.icon;
                return (
                  <button
                    key={mt.id}
                    type="button"
                    disabled={isLocked}
                    onClick={() => {
                      setMetric(mt.id as MetricType);
                      setGuessInput('');
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      padding: '4px 10px',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      cursor: isLocked ? 'not-allowed' : 'pointer',
                      border: 'none',
                      backgroundColor: metric === mt.id ? '#8b5cf6' : 'var(--bg-page)',
                      color: metric === mt.id ? '#ffffff' : 'var(--text-muted)',
                    }}
                  >
                    <Icon size={12} />
                    {mt.label}
                  </button>
                );
              })}
            </div>

            {metric === 'area' && (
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
                      padding: '4px 9px',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      border: 'none',
                      backgroundColor: unitSystem === u ? '#10b981' : 'var(--bg-page)',
                      color: unitSystem === u ? '#ffffff' : 'var(--text-muted)',
                    }}
                  >
                    {u === 'metric' ? 'km²' : 'mi²'}
                  </button>
                ))}
              </div>
            )}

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

        {/* Archive Date Picker */}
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
                setOutcomes([]);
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
              <strong style={{ color: '#3b82f6' }}>🌍 {tUI('quickGuideTitle')}: </strong>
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
                fontSize: '2.4rem',
                fontWeight: 900,
                color: '#10b981',
                margin: '10px 0 4px 0',
              }}
            >
              {totalScore} / {maxPossible}
            </div>
            <p style={{ fontSize: '0.9rem', marginBottom: '20px' }}>
              {outcomes.map((o) => getScoreEmoji(o.score)).join(' ')}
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
              {outcomes.map((o, i) => (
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
                      {o.country.flag} {getCountryLocalized(o.country, locale).name}
                    </strong>
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                      {tUI('actualLabel')}: {formatMetricNum(o.actual, o.metric, unitSystem)} •{' '}
                      {tUI('offByLabel', { pct: o.pctOff })}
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
                {tUI('playUnlimitedBtn')}
              </button>
            </div>
          </div>
        ) : (
          /* ACTIVE COUNTRY CARD */
          <div
            style={{
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              borderRadius: '16px',
              padding: '22px',
            }}
          >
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
                  ? `${tUI('modeUnlimited')} • #${outcomes.length + (isLocked ? 0 : 1)}`
                  : `${tUI('roundLabel')} ${roundIdx + 1} / ${DAILY_ROUNDS}`}
              </span>
              <span style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                {tUI('scoreLabel')}: <strong style={{ color: '#10b981' }}>{totalScore}</strong>
                {mode !== 'unlimited' ? ` / ${DAILY_ROUNDS * 100}` : ''}
              </span>
            </div>

            {/* Country Display */}
            <div
              style={{
                backgroundColor: '#0b1120',
                borderRadius: '14px',
                border: '1px solid var(--border-color)',
                padding: '24px 18px',
                textAlign: 'center',
                marginBottom: '18px',
              }}
            >
              <div style={{ fontSize: '3.5rem', lineHeight: 1.1 }}>{currentCountry.flag}</div>
              <h2
                style={{
                  fontSize: '1.45rem',
                  fontWeight: 900,
                  color: '#f8fafc',
                  margin: '8px 0 4px 0',
                }}
              >
                {cLoc.name}
              </h2>
              <div style={{ fontSize: '0.82rem', color: '#94a3b8' }}>
                <Globe size={13} style={{ display: 'inline', marginRight: '4px' }} />
                {tUI('capitalLabel')}: <strong>{cLoc.capital}</strong>
              </div>
              <div
                style={{
                  marginTop: '10px',
                  fontSize: '0.95rem',
                  fontWeight: 700,
                  color: '#60a5fa',
                }}
              >
                {metric === 'population' ? tUI('askPopPrompt') : tUI('askAreaPrompt')}
              </div>
            </div>

            {/* Input & Multiplier Pills */}
            {!isLocked ? (
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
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
                    minWidth: '170px',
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
                    onClick={() => applyMultiplier(m.v)}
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
            ) : (
              latestOutcome && (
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
                  <div>
                    <div
                      style={{
                        fontSize: '1.3rem',
                        fontWeight: 900,
                        color: '#10b981',
                        marginBottom: '4px',
                      }}
                    >
                      {latestOutcome.score} / 100 •{' '}
                      <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                        {tUI('offByLabel', { pct: latestOutcome.pctOff })}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.86rem', color: 'var(--text-main)' }}>
                      {tUI('actualLabel')}:{' '}
                      <strong>
                        {formatMetricNum(latestOutcome.actual, latestOutcome.metric, unitSystem)}
                      </strong>
                    </div>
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

        {/* SEO Content */}
        <ToolSeoContent
          includeBreadcrumb
          toolSlug="country-population-game"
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
