import { Plant } from '../types';
import { addCalendarDays } from './dateTime';
import { PlantTimeline } from './plantingCalendar';

export type MonthlyActivityPhase = 'indoor' | 'outdoor' | 'harvest';

export interface MonthlyPlantActivity {
  isIndoorSow: boolean;
  isOutdoorOrGreenhouse: boolean;
  isHarvest: boolean;
  isSowOrPlantNow: boolean;
  isActiveAny: boolean;
  activePhases: MonthlyActivityPhase[];
}

export interface MonthlyCalendarSummary {
  targetMonth: number;
  indoorCount: number;
  outdoorCount: number;
  harvestCount: number;
  totalActiveCount: number;
}

const MONTH_SHORT_ET = [
  'jaan',
  'veebr',
  'märts',
  'apr',
  'mai',
  'juuni',
  'juuli',
  'aug',
  'sept',
  'okt',
  'nov',
  'dets'
] as const;

const MONTH_FULL_ET = [
  'Jaanuar',
  'Veebruar',
  'Märts',
  'Aprill',
  'Mai',
  'Juuni',
  'Juuli',
  'August',
  'September',
  'Oktoober',
  'November',
  'Detsember'
] as const;

const MONTH_SHORT_EN = [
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
  'Dec'
] as const;

const MONTH_FULL_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December'
] as const;

function clampMonth(month1To12: number): number {
  if (!Number.isFinite(month1To12)) return 1;
  const normalized = ((Math.trunc(month1To12) - 1) % 12 + 12) % 12;
  return normalized + 1;
}

function parseIsoMonth(isoDate: string | null | undefined): number | null {
  if (!isoDate || typeof isoDate !== 'string') return null;
  const parts = isoDate.split('-');
  if (parts.length < 2) return null;
  const month = Number(parts[1]);
  if (!Number.isFinite(month) || month < 1 || month > 12) return null;
  return Math.trunc(month);
}

function windowOverlapsMonth(
  startIso: string | null | undefined,
  durationDays: number,
  targetMonth1To12: number
): boolean {
  const startMonth = parseIsoMonth(startIso);
  if (startMonth === null || !startIso) return false;

  const target = clampMonth(targetMonth1To12);
  if (startMonth === target) return true;

  const endIso = addCalendarDays(startIso, Math.max(0, durationDays));
  const endMonth = parseIsoMonth(endIso);
  if (endMonth === null) return false;
  if (endMonth === target) return true;

  // Check any intermediate month when a window spans across two month boundaries
  const midIso = addCalendarDays(startIso, Math.floor(Math.max(0, durationDays) / 2));
  const midMonth = parseIsoMonth(midIso);
  return midMonth === target;
}

export function getNextMonthNumber(month1To12: number): number {
  const current = clampMonth(month1To12);
  return current === 12 ? 1 : current + 1;
}

export function getMonthLabel(
  month1To12: number,
  language: 'et' | 'en',
  style: 'short' | 'full' = 'short'
): string {
  const idx = clampMonth(month1To12) - 1;
  if (language === 'et') {
    return style === 'full' ? MONTH_FULL_ET[idx] : MONTH_SHORT_ET[idx];
  }
  return style === 'full' ? MONTH_FULL_EN[idx] : MONTH_SHORT_EN[idx];
}

export function isEasyNordicCrop(plant: Plant): boolean {
  if (plant.isNordicSuitable === false) return false;
  if (plant.waterNeed === 'high') return false;
  return plant.daysToMaturity <= 75 || plant.weeksBeforeFrostSowIndoors == null;
}

export function getMonthlyPlantActivity(
  timeline: PlantTimeline,
  targetMonth1To12: number
): MonthlyPlantActivity {
  const target = clampMonth(targetMonth1To12);
  const isIndoorSow = windowOverlapsMonth(timeline.indoorSowStart, 28, target);
  const isOutdoorOrGreenhouse =
    windowOverlapsMonth(timeline.greenhousePlantStart, 21, target) ||
    windowOverlapsMonth(timeline.outdoorPlantStart, 21, target);
  const isHarvest = windowOverlapsMonth(timeline.harvestStart, 28, target);

  const activePhases: MonthlyActivityPhase[] = [];
  if (isIndoorSow) activePhases.push('indoor');
  if (isOutdoorOrGreenhouse) activePhases.push('outdoor');
  if (isHarvest) activePhases.push('harvest');

  return {
    isIndoorSow,
    isOutdoorOrGreenhouse,
    isHarvest,
    isSowOrPlantNow: isIndoorSow || isOutdoorOrGreenhouse,
    isActiveAny: activePhases.length > 0,
    activePhases
  };
}

export function summarizeMonthlyCalendarActivity(
  timelines: PlantTimeline[],
  targetMonth1To12: number
): MonthlyCalendarSummary {
  const targetMonth = clampMonth(targetMonth1To12);
  let indoorCount = 0;
  let outdoorCount = 0;
  let harvestCount = 0;
  let totalActiveCount = 0;

  for (const timeline of timelines) {
    const activity = getMonthlyPlantActivity(timeline, targetMonth);
    if (activity.isIndoorSow) indoorCount += 1;
    if (activity.isOutdoorOrGreenhouse) outdoorCount += 1;
    if (activity.isHarvest) harvestCount += 1;
    if (activity.isActiveAny) totalActiveCount += 1;
  }

  return {
    targetMonth,
    indoorCount,
    outdoorCount,
    harvestCount,
    totalActiveCount
  };
}

export function formatShortPlantSowingWindow(
  timeline: PlantTimeline,
  language: 'et' | 'en'
): string {
  const indoorMonth = parseIsoMonth(timeline.indoorSowStart);
  const outdoorMonth = parseIsoMonth(timeline.outdoorPlantStart);
  const harvestMonth = parseIsoMonth(timeline.harvestStart);

  if (indoorMonth !== null && outdoorMonth !== null) {
    const indoorLabel = getMonthLabel(indoorMonth, language, 'short');
    const outdoorLabel = getMonthLabel(outdoorMonth, language, 'short');
    return language === 'et'
      ? `Ettekülv ${indoorLabel} · Avamaa ${outdoorLabel}`
      : `Indoor ${indoorLabel} · Outdoor ${outdoorLabel}`;
  }

  if (outdoorMonth !== null) {
    const outdoorLabel = getMonthLabel(outdoorMonth, language, 'short');
    if (harvestMonth !== null) {
      const harvestLabel = getMonthLabel(harvestMonth, language, 'short');
      return language === 'et'
        ? `Otsekülv ${outdoorLabel} · Saak ${harvestLabel}`
        : `Direct sow ${outdoorLabel} · Harvest ${harvestLabel}`;
    }
    return language === 'et' ? `Otsekülv ${outdoorLabel}` : `Direct sow ${outdoorLabel}`;
  }

  return language === 'et' ? 'Hooajaline kultuur' : 'Seasonal crop';
}
