import { describe, it, expect } from 'vitest';
import {
  autoArrangeBed,
  calculateBedCapacity,
  convertPlantingsToFree,
  convertPlantingsToGrid,
  evaluateBedSpacing,
  resolveCropCanopyProfile
} from './bedDesignerEngine';
import { BedPlantingCell, GardenBed, Plant } from '../types';

const makePlant = (overrides: Partial<Plant> & { id: string; name: string }): Plant => ({
  scientificName: '',
  family: 'Other',
  icon: '🌱',
  varieties: [],
  optimalSowDateStart: '04-15',
  optimalPlantOutDate: '05-20',
  optimalHarvestDate: '08-15',
  spacingCm: 30,
  rowSpacingCm: 40,
  depthCm: 2,
  daysToMaturity: 65,
  sunNeed: 'full',
  sunHoursMin: 6,
  waterNeed: 'medium',
  weeksBeforeFrostSowIndoors: null,
  weeksAfterFrostPlantOut: null,
  greenhouseShiftWeeks: null,
  companionsGood: [],
  companionsBad: [],
  description: '',
  isNordicSuitable: true,
  ...overrides
});

const TOMATO = makePlant({
  id: 'tomat',
  name: 'Tomat',
  family: 'Solanaceae',
  icon: '🍅',
  spacingCm: 50,
  rowSpacingCm: 60,
  companionsGood: ['basiilik', 'porgand']
});

const BASIL = makePlant({
  id: 'basiilik',
  name: 'Basiilik',
  family: 'Lamiaceae',
  icon: '🌿',
  spacingCm: 25,
  rowSpacingCm: 30,
  companionsGood: ['tomat']
});

const CARROT = makePlant({
  id: 'porgand',
  name: 'Porgand',
  family: 'Apiaceae',
  icon: '🥕',
  spacingCm: 5,
  rowSpacingCm: 20,
  companionsGood: ['sibul', 'tomat']
});

const ONION = makePlant({
  id: 'sibul',
  name: 'Sibul',
  family: 'Allioideae',
  icon: '🧅',
  spacingCm: 10,
  rowSpacingCm: 25,
  companionsGood: ['porgand'],
  companionsBad: ['hernes']
});

const PEA = makePlant({
  id: 'hernes',
  name: 'Hernes',
  family: 'Fabaceae',
  icon: '🫛',
  spacingCm: 15,
  rowSpacingCm: 45,
  companionsBad: ['sibul']
});

const ALL_PLANTS = [TOMATO, BASIL, CARROT, ONION, PEA];

const SAMPLE_BED: GardenBed = {
  id: 'bed_1',
  name: 'Kõrgpeenar A',
  type: 'raisedBed',
  x: 1,
  y: 1,
  length: 2.0,
  width: 1.0,
  height: 0.4,
  rotation: 0,
  coverType: 'none',
  notes: '',
  plantings: [],
  calculatedSunHours: 8
};

