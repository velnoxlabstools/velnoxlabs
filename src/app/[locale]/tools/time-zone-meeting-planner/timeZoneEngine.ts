/**
 * Pure DST-aware time zone conversion and meeting overlap engine.
 * Relies solely on standard Intl.DateTimeFormat (IANA tzdb) — zero API calls.
 */

export interface CityZone {
  id: string;
  city: string;
  country: string;
  timeZone: string;
}

export const CITY_ZONES: readonly CityZone[] = [
  { id: 'utc', city: 'UTC', country: 'Global', timeZone: 'UTC' },
  { id: 'honolulu', city: 'Honolulu', country: 'US', timeZone: 'Pacific/Honolulu' },
  { id: 'los-angeles', city: 'Los Angeles', country: 'US', timeZone: 'America/Los_Angeles' },
  { id: 'denver', city: 'Denver', country: 'US', timeZone: 'America/Denver' },
  { id: 'chicago', city: 'Chicago', country: 'US', timeZone: 'America/Chicago' },
  { id: 'new-york', city: 'New York', country: 'US', timeZone: 'America/New_York' },
  { id: 'toronto', city: 'Toronto', country: 'CA', timeZone: 'America/Toronto' },
  { id: 'mexico-city', city: 'Mexico City', country: 'MX', timeZone: 'America/Mexico_City' },
  { id: 'sao-paulo', city: 'São Paulo', country: 'BR', timeZone: 'America/Sao_Paulo' },
  {
    id: 'buenos-aires',
    city: 'Buenos Aires',
    country: 'AR',
    timeZone: 'America/Argentina/Buenos_Aires',
  },
  { id: 'london', city: 'London', country: 'UK', timeZone: 'Europe/London' },
  { id: 'dublin', city: 'Dublin', country: 'IE', timeZone: 'Europe/Dublin' },
  { id: 'lisbon', city: 'Lisbon', country: 'PT', timeZone: 'Europe/Lisbon' },
  { id: 'paris', city: 'Paris', country: 'FR', timeZone: 'Europe/Paris' },
  { id: 'madrid', city: 'Madrid', country: 'ES', timeZone: 'Europe/Madrid' },
  { id: 'berlin', city: 'Berlin', country: 'DE', timeZone: 'Europe/Berlin' },
  { id: 'rome', city: 'Rome', country: 'IT', timeZone: 'Europe/Rome' },
  { id: 'amsterdam', city: 'Amsterdam', country: 'NL', timeZone: 'Europe/Amsterdam' },
  { id: 'zurich', city: 'Zurich', country: 'CH', timeZone: 'Europe/Zurich' },
  { id: 'stockholm', city: 'Stockholm', country: 'SE', timeZone: 'Europe/Stockholm' },
  { id: 'warsaw', city: 'Warsaw', country: 'PL', timeZone: 'Europe/Warsaw' },
  { id: 'moscow', city: 'Moscow', country: 'RU', timeZone: 'Europe/Moscow' },
  { id: 'istanbul', city: 'Istanbul', country: 'TR', timeZone: 'Europe/Istanbul' },
  { id: 'cairo', city: 'Cairo', country: 'EG', timeZone: 'Africa/Cairo' },
  { id: 'johannesburg', city: 'Johannesburg', country: 'ZA', timeZone: 'Africa/Johannesburg' },
  { id: 'lagos', city: 'Lagos', country: 'NG', timeZone: 'Africa/Lagos' },
  { id: 'dubai', city: 'Dubai', country: 'AE', timeZone: 'Asia/Dubai' },
  { id: 'riyadh', city: 'Riyadh', country: 'SA', timeZone: 'Asia/Riyadh' },
  { id: 'mumbai', city: 'Mumbai / Delhi', country: 'IN', timeZone: 'Asia/Kolkata' },
  { id: 'bangkok', city: 'Bangkok', country: 'TH', timeZone: 'Asia/Bangkok' },
  { id: 'jakarta', city: 'Jakarta', country: 'ID', timeZone: 'Asia/Jakarta' },
  { id: 'singapore', city: 'Singapore', country: 'SG', timeZone: 'Asia/Singapore' },
  { id: 'hong-kong', city: 'Hong Kong', country: 'HK', timeZone: 'Asia/Hong_Kong' },
  { id: 'shanghai', city: 'Shanghai / Beijing', country: 'CN', timeZone: 'Asia/Shanghai' },
  { id: 'taipei', city: 'Taipei', country: 'TW', timeZone: 'Asia/Taipei' },
  { id: 'manila', city: 'Manila', country: 'PH', timeZone: 'Asia/Manila' },
  { id: 'tokyo', city: 'Tokyo', country: 'JP', timeZone: 'Asia/Tokyo' },
  { id: 'seoul', city: 'Seoul', country: 'KR', timeZone: 'Asia/Seoul' },
  { id: 'sydney', city: 'Sydney', country: 'AU', timeZone: 'Australia/Sydney' },
  { id: 'melbourne', city: 'Melbourne', country: 'AU', timeZone: 'Australia/Melbourne' },
  { id: 'auckland', city: 'Auckland', country: 'NZ', timeZone: 'Pacific/Auckland' },
];

