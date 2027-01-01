'use client';

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import {
  GeoRoute,
  getCityName,
  seededRandomGeo,
  generateGeoRoutes,
  calculateGeoScore,
} from './geoData';
import {
  Plane,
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
  Sparkles,
} from 'lucide-react';

type GeoMode = 'daily' | 'unlimited' | 'archive';

interface RouteOutcome {
  route: GeoRoute;
  guessKm: number;
  score: number;
  pctOff: number;
}

interface StoredGeoStats {
  streak: number;
  lastDailyDate: string;
}

const STORAGE_KEY = 'velnoxlabs_geo_distance_stats_v1';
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

export default function GeoDistanceGamePage() {
  const tUI = useTranslations('ToolUI.geoDistanceGame');
  const locale = useLocale();

  const [mode, setMode] = useState<GeoMode>('daily');
  const [unitSystem, setUnitSystem] = useState<'metric' | 'us'>('metric');
  const [archiveDate, setArchiveDate] = useState<string>(() => getPastDates(1)[0]);
  const [showGuide, setShowGuide] = useState<boolean>(true);
  const [copiedShare, setCopiedShare] = useState<boolean>(false);

  const [stats, setStats] = useState<StoredGeoStats>({ streak: 0, lastDailyDate: '' });
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setStats(JSON.parse(raw));
    } catch {
      // Ignore
    }
  }, []);

  const saveStats = useCallback((next: StoredGeoStats) => {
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
  const [guessKm, setGuessKm] = useState<number>(3500);
  const [outcomes, setOutcomes] = useState<RouteOutcome[]>([]);
  const [isLocked, setIsLocked] = useState<boolean>(false);
  const [gameComplete, setGameComplete] = useState<boolean>(false);

  const routes = useMemo(() => {
    if (mode === 'daily') {
      return generateGeoRoutes(DAILY_ROUNDS, seededRandomGeo(`geo-daily-${todayStr}`));
    }
    if (mode === 'archive') {
      return generateGeoRoutes(DAILY_ROUNDS, seededRandomGeo(`geo-daily-${archiveDate}`));
    }
    return generateGeoRoutes(1, seededRandomGeo(`geo-unlim-${unlimitedSeed}`));
  }, [mode, todayStr, archiveDate, unlimitedSeed]);

  const currentRoute = routes[mode === 'unlimited' ? 0 : roundIdx] || routes[0];

  const handleModeSwitch = (nextMode: GeoMode) => {
    setMode(nextMode);
    setRoundIdx(0);
    setOutcomes([]);
    setIsLocked(false);
    setGameComplete(false);
    setGuessKm(3500);
    if (nextMode === 'unlimited') setUnlimitedSeed(Date.now());
  };

  const displayDist = (km: number) => {
    if (unitSystem === 'us') {
      return `${Math.round(km * 0.621371).toLocaleString()} mi`;
    }
    return `${Math.round(km).toLocaleString()} km`;
  };

  const handleLockIn = () => {
    if (isLocked) return;
    const { score, pctOff } = calculateGeoScore(guessKm, currentRoute.actualKm);
    const nextOutcomes = [...outcomes, { route: currentRoute, guessKm, score, pctOff }];
    setOutcomes(nextOutcomes);
    setIsLocked(true);

    if (mode === 'daily' && nextOutcomes.length === DAILY_ROUNDS) {
      if (stats.lastDailyDate !== todayStr) {
        const yesterday = getPastDates(1)[0];
        const nextStreak = stats.lastDailyDate === yesterday ? stats.streak + 1 : 1;
        saveStats({ streak: nextStreak, lastDailyDate: todayStr });
      }
    }
  };

  const handleNext = () => {
    setIsLocked(false);
    setGuessKm(3500);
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
    const text = `VelnoxLabs Geo Distance (${mode === 'daily' ? todayStr : mode})\nScore: ${totalScore}/${maxPossible} ${emojis}\nPlay free at velnoxlabs.com/tools/geo-distance-game`;
    navigator.clipboard.writeText(text);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2000);
  };

  const fromName = getCityName(currentRoute.from, locale);
  const toName = getCityName(currentRoute.to, locale);
  const latestOutcome = isLocked && outcomes.length > 0 ? outcomes[outcomes.length - 1] : null;
  const flightHours = (currentRoute.actualKm / 880).toFixed(1);

  return (
    <GlobalContainer maxWidth="2xl">
      <div style={{ paddingTop: 'var(--space-8)', paddingBottom: 'var(--space-16)' }}>
        <SectionHeading
          title={tUI('title')}
          subtitle={tUI('subtitle')}
          toolSlug="geo-distance-game"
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
                  onClick={() => handleModeSwitch(m.id as GeoMode)}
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
                  {u === 'metric' ? 'km' : 'miles'}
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

        {/* Archive Picker */}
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

        {/* Guide */}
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
              <strong style={{ color: '#3b82f6' }}>✈️ {tUI('quickGuideTitle')}: </strong>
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

        {/* SUMMARY */}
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
                      {o.route.from.flag} {getCityName(o.route.from, locale)} → {o.route.to.flag}{' '}
                      {getCityName(o.route.to, locale)}
                    </strong>
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                      {tUI('actualLabel')}: {displayDist(o.route.actualKm)} •{' '}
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
          /* ACTIVE ROUTE STAGE */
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

            {/* Flight Arc Stage */}
            <div
              style={{
                backgroundColor: '#0b1120',
                borderRadius: '14px',
                border: '1px solid var(--border-color)',
                padding: '24px 18px',
                marginBottom: '18px',
                textAlign: 'center',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  maxWidth: '520px',
                  margin: '0 auto 12px auto',
                }}
              >
                <div style={{ textAlign: 'center', width: '36%' }}>
                  <div style={{ fontSize: '2.4rem' }}>{currentRoute.from.flag}</div>
                  <div style={{ fontSize: '1rem', fontWeight: 800, color: '#60a5fa' }}>
                    {fromName}
                  </div>
                </div>

                <div
                  style={{
                    width: '28%',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                  }}
                >
                  <Plane size={26} style={{ color: '#f59e0b', marginBottom: '4px' }} />
                  <div
                    style={{
                      width: '100%',
                      height: '2px',
                      borderTop: '2px dashed rgba(148,163,184,0.45)',
                    }}
                  />
                  <div
                    style={{
                      fontSize: '0.85rem',
                      fontWeight: 800,
                      color: '#10b981',
                      marginTop: '6px',
                    }}
                  >
                    {isLocked ? displayDist(currentRoute.actualKm) : displayDist(guessKm)}
                  </div>
                </div>

                <div style={{ textAlign: 'center', width: '36%' }}>
                  <div style={{ fontSize: '2.4rem' }}>{currentRoute.to.flag}</div>
                  <div style={{ fontSize: '1rem', fontWeight: 800, color: '#f87171' }}>
                    {toName}
                  </div>
                </div>
              </div>
            </div>

            {/* Controls */}
            {!isLocked ? (
              <div
                style={{
                  backgroundColor: 'var(--bg-page)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '12px',
                  padding: '16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                }}
              >
                <input
                  type="range"
                  min={200}
                  max={20000}
                  step={50}
                  value={guessKm}
                  onChange={(e) => setGuessKm(Number(e.target.value))}
                  style={{ width: '100%', accentColor: '#3b82f6', cursor: 'pointer' }}
                />

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '10px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      {tUI('yourEstimateLabel')}:
                    </span>
                    <input
                      type="number"
                      min={100}
                      max={20050}
                      value={unitSystem === 'us' ? Math.round(guessKm * 0.621371) : guessKm}
                      onChange={(e) => {
                        const v = Number(e.target.value) || 0;
                        setGuessKm(unitSystem === 'us' ? Math.round(v / 0.621371) : v);
                      }}
                      style={{
                        width: '120px',
                        padding: '7px 10px',
                        borderRadius: '8px',
                        border: '1px solid var(--border-color)',
                        backgroundColor: 'var(--bg-card)',
                        color: 'var(--text-main)',
                        fontWeight: 700,
                      }}
                    />
                    <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#3b82f6' }}>
                      {unitSystem === 'us' ? 'mi' : 'km'}
                    </span>
                  </div>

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
                      {tUI('actualLabel')}: <strong>{displayDist(currentRoute.actualKm)}</strong> •{' '}
                      <Sparkles size={12} style={{ display: 'inline', color: '#3b82f6' }} /> ~
                      {flightHours}h {tUI('flightTimeLabel')}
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
          toolSlug="geo-distance-game"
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