describe('bedDesignerEngine', () => {
  it('calculates transparent orthogonal, staggered, and 50cm grid bed capacities with assumptions', () => {
    const tomatoCap = calculateBedCapacity(SAMPLE_BED, TOMATO);
    expect(tomatoCap.areaSqm).toBe(2);
    expect(tomatoCap.edgeMarginCm).toBe(15);
    expect(tomatoCap.orthogonal.plantsPerRow).toBe(4);
    expect(tomatoCap.orthogonal.rowCount).toBe(2);
    expect(tomatoCap.orthogonal.totalPlants).toBe(8);
    expect(tomatoCap.staggered.rowCount).toBe(2);
    expect(tomatoCap.staggered.totalPlants).toBe(7); // 4 on row 0 + 3 on half-shifted row 1
    expect(tomatoCap.gridBlock.plantsPerCell).toBe(1);
    expect(tomatoCap.gridBlock.totalCells).toBe(8);
    expect(tomatoCap.assumptionsEn.length).toBeGreaterThanOrEqual(4);

    const carrotCap = calculateBedCapacity(SAMPLE_BED, CARROT);
    expect(carrotCap.orthogonal.totalPlants).toBeGreaterThan(100);
    expect(carrotCap.staggered.totalPlants).toBeGreaterThan(carrotCap.orthogonal.totalPlants);
    expect(carrotCap.gridBlock.plantsPerCell).toBe(20);
  });

  it('detects spacing crowding beyond 10% tolerance in free mode and reports exact cm deficit', () => {
    const plantings: BedPlantingCell[] = [
      {
        id: 'p1',
        bedId: 'bed_1',
        plantId: 'tomat',
        plantName: 'Tomat',
        plantIcon: '🍅',
        gridX: 0,
        gridY: 0,
        xCm: 40,
        yCm: 50,
        placementMode: 'free',
        year: 2026,
        dateAdded: '2026-05-20'
      },
      {
        id: 'p2',
        bedId: 'bed_1',
        plantId: 'tomat',
        plantName: 'Tomat',
        plantIcon: '🍅',
        gridX: 0,
        gridY: 0,
        xCm: 65, // 25 cm apart vs 50 cm recommended -> 25 cm deficit (severe)
        yCm: 50,
        placementMode: 'free',
        year: 2026,
        dateAdded: '2026-05-20'
      },
      {
        id: 'p3',
        bedId: 'bed_1',
        plantId: 'basiilik',
        plantName: 'Basiilik',
        plantIcon: '🌿',
        gridX: 3,
        gridY: 1,
        xCm: 160,
        yCm: 80,
        placementMode: 'free',
        year: 2026,
        dateAdded: '2026-05-20'
      }
    ];

    const analysis = evaluateBedSpacing(SAMPLE_BED, plantings, ALL_PLANTS, 'free');
    expect(analysis.overlaps).toHaveLength(1);
    expect(analysis.overlaps[0].distanceCm).toBe(25);
    expect(analysis.overlaps[0].recommendedMinCm).toBe(50);
    expect(analysis.overlaps[0].deficitCm).toBe(25);
    expect(analysis.overlaps[0].severity).toBe('severe');
    expect(analysis.nodes.find((n) => n.planting.id === 'p1')?.isCrowded).toBe(true);
    expect(analysis.nodes.find((n) => n.planting.id === 'p3')?.isCrowded).toBe(false);
  });

  it('converts Grid -> Free and flags collisions cleanly when converting Free -> Grid', () => {
    const gridBed: GardenBed = {
      ...SAMPLE_BED,
      plantings: [
        {
          id: 'g1',
          bedId: 'bed_1',
          plantId: 'tomat',
          plantName: 'Tomat',
          plantIcon: '🍅',
          gridX: 0,
          gridY: 0,
          year: 2026,
          dateAdded: '2026-05-20'
        }
      ]
    };

    const freePlantings = convertPlantingsToFree(gridBed);
    expect(freePlantings[0].xCm).toBe(25);
    expect(freePlantings[0].yCm).toBe(25);
    expect(freePlantings[0].placementMode).toBe('free');

    // Add a second free plant in the same top-left 50cm quadrant
    const crowdedFreeBed: GardenBed = {
      ...SAMPLE_BED,
      layoutMode: 'free',
      plantings: [
        freePlantings[0],
        {
          ...freePlantings[0],
          id: 'g2',
          plantId: 'basiilik',
          plantName: 'Basiilik',
          xCm: 35,
          yCm: 30
        }
      ]
    };

    const converted = convertPlantingsToGrid(crowdedFreeBed);
    expect(converted.collisions).toHaveLength(1);
    expect(converted.plantings).toHaveLength(1);
    expect(converted.collisions[0].dropped[0].id).toBe('g2');
  });

  it('auto-arranges crops placing tall crops north of low crops in both 0° and 180° north orientations', () => {
    expect(resolveCropCanopyProfile(TOMATO).tier).toBe('tall');
    expect(resolveCropCanopyProfile(BASIL).tier).toBe('low');

    const northTopResult = autoArrangeBed({
      bed: SAMPLE_BED,
      selectedPlants: [TOMATO, BASIL],
      allPlants: ALL_PLANTS,
      mode: 'grid',
      northAngleDeg: 0,
      language: 'en'
    });

    const tomatoRowsTop = northTopResult.plantings
      .filter((p) => p.plantId === 'tomat')
      .map((p) => p.gridY);
    const basilRowsTop = northTopResult.plantings
      .filter((p) => p.plantId === 'basiilik')
      .map((p) => p.gridY);

    expect(tomatoRowsTop.length).toBeGreaterThan(0);
    expect(basilRowsTop.length).toBeGreaterThan(0);
    expect(Math.max(...tomatoRowsTop)).toBeLessThanOrEqual(Math.min(...basilRowsTop));
    expect(northTopResult.explanation.northEdge).toBe('top');
    expect(northTopResult.explanation.assumptionsEn.length).toBeGreaterThanOrEqual(4);

    // Flip north to bottom (180°): tall crops should now move to bottom row (higher gridY)
    const northBottomResult = autoArrangeBed({
      bed: SAMPLE_BED,
      selectedPlants: [TOMATO, BASIL],
      allPlants: ALL_PLANTS,
      mode: 'grid',
      northAngleDeg: 180,
      language: 'en'
    });

    const tomatoRowsBottom = northBottomResult.plantings
      .filter((p) => p.plantId === 'tomat')
      .map((p) => p.gridY);
    const basilRowsBottom = northBottomResult.plantings
      .filter((p) => p.plantId === 'basiilik')
      .map((p) => p.gridY);

    expect(northBottomResult.explanation.northEdge).toBe('bottom');
    expect(Math.min(...tomatoRowsBottom)).toBeGreaterThanOrEqual(Math.max(...basilRowsBottom));
  });

  it('enforces minimum spacing and avoids incompatible companions in free-mode auto-arrangement', () => {
    const result = autoArrangeBed({
      bed: SAMPLE_BED,
      selectedPlants: [TOMATO, BASIL, ONION, PEA],
      allPlants: ALL_PLANTS,
      mode: 'free',
      northAngleDeg: 0,
      language: 'en'
    });

    expect(result.plantings.length).toBeGreaterThan(0);
    const spacingCheck = evaluateBedSpacing(SAMPLE_BED, result.plantings, ALL_PLANTS, 'free');
    expect(spacingCheck.overlaps.filter((o) => o.severity === 'severe')).toHaveLength(0);
    expect(result.explanation.bandAssignments.length).toBe(4);
  });
});
