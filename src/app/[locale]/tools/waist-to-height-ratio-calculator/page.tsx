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
  Copy,
  Ruler,
  Scale,
  ShieldCheck,
} from 'lucide-react';

type UnitSystem = 'metric' | 'imperial';
type Gender = 'male' | 'female';
type WhtrZoneKey = 'verySlim' | 'slim' | 'healthy' | 'overweight' | 'highRisk';
type BfCategoryKey = 'essential' | 'athletes' | 'fitness' | 'average' | 'obese';

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

function getWhtrZone(whtr: number): {
  key: WhtrZoneKey;
  color: string;
  bg: string;
  border: string;
} {
  if (whtr < 0.35) {
    return {
      key: 'verySlim',
      color: '#60a5fa',
      bg: 'rgba(59, 130, 246, 0.12)',
      border: 'rgba(59, 130, 246, 0.35)',
    };
  }
  if (whtr < 0.43) {
    return {
      key: 'slim',
      color: '#38bdf8',
      bg: 'rgba(56, 189, 248, 0.12)',
      border: 'rgba(56, 189, 248, 0.35)',
    };
  }
  if (whtr < 0.5) {
    return {
      key: 'healthy',
      color: '#34d399',
      bg: 'rgba(16, 185, 129, 0.14)',
      border: 'rgba(16, 185, 129, 0.4)',
    };
  }
  if (whtr < 0.6) {
    return {
      key: 'overweight',
      color: '#fbbf24',
      bg: 'rgba(251, 191, 36, 0.12)',
      border: 'rgba(251, 191, 36, 0.38)',
    };
  }
  return {
    key: 'highRisk',
    color: '#f87171',
    bg: 'rgba(248, 113, 113, 0.14)',
    border: 'rgba(248, 113, 113, 0.4)',
  };
}

function getBodyFatCategory(bf: number, gender: Gender): BfCategoryKey {
  if (gender === 'male') {
    if (bf < 6) return 'essential';
    if (bf < 14) return 'athletes';
    if (bf < 18) return 'fitness';
    if (bf < 25) return 'average';
    return 'obese';
  }
  if (bf < 14) return 'essential';
  if (bf < 21) return 'athletes';
  if (bf < 25) return 'fitness';
  if (bf < 32) return 'average';
  return 'obese';
}

