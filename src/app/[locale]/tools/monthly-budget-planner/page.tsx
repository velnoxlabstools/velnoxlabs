'use client';

import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import { siteConfig } from '@/config';
import {
  CURRENCIES,
  getDefaultCurrencyForLocale,
  BUDGET_PRESETS,
  calculateBudgetSummary,
  formatMoney,
  buildBudgetCsv,
  type BudgetLineItem,
  type BudgetPresetId,
  type ExpenseBucket,
} from './budgetEngine';
import {
  Wallet,
  PieChart,
  Target,
  ShieldCheck,
  Copy,
  Check,
  Download,
  Printer,
  RotateCcw,
  Plus,
  Trash2,
  ArrowRight,
} from 'lucide-react';

type ActiveTab = 'planner' | 'rule503020' | 'goal';
const TAB_IDS: ActiveTab[] = ['planner', 'rule503020', 'goal'];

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
  padding: '7px 9px',
  borderRadius: '8px',
  border: '1px solid var(--border-color)',
  backgroundColor: 'var(--bg-page)',
  color: 'var(--text-main)',
  fontSize: '0.84rem',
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

const parseNum = (s: string) => {
  const n = parseFloat(s);
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

interface EditableRow {
  id: string;
  label: string;
  amount: string;
  bucket?: ExpenseBucket;
}

export default function MonthlyBudgetPlannerPage() {
  const t = useTranslations('ToolUI.monthlyBudget');
  const locale = useLocale();

  const idRef = useRef(100);
  const nextId = useCallback((prefix: string) => {
    idRef.current += 1;
    return `${prefix}-${idRef.current}`;
  }, []);

  const buildRowsFromPreset = useCallback(
    (presetId: BudgetPresetId) => {
      const preset = BUDGET_PRESETS[presetId];
      return {
        incomes: preset.incomes.map((x, idx) => ({
          id: `inc-${presetId}-${idx}`,
          label: t(x.key),
          amount: String(x.amount),
        })),
        expenses: preset.expenses.map((x, idx) => ({
          id: `exp-${presetId}-${idx}`,
          label: t(x.key),
          amount: String(x.amount),
          bucket: x.bucket,
        })),
      };
    },
    [t]
  );

  const [activeTab, setActiveTab] = useState<ActiveTab>('planner');
  const [currency, setCurrency] = useState(() => getDefaultCurrencyForLocale(locale));
  const [activePreset, setActivePreset] = useState<BudgetPresetId>('balanced');

  const initialData = useMemo(() => buildRowsFromPreset('balanced'), [buildRowsFromPreset]);
  const [incomes, setIncomes] = useState<EditableRow[]>(() => initialData.incomes);
  const [expenses, setExpenses] = useState<EditableRow[]>(() => initialData.expenses);
  const [targetNeeds, setTargetNeeds] = useState('50');
  const [targetWants, setTargetWants] = useState('30');
  const [targetSavings, setTargetSavings] = useState('20');
  const [goalTarget, setGoalTarget] = useState('15000');
  const [goalCurrent, setGoalCurrent] = useState('3500');
  const [copied, setCopied] = useState(false);

  const prevLocaleRef = useRef(locale);
  useEffect(() => {
    if (prevLocaleRef.current !== locale) {
      prevLocaleRef.current = locale;
      setCurrency(getDefaultCurrencyForLocale(locale));
    }
  }, [locale]);

  const applyPreset = (presetId: BudgetPresetId) => {
    const p = BUDGET_PRESETS[presetId];
    const built = buildRowsFromPreset(presetId);
    setActivePreset(presetId);
    setIncomes(built.incomes);
    setExpenses(built.expenses);
    setTargetNeeds(String(p.targetNeeds));
    setTargetWants(String(p.targetWants));
    setTargetSavings(String(p.targetSavings));
    setGoalTarget(String(p.goalTarget));
    setGoalCurrent(String(p.goalCurrent));
  };

  const incomeItems: BudgetLineItem[] = useMemo(
    () => incomes.map((r) => ({ id: r.id, label: r.label, amount: parseNum(r.amount) })),
    [incomes]
  );
  const expenseItems: BudgetLineItem[] = useMemo(
    () =>
      expenses.map((r) => ({
        id: r.id,
        label: r.label,
        amount: parseNum(r.amount),
        bucket: r.bucket ?? 'needs',
      })),
    [expenses]
  );

  const summary = useMemo(
    () =>
      calculateBudgetSummary(
        incomeItems,
        expenseItems,
        {
          needsPct: parseNum(targetNeeds),
          wantsPct: parseNum(targetWants),
          savingsPct: parseNum(targetSavings),
        },
        {
          targetAmount: parseNum(goalTarget),
          currentAmount: parseNum(goalCurrent),
        }
      ),
    [incomeItems, expenseItems, targetNeeds, targetWants, targetSavings, goalTarget, goalCurrent]
  );

  const fmt = (val: number) => formatMoney(val, currency, locale);
  const fmtPct = (val: number) => `${(Number.isFinite(val) ? val : 0).toFixed(1)}%`;

  const handleCopy = async () => {
    const lines = [
      t('title'),
      `${t('totalIncomeLabel')}: ${fmt(summary.totalIncome)}`,
      `${t('needsLabel')}: ${fmt(summary.needsTotal)} (${fmtPct(summary.needsPct)})`,
      `${t('wantsLabel')}: ${fmt(summary.wantsTotal)} (${fmtPct(summary.wantsPct)})`,
      `${t('savingsLabel')}: ${fmt(summary.savingsTotal)} (${fmtPct(summary.savingsPct)})`,
      `${t('remainingLabel')}: ${fmt(summary.unallocated)}`,
    ];
    const ok = await safeCopy(lines.join('\n'));
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleDownloadCsv = () => {
    const csv = buildBudgetCsv(incomeItems, expenseItems, summary, currency);
    triggerCsv(csv, `monthly-budget-${currency.toLowerCase()}.csv`);
  };

  const targetSum = parseNum(targetNeeds) + parseNum(targetWants) + parseNum(targetSavings);
  const goalProgressPct =
    parseNum(goalTarget) > 0
      ? Math.min(100, (parseNum(goalCurrent) / parseNum(goalTarget)) * 100)
      : 0;

  const baseUrl = siteConfig.url.replace(/\/$/, '');
  const localePrefix = locale === 'en' ? '' : `/${locale}`;
  const pageUrl = `${baseUrl}${localePrefix}/tools/monthly-budget-planner`;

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

  const barBase = Math.max(summary.totalIncome, summary.totalExpensesAndSavings, 1);
  const needsBar = (summary.needsTotal / barBase) * 100;
  const wantsBar = (summary.wantsTotal / barBase) * 100;
  const savingsBar = (summary.savingsTotal / barBase) * 100;

  const tabMeta: Record<ActiveTab, { label: string; icon: React.ReactNode }> = {
    planner: { label: t('tabPlanner'), icon: <Wallet size={15} /> },
    rule503020: { label: t('tabRule'), icon: <PieChart size={15} /> },
    goal: { label: t('tabGoal'), icon: <Target size={15} /> },
  };

  return (
    <GlobalContainer>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <style>{`
        @media print {
          .mb-no-print { display: none !important; }
          .mb-print-card { border: 1px solid #cbd5e1 !important; break-inside: avoid; }
        }
      `}</style>

      <div style={{ maxWidth: '1120px', margin: '0 auto', padding: '24px 12px 48px' }}>
        <header style={{ marginBottom: '18px' }}>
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

        {/* Controls Bar */}
        <div
          className="mb-no-print"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            marginBottom: '12px',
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
              onClick={handleCopy}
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
              onClick={() => applyPreset('balanced')}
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

        {/* Preset templates */}
        <div
          className="mb-no-print"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '8px',
            marginBottom: '16px',
          }}
        >
          <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)' }}>
            {t('presetLabel')}:
          </span>
          {(['balanced', 'student', 'family', 'saver'] as BudgetPresetId[]).map((pid) => {
            const active = activePreset === pid;
            const keyMap: Record<BudgetPresetId, string> = {
              balanced: 'presetBalanced',
              student: 'presetStudent',
              family: 'presetFamily',
              saver: 'presetSaver',
            };
            return (
              <button
                key={pid}
                onClick={() => applyPreset(pid)}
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
                {t(keyMap[pid])}
              </button>
            );
          })}
        </div>

        {/* Summary KPI Strip */}
        <div
          className="mb-print-card"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
            gap: '10px',
            marginBottom: '16px',
          }}
        >
          <div style={{ ...cardStyle, padding: '14px' }}>
            <div style={labelStyle}>{t('totalIncomeLabel')}</div>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-main)' }}>
              {fmt(summary.totalIncome)}
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
              {t('annualLabel')}: {fmt(summary.totalIncome * 12)}
            </div>
          </div>
          <div style={{ ...cardStyle, padding: '14px' }}>
            <div style={labelStyle}>{t('totalSpendingLabel')}</div>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#dc2626' }}>
              {fmt(summary.totalSpending)}
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
              {t('needsLabel')}: {fmtPct(summary.needsPct)} · {t('wantsLabel')}:{' '}
              {fmtPct(summary.wantsPct)}
            </div>
          </div>
          <div style={{ ...cardStyle, padding: '14px' }}>
            <div style={labelStyle}>{t('savingsLabel')}</div>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#2563eb' }}>
              {fmt(summary.savingsTotal)}
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
              {t('savingsRateLabel')}: {fmtPct(summary.savingsRateEffectivePct)}
            </div>
          </div>
          <div style={{ ...cardStyle, padding: '14px' }}>
            <div style={labelStyle}>{t('remainingLabel')}</div>
            <div
              style={{
                fontSize: '1.35rem',
                fontWeight: 800,
                color: summary.unallocated >= 0 ? '#059669' : '#dc2626',
              }}
            >
              {fmt(summary.unallocated)}
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
              {summary.unallocated >= 0 ? t('surplusNote') : t('deficitNote')}
            </div>
          </div>
        </div>

        {/* Stacked Allocation Bar */}
        <section className="mb-print-card" style={{ ...cardStyle, marginBottom: '16px' }}>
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
            <div style={{ width: `${Math.min(100, needsBar)}%`, backgroundColor: '#2563eb' }} />
            <div
              style={{
                width: `${Math.min(Math.max(0, 100 - needsBar), wantsBar)}%`,
                backgroundColor: '#d97706',
              }}
            />
            <div
              style={{
                width: `${Math.min(Math.max(0, 100 - needsBar - wantsBar), savingsBar)}%`,
                backgroundColor: '#059669',
              }}
            />
          </div>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '14px',
              marginTop: '8px',
              fontSize: '0.76rem',
              color: 'var(--text-muted)',
            }}
          >
            <span>
              <strong style={{ color: '#2563eb' }}>●</strong> {t('needsLabel')}:{' '}
              {fmt(summary.needsTotal)} ({fmtPct(summary.needsPct)})
            </span>
            <span>
              <strong style={{ color: '#d97706' }}>●</strong> {t('wantsLabel')}:{' '}
              {fmt(summary.wantsTotal)} ({fmtPct(summary.wantsPct)})
            </span>
            <span>
              <strong style={{ color: '#059669' }}>●</strong> {t('savingsLabel')}:{' '}
              {fmt(summary.savingsTotal)} ({fmtPct(summary.savingsPct)})
            </span>
          </div>
        </section>

        {/* TAB 1: PLANNER */}
        {activeTab === 'planner' && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
              gap: '16px',
              alignItems: 'start',
            }}
          >
            {/* Income List */}
            <section className="mb-print-card" style={cardStyle}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '10px',
                }}
              >
                <h2 style={{ fontSize: '1rem', fontWeight: 700, margin: 0 }}>
                  {t('incomeHeading')}
                </h2>
                <button
                  className="mb-no-print"
                  onClick={() =>
                    setIncomes((prev) => [
                      ...prev,
                      { id: nextId('inc'), label: t('newIncomeLabel'), amount: '0' },
                    ])
                  }
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '5px 10px',
                    borderRadius: '8px',
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-page)',
                    color: '#2563eb',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <Plus size={14} /> {t('addBtn')}
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {incomes.map((row) => (
                  <div
                    key={row.id}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 120px auto',
                      gap: '8px',
                      alignItems: 'center',
                    }}
                  >
                    <input
                      type="text"
                      value={row.label}
                      aria-label={t('colCategory')}
                      onChange={(e) =>
                        setIncomes((prev) =>
                          prev.map((x) => (x.id === row.id ? { ...x, label: e.target.value } : x))
                        )
                      }
                      style={inputStyle}
                    />
                    <input
                      type="number"
                      min="0"
                      step="10"
                      value={row.amount}
                      aria-label={t('colAmount')}
                      onChange={(e) =>
                        setIncomes((prev) =>
                          prev.map((x) => (x.id === row.id ? { ...x, amount: e.target.value } : x))
                        )
                      }
                      style={{ ...inputStyle, textAlign: 'right' }}
                    />
                    <button
                      className="mb-no-print"
                      aria-label={t('removeBtn')}
                      onClick={() => setIncomes((prev) => prev.filter((x) => x.id !== row.id))}
                      style={{
                        padding: '6px',
                        borderRadius: '7px',
                        border: '1px solid var(--border-color)',
                        backgroundColor: 'transparent',
                        color: 'var(--text-muted)',
                        cursor: 'pointer',
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* Expenses & Savings List */}
            <section className="mb-print-card" style={{ ...cardStyle, overflowX: 'auto' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '10px',
                }}
              >
                <h2 style={{ fontSize: '1rem', fontWeight: 700, margin: 0 }}>
                  {t('expensesHeading')}
                </h2>
                <button
                  className="mb-no-print"
                  onClick={() =>
                    setExpenses((prev) => [
                      ...prev,
                      {
                        id: nextId('exp'),
                        label: t('newExpenseLabel'),
                        amount: '0',
                        bucket: 'needs',
                      },
                    ])
                  }
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '5px 10px',
                    borderRadius: '8px',
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-page)',
                    color: '#2563eb',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <Plus size={14} /> {t('addBtn')}
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {expenses.map((row) => (
                  <div
                    key={row.id}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 105px 96px auto',
                      gap: '7px',
                      alignItems: 'center',
                      minWidth: '340px',
                    }}
                  >
                    <input
                      type="text"
                      value={row.label}
                      aria-label={t('colCategory')}
                      onChange={(e) =>
                        setExpenses((prev) =>
                          prev.map((x) => (x.id === row.id ? { ...x, label: e.target.value } : x))
                        )
                      }
                      style={inputStyle}
                    />
                    <select
                      value={row.bucket ?? 'needs'}
                      aria-label={t('colBucket')}
                      onChange={(e) =>
                        setExpenses((prev) =>
                          prev.map((x) =>
                            x.id === row.id ? { ...x, bucket: e.target.value as ExpenseBucket } : x
                          )
                        )
                      }
                      style={inputStyle}
                    >
                      <option value="needs">{t('needsLabel')}</option>
                      <option value="wants">{t('wantsLabel')}</option>
                      <option value="savings">{t('savingsLabel')}</option>
                    </select>
                    <input
                      type="number"
                      min="0"
                      step="10"
                      value={row.amount}
                      aria-label={t('colAmount')}
                      onChange={(e) =>
                        setExpenses((prev) =>
                          prev.map((x) => (x.id === row.id ? { ...x, amount: e.target.value } : x))
                        )
                      }
                      style={{ ...inputStyle, textAlign: 'right' }}
                    />
                    <button
                      className="mb-no-print"
                      aria-label={t('removeBtn')}
                      onClick={() => setExpenses((prev) => prev.filter((x) => x.id !== row.id))}
                      style={{
                        padding: '6px',
                        borderRadius: '7px',
                        border: '1px solid var(--border-color)',
                        backgroundColor: 'transparent',
                        color: 'var(--text-muted)',
                        cursor: 'pointer',
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: 50/30/20 RULE */}
        {activeTab === 'rule503020' && (
          <section className="mb-print-card" style={{ ...cardStyle, overflowX: 'auto' }}>
            <h2 style={{ fontSize: '1rem', fontWeight: 700, margin: '0 0 10px' }}>
              {t('ruleHeading')}
            </h2>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
                gap: '10px',
                marginBottom: '12px',
              }}
            >
              <div>
                <label style={labelStyle} htmlFor="t-needs">
                  {t('targetNeedsLabel')}
                </label>
                <input
                  id="t-needs"
                  type="number"
                  min="0"
                  max="100"
                  value={targetNeeds}
                  onChange={(e) => setTargetNeeds(e.target.value)}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle} htmlFor="t-wants">
                  {t('targetWantsLabel')}
                </label>
                <input
                  id="t-wants"
                  type="number"
                  min="0"
                  max="100"
                  value={targetWants}
                  onChange={(e) => setTargetWants(e.target.value)}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle} htmlFor="t-savings">
                  {t('targetSavingsLabel')}
                </label>
                <input
                  id="t-savings"
                  type="number"
                  min="0"
                  max="100"
                  value={targetSavings}
                  onChange={(e) => setTargetSavings(e.target.value)}
                  style={inputStyle}
                />
              </div>
            </div>
            {Math.abs(targetSum - 100) > 0.01 && (
              <p style={{ fontSize: '0.78rem', color: '#d97706', margin: '0 0 10px' }}>
                {t('targetSumWarning', { sum: targetSum.toFixed(0) })}
              </p>
            )}

            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
              <thead>
                <tr
                  style={{
                    borderBottom: '1px solid var(--border-color)',
                    color: 'var(--text-muted)',
                  }}
                >
                  <th style={{ textAlign: 'left', padding: '8px 6px' }}>{t('colBucket')}</th>
                  <th style={{ textAlign: 'right', padding: '8px 6px' }}>{t('colTarget')}</th>
                  <th style={{ textAlign: 'right', padding: '8px 6px' }}>{t('colActual')}</th>
                  <th style={{ textAlign: 'right', padding: '8px 6px' }}>{t('colShare')}</th>
                  <th style={{ textAlign: 'right', padding: '8px 6px' }}>{t('colVariance')}</th>
                </tr>
              </thead>
              <tbody>
                {[
                  {
                    name: t('needsLabel'),
                    rec: summary.recommendedNeeds,
                    act: summary.needsTotal,
                    pct: summary.needsPct,
                    var: summary.needsVariance,
                    preferLow: true,
                  },
                  {
                    name: t('wantsLabel'),
                    rec: summary.recommendedWants,
                    act: summary.wantsTotal,
                    pct: summary.wantsPct,
                    var: summary.wantsVariance,
                    preferLow: true,
                  },
                  {
                    name: t('savingsLabel'),
                    rec: summary.recommendedSavings,
                    act: summary.savingsTotal,
                    pct: summary.savingsPct,
                    var: summary.savingsVariance,
                    preferLow: false,
                  },
                ].map((r) => {
                  const good = r.preferLow ? r.var <= 0 : r.var >= 0;
                  return (
                    <tr key={r.name} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '8px 6px', fontWeight: 700 }}>{r.name}</td>
                      <td style={{ padding: '8px 6px', textAlign: 'right' }}>{fmt(r.rec)}</td>
                      <td style={{ padding: '8px 6px', textAlign: 'right' }}>{fmt(r.act)}</td>
                      <td style={{ padding: '8px 6px', textAlign: 'right' }}>{fmtPct(r.pct)}</td>
                      <td
                        style={{
                          padding: '8px 6px',
                          textAlign: 'right',
                          fontWeight: 700,
                          color: good ? '#059669' : '#dc2626',
                        }}
                      >
                        {r.var >= 0 ? '+' : ''}
                        {fmt(r.var)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        )}

        {/* TAB 3: SAVINGS GOAL */}
        {activeTab === 'goal' && (
          <section className="mb-print-card" style={cardStyle}>
            <h2 style={{ fontSize: '1rem', fontWeight: 700, margin: '0 0 12px' }}>
              {t('goalHeading')}
            </h2>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                gap: '12px',
                marginBottom: '16px',
              }}
            >
              <div>
                <label style={labelStyle} htmlFor="g-target">
                  {t('goalTargetLabel')}
                </label>
                <input
                  id="g-target"
                  type="number"
                  min="0"
                  step="100"
                  value={goalTarget}
                  onChange={(e) => setGoalTarget(e.target.value)}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle} htmlFor="g-current">
                  {t('goalCurrentLabel')}
                </label>
                <input
                  id="g-current"
                  type="number"
                  min="0"
                  step="100"
                  value={goalCurrent}
                  onChange={(e) => setGoalCurrent(e.target.value)}
                  style={inputStyle}
                />
              </div>
            </div>

            <div
              style={{
                height: '12px',
                borderRadius: '999px',
                overflow: 'hidden',
                backgroundColor: 'var(--bg-page)',
                border: '1px solid var(--border-color)',
                marginBottom: '12px',
              }}
            >
              <div
                style={{
                  width: `${goalProgressPct}%`,
                  height: '100%',
                  backgroundColor: '#059669',
                }}
              />
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                gap: '12px',
              }}
            >
              <div
                style={{
                  padding: '12px',
                  borderRadius: '10px',
                  backgroundColor: 'var(--bg-page)',
                  border: '1px solid var(--border-color)',
                }}
              >
                <div style={labelStyle}>{t('goalRemainingLabel')}</div>
                <strong style={{ fontSize: '1.2rem' }}>{fmt(summary.goalRemaining)}</strong>
              </div>
              <div
                style={{
                  padding: '12px',
                  borderRadius: '10px',
                  backgroundColor: 'var(--bg-page)',
                  border: '1px solid var(--border-color)',
                }}
              >
                <div style={labelStyle}>{t('goalProgressLabel')}</div>
                <strong style={{ fontSize: '1.2rem', color: '#059669' }}>
                  {fmtPct(goalProgressPct)}
                </strong>
              </div>
              <div
                style={{
                  padding: '12px',
                  borderRadius: '10px',
                  backgroundColor: 'var(--bg-page)',
                  border: '1px solid var(--border-color)',
                }}
              >
                <div style={labelStyle}>{t('goalMonthsLabel')}</div>
                <strong style={{ fontSize: '1.2rem', color: '#2563eb' }}>
                  {summary.monthsToGoal === null
                    ? '—'
                    : summary.monthsToGoal === 0
                      ? t('goalReachedLabel')
                      : `${summary.monthsToGoal} ${t('monthsShort')}`}
                </strong>
              </div>
            </div>
          </section>
        )}

        {/* Cross-links */}
        <div className="mb-no-print" style={{ ...cardStyle, marginTop: '24px' }}>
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
                { href: '/tools/overtime-pay-tax-calculator', label: t('linkOvertimeTax') },
                { href: '/tools/us-state-sales-tax-calculator', label: t('linkSalesTax') },
                { href: '/tools/compound-interest-calculator', label: t('linkCompound') },
                { href: '/tools/loan-emi-calculator', label: t('linkLoanEmi') },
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
        <div className="mb-no-print">
          <ToolSeoContent
            toolSlug="monthly-budget-planner"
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
