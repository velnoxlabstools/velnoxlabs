'use client';

import React, { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import { NextStepTools } from '@/features/tools/sections/NextStepTools';
import {
  ArrowRight,
  Calculator,
  Check,
  Copy,
  Dumbbell,
  Flame,
  ShieldCheck,
  Utensils,
} from 'lucide-react';

type UnitSystem = 'metric' | 'imperial';
type Gender = 'male' | 'female';
type ActivityKey = 'sedentary' | 'light' | 'moderate' | 'active' | 'veryActive';
type GoalKey = 'fatLoss' | 'mildCut' | 'maintain' | 'leanBulk' | 'muscleGain';
type DietStyleKey = 'iifym' | 'highProtein' | 'balanced' | 'lowCarb' | 'keto';

const ACTIVITY_MULTIPLIERS: Record<ActivityKey, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  veryActive: 1.9,
};

const GOAL_DELTAS: Record<GoalKey, number> = {
  fatLoss: -500,
  mildCut: -250,
  maintain: 0,
  leanBulk: 250,
  muscleGain: 450,
};

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

function calculateMacroPlan(
  weightKg: number,
  heightCm: number,
  age: number,
  gender: Gender,
  activity: ActivityKey,
  goal: GoalKey,
  dietStyle: DietStyleKey,
  mealsPerDay: number
) {
  const offset = gender === 'male' ? 5 : -161;
  const bmr = Math.max(600, 10 * weightKg + 6.25 * heightCm - 5 * age + offset);
  const tdee = Math.round(bmr * ACTIVITY_MULTIPLIERS[activity]);
  const targetCalories = Math.max(1000, tdee + GOAL_DELTAS[goal]);

  let proteinGrams = 0;
  let fatGrams = 0;
  let carbsGrams = 0;

  if (dietStyle === 'iifym' || dietStyle === 'highProtein') {
    const proteinPerKg = dietStyle === 'highProtein' ? 2.2 : 2.0;
    const rawProtein = weightKg * proteinPerKg;
    // Cap protein at 45% of calories so carbs/fats remain balanced for heavier users
    proteinGrams = Math.round(Math.min(rawProtein, (targetCalories * 0.45) / 4));
    fatGrams = Math.round((targetCalories * 0.25) / 9);
    const remainingCals = Math.max(0, targetCalories - proteinGrams * 4 - fatGrams * 9);
    carbsGrams = Math.round(remainingCals / 4);
  } else {
    const splits: Record<'balanced' | 'lowCarb' | 'keto', { p: number; c: number; f: number }> = {
      balanced: { p: 0.3, c: 0.4, f: 0.3 },
      lowCarb: { p: 0.35, c: 0.2, f: 0.45 },
      keto: { p: 0.25, c: 0.05, f: 0.7 },
    };
    const s = splits[dietStyle];
    proteinGrams = Math.round((targetCalories * s.p) / 4);
    carbsGrams = Math.round((targetCalories * s.c) / 4);
    fatGrams = Math.round((targetCalories * s.f) / 9);
  }

  const totalMacroCals = Math.max(1, proteinGrams * 4 + carbsGrams * 4 + fatGrams * 9);
  const proteinPct = Math.round(((proteinGrams * 4) / totalMacroCals) * 100);
  const carbsPct = Math.round(((carbsGrams * 4) / totalMacroCals) * 100);
  const fatPct = Math.max(0, 100 - proteinPct - carbsPct);

  const weightLbs = weightKg / 0.453592;
  const proteinPerKg = (proteinGrams / weightKg).toFixed(2);
  const proteinPerLb = (proteinGrams / weightLbs).toFixed(2);
  const fiberGrams = Math.round((targetCalories / 1000) * 14);

  return {
    bmr: Math.round(bmr),
    tdee,
    targetCalories,
    proteinGrams,
    carbsGrams,
    fatGrams,
    proteinPct,
    carbsPct,
    fatPct,
    proteinPerKg,
    proteinPerLb,
    fiberGrams,
    perMeal: {
      calories: Math.round(targetCalories / mealsPerDay),
      protein: Math.round(proteinGrams / mealsPerDay),
      carbs: Math.round(carbsGrams / mealsPerDay),
      fat: Math.round(fatGrams / mealsPerDay),
    },
  };
}

