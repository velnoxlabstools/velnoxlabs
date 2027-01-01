export type Sex = 'male' | 'female';
export type UnitSystem = 'metric' | 'imperial';
export type BfMethod = 'navy' | 'army' | 'caliper' | 'bmi';
export type BfCategoryKey = 'essential' | 'athletes' | 'fitness' | 'average' | 'obese';

export interface BodyMeasurementsMetric {
  sex: Sex;
  age: number;
  weightKg: number;
  heightCm: number;
  neckCm: number;
  waistCm: number; // navel abdomen circumference
  hipCm: number; // women (widest point)
  // Caliper skinfolds in mm
  chestMm: number; // men
  abdomenMm: number; // men
  tricepsMm: number; // women
  suprailiacMm: number; // women
  thighMm: number; // men & women
}

export interface MethodResult {
  method: BfMethod;
  valid: boolean;
  errorKey?: 'missingInput' | 'invalidWaistNeck' | 'invalidAge' | 'outOfRange';
  bodyFatPct: number;
  category: BfCategoryKey;
  fatMassKg: number;
  leanMassKg: number;
  bmi?: number;
  bodyDensity?: number;
}

export interface TargetWeightResult {
  valid: boolean;
  targetBodyFatPct: number;
  targetWeightKg: number;
  deltaWeightKg: number; // negative = lose, positive = gain
}

export const CM_PER_IN = 2.54;
export const KG_PER_LB = 0.45359237;

export function cmToIn(cm: number): number {
  return cm / CM_PER_IN;
}

export function inToCm(inches: number): number {
  return inches * CM_PER_IN;
}

export function kgToLbs(kg: number): number {
  return kg / KG_PER_LB;
}

