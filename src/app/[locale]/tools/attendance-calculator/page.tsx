'use client';

import React, { useState, useMemo, useCallback, useRef } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import { NextStepTools } from '@/features/tools/sections/NextStepTools';
import { siteConfig } from '@/config';
import {
  TARGET_PRESETS,
  calculateAttendance,
  simulateWhatIf,
  evaluateSubjectRows,
  evaluateMonthlyRows,
  buildAttendanceCsv,
  formatPct,
  type AttendanceRowInput,
} from './attendanceEngine';
import {
  Calculator,
  BookOpen,
  CalendarDays,
  ShieldCheck,
  Plus,
  Trash2,
  Copy,
  Check,
  Download,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ArrowRight,
  Info,
} from 'lucide-react';

type ActiveTab = 'quick' | 'subjects' | 'monthly';
const TAB_IDS: ActiveTab[] = ['quick', 'subjects', 'monthly'];
const REF_TARGETS = [75, 80, 85, 90, 95, 100] as const;

async function safeCopy(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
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

function triggerCsvDownload(csv: string, filename: string) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '9px 11px',
  borderRadius: '10px',
  border: '1px solid var(--border-color)',
  backgroundColor: 'var(--bg-page)',
  color: 'var(--text-main)',
  fontSize: '0.9rem',
  outline: 'none',
  boxSizing: 'border-box',
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: '0.78rem',
  fontWeight: 600,
  color: 'var(--text-muted)',
  marginBottom: '5px',
};

