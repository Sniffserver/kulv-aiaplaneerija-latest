import { describe, it, expect } from 'vitest';
import { GardenBed } from '../../types';
import { DEFAULT_PLANTS } from '../../data/defaultPlants';
import { createPresetBedGeometry } from '../bedGeometryEngine';
import { isBedCmInsideUsableSoil } from '../bedPlantingGeometry';
import { evaluateBedSpacing } from '../bedDesignerEngine';
import {
  buildThreeWavePresetPlan,
  computeBedWaveWindows,
  filterPlantingsByWave,
  generateSmartRowPlantings,
  getWavePlantCounts,
  NORDIC_SUCCESSION_PRESETS
} from '../bedRowPlantingEngine';

function makeBed(overrides: Partial<GardenBed> = {}): GardenBed {
  return {
    id: 'bed_row_test',
    name: 'Külvipeenar',
    type: 'raisedBed',
    x: 0,
    y: 0,
    width: 1.5,
    length: 3.0,
    height: 0.35,
    rotation: 0,
    coverType: 'none',
    notes: '',
    plantings: [],
    calculatedSunHours: 7.5,
    ...overrides
  };
}

const getPlant = (id: string) => {
  const found = DEFAULT_PLANTS.find((p) => p.id === id);
  if (!found) throw new Error(`Missing catalog plant: ${id}`);
  return found;
};

