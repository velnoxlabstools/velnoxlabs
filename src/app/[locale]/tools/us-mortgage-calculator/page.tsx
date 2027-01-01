'use client';

import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import { NextStepTools } from '@/features/tools/sections/NextStepTools';
import {
  CURRENCIES,
  MORTGAGE_EXAMPLE,
  getCurrencyMeta,
  getDefaultCurrencyForLocale,
  getScaledMortgageExample,
  formatMoney,
  formatPayoffDate,
  getProgramDefaults,
  simulateMortgage,
  calcAffordability,
  buildMortgageCsv,
  type LoanProgram,
  type DtiProfile,
} from './mortgageEngine';
import {
  Home,
  Calculator,
  Scale,
  Sparkles,
  RotateCcw,
  Copy,
  Check,
  Download,
  Printer,
  ShieldCheck,
  Info,
  TrendingDown,
  ArrowRight,
} from 'lucide-react';

type ActiveTab = 'payment' | 'affordability' | 'compare';
type ScheduleView = 'yearly' | 'monthly';

const DEFAULT_BASE_DATE = new Date(2027, 0, 1);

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

function PitiDonutChart({
  segments,
  centerValue,
  centerLabel,
}: {
  segments: Array<{ label: string; value: number; color: string }>;
  centerValue: string;
  centerLabel: string;
}) {
  const active = segments.filter((s) => s.value > 0);
  const total = active.reduce((sum, s) => sum + s.value, 0) || 1;
  const r = 56;
  const circ = 2 * Math.PI * r;
  let offset = 0;

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '16px' }}>
      <svg width="144" height="144" viewBox="0 0 144 144" role="img" aria-label={centerLabel}>
        <circle cx="72" cy="72" r={r} fill="none" stroke="var(--border-color)" strokeWidth="18" />
        {active.map((s) => {
          const frac = s.value / total;
          const dash = frac * circ;
          const curOffset = offset;
          offset += dash;
          return (
            <circle
              key={s.label}
              cx="72"
              cy="72"
              r={r}
              fill="none"
              stroke={s.color}
              strokeWidth="18"
              strokeDasharray={`${dash.toFixed(2)} ${(circ - dash).toFixed(2)}`}
              strokeDashoffset={(-curOffset).toFixed(2)}
              transform="rotate(-90 72 72)"
            />
          );
        })}
        <text
          x="72"
          y="69"
          textAnchor="middle"
          fontSize="14"
          fontWeight="800"
          fill="var(--text-main)"
        >
          {centerValue}
        </text>
        <text x="72" y="86" textAnchor="middle" fontSize="10" fill="var(--text-muted)">
          {centerLabel}
        </text>
      </svg>
      <div style={{ display: 'grid', gap: '6px', flex: '1 1 160px' }}>
        {active.map((s) => (
          <div
            key={s.label}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '8px',
              fontSize: '0.8rem',
            }}
          >
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                color: 'var(--text-muted)',
              }}
            >
              <span
                style={{
                  width: '9px',
                  height: '9px',
                  borderRadius: '50%',
                  backgroundColor: s.color,
                  display: 'inline-block',
                }}
              />
              {s.label}
            </span>
            <strong style={{ color: 'var(--text-main)' }}>
              {((s.value / total) * 100).toFixed(0)}%
            </strong>
          </div>
        ))}
      </div>
    </div>
  );
}

function BalanceEquityChart({
  balanceCurve,
  equityCurve,
  balanceLabel,
  equityLabel,
  yearsLabel,
  currency,
  locale,
}: {
  balanceCurve: number[];
  equityCurve: number[];
  balanceLabel: string;
  equityLabel: string;
  yearsLabel: string;
  currency: string;
  locale: string;
}) {
  if (balanceCurve.length < 2) return null;
  const w = 640;
  const h = 210;
  const padL = 70;
  const padR = 16;
  const padT = 16;
  const padB = 32;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const maxVal = Math.max(...balanceCurve, ...equityCurve, 1);
  const maxIdx = Math.max(balanceCurve.length - 1, 1);

  const toPoints = (arr: number[]) =>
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
              backgroundColor: '#ef4444',
              display: 'inline-block',
              borderRadius: '2px',
            }}
          />
          {balanceLabel}
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <span
            style={{
              width: '14px',
              height: '3px',
              backgroundColor: '#10b981',
              display: 'inline-block',
              borderRadius: '2px',
            }}
          />
          {equityLabel}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        style={{ width: '100%', height: 'auto', display: 'block' }}
        role="img"
        aria-label={`${balanceLabel} vs ${equityLabel}`}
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
                {formatMoney(maxVal * t, currency, locale, false)}
              </text>
            </g>
          );
        })}
        {[0, 0.5, 1].map((t) => {
          const x = padL + t * plotW;
          const yr = Math.round((maxIdx / 12) * t);
          return (
            <text
              key={t}
              x={x}
              y={h - 10}
              textAnchor={t === 0 ? 'start' : t === 1 ? 'end' : 'middle'}
              fontSize="10"
              fill="var(--text-muted)"
            >
              {yr === 0 ? '0' : `${yr} ${yearsLabel}`}
            </text>
          );
        })}
        <polyline fill="none" stroke="#ef4444" strokeWidth="2.4" points={toPoints(balanceCurve)} />
        <polyline fill="none" stroke="#10b981" strokeWidth="2.4" points={toPoints(equityCurve)} />
      </svg>
    </div>
  );
}

