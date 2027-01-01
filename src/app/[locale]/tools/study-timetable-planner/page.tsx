'use client';

import React, { useState, useMemo, useCallback, useRef } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import { NextStepTools } from '@/features/tools/sections/NextStepTools';
import { siteConfig } from '@/config';
import {
  SUBJECT_COLORS,
  DIFFICULTY_MULTIPLIER,
  calculateStudyLoad,
  generateWeeklyTimetable,
  computeDailyMinutes,
  formatMinutesToTime,
  buildIcsCalendar,
  buildTimetableCsv,
  type StudySubject,
  type TimetableConfig,
  type TimetableSlot,
  type Difficulty,
  type Priority,
  type DayIndex,
} from './timetableEngine';
import {
  Calculator,
  CalendarRange,
  ShieldCheck,
  Plus,
  Trash2,
  Sparkles,
  Printer,
  Download,
  Copy,
  Check,
  AlertTriangle,
  ArrowRight,
  Info,
} from 'lucide-react';

type ActiveTab = 'calculator' | 'timetable';
const TAB_IDS: ActiveTab[] = ['calculator', 'timetable'];
const START_HOUR_OPTIONS = [6, 7, 8, 9, 10, 12, 14, 15, 16, 17, 18, 19];
const SESSION_OPTIONS = [45, 60, 90, 120];
const BREAK_OPTIONS = [0, 10, 15, 20, 30];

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

