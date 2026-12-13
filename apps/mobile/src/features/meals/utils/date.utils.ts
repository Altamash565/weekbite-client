export const SHORT_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
export const FULL_WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;
export const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export interface WeekDayInfo {
  index: number;
  iso: string;
  shortDay: string;
  fullDay: string;
  dayNumber: number;
  monthLabel: string;
  year: number;
  isToday: boolean;
}

export function getSundayOfWeek(reference: Date): Date {
  const copy = new Date(reference.getFullYear(), reference.getMonth(), reference.getDate());
  const day = copy.getDay(); // 0 = Sun
  copy.setDate(copy.getDate() - day);
  return copy;
}

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split('-').map((n) => parseInt(n, 10));
  if (!y || !m || !d) return new Date();
  return new Date(y, m - 1, d);
}

export function addDays(date: Date, days: number): Date {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  copy.setDate(copy.getDate() + days);
  return copy;
}

export function formatIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function normalizePlanDate(raw: string): string {
  if (!raw) return '';
  return raw.slice(0, 10);
}

export function getWeekDays(sundayDate: Date, todayIso: string): WeekDayInfo[] {
  return Array.from({ length: 7 }, (_, idx) => {
    const date = addDays(sundayDate, idx);
    const iso = formatIsoDate(date);
    return {
      index: idx,
      iso,
      shortDay: SHORT_WEEKDAYS[date.getDay()],
      fullDay: FULL_WEEKDAYS[date.getDay()],
      dayNumber: date.getDate(),
      monthLabel: MONTH_SHORT[date.getMonth()],
      year: date.getFullYear(),
      isToday: iso === todayIso,
    };
  });
}

export function formatWeekRangeLabel(sundayDate: Date): string {
  const end = addDays(sundayDate, 6);
  const startMonth = MONTH_SHORT[sundayDate.getMonth()];
  const endMonth = MONTH_SHORT[end.getMonth()];
  const startDay = sundayDate.getDate();
  const endDay = end.getDate();
  const endYear = end.getFullYear();

  if (sundayDate.getFullYear() !== end.getFullYear()) {
    return `${startMonth} ${startDay}, ${sundayDate.getFullYear()} - ${endMonth} ${endDay}, ${endYear}`;
  }
  if (startMonth === endMonth) {
    return `${startMonth} ${startDay} - ${endMonth} ${endDay}, ${endYear}`;
  }
  return `${startMonth} ${startDay} - ${endMonth} ${endDay}, ${endYear}`;
}
