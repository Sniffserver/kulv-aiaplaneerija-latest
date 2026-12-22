/**
 * Deterministic calendar-date and garden-timezone utilities for KÜLV.
 *
 * All YYYY-MM-DD calendar arithmetic uses pure UTC dates (Date.UTC) so results
 * never shift by +/- 1 day depending on the browser's local timezone or DST rules.
 * Wall-clock formatting uses Intl.DateTimeFormat pinned to the garden's IANA timezone.
 */

export const DEFAULT_GARDEN_TIMEZONE = 'Europe/Tallinn';

const ESTONIAN_WEEKDAYS_SHORT = ['Pühap', 'Esmasp', 'Teisip', 'Kolmap', 'Neljap', 'Reede', 'Laup'] as const;
const ESTONIAN_WEEKDAYS_LETTER = ['P', 'E', 'T', 'K', 'N', 'R', 'L'] as const;
const ESTONIAN_WEEKDAYS_ADESSIVE = [
  'pühapäeval',
  'esmaspäeval',
  'teisipäeval',
  'kolmapäeval',
  'neljapäeval',
  'reedel',
  'laupäeval'
] as const;

const ENGLISH_WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const ENGLISH_WEEKDAYS_FULL = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday'
] as const;
const ENGLISH_WEEKDAYS_LETTER = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const;

export interface CalendarDateParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
}

export function parseCalendarDate(dateStr: string): CalendarDateParts | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }

  return { year, month, day };
}

export function formatCalendarDateUTC(year: number, month: number, day: number): string {
  const d = new Date(Date.UTC(year, month - 1, day));
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}

export function addCalendarDays(dateStr: string, days: number): string {
  const parts = parseCalendarDate(dateStr);
  if (!parts) return dateStr;
  return formatCalendarDateUTC(parts.year, parts.month, parts.day + days);
}

/**
 * Returns deterministic weekday index (0 = Sunday .. 6 = Saturday) for a YYYY-MM-DD calendar date.
 * Immune to browser local timezone offsets.
 */
export function getCalendarWeekday(dateStr: string): number | null {
  const parts = parseCalendarDate(dateStr);
  if (!parts) return null;
  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay();
}

export function getEstonianWeekdayShort(dateStr: string): string {
  const weekday = getCalendarWeekday(dateStr);
  if (weekday === null) return dateStr;
  return ESTONIAN_WEEKDAYS_SHORT[weekday];
}

export function getEstonianWeekdayLetter(dateStr: string): string {
  const weekday = getCalendarWeekday(dateStr);
  if (weekday === null) return '';
  return ESTONIAN_WEEKDAYS_LETTER[weekday];
}

export function getEstonianWeekdayAdessive(dateStr: string): string {
  const weekday = getCalendarWeekday(dateStr);
  if (weekday === null) return dateStr;
  return ESTONIAN_WEEKDAYS_ADESSIVE[weekday];
}

export function getEnglishWeekdayShort(dateStr: string): string {
  const weekday = getCalendarWeekday(dateStr);
  if (weekday === null) return dateStr;
  return ENGLISH_WEEKDAYS_SHORT[weekday];
}

export function getEnglishWeekdayFull(dateStr: string): string {
  const weekday = getCalendarWeekday(dateStr);
  if (weekday === null) return dateStr;
  return ENGLISH_WEEKDAYS_FULL[weekday];
}

export function getEnglishWeekdayLetter(dateStr: string): string {
  const weekday = getCalendarWeekday(dateStr);
  if (weekday === null) return '';
  return ENGLISH_WEEKDAYS_LETTER[weekday];
}

/**
 * Parses an Open-Meteo wall-clock timestamp like "2026-05-15T12:00" without
 * interpreting it through the browser's local timezone.
 */
export function parseWallClockDateTime(
  value: string
): { date: string; hour: string; weekdayLetter: string } | null {
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(value.trim());
  if (!match) return null;
  const date = match[1];
  const hour = match[2];
  const weekdayLetter = getEstonianWeekdayLetter(date);
  if (!weekdayLetter) return null;
  return { date, hour, weekdayLetter };
}

export function isValidIanaTimeZone(timeZone: string | undefined): timeZone is string {
  if (!timeZone || typeof timeZone !== 'string') return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone }).format(new Date(0));
    return true;
  } catch {
    return false;
  }
}