describe('bedRowPlantingEngine — Seasonal Waves & Shape-Aware Smart Row Planting', () => {
  it('shifts Spring earlier and Autumn later when a bed has Cold Frame or Greenhouse protection', () => {
    const openProfile = computeBedWaveWindows(makeBed({ coverType: 'none' }), 'central');
    const coldFrameProfile = computeBedWaveWindows(makeBed({ coverType: 'coldFrame' }), 'central');
    const greenhouseProfile = computeBedWaveWindows(makeBed({ coverType: 'greenhouse' }), 'central');

    expect(coldFrameProfile.coverBoostDays).toBeGreaterThan(openProfile.coverBoostDays);
    expect(coldFrameProfile.windows.spring.startDoy).toBeLessThan(openProfile.windows.spring.startDoy);
    expect(coldFrameProfile.windows.autumn.endDoy).toBeGreaterThan(openProfile.windows.autumn.endDoy);

    expect(greenhouseProfile.coverBoostDays).toBeGreaterThan(coldFrameProfile.coverBoostDays);
    expect(greenhouseProfile.windows.spring.startDoy).toBeLessThanOrEqual(coldFrameProfile.windows.spring.startDoy);
    expect(greenhouseProfile.windows.autumn.endDoy).toBeGreaterThanOrEqual(coldFrameProfile.windows.autumn.endDoy);
  });

  it('generates orthogonal and staggered rows and aligns directly to Ground Bed furrows', () => {
    const lettuce = getPlant('lehtsalat');
    const rectBed = makeBed({ width: 1.5, length: 3.0 });

    const ortho = generateSmartRowPlantings({
      bed: rectBed,
      plant: lettuce,
      pattern: 'orthogonal',
      targetWave: 'summer',
      allPlants: DEFAULT_PLANTS
    });
    expect(ortho.addedCount).toBeGreaterThan(6);
    expect(ortho.rowCount).toBeGreaterThanOrEqual(2);
    expect(ortho.alignedToFurrows).toBe(false);

    const staggered = generateSmartRowPlantings({
      bed: rectBed,
      plant: lettuce,
      pattern: 'staggered',
      targetWave: 'summer',
      allPlants: DEFAULT_PLANTS
    });
    expect(staggered.addedCount).toBeGreaterThanOrEqual(ortho.addedCount);

    const groundBed = makeBed({
      width: 1.5,
      length: 3.0,
      structure: 'ground',
      features: {
        ground: { furrowCount: 3, furrowOrientation: 'lengthwise', rowSpacingCm: 38 }
      }
    });
    const furrowFill = generateSmartRowPlantings({
      bed: groundBed,
      plant: lettuce,
      pattern: 'orthogonal',
      targetWave: 'spring',
      allPlants: DEFAULT_PLANTS
    });
    expect(furrowFill.alignedToFurrows).toBe(true);
    expect(furrowFill.rowCount).toBe(3);
    expect(furrowFill.addedPlantings.every((p) => p.seasonWave === 'spring')).toBe(true);
  });

  it('strictly skips keyhole compost cutouts and exterior corners during Smart Row Fill', () => {
    const keyholePreset = createPresetBedGeometry('keyhole', 2.2, 2.2);
    const keyholeBed = makeBed({
      width: keyholePreset.width,
      length: keyholePreset.length,
      geometry: keyholePreset.geometry
    });

    const result = generateSmartRowPlantings({
      bed: keyholeBed,
      plant: getPlant('lehtsalat'),
      pattern: 'orthogonal',
      targetWave: 'spring',
      allPlants: DEFAULT_PLANTS
    });

    expect(result.addedCount).toBeGreaterThan(0);
    expect(result.skippedOutsideShape).toBeGreaterThan(0);
    for (const p of result.addedPlantings) {
      expect(isBedCmInsideUsableSoil(keyholeBed, p.xCm ?? 0, p.yCm ?? 0)).toBe(true);
    }
  });

  it('preserves other seasonal waves during open-soil or replace-wave fill and avoids cross-wave overlap warnings', () => {
    const bed = makeBed({ width: 1.5, length: 2.5 });
    const springFill = generateSmartRowPlantings({
      bed,
      plant: getPlant('redis'),
      pattern: 'orthogonal',
      targetWave: 'spring',
      allPlants: DEFAULT_PLANTS
    });

    const autumnFill = generateSmartRowPlantings({
      bed: { ...bed, plantings: springFill.allPlantings },
      plant: getPlant('spinat'),
      pattern: 'orthogonal',
      targetWave: 'autumn',
      fillMode: 'replace-wave',
      existingPlantings: springFill.allPlantings,
      allPlants: DEFAULT_PLANTS
    });

    const counts = getWavePlantCounts(autumnFill.allPlantings);
    expect(counts.spring).toBe(springFill.addedCount);
    expect(counts.autumn).toBe(autumnFill.addedCount);
    expect(counts.summer).toBe(0);

    // Same coordinates across Spring and Autumn must NOT trigger false crowding overlaps
    const spacing = evaluateBedSpacing(bed, autumnFill.allPlantings, DEFAULT_PLANTS, 'free');
    expect(spacing.overlaps).toHaveLength(0);
  });

  it('builds all 4 Nordic 3-wave presets with 3 distinct botanical families and valid keyhole placement', () => {
    const keyholePreset = createPresetBedGeometry('keyhole', 2.2, 2.2);
    const keyholeBed = makeBed({
      width: keyholePreset.width,
      length: keyholePreset.length,
      geometry: keyholePreset.geometry
    });

    for (const preset of NORDIC_SUCCESSION_PRESETS) {
      const plan = buildThreeWavePresetPlan({
        bed: keyholeBed,
        preset,
        allPlants: DEFAULT_PLANTS,
        regionId: 'central',
        language: 'en'
      });

      expect(plan.uniqueFamiliesCount).toBe(3);
      expect(plan.waveCounts.spring).toBeGreaterThan(0);
      expect(plan.waveCounts.summer).toBeGreaterThan(0);
      expect(plan.waveCounts.autumn).toBeGreaterThan(0);
      expect(plan.successionSlots).toHaveLength(3);
      expect(filterPlantingsByWave(plan.plantings, 'spring')).toHaveLength(plan.waveCounts.spring);
      expect(filterPlantingsByWave(plan.plantings, 'summer')).toHaveLength(plan.waveCounts.summer);
      expect(filterPlantingsByWave(plan.plantings, 'autumn')).toHaveLength(plan.waveCounts.autumn);

      for (const p of plan.plantings) {
        expect(isBedCmInsideUsableSoil(keyholeBed, p.xCm ?? 0, p.yCm ?? 0)).toBe(true);
      }
    }
  });
});
