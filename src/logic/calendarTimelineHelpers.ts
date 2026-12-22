import type { Plant } from '../types';

export const MONTH_NAMES_ET = [
  'Jaan',
  'Veebr',
  'Märts',
  'Apr',
  'Mai',
  'Juuni',
  'Juuli',
  'Aug',
  'Sept',
  'Okt',
  'Nov',
  'Dets'
] as const;

export const MONTH_NAMES_EN = [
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

export const DAYS_IN_MONTHS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;

export function dateToDayOfYear(dateStr: string): number {
  if (!dateStr) return 0;
  const parts = dateStr.split('-').map(Number);
  const m = parts.length === 3 ? parts[1] : parts[0] || 1;
  const d = parts.length === 3 ? parts[2] : parts[1] || 1;

  let total = 0;
  for (let i = 0; i < m - 1; i++) {
    total += DAYS_IN_MONTHS[i] || 30;
  }
  return total + d;
}

export function dayToPercent(day: number): number {
  return Math.min(100, Math.max(0, (day / 365) * 100));
}

export function formatDateDisplay(dateStr: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    return `${parts[2]}.${parts[1]}`;
  }
  return `${parts[1]}.${parts[0]}`;
}

export function isPlantColdHardy(plant: Plant): boolean {
  const hardyIds = [
    'porgand',
    'hernes',
    'redis',
    'spinat',
    'lehtpeet',
    'lehtkapsas',
    'sibul',
    'till',
    'küüslauk',
    'pastinaak',
    'naeris'
  ];
  if (hardyIds.some((id) => plant.id.toLowerCase().includes(id))) return true;
  if (
    plant.family.includes('Sarikalised') ||
    plant.family.includes('Rebasheinalised') ||
    plant.family.includes('Lauklised') ||
    plant.family.includes('Ristõielised')
  ) {
    return true;
  }
  return plant.weeksAfterFrostPlantOut == null || plant.weeksAfterFrostPlantOut <= 0;
}

export function isPlantWarmDemanding(plant: Plant): boolean {
  const tenderIds = [
    'tomat',
    'kurk',
    'basiilik',
    'suvikõrvits',
    'kõrvits',
    'paprika',
    'melon',
    'arbuus',
    'baklažaan',
    'uba'
  ];
  if (tenderIds.some((id) => plant.id.toLowerCase().includes(id))) return true;
  if (plant.family.includes('Maavitsalised') || plant.family.includes('Kõrvitsalised')) return true;
  return plant.weeksAfterFrostPlantOut != null && plant.weeksAfterFrostPlantOut > 0;
}