export default function ProteinMacroCalculatorPage() {
  const t = useTranslations('ToolUI.proteinMacroCalculator');

  const [unit, setUnit] = useState<UnitSystem>('metric');
  const [gender, setGender] = useState<Gender>('male');
  const [age, setAge] = useState('27');
  const [weightKg, setWeightKg] = useState('74');
  const [heightCm, setHeightCm] = useState('176');
  const [weightLbs, setWeightLbs] = useState('163');
  const [heightFt, setHeightFt] = useState('5');
  const [heightIn, setHeightIn] = useState('9');
  const [activity, setActivity] = useState<ActivityKey>('moderate');
  const [goal, setGoal] = useState<GoalKey>('fatLoss');
  const [dietStyle, setDietStyle] = useState<DietStyleKey>('iifym');
  const [mealsPerDay, setMealsPerDay] = useState<number>(4);
  const [copied, setCopied] = useState(false);

  const handleUnitChange = (nextUnit: UnitSystem) => {
    if (nextUnit === unit) return;
    if (nextUnit === 'imperial') {
      const kg = parseFloat(weightKg) || 74;
      const cm = parseFloat(heightCm) || 176;
      const totalIn = cm / 2.54;
      setWeightLbs(Math.round(kg / 0.453592).toString());
      setHeightFt(Math.floor(totalIn / 12).toString());
      setHeightIn(Math.round(totalIn % 12).toString());
    } else {
      const lbs = parseFloat(weightLbs) || 163;
      const totalIn = (parseFloat(heightFt) || 5) * 12 + (parseFloat(heightIn) || 9);
      setWeightKg(Math.round(lbs * 0.453592).toString());
      setHeightCm(Math.round(totalIn * 2.54).toString());
    }
    setUnit(nextUnit);
  };

  const plan = useMemo(() => {
    const safeAge = clamp(parseFloat(age) || 27, 12, 100);
    const safeWeightKg =
      unit === 'metric'
        ? clamp(parseFloat(weightKg) || 74, 30, 300)
        : clamp((parseFloat(weightLbs) || 163) * 0.453592, 30, 300);
    const safeHeightCm =
      unit === 'metric'
        ? clamp(parseFloat(heightCm) || 176, 100, 250)
        : clamp(((parseFloat(heightFt) || 5) * 12 + (parseFloat(heightIn) || 9)) * 2.54, 100, 250);

    return calculateMacroPlan(
      safeWeightKg,
      safeHeightCm,
      safeAge,
      gender,
      activity,
      goal,
      dietStyle,
      mealsPerDay
    );
  }, [
    age,
    unit,
    weightKg,
    weightLbs,
    heightCm,
    heightFt,
    heightIn,
    gender,
    activity,
    goal,
    dietStyle,
    mealsPerDay,
  ]);

  const handleCopy = async () => {
    const summary = [
      t('title'),
      `${t('targetCaloriesLabel')}: ${plan.targetCalories} ${t('kcalDay')} (${t('tdeeLabel')}: ${plan.tdee})`,
      `${t('proteinLabel')}: ${plan.proteinGrams}g (${plan.proteinPct}%)`,
      `${t('carbsLabel')}: ${plan.carbsGrams}g (${plan.carbsPct}%)`,
      `${t('fatLabel')}: ${plan.fatGrams}g (${plan.fatPct}%)`,
      `${t('perMealLabel', { meals: mealsPerDay })}: ${plan.perMeal.calories} kcal | P ${plan.perMeal.protein}g | C ${plan.perMeal.carbs}g | F ${plan.perMeal.fat}g`,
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

        {/* Quick Unit & Gender Switchers */}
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

        {/* Main 2-Column Layout */}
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
              <Calculator size={20} color="#60a5fa" />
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
                  min={12}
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
                  {t('mealsLabel')}
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
                  {[3, 4, 5, 6].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMealsPerDay(m)}
                      style={{
                        padding: '10px 0',
                        borderRadius: '10px',
                        border:
                          mealsPerDay === m ? '1px solid #3b82f6' : '1px solid var(--border-color)',
                        background:
                          mealsPerDay === m ? 'rgba(59, 130, 246, 0.14)' : 'var(--bg-main)',
                        color: 'var(--text-main)',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {m}
                    </button>
                  ))}
                </div>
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
                    min={30}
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
                    min={66}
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

            {/* Activity Selector */}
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
              <select
                value={activity}
                onChange={(e) => setActivity(e.target.value as ActivityKey)}
                style={inputStyle}
              >
                {(['sedentary', 'light', 'moderate', 'active', 'veryActive'] as ActivityKey[]).map(
                  (key) => (
                    <option key={key} value={key}>
                      {t(`activity_${key}`)} (×{ACTIVITY_MULTIPLIERS[key]})
                    </option>
                  )
                )}
              </select>
            </div>

            {/* Goal Selector */}
            <div style={{ marginBottom: '18px' }}>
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
                  gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
                  gap: '8px',
                }}
              >
                {(['fatLoss', 'mildCut', 'maintain', 'leanBulk', 'muscleGain'] as GoalKey[]).map(
                  (key) => {
                    const active = goal === key;
                    const delta = GOAL_DELTAS[key];
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setGoal(key)}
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
                          {t(`goal_${key}`)}
                        </div>
                        <div
                          style={{
                            fontSize: '0.75rem',
                            color: active ? '#34d399' : 'var(--text-muted)',
                          }}
                        >
                          {delta > 0 ? `+${delta}` : delta} {t('kcalDay')}
                        </div>
                      </button>
                    );
                  }
                )}
              </div>
            </div>

            {/* Diet / IIFYM Style */}
            <div>
              <label
                style={{
                  display: 'block',
                  fontSize: '0.85rem',
                  color: 'var(--text-muted)',
                  marginBottom: '8px',
                }}
              >
                {t('dietStyleLabel')}
              </label>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
                  gap: '8px',
                }}
              >
                {(['iifym', 'highProtein', 'balanced', 'lowCarb', 'keto'] as DietStyleKey[]).map(
                  (key) => {
                    const active = dietStyle === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setDietStyle(key)}
                        style={{
                          padding: '10px 12px',
                          borderRadius: '10px',
                          border: active ? '1px solid #3b82f6' : '1px solid var(--border-color)',
                          background: active ? 'rgba(59, 130, 246, 0.14)' : 'var(--bg-main)',
                          color: 'var(--text-main)',
                          cursor: 'pointer',
                          textAlign: 'left',
                        }}
                      >
                        <div style={{ fontWeight: 600, fontSize: '0.85rem' }}>
                          {t(`diet_${key}`)}
                        </div>
                      </button>
                    );
                  }
                )}
              </div>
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

              {/* Calories Summary Strip */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '12px',
                  marginBottom: '18px',
                }}
              >
                <div
                  style={{
                    padding: '14px',
                    borderRadius: '14px',
                    background: 'rgba(245, 158, 11, 0.1)',
                    border: '1px solid rgba(245, 158, 11, 0.35)',
                  }}
                >
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    {t('targetCaloriesLabel')}
                  </div>
                  <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#fbbf24' }}>
                    {plan.targetCalories}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    {t('kcalDay')}
                  </div>
                </div>
                <div
                  style={{
                    padding: '14px',
                    borderRadius: '14px',
                    background: 'var(--bg-main)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    {t('tdeeLabel')}
                  </div>
                  <div style={{ fontSize: '1.45rem', fontWeight: 700, color: 'var(--text-main)' }}>
                    {plan.tdee} {t('kcalDay')}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    {t('fiberLabel')}: ~{plan.fiberGrams}g / {t('dayUnit')}
                  </div>
                </div>
              </div>

              {/* 3 Macro Cards */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, 1fr)',
                  gap: '10px',
                  marginBottom: '14px',
                }}
              >
                <div
                  style={{
                    padding: '14px',
                    borderRadius: '12px',
                    background: 'rgba(59, 130, 246, 0.1)',
                    border: '1px solid rgba(59, 130, 246, 0.3)',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    {t('proteinLabel')}
                  </div>
                  <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#60a5fa' }}>
                    {plan.proteinGrams}g
                  </div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    {plan.proteinPct}% · {plan.proteinPerKg} g/kg
                  </div>
                </div>
                <div
                  style={{
                    padding: '14px',
                    borderRadius: '12px',
                    background: 'rgba(16, 185, 129, 0.1)',
                    border: '1px solid rgba(16, 185, 129, 0.3)',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    {t('carbsLabel')}
                  </div>
                  <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#34d399' }}>
                    {plan.carbsGrams}g
                  </div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    {plan.carbsPct}%
                  </div>
                </div>
                <div
                  style={{
                    padding: '14px',
                    borderRadius: '12px',
                    background: 'rgba(245, 158, 11, 0.1)',
                    border: '1px solid rgba(245, 158, 11, 0.3)',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    {t('fatLabel')}
                  </div>
                  <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#fbbf24' }}>
                    {plan.fatGrams}g
                  </div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    {plan.fatPct}%
                  </div>
                </div>
              </div>

              {/* Visual Macro Bar */}
              <div
                style={{
                  display: 'flex',
                  height: '10px',
                  borderRadius: '999px',
                  overflow: 'hidden',
                  marginBottom: '10px',
                }}
              >
                <div style={{ width: `${plan.proteinPct}%`, background: '#3b82f6' }} />
                <div style={{ width: `${plan.carbsPct}%`, background: '#10b981' }} />
                <div style={{ width: `${plan.fatPct}%`, background: '#f59e0b' }} />
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textAlign: 'center' }}>
                {t('proteinRatioNote', { perKg: plan.proteinPerKg, perLb: plan.proteinPerLb })}
              </div>
            </div>

            {/* Per-Meal Breakdown Card */}
            <div style={cardStyle}>
              <div
                style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}
              >
                <Utensils size={18} color="#34d399" />
                <h3
                  style={{
                    fontSize: '1rem',
                    fontWeight: 700,
                    color: 'var(--text-main)',
                    margin: 0,
                  }}
                >
                  {t('perMealLabel', { meals: mealsPerDay })}
                </h3>
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(4, 1fr)',
                  gap: '8px',
                  textAlign: 'center',
                }}
              >
                <div
                  style={{
                    padding: '10px',
                    borderRadius: '10px',
                    background: 'var(--bg-main)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    {t('caloriesShort')}
                  </div>
                  <div style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-main)' }}>
                    {plan.perMeal.calories}
                  </div>
                </div>
                <div
                  style={{
                    padding: '10px',
                    borderRadius: '10px',
                    background: 'var(--bg-main)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    {t('proteinLabel')}
                  </div>
                  <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#60a5fa' }}>
                    {plan.perMeal.protein}g
                  </div>
                </div>
                <div
                  style={{
                    padding: '10px',
                    borderRadius: '10px',
                    background: 'var(--bg-main)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    {t('carbsLabel')}
                  </div>
                  <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#34d399' }}>
                    {plan.perMeal.carbs}g
                  </div>
                </div>
                <div
                  style={{
                    padding: '10px',
                    borderRadius: '10px',
                    background: 'var(--bg-main)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    {t('fatLabel')}
                  </div>
                  <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#fbbf24' }}>
                    {plan.perMeal.fat}g
                  </div>
                </div>
              </div>

              {/* Internal Links */}
              <div
                style={{
                  marginTop: '14px',
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '10px',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '12px 14px',
                  borderRadius: '10px',
                  background: 'rgba(59, 130, 246, 0.08)',
                  border: '1px solid rgba(59, 130, 246, 0.25)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    fontSize: '0.85rem',
                    color: 'var(--text-main)',
                  }}
                >
                  <Dumbbell size={16} color="#60a5fa" />
                  <span>{t('crossLinkPrompt')}</span>
                </div>
                <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                  <Link
                    prefetch={false}
                    href="/tools/tdee-bmr-calculator"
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
        </div>

        {/* YMYL Medical & Nutrition Disclaimer */}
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
          <NextStepTools currentSlug="protein-macro-calculator" />
          <ToolSeoContent
            includeBreadcrumb
            toolSlug="protein-macro-calculator"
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
