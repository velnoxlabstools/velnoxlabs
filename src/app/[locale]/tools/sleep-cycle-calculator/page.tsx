'use client';

import React, { useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import { NextStepTools } from '@/features/tools/sections/NextStepTools';
import {
  AGE_GUIDELINES,
  buildSleepReminderIcs,
  calculateSleepOptions,
  formatDurationHM,
  formatMinutesClock,
  getAgeGuideline,
  parseTimeToMinutes,
  type AgeGroupId,
  type SleepMode,
  type SleepQualityTier,
} from './sleepCycleEngine';
import {
  AlarmClock,
  BedDouble,
  CalendarPlus,
  Check,
  Copy,
  Info,
  Moon,
  RotateCcw,
  Sparkles,
  Sun,
} from 'lucide-react';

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

function downloadTextFile(content: string, filename: string, mime: string) {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const blob = new Blob([content], { type: mime });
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
  borderRadius: '14px',
  backgroundColor: 'var(--bg-card)',
  border: '1px solid var(--border-color)',
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '9px 11px',
  borderRadius: '9px',
  border: '1px solid var(--border-color)',
  backgroundColor: 'var(--bg-page)',
  color: 'var(--text-main)',
  fontSize: '0.9rem',
  outline: 'none',
  boxSizing: 'border-box',
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: '0.75rem',
  fontWeight: 600,
  color: 'var(--text-muted)',
  marginBottom: '4px',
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

export default function SleepCycleCalculatorPage() {
  const t = useTranslations('ToolUI.sleepCycleCalculator');
  const locale = useLocale();

  const [mode, setMode] = useState<SleepMode>('wakeAt');
  const [timeStr, setTimeStr] = useState<string>('07:00');
  const [ageGroup, setAgeGroup] = useState<AgeGroupId>('adult');
  const [cycleMin, setCycleMin] = useState<number>(90);
  const [latencyMin, setLatencyMin] = useState<number>(15);
  const [hour12, setHour12] = useState<boolean>(locale === 'en');
  const [copied, setCopied] = useState<boolean>(false);

  const guideline = useMemo(() => getAgeGuideline(ageGroup), [ageGroup]);
  const anchorMinutes = useMemo(() => parseTimeToMinutes(timeStr), [timeStr]);
  const options = useMemo(
    () => calculateSleepOptions(mode, anchorMinutes, cycleMin, latencyMin, ageGroup),
    [mode, anchorMinutes, cycleMin, latencyMin, ageGroup]
  );

  const tierStyle = (tier: SleepQualityTier) => {
    switch (tier) {
      case 'optimal':
        return {
          bg: 'rgba(16,185,129,0.14)',
          border: '#10b981',
          fg: '#059669',
          label: t('tierOptimal'),
        };
      case 'good':
        return {
          bg: 'rgba(59,130,246,0.12)',
          border: '#3b82f6',
          fg: '#2563eb',
          label: t('tierGood'),
        };
      case 'minimum':
        return {
          bg: 'rgba(245,158,11,0.12)',
          border: '#f59e0b',
          fg: '#b45309',
          label: t('tierMinimum'),
        };
      default:
        return {
          bg: 'rgba(239,68,68,0.10)',
          border: '#ef4444',
          fg: '#dc2626',
          label: t('tierShort'),
        };
    }
  };

  const ageLabel = (id: AgeGroupId) => {
    const m: Record<AgeGroupId, string> = {
      newborn: 'ageNewborn',
      infant: 'ageInfant',
      toddler: 'ageToddler',
      preschool: 'agePreschool',
      school: 'ageSchool',
      teen: 'ageTeen',
      youngAdult: 'ageYoungAdult',
      adult: 'ageAdult',
      olderAdult: 'ageOlderAdult',
    };
    return t(m[id]);
  };

  const handleSleepNow = () => {
    if (typeof window === 'undefined') return;
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    setMode('bedAt');
    setTimeStr(`${hh}:${mm}`);
  };

  const handleLoadExample = () => {
    setMode('wakeAt');
    setTimeStr('06:30');
    setAgeGroup('youngAdult');
    setCycleMin(90);
    setLatencyMin(15);
  };

  const handleReset = () => {
    setMode('wakeAt');
    setTimeStr('07:00');
    setAgeGroup('adult');
    setCycleMin(90);
    setLatencyMin(15);
  };

  const handleCopySchedule = async () => {
    const header =
      mode === 'wakeAt'
        ? `${t('wakeTargetLabel')}: ${formatMinutesClock(anchorMinutes, hour12)}`
        : `${t('bedTargetLabel')}: ${formatMinutesClock(anchorMinutes, hour12)}`;
    const lines = [
      header,
      ...options.map(
        (o) =>
          `• ${formatMinutesClock(o.targetMinutesFromMidnight, hour12)} — ${o.cycles} ${t('cyclesWord')} (${formatDurationHM(o.sleepMinutes)}) [${tierStyle(o.tier).label}]`
      ),
    ];
    const ok = await safeCopy(lines.join('\n'));
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleExportReminder = () => {
    const pick = options.find((o) => o.tier === 'optimal') ?? options[0];
    if (!pick) return;
    const title = mode === 'wakeAt' ? t('reminderBedTitle') : t('reminderWakeTitle');
    const desc = `${pick.cycles} ${t('cyclesWord')} (${formatDurationHM(pick.sleepMinutes)})`;
    const ics = buildSleepReminderIcs(title, desc, pick.hour, pick.minute);
    downloadTextFile(ics, 'sleep-reminder.ics', 'text/calendar;charset=utf-8');
  };

  // Educational SVG sleep cycle illustration (5 cycles × 90m)
  const chartCycles = [
    { label: 'C1', n1: 5, n2: 45, n3: 30, rem: 10 },
    { label: 'C2', n1: 4, n2: 48, n3: 24, rem: 14 },
    { label: 'C3', n1: 4, n2: 52, n3: 14, rem: 20 },
    { label: 'C4', n1: 5, n2: 50, n3: 7, rem: 28 },
    { label: 'C5', n1: 5, n2: 44, n3: 3, rem: 38 },
  ];

  return (
    <GlobalContainer>
      <style>{`
        .slp-wrap { max-width: 1040px; margin: 0 auto; padding: 20px 12px 48px; }
        .slp-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; align-items: start; }
        .slp-opts { display: grid; grid-template-columns: repeat(auto-fill, minmax(185px, 1fr)); gap: 10px; }
        .slp-presets { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
        @media (max-width: 820px) {
          .slp-grid { grid-template-columns: 1fr; }
        }
      `}</style>

      <div className="slp-wrap">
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
              <Moon size={26} color="#10b981" aria-hidden="true" />
              {t('title')}
            </h1>
            <p style={{ margin: 0, fontSize: '0.93rem', color: 'var(--text-muted)' }}>
              {t('subtitle')}
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button type="button" onClick={handleLoadExample} style={btnSecondary}>
              <Sparkles size={14} color="#10b981" aria-hidden="true" />
              {t('loadExample')}
            </button>
            <button type="button" onClick={handleReset} style={btnSecondary}>
              <RotateCcw size={14} aria-hidden="true" />
              {t('reset')}
            </button>
          </div>
        </div>

        {/* Mode Tabs */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '16px' }}>
          <button
            type="button"
            onClick={() => setMode('wakeAt')}
            style={{
              ...btnSecondary,
              backgroundColor: mode === 'wakeAt' ? '#10b981' : 'var(--bg-card)',
              color: mode === 'wakeAt' ? '#fff' : 'var(--text-main)',
              borderColor: mode === 'wakeAt' ? '#10b981' : 'var(--border-color)',
            }}
          >
            <Sun size={15} aria-hidden="true" />
            {t('modeWakeAt')}
          </button>
          <button
            type="button"
            onClick={() => setMode('bedAt')}
            style={{
              ...btnSecondary,
              backgroundColor: mode === 'bedAt' ? '#10b981' : 'var(--bg-card)',
              color: mode === 'bedAt' ? '#fff' : 'var(--text-main)',
              borderColor: mode === 'bedAt' ? '#10b981' : 'var(--border-color)',
            }}
          >
            <BedDouble size={15} aria-hidden="true" />
            {t('modeBedAt')}
          </button>
          <button type="button" onClick={handleSleepNow} style={btnSecondary}>
            <AlarmClock size={15} color="#10b981" aria-hidden="true" />
            {t('sleepNowBtn')}
          </button>
        </div>

        <div className="slp-grid" style={{ marginBottom: '16px' }}>
          {/* Inputs Card */}
          <div style={cardStyle}>
            <label htmlFor="slp-time" style={labelStyle}>
              {mode === 'wakeAt' ? t('wakeTargetLabel') : t('bedTargetLabel')}
            </label>
            <input
              id="slp-time"
              type="time"
              value={timeStr}
              onChange={(e) => setTimeStr(e.target.value)}
              style={{ ...inputStyle, fontSize: '1.15rem', fontWeight: 700 }}
            />
            <div className="slp-presets">
              {(mode === 'wakeAt'
                ? ['06:00', '06:30', '07:00', '08:00']
                : ['22:00', '22:30', '23:00', '23:30']
              ).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setTimeStr(p)}
                  style={{ ...btnSecondary, padding: '4px 9px', fontSize: '0.76rem' }}
                >
                  {formatMinutesClock(parseTimeToMinutes(p), hour12)}
                </button>
              ))}
            </div>

            <div style={{ marginTop: '14px' }}>
              <label htmlFor="slp-age" style={labelStyle}>
                {t('ageGroupLabel')}
              </label>
              <select
                id="slp-age"
                value={ageGroup}
                onChange={(e) => setAgeGroup(e.target.value as AgeGroupId)}
                style={inputStyle}
              >
                {AGE_GUIDELINES.map((g) => (
                  <option key={g.id} value={g.id}>
                    {ageLabel(g.id)} ({g.ageRange}) — {g.minHours}–{g.maxHours}h
                  </option>
                ))}
              </select>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '10px',
                marginTop: '14px',
              }}
            >
              <div>
                <label htmlFor="slp-cycle" style={labelStyle}>
                  {t('cycleLenLabel')} ({cycleMin} min)
                </label>
                <input
                  id="slp-cycle"
                  type="range"
                  min={80}
                  max={110}
                  step={5}
                  value={cycleMin}
                  onChange={(e) => setCycleMin(Number(e.target.value))}
                  style={{ width: '100%', accentColor: '#10b981' }}
                />
              </div>
              <div>
                <label htmlFor="slp-lat" style={labelStyle}>
                  {t('latencyLabel')} ({latencyMin} min)
                </label>
                <input
                  id="slp-lat"
                  type="range"
                  min={0}
                  max={45}
                  step={5}
                  value={latencyMin}
                  onChange={(e) => setLatencyMin(Number(e.target.value))}
                  style={{ width: '100%', accentColor: '#10b981' }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', gap: '6px', marginTop: '12px' }}>
              <button
                type="button"
                onClick={() => setHour12(true)}
                style={{
                  ...btnSecondary,
                  flex: 1,
                  justifyContent: 'center',
                  backgroundColor: hour12 ? '#10b981' : 'var(--bg-page)',
                  color: hour12 ? '#fff' : 'var(--text-main)',
                  borderColor: hour12 ? '#10b981' : 'var(--border-color)',
                }}
              >
                12h
              </button>
              <button
                type="button"
                onClick={() => setHour12(false)}
                style={{
                  ...btnSecondary,
                  flex: 1,
                  justifyContent: 'center',
                  backgroundColor: !hour12 ? '#10b981' : 'var(--bg-page)',
                  color: !hour12 ? '#fff' : 'var(--text-main)',
                  borderColor: !hour12 ? '#10b981' : 'var(--border-color)',
                }}
              >
                24h
              </button>
            </div>
          </div>

          {/* Results Card */}
          <div style={cardStyle}>
            <h2
              style={{
                fontSize: '1rem',
                fontWeight: 700,
                margin: '0 0 6px',
                color: 'var(--text-main)',
              }}
            >
              {mode === 'wakeAt' ? t('resultsBedTitle') : t('resultsWakeTitle')}
            </h2>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '0 0 12px' }}>
              {t('targetRangeNote')}:{' '}
              <strong style={{ color: 'var(--text-main)' }}>
                {guideline.minHours}–{guideline.maxHours}h
              </strong>{' '}
              ({ageLabel(ageGroup)})
            </p>

            <div className="slp-opts">
              {options.map((opt) => {
                const st = tierStyle(opt.tier);
                return (
                  <div
                    key={opt.cycles}
                    style={{
                      padding: '12px',
                      borderRadius: '11px',
                      backgroundColor: st.bg,
                      border: `1px solid ${st.border}`,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: '4px',
                      }}
                    >
                      <span
                        style={{
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          color: st.fg,
                          textTransform: 'uppercase',
                        }}
                      >
                        {st.label}
                      </span>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                        {opt.cycles} {t('cyclesWord')}
                      </span>
                    </div>
                    <div
                      style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-main)' }}
                    >
                      {formatMinutesClock(opt.targetMinutesFromMidnight, hour12)}
                    </div>
                    <div
                      style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '2px' }}
                    >
                      {formatDurationHM(opt.sleepMinutes)} {t('sleepWord')} · +{latencyMin}m
                    </div>
                  </div>
                );
              })}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '14px' }}>
              <button type="button" onClick={handleCopySchedule} style={btnSecondary}>
                {copied ? (
                  <Check size={14} color="#10b981" aria-hidden="true" />
                ) : (
                  <Copy size={14} aria-hidden="true" />
                )}
                {copied ? t('copied') : t('copySchedule')}
              </button>
              <button type="button" onClick={handleExportReminder} style={btnSecondary}>
                <CalendarPlus size={14} color="#10b981" aria-hidden="true" />
                {t('exportReminder')}
              </button>
            </div>

            {/* Mandatory informational /disclaimer link */}
            <p
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '0.74rem',
                color: 'var(--text-muted)',
                margin: '12px 0 0',
                lineHeight: 1.45,
              }}
            >
              <Info size={13} style={{ flexShrink: 0 }} aria-hidden="true" />
              <span>
                {t('disclaimerNote')}{' '}
                <Link
                  href="/disclaimer"
                  prefetch={false}
                  style={{ color: '#059669', fontWeight: 600, textDecoration: 'underline' }}
                >
                  {t('disclaimerLinkText')}
                </Link>
              </span>
            </p>
          </div>
        </div>

        {/* Educational SVG Sleep Stages Architecture */}
        <div style={{ ...cardStyle, marginBottom: '16px' }}>
          <h2
            style={{
              fontSize: '1rem',
              fontWeight: 700,
              margin: '0 0 6px',
              color: 'var(--text-main)',
            }}
          >
            {t('stagesTitle')}
          </h2>
          <p style={{ fontSize: '0.79rem', color: 'var(--text-muted)', margin: '0 0 12px' }}>
            {t('stagesNote')}
          </p>
          <div
            style={{
              display: 'flex',
              gap: '8px',
              flexWrap: 'wrap',
              marginBottom: '10px',
              fontSize: '0.74rem',
            }}
          >
            <span>
              <span
                style={{
                  display: 'inline-block',
                  width: '10px',
                  height: '10px',
                  borderRadius: '2px',
                  background: '#94a3b8',
                  marginRight: '4px',
                }}
              />
              N1 ({t('stageLight')})
            </span>
            <span>
              <span
                style={{
                  display: 'inline-block',
                  width: '10px',
                  height: '10px',
                  borderRadius: '2px',
                  background: '#3b82f6',
                  marginRight: '4px',
                }}
              />
              N2 ({t('stageCore')})
            </span>
            <span>
              <span
                style={{
                  display: 'inline-block',
                  width: '10px',
                  height: '10px',
                  borderRadius: '2px',
                  background: '#1e3a8a',
                  marginRight: '4px',
                }}
              />
              N3 ({t('stageDeep')})
            </span>
            <span>
              <span
                style={{
                  display: 'inline-block',
                  width: '10px',
                  height: '10px',
                  borderRadius: '2px',
                  background: '#10b981',
                  marginRight: '4px',
                }}
              />
              REM
            </span>
          </div>
          <svg
            viewBox="0 0 500 92"
            role="img"
            aria-label={t('stagesTitle')}
            style={{ width: '100%', height: 'auto', display: 'block' }}
          >
            {chartCycles.map((c, idx) => {
              const x0 = idx * 100 + 4;
              const wTotal = 92;
              const sum = c.n1 + c.n2 + c.n3 + c.rem;
              const w1 = (c.n1 / sum) * wTotal;
              const w2 = (c.n2 / sum) * wTotal;
              const w3 = (c.n3 / sum) * wTotal;
              const w4 = (c.rem / sum) * wTotal;
              return (
                <g key={c.label}>
                  <rect x={x0} y={12} width={w1} height={44} rx={3} fill="#94a3b8" />
                  <rect x={x0 + w1} y={12} width={w2} height={44} fill="#3b82f6" />
                  <rect x={x0 + w1 + w2} y={12} width={w3} height={44} fill="#1e3a8a" />
                  <rect x={x0 + w1 + w2 + w3} y={12} width={w4} height={44} rx={3} fill="#10b981" />
                  <text
                    x={x0 + wTotal / 2}
                    y={76}
                    textAnchor="middle"
                    fill="currentColor"
                    fontSize="11"
                    opacity={0.75}
                  >
                    {c.label} (~{idx + 1}×{cycleMin}m)
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <NextStepTools currentSlug="sleep-cycle-calculator" />
        <ToolSeoContent
          toolSlug="sleep-cycle-calculator"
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
