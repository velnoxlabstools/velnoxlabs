export type AttendanceStatus = 'empty' | 'invalid' | 'on_track' | 'need_more' | 'impossible_100';

export interface AttendanceResult {
  attended: number;
  total: number;
  missed: number;
  targetPercent: number;
  currentPercent: number;
  status: AttendanceStatus;
  safeToMiss: number;
  mustAttend: number;
  gapFromTarget: number;
}

export interface WhatIfResult {
  newAttended: number;
  newTotal: number;
  newMissed: number;
  newPercent: number;
  deltaPercent: number;
  meetsTarget: boolean;
  safeToMiss: number;
  mustAttend: number;
  impossible100: boolean;
}

export interface AttendanceRowInput {
  id: string;
  name: string;
  attended: string;
  total: string;
}

export interface EvaluatedAttendanceRow {
  id: string;
  name: string;
  result: AttendanceResult;
}

export interface AggregateAttendanceResult {
  rows: EvaluatedAttendanceRow[];
  overall: AttendanceResult;
  validRowCount: number;
  invalidRowCount: number;
}

export interface MonthlyEvaluatedRow {
  id: string;
  name: string;
  result: AttendanceResult;
  cumulativeAttended: number;
  cumulativeTotal: number;
  cumulativePercent: number;
}

export const TARGET_PRESETS = [75, 80, 85, 90, 100] as const;

function parseNonNegInt(raw: string): number | null {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return null;
  if (!/^\d+$/.test(trimmed)) return null;
  const n = Number(trimmed);
  if (!Number.isSafeInteger(n) || n < 0 || n > 1_000_000) return null;
  return n;
}

export function clampTargetPercent(raw: string | number): number {
  const num = typeof raw === 'number' ? raw : Number(String(raw ?? '').trim());
  if (!Number.isFinite(num)) return 75;
  if (num < 1) return 1;
  if (num > 100) return 100;
  return Math.round(num * 100) / 100;
}

/**
 * Exact integer-scaled attendance solver (scale = 10,000 => exact to 0.01% targets).
 */
export function calculateAttendance(
  attendedRaw: string | number,
  totalRaw: string | number,
  targetRaw: string | number
): AttendanceResult {
  const targetPercent = clampTargetPercent(targetRaw);
  const targetScaled = Math.round(targetPercent * 100); // out of 10000

  const attendedParsed =
    typeof attendedRaw === 'number'
      ? Number.isSafeInteger(attendedRaw) && attendedRaw >= 0 && attendedRaw <= 1_000_000
        ? attendedRaw
        : null
      : parseNonNegInt(attendedRaw);
  const totalParsed =
    typeof totalRaw === 'number'
      ? Number.isSafeInteger(totalRaw) && totalRaw >= 0 && totalRaw <= 1_000_000
        ? totalRaw
        : null
      : parseNonNegInt(totalRaw);

  if (attendedParsed === null || totalParsed === null) {
    return {
      attended: attendedParsed ?? 0,
      total: totalParsed ?? 0,
      missed: 0,
      targetPercent,
      currentPercent: 0,
      status: 'empty',
      safeToMiss: 0,
      mustAttend: 0,
      gapFromTarget: 0,
    };
  }

  if (totalParsed === 0) {
    return {
      attended: attendedParsed,
      total: 0,
      missed: 0,
      targetPercent,
      currentPercent: 0,
      status: attendedParsed > 0 ? 'invalid' : 'empty',
      safeToMiss: 0,
      mustAttend: 0,
      gapFromTarget: 0,
    };
  }

  if (attendedParsed > totalParsed) {
    return {
      attended: attendedParsed,
      total: totalParsed,
      missed: 0,
      targetPercent,
      currentPercent: 0,
      status: 'invalid',
      safeToMiss: 0,
      mustAttend: 0,
      gapFromTarget: 0,
    };
  }

  const missed = totalParsed - attendedParsed;
  const currentPercent = (attendedParsed / totalParsed) * 100;
  const lhs = attendedParsed * 10000;
  const rhs = targetScaled * totalParsed;

  if (lhs >= rhs) {
    const safeToMiss = targetScaled === 10000 ? 0 : Math.floor((lhs - rhs) / targetScaled);
    return {
      attended: attendedParsed,
      total: totalParsed,
      missed,
      targetPercent,
      currentPercent,
      status: 'on_track',
      safeToMiss: Math.max(0, safeToMiss),
      mustAttend: 0,
      gapFromTarget: currentPercent - targetPercent,
    };
  }

  if (targetScaled === 10000) {
    return {
      attended: attendedParsed,
      total: totalParsed,
      missed,
      targetPercent,
      currentPercent,
      status: 'impossible_100',
      safeToMiss: 0,
      mustAttend: 0,
      gapFromTarget: currentPercent - targetPercent,
    };
  }

  const denom = 10000 - targetScaled;
  const numerator = rhs - lhs;
  const mustAttend = Math.ceil(numerator / denom);

  return {
    attended: attendedParsed,
    total: totalParsed,
    missed,
    targetPercent,
    currentPercent,
    status: 'need_more',
    safeToMiss: 0,
    mustAttend: Math.max(0, mustAttend),
    gapFromTarget: currentPercent - targetPercent,
  };
}

