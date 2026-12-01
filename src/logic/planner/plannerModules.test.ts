import { describe, expect, it } from 'vitest';
import { GardenEntity, Point2D } from '../../types';
import { GardenSpatialIndex } from '../spatialIndex';
import {
  MIN_ZOOM,
  MAX_ZOOM,
  DEFAULT_ZOOM,
  FIT_VIEW_ZOOM,
  FIT_VIEW_PAN,
  clampZoom,
  zoomInValue,
  zoomOutValue,
  cycleZoomValue,
  getFitViewState,
  getZoomPercentage,
  clientPointToWorld,
  worldPointToScreen,
  computeCanvasDimensions,
  computePinchTransform,
  computePanTransform
} from './yardCamera';
import {
  quantizeCoordinate,
  quantizePoint,
  resolveEntitySnap
} from './gridSnapping';
import {
  detectEntityOverlaps,
  validateEntityPlacement,
  computeNudgedPosition,
  buildDuplicateEntity,
  validateDropPresetPosition,
  validateAndBuildPolygonEntity,
  validateAndBuildPolylineEntity
} from './geometryValidation';

function makeBed(overrides: Partial<GardenEntity> = {}): GardenEntity {
  const now = '2026-05-01T10:00:00.000Z';
  return {
    id: 'bed-1',
    name: 'Peenar 1',
    category: 'bed',
    subType: 'raisedBed',
    icon: '🌱',
    x: 4,
    y: 4,
    rotation: 0,
    shapeType: 'rectangle',
    width: 2,
    length: 4,
    heightM: 0.4,
    shadowCasting: true,
    materialType: 'wood',
    color: '#8A5D3B',
    zIndex: 20,
    layerId: 'beds',
    locked: false,
    visible: true,
    createdAt: now,
    updatedAt: now,
    ...overrides
  };
}

describe('Phase 3 Planner Logic — Camera & Viewport (yardCamera)', () => {
  it('clamps zoom uniformly and steps/cycles cleanly', () => {
    expect(clampZoom(2)).toBe(MIN_ZOOM);
    expect(clampZoom(120)).toBe(MAX_ZOOM);
    expect(clampZoom(Number.NaN)).toBe(DEFAULT_ZOOM);

    expect(zoomInValue(DEFAULT_ZOOM)).toBe(28);
    expect(zoomInValue(MAX_ZOOM)).toBe(MAX_ZOOM);
    expect(zoomOutValue(DEFAULT_ZOOM)).toBe(20);
    expect(zoomOutValue(MIN_ZOOM)).toBe(MIN_ZOOM);

    expect(cycleZoomValue(18)).toBe(24);
    expect(cycleZoomValue(24)).toBe(36);
    expect(cycleZoomValue(36)).toBe(48);
    expect(cycleZoomValue(48)).toBe(18);
    expect(getZoomPercentage(36)).toBe(150);

    expect(getFitViewState()).toEqual({
      zoom: FIT_VIEW_ZOOM,
      panOffset: FIT_VIEW_PAN
    });
  });

  it('round-trips clientPointToWorld and worldPointToScreen accurately', () => {
    const rect = { left: 100, top: 50 };
    const pan = { x: 40, y: 30 };
    const zoom = 24;

    const screen = worldPointToScreen(5.5, 8.25, pan, zoom);
    const world = clientPointToWorld(screen.x + rect.left, screen.y + rect.top, rect, pan, zoom);

    expect(world.x).toBeCloseTo(5.5, 6);
    expect(world.y).toBeCloseTo(8.25, 6);
  });

  it('computes minimum canvas dimensions and pinch/pan gesture transforms', () => {
    expect(computeCanvasDimensions(10, 10, 20, { x: 40, y: 40 })).toEqual({
      width: 800,
      height: 600
    });
    expect(computeCanvasDimensions(40, 30, 30, { x: 50, y: 50 })).toEqual({
      width: 1300,
      height: 1000
    });

    const pinched = computePinchTransform(
      {
        initialPinchDist: 100,
        initialZoom: 24,
        initialPan: { x: 40, y: 40 },
        initialMidpoint: { x: 200, y: 200 }
      },
      150,
      { x: 215, y: 190 }
    );
    expect(pinched).toEqual({
      zoom: 36,
      panOffset: { x: 55, y: 30 }
    });

    const panned = computePanTransform({ x: 40, y: 40 }, { x: 100, y: 100 }, { x: 145, y: 75 });
    expect(panned).toEqual({ x: 85, y: 15 });
  });
});

