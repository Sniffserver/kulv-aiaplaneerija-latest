import RBush from 'rbush';
import { GardenEntity, Point2D } from '../types';
import { isPointInsidePolygon, projectPointOntoSegment } from './cadastralSnapping';

export interface SpatialEntityItem {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  id: string;
  category: string;
  layerId?: string;
  entity: GardenEntity;
}

/**
 * Applies the canonical single-pass geometry transform from docs/GEOMETRY_CONTRACT.md:
 * 1. Translate item-local vertex by (entity.x, entity.y)
 * 2. Rotate around item center (entity.x + entity.width / 2, entity.y + entity.length / 2)
 */
export function transformLocalPointsToWorld(
  points: Point2D[],
  entity: Pick<GardenEntity, 'x' | 'y' | 'width' | 'length' | 'rotation'>
): Point2D[] {
  const cx = entity.x + entity.width / 2;
  const cy = entity.y + entity.length / 2;
  const rad = ((entity.rotation || 0) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  return points.map((pt) => {
    const wx = entity.x + pt.x;
    const wy = entity.y + pt.y;
    if (rad === 0) {
      return { x: wx, y: wy };
    }
    const dx = wx - cx;
    const dy = wy - cy;
    return {
      x: cx + dx * cos - dy * sin,
      y: cy + dx * sin + dy * cos
    };
  });
}

/**
 * Returns world-space vertices for any polygon, polyline, or rectangle entity.
 */
export function getEntityWorldVertices(entity: GardenEntity): Point2D[] {
  if (entity.shapeType === 'polygon' && entity.customPolygon && entity.customPolygon.length >= 3) {
    return transformLocalPointsToWorld(entity.customPolygon, entity);
  }
  if (entity.shapeType === 'polyline' && entity.pathPoints && entity.pathPoints.length >= 2) {
    return transformLocalPointsToWorld(entity.pathPoints, entity);
  }
  return transformLocalPointsToWorld(
    [
      { x: 0, y: 0 },
      { x: entity.width, y: 0 },
      { x: entity.width, y: entity.length },
      { x: 0, y: entity.length }
    ],
    entity
  );
}

/**
 * Computes axis-aligned bounding box (AABB) in world metres for any GardenEntity,
 * properly taking into account rotation, custom polygons, and polylines.
 */
export function computeEntityAABB(entity: GardenEntity): { minX: number; minY: number; maxX: number; maxY: number } {
  const cx = entity.x + entity.width / 2;
  const cy = entity.y + entity.length / 2;

  if (entity.shapeType === 'circle') {
    const radius = Math.max(entity.width, entity.length) / 2;
    return {
      minX: cx - radius,
      minY: cy - radius,
      maxX: cx + radius,
      maxY: cy + radius
    };
  }

  const worldVerts = getEntityWorldVertices(entity);
  const padding = entity.shapeType === 'polyline' ? Math.max(0.1, (entity.pathWidthM ?? 0.6) / 2) : 0;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const pt of worldVerts) {
    if (pt.x - padding < minX) minX = pt.x - padding;
    if (pt.x + padding > maxX) maxX = pt.x + padding;
    if (pt.y - padding < minY) minY = pt.y - padding;
    if (pt.y + padding > maxY) maxY = pt.y + padding;
  }

  return { minX, minY, maxX, maxY };
}

/**
 * Clamps a candidate entity anchor (targetX, targetY) so its rotated world AABB stays
 * within [0, yardWidth] x [0, yardLength]. Safely handles entities larger than the yard.
 */
export function clampEntityPositionToYard(
  entity: GardenEntity,
  targetX: number,
  targetY: number,
  yardWidth: number,
  yardLength: number
): { x: number; y: number } {
  const probe: GardenEntity = { ...entity, x: 0, y: 0 };
  const relAabb = computeEntityAABB(probe);
  const aabbWidth = relAabb.maxX - relAabb.minX;
  const aabbLength = relAabb.maxY - relAabb.minY;

  let clampedX: number;
  if (aabbWidth >= yardWidth) {
    clampedX = -relAabb.minX;
  } else {
    const minAnchorX = -relAabb.minX;
    const maxAnchorX = yardWidth - relAabb.maxX;
    clampedX = Math.max(minAnchorX, Math.min(targetX, maxAnchorX));
  }

  let clampedY: number;
  if (aabbLength >= yardLength) {
    clampedY = -relAabb.minY;
  } else {
    const minAnchorY = -relAabb.minY;
    const maxAnchorY = yardLength - relAabb.maxY;
    clampedY = Math.max(minAnchorY, Math.min(targetY, maxAnchorY));
  }

  return {
    x: Number.isFinite(clampedX) ? clampedX : 0,
    y: Number.isFinite(clampedY) ? clampedY : 0
  };
}

