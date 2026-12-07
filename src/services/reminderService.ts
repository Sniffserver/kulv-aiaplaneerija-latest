import type { WeatherInfo, DailyForecastItem } from '../types';

export interface FrostReminderPreferences {
  enabled: boolean;
  frostThresholdC: number; // default 2°C
  browserNotificationsEnabled: boolean;
  snoozedDate: string | null; // YYYY-MM-DD
  lastNotifiedDate: string | null; // YYYY-MM-DD
}

const STORAGE_KEY = 'kulv_frost_reminders_v1';

export const DEFAULT_FROST_REMINDER_PREFS: FrostReminderPreferences = {
  enabled: true,
  frostThresholdC: 2,
  browserNotificationsEnabled: false,
  snoozedDate: null,
  lastNotifiedDate: null
};

export function loadFrostReminderPrefs(): FrostReminderPreferences {
  if (typeof window === 'undefined') return { ...DEFAULT_FROST_REMINDER_PREFS };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_FROST_REMINDER_PREFS };
    const parsed = JSON.parse(raw) as Partial<FrostReminderPreferences>;
    const threshold =
      typeof parsed.frostThresholdC === 'number' &&
      Number.isFinite(parsed.frostThresholdC) &&
      parsed.frostThresholdC >= -5 &&
      parsed.frostThresholdC <= 8
        ? parsed.frostThresholdC
        : DEFAULT_FROST_REMINDER_PREFS.frostThresholdC;

    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : true,
      frostThresholdC: threshold,
      browserNotificationsEnabled: Boolean(parsed.browserNotificationsEnabled),
      snoozedDate: typeof parsed.snoozedDate === 'string' ? parsed.snoozedDate : null,
      lastNotifiedDate: typeof parsed.lastNotifiedDate === 'string' ? parsed.lastNotifiedDate : null
    };
  } catch {
    return { ...DEFAULT_FROST_REMINDER_PREFS };
  }
}

export function saveFrostReminderPrefs(prefs: FrostReminderPreferences): FrostReminderPreferences {
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
      window.dispatchEvent(new CustomEvent('kulv:reminder-prefs-changed', { detail: prefs }));
    } catch {
      // ignore storage quota errors in restricted environments
    }
  }
  return prefs;
}

