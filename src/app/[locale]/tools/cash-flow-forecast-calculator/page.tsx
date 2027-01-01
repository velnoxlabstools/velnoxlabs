'use client';

import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import { NextStepTools } from '@/features/tools/sections/NextStepTools';
import { siteConfig } from '@/config';
import {
  CURRENCIES,
  getDefaultCurrencyForLocale,
  SCENARIO_PRESETS,
  generateBaselinePeriods,
  calculateCashFlow,
  formatMoney,
  formatCompactMoney,
  buildCashFlowCsv,
  buildPeriodLabels,
  type ForecastMode,
  type ScenarioId,
  type ForecastPeriodInput,
} from './cashFlowEngine';
import {
  Calendar,
  TrendingUp,
  ShieldCheck,
  Copy,
  Check,
  Download,
  Printer,
  RotateCcw,
  Sparkles,
  ArrowRight,
  AlertTriangle,
} from 'lucide-react';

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

function triggerCsv(csv: string, filename: string) {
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
  padding: '8px 10px',
  borderRadius: '9px',
  border: '1px solid var(--border-color)',
  backgroundColor: 'var(--bg-page)',
  color: 'var(--text-main)',
  fontSize: '0.84rem',
  outline: 'none',
  boxSizing: 'border-box',
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: '0.74rem',
  fontWeight: 600,
  color: 'var(--text-muted)',
  marginBottom: '4px',
};

const cardStyle: React.CSSProperties = {
  padding: '18px',
  borderRadius: '14px',
  backgroundColor: 'var(--bg-card)',
  border: '1px solid var(--border-color)',
};

const DEFAULT_PRESET = SCENARIO_PRESETS[0];

