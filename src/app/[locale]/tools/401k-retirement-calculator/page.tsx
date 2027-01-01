'use client';

import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import { NextStepTools } from '@/features/tools/sections/NextStepTools';
import {
  CURRENCIES,
  IRS_LIMITS_2027,
  getCurrencyMeta,
  getDefaultCurrencyForLocale,
  getScaledRetirementExample,
  formatMoney,
  simulate401kGrowth,
  simulateLongevity,
  compareTraditionalVsRoth,
  buildGrowthCsv,
} from './retirementEngine';
import {
  TrendingUp,
  Hourglass,
  Scale,
  Sparkles,
  RotateCcw,
  Copy,
  Check,
  Download,
  Printer,
  ShieldCheck,
  Info,
} from 'lucide-react';

type ActiveTab = 'growth' | 'longevity' | 'roth';

async function safeCopy(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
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

function triggerCsv(csv: string, filename: string) {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

const parseNum = (v: string): number => {
  const n = parseFloat(v);
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

const cardStyle: React.CSSProperties = {
  padding: '18px',
  borderRadius: '14px',
  backgroundColor: 'var(--bg-card)',
  border: '1px solid var(--border-color)',
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '8px 10px',
  borderRadius: '9px',
  border: '1px solid var(--border-color)',
  backgroundColor: 'var(--bg-page)',
  color: 'var(--text-main)',
  fontSize: '0.88rem',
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

function DualLineChart({
  labels,
  lineA,
  lineB,
  labelA,
  labelB,
  colorA,
  colorB,
  currency,
  locale,
}: {
  labels: number[];
  lineA: number[];
  lineB: number[];
  labelA: string;
  labelB: string;
  colorA: string;
  colorB: string;
  currency: string;
  locale: string;
}) {
  if (lineA.length < 2) return null;
  const w = 640;
  const h = 210;
  const padL = 78;
  const padR = 16;
  const padT = 16;
  const padB = 30;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const maxVal = Math.max(...lineA, ...lineB, 1);
  const maxIdx = Math.max(lineA.length - 1, 1);

  const toPts = (arr: number[]) =>
    arr
      .map(
        (v, i) =>
          `${(padL + (i / maxIdx) * plotW).toFixed(1)},${(padT + plotH - (v / maxVal) * plotH).toFixed(1)}`
      )
      .join(' ');

  return (
    <div>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '14px',
          marginBottom: '8px',
          fontSize: '0.78rem',
          color: 'var(--text-muted)',
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <span
            style={{
              width: '14px',
              height: '3px',
              backgroundColor: colorA,
              display: 'inline-block',
              borderRadius: '2px',
            }}
          />
          {labelA}
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <span
            style={{
              width: '14px',
              height: '3px',
              backgroundColor: colorB,
              display: 'inline-block',
              borderRadius: '2px',
            }}
          />
          {labelB}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        style={{ width: '100%', height: 'auto', display: 'block' }}
        role="img"
        aria-label={`${labelA} vs ${labelB}`}
      >
        {[0, 0.5, 1].map((t) => {
          const y = padT + plotH - t * plotH;
          return (
            <g key={t}>
              <line
                x1={padL}
                y1={y}
                x2={w - padR}
                y2={y}
                stroke="var(--border-color)"
                strokeWidth="1"
              />
              <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="10" fill="var(--text-muted)">
                {formatMoney(maxVal * t, currency, locale)}
              </text>
            </g>
          );
        })}
        {[0, 0.5, 1].map((t) => {
          const idx = Math.min(labels.length - 1, Math.round(maxIdx * t));
          const x = padL + t * plotW;
          return (
            <text
              key={t}
              x={x}
              y={h - 10}
              textAnchor={t === 0 ? 'start' : t === 1 ? 'end' : 'middle'}
              fontSize="10"
              fill="var(--text-muted)"
            >
              {labels[idx]}
            </text>
          );
        })}
        <polyline fill="none" stroke={colorA} strokeWidth="2.5" points={toPts(lineA)} />
        <polyline
          fill="none"
          stroke={colorB}
          strokeWidth="2.2"
          strokeDasharray="5 4"
          points={toPts(lineB)}
        />
      </svg>
    </div>
  );
}

export default function Retirement401kCalculatorPage() {
  const t = useTranslations('ToolUI.retirement401kCalculator');
  const locale = useLocale();

  const initialCurr = useMemo(() => getDefaultCurrencyForLocale(locale), [locale]);
  const initialEx = useMemo(
    () => getScaledRetirementExample(getDefaultCurrencyForLocale(locale)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const [activeTab, setActiveTab] = useState<ActiveTab>('growth');
  const [currency, setCurrency] = useState(initialCurr);

  // Tab 1: Growth
  const [currentAge, setCurrentAge] = useState(String(initialEx.currentAge));
  const [retirementAge, setRetirementAge] = useState(String(initialEx.retirementAge));
  const [currentBalance, setCurrentBalance] = useState(String(initialEx.currentBalance));
  const [annualSalary, setAnnualSalary] = useState(String(initialEx.annualSalary));
  const [salaryGrowthPct, setSalaryGrowthPct] = useState(String(initialEx.salaryGrowthPct));
  const [employeePct, setEmployeePct] = useState(String(initialEx.employeePct));
  const [employerMatchPct, setEmployerMatchPct] = useState(String(initialEx.employerMatchPct));
  const [employerMatchCapPct, setEmployerMatchCapPct] = useState(
    String(initialEx.employerMatchCapPct)
  );
  const [annualReturnPct, setAnnualReturnPct] = useState(String(initialEx.annualReturnPct));
  const [inflationPct, setInflationPct] = useState(String(initialEx.inflationPct));
  const [applyIrsCap, setApplyIrsCap] = useState(true);

  // Tab 2: Longevity
  const [nestEggOverride, setNestEggOverride] = useState<string>('');
  const [monthlySpending, setMonthlySpending] = useState(String(initialEx.monthlySpendingToday));
  const [socialSecurity, setSocialSecurity] = useState(String(initialEx.monthlySocialSecurity));
  const [pension, setPension] = useState('0');
  const [retireReturnPct, setRetireReturnPct] = useState(String(initialEx.retireReturnPct));
  const [withdrawalTaxPct, setWithdrawalTaxPct] = useState(String(initialEx.withdrawalTaxPct));

  // Tab 3: Traditional vs Roth
  const [rothGrossAnnual, setRothGrossAnnual] = useState(String(initialEx.rothGrossAnnual));
  const [currentTaxPct, setCurrentTaxPct] = useState(String(initialEx.currentTaxPct));
  const [retirementTaxPct, setRetirementTaxPct] = useState(String(initialEx.retirementTaxPct));

  const [showAllRows, setShowAllRows] = useState(false);
  const [copied, setCopied] = useState(false);

  // Sync currency + example scale whenever user changes site locale
  const prevLocaleRef = useRef(locale);
  useEffect(() => {
    if (prevLocaleRef.current !== locale) {
      prevLocaleRef.current = locale;
      const nextCurr = getDefaultCurrencyForLocale(locale);
      const ex = getScaledRetirementExample(nextCurr);
      setCurrency(nextCurr);
      setCurrentBalance(String(ex.currentBalance));
      setAnnualSalary(String(ex.annualSalary));
      setMonthlySpending(String(ex.monthlySpendingToday));
      setSocialSecurity(String(ex.monthlySocialSecurity));
      setRothGrossAnnual(String(ex.rothGrossAnnual));
      setNestEggOverride('');
    }
  }, [locale]);

  const currencyMeta = getCurrencyMeta(currency);
  const fmt = useCallback((v: number) => formatMoney(v, currency, locale), [currency, locale]);

  const handleLoadExample = () => {
    const ex = getScaledRetirementExample(currency);
    setCurrentAge(String(ex.currentAge));
    setRetirementAge(String(ex.retirementAge));
    setCurrentBalance(String(ex.currentBalance));
    setAnnualSalary(String(ex.annualSalary));
    setSalaryGrowthPct(String(ex.salaryGrowthPct));
    setEmployeePct(String(ex.employeePct));
    setEmployerMatchPct(String(ex.employerMatchPct));
    setEmployerMatchCapPct(String(ex.employerMatchCapPct));
    setAnnualReturnPct(String(ex.annualReturnPct));
    setInflationPct(String(ex.inflationPct));
    setApplyIrsCap(true);
    setNestEggOverride('');
    setMonthlySpending(String(ex.monthlySpendingToday));
    setSocialSecurity(String(ex.monthlySocialSecurity));
    setPension('0');
    setRetireReturnPct(String(ex.retireReturnPct));
    setWithdrawalTaxPct(String(ex.withdrawalTaxPct));
    setRothGrossAnnual(String(ex.rothGrossAnnual));
    setCurrentTaxPct(String(ex.currentTaxPct));
    setRetirementTaxPct(String(ex.retirementTaxPct));
  };

  const handleReset = () => {
    setCurrentBalance('');
    setAnnualSalary('');
    setEmployeePct('0');
    setEmployerMatchPct('0');
    setNestEggOverride('');
    setMonthlySpending('');
    setSocialSecurity('');
    setPension('');
    setRothGrossAnnual('');
  };

  const growthResult = useMemo(
    () =>
      simulate401kGrowth({
        currentAge: parseNum(currentAge) || 32,
        retirementAge: parseNum(retirementAge) || 65,
        currentBalance: parseNum(currentBalance),
        annualSalary: parseNum(annualSalary),
        salaryGrowthPct: parseNum(salaryGrowthPct),
        employeePct: parseNum(employeePct),
        employerMatchPct: parseNum(employerMatchPct),
        employerMatchCapPct: parseNum(employerMatchCapPct),
        annualReturnPct: parseNum(annualReturnPct),
        inflationPct: parseNum(inflationPct),
        applyIrsCap,
        currencyCode: currency,
      }),
    [
      currentAge,
      retirementAge,
      currentBalance,
      annualSalary,
      salaryGrowthPct,
      employeePct,
      employerMatchPct,
      employerMatchCapPct,
      annualReturnPct,
      inflationPct,
      applyIrsCap,
      currency,
    ]
  );

  const effectiveNestEgg =
    nestEggOverride.trim() !== ''
      ? parseNum(nestEggOverride)
      : Math.round(growthResult.realEndingBalance);

  const longevityResult = useMemo(
    () =>
      simulateLongevity({
        startingNestEgg: effectiveNestEgg,
        retirementAge: parseNum(retirementAge) || 65,
        monthlySpendingToday: parseNum(monthlySpending),
        monthlySocialSecurity: parseNum(socialSecurity),
        monthlyPension: parseNum(pension),
        annualReturnPct: parseNum(retireReturnPct),
        inflationPct: parseNum(inflationPct),
        withdrawalTaxPct: parseNum(withdrawalTaxPct),
      }),
    [
      effectiveNestEgg,
      retirementAge,
      monthlySpending,
      socialSecurity,
      pension,
      retireReturnPct,
      inflationPct,
      withdrawalTaxPct,
    ]
  );

  const rothResult = useMemo(
    () =>
      compareTraditionalVsRoth(
        parseNum(rothGrossAnnual),
        Math.max(1, (parseNum(retirementAge) || 65) - (parseNum(currentAge) || 32)),
        parseNum(annualReturnPct),
        parseNum(currentTaxPct),
        parseNum(retirementTaxPct)
      ),
    [rothGrossAnnual, currentAge, retirementAge, annualReturnPct, currentTaxPct, retirementTaxPct]
  );

  const handleCopySummary = async () => {
    if (!growthResult.valid) return;
    const text = [
      t('title'),
      `${t('nominalBalanceLabel')}: ${fmt(growthResult.endingBalance)}`,
      `${t('realBalanceLabel')}: ${fmt(growthResult.realEndingBalance)}`,
      `${t('employeeContribLabel')}: ${fmt(growthResult.totalEmployee)}`,
      `${t('employerMatchTotalLabel')}: ${fmt(growthResult.totalMatch)}`,
      `${t('safe4PctMonthlyLabel')}: ${fmt(growthResult.realSafe4PctMonthly)}`,
    ].join('\n');
    const ok = await safeCopy(text);
    if (ok) {
      setCopied(true);
      if (typeof window !== 'undefined') window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleExportCsv = () => {
    if (!growthResult.rows.length) return;
    const csv = buildGrowthCsv(growthResult.rows, {
      age: t('colAge'),
      salary: t('colSalary'),
      employee: t('colEmployee'),
      match: t('colMatch'),
      growth: t('colGrowth'),
      nominal: t('nominalBalanceLabel'),
      real: t('realBalanceLabel'),
    });
    triggerCsv(csv, '401k-retirement-projection.csv');
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') window.print();
  };

  const visibleRows = showAllRows ? growthResult.rows : growthResult.rows.slice(0, 15);

  return (
    <GlobalContainer>
      <style>{`
        .ret-print-only { display: none; }
        @media print {
          .ret-no-print { display: none !important; }
          .ret-print-only { display: block !important; margin-bottom: 12px; }
        }
        .ret-grid {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr);
          gap: 18px;
          align-items: start;
        }
        @media (max-width: 920px) {
          .ret-grid { grid-template-columns: minmax(0, 1fr); }
        }
        .ret-table-wrap {
          overflow-x: auto;
          border: 1px solid var(--border-color);
          border-radius: 10px;
        }
        .ret-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 0.81rem;
          min-width: 560px;
        }
        .ret-table th, .ret-table td {
          padding: 8px 10px;
          border-bottom: 1px solid var(--border-color);
          text-align: right;
          white-space: nowrap;
        }
        .ret-table th:first-child, .ret-table td:first-child { text-align: left; }
        .ret-table th {
          background-color: var(--bg-page);
          color: var(--text-muted);
          font-weight: 700;
          font-size: 0.72rem;
          text-transform: uppercase;
        }
        .ret-table tr:last-child td { border-bottom: none; }
      `}</style>

      <div style={{ maxWidth: '1120px', margin: '0 auto', padding: '18px 0 40px' }}>
        <div className="ret-print-only">
          <h2 style={{ margin: 0 }}>{t('title')}</h2>
          <p style={{ margin: '4px 0 0', fontSize: '0.85rem', color: '#475569' }}>
            {t('subtitle')}
          </p>
        </div>

        {/* Header */}
        <header style={{ marginBottom: '16px' }}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              gap: '12px',
            }}
          >
            <div style={{ maxWidth: '720px' }}>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  color: '#059669',
                  backgroundColor: 'rgba(16, 185, 129, 0.1)',
                  padding: '4px 10px',
                  borderRadius: '999px',
                  marginBottom: '8px',
                }}
              >
                <ShieldCheck size={14} aria-hidden="true" />
                {t('privacyBadge')}
              </div>
              <h1
                style={{
                  margin: 0,
                  fontSize: 'clamp(1.5rem, 2.8vw, 2.05rem)',
                  fontWeight: 800,
                  color: 'var(--text-main)',
                  lineHeight: 1.2,
                }}
              >
                {t('title')}
              </h1>
              <p
                style={{
                  margin: '6px 0 0',
                  fontSize: '0.93rem',
                  color: 'var(--text-muted)',
                  lineHeight: 1.5,
                }}
              >
                {t('subtitle')}
              </p>
            </div>

            <div
              className="ret-no-print"
              style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}
            >
              <select
                aria-label={t('currencyLabel')}
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                style={{
                  ...inputStyle,
                  width: 'auto',
                  padding: '7px 10px',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                }}
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleLoadExample}
                style={{
                  ...btnSecondary,
                  borderColor: 'rgba(16, 185, 129, 0.45)',
                  color: '#059669',
                  backgroundColor: 'rgba(16, 185, 129, 0.08)',
                }}
              >
                <Sparkles size={14} aria-hidden="true" />
                {t('loadExampleBtn')}
              </button>
              <button type="button" onClick={handleReset} style={btnSecondary}>
                <RotateCcw size={14} aria-hidden="true" />
                {t('resetBtn')}
              </button>
            </div>
          </div>
        </header>

        {/* Tabs */}
        <div
          className="ret-no-print"
          role="tablist"
          aria-label={t('tabsAriaLabel')}
          style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '16px' }}
        >
          {(
            [
              { id: 'growth', label: t('tabGrowth'), icon: TrendingUp },
              { id: 'longevity', label: t('tabLongevity'), icon: Hourglass },
              { id: 'roth', label: t('tabRoth'), icon: Scale },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setActiveTab(id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                  padding: '10px 14px',
                  borderRadius: '10px',
                  border: active ? '1px solid #10b981' : '1px solid var(--border-color)',
                  backgroundColor: active ? 'rgba(16, 185, 129, 0.12)' : 'var(--bg-card)',
                  color: active ? '#059669' : 'var(--text-main)',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <Icon size={15} aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </div>

        {/* ===================== TAB 1: GROWTH ===================== */}
        {activeTab === 'growth' && (
          <section aria-label={t('tabGrowth')}>
            <div className="ret-grid">
              <div style={cardStyle}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label htmlFor="ret-age" style={labelStyle}>
                      {t('currentAgeLabel')}
                    </label>
                    <input
                      id="ret-age"
                      type="number"
                      min="18"
                      max="85"
                      value={currentAge}
                      onChange={(e) => setCurrentAge(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="ret-retire-age" style={labelStyle}>
                      {t('retirementAgeLabel')}
                    </label>
                    <input
                      id="ret-retire-age"
                      type="number"
                      min="25"
                      max="95"
                      value={retirementAge}
                      onChange={(e) => setRetirementAge(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="ret-bal" style={labelStyle}>
                      {t('currentBalanceLabel')} ({currencyMeta.symbol})
                    </label>
                    <input
                      id="ret-bal"
                      type="number"
                      min="0"
                      value={currentBalance}
                      onChange={(e) => setCurrentBalance(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="ret-sal" style={labelStyle}>
                      {t('annualSalaryLabel')} ({currencyMeta.symbol})
                    </label>
                    <input
                      id="ret-sal"
                      type="number"
                      min="0"
                      value={annualSalary}
                      onChange={(e) => setAnnualSalary(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="ret-emp-pct" style={labelStyle}>
                      {t('employeePctLabel')} (%)
                    </label>
                    <input
                      id="ret-emp-pct"
                      type="number"
                      min="0"
                      max="100"
                      step="0.5"
                      value={employeePct}
                      onChange={(e) => setEmployeePct(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="ret-sal-growth" style={labelStyle}>
                      {t('salaryGrowthLabel')} (%)
                    </label>
                    <input
                      id="ret-sal-growth"
                      type="number"
                      min="0"
                      max="20"
                      step="0.5"
                      value={salaryGrowthPct}
                      onChange={(e) => setSalaryGrowthPct(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="ret-match-pct" style={labelStyle}>
                      {t('employerMatchPctLabel')} (%)
                    </label>
                    <input
                      id="ret-match-pct"
                      type="number"
                      min="0"
                      max="200"
                      step="5"
                      value={employerMatchPct}
                      onChange={(e) => setEmployerMatchPct(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="ret-match-cap" style={labelStyle}>
                      {t('employerMatchCapLabel')} (%)
                    </label>
                    <input
                      id="ret-match-cap"
                      type="number"
                      min="0"
                      max="25"
                      step="0.5"
                      value={employerMatchCapPct}
                      onChange={(e) => setEmployerMatchCapPct(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="ret-return" style={labelStyle}>
                      {t('annualReturnLabel')} (%)
                    </label>
                    <input
                      id="ret-return"
                      type="number"
                      min="0"
                      max="20"
                      step="0.25"
                      value={annualReturnPct}
                      onChange={(e) => setAnnualReturnPct(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="ret-infl" style={labelStyle}>
                      {t('inflationLabel')} (%)
                    </label>
                    <input
                      id="ret-infl"
                      type="number"
                      min="0"
                      max="15"
                      step="0.25"
                      value={inflationPct}
                      onChange={(e) => setInflationPct(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                </div>
                {currency === 'USD' && (
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      marginTop: '12px',
                      fontSize: '0.8rem',
                      color: 'var(--text-muted)',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={applyIrsCap}
                      onChange={(e) => setApplyIrsCap(e.target.checked)}
                    />
                    {t('irsCapLabel', {
                      base: formatMoney(IRS_LIMITS_2027.under50, 'USD', locale),
                      catchup: formatMoney(
                        IRS_LIMITS_2027.under50 + IRS_LIMITS_2027.catchUp50,
                        'USD',
                        locale
                      ),
                      superCatchup: formatMoney(
                        IRS_LIMITS_2027.under50 + IRS_LIMITS_2027.superCatchUp60to63,
                        'USD',
                        locale
                      ),
                    })}
                  </label>
                )}
              </div>

              <div style={cardStyle}>
                {!growthResult.valid ? (
                  <p style={{ margin: 0, color: 'var(--text-muted)' }}>{t('emptyStateMsg')}</p>
                ) : (
                  <>
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                        gap: '10px',
                      }}
                    >
                      <div
                        style={{
                          padding: '12px',
                          borderRadius: '11px',
                          backgroundColor: 'rgba(16, 185, 129, 0.09)',
                          border: '1px solid rgba(16, 185, 129, 0.3)',
                        }}
                      >
                        <div style={{ ...labelStyle, color: '#059669' }}>
                          {t('nominalBalanceLabel')}
                        </div>
                        <div
                          style={{
                            fontSize: '1.35rem',
                            fontWeight: 800,
                            color: 'var(--text-main)',
                          }}
                        >
                          {fmt(growthResult.endingBalance)}
                        </div>
                        <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                          {t('inYearsLabel', { years: growthResult.yearsToGrow })}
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
                        <div style={labelStyle}>{t('realBalanceLabel')}</div>
                        <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0284c7' }}>
                          {fmt(growthResult.realEndingBalance)}
                        </div>
                        <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                          {t('todaysDollarsNote')}
                        </div>
                      </div>
                      <div
                        style={{
                          padding: '11px',
                          borderRadius: '10px',
                          backgroundColor: 'var(--bg-page)',
                          border: '1px solid var(--border-color)',
                        }}
                      >
                        <div style={labelStyle}>{t('employeeContribLabel')}</div>
                        <strong style={{ fontSize: '1.05rem' }}>
                          {fmt(growthResult.totalEmployee)}
                        </strong>
                      </div>
                      <div
                        style={{
                          padding: '11px',
                          borderRadius: '10px',
                          backgroundColor: 'var(--bg-page)',
                          border: '1px solid var(--border-color)',
                        }}
                      >
                        <div style={labelStyle}>{t('employerMatchTotalLabel')}</div>
                        <strong style={{ fontSize: '1.05rem', color: '#059669' }}>
                          {fmt(growthResult.totalMatch)}
                        </strong>
                      </div>
                      <div
                        style={{
                          padding: '11px',
                          borderRadius: '10px',
                          backgroundColor: 'var(--bg-page)',
                          border: '1px solid var(--border-color)',
                        }}
                      >
                        <div style={labelStyle}>{t('investmentGrowthLabel')}</div>
                        <strong style={{ fontSize: '1.05rem', color: '#7c3aed' }}>
                          {fmt(growthResult.totalGrowth)}
                        </strong>
                      </div>
                      <div
                        style={{
                          padding: '11px',
                          borderRadius: '10px',
                          backgroundColor: 'var(--bg-page)',
                          border: '1px solid var(--border-color)',
                        }}
                      >
                        <div style={labelStyle}>{t('safe4PctMonthlyLabel')}</div>
                        <strong style={{ fontSize: '1.05rem', color: 'var(--text-main)' }}>
                          {fmt(growthResult.realSafe4PctMonthly)}
                        </strong>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                          {t('rule4PctNote')}
                        </div>
                      </div>
                    </div>

                    <div
                      className="ret-no-print"
                      style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '14px' }}
                    >
                      <button type="button" onClick={handleCopySummary} style={btnSecondary}>
                        {copied ? <Check size={14} color="#059669" /> : <Copy size={14} />}
                        {copied ? t('copiedBtn') : t('copySummaryBtn')}
                      </button>
                      <button type="button" onClick={handleExportCsv} style={btnSecondary}>
                        <Download size={14} aria-hidden="true" />
                        {t('exportCsvBtn')}
                      </button>
                      <button type="button" onClick={handlePrint} style={btnSecondary}>
                        <Printer size={14} aria-hidden="true" />
                        {t('printPdfBtn')}
                      </button>
                    </div>

                    <p
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        margin: '12px 0 0',
                        fontSize: '0.76rem',
                        color: 'var(--text-muted)',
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
                  </>
                )}
              </div>
            </div>

            {growthResult.rows.length > 1 && (
              <>
                <div style={{ ...cardStyle, marginTop: '18px' }}>
                  <h2
                    style={{
                      margin: '0 0 10px',
                      fontSize: '1.04rem',
                      fontWeight: 700,
                      color: 'var(--text-main)',
                    }}
                  >
                    {t('growthChartTitle')}
                  </h2>
                  <DualLineChart
                    labels={growthResult.rows.map((r) => r.age)}
                    lineA={growthResult.rows.map((r) => r.endingBalance)}
                    lineB={growthResult.rows.map((r) => r.realEndingBalance)}
                    labelA={t('nominalBalanceLabel')}
                    labelB={t('realBalanceLabel')}
                    colorA="#10b981"
                    colorB="#3b82f6"
                    currency={currency}
                    locale={locale}
                  />
                </div>

                <div style={{ ...cardStyle, marginTop: '18px' }}>
                  <h2
                    style={{
                      margin: '0 0 12px',
                      fontSize: '1.04rem',
                      fontWeight: 700,
                      color: 'var(--text-main)',
                    }}
                  >
                    {t('scheduleTitle')}
                  </h2>
                  <div className="ret-table-wrap">
                    <table className="ret-table">
                      <thead>
                        <tr>
                          <th>{t('colAge')}</th>
                          <th>{t('colSalary')}</th>
                          <th>{t('colEmployee')}</th>
                          <th>{t('colMatch')}</th>
                          <th>{t('colGrowth')}</th>
                          <th>{t('nominalBalanceLabel')}</th>
                          <th>{t('realBalanceLabel')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {visibleRows.map((r) => (
                          <tr key={r.age}>
                            <td>
                              {r.age}
                              {r.cappedByIrs ? ' *' : ''}
                            </td>
                            <td>{fmt(r.salary)}</td>
                            <td>{fmt(r.employeeContribution)}</td>
                            <td style={{ color: '#059669' }}>{fmt(r.employerMatch)}</td>
                            <td style={{ color: '#7c3aed' }}>{fmt(r.investmentGrowth)}</td>
                            <td style={{ fontWeight: 700 }}>{fmt(r.endingBalance)}</td>
                            <td style={{ color: '#0284c7' }}>{fmt(r.realEndingBalance)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {growthResult.rows.length > 15 && (
                    <div
                      className="ret-no-print"
                      style={{ marginTop: '10px', textAlign: 'center' }}
                    >
                      <button
                        type="button"
                        onClick={() => setShowAllRows((p) => !p)}
                        style={btnSecondary}
                      >
                        {showAllRows
                          ? t('showFewerRowsBtn')
                          : t('showAllRowsBtn', { count: growthResult.rows.length })}
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </section>
        )}

        {/* ===================== TAB 2: LONGEVITY ===================== */}
        {activeTab === 'longevity' && (
          <section aria-label={t('tabLongevity')}>
            <div className="ret-grid">
              <div style={cardStyle}>
                <h2
                  style={{
                    margin: '0 0 10px',
                    fontSize: '1.04rem',
                    fontWeight: 700,
                    color: 'var(--text-main)',
                  }}
                >
                  {t('longevityHeading')}
                </h2>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label htmlFor="lon-nest" style={labelStyle}>
                      {t('startingNestEggLabel')} ({currencyMeta.symbol})
                    </label>
                    <input
                      id="lon-nest"
                      type="number"
                      min="0"
                      placeholder={String(Math.round(growthResult.realEndingBalance))}
                      value={nestEggOverride}
                      onChange={(e) => setNestEggOverride(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="lon-spend" style={labelStyle}>
                      {t('monthlySpendingLabel')} ({currencyMeta.symbol})
                    </label>
                    <input
                      id="lon-spend"
                      type="number"
                      min="0"
                      value={monthlySpending}
                      onChange={(e) => setMonthlySpending(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="lon-ss" style={labelStyle}>
                      {t('socialSecurityLabel')} ({currencyMeta.symbol})
                    </label>
                    <input
                      id="lon-ss"
                      type="number"
                      min="0"
                      value={socialSecurity}
                      onChange={(e) => setSocialSecurity(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="lon-pen" style={labelStyle}>
                      {t('pensionLabel')} ({currencyMeta.symbol})
                    </label>
                    <input
                      id="lon-pen"
                      type="number"
                      min="0"
                      value={pension}
                      onChange={(e) => setPension(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="lon-ret" style={labelStyle}>
                      {t('retireReturnLabel')} (%)
                    </label>
                    <input
                      id="lon-ret"
                      type="number"
                      min="0"
                      max="15"
                      step="0.25"
                      value={retireReturnPct}
                      onChange={(e) => setRetireReturnPct(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="lon-tax" style={labelStyle}>
                      {t('withdrawalTaxLabel')} (%)
                    </label>
                    <input
                      id="lon-tax"
                      type="number"
                      min="0"
                      max="50"
                      step="1"
                      value={withdrawalTaxPct}
                      onChange={(e) => setWithdrawalTaxPct(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                </div>
                <p style={{ margin: '10px 0 0', fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  {t('longevitySyncNote', { amount: fmt(effectiveNestEgg) })}
                </p>
              </div>

              <div style={cardStyle}>
                <div
                  style={{
                    ...labelStyle,
                    color: longevityResult.runsOutAge === null ? '#059669' : '#d97706',
                  }}
                >
                  {t('longevityResultLabel')}
                </div>
                <div
                  style={{
                    fontSize: '1.9rem',
                    fontWeight: 800,
                    color: 'var(--text-main)',
                    marginBottom: '12px',
                  }}
                >
                  {longevityResult.runsOutAge === null
                    ? t('lastsPast105')
                    : t('lastsUntilAge', {
                        age: longevityResult.runsOutAge.toFixed(1),
                        years: longevityResult.yearsLasted.toFixed(1),
                      })}
                </div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                    gap: '8px',
                    marginBottom: '12px',
                  }}
                >
                  <div
                    style={{
                      padding: '10px',
                      borderRadius: '9px',
                      backgroundColor: 'var(--bg-page)',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    <div style={labelStyle}>{t('balanceAtAge', { age: 90 })}</div>
                    <strong>{fmt(longevityResult.balanceAt90)}</strong>
                  </div>
                  <div
                    style={{
                      padding: '10px',
                      borderRadius: '9px',
                      backgroundColor: 'var(--bg-page)',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    <div style={labelStyle}>{t('balanceAtAge', { age: 95 })}</div>
                    <strong>{fmt(longevityResult.balanceAt95)}</strong>
                  </div>
                  <div
                    style={{
                      padding: '10px',
                      borderRadius: '9px',
                      backgroundColor: 'var(--bg-page)',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    <div style={labelStyle}>{t('balanceAtAge', { age: 100 })}</div>
                    <strong>{fmt(longevityResult.balanceAt100)}</strong>
                  </div>
                </div>
                <p style={{ margin: '0 0 10px', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  {t('firstYearWithdrawalLabel')}:{' '}
                  <strong style={{ color: 'var(--text-main)' }}>
                    {fmt(longevityResult.monthlyGapYear1)}
                  </strong>
                </p>
                <p
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    margin: '0',
                    fontSize: '0.76rem',
                    color: 'var(--text-muted)',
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

            {longevityResult.rows.length > 1 && (
              <div style={{ ...cardStyle, marginTop: '18px' }}>
                <h2
                  style={{
                    margin: '0 0 10px',
                    fontSize: '1.04rem',
                    fontWeight: 700,
                    color: 'var(--text-main)',
                  }}
                >
                  {t('longevityChartTitle')}
                </h2>
                <DualLineChart
                  labels={longevityResult.rows.map((r) => r.age)}
                  lineA={longevityResult.rows.map((r) => r.endingBalance)}
                  lineB={longevityResult.rows.map((r) => r.annualSpendingNeeded)}
                  labelA={t('endingBalanceLegend')}
                  labelB={t('annualSpendLegend')}
                  colorA="#10b981"
                  colorB="#f59e0b"
                  currency={currency}
                  locale={locale}
                />
              </div>
            )}
          </section>
        )}

        {/* ===================== TAB 3: TRADITIONAL VS ROTH ===================== */}
        {activeTab === 'roth' && (
          <section aria-label={t('tabRoth')}>
            <div className="ret-grid">
              <div style={cardStyle}>
                <h2
                  style={{
                    margin: '0 0 10px',
                    fontSize: '1.04rem',
                    fontWeight: 700,
                    color: 'var(--text-main)',
                  }}
                >
                  {t('rothHeading')}
                </h2>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <label htmlFor="roth-gross" style={labelStyle}>
                      {t('grossAnnualContribLabel')} ({currencyMeta.symbol})
                    </label>
                    <input
                      id="roth-gross"
                      type="number"
                      min="0"
                      value={rothGrossAnnual}
                      onChange={(e) => setRothGrossAnnual(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="roth-cur-tax" style={labelStyle}>
                      {t('currentTaxRateLabel')} (%)
                    </label>
                    <input
                      id="roth-cur-tax"
                      type="number"
                      min="0"
                      max="55"
                      step="1"
                      value={currentTaxPct}
                      onChange={(e) => setCurrentTaxPct(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="roth-ret-tax" style={labelStyle}>
                      {t('retireTaxRateLabel')} (%)
                    </label>
                    <input
                      id="roth-ret-tax"
                      type="number"
                      min="0"
                      max="55"
                      step="1"
                      value={retirementTaxPct}
                      onChange={(e) => setRetirementTaxPct(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                </div>
                <p style={{ margin: '10px 0 0', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  {t('rothHorizonNote', { years: rothResult.years, rate: annualReturnPct })}
                </p>
              </div>

              <div style={cardStyle}>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: '10px',
                    marginBottom: '12px',
                  }}
                >
                  <div
                    style={{
                      padding: '12px',
                      borderRadius: '11px',
                      backgroundColor:
                        rothResult.winner === 'traditional'
                          ? 'rgba(16, 185, 129, 0.09)'
                          : 'var(--bg-page)',
                      border: `1px solid ${rothResult.winner === 'traditional' ? '#10b981' : 'var(--border-color)'}`,
                    }}
                  >
                    <div style={labelStyle}>{t('traditionalLabel')}</div>
                    <strong style={{ fontSize: '1.3rem', color: 'var(--text-main)' }}>
                      {fmt(rothResult.tradAfterTaxBalance)}
                    </strong>
                    <div
                      style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '3px' }}
                    >
                      {t('preTaxTotalLabel')}: {fmt(rothResult.tradPreTaxBalance)}
                    </div>
                  </div>
                  <div
                    style={{
                      padding: '12px',
                      borderRadius: '11px',
                      backgroundColor:
                        rothResult.winner === 'roth'
                          ? 'rgba(16, 185, 129, 0.09)'
                          : 'var(--bg-page)',
                      border: `1px solid ${rothResult.winner === 'roth' ? '#10b981' : 'var(--border-color)'}`,
                    }}
                  >
                    <div style={labelStyle}>{t('rothLabel')}</div>
                    <strong style={{ fontSize: '1.3rem', color: 'var(--text-main)' }}>
                      {fmt(rothResult.rothTaxFreeBalance)}
                    </strong>
                    <div
                      style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '3px' }}
                    >
                      {t('afterTaxContribLabel')}: {fmt(rothResult.rothContributionAfterTax)}/yr
                    </div>
                  </div>
                </div>
                <p
                  style={{
                    margin: '0 0 12px',
                    fontSize: '0.88rem',
                    fontWeight: 700,
                    color: '#059669',
                  }}
                >
                  {rothResult.winner === 'tie'
                    ? t('rothTieMsg')
                    : rothResult.winner === 'roth'
                      ? t('rothWinsMsg', { amount: fmt(rothResult.advantageAmount) })
                      : t('tradWinsMsg', { amount: fmt(rothResult.advantageAmount) })}
                </p>
                <p
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    margin: 0,
                    fontSize: '0.76rem',
                    color: 'var(--text-muted)',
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
          </section>
        )}

        <div className="ret-no-print">
          <NextStepTools currentSlug="401k-retirement-calculator" />
        </div>

        <div className="ret-no-print">
          <ToolSeoContent
            toolSlug="401k-retirement-calculator"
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
      </div>
    </GlobalContainer>
  );
}
