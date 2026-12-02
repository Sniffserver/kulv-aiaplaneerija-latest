import { GardenEntity, Point2D } from '../../types';
import { EntityPreset } from '../../data/gardenEntityPresets';
import { isSimplePolygon } from '../../lib/validation/yardPlanSchema';
import {
  GardenSpatialIndex,
  clampEntityPositionToYard,
  computeEntityAABB,
  getEntityWorldVertices
} from '../spatialIndex';
import {
  checkEntityBoundaryContainment,
  projectPointOntoSegment
} from '../cadastralSnapping';
import { quantizeCoordinate } from './gridSnapping';

export interface OverlapWarning {
  entityId: string;
  overlappingIds: string[];
  overlappingNames: string[];
}

export interface PlacementValidationResult {
  x: number;
  y: number;
  wasClamped: boolean;
  boundaryStatus: {
    isFullyInside: boolean;
    isPartiallyOutside: boolean;
  };
  overlapWarning: OverlapWarning | null;
}

export type ShapeBuildResult =
  | { ok: true; entity: GardenEntity }
  | { ok: false; error: string };

/**
 * Minimum interior penetration in metres required to flag an overlap.
 * Ensures flush edge-to-edge magnetic snapping does not produce false warnings.
 */
export const OVERLAP_EPSILON_M = 0.05;

function doCirclesOverlap(a: GardenEntity, b: GardenEntity): boolean {
  const ax = a.x + a.width / 2;
  const ay = a.y + a.length / 2;
  const ar = Math.max(a.width, a.length) / 2;

  const bx = b.x + b.width / 2;
  const by = b.y + b.length / 2;
  const br = Math.max(b.width, b.length) / 2;

  const dist = Math.hypot(ax - bx, ay - by);
  return dist < ar + br - OVERLAP_EPSILON_M;
}