describe('Phase 3 Planner Logic — Grid, Magnetic & Cadastral Snapping (gridSnapping)', () => {
  it('quantizes coordinates to 0.5m with snapToGrid and 0.1m without', () => {
    expect(quantizeCoordinate(3.26, true)).toBe(3.5);
    expect(quantizeCoordinate(3.24, true)).toBe(3.0);
    expect(quantizeCoordinate(3.26, false)).toBe(3.3);
    expect(quantizePoint({ x: 1.74, y: 2.26 }, true)).toEqual({ x: 1.5, y: 2.5 });
  });

  it('resolves magnetic alignment guides and cadastral boundary segment snapping', () => {
    const anchorBed = makeBed({ id: 'bed-anchor', name: 'Tomatipeenar', x: 6, y: 5, width: 2, length: 3 });
    const movingBed = makeBed({ id: 'bed-moving', name: 'Kurk', x: 1, y: 1, width: 1.5, length: 3 });
    const spatialIndex = new GardenSpatialIndex();
    spatialIndex.rebuild([anchorBed, movingBed]);

    const boundaryPolygon: Point2D[] = [
      { x: 0, y: 0 },
      { x: 20, y: 0 },
      { x: 20, y: 20 },
      { x: 0, y: 20 }
    ];

    // Near anchorBed's left edge (x = 6) with snapToGrid=false proves magnetic pull (5.8 -> 6.0)
    const magneticSnapped = resolveEntitySnap({
      entity: movingBed,
      rawX: 5.8,
      rawY: 1.0,
      snapToGrid: false,
      spatialIndex,
      boundaryPolygon
    });

    expect(magneticSnapped.x).toBe(6);
    expect(magneticSnapped.snapGuide.alignLineX).toBe(6);
    expect(magneticSnapped.snapGuide.targetName).toBe('Tomatipeenar');

    // Near top cadastral edge (y = 0) with snapToGrid=true resolves boundary snap line
    const boundarySnapped = resolveEntitySnap({
      entity: movingBed,
      rawX: 5.9,
      rawY: 0.4,
      snapToGrid: true,
      spatialIndex,
      boundaryPolygon
    });

    expect(boundarySnapped.x).toBe(6);
    expect(boundarySnapped.snapGuide.alignLineX).toBe(6);
    expect(boundarySnapped.boundarySnap).not.toBeNull();
    expect(boundarySnapped.boundarySnap?.segmentIndex).toBe(0);
  });
});

