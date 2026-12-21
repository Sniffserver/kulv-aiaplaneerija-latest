import { describe, expect, it } from 'vitest';
import {
  buildBedGeometrySvgPath,
  buildRoundedPolygonSvgPath,
  computeGeometryMetrics,
  createPresetBedGeometry,
  insertPolygonVertexAtEdge,
  isPointInsideBedGeometry,
  movePolygonEdge,
  movePolygonVertex,
  removePolygonVertex,
  resolveBedGeometry,
  setPolygonEdgeLength
} from '../bedGeometryEngine';
import {
  BED_QUICK_PRESETS,
  calculateBedVolumes,
  calculateSpecializedBedInsights,
  getDefaultSoilLayers,
  resolveComposableBed
} from '../bedConstructionEngine';
import { validateGardenEntity, validateYardPlan } from '../../lib/validation/yardPlanSchema';
import {
  convertBedToGardenEntity,
  convertEntityToBed,
  GardenBed,
  YardPlan
} from '../../types';

function makeBaseBed(overrides: Partial<GardenBed> = {}): GardenBed {
  return {
    id: 'bed_test_1',
    name: 'Testpeenar',
    type: 'raisedBed',
    x: 2,
    y: 3,
    width: 1.2,
    length: 2.4,
    height: 0.35,
    rotation: 0,
    coverType: 'none',
    notes: '',
    plantings: [],
    calculatedSunHours: 7.5,
    ...overrides
  };
}

describe('bedGeometryEngine', () => {
  it('resolves legacy rectangular beds cleanly without explicit geometry', () => {
    const geom = resolveBedGeometry({ width: 1.2, length: 2.4 });
    expect(geom).toEqual({
      type: 'rectangle',
      width: 1.2,
      length: 2.4,
      cornerRadiusCm: 0
    });
    const metrics = computeGeometryMetrics(geom);
    expect(metrics.grossAreaM2).toBeCloseTo(2.88, 2);
    expect(metrics.netAreaM2).toBeCloseTo(2.88, 2);
    expect(metrics.outerPerimeterM).toBeCloseTo(7.2, 2);
    expect(metrics.isValidSimplePolygon).toBe(true);
    expect(metrics.edges).toHaveLength(4);
  });

  it('builds preset shapes including L-shape, U-shape, Circle, and Keyhole with inner compost hole', () => {
    const circle = createPresetBedGeometry('circle', 2.0, 2.0);
    expect(circle.geometry.type).toBe('circle');
    const circleMetrics = computeGeometryMetrics(circle.geometry);
    expect(circleMetrics.netAreaM2).toBeCloseTo(Math.PI, 1);

    const lShape = createPresetBedGeometry('l-shape', 2.0, 2.4);
    expect(lShape.geometry.type).toBe('polygon');
    expect(computeGeometryMetrics(lShape.geometry).isValidSimplePolygon).toBe(true);

    const uShape = createPresetBedGeometry('u-shape', 2.4, 2.6);
    expect(uShape.geometry.type).toBe('polygon');
    expect(computeGeometryMetrics(uShape.geometry).isValidSimplePolygon).toBe(true);

    const keyhole = createPresetBedGeometry('keyhole', 2.4, 2.4);
    expect(keyhole.geometry.type).toBe('polygon');
    expect(keyhole.geometry.holes?.length).toBe(1);
    const keyholeMetrics = computeGeometryMetrics(keyhole.geometry);
    expect(keyholeMetrics.holesAreaM2).toBeGreaterThan(0.2);
    expect(keyholeMetrics.netAreaM2).toBeLessThan(keyholeMetrics.grossAreaM2);
    expect(keyholeMetrics.totalPerimeterM).toBeGreaterThan(keyholeMetrics.outerPerimeterM);

    // Center point lies inside the compost core cutout and should NOT be inside usable planting area
    const center = { x: keyhole.width / 2, y: keyhole.length / 2 };
    expect(isPointInsideBedGeometry(keyhole.geometry, center)).toBe(false);
    // Point in the northern planting ring should be inside usable area
    expect(isPointInsideBedGeometry(keyhole.geometry, { x: keyhole.width / 2, y: 0.35 })).toBe(true);
  });

  it('generates rounded SVG paths and evenodd paths with holes', () => {
    const rounded = buildRoundedPolygonSvgPath(
      [
        { x: 0, y: 0 },
        { x: 2, y: 0 },
        { x: 2, y: 1 },
        { x: 0, y: 1 }
      ],
      0.15,
      100
    );
    expect(rounded).toContain('Q ');
    expect(rounded).toContain('Z');

    const keyhole = createPresetBedGeometry('keyhole', 2.4, 2.4);
    const svgPath = buildBedGeometrySvgPath(keyhole.geometry, 100);
    // Outer ring + inner hole ring = at least two closed subpaths
    expect(svgPath.split('Z').length - 1).toBeGreaterThanOrEqual(2);
  });

  it('supports vertex drag, edge drag, vertex insert, vertex delete, and exact edge length editing', () => {
    const rect = resolveBedGeometry({ width: 2, length: 1 });

    // Insert vertex on top edge
    const inserted = insertPolygonVertexAtEdge(rect, 0);
    expect(inserted.ok).toBe(true);
    expect(inserted.geometry && 'points' in inserted.geometry ? inserted.geometry.points.length : 0).toBe(5);

    // Move the inserted vertex upward
    const moved = movePolygonVertex(inserted.geometry!, 1, { x: 1, y: -0.5 });
    expect(moved.ok).toBe(true);
    expect(moved.offsetDy).toBeCloseTo(-0.5, 2);
    expect(moved.length).toBeCloseTo(1.5, 2);

    // Drag an edge
    const edgeMoved = movePolygonEdge(moved.geometry!, 2, 0.4, 0);
    expect(edgeMoved.ok).toBe(true);
    expect(edgeMoved.width).toBeCloseTo(2.4, 2);

    // Remove vertex back down to 4 vertices
    const removed = removePolygonVertex(edgeMoved.geometry!, 1);
    expect(removed.ok).toBe(true);
    expect(removed.geometry && 'points' in removed.geometry ? removed.geometry.points.length : 0).toBe(4);

    // Guard: cannot drop below 3 vertices
    const tri = removePolygonVertex(removed.geometry!, 0);
    expect(tri.ok).toBe(true);
    const tooFew = removePolygonVertex(tri.geometry!, 0);
    expect(tooFew.ok).toBe(false);

    // Self-intersection rejection when dragging corner v0 across opposite edge v1-v2 ((2,0)-(2,1))
    const crossed = movePolygonVertex(rect, 0, { x: 2.5, y: 0.5 });
    expect(crossed.ok).toBe(false);

    // Exact edge length on rectangle preserves rectangular type
    const resizedRect = setPolygonEdgeLength(rect, 0, 3.2);
    expect(resizedRect.ok).toBe(true);
    expect(resizedRect.geometry?.type).toBe('rectangle');
    expect(resizedRect.width).toBeCloseTo(3.2, 2);
  });
});