export function lbsToKg(lbs: number): number {
  return lbs * KG_PER_LB;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export function getAceCategory(bf: number, sex: Sex): BfCategoryKey {
  if (sex === 'male') {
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

export const ACE_RANGES: Record<
  Sex,
  Array<{ key: BfCategoryKey; min: number; max: number; color: string }>
> = {
  male: [
    { key: 'essential', min: 2, max: 6, color: '#38bdf8' },
    { key: 'athletes', min: 6, max: 14, color: '#10b981' },
    { key: 'fitness', min: 14, max: 18, color: '#22c55e' },
    { key: 'average', min: 18, max: 25, color: '#f59e0b' },
    { key: 'obese', min: 25, max: 40, color: '#ef4444' },
  ],
  female: [
    { key: 'essential', min: 10, max: 14, color: '#38bdf8' },
    { key: 'athletes', min: 14, max: 21, color: '#10b981' },
    { key: 'fitness', min: 21, max: 25, color: '#22c55e' },
    { key: 'average', min: 25, max: 32, color: '#f59e0b' },
    { key: 'obese', min: 32, max: 45, color: '#ef4444' },
  ],
};

// Jackson & Pollock ideal body fat percentage reference ranges by age group
export const IDEAL_BY_AGE: Array<{ ageGroup: string; male: string; female: string }> = [
  { ageGroup: '20–29', male: '8.5% – 14.7%', female: '14.5% – 22.0%' },
  { ageGroup: '30–39', male: '11.4% – 17.5%', female: '15.5% – 23.0%' },
  { ageGroup: '40–49', male: '14.0% – 20.1%', female: '18.5% – 25.0%' },
  { ageGroup: '50–59', male: '15.6% – 21.7%', female: '21.6% – 28.0%' },
  { ageGroup: '60+', male: '16.8% – 22.9%', female: '22.6% – 29.0%' },
];

// US Army AR 600-9 max allowable body fat % reference by age & sex
export const ARMY_MAX_TABLE: Array<{ ageGroup: string; male: number; female: number }> = [
  { ageGroup: '17–20', male: 20, female: 30 },
  { ageGroup: '21–27', male: 22, female: 32 },
  { ageGroup: '28–39', male: 24, female: 34 },
  { ageGroup: '40+', male: 26, female: 36 },
];

function makeResult(
  method: BfMethod,
  bfRaw: number,
  weightKg: number,
  sex: Sex,
  extra?: { bmi?: number; bodyDensity?: number }
): MethodResult {
  if (!Number.isFinite(bfRaw) || bfRaw <= 1 || bfRaw >= 70) {
    return {
      method,
      valid: false,
      errorKey: 'outOfRange',
      bodyFatPct: 0,
      category: 'average',
      fatMassKg: 0,
      leanMassKg: 0,
    };
  }
  const bf = Math.round(bfRaw * 10) / 10;
  const fatMassKg = weightKg > 0 ? Math.max(0, weightKg * (bf / 100)) : 0;
  const leanMassKg = weightKg > 0 ? Math.max(0, weightKg - fatMassKg) : 0;
  return {
    method,
    valid: true,
    bodyFatPct: bf,
    category: getAceCategory(bf, sex),
    fatMassKg,
    leanMassKg,
    ...extra,
  };
}

function invalid(method: BfMethod, errorKey: MethodResult['errorKey']): MethodResult {
  return {
    method,
    valid: false,
    errorKey,
    bodyFatPct: 0,
    category: 'average',
    fatMassKg: 0,
    leanMassKg: 0,
  };
}

/**
 * 1. US Navy Circumference Method (Hodgdon & Beckett, 1984)
 */
export function calcNavyBodyFat(m: BodyMeasurementsMetric): MethodResult {
  if (m.heightCm <= 0 || m.neckCm <= 0 || m.waistCm <= 0 || (m.sex === 'female' && m.hipCm <= 0)) {
    return invalid('navy', 'missingInput');
  }
  if (m.sex === 'male') {
    const diff = m.waistCm - m.neckCm;
    if (diff <= 0) return invalid('navy', 'invalidWaistNeck');
    const density = 1.0324 - 0.19077 * Math.log10(diff) + 0.15456 * Math.log10(m.heightCm);
    const bf = 495 / density - 450;
    return makeResult('navy', bf, m.weightKg, m.sex, { bodyDensity: density });
  }
  const diff = m.waistCm + m.hipCm - m.neckCm;
  if (diff <= 0) return invalid('navy', 'invalidWaistNeck');
  const density = 1.29579 - 0.35004 * Math.log10(diff) + 0.221 * Math.log10(m.heightCm);
  const bf = 495 / density - 450;
  return makeResult('navy', bf, m.weightKg, m.sex, { bodyDensity: density });
}

/**
 * 2. US Army One-Site Circumference Method (Army Directive 2023-11 / AR 600-9)
 * Uses body weight (lbs) and navel abdomen circumference (inches).
 */
export function calcArmyBodyFat(m: BodyMeasurementsMetric): MethodResult {
  if (m.weightKg <= 0 || m.waistCm <= 0) {
    return invalid('army', 'missingInput');
  }
  const weightLbs = kgToLbs(m.weightKg);
  const abdomenIn = cmToIn(m.waistCm);
  const bf =
    m.sex === 'male'
      ? -26.97 - 0.12 * weightLbs + 1.99 * abdomenIn
      : -9.15 - 0.015 * weightLbs + 1.27 * abdomenIn;
  return makeResult('army', bf, m.weightKg, m.sex);
}

/**
 * 3. Jackson-Pollock 3-Site Skinfold Caliper Method + Siri Equation
 */
export function calcCaliperBodyFat(m: BodyMeasurementsMetric): MethodResult {
  if (m.age <= 0 || m.age > 120) return invalid('caliper', 'invalidAge');
  if (m.sex === 'male') {
    if (m.chestMm <= 0 || m.abdomenMm <= 0 || m.thighMm <= 0) {
      return invalid('caliper', 'missingInput');
    }
    const sum = m.chestMm + m.abdomenMm + m.thighMm;
    const density = 1.10938 - 0.0008267 * sum + 0.0000016 * sum * sum - 0.0002574 * m.age;
    const bf = 495 / density - 450;
    return makeResult('caliper', bf, m.weightKg, m.sex, { bodyDensity: density });
  }
  if (m.tricepsMm <= 0 || m.suprailiacMm <= 0 || m.thighMm <= 0) {
    return invalid('caliper', 'missingInput');
  }
  const sum = m.tricepsMm + m.suprailiacMm + m.thighMm;
  const density = 1.0994921 - 0.0009929 * sum + 0.0000023 * sum * sum - 0.0001392 * m.age;
  const bf = 495 / density - 450;
  return makeResult('caliper', bf, m.weightKg, m.sex, { bodyDensity: density });
}

/**
 * 4. Height & Weight Estimate (Deurenberg et al., 1991 — no tape measure needed)
 */
export function calcBmiEstimateBodyFat(m: BodyMeasurementsMetric): MethodResult {
  if (m.heightCm <= 0 || m.weightKg <= 0) return invalid('bmi', 'missingInput');
  if (m.age <= 0 || m.age > 120) return invalid('bmi', 'invalidAge');
  const heightM = m.heightCm / 100;
  const bmi = m.weightKg / (heightM * heightM);
  const sexFlag = m.sex === 'male' ? 1 : 0;
  const bf = 1.2 * bmi + 0.23 * m.age - 10.8 * sexFlag - 5.4;
  return makeResult('bmi', bf, m.weightKg, m.sex, { bmi });
}

export function calcAllMethods(m: BodyMeasurementsMetric): Record<BfMethod, MethodResult> {
  return {
    navy: calcNavyBodyFat(m),
    army: calcArmyBodyFat(m),
    caliper: calcCaliperBodyFat(m),
    bmi: calcBmiEstimateBodyFat(m),
  };
}

export function calcTargetWeight(
  leanMassKg: number,
  currentWeightKg: number,
  targetBodyFatPct: number
): TargetWeightResult {
  if (leanMassKg <= 0 || currentWeightKg <= 0 || targetBodyFatPct < 2 || targetBodyFatPct >= 60) {
    return { valid: false, targetBodyFatPct, targetWeightKg: 0, deltaWeightKg: 0 };
  }
  const targetWeightKg = leanMassKg / (1 - targetBodyFatPct / 100);
  return {
    valid: true,
    targetBodyFatPct,
    targetWeightKg,
    deltaWeightKg: targetWeightKg - currentWeightKg,
  };
}

export function getArmyMaxBf(age: number, sex: Sex): number {
  const row =
    age <= 20
      ? ARMY_MAX_TABLE[0]
      : age <= 27
        ? ARMY_MAX_TABLE[1]
        : age <= 39
          ? ARMY_MAX_TABLE[2]
          : ARMY_MAX_TABLE[3];
  return sex === 'male' ? row.male : row.female;
}

export function getGaugePositionPct(bf: number, sex: Sex): number {
  const ranges = ACE_RANGES[sex];
  const min = ranges[0].min;
  const max = ranges[ranges.length - 1].max;
  return clamp(((bf - min) / (max - min)) * 100, 1, 99);
}

export function getExampleMeasurements(sex: Sex): BodyMeasurementsMetric {
  if (sex === 'female') {
    return {
      sex: 'female',
      age: 29,
      weightKg: 62,
      heightCm: 165,
      neckCm: 33,
      waistCm: 72,
      hipCm: 97,
      chestMm: 0,
      abdomenMm: 0,
      tricepsMm: 18,
      suprailiacMm: 14,
      thighMm: 22,
    };
  }
  return {
    sex: 'male',
    age: 30,
    weightKg: 78,
    heightCm: 178,
    neckCm: 38.5,
    waistCm: 85,
    hipCm: 98,
    chestMm: 12,
    abdomenMm: 18,
    tricepsMm: 0,
    suprailiacMm: 0,
    thighMm: 14,
  };
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '').replace(/\r?\n/g, ' ');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return /[",]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function buildComparisonCsv(
  results: MethodResult[],
  headers: {
    method: string;
    bodyFat: string;
    category: string;
    fatMass: string;
    leanMass: string;
    unitLabel: string;
  },
  labels: {
    methodNames: Record<BfMethod, string>;
    categoryNames: Record<BfCategoryKey, string>;
  },
  unit: UnitSystem
): string {
  const fmtMass = (kg: number) => (unit === 'metric' ? kg.toFixed(1) : kgToLbs(kg).toFixed(1));
  const lines = [
    [
      headers.method,
      headers.bodyFat,
      headers.category,
      `${headers.fatMass} (${headers.unitLabel})`,
      `${headers.leanMass} (${headers.unitLabel})`,
    ]
      .map(escapeCsvCell)
      .join(','),
  ];
  for (const r of results) {
    if (!r.valid) continue;
    lines.push(
      [
        labels.methodNames[r.method],
        `${r.bodyFatPct.toFixed(1)}%`,
        labels.categoryNames[r.category],
        fmtMass(r.fatMassKg),
        fmtMass(r.leanMassKg),
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return `\uFEFF${lines.join('\r\n')}`;
}
