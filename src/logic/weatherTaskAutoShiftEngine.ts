import type { DailyForecastItem, GardenBed, Task } from '../types';
import { addCalendarDays } from './dateTime';
import type { TaskBatchSnapshot } from './taskBatchEngine';

export const WEATHER_RAIN_SKIP_MM = 5;
export const WEATHER_FROST_SHIFT_MAX_C = 1;
export const WEATHER_AUTOSHIFT_UNDONE_STORAGE_KEY = 'kulv_weather_autoshift_undone_v1';
export const WEATHER_AUTOSHIFT_BANNER_STORAGE_KEY = 'kulv_weather_autoshift_banner_v1';

export type WeatherTaskShiftReason = 'skip_rain' | 'shift_frost';

export interface WeatherTaskAutoShiftAction {
  taskId: string;
  taskTitle: string;
  category: Task['category'];
  reason: WeatherTaskShiftReason;
  fromDate: string;
  toDate: string | null;
  precipitationMm?: number;
  nightMinC?: number;
}

export interface WeatherTaskAutoShiftPlan {
  actions: WeatherTaskAutoShiftAction[];
  rainSkippedIds: string[];
  frostShifts: Array<{ taskId: string; newDueDate: string }>;
  rainSkippedCount: number;
  frostShiftedCount: number;
  snapshots: TaskBatchSnapshot[];
}

export interface WeatherAutoShiftBannerState {
  id: string;
  actions: WeatherTaskAutoShiftAction[];
  rainSkippedCount: number;
  frostShiftedCount: number;
  snapshots: TaskBatchSnapshot[];
  createdAt: string;
}

const PROTECTED_INDOOR_RE = /\b(greenhouse|kasvuhoone|indoor|siseruum|windowsill|aknalaud|ettek[uü]lv)\b/i;

export function makeWeatherShiftDismissKey(taskId: string, date: string): string {
  return `${taskId}:${date}`;
}

export function isGreenhouseOrIndoorTask(task: Task, bedById: Map<string, GardenBed>): boolean {
  if (task.bedId) {
    const bed = bedById.get(task.bedId);
    if (bed && (bed.type === 'greenhouse' || bed.coverType === 'greenhouse')) {
      return true;
    }
  }
  if (task.bedName && /kasvuhoone|greenhouse/i.test(task.bedName)) {
    return true;
  }
  return PROTECTED_INDOOR_RE.test(task.title || '');
}

/**
 * Computes automatic weather-smart adjustments for upcoming open outdoor tasks:
 * - Heavy rain (>= 5 mm) skips outdoor watering tasks (marks complete with Undo snapshot).
 * - Night frost (calibrated min <= 1 °C) shifts outdoor sowing and planting tasks to the next frost-safe day.
 * Greenhouse, indoor, already-completed, and user-undone task/date pairs are never modified.
 */
