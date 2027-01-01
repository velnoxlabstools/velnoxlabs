'use client';

import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import { NextStepTools } from '@/features/tools/sections/NextStepTools';
import {
  CURRENCIES,
  getCurrencyMeta,
  getDefaultCurrencyForLocale,
  formatMoney,
  formatMoneyCompact,
  formatPayoffDate,
  simulateSingleCard,
  simulateMultiCards,
  simulateMinimumTrapScenarios,
  buildSingleScheduleCsv,
  buildMultiScheduleCsv,
  getScaledSingleExample,
  getScaledMultiExample,
  type SingleCalcMode,
  type PayoffStrategy,
  type MinPaymentRule,
  type CreditCardItem,
} from './creditCardEngine';
import {
  CreditCard,
  Layers,
  AlertTriangle,
  Sparkles,
  RotateCcw,
  Copy,
  Check,
  Download,
  Printer,
  Plus,
  Trash2,
  ShieldCheck,
  TrendingDown,
  Info,
} from 'lucide-react';

type ActiveTab = 'single' | 'multi' | 'minimum';
type ScheduleView = 'monthly' | 'yearly';

interface EditableCardRow {
  id: string;
  name: string;
  balance: string;
  aprPct: string;
  minPayment: string;
}

const DEFAULT_BASE_DATE = new Date(2027, 0, 1);

