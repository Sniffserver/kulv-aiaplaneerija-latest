import { describe, it, expect } from 'vitest';
import { buildGardenEntityFromPreset, type YardEntityPresetInput } from './gardenEntityFactory';

describe('gardenEntityFactory', () => {
  it('snaps coordinates to 0.5m increments and assigns layerId and zIndex by category', () => {
    const greenhousePreset: YardEntityPresetInput = {
      name: 'Kasvuhoone',
      category: 'bed',
      subType: 'greenhouse',
      icon: '🏡',
      description: 'Polükarbonaat kasvuhoone',
      defaultWidth: 3,
      defaultLength: 6,
      defaultHeight: 2.3
    };

    const entity = buildGardenEntityFromPreset(
      greenhousePreset,
      'ent-gh-1',
      3.74,
      5.26,
      '2026-05-10T08:00:00.000Z'
    );

    expect(entity.id).toBe('ent-gh-1');
    expect(entity.x).toBe(3.5);
    expect(entity.y).toBe(5.5);
    expect(entity.layerId).toBe('beds');
    expect(entity.zIndex).toBe(10);
    expect(entity.bedData?.type).toBe('greenhouse');
    expect(entity.bedData?.coverType).toBe('greenhouse');
    expect(entity.bedData?.plantings).toEqual([]);
    expect(entity.bedData?.notes).toBe('Polükarbonaat kasvuhoone');
    expect(entity.createdAt).toBe('2026-05-10T08:00:00.000Z');
  });

  it('omits bedData for non-bed categories and maps structure/tree/path layers accurately', () => {
    const house = buildGardenEntityFromPreset(
      {
        name: 'Elumaja',
        category: 'structure',
        subType: 'house',
        icon: '🏠',
        defaultWidth: 8,
        defaultLength: 10,
        defaultHeight: 6.5
      },
      'ent-house',
      1,
      1
    );
    expect(house.layerId).toBe('structures');
    expect(house.zIndex).toBe(20);
    expect(house.bedData).toBeUndefined();

    const tree = buildGardenEntityFromPreset(
      {
        name: 'Õunapuu',
        category: 'tree',
        subType: 'apple',
        icon: '🌳',
        defaultWidth: 4,
        defaultLength: 4,
        defaultHeight: 4.5,
        shapeType: 'circle'
      },
      'ent-tree',
      4,
      4
    );
    expect(tree.layerId).toBe('plants');
    expect(tree.zIndex).toBe(15);
    expect(tree.shapeType).toBe('circle');
    expect(tree.bedData).toBeUndefined();
  });

  it('deep-clones nested bedData arrays and feature objects so mutations do not leak back to the preset', () => {
    const preset: YardEntityPresetInput = {
      name: 'Maasikapeenar',
      category: 'bed',
      subType: 'raisedBed',
      icon: '🍓',
      defaultWidth: 1.2,
      defaultLength: 3,
      defaultHeight: 0.35,
      bedData: {
        soilLayers: [
          {
            id: 'layer-1',
            type: 'compost',
            labelEt: 'Kompost',
            labelEn: 'Compost',
            thicknessCm: 15,
            color: '#5B4636'
          }
        ],
        features: {
          accessSides: ['north', 'south'],
          perennial: {
            plantingYear: 2025,
            rootZoneRadiusCm: 35,
            rootDepthCm: 30,
            primaryCrops: ['maasikas']
          }
        }
      }
    };

    const entity = buildGardenEntityFromPreset(preset, 'ent-berry', 2, 2);
    entity.bedData?.soilLayers?.push({
      id: 'layer-2',
      type: 'mulch',
      labelEt: 'Multš',
      labelEn: 'Mulch',
      thicknessCm: 5,
      color: '#8B6D4B'
    });
    entity.bedData?.features?.accessSides?.push('east');
    entity.bedData?.features?.perennial?.primaryCrops.push('küüslauk');

    expect(preset.bedData?.soilLayers).toHaveLength(1);
    expect(preset.bedData?.features?.accessSides).toEqual(['north', 'south']);
    expect(preset.bedData?.features?.perennial?.primaryCrops).toEqual(['maasikas']);
  });
});
