'use client';

import React, { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import { NextStepTools } from '@/features/tools/sections/NextStepTools';
import {
  UNIT_CATEGORIES,
  convertUnit,
  formatUnitValue,
  getTemperatureFormula,
  getUnitCategory,
  type UnitCategoryId,
} from './unitEngine';
import {
  ArrowLeftRight,
  Check,
  Copy,
  FileSpreadsheet,
  Info,
  RotateCcw,
  Ruler,
  Sparkles,
} from 'lucide-react';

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

function csvSafeCell(v: string): string {
  const s = String(v);
  const guarded = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${guarded.replace(/"/g, '""')}"`;
}

function downloadCsv(rows: string[][], filename: string) {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const content = '\uFEFF' + rows.map((r) => r.map(csvSafeCell).join(',')).join('\r\n');
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

const cardStyle: React.CSSProperties = {
  padding: '18px',
  borderRadius: '14px',
  backgroundColor: 'var(--bg-card)',
  border: '1px solid var(--border-color)',
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '10px 12px',
  borderRadius: '9px',
  border: '1px solid var(--border-color)',
  backgroundColor: 'var(--bg-page)',
  color: 'var(--text-main)',
  fontSize: '0.96rem',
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

export default function UnitConverterPage() {
  const t = useTranslations('ToolUI.unitConverter');

  const [categoryId, setCategoryId] = useState<UnitCategoryId>('length');
  const [fromId, setFromId] = useState<string>('mi');
  const [toId, setToId] = useState<string>('km');
  const [valueStr, setValueStr] = useState<string>('10');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const category = useMemo(() => getUnitCategory(categoryId), [categoryId]);
  const fromUnit = useMemo(
    () => category.units.find((u) => u.id === fromId) ?? category.units[0],
    [category, fromId]
  );
  const toUnit = useMemo(
    () => category.units.find((u) => u.id === toId) ?? category.units[1] ?? category.units[0],
    [category, toId]
  );

  const numericValue = valueStr.trim() === '' ? NaN : Number(valueStr);
  const result = useMemo(
    () => convertUnit(categoryId, numericValue, fromUnit.id, toUnit.id),
    [categoryId, numericValue, fromUnit.id, toUnit.id]
  );

  const unitFactor = useMemo(
    () => convertUnit(categoryId, 1, fromUnit.id, toUnit.id),
    [categoryId, fromUnit.id, toUnit.id]
  );

  const inverseFactor = useMemo(
    () => convertUnit(categoryId, 1, toUnit.id, fromUnit.id),
    [categoryId, fromUnit.id, toUnit.id]
  );

  const allConversions = useMemo(
    () =>
      category.units.map((u) => ({
        unit: u,
        val: convertUnit(categoryId, numericValue, fromUnit.id, u.id),
      })),
    [category, categoryId, numericValue, fromUnit.id]
  );

  const handleCategoryChange = (nextId: UnitCategoryId) => {
    const def = getUnitCategory(nextId);
    setCategoryId(nextId);
    setFromId(def.defaultFrom);
    setToId(def.defaultTo);
    setValueStr(def.exampleValue);
  };

  const handleSwap = () => {
    setFromId(toUnit.id);
    setToId(fromUnit.id);
  };

  const handleLoadExample = () => {
    setValueStr(category.exampleValue);
    setFromId(category.defaultFrom);
    setToId(category.defaultTo);
  };

  const handleReset = () => {
    setCategoryId('length');
    setFromId('mi');
    setToId('km');
    setValueStr('1');
  };

  const handleCopy = async (text: string, id: string) => {
    const ok = await safeCopy(text);
    if (ok) {
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1600);
    }
  };

  const handleExportCsv = () => {
    const rows: string[][] = [
      ['Category', 'Input', 'From', 'Converted', 'To'],
      ...allConversions.map((row) => [
        categoryId,
        String(numericValue),
        fromUnit.symbol,
        formatUnitValue(row.val),
        row.unit.symbol,
      ]),
    ];
    downloadCsv(rows, `unit-conversion-${categoryId}.csv`);
  };

  const catLabel = (id: UnitCategoryId) => {
    const keyMap: Record<UnitCategoryId, string> = {
      length: 'catLength',
      weight: 'catWeight',
      temperature: 'catTemperature',
      volume: 'catVolume',
      area: 'catArea',
      speed: 'catSpeed',
      pressure: 'catPressure',
      energy: 'catEnergy',
      data: 'catData',
      time: 'catTime',
    };
    return t(keyMap[id]);
  };

  return (
    <GlobalContainer>
      <style>{`
        .uc-wrap { max-width: 1060px; margin: 0 auto; padding: 20px 12px 48px; }
        .uc-tabs { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 16px; }
        .uc-grid { display: grid; grid-template-columns: 1fr auto 1fr; gap: 12px; align-items: end; }
        .uc-table { width: 100%; border-collapse: collapse; font-size: 0.88rem; }
        .uc-table th, .uc-table td { padding: 9px 10px; border-bottom: 1px solid var(--border-color); text-align: left; }
        @media (max-width: 680px) {
          .uc-grid { grid-template-columns: 1fr; }
          .uc-swap-btn { justify-self: center; }
        }
      `}</style>

      <div className="uc-wrap">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            marginBottom: '18px',
          }}
        >
          <div>
            <h1
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                fontSize: 'clamp(1.4rem, 2.5vw, 1.95rem)',
                fontWeight: 800,
                color: 'var(--text-main)',
                margin: '0 0 6px',
              }}
            >
              <Ruler size={26} color="#10b981" aria-hidden="true" />
              {t('title')}
            </h1>
            <p style={{ margin: 0, fontSize: '0.93rem', color: 'var(--text-muted)' }}>
              {t('subtitle')}
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button type="button" onClick={handleLoadExample} style={btnSecondary}>
              <Sparkles size={14} color="#10b981" aria-hidden="true" />
              {t('loadExample')}
            </button>
            <button type="button" onClick={handleReset} style={btnSecondary}>
              <RotateCcw size={14} aria-hidden="true" />
              {t('reset')}
            </button>
          </div>
        </div>

        {/* Category Tabs */}
        <div className="uc-tabs" role="tablist" aria-label={t('categoriesLabel')}>
          {UNIT_CATEGORIES.map((c) => {
            const active = c.id === categoryId;
            return (
              <button
                key={c.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleCategoryChange(c.id)}
                style={{
                  ...btnSecondary,
                  padding: '7px 12px',
                  borderColor: active ? '#10b981' : 'var(--border-color)',
                  backgroundColor: active ? '#10b981' : 'var(--bg-card)',
                  color: active ? '#fff' : 'var(--text-main)',
                }}
              >
                {catLabel(c.id)}
              </button>
            );
          })}
        </div>

        {/* Main Converter Box */}
        <div style={{ ...cardStyle, marginBottom: '16px' }}>
          <div className="uc-grid">
            <div>
              <label htmlFor="uc-val" style={labelStyle}>
                {t('fromLabel')}
              </label>
              <input
                id="uc-val"
                type="number"
                step="any"
                value={valueStr}
                onChange={(e) => setValueStr(e.target.value)}
                style={{ ...inputStyle, marginBottom: '8px', fontWeight: 700 }}
              />
              <select
                aria-label={t('fromUnitLabel')}
                value={fromUnit.id}
                onChange={(e) => setFromId(e.target.value)}
                style={inputStyle}
              >
                {category.units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {t(u.labelKey)} ({u.symbol})
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              className="uc-swap-btn"
              onClick={handleSwap}
              style={{ ...btnSecondary, padding: '10px 12px', marginBottom: '2px' }}
              title={t('swapLabel')}
              aria-label={t('swapLabel')}
            >
              <ArrowLeftRight size={17} color="#10b981" aria-hidden="true" />
            </button>

            <div>
              <label htmlFor="uc-result" style={labelStyle}>
                {t('toLabel')}
              </label>
              <input
                id="uc-result"
                type="text"
                readOnly
                value={formatUnitValue(result)}
                style={{
                  ...inputStyle,
                  marginBottom: '8px',
                  fontWeight: 800,
                  color: '#059669',
                  backgroundColor: 'rgba(16,185,129,0.08)',
                  borderColor: 'rgba(16,185,129,0.4)',
                }}
              />
              <select
                aria-label={t('toUnitLabel')}
                value={toUnit.id}
                onChange={(e) => setToId(e.target.value)}
                style={inputStyle}
              >
                {category.units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {t(u.labelKey)} ({u.symbol})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Formula & Action Bar */}
          <div
            style={{
              marginTop: '14px',
              paddingTop: '12px',
              borderTop: '1px solid var(--border-color)',
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '10px',
            }}
          >
            <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              <strong style={{ color: 'var(--text-main)' }}>{t('formulaLabel')}:</strong>{' '}
              {categoryId === 'temperature' ? (
                <span>{getTemperatureFormula(fromUnit.id, toUnit.id)}</span>
              ) : (
                <span>
                  1 {fromUnit.symbol} = {formatUnitValue(unitFactor)} {toUnit.symbol} · 1{' '}
                  {toUnit.symbol} = {formatUnitValue(inverseFactor)} {fromUnit.symbol}
                </span>
              )}
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() =>
                  handleCopy(
                    `${valueStr || '0'} ${fromUnit.symbol} = ${formatUnitValue(result)} ${toUnit.symbol}`,
                    'main'
                  )
                }
                style={btnSecondary}
              >
                {copiedId === 'main' ? (
                  <Check size={14} color="#10b981" aria-hidden="true" />
                ) : (
                  <Copy size={14} aria-hidden="true" />
                )}
                {copiedId === 'main' ? t('copied') : t('copyResult')}
              </button>
              <button type="button" onClick={handleExportCsv} style={btnSecondary}>
                <FileSpreadsheet size={14} color="#10b981" aria-hidden="true" />
                {t('exportCsv')}
              </button>
            </div>
          </div>

          {/* Cooking density cross-link */}
          {(categoryId === 'weight' || categoryId === 'volume') && (
            <p
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '0.78rem',
                color: 'var(--text-muted)',
                margin: '10px 0 0',
              }}
            >
              <Info size={13} style={{ flexShrink: 0 }} aria-hidden="true" />
              <span>
                {t('kitchenTip')}{' '}
                <Link
                  href="/tools/grams-to-cups-converter"
                  prefetch={false}
                  style={{ color: '#059669', fontWeight: 600, textDecoration: 'underline' }}
                >
                  {t('kitchenTipLink')}
                </Link>
              </span>
            </p>
          )}
        </div>

        {/* All Units Comparison Table */}
        <div style={{ ...cardStyle, marginBottom: '16px' }}>
          <h2
            style={{
              fontSize: '1rem',
              fontWeight: 700,
              margin: '0 0 10px',
              color: 'var(--text-main)',
            }}
          >
            {t('allUnitsTitle')} ({valueStr || '0'} {fromUnit.symbol})
          </h2>
          <div style={{ overflowX: 'auto' }}>
            <table className="uc-table">
              <thead>
                <tr>
                  <th>{t('unitCol')}</th>
                  <th>{t('valueCol')}</th>
                  <th style={{ width: '90px' }}>{t('actionCol')}</th>
                </tr>
              </thead>
              <tbody>
                {allConversions.map(({ unit, val }) => {
                  const isTarget = unit.id === toUnit.id;
                  return (
                    <tr
                      key={unit.id}
                      style={{
                        backgroundColor: isTarget ? 'rgba(16,185,129,0.08)' : undefined,
                      }}
                    >
                      <td
                        style={{ cursor: 'pointer', fontWeight: isTarget ? 700 : 500 }}
                        onClick={() => setToId(unit.id)}
                      >
                        {t(unit.labelKey)}{' '}
                        <span style={{ color: 'var(--text-muted)' }}>({unit.symbol})</span>
                      </td>
                      <td
                        style={{
                          fontWeight: 700,
                          color: isTarget ? '#059669' : 'var(--text-main)',
                        }}
                      >
                        {formatUnitValue(val)} {unit.symbol}
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopy(`${formatUnitValue(val)} ${unit.symbol}`, unit.id)
                          }
                          style={{ ...btnSecondary, padding: '4px 8px', fontSize: '0.75rem' }}
                        >
                          {copiedId === unit.id ? (
                            <Check size={12} color="#10b981" aria-hidden="true" />
                          ) : (
                            <Copy size={12} aria-hidden="true" />
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <NextStepTools currentSlug="unit-converter" />
        <ToolSeoContent
          toolSlug="unit-converter"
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
    </GlobalContainer>
  );
}
