import { BedGeometry, GardenBed, Point2D } from '../types';
import { computePolygonArea, isSimplePolygon } from '../lib/validation/yardPlanSchema';

export interface GeometryEdgeInfo {
  index: number;
  start: Point2D;
  end: Point2D;
  midpoint: Point2D;
  lengthM: number;
  angleDeg: number;
}

export interface GeometryMetrics {
  grossAreaM2: number;
  holesAreaM2: number;
  netAreaM2: number;
  outerPerimeterM: number;
  innerPerimeterM: number;
  totalPerimeterM: number;
  boundingWidthM: number;
  boundingLengthM: number;
  edges: GeometryEdgeInfo[];
  isValidSimplePolygon: boolean;
}

export type BedShapePresetId =
  | 'rectangle'
  | 'square'
  | 'circle'
  | 'l-shape'
  | 'u-shape'
  | 'keyhole';

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

function round3(val: number): number {
  return Math.round(val * 1000) / 1000;
}

/**
 * Resolves a GardenBed's canonical BedGeometry, falling back cleanly
 * to its legacy rectangular dimensions if no explicit geometry is set.
 */
export function resolveBedGeometry(
  bed: Pick<GardenBed, 'width' | 'length' | 'geometry'>
): BedGeometry {
  if (bed.geometry) {
    if (
      (bed.geometry.type === 'polygon' || bed.geometry.type === 'freeform') &&
      bed.geometry.points.length >= 3
    ) {
      return bed.geometry;
    }
    if (bed.geometry.type === 'circle' && bed.geometry.radius > 0) {
      return bed.geometry;
    }
    if (bed.geometry.type === 'rectangle' && bed.geometry.width > 0 && bed.geometry.length > 0) {
      return bed.geometry;
    }
  }
  return {
    type: 'rectangle',
    width: Math.max(0.3, bed.width || 1.2),
    length: Math.max(0.3, bed.length || 2.4),
    cornerRadiusCm: 0
  };
}

/**
 * Converts any BedGeometry into local outer boundary vertices in metres
 * (origin at top-left (0, 0), X = width axis, Y = length axis).
 */
export function getOuterPolygonPoints(geometry: BedGeometry, circleSegments = 24): Point2D[] {
  if (geometry.type === 'rectangle') {
    const w = Math.max(0.2, geometry.width);
    const l = Math.max(0.2, geometry.length);
    return [
      { x: 0, y: 0 },
      { x: w, y: 0 },
      { x: w, y: l },
      { x: 0, y: l }
    ];
  }

  if (geometry.type === 'circle') {
    const r = Math.max(0.2, geometry.radius);
    const pts: Point2D[] = [];
    for (let i = 0; i < circleSegments; i++) {
      const theta = (i / circleSegments) * Math.PI * 2;
      pts.push({
        x: round3(r + Math.cos(theta) * r),
        y: round3(r + Math.sin(theta) * r)
      });
    }
    return pts;
  }

  return geometry.points.map((p) => ({ x: p.x, y: p.y }));
}