function doesPolylineOverlapBox(
  polylineEntity: GardenEntity,
  box: { minX: number; minY: number; maxX: number; maxY: number }
): boolean {
  const worldPts = getEntityWorldVertices(polylineEntity);
  const halfStroke = Math.max(0.1, (polylineEntity.pathWidthM ?? 0.6) / 2);
  const boxCenter: Point2D = {
    x: (box.minX + box.maxX) / 2,
    y: (box.minY + box.maxY) / 2
  };
  const halfW = (box.maxX - box.minX) / 2;
  const halfH = (box.maxY - box.minY) / 2;
  const boxSamples: Point2D[] = [
    boxCenter,
    { x: box.minX, y: box.minY },
    { x: box.maxX, y: box.minY },
    { x: box.maxX, y: box.maxY },
    { x: box.minX, y: box.maxY }
  ];

  for (let i = 0; i < worldPts.length - 1; i++) {
    const start = worldPts[i];
    const end = worldPts[i + 1];

    // Check if either endpoint lies strictly inside the target box
    for (const ep of [start, end]) {
      if (
        ep.x > box.minX + OVERLAP_EPSILON_M &&
        ep.x < box.maxX - OVERLAP_EPSILON_M &&
        ep.y > box.minY + OVERLAP_EPSILON_M &&
        ep.y < box.maxY - OVERLAP_EPSILON_M
      ) {
        return true;
      }
    }

    // Check distance from target box sample points to the polyline segment
    for (const sample of boxSamples) {
      const { projected, distance } = projectPointOntoSegment(sample, start, end);
      if (distance < halfStroke - OVERLAP_EPSILON_M) {
        return true;
      }
      if (
        Math.abs(projected.x - boxCenter.x) < halfW - OVERLAP_EPSILON_M &&
        Math.abs(projected.y - boxCenter.y) < halfH - OVERLAP_EPSILON_M
      ) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Geometry-aware footprint overlap test between two entities.
 */
export function doEntitiesOverlap(a: GardenEntity, b: GardenEntity): boolean {
  const aabbA = computeEntityAABB(a);
  const aabbB = computeEntityAABB(b);

  const overlapX = Math.min(aabbA.maxX, aabbB.maxX) - Math.max(aabbA.minX, aabbB.minX);
  const overlapY = Math.min(aabbA.maxY, aabbB.maxY) - Math.max(aabbA.minY, aabbB.minY);

  if (overlapX <= OVERLAP_EPSILON_M || overlapY <= OVERLAP_EPSILON_M) {
    return false;
  }

  if (a.shapeType === 'circle' && b.shapeType === 'circle') {
    return doCirclesOverlap(a, b);
  }

  if (a.shapeType === 'polyline' && b.shapeType !== 'polyline') {
    return doesPolylineOverlapBox(a, aabbB);
  }

  if (b.shapeType === 'polyline' && a.shapeType !== 'polyline') {
    return doesPolylineOverlapBox(b, aabbA);
  }

  return true;
}

/**
 * Queries the spatial index for non-blocking footprint overlaps at a candidate position.
 * Touching edges (within OVERLAP_EPSILON_M) are permitted without warning.
 */
export function detectEntityOverlaps(params: {
  entity: GardenEntity;
  candidateX: number;
  candidateY: number;
  spatialIndex: GardenSpatialIndex;
  isLayerVisible?: (layerId?: string) => boolean;
}): OverlapWarning | null {
  const { entity, candidateX, candidateY, spatialIndex, isLayerVisible } = params;
  const candidate: GardenEntity = {
    ...entity,
    x: candidateX,
    y: candidateY
  };
  const candidateAabb = computeEntityAABB(candidate);

  const nearby = spatialIndex.searchViewport(
    candidateAabb.minX,
    candidateAabb.minY,
    candidateAabb.maxX,
    candidateAabb.maxY
  );

  const overlappingIds: string[] = [];
  const overlappingNames: string[] = [];

  for (const sibling of nearby) {
    if (sibling.id === entity.id) continue;
    if (sibling.deletedAt || sibling.visible === false) continue;
    if (isLayerVisible && !isLayerVisible(sibling.layerId)) continue;

    if (doEntitiesOverlap(candidate, sibling)) {
      overlappingIds.push(sibling.id);
      overlappingNames.push(sibling.name);
    }
  }

  if (overlappingIds.length === 0) {
    return null;
  }

  return {
    entityId: entity.id,
    overlappingIds,
    overlappingNames
  };
}

/**
 * Validates an entity placement:
 * 1. Clamps coordinates strictly inside yard bounds (accounting for rotation/custom shapes).
 * 2. Evaluates cadastral boundary containment (non-blocking).
 * 3. Detects sibling footprint overlaps (non-blocking warning).
 */
export function validateEntityPlacement(params: {
  entity: GardenEntity;
  targetX: number;
  targetY: number;
  yardWidth: number;
  yardLength: number;
  spatialIndex: GardenSpatialIndex;
  boundaryPolygon?: Point2D[];
  isLayerVisible?: (layerId?: string) => boolean;
}): PlacementValidationResult {
  const {
    entity,
    targetX,
    targetY,
    yardWidth,
    yardLength,
    spatialIndex,
    boundaryPolygon,
    isLayerVisible
  } = params;

  const clamped = clampEntityPositionToYard(entity, targetX, targetY, yardWidth, yardLength);
  const wasClamped = Math.abs(clamped.x - targetX) > 1e-4 || Math.abs(clamped.y - targetY) > 1e-4;

  const boundaryStatus =
    boundaryPolygon && boundaryPolygon.length >= 3
      ? checkEntityBoundaryContainment(clamped.x, clamped.y, entity.width, entity.length, boundaryPolygon)
      : { isFullyInside: true, isPartiallyOutside: false };

  const overlapWarning = detectEntityOverlaps({
    entity,
    candidateX: clamped.x,
    candidateY: clamped.y,
    spatialIndex,
    isLayerVisible
  });

  return {
    x: clamped.x,
    y: clamped.y,
    wasClamped,
    boundaryStatus,
    overlapWarning
  };
}

/**
 * Computes a keyboard-nudged position clamped to yard bounds and rounded to 0.1m precision.
 */
export function computeNudgedPosition(
  entity: GardenEntity,
  dx: number,
  dy: number,
  yardWidth: number,
  yardLength: number
): Point2D {
  const clamped = clampEntityPositionToYard(
    entity,
    entity.x + dx,
    entity.y + dy,
    yardWidth,
    yardLength
  );
  return {
    x: Math.round(clamped.x * 10) / 10,
    y: Math.round(clamped.y * 10) / 10
  };
}

/**
 * Builds a duplicated entity offset by (+0.5m, +0.5m) and clamped safely within yard bounds.
 */
export function buildDuplicateEntity(
  entity: GardenEntity,
  yardWidth: number,
  yardLength: number,
  nowIso: string = new Date().toISOString(),
  cloneId: string = `entity_clone_${Date.now().toString(36)}`
): GardenEntity {
  const clamped = clampEntityPositionToYard(
    entity,
    entity.x + 0.5,
    entity.y + 0.5,
    yardWidth,
    yardLength
  );
  return {
    ...entity,
    id: cloneId,
    name: `${entity.name} (koopia)`,
    x: Math.round(clamped.x * 100) / 100,
    y: Math.round(clamped.y * 100) / 100,
    createdAt: nowIso,
    updatedAt: nowIso
  };
}

/**
 * Clamps and quantizes a dock preset drop coordinate within yard bounds.
 */
export function validateDropPresetPosition(
  preset: Pick<EntityPreset, 'defaultWidth' | 'defaultLength' | 'shapeType'>,
  rawX: number,
  rawY: number,
  yardWidth: number,
  yardLength: number,
  snapToGrid: boolean
): Point2D {
  const snappedX = quantizeCoordinate(rawX, snapToGrid);
  const snappedY = quantizeCoordinate(rawY, snapToGrid);
  const maxX = Math.max(0, yardWidth - preset.defaultWidth);
  const maxY = Math.max(0, yardLength - preset.defaultLength);

  return {
    x: Math.max(0, Math.min(snappedX, maxX)),
    y: Math.max(0, Math.min(snappedY, maxY))
  };
}

function clampPointToYard(pt: Point2D, yardWidth: number, yardLength: number): Point2D {
  return {
    x: Math.max(0, Math.min(yardWidth, pt.x)),
    y: Math.max(0, Math.min(yardLength, pt.y))
  };
}

/**
 * Validates drawn polygon vertices (minimum 3 points, non-self-intersecting, clamped to yard)
 * and constructs a polygon GardenEntity.
 */
export function validateAndBuildPolygonEntity(
  drawPoints: Point2D[],
  yardWidth: number,
  yardLength: number,
  nowIso: string = new Date().toISOString(),
  entityId: string = `entity_poly_${Date.now().toString(36)}`
): ShapeBuildResult {
  if (drawPoints.length < 3) {
    return { ok: false, error: 'Polügoon vajab vähemalt 3 punkti.' };
  }

  const clampedPoints = drawPoints.map((p) => clampPointToYard(p, yardWidth, yardLength));

  if (!isSimplePolygon(clampedPoints)) {
    return {
      ok: false,
      error: 'Eneselõikuv polügoon ei ole lubatud. Palun joonista lihtpolügoon.'
    };
  }

  const xs = clampedPoints.map((p) => p.x);
  const ys = clampedPoints.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const width = Math.max(0.4, Math.round((maxX - minX) * 10) / 10);
  const length = Math.max(0.4, Math.round((maxY - minY) * 10) / 10);
  const localPolygon = clampedPoints.map((p) => ({
    x: Math.round((p.x - minX) * 100) / 100,
    y: Math.round((p.y - minY) * 100) / 100
  }));

  return {
    ok: true,
    entity: {
      id: entityId,
      name: 'Vabakujuline peenar',
      category: 'bed',
      subType: 'raisedBed',
      icon: '📐',
      x: minX,
      y: minY,
      rotation: 0,
      shapeType: 'polygon',
      width,
      length,
      heightM: 0.35,
      customPolygon: localPolygon,
      shadowCasting: true,
      materialType: 'soil',
      color: '#556B2F',
      zIndex: 20,
      layerId: 'beds',
      locked: false,
      visible: true,
      bedData: {
        type: 'raisedBed',
        coverType: 'none',
        plantings: [],
        calculatedSunHours: 7.5,
        geometry: {
          type: 'polygon',
          points: localPolygon,
          cornerRadiusCm: 0
        },
        structure: 'raised',
        growingMethod: 'standard',
        dimensions: {
          wallHeightCm: 35,
          soilDepthCm: 35
        }
      },
      createdAt: nowIso,
      updatedAt: nowIso
    }
  };
}

/**
 * Validates drawn polyline vertices (minimum 2 points, clamped to yard)
 * and constructs a polyline GardenEntity.
 */
export function validateAndBuildPolylineEntity(
  drawPoints: Point2D[],
  yardWidth: number,
  yardLength: number,
  nowIso: string = new Date().toISOString(),
  entityId: string = `entity_line_${Date.now().toString(36)}`
): ShapeBuildResult {
  if (drawPoints.length < 2) {
    return { ok: false, error: 'Rada vajab vähemalt 2 punkti.' };
  }

  const clampedPoints = drawPoints.map((p) => clampPointToYard(p, yardWidth, yardLength));
  const xs = clampedPoints.map((p) => p.x);
  const ys = clampedPoints.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const width = Math.max(0.4, Math.round((maxX - minX) * 10) / 10);
  const length = Math.max(0.4, Math.round((maxY - minY) * 10) / 10);
  const localPoints = clampedPoints.map((p) => ({
    x: Math.round((p.x - minX) * 100) / 100,
    y: Math.round((p.y - minY) * 100) / 100
  }));

  return {
    ok: true,
    entity: {
      id: entityId,
      name: 'Aiatee / rada',
      category: 'path',
      subType: 'gravel_path',
      icon: '🛤️',
      x: minX,
      y: minY,
      rotation: 0,
      shapeType: 'polyline',
      width,
      length,
      heightM: 0.05,
      pathPoints: localPoints,
      pathWidthM: 0.8,
      shadowCasting: false,
      materialType: 'stone',
      color: '#8A857B',
      zIndex: 10,
      layerId: 'infrastructure',
      locked: false,
      visible: true,
      createdAt: nowIso,
      updatedAt: nowIso
    }
  };
}
