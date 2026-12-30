'use client';

import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import { siteConfig } from '@/config';
import {
  CURRENCIES,
  getDefaultCurrencyForLocale,
  getDefaultTaxPresetForLocale,
  calculateOvertimePaycheck,
  buildOvertimeScenarios,
  buildHourlyQuickTable,
  formatMoney,
  buildOvertimeCsv,
  type PayPeriodId,
  type TaxPresetId,
  type UsFilingStatus,
  type OvertimeInput,
} from './overtimeEngine';
import {
  Clock,
  Layers,
  Table2,
  ShieldCheck,
  Copy,
  Check,
  Download,
  Printer,
  RotateCcw,
  ArrowRight,
  Info,
} from 'lucide-react';

type ActiveTab = 'calculator' | 'scenarios' | 'hourly';
const TAB_IDS: ActiveTab[] = ['calculator', 'scenarios', 'hourly'];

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
  fontSize: '0.86rem',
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

const cardStyle: React.CSSProperties = {
  padding: '18px',
  borderRadius: '14px',
  backgroundColor: 'var(--bg-card)',
  border: '1px solid var(--border-color)',
};

const parseNum = (s: string, fallback = 0) => {
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : fallback;
};

export default function OvertimePayTaxCalculatorPage() {
  const t = useTranslations('ToolUI.overtimePayTax');
  const locale = useLocale();

  const [activeTab, setActiveTab] = useState<ActiveTab>('calculator');
  const [currency, setCurrency] = useState(() => getDefaultCurrencyForLocale(locale));
  const [taxPreset, setTaxPreset] = useState<TaxPresetId>(() =>
    getDefaultTaxPresetForLocale(locale)
  );
  const prevLocaleRef = useRef(locale);
  useEffect(() => {
    if (prevLocaleRef.current !== locale) {
      prevLocaleRef.current = locale;
      setCurrency(getDefaultCurrencyForLocale(locale));
      setTaxPreset(getDefaultTaxPresetForLocale(locale));
    }
  }, [locale]);

  // Pay & Hours Inputs
  const [hourlyRate, setHourlyRate] = useState('25');
  const [payPeriod, setPayPeriod] = useState<PayPeriodId>('biweekly');
  const [regularHours, setRegularHours] = useState('40');
  const [ot1Hours, setOt1Hours] = useState('5');
  const [ot1Mult, setOt1Mult] = useState('1.5');
  const [ot2Hours, setOt2Hours] = useState('0');
  const [ot2Mult, setOt2Mult] = useState('2');
  const [customHours, setCustomHours] = useState('0');
  const [customMult, setCustomMult] = useState('2.5');
  const [weeksPerYear, setWeeksPerYear] = useState('52');
  const [preTaxDed, setPreTaxDed] = useState('0');
  const [postTaxDed, setPostTaxDed] = useState('0');

  // Tax Inputs
  const [usFilingStatus, setUsFilingStatus] = useState<UsFilingStatus>('single');
  const [usStateRate, setUsStateRate] = useState('5');
  const [customIncomeTax, setCustomIncomeTax] = useState('18');
  const [customPayrollTax, setCustomPayrollTax] = useState('7');

  const [copied, setCopied] = useState(false);

  const engineInput: OvertimeInput = useMemo(
    () => ({
      hourlyRate: parseNum(hourlyRate),
      regularHoursPerWeek: parseNum(regularHours),
      ot1HoursPerWeek: parseNum(ot1Hours),
      ot1Multiplier: parseNum(ot1Mult, 1.5),
      ot2HoursPerWeek: parseNum(ot2Hours),
      ot2Multiplier: parseNum(ot2Mult, 2),
      customHoursPerWeek: parseNum(customHours),
      customMultiplier: parseNum(customMult, 2.5),
      payPeriod,
      weeksPerYear: parseNum(weeksPerYear, 52),
      preTaxDeductionPerPeriod: parseNum(preTaxDed),
      postTaxDeductionPerPeriod: parseNum(postTaxDed),
      taxPreset,
      usFilingStatus,
      usStateRatePct: parseNum(usStateRate),
      customIncomeTaxPct: parseNum(customIncomeTax),
      customPayrollTaxPct: parseNum(customPayrollTax),
    }),
    [
      hourlyRate,
      regularHours,
      ot1Hours,
      ot1Mult,
      ot2Hours,
      ot2Mult,
      customHours,
      customMult,
      payPeriod,
      weeksPerYear,
      preTaxDed,
      postTaxDed,
      taxPreset,
      usFilingStatus,
      usStateRate,
      customIncomeTax,
      customPayrollTax,
    ]
  );

  const result = useMemo(() => calculateOvertimePaycheck(engineInput), [engineInput]);
  const scenarios = useMemo(() => buildOvertimeScenarios(engineInput), [engineInput]);
  const quickHourlyRows = useMemo(() => buildHourlyQuickTable(engineInput), [engineInput]);

  const fmt = (val: number) => formatMoney(val, currency, locale);
  const fmtPct = (val: number) => `${(Number.isFinite(val) ? val : 0).toFixed(1)}%`;

  const applyRegionalPreset = (preset: TaxPresetId) => {
    setTaxPreset(preset);
    if (preset === 'us') setCurrency('USD');
    else if (preset === 'uk') setCurrency('GBP');
    else if (preset === 'ca_on') setCurrency('CAD');
  };

  const handleReset = () => {
    setHourlyRate('25');
    setPayPeriod('biweekly');
    setRegularHours('40');
    setOt1Hours('5');
    setOt1Mult('1.5');
    setOt2Hours('0');
    setOt2Mult('2');
    setCustomHours('0');
    setCustomMult('2.5');
    setWeeksPerYear('52');
    setPreTaxDed('0');
    setPostTaxDed('0');
    setUsFilingStatus('single');
    setUsStateRate('5');
    setCustomIncomeTax('18');
    setCustomPayrollTax('7');
    setCurrency(getDefaultCurrencyForLocale(locale));
    setTaxPreset(getDefaultTaxPresetForLocale(locale));
  };

  const handleCopySummary = async () => {
    const lines = [
      t('title'),
      `${t('grossPayLabel')}: ${fmt(result.totalGrossPeriod)} (${payPeriod})`,
      `${t('otPayTotalLabel')}: ${fmt(result.totalOtGrossPeriod)}`,
      `${t('totalTaxLabel')}: ${fmt(result.totalTaxPeriod)} (${fmtPct(result.effectiveTaxRatePct)})`,
      `${t('netPayLabel')}: ${fmt(result.netPayPeriod)}`,
      `${t('annualNetLabel')}: ${fmt(result.annualNetPay)}`,
    ];
    const ok = await safeCopy(lines.join('\n'));
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleDownloadCsv = () => {
    const csv = buildOvertimeCsv(engineInput, result, scenarios, currency);
    triggerCsv(csv, `overtime-pay-tax-${currency.toLowerCase()}.csv`);
  };

  const presetCurrencyMismatch =
    (taxPreset === 'us' && currency !== 'USD') ||
    (taxPreset === 'uk' && currency !== 'GBP') ||
    (taxPreset === 'ca_on' && currency !== 'CAD');

  const presetThresholdCurrency =
    taxPreset === 'uk' ? 'GBP' : taxPreset === 'ca_on' ? 'CAD' : 'USD';

  const baseUrl = siteConfig.url.replace(/\/$/, '');
  const localePrefix = locale === 'en' ? '' : `/${locale}`;
  const pageUrl = `${baseUrl}${localePrefix}/tools/overtime-pay-tax-calculator`;

  const faqs = useMemo(
    () =>
      Array.from({ length: 10 }, (_, i) => ({
        q: t(`faq${i + 1}Q`),
        a: t(`faq${i + 1}A`),
      })),
    [t]
  );

  const jsonLd = useMemo(
    () => ({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebApplication',
          name: t('title'),
          url: pageUrl,
          description: t('subtitle'),
          applicationCategory: 'FinanceApplication',
          operatingSystem: 'Any',
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            {
              '@type': 'ListItem',
              position: 1,
              name: siteConfig.name,
              item: `${baseUrl}${localePrefix || '/'}`,
            },
            {
              '@type': 'ListItem',
              position: 2,
              name: t('breadcrumbFinance'),
              item: `${baseUrl}${localePrefix}/categories`,
            },
            { '@type': 'ListItem', position: 3, name: t('title'), item: pageUrl },
          ],
        },
      ],
    }),
    [baseUrl, localePrefix, pageUrl, t]
  );

  // Proportional bar breakdown
  const barTotal = Math.max(result.totalGrossPeriod, 1);
  const netShare = Math.min(100, (result.netPayPeriod / barTotal) * 100);
  const taxShare = Math.min(100 - netShare, (result.totalTaxPeriod / barTotal) * 100);
  const dedShare = Math.max(0, 100 - netShare - taxShare);

  const tabMeta: Record<ActiveTab, { label: string; icon: React.ReactNode }> = {
    calculator: { label: t('tabCalculator'), icon: <Clock size={15} /> },
    scenarios: { label: t('tabScenarios'), icon: <Layers size={15} /> },
    hourly: { label: t('tabHourly'), icon: <Table2 size={15} /> },
  };

  const presetLabels: Record<TaxPresetId, string> = {
    us: t('presetUs'),
    uk: t('presetUk'),
    ca_on: t('presetCaOn'),
    custom: t('presetCustom'),
  };

  const periodLabels: Record<PayPeriodId, string> = {
    weekly: t('periodWeekly'),
    biweekly: t('periodBiweekly'),
    semimonthly: t('periodSemimonthly'),
    monthly: t('periodMonthly'),
  };

  return (
    <GlobalContainer>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <style>{`
        @media print {
          .ot-no-print { display: none !important; }
          .ot-print-card { border: 1px solid #cbd5e1 !important; break-inside: avoid; }
        }
      `}</style>

      <div style={{ maxWidth: '1120px', margin: '0 auto', padding: '24px 12px 48px' }}>
        {/* Header */}
        <header style={{ marginBottom: '20px' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '4px 10px',
              borderRadius: '999px',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              fontSize: '0.75rem',
              fontWeight: 600,
              color: '#059669',
              marginBottom: '10px',
            }}
          >
            <ShieldCheck size={14} />
            <span>{t('localBadge')}</span>
          </div>
          <h1
            style={{
              fontSize: 'clamp(1.6rem, 3.2vw, 2.25rem)',
              fontWeight: 800,
              letterSpacing: '-0.02em',
              color: 'var(--text-main)',
              margin: '0 0 8px',
            }}
          >
            {t('title')}
          </h1>
          <p
            style={{
              fontSize: '0.96rem',
              color: 'var(--text-muted)',
              lineHeight: 1.55,
              maxWidth: '780px',
              margin: 0,
            }}
          >
            {t('subtitle')}
          </p>
        </header>

        {/* Disclaimer */}
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: '8px',
            padding: '10px 12px',
            borderRadius: '10px',
            backgroundColor: 'rgba(37, 99, 235, 0.08)',
            border: '1px solid rgba(37, 99, 235, 0.25)',
            fontSize: '0.8rem',
            color: 'var(--text-main)',
            marginBottom: '16px',
            lineHeight: 1.45,
          }}
        >
          <Info size={16} color="#2563eb" style={{ flexShrink: 0, marginTop: '1px' }} />
          <span>{t('estimateDisclaimer')}</span>
        </div>

        {/* Controls Bar */}
        <div
          className="ot-no-print"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            marginBottom: '16px',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }} role="tablist">
            {TAB_IDS.map((id) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(id)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '8px 13px',
                    borderRadius: '10px',
                    border: active ? '1px solid #2563eb' : '1px solid var(--border-color)',
                    backgroundColor: active ? '#2563eb' : 'var(--bg-card)',
                    color: active ? '#ffffff' : 'var(--text-main)',
                    fontSize: '0.84rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {tabMeta[id].icon}
                  <span>{tabMeta[id].label}</span>
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
            <select
              aria-label={t('currencyLabel')}
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              style={{ ...inputStyle, width: 'auto', minWidth: '122px', fontWeight: 600 }}
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>

            <button
              onClick={handleCopySummary}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '8px 11px',
                borderRadius: '9px',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--bg-card)',
                color: 'var(--text-main)',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {copied ? <Check size={14} color="#059669" /> : <Copy size={14} />}
              <span>{copied ? t('copiedBtn') : t('copyBtn')}</span>
            </button>

            <button
              onClick={handleDownloadCsv}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '8px 11px',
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
              <span>{t('csvBtn')}</span>
            </button>

            <button
              onClick={() => window.print()}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '8px 11px',
                borderRadius: '9px',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--bg-card)',
                color: 'var(--text-main)',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <Printer size={14} />
              <span>{t('printBtn')}</span>
            </button>

            <button
              onClick={handleReset}
              aria-label={t('resetBtn')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '8px 11px',
                borderRadius: '9px',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--bg-card)',
                color: 'var(--text-muted)',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <RotateCcw size={14} />
              <span>{t('resetBtn')}</span>
            </button>
          </div>
        </div>

        {/* Regional Tax Preset Chips */}
        <div
          className="ot-no-print"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '8px',
            marginBottom: '16px',
          }}
        >
          <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)' }}>
            {t('taxPresetLabel')}:
          </span>
          {(['us', 'uk', 'ca_on', 'custom'] as TaxPresetId[]).map((preset) => {
            const active = taxPreset === preset;
            return (
              <button
                key={preset}
                onClick={() => applyRegionalPreset(preset)}
                style={{
                  padding: '5px 11px',
                  borderRadius: '999px',
                  border: active ? '1px solid #059669' : '1px solid var(--border-color)',
                  backgroundColor: active ? 'rgba(5, 150, 105, 0.14)' : 'var(--bg-card)',
                  color: active ? '#059669' : 'var(--text-main)',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {presetLabels[preset]}
              </button>
            );
          })}
          {presetCurrencyMismatch && (
            <span style={{ fontSize: '0.75rem', color: '#d97706', fontWeight: 600 }}>
              {t('currencyPresetNote', { code: presetThresholdCurrency })}
            </span>
          )}
        </div>

        {/* TAB 1: CALCULATOR */}
        {activeTab === 'calculator' && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
              gap: '16px',
              alignItems: 'start',
            }}
          >
            {/* Left: Inputs */}
            <section className="ot-print-card" style={cardStyle}>
              <h2
                style={{
                  fontSize: '1rem',
                  fontWeight: 700,
                  color: 'var(--text-main)',
                  margin: '0 0 14px',
                }}
              >
                {t('inputsHeading')}
              </h2>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))',
                  gap: '10px',
                  marginBottom: '12px',
                }}
              >
                <div>
                  <label style={labelStyle} htmlFor="ot-hourly-rate">
                    {t('hourlyRateLabel')}
                  </label>
                  <input
                    id="ot-hourly-rate"
                    type="number"
                    min="0"
                    step="0.25"
                    value={hourlyRate}
                    onChange={(e) => setHourlyRate(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle} htmlFor="ot-period">
                    {t('payPeriodLabel')}
                  </label>
                  <select
                    id="ot-period"
                    value={payPeriod}
                    onChange={(e) => setPayPeriod(e.target.value as PayPeriodId)}
                    style={inputStyle}
                  >
                    {(['weekly', 'biweekly', 'semimonthly', 'monthly'] as PayPeriodId[]).map(
                      (p) => (
                        <option key={p} value={p}>
                          {periodLabels[p]}
                        </option>
                      )
                    )}
                  </select>
                </div>
                <div>
                  <label style={labelStyle} htmlFor="ot-reg-hrs">
                    {t('regularHoursLabel')}
                  </label>
                  <input
                    id="ot-reg-hrs"
                    type="number"
                    min="0"
                    max="168"
                    step="0.5"
                    value={regularHours}
                    onChange={(e) => setRegularHours(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle} htmlFor="ot-weeks">
                    {t('weeksPerYearLabel')}
                  </label>
                  <input
                    id="ot-weeks"
                    type="number"
                    min="1"
                    max="52"
                    step="1"
                    value={weeksPerYear}
                    onChange={(e) => setWeeksPerYear(e.target.value)}
                    style={inputStyle}
                  />
                </div>
              </div>

              {/* Overtime tiers */}
              <div
                style={{
                  borderTop: '1px solid var(--border-color)',
                  paddingTop: '12px',
                  marginBottom: '12px',
                }}
              >
                <div
                  style={{
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    color: 'var(--text-main)',
                    marginBottom: '8px',
                  }}
                >
                  {t('overtimeTiersHeading')}
                </div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: '10px',
                    marginBottom: '8px',
                  }}
                >
                  <div>
                    <label style={labelStyle} htmlFor="ot1-hrs">
                      {t('ot1HoursLabel')}
                    </label>
                    <input
                      id="ot1-hrs"
                      type="number"
                      min="0"
                      step="0.5"
                      value={ot1Hours}
                      onChange={(e) => setOt1Hours(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle} htmlFor="ot1-mult">
                      {t('ot1MultLabel')}
                    </label>
                    <input
                      id="ot1-mult"
                      type="number"
                      min="1"
                      max="5"
                      step="0.1"
                      value={ot1Mult}
                      onChange={(e) => setOt1Mult(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle} htmlFor="ot2-hrs">
                      {t('ot2HoursLabel')}
                    </label>
                    <input
                      id="ot2-hrs"
                      type="number"
                      min="0"
                      step="0.5"
                      value={ot2Hours}
                      onChange={(e) => setOt2Hours(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle} htmlFor="ot2-mult">
                      {t('ot2MultLabel')}
                    </label>
                    <input
                      id="ot2-mult"
                      type="number"
                      min="1"
                      max="5"
                      step="0.1"
                      value={ot2Mult}
                      onChange={(e) => setOt2Mult(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle} htmlFor="ot3-hrs">
                      {t('customHoursLabel')}
                    </label>
                    <input
                      id="ot3-hrs"
                      type="number"
                      min="0"
                      step="0.5"
                      value={customHours}
                      onChange={(e) => setCustomHours(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle} htmlFor="ot3-mult">
                      {t('customMultLabel')}
                    </label>
                    <input
                      id="ot3-mult"
                      type="number"
                      min="1"
                      max="6"
                      step="0.1"
                      value={customMult}
                      onChange={(e) => setCustomMult(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                </div>
              </div>

              {/* Tax settings */}
              <div
                style={{
                  borderTop: '1px solid var(--border-color)',
                  paddingTop: '12px',
                  marginBottom: '12px',
                }}
              >
                <div
                  style={{
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    color: 'var(--text-main)',
                    marginBottom: '8px',
                  }}
                >
                  {t('taxSettingsHeading')}
                </div>

                {taxPreset === 'us' && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                    <div>
                      <label style={labelStyle} htmlFor="us-status">
                        {t('filingStatusLabel')}
                      </label>
                      <select
                        id="us-status"
                        value={usFilingStatus}
                        onChange={(e) => setUsFilingStatus(e.target.value as UsFilingStatus)}
                        style={inputStyle}
                      >
                        <option value="single">{t('statusSingle')}</option>
                        <option value="married">{t('statusMarried')}</option>
                        <option value="hoh">{t('statusHoh')}</option>
                      </select>
                    </div>
                    <div>
                      <label style={labelStyle} htmlFor="us-state">
                        {t('usStateRateLabel')}
                      </label>
                      <input
                        id="us-state"
                        type="number"
                        min="0"
                        max="15"
                        step="0.25"
                        value={usStateRate}
                        onChange={(e) => setUsStateRate(e.target.value)}
                        style={inputStyle}
                      />
                    </div>
                  </div>
                )}

                {taxPreset === 'uk' && (
                  <p style={{ fontSize: '0.79rem', color: 'var(--text-muted)', margin: 0 }}>
                    {t('ukPresetNote')}
                  </p>
                )}

                {taxPreset === 'ca_on' && (
                  <p style={{ fontSize: '0.79rem', color: 'var(--text-muted)', margin: 0 }}>
                    {t('caOnPresetNote')}
                  </p>
                )}

                {taxPreset === 'custom' && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                    <div>
                      <label style={labelStyle} htmlFor="custom-inc">
                        {t('customIncomeTaxLabel')}
                      </label>
                      <input
                        id="custom-inc"
                        type="number"
                        min="0"
                        max="75"
                        step="0.5"
                        value={customIncomeTax}
                        onChange={(e) => setCustomIncomeTax(e.target.value)}
                        style={inputStyle}
                      />
                    </div>
                    <div>
                      <label style={labelStyle} htmlFor="custom-pay">
                        {t('customPayrollTaxLabel')}
                      </label>
                      <input
                        id="custom-pay"
                        type="number"
                        min="0"
                        max="40"
                        step="0.5"
                        value={customPayrollTax}
                        onChange={(e) => setCustomPayrollTax(e.target.value)}
                        style={inputStyle}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Deductions */}
              <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '12px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label style={labelStyle} htmlFor="pre-tax">
                      {t('preTaxDedLabel')}
                    </label>
                    <input
                      id="pre-tax"
                      type="number"
                      min="0"
                      step="10"
                      value={preTaxDed}
                      onChange={(e) => setPreTaxDed(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle} htmlFor="post-tax">
                      {t('postTaxDedLabel')}
                    </label>
                    <input
                      id="post-tax"
                      type="number"
                      min="0"
                      step="10"
                      value={postTaxDed}
                      onChange={(e) => setPostTaxDed(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Right: Paycheck Summary */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {/* KPI Grid */}
              <div
                className="ot-print-card"
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                  gap: '10px',
                }}
              >
                <div style={{ ...cardStyle, padding: '14px' }}>
                  <div style={labelStyle}>{t('netPayLabel')}</div>
                  <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#059669' }}>
                    {fmt(result.netPayPeriod)}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    {periodLabels[payPeriod]}
                  </div>
                </div>
                <div style={{ ...cardStyle, padding: '14px' }}>
                  <div style={labelStyle}>{t('grossPayLabel')}</div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-main)' }}>
                    {fmt(result.totalGrossPeriod)}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    {result.totalHoursPeriod.toFixed(1)} {t('hoursShort')}
                  </div>
                </div>
                <div style={{ ...cardStyle, padding: '14px' }}>
                  <div style={labelStyle}>{t('otPayTotalLabel')}</div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#2563eb' }}>
                    {fmt(result.totalOtGrossPeriod)}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    {result.otHoursTotalPeriod.toFixed(1)} {t('hoursShort')}
                  </div>
                </div>
                <div style={{ ...cardStyle, padding: '14px' }}>
                  <div style={labelStyle}>{t('totalTaxLabel')}</div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#dc2626' }}>
                    {fmt(result.totalTaxPeriod)}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    {fmtPct(result.effectiveTaxRatePct)} {t('effectiveShort')}
                  </div>
                </div>
              </div>

              {/* Paycheck Allocation Bar */}
              <section className="ot-print-card" style={cardStyle}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '8px',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    color: 'var(--text-main)',
                  }}
                >
                  <span>{t('allocationTitle')}</span>
                  <span>
                    {t('netHourlyLabel')}: {fmt(result.netHourlyRate)}/hr
                  </span>
                </div>
                <div
                  style={{
                    display: 'flex',
                    height: '14px',
                    borderRadius: '999px',
                    overflow: 'hidden',
                    backgroundColor: 'var(--bg-page)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div style={{ width: `${netShare}%`, backgroundColor: '#059669' }} />
                  <div style={{ width: `${taxShare}%`, backgroundColor: '#dc2626' }} />
                  <div style={{ width: `${dedShare}%`, backgroundColor: '#d97706' }} />
                </div>
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '12px',
                    marginTop: '8px',
                    fontSize: '0.74rem',
                    color: 'var(--text-muted)',
                  }}
                >
                  <span>
                    <strong style={{ color: '#059669' }}>●</strong> {t('netPayLabel')}:{' '}
                    {fmtPct(netShare)}
                  </span>
                  <span>
                    <strong style={{ color: '#dc2626' }}>●</strong> {t('totalTaxLabel')}:{' '}
                    {fmtPct(taxShare)}
                  </span>
                  <span>
                    <strong style={{ color: '#d97706' }}>●</strong> {t('deductionsLabel')}:{' '}
                    {fmtPct(dedShare)}
                  </span>
                </div>
              </section>

              {/* Overtime Impact Card */}
              <section className="ot-print-card" style={cardStyle}>
                <h2
                  style={{
                    fontSize: '0.94rem',
                    fontWeight: 700,
                    color: 'var(--text-main)',
                    margin: '0 0 10px',
                  }}
                >
                  {t('otImpactHeading')}
                </h2>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))',
                    gap: '10px',
                    fontSize: '0.82rem',
                  }}
                >
                  <div>
                    <div style={labelStyle}>{t('extraOtNetLabel')}</div>
                    <strong style={{ color: '#059669', fontSize: '1rem' }}>
                      {fmt(result.extraOtNetPeriod)}
                    </strong>
                  </div>
                  <div>
                    <div style={labelStyle}>{t('extraOtTaxLabel')}</div>
                    <strong style={{ color: '#dc2626', fontSize: '1rem' }}>
                      {fmt(result.extraOtTaxPeriod)}
                    </strong>
                  </div>
                  <div>
                    <div style={labelStyle}>{t('otTaxRateLabel')}</div>
                    <strong style={{ color: 'var(--text-main)', fontSize: '1rem' }}>
                      {result.otEffectiveTaxPct !== null ? fmtPct(result.otEffectiveTaxPct) : '—'}
                    </strong>
                  </div>
                  <div>
                    <div style={labelStyle}>{t('otNetHourlyLabel')}</div>
                    <strong style={{ color: '#2563eb', fontSize: '1rem' }}>
                      {result.otNetHourlyRate !== null ? `${fmt(result.otNetHourlyRate)}/hr` : '—'}
                    </strong>
                  </div>
                </div>
              </section>

              {/* Detailed Line-by-Line Pay Stub */}
              <section className="ot-print-card" style={{ ...cardStyle, overflowX: 'auto' }}>
                <h2
                  style={{
                    fontSize: '0.94rem',
                    fontWeight: 700,
                    color: 'var(--text-main)',
                    margin: '0 0 10px',
                  }}
                >
                  {t('breakdownHeading')}
                </h2>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
                  <thead>
                    <tr
                      style={{
                        borderBottom: '1px solid var(--border-color)',
                        color: 'var(--text-muted)',
                      }}
                    >
                      <th style={{ textAlign: 'left', padding: '7px 6px' }}>{t('colLineItem')}</th>
                      <th style={{ textAlign: 'right', padding: '7px 6px' }}>
                        {periodLabels[payPeriod]}
                      </th>
                      <th style={{ textAlign: 'right', padding: '7px 6px' }}>{t('colAnnual')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      {
                        label: t('regularPayLabel'),
                        per: result.regularGrossPeriod,
                        ann: result.regularGrossPeriod * result.periodsPerYear,
                      },
                      {
                        label: t('otPayTotalLabel'),
                        per: result.totalOtGrossPeriod,
                        ann: result.totalOtGrossPeriod * result.periodsPerYear,
                      },
                      {
                        label: t('grossPayLabel'),
                        per: result.totalGrossPeriod,
                        ann: result.annualGross,
                        bold: true,
                      },
                      {
                        label: t('preTaxDedLabel'),
                        per: -result.preTaxDeductionPeriod,
                        ann: -result.annualPreTaxDeductions,
                      },
                      {
                        label: t('incomeTaxLabel'),
                        per: -result.incomeTaxPeriod,
                        ann: -result.taxBreakdown.annualIncomeTax,
                        color: '#dc2626',
                      },
                      ...(result.stateOrProvincialTaxPeriod > 0
                        ? [
                            {
                              label: t('stateProvTaxLabel'),
                              per: -result.stateOrProvincialTaxPeriod,
                              ann: -result.taxBreakdown.annualStateOrProvincialTax,
                              color: '#dc2626',
                            },
                          ]
                        : []),
                      {
                        label: t('payrollTaxLabel'),
                        per: -result.payrollTaxPeriod,
                        ann: -result.taxBreakdown.annualPayrollTax,
                        color: '#dc2626',
                      },
                      ...(result.postTaxDeductionPeriod > 0
                        ? [
                            {
                              label: t('postTaxDedLabel'),
                              per: -result.postTaxDeductionPeriod,
                              ann: -result.annualPostTaxDeductions,
                            },
                          ]
                        : []),
                    ].map((row) => (
                      <tr key={row.label} style={{ borderBottom: '1px solid var(--border-color)' }}>
                        <td
                          style={{
                            padding: '7px 6px',
                            fontWeight: row.bold ? 700 : 500,
                            color: 'var(--text-main)',
                          }}
                        >
                          {row.label}
                        </td>
                        <td
                          style={{
                            padding: '7px 6px',
                            textAlign: 'right',
                            fontWeight: row.bold ? 700 : 500,
                            color: row.color || 'var(--text-main)',
                          }}
                        >
                          {fmt(row.per)}
                        </td>
                        <td
                          style={{
                            padding: '7px 6px',
                            textAlign: 'right',
                            fontWeight: row.bold ? 700 : 500,
                            color: row.color || 'var(--text-muted)',
                          }}
                        >
                          {fmt(row.ann)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td style={{ padding: '9px 6px', fontWeight: 800, color: '#059669' }}>
                        {t('netPayLabel')}
                      </td>
                      <td
                        style={{
                          padding: '9px 6px',
                          textAlign: 'right',
                          fontWeight: 800,
                          color: '#059669',
                        }}
                      >
                        {fmt(result.netPayPeriod)}
                      </td>
                      <td
                        style={{
                          padding: '9px 6px',
                          textAlign: 'right',
                          fontWeight: 800,
                          color: '#059669',
                        }}
                      >
                        {fmt(result.annualNetPay)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </section>
            </div>
          </div>
        )}

        {/* TAB 2: OVERTIME SCENARIOS */}
        {activeTab === 'scenarios' && (
          <section className="ot-print-card" style={{ ...cardStyle, overflowX: 'auto' }}>
            <h2
              style={{
                fontSize: '1rem',
                fontWeight: 700,
                color: 'var(--text-main)',
                margin: '0 0 6px',
              }}
            >
              {t('scenariosHeading')}
            </h2>
            <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', margin: '0 0 14px' }}>
              {t('scenariosSubtitle', {
                rate: fmt(engineInput.hourlyRate),
                mult: `${engineInput.ot1Multiplier}x`,
              })}
            </p>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
              <thead>
                <tr
                  style={{
                    borderBottom: '1px solid var(--border-color)',
                    color: 'var(--text-muted)',
                  }}
                >
                  <th style={{ textAlign: 'left', padding: '8px 6px' }}>{t('colOtHrsWk')}</th>
                  <th style={{ textAlign: 'right', padding: '8px 6px' }}>{t('grossPayLabel')}</th>
                  <th style={{ textAlign: 'right', padding: '8px 6px' }}>{t('totalTaxLabel')}</th>
                  <th style={{ textAlign: 'right', padding: '8px 6px' }}>{t('netPayLabel')}</th>
                  <th style={{ textAlign: 'right', padding: '8px 6px' }}>{t('effectiveShort')}</th>
                  <th style={{ textAlign: 'right', padding: '8px 6px' }}>{t('extraOtNetLabel')}</th>
                  <th style={{ textAlign: 'right', padding: '8px 6px' }}>
                    {t('otNetHourlyLabel')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {scenarios.map((row) => (
                  <tr
                    key={row.otHoursPerWeek}
                    style={{ borderBottom: '1px solid var(--border-color)' }}
                  >
                    <td style={{ padding: '8px 6px', fontWeight: 700, color: 'var(--text-main)' }}>
                      {row.otHoursPerWeek} {t('hoursShort')}
                    </td>
                    <td style={{ padding: '8px 6px', textAlign: 'right' }}>
                      {fmt(row.grossPeriod)}
                    </td>
                    <td style={{ padding: '8px 6px', textAlign: 'right', color: '#dc2626' }}>
                      {fmt(row.taxPeriod)}
                    </td>
                    <td
                      style={{
                        padding: '8px 6px',
                        textAlign: 'right',
                        fontWeight: 700,
                        color: '#059669',
                      }}
                    >
                      {fmt(row.netPeriod)}
                    </td>
                    <td style={{ padding: '8px 6px', textAlign: 'right' }}>
                      {fmtPct(row.effectiveTaxPct)}
                    </td>
                    <td style={{ padding: '8px 6px', textAlign: 'right', color: '#2563eb' }}>
                      +{fmt(row.extraNetVsZero)}
                    </td>
                    <td style={{ padding: '8px 6px', textAlign: 'right' }}>
                      {row.marginalNetPerOtHour !== null
                        ? `${fmt(row.marginalNetPerOtHour)}/hr`
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {/* TAB 3: QUICK HOURLY WAGE TABLE */}
        {activeTab === 'hourly' && (
          <section className="ot-print-card" style={{ ...cardStyle, overflowX: 'auto' }}>
            <h2
              style={{
                fontSize: '1rem',
                fontWeight: 700,
                color: 'var(--text-main)',
                margin: '0 0 6px',
              }}
            >
              {t('hourlyTableHeading')}
            </h2>
            <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', margin: '0 0 14px' }}>
              {t('hourlyTableSubtitle', {
                hours: String(Math.max(1, engineInput.regularHoursPerWeek || 40)),
                weeks: String(engineInput.weeksPerYear),
              })}
            </p>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
              <thead>
                <tr
                  style={{
                    borderBottom: '1px solid var(--border-color)',
                    color: 'var(--text-muted)',
                  }}
                >
                  <th style={{ textAlign: 'left', padding: '8px 6px' }}>{t('hourlyRateLabel')}</th>
                  <th style={{ textAlign: 'right', padding: '8px 6px' }}>{t('periodWeekly')}</th>
                  <th style={{ textAlign: 'right', padding: '8px 6px' }}>{t('periodBiweekly')}</th>
                  <th style={{ textAlign: 'right', padding: '8px 6px' }}>{t('periodMonthly')}</th>
                  <th style={{ textAlign: 'right', padding: '8px 6px' }}>{t('colAnnualGross')}</th>
                  <th style={{ textAlign: 'right', padding: '8px 6px' }}>{t('annualNetLabel')}</th>
                  <th style={{ textAlign: 'right', padding: '8px 6px' }}>{t('effectiveShort')}</th>
                </tr>
              </thead>
              <tbody>
                {quickHourlyRows.map((row) => (
                  <tr
                    key={row.hourlyRate}
                    style={{ borderBottom: '1px solid var(--border-color)' }}
                  >
                    <td style={{ padding: '8px 6px', fontWeight: 700, color: 'var(--text-main)' }}>
                      {fmt(row.hourlyRate)}/hr
                    </td>
                    <td style={{ padding: '8px 6px', textAlign: 'right' }}>{fmt(row.weeklyNet)}</td>
                    <td style={{ padding: '8px 6px', textAlign: 'right' }}>
                      {fmt(row.biweeklyNet)}
                    </td>
                    <td style={{ padding: '8px 6px', textAlign: 'right' }}>
                      {fmt(row.monthlyNet)}
                    </td>
                    <td
                      style={{ padding: '8px 6px', textAlign: 'right', color: 'var(--text-muted)' }}
                    >
                      {fmt(row.annualGross)}
                    </td>
                    <td
                      style={{
                        padding: '8px 6px',
                        textAlign: 'right',
                        fontWeight: 700,
                        color: '#059669',
                      }}
                    >
                      {fmt(row.annualNet)}
                    </td>
                    <td style={{ padding: '8px 6px', textAlign: 'right' }}>
                      {fmtPct(row.effectiveTaxPct)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {/* Cross-links */}
        <div className="ot-no-print" style={{ ...cardStyle, marginTop: '24px' }}>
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
                { href: '/tools/salary-to-hourly-calculator', label: t('linkSalaryHourly') },
                { href: '/tools/compound-interest-calculator', label: t('linkCompound') },
                { href: '/tools/loan-emi-calculator', label: t('linkLoanEmi') },
                { href: '/tools/discount-calculator', label: t('linkDiscount') },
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
        <div className="ot-no-print">
          <ToolSeoContent
            toolSlug="overtime-pay-tax-calculator"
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
