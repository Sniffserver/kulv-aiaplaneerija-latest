import { describe, it, expect } from 'vitest';
import { calculateBedHarvestSummary, normalizeHarvestWeightKg } from './harvestAnalytics';
import { GardenBed, JournalEntry } from '../types';

const BED: GardenBed = {
  id: 'bed_1',
  name: 'Kasvuhoone peenar',
  type: 'greenhouse',
  x: 0,
  y: 0,
  length: 2.5,
  width: 1.0,
  height: 0.3,
  rotation: 0,
  coverType: 'greenhouse',
  notes: '',
  plantings: [],
  calculatedSunHours: 9
};

describe('harvestAnalytics', () => {
  it('normalizes kg, g, and tk weights accurately', () => {
    expect(normalizeHarvestWeightKg({ yieldAmount: 1.5, yieldUnit: 'kg' })).toBe(1.5);
    expect(normalizeHarvestWeightKg({ yieldAmount: 500, yieldUnit: 'g' })).toBe(0.5);
    expect(normalizeHarvestWeightKg({ yieldAmount: 8, yieldUnit: 'tk' })).toBe(0);
    expect(normalizeHarvestWeightKg({ yieldAmount: 8, yieldUnit: 'tk', harvestWeightKg: 0.6 })).toBe(0.6);
  });

  it('aggregates per-bed weight, pieces, kg/m², quality mix, and per-crop breakdown', () => {
    const entries: JournalEntry[] = [
      {
        id: 'j1',
        title: 'Harvest: Tomat',
        content: 'Sweet tomatoes',
        category: 'harvest',
        date: '2026-08-05',
        plantId: 'tomat',
        plantName: 'Tomat',
        yieldAmount: 2.0,
        yieldUnit: 'kg',
        bedId: 'bed_1',
        bedName: 'Kasvuhoone peenar',
        harvestQuality: 'excellent'
      },
      {
        id: 'j2',
        title: 'Harvest: Basiilik',
        content: 'Fresh leaves',
        category: 'harvest',
        date: '2026-08-06',
        plantId: 'basiilik',
        plantName: 'Basiilik',
        yieldAmount: 500,
        yieldUnit: 'g',
        bedId: 'bed_1',
        bedName: 'Kasvuhoone peenar',
        harvestQuality: 'good'
      },
      {
        id: 'j3',
        title: 'Harvest: Kurk',
        content: 'Crunchy cucumbers',
        category: 'harvest',
        date: '2026-08-07',
        plantId: 'kurk',
        plantName: 'Kurk',
        yieldAmount: 4,
        yieldUnit: 'tk',
        bedId: 'bed_1',
        bedName: 'Kasvuhoone peenar',
        harvestWeightKg: 1.0,
        harvestQuality: 'excellent'
      },
      {
        id: 'j4',
        title: 'Other bed harvest',
        content: 'Should not be counted',
        category: 'harvest',
        date: '2026-08-07',
        plantId: 'porgand',
        plantName: 'Porgand',
        yieldAmount: 3.0,
        yieldUnit: 'kg',
        bedId: 'bed_other',
        bedName: 'Teine peenar',
        harvestQuality: 'good'
      },
      {
        id: 'j5',
        title: 'Observation only',
        content: 'Not a harvest',
        category: 'observation',
        date: '2026-08-07',
        bedId: 'bed_1'
      }
    ];

    const summary = calculateBedHarvestSummary(BED, entries);
    expect(summary.totalHarvests).toBe(3);
    expect(summary.totalWeightKg).toBe(3.5); // 2.0 + 0.5 + 1.0
    expect(summary.totalPieces).toBe(4);
    expect(summary.bedAreaSqm).toBe(2.5);
    expect(summary.yieldPerSqmKg).toBe(1.4); // 3.5 / 2.5
    expect(summary.qualityBreakdown.excellent).toBe(2);
    expect(summary.qualityBreakdown.good).toBe(1);
    expect(summary.byPlant).toHaveLength(3);
    expect(summary.byPlant[0].plantName).toBe('Tomat');
    expect(summary.assumptionsEn.length).toBeGreaterThanOrEqual(3);
  });
});
