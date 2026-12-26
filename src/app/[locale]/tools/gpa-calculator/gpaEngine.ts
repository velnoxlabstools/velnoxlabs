export type ScalePreset = 'standard4' | 'noAPlus' | 'noPlusMinus' | 'canada43';
export type CourseLevel = 'regular' | 'honors' | 'ap';
export type ConvertSource = 'percent100' | 'scale5' | 'scale20' | 'scale10' | 'gpa4';

export interface CourseRow {
  id: string;
  name: string;
  grade: string;
  credits: string;
  level: CourseLevel;
}

export interface SemesterBlock {
  id: string;
  name: string;
  courses: CourseRow[];
}

export interface GradeOption {
  label: string;
  points: number | null; // null = excluded from GPA denominator (P, NP, W)
  minPercent?: number;
}

export const GRADE_TABLES: Record<ScalePreset, GradeOption[]> = {
  standard4: [
    { label: 'A+', points: 4.0, minPercent: 97 },
    { label: 'A', points: 4.0, minPercent: 93 },
    { label: 'A-', points: 3.7, minPercent: 90 },
    { label: 'B+', points: 3.3, minPercent: 87 },
    { label: 'B', points: 3.0, minPercent: 83 },
    { label: 'B-', points: 2.7, minPercent: 80 },
    { label: 'C+', points: 2.3, minPercent: 77 },
    { label: 'C', points: 2.0, minPercent: 73 },
    { label: 'C-', points: 1.7, minPercent: 70 },
    { label: 'D+', points: 1.3, minPercent: 67 },
    { label: 'D', points: 1.0, minPercent: 63 },
    { label: 'D-', points: 0.7, minPercent: 60 },
    { label: 'F', points: 0.0, minPercent: 0 },
    { label: 'P', points: null },
    { label: 'W', points: null },
  ],
  noAPlus: [
    { label: 'A', points: 4.0, minPercent: 93 },
    { label: 'A-', points: 3.7, minPercent: 90 },
    { label: 'B+', points: 3.3, minPercent: 87 },
    { label: 'B', points: 3.0, minPercent: 83 },
    { label: 'B-', points: 2.7, minPercent: 80 },
    { label: 'C+', points: 2.3, minPercent: 77 },
    { label: 'C', points: 2.0, minPercent: 73 },
    { label: 'C-', points: 1.7, minPercent: 70 },
    { label: 'D+', points: 1.3, minPercent: 67 },
    { label: 'D', points: 1.0, minPercent: 63 },
    { label: 'D-', points: 0.7, minPercent: 60 },
    { label: 'F', points: 0.0, minPercent: 0 },
    { label: 'P', points: null },
    { label: 'W', points: null },
  ],
  noPlusMinus: [
    { label: 'A', points: 4.0, minPercent: 90 },
    { label: 'B', points: 3.0, minPercent: 80 },
    { label: 'C', points: 2.0, minPercent: 70 },
    { label: 'D', points: 1.0, minPercent: 60 },
    { label: 'F', points: 0.0, minPercent: 0 },
    { label: 'P', points: null },
    { label: 'W', points: null },
  ],
  canada43: [
    { label: 'A+', points: 4.3, minPercent: 90 },
    { label: 'A', points: 4.0, minPercent: 85 },
    { label: 'A-', points: 3.7, minPercent: 80 },
    { label: 'B+', points: 3.3, minPercent: 77 },
    { label: 'B', points: 3.0, minPercent: 73 },
    { label: 'B-', points: 2.7, minPercent: 70 },
    { label: 'C+', points: 2.3, minPercent: 67 },
    { label: 'C', points: 2.0, minPercent: 63 },
    { label: 'C-', points: 1.7, minPercent: 60 },
    { label: 'D+', points: 1.3, minPercent: 57 },
    { label: 'D', points: 1.0, minPercent: 53 },
    { label: 'D-', points: 0.7, minPercent: 50 },
    { label: 'F', points: 0.0, minPercent: 0 },
    { label: 'P', points: null },
    { label: 'W', points: null },
  ],
};

export function getMaxScale(preset: ScalePreset, weighted: boolean): number {
  const base = preset === 'canada43' ? 4.3 : 4.0;
  return weighted ? base + 1.0 : base;
}

export function getCourseBonus(level: CourseLevel, basePoints: number, weighted: boolean): number {
  if (!weighted || basePoints <= 0) return 0; // Failing grades (F = 0.0) receive no bonus
  if (level === 'honors') return 0.5;
  if (level === 'ap') return 1.0;
  return 0;
}

export function lookupGradePoints(preset: ScalePreset, label: string): number | null {
  const table = GRADE_TABLES[preset];
  const exact = table.find((g) => g.label === label);
  if (exact) return exact.points;
  // Fallback when switching presets (e.g., A+ -> A or B- -> B)
  if (label === 'A+') return 4.0;
  if (label.endsWith('+') || label.endsWith('-')) {
    const base = table.find((g) => g.label === label[0]);
    if (base) return base.points;
  }
  return null;
}

export interface SemesterSummary {
  id: string;
  unweightedGpa: number;
  weightedGpa: number;
  credits: number;
  unweightedPoints: number;
  weightedPoints: number;
  gradedCourses: number;
}

