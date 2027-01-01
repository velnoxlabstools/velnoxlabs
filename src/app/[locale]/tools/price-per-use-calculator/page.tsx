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
  calcPricePerUse,
  getScaledPresets,
  type FreqUnit,
} from './pricePerUseEngine';
import { Sparkles, RotateCcw, Copy, Check, Printer, ShieldCheck, Scale, Tag } from 'lucide-react';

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
  padding: '8px 10px',
  borderRadius: '8px',
  border: '1px solid var(--border-color)',
  backgroundColor: 'var(--bg-page)',
  color: 'var(--text-main)',
  fontSize: '0.88rem',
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

interface FormState {
  price: string;
  maint: string;
  resale: string;
  years: string;
  uses: string;
  freq: FreqUnit;
  target: string;
}

export default function PricePerUsePage() {
  const t = useTranslations('ToolUI.pricePerUse');
  const locale = useLocale();

  const [compareMode, setCompareMode] = useState(false);
  const [currency, setCurrency] = useState(() => getDefaultCurrencyForLocale(locale));
  const initPresets = useMemo(
    () => getScaledPresets(getDefaultCurrencyForLocale(locale)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const [itemA, setItemA] = useState<FormState>({
    price: String(initPresets.quality.price),
    maint: String(initPresets.quality.maintenanceAnnual),
    resale: String(initPresets.quality.resaleValue),
    years: String(initPresets.quality.lifespanYears),
    uses: String(initPresets.quality.usesPerPeriod),
    freq: initPresets.quality.freqUnit,
    target: String(initPresets.quality.targetCostPerUse),
  });
  const [itemB, setItemB] = useState<FormState>({
    price: String(initPresets.budget.price),
    maint: String(initPresets.budget.maintenanceAnnual),
    resale: String(initPresets.budget.resaleValue),
    years: String(initPresets.budget.lifespanYears),
    uses: String(initPresets.budget.usesPerPeriod),
    freq: initPresets.budget.freqUnit,
    target: String(initPresets.budget.targetCostPerUse),
  });
  const [copied, setCopied] = useState(false);

  const prevLocaleRef = useRef(locale);
  useEffect(() => {
    if (prevLocaleRef.current !== locale) {
      prevLocaleRef.current = locale;
      const next = getDefaultCurrencyForLocale(locale);
      const p = getScaledPresets(next);
      setCurrency(next);
      setItemA({
        price: String(p.quality.price),
        maint: String(p.quality.maintenanceAnnual),
        resale: String(p.quality.resaleValue),
        years: String(p.quality.lifespanYears),
        uses: String(p.quality.usesPerPeriod),
        freq: p.quality.freqUnit,
        target: String(p.quality.targetCostPerUse),
      });
      setItemB({
        price: String(p.budget.price),
        maint: String(p.budget.maintenanceAnnual),
        resale: String(p.budget.resaleValue),
        years: String(p.budget.lifespanYears),
        uses: String(p.budget.usesPerPeriod),
        freq: p.budget.freqUnit,
        target: String(p.budget.targetCostPerUse),
      });
    }
  }, [locale]);

  const currencyMeta = getCurrencyMeta(currency);
  const fmt = useCallback((v: number) => formatMoney(v, currency, locale), [currency, locale]);

  const applyPreset = (key: 'laptop' | 'coffee' | 'quality') => {
    const p = getScaledPresets(currency)[key];
    setItemA({
      price: String(p.price),
      maint: String(p.maintenanceAnnual),
      resale: String(p.resaleValue),
      years: String(p.lifespanYears),
      uses: String(p.usesPerPeriod),
      freq: p.freqUnit,
      target: String(p.targetCostPerUse),
    });
  };

  const handleLoadExample = () => {
    const p = getScaledPresets(currency);
    setItemA({
      price: String(p.quality.price),
      maint: '0',
      resale: '0',
      years: String(p.quality.lifespanYears),
      uses: String(p.quality.usesPerPeriod),
      freq: 'week',
      target: String(p.quality.targetCostPerUse),
    });
    setItemB({
      price: String(p.budget.price),
      maint: '0',
      resale: '0',
      years: String(p.budget.lifespanYears),
      uses: String(p.budget.usesPerPeriod),
      freq: 'week',
      target: String(p.budget.targetCostPerUse),
    });
  };

  const handleReset = () => {
    const blank: FormState = {
      price: '',
      maint: '0',
      resale: '0',
      years: '',
      uses: '',
      freq: 'week',
      target: '',
    };
    setItemA(blank);
    setItemB(blank);
  };

  const resA = useMemo(
    () =>
      calcPricePerUse(
        {
          price: parseNum(itemA.price),
          maintenanceAnnual: parseNum(itemA.maint),
          resaleValue: parseNum(itemA.resale),
          lifespanYears: parseNum(itemA.years),
          usesPerPeriod: parseNum(itemA.uses),
          freqUnit: itemA.freq,
          targetCostPerUse: parseNum(itemA.target),
        },
        currency
      ),
    [itemA, currency]
  );

  const resB = useMemo(
    () =>
      calcPricePerUse(
        {
          price: parseNum(itemB.price),
          maintenanceAnnual: parseNum(itemB.maint),
          resaleValue: parseNum(itemB.resale),
          lifespanYears: parseNum(itemB.years),
          usesPerPeriod: parseNum(itemB.uses),
          freqUnit: itemB.freq,
          targetCostPerUse: parseNum(itemB.target),
        },
        currency
      ),
    [itemB, currency]
  );

  const verdictLabel = (v: typeof resA.verdict) =>
    v === 'ultra'
      ? t('verdictUltra')
      : v === 'great'
        ? t('verdictGreat')
        : v === 'moderate'
          ? t('verdictModerate')
          : t('verdictOccasional');

  const handleCopy = async () => {
    if (!resA.valid) return;
    const text = [
      t('title'),
      `${t('costPerUseLabel')}: ${fmt(resA.costPerUse)} (${verdictLabel(resA.verdict)})`,
      `${t('netTotalLabel')}: ${fmt(resA.netTotalCost)} | ${t('totalUsesLabel')}: ${Math.round(resA.totalUses)}`,
      `${t('costPerYearLabel')}: ${fmt(resA.costPerYear)} | ${t('costPerMonthLabel')}: ${fmt(resA.costPerMonth)}`,
    ].join('\n');
    const ok = await safeCopy(text);
    if (ok) {
      setCopied(true);
      if (typeof window !== 'undefined') window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const renderInputs = (
    state: FormState,
    setState: React.Dispatch<React.SetStateAction<FormState>>,
    prefix: string
  ) => (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
      <div>
        <label htmlFor={`${prefix}-price`} style={labelStyle}>
          {t('priceLabel')} ({currencyMeta.symbol})
        </label>
        <input
          id={`${prefix}-price`}
          type="number"
          min="0"
          step="any"
          value={state.price}
          onChange={(e) => setState((s) => ({ ...s, price: e.target.value }))}
          style={inputStyle}
        />
      </div>
      <div>
        <label htmlFor={`${prefix}-years`} style={labelStyle}>
          {t('lifespanYearsLabel')}
        </label>
        <input
          id={`${prefix}-years`}
          type="number"
          min="0"
          step="0.5"
          value={state.years}
          onChange={(e) => setState((s) => ({ ...s, years: e.target.value }))}
          style={inputStyle}
        />
      </div>
      <div>
        <label htmlFor={`${prefix}-uses`} style={labelStyle}>
          {t('usesLabel')}
        </label>
        <input
          id={`${prefix}-uses`}
          type="number"
          min="0"
          step="any"
          value={state.uses}
          onChange={(e) => setState((s) => ({ ...s, uses: e.target.value }))}
          style={inputStyle}
        />
      </div>
      <div>
        <label htmlFor={`${prefix}-freq`} style={labelStyle}>
          {t('freqLabel')}
        </label>
        <select
          id={`${prefix}-freq`}
          value={state.freq}
          onChange={(e) => setState((s) => ({ ...s, freq: e.target.value as FreqUnit }))}
          style={inputStyle}
        >
          <option value="week">{t('perWeek')}</option>
          <option value="month">{t('perMonth')}</option>
          <option value="year">{t('perYear')}</option>
        </select>
      </div>
      <div>
        <label htmlFor={`${prefix}-maint`} style={labelStyle}>
          {t('maintAnnualLabel')} ({currencyMeta.symbol})
        </label>
        <input
          id={`${prefix}-maint`}
          type="number"
          min="0"
          step="any"
          value={state.maint}
          onChange={(e) => setState((s) => ({ ...s, maint: e.target.value }))}
          style={inputStyle}
        />
      </div>
      <div>
        <label htmlFor={`${prefix}-resale`} style={labelStyle}>
          {t('resaleLabel')} ({currencyMeta.symbol})
        </label>
        <input
          id={`${prefix}-resale`}
          type="number"
          min="0"
          step="any"
          value={state.resale}
          onChange={(e) => setState((s) => ({ ...s, resale: e.target.value }))}
          style={inputStyle}
        />
      </div>
      <div style={{ gridColumn: '1 / -1' }}>
        <label htmlFor={`${prefix}-target`} style={labelStyle}>
          {t('targetCpuLabel')} ({currencyMeta.symbol})
        </label>
        <input
          id={`${prefix}-target`}
          type="number"
          min="0"
          step="any"
          value={state.target}
          onChange={(e) => setState((s) => ({ ...s, target: e.target.value }))}
          style={inputStyle}
        />
      </div>
    </div>
  );

  const winner =
    compareMode && resA.valid && resB.valid
      ? resA.costPerUse < resB.costPerUse
        ? 'A'
        : resB.costPerUse < resA.costPerUse
          ? 'B'
          : 'tie'
      : null;

  return (
    <GlobalContainer>
      <style>{`
        .ppu-print-only { display: none; }
        @media print { .ppu-no-print { display: none !important; } .ppu-print-only { display: block !important; margin-bottom: 12px; } }
        .ppu-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(290px, 1fr)); gap: 16px; }
      `}</style>
      <div style={{ maxWidth: '1120px', margin: '0 auto', padding: '18px 0 40px' }}>
        <div className="ppu-print-only">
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
              className="ppu-no-print"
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

        <div
          className="ppu-no-print"
          style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '16px' }}
        >
          <button
            type="button"
            onClick={() => setCompareMode(false)}
            style={{
              ...btnSecondary,
              borderColor: !compareMode ? '#10b981' : 'var(--border-color)',
              color: !compareMode ? '#059669' : 'var(--text-main)',
              backgroundColor: !compareMode ? 'rgba(16,185,129,0.12)' : 'var(--bg-card)',
            }}
          >
            <Tag size={14} aria-hidden="true" />
            {t('modeSingle')}
          </button>
          <button
            type="button"
            onClick={() => setCompareMode(true)}
            style={{
              ...btnSecondary,
              borderColor: compareMode ? '#10b981' : 'var(--border-color)',
              color: compareMode ? '#059669' : 'var(--text-main)',
              backgroundColor: compareMode ? 'rgba(16,185,129,0.12)' : 'var(--bg-card)',
            }}
          >
            <Scale size={14} aria-hidden="true" />
            {t('modeCompare')}
          </button>
          <button
            type="button"
            onClick={() => applyPreset('laptop')}
            style={{ ...btnSecondary, fontSize: '0.76rem' }}
          >
            {t('presetLaptop')}
          </button>
          <button
            type="button"
            onClick={() => applyPreset('coffee')}
            style={{ ...btnSecondary, fontSize: '0.76rem' }}
          >
            {t('presetCoffee')}
          </button>
          <button
            type="button"
            onClick={() => applyPreset('quality')}
            style={{ ...btnSecondary, fontSize: '0.76rem' }}
          >
            {t('presetShoes')}
          </button>
        </div>

        <div className="ppu-grid">
          <div style={cardStyle}>
            <h2
              style={{
                margin: '0 0 12px',
                fontSize: '1.02rem',
                fontWeight: 700,
                color: 'var(--text-main)',
              }}
            >
              {compareMode ? t('optionALabel') : t('inputsHeading')}
            </h2>
            {renderInputs(itemA, setItemA, 'ppu-a')}
          </div>

          {compareMode ? (
            <div style={cardStyle}>
              <h2
                style={{
                  margin: '0 0 12px',
                  fontSize: '1.02rem',
                  fontWeight: 700,
                  color: 'var(--text-main)',
                }}
              >
                {t('optionBLabel')}
              </h2>
              {renderInputs(itemB, setItemB, 'ppu-b')}
            </div>
          ) : (
            <div style={cardStyle}>
              {!resA.valid ? (
                <p style={{ margin: 0, color: 'var(--text-muted)' }}>{t('emptyStateMsg')}</p>
              ) : (
                <>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: '12px',
                    }}
                  >
                    <div>
                      <div style={labelStyle}>{t('costPerUseLabel')}</div>
                      <div
                        style={{
                          fontSize: '2.2rem',
                          fontWeight: 800,
                          color: '#059669',
                          lineHeight: 1,
                        }}
                      >
                        {fmt(resA.costPerUse)}
                      </div>
                    </div>
                    <span
                      style={{
                        padding: '5px 12px',
                        borderRadius: '999px',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        color: '#059669',
                        backgroundColor: 'rgba(16,185,129,0.12)',
                      }}
                    >
                      {verdictLabel(resA.verdict)}
                    </span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                    <div
                      style={{
                        padding: '10px',
                        borderRadius: '9px',
                        backgroundColor: 'var(--bg-page)',
                        border: '1px solid var(--border-color)',
                      }}
                    >
                      <div style={labelStyle}>{t('netTotalLabel')}</div>
                      <strong>{fmt(resA.netTotalCost)}</strong>
                    </div>
                    <div
                      style={{
                        padding: '10px',
                        borderRadius: '9px',
                        backgroundColor: 'var(--bg-page)',
                        border: '1px solid var(--border-color)',
                      }}
                    >
                      <div style={labelStyle}>{t('totalUsesLabel')}</div>
                      <strong>{Math.round(resA.totalUses).toLocaleString(locale)}</strong>
                    </div>
                    <div
                      style={{
                        padding: '10px',
                        borderRadius: '9px',
                        backgroundColor: 'var(--bg-page)',
                        border: '1px solid var(--border-color)',
                      }}
                    >
                      <div style={labelStyle}>{t('costPerMonthLabel')}</div>
                      <strong>{fmt(resA.costPerMonth)}</strong>
                    </div>
                    <div
                      style={{
                        padding: '10px',
                        borderRadius: '9px',
                        backgroundColor: 'var(--bg-page)',
                        border: '1px solid var(--border-color)',
                      }}
                    >
                      <div style={labelStyle}>{t('costPerYearLabel')}</div>
                      <strong>{fmt(resA.costPerYear)}</strong>
                    </div>
                  </div>
                  {resA.breakEvenUses !== null && (
                    <p
                      style={{
                        margin: '12px 0 0',
                        fontSize: '0.84rem',
                        color: 'var(--text-muted)',
                      }}
                    >
                      {t('breakEvenMsg', {
                        uses: resA.breakEvenUses,
                        months: resA.breakEvenMonths ?? 0,
                        target: fmt(parseNum(itemA.target)),
                      })}
                    </p>
                  )}
                  <div
                    className="ppu-no-print"
                    style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '14px' }}
                  >
                    <button type="button" onClick={handleCopy} style={btnSecondary}>
                      {copied ? <Check size={14} color="#059669" /> : <Copy size={14} />}
                      {copied ? t('copiedBtn') : t('copySummaryBtn')}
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
                </>
              )}
            </div>
          )}
        </div>

        {compareMode && resA.valid && resB.valid && (
          <div
            style={{
              ...cardStyle,
              marginTop: '16px',
              backgroundColor: 'rgba(16,185,129,0.07)',
              borderColor: 'rgba(16,185,129,0.35)',
            }}
          >
            <div className="ppu-grid">
              <div>
                <div style={labelStyle}>{t('optionALabel')}</div>
                <strong
                  style={{
                    fontSize: '1.5rem',
                    color: winner === 'A' ? '#059669' : 'var(--text-main)',
                  }}
                >
                  {fmt(resA.costPerUse)} / {t('useUnit')}
                </strong>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  {fmt(resA.costPerYear)} / {t('perYear')}
                </div>
              </div>
              <div>
                <div style={labelStyle}>{t('optionBLabel')}</div>
                <strong
                  style={{
                    fontSize: '1.5rem',
                    color: winner === 'B' ? '#059669' : 'var(--text-main)',
                  }}
                >
                  {fmt(resB.costPerUse)} / {t('useUnit')}
                </strong>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  {fmt(resB.costPerYear)} / {t('perYear')}
                </div>
              </div>
            </div>
            <p
              style={{ margin: '10px 0 0', fontWeight: 700, color: '#059669', fontSize: '0.9rem' }}
            >
              {winner === 'tie'
                ? t('compareTie')
                : t('compareWinner', {
                    winner: winner === 'A' ? t('optionALabel') : t('optionBLabel'),
                  })}
            </p>
          </div>
        )}

        <div className="ppu-no-print">
          <NextStepTools currentSlug="price-per-use-calculator" />
        </div>
        <div className="ppu-no-print">
          <ToolSeoContent
            toolSlug="price-per-use-calculator"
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
