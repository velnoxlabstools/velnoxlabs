'use client';

import React, { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import { NextStepTools } from '@/features/tools/sections/NextStepTools';
import {
  Activity,
  ArrowRight,
  Calculator,
  Check,
  Clock,
  Copy,
  Droplets,
  ShieldCheck,
  Sun,
} from 'lucide-react';

type UnitSystem = 'metric' | 'imperial';
type Gender = 'male' | 'female';
type ClimateKey = 'temperate' | 'warm' | 'hot';

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

function calculateHydration(
  weightKg: number,
  heightCm: number,
  age: number,
  gender: Gender,
  exerciseMinutes: number,
  climate: ClimateKey
) {
  // Age-adjusted ml/kg baseline (35 ml/kg for 19-54, 30 ml/kg for 55+, 40 ml/kg for youth <=18)
  let mlPerKg = 35;
  if (age <= 18) mlPerKg = 40;
  else if (age >= 55) mlPerKg = 30;

  const genderFactor = gender === 'male' ? 1.03 : 0.97;
  // Mild height adjustment around 170cm reference
  const heightAdjustmentMl = (heightCm - 170) * 4;
  const baseMl = Math.max(1200, weightKg * mlPerKg * genderFactor + heightAdjustmentMl);

  // Add ~12 ml per minute of exercise (350ml per 30 min)
  const exerciseMl = exerciseMinutes * 12;

  const climateFactor = climate === 'hot' ? 1.15 : climate === 'warm' ? 1.07 : 1.0;
  const totalFluidsMl = Math.round((baseMl + exerciseMl) * climateFactor);

  // ~80% from drinking water/beverages, ~20% from water-rich foods (NASEM guideline)
  const drinkingWaterMl = Math.round(totalFluidsMl * 0.8);
  const foodHydrationMl = totalFluidsMl - drinkingWaterMl;

  const litres = (drinkingWaterMl / 1000).toFixed(2);
  const totalLitres = (totalFluidsMl / 1000).toFixed(2);
  const oz = Math.round(drinkingWaterMl / 29.5735);
  const glasses250 = Math.round(drinkingWaterMl / 250);
  const bottles500 = (drinkingWaterMl / 500).toFixed(1);

  return {
    totalFluidsMl,
    drinkingWaterMl,
    foodHydrationMl,
    litres,
    totalLitres,
    oz,
    glasses250,
    bottles500,
    schedule: {
      wakeUp: Math.round(drinkingWaterMl * 0.18),
      midMorning: Math.round(drinkingWaterMl * 0.22),
      afternoon: Math.round(drinkingWaterMl * 0.28),
      workout: Math.round(drinkingWaterMl * 0.2),
      evening: Math.round(drinkingWaterMl * 0.12),
    },
  };
}

const REFERENCE_WEIGHTS_KG = [50, 60, 70, 80, 90, 100];

export default function WaterIntakeCalculatorPage() {
  const t = useTranslations('ToolUI.waterIntakeCalculator');

  const [unit, setUnit] = useState<UnitSystem>('metric');
  const [gender, setGender] = useState<Gender>('male');
  const [age, setAge] = useState('28');
  const [weightKg, setWeightKg] = useState('70');
  const [heightCm, setHeightCm] = useState('175');
  const [weightLbs, setWeightLbs] = useState('154');
  const [heightFt, setHeightFt] = useState('5');
  const [heightIn, setHeightIn] = useState('9');
  const [exerciseMin, setExerciseMin] = useState<number>(30);
  const [climate, setClimate] = useState<ClimateKey>('temperate');
  const [copied, setCopied] = useState(false);

  const handleUnitChange = (nextUnit: UnitSystem) => {
    if (nextUnit === unit) return;
    if (nextUnit === 'imperial') {
      const kg = parseFloat(weightKg) || 70;
      const cm = parseFloat(heightCm) || 175;
      const totalIn = cm / 2.54;
      setWeightLbs(Math.round(kg / 0.453592).toString());
      setHeightFt(Math.floor(totalIn / 12).toString());
      setHeightIn(Math.round(totalIn % 12).toString());
    } else {
      const lbs = parseFloat(weightLbs) || 154;
      const totalIn = (parseFloat(heightFt) || 5) * 12 + (parseFloat(heightIn) || 9);
      setWeightKg(Math.round(lbs * 0.453592).toString());
      setHeightCm(Math.round(totalIn * 2.54).toString());
    }
    setUnit(nextUnit);
  };

  const results = useMemo(() => {
    const safeAge = clamp(parseFloat(age) || 28, 8, 100);
    const safeWeightKg =
      unit === 'metric'
        ? clamp(parseFloat(weightKg) || 70, 20, 250)
        : clamp((parseFloat(weightLbs) || 154) * 0.453592, 20, 250);
    const safeHeightCm =
      unit === 'metric'
        ? clamp(parseFloat(heightCm) || 175, 100, 240)
        : clamp(((parseFloat(heightFt) || 5) * 12 + (parseFloat(heightIn) || 9)) * 2.54, 100, 240);

    return calculateHydration(safeWeightKg, safeHeightCm, safeAge, gender, exerciseMin, climate);
  }, [age, unit, weightKg, weightLbs, heightCm, heightFt, heightIn, gender, exerciseMin, climate]);

  const handleCopy = async () => {
    const summary = [
      t('title'),
      `${t('dailyDrinkTargetLabel')}: ${results.litres} L (${results.oz} fl oz / ${results.glasses250} × 250ml)`,
      `${t('totalFluidsLabel')}: ${results.totalLitres} L`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const cardStyle: React.CSSProperties = {
    background: 'var(--bg-card)',
    border: '1px solid var(--border-color)',
    borderRadius: '18px',
    padding: '24px',
  };

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '11px 14px',
    borderRadius: '10px',
    border: '1px solid var(--border-color)',
    background: 'var(--bg-main)',
    color: 'var(--text-main)',
    fontSize: '0.98rem',
    outline: 'none',
  };

  return (
    <GlobalContainer>
      <div style={{ paddingTop: '36px', paddingBottom: '64px' }}>
        <SectionHeading title={t('title')} subtitle={t('subtitle')} align="center" />

        {/* Quick Unit & Gender Toggle */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: '12px',
            marginTop: '24px',
            marginBottom: '24px',
          }}
        >
          <div
            style={{
              display: 'inline-flex',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              borderRadius: '12px',
              padding: '4px',
            }}
          >
            {(['metric', 'imperial'] as UnitSystem[]).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => handleUnitChange(u)}
                style={{
                  padding: '8px 16px',
                  borderRadius: '8px',
                  border: 'none',
                  cursor: 'pointer',
                  fontWeight: 600,
                  fontSize: '0.9rem',
                  background: unit === u ? 'var(--primary)' : 'transparent',
                  color: unit === u ? '#ffffff' : 'var(--text-muted)',
                }}
              >
                {u === 'metric' ? t('metricUnit') : t('imperialUnit')}
              </button>
            ))}
          </div>

          <div
            style={{
              display: 'inline-flex',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              borderRadius: '12px',
              padding: '4px',
            }}
          >
            {(['male', 'female'] as Gender[]).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGender(g)}
                style={{
                  padding: '8px 16px',
                  borderRadius: '8px',
                  border: 'none',
                  cursor: 'pointer',
                  fontWeight: 600,
                  fontSize: '0.9rem',
                  background: gender === g ? '#0ea5e9' : 'transparent',
                  color: gender === g ? '#ffffff' : 'var(--text-muted)',
                }}
              >
                {g === 'male' ? t('male') : t('female')}
              </button>
            ))}
          </div>
        </div>

        {/* Main Grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
            gap: '24px',
            alignItems: 'start',
          }}
        >
          {/* Left: Inputs */}
          <div style={cardStyle}>
            <div
              style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '20px' }}
            >
              <Calculator size={20} color="#38bdf8" />
              <h2
                style={{
                  fontSize: '1.15rem',
                  fontWeight: 700,
                  color: 'var(--text-main)',
                  margin: 0,
                }}
              >
                {t('inputTitle')}
              </h2>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '14px',
                marginBottom: '16px',
              }}
            >
              <div>
                <label
                  style={{
                    display: 'block',
                    fontSize: '0.85rem',
                    color: 'var(--text-muted)',
                    marginBottom: '6px',
                  }}
                >
                  {t('ageLabel')}
                </label>
                <input
                  type="number"
                  min={8}
                  max={100}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  style={inputStyle}
                />
              </div>

              {unit === 'metric' ? (
                <div>
                  <label
                    style={{
                      display: 'block',
                      fontSize: '0.85rem',
                      color: 'var(--text-muted)',
                      marginBottom: '6px',
                    }}
                  >
                    {t('weightKgLabel')}
                  </label>
                  <input
                    type="number"
                    min={20}
                    max={250}
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value)}
                    style={inputStyle}
                  />
                </div>
              ) : (
                <div>
                  <label
                    style={{
                      display: 'block',
                      fontSize: '0.85rem',
                      color: 'var(--text-muted)',
                      marginBottom: '6px',
                    }}
                  >
                    {t('weightLbsLabel')}
                  </label>
                  <input
                    type="number"
                    min={44}
                    max={550}
                    value={weightLbs}
                    onChange={(e) => setWeightLbs(e.target.value)}
                    style={inputStyle}
                  />
                </div>
              )}
            </div>

            {unit === 'metric' ? (
              <div style={{ marginBottom: '16px' }}>
                <label
                  style={{
                    display: 'block',
                    fontSize: '0.85rem',
                    color: 'var(--text-muted)',
                    marginBottom: '6px',
                  }}
                >
                  {t('heightCmLabel')}
                </label>
                <input
                  type="number"
                  min={100}
                  max={240}
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                  style={inputStyle}
                />
              </div>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '12px',
                  marginBottom: '16px',
                }}
              >
                <div>
                  <label
                    style={{
                      display: 'block',
                      fontSize: '0.85rem',
                      color: 'var(--text-muted)',
                      marginBottom: '6px',
                    }}
                  >
                    {t('heightFtLabel')}
                  </label>
                  <input
                    type="number"
                    min={3}
                    max={8}
                    value={heightFt}
                    onChange={(e) => setHeightFt(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label
                    style={{
                      display: 'block',
                      fontSize: '0.85rem',
                      color: 'var(--text-muted)',
                      marginBottom: '6px',
                    }}
                  >
                    {t('heightInLabel')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={11}
                    value={heightIn}
                    onChange={(e) => setHeightIn(e.target.value)}
                    style={inputStyle}
                  />
                </div>
              </div>
            )}

            {/* Exercise Duration */}
            <div style={{ marginBottom: '18px' }}>
              <label
                style={{
                  display: 'block',
                  fontSize: '0.85rem',
                  color: 'var(--text-muted)',
                  marginBottom: '8px',
                }}
              >
                {t('exerciseLabel')}
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '6px' }}>
                {[0, 30, 45, 60, 90].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setExerciseMin(mins)}
                    style={{
                      padding: '10px 4px',
                      borderRadius: '10px',
                      border:
                        exerciseMin === mins
                          ? '1px solid #0ea5e9'
                          : '1px solid var(--border-color)',
                      background:
                        exerciseMin === mins ? 'rgba(14, 165, 233, 0.14)' : 'var(--bg-main)',
                      color: 'var(--text-main)',
                      fontWeight: 700,
                      fontSize: '0.85rem',
                      cursor: 'pointer',
                    }}
                  >
                    {mins}
                    {t('minShort')}
                  </button>
                ))}
              </div>
            </div>

            {/* Climate */}
            <div>
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '0.85rem',
                  color: 'var(--text-muted)',
                  marginBottom: '8px',
                }}
              >
                <Sun size={15} color="#fbbf24" />
                <span>{t('climateLabel')}</span>
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                {(['temperate', 'warm', 'hot'] as ClimateKey[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setClimate(key)}
                    style={{
                      padding: '10px 8px',
                      borderRadius: '10px',
                      border:
                        climate === key ? '1px solid #10b981' : '1px solid var(--border-color)',
                      background: climate === key ? 'rgba(16, 185, 129, 0.14)' : 'var(--bg-main)',
                      color: 'var(--text-main)',
                      fontWeight: 600,
                      fontSize: '0.84rem',
                      cursor: 'pointer',
                    }}
                  >
                    {t(`climate_${key}`)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Hydration Results */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div style={cardStyle}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '18px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <Droplets size={20} color="#38bdf8" />
                  <h2
                    style={{
                      fontSize: '1.15rem',
                      fontWeight: 700,
                      color: 'var(--text-main)',
                      margin: 0,
                    }}
                  >
                    {t('resultsTitle')}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={handleCopy}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '7px 12px',
                    borderRadius: '8px',
                    border: '1px solid var(--border-color)',
                    background: 'var(--bg-main)',
                    color: copied ? '#34d399' : 'var(--text-main)',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  {copied ? t('copied') : t('copyResult')}
                </button>
              </div>

              {/* 3 Main Output Cards */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                  gap: '12px',
                  marginBottom: '18px',
                }}
              >
                <div
                  style={{
                    padding: '16px',
                    borderRadius: '14px',
                    background: 'rgba(14, 165, 233, 0.12)',
                    border: '1px solid rgba(14, 165, 233, 0.38)',
                  }}
                >
                  <div
                    style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '4px' }}
                  >
                    {t('dailyDrinkTargetLabel')}
                  </div>
                  <div style={{ fontSize: '1.9rem', fontWeight: 800, color: '#38bdf8' }}>
                    {results.litres} L
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                    {results.drinkingWaterMl} ml / {results.oz} fl oz
                  </div>
                </div>

                <div
                  style={{
                    padding: '16px',
                    borderRadius: '14px',
                    background: 'rgba(16, 185, 129, 0.1)',
                    border: '1px solid rgba(16, 185, 129, 0.3)',
                  }}
                >
                  <div
                    style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '4px' }}
                  >
                    {t('glassesBottlesLabel')}
                  </div>
                  <div style={{ fontSize: '1.55rem', fontWeight: 800, color: '#34d399' }}>
                    {results.glasses250} {t('glassesUnit')}
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                    ≈ {results.bottles500} × 500ml {t('bottlesUnit')}
                  </div>
                </div>

                <div
                  style={{
                    padding: '16px',
                    borderRadius: '14px',
                    background: 'var(--bg-main)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div
                    style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '4px' }}
                  >
                    {t('totalFluidsLabel')}
                  </div>
                  <div style={{ fontSize: '1.55rem', fontWeight: 800, color: 'var(--text-main)' }}>
                    {results.totalLitres} L
                  </div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    {t('includesFoodNote', { foodMl: results.foodHydrationMl })}
                  </div>
                </div>
              </div>

              {/* Daily Schedule */}
              <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '16px' }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    marginBottom: '10px',
                    fontWeight: 700,
                    color: 'var(--text-main)',
                  }}
                >
                  <Clock size={17} color="#38bdf8" />
                  <span>{t('scheduleTitle')}</span>
                </div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(115px, 1fr))',
                    gap: '8px',
                  }}
                >
                  {(
                    [
                      ['sched_wakeUp', results.schedule.wakeUp],
                      ['sched_midMorning', results.schedule.midMorning],
                      ['sched_afternoon', results.schedule.afternoon],
                      ['sched_workout', results.schedule.workout],
                      ['sched_evening', results.schedule.evening],
                    ] as const
                  ).map(([key, ml]) => (
                    <div
                      key={key}
                      style={{
                        padding: '10px',
                        borderRadius: '10px',
                        background: 'var(--bg-main)',
                        border: '1px solid var(--border-color)',
                        textAlign: 'center',
                      }}
                    >
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                        {t(key)}
                      </div>
                      <div style={{ fontSize: '1rem', fontWeight: 700, color: '#38bdf8' }}>
                        {ml} ml
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Cross Links */}
            <div
              style={{
                ...cardStyle,
                padding: '16px 20px',
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '10px',
              }}
            >
              <span style={{ fontSize: '0.86rem', color: 'var(--text-main)' }}>
                {t('crossLinkPrompt')}
              </span>
              <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap' }}>
                <Link
                  prefetch={false}
                  href="/tools/tdee-bmr-calculator"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '0.85rem',
                    fontWeight: 700,
                    color: '#38bdf8',
                    textDecoration: 'none',
                  }}
                >
                  {t('tdeeLinkCta')} <ArrowRight size={14} />
                </Link>
                <Link
                  prefetch={false}
                  href="/tools/bmi-calculator"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '0.85rem',
                    fontWeight: 700,
                    color: '#34d399',
                    textDecoration: 'none',
                  }}
                >
                  {t('bmiLinkCta')} <ArrowRight size={14} />
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Weight-to-Water Reference Table */}
        <div style={{ ...cardStyle, marginTop: '28px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px' }}>
            <Activity size={20} color="#38bdf8" />
            <h2
              style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-main)', margin: 0 }}
            >
              {t('weightTableTitle')}
            </h2>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                textAlign: 'left',
                fontSize: '0.92rem',
              }}
            >
              <thead>
                <tr
                  style={{
                    borderBottom: '1px solid var(--border-color)',
                    color: 'var(--text-muted)',
                  }}
                >
                  <th style={{ padding: '12px' }}>{t('tableColWeight')}</th>
                  <th style={{ padding: '12px' }}>{t('tableColBaseWater')}</th>
                  <th style={{ padding: '12px' }}>{t('tableColActiveWater')}</th>
                  <th style={{ padding: '12px' }}>{t('tableColOz')}</th>
                </tr>
              </thead>
              <tbody>
                {REFERENCE_WEIGHTS_KG.map((kg) => {
                  const baseL = ((kg * 35 * 0.8) / 1000).toFixed(2);
                  const activeL = (((kg * 35 + 360) * 0.8) / 1000).toFixed(2);
                  const ozVal = Math.round((kg * 35 * 0.8) / 29.5735);
                  return (
                    <tr key={kg} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '12px', fontWeight: 700, color: 'var(--text-main)' }}>
                        {kg} kg ({Math.round(kg / 0.453592)} lbs)
                      </td>
                      <td style={{ padding: '12px', fontWeight: 700, color: '#38bdf8' }}>
                        {baseL} L
                      </td>
                      <td style={{ padding: '12px', color: '#34d399', fontWeight: 600 }}>
                        {activeL} L
                      </td>
                      <td style={{ padding: '12px', color: 'var(--text-muted)' }}>{ozVal} fl oz</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* YMYL Medical Disclaimer */}
        <div
          style={{
            marginTop: '24px',
            padding: '16px 20px',
            borderRadius: '14px',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '12px',
          }}
        >
          <ShieldCheck size={20} color="#34d399" style={{ flexShrink: 0, marginTop: '2px' }} />
          <p
            style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-muted)', lineHeight: 1.6 }}
          >
            {t('medicalDisclaimer')}
          </p>
        </div>

        {/* SEO Content & FAQs */}
        <div style={{ marginTop: '28px' }}>
          <NextStepTools currentSlug="water-intake-calculator" />
          <ToolSeoContent
            includeBreadcrumb
            toolSlug="water-intake-calculator"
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
            ]}
          />
        </div>
      </div>
    </GlobalContainer>
  );
}
