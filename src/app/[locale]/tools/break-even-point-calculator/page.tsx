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
  calculateSingleBreakEven,
  buildBreakEvenSeries,
  calculateMultiProductBreakEven,
  formatMoney,
  buildBreakEvenCsv,
  type MixProductInput,
} from './breakEvenEngine';
import {
  TrendingUp,
  Layers,
  ShieldCheck,
  Copy,
  Check,
  Download,
  Printer,
  RotateCcw,
  Plus,
  Trash2,
  ArrowRight,
  AlertTriangle,
} from 'lucide-react';

type ActiveTab = 'single' | 'multi';
const TAB_IDS: ActiveTab[] = ['single', 'multi'];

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
  padding: '9px 11px',
  borderRadius: '10px',
  border: '1px solid var(--border-color)',
  backgroundColor: 'var(--bg-page)',
  color: 'var(--text-main)',
  fontSize: '0.88rem',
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

const cardStyle: React.CSSProperties = {
  padding: '20px',
  borderRadius: '16px',
  backgroundColor: 'var(--bg-card)',
  border: '1px solid var(--border-color)',
};

export default function BreakEvenPointPage() {
  const t = useTranslations('ToolUI.breakEvenPoint');
  const locale = useLocale();

  const idRef = useRef(100);
  const nextId = useCallback((prefix: string) => {
    idRef.current += 1;
    return `${prefix}-${idRef.current}`;
  }, []);

  const [activeTab, setActiveTab] = useState<ActiveTab>('single');
  const [currency, setCurrency] = useState(() => getDefaultCurrencyForLocale(locale));
  const prevLocaleRef = useRef(locale);
  useEffect(() => {
    if (prevLocaleRef.current !== locale) {
      prevLocaleRef.current = locale;
      setCurrency(getDefaultCurrencyForLocale(locale));
    }
  }, [locale]);

  // Single-product state
  const [fixedCosts, setFixedCosts] = useState('12000');
  const [nonCashFixed, setNonCashFixed] = useState('2000');
  const [pricePerUnit, setPricePerUnit] = useState('60');
  const [variableCostPerUnit, setVariableCostPerUnit] = useState('25');
  const [targetProfit, setTargetProfit] = useState('5000');
  const [plannedUnits, setPlannedUnits] = useState('500');

  // Multi-product state
  const [mixFixed, setMixFixed] = useState('24000');
  const [mixItems, setMixItems] = useState<MixProductInput[]>(() => [
    { id: 'mp-1', name: t('sampleProd1'), price: '50', variableCost: '20', mixPercent: '50' },
    { id: 'mp-2', name: t('sampleProd2'), price: '120', variableCost: '60', mixPercent: '30' },
    { id: 'mp-3', name: t('sampleProd3'), price: '25', variableCost: '10', mixPercent: '20' },
  ]);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const flashCopied = useCallback((key: string) => {
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
  }, []);

  const fmt = useCallback(
    (amount: number) => formatMoney(amount, currency, locale),
    [currency, locale]
  );

  const single = useMemo(
    () =>
      calculateSingleBreakEven({
        fixedCosts,
        nonCashFixed,
        pricePerUnit,
        variableCostPerUnit,
        targetProfit,
        plannedUnits,
      }),
    [fixedCosts, nonCashFixed, pricePerUnit, variableCostPerUnit, targetProfit, plannedUnits]
  );

  const series = useMemo(() => buildBreakEvenSeries(single, 6), [single]);

  const multi = useMemo(
    () => calculateMultiProductBreakEven(mixFixed, mixItems),
    [mixFixed, mixItems]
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
    document.getElementById(`be-tab-${nextTab}`)?.focus();
  }, []);

  const handleCopySingle = useCallback(async () => {
    const lines = [
      t('title'),
      `${t('kpiBeUnits')}: ${single.possible ? single.breakEvenUnitsCeil : '—'}`,
      `${t('kpiBeRevenue')}: ${single.possible ? fmt(single.breakEvenRevenue) : '—'}`,
      `${t('kpiCm')}: ${fmt(single.contributionMargin)} (${single.cmRatioPercent.toFixed(1)}%)`,
      `${t('kpiCashBe')}: ${single.possible ? single.cashBreakEvenUnitsCeil : '—'}`,
      `${t('kpiTargetUnits')}: ${single.possible ? single.targetProfitUnitsCeil : '—'}`,
      `${t('kpiMos')}: ${single.possible ? `${single.marginOfSafetyPercent.toFixed(1)}%` : '—'}`,
    ];
    if (await safeCopy(lines.join('\n'))) flashCopied('single');
  }, [single, fmt, t, flashCopied]);

  const handleResetSingle = useCallback(() => {
    setFixedCosts('12000');
    setNonCashFixed('2000');
    setPricePerUnit('60');
    setVariableCostPerUnit('25');
    setTargetProfit('5000');
    setPlannedUnits('500');
  }, []);

  const handleExportSingleCsv = useCallback(() => {
    const csv = buildBreakEvenCsv(
      [t('colUnits'), t('colRevenue'), t('colTotalCost'), t('fixedCostsLabel'), t('colProfit')],
      series.map((p) => [
        p.units,
        Number(p.revenue.toFixed(2)),
        Number(p.totalCost.toFixed(2)),
        Number(p.fixedCost.toFixed(2)),
        Number(p.profit.toFixed(2)),
      ])
    );
    triggerCsv(csv, 'break-even-analysis.csv');
  }, [series, t]);

  const handleExportMultiCsv = useCallback(() => {
    const csv = buildBreakEvenCsv(
      [
        t('colProduct'),
        t('priceLabel'),
        t('varCostLabel'),
        t('mixPctLabel'),
        t('cmUnitCol'),
        t('beUnitsCol'),
        t('beRevCol'),
      ],
      multi.products.map((p) => [
        p.name,
        p.price,
        p.variableCost,
        `${(p.normalizedShare * 100).toFixed(1)}%`,
        Number(p.unitCm.toFixed(2)),
        p.breakEvenUnits,
        Number(p.breakEvenRevenue.toFixed(2)),
      ])
    );
    triggerCsv(csv, 'multi-product-break-even.csv');
  }, [multi, t]);

  const updateMix = useCallback((id: string, patch: Partial<MixProductInput>) => {
    setMixItems((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }, []);

  const addMix = useCallback(() => {
    const id = nextId('mp');
    setMixItems((prev) => [
      ...prev,
      {
        id,
        name: `${t('productWord')} ${prev.length + 1}`,
        price: '40',
        variableCost: '15',
        mixPercent: '0',
      },
    ]);
  }, [nextId, t]);

  const removeMix = useCallback((id: string) => {
    setMixItems((prev) => (prev.length <= 1 ? prev : prev.filter((r) => r.id !== id)));
  }, []);

  // SVG Chart dimensions
  const chartW = 640;
  const chartH = 260;
  const padL = 62;
  const padR = 20;
  const padT = 18;
  const padB = 34;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const maxUnitsChart = series[series.length - 1]?.units || 10;
  const maxMoneyChart = Math.max(
    ...series.map((p) => Math.max(p.revenue, p.totalCost, p.fixedCost)),
    100
  );
  const toX = (u: number) => padL + (u / maxUnitsChart) * plotW;
  const toY = (m: number) => padT + plotH - (m / maxMoneyChart) * plotH;

  const revPath = series
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${toX(p.units).toFixed(1)},${toY(p.revenue).toFixed(1)}`)
    .join(' ');
  const costPath = series
    .map(
      (p, i) => `${i === 0 ? 'M' : 'L'}${toX(p.units).toFixed(1)},${toY(p.totalCost).toFixed(1)}`
    )
    .join(' ');
  const fixedY = toY(single.fixedCosts);
  const showCross =
    single.possible &&
    single.breakEvenUnitsExact <= maxUnitsChart &&
    single.breakEvenRevenue <= maxMoneyChart;
  const crossX = toX(single.breakEvenUnitsExact);
  const crossY = toY(single.breakEvenRevenue);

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
          item: `${baseOrigin}${localePrefix}/tools/break-even-point-calculator`,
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
          header, nav, footer, .be-no-print { display: none !important; }
          body { background: #ffffff !important; }
        }
      `}</style>

      <div style={{ paddingTop: 'var(--space-8)', paddingBottom: 'var(--space-16)' }}>
        {/* HERO */}
        <header
          className="be-no-print"
          style={{
            textAlign: 'center',
            marginBottom: 'var(--space-6)',
            maxWidth: '49rem',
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
          className="be-no-print"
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

        {/* Currency & Print Bar */}
        <section
          className="be-no-print"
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
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <label
              htmlFor="be-currency"
              style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-main)' }}
            >
              {t('currencyLabel')}:
            </label>
            <select
              id="be-currency"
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
        </section>

        {/* Tabs */}
        <div
          className="be-no-print"
          role="tablist"
          aria-label={t('tabsAria')}
          style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '16px' }}
        >
          {(
            [
              { id: 'single', icon: TrendingUp, label: t('tabSingle') },
              { id: 'multi', icon: Layers, label: t('tabMulti') },
            ] as const
          ).map((tab, idx) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`be-tab-${tab.id}`}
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

        {/* TAB 1: SINGLE PRODUCT */}
        {activeTab === 'single' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <section style={cardStyle}>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
                  gap: '12px',
                  marginBottom: '18px',
                }}
              >
                <div>
                  <label htmlFor="be-fixed" style={labelStyle}>
                    {t('fixedCostsLabel')}
                  </label>
                  <input
                    id="be-fixed"
                    type="number"
                    min={0}
                    step="any"
                    value={fixedCosts}
                    onChange={(e) => setFixedCosts(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label htmlFor="be-noncash" style={labelStyle}>
                    {t('nonCashLabel')}
                  </label>
                  <input
                    id="be-noncash"
                    type="number"
                    min={0}
                    step="any"
                    value={nonCashFixed}
                    onChange={(e) => setNonCashFixed(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label htmlFor="be-price" style={labelStyle}>
                    {t('priceLabel')}
                  </label>
                  <input
                    id="be-price"
                    type="number"
                    min={0}
                    step="any"
                    value={pricePerUnit}
                    onChange={(e) => setPricePerUnit(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label htmlFor="be-var" style={labelStyle}>
                    {t('varCostLabel')}
                  </label>
                  <input
                    id="be-var"
                    type="number"
                    min={0}
                    step="any"
                    value={variableCostPerUnit}
                    onChange={(e) => setVariableCostPerUnit(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label htmlFor="be-target" style={labelStyle}>
                    {t('targetProfitLabel')}
                  </label>
                  <input
                    id="be-target"
                    type="number"
                    min={0}
                    step="any"
                    value={targetProfit}
                    onChange={(e) => setTargetProfit(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label htmlFor="be-planned" style={labelStyle}>
                    {t('plannedUnitsLabel')}
                  </label>
                  <input
                    id="be-planned"
                    type="number"
                    min={0}
                    step="1"
                    value={plannedUnits}
                    onChange={(e) => setPlannedUnits(e.target.value)}
                    style={inputStyle}
                  />
                </div>
              </div>

              {!single.possible && (
                <div
                  role="alert"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '10px 14px',
                    borderRadius: '10px',
                    backgroundColor: 'rgba(220, 38, 38, 0.1)',
                    border: '1px solid rgba(220, 38, 38, 0.35)',
                    color: '#dc2626',
                    fontSize: '0.84rem',
                    fontWeight: 600,
                    marginBottom: '14px',
                  }}
                >
                  <AlertTriangle size={15} />
                  <span>{t('impossibleWarning')}</span>
                </div>
              )}

              {/* KPI Cards */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(155px, 1fr))',
                  gap: '12px',
                  marginBottom: '14px',
                }}
              >
                {[
                  {
                    label: t('kpiBeUnits'),
                    value: single.possible ? single.breakEvenUnitsCeil.toLocaleString(locale) : '—',
                    color: '#2563eb',
                  },
                  {
                    label: t('kpiBeRevenue'),
                    value: single.possible ? fmt(single.breakEvenRevenue) : '—',
                    color: '#059669',
                  },
                  {
                    label: t('kpiCm'),
                    value: `${fmt(single.contributionMargin)} (${single.cmRatioPercent.toFixed(1)}%)`,
                    color: single.possible ? 'var(--text-main)' : '#dc2626',
                  },
                  {
                    label: t('kpiCashBe'),
                    value: single.possible
                      ? single.cashBreakEvenUnitsCeil.toLocaleString(locale)
                      : '—',
                    color: 'var(--text-main)',
                  },
                  {
                    label: t('kpiTargetUnits'),
                    value: single.possible
                      ? single.targetProfitUnitsCeil.toLocaleString(locale)
                      : '—',
                    color: '#7c3aed',
                  },
                  {
                    label: t('kpiMos'),
                    value: single.possible ? `${single.marginOfSafetyPercent.toFixed(1)}%` : '—',
                    color: single.marginOfSafetyPercent >= 0 ? '#059669' : '#dc2626',
                  },
                ].map((k) => (
                  <div
                    key={k.label}
                    style={{
                      padding: '12px',
                      borderRadius: '12px',
                      backgroundColor: 'var(--bg-page)',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    <div
                      style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)' }}
                    >
                      {k.label}
                    </div>
                    <div
                      style={{
                        fontSize: '1.18rem',
                        fontWeight: 800,
                        color: k.color,
                        marginTop: '3px',
                      }}
                    >
                      {k.value}
                    </div>
                  </div>
                ))}
              </div>

              <div
                className="be-no-print"
                style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}
              >
                <button
                  type="button"
                  onClick={handleCopySingle}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '8px 14px',
                    borderRadius: '10px',
                    border: 'none',
                    backgroundColor: copiedKey === 'single' ? '#047857' : '#2563eb',
                    color: '#ffffff',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {copiedKey === 'single' ? <Check size={14} /> : <Copy size={14} />}
                  {copiedKey === 'single' ? t('copiedBtn') : t('copyBtn')}
                </button>
                <button
                  type="button"
                  onClick={handleExportSingleCsv}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '8px 13px',
                    borderRadius: '10px',
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-page)',
                    color: 'var(--text-main)',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <Download size={14} />
                  Excel CSV
                </button>
                <button
                  type="button"
                  onClick={handleResetSingle}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '8px 13px',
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

            {/* Pure SVG Break-Even Chart */}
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
                  style={{
                    margin: 0,
                    fontSize: '1.1rem',
                    fontWeight: 700,
                    color: 'var(--text-main)',
                  }}
                >
                  {t('chartHeading')}
                </h2>
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '12px',
                    fontSize: '0.76rem',
                    color: 'var(--text-muted)',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    <span
                      style={{
                        width: '12px',
                        height: '3px',
                        backgroundColor: '#059669',
                        display: 'inline-block',
                      }}
                    />
                    {t('colRevenue')}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    <span
                      style={{
                        width: '12px',
                        height: '3px',
                        backgroundColor: '#dc2626',
                        display: 'inline-block',
                      }}
                    />
                    {t('colTotalCost')}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    <span
                      style={{
                        width: '12px',
                        height: '2px',
                        borderTop: '2px dashed #64748b',
                        display: 'inline-block',
                      }}
                    />
                    {t('fixedCostsLabel')}
                  </span>
                </div>
              </div>
              <div style={{ overflowX: 'auto' }}>
                <svg
                  viewBox={`0 0 ${chartW} ${chartH}`}
                  role="img"
                  aria-label={t('chartHeading')}
                  style={{
                    width: '100%',
                    maxWidth: '720px',
                    height: 'auto',
                    display: 'block',
                    margin: '0 auto',
                  }}
                >
                  {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                    const y = padT + plotH * (1 - frac);
                    const val = maxMoneyChart * frac;
                    return (
                      <g key={frac}>
                        <line
                          x1={padL}
                          y1={y}
                          x2={chartW - padR}
                          y2={y}
                          stroke="var(--border-color)"
                          strokeWidth="1"
                        />
                        <text
                          x={padL - 8}
                          y={y + 4}
                          textAnchor="end"
                          fontSize="10"
                          fill="var(--text-muted)"
                        >
                          {Math.round(val).toLocaleString(locale)}
                        </text>
                      </g>
                    );
                  })}
                  {series.map((p) => (
                    <text
                      key={p.units}
                      x={toX(p.units)}
                      y={chartH - 12}
                      textAnchor="middle"
                      fontSize="10"
                      fill="var(--text-muted)"
                    >
                      {p.units}
                    </text>
                  ))}
                  <line
                    x1={padL}
                    y1={fixedY}
                    x2={chartW - padR}
                    y2={fixedY}
                    stroke="#64748b"
                    strokeWidth="2"
                    strokeDasharray="5 4"
                  />
                  <path d={costPath} fill="none" stroke="#dc2626" strokeWidth="2.5" />
                  <path d={revPath} fill="none" stroke="#059669" strokeWidth="2.5" />
                  {showCross && (
                    <g>
                      <line
                        x1={crossX}
                        y1={crossY}
                        x2={crossX}
                        y2={padT + plotH}
                        stroke="#2563eb"
                        strokeWidth="1.5"
                        strokeDasharray="3 3"
                      />
                      <circle
                        cx={crossX}
                        cy={crossY}
                        r="5.5"
                        fill="#2563eb"
                        stroke="#ffffff"
                        strokeWidth="2"
                      />
                    </g>
                  )}
                </svg>
              </div>
            </section>

            {/* Cost & Revenue Schedule Table */}
            <section style={cardStyle}>
              <h2
                style={{
                  margin: '0 0 12px 0',
                  fontSize: '1.1rem',
                  fontWeight: 700,
                  color: 'var(--text-main)',
                }}
              >
                {t('tableHeading')}
              </h2>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
                  <thead>
                    <tr
                      style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left' }}
                    >
                      <th style={{ padding: '8px 10px', color: 'var(--text-muted)' }}>
                        {t('colUnits')}
                      </th>
                      <th
                        style={{
                          padding: '8px 10px',
                          color: 'var(--text-muted)',
                          textAlign: 'right',
                        }}
                      >
                        {t('colRevenue')}
                      </th>
                      <th
                        style={{
                          padding: '8px 10px',
                          color: 'var(--text-muted)',
                          textAlign: 'right',
                        }}
                      >
                        {t('colTotalCost')}
                      </th>
                      <th
                        style={{
                          padding: '8px 10px',
                          color: 'var(--text-muted)',
                          textAlign: 'right',
                        }}
                      >
                        {t('colProfit')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {series.map((p) => (
                      <tr key={p.units} style={{ borderBottom: '1px solid var(--border-color)' }}>
                        <td
                          style={{
                            padding: '7px 10px',
                            fontWeight: 700,
                            color: 'var(--text-main)',
                          }}
                        >
                          {p.units.toLocaleString(locale)}
                        </td>
                        <td
                          style={{
                            padding: '7px 10px',
                            textAlign: 'right',
                            color: 'var(--text-main)',
                          }}
                        >
                          {fmt(p.revenue)}
                        </td>
                        <td
                          style={{
                            padding: '7px 10px',
                            textAlign: 'right',
                            color: 'var(--text-muted)',
                          }}
                        >
                          {fmt(p.totalCost)}
                        </td>
                        <td
                          style={{
                            padding: '7px 10px',
                            textAlign: 'right',
                            fontWeight: 700,
                            color: p.profit < 0 ? '#dc2626' : '#059669',
                          }}
                        >
                          {fmt(p.profit)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: MULTI-PRODUCT SALES MIX */}
        {activeTab === 'multi' && (
          <section style={cardStyle}>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'end',
                gap: '12px',
                marginBottom: '14px',
              }}
            >
              <div style={{ maxWidth: '220px', width: '100%' }}>
                <label htmlFor="be-mix-fixed" style={labelStyle}>
                  {t('fixedCostsLabel')}
                </label>
                <input
                  id="be-mix-fixed"
                  type="number"
                  min={0}
                  step="any"
                  value={mixFixed}
                  onChange={(e) => setMixFixed(e.target.value)}
                  style={inputStyle}
                />
              </div>
              <div className="be-no-print" style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  onClick={addMix}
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
                  {t('addProductBtn')}
                </button>
                <button
                  type="button"
                  onClick={handleExportMultiCsv}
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
                  <Download size={14} />
                  Excel CSV
                </button>
              </div>
            </div>

            {!multi.mixValid && (
              <div
                role="note"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '9px 12px',
                  borderRadius: '10px',
                  backgroundColor: 'rgba(217, 119, 6, 0.12)',
                  border: '1px solid rgba(217, 119, 6, 0.35)',
                  color: 'var(--text-main)',
                  fontSize: '0.82rem',
                  marginBottom: '12px',
                }}
              >
                <AlertTriangle size={14} color="#d97706" />
                <span>{t('mixSumWarn', { sum: multi.totalMixPercent.toFixed(1) })}</span>
              </div>
            )}

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                gap: '10px',
                marginBottom: '14px',
              }}
            >
              <div
                style={{
                  padding: '12px',
                  borderRadius: '11px',
                  backgroundColor: 'var(--bg-page)',
                  border: '1px solid var(--border-color)',
                }}
              >
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                  {t('kpiBeUnits')}
                </div>
                <div style={{ fontSize: '1.3rem', fontWeight: 800, color: '#2563eb' }}>
                  {multi.possible ? multi.totalBreakEvenUnitsCeil.toLocaleString(locale) : '—'}
                </div>
              </div>
              <div
                style={{
                  padding: '12px',
                  borderRadius: '11px',
                  backgroundColor: 'var(--bg-page)',
                  border: '1px solid var(--border-color)',
                }}
              >
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                  {t('kpiBeRevenue')}
                </div>
                <div style={{ fontSize: '1.3rem', fontWeight: 800, color: '#059669' }}>
                  {multi.possible ? fmt(multi.totalBreakEvenRevenue) : '—'}
                </div>
              </div>
              <div
                style={{
                  padding: '12px',
                  borderRadius: '11px',
                  backgroundColor: 'var(--bg-page)',
                  border: '1px solid var(--border-color)',
                }}
              >
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                  {t('wAvgCmLabel')}
                </div>
                <div style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--text-main)' }}>
                  {fmt(multi.weightedAvgCm)} ({multi.weightedCmRatioPercent.toFixed(1)}%)
                </div>
              </div>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left' }}>
                    <th
                      style={{ padding: '7px 6px', color: 'var(--text-muted)', minWidth: '140px' }}
                    >
                      {t('colProduct')}
                    </th>
                    <th style={{ padding: '7px 6px', color: 'var(--text-muted)', width: '92px' }}>
                      {t('priceLabel')}
                    </th>
                    <th style={{ padding: '7px 6px', color: 'var(--text-muted)', width: '92px' }}>
                      {t('varCostLabel')}
                    </th>
                    <th style={{ padding: '7px 6px', color: 'var(--text-muted)', width: '88px' }}>
                      {t('mixPctLabel')}
                    </th>
                    <th
                      style={{ padding: '7px 6px', color: 'var(--text-muted)', textAlign: 'right' }}
                    >
                      {t('cmUnitCol')}
                    </th>
                    <th
                      style={{ padding: '7px 6px', color: 'var(--text-muted)', textAlign: 'right' }}
                    >
                      {t('beUnitsCol')}
                    </th>
                    <th
                      style={{ padding: '7px 6px', color: 'var(--text-muted)', textAlign: 'right' }}
                    >
                      {t('beRevCol')}
                    </th>
                    <th className="be-no-print" style={{ padding: '7px 6px', width: '34px' }} />
                  </tr>
                </thead>
                <tbody>
                  {multi.products.map((p, idx) => (
                    <tr key={p.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '7px 6px' }}>
                        <input
                          type="text"
                          aria-label={`${t('colProduct')} ${idx + 1}`}
                          value={mixItems[idx].name}
                          onChange={(e) => updateMix(p.id, { name: e.target.value })}
                          style={{ ...inputStyle, padding: '6px 8px' }}
                        />
                      </td>
                      <td style={{ padding: '7px 6px' }}>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          aria-label={`${t('priceLabel')} ${idx + 1}`}
                          value={mixItems[idx].price}
                          onChange={(e) => updateMix(p.id, { price: e.target.value })}
                          style={{ ...inputStyle, padding: '6px 8px' }}
                        />
                      </td>
                      <td style={{ padding: '7px 6px' }}>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          aria-label={`${t('varCostLabel')} ${idx + 1}`}
                          value={mixItems[idx].variableCost}
                          onChange={(e) => updateMix(p.id, { variableCost: e.target.value })}
                          style={{ ...inputStyle, padding: '6px 8px' }}
                        />
                      </td>
                      <td style={{ padding: '7px 6px' }}>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          aria-label={`${t('mixPctLabel')} ${idx + 1}`}
                          value={mixItems[idx].mixPercent}
                          onChange={(e) => updateMix(p.id, { mixPercent: e.target.value })}
                          style={{ ...inputStyle, padding: '6px 8px' }}
                        />
                      </td>
                      <td
                        style={{
                          padding: '7px 6px',
                          textAlign: 'right',
                          color: p.unitCm <= 0 ? '#dc2626' : 'var(--text-main)',
                        }}
                      >
                        {fmt(p.unitCm)}
                      </td>
                      <td
                        style={{
                          padding: '7px 6px',
                          textAlign: 'right',
                          fontWeight: 700,
                          color: '#2563eb',
                        }}
                      >
                        {multi.possible ? p.breakEvenUnits.toLocaleString(locale) : '—'}
                      </td>
                      <td
                        style={{
                          padding: '7px 6px',
                          textAlign: 'right',
                          fontWeight: 700,
                          color: '#059669',
                        }}
                      >
                        {multi.possible ? fmt(p.breakEvenRevenue) : '—'}
                      </td>
                      <td className="be-no-print" style={{ padding: '7px 6px' }}>
                        {mixItems.length > 1 && (
                          <button
                            type="button"
                            aria-label={`${t('removeRowAria')} ${idx + 1}`}
                            onClick={() => removeMix(p.id)}
                            style={{
                              border: 'none',
                              background: 'transparent',
                              color: '#dc2626',
                              cursor: 'pointer',
                            }}
                          >
                            <Trash2 size={14} />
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

        {/* Formula Box */}
        <section style={{ ...cardStyle, marginTop: '24px' }}>
          <h2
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
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
              gap: '10px',
              fontFamily: 'ui-monospace, monospace',
              fontSize: '0.82rem',
              color: 'var(--text-main)',
            }}
          >
            <div
              style={{
                padding: '10px 12px',
                borderRadius: '10px',
                backgroundColor: 'var(--bg-page)',
                border: '1px solid var(--border-color)',
              }}
            >
              {t('formulaUnits')}
            </div>
            <div
              style={{
                padding: '10px 12px',
                borderRadius: '10px',
                backgroundColor: 'var(--bg-page)',
                border: '1px solid var(--border-color)',
              }}
            >
              {t('formulaRevenue')}
            </div>
            <div
              style={{
                padding: '10px 12px',
                borderRadius: '10px',
                backgroundColor: 'var(--bg-page)',
                border: '1px solid var(--border-color)',
              }}
            >
              {t('formulaCash')}
            </div>
          </div>
        </section>

        {/* Cross-links */}
        <div className="be-no-print" style={{ ...cardStyle, marginTop: '20px' }}>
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
                { href: '/tools/profit-margin-markup-calculator', label: t('linkMarginCalc') },
                { href: '/tools/purchase-order-generator', label: t('linkPoGen') },
                { href: '/tools/invoice-generator', label: t('linkInvoiceGen') },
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

        {/* SEO Content + 10 FAQs */}
        <div className="be-no-print">
          <NextStepTools currentSlug="break-even-point-calculator" />
          <ToolSeoContent
            toolSlug="break-even-point-calculator"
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