export interface OverallGpaSummary {
  semesters: SemesterSummary[];
  termUnweightedGpa: number;
  termWeightedGpa: number;
  termCredits: number;
  termGradedCourses: number;
  cumulativeUnweightedGpa: number;
  cumulativeWeightedGpa: number;
  cumulativeCredits: number;
  hasPrior: boolean;
}

export function calculateGpaSummary(
  semesters: SemesterBlock[],
  preset: ScalePreset,
  weighted: boolean,
  useCredits: boolean,
  priorGpaRaw: string,
  priorCreditsRaw: string
): OverallGpaSummary {
  let termCredits = 0;
  let termUnweightedPts = 0;
  let termWeightedPts = 0;
  let termGradedCourses = 0;

  const semSummaries: SemesterSummary[] = semesters.map((sem) => {
    let credits = 0;
    let uPts = 0;
    let wPts = 0;
    let gradedCourses = 0;

    for (const c of sem.courses) {
      const basePts = lookupGradePoints(preset, c.grade);
      if (basePts === null) continue;
      const cr = useCredits ? parseFloat(c.credits) : 1;
      if (!Number.isFinite(cr) || cr <= 0) continue;

      const bonus = getCourseBonus(c.level, basePts, weighted);
      credits += cr;
      uPts += basePts * cr;
      wPts += (basePts + bonus) * cr;
      gradedCourses += 1;
    }

    termCredits += credits;
    termUnweightedPts += uPts;
    termWeightedPts += wPts;
    termGradedCourses += gradedCourses;

    return {
      id: sem.id,
      unweightedGpa: credits > 0 ? uPts / credits : 0,
      weightedGpa: credits > 0 ? wPts / credits : 0,
      credits,
      unweightedPoints: uPts,
      weightedPoints: wPts,
      gradedCourses,
    };
  });

  const priorGpa = parseFloat(priorGpaRaw);
  const priorCredits = parseFloat(priorCreditsRaw);
  const maxScale = getMaxScale(preset, weighted);
  const hasPrior =
    Number.isFinite(priorGpa) &&
    priorGpa >= 0 &&
    priorGpa <= maxScale &&
    Number.isFinite(priorCredits) &&
    priorCredits > 0;

  const termUnweightedGpa = termCredits > 0 ? termUnweightedPts / termCredits : 0;
  const termWeightedGpa = termCredits > 0 ? termWeightedPts / termCredits : 0;

  const cumulativeCredits = hasPrior ? priorCredits + termCredits : termCredits;
  const cumulativeUnweightedGpa =
    cumulativeCredits > 0
      ? ((hasPrior ? priorGpa * priorCredits : 0) + termUnweightedPts) / cumulativeCredits
      : 0;
  const cumulativeWeightedGpa =
    cumulativeCredits > 0
      ? ((hasPrior ? priorGpa * priorCredits : 0) + termWeightedPts) / cumulativeCredits
      : 0;

  return {
    semesters: semSummaries,
    termUnweightedGpa,
    termWeightedGpa,
    termCredits,
    termGradedCourses,
    cumulativeUnweightedGpa,
    cumulativeWeightedGpa,
    cumulativeCredits,
    hasPrior,
  };
}

export interface TargetGpaResult {
  status: 'achievable' | 'already_achieved' | 'impossible' | 'invalid';
  requiredGpa: number;
  maxPossibleGpa: number;
}

export function solveTargetGpa(
  currentGpaRaw: string,
  completedCreditsRaw: string,
  targetGpaRaw: string,
  plannedCreditsRaw: string,
  maxScale: number
): TargetGpaResult {
  const currentGpa = parseFloat(currentGpaRaw);
  const completed = parseFloat(completedCreditsRaw);
  const targetGpa = parseFloat(targetGpaRaw);
  const planned = parseFloat(plannedCreditsRaw);

  if (
    !Number.isFinite(currentGpa) ||
    currentGpa < 0 ||
    currentGpa > maxScale ||
    !Number.isFinite(completed) ||
    completed < 0 ||
    !Number.isFinite(targetGpa) ||
    targetGpa < 0 ||
    targetGpa > maxScale ||
    !Number.isFinite(planned) ||
    planned <= 0
  ) {
    return { status: 'invalid', requiredGpa: 0, maxPossibleGpa: 0 };
  }

  const totalCredits = completed + planned;
  const requiredGpa = (targetGpa * totalCredits - currentGpa * completed) / planned;
  const maxPossibleGpa = (currentGpa * completed + maxScale * planned) / totalCredits;

  if (requiredGpa <= 0) {
    return { status: 'already_achieved', requiredGpa: 0, maxPossibleGpa };
  }
  if (requiredGpa > maxScale + 1e-9) {
    return { status: 'impossible', requiredGpa, maxPossibleGpa };
  }
  return { status: 'achievable', requiredGpa, maxPossibleGpa };
}

export interface ConversionResult {
  valid: boolean;
  gpa4: number;
  scale5: number;
  scale20: number;
  scale10: number;
  percentApprox: number;
  letter: string;
  ukClassKey: 'uk_first' | 'uk_21' | 'uk_22' | 'uk_third' | 'uk_fail';
}

