import { AccessSide, BedGeometry, GardenBed, Point2D } from '../types';
import {
  buildRoundedPolygonSvgPath,
  computeGeometryMetrics,
  getOuterPolygonPoints,
  isPointInsideBedGeometry,
  resolveBedGeometry
} from './bedGeometryEngine';
import { resolveComposableBed } from './bedConstructionEngine';
import { computePolygonArea } from '../lib/validation/yardPlanSchema';

export interface PlantingHoleInfo {
  id: string;
  path: string;
  centerXCm: number;
  centerYCm: number;
  areaM2: number;
}

export interface PlantingGuideLine {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface BedPlantingGuides {
  hasNonRectangularShape: boolean;
  hasHoles: boolean;
  isKeyholeLike: boolean;
  outerPath: string;
  usableSoilPath: string;
  holes: PlantingHoleInfo[];
  furrowLines: PlantingGuideLine[];
  furrowSpacingCm: number | null;
  terraceLines: PlantingGuideLine[];
  terraceFlowSide: AccessSide | null;
  moundCrownPath: string | null;
  perennialRootRadiusCm: number | null;
  accessSides: AccessSide[];
  lengthCm: number;
  widthCm: number;
}

export interface PlacementEvaluation {
  inside: boolean;
  reason: 'usable' | 'hole' | 'outside';
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function pointInRing(pt: Point2D, ring: Point2D[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i].x;
    const yi = ring[i].y;
    const xj = ring[j].x;
    const yj = ring[j].y;

    const intersect = yi > pt.y !== yj > pt.y && pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Resolves the Bed Designer horizontal planting canvas dimensions (in cm):
 * X axis = bed length (lengthCm), Y axis = bed width (widthCm).
 */
export function getPlantingCanvasDimsCm(bed: Pick<GardenBed, 'length' | 'width'>): {
  lengthCm: number;
  widthCm: number;
} {
  const lengthM = Math.max(0.5, Number.isFinite(bed.length) ? bed.length : 1);
  const widthM = Math.max(0.5, Number.isFinite(bed.width) ? bed.width : 1);
  return {
    lengthCm: Math.max(50, Math.round(lengthM * 100)),
    widthCm: Math.max(50, Math.round(widthM * 100))
  };
}

/**
 * Maps a Bed Designer planting coordinate (xCm along length, yCm along width)
 * into canonical BedGeometry local metres (x along boundingWidthM, y along boundingLengthM).
 */
export function bedCmToGeometryLocalM(
  xCm: number,
  yCm: number,
  geometry: BedGeometry,
  lengthCm: number,
  widthCm: number
): Point2D {
  const metrics = computeGeometryMetrics(geometry);
  const normAlongLength = lengthCm > 0 ? xCm / lengthCm : 0;
  const normAlongWidth = widthCm > 0 ? yCm / widthCm : 0;
  return {
    x: normAlongWidth * metrics.boundingWidthM,
    y: normAlongLength * metrics.boundingLengthM
  };
}

/**
 * Maps a canonical BedGeometry local-metre vertex into Bed Designer horizontal planting space (cm).
 */
export function geometryLocalMToBedCm(
  pt: Point2D,
  boundingWidthM: number,
  boundingLengthM: number,
  lengthCm: number,
  widthCm: number
): Point2D {
  const sx = boundingLengthM > 0 ? lengthCm / boundingLengthM : 100;
  const sy = boundingWidthM > 0 ? widthCm / boundingWidthM : 100;
  return {
    x: round1(pt.y * sx),
    y: round1(pt.x * sy)
  };
}

/**
 * Evaluates whether a Bed Designer planting point (xCm, yCm) lies inside usable soil,
 * inside an inner cutout (hole), or outside the outer boundary.
 */
export function evaluateBedCmPlacement(
  bed: Pick<GardenBed, 'width' | 'length' | 'geometry'>,
  xCm: number,
  yCm: number
): PlacementEvaluation {
  const { lengthCm, widthCm } = getPlantingCanvasDimsCm(bed);
  if (xCm < 0 || xCm > lengthCm || yCm < 0 || yCm > widthCm) {
    return { inside: false, reason: 'outside' };
  }

  const geometry = resolveBedGeometry(bed);
  // Fast path for plain rectangular beds without holes
  if (geometry.type === 'rectangle' && (!geometry.holes || geometry.holes.length === 0)) {
    return { inside: true, reason: 'usable' };
  }

  const localM = bedCmToGeometryLocalM(xCm, yCm, geometry, lengthCm, widthCm);

  if (geometry.holes && geometry.holes.length > 0) {
    for (const hole of geometry.holes) {
      if (hole.length >= 3 && pointInRing(localM, hole)) {
        return { inside: false, reason: 'hole' };
      }
    }
  }

  if (isPointInsideBedGeometry(geometry, localM)) {
    return { inside: true, reason: 'usable' };
  }

  return { inside: false, reason: 'outside' };
}

export function isBedCmInsideUsableSoil(
  bed: Pick<GardenBed, 'width' | 'length' | 'geometry'>,
  xCm: number,
  yCm: number
): boolean {
  return evaluateBedCmPlacement(bed, xCm, yCm).inside;
}

/**
 * Smoothly clamps a dragged plant coordinate toward the nearest valid inside-soil point
 * along the segment from (fallbackXCm, fallbackYCm) to (targetXCm, targetYCm).
 */
export function clampBedCmToUsableSoil(
  bed: Pick<GardenBed, 'width' | 'length' | 'geometry'>,
  targetXCm: number,
  targetYCm: number,
  fallbackXCm: number,
  fallbackYCm: number
): { xCm: number; yCm: number; clamped: boolean; reason: PlacementEvaluation['reason'] } {
  const { lengthCm, widthCm } = getPlantingCanvasDimsCm(bed);
  const boundedTargetX = Math.round(Math.max(4, Math.min(lengthCm - 4, targetXCm)));
  const boundedTargetY = Math.round(Math.max(4, Math.min(widthCm - 4, targetYCm)));

  const direct = evaluateBedCmPlacement(bed, boundedTargetX, boundedTargetY);
  if (direct.inside) {
    return { xCm: boundedTargetX, yCm: boundedTargetY, clamped: false, reason: 'usable' };
  }

  // Binary search along fallback -> target to glide cleanly along curved/polygon/cutout borders
  const fallbackCheck = evaluateBedCmPlacement(bed, fallbackXCm, fallbackYCm);
  if (!fallbackCheck.inside) {
    return { xCm: Math.round(fallbackXCm), yCm: Math.round(fallbackYCm), clamped: true, reason: direct.reason };
  }

  let lo = 0;
  let hi = 1;
  let bestX = Math.round(fallbackXCm);
  let bestY = Math.round(fallbackYCm);

  for (let i = 0; i < 8; i++) {
    const mid = (lo + hi) / 2;
    const candX = Math.round(fallbackXCm + (boundedTargetX - fallbackXCm) * mid);
    const candY = Math.round(fallbackYCm + (boundedTargetY - fallbackYCm) * mid);
    if (isBedCmInsideUsableSoil(bed, candX, candY)) {
      bestX = candX;
      bestY = candY;
      lo = mid;
    } else {
      hi = mid;
    }
  }

  return { xCm: bestX, yCm: bestY, clamped: true, reason: direct.reason };
}

/**
 * Builds complete SVG paths and structure-specific planting guides in horizontal Bed Designer cm coordinates.
 */
export function computeBedPlantingGuides(bed: GardenBed): BedPlantingGuides {
  const resolved = resolveComposableBed(bed);
  const { lengthCm, widthCm } = getPlantingCanvasDimsCm(bed);
  const { geometry, metrics } = resolved;

  const mapRing = (ring: Point2D[]): Point2D[] =>
    ring.map((p) => geometryLocalMToBedCm(p, metrics.boundingWidthM, metrics.boundingLengthM, lengthCm, widthCm));

  const holes: PlantingHoleInfo[] = (geometry.holes || [])
    .filter((h) => h.length >= 3)
    .map((hole, idx) => {
      const mapped = mapRing(hole);
      const path = buildRoundedPolygonSvgPath(mapped, 5, 1);
      const cx = round1(mapped.reduce((s, p) => s + p.x, 0) / mapped.length);
      const cy = round1(mapped.reduce((s, p) => s + p.y, 0) / mapped.length);
      const areaM2 = Math.round(computePolygonArea(hole) * 100) / 100;
      return {
        id: `hole_${idx}`,
        path,
        centerXCm: cx,
        centerYCm: cy,
        areaM2
      };
    });

  let outerPath = '';
  if (geometry.type === 'circle') {
    const rx = round1(lengthCm / 2);
    const ry = round1(widthCm / 2);
    outerPath = `M ${round1(rx * 2)} ${ry} A ${rx} ${ry} 0 1 0 0 ${ry} A ${rx} ${ry} 0 1 0 ${round1(rx * 2)} ${ry} Z`;
  } else {
    const outerPtsCm = mapRing(getOuterPolygonPoints(geometry));
    const cornerRadiusCm = geometry.cornerRadiusCm || 0;
    outerPath = buildRoundedPolygonSvgPath(outerPtsCm, cornerRadiusCm, 1);
  }

  const usableSoilPath =
    holes.length > 0 ? `${outerPath} ${holes.map((h) => h.path).join(' ')}` : outerPath;

  const hasNonRectangularShape =
    geometry.type !== 'rectangle' ||
    (geometry.cornerRadiusCm || 0) > 0 ||
    holes.length > 0;

  // Ground bed furrow guides
  const furrowLines: PlantingGuideLine[] = [];
  let furrowSpacingCm: number | null = null;
  if (resolved.structure === 'ground' && resolved.features.ground) {
    const g = resolved.features.ground;
    furrowSpacingCm = g.rowSpacingCm;
    const count = Math.max(2, Math.min(16, g.furrowCount));
    if (g.furrowOrientation === 'crosswise') {
      // Furrows run across bed width (vertical lines in horizontal canvas)
      const step = lengthCm / (count + 1);
      for (let i = 1; i <= count; i++) {
        const x = round1(step * i);
        furrowLines.push({ id: `furrow_${i}`, x1: x, y1: 4, x2: x, y2: widthCm - 4 });
      }
    } else {
      // Furrows run lengthwise along the bed (horizontal lines in horizontal canvas)
      const step = widthCm / (count + 1);
      for (let i = 1; i <= count; i++) {
        const y = round1(step * i);
        furrowLines.push({ id: `furrow_${i}`, x1: 4, y1: y, x2: lengthCm - 4, y2: y });
      }
    }
  }

  // Terraced contour step guides
  const terraceLines: PlantingGuideLine[] = [];
  let terraceFlowSide: AccessSide | null = null;
  if (resolved.structure === 'terraced' && resolved.features.terraced) {
    const t = resolved.features.terraced;
    terraceFlowSide = t.waterFlowDirection;
    const tiers = Math.max(2, Math.min(8, t.terraceCount));
    const isHorizontalSteps = t.waterFlowDirection === 'south' || t.waterFlowDirection === 'north';
    if (isHorizontalSteps) {
      for (let i = 1; i < tiers; i++) {
        const y = round1((widthCm / tiers) * i);
        terraceLines.push({ id: `terrace_${i}`, x1: 3, y1: y, x2: lengthCm - 3, y2: y });
      }
    } else {
      for (let i = 1; i < tiers; i++) {
        const x = round1((lengthCm / tiers) * i);
        terraceLines.push({ id: `terrace_${i}`, x1: x, y1: 3, x2: x, y2: widthCm - 3 });
      }
    }
  }

  // Mound crown plateau contour (inset ~18% from outer perimeter)
  let moundCrownPath: string | null = null;
  if (resolved.structure === 'mound') {
    const inset = 0.18;
    if (geometry.type === 'circle') {
      const rx = round1((lengthCm / 2) * (1 - inset));
      const ry = round1((widthCm / 2) * (1 - inset));
      const cx = round1(lengthCm / 2);
      const cy = round1(widthCm / 2);
      moundCrownPath = `M ${round1(cx + rx)} ${cy} A ${rx} ${ry} 0 1 0 ${round1(cx - rx)} ${cy} A ${rx} ${ry} 0 1 0 ${round1(cx + rx)} ${cy} Z`;
    } else {
      const outerPtsCm = mapRing(getOuterPolygonPoints(geometry));
      const cx = outerPtsCm.reduce((s, p) => s + p.x, 0) / outerPtsCm.length;
      const cy = outerPtsCm.reduce((s, p) => s + p.y, 0) / outerPtsCm.length;
      const insetPts = outerPtsCm.map((p) => ({
        x: round1(cx + (p.x - cx) * (1 - inset)),
        y: round1(cy + (p.y - cy) * (1 - inset))
      }));
      moundCrownPath = buildRoundedPolygonSvgPath(insetPts, Math.max(8, (geometry.cornerRadiusCm || 0) * 0.7), 1);
    }
  }

  const perennialRootRadiusCm =
    resolved.structure === 'perennial' && resolved.features.perennial
      ? resolved.features.perennial.rootZoneRadiusCm
      : null;

  return {
    hasNonRectangularShape,
    hasHoles: holes.length > 0,
    isKeyholeLike: holes.length > 0 && geometry.type === 'polygon',
    outerPath,
    usableSoilPath,
    holes,
    furrowLines,
    furrowSpacingCm,
    terraceLines,
    terraceFlowSide,
    moundCrownPath,
    perennialRootRadiusCm,
    accessSides: resolved.features.accessSides || ['north', 'east', 'south', 'west'],
    lengthCm,
    widthCm
  };
}
