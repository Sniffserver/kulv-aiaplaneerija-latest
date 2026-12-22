import { describe, it, expect } from 'vitest';
import type { Plant } from '../types';
import {
  INITIAL_BEDS,
  INITIAL_JOURNAL,
  INITIAL_SETTINGS,
  INITIAL_TASKS,
  INITIAL_YARD_PLAN
} from '../data/defaultData';
import { DEFAULT_PLANTS } from '../data/defaultPlants';
import { buildGardenBackupPayload, formatBackupRestoredSummary } from './gardenBackupHelpers';

describe('gardenBackupHelpers', () => {
  it('builds a versioned backup payload containing only custom plants and all domain snapshots', () => {
    const customPlant: Plant = {
      ...DEFAULT_PLANTS[0],
      id: 'custom_tomato_1',
      name: 'Mahetomat',
      isCustom: true
    };
    const payload = buildGardenBackupPayload({
      settings: INITIAL_SETTINGS,
      beds: INITIAL_BEDS,
      journal: INITIAL_JOURNAL,
      tasks: INITIAL_TASKS,
      plants: [DEFAULT_PLANTS[0], customPlant],
      yardPlan: INITIAL_YARD_PLAN,
      cropRotation: {
        selectedYear: 2026,
        selectedRegion: 'southeast',
        defaultProtection: 'none',
        successionSlots: [],
        historyRecords: []
      },
      microclimateProfile: {
        name: 'Aed',
        averageNightOffset: 0,
        terrainClassification: 'standard',
        description: 'Tavaline aed',
        samplesCount: 0
      },
      seedInventory: { packets: [], shoppingChecks: {}, customItems: [] },
      soilCare: {
        soilChecks: [],
        compostBatches: [],
        feedLogs: [],
        updatedAt: '2026-05-01T00:00:00.000Z'
      },
      growingCycles: []
    });

    expect(payload.version).toBe('2.0.0');
    expect(payload.appName).toContain('KÜLV');
    expect(Number.isNaN(Date.parse(payload.exportedAt))).toBe(false);
    expect(payload.customPlants).toHaveLength(1);
    expect(payload.customPlants?.[0].id).toBe('custom_tomato_1');
    expect(payload.beds).toEqual(INITIAL_BEDS);
    expect(payload.tasks).toEqual(INITIAL_TASKS);
    expect(payload.journal).toEqual(INITIAL_JOURNAL);
    expect(payload.growingCycles).toEqual([]);
  });

  it('formats restored backup summary counts accurately in Estonian and English', () => {
    expect(formatBackupRestoredSummary({ beds: 1, tasks: 1, journal: 1 }, 'et')).toBe(
      'Varukoopia taastatud (1 peenar, 1 aiatöö, 1 päevikukirje).'
    );
    expect(formatBackupRestoredSummary({ beds: 3, tasks: 0, journal: 5 }, 'et')).toBe(
      'Varukoopia taastatud (3 peenart, 0 aiatööd, 5 päevikukirjet).'
    );
    expect(formatBackupRestoredSummary({ beds: 1, tasks: 1, journal: 1 }, 'en')).toBe(
      'Backup restored (1 bed, 1 task, 1 journal entry).'
    );
    expect(formatBackupRestoredSummary({ beds: 2, tasks: 4, journal: 0 }, 'en')).toBe(
      'Backup restored (2 beds, 4 tasks, 0 journal entries).'
    );
  });
});
