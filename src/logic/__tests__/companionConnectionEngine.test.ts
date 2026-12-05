import { describe, it, expect } from 'vitest';
import {
  computeCurvedConnectionArc,
  buildCompanionConnectionEdges,
  buildGridCompanionConnections,
  buildFreeCompanionConnections,
  buildYardSpeciesNodes,
  buildYardCompanionConnections
} from '../companionConnectionEngine';
import { DEFAULT_PLANTS } from '../../data/defaultPlants';
import { BedPlantingCell, GardenBed, GardenEntity } from '../../types';
import { SpacingNode } from '../bedDesignerEngine';

const makeCell = (
  id: string,
  plantId: string,
  plantName: string,
  plantIcon: string,
  gridX: number,
  gridY: number,
  extra?: Partial<BedPlantingCell>
): BedPlantingCell => ({
  id,
  bedId: 'bed_1',
  plantId,
  plantName,
  plantIcon,
  gridX,
  gridY,
  year: 2026,
  dateAdded: '2026-05-01',
  ...extra
});

const makeBedEntity = (bed: GardenBed, x: number, y: number, rotation = 0): GardenEntity => ({
  id: bed.id,
  name: bed.name,
  category: 'bed',
  subType: 'raised_bed',
  shapeType: 'rectangle',
  x,
  y,
  width: bed.width,
  length: bed.length,
  heightM: 0.4,
  rotation,
  color: '#5C4837',
  icon: '🌱',
  visible: true,
  shadowCasting: false,
  zIndex: 1,
  createdAt: '2026-05-01T00:00:00Z',
  updatedAt: '2026-05-01T00:00:00Z',
  bedData: bed
});