/**
 * High-performance R-Tree spatial index for garden entities using RBush.
 * Enables O(log N) hit testing, hover detection, viewport culling, and edge snapping.
 */
export class GardenSpatialIndex {
  private tree: RBush<SpatialEntityItem>;
  private entityMap: Map<string, GardenEntity>;

  constructor() {
    this.tree = new RBush<SpatialEntityItem>();
    this.entityMap = new Map();
  }

  /**
   * Rebuilds the R-Tree from active entities (skipping soft-deleted or hidden ones).
   * RBush bulk-loading uses O(N log N) packing which is order of magnitude faster than single inserts.
   */
  public rebuild(entities: GardenEntity[]): void {
    this.tree.clear();
    this.entityMap.clear();

    const items: SpatialEntityItem[] = [];

    for (const entity of entities) {
      // Skip soft-deleted or invisible entities
      if (entity.deletedAt || entity.visible === false) {
        continue;
      }

      this.entityMap.set(entity.id, entity);
      const aabb = computeEntityAABB(entity);
      items.push({
        minX: aabb.minX,
        minY: aabb.minY,
        maxX: aabb.maxX,
        maxY: aabb.maxY,
        id: entity.id,
        category: entity.category,
        layerId: entity.layerId,
        entity
      });
    }

    if (items.length > 0) {
      this.tree.load(items);
    }
  }

  /**
   * Finds candidate entities under or near a specific world coordinate (x, y in metres).
   */
  public searchPoint(x: number, y: number, toleranceM: number = 0.3): GardenEntity[] {
    const candidates = this.tree.search({
      minX: x - toleranceM,
      minY: y - toleranceM,
      maxX: x + toleranceM,
      maxY: y + toleranceM
    });

    const hits: GardenEntity[] = [];

    for (const item of candidates) {
      if (this.isPointInsideEntity(x, y, item.entity, toleranceM)) {
        hits.push(item.entity);
      }
    }

    // Sort by zIndex descending (top-most first)
    return hits.sort((a, b) => (b.zIndex || 0) - (a.zIndex || 0));
  }

