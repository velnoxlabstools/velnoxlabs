'use client';

import React, { useState, useMemo, useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import { NextStepTools } from '@/features/tools/sections/NextStepTools';
import {
  ACE_RANGES,
  IDEAL_BY_AGE,
  cmToIn,
  inToCm,
  kgToLbs,
  lbsToKg,
  calcAllMethods,
  calcTargetWeight,
  getArmyMaxBf,
  getGaugePositionPct,
  getExampleMeasurements,
  buildComparisonCsv,
  type Sex,
  type UnitSystem,
  type BfMethod,
  type BfCategoryKey,
  type BodyMeasurementsMetric,
} from './bodyFatEngine';
import {
  Ruler,
  Shield,
  Activity,
  Scale,
  Sparkles,
  RotateCcw,
  Copy,
  Check,
  Download,
  Printer,
  ShieldCheck,
  Info,
  Target,
  AlertCircle,
} from 'lucide-react';

async function safeCopy(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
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
  padding: '9px 11px',
  borderRadius: '9px',
  border: '1px solid var(--border-color)',
  backgroundColor: 'var(--bg-page)',
  color: 'var(--text-main)',
  fontSize: '0.9rem',
  outline: 'none',
  boxSizing: 'border-box',
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: '0.76rem',
  fontWeight: 600,
  color: 'var(--text-muted)',
  marginBottom: '5px',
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

const CATEGORY_COLORS: Record<BfCategoryKey, string> = {
  essential: '#0284c7',
  athletes: '#059669',
  fitness: '#16a34a',
  average: '#d97706',
  obese: '#dc2626',
};

export default function BodyFatPercentageCalculatorPage() {
  const t = useTranslations('ToolUI.bodyFatCalculator');

  const [method, setMethod] = useState<BfMethod>('navy');
  const [unit, setUnit] = useState<UnitSystem>('metric');
  const [sex, setSex] = useState<Sex>('male');

  // Shared inputs
  const [age, setAge] = useState('30');
  const [weightKg, setWeightKg] = useState('78');
  const [heightCm, setHeightCm] = useState('178');
  const [neckCm, setNeckCm] = useState('38.5');
  const [waistCm, setWaistCm] = useState('85');
  const [hipCm, setHipCm] = useState('98');

  // Imperial mirrors
  const [weightLbs, setWeightLbs] = useState('172');
  const [heightFt, setHeightFt] = useState('5');
  const [heightIn, setHeightIn] = useState('10');
  const [neckIn, setNeckIn] = useState('15.2');
  const [waistIn, setWaistIn] = useState('33.5');
  const [hipIn, setHipIn] = useState('38.6');

  // Caliper mm inputs
  const [chestMm, setChestMm] = useState('12');
  const [abdomenMm, setAbdomenMm] = useState('18');
  const [tricepsMm, setTricepsMm] = useState('18');
  const [suprailiacMm, setSuprailiacMm] = useState('14');
  const [thighMm, setThighMm] = useState('14');

  const [targetBf, setTargetBf] = useState('14');
  const [copied, setCopied] = useState(false);

  const applyMetricValues = useCallback((m: BodyMeasurementsMetric, targetUnit: UnitSystem) => {
    setAge(String(m.age));
    setWeightKg(m.weightKg ? String(m.weightKg) : '');
    setHeightCm(m.heightCm ? String(m.heightCm) : '');
    setNeckCm(m.neckCm ? String(m.neckCm) : '');
    setWaistCm(m.waistCm ? String(m.waistCm) : '');
    setHipCm(m.hipCm ? String(m.hipCm) : '');
    const totalIn = cmToIn(m.heightCm);
    setWeightLbs(m.weightKg ? kgToLbs(m.weightKg).toFixed(1) : '');
    setHeightFt(m.heightCm ? String(Math.floor(totalIn / 12)) : '');
    setHeightIn(m.heightCm ? (totalIn % 12).toFixed(1) : '');
    setNeckIn(m.neckCm ? cmToIn(m.neckCm).toFixed(1) : '');
    setWaistIn(m.waistCm ? cmToIn(m.waistCm).toFixed(1) : '');
    setHipIn(m.hipCm ? cmToIn(m.hipCm).toFixed(1) : '');
    if (m.chestMm > 0) setChestMm(String(m.chestMm));
    if (m.abdomenMm > 0) setAbdomenMm(String(m.abdomenMm));
    if (m.tricepsMm > 0) setTricepsMm(String(m.tricepsMm));
    if (m.suprailiacMm > 0) setSuprailiacMm(String(m.suprailiacMm));
    if (m.thighMm > 0) setThighMm(String(m.thighMm));
    setUnit(targetUnit);
  }, []);

  const currentMetric: BodyMeasurementsMetric = useMemo(() => {
    if (unit === 'metric') {
      return {
        sex,
        age: parseNum(age),
        weightKg: parseNum(weightKg),
        heightCm: parseNum(heightCm),
        neckCm: parseNum(neckCm),
        waistCm: parseNum(waistCm),
        hipCm: parseNum(hipCm),
        chestMm: parseNum(chestMm),
        abdomenMm: parseNum(abdomenMm),
        tricepsMm: parseNum(tricepsMm),
        suprailiacMm: parseNum(suprailiacMm),
        thighMm: parseNum(thighMm),
      };
    }
    const hIn = parseNum(heightFt) * 12 + parseNum(heightIn);
    return {
      sex,
      age: parseNum(age),
      weightKg: lbsToKg(parseNum(weightLbs)),
      heightCm: inToCm(hIn),
      neckCm: inToCm(parseNum(neckIn)),
      waistCm: inToCm(parseNum(waistIn)),
      hipCm: inToCm(parseNum(hipIn)),
      chestMm: parseNum(chestMm),
      abdomenMm: parseNum(abdomenMm),
      tricepsMm: parseNum(tricepsMm),
      suprailiacMm: parseNum(suprailiacMm),
      thighMm: parseNum(thighMm),
    };
  }, [
    unit,
    sex,
    age,
    weightKg,
    heightCm,
    neckCm,
    waistCm,
    hipCm,
    weightLbs,
    heightFt,
    heightIn,
    neckIn,
    waistIn,
    hipIn,
    chestMm,
    abdomenMm,
    tricepsMm,
    suprailiacMm,
    thighMm,
  ]);

  const switchUnit = (nextUnit: UnitSystem) => {
    if (nextUnit === unit) return;
    if (nextUnit === 'imperial') {
      const totalIn = cmToIn(parseNum(heightCm));
      setWeightLbs(parseNum(weightKg) > 0 ? kgToLbs(parseNum(weightKg)).toFixed(1) : '');
      setHeightFt(parseNum(heightCm) > 0 ? String(Math.floor(totalIn / 12)) : '');
      setHeightIn(parseNum(heightCm) > 0 ? (totalIn % 12).toFixed(1) : '');
      setNeckIn(parseNum(neckCm) > 0 ? cmToIn(parseNum(neckCm)).toFixed(1) : '');
      setWaistIn(parseNum(waistCm) > 0 ? cmToIn(parseNum(waistCm)).toFixed(1) : '');
      setHipIn(parseNum(hipCm) > 0 ? cmToIn(parseNum(hipCm)).toFixed(1) : '');
    } else {
      const hIn = parseNum(heightFt) * 12 + parseNum(heightIn);
      setWeightKg(parseNum(weightLbs) > 0 ? lbsToKg(parseNum(weightLbs)).toFixed(1) : '');
      setHeightCm(hIn > 0 ? inToCm(hIn).toFixed(1) : '');
      setNeckCm(parseNum(neckIn) > 0 ? inToCm(parseNum(neckIn)).toFixed(1) : '');
      setWaistCm(parseNum(waistIn) > 0 ? inToCm(parseNum(waistIn)).toFixed(1) : '');
      setHipCm(parseNum(hipIn) > 0 ? inToCm(parseNum(hipIn)).toFixed(1) : '');
    }
    setUnit(nextUnit);
  };

  const handleLoadExample = () => {
    const ex = getExampleMeasurements(sex);
    applyMetricValues(ex, unit);
    setTargetBf(sex === 'male' ? '14' : '21');
  };

  const handleReset = () => {
    setAge('');
    setWeightKg('');
    setHeightCm('');
    setNeckCm('');
    setWaistCm('');
    setHipCm('');
    setWeightLbs('');
    setHeightFt('');
    setHeightIn('');
    setNeckIn('');
    setWaistIn('');
    setHipIn('');
    setChestMm('');
    setAbdomenMm('');
    setTricepsMm('');
    setSuprailiacMm('');
    setThighMm('');
  };

  const allResults = useMemo(() => calcAllMethods(currentMetric), [currentMetric]);
  const activeResult = allResults[method];

  const targetResult = useMemo(
    () =>
      activeResult.valid && currentMetric.weightKg > 0
        ? calcTargetWeight(activeResult.leanMassKg, currentMetric.weightKg, parseNum(targetBf))
        : {
            valid: false,
            targetBodyFatPct: parseNum(targetBf),
            targetWeightKg: 0,
            deltaWeightKg: 0,
          },
    [activeResult, currentMetric.weightKg, targetBf]
  );

  const methodNames: Record<BfMethod, string> = useMemo(
    () => ({
      navy: t('methodNavy'),
      army: t('methodArmy'),
      caliper: t('methodCaliper'),
      bmi: t('methodBmi'),
    }),
    [t]
  );

  const categoryNames: Record<BfCategoryKey, string> = useMemo(
    () => ({
      essential: t('catEssential'),
      athletes: t('catAthletes'),
      fitness: t('catFitness'),
      average: t('catAverage'),
      obese: t('catObese'),
    }),
    [t]
  );

  const massUnit = unit === 'metric' ? 'kg' : 'lbs';
  const fmtMass = (kg: number) =>
    `${(unit === 'metric' ? kg : kgToLbs(kg)).toFixed(1)} ${massUnit}`;

  const armyMax = getArmyMaxBf(currentMetric.age || 25, sex);

  const handleCopySummary = async () => {
    if (!activeResult.valid) return;
    const text = [
      `${t('title')} (${methodNames[method]})`,
      `${t('bodyFatLabel')}: ${activeResult.bodyFatPct.toFixed(1)}% (${categoryNames[activeResult.category]})`,
      currentMetric.weightKg > 0 ? `${t('fatMassLabel')}: ${fmtMass(activeResult.fatMassKg)}` : '',
      currentMetric.weightKg > 0
        ? `${t('leanMassLabel')}: ${fmtMass(activeResult.leanMassKg)}`
        : '',
    ]
      .filter(Boolean)
      .join('\n');
    const ok = await safeCopy(text);
    if (ok) {
      setCopied(true);
      if (typeof window !== 'undefined') {
        window.setTimeout(() => setCopied(false), 1800);
      }
    }
  };

  const handleExportCsv = () => {
    const csv = buildComparisonCsv(
      [allResults.navy, allResults.army, allResults.caliper, allResults.bmi],
      {
        method: t('colMethod'),
        bodyFat: t('bodyFatLabel'),
        category: t('colCategory'),
        fatMass: t('fatMassLabel'),
        leanMass: t('leanMassLabel'),
        unitLabel: massUnit,
      },
      { methodNames, categoryNames },
      unit
    );
    triggerCsv(csv, 'body-fat-comparison.csv');
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const aceRanges = ACE_RANGES[sex];
  const minScale = aceRanges[0].min;
  const maxScale = aceRanges[aceRanges.length - 1].max;
  const totalSpan = maxScale - minScale;
  const validCount = Object.values(allResults).filter((r) => r.valid).length;

  return (
    <GlobalContainer>
      <style>{`
        .bf-print-only { display: none; }
        @media print {
          .bf-no-print { display: none !important; }
          .bf-print-only { display: block !important; margin-bottom: 12px; }
        }
        .bf-grid-main {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr);
          gap: 18px;
          align-items: start;
        }
        @media (max-width: 900px) {
          .bf-grid-main {
            grid-template-columns: minmax(0, 1fr);
          }
        }
        .bf-table-wrap {
          overflow-x: auto;
          border: 1px solid var(--border-color);
          border-radius: 10px;
        }
        .bf-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 0.83rem;
          min-width: 480px;
        }
        .bf-table th, .bf-table td {
          padding: 9px 11px;
          border-bottom: 1px solid var(--border-color);
          text-align: left;
          white-space: nowrap;
        }
        .bf-table th {
          background-color: var(--bg-page);
          color: var(--text-muted);
          font-weight: 700;
          font-size: 0.74rem;
          text-transform: uppercase;
        }
        .bf-table tr:last-child td {
          border-bottom: none;
        }
      `}</style>

      <div style={{ maxWidth: '1120px', margin: '0 auto', padding: '18px 0 40px' }}>
        <div className="bf-print-only">
          <h2 style={{ margin: 0 }}>{t('title')}</h2>
          <p style={{ margin: '4px 0 0', fontSize: '0.85rem', color: '#475569' }}>
            {t('subtitle')}
          </p>
        </div>

        {/* Header */}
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

            <div className="bf-no-print" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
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

        {/* 4 Method Tabs */}
        <div
          className="bf-no-print"
          role="tablist"
          aria-label={t('tabsAriaLabel')}
          style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '16px' }}
        >
          {(
            [
              { id: 'navy', label: t('methodNavy'), icon: Ruler },
              { id: 'army', label: t('methodArmy'), icon: Shield },
              { id: 'caliper', label: t('methodCaliper'), icon: Activity },
              { id: 'bmi', label: t('methodBmi'), icon: Scale },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = method === id;
            return (
              <button
                key={id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setMethod(id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                  padding: '10px 14px',
                  borderRadius: '10px',
                  border: active ? '1px solid #10b981' : '1px solid var(--border-color)',
                  backgroundColor: active ? 'rgba(16, 185, 129, 0.12)' : 'var(--bg-card)',
                  color: active ? '#059669' : 'var(--text-main)',
                  fontSize: '0.85rem',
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

        {/* Main Grid */}
        <div className="bf-grid-main">
          {/* Inputs */}
          <div style={cardStyle}>
            {/* Unit & Sex Toggles */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '10px',
                marginBottom: '14px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  padding: '3px',
                  borderRadius: '9px',
                  backgroundColor: 'var(--bg-page)',
                  border: '1px solid var(--border-color)',
                }}
              >
                {(['male', 'female'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => {
                      setSex(s);
                      setTargetBf(s === 'male' ? '14' : '21');
                    }}
                    style={{
                      flex: 1,
                      padding: '7px',
                      borderRadius: '6px',
                      border: 'none',
                      backgroundColor: sex === s ? 'var(--bg-card)' : 'transparent',
                      color: sex === s ? 'var(--text-main)' : 'var(--text-muted)',
                      fontWeight: 700,
                      fontSize: '0.8rem',
                      cursor: 'pointer',
                    }}
                  >
                    {s === 'male' ? t('sexMale') : t('sexFemale')}
                  </button>
                ))}
              </div>
              <div
                style={{
                  display: 'flex',
                  padding: '3px',
                  borderRadius: '9px',
                  backgroundColor: 'var(--bg-page)',
                  border: '1px solid var(--border-color)',
                }}
              >
                {(['metric', 'imperial'] as const).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => switchUnit(u)}
                    style={{
                      flex: 1,
                      padding: '7px',
                      borderRadius: '6px',
                      border: 'none',
                      backgroundColor: unit === u ? 'var(--bg-card)' : 'transparent',
                      color: unit === u ? 'var(--text-main)' : 'var(--text-muted)',
                      fontWeight: 700,
                      fontSize: '0.8rem',
                      cursor: 'pointer',
                    }}
                  >
                    {u === 'metric' ? t('unitMetric') : t('unitImperial')}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <label htmlFor="bf-age" style={labelStyle}>
                  {t('ageLabel')}
                </label>
                <input
                  id="bf-age"
                  type="number"
                  min="1"
                  max="120"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  style={inputStyle}
                />
              </div>
              <div>
                <label htmlFor="bf-weight" style={labelStyle}>
                  {t('weightLabel')} ({massUnit})
                </label>
                <input
                  id="bf-weight"
                  type="number"
                  min="0"
                  step="any"
                  value={unit === 'metric' ? weightKg : weightLbs}
                  onChange={(e) =>
                    unit === 'metric' ? setWeightKg(e.target.value) : setWeightLbs(e.target.value)
                  }
                  style={inputStyle}
                />
              </div>
            </div>

            {/* Height (Navy + BMI) */}
            {(method === 'navy' || method === 'bmi') && (
              <div style={{ marginTop: '12px' }}>
                {unit === 'metric' ? (
                  <div>
                    <label htmlFor="bf-height-cm" style={labelStyle}>
                      {t('heightLabel')} (cm)
                    </label>
                    <input
                      id="bf-height-cm"
                      type="number"
                      min="0"
                      step="any"
                      value={heightCm}
                      onChange={(e) => setHeightCm(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <div>
                      <label htmlFor="bf-height-ft" style={labelStyle}>
                        {t('heightLabel')} (ft)
                      </label>
                      <input
                        id="bf-height-ft"
                        type="number"
                        min="0"
                        value={heightFt}
                        onChange={(e) => setHeightFt(e.target.value)}
                        style={inputStyle}
                      />
                    </div>
                    <div>
                      <label htmlFor="bf-height-in" style={labelStyle}>
                        {t('heightLabel')} (in)
                      </label>
                      <input
                        id="bf-height-in"
                        type="number"
                        min="0"
                        step="any"
                        value={heightIn}
                        onChange={(e) => setHeightIn(e.target.value)}
                        style={inputStyle}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Navy circumference fields */}
            {method === 'navy' && (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: sex === 'female' ? 'repeat(3, minmax(0, 1fr))' : '1fr 1fr',
                  gap: '10px',
                  marginTop: '12px',
                }}
              >
                <div>
                  <label htmlFor="bf-neck" style={labelStyle}>
                    {t('neckLabel')} ({unit === 'metric' ? 'cm' : 'in'})
                  </label>
                  <input
                    id="bf-neck"
                    type="number"
                    min="0"
                    step="any"
                    value={unit === 'metric' ? neckCm : neckIn}
                    onChange={(e) =>
                      unit === 'metric' ? setNeckCm(e.target.value) : setNeckIn(e.target.value)
                    }
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label htmlFor="bf-waist" style={labelStyle}>
                    {t('waistLabel')} ({unit === 'metric' ? 'cm' : 'in'})
                  </label>
                  <input
                    id="bf-waist"
                    type="number"
                    min="0"
                    step="any"
                    value={unit === 'metric' ? waistCm : waistIn}
                    onChange={(e) =>
                      unit === 'metric' ? setWaistCm(e.target.value) : setWaistIn(e.target.value)
                    }
                    style={inputStyle}
                  />
                </div>
                {sex === 'female' && (
                  <div>
                    <label htmlFor="bf-hip" style={labelStyle}>
                      {t('hipLabel')} ({unit === 'metric' ? 'cm' : 'in'})
                    </label>
                    <input
                      id="bf-hip"
                      type="number"
                      min="0"
                      step="any"
                      value={unit === 'metric' ? hipCm : hipIn}
                      onChange={(e) =>
                        unit === 'metric' ? setHipCm(e.target.value) : setHipIn(e.target.value)
                      }
                      style={inputStyle}
                    />
                  </div>
                )}
              </div>
            )}

            {/* Army 2023 single-site abdomen */}
            {method === 'army' && (
              <div style={{ marginTop: '12px' }}>
                <label htmlFor="bf-army-waist" style={labelStyle}>
                  {t('abdomenCircLabel')} ({unit === 'metric' ? 'cm' : 'in'})
                </label>
                <input
                  id="bf-army-waist"
                  type="number"
                  min="0"
                  step="any"
                  value={unit === 'metric' ? waistCm : waistIn}
                  onChange={(e) =>
                    unit === 'metric' ? setWaistCm(e.target.value) : setWaistIn(e.target.value)
                  }
                  style={inputStyle}
                />
                <p style={{ margin: '6px 0 0', fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  {t('armyTapeTip')}
                </p>
              </div>
            )}

            {/* Caliper 3-site */}
            {method === 'caliper' && (
              <div style={{ marginTop: '12px' }}>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                    gap: '10px',
                  }}
                >
                  {sex === 'male' ? (
                    <>
                      <div>
                        <label htmlFor="bf-chest" style={labelStyle}>
                          {t('chestMmLabel')} (mm)
                        </label>
                        <input
                          id="bf-chest"
                          type="number"
                          min="0"
                          step="any"
                          value={chestMm}
                          onChange={(e) => setChestMm(e.target.value)}
                          style={inputStyle}
                        />
                      </div>
                      <div>
                        <label htmlFor="bf-abd-mm" style={labelStyle}>
                          {t('abdomenMmLabel')} (mm)
                        </label>
                        <input
                          id="bf-abd-mm"
                          type="number"
                          min="0"
                          step="any"
                          value={abdomenMm}
                          onChange={(e) => setAbdomenMm(e.target.value)}
                          style={inputStyle}
                        />
                      </div>
                    </>
                  ) : (
                    <>
                      <div>
                        <label htmlFor="bf-triceps" style={labelStyle}>
                          {t('tricepsMmLabel')} (mm)
                        </label>
                        <input
                          id="bf-triceps"
                          type="number"
                          min="0"
                          step="any"
                          value={tricepsMm}
                          onChange={(e) => setTricepsMm(e.target.value)}
                          style={inputStyle}
                        />
                      </div>
                      <div>
                        <label htmlFor="bf-supra" style={labelStyle}>
                          {t('suprailiacMmLabel')} (mm)
                        </label>
                        <input
                          id="bf-supra"
                          type="number"
                          min="0"
                          step="any"
                          value={suprailiacMm}
                          onChange={(e) => setSuprailiacMm(e.target.value)}
                          style={inputStyle}
                        />
                      </div>
                    </>
                  )}
                  <div>
                    <label htmlFor="bf-thigh" style={labelStyle}>
                      {t('thighMmLabel')} (mm)
                    </label>
                    <input
                      id="bf-thigh"
                      type="number"
                      min="0"
                      step="any"
                      value={thighMm}
                      onChange={(e) => setThighMm(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                </div>
                <p style={{ margin: '6px 0 0', fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  {sex === 'male' ? t('caliperMenTip') : t('caliperWomenTip')}
                </p>
              </div>
            )}

            {method === 'bmi' && (
              <p
                style={{
                  margin: '12px 0 0',
                  fontSize: '0.78rem',
                  color: 'var(--text-muted)',
                  lineHeight: 1.45,
                }}
              >
                {t('bmiNoTapeNote')}
              </p>
            )}
          </div>

          {/* Results */}
          <div style={cardStyle}>
            {!activeResult.valid ? (
              <div
                style={{
                  textAlign: 'center',
                  padding: '24px 14px',
                  color: 'var(--text-muted)',
                  fontSize: '0.88rem',
                }}
              >
                <AlertCircle
                  size={22}
                  style={{ marginBottom: '6px', color: '#d97706' }}
                  aria-hidden="true"
                />
                <p style={{ margin: '0 0 12px' }}>
                  {activeResult.errorKey === 'invalidWaistNeck'
                    ? t('errInvalidWaistNeck')
                    : activeResult.errorKey === 'invalidAge'
                      ? t('errInvalidAge')
                      : activeResult.errorKey === 'outOfRange'
                        ? t('errOutOfRange')
                        : t('errMissingInput')}
                </p>
                <button
                  type="button"
                  onClick={handleLoadExample}
                  style={{ ...btnSecondary, borderColor: '#10b981', color: '#059669' }}
                >
                  <Sparkles size={14} aria-hidden="true" />
                  {t('loadExampleBtn')}
                </button>
              </div>
            ) : (
              <>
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
                    <div style={{ ...labelStyle, marginBottom: '2px' }}>{t('bodyFatLabel')}</div>
                    <div
                      style={{
                        fontSize: '2.25rem',
                        fontWeight: 800,
                        color: 'var(--text-main)',
                        lineHeight: 1,
                      }}
                    >
                      {activeResult.bodyFatPct.toFixed(1)}%
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <span
                      style={{
                        display: 'inline-block',
                        padding: '5px 12px',
                        borderRadius: '999px',
                        fontSize: '0.8rem',
                        fontWeight: 700,
                        color: CATEGORY_COLORS[activeResult.category],
                        backgroundColor: `${CATEGORY_COLORS[activeResult.category]}1a`,
                        border: `1px solid ${CATEGORY_COLORS[activeResult.category]}55`,
                      }}
                    >
                      {categoryNames[activeResult.category]}
                    </span>
                    <div
                      style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px' }}
                    >
                      {methodNames[method]}
                    </div>
                  </div>
                </div>

                {/* ACE Color Gauge */}
                <div style={{ marginBottom: '16px' }}>
                  <div
                    style={{
                      position: 'relative',
                      height: '14px',
                      borderRadius: '999px',
                      overflow: 'hidden',
                      display: 'flex',
                    }}
                  >
                    {aceRanges.map((seg) => (
                      <div
                        key={seg.key}
                        style={{
                          width: `${((seg.max - seg.min) / totalSpan) * 100}%`,
                          backgroundColor: seg.color,
                          height: '100%',
                        }}
                        title={`${categoryNames[seg.key]} (${seg.min}%–${seg.max}%)`}
                      />
                    ))}
                    <div
                      style={{
                        position: 'absolute',
                        top: '-2px',
                        left: `${getGaugePositionPct(activeResult.bodyFatPct, sex)}%`,
                        transform: 'translateX(-50%)',
                        width: '4px',
                        height: '18px',
                        backgroundColor: '#0f172a',
                        border: '1px solid #ffffff',
                        borderRadius: '2px',
                      }}
                      aria-hidden="true"
                    />
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: '0.7rem',
                      color: 'var(--text-muted)',
                      marginTop: '4px',
                    }}
                  >
                    <span>{minScale}%</span>
                    <span>{categoryNames.athletes}</span>
                    <span>{categoryNames.fitness}</span>
                    <span>{categoryNames.average}</span>
                    <span>{maxScale}%+</span>
                  </div>
                </div>

                {/* Mass Breakdown */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                    gap: '10px',
                  }}
                >
                  <div
                    style={{
                      padding: '11px',
                      borderRadius: '10px',
                      backgroundColor: 'var(--bg-page)',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    <div style={labelStyle}>{t('fatMassLabel')}</div>
                    <strong style={{ fontSize: '1.05rem', color: '#dc2626' }}>
                      {currentMetric.weightKg > 0 ? fmtMass(activeResult.fatMassKg) : '—'}
                    </strong>
                  </div>
                  <div
                    style={{
                      padding: '11px',
                      borderRadius: '10px',
                      backgroundColor: 'var(--bg-page)',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    <div style={labelStyle}>{t('leanMassLabel')}</div>
                    <strong style={{ fontSize: '1.05rem', color: '#059669' }}>
                      {currentMetric.weightKg > 0 ? fmtMass(activeResult.leanMassKg) : '—'}
                    </strong>
                  </div>
                  <div
                    style={{
                      padding: '11px',
                      borderRadius: '10px',
                      backgroundColor: 'var(--bg-page)',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    <div style={labelStyle}>
                      {method === 'army'
                        ? t('armyMaxLabel')
                        : method === 'bmi'
                          ? 'BMI'
                          : t('bodyDensityLabel')}
                    </div>
                    <strong style={{ fontSize: '1.05rem', color: 'var(--text-main)' }}>
                      {method === 'army'
                        ? `${armyMax}% (${activeResult.bodyFatPct <= armyMax ? t('armyPass') : t('armyOver')})`
                        : method === 'bmi'
                          ? (activeResult.bmi?.toFixed(1) ?? '—')
                          : (activeResult.bodyDensity?.toFixed(4) ?? '—')}
                    </strong>
                  </div>
                </div>

                {/* Actions */}
                <div
                  className="bf-no-print"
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

                {/* Mandatory informational /disclaimer link */}
                <p
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    margin: '12px 0 0',
                    fontSize: '0.76rem',
                    color: 'var(--text-muted)',
                    lineHeight: 1.45,
                  }}
                >
                  <Info size={13} style={{ flexShrink: 0 }} aria-hidden="true" />
                  <span>
                    {t('disclaimerNote')}{' '}
                    <Link
                      href="/disclaimer"
                      prefetch={false}
                      style={{ color: '#059669', fontWeight: 600, textDecoration: 'underline' }}
                    >
                      {t('disclaimerLinkText')}
                    </Link>
                  </span>
                </p>
              </>
            )}
          </div>
        </div>

        {/* Target Body Fat Solver + Methods Comparison */}
        {activeResult.valid && currentMetric.weightKg > 0 && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
              gap: '16px',
              marginTop: '18px',
            }}
          >
            <div style={cardStyle}>
              <h2
                style={{
                  margin: '0 0 8px',
                  fontSize: '1.02rem',
                  fontWeight: 700,
                  color: 'var(--text-main)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '7px',
                }}
              >
                <Target size={16} color="#059669" aria-hidden="true" />
                {t('goalTitle')}
              </h2>
              <p style={{ margin: '0 0 12px', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                {t('goalSubtitle')}
              </p>
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: '8px',
                  marginBottom: '12px',
                }}
              >
                <input
                  aria-label={t('targetBfLabel')}
                  type="number"
                  min="4"
                  max="50"
                  step="0.5"
                  value={targetBf}
                  onChange={(e) => setTargetBf(e.target.value)}
                  style={{ ...inputStyle, width: '92px' }}
                />
                <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>%</span>
                {(sex === 'male' ? [10, 14, 18, 22] : [18, 21, 25, 29]).map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setTargetBf(String(val))}
                    style={{
                      ...btnSecondary,
                      padding: '5px 10px',
                      fontSize: '0.76rem',
                      borderColor: String(val) === targetBf ? '#10b981' : 'var(--border-color)',
                      color: String(val) === targetBf ? '#059669' : 'var(--text-main)',
                    }}
                  >
                    {val}%
                  </button>
                ))}
              </div>
              {targetResult.valid && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div
                    style={{
                      padding: '10px',
                      borderRadius: '9px',
                      backgroundColor: 'var(--bg-page)',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    <div style={labelStyle}>{t('targetWeightLabel')}</div>
                    <strong style={{ fontSize: '1.1rem', color: 'var(--text-main)' }}>
                      {fmtMass(targetResult.targetWeightKg)}
                    </strong>
                  </div>
                  <div
                    style={{
                      padding: '10px',
                      borderRadius: '9px',
                      backgroundColor: 'var(--bg-page)',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    <div style={labelStyle}>
                      {targetResult.deltaWeightKg <= 0
                        ? t('fatToLoseLabel')
                        : t('weightToGainLabel')}
                    </div>
                    <strong
                      style={{
                        fontSize: '1.1rem',
                        color: targetResult.deltaWeightKg <= 0 ? '#059669' : '#0284c7',
                      }}
                    >
                      {fmtMass(Math.abs(targetResult.deltaWeightKg))}
                    </strong>
                  </div>
                </div>
              )}
            </div>

            {validCount > 1 && (
              <div style={cardStyle}>
                <h2
                  style={{
                    margin: '0 0 10px',
                    fontSize: '1.02rem',
                    fontWeight: 700,
                    color: 'var(--text-main)',
                  }}
                >
                  {t('compareTitle')}
                </h2>
                <div className="bf-table-wrap">
                  <table className="bf-table" style={{ minWidth: '340px' }}>
                    <thead>
                      <tr>
                        <th>{t('colMethod')}</th>
                        <th>%</th>
                        <th>{t('colCategory')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(['navy', 'army', 'caliper', 'bmi'] as const).map((key) => {
                        const r = allResults[key];
                        if (!r.valid) return null;
                        return (
                          <tr key={key}>
                            <td style={{ fontWeight: key === method ? 700 : 500 }}>
                              {methodNames[key]}
                            </td>
                            <td style={{ fontWeight: 700 }}>{r.bodyFatPct.toFixed(1)}%</td>
                            <td style={{ color: CATEGORY_COLORS[r.category], fontWeight: 600 }}>
                              {categoryNames[r.category]}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Reference Charts */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
            gap: '16px',
            marginTop: '18px',
          }}
        >
          <div style={cardStyle}>
            <h2
              style={{
                margin: '0 0 10px',
                fontSize: '1.02rem',
                fontWeight: 700,
                color: 'var(--text-main)',
              }}
            >
              {t('aceChartTitle')}
            </h2>
            <div className="bf-table-wrap">
              <table className="bf-table" style={{ minWidth: '320px' }}>
                <thead>
                  <tr>
                    <th>{t('colCategory')}</th>
                    <th>{t('sexMale')}</th>
                    <th>{t('sexFemale')}</th>
                  </tr>
                </thead>
                <tbody>
                  {(['essential', 'athletes', 'fitness', 'average', 'obese'] as const).map(
                    (cat, idx) => {
                      const mSeg = ACE_RANGES.male[idx];
                      const fSeg = ACE_RANGES.female[idx];
                      return (
                        <tr key={cat}>
                          <td style={{ color: CATEGORY_COLORS[cat], fontWeight: 700 }}>
                            {categoryNames[cat]}
                          </td>
                          <td>{cat === 'obese' ? '25%+' : `${mSeg.min}% – ${mSeg.max}%`}</td>
                          <td>{cat === 'obese' ? '32%+' : `${fSeg.min}% – ${fSeg.max}%`}</td>
                        </tr>
                      );
                    }
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div style={cardStyle}>
            <h2
              style={{
                margin: '0 0 10px',
                fontSize: '1.02rem',
                fontWeight: 700,
                color: 'var(--text-main)',
              }}
            >
              {t('idealAgeChartTitle')}
            </h2>
            <div className="bf-table-wrap">
              <table className="bf-table" style={{ minWidth: '320px' }}>
                <thead>
                  <tr>
                    <th>{t('colAgeGroup')}</th>
                    <th>{t('sexMale')}</th>
                    <th>{t('sexFemale')}</th>
                  </tr>
                </thead>
                <tbody>
                  {IDEAL_BY_AGE.map((row) => (
                    <tr key={row.ageGroup}>
                      <td style={{ fontWeight: 600 }}>{row.ageGroup}</td>
                      <td>{row.male}</td>
                      <td>{row.female}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Next Step Health Cluster */}
        <div className="bf-no-print">
          <NextStepTools currentSlug="body-fat-percentage-calculator" />
        </div>

        {/* Unique Technical SEO Content + 8 FAQs + BreadcrumbList */}
        <div className="bf-no-print">
          <ToolSeoContent
            toolSlug="body-fat-percentage-calculator"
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
