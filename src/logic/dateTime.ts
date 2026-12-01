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