export function planWeatherTaskAutoShifts(params: {
  tasks: Task[];
  beds: GardenBed[];
  dailyForecast: DailyForecastItem[];
  localNightOffsetC?: number;
  dismissedKeys?: Set<string>;
}): WeatherTaskAutoShiftPlan {
  const { tasks, beds, dailyForecast, localNightOffsetC = 0, dismissedKeys } = params;

  const empty: WeatherTaskAutoShiftPlan = {
    actions: [],
    rainSkippedIds: [],
    frostShifts: [],
    rainSkippedCount: 0,
    frostShiftedCount: 0,
    snapshots: []
  };

  if (!dailyForecast || dailyForecast.length === 0 || tasks.length === 0) {
    return empty;
  }

  const sortedForecast = dailyForecast
    .filter((d) => Boolean(d?.date))
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date));

  if (sortedForecast.length === 0) {
    return empty;
  }

  const forecastByDate = new Map<string, DailyForecastItem>();
  for (const day of sortedForecast) {
    forecastByDate.set(day.date, day);
  }

  const bedById = new Map<string, GardenBed>();
  for (const bed of beds) {
    bedById.set(bed.id, bed);
  }

  const actions: WeatherTaskAutoShiftAction[] = [];
  const rainSkippedIds: string[] = [];
  const frostShifts: Array<{ taskId: string; newDueDate: string }> = [];
  const snapshots: TaskBatchSnapshot[] = [];

  for (const task of tasks) {
    if (task.completed || !task.dueDate) continue;
    const forecastDay = forecastByDate.get(task.dueDate);
    if (!forecastDay) continue;

    const dismissKey = makeWeatherShiftDismissKey(task.id, task.dueDate);
    if (dismissedKeys?.has(dismissKey)) continue;

    if (isGreenhouseOrIndoorTask(task, bedById)) continue;

    const rainMm = Number.isFinite(forecastDay.precipitationSum)
      ? Math.round(forecastDay.precipitationSum * 10) / 10
      : 0;
    const nightMinC = Math.round((forecastDay.tempMin + localNightOffsetC) * 10) / 10;

    if (task.category === 'water' && rainMm >= WEATHER_RAIN_SKIP_MM) {
      rainSkippedIds.push(task.id);
      snapshots.push({
        id: task.id,
        completed: task.completed,
        dueDate: task.dueDate
      });
      actions.push({
        taskId: task.id,
        taskTitle: task.title,
        category: task.category,
        reason: 'skip_rain',
        fromDate: task.dueDate,
        toDate: null,
        precipitationMm: rainMm
      });
      continue;
    }

    if ((task.category === 'sow' || task.category === 'plant') && nightMinC <= WEATHER_FROST_SHIFT_MAX_C) {
      const safeDay = sortedForecast.find(
        (d) =>
          d.date > task.dueDate &&
          d.tempMin + localNightOffsetC > WEATHER_FROST_SHIFT_MAX_C
      );
      const lastDayDate = sortedForecast[sortedForecast.length - 1].date;
      const targetDate = safeDay ? safeDay.date : addCalendarDays(lastDayDate, 1);

      if (targetDate <= task.dueDate) continue;

      frostShifts.push({ taskId: task.id, newDueDate: targetDate });
      snapshots.push({
        id: task.id,
        completed: task.completed,
        dueDate: task.dueDate
      });
      actions.push({
        taskId: task.id,
        taskTitle: task.title,
        category: task.category,
        reason: 'shift_frost',
        fromDate: task.dueDate,
        toDate: targetDate,
        nightMinC
      });
    }
  }

  return {
    actions,
    rainSkippedIds,
    frostShifts,
    rainSkippedCount: rainSkippedIds.length,
    frostShiftedCount: frostShifts.length,
    snapshots
  };
}

export function loadDismissedWeatherShiftKeys(): Set<string> {
  try {
    if (typeof window === 'undefined') return new Set();
    const raw = window.localStorage.getItem(WEATHER_AUTOSHIFT_UNDONE_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter((v): v is string => typeof v === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

export function saveDismissedWeatherShiftKeys(keys: Set<string>): void {
  try {
    if (typeof window === 'undefined') return;
    // Cap stored keys to avoid unbounded growth over many seasons
    const trimmed = Array.from(keys).slice(-200);
    window.localStorage.setItem(WEATHER_AUTOSHIFT_UNDONE_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota/privacy failures
  }
}

export function loadWeatherAutoShiftBanner(): WeatherAutoShiftBannerState | null {
  try {
    if (typeof window === 'undefined') return null;
    const raw = window.sessionStorage.getItem(WEATHER_AUTOSHIFT_BANNER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WeatherAutoShiftBannerState;
    if (!parsed || !Array.isArray(parsed.actions) || !Array.isArray(parsed.snapshots) || parsed.actions.length === 0) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveWeatherAutoShiftBanner(banner: WeatherAutoShiftBannerState | null): void {
  try {
    if (typeof window === 'undefined') return;
    if (!banner) {
      window.sessionStorage.removeItem(WEATHER_AUTOSHIFT_BANNER_STORAGE_KEY);
    } else {
      window.sessionStorage.setItem(WEATHER_AUTOSHIFT_BANNER_STORAGE_KEY, JSON.stringify(banner));
    }
  } catch {
    // Ignore storage quota/privacy failures
  }
}

export function formatWeatherAutoShiftSummary(
  rainSkippedCount: number,
  frostShiftedCount: number,
  language: 'et' | 'en'
): string {
  const isEn = language === 'en';
  const parts: string[] = [];

  if (rainSkippedCount > 0) {
    parts.push(
      isEn
        ? `skipped ${rainSkippedCount} watering ${rainSkippedCount === 1 ? 'task' : 'tasks'} for rain`
        : `jättis vihma tõttu vahele ${rainSkippedCount} ${rainSkippedCount === 1 ? 'kastmistöö' : 'kastmistööd'}`
    );
  }
  if (frostShiftedCount > 0) {
    parts.push(
      isEn
        ? `shifted ${frostShiftedCount} sowing/planting ${frostShiftedCount === 1 ? 'task' : 'tasks'} past frost`
        : `lükkas öökülma tõttu edasi ${frostShiftedCount} ${frostShiftedCount === 1 ? 'külvi-/istutustöö' : 'külvi-/istutustööd'}`
    );
  }

  if (parts.length === 0) return '';
  return isEn
    ? `Weather-smart update: ${parts.join(' and ')}.`
    : `Ilmapõhine muudatus: ${parts.join(' ja ')}.`;
}
