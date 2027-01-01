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
  TAX_LABELS,
  FEE_PRESETS,
  calculateEcommerceProfit,
  evaluateSkuComparison,
  formatMoney,
  buildEcommerceCsv,
  type AdMode,
  type ChannelPresetId,
  type SkuCompareInput,
} from './ecommerceEngine';
import {
  Calculator,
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

type ActiveTab = 'unit' | 'compare';
const TAB_IDS: ActiveTab[] = ['unit', 'compare'];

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

export default function EcommerceProfitCalculatorPage() {
  const t = useTranslations('ToolUI.ecommerceProfit');
  const locale = useLocale();

  const idRef = useRef(200);
  const nextId = useCallback((prefix: string) => {
    idRef.current += 1;
    return `${prefix}-${idRef.current}`;
  }, []);

  const [activeTab, setActiveTab] = useState<ActiveTab>('unit');
  const [currency, setCurrency] = useState(() => getDefaultCurrencyForLocale(locale));
  const prevLocaleRef = useRef(locale);
  useEffect(() => {
    if (prevLocaleRef.current !== locale) {
      prevLocaleRef.current = locale;
      setCurrency(getDefaultCurrencyForLocale(locale));
    }
  }, [locale]);

  const [taxLabel, setTaxLabel] = useState<string>('Tax');
  const [activePreset, setActivePreset] = useState<ChannelPresetId | 'custom'>('marketplace_fba');

  // Unit Economics state
  const [sellingPrice, setSellingPrice] = useState('49.99');
  const [priceIncludesTax, setPriceIncludesTax] = useState(false);
  const [taxRate, setTaxRate] = useState('8');
  const [productCost, setProductCost] = useState('12.00');
  const [inboundShipping, setInboundShipping] = useState('1.80');
  const [packagingCost, setPackagingCost] = useState('0.90');
  const [outboundShipping, setOutboundShipping] = useState('5.50');
  const [referralFeePct, setReferralFeePct] = useState('15');
  const [paymentFeePct, setPaymentFeePct] = useState('0');
  const [paymentFeeFixed, setPaymentFeeFixed] = useState('0');
  const [otherFixedFee, setOtherFixedFee] = useState('0.50');
  const [returnRatePct, setReturnRatePct] = useState('6');
  const [returnLossCost, setReturnLossCost] = useState('4.00');
  const [adMode, setAdMode] = useState<AdMode>('percent');
  const [adValue, setAdValue] = useState('12');
  const [monthlyOrders, setMonthlyOrders] = useState('300');
  const [targetMarginPct, setTargetMarginPct] = useState('25');

  // SKU Comparison state
  const [skus, setSkus] = useState<SkuCompareInput[]>(() => [
    {
      id: 'sku-1',
      name: t('sampleSku1'),
      sellingPrice: '49.99',
      cogs: '14.70',
      shipping: '5.50',
      feePct: '15',
      adCost: '6.00',
      returnPct: '6',
    },
    {
      id: 'sku-2',
      name: t('sampleSku2'),
      sellingPrice: '59.00',
      cogs: '14.70',
      shipping: '6.00',
      feePct: '2.9',
      adCost: '11.00',
      returnPct: '4',
    },
    {
      id: 'sku-3',
      name: t('sampleSku3'),
      sellingPrice: '29.99',
      cogs: '9.50',
      shipping: '4.50',
      feePct: '9.5',
      adCost: '2.40',
      returnPct: '2',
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

  const result = useMemo(
    () =>
      calculateEcommerceProfit({
        sellingPrice,
        priceIncludesTax,
        taxRate,
        productCost,
        inboundShipping,
        packagingCost,
        outboundShipping,
        referralFeePct,
        paymentFeePct,
        paymentFeeFixed,
        otherFixedFee,
        returnRatePct,
        returnLossCost,
        adMode,
        adValue,
        monthlyOrders,
        targetMarginPct,
      }),
    [
      sellingPrice,
      priceIncludesTax,
      taxRate,
      productCost,
      inboundShipping,
      packagingCost,
      outboundShipping,
      referralFeePct,
      paymentFeePct,
      paymentFeeFixed,
      otherFixedFee,
      returnRatePct,
      returnLossCost,
      adMode,
      adValue,
      monthlyOrders,
      targetMarginPct,
    ]
  );

  const compared = useMemo(() => evaluateSkuComparison(skus), [skus]);

  const applyPreset = useCallback((presetId: ChannelPresetId) => {
    const p = FEE_PRESETS.find((x) => x.id === presetId);
    if (!p) return;
    setActivePreset(presetId);
    setReferralFeePct(p.referralFeePct);
    setPaymentFeePct(p.paymentFeePct);
    setPaymentFeeFixed(p.paymentFeeFixed);
    setOutboundShipping(p.outboundShipping);
    setOtherFixedFee(p.otherFixedFee);
    setReturnRatePct(p.returnRatePct);
    setAdMode(p.adMode);
    setAdValue(p.adValue);
  }, []);

  const handleReset = useCallback(() => {
    setActivePreset('marketplace_fba');
    setSellingPrice('49.99');
    setPriceIncludesTax(false);
    setTaxRate('8');
    setProductCost('12.00');
    setInboundShipping('1.80');
    setPackagingCost('0.90');
    setOutboundShipping('5.50');
    setReferralFeePct('15');
    setPaymentFeePct('0');
    setPaymentFeeFixed('0');
    setOtherFixedFee('0.50');
    setReturnRatePct('6');
    setReturnLossCost('4.00');
    setAdMode('percent');
    setAdValue('12');
    setMonthlyOrders('300');
    setTargetMarginPct('25');
  }, []);

  const handleCopySummary = useCallback(async () => {
    const lines = [
      t('title'),
      `${t('netRevLabel')}: ${fmt(result.netRevenue)}`,
      `${t('kpiNetProfit')}: ${fmt(result.netProfitPerOrder)} (${result.netMarginPct.toFixed(1)}%)`,
      `${t('kpiRoi')}: ${result.roiPct.toFixed(1)}%`,
      `${t('kpiBeRoas')}: ${result.breakEvenRoas !== null ? `${result.breakEvenRoas.toFixed(2)}x` : '—'}`,
      `${t('directCostTotalLabel')}: ${fmt(result.directUnitCost)}`,
      `${t('platformFeesTotalLabel')}: ${fmt(result.totalPlatformFees)}`,
      `${t('outboundShipLabel')}: ${fmt(result.outboundShipping)}`,
      `${t('adCostLabel')}: ${fmt(result.adCost)}`,
      `${t('returnImpactTotalLabel')}: ${fmt(result.totalReturnImpact)}`,
      `${t('monthlyProfitLabel')} (${result.monthlyOrders}): ${fmt(result.monthlyNetProfit)}`,
    ];
    if (await safeCopy(lines.join('\n'))) flashCopied('unit');
  }, [result, fmt, t, flashCopied]);

  const handleExportUnitCsv = useCallback(() => {
    const rows: Array<Array<string | number>> = [
      [t('sellingPriceLabel'), Number(result.grossPrice.toFixed(2))],
      [t('netRevLabel'), Number(result.netRevenue.toFixed(2))],
      [`${taxLabel} (${taxRate}%)`, Number(result.taxCollected.toFixed(2))],
      [t('productCostLabel'), Number(result.productCost.toFixed(2))],
      [t('inboundShipLabel'), Number(result.inboundShipping.toFixed(2))],
      [t('packagingLabel'), Number(result.packagingCost.toFixed(2))],
      [t('outboundShipLabel'), Number(result.outboundShipping.toFixed(2))],
      [t('referralFeeLabel'), Number(result.referralFee.toFixed(2))],
      [t('paymentFeeTotalLabel'), Number(result.paymentFee.toFixed(2))],
      [t('otherFeeLabel'), Number(result.otherFixedFee.toFixed(2))],
      [t('adCostLabel'), Number(result.adCost.toFixed(2))],
      [t('returnImpactTotalLabel'), Number(result.totalReturnImpact.toFixed(2))],
      [t('kpiNetProfit'), Number(result.netProfitPerOrder.toFixed(2))],
      [t('kpiMargin'), `${result.netMarginPct.toFixed(2)}%`],
      [t('kpiRoi'), `${result.roiPct.toFixed(2)}%`],
      [
        t('kpiBeRoas'),
        result.breakEvenRoas !== null ? Number(result.breakEvenRoas.toFixed(2)) : 'N/A',
      ],
      [t('monthlyProfitLabel'), Number(result.monthlyNetProfit.toFixed(2))],
    ];
    triggerCsv(
      buildEcommerceCsv([t('csvMetricCol'), `${t('csvValueCol')} (${currency})`], rows),
      'ecommerce-profit-analysis.csv'
    );
  }, [result, taxLabel, taxRate, currency, t]);

  const handleExportCompareCsv = useCallback(() => {
    const rows = compared.map((r) => [
      r.name,
      Number(r.sellingPrice.toFixed(2)),
      Number(r.cogs.toFixed(2)),
      Number(r.shipping.toFixed(2)),
      Number(r.feeAmount.toFixed(2)),
      Number(r.adCost.toFixed(2)),
      Number(r.returnLoss.toFixed(2)),
      Number(r.netProfit.toFixed(2)),
      `${r.marginPct.toFixed(2)}%`,
      `${r.roiPct.toFixed(2)}%`,
      r.breakEvenRoas !== null ? Number(r.breakEvenRoas.toFixed(2)) : 'N/A',
    ]);
    triggerCsv(
      buildEcommerceCsv(
        [
          t('colSkuName'),
          t('sellingPriceLabel'),
          t('colCogs'),
          t('colShip'),
          t('colFees'),
          t('colAds'),
          t('colReturnLoss'),
          t('kpiNetProfit'),
          t('kpiMargin'),
          t('kpiRoi'),
          t('kpiBeRoas'),
        ],
        rows
      ),
      'ecommerce-sku-comparison.csv'
    );
  }, [compared, t]);

  const updateSku = useCallback((id: string, patch: Partial<SkuCompareInput>) => {
    setSkus((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  }, []);

  const addSku = useCallback(() => {
    const id = nextId('sku');
    setSkus((prev) => [
      ...prev,
      {
        id,
        name: `${t('skuWord')} ${prev.length + 1}`,
        sellingPrice: '39.99',
        cogs: '12.00',
        shipping: '5.00',
        feePct: '15',
        adCost: '4.50',
        returnPct: '5',
      },
    ]);
  }, [nextId, t]);

  const removeSku = useCallback((id: string) => {
    setSkus((prev) => (prev.length <= 1 ? prev : prev.filter((s) => s.id !== id)));
  }, []);

  const handleTabKeyDown = useCallback((e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const nextIdx =
      e.key === 'ArrowRight'
        ? (idx + 1) % TAB_IDS.length
        : (idx - 1 + TAB_IDS.length) % TAB_IDS.length;
    const nextTab = TAB_IDS[nextIdx];
    setActiveTab(nextTab);
    document.getElementById(`ec-tab-${nextTab}`)?.focus();
  }, []);

  // Stacked SVG breakdown bar segments
  const breakdownSegments = useMemo(() => {
    const raw = [
      { key: 'cogs', label: t('segCogs'), value: result.directUnitCost, color: '#2563eb' },
      { key: 'ship', label: t('segShip'), value: result.outboundShipping, color: '#0891b2' },
      { key: 'fees', label: t('segFees'), value: result.totalPlatformFees, color: '#7c3aed' },
      { key: 'ads', label: t('segAds'), value: result.adCost, color: '#f59e0b' },
      { key: 'ret', label: t('segReturns'), value: result.totalReturnImpact, color: '#ef4444' },
      ...(result.netProfitPerOrder > 0
        ? [
            {
              key: 'profit',
              label: t('segProfit'),
              value: result.netProfitPerOrder,
              color: '#10b981',
            },
          ]
        : []),
    ].filter((s) => s.value > 0);
    const total = raw.reduce((acc, s) => acc + s.value, 0) || 1;
    let offset = 0;
    return raw.map((s) => {
      const pct = (s.value / total) * 100;
      const item = { ...s, pct, x: offset };
      offset += pct;
      return item;
    });
  }, [result, t]);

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
          item: `${baseOrigin}${localePrefix}/tools/ecommerce-profit-calculator`,
        },
      ],
    }),
    [baseOrigin, localePrefix, t]
  );

  const faqs = useMemo(
    () => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => ({ q: t(`faq${i}Q`), a: t(`faq${i}A`) })),
    [t]
  );

  const presetLabels: Record<ChannelPresetId, string> = {
    marketplace_fba: t('presetFba'),
    marketplace_fbm: t('presetFbm'),
    dtc_store: t('presetDtc'),
    handmade: t('presetHandmade'),
  };

  const profitPositive = result.netProfitPerOrder >= 0;

  return (
    <GlobalContainer maxWidth="2xl">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <style>{`
        @media print {
          @page { margin: 14mm; }
          header, nav, footer, .ec-no-print { display: none !important; }
          body { background: #ffffff !important; }
        }
      `}</style>

      <div style={{ paddingTop: 'var(--space-8)', paddingBottom: 'var(--space-16)' }}>
        {/* HERO */}
        <header
          className="ec-no-print"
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
          className="ec-no-print"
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

        {/* Currency, Tax Label & Actions Toolbar */}
        <section
          className="ec-no-print"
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
            <label
              htmlFor="ec-currency"
              style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-main)' }}
            >
              {t('currencyLabel')}:
            </label>
            <select
              id="ec-currency"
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
            <select
              aria-label={t('taxLabelField')}
              value={taxLabel}
              onChange={(e) => setTaxLabel(e.target.value)}
              style={{ ...inputStyle, width: 'auto', padding: '6px 9px' }}
            >
              {TAX_LABELS.map((tl) => (
                <option key={tl} value={tl}>
                  {tl}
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
              onClick={activeTab === 'unit' ? handleExportUnitCsv : handleExportCompareCsv}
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
              <Download size={14} />
              Excel CSV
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
              {copiedKey === 'unit' ? <Check size={14} color="#059669" /> : <Copy size={14} />}
              {copiedKey === 'unit' ? t('copiedBtn') : t('copyBtn')}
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

        {/* Tabs */}
        <div
          className="ec-no-print"
          role="tablist"
          aria-label={t('tabsAria')}
          style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '16px' }}
        >
          {(
            [
              { id: 'unit', icon: Calculator, label: t('tabUnit') },
              { id: 'compare', icon: Layers, label: t('tabCompare') },
            ] as const
          ).map((tab, idx) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`ec-tab-${tab.id}`}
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

        {/* TAB 1: UNIT ECONOMICS */}
        {activeTab === 'unit' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Presets Strip */}
            <section className="ec-no-print" style={{ ...cardStyle, padding: '14px 16px' }}>
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                }}
              >
                <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-main)' }}>
                  {t('presetHeading')}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {FEE_PRESETS.map((p) => {
                    const active = activePreset === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => applyPreset(p.id)}
                        style={{
                          padding: '6px 11px',
                          borderRadius: '999px',
                          border: active ? '1px solid #2563eb' : '1px solid var(--border-color)',
                          backgroundColor: active ? 'rgba(37, 99, 235, 0.14)' : 'var(--bg-page)',
                          color: active ? '#2563eb' : 'var(--text-main)',
                          fontSize: '0.78rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        {presetLabels[p.id]}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '6px' }}>
                {t('presetDisclaimer')}
              </div>
            </section>

            {/* KPI Cards */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
                gap: '12px',
              }}
            >
              {[
                {
                  label: t('kpiNetProfit'),
                  value: fmt(result.netProfitPerOrder),
                  sub: `${t('kpiMargin')}: ${result.netMarginPct.toFixed(1)}%`,
                  color: profitPositive ? '#059669' : '#dc2626',
                },
                {
                  label: t('kpiRoi'),
                  value: `${result.roiPct.toFixed(1)}%`,
                  sub: `${t('netRevLabel')}: ${fmt(result.netRevenue)}`,
                  color: result.roiPct >= 0 ? '#2563eb' : '#dc2626',
                },
                {
                  label: t('kpiBeRoas'),
                  value:
                    result.breakEvenRoas !== null ? `${result.breakEvenRoas.toFixed(2)}x` : '—',
                  sub:
                    result.actualRoas !== null
                      ? `${t('actualRoasLabel')}: ${result.actualRoas.toFixed(2)}x`
                      : t('noAdSpendSub'),
                  color: '#7c3aed',
                },
                {
                  label: t('monthlyProfitLabel'),
                  value: fmt(result.monthlyNetProfit),
                  sub: `${result.monthlyOrders} ${t('ordersUnitLabel')}`,
                  color: result.monthlyNetProfit >= 0 ? '#059669' : '#dc2626',
                },
              ].map((kpi) => (
                <div key={kpi.label} style={{ ...cardStyle, padding: '15px 16px' }}>
                  <div style={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                    {kpi.label}
                  </div>
                  <div
                    style={{
                      fontSize: '1.35rem',
                      fontWeight: 800,
                      color: kpi.color,
                      marginTop: '4px',
                      lineHeight: 1.2,
                    }}
                  >
                    {kpi.value}
                  </div>
                  <div
                    style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: '3px' }}
                  >
                    {kpi.sub}
                  </div>
                </div>
              ))}
            </div>

            {!profitPositive && (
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
                }}
              >
                <AlertTriangle size={16} style={{ flexShrink: 0 }} />
                {t('lossWarning')}
              </div>
            )}

            {/* Input Groups */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
                gap: '16px',
              }}
            >
              {/* Revenue & Tax */}
              <section style={cardStyle}>
                <h2
                  style={{
                    margin: '0 0 12px 0',
                    fontSize: '1.02rem',
                    fontWeight: 700,
                    color: 'var(--text-main)',
                  }}
                >
                  {t('secRevenue')}
                </h2>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label htmlFor="ec-price" style={labelStyle}>
                      {t('sellingPriceLabel')} ({currency})
                    </label>
                    <input
                      id="ec-price"
                      type="number"
                      min={0}
                      step="any"
                      value={sellingPrice}
                      onChange={(e) => setSellingPrice(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="ec-tax" style={labelStyle}>
                      {taxLabel} %
                    </label>
                    <input
                      id="ec-tax"
                      type="number"
                      min={0}
                      max={100}
                      step="0.5"
                      value={taxRate}
                      onChange={(e) => setTaxRate(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                </div>
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '7px',
                    fontSize: '0.8rem',
                    color: 'var(--text-main)',
                    marginTop: '10px',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={priceIncludesTax}
                    onChange={(e) => setPriceIncludesTax(e.target.checked)}
                  />
                  {t('priceInclTaxLabel')} ({taxLabel})
                </label>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: '10px',
                    marginTop: '14px',
                  }}
                >
                  <div>
                    <label htmlFor="ec-orders" style={labelStyle}>
                      {t('monthlyOrdersLabel')}
                    </label>
                    <input
                      id="ec-orders"
                      type="number"
                      min={0}
                      step="1"
                      value={monthlyOrders}
                      onChange={(e) => setMonthlyOrders(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="ec-target-margin" style={labelStyle}>
                      {t('targetMarginLabel')}
                    </label>
                    <input
                      id="ec-target-margin"
                      type="number"
                      min={0}
                      max={95}
                      step="1"
                      value={targetMarginPct}
                      onChange={(e) => setTargetMarginPct(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                </div>
                <div
                  style={{
                    marginTop: '12px',
                    padding: '10px 12px',
                    borderRadius: '10px',
                    backgroundColor: 'rgba(37, 99, 235, 0.08)',
                    border: '1px solid rgba(37, 99, 235, 0.25)',
                    fontSize: '0.82rem',
                    color: 'var(--text-main)',
                  }}
                >
                  <strong>{t('targetPriceResultLabel')}: </strong>
                  {result.targetStickerPrice !== null ? (
                    <span style={{ color: '#2563eb', fontWeight: 800 }}>
                      {fmt(result.targetStickerPrice)}
                    </span>
                  ) : (
                    <span style={{ color: '#dc2626', fontWeight: 700 }}>
                      {t('targetImpossible')}
                    </span>
                  )}
                </div>
              </section>

              {/* Product & Fulfillment Costs */}
              <section style={cardStyle}>
                <h2
                  style={{
                    margin: '0 0 12px 0',
                    fontSize: '1.02rem',
                    fontWeight: 700,
                    color: 'var(--text-main)',
                  }}
                >
                  {t('secCosts')}
                </h2>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label htmlFor="ec-cogs" style={labelStyle}>
                      {t('productCostLabel')}
                    </label>
                    <input
                      id="ec-cogs"
                      type="number"
                      min={0}
                      step="any"
                      value={productCost}
                      onChange={(e) => setProductCost(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="ec-inbound" style={labelStyle}>
                      {t('inboundShipLabel')}
                    </label>
                    <input
                      id="ec-inbound"
                      type="number"
                      min={0}
                      step="any"
                      value={inboundShipping}
                      onChange={(e) => setInboundShipping(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="ec-pack" style={labelStyle}>
                      {t('packagingLabel')}
                    </label>
                    <input
                      id="ec-pack"
                      type="number"
                      min={0}
                      step="any"
                      value={packagingCost}
                      onChange={(e) => setPackagingCost(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="ec-outbound" style={labelStyle}>
                      {t('outboundShipLabel')}
                    </label>
                    <input
                      id="ec-outbound"
                      type="number"
                      min={0}
                      step="any"
                      value={outboundShipping}
                      onChange={(e) => setOutboundShipping(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                </div>
              </section>

              {/* Marketplace, Ads & Returns */}
              <section style={cardStyle}>
                <h2
                  style={{
                    margin: '0 0 12px 0',
                    fontSize: '1.02rem',
                    fontWeight: 700,
                    color: 'var(--text-main)',
                  }}
                >
                  {t('secFeesAdsReturns')}
                </h2>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label htmlFor="ec-ref" style={labelStyle}>
                      {t('referralFeeLabel')} (%)
                    </label>
                    <input
                      id="ec-ref"
                      type="number"
                      min={0}
                      max={100}
                      step="0.1"
                      value={referralFeePct}
                      onChange={(e) => {
                        setActivePreset('custom');
                        setReferralFeePct(e.target.value);
                      }}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="ec-pay-pct" style={labelStyle}>
                      {t('paymentFeePctLabel')} (%)
                    </label>
                    <input
                      id="ec-pay-pct"
                      type="number"
                      min={0}
                      max={100}
                      step="0.1"
                      value={paymentFeePct}
                      onChange={(e) => {
                        setActivePreset('custom');
                        setPaymentFeePct(e.target.value);
                      }}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="ec-pay-fix" style={labelStyle}>
                      {t('paymentFeeFixLabel')} ({currency})
                    </label>
                    <input
                      id="ec-pay-fix"
                      type="number"
                      min={0}
                      step="any"
                      value={paymentFeeFixed}
                      onChange={(e) => {
                        setActivePreset('custom');
                        setPaymentFeeFixed(e.target.value);
                      }}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="ec-other-fee" style={labelStyle}>
                      {t('otherFeeLabel')} ({currency})
                    </label>
                    <input
                      id="ec-other-fee"
                      type="number"
                      min={0}
                      step="any"
                      value={otherFixedFee}
                      onChange={(e) => {
                        setActivePreset('custom');
                        setOtherFixedFee(e.target.value);
                      }}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="ec-ad-mode" style={labelStyle}>
                      {t('adModeLabel')}
                    </label>
                    <select
                      id="ec-ad-mode"
                      value={adMode}
                      onChange={(e) => {
                        setActivePreset('custom');
                        setAdMode(e.target.value as AdMode);
                      }}
                      style={inputStyle}
                    >
                      <option value="percent">{t('adModePercent')}</option>
                      <option value="fixed">
                        {t('adModeFixed')} ({currency})
                      </option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="ec-ad-val" style={labelStyle}>
                      {adMode === 'percent'
                        ? `${t('adSpendLabel')} (%)`
                        : `${t('adSpendLabel')} (${currency})`}
                    </label>
                    <input
                      id="ec-ad-val"
                      type="number"
                      min={0}
                      step="any"
                      value={adValue}
                      onChange={(e) => {
                        setActivePreset('custom');
                        setAdValue(e.target.value);
                      }}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="ec-ret-pct" style={labelStyle}>
                      {t('returnRateLabel')} (%)
                    </label>
                    <input
                      id="ec-ret-pct"
                      type="number"
                      min={0}
                      max={95}
                      step="0.5"
                      value={returnRatePct}
                      onChange={(e) => {
                        setActivePreset('custom');
                        setReturnRatePct(e.target.value);
                      }}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="ec-ret-loss" style={labelStyle}>
                      {t('returnLossLabel')} ({currency})
                    </label>
                    <input
                      id="ec-ret-loss"
                      type="number"
                      min={0}
                      step="any"
                      value={returnLossCost}
                      onChange={(e) => setReturnLossCost(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                </div>
              </section>
            </div>

            {/* Stacked SVG Chart + Breakdown Table */}
            <section style={cardStyle}>
              <h2
                style={{
                  margin: '0 0 12px 0',
                  fontSize: '1.05rem',
                  fontWeight: 700,
                  color: 'var(--text-main)',
                }}
              >
                {t('chartHeading')}
              </h2>
              <svg
                role="img"
                aria-label={t('chartAria')}
                viewBox="0 0 600 44"
                style={{
                  width: '100%',
                  height: '44px',
                  display: 'block',
                  borderRadius: '10px',
                  overflow: 'hidden',
                }}
              >
                {breakdownSegments.map((seg) => (
                  <rect
                    key={seg.key}
                    x={seg.x * 6}
                    y={0}
                    width={Math.max(seg.pct * 6, 0)}
                    height={44}
                    fill={seg.color}
                  >
                    <title>{`${seg.label}: ${fmt(seg.value)} (${seg.pct.toFixed(1)}%)`}</title>
                  </rect>
                ))}
              </svg>
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '14px',
                  marginTop: '12px',
                  fontSize: '0.8rem',
                }}
              >
                {breakdownSegments.map((seg) => (
                  <span
                    key={seg.key}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      color: 'var(--text-main)',
                    }}
                  >
                    <span
                      style={{
                        width: '10px',
                        height: '10px',
                        borderRadius: '3px',
                        backgroundColor: seg.color,
                        display: 'inline-block',
                      }}
                    />
                    <span>{seg.label}:</span>
                    <strong>
                      {fmt(seg.value)} ({seg.pct.toFixed(1)}%)
                    </strong>
                  </span>
                ))}
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                  gap: '16px',
                  marginTop: '18px',
                  paddingTop: '14px',
                  borderTop: '1px solid var(--border-color)',
                  fontSize: '0.86rem',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-muted)' }}>{t('netRevLabel')}</span>
                    <strong>{fmt(result.netRevenue)}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-muted)' }}>
                      {taxLabel} ({taxRate}%)
                    </span>
                    <span>{fmt(result.taxCollected)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-muted)' }}>{t('directCostTotalLabel')}</span>
                    <span>−{fmt(result.directUnitCost)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-muted)' }}>{t('outboundShipLabel')}</span>
                    <span>−{fmt(result.outboundShipping)}</span>
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-muted)' }}>
                      {t('platformFeesTotalLabel')}
                    </span>
                    <span>−{fmt(result.totalPlatformFees)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-muted)' }}>{t('adCostLabel')}</span>
                    <span>−{fmt(result.adCost)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-muted)' }}>
                      {t('returnImpactTotalLabel')}
                    </span>
                    <span>−{fmt(result.totalReturnImpact)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-muted)' }}>{t('maxCpaLabel')}</span>
                    <strong style={{ color: '#7c3aed' }}>{fmt(result.profitBeforeAds)}</strong>
                  </div>
                </div>
              </div>
              <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: '12px' }}>
                {t('formulaNote')}
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: SKU COMPARISON */}
        {activeTab === 'compare' && (
          <section style={cardStyle}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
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
                  {t('compareHeading')}
                </h2>
                <p style={{ margin: '3px 0 0 0', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  {t('compareSubtitle')}
                </p>
              </div>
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
                {t('addSkuBtn')}
              </button>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left' }}>
                    <th
                      style={{ padding: '7px 5px', color: 'var(--text-muted)', minWidth: '150px' }}
                    >
                      {t('colSkuName')}
                    </th>
                    <th style={{ padding: '7px 5px', color: 'var(--text-muted)', width: '90px' }}>
                      {t('sellingPriceLabel')}
                    </th>
                    <th style={{ padding: '7px 5px', color: 'var(--text-muted)', width: '82px' }}>
                      {t('colCogs')}
                    </th>
                    <th style={{ padding: '7px 5px', color: 'var(--text-muted)', width: '82px' }}>
                      {t('colShip')}
                    </th>
                    <th style={{ padding: '7px 5px', color: 'var(--text-muted)', width: '74px' }}>
                      {t('colFeePct')}
                    </th>
                    <th style={{ padding: '7px 5px', color: 'var(--text-muted)', width: '82px' }}>
                      {t('colAds')}
                    </th>
                    <th style={{ padding: '7px 5px', color: 'var(--text-muted)', width: '74px' }}>
                      {t('colRetPct')}
                    </th>
                    <th
                      style={{ padding: '7px 5px', color: 'var(--text-muted)', textAlign: 'right' }}
                    >
                      {t('kpiNetProfit')}
                    </th>
                    <th
                      style={{ padding: '7px 5px', color: 'var(--text-muted)', textAlign: 'right' }}
                    >
                      {t('kpiMargin')}
                    </th>
                    <th
                      style={{ padding: '7px 5px', color: 'var(--text-muted)', textAlign: 'right' }}
                    >
                      {t('kpiBeRoas')}
                    </th>
                    <th style={{ padding: '7px 5px', width: '32px' }} />
                  </tr>
                </thead>
                <tbody>
                  {skus.map((sku, idx) => {
                    const ev = compared[idx];
                    return (
                      <tr key={sku.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                        <td style={{ padding: '7px 5px' }}>
                          <input
                            type="text"
                            aria-label={`${t('colSkuName')} ${idx + 1}`}
                            value={sku.name}
                            onChange={(e) => updateSku(sku.id, { name: e.target.value })}
                            style={inputStyle}
                          />
                        </td>
                        <td style={{ padding: '7px 5px' }}>
                          <input
                            type="number"
                            min={0}
                            step="any"
                            aria-label={`${t('sellingPriceLabel')} ${idx + 1}`}
                            value={sku.sellingPrice}
                            onChange={(e) => updateSku(sku.id, { sellingPrice: e.target.value })}
                            style={inputStyle}
                          />
                        </td>
                        <td style={{ padding: '7px 5px' }}>
                          <input
                            type="number"
                            min={0}
                            step="any"
                            aria-label={`${t('colCogs')} ${idx + 1}`}
                            value={sku.cogs}
                            onChange={(e) => updateSku(sku.id, { cogs: e.target.value })}
                            style={inputStyle}
                          />
                        </td>
                        <td style={{ padding: '7px 5px' }}>
                          <input
                            type="number"
                            min={0}
                            step="any"
                            aria-label={`${t('colShip')} ${idx + 1}`}
                            value={sku.shipping}
                            onChange={(e) => updateSku(sku.id, { shipping: e.target.value })}
                            style={inputStyle}
                          />
                        </td>
                        <td style={{ padding: '7px 5px' }}>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step="0.1"
                            aria-label={`${t('colFeePct')} ${idx + 1}`}
                            value={sku.feePct}
                            onChange={(e) => updateSku(sku.id, { feePct: e.target.value })}
                            style={inputStyle}
                          />
                        </td>
                        <td style={{ padding: '7px 5px' }}>
                          <input
                            type="number"
                            min={0}
                            step="any"
                            aria-label={`${t('colAds')} ${idx + 1}`}
                            value={sku.adCost}
                            onChange={(e) => updateSku(sku.id, { adCost: e.target.value })}
                            style={inputStyle}
                          />
                        </td>
                        <td style={{ padding: '7px 5px' }}>
                          <input
                            type="number"
                            min={0}
                            max={95}
                            step="0.5"
                            aria-label={`${t('colRetPct')} ${idx + 1}`}
                            value={sku.returnPct}
                            onChange={(e) => updateSku(sku.id, { returnPct: e.target.value })}
                            style={inputStyle}
                          />
                        </td>
                        <td
                          style={{
                            padding: '7px 5px',
                            textAlign: 'right',
                            fontWeight: 700,
                            whiteSpace: 'nowrap',
                            color: ev.netProfit >= 0 ? '#059669' : '#dc2626',
                          }}
                        >
                          {fmt(ev.netProfit)}
                        </td>
                        <td
                          style={{
                            padding: '7px 5px',
                            textAlign: 'right',
                            whiteSpace: 'nowrap',
                            color: ev.marginPct >= 0 ? 'var(--text-main)' : '#dc2626',
                          }}
                        >
                          {ev.marginPct.toFixed(1)}%
                        </td>
                        <td
                          style={{ padding: '7px 5px', textAlign: 'right', whiteSpace: 'nowrap' }}
                        >
                          {ev.breakEvenRoas !== null ? `${ev.breakEvenRoas.toFixed(2)}x` : '—'}
                        </td>
                        <td style={{ padding: '7px 5px' }}>
                          {skus.length > 1 && (
                            <button
                              type="button"
                              aria-label={`${t('removeSkuAria')} ${idx + 1}`}
                              onClick={() => removeSku(sku.id)}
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
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Cross-links */}
        <div className="ec-no-print" style={{ ...cardStyle, marginTop: '24px' }}>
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
                { href: '/tools/break-even-point-calculator', label: t('linkBreakEvenCalc') },
                { href: '/tools/purchase-order-generator', label: t('linkPoGen') },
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
        <div className="ec-no-print">
          <NextStepTools currentSlug="ecommerce-profit-calculator" />
          <ToolSeoContent
            toolSlug="ecommerce-profit-calculator"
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
