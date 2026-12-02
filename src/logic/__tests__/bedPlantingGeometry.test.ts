import { describe, it, expect } from 'vitest';
import { GardenBed } from '../../types';
import { DEFAULT_PLANTS } from '../../data/defaultPlants';
import { createPresetBedGeometry } from '../bedGeometryEngine';
import {
  clampBedCmToUsableSoil,
  computeBedPlantingGuides,
  evaluateBedCmPlacement,
  isBedCmInsideUsableSoil
} from '../bedPlantingGeometry';
import { autoArrangeBed } from '../bedDesignerEngine';

function makeBed(overrides: Partial<GardenBed> = {}): GardenBed {
  return {
    id: 'bed_test_1',
    name: 'Testipeenar',
    type: 'raisedBed',
    x: 0,
    y: 0,
    width: 2,
    length: 2,
    height: 0.35,
    rotation: 0,
    coverType: 'none',
    notes: '',
    plantings: [],
    calculatedSunHours: 7.5,
    ...overrides
  };
}

const SAMPLE_PLANTS = DEFAULT_PLANTS.slice(0, 4);

describe('Shape-aware Bed Planting Geometry & Guides', () => {
  it('uses fast path for plain rectangles and rejects out-of-bounds coordinates', () => {
    const rectPreset = createPresetBedGeometry('rectangle', 1.2, 2.4);
    const rectBed = makeBed({ width: rectPreset.width, length: rectPreset.length, geometry: rectPreset.geometry });
    expect(evaluateBedCmPlacement(rectBed, 120, 60)).toEqual({ inside: true, reason: 'usable' });
    expect(evaluateBedCmPlacement(rectBed, 10, 10)).toEqual({ inside: true, reason: 'usable' });
    expect(evaluateBedCmPlacement(rectBed, -5, 60)).toEqual({ inside: false, reason: 'outside' });
    expect(evaluateBedCmPlacement(rectBed, 250, 60)).toEqual({ inside: false, reason: 'outside' });
  });

  it('rejects exterior corners on circular beds while accepting the interior', () => {
    const circlePreset = createPresetBedGeometry('circle', 2, 2);
    const circleBed = makeBed({ width: circlePreset.width, length: circlePreset.length, geometry: circlePreset.geometry });
    expect(evaluateBedCmPlacement(circleBed, 100, 100)).toEqual({ inside: true, reason: 'usable' });
    expect(evaluateBedCmPlacement(circleBed, 10, 10)).toEqual({ inside: false, reason: 'outside' });
    expect(evaluateBedCmPlacement(circleBed, 192, 192)).toEqual({ inside: false, reason: 'outside' });
  });

  it('distinguishes central keyhole compost hole from outer ring and exterior void', () => {
    const keyholePreset = createPresetBedGeometry('keyhole', 2, 2);
    const keyholeBed = makeBed({
      width: keyholePreset.width,
      length: keyholePreset.length,
      geometry: keyholePreset.geometry
    });
    // Center of a 200x200 cm keyhole is the compost basket cutout
    expect(evaluateBedCmPlacement(keyholeBed, 100, 100)).toEqual({ inside: false, reason: 'hole' });
    // Exterior corner is outside the outer perimeter
    expect(evaluateBedCmPlacement(keyholeBed, 8, 8)).toEqual({ inside: false, reason: 'outside' });
    // Northern ring between center and rim is usable soil
    expect(evaluateBedCmPlacement(keyholeBed, 100, 35)).toEqual({ inside: true, reason: 'usable' });
  });

  it('rejects the concave notch of an L-shaped bed while accepting both arms', () => {
    const lPreset = createPresetBedGeometry('l-shape', 2, 2);
    const lBed = makeBed({ width: lPreset.width, length: lPreset.length, geometry: lPreset.geometry });
    // Both outer arms are inside
    expect(evaluateBedCmPlacement(lBed, 30, 30).inside).toBe(true);
    expect(evaluateBedCmPlacement(lBed, 170, 30).inside).toBe(true);
    expect(evaluateBedCmPlacement(lBed, 30, 170).inside).toBe(true);
    // Inner concave corner is outside the L-shape
    expect(evaluateBedCmPlacement(lBed, 170, 170)).toEqual({ inside: false, reason: 'outside' });
  });

  it('smoothly clamps dragged plants along curved circle and keyhole boundaries without crossing into voids', () => {
    const circlePreset = createPresetBedGeometry('circle', 2, 2);
    const circleBed = makeBed({ width: circlePreset.width, length: circlePreset.length, geometry: circlePreset.geometry });
    const clampedOuter = clampBedCmToUsableSoil(circleBed, 6, 6, 100, 100);
    expect(clampedOuter.clamped).toBe(true);
    expect(clampedOuter.reason).toBe('outside');
    expect(isBedCmInsideUsableSoil(circleBed, clampedOuter.xCm, clampedOuter.yCm)).toBe(true);
    expect(clampedOuter.xCm).toBeLessThan(60);

    const keyholePreset = createPresetBedGeometry('keyhole', 2, 2);
    const keyholeBed = makeBed({
      width: keyholePreset.width,
      length: keyholePreset.length,
      geometry: keyholePreset.geometry
    });
    const clampedHole = clampBedCmToUsableSoil(keyholeBed, 100, 100, 100, 35);
    expect(clampedHole.clamped).toBe(true);
    expect(clampedHole.reason).toBe('hole');
    expect(isBedCmInsideUsableSoil(keyholeBed, clampedHole.xCm, clampedHole.yCm)).toBe(true);
    expect(clampedHole.yCm).toBeGreaterThan(35);
    expect(clampedHole.yCm).toBeLessThan(90);
  });

  it('computes structure-specific planting guides for Ground, Mound, Terraced, Perennial, and Keyhole beds', () => {
    const groundBed = makeBed({
      width: 1.5,
      length: 3,
      structure: 'ground',
      features: {
        ground: { furrowCount: 4, furrowOrientation: 'lengthwise', rowSpacingCm: 35 }
      }
    });
    const groundGuides = computeBedPlantingGuides(groundBed);
    expect(groundGuides.furrowLines).toHaveLength(4);
    expect(groundGuides.furrowSpacingCm).toBe(35);
    expect(groundGuides.furrowLines[0].y1).toBe(groundGuides.furrowLines[0].y2);

    const crossGroundBed = makeBed({
      width: 1.5,
      length: 3,
      structure: 'ground',
      features: {
        ground: { furrowCount: 5, furrowOrientation: 'crosswise', rowSpacingCm: 40 }
      }
    });
    const crossGuides = computeBedPlantingGuides(crossGroundBed);
    expect(crossGuides.furrowLines).toHaveLength(5);
    expect(crossGuides.furrowLines[0].x1).toBe(crossGuides.furrowLines[0].x2);

    const moundBed = makeBed({ width: 1.5, length: 3, structure: 'mound' });
    expect(computeBedPlantingGuides(moundBed).moundCrownPath).toBeTruthy();

    const terracedBed = makeBed({
      width: 2,
      length: 3,
      structure: 'terraced',
      features: {
        terraced: {
          slopeDeg: 14,
          elevationDeltaCm: 45,
          terraceCount: 3,
          retainingWallMaterial: 'stone',
          waterFlowDirection: 'south'
        }
      }
    });
    const terraceGuides = computeBedPlantingGuides(terracedBed);
    expect(terraceGuides.terraceLines).toHaveLength(2);
    expect(terraceGuides.terraceFlowSide).toBe('south');

    const perennialBed = makeBed({
      width: 1.5,
      length: 3,
      structure: 'perennial',
      features: {
        perennial: {
          plantingYear: 2023,
          rootZoneRadiusCm: 42,
          rootDepthCm: 45,
          primaryCrops: ['Rabarber', 'Spargel']
        }
      }
    });
    expect(computeBedPlantingGuides(perennialBed).perennialRootRadiusCm).toBe(42);

    const keyholePreset = createPresetBedGeometry('keyhole', 2, 2);
    const keyholeBed = makeBed({
      width: keyholePreset.width,
      length: keyholePreset.length,
      geometry: keyholePreset.geometry
    });
    const keyholeGuides = computeBedPlantingGuides(keyholeBed);
    expect(keyholeGuides.hasNonRectangularShape).toBe(true);
    expect(keyholeGuides.hasHoles).toBe(true);
    expect(keyholeGuides.holes).toHaveLength(1);
    expect(keyholeGuides.holes[0].areaM2).toBeGreaterThan(0);
  });

  it('autoArrangeBed respects keyhole cutouts and exterior voids in both Grid and Free modes', () => {
    const keyholePreset = createPresetBedGeometry('keyhole', 2.2, 2.2);
    const keyholeBed = makeBed({
      id: 'bed_keyhole_auto',
      width: keyholePreset.width,
      length: keyholePreset.length,
      geometry: keyholePreset.geometry
    });

    const gridResult = autoArrangeBed({
      bed: keyholeBed,
      selectedPlants: SAMPLE_PLANTS,
      allPlants: DEFAULT_PLANTS,
      mode: 'grid',
      language: 'en'
    });

    expect(gridResult.plantings.length).toBeGreaterThan(0);
    for (const p of gridResult.plantings) {
      expect(isBedCmInsideUsableSoil(keyholeBed, p.xCm ?? 0, p.yCm ?? 0)).toBe(true);
    }
    expect(gridResult.explanation.assumptionsEn.some((a) => a.includes('Shape & cutout boundaries'))).toBe(true);

    const freeResult = autoArrangeBed({
      bed: keyholeBed,
      selectedPlants: SAMPLE_PLANTS,
      allPlants: DEFAULT_PLANTS,
      mode: 'free',
      language: 'en'
    });

    expect(freeResult.plantings.length).toBeGreaterThan(0);
    for (const p of freeResult.plantings) {
      expect(isBedCmInsideUsableSoil(keyholeBed, p.xCm ?? 0, p.yCm ?? 0)).toBe(true);
    }
    expect(freeResult.explanation.assumptionsEn.some((a) => a.includes('Shape & cutout boundaries'))).toBe(true);
  });
});