function percentToGpa4(pct: number): number {
  if (pct >= 93) return 4.0;
  if (pct >= 90) return 3.7;
  if (pct >= 87) return 3.3;
  if (pct >= 83) return 3.0;
  if (pct >= 80) return 2.7;
  if (pct >= 77) return 2.3;
  if (pct >= 73) return 2.0;
  if (pct >= 70) return 1.7;
  if (pct >= 67) return 1.3;
  if (pct >= 63) return 1.0;
  if (pct >= 60) return 0.7;
  return 0.0;
}

function gpa4ToLetter(gpa: number): string {
  if (gpa >= 3.85) return 'A';
  if (gpa >= 3.5) return 'A-';
  if (gpa >= 3.15) return 'B+';
  if (gpa >= 2.85) return 'B';
  if (gpa >= 2.5) return 'B-';
  if (gpa >= 2.15) return 'C+';
  if (gpa >= 1.85) return 'C';
  if (gpa >= 1.5) return 'C-';
  if (gpa >= 1.15) return 'D+';
  if (gpa >= 0.85) return 'D';
  if (gpa >= 0.5) return 'D-';
  return 'F';
}

function gpa4ToUkClass(gpa: number): ConversionResult['ukClassKey'] {
  if (gpa >= 3.7) return 'uk_first';
  if (gpa >= 3.3) return 'uk_21';
  if (gpa >= 2.7) return 'uk_22';
  if (gpa >= 2.0) return 'uk_third';
  return 'uk_fail';
}

export function convertGradeScale(source: ConvertSource, valueRaw: string): ConversionResult {
  const val = parseFloat(valueRaw);
  const empty: ConversionResult = {
    valid: false,
    gpa4: 0,
    scale5: 0,
    scale20: 0,
    scale10: 0,
    percentApprox: 0,
    letter: '—',
    ukClassKey: 'uk_fail',
  };
  if (!Number.isFinite(val) || val < 0) return empty;

  let gpa4 = 0;
  let percentApprox = 0;

  if (source === 'percent100') {
    if (val > 100) return empty;
    percentApprox = val;
    gpa4 = percentToGpa4(val);
  } else if (source === 'scale5') {
    if (val > 5) return empty;
    gpa4 = Math.min(4.0, (val / 5.0) * 4.0);
    percentApprox = (val / 5.0) * 100;
  } else if (source === 'scale20') {
    if (val > 20) return empty;
    gpa4 = Math.min(4.0, (val / 20.0) * 4.0);
    percentApprox = (val / 20.0) * 100;
  } else if (source === 'scale10') {
    if (val > 10) return empty;
    gpa4 = Math.min(4.0, (val / 10.0) * 4.0);
    percentApprox = (val / 10.0) * 100;
  } else {
    if (val > 4.0) return empty;
    gpa4 = val;
    percentApprox = val >= 4 ? 95 : Math.max(0, Math.min(100, 55 + val * 10));
  }

  return {
    valid: true,
    gpa4,
    scale5: (gpa4 / 4.0) * 5.0,
    scale20: (gpa4 / 4.0) * 20.0,
    scale10: (gpa4 / 4.0) * 10.0,
    percentApprox,
    letter: gpa4ToLetter(gpa4),
    ukClassKey: gpa4ToUkClass(gpa4),
  };
}

function escapeCsvCell(value: string): string {
  const s = value.replace(/"/g, '""');
  return /[",\n]/.test(s) ? `"${s}"` : s;
}

export function buildGpaCsv(
  semesters: SemesterBlock[],
  summary: OverallGpaSummary,
  preset: ScalePreset,
  weighted: boolean,
  useCredits: boolean
): string {
  const rows: string[] = ['Semester,Course,Level,Grade,Credits,Points'];
  for (const sem of semesters) {
    for (const c of sem.courses) {
      const basePts = lookupGradePoints(preset, c.grade);
      const pts =
        basePts === null
          ? 'Excluded'
          : (basePts + getCourseBonus(c.level, basePts, weighted)).toFixed(2);
      const cr = useCredits ? c.credits : '1';
      rows.push(
        [
          escapeCsvCell(sem.name),
          escapeCsvCell(c.name),
          escapeCsvCell(c.level),
          escapeCsvCell(c.grade),
          escapeCsvCell(cr),
          escapeCsvCell(pts),
        ].join(',')
      );
    }
  }
  rows.push('');
  rows.push(`Term Unweighted GPA,${summary.termUnweightedGpa.toFixed(2)}`);
  if (weighted) rows.push(`Term Weighted GPA,${summary.termWeightedGpa.toFixed(2)}`);
  rows.push(`Cumulative Unweighted GPA,${summary.cumulativeUnweightedGpa.toFixed(2)}`);
  if (weighted) rows.push(`Cumulative Weighted GPA,${summary.cumulativeWeightedGpa.toFixed(2)}`);
  rows.push(`Total Credits,${summary.cumulativeCredits.toFixed(1)}`);
  return rows.join('\n');
}
