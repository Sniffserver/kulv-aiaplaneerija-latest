import { describe, it, expect } from 'vitest';
import type { Plant } from '../types';
import {
  DAYS_IN_MONTHS,
  MONTH_NAMES_EN,
  MONTH_NAMES_ET,
  dateToDayOfYear,
  dayToPercent,
  formatDateDisplay,
  isPlantColdHardy,
  isPlantWarmDemanding
} from './calendarTimelineHelpers';

function makePlant(overrides: Partial<Plant>): Plant {
  return {
    id: 'test-plant',
    name: 'Test',
    nameEn: 'Test',
    family: 'Muu',
    category: 'vegetable',
    icon: '🌱',
    sunNeeds: 'full',
    waterNeeds: 'medium',
    spacingCm: 30,
    rowSpacingCm: 40,
    daysToMaturity: 70,
    companions: [],
    antagonists: [],
    notes: '',
    ...overrides
  } as Plant;
}

describe('calendarTimelineHelpers', () => {
  it('exposes complete 12-month label arrays and 365-day month lengths', () => {
    expect(MONTH_NAMES_ET).toHaveLength(12);
    expect(MONTH_NAMES_EN).toHaveLength(12);
    expect(DAYS_IN_MONTHS.reduce((sum, days) => sum + days, 0)).toBe(365);
  });

  it('converts YYYY-MM-DD and MM-DD strings to day-of-year indices', () => {
    expect(dateToDayOfYear('')).toBe(0);
    expect(dateToDayOfYear('2026-01-01')).toBe(1);
    expect(dateToDayOfYear('2026-02-01')).toBe(32);
    expect(dateToDayOfYear('03-01')).toBe(60);
    expect(dateToDayOfYear('2026-12-31')).toBe(365);
  });

  it('maps day-of-year to clamped percentage values', () => {
    expect(dayToPercent(0)).toBe(0);
    expect(dayToPercent(-15)).toBe(0);
    expect(dayToPercent(365)).toBe(100);
    expect(dayToPercent(420)).toBe(100);
    expect(dayToPercent(182.5)).toBeCloseTo(50, 5);
  });

  it('formats YYYY-MM-DD and MM-DD into DD.MM display strings', () => {
    expect(formatDateDisplay('')).toBe('');
    expect(formatDateDisplay('2026-05-14')).toBe('14.05');
    expect(formatDateDisplay('04-09')).toBe('09.04');
  });

  it('classifies cold-hardy crops by ID, botanical family, or frost offset', () => {
    expect(isPlantColdHardy(makePlant({ id: 'porgand', weeksAfterFrostPlantOut: 2 }))).toBe(true);
    expect(isPlantColdHardy(makePlant({ id: 'kapsas', family: 'Ristõielised', weeksAfterFrostPlantOut: 1 }))).toBe(true);
    expect(isPlantColdHardy(makePlant({ id: 'salat', family: 'Korvõielised', weeksAfterFrostPlantOut: -1 }))).toBe(true);
    expect(isPlantColdHardy(makePlant({ id: 'basiilik', family: 'Huulõielised', weeksAfterFrostPlantOut: 2 }))).toBe(false);
  });

  it('classifies warm-demanding crops by ID, Solanaceae/Cucurbitaceae family, or positive frost offset', () => {
    expect(isPlantWarmDemanding(makePlant({ id: 'tomat', family: 'Muu', weeksAfterFrostPlantOut: 0 }))).toBe(true);
    expect(isPlantWarmDemanding(makePlant({ id: 'tšilli', family: 'Maavitsalised', weeksAfterFrostPlantOut: 0 }))).toBe(true);
    expect(isPlantWarmDemanding(makePlant({ id: 'kõrvitsaline', family: 'Kõrvitsalised', weeksAfterFrostPlantOut: 0 }))).toBe(true);
    expect(isPlantWarmDemanding(makePlant({ id: 'mais', family: 'Kõrrelised', weeksAfterFrostPlantOut: 1 }))).toBe(true);
    expect(isPlantWarmDemanding(makePlant({ id: 'spinat', family: 'Rebasheinalised', weeksAfterFrostPlantOut: -2 }))).toBe(false);
  });
});
