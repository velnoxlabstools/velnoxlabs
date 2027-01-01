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
  calculateRop,
  calculateEoq,
  evaluateSkuStock,
  formatMoney,
  buildInventoryCsv,
  type SafetyMethod,
  type SkuStockInput,
} from './inventoryEngine';
import {
  PackageCheck,
  TrendingDown,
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
  FilePlus2,
} from 'lucide-react';

type ActiveTab = 'rop' | 'eoq' | 'sku';
const TAB_IDS: ActiveTab[] = ['rop', 'eoq', 'sku'];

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

export default function InventoryReorderPointPage() {
  const t = useTranslations('ToolUI.inventoryRop');
  const locale = useLocale();

  const idRef = useRef(400);
  const nextId = useCallback((prefix: string) => {
    idRef.current += 1;
    return `${prefix}-${idRef.current}`;
  }, []);

  const [activeTab, setActiveTab] = useState<ActiveTab>('rop');
  const [currency, setCurrency] = useState(() => getDefaultCurrencyForLocale(locale));
  const prevLocaleRef = useRef(locale);
  useEffect(() => {
    if (prevLocaleRef.current !== locale) {
      prevLocaleRef.current = locale;
      setCurrency(getDefaultCurrencyForLocale(locale));
    }
  }, [locale]);

  // ROP & Safety Stock state
  const [method, setMethod] = useState<SafetyMethod>('max_avg');
  const [avgDailyDemand, setAvgDailyDemand] = useState('25');
  const [maxDailyDemand, setMaxDailyDemand] = useState('40');
  const [minDailyDemand, setMinDailyDemand] = useState('15');
  const [avgLeadTime, setAvgLeadTime] = useState('10');
  const [maxLeadTime, setMaxLeadTime] = useState('14');
  const [minLeadTime, setMinLeadTime] = useState('7');
  const [demandStdDev, setDemandStdDev] = useState('6');
  const [leadTimeStdDev, setLeadTimeStdDev] = useState('2');
  const [serviceLevel, setServiceLevel] = useState('95');
  const [reorderQty, setReorderQty] = useState('500');
  const [currentStock, setCurrentStock] = useState('480');

  // EOQ state
  const [annualDemand, setAnnualDemand] = useState('9000');
  const [orderingCost, setOrderingCost] = useState('75');
  const [holdingCost, setHoldingCost] = useState('4');
  const [eoqLeadTime, setEoqLeadTime] = useState('10');
  const [eoqSafety, setEoqSafety] = useState('150');

  // Multi-SKU sheet
  const [skus, setSkus] = useState<SkuStockInput[]>(() => [
    {
      id: 'inv-1',
      sku: 'SKU-101',
      onHand: '210',
      dailySales: '20',
      leadTime: '10',
      safetyStock: '80',
      reorderQty: '400',
    },
    {
      id: 'inv-2',
      sku: 'SKU-204',
      onHand: '520',
      dailySales: '18',
      leadTime: '12',
      safetyStock: '90',
      reorderQty: '350',
    },
    {
      id: 'inv-3',
      sku: 'SKU-309',
      onHand: '45',
      dailySales: '12',
      leadTime: '14',
      safetyStock: '60',
      reorderQty: '250',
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

  const rop = useMemo(
    () =>
      calculateRop({
        method,
        avgDailyDemand,
        maxDailyDemand,
        minDailyDemand,
        avgLeadTime,
        maxLeadTime,
        minLeadTime,
        demandStdDev,
        leadTimeStdDev,
        serviceLevel,
        reorderQty,
        currentStock,
      }),
    [
      method,
      avgDailyDemand,
      maxDailyDemand,
      minDailyDemand,
      avgLeadTime,
      maxLeadTime,
      minLeadTime,
      demandStdDev,
      leadTimeStdDev,
      serviceLevel,
      reorderQty,
      currentStock,
    ]
  );

  const eoq = useMemo(
    () =>
      calculateEoq({
        annualDemand,
        orderingCost,
        holdingCost,
        leadTimeDays: eoqLeadTime,
        safetyStockUnits: eoqSafety,
      }),
    [annualDemand, orderingCost, holdingCost, eoqLeadTime, eoqSafety]
  );

  const skuResults = useMemo(() => evaluateSkuStock(skus), [skus]);

  const handleReset = useCallback(() => {
    setMethod('max_avg');
    setAvgDailyDemand('25');
    setMaxDailyDemand('40');
    setMinDailyDemand('15');
    setAvgLeadTime('10');
    setMaxLeadTime('14');
    setMinLeadTime('7');
    setDemandStdDev('6');
    setLeadTimeStdDev('2');
    setServiceLevel('95');
    setReorderQty('500');
    setCurrentStock('480');
    setAnnualDemand('9000');
    setOrderingCost('75');
    setHoldingCost('4');
    setEoqLeadTime('10');
    setEoqSafety('150');
  }, []);

  const handleCopySummary = useCallback(async () => {
    const lines =
      activeTab === 'rop'
        ? [
            t('title'),
            `${t('kpiRop')}: ${rop.reorderPoint} ${t('unitsWord')}`,
            `${t('kpiSafety')}: ${rop.safetyStock} ${t('unitsWord')}`,
            `${t('kpiMinMax')}: ${rop.minStockLevel} / ${rop.maxStockLevel}`,
            `${t('kpiDaysSupply')}: ${rop.daysOfSupply !== null ? `${rop.daysOfSupply.toFixed(1)} ${t('daysWord')}` : '—'}`,
            `${t('suggestedOrderLabel')}: ${rop.suggestedOrder}`,
          ]
        : activeTab === 'eoq'
          ? [
              t('tabEoq'),
              `${t('kpiEoq')}: ${eoq.eoqRounded} ${t('unitsWord')}`,
              `${t('ordersPerYearLabel')}: ${eoq.ordersPerYear.toFixed(1)}`,
              `${t('daysBetweenLabel')}: ${eoq.daysBetweenOrders.toFixed(1)} ${t('daysWord')}`,
              `${t('totalAnnualCostLabel')}: ${fmt(eoq.totalAnnualCost)}`,
              `${t('eoqRopLabel')}: ${eoq.eoqReorderLevel}`,
            ]
          : skuResults.map(
              (r) => `${r.sku}: ROP=${r.rop}, OnHand=${r.onHand}, Status=${r.status.toUpperCase()}`
            );
    if (await safeCopy(lines.join('\n'))) flashCopied('summary');
  }, [activeTab, rop, eoq, skuResults, fmt, t, flashCopied]);

  const handleExportCsv = useCallback(() => {
    if (activeTab === 'sku') {
      const headers = [
        t('colSku'),
        t('currentStockLabel'),
        t('avgDailyLabel'),
        t('avgLeadLabel'),
        t('kpiSafety'),
        t('kpiRop'),
        t('colDaysLeft'),
        t('colStatus'),
        t('suggestedOrderLabel'),
      ];
      const rows: Array<Array<string | number>> = skuResults.map((r) => [
        r.sku,
        r.onHand,
        r.dailySales,
        r.leadTime,
        r.safetyStock,
        r.rop,
        r.daysLeft !== null ? Number(r.daysLeft.toFixed(1)) : 'N/A',
        r.status.toUpperCase(),
        r.suggestedQty,
      ]);
      triggerCsv(buildInventoryCsv(headers, rows), 'inventory-reorder-sheet.csv');
      return;
    }

    if (activeTab === 'eoq') {
      const headers = [
        t('colQty'),
        t('annualOrderCostLabel'),
        t('annualHoldCostLabel'),
        t('totalAnnualCostLabel'),
      ];
      const rows = eoq.curve.map((p) => [
        Math.round(p.qty),
        Number(p.orderingCost.toFixed(2)),
        Number(p.holdingCost.toFixed(2)),
        Number(p.totalCost.toFixed(2)),
      ]);
      triggerCsv(buildInventoryCsv(headers, rows), 'eoq-cost-curve.csv');
      return;
    }

    const rows: Array<Array<string | number>> = [
      [t('leadDemandLabel'), Number(rop.leadTimeDemand.toFixed(1))],
      [t('kpiSafety'), rop.safetyStock],
      [t('kpiRop'), rop.reorderPoint],
      [t('minStockLabel'), rop.minStockLevel],
      [t('maxStockLabel'), rop.maxStockLevel],
      [t('avgInvLabel'), Number(rop.avgInventory.toFixed(1))],
      [t('currentStockLabel'), Number(currentStock) || 0],
      [t('kpiDaysSupply'), rop.daysOfSupply !== null ? Number(rop.daysOfSupply.toFixed(1)) : 'N/A'],
      [t('suggestedOrderLabel'), rop.suggestedOrder],
    ];
    triggerCsv(
      buildInventoryCsv([t('csvMetricCol'), t('csvValueCol')], rows),
      'reorder-point-calculation.csv'
    );
  }, [activeTab, rop, eoq, skuResults, currentStock, t]);

  const handleTabKeyDown = useCallback((e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const nextIdx =
      e.key === 'ArrowRight'
        ? (idx + 1) % TAB_IDS.length
        : (idx - 1 + TAB_IDS.length) % TAB_IDS.length;
    const nextTab = TAB_IDS[nextIdx];
    setActiveTab(nextTab);
    document.getElementById(`inv-tab-${nextTab}`)?.focus();
  }, []);

  const updateSku = useCallback((id: string, patch: Partial<SkuStockInput>) => {
    setSkus((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }, []);

  const addSku = useCallback(() => {
    const id = nextId('inv');
    setSkus((prev) => [
      ...prev,
      {
        id,
        sku: `SKU-${100 + prev.length * 17}`,
        onHand: '150',
        dailySales: '15',
        leadTime: '10',
        safetyStock: '50',
        reorderQty: '300',
      },
    ]);
  }, [nextId]);

  const removeSku = useCallback((id: string) => {
    setSkus((prev) => (prev.length <= 1 ? prev : prev.filter((r) => r.id !== id)));
  }, []);

  // Inventory stock bar geometry
  const barMax = Math.max(rop.maxStockLevel, Number(currentStock) || 0, 10);
  const safePct = Math.min(100, (rop.safetyStock / barMax) * 100);
  const ropPct = Math.min(100, (rop.reorderPoint / barMax) * 100);
  const curPct = Math.min(100, ((Number(currentStock) || 0) / barMax) * 100);

  // EOQ SVG curve geometry
  const cw = 640;
  const ch = 230;
  const pL = 62;
  const pR = 18;
  const pT = 18;
  const pB = 34;
  const plW = cw - pL - pR;
  const plH = ch - pT - pB;
  const maxQ = eoq.curve[eoq.curve.length - 1]?.qty || 100;
  const minQ = eoq.curve[0]?.qty || 1;
  const maxC = Math.max(...eoq.curve.map((p) => p.totalCost), 100);
  const toX = (q: number) => pL + ((q - minQ) / (maxQ - minQ || 1)) * plW;
  const toY = (c: number) => pT + plH - (c / maxC) * plH;
  const totalPath = eoq.curve
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${toX(p.qty).toFixed(1)},${toY(p.totalCost).toFixed(1)}`)
    .join(' ');
  const ordPath = eoq.curve
    .map(
      (p, i) => `${i === 0 ? 'M' : 'L'}${toX(p.qty).toFixed(1)},${toY(p.orderingCost).toFixed(1)}`
    )
    .join(' ');
  const holdPath = eoq.curve
    .map(
      (p, i) => `${i === 0 ? 'M' : 'L'}${toX(p.qty).toFixed(1)},${toY(p.holdingCost).toFixed(1)}`
    )
    .join(' ');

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
          item: `${baseOrigin}${localePrefix}/tools/inventory-reorder-point-calculator`,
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
          @page { margin: 14mm; }
          header, nav, footer, .inv-no-print { display: none !important; }
          body { background: #ffffff !important; }
        }
      `}</style>

      <div style={{ paddingTop: 'var(--space-8)', paddingBottom: 'var(--space-16)' }}>
        {/* HERO */}
        <header
          className="inv-no-print"
          style={{
            textAlign: 'center',
            marginBottom: 'var(--space-6)',
            maxWidth: '54rem',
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
          className="inv-no-print"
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

        {/* Toolbar */}
        <section
          className="inv-no-print"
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
              htmlFor="inv-cur"
              style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-main)' }}
            >
              {t('currencyLabel')}:
            </label>
            <select
              id="inv-cur"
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
              onClick={handleExportCsv}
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
              {copiedKey === 'summary' ? <Check size={14} color="#059669" /> : <Copy size={14} />}
              {copiedKey === 'summary' ? t('copiedBtn') : t('copyBtn')}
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
          className="inv-no-print"
          role="tablist"
          aria-label={t('tabsAria')}
          style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '16px' }}
        >
          {(
            [
              { id: 'rop', icon: PackageCheck, label: t('tabRop') },
              { id: 'eoq', icon: TrendingDown, label: t('tabEoq') },
              { id: 'sku', icon: Layers, label: t('tabSku') },
            ] as const
          ).map((tab, idx) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`inv-tab-${tab.id}`}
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
                  padding: '9px 15px',
                  borderRadius: '10px',
                  border: selected ? '1px solid #2563eb' : '1px solid var(--border-color)',
                  backgroundColor: selected ? '#2563eb' : 'var(--bg-card)',
                  color: selected ? '#ffffff' : 'var(--text-main)',
                  fontSize: '0.85rem',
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

        {/* TAB 1: ROP & SAFETY STOCK */}
        {activeTab === 'rop' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* KPI Strip */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
                gap: '12px',
              }}
            >
              {[
                {
                  label: t('kpiRop'),
                  value: `${rop.reorderPoint} ${t('unitsWord')}`,
                  sub: `${t('leadDemandLabel')}: ${rop.leadTimeDemand.toFixed(0)}`,
                  color: '#2563eb',
                },
                {
                  label: t('kpiSafety'),
                  value: `${rop.safetyStock} ${t('unitsWord')}`,
                  sub: t('bufferSub'),
                  color: '#f59e0b',
                },
                {
                  label: t('kpiMinMax'),
                  value: `${rop.minStockLevel} / ${rop.maxStockLevel}`,
                  sub: `${t('avgInvLabel')}: ${Math.round(rop.avgInventory)}`,
                  color: '#7c3aed',
                },
                {
                  label: t('kpiDaysSupply'),
                  value:
                    rop.daysOfSupply !== null
                      ? `${rop.daysOfSupply.toFixed(1)} ${t('daysWord')}`
                      : '—',
                  sub:
                    rop.status === 'critical'
                      ? t('statusCritical')
                      : rop.status === 'reorder'
                        ? t('statusReorder')
                        : t('statusHealthy'),
                  color:
                    rop.status === 'critical'
                      ? '#dc2626'
                      : rop.status === 'reorder'
                        ? '#d97706'
                        : '#059669',
                },
              ].map((kpi) => (
                <div key={kpi.label} style={{ ...cardStyle, padding: '15px 16px' }}>
                  <div style={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                    {kpi.label}
                  </div>
                  <div
                    style={{
                      fontSize: '1.3rem',
                      fontWeight: 800,
                      color: kpi.color,
                      marginTop: '4px',
                      lineHeight: 1.2,
                    }}
                  >
                    {kpi.value}
                  </div>
                  <div
                    style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '3px' }}
                  >
                    {kpi.sub}
                  </div>
                </div>
              ))}
            </div>

            {/* Inputs + Method */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
                gap: '16px',
              }}
            >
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
                      fontSize: '1.02rem',
                      fontWeight: 700,
                      color: 'var(--text-main)',
                    }}
                  >
                    {t('inputsHeading')}
                  </h2>
                  <select
                    aria-label={t('methodLabel')}
                    value={method}
                    onChange={(e) => setMethod(e.target.value as SafetyMethod)}
                    style={{
                      ...inputStyle,
                      width: 'auto',
                      padding: '5px 8px',
                      fontSize: '0.78rem',
                    }}
                  >
                    <option value="max_avg">{t('methodMaxAvg')}</option>
                    <option value="service_level">{t('methodService')}</option>
                  </select>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label htmlFor="inv-avgd" style={labelStyle}>
                      {t('avgDailyLabel')}
                    </label>
                    <input
                      id="inv-avgd"
                      type="number"
                      min={0}
                      step="any"
                      value={avgDailyDemand}
                      onChange={(e) => setAvgDailyDemand(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="inv-avglt" style={labelStyle}>
                      {t('avgLeadLabel')}
                    </label>
                    <input
                      id="inv-avglt"
                      type="number"
                      min={0}
                      step="any"
                      value={avgLeadTime}
                      onChange={(e) => setAvgLeadTime(e.target.value)}
                      style={inputStyle}
                    />
                  </div>

                  {method === 'max_avg' ? (
                    <>
                      <div>
                        <label htmlFor="inv-maxd" style={labelStyle}>
                          {t('maxDailyLabel')}
                        </label>
                        <input
                          id="inv-maxd"
                          type="number"
                          min={0}
                          step="any"
                          value={maxDailyDemand}
                          onChange={(e) => setMaxDailyDemand(e.target.value)}
                          style={inputStyle}
                        />
                      </div>
                      <div>
                        <label htmlFor="inv-maxlt" style={labelStyle}>
                          {t('maxLeadLabel')}
                        </label>
                        <input
                          id="inv-maxlt"
                          type="number"
                          min={0}
                          step="any"
                          value={maxLeadTime}
                          onChange={(e) => setMaxLeadTime(e.target.value)}
                          style={inputStyle}
                        />
                      </div>
                    </>
                  ) : (
                    <>
                      <div>
                        <label htmlFor="inv-sdd" style={labelStyle}>
                          {t('demandStdLabel')}
                        </label>
                        <input
                          id="inv-sdd"
                          type="number"
                          min={0}
                          step="any"
                          value={demandStdDev}
                          onChange={(e) => setDemandStdDev(e.target.value)}
                          style={inputStyle}
                        />
                      </div>
                      <div>
                        <label htmlFor="inv-sdlt" style={labelStyle}>
                          {t('leadStdLabel')}
                        </label>
                        <input
                          id="inv-sdlt"
                          type="number"
                          min={0}
                          step="any"
                          value={leadTimeStdDev}
                          onChange={(e) => setLeadTimeStdDev(e.target.value)}
                          style={inputStyle}
                        />
                      </div>
                      <div style={{ gridColumn: '1 / -1' }}>
                        <label htmlFor="inv-sl" style={labelStyle}>
                          {t('serviceLevelLabel')}
                        </label>
                        <select
                          id="inv-sl"
                          value={serviceLevel}
                          onChange={(e) => setServiceLevel(e.target.value)}
                          style={inputStyle}
                        >
                          <option value="90">90% (Z = 1.28)</option>
                          <option value="95">95% (Z = 1.64)</option>
                          <option value="98">98% (Z = 2.05)</option>
                          <option value="99">99% (Z = 2.33)</option>
                        </select>
                      </div>
                    </>
                  )}

                  <div>
                    <label htmlFor="inv-mind" style={labelStyle}>
                      {t('minDailyLabel')}
                    </label>
                    <input
                      id="inv-mind"
                      type="number"
                      min={0}
                      step="any"
                      value={minDailyDemand}
                      onChange={(e) => setMinDailyDemand(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="inv-minlt" style={labelStyle}>
                      {t('minLeadLabel')}
                    </label>
                    <input
                      id="inv-minlt"
                      type="number"
                      min={0}
                      step="any"
                      value={minLeadTime}
                      onChange={(e) => setMinLeadTime(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="inv-roq" style={labelStyle}>
                      {t('reorderQtyLabel')}
                    </label>
                    <input
                      id="inv-roq"
                      type="number"
                      min={0}
                      step="1"
                      value={reorderQty}
                      onChange={(e) => setReorderQty(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="inv-curstk" style={labelStyle}>
                      {t('currentStockLabel')}
                    </label>
                    <input
                      id="inv-curstk"
                      type="number"
                      min={0}
                      step="1"
                      value={currentStock}
                      onChange={(e) => setCurrentStock(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                </div>
              </section>

              <section style={cardStyle}>
                <h2
                  style={{
                    margin: '0 0 12px 0',
                    fontSize: '1.02rem',
                    fontWeight: 700,
                    color: 'var(--text-main)',
                  }}
                >
                  {t('gaugeHeading')}
                </h2>

                {/* Pure SVG Stock Level Bar */}
                <svg
                  role="img"
                  aria-label={t('gaugeAria')}
                  viewBox="0 0 500 68"
                  style={{ width: '100%', height: '68px', display: 'block' }}
                >
                  <rect
                    x="0"
                    y="22"
                    width="500"
                    height="20"
                    rx="8"
                    fill="#10b981"
                    fillOpacity="0.22"
                  />
                  <rect
                    x="0"
                    y="22"
                    width={ropPct * 5}
                    height="20"
                    rx="8"
                    fill="#f59e0b"
                    fillOpacity="0.3"
                  />
                  <rect
                    x="0"
                    y="22"
                    width={safePct * 5}
                    height="20"
                    rx="8"
                    fill="#ef4444"
                    fillOpacity="0.4"
                  />
                  <line
                    x1={ropPct * 5}
                    y1="16"
                    x2={ropPct * 5}
                    y2="48"
                    stroke="#d97706"
                    strokeWidth="2"
                    strokeDasharray="3 2"
                  />
                  <line
                    x1={curPct * 5}
                    y1="12"
                    x2={curPct * 5}
                    y2="52"
                    stroke="#2563eb"
                    strokeWidth="3"
                  />
                  <circle cx={curPct * 5} cy="12" r="4" fill="#2563eb" />
                  <text
                    x={Math.min(460, Math.max(40, curPct * 5))}
                    y="9"
                    textAnchor="middle"
                    fill="currentColor"
                    fontSize="10"
                    fontWeight="700"
                  >
                    {`${t('stockShortLabel')}: ${Number(currentStock) || 0}`}
                  </text>
                  <text
                    x={Math.min(450, Math.max(45, ropPct * 5))}
                    y="61"
                    textAnchor="middle"
                    fill="currentColor"
                    fillOpacity="0.7"
                    fontSize="10"
                  >
                    {`ROP: ${rop.reorderPoint}`}
                  </text>
                </svg>

                <div
                  style={{
                    marginTop: '12px',
                    padding: '10px 12px',
                    borderRadius: '10px',
                    backgroundColor: 'var(--bg-page)',
                    fontSize: '0.8rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '5px',
                  }}
                >
                  <div>
                    <strong>{t('formulaRopTitle')}:</strong> {t('formulaRopBody')}
                  </div>
                  <div>
                    <strong>{t('formulaSafetyTitle')}:</strong> {t('formulaSafetyBody')}
                  </div>
                  <div>
                    <strong>{t('formulaMinMaxTitle')}:</strong> {t('formulaMinMaxBody')}
                  </div>
                </div>

                {rop.suggestedOrder > 0 && (
                  <div
                    style={{
                      marginTop: '12px',
                      padding: '10px 12px',
                      borderRadius: '10px',
                      backgroundColor: 'rgba(217, 119, 6, 0.12)',
                      border: '1px solid rgba(217, 119, 6, 0.35)',
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                      fontSize: '0.82rem',
                    }}
                  >
                    <span>
                      <strong>{t('suggestedOrderLabel')}:</strong> {rop.suggestedOrder}{' '}
                      {t('unitsWord')}
                    </span>
                    <Link
                      prefetch={false}
                      href="/tools/purchase-order-generator"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        color: '#2563eb',
                        fontWeight: 700,
                        textDecoration: 'none',
                      }}
                    >
                      <FilePlus2 size={14} />
                      {t('createPoCta')}
                    </Link>
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        {/* TAB 2: EOQ CALCULATOR */}
        {activeTab === 'eoq' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
                gap: '12px',
              }}
            >
              {[
                {
                  label: t('kpiEoq'),
                  value: eoq.valid ? `${eoq.eoqRounded} ${t('unitsWord')}` : '—',
                  sub: `${t('eoqRopLabel')}: ${eoq.eoqReorderLevel}`,
                  color: '#2563eb',
                },
                {
                  label: t('ordersPerYearLabel'),
                  value: eoq.valid ? eoq.ordersPerYear.toFixed(1) : '—',
                  sub: `${t('daysBetweenLabel')}: ${eoq.valid ? eoq.daysBetweenOrders.toFixed(0) : '—'}`,
                  color: '#0891b2',
                },
                {
                  label: t('totalAnnualCostLabel'),
                  value: eoq.valid ? fmt(eoq.totalAnnualCost) : '—',
                  sub: `${t('annualOrderCostLabel')}: ${fmt(eoq.annualOrderingCost)}`,
                  color: '#7c3aed',
                },
                {
                  label: t('annualHoldCostLabel'),
                  value: eoq.valid ? fmt(eoq.annualHoldingCost) : '—',
                  sub: t('eoqBalanceSub'),
                  color: '#059669',
                },
              ].map((kpi) => (
                <div key={kpi.label} style={{ ...cardStyle, padding: '15px 16px' }}>
                  <div style={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                    {kpi.label}
                  </div>
                  <div
                    style={{
                      fontSize: '1.3rem',
                      fontWeight: 800,
                      color: kpi.color,
                      marginTop: '4px',
                      lineHeight: 1.2,
                    }}
                  >
                    {kpi.value}
                  </div>
                  <div
                    style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '3px' }}
                  >
                    {kpi.sub}
                  </div>
                </div>
              ))}
            </div>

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
                    fontSize: '1.02rem',
                    fontWeight: 700,
                    color: 'var(--text-main)',
                  }}
                >
                  {t('eoqInputsHeading')}
                </h2>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <label htmlFor="eoq-d" style={labelStyle}>
                      {t('annualDemandLabel')}
                    </label>
                    <input
                      id="eoq-d"
                      type="number"
                      min={0}
                      step="1"
                      value={annualDemand}
                      onChange={(e) => setAnnualDemand(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="eoq-s" style={labelStyle}>
                      {t('orderingCostLabel')} ({currency})
                    </label>
                    <input
                      id="eoq-s"
                      type="number"
                      min={0}
                      step="any"
                      value={orderingCost}
                      onChange={(e) => setOrderingCost(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="eoq-h" style={labelStyle}>
                      {t('holdingCostLabel')} ({currency})
                    </label>
                    <input
                      id="eoq-h"
                      type="number"
                      min={0}
                      step="any"
                      value={holdingCost}
                      onChange={(e) => setHoldingCost(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="eoq-lt" style={labelStyle}>
                      {t('avgLeadLabel')}
                    </label>
                    <input
                      id="eoq-lt"
                      type="number"
                      min={0}
                      step="1"
                      value={eoqLeadTime}
                      onChange={(e) => setEoqLeadTime(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="eoq-ss" style={labelStyle}>
                      {t('kpiSafety')}
                    </label>
                    <input
                      id="eoq-ss"
                      type="number"
                      min={0}
                      step="1"
                      value={eoqSafety}
                      onChange={(e) => setEoqSafety(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                </div>
                <div style={{ marginTop: '12px', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  {t('eoqFormulaNote')}
                </div>
              </section>

              <section style={cardStyle}>
                <h2
                  style={{
                    margin: '0 0 10px 0',
                    fontSize: '1.02rem',
                    fontWeight: 700,
                    color: 'var(--text-main)',
                  }}
                >
                  {t('eoqChartHeading')}
                </h2>
                {eoq.valid && (
                  <div style={{ overflowX: 'auto' }}>
                    <svg
                      role="img"
                      aria-label={t('eoqChartAria')}
                      viewBox={`0 0 ${cw} ${ch}`}
                      style={{ width: '100%', minWidth: '420px', height: 'auto', display: 'block' }}
                    >
                      {[0, 0.5, 1].map((f) => {
                        const y = pT + plH - f * plH;
                        return (
                          <g key={f}>
                            <line
                              x1={pL}
                              y1={y}
                              x2={cw - pR}
                              y2={y}
                              stroke="currentColor"
                              strokeOpacity="0.14"
                              strokeDasharray="3 3"
                            />
                            <text
                              x={pL - 6}
                              y={y + 4}
                              textAnchor="end"
                              fill="currentColor"
                              fillOpacity="0.6"
                              fontSize="10"
                            >
                              {Math.round(maxC * f).toLocaleString(locale)}
                            </text>
                          </g>
                        );
                      })}
                      <path d={ordPath} fill="none" stroke="#f59e0b" strokeWidth="2" />
                      <path d={holdPath} fill="none" stroke="#10b981" strokeWidth="2" />
                      <path d={totalPath} fill="none" stroke="#2563eb" strokeWidth="2.8" />
                      <line
                        x1={toX(eoq.eoqExact)}
                        y1={pT}
                        x2={toX(eoq.eoqExact)}
                        y2={pT + plH}
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeDasharray="4 3"
                      />
                      <circle
                        cx={toX(eoq.eoqExact)}
                        cy={toY(eoq.totalAnnualCost)}
                        r="4"
                        fill="#2563eb"
                      />
                      <text
                        x={toX(eoq.eoqExact)}
                        y={ch - 12}
                        textAnchor="middle"
                        fill="currentColor"
                        fontSize="10"
                        fontWeight="700"
                      >
                        {`EOQ: ${eoq.eoqRounded}`}
                      </text>
                    </svg>
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        {/* TAB 3: MULTI-SKU REORDER SHEET */}
        {activeTab === 'sku' && (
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
                  {t('skuHeading')}
                </h2>
                <p style={{ margin: '3px 0 0 0', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  {t('skuSubtitle')}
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
                      style={{ padding: '7px 5px', color: 'var(--text-muted)', minWidth: '115px' }}
                    >
                      {t('colSku')}
                    </th>
                    <th style={{ padding: '7px 5px', color: 'var(--text-muted)', width: '82px' }}>
                      {t('currentStockLabel')}
                    </th>
                    <th style={{ padding: '7px 5px', color: 'var(--text-muted)', width: '82px' }}>
                      {t('avgDailyLabel')}
                    </th>
                    <th style={{ padding: '7px 5px', color: 'var(--text-muted)', width: '74px' }}>
                      {t('avgLeadLabel')}
                    </th>
                    <th style={{ padding: '7px 5px', color: 'var(--text-muted)', width: '80px' }}>
                      {t('kpiSafety')}
                    </th>
                    <th style={{ padding: '7px 5px', color: 'var(--text-muted)', width: '84px' }}>
                      {t('reorderQtyLabel')}
                    </th>
                    <th
                      style={{ padding: '7px 5px', color: 'var(--text-muted)', textAlign: 'right' }}
                    >
                      {t('kpiRop')}
                    </th>
                    <th
                      style={{ padding: '7px 5px', color: 'var(--text-muted)', textAlign: 'right' }}
                    >
                      {t('colDaysLeft')}
                    </th>
                    <th
                      style={{
                        padding: '7px 5px',
                        color: 'var(--text-muted)',
                        textAlign: 'center',
                      }}
                    >
                      {t('colStatus')}
                    </th>
                    <th
                      style={{ padding: '7px 5px', color: 'var(--text-muted)', textAlign: 'right' }}
                    >
                      {t('suggestedOrderLabel')}
                    </th>
                    <th style={{ padding: '7px 5px', width: '30px' }} />
                  </tr>
                </thead>
                <tbody>
                  {skus.map((s, idx) => {
                    const ev = skuResults[idx];
                    const badgeBg =
                      ev.status === 'critical'
                        ? 'rgba(220,38,38,0.14)'
                        : ev.status === 'reorder'
                          ? 'rgba(217,119,6,0.14)'
                          : 'rgba(16,185,129,0.14)';
                    const badgeColor =
                      ev.status === 'critical'
                        ? '#dc2626'
                        : ev.status === 'reorder'
                          ? '#d97706'
                          : '#059669';
                    const badgeText =
                      ev.status === 'critical'
                        ? t('badgeCritical')
                        : ev.status === 'reorder'
                          ? t('badgeReorder')
                          : t('badgeOk');
                    return (
                      <tr key={s.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                        <td style={{ padding: '6px 5px' }}>
                          <input
                            type="text"
                            aria-label={`${t('colSku')} ${idx + 1}`}
                            value={s.sku}
                            onChange={(e) => updateSku(s.id, { sku: e.target.value })}
                            style={inputStyle}
                          />
                        </td>
                        <td style={{ padding: '6px 5px' }}>
                          <input
                            type="number"
                            min={0}
                            step="1"
                            aria-label={`${t('currentStockLabel')} ${idx + 1}`}
                            value={s.onHand}
                            onChange={(e) => updateSku(s.id, { onHand: e.target.value })}
                            style={inputStyle}
                          />
                        </td>
                        <td style={{ padding: '6px 5px' }}>
                          <input
                            type="number"
                            min={0}
                            step="any"
                            aria-label={`${t('avgDailyLabel')} ${idx + 1}`}
                            value={s.dailySales}
                            onChange={(e) => updateSku(s.id, { dailySales: e.target.value })}
                            style={inputStyle}
                          />
                        </td>
                        <td style={{ padding: '6px 5px' }}>
                          <input
                            type="number"
                            min={0}
                            step="1"
                            aria-label={`${t('avgLeadLabel')} ${idx + 1}`}
                            value={s.leadTime}
                            onChange={(e) => updateSku(s.id, { leadTime: e.target.value })}
                            style={inputStyle}
                          />
                        </td>
                        <td style={{ padding: '6px 5px' }}>
                          <input
                            type="number"
                            min={0}
                            step="1"
                            aria-label={`${t('kpiSafety')} ${idx + 1}`}
                            value={s.safetyStock}
                            onChange={(e) => updateSku(s.id, { safetyStock: e.target.value })}
                            style={inputStyle}
                          />
                        </td>
                        <td style={{ padding: '6px 5px' }}>
                          <input
                            type="number"
                            min={0}
                            step="1"
                            aria-label={`${t('reorderQtyLabel')} ${idx + 1}`}
                            value={s.reorderQty}
                            onChange={(e) => updateSku(s.id, { reorderQty: e.target.value })}
                            style={inputStyle}
                          />
                        </td>
                        <td style={{ padding: '6px 5px', textAlign: 'right', fontWeight: 700 }}>
                          {ev.rop}
                        </td>
                        <td style={{ padding: '6px 5px', textAlign: 'right' }}>
                          {ev.daysLeft !== null ? ev.daysLeft.toFixed(1) : '—'}
                        </td>
                        <td style={{ padding: '6px 5px', textAlign: 'center' }}>
                          <span
                            style={{
                              padding: '3px 8px',
                              borderRadius: '999px',
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              backgroundColor: badgeBg,
                              color: badgeColor,
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {badgeText}
                          </span>
                        </td>
                        <td style={{ padding: '6px 5px', textAlign: 'right', fontWeight: 700 }}>
                          {ev.suggestedQty}
                        </td>
                        <td style={{ padding: '6px 5px' }}>
                          {skus.length > 1 && (
                            <button
                              type="button"
                              aria-label={`${t('removeSkuAria')} ${idx + 1}`}
                              onClick={() => removeSku(s.id)}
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
        <div className="inv-no-print" style={{ ...cardStyle, marginTop: '24px' }}>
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
                { href: '/tools/ecommerce-profit-calculator', label: t('linkEcomCalc') },
                { href: '/tools/cash-flow-forecast-calculator', label: t('linkCashFlowCalc') },
                { href: '/tools/break-even-point-calculator', label: t('linkBreakEvenCalc') },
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
        <div className="inv-no-print">
          <NextStepTools currentSlug="inventory-reorder-point-calculator" />
          <ToolSeoContent
            toolSlug="inventory-reorder-point-calculator"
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