export function simulateWhatIf(
  attendedRaw: string | number,
  totalRaw: string | number,
  targetRaw: string | number,
  futureAttendRaw: string | number,
  futureMissRaw: string | number
): WhatIfResult {
  const base = calculateAttendance(attendedRaw, totalRaw, targetRaw);
  const fAttend = Math.max(0, Math.floor(Number(futureAttendRaw) || 0));
  const fMiss = Math.max(0, Math.floor(Number(futureMissRaw) || 0));

  const newAttended = base.attended + fAttend;
  const newTotal = base.total + fAttend + fMiss;
  const projected = calculateAttendance(newAttended, newTotal, base.targetPercent);

  return {
    newAttended,
    newTotal,
    newMissed: projected.missed,
    newPercent: projected.currentPercent,
    deltaPercent:
      newTotal > 0 && base.total > 0 ? projected.currentPercent - base.currentPercent : 0,
    meetsTarget: projected.status === 'on_track',
    safeToMiss: projected.safeToMiss,
    mustAttend: projected.mustAttend,
    impossible100: projected.status === 'impossible_100',
  };
}

export function evaluateSubjectRows(
  rows: AttendanceRowInput[],
  targetRaw: string | number
): AggregateAttendanceResult {
  const targetPercent = clampTargetPercent(targetRaw);
  let sumAttended = 0;
  let sumTotal = 0;
  let validRowCount = 0;
  let invalidRowCount = 0;

  const evaluated = rows.map((row) => {
    const result = calculateAttendance(row.attended, row.total, targetPercent);
    if (result.status === 'invalid') {
      invalidRowCount += 1;
    } else if (result.status !== 'empty') {
      validRowCount += 1;
      sumAttended += result.attended;
      sumTotal += result.total;
    }
    return {
      id: row.id,
      name: row.name,
      result,
    };
  });

  const overall = calculateAttendance(sumAttended, sumTotal, targetPercent);
  return {
    rows: evaluated,
    overall,
    validRowCount,
    invalidRowCount,
  };
}

export function evaluateMonthlyRows(
  rows: AttendanceRowInput[],
  targetRaw: string | number
): { rows: MonthlyEvaluatedRow[]; overall: AttendanceResult } {
  const targetPercent = clampTargetPercent(targetRaw);
  let cumAttended = 0;
  let cumTotal = 0;

  const evaluated: MonthlyEvaluatedRow[] = rows.map((row) => {
    const result = calculateAttendance(row.attended, row.total, targetPercent);
    if (result.status !== 'empty' && result.status !== 'invalid') {
      cumAttended += result.attended;
      cumTotal += result.total;
    }
    const cumulativePercent = cumTotal > 0 ? (cumAttended / cumTotal) * 100 : 0;
    return {
      id: row.id,
      name: row.name,
      result,
      cumulativeAttended: cumAttended,
      cumulativeTotal: cumTotal,
      cumulativePercent,
    };
  });

  return {
    rows: evaluated,
    overall: calculateAttendance(cumAttended, cumTotal, targetPercent),
  };
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function buildAttendanceCsv(headers: string[], rows: Array<Array<string | number>>): string {
  const allRows = [headers, ...rows];
  return `${allRows.map((r) => r.map(escapeCsvCell).join(',')).join('\r\n')}\r\n`;
}

export function formatPct(val: number): string {
  return `${val.toFixed(2)}%`;
}
