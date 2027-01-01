'use client';

import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { GlobalContainer } from '@/components/layout';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import { NextStepTools } from '@/features/tools/sections/NextStepTools';
import {
  CURRENCIES,
  DISPLAY_BASE,
  SECONDARY_BASE,
  getCurrencyMeta,
  getDefaultCurrencyForLocale,
  getUnitsForFamily,
  formatMoney,
  evaluateProducts,
  getScaledExample,
  buildUnitPriceCsv,
  type UnitFamily,
  type ProductInput,
} from './unitPriceEngine';
import {
  Scale,
  Droplets,
  Package,
  Ruler,
  Sparkles,
  RotateCcw,
  Plus,
  Trash2,
  Copy,
  Check,
  Download,
  Printer,
  ShieldCheck,
  Award,
} from 'lucide-react';

interface EditableRow {
  id: string;
  name: string;
  price: string;
  packCount: string;
  quantity: string;
  unitId: string;
  discountPct: string;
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
  padding: '8px 9px',
  borderRadius: '8px',
  border: '1px solid var(--border-color)',
  backgroundColor: 'var(--bg-page)',
  color: 'var(--text-main)',
  fontSize: '0.86rem',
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

export default function UnitPriceComparisonPage() {
  const t = useTranslations('ToolUI.unitPriceComparison');
  const locale = useLocale();
  const idRef = useRef(20);

  const initialCurr = useMemo(() => getDefaultCurrencyForLocale(locale), [locale]);
  const [family, setFamily] = useState<UnitFamily>('weight');
  const [currency, setCurrency] = useState(initialCurr);

  const buildExampleRows = useCallback(
    (fam: UnitFamily, curr: string): EditableRow[] =>
      getScaledExample(fam, curr).map((p, idx) => ({
        id: p.id,
        name: `${t('itemPrefix')} ${idx + 1}`,
        price: String(p.price),
        packCount: String(p.packCount),
        quantity: String(p.quantity),
        unitId: p.unitId,
        discountPct: String(p.discountPct),
      })),
    [t]
  );

  const [rows, setRows] = useState<EditableRow[]>(() =>
    buildExampleRows('weight', getDefaultCurrencyForLocale(locale))
  );
  const [copied, setCopied] = useState(false);

  const prevLocaleRef = useRef(locale);
  useEffect(() => {
    if (prevLocaleRef.current !== locale) {
      prevLocaleRef.current = locale;
      const nextCurr = getDefaultCurrencyForLocale(locale);
      setCurrency(nextCurr);
      setRows(buildExampleRows(family, nextCurr));
    }
  }, [locale, family, buildExampleRows]);

  const currencyMeta = getCurrencyMeta(currency);
  const units = useMemo(() => getUnitsForFamily(family), [family]);
  const dispBase = DISPLAY_BASE[family];
  const secBase = SECONDARY_BASE[family];

  const handleSelectFamily = (next: UnitFamily) => {
    setFamily(next);
    setRows(buildExampleRows(next, currency));
  };

  const handleLoadExample = () => {
    setRows(buildExampleRows(family, currency));
  };

  const handleReset = () => {
    const defUnit = units[0].id;
    setRows([
      {
        id: 'r-1',
        name: `${t('itemPrefix')} 1`,
        price: '',
        packCount: '1',
        quantity: '',
        unitId: defUnit,
        discountPct: '0',
      },
      {
        id: 'r-2',
        name: `${t('itemPrefix')} 2`,
        price: '',
        packCount: '1',
        quantity: '',
        unitId: defUnit,
        discountPct: '0',
      },
    ]);
  };

  const addRow = () => {
    if (rows.length >= 8) return;
    idRef.current += 1;
    setRows((prev) => [
      ...prev,
      {
        id: `item-${idRef.current}`,
        name: `${t('itemPrefix')} ${prev.length + 1}`,
        price: '',
        packCount: '1',
        quantity: '',
        unitId: units[0].id,
        discountPct: '0',
      },
    ]);
  };

  const updateRow = (id: string, field: keyof EditableRow, value: string) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, [field]: value } : r)));
  };

  const removeRow = (id: string) => {
    setRows((prev) => (prev.length <= 2 ? prev : prev.filter((r) => r.id !== id)));
  };

  const products: ProductInput[] = useMemo(
    () =>
      rows.map((r, idx) => ({
        id: r.id,
        name: r.name.trim() || `${t('itemPrefix')} ${idx + 1}`,
        price: parseNum(r.price),
        packCount: parseNum(r.packCount),
        quantity: parseNum(r.quantity),
        unitId: r.unitId,
        discountPct: parseNum(r.discountPct),
      })),
    [rows, t]
  );

  const evaluation = useMemo(() => evaluateProducts(products, family), [products, family]);
  const bestItem = evaluation.results.find((r) => r.id === evaluation.bestId);
  const maxUnitPrice = Math.max(
    ...evaluation.results.filter((r) => r.valid).map((r) => r.displayUnitPrice),
    1
  );

  const fmt = useCallback((v: number) => formatMoney(v, currency, locale), [currency, locale]);

  const handleCopySummary = async () => {
    const valid = evaluation.results.filter((r) => r.valid);
    if (!valid.length) return;
    const lines = [
      `${t('title')} (${dispBase.label})`,
      ...valid.map(
        (r) =>
          `${r.isBest ? '★ ' : ''}${r.name}: ${fmt(r.displayUnitPrice)} / ${dispBase.label} (${fmt(r.secondaryUnitPrice)} / ${secBase.label})`
      ),
    ];
    const ok = await safeCopy(lines.join('\n'));
    if (ok) {
      setCopied(true);
      if (typeof window !== 'undefined') window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleExportCsv = () => {
    const csv = buildUnitPriceCsv(evaluation.results, {
      name: t('colProduct'),
      effectivePrice: t('colNetPrice'),
      unitPrice: `${t('colPerUnit')} (${dispBase.label})`,
      secondaryPrice: `${t('colPerUnit')} (${secBase.label})`,
      diffPct: t('colDiff'),
      bestLabel: t('bestValueBadge'),
    });
    triggerCsv(csv, `unit-price-comparison-${family}.csv`);
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') window.print();
  };

  return (
    <GlobalContainer>
      <style>{`
        .up-print-only { display: none; }
        @media print {
          .up-no-print { display: none !important; }
          .up-print-only { display: block !important; margin-bottom: 12px; }
        }
        .up-table-wrap {
          overflow-x: auto;
          border: 1px solid var(--border-color);
          border-radius: 10px;
        }
        .up-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 0.83rem;
          min-width: 680px;
        }
        .up-table th, .up-table td {
          padding: 9px 10px;
          border-bottom: 1px solid var(--border-color);
          text-align: left;
          white-space: nowrap;
        }
        .up-table th {
          background-color: var(--bg-page);
          color: var(--text-muted);
          font-weight: 700;
          font-size: 0.73rem;
          text-transform: uppercase;
        }
        .up-table tr:last-child td { border-bottom: none; }
      `}</style>

      <div style={{ maxWidth: '1120px', margin: '0 auto', padding: '18px 0 40px' }}>
        <div className="up-print-only">
          <h2 style={{ margin: 0 }}>{t('title')}</h2>
          <p style={{ margin: '4px 0 0', fontSize: '0.85rem', color: '#475569' }}>
            {t('subtitle')}
          </p>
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
              className="up-no-print"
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

        {/* Unit Family Tabs */}
        <div
          className="up-no-print"
          role="tablist"
          aria-label={t('tabsAriaLabel')}
          style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '16px' }}
        >
          {(
            [
              { id: 'weight', label: t('famWeight'), icon: Scale },
              { id: 'volume', label: t('famVolume'), icon: Droplets },
              { id: 'count', label: t('famCount'), icon: Package },
              { id: 'length', label: t('famLength'), icon: Ruler },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = family === id;
            return (
              <button
                key={id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => handleSelectFamily(id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                  padding: '9px 13px',
                  borderRadius: '10px',
                  border: active ? '1px solid #10b981' : '1px solid var(--border-color)',
                  backgroundColor: active ? 'rgba(16, 185, 129, 0.12)' : 'var(--bg-card)',
                  color: active ? '#059669' : 'var(--text-main)',
                  fontSize: '0.84rem',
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

        {/* Winner Banner */}
        {bestItem && (
          <div
            style={{
              ...cardStyle,
              marginBottom: '16px',
              backgroundColor: 'rgba(16, 185, 129, 0.08)',
              borderColor: 'rgba(16, 185, 129, 0.35)',
            }}
          >
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '10px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Award size={24} color="#059669" aria-hidden="true" />
                <div>
                  <div
                    style={{
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      color: '#059669',
                      textTransform: 'uppercase',
                    }}
                  >
                    {t('bestValueBadge')}
                  </div>
                  <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-main)' }}>
                    {bestItem.name} — {fmt(bestItem.displayUnitPrice)} / {dispBase.label}
                  </div>
                </div>
              </div>
              <div style={{ textAlign: 'right', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                <div>
                  {fmt(bestItem.secondaryUnitPrice)} / {secBase.label}
                </div>
                {evaluation.maxSpreadPct > 0.1 && (
                  <strong style={{ color: '#059669' }}>
                    {t('upToCheaperMsg', { pct: evaluation.maxSpreadPct.toFixed(1) })}
                  </strong>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Input Table */}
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
              {t('compareHeading')}
            </h2>
            <button
              type="button"
              onClick={addRow}
              disabled={rows.length >= 8}
              className="up-no-print"
              style={{
                ...btnSecondary,
                borderColor: '#10b981',
                color: '#059669',
                opacity: rows.length >= 8 ? 0.5 : 1,
              }}
            >
              <Plus size={14} aria-hidden="true" />
              {t('addItemBtn')}
            </button>
          </div>

          <div className="up-table-wrap">
            <table className="up-table">
              <thead>
                <tr>
                  <th>{t('colProduct')}</th>
                  <th>
                    {t('colPrice')} ({currencyMeta.symbol})
                  </th>
                  <th>{t('colPacks')}</th>
                  <th>{t('colSize')}</th>
                  <th>{t('colUnit')}</th>
                  <th>{t('colDiscount')}</th>
                  <th>
                    {t('colPerUnit')} ({dispBase.label})
                  </th>
                  <th>{t('colDiff')}</th>
                  <th className="up-no-print" style={{ width: '40px' }}></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, idx) => {
                  const res = evaluation.results[idx];
                  const barPct = res?.valid
                    ? Math.max(8, (res.displayUnitPrice / maxUnitPrice) * 100)
                    : 0;
                  return (
                    <tr
                      key={r.id}
                      style={{
                        backgroundColor: res?.isBest ? 'rgba(16, 185, 129, 0.06)' : undefined,
                      }}
                    >
                      <td>
                        <input
                          aria-label={`${t('colProduct')} ${idx + 1}`}
                          type="text"
                          value={r.name}
                          onChange={(e) => updateRow(r.id, 'name', e.target.value)}
                          style={{ ...inputStyle, minWidth: '110px' }}
                        />
                      </td>
                      <td>
                        <input
                          aria-label={`${t('colPrice')} ${idx + 1}`}
                          type="number"
                          min="0"
                          step="any"
                          value={r.price}
                          onChange={(e) => updateRow(r.id, 'price', e.target.value)}
                          style={{ ...inputStyle, minWidth: '82px' }}
                        />
                      </td>
                      <td>
                        <input
                          aria-label={`${t('colPacks')} ${idx + 1}`}
                          type="number"
                          min="1"
                          step="1"
                          value={r.packCount}
                          onChange={(e) => updateRow(r.id, 'packCount', e.target.value)}
                          style={{ ...inputStyle, minWidth: '58px' }}
                        />
                      </td>
                      <td>
                        <input
                          aria-label={`${t('colSize')} ${idx + 1}`}
                          type="number"
                          min="0"
                          step="any"
                          value={r.quantity}
                          onChange={(e) => updateRow(r.id, 'quantity', e.target.value)}
                          style={{ ...inputStyle, minWidth: '72px' }}
                        />
                      </td>
                      <td>
                        <select
                          aria-label={`${t('colUnit')} ${idx + 1}`}
                          value={r.unitId}
                          onChange={(e) => updateRow(r.id, 'unitId', e.target.value)}
                          style={{ ...inputStyle, minWidth: '72px' }}
                        >
                          {units.map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <input
                          aria-label={`${t('colDiscount')} ${idx + 1}`}
                          type="number"
                          min="0"
                          max="100"
                          step="1"
                          value={r.discountPct}
                          onChange={(e) => updateRow(r.id, 'discountPct', e.target.value)}
                          style={{ ...inputStyle, minWidth: '58px' }}
                        />
                      </td>
                      <td>
                        {res?.valid ? (
                          <div>
                            <strong style={{ color: res.isBest ? '#059669' : 'var(--text-main)' }}>
                              {fmt(res.displayUnitPrice)}
                            </strong>
                            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                              {fmt(res.secondaryUnitPrice)} / {secBase.label}
                            </div>
                            <div
                              style={{
                                marginTop: '3px',
                                height: '5px',
                                width: '90px',
                                borderRadius: '999px',
                                backgroundColor: 'var(--bg-page)',
                                overflow: 'hidden',
                              }}
                            >
                              <div
                                style={{
                                  width: `${barPct}%`,
                                  height: '100%',
                                  backgroundColor: res.isBest ? '#10b981' : '#94a3b8',
                                }}
                              />
                            </div>
                          </div>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        {res?.valid ? (
                          res.isBest ? (
                            <span
                              style={{
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                color: '#059669',
                                backgroundColor: 'rgba(16, 185, 129, 0.14)',
                                padding: '3px 8px',
                                borderRadius: '999px',
                              }}
                            >
                              {t('bestValueShort')}
                            </span>
                          ) : (
                            <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#dc2626' }}>
                              +{res.pctMoreExpensiveThanBest.toFixed(1)}%
                            </span>
                          )
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="up-no-print">
                        <button
                          type="button"
                          onClick={() => removeRow(r.id)}
                          disabled={rows.length <= 2}
                          aria-label={t('removeItemBtn')}
                          style={{
                            background: 'transparent',
                            border: 'none',
                            color: rows.length <= 2 ? 'var(--border-color)' : '#dc2626',
                            cursor: rows.length <= 2 ? 'not-allowed' : 'pointer',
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
            className="up-no-print"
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
        </div>

        <div className="up-no-print">
          <NextStepTools currentSlug="unit-price-comparison-calculator" />
        </div>

        <div className="up-no-print">
          <ToolSeoContent
            toolSlug="unit-price-comparison-calculator"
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