export default function AttendanceCalculatorPage() {
  const t = useTranslations('ToolUI.attendanceCalculator');
  const locale = useLocale();

  const idRef = useRef(50);
  const nextId = useCallback((prefix: string) => {
    idRef.current += 1;
    return `${prefix}-${idRef.current}`;
  }, []);

  const [activeTab, setActiveTab] = useState<ActiveTab>('quick');
  const [target, setTarget] = useState('75');

  // Quick calculator state
  const [attended, setAttended] = useState('28');
  const [total, setTotal] = useState('35');
  const [futureAttend, setFutureAttend] = useState('4');
  const [futureMiss, setFutureMiss] = useState('1');

  // Subject-wise rows
  const [subjects, setSubjects] = useState<AttendanceRowInput[]>(() => [
    { id: 'sub-1', name: t('sampleSub1'), attended: '28', total: '34' },
    { id: 'sub-2', name: t('sampleSub2'), attended: '19', total: '28' },
    { id: 'sub-3', name: t('sampleSub3'), attended: '30', total: '32' },
    { id: 'sub-4', name: t('sampleSub4'), attended: '18', total: '24' },
  ]);

  // Monthly rows
  const [months, setMonths] = useState<AttendanceRowInput[]>(() => [
    { id: 'mo-1', name: `${t('monthPrefix')} 1`, attended: '22', total: '24' },
    { id: 'mo-2', name: `${t('monthPrefix')} 2`, attended: '18', total: '22' },
    { id: 'mo-3', name: `${t('monthPrefix')} 3`, attended: '15', total: '22' },
    { id: 'mo-4', name: `${t('monthPrefix')} 4`, attended: '20', total: '23' },
  ]);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const flashCopied = useCallback((key: string) => {
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
  }, []);

  const quick = useMemo(
    () => calculateAttendance(attended, total, target),
    [attended, total, target]
  );

  const whatIf = useMemo(
    () => simulateWhatIf(attended, total, target, futureAttend, futureMiss),
    [attended, total, target, futureAttend, futureMiss]
  );

  const subjectEval = useMemo(() => evaluateSubjectRows(subjects, target), [subjects, target]);

  const monthlyEval = useMemo(() => evaluateMonthlyRows(months, target), [months, target]);

  const refTableRows = useMemo(
    () =>
      REF_TARGETS.map((pct) => ({
        pct,
        maxMiss100: pct === 100 ? 0 : 100 - pct,
        minAttend30: Math.ceil((pct / 100) * 30),
        live: calculateAttendance(attended, total, pct),
      })),
    [attended, total]
  );

  const handleTabKeyDown = useCallback((e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const nextIdx =
      e.key === 'ArrowRight'
        ? (idx + 1) % TAB_IDS.length
        : (idx - 1 + TAB_IDS.length) % TAB_IDS.length;
    const nextTab = TAB_IDS[nextIdx];
    setActiveTab(nextTab);
    document.getElementById(`att-tab-${nextTab}`)?.focus();
  }, []);

  const handleResetQuick = useCallback(() => {
    setAttended('28');
    setTotal('35');
    setTarget('75');
    setFutureAttend('4');
    setFutureMiss('1');
  }, []);

  const handleCopyQuick = useCallback(async () => {
    const statusLine =
      quick.status === 'on_track'
        ? t('statusOnTrack', { count: quick.safeToMiss, target: quick.targetPercent })
        : quick.status === 'need_more'
          ? t('statusNeedMore', { count: quick.mustAttend, target: quick.targetPercent })
          : quick.status === 'impossible_100'
            ? t('statusImpossible100')
            : '';
    const lines = [
      t('title'),
      `${t('cardPercent')}: ${formatPct(quick.currentPercent)}`,
      `${t('cardRatio')}: ${quick.attended} / ${quick.total}`,
      `${t('cardMissed')}: ${quick.missed}`,
      `${t('targetLabel')}: ${quick.targetPercent}%`,
      ...(statusLine ? [statusLine] : []),
    ];
    if (await safeCopy(lines.join('\n'))) flashCopied('quick');
  }, [quick, t, flashCopied]);

  const updateRow = useCallback(
    (
      setter: React.Dispatch<React.SetStateAction<AttendanceRowInput[]>>,
      id: string,
      patch: Partial<AttendanceRowInput>
    ) => {
      setter((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
    },
    []
  );

  const removeRow = useCallback(
    (setter: React.Dispatch<React.SetStateAction<AttendanceRowInput[]>>, id: string) => {
      setter((prev) => (prev.length <= 1 ? prev : prev.filter((r) => r.id !== id)));
    },
    []
  );

  const handleAddSubject = useCallback(() => {
    const sid = nextId('sub');
    setSubjects((prev) => [
      ...prev,
      { id: sid, name: `${t('subjectWord')} ${prev.length + 1}`, attended: '0', total: '0' },
    ]);
  }, [nextId, t]);

  const handleAddMonth = useCallback(() => {
    const mid = nextId('mo');
    setMonths((prev) => [
      ...prev,
      { id: mid, name: `${t('monthPrefix')} ${prev.length + 1}`, attended: '0', total: '0' },
    ]);
  }, [nextId, t]);

  const handleCopySubjects = useCallback(async () => {
    const lines = [
      `${t('title')} — ${t('tabSubjects')}`,
      `${t('overallLabel')}: ${formatPct(subjectEval.overall.currentPercent)} (${subjectEval.overall.attended}/${subjectEval.overall.total})`,
      ...subjectEval.rows
        .filter((r) => r.result.status !== 'empty' && r.result.status !== 'invalid')
        .map(
          (r) =>
            `${r.name}: ${formatPct(r.result.currentPercent)} (${r.result.attended}/${r.result.total})`
        ),
    ];
    if (await safeCopy(lines.join('\n'))) flashCopied('subjects');
  }, [subjectEval, t, flashCopied]);

  const handleExportSubjectsCsv = useCallback(() => {
    const csv = buildAttendanceCsv(
      [t('colSubject'), t('attendedLabel'), t('totalLabel'), t('cardMissed'), t('cardPercent')],
      subjectEval.rows.map((r) => [
        r.name,
        r.result.attended,
        r.result.total,
        r.result.missed,
        r.result.status === 'invalid' ? t('invalidBadge') : formatPct(r.result.currentPercent),
      ])
    );
    triggerCsvDownload(csv, 'subject-attendance.csv');
  }, [subjectEval, t]);

  const handleExportMonthlyCsv = useCallback(() => {
    const csv = buildAttendanceCsv(
      [t('colMonth'), t('attendedLabel'), t('totalLabel'), t('monthPctCol'), t('cumulativePctCol')],
      monthlyEval.rows.map((r) => [
        r.name,
        r.result.attended,
        r.result.total,
        r.result.status === 'invalid' ? t('invalidBadge') : formatPct(r.result.currentPercent),
        formatPct(r.cumulativePercent),
      ])
    );
    triggerCsvDownload(csv, 'monthly-attendance.csv');
  }, [monthlyEval, t]);

  const statusColor = (status: string) => {
    if (status === 'on_track') return '#059669';
    if (status === 'need_more') return '#d97706';
    if (status === 'impossible_100' || status === 'invalid') return '#dc2626';
    return 'var(--text-muted)';
  };

  const renderStatusPill = (res: ReturnType<typeof calculateAttendance>) => {
    if (res.status === 'empty') {
      return <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>—</span>;
    }
    if (res.status === 'invalid') {
      return (
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            padding: '3px 9px',
            borderRadius: '999px',
            fontSize: '0.74rem',
            fontWeight: 700,
            backgroundColor: 'rgba(220, 38, 38, 0.12)',
            color: '#dc2626',
          }}
        >
          <XCircle size={12} />
          {t('invalidBadge')}
        </span>
      );
    }
    if (res.status === 'impossible_100') {
      return (
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            padding: '3px 9px',
            borderRadius: '999px',
            fontSize: '0.74rem',
            fontWeight: 700,
            backgroundColor: 'rgba(220, 38, 38, 0.12)',
            color: '#dc2626',
          }}
        >
          <XCircle size={12} />
          {t('impossibleShort')}
        </span>
      );
    }
    if (res.status === 'on_track') {
      return (
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            padding: '3px 9px',
            borderRadius: '999px',
            fontSize: '0.74rem',
            fontWeight: 700,
            backgroundColor: 'rgba(5, 150, 105, 0.12)',
            color: '#059669',
          }}
        >
          <CheckCircle2 size={12} />
          {t('safeShort', { count: res.safeToMiss })}
        </span>
      );
    }
    return (
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '4px',
          padding: '3px 9px',
          borderRadius: '999px',
          fontSize: '0.74rem',
          fontWeight: 700,
          backgroundColor: 'rgba(217, 119, 6, 0.14)',
          color: '#b45309',
        }}
      >
        <AlertTriangle size={12} />
        {t('needShort', { count: res.mustAttend })}
      </span>
    );
  };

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
          item: `${baseOrigin}${localePrefix}/tools/attendance-calculator`,
        },
      ],
    }),
    [baseOrigin, localePrefix, t]
  );

  const faqs = useMemo(
    () => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => ({ q: t(`faq${i}Q`), a: t(`faq${i}A`) })),
    [t]
  );

  const clampedBarPct = Math.max(0, Math.min(100, quick.currentPercent));
  const clampedTargetPct = Math.max(0, Math.min(100, quick.targetPercent));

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

        {/* Privacy Badge */}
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
              color: '#059669',
            }}
          >
            <ShieldCheck size={14} />
            {t('privacyBadge')}
          </span>
        </div>

        {/* Shared Target % Bar */}
        <section
          aria-label={t('targetBarAria')}
          style={{
            padding: '14px 16px',
            borderRadius: '14px',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            marginBottom: '16px',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)' }}>
              {t('targetLabel')}:
            </span>
            {TARGET_PRESETS.map((preset) => {
              const selected = Number(target) === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setTarget(String(preset))}
                  aria-pressed={selected}
                  style={{
                    padding: '6px 11px',
                    borderRadius: '8px',
                    border: selected ? '1px solid #2563eb' : '1px solid var(--border-color)',
                    backgroundColor: selected ? '#2563eb' : 'var(--bg-page)',
                    color: selected ? '#ffffff' : 'var(--text-main)',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {preset}%
                </button>
              );
            })}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <label
              htmlFor="att-target-custom"
              style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)' }}
            >
              {t('customTargetLabel')}
            </label>
            <input
              id="att-target-custom"
              type="number"
              min={1}
              max={100}
              step="0.5"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              style={{ ...inputStyle, width: '82px', padding: '6px 9px' }}
            />
          </div>
        </section>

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
              { id: 'quick', icon: Calculator, label: t('tabQuick') },
              { id: 'subjects', icon: BookOpen, label: t('tabSubjects') },
              { id: 'monthly', icon: CalendarDays, label: t('tabMonthly') },
            ] as const
          ).map((tab, idx) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`att-tab-${tab.id}`}
                role="tab"
                type="button"
                aria-selected={selected}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                  padding: '9px 16px',
                  borderRadius: '10px',
                  border: selected ? '1px solid #2563eb' : '1px solid var(--border-color)',
                  backgroundColor: selected ? '#2563eb' : 'var(--bg-card)',
                  color: selected ? '#ffffff' : 'var(--text-main)',
                  fontSize: '0.86rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <Icon size={15} />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: QUICK CALCULATOR */}
        {activeTab === 'quick' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <section
              aria-label={t('tabQuick')}
              style={{
                padding: '20px',
                borderRadius: '16px',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
              }}
            >
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                  gap: '14px',
                  marginBottom: '18px',
                }}
              >
                <div>
                  <label htmlFor="att-attended" style={labelStyle}>
                    {t('attendedLabel')}
                  </label>
                  <input
                    id="att-attended"
                    type="number"
                    min={0}
                    step={1}
                    value={attended}
                    onChange={(e) => setAttended(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label htmlFor="att-total" style={labelStyle}>
                    {t('totalLabel')}
                  </label>
                  <input
                    id="att-total"
                    type="number"
                    min={0}
                    step={1}
                    value={total}
                    onChange={(e) => setTotal(e.target.value)}
                    style={inputStyle}
                  />
                </div>
              </div>

              {/* KPI Cards */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                  gap: '12px',
                  marginBottom: '16px',
                }}
              >
                <div
                  style={{
                    padding: '14px',
                    borderRadius: '12px',
                    backgroundColor: 'var(--bg-page)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div style={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                    {t('cardPercent')}
                  </div>
                  <div
                    style={{
                      fontSize: '1.6rem',
                      fontWeight: 800,
                      color: statusColor(quick.status),
                      marginTop: '3px',
                    }}
                  >
                    {quick.status === 'invalid' || quick.status === 'empty'
                      ? '—'
                      : formatPct(quick.currentPercent)}
                  </div>
                </div>
                <div
                  style={{
                    padding: '14px',
                    borderRadius: '12px',
                    backgroundColor: 'var(--bg-page)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div style={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                    {t('cardRatio')}
                  </div>
                  <div
                    style={{
                      fontSize: '1.45rem',
                      fontWeight: 800,
                      color: 'var(--text-main)',
                      marginTop: '3px',
                    }}
                  >
                    {quick.attended} / {quick.total}
                  </div>
                </div>
                <div
                  style={{
                    padding: '14px',
                    borderRadius: '12px',
                    backgroundColor: 'var(--bg-page)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div style={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                    {t('cardMissed')}
                  </div>
                  <div
                    style={{
                      fontSize: '1.45rem',
                      fontWeight: 800,
                      color: 'var(--text-main)',
                      marginTop: '3px',
                    }}
                  >
                    {quick.status === 'invalid' ? '—' : quick.missed}
                  </div>
                </div>
                <div
                  style={{
                    padding: '14px',
                    borderRadius: '12px',
                    backgroundColor: 'var(--bg-page)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div style={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                    {quick.status === 'need_more' ? t('cardMustAttend') : t('cardSafeMiss')}
                  </div>
                  <div
                    style={{
                      fontSize: '1.45rem',
                      fontWeight: 800,
                      color: statusColor(quick.status),
                      marginTop: '3px',
                    }}
                  >
                    {quick.status === 'on_track'
                      ? quick.safeToMiss
                      : quick.status === 'need_more'
                        ? quick.mustAttend
                        : '—'}
                  </div>
                </div>
              </div>

              {/* Progress Bar with Target Marker */}
              <div style={{ marginBottom: '14px' }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '0.74rem',
                    color: 'var(--text-muted)',
                    marginBottom: '6px',
                  }}
                >
                  <span>0%</span>
                  <span>
                    {t('targetLabel')}: {quick.targetPercent}%
                  </span>
                  <span>100%</span>
                </div>
                <div
                  style={{
                    position: 'relative',
                    height: '14px',
                    borderRadius: '999px',
                    backgroundColor: 'var(--bg-page)',
                    border: '1px solid var(--border-color)',
                    overflow: 'visible',
                  }}
                >
                  <div
                    style={{
                      width: `${quick.status === 'invalid' ? 0 : clampedBarPct}%`,
                      height: '100%',
                      borderRadius: '999px',
                      backgroundColor:
                        quick.status === 'on_track'
                          ? '#059669'
                          : quick.status === 'need_more'
                            ? '#d97706'
                            : '#dc2626',
                      transition: 'width 180ms ease',
                    }}
                  />
                  <div
                    title={`${quick.targetPercent}%`}
                    style={{
                      position: 'absolute',
                      top: '-4px',
                      bottom: '-4px',
                      left: `${clampedTargetPct}%`,
                      width: '3px',
                      borderRadius: '2px',
                      backgroundColor: '#2563eb',
                      transform: 'translateX(-50%)',
                    }}
                  />
                </div>
              </div>

              {/* Status Banner */}
              <div
                aria-live="polite"
                role="status"
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '10px',
                  padding: '12px 14px',
                  borderRadius: '12px',
                  backgroundColor:
                    quick.status === 'on_track'
                      ? 'rgba(5, 150, 105, 0.1)'
                      : quick.status === 'need_more'
                        ? 'rgba(217, 119, 6, 0.12)'
                        : quick.status === 'impossible_100' || quick.status === 'invalid'
                          ? 'rgba(220, 38, 38, 0.1)'
                          : 'var(--bg-page)',
                  border: `1px solid ${
                    quick.status === 'on_track'
                      ? 'rgba(5, 150, 105, 0.35)'
                      : quick.status === 'need_more'
                        ? 'rgba(217, 119, 6, 0.35)'
                        : quick.status === 'impossible_100' || quick.status === 'invalid'
                          ? 'rgba(220, 38, 38, 0.35)'
                          : 'var(--border-color)'
                  }`,
                  color: 'var(--text-main)',
                  fontSize: '0.88rem',
                  fontWeight: 600,
                }}
              >
                {quick.status === 'on_track' && (
                  <>
                    <CheckCircle2
                      size={17}
                      color="#059669"
                      style={{ flexShrink: 0, marginTop: '2px' }}
                    />
                    <span>
                      {t('statusOnTrack', {
                        count: quick.safeToMiss,
                        target: quick.targetPercent,
                      })}
                    </span>
                  </>
                )}
                {quick.status === 'need_more' && (
                  <>
                    <AlertTriangle
                      size={17}
                      color="#d97706"
                      style={{ flexShrink: 0, marginTop: '2px' }}
                    />
                    <span>
                      {t('statusNeedMore', {
                        count: quick.mustAttend,
                        target: quick.targetPercent,
                      })}
                    </span>
                  </>
                )}
                {quick.status === 'impossible_100' && (
                  <>
                    <XCircle
                      size={17}
                      color="#dc2626"
                      style={{ flexShrink: 0, marginTop: '2px' }}
                    />
                    <span>{t('statusImpossible100')}</span>
                  </>
                )}
                {quick.status === 'invalid' && (
                  <>
                    <XCircle
                      size={17}
                      color="#dc2626"
                      style={{ flexShrink: 0, marginTop: '2px' }}
                    />
                    <span>{t('statusInvalid')}</span>
                  </>
                )}
                {quick.status === 'empty' && (
                  <>
                    <Info size={17} color="#2563eb" style={{ flexShrink: 0, marginTop: '2px' }} />
                    <span>{t('statusEmpty')}</span>
                  </>
                )}
              </div>

              {/* Action Buttons */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '14px' }}>
                <button
                  type="button"
                  onClick={handleCopyQuick}
                  disabled={quick.status === 'empty' || quick.status === 'invalid'}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '8px 14px',
                    borderRadius: '10px',
                    border: 'none',
                    backgroundColor: copiedKey === 'quick' ? '#047857' : '#2563eb',
                    color: '#ffffff',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    cursor:
                      quick.status === 'empty' || quick.status === 'invalid'
                        ? 'not-allowed'
                        : 'pointer',
                    opacity: quick.status === 'empty' || quick.status === 'invalid' ? 0.5 : 1,
                  }}
                >
                  {copiedKey === 'quick' ? <Check size={14} /> : <Copy size={14} />}
                  {copiedKey === 'quick' ? t('copiedBtn') : t('copySummaryBtn')}
                </button>
                <button
                  type="button"
                  onClick={handleResetQuick}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '8px 14px',
                    borderRadius: '10px',
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-page)',
                    color: 'var(--text-main)',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <RotateCcw size={14} />
                  {t('resetBtn')}
                </button>
              </div>
            </section>

            {/* What-If Simulator */}
            <section
              aria-labelledby="att-whatif-heading"
              style={{
                padding: '20px',
                borderRadius: '16px',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
              }}
            >
              <h2
                id="att-whatif-heading"
                style={{
                  margin: '0 0 6px 0',
                  fontSize: '1.1rem',
                  fontWeight: 700,
                  color: 'var(--text-main)',
                }}
              >
                {t('whatIfTitle')}
              </h2>
              <p style={{ margin: '0 0 14px 0', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                {t('whatIfDesc')}
              </p>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                  gap: '12px',
                  alignItems: 'end',
                }}
              >
                <div>
                  <label htmlFor="att-future-attend" style={labelStyle}>
                    {t('futureAttendLabel')}
                  </label>
                  <input
                    id="att-future-attend"
                    type="number"
                    min={0}
                    step={1}
                    value={futureAttend}
                    onChange={(e) => setFutureAttend(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label htmlFor="att-future-miss" style={labelStyle}>
                    {t('futureMissLabel')}
                  </label>
                  <input
                    id="att-future-miss"
                    type="number"
                    min={0}
                    step={1}
                    value={futureMiss}
                    onChange={(e) => setFutureMiss(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div
                  style={{
                    padding: '10px 14px',
                    borderRadius: '10px',
                    backgroundColor: 'var(--bg-page)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                    {t('projectedLabel')}
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'baseline',
                      gap: '8px',
                      marginTop: '2px',
                    }}
                  >
                    <span
                      style={{
                        fontSize: '1.3rem',
                        fontWeight: 800,
                        color: whatIf.meetsTarget ? '#059669' : '#d97706',
                      }}
                    >
                      {quick.status === 'invalid' || whatIf.newTotal === 0
                        ? '—'
                        : formatPct(whatIf.newPercent)}
                    </span>
                    {quick.status !== 'invalid' && quick.total > 0 && whatIf.newTotal > 0 && (
                      <span
                        style={{
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          color: whatIf.deltaPercent >= 0 ? '#059669' : '#dc2626',
                        }}
                      >
                        {whatIf.deltaPercent >= 0 ? '+' : ''}
                        {whatIf.deltaPercent.toFixed(2)}%
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* Formula Box */}
            <section
              aria-labelledby="att-formula-heading"
              style={{
                padding: '20px',
                borderRadius: '16px',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
              }}
            >
              <h2
                id="att-formula-heading"
                style={{
                  margin: '0 0 10px 0',
                  fontSize: '1.1rem',
                  fontWeight: 700,
                  color: 'var(--text-main)',
                }}
              >
                {t('formulaTitle')}
              </h2>
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: '10px',
                  backgroundColor: 'var(--bg-page)',
                  border: '1px solid var(--border-color)',
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                  fontSize: '0.86rem',
                  color: 'var(--text-main)',
                  overflowX: 'auto',
                }}
              >
                <div>{t('formulaBase')}</div>
                {quick.status !== 'empty' && quick.status !== 'invalid' && (
                  <div style={{ marginTop: '6px', color: '#2563eb', fontWeight: 700 }}>
                    ({quick.attended} ÷ {quick.total}) × 100 = {formatPct(quick.currentPercent)}
                  </div>
                )}
              </div>
              <p
                style={{
                  margin: '10px 0 0 0',
                  fontSize: '0.83rem',
                  color: 'var(--text-muted)',
                  lineHeight: 1.55,
                }}
              >
                {t('formulaNote')}
              </p>
            </section>
          </div>
        )}

        {/* TAB 2: SUBJECT-WISE TRACKER */}
        {activeTab === 'subjects' && (
          <section
            aria-label={t('tabSubjects')}
            style={{
              padding: '20px',
              borderRadius: '16px',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
            }}
          >
            {/* Aggregate Banner */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '12px',
                padding: '14px 16px',
                borderRadius: '12px',
                backgroundColor: 'var(--bg-page)',
                border: '1px solid var(--border-color)',
                marginBottom: '16px',
              }}
            >
              <div>
                <div style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                  {t('overallLabel')}
                </div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    flexWrap: 'wrap',
                    marginTop: '2px',
                  }}
                >
                  <span
                    style={{
                      fontSize: '1.55rem',
                      fontWeight: 800,
                      color: statusColor(subjectEval.overall.status),
                    }}
                  >
                    {subjectEval.overall.total > 0
                      ? formatPct(subjectEval.overall.currentPercent)
                      : '—'}
                  </span>
                  <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                    ({subjectEval.overall.attended} / {subjectEval.overall.total})
                  </span>
                  {renderStatusPill(subjectEval.overall)}
                </div>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                <button
                  type="button"
                  onClick={handleAddSubject}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '8px 12px',
                    borderRadius: '9px',
                    border: 'none',
                    backgroundColor: '#2563eb',
                    color: '#ffffff',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  <Plus size={14} />
                  {t('addSubjectBtn')}
                </button>
                <button
                  type="button"
                  onClick={handleCopySubjects}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '8px 12px',
                    borderRadius: '9px',
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-card)',
                    color: 'var(--text-main)',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {copiedKey === 'subjects' ? (
                    <Check size={14} color="#059669" />
                  ) : (
                    <Copy size={14} />
                  )}
                  {copiedKey === 'subjects' ? t('copiedBtn') : t('copySummaryBtn')}
                </button>
                <button
                  type="button"
                  onClick={handleExportSubjectsCsv}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '8px 12px',
                    borderRadius: '9px',
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-card)',
                    color: 'var(--text-main)',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <Download size={14} />
                  CSV
                </button>
              </div>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.86rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left' }}>
                    <th style={{ padding: '8px 8px', color: 'var(--text-muted)' }}>
                      {t('colSubject')}
                    </th>
                    <th style={{ padding: '8px 8px', color: 'var(--text-muted)', width: '105px' }}>
                      {t('attendedLabel')}
                    </th>
                    <th style={{ padding: '8px 8px', color: 'var(--text-muted)', width: '105px' }}>
                      {t('totalLabel')}
                    </th>
                    <th style={{ padding: '8px 8px', color: 'var(--text-muted)' }}>
                      {t('cardPercent')}
                    </th>
                    <th style={{ padding: '8px 8px', color: 'var(--text-muted)' }}>
                      {t('colStatus')}
                    </th>
                    <th style={{ padding: '8px 8px', width: '40px' }} />
                  </tr>
                </thead>
                <tbody>
                  {subjectEval.rows.map((row, i) => (
                    <tr key={row.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '8px 8px', minWidth: '150px' }}>
                        <input
                          type="text"
                          aria-label={`${t('colSubject')} ${i + 1}`}
                          value={row.name}
                          onChange={(e) => updateRow(setSubjects, row.id, { name: e.target.value })}
                          style={{ ...inputStyle, padding: '6px 9px' }}
                        />
                      </td>
                      <td style={{ padding: '8px 8px' }}>
                        <input
                          type="number"
                          min={0}
                          aria-label={`${row.name} ${t('attendedLabel')}`}
                          value={subjects[i].attended}
                          onChange={(e) =>
                            updateRow(setSubjects, row.id, { attended: e.target.value })
                          }
                          style={{ ...inputStyle, padding: '6px 9px' }}
                        />
                      </td>
                      <td style={{ padding: '8px 8px' }}>
                        <input
                          type="number"
                          min={0}
                          aria-label={`${row.name} ${t('totalLabel')}`}
                          value={subjects[i].total}
                          onChange={(e) =>
                            updateRow(setSubjects, row.id, { total: e.target.value })
                          }
                          style={{ ...inputStyle, padding: '6px 9px' }}
                        />
                      </td>
                      <td
                        style={{
                          padding: '8px 8px',
                          fontWeight: 700,
                          color: statusColor(row.result.status),
                        }}
                      >
                        {row.result.status === 'invalid' || row.result.status === 'empty'
                          ? '—'
                          : formatPct(row.result.currentPercent)}
                      </td>
                      <td style={{ padding: '8px 8px' }}>{renderStatusPill(row.result)}</td>
                      <td style={{ padding: '8px 8px' }}>
                        {subjects.length > 1 && (
                          <button
                            type="button"
                            aria-label={`${t('removeRowAria')} ${row.name}`}
                            onClick={() => removeRow(setSubjects, row.id)}
                            style={{
                              border: 'none',
                              background: 'transparent',
                              color: '#dc2626',
                              cursor: 'pointer',
                              padding: '4px',
                            }}
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* TAB 3: MONTHLY TRACKER */}
        {activeTab === 'monthly' && (
          <section
            aria-label={t('tabMonthly')}
            style={{
              padding: '20px',
              borderRadius: '16px',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
            }}
          >
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '12px',
                padding: '14px 16px',
                borderRadius: '12px',
                backgroundColor: 'var(--bg-page)',
                border: '1px solid var(--border-color)',
                marginBottom: '16px',
              }}
            >
              <div>
                <div style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                  {t('overallTermLabel')}
                </div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    flexWrap: 'wrap',
                    marginTop: '2px',
                  }}
                >
                  <span
                    style={{
                      fontSize: '1.55rem',
                      fontWeight: 800,
                      color: statusColor(monthlyEval.overall.status),
                    }}
                  >
                    {monthlyEval.overall.total > 0
                      ? formatPct(monthlyEval.overall.currentPercent)
                      : '—'}
                  </span>
                  <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                    ({monthlyEval.overall.attended} / {monthlyEval.overall.total})
                  </span>
                  {renderStatusPill(monthlyEval.overall)}
                </div>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                <button
                  type="button"
                  onClick={handleAddMonth}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '8px 12px',
                    borderRadius: '9px',
                    border: 'none',
                    backgroundColor: '#2563eb',
                    color: '#ffffff',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  <Plus size={14} />
                  {t('addMonthBtn')}
                </button>
                <button
                  type="button"
                  onClick={handleExportMonthlyCsv}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '8px 12px',
                    borderRadius: '9px',
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-card)',
                    color: 'var(--text-main)',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <Download size={14} />
                  CSV
                </button>
              </div>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.86rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left' }}>
                    <th style={{ padding: '8px 8px', color: 'var(--text-muted)' }}>
                      {t('colMonth')}
                    </th>
                    <th style={{ padding: '8px 8px', color: 'var(--text-muted)', width: '105px' }}>
                      {t('attendedLabel')}
                    </th>
                    <th style={{ padding: '8px 8px', color: 'var(--text-muted)', width: '105px' }}>
                      {t('totalLabel')}
                    </th>
                    <th style={{ padding: '8px 8px', color: 'var(--text-muted)' }}>
                      {t('monthPctCol')}
                    </th>
                    <th style={{ padding: '8px 8px', color: 'var(--text-muted)' }}>
                      {t('cumulativePctCol')}
                    </th>
                    <th style={{ padding: '8px 8px', width: '40px' }} />
                  </tr>
                </thead>
                <tbody>
                  {monthlyEval.rows.map((row, i) => (
                    <tr key={row.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '8px 8px', minWidth: '140px' }}>
                        <input
                          type="text"
                          aria-label={`${t('colMonth')} ${i + 1}`}
                          value={row.name}
                          onChange={(e) => updateRow(setMonths, row.id, { name: e.target.value })}
                          style={{ ...inputStyle, padding: '6px 9px' }}
                        />
                      </td>
                      <td style={{ padding: '8px 8px' }}>
                        <input
                          type="number"
                          min={0}
                          aria-label={`${row.name} ${t('attendedLabel')}`}
                          value={months[i].attended}
                          onChange={(e) =>
                            updateRow(setMonths, row.id, { attended: e.target.value })
                          }
                          style={{ ...inputStyle, padding: '6px 9px' }}
                        />
                      </td>
                      <td style={{ padding: '8px 8px' }}>
                        <input
                          type="number"
                          min={0}
                          aria-label={`${row.name} ${t('totalLabel')}`}
                          value={months[i].total}
                          onChange={(e) => updateRow(setMonths, row.id, { total: e.target.value })}
                          style={{ ...inputStyle, padding: '6px 9px' }}
                        />
                      </td>
                      <td
                        style={{
                          padding: '8px 8px',
                          fontWeight: 700,
                          color: statusColor(row.result.status),
                        }}
                      >
                        {row.result.status === 'invalid' || row.result.status === 'empty'
                          ? '—'
                          : formatPct(row.result.currentPercent)}
                      </td>
                      <td
                        style={{ padding: '8px 8px', fontWeight: 700, color: 'var(--text-main)' }}
                      >
                        {row.cumulativeTotal > 0 ? formatPct(row.cumulativePercent) : '—'}
                      </td>
                      <td style={{ padding: '8px 8px' }}>
                        {months.length > 1 && (
                          <button
                            type="button"
                            aria-label={`${t('removeRowAria')} ${row.name}`}
                            onClick={() => removeRow(setMonths, row.id)}
                            style={{
                              border: 'none',
                              background: 'transparent',
                              color: '#dc2626',
                              cursor: 'pointer',
                              padding: '4px',
                            }}
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Dynamic Target Reference Table */}
        <section
          aria-labelledby="att-ref-heading"
          style={{
            marginTop: '24px',
            padding: '20px',
            borderRadius: '16px',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
          }}
        >
          <h2
            id="att-ref-heading"
            style={{
              margin: '0 0 12px 0',
              fontSize: '1.15rem',
              fontWeight: 700,
              color: 'var(--text-main)',
            }}
          >
            {t('refTableTitle')}
          </h2>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left' }}>
                  <th style={{ padding: '8px 10px', color: 'var(--text-muted)' }}>
                    {t('targetLabel')}
                  </th>
                  <th style={{ padding: '8px 10px', color: 'var(--text-muted)' }}>
                    {t('refMaxMiss100')}
                  </th>
                  <th style={{ padding: '8px 10px', color: 'var(--text-muted)' }}>
                    {t('refMin30')}
                  </th>
                  <th style={{ padding: '8px 10px', color: 'var(--text-muted)' }}>
                    {t('refYourStatus')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {refTableRows.map((row) => (
                  <tr key={row.pct} style={{ borderBottom: '1px solid var(--border-color)' }}>
                    <td style={{ padding: '8px 10px', fontWeight: 700, color: 'var(--text-main)' }}>
                      {row.pct}%
                    </td>
                    <td style={{ padding: '8px 10px', color: 'var(--text-main)' }}>
                      {row.maxMiss100}
                    </td>
                    <td style={{ padding: '8px 10px', color: 'var(--text-main)' }}>
                      {row.minAttend30} / 30
                    </td>
                    <td style={{ padding: '8px 10px' }}>{renderStatusPill(row.live)}</td>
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
                { href: '/tools/gpa-calculator', label: t('linkGpaCalc') },
                { href: '/tools/grade-calculator', label: t('linkGradeCalc') },
                { href: '/tools/citation-generator', label: t('linkCitationGen') },
                { href: '/tools/percentage-calculator', label: t('linkPercentCalc') },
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
        <NextStepTools currentSlug="attendance-calculator" />
        <ToolSeoContent
          toolSlug="attendance-calculator"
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