export const DEFAULT_CITY_IDS = ['new-york', 'london', 'berlin', 'tokyo'];
export const EXAMPLE_CITY_IDS = ['los-angeles', 'new-york', 'london', 'berlin', 'tokyo', 'sydney'];

export function getDefaultPresetForLocale(locale: string): {
  baseCityId: string;
  cityIds: string[];
} {
  const short = locale.split('-')[0].toLowerCase();
  switch (short) {
    case 'ja':
      return { baseCityId: 'tokyo', cityIds: ['tokyo', 'seoul', 'london', 'new-york'] };
    case 'zh':
      return { baseCityId: 'shanghai', cityIds: ['shanghai', 'tokyo', 'london', 'new-york'] };
    case 'ko':
      return { baseCityId: 'seoul', cityIds: ['seoul', 'tokyo', 'london', 'new-york'] };
    case 'ru':
      return { baseCityId: 'moscow', cityIds: ['moscow', 'berlin', 'london', 'new-york'] };
    case 'de':
      return { baseCityId: 'berlin', cityIds: ['berlin', 'london', 'new-york', 'tokyo'] };
    case 'fr':
      return { baseCityId: 'paris', cityIds: ['paris', 'london', 'new-york', 'tokyo'] };
    case 'es':
      return { baseCityId: 'madrid', cityIds: ['madrid', 'mexico-city', 'new-york', 'london'] };
    case 'it':
      return { baseCityId: 'rome', cityIds: ['rome', 'london', 'new-york', 'tokyo'] };
    case 'pt':
      return { baseCityId: 'sao-paulo', cityIds: ['sao-paulo', 'lisbon', 'new-york', 'london'] };
    default:
      return { baseCityId: 'new-york', cityIds: DEFAULT_CITY_IDS };
  }
}

export interface LocalParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

export type WorkSlotStatus = 'working' | 'stretch' | 'off';

export function getCityById(id: string): CityZone | undefined {
  return CITY_ZONES.find((c) => c.id === id);
}

/**
 * Extracts wall-clock date/time parts in an IANA timezone for a UTC Date.
 */
export function getLocalParts(date: Date, timeZone: string): LocalParts {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const parts = fmt.formatToParts(date);
  const pick = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const rawHour = pick('hour');
  return {
    year: pick('year'),
    month: pick('month'),
    day: pick('day'),
    hour: rawHour === 24 ? 0 : rawHour,
    minute: pick('minute'),
    second: pick('second'),
  };
}

/**
 * Returns timezone offset from UTC in minutes (east positive, e.g. Tokyo = +540, NYC EST = -300).
 */
export function getOffsetMinutes(date: Date, timeZone: string): number {
  const p = getLocalParts(date, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  const roundedUtc = Math.floor(date.getTime() / 1000) * 1000;
  return Math.round((asUtc - roundedUtc) / 60000);
}

export function formatUtcOffset(offsetMinutes: number): string {
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const abs = Math.abs(offsetMinutes);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return m === 0 ? `UTC${sign}${h}` : `UTC${sign}${h}:${String(m).padStart(2, '0')}`;
}

export function getZoneAbbr(date: Date, timeZone: string, locale = 'en-US'): string {
  try {
    const parts = new Intl.DateTimeFormat(locale, {
      timeZone,
      timeZoneName: 'short',
    }).formatToParts(date);
    return parts.find((p) => p.type === 'timeZoneName')?.value ?? timeZone;
  } catch {
    return timeZone;
  }
}

export function isDstActive(date: Date, timeZone: string): boolean {
  const year = date.getUTCFullYear();
  const jan = getOffsetMinutes(new Date(Date.UTC(year, 0, 15, 12)), timeZone);
  const jul = getOffsetMinutes(new Date(Date.UTC(year, 6, 15, 12)), timeZone);
  const maxOffset = Math.max(jan, jul);
  const minOffset = Math.min(jan, jul);
  if (maxOffset === minOffset) return false;
  return getOffsetMinutes(date, timeZone) === maxOffset;
}

/**
 * Converts a wall-clock date/time (YYYY-MM-DD, hour, minute) in `timeZone` to exact UTC Date.
 * Uses a 2-pass refinement to handle DST transition boundaries reliably.
 */
export function zonedLocalToUtc(
  dateStr: string,
  hour: number,
  minute: number,
  timeZone: string
): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  const y = match ? Number(match[1]) : 2027;
  const mo = match ? Number(match[2]) : 1;
  const d = match ? Number(match[3]) : 15;
  const naiveUtc = Date.UTC(y, mo - 1, d, hour, minute, 0);
  const pass1Offset = getOffsetMinutes(new Date(naiveUtc), timeZone);
  const pass1Utc = naiveUtc - pass1Offset * 60000;
  const pass2Offset = getOffsetMinutes(new Date(pass1Utc), timeZone);
  return new Date(naiveUtc - pass2Offset * 60000);
}