export function resolveGardenTimeZone(preferred?: string): string {
  if (isValidIanaTimeZone(preferred)) return preferred;
  return DEFAULT_GARDEN_TIMEZONE;
}

/**
 * Returns YYYY-MM-DD representing "today" in the given IANA timezone.
 */
export function getTodayInTimeZone(
  timeZone: string = DEFAULT_GARDEN_TIMEZONE,
  now: Date = new Date()
): string {
  const tz = resolveGardenTimeZone(timeZone);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year')?.value;
  const month = parts.find((p) => p.type === 'month')?.value;
  const day = parts.find((p) => p.type === 'day')?.value;

  if (year && month && day) {
    return `${year}-${month}-${day}`;
  }
  return formatCalendarDateUTC(now.getUTCFullYear(), now.getUTCMonth() + 1, now.getUTCDate());
}

/**
 * Convenience alias returning today's YYYY-MM-DD date in the garden timezone (default Europe/Tallinn)
 * to avoid UTC midnight off-by-one drift from `new Date().toISOString().split('T')[0]`.
 */
export function getLocalTodayDateStr(
  timeZone: string = DEFAULT_GARDEN_TIMEZONE,
  now: Date = new Date()
): string {
  return getTodayInTimeZone(timeZone, now);
}

/**
 * Formats an instant as deterministic 24-hour HH:MM in the specified IANA timezone.
 */
export function formatTimeInTimeZone(
  instant: Date | string | number,
  timeZone: string = DEFAULT_GARDEN_TIMEZONE
): string {
  const date = instant instanceof Date ? instant : new Date(instant);
  if (Number.isNaN(date.getTime())) return '00:00';
  const tz = resolveGardenTimeZone(timeZone);

  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: tz,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(date);

  const hour = parts.find((p) => p.type === 'hour')?.value ?? '00';
  const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';
  return `${hour === '24' ? '00' : hour}:${minute}`;
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getDaysInYear(year: number): number {
  return isLeapYear(year) ? 366 : 365;
}

/**
 * Returns the day-of-month (1..31) for the last Sunday of a given 0-indexed month (0=Jan, 2=Mar, 9=Oct).
 */
export function getLastSundayOfMonth(year: number, monthIndex0: number): number {
  const lastDay = new Date(Date.UTC(year, monthIndex0 + 1, 0));
  const weekday = lastDay.getUTCDay(); // 0 = Sunday
  return lastDay.getUTCDate() - weekday;
}

/**
 * Deterministic EU Daylight Saving Time rule for Europe/Tallinn:
 * EEST (UTC+3) runs from the last Sunday of March through the day before the last Sunday of October.
 * EET (UTC+2) applies the rest of the year.
 */
export function isEuropeTallinnDstOnDate(year: number, month: number, day: number): boolean {
  if (month < 3 || month > 10) return false;
  if (month > 3 && month < 10) return true;
  if (month === 3) {
    return day >= getLastSundayOfMonth(year, 2);
  }
  return day < getLastSundayOfMonth(year, 9);
}

/**
 * Resolves the UTC offset in hours (e.g. +2 for EET, +3 for EEST) for a given calendar date and IANA timezone.
 * Uses Intl shortOffset when available, falling back to deterministic EU DST rules for Europe/Tallinn.
 */
export function getTimeZoneOffsetHours(
  dateInput: Date | { year: number; month: number; day: number },
  timeZone: string = DEFAULT_GARDEN_TIMEZONE
): number {
  const safeTz = resolveGardenTimeZone(timeZone);
  const probeDate =
    dateInput instanceof Date
      ? dateInput
      : new Date(Date.UTC(dateInput.year, dateInput.month - 1, dateInput.day, 12, 0, 0));

  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: safeTz,
      timeZoneName: 'shortOffset'
    }).formatToParts(probeDate);
    const tzPart = parts.find((p) => p.type === 'timeZoneName')?.value;
    if (tzPart) {
      const match = tzPart.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/i);
      if (match) {
        const sign = match[1] === '-' ? -1 : 1;
        const hrs = parseInt(match[2], 10);
        const mins = match[3] ? parseInt(match[3], 10) : 0;
        return sign * (hrs + mins / 60);
      }
      if (/^(GMT|UTC)$/i.test(tzPart)) return 0;
    }
  } catch {
    // Fallback below
  }

  const y = probeDate.getUTCFullYear();
  const m = probeDate.getUTCMonth() + 1;
  const d = probeDate.getUTCDate();
  if (safeTz === 'Europe/Tallinn') {
    return isEuropeTallinnDstOnDate(y, m, d) ? 3 : 2;
  }
  return 2;
}

