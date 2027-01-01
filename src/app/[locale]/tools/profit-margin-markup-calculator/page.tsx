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
  MARGIN_MARKUP_CHART,
  calculateProductMargin,
  marginToMarkup,
  markupToMargin,
  solveTargetPrice,
  evaluateSkuCatalog,
  formatMoney,
  buildMarginCsv,
  type SkuRow,
} from './marginEngine';
import {
  Calculator,
  ArrowLeftRight,
  Table2,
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
  Sparkles,
} from 'lucide-react';

type ActiveTab = 'product' | 'solver' | 'bulk';
const TAB_IDS: ActiveTab[] = ['product', 'solver', 'bulk'];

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

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '9px 11px',
  borderRadius: '10px',
  border: '1px solid var(--border-color)',
  backgroundColor: 'var(--bg-page)',
  color: 'var(--text-main)',
  fontSize: '0.9rem',
  outline: 'none',
  boxSizing: 'border-box',
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: '0.78rem',
  fontWeight: 600,
  color: 'var(--text-muted)',
  marginBottom: '5px',
};

const cardStyle: React.CSSProperties = {
  padding: '20px',
  borderRadius: '16px',
  backgroundColor: 'var(--bg-card)',
  border: '1px solid var(--border-color)',
};

export default function ProfitMarginMarkupPage() {
  const t = useTranslations('ToolUI.profitMarginMarkup');
  const locale = useLocale();

  const idRef = useRef(100);
  const nextId = useCallback((prefix: string) => {
    idRef.current += 1;
    return `${prefix}-${idRef.current}`;
  }, []);

  const [activeTab, setActiveTab] = useState<ActiveTab>('product');
  const [currency, setCurrency] = useState(() => getDefaultCurrencyForLocale(locale));
  const prevLocaleRef = useRef(locale);
  useEffect(() => {
    if (prevLocaleRef.current !== locale) {
      prevLocaleRef.current = locale;
      setCurrency(getDefaultCurrencyForLocale(locale));
    }
  }, [locale]);
  const [taxRate, setTaxRate] = useState('10');
  const [taxIncluded, setTaxIncluded] = useState(false);

  // Tab 1: Single Product
  const [cost, setCost] = useState('40');
  const [fees, setFees] = useState('5');
  const [sellingPrice, setSellingPrice] = useState('75');
  const [quantity, setQuantity] = useState('100');

  // Tab 2: Price Solver & Converter
  const [solveCost, setSolveCost] = useState('40');
  const [solveMode, setSolveMode] = useState<'margin' | 'markup'>('margin');
  const [solveTarget, setSolveTarget] = useState('40');
  const [convMargin, setConvMargin] = useState('30');
  const [convMarkup, setConvMarkup] = useState('50');

  // Tab 3: Bulk SKU Catalog
  const [skus, setSkus] = useState<SkuRow[]>(() => [
    {
      id: 'sku-1',
      sku: 'SKU-101',
      name: t('sampleItem1'),
      cost: '25',
      fees: '4',
      sellingPrice: '59',
      qty: '50',
    },
    {
      id: 'sku-2',
      sku: 'SKU-102',
      name: t('sampleItem2'),
      cost: '12',
      fees: '2.5',
      sellingPrice: '29',
      qty: '120',
    },
    {
      id: 'sku-3',
      sku: 'SKU-103',
      name: t('sampleItem3'),
      cost: '68',
      fees: '7',
      sellingPrice: '125',
      qty: '30',
    },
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

  const product = useMemo(
    () =>
      calculateProductMargin({
        cost,
        fees,
        sellingPrice,
        quantity,
        taxRate,
        taxIncluded,
      }),
    [cost, fees, sellingPrice, quantity, taxRate, taxIncluded]
  );

  const solved = useMemo(
    () => solveTargetPrice(solveCost, solveMode, solveTarget, taxRate),
    [solveCost, solveMode, solveTarget, taxRate]
  );

  const marginAsMarkup = useMemo(() => {
    const val = Number(convMargin);
    return Number.isFinite(val) ? marginToMarkup(val) : null;
  }, [convMargin]);

  const markupAsMargin = useMemo(() => {
    const val = Number(convMarkup);
    return Number.isFinite(val) ? markupToMargin(val) : null;
  }, [convMarkup]);

  const catalog = useMemo(
    () => evaluateSkuCatalog(skus, taxRate, taxIncluded),
    [skus, taxRate, taxIncluded]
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
    document.getElementById(`pm-tab-${nextTab}`)?.focus();
  }, []);

  const handleCopyProduct = useCallback(async () => {
    const lines = [
      t('title'),
      `${t('kpiProfitUnit')}: ${fmt(product.profitPerUnit)}`,
      `${t('kpiMargin')}: ${product.marginPercent.toFixed(2)}%`,
      `${t('kpiMarkup')}: ${product.markupPercent.toFixed(2)}%`,
      `${t('netRevLabel')}: ${fmt(product.netRevenuePerUnit)}`,
      `${t('totalCostUnitLabel')}: ${fmt(product.totalCostPerUnit)}`,
      `${t('kpiTotalProfit')}: ${fmt(product.totalProfit)} (${product.quantity})`,
    ];
    if (await safeCopy(lines.join('\n'))) flashCopied('product');
  }, [product, fmt, t, flashCopied]);

  const handleResetProduct = useCallback(() => {
    setCost('40');
    setFees('5');
    setSellingPrice('75');
    setQuantity('100');
    setTaxRate('10');
    setTaxIncluded(false);
  }, []);

  const handleLoadExample = useCallback(() => {
    setCost('32');
    setFees('4.8');
    setSellingPrice('79');
    setQuantity('250');
    setTaxRate('8');
    setTaxIncluded(false);
  }, []);

  const updateSku = useCallback((id: string, patch: Partial<SkuRow>) => {
    setSkus((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }, []);

  const addSku = useCallback(() => {
    const id = nextId('sku');
    setSkus((prev) => [
      ...prev,
      {
        id,
        sku: `SKU-${101 + prev.length}`,
        name: '',
        cost: '0',
        fees: '0',
        sellingPrice: '0',
        qty: '1',
      },
    ]);
  }, [nextId]);

  const removeSku = useCallback((id: string) => {
    setSkus((prev) => (prev.length <= 1 ? prev : prev.filter((r) => r.id !== id)));
  }, []);

  const handleExportCatalogCsv = useCallback(() => {
    const csv = buildMarginCsv(
      [
        t('colSku'),
        t('colProduct'),
        t('costLabel'),
        t('feesLabel'),
        t('sellingPriceLabel'),
        t('qtyLabel'),
        t('kpiProfitUnit'),
        t('kpiMargin'),
        t('kpiMarkup'),
        t('kpiTotalProfit'),
      ],
      catalog.rows.map(({ row, result }) => [
        row.sku,
        row.name,
        result.cost,
        result.fees,
        result.netRevenuePerUnit,
        result.quantity,
        Number(result.profitPerUnit.toFixed(2)),
        `${result.marginPercent.toFixed(2)}%`,
        `${result.markupPercent.toFixed(2)}%`,
        Number(result.totalProfit.toFixed(2)),
      ])
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'profit-margin-report.csv';
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }, [catalog, t]);

  const costBarPct =
    product.netRevenuePerUnit > 0
      ? Math.max(0, Math.min(100, (product.totalCostPerUnit / product.netRevenuePerUnit) * 100))
      : 0;
  const profitBarPct = product.isLoss ? 0 : Math.max(0, 100 - costBarPct);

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
          item: `${baseOrigin}${localePrefix}/tools/profit-margin-markup-calculator`,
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
          header, nav, footer, .pm-no-print { display: none !important; }
          body { background: #ffffff !important; }
        }
      `}</style>

      <div style={{ paddingTop: 'var(--space-8)', paddingBottom: 'var(--space-16)' }}>
        {/* HERO */}
        <header
          className="pm-no-print"
          style={{
            textAlign: 'center',
            marginBottom: 'var(--space-6)',
            maxWidth: '48rem',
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
          className="pm-no-print"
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

        {/* Shared Currency & Tax Bar */}
        <section
          className="pm-no-print"
          aria-label={t('settingsAria')}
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
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <label
                htmlFor="pm-currency"
                style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-main)' }}
              >
                {t('currencyLabel')}:
              </label>
              <select
                id="pm-currency"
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
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <label
                htmlFor="pm-tax"
                style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-main)' }}
              >
                {t('taxRateLabel')}:
              </label>
              <input
                id="pm-tax"
                type="number"
                min={0}
                max={100}
                step="0.5"
                value={taxRate}
                onChange={(e) => setTaxRate(e.target.value)}
                style={{ ...inputStyle, width: '74px', padding: '6px 8px' }}
              />
            </div>
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '0.8rem',
                color: 'var(--text-main)',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={taxIncluded}
                onChange={(e) => setTaxIncluded(e.target.checked)}
              />
              {t('taxIncludedLabel')}
            </label>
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
          className="pm-no-print"
          role="tablist"
          aria-label={t('tabsAria')}
          style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '16px' }}
        >
          {(
            [
              { id: 'product', icon: Calculator, label: t('tabProduct') },
              { id: 'solver', icon: ArrowLeftRight, label: t('tabSolver') },
              { id: 'bulk', icon: Table2, label: t('tabBulk') },
            ] as const
          ).map((tab, idx) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`pm-tab-${tab.id}`}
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

        {/* TAB 1: PRODUCT CALCULATOR */}
        {activeTab === 'product' && (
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
                  <label htmlFor="pm-cost" style={labelStyle}>
                    {t('costLabel')}
                  </label>
                  <input
                    id="pm-cost"
                    type="number"
                    min={0}
                    step="any"
                    value={cost}
                    onChange={(e) => setCost(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label htmlFor="pm-fees" style={labelStyle}>
                    {t('feesLabel')}
                  </label>
                  <input
                    id="pm-fees"
                    type="number"
                    min={0}
                    step="any"
                    value={fees}
                    onChange={(e) => setFees(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label htmlFor="pm-price" style={labelStyle}>
                    {taxIncluded ? t('sellingPriceInclLabel') : t('sellingPriceLabel')}
                  </label>
                  <input
                    id="pm-price"
                    type="number"
                    min={0}
                    step="any"
                    value={sellingPrice}
                    onChange={(e) => setSellingPrice(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label htmlFor="pm-qty" style={labelStyle}>
                    {t('qtyLabel')}
                  </label>
                  <input
                    id="pm-qty"
                    type="number"
                    min={0}
                    step="1"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    style={inputStyle}
                  />
                </div>
              </div>

              {/* KPI Cards */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                  gap: '12px',
                  marginBottom: '16px',
                }}
              >
                <div
                  style={{
                    padding: '14px',
                    borderRadius: '12px',
                    backgroundColor: 'var(--bg-page)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div style={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                    {t('kpiProfitUnit')}
                  </div>
                  <div
                    style={{
                      fontSize: '1.5rem',
                      fontWeight: 800,
                      color: product.isLoss ? '#dc2626' : '#059669',
                      marginTop: '3px',
                    }}
                  >
                    {fmt(product.profitPerUnit)}
                  </div>
                </div>
                <div
                  style={{
                    padding: '14px',
                    borderRadius: '12px',
                    backgroundColor: 'var(--bg-page)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div style={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                    {t('kpiMargin')}
                  </div>
                  <div
                    style={{
                      fontSize: '1.5rem',
                      fontWeight: 800,
                      color: product.isLoss ? '#dc2626' : '#2563eb',
                      marginTop: '3px',
                    }}
                  >
                    {product.marginPercent.toFixed(2)}%
                  </div>
                </div>
                <div
                  style={{
                    padding: '14px',
                    borderRadius: '12px',
                    backgroundColor: 'var(--bg-page)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div style={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                    {t('kpiMarkup')}
                  </div>
                  <div
                    style={{
                      fontSize: '1.5rem',
                      fontWeight: 800,
                      color: 'var(--text-main)',
                      marginTop: '3px',
                    }}
                  >
                    {product.markupPercent.toFixed(2)}%
                  </div>
                </div>
                <div
                  style={{
                    padding: '14px',
                    borderRadius: '12px',
                    backgroundColor: 'var(--bg-page)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div style={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                    {t('kpiTotalProfit')}
                  </div>
                  <div
                    style={{
                      fontSize: '1.5rem',
                      fontWeight: 800,
                      color: product.isLoss ? '#dc2626' : '#059669',
                      marginTop: '3px',
                    }}
                  >
                    {fmt(product.totalProfit)}
                  </div>
                </div>
              </div>

              {/* Stacked Cost vs Profit Bar */}
              <div style={{ marginBottom: '14px' }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '0.76rem',
                    color: 'var(--text-muted)',
                    marginBottom: '6px',
                  }}
                >
                  <span>
                    {t('totalCostUnitLabel')}: {fmt(product.totalCostPerUnit)}
                  </span>
                  <span>
                    {t('netRevLabel')}: {fmt(product.netRevenuePerUnit)} · {t('custPriceLabel')}:{' '}
                    {fmt(product.customerPricePerUnit)}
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
                  <div
                    style={{
                      width: `${costBarPct}%`,
                      backgroundColor: product.isLoss ? '#dc2626' : '#64748b',
                    }}
                  />
                  <div style={{ width: `${profitBarPct}%`, backgroundColor: '#059669' }} />
                </div>
              </div>

              <div
                className="pm-no-print"
                style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}
              >
                <button
                  type="button"
                  onClick={handleCopyProduct}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '8px 14px',
                    borderRadius: '10px',
                    border: 'none',
                    backgroundColor: copiedKey === 'product' ? '#047857' : '#2563eb',
                    color: '#ffffff',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {copiedKey === 'product' ? <Check size={14} /> : <Copy size={14} />}
                  {copiedKey === 'product' ? t('copiedBtn') : t('copySummaryBtn')}
                </button>
                <button
                  type="button"
                  onClick={handleLoadExample}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '8px 14px',
                    borderRadius: '10px',
                    border: '1px solid rgba(16, 185, 129, 0.35)',
                    backgroundColor: 'rgba(16, 185, 129, 0.12)',
                    color: '#10b981',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <Sparkles size={14} />
                  {t('loadExampleBtn')}
                </button>
                <button
                  type="button"
                  onClick={handleResetProduct}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '8px 14px',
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

            {/* Formula Box */}
            <section style={cardStyle}>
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
                  gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                  gap: '12px',
                }}
              >
                <div
                  style={{
                    padding: '12px',
                    borderRadius: '10px',
                    backgroundColor: 'var(--bg-page)',
                    border: '1px solid var(--border-color)',
                    fontFamily: 'ui-monospace, monospace',
                    fontSize: '0.82rem',
                    color: 'var(--text-main)',
                  }}
                >
                  <div style={{ fontWeight: 700, color: '#2563eb', marginBottom: '4px' }}>
                    {t('kpiMargin')}
                  </div>
                  <div>{t('marginFormulaText')}</div>
                  {product.netRevenuePerUnit > 0 && (
                    <div style={{ marginTop: '4px', color: 'var(--text-muted)' }}>
                      = ({fmt(product.profitPerUnit)} ÷ {fmt(product.netRevenuePerUnit)}) × 100 ={' '}
                      {product.marginPercent.toFixed(2)}%
                    </div>
                  )}
                </div>
                <div
                  style={{
                    padding: '12px',
                    borderRadius: '10px',
                    backgroundColor: 'var(--bg-page)',
                    border: '1px solid var(--border-color)',
                    fontFamily: 'ui-monospace, monospace',
                    fontSize: '0.82rem',
                    color: 'var(--text-main)',
                  }}
                >
                  <div style={{ fontWeight: 700, color: '#059669', marginBottom: '4px' }}>
                    {t('kpiMarkup')}
                  </div>
                  <div>{t('markupFormulaText')}</div>
                  {product.totalCostPerUnit > 0 && (
                    <div style={{ marginTop: '4px', color: 'var(--text-muted)' }}>
                      = ({fmt(product.profitPerUnit)} ÷ {fmt(product.totalCostPerUnit)}) × 100 ={' '}
                      {product.markupPercent.toFixed(2)}%
                    </div>
                  )}
                </div>
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: PRICE SOLVER & CONVERTER */}
        {activeTab === 'solver' && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
              gap: '16px',
            }}
          >
            <section style={cardStyle}>
              <h2
                style={{
                  margin: '0 0 12px 0',
                  fontSize: '1.1rem',
                  fontWeight: 700,
                  color: 'var(--text-main)',
                }}
              >
                {t('solverHeading')}
              </h2>
              <div style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
                <button
                  type="button"
                  onClick={() => setSolveMode('margin')}
                  style={{
                    flex: 1,
                    padding: '8px',
                    borderRadius: '9px',
                    border:
                      solveMode === 'margin'
                        ? '1px solid #2563eb'
                        : '1px solid var(--border-color)',
                    backgroundColor: solveMode === 'margin' ? '#2563eb' : 'var(--bg-page)',
                    color: solveMode === 'margin' ? '#ffffff' : 'var(--text-main)',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {t('kpiMargin')}
                </button>
                <button
                  type="button"
                  onClick={() => setSolveMode('markup')}
                  style={{
                    flex: 1,
                    padding: '8px',
                    borderRadius: '9px',
                    border:
                      solveMode === 'markup'
                        ? '1px solid #2563eb'
                        : '1px solid var(--border-color)',
                    backgroundColor: solveMode === 'markup' ? '#2563eb' : 'var(--bg-page)',
                    color: solveMode === 'markup' ? '#ffffff' : 'var(--text-main)',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {t('kpiMarkup')}
                </button>
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '10px',
                  marginBottom: '14px',
                }}
              >
                <div>
                  <label htmlFor="pm-scost" style={labelStyle}>
                    {t('totalCostUnitLabel')}
                  </label>
                  <input
                    id="pm-scost"
                    type="number"
                    min={0}
                    step="any"
                    value={solveCost}
                    onChange={(e) => setSolveCost(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label htmlFor="pm-stgt" style={labelStyle}>
                    {solveMode === 'margin' ? t('targetMarginLabel') : t('targetMarkupLabel')}
                  </label>
                  <input
                    id="pm-stgt"
                    type="number"
                    min={0}
                    max={solveMode === 'margin' ? 99.99 : 10000}
                    step="any"
                    value={solveTarget}
                    onChange={(e) => setSolveTarget(e.target.value)}
                    style={inputStyle}
                  />
                </div>
              </div>

              {solved.valid ? (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div
                    style={{
                      padding: '12px',
                      borderRadius: '10px',
                      backgroundColor: 'var(--bg-page)',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    <div
                      style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}
                    >
                      {t('netRevLabel')}
                    </div>
                    <div style={{ fontSize: '1.3rem', fontWeight: 800, color: '#2563eb' }}>
                      {fmt(solved.netPrice)}
                    </div>
                  </div>
                  <div
                    style={{
                      padding: '12px',
                      borderRadius: '10px',
                      backgroundColor: 'var(--bg-page)',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    <div
                      style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}
                    >
                      {t('custPriceLabel')}
                    </div>
                    <div style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--text-main)' }}>
                      {fmt(solved.customerPrice)}
                    </div>
                  </div>
                  <div
                    style={{
                      padding: '12px',
                      borderRadius: '10px',
                      backgroundColor: 'var(--bg-page)',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    <div
                      style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}
                    >
                      {t('kpiProfitUnit')}
                    </div>
                    <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#059669' }}>
                      {fmt(solved.profitPerUnit)}
                    </div>
                  </div>
                  <div
                    style={{
                      padding: '12px',
                      borderRadius: '10px',
                      backgroundColor: 'var(--bg-page)',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    <div
                      style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}
                    >
                      {t('multiplierLabel')}
                    </div>
                    <div
                      style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-main)' }}
                    >
                      {solved.multiplier.toFixed(2)}×
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  style={{
                    display: 'flex',
                    gap: '8px',
                    alignItems: 'center',
                    fontSize: '0.84rem',
                    color: '#dc2626',
                  }}
                >
                  <AlertTriangle size={15} />
                  <span>{t('solverInvalid')}</span>
                </div>
              )}
            </section>

            <section style={cardStyle}>
              <h2
                style={{
                  margin: '0 0 12px 0',
                  fontSize: '1.1rem',
                  fontWeight: 700,
                  color: 'var(--text-main)',
                }}
              >
                {t('converterHeading')}
              </h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div
                  style={{
                    padding: '12px',
                    borderRadius: '10px',
                    backgroundColor: 'var(--bg-page)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <label htmlFor="pm-cmargin" style={labelStyle}>
                    {t('marginToMarkupLabel')}
                  </label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <input
                      id="pm-cmargin"
                      type="number"
                      step="any"
                      value={convMargin}
                      onChange={(e) => setConvMargin(e.target.value)}
                      style={{ ...inputStyle, maxWidth: '120px' }}
                    />
                    <span style={{ color: 'var(--text-muted)', fontWeight: 700 }}>→</span>
                    <strong style={{ fontSize: '1.25rem', color: '#2563eb' }}>
                      {marginAsMarkup === null ? '—' : `${marginAsMarkup.toFixed(2)}%`}
                    </strong>
                  </div>
                </div>
                <div
                  style={{
                    padding: '12px',
                    borderRadius: '10px',
                    backgroundColor: 'var(--bg-page)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <label htmlFor="pm-cmarkup" style={labelStyle}>
                    {t('markupToMarginLabel')}
                  </label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <input
                      id="pm-cmarkup"
                      type="number"
                      step="any"
                      value={convMarkup}
                      onChange={(e) => setConvMarkup(e.target.value)}
                      style={{ ...inputStyle, maxWidth: '120px' }}
                    />
                    <span style={{ color: 'var(--text-muted)', fontWeight: 700 }}>→</span>
                    <strong style={{ fontSize: '1.25rem', color: '#059669' }}>
                      {markupAsMargin === null ? '—' : `${markupAsMargin.toFixed(2)}%`}
                    </strong>
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* TAB 3: BULK SKU CATALOG */}
        {activeTab === 'bulk' && (
          <section style={cardStyle}>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '12px',
                padding: '14px',
                borderRadius: '12px',
                backgroundColor: 'var(--bg-page)',
                border: '1px solid var(--border-color)',
                marginBottom: '14px',
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '18px', fontSize: '0.86rem' }}>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>{t('kpiTotalProfit')}: </span>
                  <strong style={{ color: catalog.totalProfit < 0 ? '#dc2626' : '#059669' }}>
                    {fmt(catalog.totalProfit)}
                  </strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>{t('avgMarginLabel')}: </span>
                  <strong style={{ color: '#2563eb' }}>
                    {catalog.avgMarginPercent.toFixed(2)}%
                  </strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>{t('avgMarkupLabel')}: </span>
                  <strong>{catalog.avgMarkupPercent.toFixed(2)}%</strong>
                </div>
              </div>
              <div className="pm-no-print" style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  onClick={addSku}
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
                  <Plus size={14} />
                  {t('addProductBtn')}
                </button>
                <button
                  type="button"
                  onClick={handleExportCatalogCsv}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '7px 12px',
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
                  Excel CSV
                </button>
              </div>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left' }}>
                    <th style={{ padding: '7px 6px', color: 'var(--text-muted)', width: '95px' }}>
                      {t('colSku')}
                    </th>
                    <th
                      style={{ padding: '7px 6px', color: 'var(--text-muted)', minWidth: '140px' }}
                    >
                      {t('colProduct')}
                    </th>
                    <th style={{ padding: '7px 6px', color: 'var(--text-muted)', width: '88px' }}>
                      {t('costLabel')}
                    </th>
                    <th style={{ padding: '7px 6px', color: 'var(--text-muted)', width: '80px' }}>
                      {t('feesLabel')}
                    </th>
                    <th style={{ padding: '7px 6px', color: 'var(--text-muted)', width: '92px' }}>
                      {t('sellingPriceLabel')}
                    </th>
                    <th style={{ padding: '7px 6px', color: 'var(--text-muted)', width: '72px' }}>
                      {t('qtyLabel')}
                    </th>
                    <th
                      style={{ padding: '7px 6px', color: 'var(--text-muted)', textAlign: 'right' }}
                    >
                      {t('kpiMargin')}
                    </th>
                    <th
                      style={{ padding: '7px 6px', color: 'var(--text-muted)', textAlign: 'right' }}
                    >
                      {t('kpiTotalProfit')}
                    </th>
                    <th className="pm-no-print" style={{ padding: '7px 6px', width: '34px' }} />
                  </tr>
                </thead>
                <tbody>
                  {catalog.rows.map(({ row, result }, idx) => (
                    <tr key={row.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '7px 6px' }}>
                        <input
                          type="text"
                          aria-label={`${t('colSku')} ${idx + 1}`}
                          value={row.sku}
                          onChange={(e) => updateSku(row.id, { sku: e.target.value })}
                          style={{ ...inputStyle, padding: '6px 8px' }}
                        />
                      </td>
                      <td style={{ padding: '7px 6px' }}>
                        <input
                          type="text"
                          aria-label={`${t('colProduct')} ${idx + 1}`}
                          value={row.name}
                          onChange={(e) => updateSku(row.id, { name: e.target.value })}
                          style={{ ...inputStyle, padding: '6px 8px' }}
                        />
                      </td>
                      <td style={{ padding: '7px 6px' }}>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          aria-label={`${t('costLabel')} ${idx + 1}`}
                          value={row.cost}
                          onChange={(e) => updateSku(row.id, { cost: e.target.value })}
                          style={{ ...inputStyle, padding: '6px 8px' }}
                        />
                      </td>
                      <td style={{ padding: '7px 6px' }}>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          aria-label={`${t('feesLabel')} ${idx + 1}`}
                          value={row.fees}
                          onChange={(e) => updateSku(row.id, { fees: e.target.value })}
                          style={{ ...inputStyle, padding: '6px 8px' }}
                        />
                      </td>
                      <td style={{ padding: '7px 6px' }}>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          aria-label={`${t('sellingPriceLabel')} ${idx + 1}`}
                          value={row.sellingPrice}
                          onChange={(e) => updateSku(row.id, { sellingPrice: e.target.value })}
                          style={{ ...inputStyle, padding: '6px 8px' }}
                        />
                      </td>
                      <td style={{ padding: '7px 6px' }}>
                        <input
                          type="number"
                          min={0}
                          step="1"
                          aria-label={`${t('qtyLabel')} ${idx + 1}`}
                          value={row.qty}
                          onChange={(e) => updateSku(row.id, { qty: e.target.value })}
                          style={{ ...inputStyle, padding: '6px 8px' }}
                        />
                      </td>
                      <td
                        style={{
                          padding: '7px 6px',
                          textAlign: 'right',
                          fontWeight: 700,
                          color: result.isLoss ? '#dc2626' : '#2563eb',
                        }}
                      >
                        {result.marginPercent.toFixed(1)}%
                      </td>
                      <td
                        style={{
                          padding: '7px 6px',
                          textAlign: 'right',
                          fontWeight: 700,
                          color: result.isLoss ? '#dc2626' : '#059669',
                        }}
                      >
                        {fmt(result.totalProfit)}
                      </td>
                      <td className="pm-no-print" style={{ padding: '7px 6px' }}>
                        {skus.length > 1 && (
                          <button
                            type="button"
                            aria-label={`${t('removeRowAria')} ${idx + 1}`}
                            onClick={() => removeSku(row.id)}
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

        {/* Margin-to-Markup Conversion Chart */}
        <section style={{ ...cardStyle, marginTop: '24px' }}>
          <h2
            style={{
              margin: '0 0 12px 0',
              fontSize: '1.15rem',
              fontWeight: 700,
              color: 'var(--text-main)',
            }}
          >
            {t('chartTitle')}
          </h2>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left' }}>
                  <th style={{ padding: '8px 10px', color: 'var(--text-muted)' }}>
                    {t('kpiMargin')}
                  </th>
                  <th style={{ padding: '8px 10px', color: 'var(--text-muted)' }}>
                    {t('kpiMarkup')}
                  </th>
                  <th style={{ padding: '8px 10px', color: 'var(--text-muted)' }}>
                    {t('multiplierLabel')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {MARGIN_MARKUP_CHART.map((m) => {
                  const k = marginToMarkup(m) ?? 0;
                  const mult = 1 / (1 - m / 100);
                  return (
                    <tr key={m} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td
                        style={{ padding: '7px 10px', fontWeight: 700, color: 'var(--text-main)' }}
                      >
                        {m}%
                      </td>
                      <td style={{ padding: '7px 10px', color: '#059669', fontWeight: 700 }}>
                        {k.toFixed(2)}%
                      </td>
                      <td style={{ padding: '7px 10px', color: 'var(--text-muted)' }}>
                        {mult.toFixed(2)}×
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Cross-links */}
        <div className="pm-no-print" style={{ ...cardStyle, marginTop: '20px' }}>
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
                { href: '/tools/purchase-order-generator', label: t('linkPoGen') },
                { href: '/tools/invoice-generator', label: t('linkInvoiceGen') },
                { href: '/tools/discount-calculator', label: t('linkDiscountCalc') },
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
        <div className="pm-no-print">
          <NextStepTools currentSlug="profit-margin-markup-calculator" />
          <ToolSeoContent
            toolSlug="profit-margin-markup-calculator"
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
