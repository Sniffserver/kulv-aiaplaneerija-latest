import { describe, it, expect } from 'vitest';
import {
  addBedCutoutHole,
  clearAllBedCutoutHoles,
  computeGeometryMetrics,
  createPresetBedGeometry,
  inspectBedCutoutHoles,
  moveBedCutoutHole,
  removeBedCutoutHole,
  resizeBedCutoutHole
} from '../bedGeometryEngine';
import {
  buildYardMaterialsBom,
  estimateIrrigationTubingM,
  formatYardBomShoppingList,
  generateYardBomCSV
} from '../yardMaterialsBomEngine';
import { GardenBed } from '../../types';

const makeBed = (overrides: Partial<GardenBed>): GardenBed => ({
  id: 'bed-1',
  name: 'Põhipeenar',
  type: 'raisedBed',
  width: 1.2,
  length: 2.4,
  height: 0.35,
  x: 1,
  y: 1,
  rotation: 0,
  coverType: 'none',
  notes: '',
  calculatedSunHours: 8,
  plantings: [],
  ...overrides
});

describe('Inner Cutout Geometry Engine (Compost Cores & Walkway Holes)', () => {
  it('adds circular compost cores and rectangular walkway holes and reduces net soil area', () => {
    const rect = createPresetBedGeometry('rectangle', 1.6, 2.8).geometry;
    const baseMetrics = computeGeometryMetrics(rect);

    const addedCore = addBedCutoutHole(rect, 'circle');
    expect(addedCore.ok).toBe(true);
    expect(addedCore.geometry?.holes?.length).toBe(1);

    const inspected = inspectBedCutoutHoles(addedCore.geometry!);
    expect(inspected).toHaveLength(1);
    expect(inspected[0].shape).toBe('circle');
    expect(inspected[0].areaM2).toBeGreaterThan(0.05);

    const afterCoreMetrics = computeGeometryMetrics(addedCore.geometry!);
    expect(afterCoreMetrics.netAreaM2).toBeLessThan(baseMetrics.netAreaM2);
    expect(afterCoreMetrics.innerPerimeterM).toBeGreaterThan(0);

    // Add a second rectangular walkway hole without colliding with the first
    const addedWalkway = addBedCutoutHole(addedCore.geometry!, 'rectangle');
    expect(addedWalkway.ok).toBe(true);
    expect(addedWalkway.geometry?.holes?.length).toBe(2);
    const inspectedBoth = inspectBedCutoutHoles(addedWalkway.geometry!);
    expect(inspectedBoth[1].shape).toBe('rectangle');
  });

  it('places cutouts inside non-convex L-shaped beds and blocks moves/resizes across outer walls', () => {
    const lShape = createPresetBedGeometry('l-shape', 2.2, 2.6).geometry;
    const added = addBedCutoutHole(lShape, 'circle');
    expect(added.ok).toBe(true);
    expect(added.geometry?.holes?.length).toBe(1);

    // Attempt to drag cutout outside outer boundary -> must reject with clear error
    const badMove = moveBedCutoutHole(added.geometry!, 0, { x: 0.02, y: 0.02 });
    expect(badMove.ok).toBe(false);
    expect(badMove.errorEn).toBeTruthy();
    expect(badMove.errorEt).toBeTruthy();

    // Attempt to resize cutout larger than bed width -> must reject
    const badResize = resizeBedCutoutHole(added.geometry!, 0, { diameterM: 2.5 });
    expect(badResize.ok).toBe(false);

    // Valid resize and remove / clear
    const goodResize = resizeBedCutoutHole(added.geometry!, 0, { diameterM: 0.3 });
    expect(goodResize.ok).toBe(true);
    const removed = removeBedCutoutHole(goodResize.geometry!, 0);
    expect(removed.ok).toBe(true);
    expect(removed.geometry?.holes).toBeUndefined();

    const cleared = clearAllBedCutoutHoles(added.geometry!);
    expect(cleared.ok).toBe(true);
    expect(cleared.geometry?.holes).toBeUndefined();
  });
});

