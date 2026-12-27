export type Difficulty = 'easy' | 'medium' | 'hard';
export type Priority = 'normal' | 'high' | 'exam';
export type DayIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Mon .. 6 = Sun

export interface StudySubject {
  id: string;
  name: string;
  credits: string;
  difficulty: Difficulty;
  priority: Priority;
  examDays: string;
  color: string;
}

export interface TimetableConfig {
  activeDays: boolean[]; // length 7, index 0 = Monday .. 6 = Sunday
  startMinuteOfDay: number; // e.g., 960 = 16:00
  maxMinutesPerDay: number; // e.g., 240 = 4 hrs
  sessionMinutes: number; // e.g., 45, 60, 90
  breakMinutes: number; // e.g., 10, 15, 30
}

export interface SubjectLoad {
  id: string;
  name: string;
  color: string;
  weeklyMinutes: number;
  weeklyHours: number;
  sessionCount: number;
  examPrepHoursUntilExam: number | null;
}

export interface StudyLoadSummary {
  subjects: SubjectLoad[];
  totalWeeklyMinutes: number;
  totalWeeklyHours: number;
  dailyAverageMinutes: number;
  dailyAverageHours: number;
  totalSessionsPerWeek: number;
  capacityMinutesPerWeek: number;
  capacityHoursPerWeek: number;
  utilizationPercent: number;
  overCapacityMinutes: number;
}

export interface TimetableSlot {
  id: string;
  day: DayIndex;
  startMinute: number;
  durationMinutes: number;
  subjectId: string;
  subjectName: string;
  color: string;
  note: string;
}

export interface GeneratedTimetable {
  slots: TimetableSlot[];
  scheduledMinutes: number;
  requestedMinutes: number;
  unscheduledMinutes: number;
  dailyMinutes: number[]; // length 7
}

export const SUBJECT_COLORS = [
  '#2563eb',
  '#059669',
  '#d97706',
  '#7c3aed',
  '#dc2626',
  '#0891b2',
  '#db2777',
  '#4f46e5',
] as const;

export const DIFFICULTY_MULTIPLIER: Record<Difficulty, number> = {
  easy: 1.5,
  medium: 2.5,
  hard: 3.5,
};

export const PRIORITY_MULTIPLIER: Record<Priority, number> = {
  normal: 1.0,
  high: 1.2,
  exam: 1.35,
};