async function safeCopy(text: string): Promise<boolean> {
  if (!text || (typeof navigator === 'undefined' && typeof document === 'undefined')) return false;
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

function triggerCsvDownload(csv: string, filename: string) {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

const parseNum = (value: string): number => {
  const n = parseFloat(value);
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
  fontSize: '0.76rem',
  fontWeight: 600,
  color: 'var(--text-muted)',
  marginBottom: '5px',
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

function BalanceCurveChart({
  baselineCurve,
  acceleratedCurve,
  baselineLabel,
  acceleratedLabel,
  monthsAxisLabel,
  currency,
  locale,
}: {
  baselineCurve: number[];
  acceleratedCurve: number[];
  baselineLabel: string;
  acceleratedLabel: string;
  monthsAxisLabel: string;
  currency: string;
  locale: string;
}) {
  if (acceleratedCurve.length < 2) return null;

  const width = 640;
  const height = 220;
  const padL = 62;
  const padR = 16;
  const padT = 16;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const maxMonths = Math.max(baselineCurve.length - 1, acceleratedCurve.length - 1, 1);
  const maxBal = Math.max(...baselineCurve, ...acceleratedCurve, 1);

  const toPoints = (curve: number[]) =>
    curve
      .map((val, idx) => {
        const x = padL + (idx / maxMonths) * plotW;
        const y = padT + plotH - (val / maxBal) * plotH;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

  const areaPoints = [
    `${padL},${padT + plotH}`,
    toPoints(acceleratedCurve),
    `${(padL + ((acceleratedCurve.length - 1) / maxMonths) * plotW).toFixed(1)},${padT + plotH}`,
  ].join(' ');

  const yTicks = [0, 0.5, 1];
  const xTicks = [0, 0.5, 1];

  return (
    <div>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '14px',
          marginBottom: '10px',
          fontSize: '0.78rem',
          color: 'var(--text-muted)',
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <span
            style={{
              width: '14px',
              height: '3px',
              borderRadius: '2px',
              backgroundColor: '#10b981',
              display: 'inline-block',
            }}
          />
          {acceleratedLabel}
        </span>
        {baselineCurve.length > 1 && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <span
              style={{
                width: '14px',
                height: '0',
                borderTop: '2px dashed #94a3b8',
                display: 'inline-block',
              }}
            />
            {baselineLabel}
          </span>
        )}
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: 'auto', display: 'block' }}
        role="img"
        aria-label={`${acceleratedLabel} vs ${baselineLabel}`}
      >
        {yTicks.map((t) => {
          const y = padT + plotH - t * plotH;
          return (
            <g key={t}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke="var(--border-color)"
                strokeWidth="1"
              />
              <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="10" fill="var(--text-muted)">
                {formatMoneyCompact(maxBal * t, currency, locale)}
              </text>
            </g>
          );
        })}
        {xTicks.map((t) => {
          const x = padL + t * plotW;
          const m = Math.round(maxMonths * t);
          return (
            <text
              key={t}
              x={x}
              y={height - 12}
              textAnchor={t === 0 ? 'start' : t === 1 ? 'end' : 'middle'}
              fontSize="10"
              fill="var(--text-muted)"
            >
              {m === 0 ? '0' : `${m} ${monthsAxisLabel}`}
            </text>
          );
        })}
        <polygon points={areaPoints} fill="rgba(16, 185, 129, 0.12)" />
        {baselineCurve.length > 1 && (
          <polyline
            fill="none"
            stroke="#94a3b8"
            strokeWidth="2"
            strokeDasharray="6 4"
            points={toPoints(baselineCurve)}
          />
        )}
        <polyline
          fill="none"
          stroke="#10b981"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={toPoints(acceleratedCurve)}
        />
      </svg>
    </div>
  );
}

export default function CreditCardPayoffCalculatorPage() {
  const t = useTranslations('ToolUI.creditCardPayoff');
  const locale = useLocale();

  const [baseDate, setBaseDate] = useState<Date>(DEFAULT_BASE_DATE);
  useEffect(() => {
    setBaseDate(new Date());
  }, []);

  const [activeTab, setActiveTab] = useState<ActiveTab>('single');
  const [currency, setCurrency] = useState<string>(() => getDefaultCurrencyForLocale(locale));

  // Single-card state (pre-filled with realistic example so page is immediately informative)
  const initialSingle = useMemo(
    () => getScaledSingleExample(getDefaultCurrencyForLocale(locale)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  const [singleMode, setSingleMode] = useState<SingleCalcMode>('fixed');
  const [balance, setBalance] = useState(String(initialSingle.balance));
  const [apr, setApr] = useState(String(initialSingle.apr));
  const [monthlyPayment, setMonthlyPayment] = useState(String(initialSingle.monthlyPayment));
  const [extraMonthly, setExtraMonthly] = useState(String(initialSingle.extraMonthly));
  const [lumpSum, setLumpSum] = useState(String(initialSingle.lumpSum));
  const [lumpSumMonth, setLumpSumMonth] = useState(String(initialSingle.lumpSumMonth));
  const [targetMonths, setTargetMonths] = useState(String(initialSingle.targetMonths));
  const [scheduleView, setScheduleView] = useState<ScheduleView>('monthly');
  const [showAllRows, setShowAllRows] = useState(false);

  // Multi-card state
  const cardIdRef = useRef(10);
  const initialMulti = useMemo(
    () => getScaledMultiExample(getDefaultCurrencyForLocale(locale)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  const [cards, setCards] = useState<EditableCardRow[]>(() =>
    initialMulti.cards.map((c, idx) => ({
      id: c.id,
      name: t(idx === 0 ? 'exampleCard1' : idx === 1 ? 'exampleCard2' : 'exampleCard3'),
      balance: String(c.balance),
      aprPct: String(c.aprPct),
      minPayment: String(c.minPayment),
    }))
  );
  const [extraBudget, setExtraBudget] = useState(String(initialMulti.extraBudget));
  const [multiViewStrategy, setMultiViewStrategy] = useState<PayoffStrategy>('avalanche');
  const [showAllMultiRows, setShowAllMultiRows] = useState(false);

  // Minimum payment trap state
  const [minPct, setMinPct] = useState('2');
  const [minRule, setMinRule] = useState<MinPaymentRule>('pct_of_balance');
  const [minFloor, setMinFloor] = useState(String(initialSingle.minFloor));

  const [copied, setCopied] = useState(false);

  // Sync default currency when user switches site locale
  const prevLocaleRef = useRef(locale);
  useEffect(() => {
    if (prevLocaleRef.current !== locale) {
      prevLocaleRef.current = locale;
      const nextCurr = getDefaultCurrencyForLocale(locale);
      setCurrency(nextCurr);
      setMinFloor(String(getCurrencyMeta(nextCurr).minFloor));
    }
  }, [locale]);

  const currencyMeta = getCurrencyMeta(currency);
  const fmt = useCallback(
    (amount: number) => formatMoney(amount, currency, locale),
    [currency, locale]
  );

  const formatDuration = useCallback(
    (months: number, capped = false) => {
      if (months <= 0) return '—';
      const yrs = Math.floor(months / 12);
      const rem = months % 12;
      const parts: string[] = [];
      if (yrs > 0) parts.push(`${yrs} ${yrs === 1 ? t('yearSingular') : t('yearsPlural')}`);
      if (rem > 0) parts.push(`${rem} ${rem === 1 ? t('monthSingular') : t('monthsPlural')}`);
      const txt = parts.join(' ');
      return capped ? `${txt}+` : txt;
    },
    [t]
  );

  // Actions: Load Example / Reset
  const handleLoadExample = () => {
    const s = getScaledSingleExample(currency);
    const m = getScaledMultiExample(currency);
    setBalance(String(s.balance));
    setApr(String(s.apr));
    setMonthlyPayment(String(s.monthlyPayment));
    setExtraMonthly(String(s.extraMonthly));
    setLumpSum(String(s.lumpSum));
    setLumpSumMonth(String(s.lumpSumMonth));
    setTargetMonths(String(s.targetMonths));
    setMinFloor(String(s.minFloor));
    setMinPct('2');
    setMinRule('pct_of_balance');
    setCards([
      {
        id: 'ex-1',
        name: t('exampleCard1'),
        balance: String(m.cards[0].balance),
        aprPct: String(m.cards[0].aprPct),
        minPayment: String(m.cards[0].minPayment),
      },
      {
        id: 'ex-2',
        name: t('exampleCard2'),
        balance: String(m.cards[1].balance),
        aprPct: String(m.cards[1].aprPct),
        minPayment: String(m.cards[1].minPayment),
      },
      {
        id: 'ex-3',
        name: t('exampleCard3'),
        balance: String(m.cards[2].balance),
        aprPct: String(m.cards[2].aprPct),
        minPayment: String(m.cards[2].minPayment),
      },
    ]);
    setExtraBudget(String(m.extraBudget));
    setShowAllRows(false);
    setShowAllMultiRows(false);
  };

  const handleReset = () => {
    setBalance('');
    setApr('');
    setMonthlyPayment('');
    setExtraMonthly('');
    setLumpSum('');
    setLumpSumMonth('6');
    setTargetMonths('24');
    setCards([
      { id: 'c-reset-1', name: `${t('cardLabel')} 1`, balance: '', aprPct: '', minPayment: '' },
    ]);
    setExtraBudget('');
    setShowAllRows(false);
    setShowAllMultiRows(false);
  };

  // Calculations
  const singleSim = useMemo(
    () =>
      simulateSingleCard({
        balance: parseNum(balance),
        aprPct: parseNum(apr),
        mode: singleMode,
        monthlyPayment: parseNum(monthlyPayment),
        extraMonthly: parseNum(extraMonthly),
        lumpSum: parseNum(lumpSum),
        lumpSumMonth: Math.max(1, parseInt(lumpSumMonth, 10) || 1),
        targetMonths: Math.max(1, parseInt(targetMonths, 10) || 24),
        minPct: Math.max(1, parseNum(minPct) || 2),
        minFloor: parseNum(minFloor) || currencyMeta.minFloor,
        decimals: currencyMeta.decimals,
        baseDate,
      }),
    [
      balance,
      apr,
      singleMode,
      monthlyPayment,
      extraMonthly,
      lumpSum,
      lumpSumMonth,
      targetMonths,
      minPct,
      minFloor,
      currencyMeta.minFloor,
      currencyMeta.decimals,
      baseDate,
    ]
  );

  const parsedCards: CreditCardItem[] = useMemo(
    () =>
      cards.map((c, idx) => ({
        id: c.id,
        name: c.name.trim() || `${t('cardLabel')} ${idx + 1}`,
        balance: parseNum(c.balance),
        aprPct: parseNum(c.aprPct),
        minPayment: parseNum(c.minPayment),
      })),
    [cards, t]
  );

  const avalancheSim = useMemo(
    () =>
      simulateMultiCards(parsedCards, parseNum(extraBudget), 'avalanche', currencyMeta.decimals),
    [parsedCards, extraBudget, currencyMeta.decimals]
  );

  const snowballSim = useMemo(
    () => simulateMultiCards(parsedCards, parseNum(extraBudget), 'snowball', currencyMeta.decimals),
    [parsedCards, extraBudget, currencyMeta.decimals]
  );

  const activeMultiSim = multiViewStrategy === 'avalanche' ? avalancheSim : snowballSim;

  const trapScenarios = useMemo(
    () =>
      simulateMinimumTrapScenarios(
        parseNum(balance),
        parseNum(apr),
        Math.max(1, parseNum(minPct) || 2),
        parseNum(minFloor) || currencyMeta.minFloor,
        minRule,
        currencyMeta.scale
      ),
    [balance, apr, minPct, minFloor, currencyMeta.minFloor, currencyMeta.scale, minRule]
  );

  // Multi-card CRUD
  const addCard = () => {
    if (cards.length >= 12) return;
    cardIdRef.current += 1;
    setCards((prev) => [
      ...prev,
      {
        id: `card-${cardIdRef.current}`,
        name: `${t('cardLabel')} ${prev.length + 1}`,
        balance: '',
        aprPct: '21.99',
        minPayment: '',
      },
    ]);
  };

  const updateCard = (id: string, field: keyof EditableCardRow, value: string) => {
    setCards((prev) => prev.map((c) => (c.id === id ? { ...c, [field]: value } : c)));
  };

  const removeCard = (id: string) => {
    setCards((prev) => (prev.length <= 1 ? prev : prev.filter((c) => c.id !== id)));
  };

  // Summary Copy / Export / Print
  const handleCopySummary = async () => {
    let text = '';
    if (activeTab === 'multi' && activeMultiSim.valid && !activeMultiSim.cannotPayOff) {
      text = [
        `${t('title')} (${multiViewStrategy === 'avalanche' ? t('avalancheTitle') : t('snowballTitle')})`,
        `${t('totalBalanceLabel')}: ${fmt(activeMultiSim.startingTotalBalance)}`,
        `${t('monthlyBudgetLabel')}: ${fmt(activeMultiSim.monthlyBudget)}`,
        `${t('payoffTimeLabel')}: ${formatDuration(activeMultiSim.months, activeMultiSim.capped)}`,
        `${t('totalInterestLabel')}: ${fmt(activeMultiSim.totalInterest)}`,
        `${t('totalPaidLabel')}: ${fmt(activeMultiSim.totalPaid)}`,
      ].join('\n');
    } else if (singleSim.valid && !singleSim.neverPaysOff) {
      text = [
        t('title'),
        `${t('balanceLabel')}: ${fmt(parseNum(balance))} @ ${parseNum(apr)}% APR`,
        `${t('monthlyPaymentLabel')}: ${fmt(singleSim.requiredMonthlyPayment)}`,
        `${t('payoffTimeLabel')}: ${formatDuration(singleSim.months, singleSim.capped)} (${formatPayoffDate(singleSim.months, locale, baseDate)})`,
        `${t('totalInterestLabel')}: ${fmt(singleSim.totalInterest)}`,
        `${t('totalPaidLabel')}: ${fmt(singleSim.totalPaid)}`,
        singleSim.interestSaved > 0
          ? `${t('interestSavedLabel')}: ${fmt(singleSim.interestSaved)}`
          : '',
      ]
        .filter(Boolean)
        .join('\n');
    }
    if (!text) return;
    const ok = await safeCopy(text);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleExportCsv = () => {
    if (activeTab === 'multi' && activeMultiSim.schedule.length > 0) {
      const csv = buildMultiScheduleCsv(
        activeMultiSim.schedule,
        {
          month: t('colMonth'),
          date: t('colDate'),
          focusCard: t('colFocusCard'),
          payment: t('colPayment'),
          interest: t('colInterest'),
          principal: t('colPrincipal'),
          endingBalance: t('colEndingBalance'),
          paidOff: t('colPaidOff'),
        },
        locale
      );
      triggerCsvDownload(csv, `credit-card-payoff-${multiViewStrategy}.csv`);
    } else if (singleSim.monthlySchedule.length > 0) {
      const csv = buildSingleScheduleCsv(
        singleSim.monthlySchedule,
        {
          month: t('colMonth'),
          date: t('colDate'),
          openingBalance: t('colOpeningBalance'),
          payment: t('colPayment'),
          extraPayment: t('colExtra'),
          interest: t('colInterest'),
          principal: t('colPrincipal'),
          endingBalance: t('colEndingBalance'),
          cumulativeInterest: t('colCumInterest'),
        },
        locale
      );
      triggerCsvDownload(csv, 'credit-card-payoff-schedule.csv');
    }
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const visibleSingleMonthly = showAllRows
    ? singleSim.monthlySchedule
    : singleSim.monthlySchedule.slice(0, 24);

  const visibleMultiRows = showAllMultiRows
    ? activeMultiSim.schedule
    : activeMultiSim.schedule.slice(0, 24);

  const avalancheInterestEdge = snowballSim.totalInterest - avalancheSim.totalInterest;
  const maxTrapInterest = Math.max(...trapScenarios.map((r) => r.totalInterest), 1);

  return (
    <GlobalContainer>
      <style>{`
        .cc-print-only { display: none; }
        @media print {
          .cc-no-print { display: none !important; }
          .cc-print-only { display: block !important; margin-bottom: 12px; }
        }
        .cc-grid-main {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr);
          gap: 18px;
          align-items: start;
        }
        @media (max-width: 900px) {
          .cc-grid-main {
            grid-template-columns: minmax(0, 1fr);
          }
        }
        .cc-table-wrap {
          overflow-x: auto;
          border: 1px solid var(--border-color);
          border-radius: 10px;
        }
        .cc-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 0.82rem;
          min-width: 600px;
        }
        .cc-table th, .cc-table td {
          padding: 9px 10px;
          border-bottom: 1px solid var(--border-color);
          text-align: right;
          white-space: nowrap;
        }
        .cc-table th:first-child, .cc-table td:first-child,
        .cc-table th.left, .cc-table td.left {
          text-align: left;
        }
        .cc-table th {
          background-color: var(--bg-page);
          color: var(--text-muted);
          font-weight: 700;
          font-size: 0.74rem;
          text-transform: uppercase;
          letter-spacing: 0.03em;
        }
        .cc-table tr:last-child td {
          border-bottom: none;
        }
      `}</style>

      <div style={{ maxWidth: '1120px', margin: '0 auto', padding: '18px 0 40px' }}>
        <div className="cc-print-only">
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

            {/* Currency + Quick Actions */}
            <div
              className="cc-no-print"
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <label
                htmlFor="cc-currency"
                style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)' }}
              >
                {t('currencyLabel')}
              </label>
              <select
                id="cc-currency"
                value={currency}
                onChange={(e) => {
                  const next = e.target.value;
                  setCurrency(next);
                  setMinFloor(String(getCurrencyMeta(next).minFloor));
                }}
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

        {/* Mode Tabs */}
        <div
          className="cc-no-print"
          role="tablist"
          aria-label={t('tabsAriaLabel')}
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '8px',
            marginBottom: '16px',
          }}
        >
          {(
            [
              { id: 'single', label: t('tabSingle'), icon: CreditCard },
              { id: 'multi', label: t('tabMulti'), icon: Layers },
              { id: 'minimum', label: t('tabMinimum'), icon: AlertTriangle },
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
                  fontSize: '0.86rem',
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

        {/* ===================== TAB 1: SINGLE CARD ===================== */}
        {activeTab === 'single' && (
          <section aria-label={t('tabSingle')}>
            <div className="cc-grid-main">
              {/* Inputs */}
              <div style={cardStyle}>
                <div
                  style={{
                    display: 'flex',
                    gap: '6px',
                    padding: '4px',
                    borderRadius: '10px',
                    backgroundColor: 'var(--bg-page)',
                    border: '1px solid var(--border-color)',
                    marginBottom: '16px',
                  }}
                >
                  {(
                    [
                      { id: 'fixed', label: t('modeFixed') },
                      { id: 'target', label: t('modeTarget') },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setSingleMode(m.id)}
                      style={{
                        flex: 1,
                        padding: '8px 10px',
                        borderRadius: '7px',
                        border: 'none',
                        backgroundColor: singleMode === m.id ? 'var(--bg-card)' : 'transparent',
                        color: singleMode === m.id ? 'var(--text-main)' : 'var(--text-muted)',
                        fontWeight: 700,
                        fontSize: '0.8rem',
                        cursor: 'pointer',
                        boxShadow: singleMode === m.id ? '0 1px 2px rgba(0,0,0,0.08)' : 'none',
                      }}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div>
                    <label htmlFor="cc-balance" style={labelStyle}>
                      {t('balanceLabel')} ({currencyMeta.symbol})
                    </label>
                    <input
                      id="cc-balance"
                      type="number"
                      min="0"
                      step="any"
                      value={balance}
                      onChange={(e) => setBalance(e.target.value)}
                      placeholder="6500"
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="cc-apr" style={labelStyle}>
                      {t('aprLabel')} (%)
                    </label>
                    <input
                      id="cc-apr"
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      value={apr}
                      onChange={(e) => setApr(e.target.value)}
                      placeholder="21.99"
                      style={inputStyle}
                    />
                  </div>
                </div>

                {singleMode === 'fixed' ? (
                  <>
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr 1fr',
                        gap: '12px',
                        marginTop: '12px',
                      }}
                    >
                      <div>
                        <label htmlFor="cc-monthly" style={labelStyle}>
                          {t('monthlyPaymentLabel')} ({currencyMeta.symbol})
                        </label>
                        <input
                          id="cc-monthly"
                          type="number"
                          min="0"
                          step="any"
                          value={monthlyPayment}
                          onChange={(e) => setMonthlyPayment(e.target.value)}
                          placeholder="220"
                          style={inputStyle}
                        />
                      </div>
                      <div>
                        <label htmlFor="cc-extra" style={labelStyle}>
                          {t('extraMonthlyLabel')} ({currencyMeta.symbol})
                        </label>
                        <input
                          id="cc-extra"
                          type="number"
                          min="0"
                          step="any"
                          value={extraMonthly}
                          onChange={(e) => setExtraMonthly(e.target.value)}
                          placeholder="0"
                          style={inputStyle}
                        />
                      </div>
                    </div>

                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr 1fr',
                        gap: '12px',
                        marginTop: '12px',
                      }}
                    >
                      <div>
                        <label htmlFor="cc-lump" style={labelStyle}>
                          {t('lumpSumLabel')} ({currencyMeta.symbol})
                        </label>
                        <input
                          id="cc-lump"
                          type="number"
                          min="0"
                          step="any"
                          value={lumpSum}
                          onChange={(e) => setLumpSum(e.target.value)}
                          placeholder="0"
                          style={inputStyle}
                        />
                      </div>
                      <div>
                        <label htmlFor="cc-lump-month" style={labelStyle}>
                          {t('lumpSumMonthLabel')}
                        </label>
                        <input
                          id="cc-lump-month"
                          type="number"
                          min="1"
                          max="600"
                          step="1"
                          value={lumpSumMonth}
                          onChange={(e) => setLumpSumMonth(e.target.value)}
                          style={inputStyle}
                        />
                      </div>
                    </div>
                  </>
                ) : (
                  <div style={{ marginTop: '12px' }}>
                    <label htmlFor="cc-target-months" style={labelStyle}>
                      {t('targetMonthsLabel')}
                    </label>
                    <input
                      id="cc-target-months"
                      type="number"
                      min="1"
                      max="600"
                      step="1"
                      value={targetMonths}
                      onChange={(e) => setTargetMonths(e.target.value)}
                      style={inputStyle}
                    />
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '6px',
                        marginTop: '8px',
                      }}
                    >
                      {[6, 12, 18, 24, 36, 48].map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setTargetMonths(String(m))}
                          style={{
                            ...btnSecondary,
                            padding: '5px 10px',
                            fontSize: '0.76rem',
                            borderColor:
                              String(m) === targetMonths ? '#10b981' : 'var(--border-color)',
                            color: String(m) === targetMonths ? '#059669' : 'var(--text-main)',
                          }}
                        >
                          {m} {t('monthsShort')}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Results */}
              <div style={cardStyle}>
                {!singleSim.valid ? (
                  <div
                    style={{
                      textAlign: 'center',
                      padding: '28px 14px',
                      color: 'var(--text-muted)',
                      fontSize: '0.9rem',
                    }}
                  >
                    <p style={{ margin: '0 0 12px' }}>{t('emptyStateMsg')}</p>
                    <button
                      type="button"
                      onClick={handleLoadExample}
                      style={{
                        ...btnSecondary,
                        borderColor: '#10b981',
                        color: '#059669',
                      }}
                    >
                      <Sparkles size={14} aria-hidden="true" />
                      {t('loadExampleBtn')}
                    </button>
                  </div>
                ) : singleSim.neverPaysOff ? (
                  <div
                    role="alert"
                    style={{
                      padding: '16px',
                      borderRadius: '11px',
                      backgroundColor: 'rgba(239, 68, 68, 0.08)',
                      border: '1px solid rgba(239, 68, 68, 0.35)',
                      color: 'var(--text-main)',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        fontWeight: 700,
                        color: '#dc2626',
                        marginBottom: '6px',
                      }}
                    >
                      <AlertTriangle size={16} aria-hidden="true" />
                      {t('neverPaysOffTitle')}
                    </div>
                    <p style={{ margin: '0 0 12px', fontSize: '0.86rem', lineHeight: 1.5 }}>
                      {t('neverPaysOffBody', {
                        interest: fmt(singleSim.firstMonthInterest),
                        minNeeded: fmt(singleSim.minimumRequiredPayment),
                      })}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        setMonthlyPayment(
                          String(
                            Math.ceil(singleSim.minimumRequiredPayment + 50 * currencyMeta.scale)
                          )
                        )
                      }
                      style={{
                        ...btnSecondary,
                        borderColor: '#10b981',
                        color: '#059669',
                      }}
                    >
                      {t('applyMinPaymentBtn')}
                    </button>
                  </div>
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
                        <div style={{ ...labelStyle, color: '#059669', marginBottom: '3px' }}>
                          {singleMode === 'target'
                            ? t('requiredPaymentLabel')
                            : t('payoffTimeLabel')}
                        </div>
                        <div
                          style={{
                            fontSize: '1.35rem',
                            fontWeight: 800,
                            color: 'var(--text-main)',
                          }}
                        >
                          {singleMode === 'target'
                            ? fmt(singleSim.requiredMonthlyPayment)
                            : formatDuration(singleSim.months, singleSim.capped)}
                        </div>
                        <div
                          style={{
                            fontSize: '0.75rem',
                            color: 'var(--text-muted)',
                            marginTop: '2px',
                          }}
                        >
                          {t('payoffDateLabel')}:{' '}
                          {formatPayoffDate(singleSim.months, locale, baseDate)}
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
                        <div style={{ ...labelStyle, marginBottom: '3px' }}>
                          {t('totalInterestLabel')}
                        </div>
                        <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#dc2626' }}>
                          {fmt(singleSim.totalInterest)}
                        </div>
                        <div
                          style={{
                            fontSize: '0.75rem',
                            color: 'var(--text-muted)',
                            marginTop: '2px',
                          }}
                        >
                          {singleSim.interestToPrincipalPct.toFixed(1)}% {t('ofPrincipalLabel')}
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
                        <div style={{ ...labelStyle, marginBottom: '3px' }}>
                          {t('totalPaidLabel')}
                        </div>
                        <div
                          style={{
                            fontSize: '1.15rem',
                            fontWeight: 800,
                            color: 'var(--text-main)',
                          }}
                        >
                          {fmt(singleSim.totalPaid)}
                        </div>
                        <div
                          style={{
                            fontSize: '0.75rem',
                            color: 'var(--text-muted)',
                            marginTop: '2px',
                          }}
                        >
                          {t('monthlyPaymentLabel')}: {fmt(singleSim.requiredMonthlyPayment)}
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
                        <div style={{ ...labelStyle, marginBottom: '3px' }}>
                          {t('interestSavedLabel')}
                        </div>
                        <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#059669' }}>
                          {singleSim.interestSaved > 0 ? fmt(singleSim.interestSaved) : '—'}
                        </div>
                        <div
                          style={{
                            fontSize: '0.75rem',
                            color: 'var(--text-muted)',
                            marginTop: '2px',
                          }}
                        >
                          {singleSim.monthsSaved > 0
                            ? `${formatDuration(singleSim.monthsSaved)} ${t('fasterLabel')}`
                            : singleMode === 'fixed' &&
                                parseNum(extraMonthly) === 0 &&
                                parseNum(lumpSum) === 0
                              ? t('vsMinBenchmark')
                              : '—'}
                        </div>
                      </div>
                    </div>

                    {singleSim.capped && (
                      <p style={{ margin: '10px 0 0', fontSize: '0.78rem', color: '#d97706' }}>
                        {t('cappedWarning')}
                      </p>
                    )}

                    {/* Action buttons */}
                    <div
                      className="cc-no-print"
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

                    {/* Mandatory informational /disclaimer link */}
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

            {/* Balance Curve + Amortization Schedule */}
            {singleSim.valid && !singleSim.neverPaysOff && (
              <>
                <div style={{ ...cardStyle, marginTop: '18px' }}>
                  <h2
                    style={{
                      margin: '0 0 12px',
                      fontSize: '1.05rem',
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
                  <BalanceCurveChart
                    baselineCurve={singleSim.baselineCurve}
                    acceleratedCurve={singleSim.acceleratedCurve}
                    baselineLabel={
                      singleMode === 'fixed' &&
                      (parseNum(extraMonthly) > 0 || parseNum(lumpSum) > 0)
                        ? t('chartBaselineBase')
                        : t('chartBaselineMin')
                    }
                    acceleratedLabel={t('chartAccelerated')}
                    monthsAxisLabel={t('monthsShort')}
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
                        fontSize: '1.05rem',
                        fontWeight: 700,
                        color: 'var(--text-main)',
                      }}
                    >
                      {t('scheduleTitle')}
                    </h2>
                    <div className="cc-no-print" style={{ display: 'flex', gap: '6px' }}>
                      <button
                        type="button"
                        onClick={() => setScheduleView('monthly')}
                        style={{
                          ...btnSecondary,
                          padding: '6px 11px',
                          borderColor:
                            scheduleView === 'monthly' ? '#10b981' : 'var(--border-color)',
                          color: scheduleView === 'monthly' ? '#059669' : 'var(--text-main)',
                        }}
                      >
                        {t('viewMonthly')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setScheduleView('yearly')}
                        style={{
                          ...btnSecondary,
                          padding: '6px 11px',
                          borderColor:
                            scheduleView === 'yearly' ? '#10b981' : 'var(--border-color)',
                          color: scheduleView === 'yearly' ? '#059669' : 'var(--text-main)',
                        }}
                      >
                        {t('viewYearly')}
                      </button>
                    </div>
                  </div>

                  <div className="cc-table-wrap">
                    {scheduleView === 'monthly' ? (
                      <table className="cc-table">
                        <thead>
                          <tr>
                            <th>{t('colMonth')}</th>
                            <th className="left">{t('colDate')}</th>
                            <th>{t('colPayment')}</th>
                            <th>{t('colExtra')}</th>
                            <th>{t('colInterest')}</th>
                            <th>{t('colPrincipal')}</th>
                            <th>{t('colEndingBalance')}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {visibleSingleMonthly.map((r) => (
                            <tr key={r.month}>
                              <td>{r.month}</td>
                              <td className="left">
                                {formatPayoffDate(r.month, locale, baseDate)}
                              </td>
                              <td>{fmt(r.payment)}</td>
                              <td
                                style={{
                                  color: r.extraPayment > 0 ? '#059669' : 'var(--text-muted)',
                                }}
                              >
                                {r.extraPayment > 0 ? fmt(r.extraPayment) : '—'}
                              </td>
                              <td style={{ color: '#dc2626' }}>{fmt(r.interest)}</td>
                              <td>{fmt(r.principal)}</td>
                              <td style={{ fontWeight: 700 }}>{fmt(r.endingBalance)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : (
                      <table className="cc-table">
                        <thead>
                          <tr>
                            <th>{t('colYear')}</th>
                            <th>{t('colPayment')}</th>
                            <th>{t('colExtra')}</th>
                            <th>{t('colInterest')}</th>
                            <th>{t('colPrincipal')}</th>
                            <th>{t('colEndingBalance')}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {singleSim.yearlySchedule.map((r) => (
                            <tr key={r.year}>
                              <td>{r.year}</td>
                              <td>{fmt(r.payment)}</td>
                              <td
                                style={{
                                  color: r.extraPayment > 0 ? '#059669' : 'var(--text-muted)',
                                }}
                              >
                                {r.extraPayment > 0 ? fmt(r.extraPayment) : '—'}
                              </td>
                              <td style={{ color: '#dc2626' }}>{fmt(r.interest)}</td>
                              <td>{fmt(r.principal)}</td>
                              <td style={{ fontWeight: 700 }}>{fmt(r.endingBalance)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>

                  {scheduleView === 'monthly' && singleSim.monthlySchedule.length > 24 && (
                    <div className="cc-no-print" style={{ marginTop: '10px', textAlign: 'center' }}>
                      <button
                        type="button"
                        onClick={() => setShowAllRows((prev) => !prev)}
                        style={btnSecondary}
                      >
                        {showAllRows
                          ? t('showFewerRowsBtn')
                          : t('showAllRowsBtn', { count: singleSim.monthlySchedule.length })}
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </section>
        )}

        {/* ===================== TAB 2: MULTIPLE CARDS ===================== */}
        {activeTab === 'multi' && (
          <section aria-label={t('tabMulti')}>
            <div style={cardStyle}>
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
                <div>
                  <h2
                    style={{
                      margin: 0,
                      fontSize: '1.05rem',
                      fontWeight: 700,
                      color: 'var(--text-main)',
                    }}
                  >
                    {t('multiCardsHeading')}
                  </h2>
                  <p style={{ margin: '3px 0 0', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                    {t('multiCardsSubtitle')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addCard}
                  disabled={cards.length >= 12}
                  style={{
                    ...btnSecondary,
                    borderColor: '#10b981',
                    color: '#059669',
                    opacity: cards.length >= 12 ? 0.5 : 1,
                  }}
                >
                  <Plus size={14} aria-hidden="true" />
                  {t('addCardBtn')}
                </button>
              </div>

              <div className="cc-table-wrap">
                <table className="cc-table" style={{ minWidth: '580px' }}>
                  <thead>
                    <tr>
                      <th className="left">{t('colCardName')}</th>
                      <th>
                        {t('balanceLabel')} ({currencyMeta.symbol})
                      </th>
                      <th>{t('aprLabel')} (%)</th>
                      <th>
                        {t('minPaymentLabel')} ({currencyMeta.symbol})
                      </th>
                      <th style={{ width: '48px' }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {cards.map((card, idx) => (
                      <tr key={card.id}>
                        <td className="left">
                          <input
                            aria-label={`${t('colCardName')} ${idx + 1}`}
                            type="text"
                            value={card.name}
                            onChange={(e) => updateCard(card.id, 'name', e.target.value)}
                            style={{ ...inputStyle, minWidth: '150px', padding: '7px 9px' }}
                          />
                        </td>
                        <td>
                          <input
                            aria-label={`${t('balanceLabel')} ${idx + 1}`}
                            type="number"
                            min="0"
                            step="any"
                            value={card.balance}
                            onChange={(e) => updateCard(card.id, 'balance', e.target.value)}
                            style={{
                              ...inputStyle,
                              minWidth: '105px',
                              padding: '7px 9px',
                              textAlign: 'right',
                            }}
                          />
                        </td>
                        <td>
                          <input
                            aria-label={`${t('aprLabel')} ${idx + 1}`}
                            type="number"
                            min="0"
                            max="100"
                            step="0.01"
                            value={card.aprPct}
                            onChange={(e) => updateCard(card.id, 'aprPct', e.target.value)}
                            style={{
                              ...inputStyle,
                              minWidth: '82px',
                              padding: '7px 9px',
                              textAlign: 'right',
                            }}
                          />
                        </td>
                        <td>
                          <input
                            aria-label={`${t('minPaymentLabel')} ${idx + 1}`}
                            type="number"
                            min="0"
                            step="any"
                            value={card.minPayment}
                            onChange={(e) => updateCard(card.id, 'minPayment', e.target.value)}
                            style={{
                              ...inputStyle,
                              minWidth: '95px',
                              padding: '7px 9px',
                              textAlign: 'right',
                            }}
                          />
                        </td>
                        <td>
                          <button
                            type="button"
                            onClick={() => removeCard(card.id)}
                            disabled={cards.length <= 1}
                            aria-label={t('removeCardBtn')}
                            style={{
                              background: 'transparent',
                              border: 'none',
                              color: cards.length <= 1 ? 'var(--border-color)' : '#dc2626',
                              cursor: cards.length <= 1 ? 'not-allowed' : 'pointer',
                              padding: '6px',
                            }}
                          >
                            <Trash2 size={15} aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'flex-end',
                  gap: '14px',
                  marginTop: '14px',
                }}
              >
                <div style={{ minWidth: '210px', flex: '0 1 260px' }}>
                  <label htmlFor="cc-extra-budget" style={labelStyle}>
                    {t('extraMonthlyBudgetLabel')} ({currencyMeta.symbol})
                  </label>
                  <input
                    id="cc-extra-budget"
                    type="number"
                    min="0"
                    step="any"
                    value={extraBudget}
                    onChange={(e) => setExtraBudget(e.target.value)}
                    placeholder="200"
                    style={inputStyle}
                  />
                </div>
                <div
                  style={{ fontSize: '0.84rem', color: 'var(--text-muted)', paddingBottom: '8px' }}
                >
                  {t('monthlyBudgetLabel')}:{' '}
                  <strong style={{ color: 'var(--text-main)' }}>
                    {fmt(activeMultiSim.monthlyBudget)}
                  </strong>
                </div>
              </div>
            </div>

            {/* Strategy Comparison */}
            {activeMultiSim.valid && !activeMultiSim.cannotPayOff && (
              <>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                    gap: '14px',
                    marginTop: '16px',
                  }}
                >
                  {(
                    [
                      {
                        id: 'avalanche',
                        title: t('avalancheTitle'),
                        desc: t('avalancheDesc'),
                        sim: avalancheSim,
                      },
                      {
                        id: 'snowball',
                        title: t('snowballTitle'),
                        desc: t('snowballDesc'),
                        sim: snowballSim,
                      },
                    ] as const
                  ).map(({ id, title, desc, sim }) => {
                    const selected = multiViewStrategy === id;
                    const isCheapest =
                      id === 'avalanche' ? avalancheInterestEdge >= 0 : avalancheInterestEdge < 0;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setMultiViewStrategy(id)}
                        style={{
                          ...cardStyle,
                          textAlign: 'left',
                          cursor: 'pointer',
                          borderColor: selected ? '#10b981' : 'var(--border-color)',
                          backgroundColor: selected ? 'rgba(16, 185, 129, 0.06)' : 'var(--bg-card)',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: '8px',
                            marginBottom: '6px',
                          }}
                        >
                          <strong style={{ fontSize: '1rem', color: 'var(--text-main)' }}>
                            {title}
                          </strong>
                          {isCheapest && Math.abs(avalancheInterestEdge) >= 1 && (
                            <span
                              style={{
                                fontSize: '0.7rem',
                                fontWeight: 700,
                                color: '#059669',
                                backgroundColor: 'rgba(16, 185, 129, 0.14)',
                                padding: '3px 8px',
                                borderRadius: '999px',
                              }}
                            >
                              {t('savesBadge', { amount: fmt(Math.abs(avalancheInterestEdge)) })}
                            </span>
                          )}
                        </div>
                        <p
                          style={{
                            margin: '0 0 10px',
                            fontSize: '0.78rem',
                            color: 'var(--text-muted)',
                          }}
                        >
                          {desc}
                        </p>
                        <div
                          style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}
                        >
                          <div>
                            <div style={labelStyle}>{t('payoffTimeLabel')}</div>
                            <strong style={{ fontSize: '0.96rem', color: 'var(--text-main)' }}>
                              {formatDuration(sim.months, sim.capped)}
                            </strong>
                          </div>
                          <div>
                            <div style={labelStyle}>{t('totalInterestLabel')}</div>
                            <strong style={{ fontSize: '0.96rem', color: '#dc2626' }}>
                              {fmt(sim.totalInterest)}
                            </strong>
                          </div>
                        </div>
                        <div
                          style={{
                            marginTop: '8px',
                            fontSize: '0.76rem',
                            color: 'var(--text-muted)',
                          }}
                        >
                          {t('firstWinLabel')}:{' '}
                          <strong style={{ color: 'var(--text-main)' }}>
                            {formatDuration(sim.firstCardPayoffMonth)}
                          </strong>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Action Bar + Disclaimer */}
                <div style={{ ...cardStyle, marginTop: '14px' }}>
                  <div
                    className="cc-no-print"
                    style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}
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
                </div>

                {/* Payoff Order Bars */}
                <div style={{ ...cardStyle, marginTop: '16px' }}>
                  <h3
                    style={{
                      margin: '0 0 12px',
                      fontSize: '0.98rem',
                      fontWeight: 700,
                      color: 'var(--text-main)',
                    }}
                  >
                    {t('payoffOrderTitle')}
                  </h3>
                  <div style={{ display: 'grid', gap: '10px' }}>
                    {activeMultiSim.cardSummaries.map((cs) => {
                      const pct =
                        activeMultiSim.months > 0
                          ? Math.max(8, (cs.payoffMonth / activeMultiSim.months) * 100)
                          : 0;
                      return (
                        <div key={cs.id}>
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              fontSize: '0.82rem',
                              marginBottom: '4px',
                              gap: '8px',
                            }}
                          >
                            <span style={{ fontWeight: 600, color: 'var(--text-main)' }}>
                              #{cs.payoffOrder} {cs.name} ({cs.aprPct.toFixed(2)}% APR)
                            </span>
                            <span style={{ color: 'var(--text-muted)' }}>
                              {cs.payoffMonth > 0
                                ? `${formatPayoffDate(cs.payoffMonth, locale, baseDate)} (${fmt(cs.totalInterest)})`
                                : '—'}
                            </span>
                          </div>
                          <div
                            style={{
                              height: '10px',
                              borderRadius: '999px',
                              backgroundColor: 'var(--bg-page)',
                              border: '1px solid var(--border-color)',
                              overflow: 'hidden',
                            }}
                          >
                            <div
                              style={{
                                width: `${pct}%`,
                                height: '100%',
                                borderRadius: '999px',
                                backgroundColor: '#10b981',
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Combined Schedule */}
                <div style={{ ...cardStyle, marginTop: '16px' }}>
                  <h3
                    style={{
                      margin: '0 0 12px',
                      fontSize: '0.98rem',
                      fontWeight: 700,
                      color: 'var(--text-main)',
                    }}
                  >
                    {t('scheduleTitle')}
                  </h3>
                  <div className="cc-table-wrap">
                    <table className="cc-table">
                      <thead>
                        <tr>
                          <th>{t('colMonth')}</th>
                          <th className="left">{t('colDate')}</th>
                          <th className="left">{t('colFocusCard')}</th>
                          <th>{t('colPayment')}</th>
                          <th>{t('colInterest')}</th>
                          <th>{t('colPrincipal')}</th>
                          <th>{t('colEndingBalance')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {visibleMultiRows.map((r) => (
                          <tr key={r.month}>
                            <td>{r.month}</td>
                            <td className="left">{formatPayoffDate(r.month, locale, baseDate)}</td>
                            <td className="left">
                              {r.focusCardName}
                              {r.paidOffThisMonth.length > 0 && (
                                <span
                                  style={{
                                    marginLeft: '6px',
                                    fontSize: '0.7rem',
                                    fontWeight: 700,
                                    color: '#059669',
                                  }}
                                >
                                  ✓
                                </span>
                              )}
                            </td>
                            <td>{fmt(r.totalPayment)}</td>
                            <td style={{ color: '#dc2626' }}>{fmt(r.totalInterest)}</td>
                            <td>{fmt(r.totalPrincipal)}</td>
                            <td style={{ fontWeight: 700 }}>{fmt(r.endingTotalBalance)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {activeMultiSim.schedule.length > 24 && (
                    <div className="cc-no-print" style={{ marginTop: '10px', textAlign: 'center' }}>
                      <button
                        type="button"
                        onClick={() => setShowAllMultiRows((prev) => !prev)}
                        style={btnSecondary}
                      >
                        {showAllMultiRows
                          ? t('showFewerRowsBtn')
                          : t('showAllRowsBtn', { count: activeMultiSim.schedule.length })}
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}

            {activeMultiSim.valid && activeMultiSim.cannotPayOff && (
              <div
                role="alert"
                style={{
                  ...cardStyle,
                  marginTop: '16px',
                  borderColor: 'rgba(239, 68, 68, 0.4)',
                  backgroundColor: 'rgba(239, 68, 68, 0.08)',
                }}
              >
                <strong style={{ color: '#dc2626' }}>{t('multiCannotPayOffTitle')}</strong>
                <p style={{ margin: '6px 0 0', fontSize: '0.86rem', color: 'var(--text-main)' }}>
                  {t('multiCannotPayOffBody')}
                </p>
              </div>
            )}
          </section>
        )}

        {/* ===================== TAB 3: MINIMUM PAYMENT TRAP ===================== */}
        {activeTab === 'minimum' && (
          <section aria-label={t('tabMinimum')}>
            <div style={cardStyle}>
              <h2
                style={{
                  margin: '0 0 6px',
                  fontSize: '1.05rem',
                  fontWeight: 700,
                  color: 'var(--text-main)',
                }}
              >
                {t('minTrapHeading')}
              </h2>
              <p style={{ margin: '0 0 14px', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                {t('minTrapSubtitle')}
              </p>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                  gap: '12px',
                  marginBottom: '16px',
                }}
              >
                <div>
                  <label htmlFor="cc-trap-bal" style={labelStyle}>
                    {t('balanceLabel')} ({currencyMeta.symbol})
                  </label>
                  <input
                    id="cc-trap-bal"
                    type="number"
                    min="0"
                    step="any"
                    value={balance}
                    onChange={(e) => setBalance(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label htmlFor="cc-trap-apr" style={labelStyle}>
                    {t('aprLabel')} (%)
                  </label>
                  <input
                    id="cc-trap-apr"
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={apr}
                    onChange={(e) => setApr(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label htmlFor="cc-trap-rule" style={labelStyle}>
                    {t('minRuleLabel')}
                  </label>
                  <select
                    id="cc-trap-rule"
                    value={minRule}
                    onChange={(e) => setMinRule(e.target.value as MinPaymentRule)}
                    style={inputStyle}
                  >
                    <option value="pct_of_balance">{t('minRulePct')}</option>
                    <option value="interest_plus_1pct">{t('minRuleIntPlus1')}</option>
                  </select>
                </div>
                {minRule === 'pct_of_balance' && (
                  <div>
                    <label htmlFor="cc-trap-pct" style={labelStyle}>
                      {t('minPctLabel')} (%)
                    </label>
                    <select
                      id="cc-trap-pct"
                      value={minPct}
                      onChange={(e) => setMinPct(e.target.value)}
                      style={inputStyle}
                    >
                      <option value="2">2%</option>
                      <option value="2.5">2.5%</option>
                      <option value="3">3%</option>
                      <option value="4">4%</option>
                    </select>
                  </div>
                )}
                <div>
                  <label htmlFor="cc-trap-floor" style={labelStyle}>
                    {t('minFloorLabel')} ({currencyMeta.symbol})
                  </label>
                  <input
                    id="cc-trap-floor"
                    type="number"
                    min="0"
                    step="any"
                    value={minFloor}
                    onChange={(e) => setMinFloor(e.target.value)}
                    style={inputStyle}
                  />
                </div>
              </div>

              {trapScenarios.length > 0 && (
                <div className="cc-table-wrap">
                  <table className="cc-table">
                    <thead>
                      <tr>
                        <th className="left">{t('colScenario')}</th>
                        <th>{t('colStartPayment')}</th>
                        <th>{t('payoffTimeLabel')}</th>
                        <th>{t('totalInterestLabel')}</th>
                        <th>{t('interestSavedLabel')}</th>
                        <th className="left" style={{ width: '160px' }}>
                          {t('colInterestBar')}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {trapScenarios.map((row) => {
                        const scenarioLabel =
                          row.id === 'min_only'
                            ? t('scenarioMinOnly')
                            : row.id === 'fixed_initial'
                              ? t('scenarioFixedInit')
                              : t('scenarioPlusFixed', { amount: fmt(row.fixedAmount) });
                        const barPct = Math.max(4, (row.totalInterest / maxTrapInterest) * 100);
                        return (
                          <tr key={row.id}>
                            <td className="left" style={{ fontWeight: 600 }}>
                              {scenarioLabel}
                            </td>
                            <td>{fmt(row.monthlyStart)}</td>
                            <td>{formatDuration(row.months, row.capped)}</td>
                            <td style={{ color: '#dc2626', fontWeight: 700 }}>
                              {fmt(row.totalInterest)}
                            </td>
                            <td style={{ color: '#059669', fontWeight: 700 }}>
                              {row.interestSavedVsMin > 0 ? fmt(row.interestSavedVsMin) : '—'}
                            </td>
                            <td className="left">
                              <div
                                style={{
                                  height: '10px',
                                  borderRadius: '999px',
                                  backgroundColor: 'var(--bg-page)',
                                  overflow: 'hidden',
                                }}
                              >
                                <div
                                  style={{
                                    width: `${barPct}%`,
                                    height: '100%',
                                    borderRadius: '999px',
                                    backgroundColor: row.id === 'min_only' ? '#dc2626' : '#10b981',
                                  }}
                                />
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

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

        {/* Contextual Next-Step Tools (Finance cluster) */}
        <div className="cc-no-print">
          <NextStepTools currentSlug="credit-card-payoff-calculator" />
        </div>

        {/* Unique Technical SEO Content + 8 FAQs + BreadcrumbList */}
        <div className="cc-no-print">
          <ToolSeoContent
            toolSlug="credit-card-payoff-calculator"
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
