'use client';

import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import { siteConfig } from '@/config';
import {
  CURRENCIES,
  getDefaultCurrencyForLocale,
  US_STATE_SALES_TAX_2026,
  NO_STATE_TAX_CODES,
  calculateForwardSalesTax,
  calculateReverseSalesTax,
  calculateRateFromAmounts,
  formatMoney,
  buildStatesTableCsv,
} from './salesTaxEngine';
import {
  Calculator,
  RotateCcw,
  Percent,
  Table2,
  ShieldCheck,
  Copy,
  Check,
  Download,
  Printer,
  ArrowRight,
  Info,
  Search,
} from 'lucide-react';

type ActiveTab = 'forward' | 'reverse' | 'findRate' | 'states';
type SortKey = 'name' | 'stateRate' | 'avgLocalRate' | 'combinedAvg';

const TAB_IDS: ActiveTab[] = ['forward', 'reverse', 'findRate', 'states'];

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

const parseNum = (s: string, fallback = 0) => {
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : fallback;
};

export default function UsStateSalesTaxCalculatorPage() {
  const t = useTranslations('ToolUI.usSalesTax');
  const locale = useLocale();

  const [activeTab, setActiveTab] = useState<ActiveTab>('forward');
  const [currency, setCurrency] = useState(() =>
    locale === 'en' ? 'USD' : getDefaultCurrencyForLocale(locale)
  );
  const prevLocaleRef = useRef(locale);
  useEffect(() => {
    if (prevLocaleRef.current !== locale) {
      prevLocaleRef.current = locale;
      setCurrency(locale === 'en' ? 'USD' : getDefaultCurrencyForLocale(locale));
    }
  }, [locale]);

  // Selected state (default CA = 7.25% + 1.74% avg local)
  const [stateCode, setStateCode] = useState('CA');
  const [stateRate, setStateRate] = useState('7.25');
  const [localRate, setLocalRate] = useState('1.74');

  // Amounts
  const [forwardAmount, setForwardAmount] = useState('100');
  const [reverseTotal, setReverseTotal] = useState('108.99');
  const [knownPreTax, setKnownPreTax] = useState('100');
  const [knownTotal, setKnownTotal] = useState('108.25');

  // State table controls
  const [searchQuery, setSearchQuery] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('name');
  const [sortAsc, setSortAsc] = useState(true);

  const [copied, setCopied] = useState(false);

  const handleStateChange = (code: string) => {
    setStateCode(code);
    if (code === 'CUSTOM') return;
    const found = US_STATE_SALES_TAX_2026.find((s) => s.code === code);
    if (found) {
      setStateRate(String(found.stateRate));
      setLocalRate(String(found.avgLocalRate));
    }
  };

  const handleReset = () => {
    setStateCode('CA');
    setStateRate('7.25');
    setLocalRate('1.74');
    setForwardAmount('100');
    setReverseTotal('108.99');
    setKnownPreTax('100');
    setKnownTotal('108.25');
    setSearchQuery('');
    setSortKey('name');
    setSortAsc(true);
    setCurrency(locale === 'en' ? 'USD' : getDefaultCurrencyForLocale(locale));
  };

  const fwd = useMemo(
    () =>
      calculateForwardSalesTax(parseNum(forwardAmount), parseNum(stateRate), parseNum(localRate)),
    [forwardAmount, stateRate, localRate]
  );

  const rev = useMemo(
    () =>
      calculateReverseSalesTax(parseNum(reverseTotal), parseNum(stateRate), parseNum(localRate)),
    [reverseTotal, stateRate, localRate]
  );

  const foundRate = useMemo(
    () => calculateRateFromAmounts(parseNum(knownPreTax), parseNum(knownTotal)),
    [knownPreTax, knownTotal]
  );

  const filteredStates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = q
      ? US_STATE_SALES_TAX_2026.filter(
          (s) => s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q)
        )
      : [...US_STATE_SALES_TAX_2026];
    list.sort((a, b) => {
      const cmp = sortKey === 'name' ? a.name.localeCompare(b.name) : a[sortKey] - b[sortKey];
      return sortAsc ? cmp : -cmp;
    });
    return list;
  }, [searchQuery, sortKey, sortAsc]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((p) => !p);
    else {
      setSortKey(key);
      setSortAsc(key === 'name');
    }
  };

  const fmt = (val: number) => formatMoney(val, currency, locale);
  const fmtPct = (val: number) => `${(Number.isFinite(val) ? val : 0).toFixed(2)}%`;

  const selectedState = US_STATE_SALES_TAX_2026.find((s) => s.code === stateCode);

  const handleCopy = async () => {
    let text = '';
    if (activeTab === 'forward') {
      text = [
        `${t('title')} (${selectedState ? selectedState.name : t('customRateLabel')})`,
        `${t('preTaxLabel')}: ${fmt(fwd.preTax)}`,
        `${t('combinedRateLabel')}: ${fmtPct(fwd.combinedRatePct)}`,
        `${t('totalTaxLabel')}: ${fmt(fwd.totalTax)}`,
        `${t('finalTotalLabel')}: ${fmt(fwd.finalTotal)}`,
      ].join('\n');
    } else if (activeTab === 'reverse') {
      text = [
        `${t('tabReverse')} (${selectedState ? selectedState.name : t('customRateLabel')})`,
        `${t('totalPaidLabel')}: ${fmt(rev.totalPaid)}`,
        `${t('combinedRateLabel')}: ${fmtPct(rev.combinedRatePct)}`,
        `${t('preTaxPriceLabel')}: ${fmt(rev.preTaxPrice)}`,
        `${t('taxExtractedLabel')}: ${fmt(rev.taxAmount)}`,
      ].join('\n');
    } else {
      text = [
        t('tabFindRate'),
        `${t('preTaxLabel')}: ${fmt(foundRate.preTax)}`,
        `${t('finalTotalLabel')}: ${fmt(foundRate.finalTotal)}`,
        `${t('taxAmountLabel')}: ${fmt(foundRate.taxAmount)}`,
        `${t('effectiveRateLabel')}: ${fmtPct(foundRate.taxRatePct)}`,
      ].join('\n');
    }
    const ok = await safeCopy(text);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleDownloadCsv = () => {
    const csv = buildStatesTableCsv(parseNum(forwardAmount, 100), currency);
    triggerCsv(csv, `us-state-sales-tax-2026-${currency.toLowerCase()}.csv`);
  };

  const baseUrl = siteConfig.url.replace(/\/$/, '');
  const localePrefix = locale === 'en' ? '' : `/${locale}`;
  const pageUrl = `${baseUrl}${localePrefix}/tools/us-state-sales-tax-calculator`;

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

  const tabMeta: Record<ActiveTab, { label: string; icon: React.ReactNode }> = {
    forward: { label: t('tabForward'), icon: <Calculator size={15} /> },
    reverse: { label: t('tabReverse'), icon: <RotateCcw size={15} /> },
    findRate: { label: t('tabFindRate'), icon: <Percent size={15} /> },
    states: { label: t('tabStates'), icon: <Table2 size={15} /> },
  };

  return (
    <GlobalContainer>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <style>{`
        @media print {
          .st-no-print { display: none !important; }
          .st-print-card { border: 1px solid #cbd5e1 !important; break-inside: avoid; }
        }
      `}</style>

      <div style={{ maxWidth: '1120px', margin: '0 auto', padding: '24px 12px 48px' }}>
        <header style={{ marginBottom: '20px' }}>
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

        {/* Honest ZIP / Local rate disclaimer */}
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: '8px',
            padding: '10px 12px',
            borderRadius: '10px',
            backgroundColor: 'rgba(37, 99, 235, 0.08)',
            border: '1px solid rgba(37, 99, 235, 0.25)',
            fontSize: '0.8rem',
            color: 'var(--text-main)',
            marginBottom: '16px',
            lineHeight: 1.45,
          }}
        >
          <Info size={16} color="#2563eb" style={{ flexShrink: 0, marginTop: '1px' }} />
          <span>{t('rateDisclaimer')}</span>
        </div>

        {/* Tabs + Actions */}
        <div
          className="st-no-print"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            marginBottom: '16px',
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
              onClick={handleReset}
              aria-label={t('resetBtn')}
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

        {/* Shared State & Rate Selector (for forward & reverse tabs) */}
        {(activeTab === 'forward' || activeTab === 'reverse') && (
          <section className="st-print-card" style={{ ...cardStyle, marginBottom: '16px' }}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                gap: '12px',
              }}
            >
              <div>
                <label style={labelStyle} htmlFor="st-select">
                  {t('stateSelectLabel')}
                </label>
                <select
                  id="st-select"
                  value={stateCode}
                  onChange={(e) => handleStateChange(e.target.value)}
                  style={inputStyle}
                >
                  <option value="CUSTOM">{t('customRateLabel')}</option>
                  {US_STATE_SALES_TAX_2026.map((s) => (
                    <option key={s.code} value={s.code}>
                      {s.name} ({s.combinedAvg.toFixed(2)}%)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label style={labelStyle} htmlFor="st-rate">
                  {t('stateRateLabel')}
                </label>
                <input
                  id="st-rate"
                  type="number"
                  min="0"
                  max="50"
                  step="0.025"
                  value={stateRate}
                  onChange={(e) => {
                    setStateRate(e.target.value);
                    setStateCode('CUSTOM');
                  }}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle} htmlFor="st-local">
                  {t('localRateLabel')}
                </label>
                <input
                  id="st-local"
                  type="number"
                  min="-5"
                  max="50"
                  step="0.01"
                  value={localRate}
                  onChange={(e) => {
                    setLocalRate(e.target.value);
                    setStateCode('CUSTOM');
                  }}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle} htmlFor="st-amount">
                  {activeTab === 'forward' ? t('preTaxLabel') : t('totalPaidLabel')}
                </label>
                <input
                  id="st-amount"
                  type="number"
                  min="0"
                  step="1"
                  value={activeTab === 'forward' ? forwardAmount : reverseTotal}
                  onChange={(e) =>
                    activeTab === 'forward'
                      ? setForwardAmount(e.target.value)
                      : setReverseTotal(e.target.value)
                  }
                  style={inputStyle}
                />
              </div>
            </div>
            {selectedState && NO_STATE_TAX_CODES.has(selectedState.code) && (
              <p
                style={{
                  fontSize: '0.78rem',
                  color: '#059669',
                  fontWeight: 600,
                  margin: '10px 0 0',
                }}
              >
                {t('noStateTaxNote', { state: selectedState.name })}
              </p>
            )}
          </section>
        )}

        {/* TAB 1: FORWARD SALES TAX */}
        {activeTab === 'forward' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div
              className="st-print-card"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                gap: '12px',
              }}
            >
              <div style={cardStyle}>
                <div style={labelStyle}>{t('finalTotalLabel')}</div>
                <div style={{ fontSize: '1.55rem', fontWeight: 800, color: '#059669' }}>
                  {fmt(fwd.finalTotal)}
                </div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                  {t('combinedRateLabel')}: {fmtPct(fwd.combinedRatePct)}
                </div>
              </div>
              <div style={cardStyle}>
                <div style={labelStyle}>{t('preTaxLabel')}</div>
                <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-main)' }}>
                  {fmt(fwd.preTax)}
                </div>
              </div>
              <div style={cardStyle}>
                <div style={labelStyle}>{t('totalTaxLabel')}</div>
                <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#dc2626' }}>
                  {fmt(fwd.totalTax)}
                </div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                  {t('stateTaxShort')}: {fmt(fwd.stateTax)} · {t('localTaxShort')}:{' '}
                  {fmt(fwd.localTax)}
                </div>
              </div>
            </div>

            <section className="st-print-card" style={cardStyle}>
              <h2 style={{ fontSize: '0.94rem', fontWeight: 700, margin: '0 0 8px' }}>
                {t('formulaHeading')}
              </h2>
              <code
                style={{
                  display: 'block',
                  padding: '10px 12px',
                  borderRadius: '10px',
                  backgroundColor: 'var(--bg-page)',
                  border: '1px solid var(--border-color)',
                  fontSize: '0.84rem',
                  color: 'var(--text-main)',
                  overflowX: 'auto',
                }}
              >
                {`${fmt(fwd.preTax)} × (1 + ${fwd.combinedRatePct.toFixed(3)}%) = ${fmt(fwd.finalTotal)}`}
              </code>
            </section>
          </div>
        )}

        {/* TAB 2: REVERSE SALES TAX */}
        {activeTab === 'reverse' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div
              className="st-print-card"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                gap: '12px',
              }}
            >
              <div style={cardStyle}>
                <div style={labelStyle}>{t('preTaxPriceLabel')}</div>
                <div style={{ fontSize: '1.55rem', fontWeight: 800, color: '#059669' }}>
                  {fmt(rev.preTaxPrice)}
                </div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                  {t('combinedRateLabel')}: {fmtPct(rev.combinedRatePct)}
                </div>
              </div>
              <div style={cardStyle}>
                <div style={labelStyle}>{t('taxExtractedLabel')}</div>
                <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#dc2626' }}>
                  {fmt(rev.taxAmount)}
                </div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                  {t('taxShareLabel')}: {fmtPct(rev.taxShareOfTotalPct)}
                </div>
              </div>
              <div style={cardStyle}>
                <div style={labelStyle}>{t('totalPaidLabel')}</div>
                <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-main)' }}>
                  {fmt(rev.totalPaid)}
                </div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                  {t('stateTaxShort')}: {fmt(rev.stateTaxPortion)} · {t('localTaxShort')}:{' '}
                  {fmt(rev.localTaxPortion)}
                </div>
              </div>
            </div>

            <section className="st-print-card" style={cardStyle}>
              <h2 style={{ fontSize: '0.94rem', fontWeight: 700, margin: '0 0 8px' }}>
                {t('reverseFormulaHeading')}
              </h2>
              <code
                style={{
                  display: 'block',
                  padding: '10px 12px',
                  borderRadius: '10px',
                  backgroundColor: 'var(--bg-page)',
                  border: '1px solid var(--border-color)',
                  fontSize: '0.84rem',
                  color: 'var(--text-main)',
                  overflowX: 'auto',
                }}
              >
                {`${fmt(rev.totalPaid)} ÷ (1 + ${rev.combinedRatePct.toFixed(3)}%) = ${fmt(rev.preTaxPrice)}`}
              </code>
            </section>
          </div>
        )}

        {/* TAB 3: FIND TAX RATE FROM TOTAL */}
        {activeTab === 'findRate' && (
          <section className="st-print-card" style={cardStyle}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                gap: '12px',
                marginBottom: '16px',
              }}
            >
              <div>
                <label style={labelStyle} htmlFor="fr-pre">
                  {t('preTaxLabel')}
                </label>
                <input
                  id="fr-pre"
                  type="number"
                  min="0"
                  step="0.01"
                  value={knownPreTax}
                  onChange={(e) => setKnownPreTax(e.target.value)}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle} htmlFor="fr-total">
                  {t('finalTotalLabel')}
                </label>
                <input
                  id="fr-total"
                  type="number"
                  min="0"
                  step="0.01"
                  value={knownTotal}
                  onChange={(e) => setKnownTotal(e.target.value)}
                  style={inputStyle}
                />
              </div>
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
                  padding: '14px',
                  borderRadius: '12px',
                  backgroundColor: 'var(--bg-page)',
                  border: '1px solid var(--border-color)',
                }}
              >
                <div style={labelStyle}>{t('effectiveRateLabel')}</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#2563eb' }}>
                  {fmtPct(foundRate.taxRatePct)}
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
                <div style={labelStyle}>{t('taxAmountLabel')}</div>
                <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#dc2626' }}>
                  {fmt(foundRate.taxAmount)}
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
                <div style={labelStyle}>{t('taxShareLabel')}</div>
                <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-main)' }}>
                  {fmtPct(foundRate.taxShareOfTotalPct)}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* TAB 4: ALL 50 STATES + DC TABLE */}
        {activeTab === 'states' && (
          <section className="st-print-card" style={{ ...cardStyle, overflowX: 'auto' }}>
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
                <h2 style={{ fontSize: '1rem', fontWeight: 700, margin: 0 }}>
                  {t('statesTableHeading')}
                </h2>
                <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: '2px 0 0' }}>
                  {t('statesTableSubtitle', { amount: fmt(parseNum(forwardAmount, 100)) })}
                </p>
              </div>
              <div style={{ position: 'relative', minWidth: '210px' }}>
                <Search
                  size={14}
                  style={{
                    position: 'absolute',
                    left: '10px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--text-muted)',
                  }}
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('searchStatePlaceholder')}
                  style={{ ...inputStyle, paddingLeft: '30px' }}
                />
              </div>
            </div>

            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
              <thead>
                <tr
                  style={{
                    borderBottom: '1px solid var(--border-color)',
                    color: 'var(--text-muted)',
                  }}
                >
                  {(
                    [
                      ['name', t('colState')],
                      ['stateRate', t('colStateRate')],
                      ['avgLocalRate', t('colLocalAvg')],
                      ['combinedAvg', t('colCombinedAvg')],
                    ] as [SortKey, string][]
                  ).map(([key, label]) => (
                    <th
                      key={key}
                      onClick={() => toggleSort(key)}
                      style={{
                        textAlign: key === 'name' ? 'left' : 'right',
                        padding: '8px 6px',
                        cursor: 'pointer',
                        userSelect: 'none',
                      }}
                    >
                      {label} {sortKey === key ? (sortAsc ? '↑' : '↓') : ''}
                    </th>
                  ))}
                  <th style={{ textAlign: 'right', padding: '8px 6px' }}>{t('colEstTax')}</th>
                  <th style={{ textAlign: 'right', padding: '8px 6px' }}>{t('colAction')}</th>
                </tr>
              </thead>
              <tbody>
                {filteredStates.map((s) => {
                  const sample = calculateForwardSalesTax(
                    parseNum(forwardAmount, 100),
                    s.stateRate,
                    s.avgLocalRate
                  );
                  return (
                    <tr key={s.code} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td
                        style={{ padding: '7px 6px', fontWeight: 600, color: 'var(--text-main)' }}
                      >
                        {s.name} ({s.code})
                      </td>
                      <td style={{ padding: '7px 6px', textAlign: 'right' }}>
                        {s.stateRate.toFixed(3).replace(/\.?0+$/, '')}%
                      </td>
                      <td style={{ padding: '7px 6px', textAlign: 'right' }}>
                        {s.avgLocalRate.toFixed(2)}%
                      </td>
                      <td
                        style={{
                          padding: '7px 6px',
                          textAlign: 'right',
                          fontWeight: 700,
                          color: s.combinedAvg === 0 ? '#059669' : 'var(--text-main)',
                        }}
                      >
                        {s.combinedAvg.toFixed(2)}%
                      </td>
                      <td style={{ padding: '7px 6px', textAlign: 'right', color: '#dc2626' }}>
                        {fmt(sample.totalTax)}
                      </td>
                      <td style={{ padding: '7px 6px', textAlign: 'right' }}>
                        <button
                          onClick={() => {
                            handleStateChange(s.code);
                            setActiveTab('forward');
                          }}
                          style={{
                            padding: '4px 9px',
                            borderRadius: '7px',
                            border: '1px solid var(--border-color)',
                            backgroundColor: 'var(--bg-page)',
                            color: '#2563eb',
                            fontSize: '0.76rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                        >
                          {t('useStateBtn')}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        )}

        {/* Cross-links */}
        <div className="st-no-print" style={{ ...cardStyle, marginTop: '24px' }}>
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
                { href: '/tools/discount-calculator', label: t('linkDiscount') },
                { href: '/tools/invoice-generator', label: t('linkInvoice') },
                { href: '/tools/percentage-calculator', label: t('linkPercentage') },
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
        <div className="st-no-print">
          <ToolSeoContent
            toolSlug="us-state-sales-tax-calculator"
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
