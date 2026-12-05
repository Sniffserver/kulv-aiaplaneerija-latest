import { describe, it, expect } from 'vitest';
import {
  buildYardYieldReport,
  calculateBedHarvestSummary,
  estimateBedExpectedYieldKg,
  generateBedYieldCSV,
  normalizeHarvestWeightKg
} from './harvestAnalytics';
import { DEFAULT_PLANTS } from '../data/defaultPlants';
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

  it('uses cutout-adjusted net soil area for kg/m² and estimates Nordic targets from plantings', () => {
    const keyholeBed: GardenBed = {
      ...BED,
      id: 'bed_keyhole',
      name: 'Võtmeauk',
      width: 2.0,
      length: 2.0,
      coverType: 'none',
      geometry: {
        type: 'rectangle',
        width: 2.0,
        length: 2.0,
        holes: [
          [
            { x: 0.7, y: 0.7 },
            { x: 1.3, y: 0.7 },
            { x: 1.3, y: 1.3 },
            { x: 0.7, y: 1.3 }
          ]
        ]
      },
      plantings: [
        {
          id: 'p1',
          bedId: 'bed_keyhole',
          plantId: 'tomat',
          plantName: 'Tomat',
          plantIcon: '🍅',
          gridX: 0,
          gridY: 0,
          year: 2026,
          dateAdded: '2026-05-15'
        }
      ]
    };

    const entries: JournalEntry[] = [
      {
        id: 'kh1',
        title: 'Saagikoristus: Tomat',
        content: 'Esimesed viljad',
        category: 'harvest',
        date: '2026-08-10',
        plantId: 'tomat',
        plantName: 'Tomat',
        yieldAmount: 3.64,
        yieldUnit: 'kg',
        bedId: 'bed_keyhole',
        harvestQuality: 'excellent'
      }
    ];

    expect(estimateBedExpectedYieldKg(BED, DEFAULT_PLANTS)).toBe(0);
    expect(estimateBedExpectedYieldKg(keyholeBed, DEFAULT_PLANTS)).toBeGreaterThan(0);

    const summary = calculateBedHarvestSummary(keyholeBed, entries, { year: 2026, allPlants: DEFAULT_PLANTS });
    expect(summary.bedAreaSqm).toBeCloseTo(3.64, 2);
    expect(summary.cutoutAreaSqm).toBeCloseTo(0.36, 2);
    expect(summary.yieldPerSqmKg).toBeCloseTo(1.0, 2); // 3.64 / 3.64
    expect(summary.expectedYieldKg).toBeGreaterThan(0);
    expect(summary.targetProgressPct).not.toBeNull();
  });

  it('builds a yard-wide yield report with cumulative curves, prior-year overlay, and formula-safe CSV', () => {
    const bedA: GardenBed = {
      ...BED,
      id: 'bed_a',
      name: '=Kasvuhoone',
      plantings: [
        {
          id: 'pa1',
          bedId: 'bed_a',
          plantId: 'tomat',
          plantName: 'Tomat',
          plantIcon: '🍅',
          gridX: 0,
          gridY: 0,
          year: 2026,
          dateAdded: '2026-05-01'
        }
      ]
    };
    const bedB: GardenBed = {
      ...BED,
      id: 'bed_b',
      name: 'Avamaa peenar',
      coverType: 'none',
      width: 1.0,
      length: 2.0,
      plantings: []
    };

    const entries: JournalEntry[] = [
      {
        id: 'y1',
        title: 'Saak 1',
        content: '',
        category: 'harvest',
        date: '2026-07-15',
        plantId: 'tomat',
        plantName: 'Tomat',
        yieldAmount: 1.5,
        yieldUnit: 'kg',
        bedId: 'bed_a',
        harvestQuality: 'excellent'
      },
      {
        id: 'y2',
        title: 'Saak 2',
        content: '',
        category: 'harvest',
        date: '2026-08-02',
        plantId: 'tomat',
        plantName: 'Tomat',
        yieldAmount: 2.0,
        yieldUnit: 'kg',
        bedId: 'bed_a',
        harvestQuality: 'good'
      },
      {
        id: 'y_unassigned',
        title: 'Metsmaasikad',
        content: '',
        category: 'harvest',
        date: '2026-07-20',
        plantId: 'maasikas',
        plantName: 'Maasikas',
        yieldAmount: 500,
        yieldUnit: 'g',
        harvestQuality: 'good'
      },
      {
        id: 'y_prev',
        title: 'Eelmine hooaeg',
        content: '',
        category: 'harvest',
        date: '2025-07-15',
        plantId: 'tomat',
        plantName: 'Tomat',
        yieldAmount: 1.2,
        yieldUnit: 'kg',
        bedId: 'bed_a'
      }
    ];

    const report = buildYardYieldReport({
      beds: [bedA, bedB],
      journal: entries,
      allPlants: DEFAULT_PLANTS,
      year: 2026,
      compareYear: 2025
    });

    expect(report.totalWeightKg).toBe(4.0); // 1.5 + 2.0 + 0.5
    expect(report.unassignedWeightKg).toBe(0.5);
    expect(report.unassignedHarvests).toBe(1);
    expect(report.topBed?.bedId).toBe('bed_a');
    expect(report.cumulativeSeries).toHaveLength(3);
    expect(report.cumulativeSeries[2].cumulativeKg).toBe(4.0);
    expect(report.cumulativeSeries[0].compareCumulativeKg).toBe(1.2);

    const csv = generateBedYieldCSV(report, 'en');
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('"\'=Kasvuhoone"'); // formula-injection neutralized
    expect(csv).toContain('Season');
  });

  it('scopes expected bed yield to the selected year and never double-counts legacy entries across same-named beds', () => {
    const bed1: GardenBed = {
      ...BED,
      id: 'bed_dup_1',
      name: 'Peenar',
      plantings: [
        {
          id: 'p_2025',
          bedId: 'bed_dup_1',
          plantId: 'tomat',
          plantName: 'Tomat',
          plantIcon: '🍅',
          gridX: 0,
          gridY: 0,
          year: 2025,
          dateAdded: '2025-05-15'
        },
        {
          id: 'p_2026',
          bedId: 'bed_dup_1',
          plantId: 'tomat',
          plantName: 'Tomat',
          plantIcon: '🍅',
          gridX: 1,
          gridY: 0,
          year: 2026,
          dateAdded: '2026-05-15'
        }
      ]
    };
    const bed2: GardenBed = {
      ...BED,
      id: 'bed_dup_2',
      name: 'Peenar',
      plantings: []
    };

    const expectedAllYears = estimateBedExpectedYieldKg(bed1, DEFAULT_PLANTS);
    const expected2026Only = estimateBedExpectedYieldKg(bed1, DEFAULT_PLANTS, 2026);
    expect(expected2026Only).toBeGreaterThan(0);
    expect(expected2026Only).toBeLessThan(expectedAllYears);

    // Legacy harvest entry has bedName matching both beds, but no bedId
    const entries: JournalEntry[] = [
      {
        id: 'legacy_name_only',
        title: 'Legacy harvest',
        content: '',
        category: 'harvest',
        date: '2026-08-01',
        plantId: 'tomat',
        plantName: 'Tomat',
        yieldAmount: 2.0,
        yieldUnit: 'kg',
        bedName: 'Peenar'
      }
    ];

    const report = buildYardYieldReport({
      beds: [bed1, bed2],
      journal: entries,
      allPlants: DEFAULT_PLANTS,
      year: 2026
    });

    const summedBedKg = report.bedSummaries.reduce((acc, b) => acc + b.totalWeightKg, 0);
    expect(report.totalWeightKg).toBe(2.0);
    expect(summedBedKg).toBe(2.0);
    expect(report.bedSummaries.find((b) => b.bedId === 'bed_dup_1')?.totalWeightKg).toBe(2.0);
    expect(report.bedSummaries.find((b) => b.bedId === 'bed_dup_2')?.totalWeightKg).toBe(0);
  });
});

