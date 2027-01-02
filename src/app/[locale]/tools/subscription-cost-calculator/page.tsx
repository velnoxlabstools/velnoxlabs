'use client';

import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { GlobalContainer } from '@/components/layout';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import { NextStepTools } from '@/features/tools/sections/NextStepTools';
import {
  CURRENCIES,
  getCurrencyMeta,
  getDefaultCurrencyForLocale,
  formatMoney,
  toMonthly,
  summarizeSubscriptions,
  getScaledExampleSubs,
  buildSubsCsv,
  type BillingCycle,
  type SubCategory,
  type SubscriptionItem,
} from './subscriptionEngine';
import {
  Sparkles,
  RotateCcw,
  Plus,
  Trash2,
  Copy,
  Check,
  Download,
  Printer,
  ShieldCheck,
} from 'lucide-react';

const STORAGE_KEY = 'velnoxlabs_subscriptions_v1';

interface EditableSub {
  id: string;
  name: string;
  category: SubCategory;
  cost: string;
  cycle: BillingCycle;
  active: boolean;
}

async function safeCopy(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback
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
  padding: '7px 9px',
  borderRadius: '8px',
  border: '1px solid var(--border-color)',
  backgroundColor: 'var(--bg-page)',
  color: 'var(--text-main)',
  fontSize: '0.84rem',
  outline: 'none',
  boxSizing: 'border-box',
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

export default function SubscriptionCostPage() {
  const t = useTranslations('ToolUI.subscriptionCost');
  const locale = useLocale();
  const idRef = useRef(50);

  const [currency, setCurrency] = useState(() => getDefaultCurrencyForLocale(locale));
  const [rows, setRows] = useState<EditableSub[]>(() =>
    getScaledExampleSubs(getDefaultCurrencyForLocale(locale)).map((s, idx) => ({
      ...s,
      name: t(`exampleName${idx + 1}` as Parameters<typeof t>[0]),
      cost: String(s.cost),
    }))
  );
  const [hydrated, setHydrated] = useState(false);
  const [copied, setCopied] = useState(false);

  // Restore saved local list after mount (SSR-safe)
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setRows(parsed);
        }
      }
    } catch {
      // ignore storage errors
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(rows));
    } catch {
      // ignore quota errors
    }
  }, [rows, hydrated]);

  const prevLocaleRef = useRef(locale);
  useEffect(() => {
    if (prevLocaleRef.current !== locale) {
      prevLocaleRef.current = locale;
      setCurrency(getDefaultCurrencyForLocale(locale));
    }
  }, [locale]);

  const currencyMeta = getCurrencyMeta(currency);
  const fmt = useCallback((v: number) => formatMoney(v, currency, locale), [currency, locale]);

  const items: SubscriptionItem[] = useMemo(
    () =>
      rows.map((r, i) => ({
        id: r.id,
        name: r.name.trim() || `${t('subPrefix')} ${i + 1}`,
        category: r.category,
        cost: parseNum(r.cost),
        cycle: r.cycle,
        active: r.active,
      })),
    [rows, t]
  );

  const summary = useMemo(() => summarizeSubscriptions(items), [items]);

  const catLabels: Record<SubCategory, string> = {
    streaming: t('catStreaming'),
    software: t('catSoftware'),
    fitness: t('catFitness'),
    cloud: t('catCloud'),
    news: t('catNews'),
    shopping: t('catShopping'),
    other: t('catOther'),
  };

  const handleLoadExample = () => {
    setRows(
      getScaledExampleSubs(currency).map((s, idx) => ({
        ...s,
        name: t(`exampleName${idx + 1}` as Parameters<typeof t>[0]),
        cost: String(s.cost),
      }))
    );
  };

  const handleReset = () => {
    setRows([
      { id: 's-new-1', name: '', category: 'streaming', cost: '', cycle: 'monthly', active: true },
    ]);
  };

  const addRow = () => {
    if (rows.length >= 30) return;
    idRef.current += 1;
    setRows((prev) => [
      ...prev,
      {
        id: `sub-${idRef.current}`,
        name: '',
        category: 'other',
        cost: '',
        cycle: 'monthly',
        active: true,
      },
    ]);
  };

  const updateRow = (id: string, patch: Partial<EditableSub>) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const removeRow = (id: string) => {
    setRows((prev) => (prev.length <= 1 ? prev : prev.filter((r) => r.id !== id)));
  };

  const handleCopy = async () => {
    const text = [
      t('title'),
      `${t('monthlyTotalLabel')}: ${fmt(summary.monthlyTotal)}`,
      `${t('annualTotalLabel')}: ${fmt(summary.annualTotal)}`,
      `${t('fiveYearLabel')}: ${fmt(summary.fiveYearTotal)}`,
      `${t('activeCountLabel')}: ${summary.activeCount}`,
    ].join('\n');
    const ok = await safeCopy(text);
    if (ok) {
      setCopied(true);
      if (typeof window !== 'undefined') window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleExportCsv = () => {
    const csv = buildSubsCsv(items, {
      name: t('colName'),
      category: t('colCategory'),
      cost: t('colCost'),
      cycle: t('colCycle'),
      monthly: t('colMonthly'),
      annual: t('colAnnual'),
      status: t('colActive'),
    });
    triggerCsv(csv, 'subscriptions-summary.csv');
  };

  return (
    <GlobalContainer>
      <style>{`
        .sub-print-only { display: none; }
        @media print { .sub-no-print { display: none !important; } .sub-print-only { display: block !important; margin-bottom: 12px; } }
        .sub-table-wrap { overflow-x: auto; border: 1px solid var(--border-color); border-radius: 10px; }
        .sub-table { width: 100%; border-collapse: collapse; font-size: 0.83rem; min-width: 680px; }
        .sub-table th, .sub-table td { padding: 8px 9px; border-bottom: 1px solid var(--border-color); text-align: left; white-space: nowrap; }
        .sub-table th { background-color: var(--bg-page); color: var(--text-muted); font-weight: 700; font-size: 0.72rem; text-transform: uppercase; }
        .sub-table tr:last-child td { border-bottom: none; }
      `}</style>

      <div style={{ maxWidth: '1120px', margin: '0 auto', padding: '18px 0 40px' }}>
        <div className="sub-print-only">
          <h2 style={{ margin: 0 }}>{t('title')}</h2>
        </div>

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
              className="sub-no-print"
              style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}
            >
              <select
                aria-label={t('currencyLabel')}
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                style={{ ...inputStyle, width: 'auto', padding: '7px 10px', fontWeight: 600 }}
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
                  borderColor: 'rgba(16,185,129,0.45)',
                  color: '#059669',
                  backgroundColor: 'rgba(16,185,129,0.08)',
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

        {/* KPI Cards */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
            gap: '12px',
            marginBottom: '16px',
          }}
        >
          <div
            style={{
              ...cardStyle,
              backgroundColor: 'rgba(16,185,129,0.08)',
              borderColor: 'rgba(16,185,129,0.35)',
            }}
          >
            <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#059669' }}>
              {t('monthlyTotalLabel')}
            </div>
            <strong style={{ fontSize: '1.5rem', color: 'var(--text-main)' }}>
              {fmt(summary.monthlyTotal)}
            </strong>
          </div>
          <div style={cardStyle}>
            <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)' }}>
              {t('annualTotalLabel')}
            </div>
            <strong style={{ fontSize: '1.5rem', color: 'var(--text-main)' }}>
              {fmt(summary.annualTotal)}
            </strong>
          </div>
          <div style={cardStyle}>
            <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)' }}>
              {t('fiveYearLabel')}
            </div>
            <strong style={{ fontSize: '1.4rem', color: '#dc2626' }}>
              {fmt(summary.fiveYearTotal)}
            </strong>
          </div>
          <div style={cardStyle}>
            <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)' }}>
              {t('dailyCostLabel')}
            </div>
            <strong style={{ fontSize: '1.4rem', color: 'var(--text-main)' }}>
              {fmt(summary.dailyTotal)}
            </strong>
          </div>
          {summary.pausedAnnualSavings > 0 && (
            <div style={cardStyle}>
              <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#059669' }}>
                {t('pausedSavingsLabel')}
              </div>
              <strong style={{ fontSize: '1.4rem', color: '#059669' }}>
                {fmt(summary.pausedAnnualSavings)}
              </strong>
            </div>
          )}
        </div>

        {/* Table */}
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
            <h2
              style={{ margin: 0, fontSize: '1.02rem', fontWeight: 700, color: 'var(--text-main)' }}
            >
              {t('listHeading')} ({summary.activeCount})
            </h2>
            <button
              type="button"
              onClick={addRow}
              disabled={rows.length >= 30}
              className="sub-no-print"
              style={{ ...btnSecondary, borderColor: '#10b981', color: '#059669' }}
            >
              <Plus size={14} aria-hidden="true" />
              {t('addSubBtn')}
            </button>
          </div>
          <div className="sub-table-wrap">
            <table className="sub-table">
              <thead>
                <tr>
                  <th style={{ width: '44px' }}>{t('colActive')}</th>
                  <th>{t('colName')}</th>
                  <th>{t('colCategory')}</th>
                  <th>
                    {t('colCost')} ({currencyMeta.symbol})
                  </th>
                  <th>{t('colCycle')}</th>
                  <th>{t('colMonthly')}</th>
                  <th>{t('colAnnual')}</th>
                  <th className="sub-no-print" style={{ width: '40px' }}></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const m = toMonthly(parseNum(r.cost), r.cycle);
                  return (
                    <tr key={r.id} style={{ opacity: r.active ? 1 : 0.55 }}>
                      <td>
                        <input
                          aria-label={t('colActive')}
                          type="checkbox"
                          checked={r.active}
                          onChange={(e) => updateRow(r.id, { active: e.target.checked })}
                        />
                      </td>
                      <td>
                        <input
                          aria-label={t('colName')}
                          type="text"
                          value={r.name}
                          onChange={(e) => updateRow(r.id, { name: e.target.value })}
                          placeholder={t('namePlaceholder')}
                          style={{ ...inputStyle, minWidth: '150px' }}
                        />
                      </td>
                      <td>
                        <select
                          aria-label={t('colCategory')}
                          value={r.category}
                          onChange={(e) =>
                            updateRow(r.id, { category: e.target.value as SubCategory })
                          }
                          style={{ ...inputStyle, minWidth: '115px' }}
                        >
                          {(Object.keys(catLabels) as SubCategory[]).map((k) => (
                            <option key={k} value={k}>
                              {catLabels[k]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <input
                          aria-label={t('colCost')}
                          type="number"
                          min="0"
                          step="any"
                          value={r.cost}
                          onChange={(e) => updateRow(r.id, { cost: e.target.value })}
                          style={{ ...inputStyle, minWidth: '85px' }}
                        />
                      </td>
                      <td>
                        <select
                          aria-label={t('colCycle')}
                          value={r.cycle}
                          onChange={(e) =>
                            updateRow(r.id, { cycle: e.target.value as BillingCycle })
                          }
                          style={{ ...inputStyle, minWidth: '105px' }}
                        >
                          <option value="weekly">{t('cycleWeekly')}</option>
                          <option value="monthly">{t('cycleMonthly')}</option>
                          <option value="quarterly">{t('cycleQuarterly')}</option>
                          <option value="yearly">{t('cycleYearly')}</option>
                        </select>
                      </td>
                      <td>
                        <strong>{fmt(m)}</strong>
                      </td>
                      <td>{fmt(m * 12)}</td>
                      <td className="sub-no-print">
                        <button
                          type="button"
                          onClick={() => removeRow(r.id)}
                          disabled={rows.length <= 1}
                          aria-label={t('removeBtn')}
                          style={{
                            background: 'transparent',
                            border: 'none',
                            color: rows.length <= 1 ? 'var(--border-color)' : '#dc2626',
                            cursor: rows.length <= 1 ? 'not-allowed' : 'pointer',
                            padding: '4px',
                          }}
                        >
                          <Trash2 size={15} aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div
            className="sub-no-print"
            style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '14px' }}
          >
            <button type="button" onClick={handleCopy} style={btnSecondary}>
              {copied ? <Check size={14} color="#059669" /> : <Copy size={14} />}
              {copied ? t('copiedBtn') : t('copySummaryBtn')}
            </button>
            <button type="button" onClick={handleExportCsv} style={btnSecondary}>
              <Download size={14} aria-hidden="true" />
              {t('exportCsvBtn')}
            </button>
            <button
              type="button"
              onClick={() => typeof window !== 'undefined' && window.print()}
              style={btnSecondary}
            >
              <Printer size={14} aria-hidden="true" />
              {t('printPdfBtn')}
            </button>
          </div>
        </div>

        {/* Category Breakdown */}
        {summary.categoryRows.length > 0 && (
          <div style={{ ...cardStyle, marginTop: '16px' }}>
            <h2
              style={{
                margin: '0 0 12px',
                fontSize: '1.02rem',
                fontWeight: 700,
                color: 'var(--text-main)',
              }}
            >
              {t('breakdownHeading')}
            </h2>
            <div style={{ display: 'grid', gap: '10px' }}>
              {summary.categoryRows.map((c) => (
                <div key={c.category}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: '0.83rem',
                      marginBottom: '4px',
                    }}
                  >
                    <span style={{ fontWeight: 600 }}>{catLabels[c.category]}</span>
                    <span style={{ color: 'var(--text-muted)' }}>
                      {fmt(c.monthly)}/mo · {c.pct.toFixed(0)}%
                    </span>
                  </div>
                  <div
                    style={{
                      height: '9px',
                      borderRadius: '999px',
                      backgroundColor: 'var(--bg-page)',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${Math.max(4, c.pct)}%`,
                        height: '100%',
                        backgroundColor: '#10b981',
                        borderRadius: '999px',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="sub-no-print">
          <NextStepTools currentSlug="subscription-cost-calculator" />
        </div>
        <div className="sub-no-print">
          <ToolSeoContent
            toolSlug="subscription-cost-calculator"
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