export default function UsMortgageCalculatorPage() {
  const t = useTranslations('ToolUI.usMortgageCalculator');
  const locale = useLocale();

  const [baseDate, setBaseDate] = useState<Date>(DEFAULT_BASE_DATE);
  useEffect(() => {
    setBaseDate(new Date());
  }, []);

  const defaultCurr = useMemo(() => getDefaultCurrencyForLocale(locale), [locale]);
  const initialEx = useMemo(
    () => getScaledMortgageExample(getDefaultCurrencyForLocale(locale)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const [activeTab, setActiveTab] = useState<ActiveTab>('payment');
  const [currency, setCurrency] = useState(defaultCurr);
  const [program, setProgram] = useState<LoanProgram>('conventional');

  const [homePrice, setHomePrice] = useState(String(initialEx.homePrice));
  const [downPayment, setDownPayment] = useState(String(initialEx.downPayment));
  const [downPct, setDownPct] = useState('20');
  const [apr, setApr] = useState(String(initialEx.aprPct));
  const [termYears, setTermYears] = useState(String(initialEx.termYears));
  const [propertyTaxAnnual, setPropertyTaxAnnual] = useState(String(initialEx.propertyTaxAnnual));
  const [homeInsuranceAnnual, setHomeInsuranceAnnual] = useState(
    String(initialEx.homeInsuranceAnnual)
  );
  const [hoaMonthly, setHoaMonthly] = useState(String(initialEx.hoaMonthly));
  const [pmiAnnualRate, setPmiAnnualRate] = useState(String(initialEx.pmiAnnualRatePct));
  const [upfrontFeePct, setUpfrontFeePct] = useState(String(initialEx.upfrontFeePct));

  const [extraMonthly, setExtraMonthly] = useState(String(initialEx.extraMonthly));
  const [extraAnnual, setExtraAnnual] = useState('0');
  const [lumpSum, setLumpSum] = useState('0');
  const [lumpSumMonth, setLumpSumMonth] = useState('12');

  const [scheduleView, setScheduleView] = useState<ScheduleView>('yearly');
  const [showAllMonthly, setShowAllMonthly] = useState(false);
  const [copied, setCopied] = useState(false);

  // Affordability state
  const [annualIncome, setAnnualIncome] = useState(String(initialEx.annualIncome));
  const [monthlyDebts, setMonthlyDebts] = useState(String(initialEx.monthlyDebts));
  const [dtiProfile, setDtiProfile] = useState<DtiProfile>('conservative');
  const [taxRatePct, setTaxRatePct] = useState('1.2');

  const prevLocaleRef = useRef(locale);
  useEffect(() => {
    if (prevLocaleRef.current !== locale) {
      prevLocaleRef.current = locale;
      const nextCurr = getDefaultCurrencyForLocale(locale);
      const ex = getScaledMortgageExample(nextCurr);
      setCurrency(nextCurr);
      setHomePrice(String(ex.homePrice));
      setDownPayment(String(ex.downPayment));
      setDownPct('20');
      setPropertyTaxAnnual(String(ex.propertyTaxAnnual));
      setHomeInsuranceAnnual(String(ex.homeInsuranceAnnual));
      setExtraMonthly(String(ex.extraMonthly));
      setAnnualIncome(String(ex.annualIncome));
      setMonthlyDebts(String(ex.monthlyDebts));
    }
  }, [locale]);

  const currencyMeta = getCurrencyMeta(currency);
  const fmt = useCallback(
    (v: number) => formatMoney(v, currency, locale, false),
    [currency, locale]
  );
  const fmtDec = useCallback(
    (v: number) => formatMoney(v, currency, locale, true),
    [currency, locale]
  );

  const formatDuration = useCallback(
    (months: number) => {
      if (months <= 0) return '—';
      const y = Math.floor(months / 12);
      const m = months % 12;
      const parts: string[] = [];
      if (y > 0) parts.push(`${y} ${t('yearsShort')}`);
      if (m > 0) parts.push(`${m} ${t('monthsShort')}`);
      return parts.join(' ');
    },
    [t]
  );

  const handleSelectProgram = (next: LoanProgram) => {
    setProgram(next);
    const d = getProgramDefaults(next);
    const price = parseNum(homePrice) || MORTGAGE_EXAMPLE.homePrice;
    setDownPct(String(d.downPct));
    setDownPayment(String(Math.round((price * d.downPct) / 100)));
    setApr(String(d.apr));
    setPmiAnnualRate(String(d.pmiAnnualPct));
    setUpfrontFeePct(String(d.upfrontFeePct));
  };

  const handleHomePriceChange = (raw: string) => {
    setHomePrice(raw);
    const price = parseNum(raw);
    const pct = parseNum(downPct);
    if (price > 0) {
      setDownPayment(String(Math.round((price * pct) / 100)));
    }
  };

  const handleDownDollarChange = (raw: string) => {
    setDownPayment(raw);
    const price = parseNum(homePrice);
    const down = parseNum(raw);
    if (price > 0) {
      setDownPct(((down / price) * 100).toFixed(1));
    }
  };

  const handleDownPctChange = (raw: string) => {
    setDownPct(raw);
    const price = parseNum(homePrice);
    const pct = Math.min(100, parseNum(raw));
    if (price > 0) {
      setDownPayment(String(Math.round((price * pct) / 100)));
    }
  };

  const handleLoadExample = () => {
    const ex = getScaledMortgageExample(currency);
    setProgram('conventional');
    setHomePrice(String(ex.homePrice));
    setDownPayment(String(ex.downPayment));
    setDownPct('20');
    setApr(String(ex.aprPct));
    setTermYears(String(ex.termYears));
    setPropertyTaxAnnual(String(ex.propertyTaxAnnual));
    setHomeInsuranceAnnual(String(ex.homeInsuranceAnnual));
    setHoaMonthly(String(ex.hoaMonthly));
    setPmiAnnualRate(String(ex.pmiAnnualRatePct));
    setUpfrontFeePct('0');
    setExtraMonthly(String(ex.extraMonthly));
    setExtraAnnual('0');
    setLumpSum('0');
    setLumpSumMonth('12');
    setAnnualIncome(String(ex.annualIncome));
    setMonthlyDebts(String(ex.monthlyDebts));
    setTaxRatePct('1.2');
    setDtiProfile('conservative');
  };

  const handleReset = () => {
    setHomePrice('');
    setDownPayment('');
    setDownPct('20');
    setApr('');
    setPropertyTaxAnnual('');
    setHomeInsuranceAnnual('');
    setHoaMonthly('');
    setExtraMonthly('');
    setExtraAnnual('');
    setLumpSum('');
    setAnnualIncome('');
    setMonthlyDebts('');
  };

  const result = useMemo(
    () =>
      simulateMortgage({
        program,
        homePrice: parseNum(homePrice),
        downPayment: parseNum(downPayment),
        aprPct: parseNum(apr),
        termYears: Math.max(1, parseNum(termYears) || 30),
        propertyTaxAnnual: parseNum(propertyTaxAnnual),
        homeInsuranceAnnual: parseNum(homeInsuranceAnnual),
        hoaMonthly: parseNum(hoaMonthly),
        pmiAnnualRatePct: parseNum(pmiAnnualRate),
        upfrontFeePct: parseNum(upfrontFeePct),
        extraMonthly: parseNum(extraMonthly),
        extraAnnual: parseNum(extraAnnual),
        lumpSum: parseNum(lumpSum),
        lumpSumMonth: Math.max(1, parseInt(lumpSumMonth, 10) || 1),
      }),
    [
      program,
      homePrice,
      downPayment,
      apr,
      termYears,
      propertyTaxAnnual,
      homeInsuranceAnnual,
      hoaMonthly,
      pmiAnnualRate,
      upfrontFeePct,
      extraMonthly,
      extraAnnual,
      lumpSum,
      lumpSumMonth,
    ]
  );

  const termComparisons = useMemo(() => {
    return [15, 20, 30].map((yrs) => ({
      years: yrs,
      res: simulateMortgage({
        program,
        homePrice: parseNum(homePrice),
        downPayment: parseNum(downPayment),
        aprPct: parseNum(apr),
        termYears: yrs,
        propertyTaxAnnual: parseNum(propertyTaxAnnual),
        homeInsuranceAnnual: parseNum(homeInsuranceAnnual),
        hoaMonthly: parseNum(hoaMonthly),
        pmiAnnualRatePct: parseNum(pmiAnnualRate),
        upfrontFeePct: parseNum(upfrontFeePct),
        extraMonthly: 0,
        extraAnnual: 0,
        lumpSum: 0,
        lumpSumMonth: 12,
      }),
    }));
  }, [
    program,
    homePrice,
    downPayment,
    apr,
    propertyTaxAnnual,
    homeInsuranceAnnual,
    hoaMonthly,
    pmiAnnualRate,
    upfrontFeePct,
  ]);

  const affordResult = useMemo(
    () =>
      calcAffordability({
        annualIncome: parseNum(annualIncome),
        monthlyDebts: parseNum(monthlyDebts),
        downPayment: parseNum(downPayment),
        aprPct: parseNum(apr) || 6.5,
        termYears: Math.max(1, parseNum(termYears) || 30),
        propertyTaxRatePct: parseNum(taxRatePct),
        insuranceAnnual: parseNum(homeInsuranceAnnual),
        hoaMonthly: parseNum(hoaMonthly),
        pmiAnnualRatePct: parseNum(pmiAnnualRate),
        program,
        dtiProfile,
      }),
    [
      annualIncome,
      monthlyDebts,
      downPayment,
      apr,
      termYears,
      taxRatePct,
      homeInsuranceAnnual,
      hoaMonthly,
      pmiAnnualRate,
      program,
      dtiProfile,
    ]
  );

  const handleCopySummary = async () => {
    if (!result.valid) return;
    const text = [
      t('title'),
      `${t('homePriceLabel')}: ${fmt(parseNum(homePrice))} | ${t('downPaymentLabel')}: ${fmt(parseNum(downPayment))} (${result.downPaymentPct.toFixed(1)}%)`,
      `${t('loanAmountLabel')}: ${fmt(result.financedLoanAmount)} @ ${parseNum(apr)}%`,
      `${t('totalMonthlyLabel')}: ${fmtDec(result.totalMonthlyPITI)}`,
      `${t('piLabel')}: ${fmtDec(result.monthlyPI)} | ${t('taxLabel')}: ${fmtDec(result.monthlyTax)} | ${t('insuranceLabel')}: ${fmtDec(result.monthlyInsurance)}`,
      `${t('totalInterestLabel')}: ${fmt(result.totalInterest)}`,
      `${t('payoffDateLabel')}: ${formatPayoffDate(result.months, locale, baseDate)}`,
    ].join('\n');
    const ok = await safeCopy(text);
    if (ok) {
      setCopied(true);
      if (typeof window !== 'undefined') window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleExportCsv = () => {
    if (!result.monthlySchedule.length) return;
    const csv = buildMortgageCsv(
      result.monthlySchedule,
      {
        month: t('colMonth'),
        date: t('colDate'),
        pi: t('piLabel'),
        principal: t('colPrincipal'),
        interest: t('colInterest'),
        extra: t('colExtra'),
        pmi: t('pmiLabel'),
        escrow: t('colEscrow'),
        total: t('colTotal'),
        balance: t('colBalance'),
        equity: t('colEquity'),
      },
      locale,
      baseDate
    );
    triggerCsv(csv, 'us-mortgage-amortization.csv');
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') window.print();
  };

  const visibleMonthlyRows = showAllMonthly
    ? result.monthlySchedule
    : result.monthlySchedule.slice(0, 24);

  return (
    <GlobalContainer>
      <style>{`
        .mtg-print-only { display: none; }
        @media print {
          .mtg-no-print { display: none !important; }
          .mtg-print-only { display: block !important; margin-bottom: 12px; }
        }
        .mtg-grid {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr);
          gap: 18px;
          align-items: start;
        }
        @media (max-width: 920px) {
          .mtg-grid { grid-template-columns: minmax(0, 1fr); }
        }
        .mtg-table-wrap {
          overflow-x: auto;
          border: 1px solid var(--border-color);
          border-radius: 10px;
        }
        .mtg-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 0.81rem;
          min-width: 620px;
        }
        .mtg-table th, .mtg-table td {
          padding: 8px 10px;
          border-bottom: 1px solid var(--border-color);
          text-align: right;
          white-space: nowrap;
        }
        .mtg-table th:first-child, .mtg-table td:first-child,
        .mtg-table th.left, .mtg-table td.left { text-align: left; }
        .mtg-table th {
          background-color: var(--bg-page);
          color: var(--text-muted);
          font-weight: 700;
          font-size: 0.72rem;
          text-transform: uppercase;
        }
        .mtg-table tr:last-child td { border-bottom: none; }
      `}</style>

      <div style={{ maxWidth: '1120px', margin: '0 auto', padding: '18px 0 40px' }}>
        <div className="mtg-print-only">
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
              className="mtg-no-print"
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
          className="mtg-no-print"
          role="tablist"
          aria-label={t('tabsAriaLabel')}
          style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '16px' }}
        >
          {(
            [
              { id: 'payment', label: t('tabPayment'), icon: Home },
              { id: 'affordability', label: t('tabAffordability'), icon: Calculator },
              { id: 'compare', label: t('tabCompare'), icon: Scale },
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

        {/* ===================== TAB 1: PAYMENT & PITI ===================== */}
        {activeTab === 'payment' && (
          <section aria-label={t('tabPayment')}>
            <div className="mtg-grid">
              {/* Inputs */}
              <div style={cardStyle}>
                <div
                  style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '12px' }}
                >
                  {(
                    [
                      { id: 'conventional', label: t('programConv') },
                      { id: 'fha', label: t('programFha') },
                      { id: 'va', label: t('programVa') },
                    ] as const
                  ).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleSelectProgram(p.id)}
                      style={{
                        ...btnSecondary,
                        padding: '6px 11px',
                        fontSize: '0.78rem',
                        borderColor: program === p.id ? '#10b981' : 'var(--border-color)',
                        backgroundColor:
                          program === p.id ? 'rgba(16, 185, 129, 0.12)' : 'var(--bg-page)',
                        color: program === p.id ? '#059669' : 'var(--text-main)',
                      }}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                {/* Quick Home Price Presets */}
                <div
                  style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '12px' }}
                >
                  {[275000, 400000, 550000, 750000].map((baseVal) => {
                    const scaledVal = Math.round(baseVal * currencyMeta.scale);
                    const labelTxt =
                      scaledVal >= 1_000_000
                        ? `${currencyMeta.symbol}${(scaledVal / 1_000_000).toFixed(scaledVal % 1_000_000 === 0 ? 0 : 1)}M`
                        : `${currencyMeta.symbol}${Math.round(scaledVal / 1000)}k`;
                    return (
                      <button
                        key={baseVal}
                        type="button"
                        onClick={() => handleHomePriceChange(String(scaledVal))}
                        style={{ ...btnSecondary, padding: '4px 9px', fontSize: '0.73rem' }}
                      >
                        {labelTxt}
                      </button>
                    );
                  })}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label htmlFor="mtg-price" style={labelStyle}>
                      {t('homePriceLabel')} ({currencyMeta.symbol})
                    </label>
                    <input
                      id="mtg-price"
                      type="number"
                      min="0"
                      step="any"
                      value={homePrice}
                      onChange={(e) => handleHomePriceChange(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="mtg-apr" style={labelStyle}>
                      {t('aprLabel')} (%)
                    </label>
                    <input
                      id="mtg-apr"
                      type="number"
                      min="0"
                      max="30"
                      step="0.05"
                      value={apr}
                      onChange={(e) => setApr(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="mtg-down" style={labelStyle}>
                      {t('downPaymentLabel')} ({currencyMeta.symbol})
                    </label>
                    <input
                      id="mtg-down"
                      type="number"
                      min="0"
                      step="any"
                      value={downPayment}
                      onChange={(e) => handleDownDollarChange(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="mtg-down-pct" style={labelStyle}>
                      {t('downPaymentPctLabel')}
                    </label>
                    <input
                      id="mtg-down-pct"
                      type="number"
                      min="0"
                      max="100"
                      step="0.5"
                      value={downPct}
                      onChange={(e) => handleDownPctChange(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="mtg-term" style={labelStyle}>
                      {t('termLabel')}
                    </label>
                    <select
                      id="mtg-term"
                      value={termYears}
                      onChange={(e) => setTermYears(e.target.value)}
                      style={inputStyle}
                    >
                      <option value="30">30 {t('yearsLabel')}</option>
                      <option value="20">20 {t('yearsLabel')}</option>
                      <option value="15">15 {t('yearsLabel')}</option>
                      <option value="10">10 {t('yearsLabel')}</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="mtg-tax" style={labelStyle}>
                      {t('propertyTaxAnnualLabel')} ({currencyMeta.symbol})
                    </label>
                    <input
                      id="mtg-tax"
                      type="number"
                      min="0"
                      step="any"
                      value={propertyTaxAnnual}
                      onChange={(e) => setPropertyTaxAnnual(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="mtg-ins" style={labelStyle}>
                      {t('insuranceAnnualLabel')} ({currencyMeta.symbol})
                    </label>
                    <input
                      id="mtg-ins"
                      type="number"
                      min="0"
                      step="any"
                      value={homeInsuranceAnnual}
                      onChange={(e) => setHomeInsuranceAnnual(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="mtg-hoa" style={labelStyle}>
                      {t('hoaMonthlyLabel')} ({currencyMeta.symbol})
                    </label>
                    <input
                      id="mtg-hoa"
                      type="number"
                      min="0"
                      step="any"
                      value={hoaMonthly}
                      onChange={(e) => setHoaMonthly(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  {program !== 'va' && (
                    <div>
                      <label htmlFor="mtg-pmi" style={labelStyle}>
                        {program === 'fha' ? t('fhaMipRateLabel') : t('pmiRateLabel')} (%)
                      </label>
                      <input
                        id="mtg-pmi"
                        type="number"
                        min="0"
                        max="5"
                        step="0.05"
                        value={pmiAnnualRate}
                        onChange={(e) => setPmiAnnualRate(e.target.value)}
                        style={inputStyle}
                      />
                    </div>
                  )}
                  {program !== 'conventional' && (
                    <div>
                      <label htmlFor="mtg-upfront" style={labelStyle}>
                        {program === 'fha' ? t('fhaUpfrontLabel') : t('vaFundingFeeLabel')} (%)
                      </label>
                      <input
                        id="mtg-upfront"
                        type="number"
                        min="0"
                        max="10"
                        step="0.05"
                        value={upfrontFeePct}
                        onChange={(e) => setUpfrontFeePct(e.target.value)}
                        style={inputStyle}
                      />
                    </div>
                  )}
                </div>

                {/* Extra Payments */}
                <div
                  style={{
                    marginTop: '14px',
                    paddingTop: '12px',
                    borderTop: '1px solid var(--border-color)',
                  }}
                >
                  <div style={{ ...labelStyle, color: 'var(--text-main)', marginBottom: '8px' }}>
                    {t('extraPaymentsHeading')}
                  </div>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                      gap: '10px',
                    }}
                  >
                    <div>
                      <label htmlFor="mtg-extra-mo" style={labelStyle}>
                        {t('extraMonthlyLabel')} ({currencyMeta.symbol})
                      </label>
                      <input
                        id="mtg-extra-mo"
                        type="number"
                        min="0"
                        step="any"
                        value={extraMonthly}
                        onChange={(e) => setExtraMonthly(e.target.value)}
                        style={inputStyle}
                      />
                    </div>
                    <div>
                      <label htmlFor="mtg-extra-yr" style={labelStyle}>
                        {t('extraAnnualLabel')} ({currencyMeta.symbol})
                      </label>
                      <input
                        id="mtg-extra-yr"
                        type="number"
                        min="0"
                        step="any"
                        value={extraAnnual}
                        onChange={(e) => setExtraAnnual(e.target.value)}
                        style={inputStyle}
                      />
                    </div>
                    <div>
                      <label htmlFor="mtg-lump" style={labelStyle}>
                        {t('lumpSumLabel')} ({currencyMeta.symbol})
                      </label>
                      <input
                        id="mtg-lump"
                        type="number"
                        min="0"
                        step="any"
                        value={lumpSum}
                        onChange={(e) => setLumpSum(e.target.value)}
                        style={inputStyle}
                      />
                    </div>
                    <div>
                      <label htmlFor="mtg-lump-mo" style={labelStyle}>
                        {t('lumpSumMonthLabel')}
                      </label>
                      <input
                        id="mtg-lump-mo"
                        type="number"
                        min="1"
                        max="360"
                        value={lumpSumMonth}
                        onChange={(e) => setLumpSumMonth(e.target.value)}
                        style={inputStyle}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Results */}
              <div style={cardStyle}>
                {!result.valid ? (
                  <div
                    style={{
                      textAlign: 'center',
                      padding: '28px 14px',
                      color: 'var(--text-muted)',
                    }}
                  >
                    <p style={{ margin: '0 0 12px' }}>{t('emptyStateMsg')}</p>
                    <button
                      type="button"
                      onClick={handleLoadExample}
                      style={{ ...btnSecondary, borderColor: '#10b981', color: '#059669' }}
                    >
                      <Sparkles size={14} aria-hidden="true" />
                      {t('loadExampleBtn')}
                    </button>
                  </div>
                ) : (
                  <>
                    <div style={{ marginBottom: '14px' }}>
                      <PitiDonutChart
                        centerValue={fmt(result.totalMonthlyPITI)}
                        centerLabel={t('perMonthLabel')}
                        segments={[
                          {
                            label: `${t('piLabel')}: ${fmt(result.monthlyPI)}`,
                            value: result.monthlyPI,
                            color: '#10b981',
                          },
                          {
                            label: `${t('taxLabel')}: ${fmt(result.monthlyTax)}`,
                            value: result.monthlyTax,
                            color: '#3b82f6',
                          },
                          {
                            label: `${t('insuranceLabel')}: ${fmt(result.monthlyInsurance)}`,
                            value: result.monthlyInsurance,
                            color: '#f59e0b',
                          },
                          {
                            label: `${t('pmiLabel')}: ${fmt(result.monthlyPMIInitial)}`,
                            value: result.monthlyPMIInitial,
                            color: '#ef4444',
                          },
                          {
                            label: `${t('hoaLabel')}: ${fmt(result.monthlyHOA)}`,
                            value: result.monthlyHOA,
                            color: '#8b5cf6',
                          },
                        ]}
                      />
                    </div>

                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                        gap: '10px',
                      }}
                    >
                      <div
                        style={{
                          padding: '11px',
                          borderRadius: '10px',
                          backgroundColor: 'var(--bg-page)',
                          border: '1px solid var(--border-color)',
                        }}
                      >
                        <div style={labelStyle}>{t('loanAmountLabel')}</div>
                        <strong style={{ fontSize: '1.08rem', color: 'var(--text-main)' }}>
                          {fmt(result.financedLoanAmount)}
                        </strong>
                        {result.upfrontFeeAmount > 0 && (
                          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                            +{fmt(result.upfrontFeeAmount)} {t('upfrontFeeNote')}
                          </div>
                        )}
                      </div>
                      <div
                        style={{
                          padding: '11px',
                          borderRadius: '10px',
                          backgroundColor: 'var(--bg-page)',
                          border: '1px solid var(--border-color)',
                        }}
                      >
                        <div style={labelStyle}>{t('totalInterestLabel')}</div>
                        <strong style={{ fontSize: '1.08rem', color: '#dc2626' }}>
                          {fmt(result.totalInterest)}
                        </strong>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                          {t('payoffDateLabel')}:{' '}
                          {formatPayoffDate(result.months, locale, baseDate)}
                        </div>
                      </div>
                      <div
                        style={{
                          padding: '11px',
                          borderRadius: '10px',
                          backgroundColor: 'rgba(16, 185, 129, 0.08)',
                          border: '1px solid rgba(16, 185, 129, 0.3)',
                        }}
                      >
                        <div style={{ ...labelStyle, color: '#059669' }}>
                          {t('interestSavedLabel')}
                        </div>
                        <strong style={{ fontSize: '1.08rem', color: '#059669' }}>
                          {result.interestSaved > 0 ? fmt(result.interestSaved) : '—'}
                        </strong>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                          {result.monthsSaved > 0
                            ? `${formatDuration(result.monthsSaved)} ${t('fasterLabel')}`
                            : '—'}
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
                        <div style={labelStyle}>{t('pmiStatusLabel')}</div>
                        <strong style={{ fontSize: '0.96rem', color: 'var(--text-main)' }}>
                          {result.monthlyPMIInitial <= 0
                            ? t('pmiNone')
                            : result.pmiDropMonth
                              ? `${t('pmiDropsAt')} ${formatPayoffDate(result.pmiDropMonth, locale, baseDate)}`
                              : t('pmiLifeOfLoan')}
                        </strong>
                        {result.totalPMI > 0 && (
                          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                            {t('totalPmiLabel')}: {fmt(result.totalPMI)}
                          </div>
                        )}
                      </div>
                    </div>

                    <div
                      className="mtg-no-print"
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
                  </>
                )}
              </div>
            </div>

            {result.valid && (
              <>
                <div style={{ ...cardStyle, marginTop: '18px' }}>
                  <h2
                    style={{
                      margin: '0 0 10px',
                      fontSize: '1.04rem',
                      fontWeight: 700,
                      color: 'var(--text-main)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '7px',
                    }}
                  >
                    <TrendingDown size={17} color="#059669" aria-hidden="true" />
                    {t('chartTitle')}
                  </h2>
                  <BalanceEquityChart
                    balanceCurve={result.balanceCurve}
                    equityCurve={result.equityCurve}
                    balanceLabel={t('colBalance')}
                    equityLabel={t('colEquity')}
                    yearsLabel={t('yearsShort')}
                    currency={currency}
                    locale={locale}
                  />
                </div>

                <div style={{ ...cardStyle, marginTop: '18px' }}>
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
                      style={{
                        margin: 0,
                        fontSize: '1.04rem',
                        fontWeight: 700,
                        color: 'var(--text-main)',
                      }}
                    >
                      {t('scheduleTitle')}
                    </h2>
                    <div className="mtg-no-print" style={{ display: 'flex', gap: '6px' }}>
                      {(['yearly', 'monthly'] as const).map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => setScheduleView(v)}
                          style={{
                            ...btnSecondary,
                            padding: '6px 11px',
                            borderColor: scheduleView === v ? '#10b981' : 'var(--border-color)',
                            color: scheduleView === v ? '#059669' : 'var(--text-main)',
                          }}
                        >
                          {v === 'yearly' ? t('viewYearly') : t('viewMonthly')}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="mtg-table-wrap">
                    {scheduleView === 'yearly' ? (
                      <table className="mtg-table">
                        <thead>
                          <tr>
                            <th className="left">{t('colYear')}</th>
                            <th>{t('colPrincipal')}</th>
                            <th>{t('colInterest')}</th>
                            <th>{t('colExtra')}</th>
                            <th>{t('pmiLabel')}</th>
                            <th>{t('colBalance')}</th>
                            <th>{t('colEquity')}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {result.yearlySchedule.map((r) => (
                            <tr key={r.year}>
                              <td className="left">{r.year}</td>
                              <td>{fmt(r.principal)}</td>
                              <td style={{ color: '#dc2626' }}>{fmt(r.interest)}</td>
                              <td
                                style={{
                                  color: r.extraPayment > 0 ? '#059669' : 'var(--text-muted)',
                                }}
                              >
                                {r.extraPayment > 0 ? fmt(r.extraPayment) : '—'}
                              </td>
                              <td>{r.pmi > 0 ? fmt(r.pmi) : '—'}</td>
                              <td style={{ fontWeight: 700 }}>{fmt(r.endingBalance)}</td>
                              <td style={{ color: '#059669', fontWeight: 600 }}>{fmt(r.equity)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : (
                      <table className="mtg-table">
                        <thead>
                          <tr>
                            <th className="left">{t('colMonth')}</th>
                            <th className="left">{t('colDate')}</th>
                            <th>{t('colPrincipal')}</th>
                            <th>{t('colInterest')}</th>
                            <th>{t('pmiLabel')}</th>
                            <th>{t('colEscrow')}</th>
                            <th>{t('colBalance')}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {visibleMonthlyRows.map((r) => (
                            <tr key={r.month}>
                              <td className="left">{r.month}</td>
                              <td className="left">
                                {formatPayoffDate(r.month, locale, baseDate)}
                              </td>
                              <td>{fmtDec(r.principal)}</td>
                              <td style={{ color: '#dc2626' }}>{fmtDec(r.interest)}</td>
                              <td>{r.pmi > 0 ? fmtDec(r.pmi) : '—'}</td>
                              <td>{fmtDec(r.taxInsuranceHoa)}</td>
                              <td style={{ fontWeight: 700 }}>{fmt(r.endingBalance)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                  {scheduleView === 'monthly' && result.monthlySchedule.length > 24 && (
                    <div
                      className="mtg-no-print"
                      style={{ marginTop: '10px', textAlign: 'center' }}
                    >
                      <button
                        type="button"
                        onClick={() => setShowAllMonthly((p) => !p)}
                        style={btnSecondary}
                      >
                        {showAllMonthly
                          ? t('showFewerRowsBtn')
                          : t('showAllRowsBtn', { count: result.monthlySchedule.length })}
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </section>
        )}

        {/* ===================== TAB 2: AFFORDABILITY ===================== */}
        {activeTab === 'affordability' && (
          <section aria-label={t('tabAffordability')}>
            <div className="mtg-grid">
              <div style={cardStyle}>
                <h2
                  style={{
                    margin: '0 0 10px',
                    fontSize: '1.04rem',
                    fontWeight: 700,
                    color: 'var(--text-main)',
                  }}
                >
                  {t('affordHeading')}
                </h2>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label htmlFor="aff-income" style={labelStyle}>
                      {t('annualIncomeLabel')} ({currencyMeta.symbol})
                    </label>
                    <input
                      id="aff-income"
                      type="number"
                      min="0"
                      value={annualIncome}
                      onChange={(e) => setAnnualIncome(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="aff-debts" style={labelStyle}>
                      {t('monthlyDebtsLabel')} ({currencyMeta.symbol})
                    </label>
                    <input
                      id="aff-debts"
                      type="number"
                      min="0"
                      value={monthlyDebts}
                      onChange={(e) => setMonthlyDebts(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="aff-down" style={labelStyle}>
                      {t('downPaymentLabel')} ({currencyMeta.symbol})
                    </label>
                    <input
                      id="aff-down"
                      type="number"
                      min="0"
                      value={downPayment}
                      onChange={(e) => handleDownDollarChange(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="aff-taxrate" style={labelStyle}>
                      {t('propertyTaxRateLabel')} (%)
                    </label>
                    <input
                      id="aff-taxrate"
                      type="number"
                      min="0"
                      max="10"
                      step="0.1"
                      value={taxRatePct}
                      onChange={(e) => setTaxRatePct(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="aff-apr" style={labelStyle}>
                      {t('aprLabel')} (%)
                    </label>
                    <input
                      id="aff-apr"
                      type="number"
                      min="0"
                      max="30"
                      step="0.05"
                      value={apr}
                      onChange={(e) => setApr(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="aff-dti" style={labelStyle}>
                      {t('dtiRuleLabel')}
                    </label>
                    <select
                      id="aff-dti"
                      value={dtiProfile}
                      onChange={(e) => setDtiProfile(e.target.value as DtiProfile)}
                      style={inputStyle}
                    >
                      <option value="conservative">{t('dtiConservative')}</option>
                      <option value="moderate">{t('dtiModerate')}</option>
                    </select>
                  </div>
                </div>
              </div>

              <div style={cardStyle}>
                {!affordResult.valid ? (
                  <p style={{ margin: 0, color: 'var(--text-muted)' }}>{t('emptyAffordMsg')}</p>
                ) : (
                  <>
                    <div style={{ ...labelStyle, color: '#059669' }}>{t('maxHomePriceLabel')}</div>
                    <div
                      style={{
                        fontSize: '2.1rem',
                        fontWeight: 800,
                        color: 'var(--text-main)',
                        marginBottom: '12px',
                      }}
                    >
                      {fmt(affordResult.maxHomePrice)}
                    </div>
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
                          padding: '10px',
                          borderRadius: '9px',
                          backgroundColor: 'var(--bg-page)',
                          border: '1px solid var(--border-color)',
                        }}
                      >
                        <div style={labelStyle}>{t('estimatedLoanLabel')}</div>
                        <strong>{fmt(affordResult.estimatedLoan)}</strong>
                      </div>
                      <div
                        style={{
                          padding: '10px',
                          borderRadius: '9px',
                          backgroundColor: 'var(--bg-page)',
                          border: '1px solid var(--border-color)',
                        }}
                      >
                        <div style={labelStyle}>{t('maxMonthlyHousingLabel')}</div>
                        <strong>{fmt(affordResult.maxMonthlyHousing)}</strong>
                      </div>
                    </div>
                    <div
                      style={{
                        fontSize: '0.82rem',
                        color: 'var(--text-muted)',
                        marginBottom: '12px',
                        lineHeight: 1.5,
                      }}
                    >
                      {t('piLabel')}: {fmt(affordResult.monthlyPI)} · {t('taxLabel')}:{' '}
                      {fmt(affordResult.monthlyTax)} · {t('insuranceLabel')}:{' '}
                      {fmt(affordResult.monthlyInsurance)}
                      {affordResult.monthlyPMI > 0
                        ? ` · ${t('pmiLabel')}: ${fmt(affordResult.monthlyPMI)}`
                        : ''}
                      {affordResult.monthlyHOA > 0
                        ? ` · ${t('hoaLabel')}: ${fmt(affordResult.monthlyHOA)}`
                        : ''}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setHomePrice(String(affordResult.maxHomePrice));
                        setPropertyTaxAnnual(String(Math.round(affordResult.monthlyTax * 12)));
                        setActiveTab('payment');
                      }}
                      style={{ ...btnSecondary, borderColor: '#10b981', color: '#059669' }}
                    >
                      {t('applyToMortgageBtn')}
                      <ArrowRight size={14} aria-hidden="true" />
                    </button>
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
          </section>
        )}

        {/* ===================== TAB 3: 15 vs 20 vs 30 YEAR ===================== */}
        {activeTab === 'compare' && (
          <section aria-label={t('tabCompare')}>
            <div style={cardStyle}>
              <h2
                style={{
                  margin: '0 0 12px',
                  fontSize: '1.04rem',
                  fontWeight: 700,
                  color: 'var(--text-main)',
                }}
              >
                {t('compareHeading')}
              </h2>
              <div className="mtg-table-wrap">
                <table className="mtg-table" style={{ minWidth: '520px' }}>
                  <thead>
                    <tr>
                      <th className="left">{t('termLabel')}</th>
                      <th>{t('piLabel')}</th>
                      <th>{t('totalMonthlyLabel')}</th>
                      <th>{t('totalInterestLabel')}</th>
                      <th>{t('totalPmiLabel')}</th>
                      <th>{t('payoffDateLabel')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {termComparisons.map(({ years, res }) => (
                      <tr key={years}>
                        <td className="left" style={{ fontWeight: 700 }}>
                          {years} {t('yearsLabel')}
                        </td>
                        <td>{fmtDec(res.monthlyPI)}</td>
                        <td style={{ fontWeight: 700 }}>{fmtDec(res.totalMonthlyPITI)}</td>
                        <td style={{ color: '#dc2626' }}>{fmt(res.totalInterest)}</td>
                        <td>{res.totalPMI > 0 ? fmt(res.totalPMI) : '—'}</td>
                        <td>{formatPayoffDate(res.months, locale, baseDate)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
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
            </div>
          </section>
        )}

        <div className="mtg-no-print">
          <NextStepTools currentSlug="us-mortgage-calculator" />
        </div>

        <div className="mtg-no-print">
          <ToolSeoContent
            toolSlug="us-mortgage-calculator"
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
