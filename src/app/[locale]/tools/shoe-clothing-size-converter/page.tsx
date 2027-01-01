'use client';

import React, { useState, useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { GlobalContainer } from '@/components/layout';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import { NextStepTools } from '@/features/tools/sections/NextStepTools';
import {
  getShoeTable,
  getClothingTable,
  findShoeByFootLength,
  type SizeCategory,
  type SizeRegion,
} from './sizeEngine';
import {
  Footprints,
  Shirt,
  Ruler,
  Sparkles,
  RotateCcw,
  Copy,
  Check,
  Printer,
  ShieldCheck,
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

export default function ShoeClothingSizeConverterPage() {
  const t = useTranslations('ToolUI.shoeClothingSize');

  const [category, setCategory] = useState<SizeCategory>('men_shoes');
  const [region, setRegion] = useState<SizeRegion>('us');
  const [selectedIdx, setSelectedIdx] = useState<number>(6);
  const [footLen, setFootLen] = useState('27');
  const [footUnit, setFootUnit] = useState<'cm' | 'in'>('cm');
  const [copied, setCopied] = useState(false);

  const isShoe =
    category === 'men_shoes' || category === 'women_shoes' || category === 'kids_shoes';
  const shoeRows = useMemo(
    () => (isShoe ? getShoeTable(category as 'men_shoes' | 'women_shoes' | 'kids_shoes') : []),
    [category, isShoe]
  );
  const clothRows = useMemo(
    () => (!isShoe ? getClothingTable(category as 'men_tops' | 'women_tops' | 'bottoms') : []),
    [category, isShoe]
  );

  const safeIdx = Math.min(
    selectedIdx,
    Math.max(0, (isShoe ? shoeRows.length : clothRows.length) - 1)
  );
  const activeShoe = isShoe ? shoeRows[safeIdx] : null;
  const activeCloth = !isShoe ? clothRows[safeIdx] : null;

  const footLenCm = useMemo(() => {
    const val = parseFloat(footLen);
    if (!Number.isFinite(val) || val <= 0) return 0;
    return footUnit === 'cm' ? val : val * 2.54;
  }, [footLen, footUnit]);

  const footMatch = useMemo(
    () =>
      isShoe && footLenCm > 0
        ? findShoeByFootLength(category as 'men_shoes' | 'women_shoes' | 'kids_shoes', footLenCm)
        : null,
    [isShoe, footLenCm, category]
  );

  const handleLoadExample = () => {
    if (isShoe) {
      setSelectedIdx(category === 'men_shoes' ? 6 : 5);
      setFootUnit('cm');
      setFootLen(category === 'men_shoes' ? '27' : category === 'women_shoes' ? '24.5' : '20');
    } else {
      setSelectedIdx(2);
    }
  };

  const handleReset = () => {
    setSelectedIdx(0);
    setFootLen('');
  };

  const handleCopy = async () => {
    const line = activeShoe
      ? `US ${activeShoe.us} | UK ${activeShoe.uk} | EU ${activeShoe.eu} | JP ${activeShoe.jp} cm`
      : activeCloth
        ? `${activeCloth.intl} | US ${activeCloth.us} | UK ${activeCloth.uk} | EU ${activeCloth.eu} | JP ${activeCloth.jp}`
        : '';
    if (!line) return;
    const ok = await safeCopy(line);
    if (ok) {
      setCopied(true);
      if (typeof window !== 'undefined') window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <GlobalContainer>
      <style>{`
        .sz-print-only { display: none; }
        @media print { .sz-no-print { display: none !important; } .sz-print-only { display: block !important; margin-bottom: 12px; } }
        .sz-table-wrap { overflow-x: auto; border: 1px solid var(--border-color); border-radius: 10px; }
        .sz-table { width: 100%; border-collapse: collapse; font-size: 0.85rem; min-width: 460px; }
        .sz-table th, .sz-table td { padding: 9px 12px; border-bottom: 1px solid var(--border-color); text-align: center; white-space: nowrap; }
        .sz-table th { background-color: var(--bg-page); color: var(--text-muted); font-weight: 700; font-size: 0.74rem; text-transform: uppercase; }
        .sz-table tr:last-child td { border-bottom: none; }
      `}</style>
      <div style={{ maxWidth: '1120px', margin: '0 auto', padding: '18px 0 40px' }}>
        <div className="sz-print-only">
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
            <div className="sz-no-print" style={{ display: 'flex', gap: '8px' }}>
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

        {/* Category Tabs */}
        <div
          className="sz-no-print"
          role="tablist"
          style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '16px' }}
        >
          {(
            [
              { id: 'men_shoes', label: t('catMenShoes'), icon: Footprints },
              { id: 'women_shoes', label: t('catWomenShoes'), icon: Footprints },
              { id: 'kids_shoes', label: t('catKidsShoes'), icon: Footprints },
              { id: 'men_tops', label: t('catMenTops'), icon: Shirt },
              { id: 'women_tops', label: t('catWomenTops'), icon: Shirt },
              { id: 'bottoms', label: t('catBottoms'), icon: Ruler },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = category === id;
            return (
              <button
                key={id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => {
                  setCategory(id);
                  setSelectedIdx(2);
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '9px 12px',
                  borderRadius: '10px',
                  border: active ? '1px solid #10b981' : '1px solid var(--border-color)',
                  backgroundColor: active ? 'rgba(16,185,129,0.12)' : 'var(--bg-card)',
                  color: active ? '#059669' : 'var(--text-main)',
                  fontSize: '0.83rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <Icon size={14} aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </div>

        {/* Instant Converter Cards */}
        <div style={cardStyle}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '12px',
              marginBottom: '16px',
            }}
          >
            <div>
              <label htmlFor="sz-region" style={labelStyle}>
                {t('fromRegionLabel')}
              </label>
              <select
                id="sz-region"
                value={region}
                onChange={(e) => setRegion(e.target.value as SizeRegion)}
                style={inputStyle}
              >
                <option value="us">US</option>
                <option value="uk">UK</option>
                <option value="eu">EU</option>
                <option value="jp">{isShoe ? 'Japan (cm)' : 'Japan'}</option>
              </select>
            </div>
            <div>
              <label htmlFor="sz-val" style={labelStyle}>
                {t('selectSizeLabel')}
              </label>
              <select
                id="sz-val"
                value={safeIdx}
                onChange={(e) => setSelectedIdx(Number(e.target.value))}
                style={inputStyle}
              >
                {isShoe
                  ? shoeRows.map((r, i) => (
                      <option key={r.us} value={i}>
                        {region === 'jp' ? `${r.jp} cm` : r[region]}
                      </option>
                    ))
                  : clothRows.map((r, i) => (
                      <option key={r.intl} value={i}>
                        {r.intl} ({r[region]})
                      </option>
                    ))}
              </select>
            </div>
            {isShoe && (
              <div>
                <label htmlFor="sz-foot" style={labelStyle}>
                  {t('footLengthFinderLabel')}
                </label>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <input
                    id="sz-foot"
                    type="number"
                    min="0"
                    step="0.1"
                    value={footLen}
                    onChange={(e) => setFootLen(e.target.value)}
                    placeholder="27"
                    style={inputStyle}
                  />
                  <select
                    aria-label="Foot unit"
                    value={footUnit}
                    onChange={(e) => setFootUnit(e.target.value as 'cm' | 'in')}
                    style={{ ...inputStyle, width: '74px' }}
                  >
                    <option value="cm">cm</option>
                    <option value="in">in</option>
                  </select>
                </div>
              </div>
            )}
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
              gap: '10px',
            }}
          >
            {activeShoe ? (
              <>
                <div
                  style={{
                    padding: '12px',
                    borderRadius: '10px',
                    backgroundColor: 'rgba(16,185,129,0.09)',
                    border: '1px solid rgba(16,185,129,0.3)',
                    textAlign: 'center',
                  }}
                >
                  <div style={labelStyle}>US</div>
                  <strong style={{ fontSize: '1.5rem' }}>{activeShoe.us}</strong>
                </div>
                <div
                  style={{
                    padding: '12px',
                    borderRadius: '10px',
                    backgroundColor: 'var(--bg-page)',
                    border: '1px solid var(--border-color)',
                    textAlign: 'center',
                  }}
                >
                  <div style={labelStyle}>UK</div>
                  <strong style={{ fontSize: '1.5rem' }}>{activeShoe.uk}</strong>
                </div>
                <div
                  style={{
                    padding: '12px',
                    borderRadius: '10px',
                    backgroundColor: 'var(--bg-page)',
                    border: '1px solid var(--border-color)',
                    textAlign: 'center',
                  }}
                >
                  <div style={labelStyle}>EU</div>
                  <strong style={{ fontSize: '1.5rem' }}>{activeShoe.eu}</strong>
                </div>
                <div
                  style={{
                    padding: '12px',
                    borderRadius: '10px',
                    backgroundColor: 'var(--bg-page)',
                    border: '1px solid var(--border-color)',
                    textAlign: 'center',
                  }}
                >
                  <div style={labelStyle}>JP / cm</div>
                  <strong style={{ fontSize: '1.5rem' }}>{activeShoe.jp}</strong>
                </div>
              </>
            ) : activeCloth ? (
              <>
                <div
                  style={{
                    padding: '12px',
                    borderRadius: '10px',
                    backgroundColor: 'rgba(16,185,129,0.09)',
                    border: '1px solid rgba(16,185,129,0.3)',
                    textAlign: 'center',
                  }}
                >
                  <div style={labelStyle}>US</div>
                  <strong style={{ fontSize: '1.35rem' }}>{activeCloth.us}</strong>
                </div>
                <div
                  style={{
                    padding: '12px',
                    borderRadius: '10px',
                    backgroundColor: 'var(--bg-page)',
                    border: '1px solid var(--border-color)',
                    textAlign: 'center',
                  }}
                >
                  <div style={labelStyle}>UK</div>
                  <strong style={{ fontSize: '1.35rem' }}>{activeCloth.uk}</strong>
                </div>
                <div
                  style={{
                    padding: '12px',
                    borderRadius: '10px',
                    backgroundColor: 'var(--bg-page)',
                    border: '1px solid var(--border-color)',
                    textAlign: 'center',
                  }}
                >
                  <div style={labelStyle}>EU</div>
                  <strong style={{ fontSize: '1.35rem' }}>{activeCloth.eu}</strong>
                </div>
                <div
                  style={{
                    padding: '12px',
                    borderRadius: '10px',
                    backgroundColor: 'var(--bg-page)',
                    border: '1px solid var(--border-color)',
                    textAlign: 'center',
                  }}
                >
                  <div style={labelStyle}>JP</div>
                  <strong style={{ fontSize: '1.35rem' }}>{activeCloth.jp}</strong>
                </div>
              </>
            ) : null}
          </div>

          {footMatch && (
            <p
              style={{ margin: '12px 0 0', fontSize: '0.84rem', color: '#059669', fontWeight: 600 }}
            >
              {t('footMatchMsg', {
                cm: footLenCm.toFixed(1),
                us: footMatch.us,
                uk: footMatch.uk,
                eu: footMatch.eu,
                jp: footMatch.jp,
              })}
            </p>
          )}

          <div
            className="sz-no-print"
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
          <p style={{ margin: '10px 0 0', fontSize: '0.76rem', color: 'var(--text-muted)' }}>
            {t('fitNote')}
          </p>
        </div>

        {/* Reference Chart */}
        <div style={{ ...cardStyle, marginTop: '16px' }}>
          <h2
            style={{
              margin: '0 0 12px',
              fontSize: '1.02rem',
              fontWeight: 700,
              color: 'var(--text-main)',
            }}
          >
            {t('fullChartTitle')}
          </h2>
          <div className="sz-table-wrap">
            {isShoe ? (
              <table className="sz-table">
                <thead>
                  <tr>
                    <th>US</th>
                    <th>UK</th>
                    <th>EU</th>
                    <th>JP (cm)</th>
                    <th>in</th>
                  </tr>
                </thead>
                <tbody>
                  {shoeRows.map((r, i) => (
                    <tr
                      key={r.us}
                      onClick={() => setSelectedIdx(i)}
                      style={{
                        cursor: 'pointer',
                        backgroundColor: i === safeIdx ? 'rgba(16,185,129,0.12)' : undefined,
                        fontWeight: i === safeIdx ? 700 : 400,
                      }}
                    >
                      <td>{r.us}</td>
                      <td>{r.uk}</td>
                      <td>{r.eu}</td>
                      <td>{r.jp.toFixed(1)}</td>
                      <td>{(r.jp / 2.54).toFixed(1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <table className="sz-table">
                <thead>
                  <tr>
                    <th>INTL</th>
                    <th>US</th>
                    <th>UK</th>
                    <th>EU</th>
                    <th>JP</th>
                    <th>cm</th>
                    <th>in</th>
                  </tr>
                </thead>
                <tbody>
                  {clothRows.map((r, i) => (
                    <tr
                      key={r.intl}
                      onClick={() => setSelectedIdx(i)}
                      style={{
                        cursor: 'pointer',
                        backgroundColor: i === safeIdx ? 'rgba(16,185,129,0.12)' : undefined,
                        fontWeight: i === safeIdx ? 700 : 400,
                      }}
                    >
                      <td>{r.intl}</td>
                      <td>{r.us}</td>
                      <td>{r.uk}</td>
                      <td>{r.eu}</td>
                      <td>{r.jp}</td>
                      <td>{r.measureCm}</td>
                      <td>{r.measureIn}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        <div className="sz-no-print">
          <NextStepTools currentSlug="shoe-clothing-size-converter" />
        </div>
        <div className="sz-no-print">
          <ToolSeoContent
            toolSlug="shoe-clothing-size-converter"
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