export function clampNum(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

export function formatMinutesToTime(totalMinutes: number): string {
  const clamped = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function calculateStudyLoad(
  subjects: StudySubject[],
  config: TimetableConfig
): StudyLoadSummary {
  const sessionMin = clampNum(Math.round(config.sessionMinutes) || 60, 15, 180);
  const activeDayCount = Math.max(1, config.activeDays.filter(Boolean).length);
  const maxMinDay = clampNum(Math.round(config.maxMinutesPerDay) || 180, 30, 960);

  const loads: SubjectLoad[] = subjects.map((sub) => {
    const rawCredits = Number(String(sub.credits).trim());
    const credits =
      Number.isFinite(rawCredits) && rawCredits > 0 ? clampNum(rawCredits, 0.5, 20) : 0;
    const baseWeeklyHours =
      credits *
      (DIFFICULTY_MULTIPLIER[sub.difficulty] ?? 2.5) *
      (PRIORITY_MULTIPLIER[sub.priority] ?? 1.0);
    const weeklyMinutes = Math.round(baseWeeklyHours * 60);
    const sessionCount =
      weeklyMinutes > 0 ? Math.max(1, Math.round(weeklyMinutes / sessionMin)) : 0;
    const rawExam = Number(String(sub.examDays).trim());
    const examPrepHoursUntilExam =
      String(sub.examDays).trim() !== '' && Number.isFinite(rawExam) && rawExam > 0
        ? Math.round((baseWeeklyHours / 7) * rawExam * 10) / 10
        : null;

    return {
      id: sub.id,
      name: sub.name.trim() || 'Untitled',
      color: sub.color,
      weeklyMinutes,
      weeklyHours: Math.round((weeklyMinutes / 60) * 10) / 10,
      sessionCount,
      examPrepHoursUntilExam,
    };
  });

  const totalWeeklyMinutes = loads.reduce((acc, s) => acc + s.weeklyMinutes, 0);
  const totalSessionsPerWeek = loads.reduce((acc, s) => acc + s.sessionCount, 0);
  const capacityMinutesPerWeek = activeDayCount * maxMinDay;
  const overCapacityMinutes = Math.max(0, totalWeeklyMinutes - capacityMinutesPerWeek);
  const utilizationPercent =
    capacityMinutesPerWeek > 0
      ? Math.round((totalWeeklyMinutes / capacityMinutesPerWeek) * 100)
      : 0;

  return {
    subjects: loads,
    totalWeeklyMinutes,
    totalWeeklyHours: Math.round((totalWeeklyMinutes / 60) * 10) / 10,
    dailyAverageMinutes: Math.round(totalWeeklyMinutes / activeDayCount),
    dailyAverageHours: Math.round((totalWeeklyMinutes / activeDayCount / 60) * 10) / 10,
    totalSessionsPerWeek,
    capacityMinutesPerWeek,
    capacityHoursPerWeek: Math.round((capacityMinutesPerWeek / 60) * 10) / 10,
    utilizationPercent,
    overCapacityMinutes,
  };
}

/**
 * Generates an interleaved, spaced weekly timetable across enabled days.
 */
export function generateWeeklyTimetable(
  subjects: StudySubject[],
  config: TimetableConfig
): GeneratedTimetable {
  const load = calculateStudyLoad(subjects, config);
  const sessionMin = clampNum(Math.round(config.sessionMinutes) || 60, 15, 180);
  const breakMin = clampNum(Math.round(config.breakMinutes) || 0, 0, 60);
  const startMin = clampNum(Math.round(config.startMinuteOfDay) || 540, 0, 1380);
  const maxMinDay = clampNum(Math.round(config.maxMinutesPerDay) || 240, sessionMin, 960);

  const activeDayIndices: DayIndex[] = [];
  for (let d = 0; d < 7; d++) {
    if (config.activeDays[d]) activeDayIndices.push(d as DayIndex);
  }

  const dailyMinutes = [0, 0, 0, 0, 0, 0, 0];
  const dayCursors = [startMin, startMin, startMin, startMin, startMin, startMin, startMin];
  const daySubjectCounts: Array<Map<string, number>> = Array.from(
    { length: 7 },
    () => new Map<string, number>()
  );

  // Remaining queue sorted by most sessions first
  const remaining = load.subjects
    .filter((s) => s.sessionCount > 0)
    .map((s) => ({ ...s, left: s.sessionCount }));

  const requestedMinutes = remaining.reduce((acc, s) => acc + s.left * sessionMin, 0);
  const slots: TimetableSlot[] = [];
  let slotSeq = 1;
  let dayRound = 0;

  while (activeDayIndices.length > 0 && remaining.some((s) => s.left > 0)) {
    // Pick subject with highest remaining count (rotate via tiebreak)
    remaining.sort((a, b) => b.left - a.left);
    const subj = remaining[0];
    if (!subj || subj.left <= 0) break;

    // Pick best active day that has room and fewest sessions of this subject (spaced repetition)
    let chosenDay: DayIndex | null = null;
    let bestScore = Number.POSITIVE_INFINITY;

    for (let offset = 0; offset < activeDayIndices.length; offset++) {
      const idx = (dayRound + offset) % activeDayIndices.length;
      const day = activeDayIndices[idx];
      if (dailyMinutes[day] + sessionMin > maxMinDay) continue;
      if (dayCursors[day] + sessionMin > 1440) continue;

      const sameSubCount = daySubjectCounts[day].get(subj.id) ?? 0;
      const loadRatio = dailyMinutes[day] / maxMinDay;
      const score = sameSubCount * 10 + loadRatio;
      if (score < bestScore) {
        bestScore = score;
        chosenDay = day;
      }
    }

    if (chosenDay === null) {
      // No day has room left for a full session
      break;
    }

    slots.push({
      id: `slot-${slotSeq++}`,
      day: chosenDay,
      startMinute: dayCursors[chosenDay],
      durationMinutes: sessionMin,
      subjectId: subj.id,
      subjectName: subj.name,
      color: subj.color,
      note: '',
    });

    dailyMinutes[chosenDay] += sessionMin;
    dayCursors[chosenDay] += sessionMin + breakMin;
    daySubjectCounts[chosenDay].set(subj.id, (daySubjectCounts[chosenDay].get(subj.id) ?? 0) + 1);
    subj.left -= 1;
    dayRound = (dayRound + 1) % activeDayIndices.length;
  }

  slots.sort((a, b) => a.day - b.day || a.startMinute - b.startMinute);

  const scheduledMinutes = slots.reduce((acc, s) => acc + s.durationMinutes, 0);
  return {
    slots,
    scheduledMinutes,
    requestedMinutes,
    unscheduledMinutes: Math.max(0, requestedMinutes - scheduledMinutes),
    dailyMinutes,
  };
}

export function computeDailyMinutes(slots: TimetableSlot[]): number[] {
  const totals = [0, 0, 0, 0, 0, 0, 0];
  for (const s of slots) {
    if (s.day >= 0 && s.day <= 6) {
      totals[s.day] += Math.max(0, s.durationMinutes);
    }
  }
  return totals;
}

function escapeIcsText(val: string): string {
  return String(val)
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function formatIcsLocalDateTime(date: Date, minuteOfDay: number): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(Math.floor(minuteOfDay / 60) % 24).padStart(2, '0');
  const mm = String(minuteOfDay % 60).padStart(2, '0');
  return `${y}${m}${d}T${hh}${mm}00`;
}

/**
 * Generates an RFC 5545 recurring weekly .ics calendar file.
 * Starts from the next upcoming Monday relative to referenceDate.
 */
export function buildIcsCalendar(
  slots: TimetableSlot[],
  calendarName: string,
  referenceDate: Date = new Date()
): string {
  // Find upcoming Monday (JS getDay(): Sun=0, Mon=1..Sat=6)
  const jsDay = referenceDate.getDay();
  const daysUntilMonday = (8 - jsDay) % 7 || 7;
  const baseMonday = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate() + daysUntilMonday
  );

  const stampDate = new Date(referenceDate.getTime());
  const dtStamp =
    `${stampDate.getUTCFullYear()}${String(stampDate.getUTCMonth() + 1).padStart(2, '0')}${String(stampDate.getUTCDate()).padStart(2, '0')}T` +
    `${String(stampDate.getUTCHours()).padStart(2, '0')}${String(stampDate.getUTCMinutes()).padStart(2, '0')}${String(stampDate.getUTCSeconds()).padStart(2, '0')}Z`;

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//VelnoxLabs//Study Timetable Planner//EN',
    'CALSCALE:GREGORIAN',
    `X-WR-CALNAME:${escapeIcsText(calendarName)}`,
  ];

  slots.forEach((slot, idx) => {
    const eventDate = new Date(
      baseMonday.getFullYear(),
      baseMonday.getMonth(),
      baseMonday.getDate() + slot.day
    );
    const endMinute = Math.min(1439, slot.startMinute + slot.durationMinutes);
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:velnox-study-${idx + 1}-${slot.id}@velnoxlabs.com`);
    lines.push(`DTSTAMP:${dtStamp}`);
    lines.push(`DTSTART:${formatIcsLocalDateTime(eventDate, slot.startMinute)}`);
    lines.push(`DTEND:${formatIcsLocalDateTime(eventDate, endMinute)}`);
    lines.push('RRULE:FREQ=WEEKLY');
    lines.push(`SUMMARY:${escapeIcsText(slot.subjectName)}`);
    if (slot.note.trim()) {
      lines.push(`DESCRIPTION:${escapeIcsText(slot.note.trim())}`);
    }
    lines.push('END:VEVENT');
  });

  lines.push('END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function buildTimetableCsv(
  slots: TimetableSlot[],
  dayNames: string[],
  headers: string[]
): string {
  const rows = [
    headers,
    ...slots.map((s) => [
      dayNames[s.day] ?? `Day ${s.day + 1}`,
      formatMinutesToTime(s.startMinute),
      formatMinutesToTime(s.startMinute + s.durationMinutes),
      s.durationMinutes,
      s.subjectName,
      s.note,
    ]),
  ];
  return `${rows.map((r) => r.map(escapeCsvCell).join(',')).join('\r\n')}\r\n`;
}
