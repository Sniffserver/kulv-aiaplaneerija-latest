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
import { GardenBed, convertEntityToBed, GardenEntity } from '../../types';
import { EntityPreset, GARDEN_ENTITY_PRESETS } from '../../data/gardenEntityPresets';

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

describe('Bed Presets Audit & BOM Regressions', () => {
  const presetToBed = (preset: EntityPreset): GardenBed => {
    const entity: GardenEntity = {
      id: `ent_${preset.id}`,
      name: preset.name,
      category: preset.category,
      subType: preset.subType,
      icon: preset.icon,
      x: 1,
      y: 1,
      elevationM: 0,
      rotation: 0,
      shapeType: preset.shapeType,
      width: preset.defaultWidth,
      length: preset.defaultLength,
      heightM: preset.defaultHeight,
      shadowCasting: preset.shadowCasting,
      materialType: preset.materialType,
      color: preset.color,
      zIndex: 10,
      layerId: 'beds',
      locked: false,
      visible: true,
      tags: [preset.category, preset.subType],
      createdAt: '2026-05-01T00:00:00Z',
      updatedAt: '2026-05-01T00:00:00Z',
      bedData: preset.bedData
        ? {
            ...preset.bedData,
            plantings: []
          }
        : undefined
    };
    const bed = convertEntityToBed(entity);
    if (!bed) throw new Error(`Preset ${preset.id} did not convert to GardenBed`);
    return bed;
  };

  it('has unique preset IDs across all groups and keeps preset_greenhouse only in beds', () => {
    const allPresets = Object.values(GARDEN_ENTITY_PRESETS).flat();
    const ids = allPresets.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);

    const structuresGh = (GARDEN_ENTITY_PRESETS.structures || []).filter(
      (p) => p.id === 'preset_greenhouse'
    );
    const bedsGh = (GARDEN_ENTITY_PRESETS.beds || []).filter(
      (p) => p.id === 'preset_greenhouse'
    );
    expect(structuresGh).toHaveLength(0);
    expect(bedsGh).toHaveLength(1);
    expect(bedsGh[0].nameEn).toBeTruthy();
    expect(bedsGh[0].subGroup).toBe('beds');
  });

  it('calculates 180 L (4 x 50 L bags) for 0.6 x 1.2 m tall raised bed with 25 cm soil and keeps soil volume invariant to leg height', () => {
    const tallPreset = (GARDEN_ENTITY_PRESETS.beds || []).find(
      (p) => p.id === 'preset_tall_raised_bed'
    );
    expect(tallPreset).toBeDefined();
    expect(tallPreset!.bedData?.structure).toBe('tall');
    expect(tallPreset!.defaultWidth).toBe(0.6);
    expect(tallPreset!.defaultLength).toBe(1.2);
    expect(tallPreset!.defaultHeight).toBe(0.85);

    const baseBed = presetToBed(tallPreset!);
    const baseReport = buildYardMaterialsBom([baseBed], 'bed');
    expect(baseReport.totalSoilLiters).toBe(180);
    expect(baseReport.totalBags50L).toBe(4);
    expect(baseReport.perBed[0].structure).toBe('tall');
    expect(baseReport.totalWallSurfaceM2).toBeGreaterThan(0);

    // Regression: changing only legHeightCm (and total height) must NOT alter soil volume
    const tallerLegsBed: GardenBed = {
      ...baseBed,
      height: 1.0,
      dimensions: {
        ...baseBed.dimensions!,
        legHeightCm: 75
      }
    };
    const shorterLegsBed: GardenBed = {
      ...baseBed,
      height: 0.65,
      dimensions: {
        ...baseBed.dimensions!,
        legHeightCm: 40
      }
    };

    const tallerReport = buildYardMaterialsBom([tallerLegsBed], 'bed');
    const shorterReport = buildYardMaterialsBom([shorterLegsBed], 'bed');
    expect(tallerReport.totalSoilLiters).toBe(180);
    expect(tallerReport.totalBags50L).toBe(4);
    expect(shorterReport.totalSoilLiters).toBe(180);
    expect(shorterReport.totalBags50L).toBe(4);
  });

  it('wires preset_hugelkultur_bed to mound structure with logs, branches, and organic fill layers in BOM', () => {
    const hugelPreset = (GARDEN_ENTITY_PRESETS.beds || []).find(
      (p) => p.id === 'preset_hugelkultur_bed'
    );
    expect(hugelPreset).toBeDefined();
    expect(hugelPreset!.bedData?.structure).toBe('mound');
    expect(hugelPreset!.bedData?.growingMethod).toBe('hugelkultur');

    const hugelBed = presetToBed(hugelPreset!);
    const report = buildYardMaterialsBom([hugelBed], 'bed');
    const layerTypes = new Set(report.soilLayers.map((s) => s.type));

    expect(report.perBed[0].structure).toBe('mound');
    expect(layerTypes.has('logs')).toBe(true);
    expect(layerTypes.has('branches')).toBe(true);
    expect(layerTypes.has('organic')).toBe(true);
    expect(report.soilLayers.find((s) => s.type === 'logs')!.volumeLiters).toBeGreaterThan(0);
    expect(report.soilLayers.find((s) => s.type === 'branches')!.volumeLiters).toBeGreaterThan(0);
    expect(report.totalWallSurfaceM2).toBe(0);
  });

  it('includes vertical bed and unframed-soil plastic polytunnel presets with accurate BOM tallies', () => {
    const verticalPreset = (GARDEN_ENTITY_PRESETS.beds || []).find(
      (p) => p.id === 'preset_vertical_bed'
    );
    const tunnelPreset = (GARDEN_ENTITY_PRESETS.beds || []).find(
      (p) => p.id === 'preset_polytunnel'
    );

    expect(verticalPreset).toBeDefined();
    expect(verticalPreset!.bedData?.structure).toBe('vertical');
    const verticalReport = buildYardMaterialsBom([presetToBed(verticalPreset!)], 'bed');
    expect(verticalReport.perBed[0].structure).toBe('vertical');
    expect(verticalReport.totalSoilLiters).toBeGreaterThan(0);

    expect(tunnelPreset).toBeDefined();
    expect(tunnelPreset!.materialType).toBe('plastic');
    expect(tunnelPreset!.bedData?.coverType).toBe('greenhouse');
    const tunnelReport = buildYardMaterialsBom([presetToBed(tunnelPreset!)], 'bed');
    expect(tunnelReport.covers.greenhouses).toBe(1);
    expect(tunnelReport.totalWallSurfaceM2).toBe(0);
    expect(tunnelReport.wallMaterials).toHaveLength(0);
  });
});
