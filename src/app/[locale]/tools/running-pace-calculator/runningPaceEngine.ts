/**
 * Pure running pace, split strategy, Riegel race predictor & training zone engine.
 * Informational only — not medical or professional coaching advice.
 */

export type PaceSolveMode = 'pace' | 'time' | 'distance';
export type DistanceUnit = 'km' | 'mi' | 'm';
export type SplitStrategy = 'even' | 'negative' | 'positive';

export const KM_PER_MILE = 1.609344;

export interface RacePreset {
  id: string;
  label: string;
  distanceKm: number;
}

export const RACE_PRESETS: readonly RacePreset[] = [
  { id: '1k', label: '1K', distanceKm: 1 },
  { id: '1mi', label: '1 mi', distanceKm: KM_PER_MILE },
  { id: '5k', label: '5K', distanceKm: 5 },
  { id: '10k', label: '10K', distanceKm: 10 },
  { id: '15k', label: '15K', distanceKm: 15 },
  { id: 'half', label: 'Half (21.1K)', distanceKm: 21.0975 },
  { id: 'marathon', label: 'Marathon (42.2K)', distanceKm: 42.195 },
  { id: '50k', label: '50K', distanceKm: 50 },
];

export function toKm(distance: number, unit: DistanceUnit): number {
  if (!Number.isFinite(distance) || distance <= 0) return 0;
  if (unit === 'mi') return distance * KM_PER_MILE;
  if (unit === 'm') return distance / 1000;
  return distance;
}

export function fromKm(km: number, unit: DistanceUnit): number {
  if (unit === 'mi') return km / KM_PER_MILE;
  if (unit === 'm') return km * 1000;
  return km;
}

export function hmsToSeconds(h: number, m: number, s: number): number {
  return Math.max(0, (h || 0) * 3600 + (m || 0) * 60 + (s || 0));
}