export function getTallinnZoneAbbreviation(
  year: number,
  month: number,
  day: number,
  timeZone: string = DEFAULT_GARDEN_TIMEZONE
): string {
  const safeTz = resolveGardenTimeZone(timeZone);
  const offset = getTimeZoneOffsetHours({ year, month, day }, safeTz);
  if (safeTz === 'Europe/Tallinn') {
    return offset >= 3 ? 'EEST' : 'EET';
  }
  const sign = offset >= 0 ? '+' : '-';
  return `UTC${sign}${Math.abs(offset)}`;
}

export function getDayOfYearForDateParts(year: number, month: number, day: number): number {
  const daysInMonths = [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  let doy = 0;
  for (let i = 0; i < Math.max(0, Math.min(11, month - 1)); i++) {
    doy += daysInMonths[i];
  }
  return Math.max(1, Math.min(getDaysInYear(year), doy + day));
}

export function getDatePartsFromDayOfYear(
  dayOfYear: number,
  year: number = 2026
): { year: number; month: number; day: number } {
  const maxDoy = getDaysInYear(year);
  let remaining = Math.max(1, Math.min(maxDoy, Math.round(dayOfYear)));
  const daysInMonths = [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  let month = 1;
  for (let i = 0; i < 12; i++) {
    if (remaining <= daysInMonths[i]) {
      month = i + 1;
      break;
    }
    remaining -= daysInMonths[i];
  }
  return { year, month, day: remaining };
}

export interface TallinnTodayParts {
  isoDate: string;
  year: number;
  month: number;
  day: number;
  dayOfYear: number;
  utcOffsetHours: number;
  zoneAbbr: string;
  timeZone: string;
}

export function getTodayPartsInTimeZone(
  timeZone: string = DEFAULT_GARDEN_TIMEZONE,
  now: Date = new Date()
): TallinnTodayParts {
  const safeTz = resolveGardenTimeZone(timeZone);
  const isoDate = getTodayInTimeZone(safeTz, now);
  const [yStr, mStr, dStr] = isoDate.split('-');
  const year = Number(yStr) || now.getUTCFullYear();
  const month = Number(mStr) || now.getUTCMonth() + 1;
  const day = Number(dStr) || now.getUTCDate();
  const dayOfYear = getDayOfYearForDateParts(year, month, day);
  const utcOffsetHours = getTimeZoneOffsetHours({ year, month, day }, safeTz);
  const zoneAbbr = getTallinnZoneAbbreviation(year, month, day, safeTz);
  return {
    isoDate,
    year,
    month,
    day,
    dayOfYear,
    utcOffsetHours,
    zoneAbbr,
    timeZone: safeTz
  };
}

/**
 * Computes exact whole calendar days from "today in garden timezone" until a target MM-DD date in the same year.
 * Negative when the date has already passed in the current year.
 */
export function daysUntilCalendarMMDD(
  mmdd: string,
  timeZone: string = DEFAULT_GARDEN_TIMEZONE,
  now: Date = new Date()
): number {
  const today = getTodayPartsInTimeZone(timeZone, now);
  const [mRaw, dRaw] = mmdd.split('-').map(Number);
  const month = Number.isFinite(mRaw) ? mRaw : 5;
  const day = Number.isFinite(dRaw) ? dRaw : 20;
  const todayUtcMs = Date.UTC(today.year, today.month - 1, today.day);
  const targetUtcMs = Date.UTC(today.year, month - 1, day);
  return Math.round((targetUtcMs - todayUtcMs) / (1000 * 60 * 60 * 24));
}

/**
 * Formats a decimal hour (e.g., 13.35) into HH:MM (e.g., "13:21").
 */
export function formatDecimalHour(hourDecimal: number): string {
  const normalized = ((hourDecimal % 24) + 24) % 24;
  let hours = Math.floor(normalized);
  let minutes = Math.round((normalized - hours) * 60);
  if (minutes >= 60) {
    minutes = 0;
    hours = (hours + 1) % 24;
  }
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