function triggerDownload(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function parseTimeToMinutes(val: string): number {
  const m = val.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return 960;
  return Math.min(1380, Math.max(0, Number(m[1]) * 60 + Number(m[2])));
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '8px 10px',
  borderRadius: '9px',
  border: '1px solid var(--border-color)',
  backgroundColor: 'var(--bg-page)',
  color: 'var(--text-main)',
  fontSize: '0.86rem',
  outline: 'none',
  boxSizing: 'border-box',
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: '0.76rem',
  fontWeight: 600,
  color: 'var(--text-muted)',
  marginBottom: '4px',
};

export default function StudyTimetablePlannerPage() {
  const t = useTranslations('ToolUI.studyTimetablePlanner');
  const locale = useLocale();

  const idRef = useRef(100);
  const nextId = useCallback((prefix: string) => {
    idRef.current += 1;
    return `${prefix}-${idRef.current}`;
  }, []);

  const dayNames = useMemo(
    () => [
      t('dayMon'),
      t('dayTue'),
      t('dayWed'),
      t('dayThu'),
      t('dayFri'),
      t('daySat'),
      t('daySun'),
    ],
    [t]
  );

  const dayShorts = useMemo(
    () => [
      t('monShort'),
      t('tueShort'),
      t('wedShort'),
      t('thuShort'),
      t('friShort'),
      t('satShort'),
      t('sunShort'),
    ],
    [t]
  );

  const makeCollegeSubjects = useCallback(
    (): StudySubject[] => [
      {
        id: 'sub-1',
        name: t('sampleSub1'),
        credits: '3',
        difficulty: 'hard',
        priority: 'high',
        examDays: '21',
        color: SUBJECT_COLORS[0],
      },
      {
        id: 'sub-2',
        name: t('sampleSub2'),
        credits: '3',
        difficulty: 'medium',
        priority: 'normal',
        examDays: '25',
        color: SUBJECT_COLORS[1],
      },
      {
        id: 'sub-3',
        name: t('sampleSub3'),
        credits: '2',
        difficulty: 'medium',
        priority: 'normal',
        examDays: '28',
        color: SUBJECT_COLORS[2],
      },
      {
        id: 'sub-4',
        name: t('sampleSub4'),
        credits: '2',
        difficulty: 'easy',
        priority: 'normal',
        examDays: '30',
        color: SUBJECT_COLORS[3],
      },
    ],
    [t]
  );

  const [activeTab, setActiveTab] = useState<ActiveTab>('calculator');
  const [subjects, setSubjects] = useState<StudySubject[]>(makeCollegeSubjects);
  const [config, setConfig] = useState<TimetableConfig>({
    activeDays: [true, true, true, true, true, true, false],
    startMinuteOfDay: 16 * 60,
    maxMinutesPerDay: 4 * 60,
    sessionMinutes: 60,
    breakMinutes: 15,
  });

  const [slots, setSlots] = useState<TimetableSlot[]>(
    () =>
      generateWeeklyTimetable(makeCollegeSubjects(), {
        activeDays: [true, true, true, true, true, true, false],
        startMinuteOfDay: 16 * 60,
        maxMinutesPerDay: 4 * 60,
        sessionMinutes: 60,
        breakMinutes: 15,
      }).slots
  );
  const [unscheduledMin, setUnscheduledMin] = useState<number>(0);

  // Add custom slot state
  const [customDay, setCustomDay] = useState<DayIndex>(0);
  const [customStart, setCustomStart] = useState('18:00');
  const [customDuration, setCustomDuration] = useState('60');
  const [customSubjectId, setCustomSubjectId] = useState('sub-1');
  const [customNote, setCustomNote] = useState('');

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const flashCopied = useCallback((key: string) => {
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
  }, []);

  const loadSummary = useMemo(() => calculateStudyLoad(subjects, config), [subjects, config]);

  const dailyMinutes = useMemo(() => computeDailyMinutes(slots), [slots]);
  const totalScheduledMinutes = useMemo(
    () => dailyMinutes.reduce((acc, m) => acc + m, 0),
    [dailyMinutes]
  );

  const slotsByDay = useMemo(() => {
    const groups: TimetableSlot[][] = [[], [], [], [], [], [], []];
    for (const s of slots) {
      if (s.day >= 0 && s.day <= 6) groups[s.day].push(s);
    }
    for (const g of groups) g.sort((a, b) => a.startMinute - b.startMinute);
    return groups;
  }, [slots]);

  const handleGenerate = useCallback(
    (switchTab = true) => {
      const gen = generateWeeklyTimetable(subjects, config);
      setSlots(gen.slots);
      setUnscheduledMin(gen.unscheduledMinutes);
      if (switchTab) setActiveTab('timetable');
    },
    [subjects, config]
  );

  const applyTemplate = useCallback(
    (tpl: 'college' | 'exam' | 'highschool') => {
      let nextSubs = makeCollegeSubjects();
      let nextCfg: TimetableConfig;
      if (tpl === 'exam') {
        nextSubs = nextSubs.map((s) => ({ ...s, priority: 'exam', examDays: '10' }));
        nextCfg = {
          activeDays: [true, true, true, true, true, true, true],
          startMinuteOfDay: 9 * 60,
          maxMinutesPerDay: 5 * 60,
          sessionMinutes: 60,
          breakMinutes: 15,
        };
      } else if (tpl === 'highschool') {
        nextSubs = nextSubs.map((s) => ({
          ...s,
          credits: '2',
          difficulty: 'medium',
          priority: 'normal',
        }));
        nextCfg = {
          activeDays: [true, true, true, true, true, true, false],
          startMinuteOfDay: 16 * 60,
          maxMinutesPerDay: 150,
          sessionMinutes: 45,
          breakMinutes: 10,
        };
      } else {
        nextCfg = {
          activeDays: [true, true, true, true, true, false, true],
          startMinuteOfDay: 16 * 60,
          maxMinutesPerDay: 4 * 60,
          sessionMinutes: 60,
          breakMinutes: 15,
        };
      }
      setSubjects(nextSubs);
      setConfig(nextCfg);
      const gen = generateWeeklyTimetable(nextSubs, nextCfg);
      setSlots(gen.slots);
      setUnscheduledMin(gen.unscheduledMinutes);
    },
    [makeCollegeSubjects]
  );

  const updateSubject = useCallback((id: string, patch: Partial<StudySubject>) => {
    setSubjects((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  }, []);

  const addSubject = useCallback(() => {
    const sid = nextId('sub');
    setSubjects((prev) => [
      ...prev,
      {
        id: sid,
        name: `${t('subjectWord')} ${prev.length + 1}`,
        credits: '3',
        difficulty: 'medium',
        priority: 'normal',
        examDays: '',
        color: SUBJECT_COLORS[prev.length % SUBJECT_COLORS.length],
      },
    ]);
  }, [nextId, t]);

  const removeSubject = useCallback((id: string) => {
    setSubjects((prev) => (prev.length <= 1 ? prev : prev.filter((s) => s.id !== id)));
  }, []);

  const toggleDay = useCallback((dayIdx: number) => {
    setConfig((prev) => {
      const next = [...prev.activeDays];
      const enabledCount = next.filter(Boolean).length;
      if (next[dayIdx] && enabledCount <= 1) return prev; // keep >= 1 day
      next[dayIdx] = !next[dayIdx];
      return { ...prev, activeDays: next };
    });
  }, []);

  const handleAddCustomSlot = useCallback(() => {
    const subj = subjects.find((s) => s.id === customSubjectId) ?? subjects[0];
    if (!subj) return;
    const duration = Math.max(15, Math.min(360, Math.round(Number(customDuration) || 60)));
    const newSlot: TimetableSlot = {
      id: nextId('slot'),
      day: customDay,
      startMinute: parseTimeToMinutes(customStart),
      durationMinutes: duration,
      subjectId: subj.id,
      subjectName: subj.name.trim() || t('subjectWord'),
      color: subj.color,
      note: customNote.trim(),
    };
    setSlots((prev) =>
      [...prev, newSlot].sort((a, b) => a.day - b.day || a.startMinute - b.startMinute)
    );
    setCustomNote('');
  }, [subjects, customSubjectId, customDuration, customDay, customStart, customNote, nextId, t]);

  const removeSlot = useCallback((slotId: string) => {
    setSlots((prev) => prev.filter((s) => s.id !== slotId));
  }, []);

  const handlePrint = useCallback(() => {
    window.print();
  }, []);

  const handleExportIcs = useCallback(() => {
    if (slots.length === 0) return;
    const ics = buildIcsCalendar(slots, t('title'));
    triggerDownload(ics, 'study-timetable.ics', 'text/calendar;charset=utf-8');
  }, [slots, t]);

  const handleExportCsv = useCallback(() => {
    if (slots.length === 0) return;
    const csv = buildTimetableCsv(slots, dayNames, [
      t('colDay'),
      t('colStart'),
      t('colEnd'),
      t('colMinutes'),
      t('colSubject'),
      t('colNote'),
    ]);
    triggerDownload(csv, 'study-timetable.csv', 'text/csv;charset=utf-8;');
  }, [slots, dayNames, t]);

  const handleCopySchedule = useCallback(async () => {
    const lines: string[] = [t('title'), ''];
    dayNames.forEach((dName, idx) => {
      const list = slotsByDay[idx];
      if (list.length === 0) return;
      lines.push(`${dName} (${(dailyMinutes[idx] / 60).toFixed(1)}h):`);
      for (const s of list) {
        const range = `${formatMinutesToTime(s.startMinute)}–${formatMinutesToTime(s.startMinute + s.durationMinutes)}`;
        lines.push(`  - ${range}  ${s.subjectName}${s.note ? ` — ${s.note}` : ''}`);
      }
    });
    if (await safeCopy(lines.join('\n'))) flashCopied('schedule');
  }, [t, dayNames, slotsByDay, dailyMinutes, flashCopied]);

  const handleTabKeyDown = useCallback((e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const nextIdx =
      e.key === 'ArrowRight'
        ? (idx + 1) % TAB_IDS.length
        : (idx - 1 + TAB_IDS.length) % TAB_IDS.length;
    const nextTab = TAB_IDS[nextIdx];
    setActiveTab(nextTab);
    document.getElementById(`stp-tab-${nextTab}`)?.focus();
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
          item: `${baseOrigin}${localePrefix}/tools/study-timetable-planner`,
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
      <style>{`
        @media print {
          header, nav, footer, .stp-no-print {
            display: none !important;
          }
          .stp-print-area {
            border: none !important;
            padding: 0 !important;
            background: #ffffff !important;
            color: #111827 !important;
          }
          .stp-grid {
            display: grid !important;
            grid-template-columns: repeat(7, minmax(0, 1fr)) !important;
            gap: 6px !important;
          }
        }
      `}</style>

      <div style={{ paddingTop: 'var(--space-8)', paddingBottom: 'var(--space-16)' }}>
        {/* HERO */}
        <header
          className="stp-no-print"
          style={{
            textAlign: 'center',
            marginBottom: 'var(--space-6)',
            maxWidth: '50rem',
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
        <div
          className="stp-no-print"
          style={{ display: 'flex', justifyContent: 'center', marginBottom: '20px' }}
        >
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

        {/* Tabs */}
        <div
          className="stp-no-print"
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
              { id: 'timetable', icon: CalendarRange, label: t('tabTimetable') },
            ] as const
          ).map((tab, idx) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`stp-tab-${tab.id}`}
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

        {/* TAB 1: STUDY TIME CALCULATOR */}
        {activeTab === 'calculator' && (
          <div
            className="stp-no-print"
            style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}
          >
            {/* Quick Templates */}
            <section
              style={{
                padding: '14px 16px',
                borderRadius: '14px',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <span
                style={{
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  color: 'var(--text-main)',
                  marginRight: '4px',
                }}
              >
                {t('templatesLabel')}:
              </span>
              {(
                [
                  { id: 'college', label: t('tplCollege') },
                  { id: 'exam', label: t('tplExam') },
                  { id: 'highschool', label: t('tplHighSchool') },
                ] as const
              ).map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => applyTemplate(tpl.id)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '8px',
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-page)',
                    color: 'var(--text-main)',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {tpl.label}
                </button>
              ))}
            </section>

            {/* KPI Cards */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                gap: '12px',
              }}
            >
              <div
                style={{
                  padding: '14px',
                  borderRadius: '12px',
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                }}
              >
                <div style={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                  {t('kpiWeeklyHours')}
                </div>
                <div
                  style={{
                    fontSize: '1.5rem',
                    fontWeight: 800,
                    color: '#2563eb',
                    marginTop: '3px',
                  }}
                >
                  {loadSummary.totalWeeklyHours.toFixed(1)}h
                </div>
              </div>
              <div
                style={{
                  padding: '14px',
                  borderRadius: '12px',
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                }}
              >
                <div style={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                  {t('kpiDailyAvg')}
                </div>
                <div
                  style={{
                    fontSize: '1.5rem',
                    fontWeight: 800,
                    color: 'var(--text-main)',
                    marginTop: '3px',
                  }}
                >
                  {loadSummary.dailyAverageHours.toFixed(1)}h
                </div>
              </div>
              <div
                style={{
                  padding: '14px',
                  borderRadius: '12px',
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                }}
              >
                <div style={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                  {t('kpiSessions')}
                </div>
                <div
                  style={{
                    fontSize: '1.5rem',
                    fontWeight: 800,
                    color: 'var(--text-main)',
                    marginTop: '3px',
                  }}
                >
                  {loadSummary.totalSessionsPerWeek}
                </div>
              </div>
              <div
                style={{
                  padding: '14px',
                  borderRadius: '12px',
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                }}
              >
                <div style={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                  {t('kpiCapacity')}
                </div>
                <div
                  style={{
                    fontSize: '1.5rem',
                    fontWeight: 800,
                    color: loadSummary.overCapacityMinutes > 0 ? '#dc2626' : '#059669',
                    marginTop: '3px',
                  }}
                >
                  {loadSummary.utilizationPercent}%
                </div>
              </div>
            </div>

            {loadSummary.overCapacityMinutes > 0 && (
              <div
                role="alert"
                style={{
                  display: 'flex',
                  gap: '8px',
                  alignItems: 'flex-start',
                  padding: '11px 14px',
                  borderRadius: '12px',
                  backgroundColor: 'rgba(217, 119, 6, 0.12)',
                  border: '1px solid rgba(217, 119, 6, 0.35)',
                  color: 'var(--text-main)',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                }}
              >
                <AlertTriangle
                  size={16}
                  color="#d97706"
                  style={{ flexShrink: 0, marginTop: '2px' }}
                />
                <span>
                  {t('overCapacityWarn', {
                    extra: (loadSummary.overCapacityMinutes / 60).toFixed(1),
                    cap: loadSummary.capacityHoursPerWeek.toFixed(1),
                  })}
                </span>
              </div>
            )}

            {/* Subjects Table */}
            <section
              aria-label={t('subjectsHeading')}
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
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '10px',
                  marginBottom: '12px',
                }}
              >
                <h2
                  style={{
                    margin: 0,
                    fontSize: '1.08rem',
                    fontWeight: 700,
                    color: 'var(--text-main)',
                  }}
                >
                  {t('subjectsHeading')}
                </h2>
                <button
                  type="button"
                  onClick={addSubject}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '7px 12px',
                    borderRadius: '9px',
                    border: '1px solid #2563eb',
                    backgroundColor: 'transparent',
                    color: '#2563eb',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  <Plus size={14} />
                  {t('addSubjectBtn')}
                </button>
              </div>

              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
                  <thead>
                    <tr
                      style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left' }}
                    >
                      <th style={{ padding: '7px 6px', color: 'var(--text-muted)' }}>
                        {t('colSubject')}
                      </th>
                      <th style={{ padding: '7px 6px', color: 'var(--text-muted)', width: '82px' }}>
                        {t('colCredits')}
                      </th>
                      <th
                        style={{ padding: '7px 6px', color: 'var(--text-muted)', width: '118px' }}
                      >
                        {t('colDifficulty')}
                      </th>
                      <th
                        style={{ padding: '7px 6px', color: 'var(--text-muted)', width: '118px' }}
                      >
                        {t('colPriority')}
                      </th>
                      <th style={{ padding: '7px 6px', color: 'var(--text-muted)', width: '92px' }}>
                        {t('colExamDays')}
                      </th>
                      <th style={{ padding: '7px 6px', color: 'var(--text-muted)' }}>
                        {t('colHrsWk')}
                      </th>
                      <th style={{ padding: '7px 6px', width: '36px' }} />
                    </tr>
                  </thead>
                  <tbody>
                    {subjects.map((sub, i) => {
                      const info = loadSummary.subjects[i];
                      return (
                        <tr key={sub.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                          <td style={{ padding: '8px 6px', minWidth: '150px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                              <span
                                aria-hidden="true"
                                style={{
                                  width: '10px',
                                  height: '10px',
                                  borderRadius: '999px',
                                  backgroundColor: sub.color,
                                  flexShrink: 0,
                                }}
                              />
                              <input
                                type="text"
                                aria-label={`${t('colSubject')} ${i + 1}`}
                                value={sub.name}
                                onChange={(e) => updateSubject(sub.id, { name: e.target.value })}
                                style={inputStyle}
                              />
                            </div>
                          </td>
                          <td style={{ padding: '8px 6px' }}>
                            <input
                              type="number"
                              min={0.5}
                              max={20}
                              step="0.5"
                              aria-label={`${sub.name} ${t('colCredits')}`}
                              value={sub.credits}
                              onChange={(e) => updateSubject(sub.id, { credits: e.target.value })}
                              style={inputStyle}
                            />
                          </td>
                          <td style={{ padding: '8px 6px' }}>
                            <select
                              aria-label={`${sub.name} ${t('colDifficulty')}`}
                              value={sub.difficulty}
                              onChange={(e) =>
                                updateSubject(sub.id, { difficulty: e.target.value as Difficulty })
                              }
                              style={inputStyle}
                            >
                              <option value="easy">{t('diffEasy')}</option>
                              <option value="medium">{t('diffMedium')}</option>
                              <option value="hard">{t('diffHard')}</option>
                            </select>
                          </td>
                          <td style={{ padding: '8px 6px' }}>
                            <select
                              aria-label={`${sub.name} ${t('colPriority')}`}
                              value={sub.priority}
                              onChange={(e) =>
                                updateSubject(sub.id, { priority: e.target.value as Priority })
                              }
                              style={inputStyle}
                            >
                              <option value="normal">{t('prioNormal')}</option>
                              <option value="high">{t('prioHigh')}</option>
                              <option value="exam">{t('prioExam')}</option>
                            </select>
                          </td>
                          <td style={{ padding: '8px 6px' }}>
                            <input
                              type="number"
                              min={1}
                              max={365}
                              aria-label={`${sub.name} ${t('colExamDays')}`}
                              placeholder="—"
                              value={sub.examDays}
                              onChange={(e) => updateSubject(sub.id, { examDays: e.target.value })}
                              style={inputStyle}
                            />
                          </td>
                          <td
                            style={{
                              padding: '8px 6px',
                              fontWeight: 700,
                              color: 'var(--text-main)',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            <div>{info.weeklyHours.toFixed(1)}h</div>
                            {info.examPrepHoursUntilExam !== null && (
                              <div
                                style={{
                                  fontSize: '0.72rem',
                                  fontWeight: 500,
                                  color: 'var(--text-muted)',
                                }}
                              >
                                {info.examPrepHoursUntilExam}h {t('totalWord')}
                              </div>
                            )}
                          </td>
                          <td style={{ padding: '8px 6px' }}>
                            {subjects.length > 1 && (
                              <button
                                type="button"
                                aria-label={`${t('removeRowAria')} ${sub.name}`}
                                onClick={() => removeSubject(sub.id)}
                                style={{
                                  border: 'none',
                                  background: 'transparent',
                                  color: '#dc2626',
                                  cursor: 'pointer',
                                  padding: '3px',
                                }}
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Availability Settings */}
            <section
              aria-label={t('availabilityHeading')}
              style={{
                padding: '20px',
                borderRadius: '16px',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
              }}
            >
              <h2
                style={{
                  margin: '0 0 12px 0',
                  fontSize: '1.08rem',
                  fontWeight: 700,
                  color: 'var(--text-main)',
                }}
              >
                {t('availabilityHeading')}
              </h2>

              {/* Active Days */}
              <div style={{ marginBottom: '14px' }}>
                <div style={labelStyle}>{t('studyDaysLabel')}</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {dayShorts.map((lbl, idx) => {
                    const active = config.activeDays[idx];
                    return (
                      <button
                        key={lbl}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleDay(idx)}
                        style={{
                          padding: '7px 12px',
                          borderRadius: '9px',
                          border: active ? '1px solid #2563eb' : '1px solid var(--border-color)',
                          backgroundColor: active ? '#2563eb' : 'var(--bg-page)',
                          color: active ? '#ffffff' : 'var(--text-muted)',
                          fontSize: '0.82rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        {lbl}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                  gap: '12px',
                  marginBottom: '16px',
                }}
              >
                <div>
                  <label htmlFor="stp-start-hour" style={labelStyle}>
                    {t('startTimeLabel')}
                  </label>
                  <select
                    id="stp-start-hour"
                    value={Math.floor(config.startMinuteOfDay / 60)}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        startMinuteOfDay: Number(e.target.value) * 60,
                      }))
                    }
                    style={inputStyle}
                  >
                    {START_HOUR_OPTIONS.map((hr) => (
                      <option key={hr} value={hr}>
                        {formatMinutesToTime(hr * 60)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="stp-max-hrs" style={labelStyle}>
                    {t('maxHrsDayLabel')}
                  </label>
                  <input
                    id="stp-max-hrs"
                    type="number"
                    min={1}
                    max={14}
                    step="0.5"
                    value={config.maxMinutesPerDay / 60}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        maxMinutesPerDay: Math.round(
                          Math.max(1, Math.min(14, Number(e.target.value) || 1)) * 60
                        ),
                      }))
                    }
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label htmlFor="stp-session-min" style={labelStyle}>
                    {t('sessionLenLabel')}
                  </label>
                  <select
                    id="stp-session-min"
                    value={config.sessionMinutes}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, sessionMinutes: Number(e.target.value) }))
                    }
                    style={inputStyle}
                  >
                    {SESSION_OPTIONS.map((m) => (
                      <option key={m} value={m}>
                        {m} min
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="stp-break-min" style={labelStyle}>
                    {t('breakLenLabel')}
                  </label>
                  <select
                    id="stp-break-min"
                    value={config.breakMinutes}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, breakMinutes: Number(e.target.value) }))
                    }
                    style={inputStyle}
                  >
                    {BREAK_OPTIONS.map((m) => (
                      <option key={m} value={m}>
                        {m} min
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleGenerate(true)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '11px 20px',
                  borderRadius: '11px',
                  border: 'none',
                  backgroundColor: '#2563eb',
                  color: '#ffffff',
                  fontSize: '0.92rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <Sparkles size={16} />
                {t('generateBtn')}
              </button>
            </section>
          </div>
        )}

        {/* TAB 2: WEEKLY TIMETABLE GRID */}
        {activeTab === 'timetable' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Action Bar */}
            <div
              className="stp-no-print"
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '10px',
                padding: '14px 16px',
                borderRadius: '14px',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
              }}
            >
              <div style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-main)' }}>
                {t('scheduledLabel')}: {(totalScheduledMinutes / 60).toFixed(1)}h ({slots.length}{' '}
                {t('sessionsWord')})
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => handleGenerate(false)}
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
                  <Sparkles size={14} />
                  {t('regenerateBtn')}
                </button>
                <button
                  type="button"
                  onClick={handlePrint}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '8px 12px',
                    borderRadius: '9px',
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-page)',
                    color: 'var(--text-main)',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <Printer size={14} />
                  {t('printBtn')}
                </button>
                <button
                  type="button"
                  onClick={handleExportIcs}
                  disabled={slots.length === 0}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '8px 12px',
                    borderRadius: '9px',
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-page)',
                    color: 'var(--text-main)',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    cursor: slots.length === 0 ? 'not-allowed' : 'pointer',
                  }}
                >
                  <Download size={14} />
                  .ics
                </button>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={slots.length === 0}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '8px 12px',
                    borderRadius: '9px',
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-page)',
                    color: 'var(--text-main)',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    cursor: slots.length === 0 ? 'not-allowed' : 'pointer',
                  }}
                >
                  <Download size={14} />
                  CSV
                </button>
                <button
                  type="button"
                  onClick={handleCopySchedule}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '8px 12px',
                    borderRadius: '9px',
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-page)',
                    color: 'var(--text-main)',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {copiedKey === 'schedule' ? (
                    <Check size={14} color="#059669" />
                  ) : (
                    <Copy size={14} />
                  )}
                  {copiedKey === 'schedule' ? t('copiedBtn') : t('copyScheduleBtn')}
                </button>
              </div>
            </div>

            {unscheduledMin > 0 && (
              <div
                className="stp-no-print"
                role="note"
                style={{
                  display: 'flex',
                  gap: '8px',
                  alignItems: 'flex-start',
                  padding: '10px 14px',
                  borderRadius: '11px',
                  backgroundColor: 'rgba(217, 119, 6, 0.12)',
                  border: '1px solid rgba(217, 119, 6, 0.35)',
                  fontSize: '0.83rem',
                  color: 'var(--text-main)',
                }}
              >
                <Info size={15} color="#d97706" style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>{t('unscheduledNotice', { hrs: (unscheduledMin / 60).toFixed(1) })}</span>
              </div>
            )}

            {/* Printable Weekly Board */}
            <section
              className="stp-print-area"
              aria-label={t('tabTimetable')}
              style={{
                padding: '18px',
                borderRadius: '16px',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
              }}
            >
              <div
                className="stp-grid"
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                  gap: '10px',
                }}
              >
                {dayNames.map((dayName, dayIdx) => {
                  const list = slotsByDay[dayIdx];
                  const hrs = (dailyMinutes[dayIdx] / 60).toFixed(1);
                  return (
                    <div
                      key={dayName}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px',
                        padding: '10px',
                        borderRadius: '12px',
                        backgroundColor: 'var(--bg-page)',
                        border: '1px solid var(--border-color)',
                        minHeight: '140px',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          borderBottom: '1px solid var(--border-color)',
                          paddingBottom: '6px',
                        }}
                      >
                        <span
                          style={{
                            fontSize: '0.82rem',
                            fontWeight: 700,
                            color: 'var(--text-main)',
                          }}
                        >
                          {dayName}
                        </span>
                        <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#2563eb' }}>
                          {hrs}h
                        </span>
                      </div>

                      {list.length === 0 ? (
                        <div
                          style={{
                            fontSize: '0.76rem',
                            color: 'var(--text-muted)',
                            fontStyle: 'italic',
                          }}
                        >
                          {t('restDayLabel')}
                        </div>
                      ) : (
                        list.map((slot) => (
                          <div
                            key={slot.id}
                            style={{
                              position: 'relative',
                              padding: '8px 9px',
                              borderRadius: '9px',
                              backgroundColor: 'var(--bg-card)',
                              border: '1px solid var(--border-color)',
                              borderLeft: `4px solid ${slot.color}`,
                            }}
                          >
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'flex-start',
                                gap: '4px',
                              }}
                            >
                              <div
                                style={{
                                  fontSize: '0.7rem',
                                  fontWeight: 700,
                                  color: 'var(--text-muted)',
                                }}
                              >
                                {formatMinutesToTime(slot.startMinute)}–
                                {formatMinutesToTime(slot.startMinute + slot.durationMinutes)}
                              </div>
                              <button
                                className="stp-no-print"
                                type="button"
                                aria-label={`${t('removeRowAria')} ${slot.subjectName}`}
                                onClick={() => removeSlot(slot.id)}
                                style={{
                                  border: 'none',
                                  background: 'transparent',
                                  color: '#dc2626',
                                  cursor: 'pointer',
                                  padding: 0,
                                }}
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                            <div
                              style={{
                                fontSize: '0.82rem',
                                fontWeight: 700,
                                color: 'var(--text-main)',
                                marginTop: '2px',
                                overflowWrap: 'anywhere',
                              }}
                            >
                              {slot.subjectName}
                            </div>
                            {slot.note && (
                              <div
                                style={{
                                  fontSize: '0.72rem',
                                  color: 'var(--text-muted)',
                                  marginTop: '2px',
                                }}
                              >
                                {slot.note}
                              </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Add Custom Slot */}
            <section
              className="stp-no-print"
              aria-labelledby="stp-add-slot-heading"
              style={{
                padding: '18px',
                borderRadius: '16px',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
              }}
            >
              <h2
                id="stp-add-slot-heading"
                style={{
                  margin: '0 0 12px 0',
                  fontSize: '1.05rem',
                  fontWeight: 700,
                  color: 'var(--text-main)',
                }}
              >
                {t('addCustomSlotTitle')}
              </h2>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))',
                  gap: '10px',
                  alignItems: 'end',
                }}
              >
                <div>
                  <label htmlFor="stp-slot-day" style={labelStyle}>
                    {t('colDay')}
                  </label>
                  <select
                    id="stp-slot-day"
                    value={customDay}
                    onChange={(e) => setCustomDay(Number(e.target.value) as DayIndex)}
                    style={inputStyle}
                  >
                    {dayNames.map((dn, idx) => (
                      <option key={dn} value={idx}>
                        {dn}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="stp-slot-start" style={labelStyle}>
                    {t('colStart')}
                  </label>
                  <input
                    id="stp-slot-start"
                    type="time"
                    value={customStart}
                    onChange={(e) => setCustomStart(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label htmlFor="stp-slot-dur" style={labelStyle}>
                    {t('colMinutes')}
                  </label>
                  <input
                    id="stp-slot-dur"
                    type="number"
                    min={15}
                    max={360}
                    step={15}
                    value={customDuration}
                    onChange={(e) => setCustomDuration(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label htmlFor="stp-slot-sub" style={labelStyle}>
                    {t('colSubject')}
                  </label>
                  <select
                    id="stp-slot-sub"
                    value={customSubjectId}
                    onChange={(e) => setCustomSubjectId(e.target.value)}
                    style={inputStyle}
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="stp-slot-note" style={labelStyle}>
                    {t('colNote')}
                  </label>
                  <input
                    id="stp-slot-note"
                    type="text"
                    value={customNote}
                    onChange={(e) => setCustomNote(e.target.value)}
                    placeholder={t('notePlaceholder')}
                    style={inputStyle}
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddCustomSlot}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '5px',
                    padding: '9px 14px',
                    borderRadius: '9px',
                    border: 'none',
                    backgroundColor: '#2563eb',
                    color: '#ffffff',
                    fontSize: '0.84rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  <Plus size={14} />
                  {t('addSlotBtn')}
                </button>
              </div>
            </section>
          </div>
        )}

        {/* Reference Table */}
        <section
          className="stp-no-print"
          aria-labelledby="stp-ref-heading"
          style={{
            marginTop: '24px',
            padding: '20px',
            borderRadius: '16px',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
          }}
        >
          <h2
            id="stp-ref-heading"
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
                    {t('colDifficulty')}
                  </th>
                  <th style={{ padding: '8px 10px', color: 'var(--text-muted)' }}>
                    {t('refPerCredit')}
                  </th>
                  <th style={{ padding: '8px 10px', color: 'var(--text-muted)' }}>
                    3 {t('colCredits')}
                  </th>
                  <th style={{ padding: '8px 10px', color: 'var(--text-muted)' }}>
                    4 {t('colCredits')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {(['easy', 'medium', 'hard'] as const).map((diff) => {
                  const mult = DIFFICULTY_MULTIPLIER[diff];
                  const label =
                    diff === 'easy'
                      ? t('diffEasy')
                      : diff === 'medium'
                        ? t('diffMedium')
                        : t('diffHard');
                  return (
                    <tr key={diff} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td
                        style={{ padding: '8px 10px', fontWeight: 700, color: 'var(--text-main)' }}
                      >
                        {label}
                      </td>
                      <td style={{ padding: '8px 10px', color: 'var(--text-main)' }}>
                        {mult} hrs/wk
                      </td>
                      <td style={{ padding: '8px 10px', color: 'var(--text-main)' }}>
                        {(mult * 3).toFixed(1)} hrs/wk
                      </td>
                      <td style={{ padding: '8px 10px', color: 'var(--text-main)' }}>
                        {(mult * 4).toFixed(1)} hrs/wk
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Cross-links */}
        <div
          className="stp-no-print"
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
                { href: '/tools/attendance-calculator', label: t('linkAttendance') },
                { href: '/tools/gpa-calculator', label: t('linkGpaCalc') },
                { href: '/tools/grade-calculator', label: t('linkGradeCalc') },
                { href: '/tools/citation-generator', label: t('linkCitationGen') },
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

        {/* SEO Content + 10 FAQs */}
        <div className="stp-no-print">
          <NextStepTools currentSlug="study-timetable-planner" />
          <ToolSeoContent
            toolSlug="study-timetable-planner"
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
      </div>
    </GlobalContainer>
  );
}