export function getBrowserNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestCalmNotificationPermission(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  if (Notification.permission === 'granted' || Notification.permission === 'denied') {
    return Notification.permission;
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export interface UpcomingFrostSummary {
  days: DailyForecastItem[];
  lowestTempC: number;
  nextFrostDay: DailyForecastItem;
}

/**
 * Evaluates the upcoming forecast against the user's configured frost threshold.
 */
export function evaluateUpcomingFrost(
  weather: WeatherInfo,
  thresholdC: number,
  horizonDays = 3
): UpcomingFrostSummary | null {
  const forecast = (weather.dailyForecast || []).slice(0, horizonDays);
  const matching = forecast.filter((d) => typeof d.tempMin === 'number' && d.tempMin <= thresholdC);
  if (matching.length === 0) return null;

  const lowestTempC = Math.min(...matching.map((d) => d.tempMin));
  return {
    days: matching,
    lowestTempC,
    nextFrostDay: matching[0]
  };
}

export function isSnoozedForDate(prefs: FrostReminderPreferences, todayIso: string): boolean {
  return Boolean(prefs.snoozedDate && prefs.snoozedDate === todayIso);
}

/**
 * Fires at most one calm browser notification per day if user explicitly opted in
 * and browser permission is granted.
 */
export function maybeSendCalmFrostNotification(
  weather: WeatherInfo,
  prefs: FrostReminderPreferences,
  todayIso: string,
  language: 'et' | 'en'
): boolean {
  if (!prefs.enabled || !prefs.browserNotificationsEnabled) return false;
  if (prefs.lastNotifiedDate === todayIso || isSnoozedForDate(prefs, todayIso)) return false;
  if (getBrowserNotificationPermission() !== 'granted') return false;

  const summary = evaluateUpcomingFrost(weather, prefs.frostThresholdC, 2);
  if (!summary) return false;

  const isEn = language === 'en';
  const title = isEn
    ? `KÜLV Frost Caution (${summary.lowestTempC}°C)`
    : `KÜLV öökülma meelespea (${summary.lowestTempC}°C)`;
  const body = isEn
    ? `${summary.nextFrostDay.dayName}: night low around ${summary.nextFrostDay.tempMin}°C in ${weather.locationName}. Cover tender plants or close the greenhouse.`
    : `${summary.nextFrostDay.dayName}: öösel kuni ${summary.nextFrostDay.tempMin}°C (${weather.locationName}). Kata tundlikud taimed kattelooriga või sulge kasvuhoone.`;

  try {
    new Notification(title, {
      body,
      tag: `kulv-frost-${todayIso}`
    });
    saveFrostReminderPrefs({ ...prefs, lastNotifiedDate: todayIso });
    return true;
  } catch {
    return false;
  }
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function formatIcsDateStamp(isoDate: string): string {
  return isoDate.replace(/-/g, '').slice(0, 8);
}

function addOneDayIso(isoDate: string): string {
  const parts = isoDate.split('-').map((n) => parseInt(n, 10));
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return isoDate;
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/**
 * Generates a standards-compliant .ics calendar file containing upcoming frost reminders
 * (or the configured spring/autumn frost dates when no immediate frost is forecast).
 */
export function buildFrostRemindersIcs(params: {
  locationName: string;
  springFrostDate: string;
  autumnFrostDate: string;
  upcomingFrostDays: DailyForecastItem[];
  language: 'et' | 'en';
}): string {
  const isEn = params.language === 'en';
  const year = new Date().getFullYear();
  const dtStamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const events: string[] = [];

  for (const day of params.upcomingFrostDays) {
    const start = formatIcsDateStamp(day.date);
    const end = formatIcsDateStamp(addOneDayIso(day.date));
    const summary = isEn
      ? `Frost protection (${day.tempMin}°C) — ${params.locationName}`
      : `Öökülma kaitse (${day.tempMin}°C) — ${params.locationName}`;
    const desc = isEn
      ? `Forecast night low ${day.tempMin}°C (${day.weatherDescription}). Cover tender seedlings and close greenhouse doors before sunset.`
      : `Prognoositud öine miinimum ${day.tempMin}°C (${day.weatherDescription}). Kata tundlikud taimed kattelooriga ja sulge kasvuhoone.`;
    events.push(
      [
        'BEGIN:VEVENT',
        `UID:kulv-frost-${start}@kulv.app`,
        `DTSTAMP:${dtStamp}`,
        `DTSTART;VALUE=DATE:${start}`,
        `DTEND;VALUE=DATE:${end}`,
        `SUMMARY:${escapeIcsText(summary)}`,
        `DESCRIPTION:${escapeIcsText(desc)}`,
        'END:VEVENT'
      ].join('\r\n')
    );
  }

  // Always include seasonal frost milestones so the export is useful year-round
  const springIso = `${year}-${params.springFrostDate}`;
  const autumnIso = `${year}-${params.autumnFrostDate}`;

  events.push(
    [
      'BEGIN:VEVENT',
      `UID:kulv-spring-frost-${year}@kulv.app`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART;VALUE=DATE:${formatIcsDateStamp(springIso)}`,
      `DTEND;VALUE=DATE:${formatIcsDateStamp(addOneDayIso(springIso))}`,
      `SUMMARY:${escapeIcsText(
        isEn
          ? `Last Spring Frost Milestone — ${params.locationName}`
          : `Kevadine öökülmavaba piir — ${params.locationName}`
      )}`,
      `DESCRIPTION:${escapeIcsText(
        isEn
          ? 'Typical safe window for planting warm-season crops outdoors in KÜLV.'
          : 'Tavapärane aeg soojalembeste taimede avamaale istutamiseks KÜLV kalendri järgi.'
      )}`,
      'END:VEVENT'
    ].join('\r\n'),
    [
      'BEGIN:VEVENT',
      `UID:kulv-autumn-frost-${year}@kulv.app`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART;VALUE=DATE:${formatIcsDateStamp(autumnIso)}`,
      `DTEND;VALUE=DATE:${formatIcsDateStamp(addOneDayIso(autumnIso))}`,
      `SUMMARY:${escapeIcsText(
        isEn
          ? `First Autumn Frost Watch — ${params.locationName}`
          : `Sügisese öökülma algus — ${params.locationName}`
      )}`,
      `DESCRIPTION:${escapeIcsText(
        isEn
          ? 'Prepare fleece covers and harvest frost-sensitive squashes, tomatoes, and herbs.'
          : 'Valmista ette katteloor ja korja külmaõrnad kõrvitsad, tomatid ning maitsetaimed.'
      )}`,
      'END:VEVENT'
    ].join('\r\n')
  );

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//KULV Nordic Garden Planner//ET-EN//EN',
    'CALSCALE:GREGORIAN',
    ...events,
    'END:VCALENDAR',
    ''
  ].join('\r\n');
}

export function downloadIcsFile(filename: string, icsContent: string): void {
  if (typeof document === 'undefined') return;
  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.ics') ? filename : `${filename}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