export function formatTimeHMS(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return '0:00';
  const rounded = Math.round(totalSeconds);
  const h = Math.floor(rounded / 3600);
  const m = Math.floor((rounded % 3600) / 60);
  const s = rounded % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function formatPaceMMSS(secPerUnit: number): string {
  if (!Number.isFinite(secPerUnit) || secPerUnit <= 0) return '0:00';
  const rounded = Math.round(secPerUnit);
  const m = Math.floor(rounded / 60);
  const s = rounded % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export interface SolvedPaceResult {
  distanceKm: number;
  totalSeconds: number;
  paceSecPerKm: number;
  paceSecPerMi: number;
  lap400mSeconds: number;
  speedKmh: number;
  speedMph: number;
}

export function solveRunningPace(
  distanceKm: number,
  totalSeconds: number
): SolvedPaceResult | null {
  if (distanceKm <= 0 || totalSeconds <= 0) return null;
  const paceSecPerKm = totalSeconds / distanceKm;
  const paceSecPerMi = paceSecPerKm * KM_PER_MILE;
  const lap400mSeconds = paceSecPerKm * 0.4;
  const speedKmh = 3600 / paceSecPerKm;
  const speedMph = speedKmh / KM_PER_MILE;
  return {
    distanceKm,
    totalSeconds,
    paceSecPerKm,
    paceSecPerMi,
    lap400mSeconds,
    speedKmh,
    speedMph,
  };
}

export interface SplitRow {
  index: number;
  distanceKm: number;
  label: string;
  segmentSeconds: number;
  segmentPaceSecPerKm: number;
  cumulativeSeconds: number;
}

/**
 * Generates km / mi / 400m lap splits preserving exact total finish time.
 * For negative splits, first segment is slower by +biasPct and last faster by -biasPct.
 */
export function buildSplits(
  totalDistanceKm: number,
  totalSeconds: number,
  splitUnit: 'km' | 'mi' | '400m',
  strategy: SplitStrategy,
  biasPct = 3
): SplitRow[] {
  if (totalDistanceKm <= 0 || totalSeconds <= 0) return [];
  const stepKm = splitUnit === 'mi' ? KM_PER_MILE : splitUnit === '400m' ? 0.4 : 1;
  const maxSplits = splitUnit === '400m' ? 120 : 100;
  const boundaries: number[] = [];
  let cursor = stepKm;
  while (cursor < totalDistanceKm - 1e-6 && boundaries.length < maxSplits - 1) {
    boundaries.push(cursor);
    cursor += stepKm;
  }
  boundaries.push(totalDistanceKm);

  const avgPace = totalSeconds / totalDistanceKm;
  const n = boundaries.length;
  const safeBias = Math.min(10, Math.max(0, biasPct)) / 100;

  // Assign raw weights per segment based on midpoint progress
  const rawSegs: { dist: number; kmEnd: number; weight: number }[] = [];
  let prev = 0;
  for (let i = 0; i < n; i++) {
    const end = boundaries[i];
    const dist = end - prev;
    const prog = n === 1 ? 0.5 : (prev + end) / 2 / totalDistanceKm;
    let factor = 1;
    if (strategy === 'negative') {
      factor = 1 + safeBias * (1 - 2 * prog);
    } else if (strategy === 'positive') {
      factor = 1 - safeBias * (1 - 2 * prog);
    }
    rawSegs.push({ dist, kmEnd: end, weight: dist * avgPace * factor });
    prev = end;
  }

  const weightSum = rawSegs.reduce((acc, r) => acc + r.weight, 0);
  const scale = weightSum > 0 ? totalSeconds / weightSum : 1;

  let cumulative = 0;
  return rawSegs.map((seg, i) => {
    const segmentSeconds = seg.weight * scale;
    cumulative += segmentSeconds;
    const unitDist =
      splitUnit === 'mi'
        ? seg.kmEnd / KM_PER_MILE
        : splitUnit === '400m'
          ? seg.kmEnd / 0.4
          : seg.kmEnd;
    const label =
      splitUnit === '400m'
        ? `${Math.round(seg.kmEnd * 1000)} m`
        : `${unitDist % 1 === 0 ? unitDist.toFixed(0) : unitDist.toFixed(2)} ${splitUnit}`;
    return {
      index: i + 1,
      distanceKm: seg.kmEnd,
      label,
      segmentSeconds,
      segmentPaceSecPerKm: segmentSeconds / seg.dist,
      cumulativeSeconds: cumulative,
    };
  });
}

export interface RacePrediction {
  id: string;
  label: string;
  distanceKm: number;
  predictedSeconds: number;
  paceSecPerKm: number;
  paceSecPerMi: number;
}

/**
 * Riegel's race time predictor: T2 = T1 * (D2 / D1)^1.06
 */
export function predictRaceTimes(baseDistanceKm: number, baseSeconds: number): RacePrediction[] {
  if (baseDistanceKm <= 0 || baseSeconds <= 0) return [];
  const targets = [
    { id: '1mi', label: '1 mi', distanceKm: KM_PER_MILE },
    { id: '5k', label: '5K', distanceKm: 5 },
    { id: '10k', label: '10K', distanceKm: 10 },
    { id: 'half', label: 'Half Marathon', distanceKm: 21.0975 },
    { id: 'marathon', label: 'Marathon', distanceKm: 42.195 },
  ];
  return targets.map((target) => {
    const predictedSeconds = baseSeconds * Math.pow(target.distanceKm / baseDistanceKm, 1.06);
    const paceSecPerKm = predictedSeconds / target.distanceKm;
    return {
      ...target,
      predictedSeconds,
      paceSecPerKm,
      paceSecPerMi: paceSecPerKm * KM_PER_MILE,
    };
  });
}

export interface TrainingZone {
  zone: 1 | 2 | 3 | 4 | 5;
  fastSecPerKm: number;
  slowSecPerKm: number;
  hrMin: number;
  hrMax: number;
  color: string;
}

/**
 * Estimates 5 educational training pace & HR zones from threshold pace (approx 10K–15K race effort)
 * using Tanaka max HR (208 - 0.7 * age) and optional Karvonen HRR when resting HR is provided.
 */
export function calculateTrainingZones(
  baseDistanceKm: number,
  baseSeconds: number,
  age: number,
  restingHr: number | null
): { thresholdPaceSecPerKm: number; maxHr: number; zones: TrainingZone[] } {
  const safeDist = baseDistanceKm > 0 ? baseDistanceKm : 5;
  const safeSec = baseSeconds > 0 ? baseSeconds : 1500;
  // Normalize input effort to an approximate 60-min lactate threshold (~15K equivalent for average runners)
  const thresholdSeconds = safeSec * Math.pow(13.5 / safeDist, 1.06);
  const thresholdPace = thresholdSeconds / 13.5;

  const safeAge = Math.min(100, Math.max(12, age || 30));
  const maxHr = Math.round(208 - 0.7 * safeAge);
  const hrVal = (pct: number) => {
    if (restingHr && restingHr >= 35 && restingHr < maxHr - 30) {
      return Math.round(restingHr + (maxHr - restingHr) * pct);
    }
    return Math.round(maxHr * pct);
  };

  // Pace multipliers relative to threshold pace (slower = higher number)
  const specs: {
    zone: 1 | 2 | 3 | 4 | 5;
    fast: number;
    slow: number;
    hrLo: number;
    hrHi: number;
    color: string;
  }[] = [
    { zone: 1, fast: 1.29, slow: 1.42, hrLo: 0.5, hrHi: 0.6, color: '#64748b' },
    { zone: 2, fast: 1.15, slow: 1.29, hrLo: 0.6, hrHi: 0.7, color: '#10b981' },
    { zone: 3, fast: 1.05, slow: 1.15, hrLo: 0.7, hrHi: 0.8, color: '#3b82f6' },
    { zone: 4, fast: 0.97, slow: 1.05, hrLo: 0.8, hrHi: 0.9, color: '#f59e0b' },
    { zone: 5, fast: 0.86, slow: 0.97, hrLo: 0.9, hrHi: 1.0, color: '#ef4444' },
  ];

  return {
    thresholdPaceSecPerKm: thresholdPace,
    maxHr,
    zones: specs.map((z) => ({
      zone: z.zone,
      fastSecPerKm: thresholdPace * z.fast,
      slowSecPerKm: thresholdPace * z.slow,
      hrMin: hrVal(z.hrLo),
      hrMax: hrVal(z.hrHi),
      color: z.color,
    })),
  };
}

export interface PaceChartRow {
  paceSecPerKm: number;
  paceSecPerMi: number;
  speedKmh: number;
  speedMph: number;
  time5k: number;
  time10k: number;
  timeHalf: number;
  timeMarathon: number;
}

export const REFERENCE_PACE_CHART: readonly PaceChartRow[] = [
  210, 240, 270, 300, 330, 360, 390, 420, 450, 480, 540, 600,
].map((sec) => ({
  paceSecPerKm: sec,
  paceSecPerMi: sec * KM_PER_MILE,
  speedKmh: 3600 / sec,
  speedMph: 3600 / (sec * KM_PER_MILE),
  time5k: sec * 5,
  time10k: sec * 10,
  timeHalf: sec * 21.0975,
  timeMarathon: sec * 42.195,
}));
