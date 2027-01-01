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
  AlertTriangle,
  ArrowRight,
  Calculator,
  Check,
  Copy,
  Flame,
  Scale,
  ShieldCheck,
  Sparkles,
  Target,
} from 'lucide-react';

type UnitSystem = 'metric' | 'imperial';
type Gender = 'male' | 'female';
type ActivityKey = 'sedentary' | 'light' | 'moderate' | 'active' | 'veryActive';
type GoalKey = 'mildLoss' | 'loss' | 'aggressiveLoss' | 'maintain' | 'leanGain' | 'bulk';
type MacroPresetKey = 'balanced' | 'highProtein' | 'lowCarb';

interface ActivityOption {
  key: ActivityKey;
  multiplier: number;
}

interface GoalOption {
  key: GoalKey;
  deltaKcal: number;
  weeklyKg: string;
}

const ACTIVITY_OPTIONS: ActivityOption[] = [
  { key: 'sedentary', multiplier: 1.2 },
  { key: 'light', multiplier: 1.375 },
  { key: 'moderate', multiplier: 1.55 },
  { key: 'active', multiplier: 1.725 },
  { key: 'veryActive', multiplier: 1.9 },
];

const GOAL_OPTIONS: GoalOption[] = [
  { key: 'mildLoss', deltaKcal: -250, weeklyKg: '-0.25' },
  { key: 'loss', deltaKcal: -500, weeklyKg: '-0.50' },
  { key: 'aggressiveLoss', deltaKcal: -750, weeklyKg: '-0.75' },
  { key: 'maintain', deltaKcal: 0, weeklyKg: '0' },
  { key: 'leanGain', deltaKcal: 250, weeklyKg: '+0.25' },
  { key: 'bulk', deltaKcal: 500, weeklyKg: '+0.50' },
];

const MACRO_SPLITS: Record<MacroPresetKey, { protein: number; carbs: number; fat: number }> = {
  balanced: { protein: 0.3, carbs: 0.4, fat: 0.3 },
  highProtein: { protein: 0.4, carbs: 0.35, fat: 0.25 },
  lowCarb: { protein: 0.35, carbs: 0.2, fat: 0.45 },
};