describe('Yard-Wide Materials & Soil BOM Engine', () => {
  it('aggregates soil layers, wall materials, irrigation tubing, and covers across multiple beds', () => {
    const raisedWithCutout = addBedCutoutHole(
      createPresetBedGeometry('rectangle', 1.4, 2.4).geometry,
      'circle'
    ).geometry!;

    const beds: GardenBed[] = [
      makeBed({
        id: 'b1',
        name: 'Kõrgpeenar A',
        structure: 'raised',
        width: 1.4,
        length: 2.4,
        geometry: raisedWithCutout,
        dimensions: { wallHeightCm: 40, soilDepthCm: 40 },
        features: { material: 'larch', irrigationEnabled: true }
      }),
      makeBed({
        id: 'b2',
        name: 'Hügelpeenar B',
        structure: 'mound',
        growingMethod: 'hugelkultur',
        width: 1.2,
        length: 3.0,
        coverType: 'coldFrame',
        dimensions: { wallHeightCm: 0, soilDepthCm: 65 },
        features: { material: 'soil', irrigationEnabled: true }
      }),
      makeBed({
        id: 'b3',
        name: 'Kasvuhoone',
        type: 'greenhouse',
        structure: 'raised',
        width: 2.0,
        length: 3.0,
        coverType: 'greenhouse',
        dimensions: { wallHeightCm: 35, soilDepthCm: 35 },
        features: { material: 'stone', irrigationEnabled: false }
      })
    ];

    const report = buildYardMaterialsBom(beds, 'yard');

    expect(report.scope).toBe('yard');
    expect(report.bedCount).toBe(3);
    expect(report.totalCutoutCount).toBe(1);
    expect(report.totalCutoutAreaM2).toBeGreaterThan(0);
    expect(report.totalSoilLiters).toBeGreaterThan(2000);
    expect(report.totalBags50L).toBe(Math.ceil(report.totalSoilLiters / 50));
    expect(report.totalWheelbarrows80L).toBe(Math.ceil(report.totalSoilLiters / 80));

    // Larch and stone walls accounted for; unframed mound bed excluded from rigid walls
    const larchWall = report.wallMaterials.find((w) => w.material === 'larch');
    const stoneWall = report.wallMaterials.find((w) => w.material === 'stone');
    expect(larchWall).toBeDefined();
    expect(larchWall!.estimatedBoards2m).toBeGreaterThan(0);
    expect(stoneWall).toBeDefined();
    expect(stoneWall!.estimatedBoards2m).toBe(0);

    // Irrigation across 2 beds & cover tallies
    expect(report.irrigatedBedCount).toBe(2);
    expect(report.totalIrrigationLengthM).toBeGreaterThan(estimateIrrigationTubingM(2.0));
    expect(report.covers.coldFrames).toBe(1);
    expect(report.covers.greenhouses).toBe(1);
    expect(report.perBed).toHaveLength(3);
  });

  it('exports RFC 4180 CSV with UTF-8 BOM and neutralizes formula injection in bed names', () => {
    const maliciousBeds: GardenBed[] = [
      makeBed({
        id: 'evil-1',
        name: '=CMD("calc")',
        structure: 'raised',
        features: { material: 'larch', irrigationEnabled: true }
      }),
      makeBed({
        id: 'evil-2',
        name: '+SUM(A1:A5) "Peenar"',
        structure: 'ground',
        dimensions: { wallHeightCm: 0, soilDepthCm: 30 },
        features: { material: 'soil', irrigationEnabled: false }
      })
    ];

    const report = buildYardMaterialsBom(maliciousBeds, 'yard');
    const csvEn = generateYardBomCSV(report, 'en');
    const csvEt = generateYardBomCSV(report, 'et');

    // Starts with UTF-8 BOM for Excel Estonian diacritic support
    expect(csvEn.startsWith('\uFEFF')).toBe(true);
    expect(csvEt.startsWith('\uFEFF')).toBe(true);
    expect(csvEt).toContain('"Kategooria","Materjal / Nimetus"');

    // Formula payloads neutralized with leading apostrophe and double-quotes escaped
    expect(csvEn).toContain('"\'=CMD(""calc"")"');
    expect(csvEn).toContain('"\'+SUM(A1:A5) ""Peenar"""');

    // Clipboard shopping list formats cleanly in both languages
    const listEn = formatYardBomShoppingList(report, 'en');
    const listEt = formatYardBomShoppingList(report, 'et');
    expect(listEn).toContain('SOIL & ORGANIC FILL');
    expect(listEn).toContain('WALLS, RETAINING & GLAZING');
    expect(listEn).toContain('[ ]');
    expect(listEt).toContain('MULD JA TÄITEKIHID');
    expect(listEt).toContain('JAOTUS PEENARDE KAUPA');
  });
});
