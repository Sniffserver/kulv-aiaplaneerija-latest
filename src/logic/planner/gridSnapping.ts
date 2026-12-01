import { GardenEntity, Point2D } from '../../types';
import { GardenSpatialIndex } from '../spatialIndex';
import {
  findNearestBoundarySegment,
  BoundarySegmentSnapResult
} from '../cadastralSnapping';

export interface SnapGuideState {
  x: number | null;
  y: number | null;
  alignLineX?: number | null;
  alignLineY?: number | null;
  targetName?: string;
}

export interface EntitySnapResolution {
  x: number;
  y: number;
  snapGuide: SnapGuideState;
  boundarySnap: BoundarySegmentSnapResult | null;
}

export const EMPTY_SNAP_GUIDE: SnapGuideState = {
  x: null,
  y: null,
  alignLineX: null,
  alignLineY: null
};

export const MAGNETIC_SNAP_THRESHOLD_M = 0.35;
export const BOUNDARY_SNAP_THRESHOLD_M = 0.75;

/**
 * Quantizes a single metre coordinate to 0.5m grid increments when snapToGrid is active,
 * or 0.1m fine precision otherwise.
 */
export function quantizeCoordinate(value: number, snapToGrid: boolean): number {
  if (!Number.isFinite(value)) return 0;
  return snapToGrid ? Math.round(value * 2) / 2 : Math.round(value * 10) / 10;
}

/**
 * Quantizes a 2D point in world metres according to the grid snapping mode.
 */
export function quantizePoint(point: Point2D, snapToGrid: boolean): Point2D {
  return {
    x: quantizeCoordinate(point.x, snapToGrid),
    y: quantizeCoordinate(point.y, snapToGrid)
  };
}

/**
 * Finds the nearest cadastral boundary segment to any corner or center of an entity footprint.
 */
export function findClosestBoundarySnapForEntity(
  x: number,
  y: number,
  width: number,
  length: number,
  boundaryPolygon?: Point2D[],
  thresholdM: number = BOUNDARY_SNAP_THRESHOLD_M
): BoundarySegmentSnapResult | null {
  if (!boundaryPolygon || boundaryPolygon.length < 3) {
    return null;
  }

  const testPoints: Point2D[] = [
    { x, y },
    { x: x + width, y },
    { x: x + width, y: y + length },
    { x, y: y + length },
    { x: x + width / 2, y: y + length / 2 }
  ];

  let bestSnap: BoundarySegmentSnapResult | null = null;
  let minDistance = Infinity;

  for (const pt of testPoints) {
    const snap = findNearestBoundarySegment(pt, boundaryPolygon, thresholdM);
    if (snap && snap.distanceM < minDistance) {
      minDistance = snap.distanceM;
      bestSnap = snap;
    }
  }

  return bestSnap;
}

/**
 * Resolves grid quantization, RBush magnetic alignment guidelines, and cadastral boundary
 * edge snapping for an entity moving to (rawX, rawY).
 */
export function resolveEntitySnap(params: {
  entity: GardenEntity;
  rawX: number;
  rawY: number;
  snapToGrid: boolean;
  spatialIndex: GardenSpatialIndex;
  boundaryPolygon?: Point2D[];
  magneticThresholdM?: number;
  boundaryThresholdM?: number;
}): EntitySnapResolution {
  const {
    entity,
    rawX,
    rawY,
    snapToGrid,
    spatialIndex,
    boundaryPolygon,
    magneticThresholdM = MAGNETIC_SNAP_THRESHOLD_M,
    boundaryThresholdM = BOUNDARY_SNAP_THRESHOLD_M
  } = params;

  let targetX = quantizeCoordinate(rawX, snapToGrid);
  let targetY = quantizeCoordinate(rawY, snapToGrid);

  const snapCandidates = spatialIndex.findSnapCandidates(
    targetX,
    targetY,
    entity.width,
    entity.length,
    magneticThresholdM,
    entity.id
  );

  let guideX: number | null = null;
  let guideY: number | null = null;
  let alignLineX: number | null = null;
  let alignLineY: number | null = null;

  if (snapCandidates.snapX !== null) {
    targetX = snapCandidates.snapX;
    guideX = targetX;
    alignLineX = snapCandidates.alignLineX ?? targetX;
  }

  if (snapCandidates.snapY !== null) {
    targetY = snapCandidates.snapY;
    guideY = targetY;
    alignLineY = snapCandidates.alignLineY ?? targetY;
  }

  const boundarySnap = snapToGrid
    ? findClosestBoundarySnapForEntity(
        targetX,
        targetY,
        entity.width,
        entity.length,
        boundaryPolygon,
        boundaryThresholdM
      )
    : null;

  return {
    x: targetX,
    y: targetY,
    snapGuide: {
      x: guideX,
      y: guideY,
      alignLineX,
      alignLineY,
      targetName: snapCandidates.targetEntity?.name
    },
    boundarySnap
  };
}