function clampNumber(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

function calculateBmrModels(
  weightKg: number,
  heightCm: number,
  age: number,
  gender: Gender,
  bodyFatPct: number | null
) {
  const genderOffset = gender === 'male' ? 5 : -161;
  const mifflin = 10 * weightKg + 6.25 * heightCm - 5 * age + genderOffset;

  const harris =
    gender === 'male'
      ? 88.362 + 13.397 * weightKg + 4.799 * heightCm - 5.677 * age
      : 447.593 + 9.247 * weightKg + 3.098 * heightCm - 4.33 * age;

  let katch: number | null = null;
  if (bodyFatPct !== null && bodyFatPct > 2 && bodyFatPct < 70) {
    const leanMassKg = weightKg * (1 - bodyFatPct / 100);
    katch = 370 + 21.6 * leanMassKg;
  }

  const primaryBmr = Math.round(katch ?? mifflin);
  return {
    primaryBmr: Math.max(600, primaryBmr),
    mifflin: Math.max(600, Math.round(mifflin)),
    harris: Math.max(600, Math.round(harris)),
    katch: katch !== null ? Math.max(600, Math.round(katch)) : null,
    usingKatch: katch !== null,
  };
}

export default function TdeeBmrCalculatorPage() {
  const t = useTranslations('ToolUI.tdeeBmrCalculator');

  const [unit, setUnit] = useState<UnitSystem>('metric');
  const [gender, setGender] = useState<Gender>('male');
  const [age, setAge] = useState('28');
  const [weightKg, setWeightKg] = useState('72');
  const [heightCm, setHeightCm] = useState('175');
  const [weightLbs, setWeightLbs] = useState('159');
  const [heightFt, setHeightFt] = useState('5');
  const [heightIn, setHeightIn] = useState('9');
  const [bodyFat, setBodyFat] = useState('');
  const [activity, setActivity] = useState<ActivityKey>('moderate');
  const [goal, setGoal] = useState<GoalKey>('loss');
  const [macroPreset, setMacroPreset] = useState<MacroPresetKey>('balanced');
  const [copied, setCopied] = useState(false);

  const handleUnitChange = (nextUnit: UnitSystem) => {
    if (nextUnit === unit) return;
    if (nextUnit === 'imperial') {
      const kg = parseFloat(weightKg) || 70;
      const cm = parseFloat(heightCm) || 175;
      const totalInches = cm / 2.54;
      setWeightLbs(Math.round(kg / 0.453592).toString());
      setHeightFt(Math.floor(totalInches / 12).toString());
      setHeightIn(Math.round(totalInches % 12).toString());
    } else {
      const lbs = parseFloat(weightLbs) || 154;
      const totalInches = (parseFloat(heightFt) || 5) * 12 + (parseFloat(heightIn) || 9);
      setWeightKg(Math.round(lbs * 0.453592).toString());
      setHeightCm(Math.round(totalInches * 2.54).toString());
    }
    setUnit(nextUnit);
  };

  const results = useMemo(() => {
    const safeAge = clampNumber(parseFloat(age) || 28, 10, 100);
    const safeWeightKg =
      unit === 'metric'
        ? clampNumber(parseFloat(weightKg) || 70, 25, 300)
        : clampNumber((parseFloat(weightLbs) || 154) * 0.453592, 25, 300);

    const safeHeightCm =
      unit === 'metric'
        ? clampNumber(parseFloat(heightCm) || 175, 100, 250)
        : clampNumber(
            ((parseFloat(heightFt) || 5) * 12 + (parseFloat(heightIn) || 9)) * 2.54,
            100,
            250
          );

    const parsedBf = bodyFat.trim() === '' ? null : parseFloat(bodyFat);
    const bmrModels = calculateBmrModels(
      safeWeightKg,
      safeHeightCm,
      safeAge,
      gender,
      parsedBf !== null && Number.isFinite(parsedBf) ? parsedBf : null
    );

    const currentActivity =
      ACTIVITY_OPTIONS.find((item) => item.key === activity) ?? ACTIVITY_OPTIONS[2];
    const currentGoal = GOAL_OPTIONS.find((item) => item.key === goal) ?? GOAL_OPTIONS[1];

    const tdee = Math.round(bmrModels.primaryBmr * currentActivity.multiplier);
    const rawTarget = tdee + currentGoal.deltaKcal;
    const minSafe = gender === 'male' ? 1500 : 1200;
    const isBelowBmr = rawTarget < bmrModels.primaryBmr;
    const isBelowSafeFloor = rawTarget < minSafe;
    const targetCalories = Math.max(800, rawTarget);

    const split = MACRO_SPLITS[macroPreset];
    const proteinGrams = Math.round((targetCalories * split.protein) / 4);
    const carbsGrams = Math.round((targetCalories * split.carbs) / 4);
    const fatGrams = Math.round((targetCalories * split.fat) / 9);

    const chartRows = ACTIVITY_OPTIONS.map((opt) => ({
      key: opt.key,
      multiplier: opt.multiplier,
      calories: Math.round(bmrModels.primaryBmr * opt.multiplier),
      isSelected: opt.key === activity,
    }));

    return {
      bmrModels,
      tdee,
      targetCalories,
      currentActivity,
      currentGoal,
      isBelowBmr,
      isBelowSafeFloor,
      minSafe,
      proteinGrams,
      carbsGrams,
      fatGrams,
      split,
      chartRows,
    };
  }, [
    age,
    unit,
    weightKg,
    weightLbs,
    heightCm,
    heightFt,
    heightIn,
    bodyFat,
    gender,
    activity,
    goal,
    macroPreset,
  ]);

  const handleLoadExample = () => {
    setUnit('metric');
    setGender('male');
    setAge('31');
    setWeightKg('78');
    setHeightCm('180');
    setWeightLbs('172');
    setHeightFt('5');
    setHeightIn('11');
    setBodyFat('17');
    setActivity('active');
    setGoal('leanGain');
    setMacroPreset('highProtein');
  };

  const handleCopySummary = async () => {
    const summary = [
      `${t('title')}`,
      `${t('bmrLabel')}: ${results.bmrModels.primaryBmr} ${t('kcalDay')}`,
      `${t('tdeeLabel')}: ${results.tdee} ${t('kcalDay')} (x${results.currentActivity.multiplier})`,
      `${t('targetCaloriesLabel')}: ${results.targetCalories} ${t('kcalDay')}`,
      `${t('macrosTitle')}: ${t('proteinLabel')} ${results.proteinGrams}g | ${t('carbsLabel')} ${results.carbsGrams}g | ${t('fatLabel')} ${results.fatGrams}g`,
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

        {/* Unit & Gender Quick Bar */}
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

          <button
            type="button"
            onClick={handleLoadExample}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 14px',
              borderRadius: '12px',
              border: '1px solid rgba(16, 185, 129, 0.35)',
              background: 'rgba(16, 185, 129, 0.12)',
              color: '#10b981',
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: '0.88rem',
            }}
          >
            <Sparkles size={15} />
            {t('loadExampleBtn')}
          </button>
        </div>

        {/* Main 2-Column Calculator Grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
            gap: '24px',
            alignItems: 'start',
          }}
        >
          {/* Left Column: Inputs */}
          <div style={cardStyle}>
            <div
              style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '20px' }}
            >
              <Calculator size={20} color="#60a5fa" />
              <h2
                style={{
                  fontSize: '1.15rem',
                  fontWeight: 700,
                  color: 'var(--text-main)',
                  margin: 0,
                }}
              >
                {t('inputSectionTitle')}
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
                  {t('bodyFatLabel')}
                </label>
                <input
                  type="number"
                  min={3}
                  max={65}
                  placeholder={t('bodyFatPlaceholder')}
                  value={bodyFat}
                  onChange={(e) => setBodyFat(e.target.value)}
                  style={inputStyle}
                />
              </div>
            </div>

            {unit === 'metric' ? (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '14px',
                  marginBottom: '18px',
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
                    {t('weightKgLabel')}
                  </label>
                  <input
                    type="number"
                    min={25}
                    max={300}
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value)}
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
                    {t('heightCmLabel')}
                  </label>
                  <input
                    type="number"
                    min={100}
                    max={250}
                    value={heightCm}
                    onChange={(e) => setHeightCm(e.target.value)}
                    style={inputStyle}
                  />
                </div>
              </div>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1.2fr 1fr 1fr',
                  gap: '10px',
                  marginBottom: '18px',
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
                    {t('weightLbsLabel')}
                  </label>
                  <input
                    type="number"
                    min={55}
                    max={660}
                    value={weightLbs}
                    onChange={(e) => setWeightLbs(e.target.value)}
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

            {/* Activity Level */}
            <div style={{ marginBottom: '18px' }}>
              <label
                style={{
                  display: 'block',
                  fontSize: '0.85rem',
                  color: 'var(--text-muted)',
                  marginBottom: '8px',
                }}
              >
                {t('activityLabel')}
              </label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {ACTIVITY_OPTIONS.map((opt) => {
                  const active = activity === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setActivity(opt.key)}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        textAlign: 'left',
                        padding: '10px 14px',
                        borderRadius: '10px',
                        border: active ? '1px solid #3b82f6' : '1px solid var(--border-color)',
                        background: active ? 'rgba(59, 130, 246, 0.12)' : 'var(--bg-main)',
                        color: 'var(--text-main)',
                        cursor: 'pointer',
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>
                          {t(`activity_${opt.key}`)}
                        </div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                          {t(`activityDesc_${opt.key}`)}
                        </div>
                      </div>
                      <span
                        style={{
                          fontSize: '0.82rem',
                          fontWeight: 700,
                          color: active ? '#60a5fa' : 'var(--text-muted)',
                          marginLeft: '10px',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        ×{opt.multiplier}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Goal Selector */}
            <div>
              <label
                style={{
                  display: 'block',
                  fontSize: '0.85rem',
                  color: 'var(--text-muted)',
                  marginBottom: '8px',
                }}
              >
                {t('goalLabel')}
              </label>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))',
                  gap: '8px',
                }}
              >
                {GOAL_OPTIONS.map((opt) => {
                  const active = goal === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setGoal(opt.key)}
                      style={{
                        padding: '10px 12px',
                        borderRadius: '10px',
                        border: active ? '1px solid #10b981' : '1px solid var(--border-color)',
                        background: active ? 'rgba(16, 185, 129, 0.14)' : 'var(--bg-main)',
                        color: 'var(--text-main)',
                        cursor: 'pointer',
                        textAlign: 'left',
                      }}
                    >
                      <div style={{ fontWeight: 600, fontSize: '0.86rem' }}>
                        {t(`goal_${opt.key}`)}
                      </div>
                      <div
                        style={{
                          fontSize: '0.75rem',
                          color: active ? '#34d399' : 'var(--text-muted)',
                        }}
                      >
                        {opt.deltaKcal > 0 ? `+${opt.deltaKcal}` : opt.deltaKcal} {t('kcalDay')}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column: Results & Macros */}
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
                  <Flame size={20} color="#f59e0b" />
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
                  onClick={handleCopySummary}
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

              {/* Primary KPI Cards */}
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
                    background: 'rgba(59, 130, 246, 0.1)',
                    border: '1px solid rgba(59, 130, 246, 0.3)',
                  }}
                >
                  <div
                    style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '4px' }}
                  >
                    {t('bmrLabel')}
                  </div>
                  <div style={{ fontSize: '1.7rem', fontWeight: 800, color: '#60a5fa' }}>
                    {results.bmrModels.primaryBmr}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    {t('kcalDay')} ·{' '}
                    {results.bmrModels.usingKatch ? t('katchName') : t('mifflinName')}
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
                    {t('tdeeLabel')}
                  </div>
                  <div style={{ fontSize: '1.7rem', fontWeight: 800, color: '#34d399' }}>
                    {results.tdee}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    {t('kcalDay')} · ×{results.currentActivity.multiplier}
                  </div>
                </div>

                <div
                  style={{
                    padding: '16px',
                    borderRadius: '14px',
                    background: 'rgba(245, 158, 11, 0.1)',
                    border: '1px solid rgba(245, 158, 11, 0.35)',
                  }}
                >
                  <div
                    style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '4px' }}
                  >
                    {t('targetCaloriesLabel')}
                  </div>
                  <div style={{ fontSize: '1.7rem', fontWeight: 800, color: '#fbbf24' }}>
                    {results.targetCalories}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    {t('weeklyChangeLabel')}: {results.currentGoal.weeklyKg} {t('kgPerWeek')}
                  </div>
                </div>
              </div>

              {/* Safety Guard Warning if target < BMR or < Safe Minimum */}
              {(results.isBelowBmr || results.isBelowSafeFloor) && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '10px',
                    padding: '12px 14px',
                    borderRadius: '10px',
                    background: 'rgba(248, 113, 113, 0.12)',
                    border: '1px solid rgba(248, 113, 113, 0.35)',
                    marginBottom: '18px',
                    fontSize: '0.84rem',
                    color: '#fca5a5',
                  }}
                >
                  <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <span>{t('lowCalorieWarning', { minSafe: results.minSafe })}</span>
                </div>
              )}

              {/* Macros Breakdown */}
              <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '16px' }}>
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
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      fontWeight: 700,
                      color: 'var(--text-main)',
                    }}
                  >
                    <Target size={18} color="#34d399" />
                    <span>{t('macrosTitle')}</span>
                  </div>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    {(['balanced', 'highProtein', 'lowCarb'] as MacroPresetKey[]).map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setMacroPreset(preset)}
                        style={{
                          padding: '5px 10px',
                          borderRadius: '8px',
                          border: '1px solid var(--border-color)',
                          background: macroPreset === preset ? 'var(--primary)' : 'var(--bg-main)',
                          color: macroPreset === preset ? '#ffffff' : 'var(--text-muted)',
                          fontSize: '0.78rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        {t(`macro_${preset}`)}
                      </button>
                    ))}
                  </div>
                </div>

                <div
                  style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}
                >
                  <div
                    style={{
                      padding: '12px',
                      borderRadius: '10px',
                      background: 'var(--bg-main)',
                      border: '1px solid var(--border-color)',
                      textAlign: 'center',
                    }}
                  >
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {t('proteinLabel')}
                    </div>
                    <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#60a5fa' }}>
                      {results.proteinGrams}g
                    </div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                      {Math.round(results.split.protein * 100)}%
                    </div>
                  </div>
                  <div
                    style={{
                      padding: '12px',
                      borderRadius: '10px',
                      background: 'var(--bg-main)',
                      border: '1px solid var(--border-color)',
                      textAlign: 'center',
                    }}
                  >
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {t('carbsLabel')}
                    </div>
                    <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#34d399' }}>
                      {results.carbsGrams}g
                    </div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                      {Math.round(results.split.carbs * 100)}%
                    </div>
                  </div>
                  <div
                    style={{
                      padding: '12px',
                      borderRadius: '10px',
                      background: 'var(--bg-main)',
                      border: '1px solid var(--border-color)',
                      textAlign: 'center',
                    }}
                  >
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {t('fatLabel')}
                    </div>
                    <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#fbbf24' }}>
                      {results.fatGrams}g
                    </div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                      {Math.round(results.split.fat * 100)}%
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Formula Comparison & Cross-Link */}
            <div style={cardStyle}>
              <div
                style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}
              >
                <Scale size={18} color="#a78bfa" />
                <h3
                  style={{
                    fontSize: '1rem',
                    fontWeight: 700,
                    color: 'var(--text-main)',
                    margin: 0,
                  }}
                >
                  {t('formulaCompareTitle')}
                </h3>
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                  gap: '10px',
                  marginBottom: '14px',
                }}
              >
                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: '10px',
                    background: 'var(--bg-main)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                    {t('mifflinName')}
                  </div>
                  <div style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-main)' }}>
                    {results.bmrModels.mifflin} {t('kcalDay')}
                  </div>
                </div>
                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: '10px',
                    background: 'var(--bg-main)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                    {t('harrisName')}
                  </div>
                  <div style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-main)' }}>
                    {results.bmrModels.harris} {t('kcalDay')}
                  </div>
                </div>
                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: '10px',
                    background: 'var(--bg-main)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                    {t('katchName')}
                  </div>
                  <div style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-main)' }}>
                    {results.bmrModels.katch !== null
                      ? `${results.bmrModels.katch} ${t('kcalDay')}`
                      : t('katchNeedBf')}
                  </div>
                </div>
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '10px',
                  padding: '12px 14px',
                  borderRadius: '10px',
                  background: 'rgba(59, 130, 246, 0.08)',
                  border: '1px solid rgba(59, 130, 246, 0.25)',
                }}
              >
                <span style={{ fontSize: '0.86rem', color: 'var(--text-main)' }}>
                  {t('bmiCrossLinkPrompt')}
                </span>
                <Link
                  prefetch={false}
                  href="/tools/bmi-calculator"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '0.86rem',
                    fontWeight: 700,
                    color: '#60a5fa',
                    textDecoration: 'none',
                  }}
                >
                  {t('bmiCrossLinkCta')}
                  <ArrowRight size={15} />
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Interactive TDEE Multiplier Chart */}
        <div style={{ ...cardStyle, marginTop: '28px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px' }}>
            <Activity size={20} color="#34d399" />
            <h2
              style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-main)', margin: 0 }}
            >
              {t('tdeeChartTitle')}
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
                  <th style={{ padding: '12px' }}>{t('chartColActivity')}</th>
                  <th style={{ padding: '12px' }}>{t('chartColMultiplier')}</th>
                  <th style={{ padding: '12px' }}>{t('chartColMaintenance')}</th>
                  <th style={{ padding: '12px' }}>{t('chartColCut')}</th>
                  <th style={{ padding: '12px' }}>{t('chartColBulk')}</th>
                </tr>
              </thead>
              <tbody>
                {results.chartRows.map((row) => (
                  <tr
                    key={row.key}
                    style={{
                      borderBottom: '1px solid var(--border-color)',
                      background: row.isSelected ? 'rgba(16, 185, 129, 0.1)' : 'transparent',
                    }}
                  >
                    <td
                      style={{
                        padding: '12px',
                        fontWeight: row.isSelected ? 700 : 500,
                        color: 'var(--text-main)',
                      }}
                    >
                      {t(`activity_${row.key}`)}
                    </td>
                    <td style={{ padding: '12px', color: '#60a5fa', fontWeight: 700 }}>
                      ×{row.multiplier}
                    </td>
                    <td style={{ padding: '12px', fontWeight: 700, color: '#34d399' }}>
                      {row.calories} {t('kcalDay')}
                    </td>
                    <td style={{ padding: '12px', color: 'var(--text-muted)' }}>
                      {Math.max(800, row.calories - 500)} {t('kcalDay')}
                    </td>
                    <td style={{ padding: '12px', color: 'var(--text-muted)' }}>
                      {row.calories + 300} {t('kcalDay')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* YMYL Scientific & Medical Disclaimer */}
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
          <NextStepTools currentSlug="tdee-bmr-calculator" />
          <ToolSeoContent
            includeBreadcrumb
            toolSlug="tdee-bmr-calculator"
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
