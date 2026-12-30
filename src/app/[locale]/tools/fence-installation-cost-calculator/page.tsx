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
  FENCE_MATERIALS,
  calculateFenceEstimate,
  buildMaterialComparison,
  convertLengthUnit,
  convertRateUnit,
  formatMoney,
  buildFenceCsv,
  type FenceMaterialId,
  type LengthUnit,
  type InstallMode,
  type FenceInput,
} from './fenceEngine';
import {
  Hammer,
  Table2,
  Package,
  ShieldCheck,
  Copy,
  Check,
  Download,
  Printer,
  RotateCcw,
  ArrowRight,
  Info,
} from 'lucide-react';

type ActiveTab = 'estimator' | 'compare' | 'materials';
const TAB_IDS: ActiveTab[] = ['estimator', 'compare', 'materials'];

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
  return Number.isFinite(n) && n >= 0 ? n : fallback;
};

export default function FenceInstallationCostCalculatorPage() {
  const t = useTranslations('ToolUI.fenceCost');
  const locale = useLocale();

  const [activeTab, setActiveTab] = useState<ActiveTab>('estimator');
  const [currency, setCurrency] = useState(() => getDefaultCurrencyForLocale(locale));
  const prevLocaleRef = useRef(locale);
  useEffect(() => {
    if (prevLocaleRef.current !== locale) {
      prevLocaleRef.current = locale;
      setCurrency(getDefaultCurrencyForLocale(locale));
    }
  }, [locale]);

  const [materialId, setMaterialId] = useState<FenceMaterialId>('wood');
  const [unit, setUnit] = useState<LengthUnit>('ft');
  const [length, setLength] = useState('160');
  const [heightFt, setHeightFt] = useState('6');
  const [installMode, setInstallMode] = useState<InstallMode>('pro');
  const [matRate, setMatRate] = useState('20');
  const [laborRate, setLaborRate] = useState('12');
  const [walkGates, setWalkGates] = useState('1');
  const [doubleGates, setDoubleGates] = useState('0');
  const [walkGateCost, setWalkGateCost] = useState('260');
  const [doubleGateCost, setDoubleGateCost] = useState('560');
  const [wastePct, setWastePct] = useState('10');
  const [slopePct, setSlopePct] = useState('0');
  const [includeRemoval, setIncludeRemoval] = useState(false);
  const [removalRate, setRemovalRate] = useState('5');
  const [permitFee, setPermitFee] = useState('0');
  const [taxPct, setTaxPct] = useState('7');
  const [copied, setCopied] = useState(false);

  const selectMaterial = (id: FenceMaterialId) => {
    const preset = FENCE_MATERIALS.find((m) => m.id === id) ?? FENCE_MATERIALS[0];
    setMaterialId(id);
    const factor = unit === 'm' ? 3.28084 : 1;
    setMatRate((preset.materialPerFt * factor).toFixed(2).replace(/\.00$/, ''));
    setLaborRate((preset.laborPerFt * factor).toFixed(2).replace(/\.00$/, ''));
    setWalkGateCost(String(preset.walkGateCost));
    setDoubleGateCost(String(preset.doubleGateCost));
    setRemovalRate((preset.removalPerFt * factor).toFixed(2).replace(/\.00$/, ''));
  };

  const switchUnit = (nextUnit: LengthUnit) => {
    if (nextUnit === unit) return;
    setLength(convertLengthUnit(parseNum(length), unit, nextUnit).toFixed(1));
    setMatRate(convertRateUnit(parseNum(matRate), unit, nextUnit).toFixed(2));
    setLaborRate(convertRateUnit(parseNum(laborRate), unit, nextUnit).toFixed(2));
    setRemovalRate(convertRateUnit(parseNum(removalRate), unit, nextUnit).toFixed(2));
    setUnit(nextUnit);
  };

  const handleReset = () => {
    setMaterialId('wood');
    setUnit('ft');
    setLength('160');
    setHeightFt('6');
    setInstallMode('pro');
    setMatRate('20');
    setLaborRate('12');
    setWalkGates('1');
    setDoubleGates('0');
    setWalkGateCost('260');
    setDoubleGateCost('560');
    setWastePct('10');
    setSlopePct('0');
    setIncludeRemoval(false);
    setRemovalRate('5');
    setPermitFee('0');
    setTaxPct('7');
    setCurrency(getDefaultCurrencyForLocale(locale));
  };

  const engineInput: FenceInput = useMemo(
    () => ({
      materialId,
      length: parseNum(length),
      unit,
      heightFt,
      installMode,
      materialCostPerUnit: parseNum(matRate),
      laborCostPerUnit: parseNum(laborRate),
      walkGates: parseNum(walkGates),
      doubleGates: parseNum(doubleGates),
      walkGateCost: parseNum(walkGateCost),
      doubleGateCost: parseNum(doubleGateCost),
      wastePct: parseNum(wastePct),
      slopePct: parseNum(slopePct),
      includeRemoval,
      removalCostPerUnit: parseNum(removalRate),
      permitFee: parseNum(permitFee),
      taxPct: parseNum(taxPct),
    }),
    [
      materialId,
      length,
      unit,
      heightFt,
      installMode,
      matRate,
      laborRate,
      walkGates,
      doubleGates,
      walkGateCost,
      doubleGateCost,
      wastePct,
      slopePct,
      includeRemoval,
      removalRate,
      permitFee,
      taxPct,
    ]
  );

  const est = useMemo(() => calculateFenceEstimate(engineInput), [engineInput]);
  const comparison = useMemo(() => buildMaterialComparison(engineInput), [engineInput]);

  const fmt = (val: number) => formatMoney(val, currency, locale);
  const unitShort = unit === 'ft' ? t('unitFt') : t('unitM');

  const matNameKey: Record<FenceMaterialId, string> = {
    wood: 'matWood',
    vinyl: 'matVinyl',
    chainLink: 'matChainLink',
    wroughtIron: 'matWroughtIron',
    aluminum: 'matAluminum',
  };

  const handleCopy = async () => {
    const lines = [
      `${t('title')} (${t(matNameKey[materialId])}, ${length} ${unitShort})`,
      `${t('totalEstLabel')}: ${fmt(est.totalCost)}`,
      `${t('costPerUnitLabel')}: ${fmt(est.costPerUnit)} / ${unitShort}`,
      `${t('postsLabel')}: ${est.postsNeeded} | ${t('sectionsLabel')}: ${est.sectionsNeeded} | ${t('concreteLabel')}: ${est.concreteBagsNeeded}`,
      `${t('diyTotalLabel')}: ${fmt(est.diyEstimatedTotal)}`,
      `${t('proTotalLabel')}: ${fmt(est.proEstimatedTotal)}`,
    ];
    const ok = await safeCopy(lines.join('\n'));
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleDownloadCsv = () => {
    const csv = buildFenceCsv(engineInput, est, comparison, currency);
    triggerCsv(csv, `fence-cost-estimate-${currency.toLowerCase()}.csv`);
  };

  const baseUrl = siteConfig.url.replace(/\/$/, '');
  const localePrefix = locale === 'en' ? '' : `/${locale}`;
  const pageUrl = `${baseUrl}${localePrefix}/tools/fence-installation-cost-calculator`;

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
          applicationCategory: 'UtilitiesApplication',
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
              name: t('breadcrumbUtility'),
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
    estimator: { label: t('tabEstimator'), icon: <Hammer size={15} /> },
    compare: { label: t('tabCompare'), icon: <Table2 size={15} /> },
    materials: { label: t('tabMaterials'), icon: <Package size={15} /> },
  };

  return (
    <GlobalContainer>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <style>{`
        @media print {
          .fc-no-print { display: none !important; }
          .fc-print-card { border: 1px solid #cbd5e1 !important; break-inside: avoid; }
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

        {/* Honest estimate note */}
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
          <span>{t('estimateDisclaimer')}</span>
        </div>

        {/* Controls Bar */}
        <div
          className="fc-no-print"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            marginBottom: '14px',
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
            <div
              style={{
                display: 'inline-flex',
                borderRadius: '9px',
                border: '1px solid var(--border-color)',
                overflow: 'hidden',
              }}
            >
              {(['ft', 'm'] as LengthUnit[]).map((u) => (
                <button
                  key={u}
                  onClick={() => switchUnit(u)}
                  style={{
                    padding: '7px 11px',
                    border: 'none',
                    backgroundColor: unit === u ? '#2563eb' : 'var(--bg-card)',
                    color: unit === u ? '#fff' : 'var(--text-main)',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {u === 'ft' ? t('unitFt') : t('unitM')}
                </button>
              ))}
            </div>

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

        {/* Material Selector Chips */}
        <div
          className="fc-no-print"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '8px',
            marginBottom: '16px',
          }}
        >
          <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)' }}>
            {t('materialLabel')}:
          </span>
          {FENCE_MATERIALS.map((mat) => {
            const active = materialId === mat.id;
            return (
              <button
                key={mat.id}
                onClick={() => selectMaterial(mat.id)}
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
                {t(matNameKey[mat.id])}
              </button>
            );
          })}
        </div>

        {/* TAB 1: ESTIMATOR */}
        {activeTab === 'estimator' && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
              gap: '16px',
              alignItems: 'start',
            }}
          >
            {/* Left Inputs */}
            <section className="fc-print-card" style={cardStyle}>
              <h2 style={{ fontSize: '1rem', fontWeight: 700, margin: '0 0 12px' }}>
                {t('inputsHeading')}
              </h2>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '10px',
                  marginBottom: '12px',
                }}
              >
                <div>
                  <label style={labelStyle} htmlFor="fc-len">
                    {t('lengthLabel')} ({unitShort})
                  </label>
                  <input
                    id="fc-len"
                    type="number"
                    min="0"
                    step="1"
                    value={length}
                    onChange={(e) => setLength(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle} htmlFor="fc-height">
                    {t('heightLabel')}
                  </label>
                  <select
                    id="fc-height"
                    value={heightFt}
                    onChange={(e) => setHeightFt(e.target.value)}
                    style={inputStyle}
                  >
                    <option value="4">4 ft (1.2 m)</option>
                    <option value="5">5 ft (1.5 m)</option>
                    <option value="6">6 ft (1.8 m)</option>
                    <option value="8">8 ft (2.4 m)</option>
                  </select>
                </div>
                <div>
                  <label style={labelStyle} htmlFor="fc-mode">
                    {t('installModeLabel')}
                  </label>
                  <select
                    id="fc-mode"
                    value={installMode}
                    onChange={(e) => setInstallMode(e.target.value as InstallMode)}
                    style={inputStyle}
                  >
                    <option value="pro">{t('modePro')}</option>
                    <option value="diy">{t('modeDiy')}</option>
                  </select>
                </div>
                <div>
                  <label style={labelStyle} htmlFor="fc-waste">
                    {t('wastePctLabel')}
                  </label>
                  <input
                    id="fc-waste"
                    type="number"
                    min="0"
                    max="30"
                    step="1"
                    value={wastePct}
                    onChange={(e) => setWastePct(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle} htmlFor="fc-mat-rate">
                    {t('matRateLabel')} / {unitShort}
                  </label>
                  <input
                    id="fc-mat-rate"
                    type="number"
                    min="0"
                    step="0.5"
                    value={matRate}
                    onChange={(e) => setMatRate(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle} htmlFor="fc-lab-rate">
                    {t('laborRateLabel')} / {unitShort}
                  </label>
                  <input
                    id="fc-lab-rate"
                    type="number"
                    min="0"
                    step="0.5"
                    value={laborRate}
                    onChange={(e) => setLaborRate(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle} htmlFor="fc-wg">
                    {t('walkGatesLabel')}
                  </label>
                  <input
                    id="fc-wg"
                    type="number"
                    min="0"
                    step="1"
                    value={walkGates}
                    onChange={(e) => setWalkGates(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle} htmlFor="fc-wgc">
                    {t('walkGateCostLabel')}
                  </label>
                  <input
                    id="fc-wgc"
                    type="number"
                    min="0"
                    step="10"
                    value={walkGateCost}
                    onChange={(e) => setWalkGateCost(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle} htmlFor="fc-dg">
                    {t('doubleGatesLabel')}
                  </label>
                  <input
                    id="fc-dg"
                    type="number"
                    min="0"
                    step="1"
                    value={doubleGates}
                    onChange={(e) => setDoubleGates(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle} htmlFor="fc-dgc">
                    {t('doubleGateCostLabel')}
                  </label>
                  <input
                    id="fc-dgc"
                    type="number"
                    min="0"
                    step="10"
                    value={doubleGateCost}
                    onChange={(e) => setDoubleGateCost(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle} htmlFor="fc-slope">
                    {t('slopePctLabel')}
                  </label>
                  <input
                    id="fc-slope"
                    type="number"
                    min="0"
                    max="60"
                    step="5"
                    value={slopePct}
                    onChange={(e) => setSlopePct(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle} htmlFor="fc-permit">
                    {t('permitFeeLabel')}
                  </label>
                  <input
                    id="fc-permit"
                    type="number"
                    min="0"
                    step="25"
                    value={permitFee}
                    onChange={(e) => setPermitFee(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle} htmlFor="fc-tax">
                    {t('taxPctLabel')}
                  </label>
                  <input
                    id="fc-tax"
                    type="number"
                    min="0"
                    max="30"
                    step="0.25"
                    value={taxPct}
                    onChange={(e) => setTaxPct(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle} htmlFor="fc-rem-rate">
                    {t('removalRateLabel')} / {unitShort}
                  </label>
                  <input
                    id="fc-rem-rate"
                    type="number"
                    min="0"
                    step="0.5"
                    value={removalRate}
                    disabled={!includeRemoval}
                    onChange={(e) => setRemovalRate(e.target.value)}
                    style={{ ...inputStyle, opacity: includeRemoval ? 1 : 0.5 }}
                  />
                </div>
              </div>
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: '0.82rem',
                  color: 'var(--text-main)',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={includeRemoval}
                  onChange={(e) => setIncludeRemoval(e.target.checked)}
                />
                <span>{t('includeRemovalLabel')}</span>
              </label>
            </section>

            {/* Right Results */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div
                className="fc-print-card"
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                  gap: '10px',
                }}
              >
                <div style={{ ...cardStyle, padding: '14px' }}>
                  <div style={labelStyle}>{t('totalEstLabel')}</div>
                  <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#059669' }}>
                    {fmt(est.totalCost)}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    {fmt(est.costPerUnit)} / {unitShort}
                  </div>
                </div>
                <div style={{ ...cardStyle, padding: '14px' }}>
                  <div style={labelStyle}>{t('diyTotalLabel')}</div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#2563eb' }}>
                    {fmt(est.diyEstimatedTotal)}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: '#059669' }}>
                    {t('saveLabel')}: {fmt(est.diySavings)}
                  </div>
                </div>
                <div style={{ ...cardStyle, padding: '14px' }}>
                  <div style={labelStyle}>{t('proTotalLabel')}</div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-main)' }}>
                    {fmt(est.proEstimatedTotal)}
                  </div>
                </div>
              </div>

              <section className="fc-print-card" style={{ ...cardStyle, overflowX: 'auto' }}>
                <h2 style={{ fontSize: '0.96rem', fontWeight: 700, margin: '0 0 10px' }}>
                  {t('breakdownHeading')}
                </h2>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
                  <tbody>
                    {[
                      { label: t('materialsCostLabel'), val: est.materialCost },
                      { label: t('gatesCostLabel'), val: est.gatesCost },
                      { label: t('laborCostLabel'), val: est.laborCost },
                      ...(est.removalCost > 0
                        ? [{ label: t('removalCostLabel'), val: est.removalCost }]
                        : []),
                      ...(est.permitFee > 0
                        ? [{ label: t('permitFeeLabel'), val: est.permitFee }]
                        : []),
                      { label: t('salesTaxLabel'), val: est.taxAmount },
                    ].map((row) => (
                      <tr key={row.label} style={{ borderBottom: '1px solid var(--border-color)' }}>
                        <td style={{ padding: '7px 6px' }}>{row.label}</td>
                        <td style={{ padding: '7px 6px', textAlign: 'right', fontWeight: 600 }}>
                          {fmt(row.val)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td style={{ padding: '9px 6px', fontWeight: 800, color: '#059669' }}>
                        {t('totalEstLabel')}
                      </td>
                      <td
                        style={{
                          padding: '9px 6px',
                          textAlign: 'right',
                          fontWeight: 800,
                          color: '#059669',
                        }}
                      >
                        {fmt(est.totalCost)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </section>
            </div>
          </div>
        )}

        {/* TAB 2: COMPARE MATERIALS */}
        {activeTab === 'compare' && (
          <section className="fc-print-card" style={{ ...cardStyle, overflowX: 'auto' }}>
            <h2 style={{ fontSize: '1rem', fontWeight: 700, margin: '0 0 6px' }}>
              {t('compareHeading')}
            </h2>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: '0 0 12px' }}>
              {t('compareSubtitle', { length: `${length} ${unitShort}`, height: `${heightFt} ft` })}
            </p>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
              <thead>
                <tr
                  style={{
                    borderBottom: '1px solid var(--border-color)',
                    color: 'var(--text-muted)',
                  }}
                >
                  <th style={{ textAlign: 'left', padding: '8px 6px' }}>{t('materialLabel')}</th>
                  <th style={{ textAlign: 'right', padding: '8px 6px' }}>{t('diyTotalLabel')}</th>
                  <th style={{ textAlign: 'right', padding: '8px 6px' }}>{t('proTotalLabel')}</th>
                  <th style={{ textAlign: 'right', padding: '8px 6px' }}>
                    {t('costPerUnitLabel')}
                  </th>
                  <th style={{ textAlign: 'right', padding: '8px 6px' }}>{t('colAction')}</th>
                </tr>
              </thead>
              <tbody>
                {comparison.map((row) => (
                  <tr key={row.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                    <td style={{ padding: '8px 6px', fontWeight: 700 }}>{t(matNameKey[row.id])}</td>
                    <td style={{ padding: '8px 6px', textAlign: 'right', color: '#2563eb' }}>
                      {fmt(row.totalDiy)}
                    </td>
                    <td style={{ padding: '8px 6px', textAlign: 'right', fontWeight: 700 }}>
                      {fmt(row.totalPro)}
                    </td>
                    <td style={{ padding: '8px 6px', textAlign: 'right' }}>
                      {fmt(row.costPerUnitPro)} / {unitShort}
                    </td>
                    <td style={{ padding: '8px 6px', textAlign: 'right' }}>
                      <button
                        onClick={() => {
                          selectMaterial(row.id);
                          setActiveTab('estimator');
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
                        {t('useMatBtn')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {/* TAB 3: MATERIAL TAKEOFF */}
        {activeTab === 'materials' && (
          <section className="fc-print-card" style={cardStyle}>
            <h2 style={{ fontSize: '1rem', fontWeight: 700, margin: '0 0 12px' }}>
              {t('takeoffHeading')}
            </h2>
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
                <div style={labelStyle}>{t('postsLabel')}</div>
                <strong style={{ fontSize: '1.4rem', color: '#2563eb' }}>{est.postsNeeded}</strong>
              </div>
              <div
                style={{
                  padding: '14px',
                  borderRadius: '12px',
                  backgroundColor: 'var(--bg-page)',
                  border: '1px solid var(--border-color)',
                }}
              >
                <div style={labelStyle}>{t('sectionsLabel')}</div>
                <strong style={{ fontSize: '1.4rem' }}>{est.sectionsNeeded}</strong>
              </div>
              <div
                style={{
                  padding: '14px',
                  borderRadius: '12px',
                  backgroundColor: 'var(--bg-page)',
                  border: '1px solid var(--border-color)',
                }}
              >
                <div style={labelStyle}>{t('concreteLabel')}</div>
                <strong style={{ fontSize: '1.4rem', color: '#059669' }}>
                  {est.concreteBagsNeeded}
                </strong>
              </div>
              <div
                style={{
                  padding: '14px',
                  borderRadius: '12px',
                  backgroundColor: 'var(--bg-page)',
                  border: '1px solid var(--border-color)',
                }}
              >
                <div style={labelStyle}>{t('effectiveLenLabel')}</div>
                <strong style={{ fontSize: '1.4rem' }}>
                  {est.effectiveLengthUnit.toFixed(1)} {unitShort}
                </strong>
              </div>
            </div>
          </section>
        )}

        {/* Cross-links */}
        <div className="fc-no-print" style={{ ...cardStyle, marginTop: '24px' }}>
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
                { href: '/tools/monthly-budget-planner', label: t('linkBudget') },
                { href: '/tools/us-state-sales-tax-calculator', label: t('linkSalesTax') },
                { href: '/tools/quotation-estimate-generator', label: t('linkQuotation') },
                { href: '/tools/discount-calculator', label: t('linkDiscount') },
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
        <div className="fc-no-print">
          <ToolSeoContent
            toolSlug="fence-installation-cost-calculator"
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