export default function WaistToHeightBodyFatPage() {
  const t = useTranslations('ToolUI.waistToHeightCalculator');

  const [unit, setUnit] = useState<UnitSystem>('metric');
  const [gender, setGender] = useState<Gender>('male');
  const [age, setAge] = useState('30');
  const [heightCm, setHeightCm] = useState('175');
  const [waistCm, setWaistCm] = useState('82');
  const [neckCm, setNeckCm] = useState('38');
  const [hipCm, setHipCm] = useState('95');
  const [weightKg, setWeightKg] = useState('74');

  const [heightFt, setHeightFt] = useState('5');
  const [heightIn, setHeightIn] = useState('9');
  const [waistIn, setWaistIn] = useState('32.3');
  const [neckIn, setNeckIn] = useState('15.0');
  const [hipIn, setHipIn] = useState('37.4');
  const [weightLbs, setWeightLbs] = useState('163');
  const [copied, setCopied] = useState(false);

  const handleUnitChange = (nextUnit: UnitSystem) => {
    if (nextUnit === unit) return;
    if (nextUnit === 'imperial') {
      const hCm = parseFloat(heightCm) || 175;
      const totalIn = hCm / 2.54;
      setHeightFt(Math.floor(totalIn / 12).toString());
      setHeightIn(Math.round(totalIn % 12).toString());
      setWaistIn(((parseFloat(waistCm) || 82) / 2.54).toFixed(1));
      setNeckIn(((parseFloat(neckCm) || 38) / 2.54).toFixed(1));
      setHipIn(((parseFloat(hipCm) || 95) / 2.54).toFixed(1));
      setWeightLbs(Math.round((parseFloat(weightKg) || 74) / 0.453592).toString());
    } else {
      const totalIn = (parseFloat(heightFt) || 5) * 12 + (parseFloat(heightIn) || 9);
      setHeightCm(Math.round(totalIn * 2.54).toString());
      setWaistCm(Math.round((parseFloat(waistIn) || 32.3) * 2.54).toString());
      setNeckCm(Math.round((parseFloat(neckIn) || 15.0) * 2.54).toString());
      setHipCm(Math.round((parseFloat(hipIn) || 37.4) * 2.54).toString());
      setWeightKg(Math.round((parseFloat(weightLbs) || 163) * 0.453592).toString());
    }
    setUnit(nextUnit);
  };

  const results = useMemo(() => {
    const safeAge = clamp(parseFloat(age) || 30, 10, 100);
    const hCm =
      unit === 'metric'
        ? clamp(parseFloat(heightCm) || 175, 100, 240)
        : clamp(((parseFloat(heightFt) || 5) * 12 + (parseFloat(heightIn) || 9)) * 2.54, 100, 240);
    const wCm =
      unit === 'metric'
        ? clamp(parseFloat(waistCm) || 82, 40, 200)
        : clamp((parseFloat(waistIn) || 32.3) * 2.54, 40, 200);
    const nCm =
      unit === 'metric'
        ? clamp(parseFloat(neckCm) || 38, 20, 80)
        : clamp((parseFloat(neckIn) || 15) * 2.54, 20, 80);
    const hpCm =
      unit === 'metric'
        ? clamp(parseFloat(hipCm) || 95, 50, 200)
        : clamp((parseFloat(hipIn) || 37.4) * 2.54, 50, 200);
    const wtKg =
      unit === 'metric'
        ? clamp(parseFloat(weightKg) || 74, 25, 300)
        : clamp((parseFloat(weightLbs) || 163) * 0.453592, 25, 300);

    const whtr = wCm / hCm;
    const zone = getWhtrZone(whtr);

    // Ideal waist size range: 0.40 to 0.49 of height (NICE healthy threshold < 0.50)
    const idealMinCm = Math.round(hCm * 0.4);
    const idealMaxCm = Math.round(hCm * 0.49);
    const idealMinIn = (idealMinCm / 2.54).toFixed(1);
    const idealMaxIn = (idealMaxCm / 2.54).toFixed(1);

    // US Navy Body Fat % (metric cm formula)
    let rawBf = 18;
    if (gender === 'male') {
      const diff = Math.max(2, wCm - nCm);
      rawBf = 495 / (1.0324 - 0.19077 * Math.log10(diff) + 0.15456 * Math.log10(hCm)) - 450;
    } else {
      const diff = Math.max(2, wCm + hpCm - nCm);
      rawBf = 495 / (1.29579 - 0.35004 * Math.log10(diff) + 0.221 * Math.log10(hCm)) - 450;
    }

    const bodyFatPct = clamp(Number(rawBf.toFixed(1)), 3, 60);
    const bfCategory = getBodyFatCategory(bodyFatPct, gender);
    const fatMassKg = Number(((wtKg * bodyFatPct) / 100).toFixed(1));
    const leanMassKg = Number((wtKg - fatMassKg).toFixed(1));
    const fatMassLbs = Number((fatMassKg / 0.453592).toFixed(1));
    const leanMassLbs = Number((leanMassKg / 0.453592).toFixed(1));

    // Scale marker position (0.30 to 0.70 mapped to 0% - 100%)
    const markerPct = clamp(((whtr - 0.3) / 0.4) * 100, 2, 98);

    return {
      safeAge,
      whtr: whtr.toFixed(2),
      zone,
      idealMinCm,
      idealMaxCm,
      idealMinIn,
      idealMaxIn,
      bodyFatPct,
      bfCategory,
      fatMassKg,
      leanMassKg,
      fatMassLbs,
      leanMassLbs,
      markerPct,
    };
  }, [
    age,
    unit,
    gender,
    heightCm,
    waistCm,
    neckCm,
    hipCm,
    weightKg,
    heightFt,
    heightIn,
    waistIn,
    neckIn,
    hipIn,
    weightLbs,
  ]);

  const handleCopy = async () => {
    const summary = [
      t('title'),
      `${t('whtrResultLabel')}: ${results.whtr} (${t(`zone_${results.zone.key}`)})`,
      `${t('idealWaistLabel')}: ${
        unit === 'metric'
          ? `${results.idealMinCm}–${results.idealMaxCm} cm`
          : `${results.idealMinIn}–${results.idealMaxIn} in`
      }`,
      `${t('bodyFatResultLabel')}: ${results.bodyFatPct}% (${t(`bfCat_${results.bfCategory}`)})`,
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
                  background: gender === g ? '#10b981' : 'transparent',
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
          {/* Left: Body Measurements */}
          <div style={cardStyle}>
            <div
              style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '20px' }}
            >
              <Ruler size={20} color="#60a5fa" />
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
                  min={10}
                  max={100}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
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
                  {unit === 'metric' ? t('weightKgLabel') : t('weightLbsLabel')}
                </label>
                {unit === 'metric' ? (
                  <input
                    type="number"
                    min={25}
                    max={300}
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value)}
                    style={inputStyle}
                  />
                ) : (
                  <input
                    type="number"
                    min={55}
                    max={660}
                    value={weightLbs}
                    onChange={(e) => setWeightLbs(e.target.value)}
                    style={inputStyle}
                  />
                )}
              </div>
            </div>

            {unit === 'metric' ? (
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
                <div>
                  <label
                    style={{
                      display: 'block',
                      fontSize: '0.85rem',
                      color: 'var(--text-muted)',
                      marginBottom: '6px',
                    }}
                  >
                    {t('waistCmLabel')}
                  </label>
                  <input
                    type="number"
                    min={40}
                    max={200}
                    value={waistCm}
                    onChange={(e) => setWaistCm(e.target.value)}
                    style={inputStyle}
                  />
                </div>
              </div>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr 1.2fr',
                  gap: '10px',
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
                <div>
                  <label
                    style={{
                      display: 'block',
                      fontSize: '0.85rem',
                      color: 'var(--text-muted)',
                      marginBottom: '6px',
                    }}
                  >
                    {t('waistInLabel')}
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min={18}
                    max={80}
                    value={waistIn}
                    onChange={(e) => setWaistIn(e.target.value)}
                    style={inputStyle}
                  />
                </div>
              </div>
            )}

            {/* Neck & Hip (Navy Body Fat Inputs) */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: gender === 'female' ? '1fr 1fr' : '1fr',
                gap: '14px',
                marginBottom: '14px',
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
                  {unit === 'metric' ? t('neckCmLabel') : t('neckInLabel')}
                </label>
                {unit === 'metric' ? (
                  <input
                    type="number"
                    min={20}
                    max={80}
                    value={neckCm}
                    onChange={(e) => setNeckCm(e.target.value)}
                    style={inputStyle}
                  />
                ) : (
                  <input
                    type="number"
                    step="0.1"
                    min={8}
                    max={32}
                    value={neckIn}
                    onChange={(e) => setNeckIn(e.target.value)}
                    style={inputStyle}
                  />
                )}
              </div>

              {gender === 'female' && (
                <div>
                  <label
                    style={{
                      display: 'block',
                      fontSize: '0.85rem',
                      color: 'var(--text-muted)',
                      marginBottom: '6px',
                    }}
                  >
                    {unit === 'metric' ? t('hipCmLabel') : t('hipInLabel')}
                  </label>
                  {unit === 'metric' ? (
                    <input
                      type="number"
                      min={50}
                      max={200}
                      value={hipCm}
                      onChange={(e) => setHipCm(e.target.value)}
                      style={inputStyle}
                    />
                  ) : (
                    <input
                      type="number"
                      step="0.1"
                      min={20}
                      max={80}
                      value={hipIn}
                      onChange={(e) => setHipIn(e.target.value)}
                      style={inputStyle}
                    />
                  )}
                </div>
              )}
            </div>

            <div
              style={{
                padding: '12px 14px',
                borderRadius: '10px',
                background: 'var(--bg-main)',
                border: '1px solid var(--border-color)',
                fontSize: '0.82rem',
                color: 'var(--text-muted)',
                lineHeight: 1.5,
              }}
            >
              {t('measureTip')}
            </div>
          </div>

          {/* Right: Results */}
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
                  <Calculator size={20} color="#34d399" />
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

              {/* WHtR + Ideal Waist + Body Fat Cards */}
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
                    background: results.zone.bg,
                    border: `1px solid ${results.zone.border}`,
                  }}
                >
                  <div
                    style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '4px' }}
                  >
                    {t('whtrResultLabel')}
                  </div>
                  <div style={{ fontSize: '1.85rem', fontWeight: 800, color: results.zone.color }}>
                    {results.whtr}
                  </div>
                  <div style={{ fontSize: '0.78rem', fontWeight: 700, color: results.zone.color }}>
                    {t(`zone_${results.zone.key}`)}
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
                    {t('idealWaistLabel')}
                  </div>
                  <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#34d399' }}>
                    {unit === 'metric'
                      ? `${results.idealMinCm}–${results.idealMaxCm} cm`
                      : `${results.idealMinIn}–${results.idealMaxIn} in`}
                  </div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    {t('idealWaistSub')}
                  </div>
                </div>

                <div
                  style={{
                    padding: '16px',
                    borderRadius: '14px',
                    background: 'rgba(59, 130, 246, 0.1)',
                    border: '1px solid rgba(59, 130, 246, 0.3)',
                  }}
                >
                  <div
                    style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '4px' }}
                  >
                    {t('bodyFatResultLabel')}
                  </div>
                  <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#60a5fa' }}>
                    {results.bodyFatPct}%
                  </div>
                  <div style={{ fontSize: '0.76rem', color: '#60a5fa', fontWeight: 600 }}>
                    {t(`bfCat_${results.bfCategory}`)}
                  </div>
                </div>
              </div>

              {/* WHtR Visual Scale */}
              <div style={{ marginBottom: '16px' }}>
                <div
                  style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '8px' }}
                >
                  {t('whtrScaleTitle')}
                </div>
                <div
                  style={{
                    position: 'relative',
                    height: '12px',
                    borderRadius: '999px',
                    overflow: 'hidden',
                    display: 'flex',
                  }}
                >
                  <div style={{ width: '12.5%', background: '#60a5fa' }} />
                  <div style={{ width: '20%', background: '#38bdf8' }} />
                  <div style={{ width: '17.5%', background: '#34d399' }} />
                  <div style={{ width: '25%', background: '#fbbf24' }} />
                  <div style={{ width: '25%', background: '#f87171' }} />
                </div>
                <div style={{ position: 'relative', height: '14px' }}>
                  <div
                    style={{
                      position: 'absolute',
                      left: `${results.markerPct}%`,
                      top: '2px',
                      transform: 'translateX(-50%)',
                      width: '10px',
                      height: '10px',
                      borderRadius: '50%',
                      background: '#ffffff',
                      border: `2px solid ${results.zone.color}`,
                    }}
                  />
                </div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '0.72rem',
                    color: 'var(--text-muted)',
                  }}
                >
                  <span>0.30</span>
                  <span>0.40</span>
                  <span>0.50</span>
                  <span>0.60</span>
                  <span>0.70+</span>
                </div>
              </div>

              {/* Lean Mass vs Fat Mass */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div
                  style={{
                    padding: '12px',
                    borderRadius: '10px',
                    background: 'var(--bg-main)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    {t('leanMassLabel')}
                  </div>
                  <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#34d399' }}>
                    {unit === 'metric' ? `${results.leanMassKg} kg` : `${results.leanMassLbs} lbs`}
                  </div>
                </div>
                <div
                  style={{
                    padding: '12px',
                    borderRadius: '10px',
                    background: 'var(--bg-main)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    {t('fatMassLabel')}
                  </div>
                  <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#fbbf24' }}>
                    {unit === 'metric' ? `${results.fatMassKg} kg` : `${results.fatMassLbs} lbs`}
                  </div>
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
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: '0.86rem',
                  color: 'var(--text-main)',
                }}
              >
                <Scale size={17} color="#60a5fa" />
                <span>{t('crossLinkPrompt')}</span>
              </div>
              <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap' }}>
                <Link
                  prefetch={false}
                  href="/tools/bmi-calculator"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '0.85rem',
                    fontWeight: 700,
                    color: '#60a5fa',
                    textDecoration: 'none',
                  }}
                >
                  {t('bmiLinkCta')} <ArrowRight size={14} />
                </Link>
                <Link
                  prefetch={false}
                  href="/tools/tdee-bmr-calculator"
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
                  {t('tdeeLinkCta')} <ArrowRight size={14} />
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* WHtR Reference & Age Chart */}
        <div style={{ ...cardStyle, marginTop: '28px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px' }}>
            <Activity size={20} color="#34d399" />
            <h2
              style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-main)', margin: 0 }}
            >
              {t('chartTitle')}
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
                  <th style={{ padding: '12px' }}>{t('chartColRange')}</th>
                  <th style={{ padding: '12px' }}>{t('chartColCategory')}</th>
                  <th style={{ padding: '12px' }}>{t('chartColMeaning')}</th>
                </tr>
              </thead>
              <tbody>
                <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '12px', fontWeight: 700, color: '#60a5fa' }}>&lt; 0.35</td>
                  <td style={{ padding: '12px', fontWeight: 600 }}>{t('zone_verySlim')}</td>
                  <td style={{ padding: '12px', color: 'var(--text-muted)' }}>
                    {t('chartDesc_verySlim')}
                  </td>
                </tr>
                <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '12px', fontWeight: 700, color: '#38bdf8' }}>
                    0.35 – 0.42
                  </td>
                  <td style={{ padding: '12px', fontWeight: 600 }}>{t('zone_slim')}</td>
                  <td style={{ padding: '12px', color: 'var(--text-muted)' }}>
                    {t('chartDesc_slim')}
                  </td>
                </tr>
                <tr
                  style={{
                    borderBottom: '1px solid var(--border-color)',
                    background: 'rgba(16, 185, 129, 0.08)',
                  }}
                >
                  <td style={{ padding: '12px', fontWeight: 700, color: '#34d399' }}>
                    0.43 – 0.49
                  </td>
                  <td style={{ padding: '12px', fontWeight: 600 }}>{t('zone_healthy')}</td>
                  <td style={{ padding: '12px', color: 'var(--text-muted)' }}>
                    {t('chartDesc_healthy')}
                  </td>
                </tr>
                <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '12px', fontWeight: 700, color: '#fbbf24' }}>
                    0.50 – 0.59
                  </td>
                  <td style={{ padding: '12px', fontWeight: 600 }}>{t('zone_overweight')}</td>
                  <td style={{ padding: '12px', color: 'var(--text-muted)' }}>
                    {t('chartDesc_overweight')}
                  </td>
                </tr>
                <tr>
                  <td style={{ padding: '12px', fontWeight: 700, color: '#f87171' }}>&ge; 0.60</td>
                  <td style={{ padding: '12px', fontWeight: 600 }}>{t('zone_highRisk')}</td>
                  <td style={{ padding: '12px', color: 'var(--text-muted)' }}>
                    {t('chartDesc_highRisk')}
                  </td>
                </tr>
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
          <NextStepTools currentSlug="waist-to-height-ratio-calculator" />
          <ToolSeoContent
            includeBreadcrumb
            toolSlug="waist-to-height-ratio-calculator"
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
