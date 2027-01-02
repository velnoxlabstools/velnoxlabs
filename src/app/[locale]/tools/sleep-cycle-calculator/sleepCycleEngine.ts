/**
 * Pure sleep cycle & bedtime calculator engine.
 * References National Sleep Foundation (NSF) / AASM recommended sleep duration ranges.
 * Informational only — not medical advice.
 */

export type SleepMode = 'wakeAt' | 'bedAt';

export type AgeGroupId =
  | 'newborn'
  | 'infant'
  | 'toddler'
  | 'preschool'
  | 'school'
  | 'teen'
  | 'youngAdult'
  | 'adult'
  | 'olderAdult';

export interface AgeGuideline {
  id: AgeGroupId;
  ageRange: string;
  minHours: number;
  maxHours: number;
  recCyclesMin: number;
  recCyclesMax: number;
}

export const AGE_GUIDELINES: readonly AgeGuideline[] = [
  {
    id: 'newborn',
    ageRange: '0–3 mo',
    minHours: 14,
    maxHours: 17,
    recCyclesMin: 9,
    recCyclesMax: 11,
  },
  {
    id: 'infant',
    ageRange: '4–11 mo',
    minHours: 12,
    maxHours: 15,
    recCyclesMin: 8,
    recCyclesMax: 10,
  },
  {
    id: 'toddler',
    ageRange: '1–2 yr',
    minHours: 11,
    maxHours: 14,
    recCyclesMin: 7,
    recCyclesMax: 9,
  },
  {
    id: 'preschool',
    ageRange: '3–5 yr',
    minHours: 10,
    maxHours: 13,
    recCyclesMin: 7,
    recCyclesMax: 9,
  },
  {
    id: 'school',
    ageRange: '6–13 yr',
    minHours: 9,
    maxHours: 11,
    recCyclesMin: 6,
    recCyclesMax: 7,
  },
  { id: 'teen', ageRange: '14–17 yr', minHours: 8, maxHours: 10, recCyclesMin: 5, recCyclesMax: 7 },
  {
    id: 'youngAdult',
    ageRange: '18–25 yr',
    minHours: 7,
    maxHours: 9,
    recCyclesMin: 5,
    recCyclesMax: 6,
  },
  { id: 'adult', ageRange: '26–64 yr', minHours: 7, maxHours: 9, recCyclesMin: 5, recCyclesMax: 6 },
  {
    id: 'olderAdult',
    ageRange: '65+ yr',
    minHours: 7,
    maxHours: 8,
    recCyclesMin: 5,
    recCyclesMax: 5,
  },
];

export type SleepQualityTier = 'optimal' | 'good' | 'minimum' | 'short';

export interface SleepOption {
  cycles: number;
  sleepMinutes: number;
  totalMinutesInBed: number;
  targetMinutesFromMidnight: number;
  hour: number;
  minute: number;
  dayOffset: number;
  tier: SleepQualityTier;
}

export function getAgeGuideline(id: AgeGroupId): AgeGuideline {
  return AGE_GUIDELINES.find((g) => g.id === id) ?? AGE_GUIDELINES[7];
}

export function parseTimeToMinutes(timeStr: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(timeStr.trim());
  if (!m) return 7 * 60;
  const h = Math.min(23, Math.max(0, Number(m[1])));
  const min = Math.min(59, Math.max(0, Number(m[2])));
  return h * 60 + min;
}

export function formatMinutesClock(minutesFromMidnight: number, hour12: boolean): string {
  const norm = ((Math.round(minutesFromMidnight) % 1440) + 1440) % 1440;
  const h = Math.floor(norm / 60);
  const m = norm % 60;
  if (!hour12) {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function classifyTier(sleepHours: number, guideline: AgeGuideline): SleepQualityTier {
  if (sleepHours >= guideline.minHours && sleepHours <= guideline.maxHours + 0.25) {
    return 'optimal';
  }
  if (sleepHours >= guideline.minHours - 0.1 && sleepHours > guideline.maxHours + 0.25) {
    return 'good';
  }
  if (sleepHours >= Math.max(6, guideline.minHours - 1.25)) {
    return 'minimum';
  }
  return 'short';
}

export function calculateSleepOptions(
  mode: SleepMode,
  anchorMinutes: number,
  cycleMinutes: number,
  latencyMinutes: number,
  ageGroup: AgeGroupId
): SleepOption[] {
  const safeCycle = Math.min(115, Math.max(70, cycleMinutes));
  const safeLatency = Math.min(60, Math.max(0, latencyMinutes));
  const guideline = getAgeGuideline(ageGroup);
  const cycleCounts = [6, 5, 4, 3];
  // Add 7 cycles for younger age brackets whose guideline starts >= 9h
  if (guideline.minHours >= 9) {
    cycleCounts.unshift(7);
  }

  return cycleCounts.map((cycles) => {
    const sleepMinutes = cycles * safeCycle;
    const totalMinutesInBed = sleepMinutes + safeLatency;
    const raw =
      mode === 'wakeAt' ? anchorMinutes - totalMinutesInBed : anchorMinutes + totalMinutesInBed;
    const dayOffset = Math.floor(raw / 1440);
    const wrapped = ((raw % 1440) + 1440) % 1440;
    const hour = Math.floor(wrapped / 60);
    const minute = wrapped % 60;
    return {
      cycles,
      sleepMinutes,
      totalMinutesInBed,
      targetMinutesFromMidnight: wrapped,
      hour,
      minute,
      dayOffset,
      tier: classifyTier(sleepMinutes / 60, guideline),
    };
  });
}

export function formatDurationHM(totalMinutes: number): string {
  const rounded = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

/**
 * Generates an RFC 5545 bedtime reminder .ics file for the next occurrence of targetHour:targetMin.
 */
export function buildSleepReminderIcs(
  title: string,
  description: string,
  targetHour: number,
  targetMinute: number
): string {
  const now = new Date();
  const start = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    targetHour,
    targetMinute,
    0
  );
  if (start.getTime() <= now.getTime()) {
    start.setDate(start.getDate() + 1);
  }
  const end = new Date(start.getTime() + 15 * 60000);
  const fmt = (d: Date) =>
    d
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d{3}Z$/, 'Z');
  const esc = (s: string) =>
    s.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//VelnoxLabs//Sleep Cycle Calculator//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:velnoxlabs-sleep-${start.getTime()}@velnoxlabs.com`,
    `DTSTAMP:${fmt(now)}`,
    `DTSTART:${fmt(start)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:${esc(title)}`,
    `DESCRIPTION:${esc(description)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}
