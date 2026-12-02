import { describe, expect, it } from 'vitest';
import {
  buildGardenTrackerSnapshot,
  filterAndSortBedSummaries
} from '../gardenTrackerEngine';
import { DEFAULT_PLANTS } from '../../data/defaultPlants';
import { GardenBed } from '../../types';

function makeBed(overrides: Partial<GardenBed>): GardenBed {
  return {
    id: 'bed-base',
    name: 'Peenar',
    type: 'raisedBed',
    x: 0,
    y: 0,
    width: 1.2,
    length: 2.4,
    height: 0.4,
    rotation: 0,
    coverType: 'none',
    notes: '',
    calculatedSunHours: 7,
    plantings: [],
    ...overrides
  };
}

describe('gardenTrackerEngine', () => {
  const keyholeRaisedBed = makeBed({
    id: 'bed-keyhole',
    name: 'Kompostiga võtmeauk',
    width: 2.0,
    length: 2.0,
    height: 0.5,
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
        id: 'p-carrot-1',
        bedId: 'bed-keyhole',
        plantId: 'porgand',
        plantName: 'Porgand',
        plantIcon: '🥕',
        gridX: 0,
        gridY: 0,
        year: 2026,
        seasonWave: 'summer',
        dateAdded: '2026-04-20'
      },
      {
        id: 'p-carrot-2',
        bedId: 'bed-keyhole',
        plantId: 'porgand',
        plantName: 'Porgand',
        plantIcon: '🥕',
        gridX: 1,
        gridY: 0,
        year: 2026,
        seasonWave: 'summer',
        dateAdded: '2026-04-20'
      }
    ]
  });

  const greenhouseMultiWaveBed = makeBed({
    id: 'bed-gh',
    name: 'Kasvuhoone lõunapeenar',
    type: 'greenhouse',
    coverType: 'greenhouse',
    width: 1.0,
    length: 3.0,
    height: 0.35,
    plantings: [
      {
        id: 'p-radish',
        bedId: 'bed-gh',
        plantId: 'redis',
        plantName: 'Redis',
        plantIcon: '🌺',
        gridX: 0,
        gridY: 0,
        year: 2026,
        seasonWave: 'spring',
        dateAdded: '2026-03-20'
      },
      {
        id: 'p-tomato',
        bedId: 'bed-gh',
        plantId: 'tomat',
        plantName: 'Tomat',
        plantIcon: '🍅',
        gridX: 1,
        gridY: 0,
        year: 2026,
        seasonWave: 'summer',
        dateAdded: '2026-05-10'
      },
      {
        id: 'p-garlic',
        bedId: 'bed-gh',
        plantId: 'kuuslauk',
        plantName: 'Küüslauk',
        plantIcon: '🧄',
        gridX: 2,
        gridY: 0,
        year: 2026,
        seasonWave: 'autumn',
        dateAdded: '2026-09-20'
      }
    ]
  });

  const emptyBed = makeBed({
    id: 'bed-empty',
    name: 'Tühi ürdipeenar',
    width: 1.0,
    length: 1.5,
    height: 0.3,
    plantings: []
  });

  it('aggregates net area with cutouts, soil volumes, 3-wave coverage, and earliest frost-adjusted action', () => {
    const snapshot = buildGardenTrackerSnapshot({
      beds: [keyholeRaisedBed, greenhouseMultiWaveBed, emptyBed],
      allPlants: DEFAULT_PLANTS,
      regionId: 'north_coast',
      year: 2026
    });

    expect(snapshot.bedCount).toBe(3);
    expect(snapshot.plantedBedCount).toBe(2);
    expect(snapshot.emptyBedCount).toBe(1);
    expect(snapshot.coveredBedCount).toBe(1);

    // Keyhole bed: 4.00 m² gross - 0.36 m² cutout = 3.64 m² net
    const keyhole = snapshot.beds.find((b) => b.bedId === 'bed-keyhole')!;
    expect(keyhole.cutoutCount).toBe(1);
    expect(keyhole.cutoutAreaM2).toBeCloseTo(0.36, 2);
    expect(keyhole.netAreaM2).toBeCloseTo(3.64, 2);
    expect(keyhole.status).toBe('partial');
    expect(keyhole.waves.summer.cellCount).toBe(2);
    expect(keyhole.waves.spring.cellCount).toBe(0);
    expect(keyhole.totalVolumeLiters).toBeGreaterThan(0);

    // Greenhouse multi-wave bed
    const gh = snapshot.beds.find((b) => b.bedId === 'bed-gh')!;
    expect(gh.status).toBe('multi_wave');
    expect(gh.activeWaveCount).toBe(3);
    expect(gh.waves.spring.cellCount).toBe(1);
    expect(gh.waves.summer.cellCount).toBe(1);
    expect(gh.waves.autumn.cellCount).toBe(1);
    expect(gh.nextAction).not.toBeNull();

    // Empty bed
    const empty = snapshot.beds.find((b) => b.bedId === 'bed-empty')!;
    expect(empty.status).toBe('empty');
    expect(empty.nextAction).toBeNull();

    // Yard-wide totals
    expect(snapshot.totalNetAreaM2).toBeCloseTo(3.64 + 3.0 + 1.5, 2);
    expect(snapshot.waveTotals).toEqual({ spring: 1, summer: 3, autumn: 1 });
    expect(snapshot.totalPlantsPlanned).toBeGreaterThanOrEqual(5);
    expect(snapshot.totalSeedPackets).toBeGreaterThan(0);
    expect(snapshot.nextYardAction).not.toBeNull();
    expect(snapshot.nextYardAction?.bedId).toBe('bed-gh');
  });

  it('filters and sorts beds across bilingual queries, readiness filters, and sort modes', () => {
    const snapshot = buildGardenTrackerSnapshot({
      beds: [keyholeRaisedBed, greenhouseMultiWaveBed, emptyBed],
      allPlants: DEFAULT_PLANTS,
      regionId: 'islands',
      year: 2026
    });

    // Status filters
    expect(
      filterAndSortBedSummaries(snapshot.beds, { filter: 'planted', query: '', sort: 'name' }).map(
        (b) => b.bedId
      )
    ).toEqual(['bed-gh', 'bed-keyhole']);

    expect(
      filterAndSortBedSummaries(snapshot.beds, { filter: 'empty', query: '', sort: 'name' }).map(
        (b) => b.bedId
      )
    ).toEqual(['bed-empty']);

    expect(
      filterAndSortBedSummaries(snapshot.beds, { filter: 'covered', query: '', sort: 'name' }).map(
        (b) => b.bedId
      )
    ).toEqual(['bed-gh']);

    // Bilingual search (English crop name matches Estonian bed)
    expect(
      filterAndSortBedSummaries(snapshot.beds, { filter: 'all', query: 'tomato', sort: 'name' }).map(
        (b) => b.bedId
      )
    ).toEqual(['bed-gh']);

    expect(
      filterAndSortBedSummaries(snapshot.beds, { filter: 'all', query: 'carrot', sort: 'name' }).map(
        (b) => b.bedId
      )
    ).toEqual(['bed-keyhole']);

    // Sort by net area descending: keyhole (3.64) > gh (3.0) > empty (1.5)
    expect(
      filterAndSortBedSummaries(snapshot.beds, { filter: 'all', query: '', sort: 'area' }).map(
        (b) => b.bedId
      )
    ).toEqual(['bed-keyhole', 'bed-gh', 'bed-empty']);

    // Sort by next action ascending: beds with earliest frost-adjusted action first, empty last
    const byNextAction = filterAndSortBedSummaries(snapshot.beds, {
      filter: 'all',
      query: '',
      sort: 'next_action'
    });
    expect(byNextAction[byNextAction.length - 1].bedId).toBe('bed-empty');
  });
});
