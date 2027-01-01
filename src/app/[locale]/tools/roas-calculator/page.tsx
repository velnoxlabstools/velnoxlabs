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
  AD_PRESETS,
  calculateDirectRoas,
  calculateFunnel,
  evaluateCampaigns,
  formatMoney,
  buildRoasCsv,
  type AdChannelPresetId,
  type CampaignRowInput,
} from './roasEngine';
import {
  Target,
  Filter,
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
} from 'lucide-react';

type ActiveTab = 'direct' | 'funnel' | 'compare';
const TAB_IDS: ActiveTab[] = ['direct', 'funnel', 'compare'];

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

export default function RoasCalculatorPage() {
  const t = useTranslations('ToolUI.roasCalc');
  const locale = useLocale();

  const idRef = useRef(300);
  const nextId = useCallback((prefix: string) => {
    idRef.current += 1;
    return `${prefix}-${idRef.current}`;
  }, []);

  const [activeTab, setActiveTab] = useState<ActiveTab>('direct');
  const [currency, setCurrency] = useState(() => getDefaultCurrencyForLocale(locale));
  const prevLocaleRef = useRef(locale);
  useEffect(() => {
    if (prevLocaleRef.current !== locale) {
      prevLocaleRef.current = locale;
      setCurrency(getDefaultCurrencyForLocale(locale));
    }
  }, [locale]);

  // Direct ROAS & POAS state
  const [activePreset, setActivePreset] = useState<AdChannelPresetId | 'custom'>('meta');
  const [adSpend, setAdSpend] = useState(AD_PRESETS[0].adSpend);
  const [revenue, setRevenue] = useState(AD_PRESETS[0].revenue);
  const [totalStoreRevenue, setTotalStoreRevenue] = useState(AD_PRESETS[0].totalStoreRevenue);
  const [marginPct, setMarginPct] = useState(AD_PRESETS[0].marginPct);
  const [orders, setOrders] = useState(AD_PRESETS[0].orders);

  // Funnel simulator state
  const [fBudget, setFBudget] = useState('2500');
  const [fCpm, setFCpm] = useState('12');
  const [fCtr, setFCtr] = useState('1.8');
  const [fCvr, setFCvr] = useState('2.6');
  const [fAov, setFAov] = useState('68');
  const [fMargin, setFMargin] = useState('50');

  // Campaign comparison state
  const [campaigns, setCampaigns] = useState<CampaignRowInput[]>(() => [
    {
      id: 'c-1',
      name: t('sampleCamp1'),
      spend: '2500',
      revenue: '8500',
      orders: '140',
      marginPct: '50',
    },
    {
      id: 'c-2',
      name: t('sampleCamp2'),
      spend: '3000',
      revenue: '12600',
      orders: '180',
      marginPct: '45',
    },
    {
      id: 'c-3',
      name: t('sampleCamp3'),
      spend: '1800',
      revenue: '5400',
      orders: '120',
      marginPct: '52',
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

  const direct = useMemo(
    () => calculateDirectRoas({ adSpend, revenue, totalStoreRevenue, marginPct, orders }),
    [adSpend, revenue, totalStoreRevenue, marginPct, orders]
  );

  const funnel = useMemo(
    () =>
      calculateFunnel({
        budget: fBudget,
        cpm: fCpm,
        ctrPct: fCtr,
        cvrPct: fCvr,
        aov: fAov,
        marginPct: fMargin,
      }),
    [fBudget, fCpm, fCtr, fCvr, fAov, fMargin]
  );

  const compared = useMemo(() => evaluateCampaigns(campaigns), [campaigns]);

  const applyPreset = useCallback((id: AdChannelPresetId) => {
    const p = AD_PRESETS.find((x) => x.id === id);
    if (!p) return;
    setActivePreset(id);
    setAdSpend(p.adSpend);
    setRevenue(p.revenue);
    setTotalStoreRevenue(p.totalStoreRevenue);
    setMarginPct(p.marginPct);
    setOrders(p.orders);
  }, []);

  const handleReset = useCallback(() => {
    applyPreset('meta');
    setFBudget('2500');
    setFCpm('12');
    setFCtr('1.8');
    setFCvr('2.6');
    setFAov('68');
    setFMargin('50');
  }, [applyPreset]);

  const handleCopySummary = useCallback(async () => {
    const lines =
      activeTab === 'direct'
        ? [
            t('title'),
            `${t('adSpendLabel')}: ${fmt(direct.adSpend)}`,
            `${t('revenueLabel')}: ${fmt(direct.revenue)}`,
            `${t('kpiRoas')}: ${direct.roas !== null ? `${direct.roas.toFixed(2)}x (${direct.roasPct?.toFixed(0)}%)` : '—'}`,
            `${t('kpiPoas')}: ${direct.poas !== null ? `${direct.poas.toFixed(2)}x` : '—'}`,
            `${t('kpiNetProfit')}: ${fmt(direct.netProfit)}`,
            `${t('kpiBeRoas')}: ${direct.breakEvenRoas !== null ? `${direct.breakEvenRoas.toFixed(2)}x` : '—'}`,
            `${t('merLabel')}: ${direct.mer !== null ? `${direct.mer.toFixed(2)}x` : '—'}`,
          ]
        : activeTab === 'funnel'
          ? [
              t('tabFunnel'),
              `${t('impressionsLabel')}: ${Math.round(funnel.impressions).toLocaleString(locale)}`,
              `${t('clicksLabel')}: ${Math.round(funnel.clicks).toLocaleString(locale)}`,
              `${t('ordersLabel')}: ${funnel.orders.toFixed(1)}`,
              `${t('revenueLabel')}: ${fmt(funnel.revenue)}`,
              `${t('kpiRoas')}: ${funnel.roas !== null ? `${funnel.roas.toFixed(2)}x` : '—'}`,
              `${t('kpiNetProfit')}: ${fmt(funnel.netProfit)}`,
            ]
          : [
              t('tabCompare'),
              `${t('adSpendLabel')}: ${fmt(compared.totalSpend)}`,
              `${t('revenueLabel')}: ${fmt(compared.totalRevenue)}`,
              `${t('blendedRoasLabel')}: ${compared.blendedRoas !== null ? `${compared.blendedRoas.toFixed(2)}x` : '—'}`,
              `${t('kpiNetProfit')}: ${fmt(compared.totalNetProfit)}`,
            ];
    if (await safeCopy(lines.join('\n'))) flashCopied('summary');
  }, [activeTab, direct, funnel, compared, fmt, locale, t, flashCopied]);

  const handleExportCsv = useCallback(() => {
    if (activeTab === 'compare') {
      const headers = [
        t('colCampaign'),
        t('adSpendLabel'),
        t('revenueLabel'),
        t('ordersLabel'),
        t('marginLabel'),
        t('kpiRoas'),
        t('kpiPoas'),
        t('cpaLabel'),
        t('kpiNetProfit'),
      ];
      const rows: Array<Array<string | number>> = compared.rows.map((r) => [
        r.name,
        Number(r.spend.toFixed(2)),
        Number(r.revenue.toFixed(2)),
        r.orders,
        `${r.marginPct}%`,
        r.roas !== null ? Number(r.roas.toFixed(2)) : 'N/A',
        r.poas !== null ? Number(r.poas.toFixed(2)) : 'N/A',
        r.cpa !== null ? Number(r.cpa.toFixed(2)) : 'N/A',
        Number(r.netProfit.toFixed(2)),
      ]);
      rows.push([
        t('totalsRowLabel'),
        Number(compared.totalSpend.toFixed(2)),
        Number(compared.totalRevenue.toFixed(2)),
        compared.totalOrders,
        '',
        compared.blendedRoas !== null ? Number(compared.blendedRoas.toFixed(2)) : 'N/A',
        compared.blendedPoas !== null ? Number(compared.blendedPoas.toFixed(2)) : 'N/A',
        compared.blendedCpa !== null ? Number(compared.blendedCpa.toFixed(2)) : 'N/A',
        Number(compared.totalNetProfit.toFixed(2)),
      ]);
      triggerCsv(buildRoasCsv(headers, rows), 'campaign-roas-comparison.csv');
      return;
    }

    const rows: Array<Array<string | number>> =
      activeTab === 'funnel'
        ? [
            [t('budgetLabel'), Number(funnel.budget.toFixed(2))],
            [t('impressionsLabel'), Math.round(funnel.impressions)],
            [t('clicksLabel'), Math.round(funnel.clicks)],
            [t('cpcLabel'), funnel.cpc !== null ? Number(funnel.cpc.toFixed(2)) : 'N/A'],
            [t('ordersLabel'), Number(funnel.orders.toFixed(2))],
            [t('cpaLabel'), funnel.cpa !== null ? Number(funnel.cpa.toFixed(2)) : 'N/A'],
            [t('revenueLabel'), Number(funnel.revenue.toFixed(2))],
            [t('kpiRoas'), funnel.roas !== null ? Number(funnel.roas.toFixed(2)) : 'N/A'],
            [t('kpiPoas'), funnel.poas !== null ? Number(funnel.poas.toFixed(2)) : 'N/A'],
            [t('kpiNetProfit'), Number(funnel.netProfit.toFixed(2))],
          ]
        : [
            [t('adSpendLabel'), Number(direct.adSpend.toFixed(2))],
            [t('revenueLabel'), Number(direct.revenue.toFixed(2))],
            [t('totalStoreRevLabel'), Number(direct.totalStoreRevenue.toFixed(2))],
            [t('kpiRoas'), direct.roas !== null ? Number(direct.roas.toFixed(2)) : 'N/A'],
            [t('merLabel'), direct.mer !== null ? Number(direct.mer.toFixed(2)) : 'N/A'],
            [t('acosLabel'), direct.acosPct !== null ? `${direct.acosPct.toFixed(2)}%` : 'N/A'],
            [t('kpiPoas'), direct.poas !== null ? Number(direct.poas.toFixed(2)) : 'N/A'],
            [
              t('kpiBeRoas'),
              direct.breakEvenRoas !== null ? Number(direct.breakEvenRoas.toFixed(2)) : 'N/A',
            ],
            [t('grossProfitLabel'), Number(direct.grossProfit.toFixed(2))],
            [t('kpiNetProfit'), Number(direct.netProfit.toFixed(2))],
            [t('cpaLabel'), direct.cpa !== null ? Number(direct.cpa.toFixed(2)) : 'N/A'],
            [t('aovLabel'), direct.aov !== null ? Number(direct.aov.toFixed(2)) : 'N/A'],
          ];
    triggerCsv(
      buildRoasCsv([t('csvMetricCol'), `${t('csvValueCol')} (${currency})`], rows),
      'roas-calculator-report.csv'
    );
  }, [activeTab, direct, funnel, compared, currency, t]);

  const handleTabKeyDown = useCallback((e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const nextIdx =
      e.key === 'ArrowRight'
        ? (idx + 1) % TAB_IDS.length
        : (idx - 1 + TAB_IDS.length) % TAB_IDS.length;
    const nextTab = TAB_IDS[nextIdx];
    setActiveTab(nextTab);
    document.getElementById(`ro-tab-${nextTab}`)?.focus();
  }, []);

  const updateCampaign = useCallback((id: string, patch: Partial<CampaignRowInput>) => {
    setCampaigns((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  }, []);

  const addCampaign = useCallback(() => {
    const id = nextId('c');
    setCampaigns((prev) => [
      ...prev,
      {
        id,
        name: `${t('campaignWord')} ${prev.length + 1}`,
        spend: '1000',
        revenue: '3500',
        orders: '50',
        marginPct: '45',
      },
    ]);
  }, [nextId, t]);

  const removeCampaign = useCallback((id: string) => {
    setCampaigns((prev) => (prev.length <= 1 ? prev : prev.filter((c) => c.id !== id)));
  }, []);

  // ROAS gauge bar scale
  const gaugeMax = Math.max(direct.roas ?? 0, (direct.breakEvenRoas ?? 2) * 2, 4);
  const roasPosPct = Math.min(100, ((direct.roas ?? 0) / gaugeMax) * 100);
  const bePosPct =
    direct.breakEvenRoas !== null ? Math.min(100, (direct.breakEvenRoas / gaugeMax) * 100) : 0;

  const presetLabels: Record<AdChannelPresetId, string> = {
    meta: t('presetMeta'),
    google: t('presetGoogle'),
    tiktok: t('presetTiktok'),
    dropship: t('presetDropship'),
  };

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
          item: `${baseOrigin}${localePrefix}/tools/roas-calculator`,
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
          header, nav, footer, .ro-no-print { display: none !important; }
          body { background: #ffffff !important; }
        }
      `}</style>

      <div style={{ paddingTop: 'var(--space-8)', paddingBottom: 'var(--space-16)' }}>
        {/* HERO */}
        <header
          className="ro-no-print"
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
          className="ro-no-print"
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
          className="ro-no-print"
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
              htmlFor="ro-cur"
              style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-main)' }}
            >
              {t('currencyLabel')}:
            </label>
            <select
              id="ro-cur"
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
          className="ro-no-print"
          role="tablist"
          aria-label={t('tabsAria')}
          style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '16px' }}
        >
          {(
            [
              { id: 'direct', icon: Target, label: t('tabDirect') },
              { id: 'funnel', icon: Filter, label: t('tabFunnel') },
              { id: 'compare', icon: Layers, label: t('tabCompare') },
            ] as const
          ).map((tab, idx) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`ro-tab-${tab.id}`}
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

        {/* TAB 1: DIRECT ROAS & POAS */}
        {activeTab === 'direct' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Presets */}
            <section className="ro-no-print" style={{ ...cardStyle, padding: '13px 16px' }}>
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                }}
              >
                <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-main)' }}>
                  {t('presetHeading')}
                </span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {AD_PRESETS.map((p) => {
                    const active = activePreset === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => applyPreset(p.id)}
                        style={{
                          padding: '5px 11px',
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
                  label: t('kpiRoas'),
                  value: direct.roas !== null ? `${direct.roas.toFixed(2)}x` : '—',
                  sub:
                    direct.roasPct !== null
                      ? `${direct.roasPct.toFixed(0)}% | ${t('acosLabel')}: ${direct.acosPct?.toFixed(1) ?? '—'}%`
                      : '—',
                  color: direct.status === 'loss' ? '#dc2626' : '#2563eb',
                },
                {
                  label: t('kpiPoas'),
                  value: direct.poas !== null ? `${direct.poas.toFixed(2)}x` : '—',
                  sub:
                    direct.breakEvenRoas !== null
                      ? `${t('kpiBeRoas')}: ${direct.breakEvenRoas.toFixed(2)}x`
                      : '—',
                  color: (direct.poas ?? 0) >= 1 ? '#059669' : '#dc2626',
                },
                {
                  label: t('kpiNetProfit'),
                  value: fmt(direct.netProfit),
                  sub: `${t('grossProfitLabel')}: ${fmt(direct.grossProfit)}`,
                  color: direct.netProfit >= 0 ? '#059669' : '#dc2626',
                },
                {
                  label: t('merLabel'),
                  value: direct.mer !== null ? `${direct.mer.toFixed(2)}x` : '—',
                  sub: `${t('cpaLabel')}: ${direct.cpa !== null ? fmt(direct.cpa) : '—'} | ${t('aovLabel')}: ${direct.aov !== null ? fmt(direct.aov) : '—'}`,
                  color: '#7c3aed',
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
                    style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '3px' }}
                  >
                    {kpi.sub}
                  </div>
                </div>
              ))}
            </div>

            {/* Inputs + ROAS Gauge */}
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
                  {t('inputsHeading')}
                </h2>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label htmlFor="ro-spend" style={labelStyle}>
                      {t('adSpendLabel')} ({currency})
                    </label>
                    <input
                      id="ro-spend"
                      type="number"
                      min={0}
                      step="any"
                      value={adSpend}
                      onChange={(e) => {
                        setActivePreset('custom');
                        setAdSpend(e.target.value);
                      }}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="ro-rev" style={labelStyle}>
                      {t('revenueLabel')} ({currency})
                    </label>
                    <input
                      id="ro-rev"
                      type="number"
                      min={0}
                      step="any"
                      value={revenue}
                      onChange={(e) => {
                        setActivePreset('custom');
                        setRevenue(e.target.value);
                      }}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="ro-margin" style={labelStyle}>
                      {t('marginLabel')}
                    </label>
                    <input
                      id="ro-margin"
                      type="number"
                      min={0}
                      max={100}
                      step="1"
                      value={marginPct}
                      onChange={(e) => {
                        setActivePreset('custom');
                        setMarginPct(e.target.value);
                      }}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="ro-orders" style={labelStyle}>
                      {t('ordersLabel')}
                    </label>
                    <input
                      id="ro-orders"
                      type="number"
                      min={0}
                      step="1"
                      value={orders}
                      onChange={(e) => {
                        setActivePreset('custom');
                        setOrders(e.target.value);
                      }}
                      style={inputStyle}
                    />
                  </div>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <label htmlFor="ro-store-rev" style={labelStyle}>
                      {t('totalStoreRevLabel')} ({currency})
                    </label>
                    <input
                      id="ro-store-rev"
                      type="number"
                      min={0}
                      step="any"
                      value={totalStoreRevenue}
                      onChange={(e) => {
                        setActivePreset('custom');
                        setTotalStoreRevenue(e.target.value);
                      }}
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
                <div
                  style={{
                    display: 'inline-block',
                    padding: '4px 10px',
                    borderRadius: '999px',
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    marginBottom: '14px',
                    backgroundColor:
                      direct.status === 'profit'
                        ? 'rgba(16, 185, 129, 0.14)'
                        : direct.status === 'loss'
                          ? 'rgba(220, 38, 38, 0.14)'
                          : 'rgba(107, 114, 128, 0.14)',
                    color:
                      direct.status === 'profit'
                        ? '#059669'
                        : direct.status === 'loss'
                          ? '#dc2626'
                          : 'var(--text-muted)',
                  }}
                >
                  {direct.status === 'profit'
                    ? t('statusProfit')
                    : direct.status === 'loss'
                      ? t('statusLoss')
                      : t('statusBreakeven')}
                </div>

                {/* Pure SVG Gauge Bar */}
                <svg
                  role="img"
                  aria-label={t('gaugeAria')}
                  viewBox="0 0 500 58"
                  style={{ width: '100%', height: '58px', display: 'block' }}
                >
                  <rect
                    x="0"
                    y="18"
                    width="500"
                    height="18"
                    rx="9"
                    fill="currentColor"
                    fillOpacity="0.1"
                  />
                  {direct.breakEvenRoas !== null && (
                    <rect
                      x="0"
                      y="18"
                      width={bePosPct * 5}
                      height="18"
                      rx="9"
                      fill="#ef4444"
                      fillOpacity="0.22"
                    />
                  )}
                  <rect
                    x="0"
                    y="18"
                    width={roasPosPct * 5}
                    height="18"
                    rx="9"
                    fill={direct.status === 'loss' ? '#dc2626' : '#10b981'}
                  />
                  {direct.breakEvenRoas !== null && (
                    <>
                      <line
                        x1={bePosPct * 5}
                        y1="8"
                        x2={bePosPct * 5}
                        y2="44"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeDasharray="3 2"
                      />
                      <text
                        x={Math.min(445, Math.max(55, bePosPct * 5))}
                        y="55"
                        textAnchor="middle"
                        fill="currentColor"
                        fillOpacity="0.7"
                        fontSize="11"
                      >
                        {`BE: ${direct.breakEvenRoas.toFixed(2)}x`}
                      </text>
                    </>
                  )}
                  <text
                    x={Math.min(470, Math.max(30, roasPosPct * 5))}
                    y="12"
                    textAnchor="middle"
                    fill="currentColor"
                    fontSize="11"
                    fontWeight="700"
                  >
                    {direct.roas !== null ? `${direct.roas.toFixed(2)}x` : '0x'}
                  </text>
                </svg>

                <div
                  style={{
                    marginTop: '14px',
                    fontSize: '0.84rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-muted)' }}>{t('maxSpendLabel')}</span>
                    <strong>{fmt(direct.maxAdSpend)}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-muted)' }}>{t('roiLabel')}</span>
                    <strong style={{ color: (direct.roiPct ?? 0) >= 0 ? '#059669' : '#dc2626' }}>
                      {direct.roiPct !== null ? `${direct.roiPct.toFixed(1)}%` : '—'}
                    </strong>
                  </div>
                </div>
                <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: '10px' }}>
                  {t('goodRoasNote')}
                </div>
              </section>
            </div>
          </div>
        )}

        {/* TAB 2: FUNNEL SIMULATOR */}
        {activeTab === 'funnel' && (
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
                {t('funnelInputsHeading')}
              </h2>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label htmlFor="fn-bud" style={labelStyle}>
                    {t('budgetLabel')} ({currency})
                  </label>
                  <input
                    id="fn-bud"
                    type="number"
                    min={0}
                    step="any"
                    value={fBudget}
                    onChange={(e) => setFBudget(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label htmlFor="fn-cpm" style={labelStyle}>
                    CPM ({currency})
                  </label>
                  <input
                    id="fn-cpm"
                    type="number"
                    min={0}
                    step="any"
                    value={fCpm}
                    onChange={(e) => setFCpm(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label htmlFor="fn-ctr" style={labelStyle}>
                    CTR (%)
                  </label>
                  <input
                    id="fn-ctr"
                    type="number"
                    min={0}
                    max={100}
                    step="0.1"
                    value={fCtr}
                    onChange={(e) => setFCtr(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label htmlFor="fn-cvr" style={labelStyle}>
                    CVR (%)
                  </label>
                  <input
                    id="fn-cvr"
                    type="number"
                    min={0}
                    max={100}
                    step="0.1"
                    value={fCvr}
                    onChange={(e) => setFCvr(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label htmlFor="fn-aov" style={labelStyle}>
                    {t('aovLabel')} ({currency})
                  </label>
                  <input
                    id="fn-aov"
                    type="number"
                    min={0}
                    step="any"
                    value={fAov}
                    onChange={(e) => setFAov(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label htmlFor="fn-mar" style={labelStyle}>
                    {t('marginLabel')}
                  </label>
                  <input
                    id="fn-mar"
                    type="number"
                    min={0}
                    max={100}
                    step="1"
                    value={fMargin}
                    onChange={(e) => setFMargin(e.target.value)}
                    style={inputStyle}
                  />
                </div>
              </div>
              {funnel.roasIfCvrUp !== null && (
                <div
                  style={{
                    marginTop: '14px',
                    padding: '10px 12px',
                    borderRadius: '10px',
                    backgroundColor: 'rgba(37, 99, 235, 0.08)',
                    border: '1px solid rgba(37, 99, 235, 0.25)',
                    fontSize: '0.82rem',
                    color: 'var(--text-main)',
                  }}
                >
                  <strong>{t('whatIfCvrLabel')}:</strong>{' '}
                  <span style={{ color: '#2563eb', fontWeight: 800 }}>
                    {funnel.roasIfCvrUp.toFixed(2)}x ROAS
                  </span>
                </div>
              )}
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
                {t('funnelOutputHeading')}
              </h2>
              <svg
                role="img"
                aria-label={t('funnelAria')}
                viewBox="0 0 420 156"
                style={{ width: '100%', height: '156px', display: 'block', marginBottom: '12px' }}
              >
                {[
                  {
                    label: `${t('impressionsLabel')}: ${Math.round(funnel.impressions).toLocaleString(locale)}`,
                    w: 400,
                    color: '#2563eb',
                  },
                  {
                    label: `${t('clicksLabel')}: ${Math.round(funnel.clicks).toLocaleString(locale)} (${funnel.cpc !== null ? fmt(funnel.cpc) : '—'} CPC)`,
                    w: 300,
                    color: '#0891b2',
                  },
                  {
                    label: `${t('ordersLabel')}: ${funnel.orders.toFixed(1)} (${funnel.cpa !== null ? fmt(funnel.cpa) : '—'} CPA)`,
                    w: 205,
                    color: '#7c3aed',
                  },
                  {
                    label: `${t('revenueLabel')}: ${fmt(funnel.revenue)}`,
                    w: 150,
                    color: '#10b981',
                  },
                ].map((bar, i) => (
                  <g key={bar.label} transform={`translate(0, ${i * 38})`}>
                    <rect
                      x={(420 - bar.w) / 2}
                      y="2"
                      width={bar.w}
                      height="30"
                      rx="8"
                      fill={bar.color}
                      fillOpacity="0.88"
                    />
                    <text
                      x="210"
                      y="21"
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize="11.5"
                      fontWeight="700"
                    >
                      {bar.label}
                    </text>
                  </g>
                ))}
              </svg>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr 1fr',
                  gap: '8px',
                  textAlign: 'center',
                  fontSize: '0.82rem',
                }}
              >
                <div
                  style={{ padding: '8px', borderRadius: '9px', backgroundColor: 'var(--bg-page)' }}
                >
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>
                    {t('kpiRoas')}
                  </div>
                  <strong style={{ color: '#2563eb', fontSize: '1.05rem' }}>
                    {funnel.roas !== null ? `${funnel.roas.toFixed(2)}x` : '—'}
                  </strong>
                </div>
                <div
                  style={{ padding: '8px', borderRadius: '9px', backgroundColor: 'var(--bg-page)' }}
                >
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>
                    {t('kpiPoas')}
                  </div>
                  <strong
                    style={{
                      color: (funnel.poas ?? 0) >= 1 ? '#059669' : '#dc2626',
                      fontSize: '1.05rem',
                    }}
                  >
                    {funnel.poas !== null ? `${funnel.poas.toFixed(2)}x` : '—'}
                  </strong>
                </div>
                <div
                  style={{ padding: '8px', borderRadius: '9px', backgroundColor: 'var(--bg-page)' }}
                >
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>
                    {t('kpiNetProfit')}
                  </div>
                  <strong
                    style={{
                      color: funnel.netProfit >= 0 ? '#059669' : '#dc2626',
                      fontSize: '1.05rem',
                    }}
                  >
                    {fmt(funnel.netProfit)}
                  </strong>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* TAB 3: MULTI-CAMPAIGN COMPARE */}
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
                onClick={addCampaign}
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
                {t('addCampaignBtn')}
              </button>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left' }}>
                    <th
                      style={{ padding: '7px 5px', color: 'var(--text-muted)', minWidth: '160px' }}
                    >
                      {t('colCampaign')}
                    </th>
                    <th style={{ padding: '7px 5px', color: 'var(--text-muted)', width: '96px' }}>
                      {t('adSpendLabel')}
                    </th>
                    <th style={{ padding: '7px 5px', color: 'var(--text-muted)', width: '104px' }}>
                      {t('revenueLabel')}
                    </th>
                    <th style={{ padding: '7px 5px', color: 'var(--text-muted)', width: '80px' }}>
                      {t('ordersLabel')}
                    </th>
                    <th style={{ padding: '7px 5px', color: 'var(--text-muted)', width: '80px' }}>
                      {t('marginLabel')}
                    </th>
                    <th
                      style={{ padding: '7px 5px', color: 'var(--text-muted)', textAlign: 'right' }}
                    >
                      {t('kpiRoas')}
                    </th>
                    <th
                      style={{ padding: '7px 5px', color: 'var(--text-muted)', textAlign: 'right' }}
                    >
                      {t('kpiPoas')}
                    </th>
                    <th
                      style={{ padding: '7px 5px', color: 'var(--text-muted)', textAlign: 'right' }}
                    >
                      {t('cpaLabel')}
                    </th>
                    <th
                      style={{ padding: '7px 5px', color: 'var(--text-muted)', textAlign: 'right' }}
                    >
                      {t('kpiNetProfit')}
                    </th>
                    <th style={{ padding: '7px 5px', width: '32px' }} />
                  </tr>
                </thead>
                <tbody>
                  {campaigns.map((c, idx) => {
                    const ev = compared.rows[idx];
                    return (
                      <tr key={c.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                        <td style={{ padding: '6px 5px' }}>
                          <input
                            type="text"
                            aria-label={`${t('colCampaign')} ${idx + 1}`}
                            value={c.name}
                            onChange={(e) => updateCampaign(c.id, { name: e.target.value })}
                            style={inputStyle}
                          />
                        </td>
                        <td style={{ padding: '6px 5px' }}>
                          <input
                            type="number"
                            min={0}
                            step="any"
                            aria-label={`${t('adSpendLabel')} ${idx + 1}`}
                            value={c.spend}
                            onChange={(e) => updateCampaign(c.id, { spend: e.target.value })}
                            style={inputStyle}
                          />
                        </td>
                        <td style={{ padding: '6px 5px' }}>
                          <input
                            type="number"
                            min={0}
                            step="any"
                            aria-label={`${t('revenueLabel')} ${idx + 1}`}
                            value={c.revenue}
                            onChange={(e) => updateCampaign(c.id, { revenue: e.target.value })}
                            style={inputStyle}
                          />
                        </td>
                        <td style={{ padding: '6px 5px' }}>
                          <input
                            type="number"
                            min={0}
                            step="1"
                            aria-label={`${t('ordersLabel')} ${idx + 1}`}
                            value={c.orders}
                            onChange={(e) => updateCampaign(c.id, { orders: e.target.value })}
                            style={inputStyle}
                          />
                        </td>
                        <td style={{ padding: '6px 5px' }}>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step="1"
                            aria-label={`${t('marginLabel')} ${idx + 1}`}
                            value={c.marginPct}
                            onChange={(e) => updateCampaign(c.id, { marginPct: e.target.value })}
                            style={inputStyle}
                          />
                        </td>
                        <td
                          style={{
                            padding: '6px 5px',
                            textAlign: 'right',
                            fontWeight: 700,
                            whiteSpace: 'nowrap',
                            color: '#2563eb',
                          }}
                        >
                          {ev.roas !== null ? `${ev.roas.toFixed(2)}x` : '—'}
                        </td>
                        <td
                          style={{
                            padding: '6px 5px',
                            textAlign: 'right',
                            fontWeight: 700,
                            whiteSpace: 'nowrap',
                            color: (ev.poas ?? 0) >= 1 ? '#059669' : '#dc2626',
                          }}
                        >
                          {ev.poas !== null ? `${ev.poas.toFixed(2)}x` : '—'}
                        </td>
                        <td
                          style={{ padding: '6px 5px', textAlign: 'right', whiteSpace: 'nowrap' }}
                        >
                          {ev.cpa !== null ? fmt(ev.cpa) : '—'}
                        </td>
                        <td
                          style={{
                            padding: '6px 5px',
                            textAlign: 'right',
                            fontWeight: 700,
                            whiteSpace: 'nowrap',
                            color: ev.netProfit >= 0 ? '#059669' : '#dc2626',
                          }}
                        >
                          {fmt(ev.netProfit)}
                        </td>
                        <td style={{ padding: '6px 5px' }}>
                          {campaigns.length > 1 && (
                            <button
                              type="button"
                              aria-label={`${t('removeCampaignAria')} ${idx + 1}`}
                              onClick={() => removeCampaign(c.id)}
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
                <tfoot>
                  <tr style={{ borderTop: '2px solid var(--border-color)', fontWeight: 800 }}>
                    <td style={{ padding: '9px 5px' }}>{t('blendedRoasLabel')}</td>
                    <td style={{ padding: '9px 5px' }}>{fmt(compared.totalSpend)}</td>
                    <td style={{ padding: '9px 5px' }}>{fmt(compared.totalRevenue)}</td>
                    <td style={{ padding: '9px 5px' }}>{compared.totalOrders}</td>
                    <td />
                    <td style={{ padding: '9px 5px', textAlign: 'right', color: '#2563eb' }}>
                      {compared.blendedRoas !== null ? `${compared.blendedRoas.toFixed(2)}x` : '—'}
                    </td>
                    <td
                      style={{
                        padding: '9px 5px',
                        textAlign: 'right',
                        color: (compared.blendedPoas ?? 0) >= 1 ? '#059669' : '#dc2626',
                      }}
                    >
                      {compared.blendedPoas !== null ? `${compared.blendedPoas.toFixed(2)}x` : '—'}
                    </td>
                    <td style={{ padding: '9px 5px', textAlign: 'right' }}>
                      {compared.blendedCpa !== null ? fmt(compared.blendedCpa) : '—'}
                    </td>
                    <td
                      style={{
                        padding: '9px 5px',
                        textAlign: 'right',
                        color: compared.totalNetProfit >= 0 ? '#059669' : '#dc2626',
                      }}
                    >
                      {fmt(compared.totalNetProfit)}
                    </td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>
        )}

        {/* Cross-links */}
        <div className="ro-no-print" style={{ ...cardStyle, marginTop: '24px' }}>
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
                { href: '/tools/ecommerce-profit-calculator', label: t('linkEcomCalc') },
                { href: '/tools/profit-margin-markup-calculator', label: t('linkMarginCalc') },
                { href: '/tools/break-even-point-calculator', label: t('linkBreakEvenCalc') },
                { href: '/tools/cash-flow-forecast-calculator', label: t('linkCashFlowCalc') },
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
        <div className="ro-no-print">
          <NextStepTools currentSlug="roas-calculator" />
          <ToolSeoContent
            toolSlug="roas-calculator"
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
