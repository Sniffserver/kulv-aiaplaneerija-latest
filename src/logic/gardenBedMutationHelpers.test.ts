import { describe, it, expect } from 'vitest';
import type { GardenBed, GardenEntity } from '../types';
import {
  buildClonedGardenBed,
  buildClonedGardenEntity,
  buildResizedNextBed,
  buildUpdatedYardEntityPatch,
  hasBedDimensionChanged
} from './gardenBedMutationHelpers';

const baseEntity: GardenEntity = {
  id: 'bed-1',
  name: 'Põhjapeenar',
  category: 'bed',
  subType: 'raisedBed',
  icon: '🌱',
  x: 2,
  y: 3,
  elevationM: 0,
  rotation: 0,
  shapeType: 'rectangle',
  width: 1.2,
  length: 2.4,
  heightM: 0.35,
  shadowCasting: false,
  materialType: 'wood',
  color: '#4F6B45',
  zIndex: 10,
  layerId: 'beds',
  locked: false,
  visible: true,
  tags: ['bed'],
  createdAt: '2026-04-01T00:00:00.000Z',
  updatedAt: '2026-04-01T00:00:00.000Z',
  bedData: {
    type: 'raisedBed',
    coverType: 'none',
    plantings: [
      {
        id: 'cell-1',
        bedId: 'bed-1',
        plantId: 'tomat',
        plantName: 'Tomat',
        plantIcon: '🍅',
        gridX: 0,
        gridY: 0,
        year: 2026,
        dateAdded: '2026-05-20'
      }
    ],
    calculatedSunHours: 8
  }
};

const baseBed: GardenBed = {
  id: 'bed-1',
  name: 'Põhjapeenar',
  type: 'raisedBed',
  coverType: 'none',
  width: 1.2,
  length: 2.4,
  height: 0.35,
  x: 2,
  y: 3,
  rotation: 0,
  notes: '',
  calculatedSunHours: 8,
  plantings: [
    {
      id: 'cell-1',
      bedId: 'bed-1',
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

describe('gardenBedMutationHelpers', () => {
  it('maps geometry, rotation wrap-around, and wall+leg dimensions in buildUpdatedYardEntityPatch', () => {
    const polygonPoints = [
      { x: 0, y: 0 },
      { x: 1.5, y: 0 },
      { x: 1.5, y: 1.5 }
    ];
    const patch = buildUpdatedYardEntityPatch(baseEntity, {
      name: 'Kõrgpeenar A',
      rotation: -45,
      geometry: { type: 'polygon', points: polygonPoints },
      dimensions: { wallHeightCm: 40, legHeightCm: 50, soilDepthCm: 35 }
    });

    expect(patch.name).toBe('Kõrgpeenar A');
    expect(patch.rotation).toBe(315);
    expect(patch.shapeType).toBe('polygon');
    expect(patch.customPolygon).toEqual(polygonPoints);
    expect(patch.heightM).toBeCloseTo(0.9, 5);
    expect(patch.bedData?.plantings).toHaveLength(1);

    const circlePatch = buildUpdatedYardEntityPatch(baseEntity, {
      rotation: 450,
      geometry: { type: 'circle', radius: 0.8 }
    });
    expect(circlePatch.rotation).toBe(90);
    expect(circlePatch.shapeType).toBe('circle');
    expect(circlePatch.customPolygon).toBeUndefined();
  });

  it('detects only structural dimension/geometry changes in hasBedDimensionChanged', () => {
    expect(hasBedDimensionChanged(null, { width: 2 })).toBe(false);
    expect(hasBedDimensionChanged(baseBed, { name: 'Uus nimi', notes: 'Märkus' })).toBe(false);
    expect(hasBedDimensionChanged(baseBed, { width: 1.2, length: 2.4 })).toBe(false);
    expect(hasBedDimensionChanged(baseBed, { width: 1.5 })).toBe(true);
    expect(hasBedDimensionChanged(baseBed, { geometry: { type: 'circle', radius: 1 } })).toBe(true);
  });

  it('computes resized next bed with height derived from dimensions and 0.05m minimum floor', () => {
    const resized = buildResizedNextBed(baseBed, {
      width: 1.6,
      dimensions: { wallHeightCm: 2, soilDepthCm: 20 }
    });
    expect(resized.width).toBe(1.6);
    expect(resized.length).toBe(2.4);
    expect(resized.height).toBe(0.05);
    expect(resized.plantings).toEqual(baseBed.plantings);
  });

  it('clones yard entities inside yard bounds with empty plantings and localized suffix', () => {
    const cornerEntity: GardenEntity = {
      ...baseEntity,
      x: 9.2,
      y: 8.0,
      customPolygon: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }]
    };
    const clonedEt = buildClonedGardenEntity(cornerEntity, 'bed-clone', 10, 10, 'et', '2026-05-01T12:00:00.000Z');
    expect(clonedEt.id).toBe('bed-clone');
    expect(clonedEt.name).toBe('Põhjapeenar (koopia)');
    expect(clonedEt.x).toBeCloseTo(8.8, 5);
    expect(clonedEt.y).toBeCloseTo(7.6, 5);
    expect(clonedEt.bedData?.plantings).toEqual([]);
    expect(clonedEt.customPolygon).not.toBe(cornerEntity.customPolygon);
    expect(clonedEt.createdAt).toBe('2026-05-01T12:00:00.000Z');

    const clonedEn = buildClonedGardenEntity(baseEntity, 'bed-clone-en', 20, 20, 'en', '2026-05-01T12:00:00.000Z');
    expect(clonedEn.name).toBe('Põhjapeenar (copy)');
    expect(clonedEn.x).toBe(2.6);
    expect(clonedEn.y).toBe(3.6);
  });

  it('clones standalone GardenBed records with offset coordinates and cleared plantings', () => {
    const cloned = buildClonedGardenBed(baseBed, 'bed-copy', 'en');
    expect(cloned.id).toBe('bed-copy');
    expect(cloned.name).toBe('Põhjapeenar (copy)');
    expect(cloned.x).toBe(2.6);
    expect(cloned.y).toBe(3.6);
    expect(cloned.plantings).toEqual([]);
  });
});