export function computePolylinePerimeter(points: Point2D[], closed = true): number {
  if (points.length < 2) return 0;
  let total = 0;
  const count = closed ? points.length : points.length - 1;
  for (let i = 0; i < count; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    total += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return total;
}

/**
 * Computes exact net area (outer minus inner holes), perimeter,
 * bounding box, and per-edge measurements for any BedGeometry.
 */
export function computeGeometryMetrics(geometry: BedGeometry): GeometryMetrics {
  const holes = geometry.holes || [];
  let holesArea = 0;
  let innerPerimeter = 0;
  for (const hole of holes) {
    if (hole.length >= 3) {
      holesArea += computePolygonArea(hole);
      innerPerimeter += computePolylinePerimeter(hole, true);
    }
  }

  if (geometry.type === 'circle') {
    const r = Math.max(0.2, geometry.radius);
    const grossArea = Math.PI * r * r;
    const outerPerimeter = 2 * Math.PI * r;
    const netArea = Math.max(0.05, grossArea - holesArea);
    return {
      grossAreaM2: round2(grossArea),
      holesAreaM2: round2(holesArea),
      netAreaM2: round2(netArea),
      outerPerimeterM: round2(outerPerimeter),
      innerPerimeterM: round2(innerPerimeter),
      totalPerimeterM: round2(outerPerimeter + innerPerimeter),
      boundingWidthM: round2(r * 2),
      boundingLengthM: round2(r * 2),
      edges: [],
      isValidSimplePolygon: true
    };
  }

  const pts = getOuterPolygonPoints(geometry);
  const grossArea = computePolygonArea(pts);
  const outerPerimeter = computePolylinePerimeter(pts, true);
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  const edges: GeometryEdgeInfo[] = pts.map((start, index) => {
    const end = pts[(index + 1) % pts.length];
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const lengthM = round2(Math.hypot(dx, dy));
    const angleDeg = round2(((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360);
    return {
      index,
      start,
      end,
      midpoint: { x: round3((start.x + end.x) / 2), y: round3((start.y + end.y) / 2) },
      lengthM,
      angleDeg
    };
  });

  const valid = pts.length >= 3 && isSimplePolygon(pts);
  const netArea = Math.max(0.05, grossArea - holesArea);

  return {
    grossAreaM2: round2(grossArea),
    holesAreaM2: round2(holesArea),
    netAreaM2: round2(netArea),
    outerPerimeterM: round2(outerPerimeter),
    innerPerimeterM: round2(innerPerimeter),
    totalPerimeterM: round2(outerPerimeter + innerPerimeter),
    boundingWidthM: round2(Math.max(0.2, maxX - minX)),
    boundingLengthM: round2(Math.max(0.2, maxY - minY)),
    edges,
    isValidSimplePolygon: valid
  };
}

/**
 * Generates an SVG path string for a polygon with optional smooth corner rounding
 * and optional inner cutouts (rendered with fill-rule="evenodd").
 */
export function buildRoundedPolygonSvgPath(
  points: Point2D[],
  cornerRadiusM: number,
  scale: number,
  holes?: Point2D[][]
): string {
  const ringToPath = (ring: Point2D[], radiusM: number): string => {
    const n = ring.length;
    if (n < 3) return '';
    const rM = Math.max(0, radiusM);

    if (rM <= 0.001) {
      return (
        ring
          .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${round2(p.x * scale)} ${round2(p.y * scale)}`)
          .join(' ') + ' Z'
      );
    }

    const segments: string[] = [];
    for (let i = 0; i < n; i++) {
      const prev = ring[(i - 1 + n) % n];
      const curr = ring[i];
      const next = ring[(i + 1) % n];

      const vPrevX = prev.x - curr.x;
      const vPrevY = prev.y - curr.y;
      const lenPrev = Math.hypot(vPrevX, vPrevY);

      const vNextX = next.x - curr.x;
      const vNextY = next.y - curr.y;
      const lenNext = Math.hypot(vNextX, vNextY);

      if (lenPrev < 1e-4 || lenNext < 1e-4) {
        segments.push(`${i === 0 ? 'M' : 'L'} ${round2(curr.x * scale)} ${round2(curr.y * scale)}`);
        continue;
      }

      const maxR = Math.min(rM, lenPrev * 0.45, lenNext * 0.45);
      const p1 = {
        x: curr.x + (vPrevX / lenPrev) * maxR,
        y: curr.y + (vPrevY / lenPrev) * maxR
      };
      const p2 = {
        x: curr.x + (vNextX / lenNext) * maxR,
        y: curr.y + (vNextY / lenNext) * maxR
      };

      if (i === 0) {
        segments.push(`M ${round2(p1.x * scale)} ${round2(p1.y * scale)}`);
      } else {
        segments.push(`L ${round2(p1.x * scale)} ${round2(p1.y * scale)}`);
      }
      segments.push(
        `Q ${round2(curr.x * scale)} ${round2(curr.y * scale)} ${round2(p2.x * scale)} ${round2(p2.y * scale)}`
      );
    }
    segments.push('Z');
    return segments.join(' ');
  };

  const parts: string[] = [ringToPath(points, cornerRadiusM)];
  if (holes && holes.length > 0) {
    for (const hole of holes) {
      if (hole.length >= 3) {
        parts.push(ringToPath(hole, Math.min(cornerRadiusM, 0.08)));
      }
    }
  }
  return parts.filter(Boolean).join(' ');
}

/**
 * Generates an SVG path for any BedGeometry (including circle + inner holes).
 */
export function buildBedGeometrySvgPath(geometry: BedGeometry, scale: number): string {
  if (geometry.type === 'circle') {
    const r = Math.max(0.2, geometry.radius);
    const rPx = round2(r * scale);
    const cx = rPx;
    const cy = rPx;
    const circlePath = `M ${cx + rPx} ${cy} A ${rPx} ${rPx} 0 1 0 ${cx - rPx} ${cy} A ${rPx} ${rPx} 0 1 0 ${cx + rPx} ${cy} Z`;
    if (geometry.holes && geometry.holes.length > 0) {
      const holePaths = geometry.holes
        .filter((h) => h.length >= 3)
        .map((h) => buildRoundedPolygonSvgPath(h, 0.06, scale))
        .join(' ');
      return `${circlePath} ${holePaths}`.trim();
    }
    return circlePath;
  }

  const pts = getOuterPolygonPoints(geometry);
  const cornerRadiusM = (geometry.cornerRadiusCm || 0) / 100;
  return buildRoundedPolygonSvgPath(pts, cornerRadiusM, scale, geometry.holes);
}

/**
 * Creates canonical preset shapes (Rectangle, Square, Circle, L-Shape, U-Shape, Keyhole with compost core cutout).
 */
export function createPresetBedGeometry(
  preset: BedShapePresetId,
  widthM = 1.2,
  lengthM = 2.4
): { geometry: BedGeometry; width: number; length: number } {
  const w = Math.max(0.6, round2(widthM));
  const l = Math.max(0.6, round2(lengthM));

  if (preset === 'rectangle') {
    return {
      geometry: { type: 'rectangle', width: w, length: l, cornerRadiusCm: 0 },
      width: w,
      length: l
    };
  }

  if (preset === 'square') {
    const side = round2(Math.max(0.8, Math.min(w, l)));
    return {
      geometry: { type: 'rectangle', width: side, length: side, cornerRadiusCm: 0 },
      width: side,
      length: side
    };
  }

  if (preset === 'circle') {
    const radius = round2(Math.max(0.5, Math.min(w, l) / 2));
    return {
      geometry: { type: 'circle', radius },
      width: round2(radius * 2),
      length: round2(radius * 2)
    };
  }

  if (preset === 'l-shape') {
    const lw = Math.max(1.8, w);
    const ll = Math.max(2.2, l);
    const arm = round2(Math.min(0.9, Math.min(lw, ll) * 0.45));
    const points: Point2D[] = [
      { x: 0, y: 0 },
      { x: lw, y: 0 },
      { x: lw, y: arm },
      { x: arm, y: arm },
      { x: arm, y: ll },
      { x: 0, y: ll }
    ];
    return {
      geometry: { type: 'polygon', points, cornerRadiusCm: 6 },
      width: lw,
      length: ll
    };
  }

  if (preset === 'u-shape') {
    const uw = Math.max(2.2, w);
    const ul = Math.max(2.4, l);
    const armW = round2(Math.min(0.75, uw * 0.3));
    const backDepth = round2(Math.min(0.8, ul * 0.32));
    const points: Point2D[] = [
      { x: 0, y: 0 },
      { x: uw, y: 0 },
      { x: uw, y: ul },
      { x: round2(uw - armW), y: ul },
      { x: round2(uw - armW), y: backDepth },
      { x: armW, y: backDepth },
      { x: armW, y: ul },
      { x: 0, y: ul }
    ];
    return {
      geometry: { type: 'polygon', points, cornerRadiusCm: 8 },
      width: uw,
      length: ul
    };
  }

  // Keyhole garden bed: circular/octagonal outer boundary with central compost basket hole & access notch
  const size = round2(Math.max(2.2, Math.max(w, l)));
  const half = size / 2;
  const notchHalf = round2(Math.min(0.32, size * 0.14));
  const coreHalf = round2(Math.min(0.3, size * 0.13));

  const outer: Point2D[] = [];
  const segs = 12;
  // Walk clockwise from right edge of the bottom access notch around to left edge of notch
  const startAngle = Math.atan2(half, notchHalf);
  const endAngle = Math.atan2(half, -notchHalf) + Math.PI * 2;
  for (let i = 0; i <= segs; i++) {
    const angle = startAngle + (i / segs) * (endAngle - startAngle);
    outer.push({
      x: round2(half + Math.cos(angle) * half),
      y: round2(half + Math.sin(angle) * half)
    });
  }
  // Cut inward to keyhole access path
  outer.push({ x: round2(half - notchHalf), y: round2(half + coreHalf + 0.12) });
  outer.push({ x: round2(half + notchHalf), y: round2(half + coreHalf + 0.12) });

  // Central compost core cutout (hole)
  const hole: Point2D[] = [
    { x: round2(half - coreHalf), y: round2(half - coreHalf) },
    { x: round2(half + coreHalf), y: round2(half - coreHalf) },
    { x: round2(half + coreHalf), y: round2(half + coreHalf) },
    { x: round2(half - coreHalf), y: round2(half + coreHalf) }
  ];

  return {
    geometry: {
      type: 'polygon',
      points: outer,
      cornerRadiusCm: 10,
      holes: [hole]
    },
    width: size,
    length: size
  };
}

/**
 * Normalizes a polygon's local coordinates so minX === 0 and minY === 0,
 * returning the bounding width/length and world offset delta.
 */
export function normalizePolygonGeometry(
  points: Point2D[],
  kind: 'polygon' | 'freeform' = 'polygon',
  cornerRadiusCm = 0,
  holes?: Point2D[][]
): {
  ok: boolean;
  error?: string;
  geometry?: BedGeometry;
  width: number;
  length: number;
  offsetDx: number;
  offsetDy: number;
} {
  if (points.length < 3) {
    return {
      ok: false,
      error: 'Peenar vajab vähemalt 3 tipupunkti.',
      width: 1.2,
      length: 2.4,
      offsetDx: 0,
      offsetDy: 0
    };
  }

  if (!isSimplePolygon(points)) {
    return {
      ok: false,
      error: 'Küljed ei tohi omavahel lõikuda.',
      width: 1.2,
      length: 2.4,
      offsetDx: 0,
      offsetDy: 0
    };
  }

  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  const width = Math.max(0.3, round2(maxX - minX));
  const length = Math.max(0.3, round2(maxY - minY));
  const normalizedPoints = points.map((p) => ({
    x: round3(p.x - minX),
    y: round3(p.y - minY)
  }));
  const normalizedHoles = holes
    ? holes
        .filter((h) => h.length >= 3)
        .map((h) => h.map((p) => ({ x: round3(p.x - minX), y: round3(p.y - minY) })))
    : undefined;

  return {
    ok: true,
    geometry: {
      type: kind,
      points: normalizedPoints,
      cornerRadiusCm,
      holes: normalizedHoles
    },
    width,
    length,
    offsetDx: round3(minX),
    offsetDy: round3(minY)
  };
}

/**
 * Ensures any BedGeometry (including rectangle/circle) is converted to editable polygon vertices.
 */
export function ensureEditablePolygon(geometry: BedGeometry): {
  points: Point2D[];
  kind: 'polygon' | 'freeform';
  cornerRadiusCm: number;
  holes?: Point2D[][];
} {
  if (geometry.type === 'polygon' || geometry.type === 'freeform') {
    return {
      points: geometry.points.map((p) => ({ ...p })),
      kind: geometry.type,
      cornerRadiusCm: geometry.cornerRadiusCm || 0,
      holes: geometry.holes
    };
  }
  if (geometry.type === 'circle') {
    return {
      points: getOuterPolygonPoints(geometry, 12),
      kind: 'freeform',
      cornerRadiusCm: 14,
      holes: geometry.holes
    };
  }
  return {
    points: getOuterPolygonPoints(geometry),
    kind: 'polygon',
    cornerRadiusCm: geometry.cornerRadiusCm || 0,
    holes: geometry.holes
  };
}

export function movePolygonVertex(
  geometry: BedGeometry,
  vertexIndex: number,
  newPoint: Point2D
) {
  const { points, kind, cornerRadiusCm, holes } = ensureEditablePolygon(geometry);
  if (vertexIndex < 0 || vertexIndex >= points.length) {
    return { ok: false, error: 'Vigane tipupunkti indeks.', width: 1.2, length: 2.4, offsetDx: 0, offsetDy: 0 };
  }
  const next = points.map((p, idx) => (idx === vertexIndex ? { x: round3(newPoint.x), y: round3(newPoint.y) } : p));
  return normalizePolygonGeometry(next, kind, cornerRadiusCm, holes);
}

export function movePolygonEdge(
  geometry: BedGeometry,
  edgeIndex: number,
  dx: number,
  dy: number
) {
  const { points, kind, cornerRadiusCm, holes } = ensureEditablePolygon(geometry);
  if (edgeIndex < 0 || edgeIndex >= points.length) {
    return { ok: false, error: 'Vigane külje indeks.', width: 1.2, length: 2.4, offsetDx: 0, offsetDy: 0 };
  }
  const nextIndex = (edgeIndex + 1) % points.length;
  const next = points.map((p, idx) =>
    idx === edgeIndex || idx === nextIndex ? { x: round3(p.x + dx), y: round3(p.y + dy) } : p
  );
  return normalizePolygonGeometry(next, kind, cornerRadiusCm, holes);
}

export function insertPolygonVertexAtEdge(
  geometry: BedGeometry,
  edgeIndex: number,
  point?: Point2D
) {
  const { points, kind, cornerRadiusCm, holes } = ensureEditablePolygon(geometry);
  if (edgeIndex < 0 || edgeIndex >= points.length) {
    return { ok: false, error: 'Vigane külje indeks.', width: 1.2, length: 2.4, offsetDx: 0, offsetDy: 0 };
  }
  const start = points[edgeIndex];
  const end = points[(edgeIndex + 1) % points.length];
  const insertPt = point || {
    x: round3((start.x + end.x) / 2),
    y: round3((start.y + end.y) / 2)
  };
  const next = [...points.slice(0, edgeIndex + 1), insertPt, ...points.slice(edgeIndex + 1)];
  return normalizePolygonGeometry(next, kind, cornerRadiusCm, holes);
}

export function removePolygonVertex(geometry: BedGeometry, vertexIndex: number) {
  const { points, kind, cornerRadiusCm, holes } = ensureEditablePolygon(geometry);
  if (points.length <= 3) {
    return {
      ok: false,
      error: 'Polügoonil peab olema vähemalt 3 tipupunkti.',
      width: 1.2,
      length: 2.4,
      offsetDx: 0,
      offsetDy: 0
    };
  }
  const next = points.filter((_, idx) => idx !== vertexIndex);
  return normalizePolygonGeometry(next, kind, cornerRadiusCm, holes);
}

/**
 * Sets an exact target length (in metres) for a specific edge by extending/retracting
 * its end vertex along the edge's direction vector.
 */
export function setPolygonEdgeLength(
  geometry: BedGeometry,
  edgeIndex: number,
  targetLengthM: number
) {
  const clampedLen = Math.max(0.2, Math.min(30, targetLengthM));
  const { points, kind, cornerRadiusCm, holes } = ensureEditablePolygon(geometry);
  if (edgeIndex < 0 || edgeIndex >= points.length) {
    return { ok: false, error: 'Vigane külje indeks.', width: 1.2, length: 2.4, offsetDx: 0, offsetDy: 0 };
  }
  const start = points[edgeIndex];
  const endIdx = (edgeIndex + 1) % points.length;
  const end = points[endIdx];
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const currLen = Math.hypot(dx, dy);
  if (currLen < 1e-4) {
    return { ok: false, error: 'Külje pikkus on liiga väike.', width: 1.2, length: 2.4, offsetDx: 0, offsetDy: 0 };
  }
  const scale = clampedLen / currLen;
  const newEnd: Point2D = {
    x: round3(start.x + dx * scale),
    y: round3(start.y + dy * scale)
  };

  // For simple axis-aligned rectangles, keep it rectangular by shifting the parallel edge too
  if (geometry.type === 'rectangle' && points.length === 4) {
    const isHorizontal = Math.abs(dy) < 0.01;
    if (isHorizontal) {
      return {
        ok: true,
        geometry: {
          ...geometry,
          width: round2(clampedLen)
        },
        width: round2(clampedLen),
        length: geometry.length,
        offsetDx: 0,
        offsetDy: 0
      };
    }
    return {
      ok: true,
      geometry: {
        ...geometry,
        length: round2(clampedLen)
      },
      width: geometry.width,
      length: round2(clampedLen),
      offsetDx: 0,
      offsetDy: 0
    };
  }

  const next = points.map((p, idx) => (idx === endIdx ? newEnd : p));
  return normalizePolygonGeometry(next, kind, cornerRadiusCm, holes);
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
 * Tests whether a local coordinate (in metres) lies inside the usable planting area
 * of a BedGeometry (inside outer boundary AND outside any inner holes).
 */
export function isPointInsideBedGeometry(geometry: BedGeometry, pt: Point2D): boolean {
  let insideOuter = false;
  if (geometry.type === 'circle') {
    const r = Math.max(0.2, geometry.radius);
    insideOuter = Math.hypot(pt.x - r, pt.y - r) <= r;
  } else if (geometry.type === 'rectangle') {
    insideOuter = pt.x >= 0 && pt.x <= geometry.width && pt.y >= 0 && pt.y <= geometry.length;
  } else {
    insideOuter = pointInRing(pt, geometry.points);
  }

  if (!insideOuter) return false;
  if (geometry.holes) {
    for (const hole of geometry.holes) {
      if (hole.length >= 3 && pointInRing(pt, hole)) {
        return false;
      }
    }
  }
  return true;
}

export type CutoutShapeKind = 'circle' | 'rectangle' | 'polygon';

export interface BedCutoutInfo {
  index: number;
  shape: CutoutShapeKind;
  center: Point2D;
  widthM: number;
  lengthM: number;
  radiusM: number;
  areaM2: number;
  perimeterM: number;
  points: Point2D[];
}

export interface CutoutValidationResult {
  ok: boolean;
  errorEt?: string;
  errorEn?: string;
}

export interface CutoutMutationResult {
  ok: boolean;
  geometry?: BedGeometry;
  selectedHoleIndex?: number;
  errorEt?: string;
  errorEn?: string;
}

function pointToSegmentDistance(pt: Point2D, a: Point2D, b: Point2D): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-10) {
    return Math.hypot(pt.x - a.x, pt.y - a.y);
  }
  const t = Math.max(0, Math.min(1, ((pt.x - a.x) * dx + (pt.y - a.y) * dy) / lenSq));
  return Math.hypot(pt.x - (a.x + t * dx), pt.y - (a.y + t * dy));
}

function cross2d(o: Point2D, a: Point2D, b: Point2D): number {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}

function segmentsIntersectInclusive(a: Point2D, b: Point2D, c: Point2D, d: Point2D): boolean {
  const eps = 1e-6;
  const d1 = cross2d(c, d, a);
  const d2 = cross2d(c, d, b);
  const d3 = cross2d(a, b, c);
  const d4 = cross2d(a, b, d);

  if (((d1 > eps && d2 < -eps) || (d1 < -eps && d2 > eps)) && ((d3 > eps && d4 < -eps) || (d3 < -eps && d4 > eps))) {
    return true;
  }

  const onSeg = (p: Point2D, q: Point2D, r: Point2D) =>
    q.x <= Math.max(p.x, r.x) + eps &&
    q.x >= Math.min(p.x, r.x) - eps &&
    q.y <= Math.max(p.y, r.y) + eps &&
    q.y >= Math.min(p.y, r.y) - eps;

  if (Math.abs(d1) <= eps && onSeg(c, a, d)) return true;
  if (Math.abs(d2) <= eps && onSeg(c, b, d)) return true;
  if (Math.abs(d3) <= eps && onSeg(a, c, b)) return true;
  if (Math.abs(d4) <= eps && onSeg(a, d, b)) return true;
  return false;
}

function ringEdgesIntersect(ringA: Point2D[], ringB: Point2D[]): boolean {
  for (let i = 0; i < ringA.length; i++) {
    const a1 = ringA[i];
    const a2 = ringA[(i + 1) % ringA.length];
    for (let j = 0; j < ringB.length; j++) {
      const b1 = ringB[j];
      const b2 = ringB[(j + 1) % ringB.length];
      if (segmentsIntersectInclusive(a1, a2, b1, b2)) {
        return true;
      }
    }
  }
  return false;
}

function minRingSeparation(ringA: Point2D[], ringB: Point2D[]): number {
  let minD = Infinity;
  for (const pt of ringA) {
    for (let j = 0; j < ringB.length; j++) {
      const d = pointToSegmentDistance(pt, ringB[j], ringB[(j + 1) % ringB.length]);
      if (d < minD) minD = d;
    }
  }
  for (const pt of ringB) {
    for (let i = 0; i < ringA.length; i++) {
      const d = pointToSegmentDistance(pt, ringA[i], ringA[(i + 1) % ringA.length]);
      if (d < minD) minD = d;
    }
  }
  return minD;
}

/**
 * Generates a circular inner cutout ring (e.g., central compost basket core).
 */
export function createCircularCutoutRing(
  centerX: number,
  centerY: number,
  radiusM: number,
  segments = 16
): Point2D[] {
  const r = Math.max(0.1, radiusM);
  const pts: Point2D[] = [];
  for (let i = 0; i < segments; i++) {
    const theta = (i / segments) * Math.PI * 2;
    pts.push({
      x: round3(centerX + Math.cos(theta) * r),
      y: round3(centerY + Math.sin(theta) * r)
    });
  }
  return pts;
}

/**
 * Generates an axis-aligned rectangular inner cutout ring (e.g., stepping stone or walkway hole).
 */
export function createRectangularCutoutRing(
  centerX: number,
  centerY: number,
  widthM: number,
  lengthM: number
): Point2D[] {
  const hw = Math.max(0.1, widthM / 2);
  const hl = Math.max(0.1, lengthM / 2);
  return [
    { x: round3(centerX - hw), y: round3(centerY - hl) },
    { x: round3(centerX + hw), y: round3(centerY - hl) },
    { x: round3(centerX + hw), y: round3(centerY + hl) },
    { x: round3(centerX - hw), y: round3(centerY + hl) }
  ];
}

/**
 * Inspects all inner holes in a BedGeometry and returns structured metadata
 * (inferred shape kind, center, dimensions, area, and perimeter).
 */
export function inspectBedCutoutHoles(geometry: BedGeometry): BedCutoutInfo[] {
  const holes = geometry.holes || [];
  const results: BedCutoutInfo[] = [];

  holes.forEach((hole, index) => {
    if (hole.length < 3) return;
    const xs = hole.map((p) => p.x);
    const ys = hole.map((p) => p.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);

    const widthM = round2(Math.max(0.05, maxX - minX));
    const lengthM = round2(Math.max(0.05, maxY - minY));
    const center: Point2D = {
      x: round3((minX + maxX) / 2),
      y: round3((minY + maxY) / 2)
    };

    let shape: CutoutShapeKind = 'polygon';
    if (hole.length >= 10) {
      const radii = hole.map((p) => Math.hypot(p.x - center.x, p.y - center.y));
      const avgR = radii.reduce((s, r) => s + r, 0) / radii.length;
      const maxDiff = Math.max(...radii.map((r) => Math.abs(r - avgR)));
      if (avgR > 0.05 && maxDiff / avgR < 0.14) {
        shape = 'circle';
      }
    } else if (hole.length === 4) {
      const axisAligned = hole.every((p, i) => {
        const next = hole[(i + 1) % 4];
        return Math.abs(p.x - next.x) < 0.02 || Math.abs(p.y - next.y) < 0.02;
      });
      if (axisAligned) {
        shape = 'rectangle';
      }
    }

    results.push({
      index,
      shape,
      center,
      widthM,
      lengthM,
      radiusM: round2((widthM + lengthM) / 4),
      areaM2: round2(computePolygonArea(hole)),
      perimeterM: round2(computePolylinePerimeter(hole, true)),
      points: hole.map((p) => ({ ...p }))
    });
  });

  return results;
}

/**
 * Validates that a candidate inner cutout ring stays strictly inside the bed's outer
 * boundary with a buildable wall margin and does not intersect sibling cutouts.
 */
export function validateCutoutInsideOuterBoundary(
  geometry: BedGeometry,
  candidateHole: Point2D[],
  ignoreHoleIndex = -1,
  minWallMarginM = 0.08
): CutoutValidationResult {
  if (candidateHole.length < 3 || !isSimplePolygon(candidateHole)) {
    return {
      ok: false,
      errorEt: 'Sisemine ava peab olema lihtne suletud kujund.',
      errorEn: 'Inner cutout must be a valid non-intersecting shape.'
    };
  }

  const area = computePolygonArea(candidateHole);
  if (area < 0.02) {
    return {
      ok: false,
      errorEt: 'Ava on liiga väike (minimaalne pindala 0,02 m²).',
      errorEn: 'Cutout is too small (minimum area 0.02 m²).'
    };
  }

  const eps = 1e-4;

  if (geometry.type === 'circle') {
    const r = Math.max(0.2, geometry.radius);
    const maxAllowedR = r - minWallMarginM + eps;
    for (const pt of candidateHole) {
      if (Math.hypot(pt.x - r, pt.y - r) > maxAllowedR) {
        return {
          ok: false,
          errorEt: 'Ava peab jääma vähemalt 8 cm peenra välisseinast sissepoole.',
          errorEn: 'Cutout must stay at least 8 cm inside the outer bed wall.'
        };
      }
    }
  } else {
    const outerPts = getOuterPolygonPoints(geometry);
    for (let i = 0; i < candidateHole.length; i++) {
      const pt = candidateHole[i];
      const next = candidateHole[(i + 1) % candidateHole.length];
      const mid = { x: (pt.x + next.x) / 2, y: (pt.y + next.y) / 2 };

      if (!pointInRing(pt, outerPts) || !pointInRing(mid, outerPts)) {
        return {
          ok: false,
          errorEt: 'Ava peab paiknema täielikult peenra piiride sees.',
          errorEn: 'Cutout must stay completely inside the bed outer boundary.'
        };
      }

      for (let j = 0; j < outerPts.length; j++) {
        const d = pointToSegmentDistance(pt, outerPts[j], outerPts[(j + 1) % outerPts.length]);
        if (d < minWallMarginM - eps) {
          return {
            ok: false,
            errorEt: 'Ava peab jääma vähemalt 8 cm peenra välisseinast sissepoole.',
            errorEn: 'Cutout must stay at least 8 cm inside the outer bed wall.'
          };
        }
      }
    }

    if (ringEdgesIntersect(candidateHole, outerPts)) {
      return {
        ok: false,
        errorEt: 'Ava serv ei tohi lõikuda peenra välispiiriga.',
        errorEn: 'Cutout edge cannot cross the outer bed wall.'
      };
    }

    for (const outerPt of outerPts) {
      if (pointInRing(outerPt, candidateHole)) {
        return {
          ok: false,
          errorEt: 'Ava ei tohi kattuda peenra sisenurgaga.',
          errorEn: 'Cutout cannot overlap an inward corner of the bed.'
        };
      }
    }
  }

  // Ensure sibling cutouts do not overlap or touch
  const existingHoles = geometry.holes || [];
  for (let i = 0; i < existingHoles.length; i++) {
    if (i === ignoreHoleIndex) continue;
    const other = existingHoles[i];
    if (other.length < 3) continue;

    if (
      ringEdgesIntersect(candidateHole, other) ||
      candidateHole.some((p) => pointInRing(p, other)) ||
      other.some((p) => pointInRing(p, candidateHole)) ||
      minRingSeparation(candidateHole, other) < 0.05
    ) {
      return {
        ok: false,
        errorEt: 'Siseavad ei tohi omavahel kattuda (jäta vähemalt 5 cm vahet).',
        errorEn: 'Inner cutouts cannot overlap (keep at least 5 cm between them).'
      };
    }
  }

  // Ensure usable soil remains after deducting cutout
  const metrics = computeGeometryMetrics({
    ...geometry,
    holes: existingHoles
      .map((h, idx) => (idx === ignoreHoleIndex ? candidateHole : h))
      .concat(ignoreHoleIndex === -1 ? [candidateHole] : [])
  });
  if (metrics.grossAreaM2 - metrics.holesAreaM2 < 0.15) {
    return {
      ok: false,
      errorEt: 'Peenrasse peab jääma vähemalt 0,15 m² kasutatavat kasvupinda.',
      errorEn: 'At least 0.15 m² of usable soil area must remain.'
    };
  }

  return { ok: true };
}

function withHoles(geometry: BedGeometry, holes: Point2D[][]): BedGeometry {
  const cleaned = holes.filter((h) => h.length >= 3);
  return {
    ...geometry,
    holes: cleaned.length > 0 ? cleaned : undefined
  };
}

/**
 * Adds a new Compost Core (circle) or Walkway Cutout (rectangle) to any BedGeometry,
 * automatically searching for a valid placement starting at the bed center.
 */
export function addBedCutoutHole(
  geometry: BedGeometry,
  kind: 'circle' | 'rectangle'
): CutoutMutationResult {
  const metrics = computeGeometryMetrics(geometry);
  const w = metrics.boundingWidthM;
  const l = metrics.boundingLengthM;
  const minDim = Math.min(w, l);

  const baseRadius = Math.max(0.15, Math.min(0.25, round2(minDim * 0.17)));
  const baseRectW = Math.max(0.25, Math.min(0.45, round2(w * 0.28)));
  const baseRectL = Math.max(0.35, Math.min(0.7, round2(l * 0.28)));

  // Build candidate center coordinates ordered by proximity to bounding-box center
  const cx0 = w / 2;
  const cy0 = l / 2;
  const centers: Point2D[] = [{ x: round3(cx0), y: round3(cy0) }];
  const fractions = [0.22, 0.35, 0.5, 0.65, 0.78];
  for (const fx of fractions) {
    for (const fy of fractions) {
      centers.push({ x: round3(w * fx), y: round3(l * fy) });
    }
  }
  centers.sort((a, b) => Math.hypot(a.x - cx0, a.y - cy0) - Math.hypot(b.x - cx0, b.y - cy0));

  const scales = [1, 0.78, 0.6];
  for (const s of scales) {
    for (const center of centers) {
      const candidate =
        kind === 'circle'
          ? createCircularCutoutRing(center.x, center.y, Math.max(0.12, round2(baseRadius * s)))
          : createRectangularCutoutRing(
              center.x,
              center.y,
              Math.max(0.2, round2(baseRectW * s)),
              Math.max(0.2, round2(baseRectL * s))
            );
      const check = validateCutoutInsideOuterBoundary(geometry, candidate, -1);
      if (check.ok) {
        const nextHoles = [...(geometry.holes || []), candidate];
        return {
          ok: true,
          geometry: withHoles(geometry, nextHoles),
          selectedHoleIndex: nextHoles.length - 1
        };
      }
    }
  }

  return {
    ok: false,
    errorEt: 'Peenar on uue siseava lisamiseks liiga kitsas või täis.',
    errorEn: 'Bed is too narrow or crowded to place another inner cutout.'
  };
}

/**
 * Translates an existing cutout hole so its center moves to targetCenter (in metres).
 */
export function moveBedCutoutHole(
  geometry: BedGeometry,
  holeIndex: number,
  targetCenter: Point2D
): CutoutMutationResult {
  const holes = geometry.holes || [];
  if (holeIndex < 0 || holeIndex >= holes.length) {
    return {
      ok: false,
      errorEt: 'Valitud siseava ei leitud.',
      errorEn: 'Selected inner cutout was not found.'
    };
  }
  const info = inspectBedCutoutHoles(geometry).find((h) => h.index === holeIndex);
  if (!info) {
    return { ok: false, errorEt: 'Valitud siseava ei leitud.', errorEn: 'Selected inner cutout was not found.' };
  }

  const dx = targetCenter.x - info.center.x;
  const dy = targetCenter.y - info.center.y;
  const moved = holes[holeIndex].map((p) => ({
    x: round3(p.x + dx),
    y: round3(p.y + dy)
  }));

  const validation = validateCutoutInsideOuterBoundary(geometry, moved, holeIndex);
  if (!validation.ok) {
    return {
      ok: false,
      errorEt: validation.errorEt,
      errorEn: validation.errorEn
    };
  }

  const nextHoles = holes.map((h, idx) => (idx === holeIndex ? moved : h));
  return {
    ok: true,
    geometry: withHoles(geometry, nextHoles),
    selectedHoleIndex: holeIndex
  };
}

/**
 * Resizes an existing cutout hole around its current center (snapped cleanly to centimetres).
 */
export function resizeBedCutoutHole(
  geometry: BedGeometry,
  holeIndex: number,
  nextSize: { diameterM?: number; widthM?: number; lengthM?: number }
): CutoutMutationResult {
  const holes = geometry.holes || [];
  if (holeIndex < 0 || holeIndex >= holes.length) {
    return {
      ok: false,
      errorEt: 'Valitud siseava ei leitud.',
      errorEn: 'Selected inner cutout was not found.'
    };
  }
  const info = inspectBedCutoutHoles(geometry).find((h) => h.index === holeIndex);
  if (!info) {
    return { ok: false, errorEt: 'Valitud siseava ei leitud.', errorEn: 'Selected inner cutout was not found.' };
  }

  let resized: Point2D[];
  if (info.shape === 'circle') {
    const diameter = Math.max(0.2, Math.min(3.0, nextSize.diameterM ?? info.radiusM * 2));
    resized = createCircularCutoutRing(info.center.x, info.center.y, diameter / 2);
  } else if (info.shape === 'rectangle') {
    const nextW = Math.max(0.2, Math.min(4.0, nextSize.widthM ?? info.widthM));
    const nextL = Math.max(0.2, Math.min(4.0, nextSize.lengthM ?? info.lengthM));
    resized = createRectangularCutoutRing(info.center.x, info.center.y, nextW, nextL);
  } else {
    const scaleX = (nextSize.widthM ?? info.widthM) / Math.max(0.05, info.widthM);
    const scaleY = (nextSize.lengthM ?? info.lengthM) / Math.max(0.05, info.lengthM);
    resized = holes[holeIndex].map((p) => ({
      x: round3(info.center.x + (p.x - info.center.x) * scaleX),
      y: round3(info.center.y + (p.y - info.center.y) * scaleY)
    }));
  }

  const validation = validateCutoutInsideOuterBoundary(geometry, resized, holeIndex);
  if (!validation.ok) {
    return {
      ok: false,
      errorEt: validation.errorEt,
      errorEn: validation.errorEn
    };
  }

  const nextHoles = holes.map((h, idx) => (idx === holeIndex ? resized : h));
  return {
    ok: true,
    geometry: withHoles(geometry, nextHoles),
    selectedHoleIndex: holeIndex
  };
}

/**
 * Removes a single inner cutout hole by index.
 */
export function removeBedCutoutHole(geometry: BedGeometry, holeIndex: number): CutoutMutationResult {
  const holes = geometry.holes || [];
  if (holeIndex < 0 || holeIndex >= holes.length) {
    return {
      ok: false,
      errorEt: 'Valitud siseava ei leitud.',
      errorEn: 'Selected inner cutout was not found.'
    };
  }
  const nextHoles = holes.filter((_, idx) => idx !== holeIndex);
  return {
    ok: true,
    geometry: withHoles(geometry, nextHoles),
    selectedHoleIndex: nextHoles.length > 0 ? Math.min(holeIndex, nextHoles.length - 1) : undefined
  };
}

/**
 * Clears all inner cutouts from a BedGeometry.
 */
export function clearAllBedCutoutHoles(geometry: BedGeometry): CutoutMutationResult {
  return {
    ok: true,
    geometry: withHoles(geometry, []),
    selectedHoleIndex: undefined
  };
}