describe('bedConstructionEngine', () => {
  it('resolves legacy beds cleanly and builds Hügelkultur & No-Dig layer stacks', () => {
    const legacyGround = makeBaseBed({ type: 'inGroundBed', height: 0.05 });
    const resolvedGround = resolveComposableBed(legacyGround);
    expect(resolvedGround.structure).toBe('ground');
    expect(resolvedGround.features.ground?.furrowCount).toBeGreaterThanOrEqual(2);

    const hugelLayers = getDefaultSoilLayers('mound', 'hugelkultur', 70);
    expect(hugelLayers.map((l) => l.type)).toEqual([
      'topsoil',
      'compost',
      'organic',
      'branches',
      'logs'
    ]);
    const totalDepth = hugelLayers.reduce((s, l) => s + l.thicknessCm, 0);
    expect(totalDepth).toBe(70);

    const noDigLayers = getDefaultSoilLayers('raised', 'no-dig', 35);
    expect(noDigLayers.some((l) => l.type === 'cardboard')).toBe(true);
  });

  it('calculates soil volumes accounting for mound taper, wall surface area, and reach comfort', () => {
    const raisedBed = resolveComposableBed(
      makeBaseBed({
        width: 1.2,
        length: 2.0,
        structure: 'raised',
        dimensions: { wallHeightCm: 40, soilDepthCm: 40 },
        soilLayers: [
          { id: 'l1', type: 'topsoil', labelEt: 'Muld', labelEn: 'Topsoil', thicknessCm: 30, color: '#5A4232' },
          { id: 'l2', type: 'compost', labelEt: 'Kompost', labelEn: 'Compost', thicknessCm: 10, color: '#3E2D20' }
        ],
        features: { accessSides: ['north', 'south'] }
      })
    );
    const raisedVol = calculateBedVolumes(raisedBed);
    // 2.4 m² * 0.40 m = 0.96 m³ = 960 L
    expect(raisedVol.totalVolumeM3).toBeCloseTo(0.96, 2);
    expect(raisedVol.totalVolumeLiters).toBe(960);
    expect(raisedVol.totalBags50L).toBe(Math.ceil(960 / 50));
    expect(raisedVol.wallSurfaceAreaM2).toBeCloseTo(6.4 * 0.4, 2);
    expect(raisedVol.reachComfort.comfortable).toBe(true);

    // Mounded dome bed has reduced profile factor (< 1.0) and zero frame wall surface
    const moundBed = resolveComposableBed(
      makeBaseBed({
        width: 1.2,
        length: 2.0,
        structure: 'mound',
        growingMethod: 'hugelkultur',
        dimensions: { wallHeightCm: 40, soilDepthCm: 40, moundProfile: 'dome', moundSlopeDeg: 40 },
        soilLayers: [
          { id: 'l1', type: 'topsoil', labelEt: 'Muld', labelEn: 'Topsoil', thicknessCm: 40, color: '#5A4232' }
        ],
        features: { accessSides: ['south'] }
      })
    );
    const moundVol = calculateBedVolumes(moundBed);
    expect(moundVol.totalVolumeLiters).toBeLessThan(raisedVol.totalVolumeLiters);
    expect(moundVol.wallSurfaceAreaM2).toBe(0);
    expect(moundVol.drainageRating).toBe('excellent');
    // Only accessible from south on a 1.2m wide bed => maxReach = 1.2m > 0.75m
    expect(moundVol.reachComfort.comfortable).toBe(false);
  });

  it('computes specialized insights for Cold Frame, Greenhouse/Tunnel, Terraced, and Perennial beds', () => {
    const coldFrame = resolveComposableBed(
      makeBaseBed({
        coverType: 'coldFrame',
        features: {
          coverEnabled: true,
          coldFrame: {
            lidMaterial: 'polycarbonate',
            ventilationState: 'closed',
            lidOpenAngleDeg: 0,
            rearHeightCm: 50,
            frontHeightCm: 32
          }
        }
      })
    );
    const cfInsights = calculateSpecializedBedInsights(coldFrame, 2026);
    expect(cfInsights.thermalBoostC).toBeCloseTo(3.5, 1);
    expect(cfInsights.seasonExtensionWeeks).toBeGreaterThanOrEqual(4);

    const terraced = resolveComposableBed(
      makeBaseBed({
        structure: 'terraced',
        dimensions: { wallHeightCm: 55, soilDepthCm: 45, slopeDeg: 18, elevationDeltaCm: 80 },
        features: {
          terraced: {
            slopeDeg: 18,
            elevationDeltaCm: 80,
            terraceCount: 3,
            retainingWallMaterial: 'stone',
            waterFlowDirection: 'south'
          }
        }
      })
    );
    const terracedInsights = calculateSpecializedBedInsights(terraced, 2026);
    expect(terracedInsights.agronomicNotesEt.some((n) => n.includes('18°'))).toBe(true);

    const youngPerennial = resolveComposableBed(
      makeBaseBed({
        structure: 'perennial',
        features: {
          perennial: {
            plantingYear: 2025,
            rootZoneRadiusCm: 50,
            rootDepthCm: 60,
            primaryCrops: ['Rabarber']
          }
        }
      })
    );
    const youngInsights = calculateSpecializedBedInsights(youngPerennial, 2026);
    expect(youngInsights.perennialAgeYears).toBe(1);
    expect(youngInsights.perennialStage).toBe('establishing');

    const maturePerennial = resolveComposableBed(
      makeBaseBed({
        structure: 'perennial',
        features: {
          perennial: {
            plantingYear: 2018,
            rootZoneRadiusCm: 55,
            rootDepthCm: 65,
            primaryCrops: ['Spargel']
          }
        }
      })
    );
    const matureInsights = calculateSpecializedBedInsights(maturePerennial, 2026);
    expect(matureInsights.perennialAgeYears).toBe(8);
    expect(matureInsights.perennialStage).toBe('mature_divide');
    expect(matureInsights.perennialCareCuesEn?.length).toBeGreaterThan(0);

    // Ensure all 14 unified bed quick presets are defined and resolve cleanly
    expect(BED_QUICK_PRESETS.length).toBe(14);
    for (const preset of BED_QUICK_PRESETS) {
      const spec = resolveComposableBed(
        makeBaseBed({
          type: preset.legacyType,
          coverType: preset.coverType,
          width: preset.defaultWidth,
          length: preset.defaultLength,
          structure: preset.structure,
          growingMethod: preset.growingMethod,
          dimensions: preset.dimensions,
          features: preset.features
        })
      );
      expect(calculateBedVolumes(spec).totalVolumeLiters).toBeGreaterThan(0);
    }
  });
});