  /**
   * Viewport culling: returns entities that intersect the visible viewport box.
   */
  public searchViewport(minX: number, minY: number, maxX: number, maxY: number): GardenEntity[] {
    const results = this.tree.search({ minX, minY, maxX, maxY });
    return results.map((r) => r.entity).sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0));
  }

  /**
   * Snapping assistance: finds nearest horizontal and vertical alignment lines (edges / centers)
   * of other entities within snapThresholdM.
   */
  public findSnapCandidates(
    x: number,
    y: number,
    width: number,
    length: number,
    snapThresholdM: number = 0.3,
    excludeId?: string
  ): {
    snapX: number | null;
    snapY: number | null;
    alignLineX: number | null;
    alignLineY: number | null;
    targetEntity: GardenEntity | null;
    alignmentTypeX?: 'left' | 'center' | 'right';
    alignmentTypeY?: 'top' | 'center' | 'bottom';
  } {
    const searchMargin = 5.0; // 5 metres proximity radius
    const searchArea = {
      minX: x - searchMargin,
      minY: y - searchMargin,
      maxX: x + width + searchMargin,
      maxY: y + length + searchMargin
    };

    const nearby = this.tree.search(searchArea).filter((item) => item.id !== excludeId);

    let snapX: number | null = null;
    let snapY: number | null = null;
    let alignLineX: number | null = null;
    let alignLineY: number | null = null;
    let closestDistX = snapThresholdM;
    let closestDistY = snapThresholdM;
    let matchedEntity: GardenEntity | null = null;
    let alignmentTypeX: 'left' | 'center' | 'right' | undefined;
    let alignmentTypeY: 'top' | 'center' | 'bottom' | undefined;

    const myEdgesX: { val: number; type: 'left' | 'center' | 'right' }[] = [
      { val: x, type: 'left' },
      { val: x + width / 2, type: 'center' },
      { val: x + width, type: 'right' }
    ];
    const myEdgesY: { val: number; type: 'top' | 'center' | 'bottom' }[] = [
      { val: y, type: 'top' },
      { val: y + length / 2, type: 'center' },
      { val: y + length, type: 'bottom' }
    ];

    for (const item of nearby) {
      const e = item.entity;
      const aabb = computeEntityAABB(e);
      const targetEdgesX = [aabb.minX, (aabb.minX + aabb.maxX) / 2, aabb.maxX];
      const targetEdgesY = [aabb.minY, (aabb.minY + aabb.maxY) / 2, aabb.maxY];

      for (const myEdge of myEdgesX) {
        for (const targetX of targetEdgesX) {
          const diff = Math.abs(myEdge.val - targetX);
          if (diff <= closestDistX) {
            closestDistX = diff;
            snapX = targetX - (myEdge.val - x);
            alignLineX = targetX;
            alignmentTypeX = myEdge.type;
            matchedEntity = e;
          }
        }
      }

      for (const myEdge of myEdgesY) {
        for (const targetY of targetEdgesY) {
          const diff = Math.abs(myEdge.val - targetY);
          if (diff <= closestDistY) {
            closestDistY = diff;
            snapY = targetY - (myEdge.val - y);
            alignLineY = targetY;
            alignmentTypeY = myEdge.type;
            matchedEntity = e;
          }
        }
      }
    }

    return {
      snapX,
      snapY,
      alignLineX,
      alignLineY,
      targetEntity: matchedEntity,
      alignmentTypeX,
      alignmentTypeY
    };
  }

  /**
   * Test whether point (px, py) is inside entity geometry (circle, polygon, polyline, or rotated rectangle).
   */
  private isPointInsideEntity(px: number, py: number, entity: GardenEntity, toleranceM: number): boolean {
    const cx = entity.x + entity.width / 2;
    const cy = entity.y + entity.length / 2;

    if (entity.shapeType === 'circle') {
      const radius = Math.max(entity.width, entity.length) / 2 + toleranceM;
      const distSq = Math.pow(px - cx, 2) + Math.pow(py - cy, 2);
      return distSq <= Math.pow(radius, 2);
    }

    if (entity.shapeType === 'polygon' && entity.customPolygon && entity.customPolygon.length >= 3) {
      const worldPoly = getEntityWorldVertices(entity);
      const pt = { x: px, y: py };
      if (isPointInsidePolygon(pt, worldPoly)) {
        return true;
      }
      if (toleranceM > 0) {
        for (let i = 0; i < worldPoly.length; i++) {
          const start = worldPoly[i];
          const end = worldPoly[(i + 1) % worldPoly.length];
          if (projectPointOntoSegment(pt, start, end).distance <= toleranceM) {
            return true;
          }
        }
      }
      return false;
    }

    if (entity.shapeType === 'polyline' && entity.pathPoints && entity.pathPoints.length >= 2) {
      const worldPts = getEntityWorldVertices(entity);
      const pt = { x: px, y: py };
      const hitRadius = Math.max(0.1, (entity.pathWidthM ?? 0.6) / 2) + toleranceM;
      for (let i = 0; i < worldPts.length - 1; i++) {
        if (projectPointOntoSegment(pt, worldPts[i], worldPts[i + 1]).distance <= hitRadius) {
          return true;
        }
      }
      return false;
    }

    // Un-rotate point into local entity coordinates
    const rad = -((entity.rotation || 0) * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);

    const dx = px - cx;
    const dy = py - cy;

    const localX = dx * cos - dy * sin;
    const localY = dx * sin + dy * cos;

    const halfW = entity.width / 2 + toleranceM;
    const halfL = entity.length / 2 + toleranceM;

    return Math.abs(localX) <= halfW && Math.abs(localY) <= halfL;
  }
}