describe('Phase 3 Planner Logic — Geometry Validation (geometryValidation)', () => {
  it('clamps out-of-bounds placements (including rotated footprints) and warns on overlaps without blocking', () => {
    const fixedBed = makeBed({ id: 'bed-fixed', name: 'Maasikapeenar', x: 16, y: 14, width: 2, length: 4 });
    const draggedBed = makeBed({
      id: 'bed-drag',
      name: 'Porgandipeenar',
      x: 2,
      y: 2,
      width: 4,
      length: 2,
      rotation: 90 // rotated 90 deg -> effective width 2, length 4
    });

    const spatialIndex = new GardenSpatialIndex();
    spatialIndex.rebuild([fixedBed, draggedBed]);

    // Try dragging beyond yard bounds (yard is 20x20) directly onto fixedBed
    const validation = validateEntityPlacement({
      entity: draggedBed,
      targetX: 25,
      targetY: 25,
      yardWidth: 20,
      yardLength: 20,
      spatialIndex
    });

    expect(validation.wasClamped).toBe(true);
    // For a 4x2 entity rotated 90 deg: relAabb is x:[1,3], y:[-1,3] -> maxAnchorX = 17, maxAnchorY = 17
    expect(validation.x).toBeCloseTo(17, 5);
    expect(validation.y).toBeCloseTo(17, 5);

    // Explicitly overlap fixedBed at (16, 14) -> warning emitted, placement NOT blocked
    const overlapping = validateEntityPlacement({
      entity: draggedBed,
      targetX: 15.5,
      targetY: 14,
      yardWidth: 20,
      yardLength: 20,
      spatialIndex
    });
    expect(overlapping.x).toBe(15.5);
    expect(overlapping.y).toBe(14);
    expect(overlapping.overlapWarning).not.toBeNull();
    expect(overlapping.overlapWarning?.overlappingIds).toContain('bed-fixed');
    expect(overlapping.overlapWarning?.overlappingNames).toContain('Maasikapeenar');
  });

  it('does not flag flush edge-to-edge beds, hidden layers, or non-overlapping circle corners', () => {
    const bedA = makeBed({ id: 'bed-a', name: 'Peenar A', x: 2, y: 2, width: 2, length: 3 });
    const bedB = makeBed({ id: 'bed-b', name: 'Peenar B', x: 4, y: 2, width: 2, length: 3 });
    const treeA = makeBed({
      id: 'tree-a',
      name: 'Õunapuu A',
      category: 'tree',
      shapeType: 'circle',
      x: 10,
      y: 10,
      width: 4,
      length: 4,
      layerId: 'trees'
    });
    const treeB = makeBed({
      id: 'tree-b',
      name: 'Õunapuu B',
      category: 'tree',
      shapeType: 'circle',
      x: 13.5,
      y: 13.5,
      width: 4,
      length: 4,
      layerId: 'trees'
    });

    const spatialIndex = new GardenSpatialIndex();
    spatialIndex.rebuild([bedA, bedB, treeA, treeB]);

    // Touching flush at x = 4 -> zero interior overlap
    expect(
      detectEntityOverlaps({
        entity: bedA,
        candidateX: 2,
        candidateY: 2,
        spatialIndex
      })
    ).toBeNull();

    // Two circles of radius 2 with centers at (12,12) and (15.5,15.5): distance = sqrt(24.5) ~= 4.95 > 4
    // Their square AABBs overlap, but their circular canopies do NOT!
    expect(
      detectEntityOverlaps({
        entity: treeA,
        candidateX: 10,
        candidateY: 10,
        spatialIndex
      })
    ).toBeNull();

    // Hidden layer should not warn even when directly on top
    expect(
      detectEntityOverlaps({
        entity: bedA,
        candidateX: 4,
        candidateY: 2,
        spatialIndex,
        isLayerVisible: (layerId) => layerId !== 'beds'
      })
    ).toBeNull();
  });

  it('clamps keyboard nudges, duplicates, and dock drops inside yard boundaries', () => {
    const cornerBed = makeBed({ x: 17.8, y: 15.8, width: 2, length: 4 });
    expect(computeNudgedPosition(cornerBed, 1.0, 1.0, 20, 20)).toEqual({ x: 18, y: 16 });

    const duplicate = buildDuplicateEntity(cornerBed, 20, 20, '2026-05-01T12:00:00.000Z', 'clone-1');
    expect(duplicate.id).toBe('clone-1');
    expect(duplicate.name).toBe('Peenar 1 (koopia)');
    expect(duplicate.x).toBe(18);
    expect(duplicate.y).toBe(16);

    const dropPos = validateDropPresetPosition(
      { defaultWidth: 3, defaultLength: 2, shapeType: 'rectangle' },
      25.4,
      -2.3,
      20,
      20,
      true
    );
    expect(dropPos).toEqual({ x: 17, y: 0 });
  });

  it('validates custom polygons and polylines and rejects self-intersections', () => {
    const tooFew = validateAndBuildPolygonEntity([{ x: 1, y: 1 }, { x: 4, y: 1 }], 20, 20);
    expect(tooFew.ok).toBe(false);

    // Self-intersecting bowtie polygon
    const bowtie = validateAndBuildPolygonEntity(
      [
        { x: 1, y: 1 },
        { x: 5, y: 5 },
        { x: 5, y: 1 },
        { x: 1, y: 5 }
      ],
      20,
      20
    );
    expect(bowtie.ok).toBe(false);

    // Valid triangle with one point outside yard gets clamped cleanly
    const validPoly = validateAndBuildPolygonEntity(
      [
        { x: 2, y: 2 },
        { x: 25, y: 2 },
        { x: 6, y: 8 }
      ],
      20,
      20,
      '2026-05-01T12:00:00.000Z',
      'poly-1'
    );
    expect(validPoly.ok).toBe(true);
    if (validPoly.ok) {
      expect(validPoly.entity.x).toBe(2);
      expect(validPoly.entity.width).toBe(18);
      expect(validPoly.entity.customPolygon).toEqual([
        { x: 0, y: 0 },
        { x: 18, y: 0 },
        { x: 4, y: 6 }
      ]);
    }

    const tooShortLine = validateAndBuildPolylineEntity([{ x: 1, y: 1 }], 20, 20);
    expect(tooShortLine.ok).toBe(false);

    const validLine = validateAndBuildPolylineEntity(
      [
        { x: 1, y: 2 },
        { x: 5, y: 6 }
      ],
      20,
      20,
      '2026-05-01T12:00:00.000Z',
      'line-1'
    );
    expect(validLine.ok).toBe(true);
    if (validLine.ok) {
      expect(validLine.entity.shapeType).toBe('polyline');
      expect(validLine.entity.pathPoints).toEqual([
        { x: 0, y: 0 },
        { x: 4, y: 4 }
      ]);
    }
  });
});