describe('Composable GardenBed ↔ GardenEntity & Zod validation round-trip', () => {
  it('preserves geometry holes, structure, soilLayers, and specialized features through entity conversion and Zod validation', () => {
    const keyhole = createPresetBedGeometry('keyhole', 2.4, 2.4);
    const soilLayers = getDefaultSoilLayers('mound', 'hugelkultur', 65);
    const originalBed = makeBaseBed({
      id: 'bed_hugel_keyhole',
      name: 'Võtmeaugu Hügelkultur',
      width: keyhole.width,
      length: keyhole.length,
      height: 0.65,
      rotation: 30,
      geometry: keyhole.geometry,
      structure: 'mound',
      growingMethod: 'hugelkultur',
      dimensions: {
        wallHeightCm: 65,
        soilDepthCm: 65,
        moundSlopeDeg: 38,
        moundProfile: 'dome'
      },
      soilLayers,
      features: {
        material: 'wattle',
        accessSides: ['south', 'east', 'west'],
        irrigationEnabled: true,
        irrigationType: 'drip',
        coverEnabled: true,
        coldFrame: {
          lidMaterial: 'polycarbonate',
          ventilationState: 'vented',
          lidOpenAngleDeg: 25,
          rearHeightCm: 50,
          frontHeightCm: 34
        }
      }
    });

    const entity = convertBedToGardenEntity(originalBed);
    expect(entity.shapeType).toBe('polygon');
    expect(entity.customPolygon?.length).toBeGreaterThanOrEqual(3);
    expect(entity.heightM).toBeCloseTo(0.65, 2);
    expect(entity.materialType).toBe('wattle');

    const entityValidation = validateGardenEntity(entity);
    expect(entityValidation.success).toBe(true);

    const plan: YardPlan = {
      id: 'plan_roundtrip',
      name: 'Test Krunt',
      schemaVersion: 2,
      units: 'metric',
      widthM: 20,
      lengthM: 25,
      northAngleDeg: 0,
      entities: [entity],
      trash: [],
      layers: [{ id: 'beds', name: 'Peenrad', visible: true, locked: false }]
    };
    const planValidation = validateYardPlan(plan);
    expect(planValidation.success).toBe(true);

    const restoredBed = convertEntityToBed(entityValidation.data!);
    expect(restoredBed).not.toBeNull();
    expect(restoredBed!.structure).toBe('mound');
    expect(restoredBed!.growingMethod).toBe('hugelkultur');
    expect(restoredBed!.geometry?.type).toBe('polygon');
    expect(restoredBed!.geometry?.holes?.length).toBe(1);
    expect(restoredBed!.soilLayers?.length).toBe(5);
    expect(restoredBed!.features?.coldFrame?.lidMaterial).toBe('polycarbonate');
    expect(restoredBed!.features?.irrigationEnabled).toBe(true);
  });

  it('keeps legacy GardenBed records without composable fields 100% valid', () => {
    const legacy = makeBaseBed({ id: 'legacy_bed_1' });
    const entity = convertBedToGardenEntity(legacy);
    const valid = validateGardenEntity(entity);
    expect(valid.success).toBe(true);

    const restored = convertEntityToBed(valid.data!);
    expect(restored?.id).toBe('legacy_bed_1');
    expect(restored?.width).toBe(1.2);
    expect(restored?.length).toBe(2.4);
  });
});