export function classifyWorkStatus(hour: number, minute = 0): WorkSlotStatus {
  const t = hour + minute / 60;
  if (t >= 9 && t < 17.5) return 'working';
  if ((t >= 7 && t < 9) || (t >= 17.5 && t < 20.5)) return 'stretch';
  return 'off';
}

export function formatTimeInZone(
  date: Date,
  timeZone: string,
  locale: string,
  hour12: boolean
): string {
  try {
    return new Intl.DateTimeFormat(locale, {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hour12,
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hour12,
    }).format(date);
  }
}

export function formatDateShortInZone(date: Date, timeZone: string, locale: string): string {
  try {
    return new Intl.DateTimeFormat(locale, {
      timeZone,
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat('en-US', {
      timeZone,
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    }).format(date);
  }
}

export function getDayDelta(baseDate: Date, baseTz: string, targetTz: string): number {
  const b = getLocalParts(baseDate, baseTz);
  const t = getLocalParts(baseDate, targetTz);
  const bDay = Date.UTC(b.year, b.month - 1, b.day);
  const tDay = Date.UTC(t.year, t.month - 1, t.day);
  return Math.round((tDay - bDay) / 86400000);
}

export interface MeetingSlotRecommendation {
  baseHour: number;
  utcDate: Date;
  score: number;
  workingCount: number;
  stretchCount: number;
  offCount: number;
}

/**
 * Evaluates all 24 hours on `dateStr` in `baseZone` and returns top recommended slots.
 */
export function findBestOverlapSlots(
  dateStr: string,
  baseZone: string,
  selectedZones: readonly CityZone[],
  limit = 4
): MeetingSlotRecommendation[] {
  if (selectedZones.length === 0) return [];
  const slots: MeetingSlotRecommendation[] = [];
  for (let h = 0; h < 24; h++) {
    const utcDate = zonedLocalToUtc(dateStr, h, 0, baseZone);
    let score = 0;
    let workingCount = 0;
    let stretchCount = 0;
    let offCount = 0;
    for (const z of selectedZones) {
      const p = getLocalParts(utcDate, z.timeZone);
      const st = classifyWorkStatus(p.hour, p.minute);
      if (st === 'working') {
        workingCount += 1;
        score += 3;
        if (p.hour >= 10 && p.hour <= 15) score += 0.35;
      } else if (st === 'stretch') {
        stretchCount += 1;
        score += 1;
      } else {
        offCount += 1;
        score -= 1.5;
      }
    }
    slots.push({ baseHour: h, utcDate, score, workingCount, stretchCount, offCount });
  }
  return slots.sort((a, b) => b.score - a.score || a.baseHour - b.baseHour).slice(0, limit);
}

/**
 * Formats an RFC 5545 .ics calendar event string in UTC.
 */
export function buildMeetingIcs(
  summary: string,
  description: string,
  startUtc: Date,
  durationMinutes: number
): string {
  const fmt = (d: Date) =>
    d
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d{3}Z$/, 'Z');
  const endUtc = new Date(startUtc.getTime() + durationMinutes * 60000);
  const esc = (s: string) =>
    s.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
  const uid = `velnoxlabs-tz-${startUtc.getTime()}@velnoxlabs.com`;
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//VelnoxLabs//Time Zone Meeting Planner//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(startUtc)}`,
    `DTEND:${fmt(endUtc)}`,
    `SUMMARY:${esc(summary)}`,
    `DESCRIPTION:${esc(description)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}