export default function CashFlowForecastPage() {
  const t = useTranslations('ToolUI.cashFlowForecast');
  const locale = useLocale();

  const [currency, setCurrency] = useState(() => getDefaultCurrencyForLocale(locale));
  const prevLocaleRef = useRef(locale);
  useEffect(() => {
    if (prevLocaleRef.current !== locale) {
      prevLocaleRef.current = locale;
      setCurrency(getDefaultCurrencyForLocale(locale));
    }
  }, [locale]);

  const [mode, setMode] = useState<ForecastMode>('monthly');
  const [activeScenario, setActiveScenario] = useState<ScenarioId | 'custom'>('agency');
  const [openingCash, setOpeningCash] = useState(DEFAULT_PRESET.openingCash);
  const [startingInflow, setStartingInflow] = useState(DEFAULT_PRESET.startingInflow);
  const [growthPct, setGrowthPct] = useState(DEFAULT_PRESET.growthPct);
  const [fixedOut, setFixedOut] = useState(DEFAULT_PRESET.fixedOut);
  const [variablePct, setVariablePct] = useState(DEFAULT_PRESET.variablePct);
  const [otherOut, setOtherOut] = useState(DEFAULT_PRESET.otherOut);

  const [periods, setPeriods] = useState<ForecastPeriodInput[]>(() =>
    generateBaselinePeriods({
      mode: 'monthly',
      startingInflow: DEFAULT_PRESET.startingInflow,
      growthPct: DEFAULT_PRESET.growthPct,
      fixedOut: DEFAULT_PRESET.fixedOut,
      variablePct: DEFAULT_PRESET.variablePct,
      otherOut: DEFAULT_PRESET.otherOut,
      weekPrefix: 'W',
      locale,
    })
  );

  // Update month labels neatly when locale changes (preserving user amounts!)
  const prevLabelLocaleRef = useRef(locale);
  useEffect(() => {
    if (prevLabelLocaleRef.current !== locale) {
      prevLabelLocaleRef.current = locale;
      const newLabels = buildPeriodLabels(mode, t('weekShort'), locale);
      setPeriods((prev) =>
        prev.map((row, idx) => ({ ...row, label: newLabels[idx] ?? row.label }))
      );
    }
  }, [locale, mode, t]);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const flashCopied = useCallback((key: string) => {
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
  }, []);

  const fmt = useCallback(
    (amount: number) => formatMoney(amount, currency, locale),
    [currency, locale]
  );

  const fmtShort = useCallback(
    (amount: number) => formatCompactMoney(amount, currency, locale),
    [currency, locale]
  );

  const summary = useMemo(() => calculateCashFlow(openingCash, periods), [openingCash, periods]);

  const regenerateBaseline = useCallback(
    (
      nextMode: ForecastMode,
      vals: {
        startingInflow: string;
        growthPct: string;
        fixedOut: string;
        variablePct: string;
        otherOut: string;
      }
    ) => {
      setPeriods(
        generateBaselinePeriods({
          mode: nextMode,
          startingInflow: vals.startingInflow,
          growthPct: vals.growthPct,
          fixedOut: vals.fixedOut,
          variablePct: vals.variablePct,
          otherOut: vals.otherOut,
          weekPrefix: t('weekShort'),
          locale,
        })
      );
    },
    [locale, t]
  );

  const handleModeSwitch = useCallback(
    (nextMode: ForecastMode) => {
      if (nextMode === mode) return;
      setMode(nextMode);
      regenerateBaseline(nextMode, {
        startingInflow,
        growthPct,
        fixedOut,
        variablePct,
        otherOut,
      });
    },
    [mode, startingInflow, growthPct, fixedOut, variablePct, otherOut, regenerateBaseline]
  );

  const applyScenario = useCallback(
    (id: ScenarioId) => {
      const p = SCENARIO_PRESETS.find((x) => x.id === id);
      if (!p) return;
      setActiveScenario(id);
      setOpeningCash(p.openingCash);
      setStartingInflow(p.startingInflow);
      setGrowthPct(p.growthPct);
      setFixedOut(p.fixedOut);
      setVariablePct(p.variablePct);
      setOtherOut(p.otherOut);
      regenerateBaseline(mode, p);
    },
    [mode, regenerateBaseline]
  );

  const handleGenerateClick = useCallback(() => {
    regenerateBaseline(mode, {
      startingInflow,
      growthPct,
      fixedOut,
      variablePct,
      otherOut,
    });
  }, [mode, startingInflow, growthPct, fixedOut, variablePct, otherOut, regenerateBaseline]);

  const handleReset = useCallback(() => {
    setMode('monthly');
    setActiveScenario('agency');
    setOpeningCash(DEFAULT_PRESET.openingCash);
    setStartingInflow(DEFAULT_PRESET.startingInflow);
    setGrowthPct(DEFAULT_PRESET.growthPct);
    setFixedOut(DEFAULT_PRESET.fixedOut);
    setVariablePct(DEFAULT_PRESET.variablePct);
    setOtherOut(DEFAULT_PRESET.otherOut);
    regenerateBaseline('monthly', DEFAULT_PRESET);
  }, [regenerateBaseline]);

  const updatePeriod = useCallback((id: string, patch: Partial<ForecastPeriodInput>) => {
    setActiveScenario('custom');
    setPeriods((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }, []);

  const handleCopySummary = useCallback(async () => {
    const unit = mode === 'monthly' ? t('monthsUnit') : t('weeksUnit');
    const lines = [
      `${t('title')} (${summary.rows.length} ${unit})`,
      `${t('openingCashLabel')}: ${fmt(summary.openingCash)}`,
      `${t('totalInflowsLabel')}: ${fmt(summary.totalInflows)}`,
      `${t('totalOutflowsLabel')}: ${fmt(summary.totalOutflows)}`,
      `${t('kpiNetFlow')}: ${fmt(summary.netCashFlow)}`,
      `${t('kpiEndingCash')}: ${fmt(summary.endingCash)}`,
      `${t('kpiLowestCash')}: ${fmt(summary.lowestBalance)} (${summary.lowestPeriodLabel})`,
      `${t('kpiRunway')}: ${
        summary.estimatedRunwayPeriods !== null
          ? `${summary.estimatedRunwayPeriods.toFixed(1)} ${unit}`
          : t('cashPositiveBadge')
      }`,
    ];
    if (await safeCopy(lines.join('\n'))) flashCopied('summary');
  }, [summary, mode, fmt, t, flashCopied]);

  const handleExportCsv = useCallback(() => {
    const headers = [
      t('colPeriod'),
      t('colOpening'),
      t('colInflow'),
      t('colFixed'),
      t('colVariable'),
      t('colOther'),
      t('colTotalOut'),
      t('colNetCash'),
      t('colEnding'),
    ];
    const rows: Array<Array<string | number>> = summary.rows.map((r) => [
      r.label,
      Number(r.opening.toFixed(2)),
      Number(r.inflow.toFixed(2)),
      Number(r.fixedOut.toFixed(2)),
      Number(r.variableOut.toFixed(2)),
      Number(r.otherOut.toFixed(2)),
      Number(r.totalOut.toFixed(2)),
      Number(r.netCash.toFixed(2)),
      Number(r.ending.toFixed(2)),
    ]);
    rows.push([]);
    rows.push([
      t('totalsRowLabel'),
      Number(summary.openingCash.toFixed(2)),
      Number(summary.totalInflows.toFixed(2)),
      '',
      '',
      '',
      Number(summary.totalOutflows.toFixed(2)),
      Number(summary.netCashFlow.toFixed(2)),
      Number(summary.endingCash.toFixed(2)),
    ]);
    triggerCsv(
      buildCashFlowCsv(headers, rows),
      mode === 'monthly' ? 'cash-flow-forecast-12-months.csv' : 'cash-flow-forecast-13-weeks.csv'
    );
  }, [summary, mode, t]);

  // SVG Chart geometry (Inflows & Outflows bars + Ending Balance line)
  const chartW = 720;
  const chartH = 260;
  const padL = 64;
  const padR = 18;
  const padT = 20;
  const padB = 38;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const allVals = summary.rows.flatMap((r) => [r.inflow, r.totalOut, r.ending, 0]);
  const minVal = Math.min(...allVals, 0);
  const maxVal = Math.max(...allVals, 100);
  const range = maxVal - minVal || 1;
  const toY = (v: number) => padT + plotH - ((v - minVal) / range) * plotH;
  const zeroY = toY(0);
  const slotW = plotW / Math.max(summary.rows.length, 1);
  const barW = Math.max(4, Math.min(16, slotW * 0.34));
  const linePath = summary.rows
    .map((r, i) => {
      const cx = padL + i * slotW + slotW / 2;
      return `${i === 0 ? 'M' : 'L'}${cx.toFixed(1)},${toY(r.ending).toFixed(1)}`;
    })
    .join(' ');

  const scenarioLabels: Record<ScenarioId, string> = {
    agency: t('presetAgency'),
    ecommerce: t('presetEcommerce'),
    saas: t('presetSaas'),
    retail: t('presetRetail'),
  };

  const periodUnitWord = mode === 'monthly' ? t('monthsUnit') : t('weeksUnit');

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
          item: `${baseOrigin}${localePrefix}/tools/cash-flow-forecast-calculator`,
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
          @page { margin: 12mm; size: landscape; }
          header, nav, footer, .cf-no-print { display: none !important; }
          body { background: #ffffff !important; }
        }
      `}</style>

      <div style={{ paddingTop: 'var(--space-8)', paddingBottom: 'var(--space-16)' }}>
        {/* HERO */}
        <header
          className="cf-no-print"
          style={{
            textAlign: 'center',
            marginBottom: 'var(--space-6)',
            maxWidth: '52rem',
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
        <div
          className="cf-no-print"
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

        {/* Toolbar */}
        <section
          className="cf-no-print"
          style={{
            ...cardStyle,
            padding: '12px 16px',
            marginBottom: '16px',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px' }}>
            <div style={{ display: 'inline-flex', gap: '6px' }}>
              {(
                [
                  { id: 'monthly', icon: Calendar, label: t('modeMonthly') },
                  { id: 'weekly', icon: TrendingUp, label: t('modeWeekly') },
                ] as const
              ).map((m) => {
                const Icon = m.icon;
                const active = mode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleModeSwitch(m.id)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '7px 11px',
                      borderRadius: '9px',
                      border: active ? '1px solid #2563eb' : '1px solid var(--border-color)',
                      backgroundColor: active ? '#2563eb' : 'var(--bg-page)',
                      color: active ? '#ffffff' : 'var(--text-main)',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    <Icon size={14} />
                    {m.label}
                  </button>
                );
              })}
            </div>
            <select
              aria-label={t('currencyLabel')}
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              style={{ ...inputStyle, width: 'auto', padding: '6px 9px' }}
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            <button
              type="button"
              onClick={() => window.print()}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '7px 12px',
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
              {t('printPdfBtn')}
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '7px 12px',
                borderRadius: '9px',
                border: 'none',
                backgroundColor: '#2563eb',
                color: '#ffffff',
                fontSize: '0.8rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <Download size={14} />
              {t('exportCsvBtn')}
            </button>
            <button
              type="button"
              onClick={handleCopySummary}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '7px 12px',
                borderRadius: '9px',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--bg-page)',
                color: 'var(--text-main)',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {copiedKey === 'summary' ? <Check size={14} color="#059669" /> : <Copy size={14} />}
              {copiedKey === 'summary' ? t('copiedBtn') : t('copyBtn')}
            </button>
            <button
              type="button"
              onClick={handleReset}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '7px 11px',
                borderRadius: '9px',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--bg-page)',
                color: 'var(--text-muted)',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <RotateCcw size={13} />
              {t('resetBtn')}
            </button>
          </div>
        </section>

        {/* Presets & Baseline Generator */}
        <section className="cf-no-print" style={{ ...cardStyle, marginBottom: '16px' }}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '10px',
              marginBottom: '12px',
            }}
          >
            <h2
              style={{ margin: 0, fontSize: '1.02rem', fontWeight: 700, color: 'var(--text-main)' }}
            >
              {t('assumptionsHeading')}
            </h2>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px' }}>
              {SCENARIO_PRESETS.map((p) => {
                const active = activeScenario === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyScenario(p.id)}
                    style={{
                      padding: '5px 10px',
                      borderRadius: '999px',
                      border: active ? '1px solid #2563eb' : '1px solid var(--border-color)',
                      backgroundColor: active ? 'rgba(37, 99, 235, 0.14)' : 'var(--bg-page)',
                      color: active ? '#2563eb' : 'var(--text-main)',
                      fontSize: '0.76rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {scenarioLabels[p.id]}
                  </button>
                );
              })}
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
              gap: '10px',
              alignItems: 'end',
            }}
          >
            <div>
              <label htmlFor="cf-open" style={labelStyle}>
                {t('openingCashLabel')} ({currency})
              </label>
              <input
                id="cf-open"
                type="number"
                step="any"
                value={openingCash}
                onChange={(e) => setOpeningCash(e.target.value)}
                style={inputStyle}
              />
            </div>
            <div>
              <label htmlFor="cf-in" style={labelStyle}>
                {t('startInflowLabel')}
              </label>
              <input
                id="cf-in"
                type="number"
                min={0}
                step="any"
                value={startingInflow}
                onChange={(e) => setStartingInflow(e.target.value)}
                style={inputStyle}
              />
            </div>
            <div>
              <label htmlFor="cf-grow" style={labelStyle}>
                {t('growthPctLabel')}
              </label>
              <input
                id="cf-grow"
                type="number"
                step="0.5"
                value={growthPct}
                onChange={(e) => setGrowthPct(e.target.value)}
                style={inputStyle}
              />
            </div>
            <div>
              <label htmlFor="cf-fix" style={labelStyle}>
                {t('fixedBaseLabel')}
              </label>
              <input
                id="cf-fix"
                type="number"
                min={0}
                step="any"
                value={fixedOut}
                onChange={(e) => setFixedOut(e.target.value)}
                style={inputStyle}
              />
            </div>
            <div>
              <label htmlFor="cf-var" style={labelStyle}>
                {t('variablePctLabel')}
              </label>
              <input
                id="cf-var"
                type="number"
                min={0}
                max={200}
                step="1"
                value={variablePct}
                onChange={(e) => setVariablePct(e.target.value)}
                style={inputStyle}
              />
            </div>
            <div>
              <label htmlFor="cf-other" style={labelStyle}>
                {t('otherBaseLabel')}
              </label>
              <input
                id="cf-other"
                type="number"
                min={0}
                step="any"
                value={otherOut}
                onChange={(e) => setOtherOut(e.target.value)}
                style={inputStyle}
              />
            </div>
            <button
              type="button"
              onClick={handleGenerateClick}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '5px',
                padding: '9px 12px',
                borderRadius: '9px',
                border: '1px solid #2563eb',
                backgroundColor: 'rgba(37, 99, 235, 0.1)',
                color: '#2563eb',
                fontSize: '0.8rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <Sparkles size={14} />
              {t('generateBtn')}
            </button>
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '7px' }}>
            {t('baselineHint')}
          </div>
        </section>

        {/* KPI Cards */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))',
            gap: '12px',
            marginBottom: '16px',
          }}
        >
          {[
            {
              label: t('kpiEndingCash'),
              value: fmt(summary.endingCash),
              sub: `${t('openingCashLabel')}: ${fmt(summary.openingCash)}`,
              color: summary.endingCash >= 0 ? '#059669' : '#dc2626',
            },
            {
              label: t('kpiNetFlow'),
              value: fmt(summary.netCashFlow),
              sub: `${t('avgPerPeriodLabel')}: ${fmt(summary.avgNetPerPeriod)}`,
              color: summary.netCashFlow >= 0 ? '#2563eb' : '#dc2626',
            },
            {
              label: t('kpiLowestCash'),
              value: fmt(summary.lowestBalance),
              sub: `${t('lowestInLabel')}: ${summary.lowestPeriodLabel}`,
              color: summary.lowestBalance >= 0 ? 'var(--text-main)' : '#dc2626',
            },
            {
              label: t('kpiRunway'),
              value:
                summary.estimatedRunwayPeriods !== null
                  ? `${summary.estimatedRunwayPeriods.toFixed(1)} ${periodUnitWord}`
                  : t('cashPositiveBadge'),
              sub:
                summary.firstDeficitLabel !== null
                  ? `${t('firstDeficitLabel')}: ${summary.firstDeficitLabel}`
                  : t('noDeficitSub'),
              color: summary.deficitCount > 0 ? '#dc2626' : '#059669',
            },
          ].map((kpi) => (
            <div key={kpi.label} style={{ ...cardStyle, padding: '15px 16px' }}>
              <div style={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                {kpi.label}
              </div>
              <div
                style={{
                  fontSize: '1.3rem',
                  fontWeight: 800,
                  color: kpi.color,
                  marginTop: '4px',
                  lineHeight: 1.2,
                }}
              >
                {kpi.value}
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '3px' }}>
                {kpi.sub}
              </div>
            </div>
          ))}
        </div>

        {summary.deficitCount > 0 && (
          <div
            role="alert"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 14px',
              marginBottom: '16px',
              borderRadius: '10px',
              backgroundColor: 'rgba(220, 38, 38, 0.1)',
              border: '1px solid rgba(220, 38, 38, 0.35)',
              color: '#dc2626',
              fontSize: '0.84rem',
              fontWeight: 600,
            }}
          >
            <AlertTriangle size={16} style={{ flexShrink: 0 }} />
            {t('deficitWarning')} ({summary.deficitCount} / {summary.rows.length},{' '}
            {summary.firstDeficitLabel})
          </div>
        )}

        {/* Pure SVG Forecast Chart */}
        <section style={{ ...cardStyle, marginBottom: '16px' }}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '10px',
              marginBottom: '10px',
            }}
          >
            <h2
              style={{ margin: 0, fontSize: '1.03rem', fontWeight: 700, color: 'var(--text-main)' }}
            >
              {t('chartHeading')}
            </h2>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', fontSize: '0.76rem' }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  color: 'var(--text-main)',
                }}
              >
                <span
                  style={{
                    width: '10px',
                    height: '10px',
                    borderRadius: '2px',
                    backgroundColor: '#10b981',
                  }}
                />
                {t('colInflow')}
              </span>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  color: 'var(--text-main)',
                }}
              >
                <span
                  style={{
                    width: '10px',
                    height: '10px',
                    borderRadius: '2px',
                    backgroundColor: '#ef4444',
                  }}
                />
                {t('colTotalOut')}
              </span>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  color: 'var(--text-main)',
                }}
              >
                <span
                  style={{
                    width: '14px',
                    height: '3px',
                    borderRadius: '2px',
                    backgroundColor: '#2563eb',
                  }}
                />
                {t('colEnding')}
              </span>
            </div>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <svg
              role="img"
              aria-label={t('chartAria')}
              viewBox={`0 0 ${chartW} ${chartH}`}
              style={{ width: '100%', minWidth: '520px', height: 'auto', display: 'block' }}
            >
              {/* Grid lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((f) => {
                const v = minVal + range * f;
                const y = toY(v);
                return (
                  <g key={f}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={chartW - padR}
                      y2={y}
                      stroke="currentColor"
                      strokeOpacity="0.12"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={padL - 8}
                      y={y + 4}
                      textAnchor="end"
                      fill="currentColor"
                      fillOpacity="0.6"
                      fontSize="10"
                    >
                      {fmtShort(v)}
                    </text>
                  </g>
                );
              })}
              {/* Zero line */}
              <line
                x1={padL}
                y1={zeroY}
                x2={chartW - padR}
                y2={zeroY}
                stroke="#6b7280"
                strokeWidth="1.2"
              />

              {/* Bars */}
              {summary.rows.map((r, i) => {
                const cx = padL + i * slotW + slotW / 2;
                const inTop = toY(r.inflow);
                const outTop = toY(r.totalOut);
                return (
                  <g key={r.id}>
                    <rect
                      x={cx - barW - 1}
                      y={inTop}
                      width={barW}
                      height={Math.max(0, zeroY - inTop)}
                      fill="#10b981"
                      fillOpacity="0.75"
                      rx="2"
                    >
                      <title>{`${r.label} — ${t('colInflow')}: ${fmt(r.inflow)}`}</title>
                    </rect>
                    <rect
                      x={cx + 1}
                      y={outTop}
                      width={barW}
                      height={Math.max(0, zeroY - outTop)}
                      fill="#ef4444"
                      fillOpacity="0.72"
                      rx="2"
                    >
                      <title>{`${r.label} — ${t('colTotalOut')}: ${fmt(r.totalOut)}`}</title>
                    </rect>
                    <text
                      x={cx}
                      y={chartH - 14}
                      textAnchor="middle"
                      fill="currentColor"
                      fillOpacity="0.7"
                      fontSize="10"
                    >
                      {r.label}
                    </text>
                  </g>
                );
              })}

              {/* Ending Balance Line */}
              <path
                d={linePath}
                fill="none"
                stroke="#2563eb"
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {summary.rows.map((r, i) => {
                const cx = padL + i * slotW + slotW / 2;
                const cy = toY(r.ending);
                return (
                  <circle
                    key={`pt-${r.id}`}
                    cx={cx}
                    cy={cy}
                    r="3.5"
                    fill={r.ending < 0 ? '#dc2626' : '#2563eb'}
                    stroke="#ffffff"
                    strokeWidth="1.2"
                  >
                    <title>{`${r.label} — ${t('colEnding')}: ${fmt(r.ending)}`}</title>
                  </circle>
                );
              })}
            </svg>
          </div>
        </section>

        {/* Editable Forecast Schedule Table */}
        <section style={cardStyle}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '8px',
              marginBottom: '12px',
            }}
          >
            <h2
              style={{ margin: 0, fontSize: '1.03rem', fontWeight: 700, color: 'var(--text-main)' }}
            >
              {t('tableHeading')}
            </h2>
            <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
              {t('tableHint')}
            </span>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left' }}>
                  <th style={{ padding: '7px 6px', color: 'var(--text-muted)' }}>
                    {t('colPeriod')}
                  </th>
                  <th
                    style={{ padding: '7px 6px', color: 'var(--text-muted)', textAlign: 'right' }}
                  >
                    {t('colOpening')}
                  </th>
                  <th style={{ padding: '7px 6px', color: 'var(--text-muted)', width: '106px' }}>
                    {t('colInflow')}
                  </th>
                  <th style={{ padding: '7px 6px', color: 'var(--text-muted)', width: '100px' }}>
                    {t('colFixed')}
                  </th>
                  <th style={{ padding: '7px 6px', color: 'var(--text-muted)', width: '100px' }}>
                    {t('colVariable')}
                  </th>
                  <th style={{ padding: '7px 6px', color: 'var(--text-muted)', width: '96px' }}>
                    {t('colOther')}
                  </th>
                  <th
                    style={{ padding: '7px 6px', color: 'var(--text-muted)', textAlign: 'right' }}
                  >
                    {t('colNetCash')}
                  </th>
                  <th
                    style={{ padding: '7px 6px', color: 'var(--text-muted)', textAlign: 'right' }}
                  >
                    {t('colEnding')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {periods.map((row, idx) => {
                  const res = summary.rows[idx];
                  return (
                    <tr
                      key={row.id}
                      style={{
                        borderBottom: '1px solid var(--border-color)',
                        backgroundColor: res.ending < 0 ? 'rgba(220, 38, 38, 0.05)' : 'transparent',
                      }}
                    >
                      <td style={{ padding: '6px', fontWeight: 700, whiteSpace: 'nowrap' }}>
                        {row.label}
                      </td>
                      <td
                        style={{
                          padding: '6px',
                          textAlign: 'right',
                          whiteSpace: 'nowrap',
                          color: 'var(--text-muted)',
                        }}
                      >
                        {fmt(res.opening)}
                      </td>
                      <td style={{ padding: '6px' }}>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          aria-label={`${row.label} ${t('colInflow')}`}
                          value={row.inflow}
                          onChange={(e) => updatePeriod(row.id, { inflow: e.target.value })}
                          style={inputStyle}
                        />
                      </td>
                      <td style={{ padding: '6px' }}>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          aria-label={`${row.label} ${t('colFixed')}`}
                          value={row.fixedOut}
                          onChange={(e) => updatePeriod(row.id, { fixedOut: e.target.value })}
                          style={inputStyle}
                        />
                      </td>
                      <td style={{ padding: '6px' }}>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          aria-label={`${row.label} ${t('colVariable')}`}
                          value={row.variableOut}
                          onChange={(e) => updatePeriod(row.id, { variableOut: e.target.value })}
                          style={inputStyle}
                        />
                      </td>
                      <td style={{ padding: '6px' }}>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          aria-label={`${row.label} ${t('colOther')}`}
                          value={row.otherOut}
                          onChange={(e) => updatePeriod(row.id, { otherOut: e.target.value })}
                          style={inputStyle}
                        />
                      </td>
                      <td
                        style={{
                          padding: '6px',
                          textAlign: 'right',
                          fontWeight: 700,
                          whiteSpace: 'nowrap',
                          color: res.netCash >= 0 ? '#059669' : '#dc2626',
                        }}
                      >
                        {res.netCash >= 0 ? '+' : ''}
                        {fmt(res.netCash)}
                      </td>
                      <td
                        style={{
                          padding: '6px',
                          textAlign: 'right',
                          fontWeight: 800,
                          whiteSpace: 'nowrap',
                          color: res.ending >= 0 ? '#2563eb' : '#dc2626',
                        }}
                      >
                        {fmt(res.ending)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr style={{ borderTop: '2px solid var(--border-color)', fontWeight: 800 }}>
                  <td style={{ padding: '9px 6px' }}>{t('totalsRowLabel')}</td>
                  <td style={{ padding: '9px 6px', textAlign: 'right' }}>
                    {fmt(summary.openingCash)}
                  </td>
                  <td style={{ padding: '9px 6px', color: '#059669' }}>
                    {fmt(summary.totalInflows)}
                  </td>
                  <td
                    colSpan={3}
                    style={{ padding: '9px 6px', textAlign: 'center', color: '#dc2626' }}
                  >
                    {t('colTotalOut')}: {fmt(summary.totalOutflows)}
                  </td>
                  <td
                    style={{
                      padding: '9px 6px',
                      textAlign: 'right',
                      color: summary.netCashFlow >= 0 ? '#059669' : '#dc2626',
                    }}
                  >
                    {fmt(summary.netCashFlow)}
                  </td>
                  <td
                    style={{
                      padding: '9px 6px',
                      textAlign: 'right',
                      color: summary.endingCash >= 0 ? '#2563eb' : '#dc2626',
                    }}
                  >
                    {fmt(summary.endingCash)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        {/* Cross-links */}
        <div className="cf-no-print" style={{ ...cardStyle, marginTop: '24px' }}>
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
                { href: '/tools/break-even-point-calculator', label: t('linkBreakEvenCalc') },
                { href: '/tools/ecommerce-profit-calculator', label: t('linkEcomCalc') },
                { href: '/tools/profit-margin-markup-calculator', label: t('linkMarginCalc') },
                { href: '/tools/quotation-estimate-generator', label: t('linkQuoteGen') },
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
        <div className="cf-no-print">
          <NextStepTools currentSlug="cash-flow-forecast-calculator" />
          <ToolSeoContent
            toolSlug="cash-flow-forecast-calculator"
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
