'use client';

import React, { useState, useMemo, useCallback } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import { NextStepTools } from '@/features/tools/sections/NextStepTools';
import { siteConfig } from '@/config';
import {
  GRADE_TABLES,
  calculateGpaSummary,
  solveTargetGpa,
  convertGradeScale,
  buildGpaCsv,
  getMaxScale,
  type ScalePreset,
  type CourseLevel,
  type ConvertSource,
  type SemesterBlock,
} from './gpaEngine';
import {
  Plus,
  Trash2,
  Copy,
  Check,
  Download,
  RotateCcw,
  Calculator,
  Target,
  ArrowLeftRight,
  ShieldCheck,
  ArrowRight,
  Info,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';

type ActiveTab = 'calculator' | 'target' | 'converter';

const TAB_IDS: ActiveTab[] = ['calculator', 'target', 'converter'];

function makeInitialSemesters(): SemesterBlock[] {
  return [
    {
      id: 'sem-1',
      name: 'Semester 1',
      courses: [
        { id: 'c-1', name: 'Mathematics', grade: 'A', credits: '4', level: 'regular' },
        { id: 'c-2', name: 'English Composition', grade: 'A-', credits: '3', level: 'regular' },
        { id: 'c-3', name: 'Computer Science', grade: 'B+', credits: '4', level: 'honors' },
        { id: 'c-4', name: 'World History', grade: 'B+', credits: '3', level: 'regular' },
      ],
    },
  ];
}

async function safeCopy(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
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

export default function GpaCalculatorPage() {
  const t = useTranslations('ToolUI.gpaCalculator');
  const locale = useLocale();

  const [activeTab, setActiveTab] = useState<ActiveTab>('calculator');
  const [preset, setPreset] = useState<ScalePreset>('standard4');
  const [weighted, setWeighted] = useState(false);
  const [useCredits, setUseCredits] = useState(true);

  const [semesters, setSemesters] = useState<SemesterBlock[]>(makeInitialSemesters);
  const [priorGpa, setPriorGpa] = useState('');
  const [priorCredits, setPriorCredits] = useState('');
  const [copiedSummary, setCopiedSummary] = useState(false);

  // Target / What-If state
  const [tgtCurrentGpa, setTgtCurrentGpa] = useState('3.20');
  const [tgtCompletedCredits, setTgtCompletedCredits] = useState('45');
  const [tgtGoalGpa, setTgtGoalGpa] = useState('3.50');
  const [tgtPlannedCredits, setTgtPlannedCredits] = useState('30');

  // Converter state
  const [convSource, setConvSource] = useState<ConvertSource>('percent100');
  const [convValue, setConvValue] = useState('88');

  const idCounterRef = React.useRef(10);
  const nextId = (prefix: string) => {
    idCounterRef.current += 1;
    return `${prefix}-${idCounterRef.current}`;
  };

  const gradeTable = GRADE_TABLES[preset];
  const maxScale = getMaxScale(preset, weighted);

  const summary = useMemo(
    () => calculateGpaSummary(semesters, preset, weighted, useCredits, priorGpa, priorCredits),
    [semesters, preset, weighted, useCredits, priorGpa, priorCredits]
  );

  const targetResult = useMemo(
    () =>
      solveTargetGpa(tgtCurrentGpa, tgtCompletedCredits, tgtGoalGpa, tgtPlannedCredits, maxScale),
    [tgtCurrentGpa, tgtCompletedCredits, tgtGoalGpa, tgtPlannedCredits, maxScale]
  );

  const convResult = useMemo(
    () => convertGradeScale(convSource, convValue),
    [convSource, convValue]
  );

  const standingKey = useMemo(() => {
    const g = summary.cumulativeUnweightedGpa;
    if (summary.cumulativeCredits <= 0) return null;
    if (g >= 3.9) return 'standing_summa';
    if (g >= 3.7) return 'standing_magna';
    if (g >= 3.5) return 'standing_cumlaude';
    if (g >= 2.0) return 'standing_good';
    return 'standing_review';
  }, [summary]);

  const updateCourse = useCallback(
    (semId: string, courseId: string, patch: Partial<SemesterBlock['courses'][number]>) => {
      setSemesters((prev) =>
        prev.map((sem) =>
          sem.id !== semId
            ? sem
            : {
                ...sem,
                courses: sem.courses.map((c) => (c.id === courseId ? { ...c, ...patch } : c)),
              }
        )
      );
    },
    []
  );

  const addCourse = useCallback((semId: string) => {
    const cid = nextId('c');
    setSemesters((prev) =>
      prev.map((sem) =>
        sem.id !== semId
          ? sem
          : {
              ...sem,
              courses: [
                ...sem.courses,
                { id: cid, name: '', grade: 'A', credits: '3', level: 'regular' },
              ],
            }
      )
    );
  }, []);

  const removeCourse = useCallback((semId: string, courseId: string) => {
    setSemesters((prev) =>
      prev.map((sem) =>
        sem.id !== semId ? sem : { ...sem, courses: sem.courses.filter((c) => c.id !== courseId) }
      )
    );
  }, []);

  const addSemester = useCallback(() => {
    const sid = nextId('sem');
    const c1 = nextId('c');
    const c2 = nextId('c');
    setSemesters((prev) => [
      ...prev,
      {
        id: sid,
        name: `${t('semesterWord')} ${prev.length + 1}`,
        courses: [
          { id: c1, name: '', grade: 'A', credits: '3', level: 'regular' },
          { id: c2, name: '', grade: 'B+', credits: '3', level: 'regular' },
        ],
      },
    ]);
  }, [t]);

  const removeSemester = useCallback((semId: string) => {
    setSemesters((prev) => (prev.length <= 1 ? prev : prev.filter((s) => s.id !== semId)));
  }, []);

  const renameSemester = useCallback((semId: string, name: string) => {
    setSemesters((prev) => prev.map((s) => (s.id === semId ? { ...s, name } : s)));
  }, []);

  const handleReset = useCallback(() => {
    setSemesters(makeInitialSemesters());
    setPriorGpa('');
    setPriorCredits('');
    setPreset('standard4');
    setWeighted(false);
    setUseCredits(true);
  }, []);

  const handleLoadExample = useCallback(() => {
    setPreset('standard4');
    setWeighted(true);
    setUseCredits(true);
    setPriorGpa('3.55');
    setPriorCredits('45');
    setSemesters([
      {
        id: 'sem-example-1',
        name: 'Fall 2026',
        courses: [
          {
            id: 'ex-1',
            name: 'Calculus II',
            credits: '4',
            grade: 'A-',
            level: 'honors',
          },
          {
            id: 'ex-2',
            name: 'Data Structures',
            credits: '3',
            grade: 'A',
            level: 'ap',
          },
          {
            id: 'ex-3',
            name: 'World History',
            credits: '3',
            grade: 'B+',
            level: 'regular',
          },
          {
            id: 'ex-4',
            name: 'Physics Lab',
            credits: '2',
            grade: 'A',
            level: 'regular',
          },
        ],
      },
    ]);
  }, []);

  const handleCopySummary = useCallback(async () => {
    const lines = [
      `${t('title')}`,
      `${t('cardUnweighted')}: ${summary.cumulativeUnweightedGpa.toFixed(2)}`,
      ...(weighted ? [`${t('cardWeighted')}: ${summary.cumulativeWeightedGpa.toFixed(2)}`] : []),
      `${t('cardCredits')}: ${summary.cumulativeCredits.toFixed(1)}`,
      `${t('cardCourses')}: ${summary.termGradedCourses}`,
    ];
    const ok = await safeCopy(lines.join('\n'));
    if (!ok) return;
    setCopiedSummary(true);
    window.setTimeout(() => setCopiedSummary(false), 1800);
  }, [summary, weighted, t]);

  const handleExportCsv = useCallback(() => {
    const csv = buildGpaCsv(semesters, summary, preset, weighted, useCredits);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'gpa-summary.csv';
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }, [semesters, summary, preset, weighted, useCredits]);

  const handleTabKeyDown = useCallback((e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const nextIdx =
      e.key === 'ArrowRight'
        ? (idx + 1) % TAB_IDS.length
        : (idx - 1 + TAB_IDS.length) % TAB_IDS.length;
    const nextTab = TAB_IDS[nextIdx];
    setActiveTab(nextTab);
    document.getElementById(`gpa-tab-${nextTab}`)?.focus();
  }, []);

  const baseOrigin = siteConfig.url.replace(/\/$/, '');
  const localePrefix = locale === 'en' ? '' : `/${locale}`;
  const breadcrumbJsonLd = useMemo(
    () => ({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: siteConfig.name,
          item: `${baseOrigin}${localePrefix || '/'}`,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: t('breadcrumbTools'),
          item: `${baseOrigin}${localePrefix}/tools`,
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: t('title'),
          item: `${baseOrigin}${localePrefix}/tools/gpa-calculator`,
        },
      ],
    }),
    [baseOrigin, localePrefix, t]
  );

  const faqs = useMemo(
    () => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => ({ q: t(`faq${i}Q`), a: t(`faq${i}A`) })),
    [t]
  );

  return (
    <GlobalContainer maxWidth="2xl">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      <div style={{ paddingTop: 'var(--space-8)', paddingBottom: 'var(--space-16)' }}>
        {/* HERO */}
        <header
          style={{
            textAlign: 'center',
            marginBottom: 'var(--space-6)',
            maxWidth: '48rem',
            marginLeft: 'auto',
            marginRight: 'auto',
          }}
        >
          <h1
            style={{
              margin: 0,
              fontSize: 'var(--font-size-3xl)',
              fontWeight: 'var(--font-weight-bold)',
              lineHeight: 'var(--line-height-tight)',
              letterSpacing: 'var(--letter-spacing-tight)',
              color: 'var(--text-main)',
            }}
          >
            {t('title')}
          </h1>
          <p
            style={{
              marginTop: 'var(--space-3)',
              marginBottom: 0,
              fontSize: 'var(--font-size-lg)',
              lineHeight: 'var(--line-height-relaxed)',
              color: 'var(--text-muted)',
            }}
          >
            {t('subtitle')}
          </p>
        </header>

        {/* Privacy badge */}
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '20px' }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '5px 12px',
              borderRadius: '999px',
              fontSize: '0.78rem',
              fontWeight: 600,
              backgroundColor: 'rgba(16, 185, 129, 0.12)',
              border: '1px solid rgba(16, 185, 129, 0.35)',
              color: '#10b981',
            }}
          >
            <ShieldCheck size={14} />
            {t('privacyBadge')}
          </span>
        </div>

        {/* Mode Tabs */}
        <div
          role="tablist"
          aria-label={t('tabsAriaLabel')}
          style={{
            display: 'flex',
            gap: '8px',
            flexWrap: 'wrap',
            marginBottom: '16px',
          }}
        >
          {(
            [
              { id: 'calculator', icon: Calculator, label: t('tabCalculator') },
              { id: 'target', icon: Target, label: t('tabTarget') },
              { id: 'converter', icon: ArrowLeftRight, label: t('tabConverter') },
            ] as const
          ).map((tab, idx) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`gpa-tab-${tab.id}`}
                role="tab"
                type="button"
                aria-selected={selected}
                tabIndex={selected ? 0 : -1}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                onClick={() => setActiveTab(tab.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                  padding: '9px 16px',
                  borderRadius: '999px',
                  fontSize: '0.86rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  backgroundColor: selected ? '#2563eb' : 'var(--bg-card)',
                  color: selected ? '#ffffff' : 'var(--text-main)',
                  border: selected ? '1px solid #2563eb' : '1px solid var(--border-color)',
                }}
              >
                <Icon size={15} />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: GPA CALCULATOR */}
        {activeTab === 'calculator' && (
          <div style={{ display: 'grid', gap: '16px' }}>
            {/* Scale & Mode Controls */}
            <div
              style={{
                padding: '16px 18px',
                borderRadius: '16px',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                display: 'flex',
                flexWrap: 'wrap',
                gap: '14px',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center' }}>
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    fontSize: '0.84rem',
                    fontWeight: 600,
                  }}
                >
                  <span>{t('scaleLabel')}</span>
                  <select
                    value={preset}
                    onChange={(e) => setPreset(e.target.value as ScalePreset)}
                    style={{
                      padding: '7px 10px',
                      borderRadius: '9px',
                      border: '1px solid var(--border-color)',
                      backgroundColor: 'var(--bg-page)',
                      color: 'var(--text-main)',
                      fontSize: '0.84rem',
                    }}
                  >
                    <option value="standard4">{t('scale_standard4')}</option>
                    <option value="noAPlus">{t('scale_noAPlus')}</option>
                    <option value="noPlusMinus">{t('scale_noPlusMinus')}</option>
                    <option value="canada43">{t('scale_canada43')}</option>
                  </select>
                </label>

                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '7px',
                    fontSize: '0.84rem',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={weighted}
                    onChange={(e) => setWeighted(e.target.checked)}
                    style={{ accentColor: '#2563eb' }}
                  />
                  <span>{t('weightedToggle')}</span>
                </label>

                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '7px',
                    fontSize: '0.84rem',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={useCredits}
                    onChange={(e) => setUseCredits(e.target.checked)}
                    style={{ accentColor: '#2563eb' }}
                  />
                  <span>{t('useCreditsToggle')}</span>
                </label>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => void handleCopySummary()}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '8px 13px',
                    borderRadius: '9px',
                    backgroundColor: copiedSummary ? '#059669' : '#2563eb',
                    color: '#ffffff',
                    border: 'none',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {copiedSummary ? <Check size={14} /> : <Copy size={14} />}
                  {copiedSummary ? t('copied') : t('copySummaryBtn')}
                </button>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '8px 13px',
                    borderRadius: '9px',
                    backgroundColor: 'var(--bg-page)',
                    color: 'var(--text-main)',
                    border: '1px solid var(--border-color)',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <Download size={14} />
                  CSV
                </button>
                <button
                  type="button"
                  onClick={handleLoadExample}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '8px 12px',
                    borderRadius: '9px',
                    backgroundColor: 'rgba(16, 185, 129, 0.12)',
                    color: '#10b981',
                    border: '1px solid rgba(16, 185, 129, 0.35)',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <Sparkles size={14} />
                  {t('loadExampleBtn')}
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '8px 12px',
                    borderRadius: '9px',
                    backgroundColor: 'var(--bg-page)',
                    color: 'var(--text-muted)',
                    border: '1px solid var(--border-color)',
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                  }}
                >
                  <RotateCcw size={14} />
                  {t('resetBtn')}
                </button>
              </div>
            </div>

            {/* Live KPI Summary Cards */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                gap: '12px',
              }}
            >
              <div
                style={{
                  padding: '16px',
                  borderRadius: '14px',
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid rgba(37, 99, 235, 0.45)',
                }}
              >
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                  {summary.hasPrior ? t('cardCumulativeUnweighted') : t('cardUnweighted')}
                </div>
                <div
                  style={{ fontSize: '2rem', fontWeight: 800, color: '#2563eb', marginTop: '4px' }}
                >
                  {summary.cumulativeUnweightedGpa.toFixed(2)}
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  / {(preset === 'canada43' ? 4.3 : 4.0).toFixed(1)}
                </div>
              </div>

              {weighted && (
                <div
                  style={{
                    padding: '16px',
                    borderRadius: '14px',
                    backgroundColor: 'var(--bg-card)',
                    border: '1px solid rgba(16, 185, 129, 0.45)',
                  }}
                >
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                    {t('cardWeighted')}
                  </div>
                  <div
                    style={{
                      fontSize: '2rem',
                      fontWeight: 800,
                      color: '#10b981',
                      marginTop: '4px',
                    }}
                  >
                    {summary.cumulativeWeightedGpa.toFixed(2)}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    / {maxScale.toFixed(1)}
                  </div>
                </div>
              )}

              <div
                style={{
                  padding: '16px',
                  borderRadius: '14px',
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                }}
              >
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                  {useCredits ? t('cardCredits') : t('cardCourses')}
                </div>
                <div
                  style={{
                    fontSize: '2rem',
                    fontWeight: 800,
                    color: 'var(--text-main)',
                    marginTop: '4px',
                  }}
                >
                  {useCredits ? summary.cumulativeCredits.toFixed(1) : summary.termGradedCourses}
                </div>
                {standingKey && (
                  <div style={{ fontSize: '0.74rem', color: '#10b981', fontWeight: 600 }}>
                    {t(standingKey)}
                  </div>
                )}
              </div>
            </div>

            {/* Optional Prior / Cumulative GPA Row */}
            <div
              style={{
                padding: '14px 18px',
                borderRadius: '14px',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                display: 'flex',
                flexWrap: 'wrap',
                gap: '12px',
                alignItems: 'center',
              }}
            >
              <strong style={{ fontSize: '0.86rem', color: 'var(--text-main)' }}>
                {t('priorGpaTitle')}:
              </strong>
              <input
                type="number"
                step="0.01"
                min="0"
                max={maxScale}
                value={priorGpa}
                onChange={(e) => setPriorGpa(e.target.value)}
                placeholder={t('priorGpaPlaceholder')}
                aria-label={t('priorGpaPlaceholder')}
                style={{
                  width: '150px',
                  padding: '7px 10px',
                  borderRadius: '9px',
                  border: '1px solid var(--border-color)',
                  backgroundColor: 'var(--bg-page)',
                  color: 'var(--text-main)',
                  fontSize: '0.85rem',
                }}
              />
              <input
                type="number"
                step="0.5"
                min="0"
                value={priorCredits}
                onChange={(e) => setPriorCredits(e.target.value)}
                placeholder={t('priorCreditsPlaceholder')}
                aria-label={t('priorCreditsPlaceholder')}
                style={{
                  width: '150px',
                  padding: '7px 10px',
                  borderRadius: '9px',
                  border: '1px solid var(--border-color)',
                  backgroundColor: 'var(--bg-page)',
                  color: 'var(--text-main)',
                  fontSize: '0.85rem',
                }}
              />
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                {t('priorGpaHint')}
              </span>
            </div>

            {/* Semesters List */}
            {semesters.map((sem, sIdx) => {
              const semStats = summary.semesters[sIdx];
              return (
                <section
                  key={sem.id}
                  style={{
                    padding: '18px',
                    borderRadius: '16px',
                    backgroundColor: 'var(--bg-card)',
                    border: '1px solid var(--border-color)',
                    display: 'grid',
                    gap: '12px',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '10px',
                    }}
                  >
                    <input
                      type="text"
                      value={sem.name}
                      onChange={(e) => renameSemester(sem.id, e.target.value)}
                      aria-label={t('semesterWord')}
                      style={{
                        padding: '6px 10px',
                        borderRadius: '8px',
                        border: '1px solid var(--border-color)',
                        backgroundColor: 'var(--bg-page)',
                        color: 'var(--text-main)',
                        fontWeight: 700,
                        fontSize: '0.96rem',
                      }}
                    />
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        flexWrap: 'wrap',
                      }}
                    >
                      <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#2563eb' }}>
                        {t('termGpaLabel')}:{' '}
                        {weighted
                          ? `${semStats.weightedGpa.toFixed(2)} (${semStats.unweightedGpa.toFixed(2)} UW)`
                          : semStats.unweightedGpa.toFixed(2)}
                      </span>
                      {semesters.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeSemester(sem.id)}
                          aria-label={t('removeSemesterBtn')}
                          style={{
                            padding: '6px 9px',
                            borderRadius: '8px',
                            backgroundColor: 'rgba(239, 68, 68, 0.12)',
                            border: '1px solid rgba(239, 68, 68, 0.3)',
                            color: '#ef4444',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Course Rows */}
                  <div style={{ display: 'grid', gap: '8px' }}>
                    {sem.courses.map((course) => (
                      <div
                        key={course.id}
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
                          gap: '8px',
                          alignItems: 'center',
                          padding: '10px',
                          borderRadius: '10px',
                          backgroundColor: 'var(--bg-page)',
                          border: '1px solid var(--border-color)',
                        }}
                      >
                        <input
                          type="text"
                          value={course.name}
                          onChange={(e) =>
                            updateCourse(sem.id, course.id, { name: e.target.value })
                          }
                          placeholder={t('courseNamePlaceholder')}
                          aria-label={t('courseNamePlaceholder')}
                          style={{
                            padding: '7px 10px',
                            borderRadius: '8px',
                            border: '1px solid var(--border-color)',
                            backgroundColor: 'var(--bg-card)',
                            color: 'var(--text-main)',
                            fontSize: '0.86rem',
                          }}
                        />

                        <select
                          value={course.grade}
                          onChange={(e) =>
                            updateCourse(sem.id, course.id, { grade: e.target.value })
                          }
                          aria-label={t('gradeLabel')}
                          style={{
                            padding: '7px 10px',
                            borderRadius: '8px',
                            border: '1px solid var(--border-color)',
                            backgroundColor: 'var(--bg-card)',
                            color: 'var(--text-main)',
                            fontSize: '0.86rem',
                            fontWeight: 600,
                          }}
                        >
                          {gradeTable.map((g) => (
                            <option key={g.label} value={g.label}>
                              {g.label} (
                              {g.points === null ? t('excludedLabel') : g.points.toFixed(1)})
                            </option>
                          ))}
                        </select>

                        {useCredits && (
                          <input
                            type="number"
                            step="0.5"
                            min="0"
                            value={course.credits}
                            onChange={(e) =>
                              updateCourse(sem.id, course.id, { credits: e.target.value })
                            }
                            placeholder={t('creditsPlaceholder')}
                            aria-label={t('creditsPlaceholder')}
                            style={{
                              padding: '7px 10px',
                              borderRadius: '8px',
                              border: '1px solid var(--border-color)',
                              backgroundColor: 'var(--bg-card)',
                              color: 'var(--text-main)',
                              fontSize: '0.86rem',
                            }}
                          />
                        )}

                        {weighted && (
                          <select
                            value={course.level}
                            onChange={(e) =>
                              updateCourse(sem.id, course.id, {
                                level: e.target.value as CourseLevel,
                              })
                            }
                            aria-label={t('levelLabel')}
                            style={{
                              padding: '7px 10px',
                              borderRadius: '8px',
                              border: '1px solid var(--border-color)',
                              backgroundColor: 'var(--bg-card)',
                              color: 'var(--text-main)',
                              fontSize: '0.84rem',
                            }}
                          >
                            <option value="regular">{t('level_regular')}</option>
                            <option value="honors">{t('level_honors')}</option>
                            <option value="ap">{t('level_ap')}</option>
                          </select>
                        )}

                        <button
                          type="button"
                          onClick={() => removeCourse(sem.id, course.id)}
                          aria-label={t('removeCourseBtn')}
                          style={{
                            justifySelf: 'end',
                            padding: '7px 10px',
                            borderRadius: '8px',
                            backgroundColor: 'transparent',
                            border: '1px solid var(--border-color)',
                            color: 'var(--text-muted)',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div>
                    <button
                      type="button"
                      onClick={() => addCourse(sem.id)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '8px 14px',
                        borderRadius: '9px',
                        backgroundColor: 'var(--bg-page)',
                        border: '1px solid var(--border-color)',
                        color: 'var(--text-main)',
                        fontWeight: 600,
                        fontSize: '0.83rem',
                        cursor: 'pointer',
                      }}
                    >
                      <Plus size={14} />
                      {t('addCourseBtn')}
                    </button>
                  </div>
                </section>
              );
            })}

            <div>
              <button
                type="button"
                onClick={addSemester}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '9px 16px',
                  borderRadius: '10px',
                  backgroundColor: '#2563eb',
                  color: '#ffffff',
                  border: 'none',
                  fontWeight: 700,
                  fontSize: '0.86rem',
                  cursor: 'pointer',
                }}
              >
                <Plus size={15} />
                {t('addSemesterBtn')}
              </button>
            </div>
          </div>
        )}

        {/* TAB 2: WHAT-IF / TARGET GPA SOLVER */}
        {activeTab === 'target' && (
          <section
            style={{
              padding: '20px',
              borderRadius: '16px',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              display: 'grid',
              gap: '16px',
            }}
          >
            <div>
              <h2
                style={{
                  margin: 0,
                  fontSize: '1.25rem',
                  fontWeight: 700,
                  color: 'var(--text-main)',
                }}
              >
                {t('targetTitle')}
              </h2>
              <p style={{ margin: '6px 0 0 0', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                {t('targetDesc')}
              </p>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                gap: '12px',
              }}
            >
              {(
                [
                  {
                    label: t('tgtCurrentGpa'),
                    val: tgtCurrentGpa,
                    set: setTgtCurrentGpa,
                    max: maxScale,
                    step: '0.01',
                  },
                  {
                    label: t('tgtCompletedCredits'),
                    val: tgtCompletedCredits,
                    set: setTgtCompletedCredits,
                    max: 500,
                    step: '0.5',
                  },
                  {
                    label: t('tgtGoalGpa'),
                    val: tgtGoalGpa,
                    set: setTgtGoalGpa,
                    max: maxScale,
                    step: '0.01',
                  },
                  {
                    label: t('tgtPlannedCredits'),
                    val: tgtPlannedCredits,
                    set: setTgtPlannedCredits,
                    max: 300,
                    step: '0.5',
                  },
                ] as const
              ).map((f) => (
                <label
                  key={f.label}
                  style={{ display: 'grid', gap: '5px', fontSize: '0.8rem', fontWeight: 700 }}
                >
                  <span style={{ color: 'var(--text-muted)' }}>{f.label}</span>
                  <input
                    type="number"
                    min="0"
                    max={f.max}
                    step={f.step}
                    value={f.val}
                    onChange={(e) => f.set(e.target.value)}
                    style={{
                      padding: '9px 11px',
                      borderRadius: '10px',
                      border: '1px solid var(--border-color)',
                      backgroundColor: 'var(--bg-page)',
                      color: 'var(--text-main)',
                      fontSize: '0.95rem',
                    }}
                  />
                </label>
              ))}
            </div>

            <div
              style={{
                padding: '16px',
                borderRadius: '12px',
                backgroundColor:
                  targetResult.status === 'impossible'
                    ? 'rgba(239, 68, 68, 0.1)'
                    : targetResult.status === 'already_achieved'
                      ? 'rgba(16, 185, 129, 0.1)'
                      : 'rgba(37, 99, 235, 0.1)',
                border:
                  targetResult.status === 'impossible'
                    ? '1px solid rgba(239, 68, 68, 0.35)'
                    : targetResult.status === 'already_achieved'
                      ? '1px solid rgba(16, 185, 129, 0.35)'
                      : '1px solid rgba(37, 99, 235, 0.35)',
                display: 'flex',
                gap: '10px',
                alignItems: 'flex-start',
              }}
            >
              {targetResult.status === 'impossible' ? (
                <AlertTriangle
                  size={20}
                  style={{ color: '#ef4444', flexShrink: 0, marginTop: '2px' }}
                />
              ) : (
                <CheckCircle2
                  size={20}
                  style={{ color: '#10b981', flexShrink: 0, marginTop: '2px' }}
                />
              )}
              <div style={{ fontSize: '0.9rem', color: 'var(--text-main)', lineHeight: 1.55 }}>
                {targetResult.status === 'achievable' && (
                  <>
                    <strong>
                      {t('tgtResultLabel')}: {targetResult.requiredGpa.toFixed(2)}
                    </strong>{' '}
                    — {t('tgtAchievableNote', { max: maxScale.toFixed(1) })}
                  </>
                )}
                {targetResult.status === 'already_achieved' && (
                  <span>{t('tgtAlreadyAchieved')}</span>
                )}
                {targetResult.status === 'impossible' && (
                  <span>
                    {t('tgtImpossibleNote', {
                      req: targetResult.requiredGpa.toFixed(2),
                      max: maxScale.toFixed(1),
                      best: targetResult.maxPossibleGpa.toFixed(2),
                    })}
                  </span>
                )}
                {targetResult.status === 'invalid' && <span>{t('tgtInvalidNote')}</span>}
              </div>
            </div>
          </section>
        )}

        {/* TAB 3: INTERNATIONAL GPA CONVERTER */}
        {activeTab === 'converter' && (
          <section
            style={{
              padding: '20px',
              borderRadius: '16px',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              display: 'grid',
              gap: '16px',
            }}
          >
            <div>
              <h2
                style={{
                  margin: 0,
                  fontSize: '1.25rem',
                  fontWeight: 700,
                  color: 'var(--text-main)',
                }}
              >
                {t('convTitle')}
              </h2>
              <p style={{ margin: '6px 0 0 0', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                {t('convDesc')}
              </p>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                gap: '12px',
              }}
            >
              <label style={{ display: 'grid', gap: '5px', fontSize: '0.8rem', fontWeight: 700 }}>
                <span style={{ color: 'var(--text-muted)' }}>{t('convSourceLabel')}</span>
                <select
                  value={convSource}
                  onChange={(e) => setConvSource(e.target.value as ConvertSource)}
                  style={{
                    padding: '9px 11px',
                    borderRadius: '10px',
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-page)',
                    color: 'var(--text-main)',
                    fontSize: '0.9rem',
                  }}
                >
                  <option value="percent100">{t('conv_percent100')}</option>
                  <option value="scale5">{t('conv_scale5')}</option>
                  <option value="scale20">{t('conv_scale20')}</option>
                  <option value="scale10">{t('conv_scale10')}</option>
                  <option value="gpa4">{t('conv_gpa4')}</option>
                </select>
              </label>

              <label style={{ display: 'grid', gap: '5px', fontSize: '0.8rem', fontWeight: 700 }}>
                <span style={{ color: 'var(--text-muted)' }}>{t('convValueLabel')}</span>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={convValue}
                  onChange={(e) => setConvValue(e.target.value)}
                  style={{
                    padding: '9px 11px',
                    borderRadius: '10px',
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-page)',
                    color: 'var(--text-main)',
                    fontSize: '0.95rem',
                  }}
                />
              </label>
            </div>

            {convResult.valid ? (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                  gap: '10px',
                }}
              >
                {[
                  { label: '4.0 GPA', value: convResult.gpa4.toFixed(2) },
                  { label: t('convLetterLabel'), value: convResult.letter },
                  { label: '5.0 Scale', value: convResult.scale5.toFixed(2) },
                  { label: '20-Point (EU)', value: convResult.scale20.toFixed(1) },
                  { label: '10-Point CGPA', value: convResult.scale10.toFixed(2) },
                  { label: t('convUkLabel'), value: t(convResult.ukClassKey) },
                ].map((card) => (
                  <div
                    key={card.label}
                    style={{
                      padding: '12px',
                      borderRadius: '10px',
                      backgroundColor: 'var(--bg-page)',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    <div
                      style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 600 }}
                    >
                      {card.label}
                    </div>
                    <div
                      style={{
                        fontSize: '1.35rem',
                        fontWeight: 800,
                        color: 'var(--text-main)',
                        marginTop: '3px',
                      }}
                    >
                      {card.value}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ fontSize: '0.86rem', color: '#ef4444' }}>{t('convInvalidNote')}</div>
            )}

            <div
              role="note"
              style={{
                display: 'flex',
                gap: '8px',
                alignItems: 'flex-start',
                padding: '10px 12px',
                borderRadius: '10px',
                backgroundColor: 'rgba(245, 158, 11, 0.1)',
                border: '1px solid rgba(245, 158, 11, 0.3)',
                fontSize: '0.81rem',
                color: 'var(--text-main)',
              }}
            >
              <Info size={15} style={{ color: '#f59e0b', flexShrink: 0, marginTop: '2px' }} />
              <span>{t('convDisclaimer')}</span>
            </div>
          </section>
        )}

        {/* GPA SCALE REFERENCE TABLE */}
        <section
          aria-labelledby="gpa-scale-table-heading"
          style={{
            marginTop: '24px',
            padding: '20px',
            borderRadius: '16px',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
          }}
        >
          <h2
            id="gpa-scale-table-heading"
            style={{
              margin: '0 0 12px 0',
              fontSize: '1.2rem',
              fontWeight: 700,
              color: 'var(--text-main)',
            }}
          >
            {t('scaleTableTitle')}
          </h2>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left' }}>
                  <th style={{ padding: '8px 10px', color: 'var(--text-muted)' }}>
                    {t('gradeLabel')}
                  </th>
                  <th style={{ padding: '8px 10px', color: 'var(--text-muted)' }}>
                    {t('pointsCol')}
                  </th>
                  <th style={{ padding: '8px 10px', color: 'var(--text-muted)' }}>
                    {t('percentCol')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {gradeTable
                  .filter((g) => g.points !== null)
                  .map((g) => (
                    <tr key={g.label} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td
                        style={{ padding: '7px 10px', fontWeight: 700, color: 'var(--text-main)' }}
                      >
                        {g.label}
                      </td>
                      <td style={{ padding: '7px 10px', color: 'var(--text-main)' }}>
                        {g.points?.toFixed(1)}
                      </td>
                      <td style={{ padding: '7px 10px', color: 'var(--text-muted)' }}>
                        {g.minPercent !== undefined ? `${g.minPercent}%+` : '—'}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Cross-links */}
        <div
          style={{
            marginTop: '20px',
            padding: '16px',
            borderRadius: '16px',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
          }}
        >
          <div
            style={{
              fontWeight: 700,
              fontSize: '0.9rem',
              marginBottom: '10px',
              color: 'var(--text-main)',
            }}
          >
            {t('relatedToolsTitle')}
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
              gap: '10px',
            }}
          >
            {(
              [
                { href: '/tools/grade-calculator', label: t('linkGradeCalc') },
                { href: '/tools/percentage-calculator', label: t('linkPercentCalc') },
                { href: '/tools/age-calculator', label: t('linkAgeCalc') },
                { href: '/tools/word-counter', label: t('linkWordCounter') },
              ] as const
            ).map((lnk) => (
              <Link
                prefetch={false}
                key={lnk.href}
                href={lnk.href}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 12px',
                  borderRadius: '12px',
                  backgroundColor: 'var(--bg-page)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-main)',
                  textDecoration: 'none',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                }}
              >
                <span>{lnk.label}</span>
                <ArrowRight size={15} color="#2563eb" />
              </Link>
            ))}
          </div>
        </div>

        {/* SEO Content + 10 FAQs + WebApplication / FAQPage JSON-LD */}
        <NextStepTools currentSlug="gpa-calculator" />
        <ToolSeoContent
          toolSlug="gpa-calculator"
          toolName={t('title')}
          description={t('subtitle')}
          customAbout={t('aboutText')}
          customFeatures={[t('feature1'), t('feature2'), t('feature3'), t('feature4')]}
          customSteps={[
            { title: t('step1Title'), body: t('step1Body') },
            { title: t('step2Title'), body: t('step2Body') },
            { title: t('step3Title'), body: t('step3Body') },
          ]}
          customFaqs={faqs}
        />
      </div>
    </GlobalContainer>
  );
}