describe('companionConnectionEngine', () => {
  it('computes a valid quadratic Bézier curve with exact t=0.5 midpoint', () => {
    const arc = computeCurvedConnectionArc(0, 0, 100, 0, {
      arcRatio: 0.25,
      minArcOffset: 10,
      maxArcOffset: 40,
      directionSign: 1
    });

    expect(arc.pathD).toMatch(/^M 0\.00 0\.00 Q 50\.00 25\.00 100\.00 0\.00$/);
    expect(arc.cx).toBeCloseTo(50, 2);
    expect(arc.cy).toBeCloseTo(25, 2);
    // B(0.5) = 0.25*P0 + 0.5*P1 + 0.25*P2 -> (50, 12.5)
    expect(arc.midX).toBeCloseTo(50, 2);
    expect(arc.midY).toBeCloseTo(12.5, 2);
  });

  it('builds positive (beneficial) and negative (incompatible) grid connections sorted with conflicts on top', () => {
    const plantings: BedPlantingCell[] = [
      makeCell('p1', 'tomat', 'Tomat', '🍅', 0, 0),
      makeCell('p2', 'basiilik', 'Basiilik', '🌿', 1, 0),
      makeCell('p3', 'kartul', 'Kartul', '🥔', 0, 1)
    ];

    const edges = buildGridCompanionConnections(plantings, 4, 2, DEFAULT_PLANTS, 'en');
    const beneficial = edges.filter((e) => e.classification === 'beneficial');
    const incompatible = edges.filter((e) => e.classification === 'incompatible');

    expect(beneficial.some((e) => [e.plantAId, e.plantBId].sort().join('_') === 'basiilik_tomat')).toBe(true);
    expect(incompatible.some((e) => [e.plantAId, e.plantBId].sort().join('_') === 'kartul_tomat')).toBe(true);

    // Beneficial arcs render before incompatible arcs so red conflicts stay visually on top
    const firstConflictIdx = edges.findIndex((e) => e.classification === 'incompatible');
    const lastBeneficialIdx = edges.map((e) => e.classification).lastIndexOf('beneficial');
    expect(firstConflictIdx).toBeGreaterThan(lastBeneficialIdx);

    // Each edge includes curved Q command and formatted distance label
    for (const edge of edges) {
      expect(edge.pathD).toContain(' Q ');
      expect(edge.distanceLabel).toMatch(/cm$/);
      expect(edge.reason.length).toBeGreaterThan(5);
    }
  });

  it('respects beneficial and incompatible relationship filters', () => {
    const plantings: BedPlantingCell[] = [
      makeCell('p1', 'tomat', 'Tomat', '🍅', 0, 0),
      makeCell('p2', 'basiilik', 'Basiilik', '🌿', 1, 0),
      makeCell('p3', 'kartul', 'Kartul', '🥔', 0, 1)
    ];

    const onlyGood = buildGridCompanionConnections(plantings, 4, 2, DEFAULT_PLANTS, 'en', 'beneficial');
    const onlyBad = buildGridCompanionConnections(plantings, 4, 2, DEFAULT_PLANTS, 'en', 'incompatible');

    expect(onlyGood.length).toBeGreaterThan(0);
    expect(onlyGood.every((e) => e.classification === 'beneficial')).toBe(true);

    expect(onlyBad.length).toBeGreaterThan(0);
    expect(onlyBad.every((e) => e.classification === 'incompatible')).toBe(true);
  });

  it('updates Free-placement curved endpoints live when dragging a species node', () => {
    const nodes: SpacingNode[] = [
      {
        planting: makeCell('f1', 'tomat', 'Tomat', '🍅', 0, 0, { xCm: 40, yCm: 40 }),
        plant: DEFAULT_PLANTS.find((p) => p.id === 'tomat') ?? null,
        xCm: 40,
        yCm: 40,
        spacingCm: 50,
        rowSpacingCm: 60,
        radiusCm: 25,
        canopyTier: 'tall',
        isCrowded: false,
        crowdCount: 0
      },
      {
        planting: makeCell('f2', 'basiilik', 'Basiilik', '🌿', 1, 0, { xCm: 90, yCm: 45 }),
        plant: DEFAULT_PLANTS.find((p) => p.id === 'basiilik') ?? null,
        xCm: 90,
        yCm: 45,
        spacingCm: 25,
        rowSpacingCm: 30,
        radiusCm: 12.5,
        canopyTier: 'low',
        isCrowded: false,
        crowdCount: 0
      }
    ];

    const resting = buildFreeCompanionConnections(nodes, DEFAULT_PLANTS, 'en');
    expect(resting).toHaveLength(1);
    expect(resting[0].x1).toBe(40);

    const dragged = buildFreeCompanionConnections(nodes, DEFAULT_PLANTS, 'en', 'all', {
      plantingId: 'f1',
      xCm: 70,
      yCm: 60
    });
    expect(dragged).toHaveLength(1);
    expect(dragged[0].x1).toBe(70);
    expect(dragged[0].y1).toBe(60);
    expect(dragged[0].pathD).not.toBe(resting[0].pathD);
  });

  it('projects rotated yard beds and builds deduplicated intra-bed and cross-bed species arcs', () => {
    const bedA: GardenBed = {
      id: 'bed_a',
      name: 'Kasvuhoone A',
      type: 'raisedBed',
      x: 2,
      y: 2,
      length: 2,
      width: 1,
      height: 0.4,
      rotation: 90,
      coverType: 'none',
      calculatedSunHours: 8,
      notes: '',
      plantings: [
        makeCell('t1', 'tomat', 'Tomat', '🍅', 0, 0, { bedId: 'bed_a' }),
        makeCell('t2', 'tomat', 'Tomat', '🍅', 1, 0, { bedId: 'bed_a' }),
        makeCell('b1', 'basiilik', 'Basiilik', '🌿', 2, 0, { bedId: 'bed_a' })
      ]
    };

    const bedB: GardenBed = {
      id: 'bed_b',
      name: 'Kartulipeenar B',
      type: 'raisedBed',
      x: 3.4,
      y: 2,
      length: 2,
      width: 1,
      height: 0.4,
      rotation: 0,
      coverType: 'none',
      calculatedSunHours: 8,
      notes: '',
      plantings: [makeCell('k1', 'kartul', 'Kartul', '🥔', 0, 0, { bedId: 'bed_b' })]
    };

    const entities: GardenEntity[] = [
      makeBedEntity(bedA, 2, 2, 90),
      makeBedEntity(bedB, 3.4, 2, 0)
    ];

    const projected = buildYardSpeciesNodes(entities, [bedA, bedB], 40);
    expect(projected).toHaveLength(4);

    const yardEdges = buildYardCompanionConnections(entities, [bedA, bedB], 40, DEFAULT_PLANTS, 'en');
    // Intra-bed tomato+basil is deduplicated to the single closest pair per bed
    const intraTomatoBasil = yardEdges.filter(
      (e) => !e.isCrossBed && [e.plantAId, e.plantBId].sort().join('_') === 'basiilik_tomat'
    );
    expect(intraTomatoBasil).toHaveLength(1);

    // Cross-bed tomato+potato conflict is detected across adjacent beds within 1.8m
    const crossConflict = yardEdges.find(
      (e) =>
        e.isCrossBed &&
        e.classification === 'incompatible' &&
        [e.plantAId, e.plantBId].sort().join('_') === 'kartul_tomat'
    );
    expect(crossConflict).toBeDefined();
    expect(crossConflict?.distanceLabel).toMatch(/m$/);
  });

  it('ignores pairs beyond maxDistance and identical species pairs', () => {
    const edges = buildCompanionConnectionEdges(
      [
        { id: 'a', plantId: 'tomat', plantName: 'Tomat', x: 0, y: 0 },
        { id: 'b', plantId: 'tomat', plantName: 'Tomat', x: 10, y: 0 },
        { id: 'c', plantId: 'basiilik', plantName: 'Basiilik', x: 500, y: 0 }
      ],
      {
        allPlants: DEFAULT_PLANTS,
        maxDistance: 100
      }
    );

    expect(edges).toHaveLength(0);
  });
});
