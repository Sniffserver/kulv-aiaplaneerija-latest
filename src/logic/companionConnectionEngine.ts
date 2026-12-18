import { BedPlantingCell, GardenBed, GardenEntity, Plant } from '../types';
import {
  CompanionEngine,
  EvidenceConfidence,
  SynergyCategory
} from './companionEngine';
import { SpacingNode } from './bedDesignerEngine';

export type CompanionConnectionFilter = 'all' | 'beneficial' | 'incompatible' | 'uncertain';

export interface SpeciesNode2D {
  id: string;
  plantId: string;
  plantName: string;
  x: number;
  y: number;
  bedId?: string;
  bedName?: string;
  spacingCm?: number;
  gridX?: number;
  gridY?: number;
}

export interface CompanionConnectionEdge {
  id: string;
  sourceNodeId: string;
  targetNodeId: string;
  sourceBedId?: string;
  targetBedId?: string;
  plantAId: string;
  plantBId: string;
  plantAName: string;
  plantBName: string;
  classification: 'beneficial' | 'incompatible';
  confidence: EvidenceConfidence;
  category: SynergyCategory;
  reason: string;
  distanceUnits: number;
  distanceLabel?: string;
  x1: number;
  y1: number;
  cx: number;
  cy: number;
  x2: number;
  y2: number;
  midX: number;
  midY: number;
  pathD: string;
  isCrossBed: boolean;
}

export interface BuildConnectionsOptions {
  allPlants: Plant[];
  language?: 'et' | 'en';
  filter?: CompanionConnectionFilter;
  /** Maximum Euclidean distance in the node coordinate space. If omitted, uses spacing/adaptive heuristic. */
  maxDistance?: number;
  /** Optional custom predicate for whether two nodes are close enough to connect. */
  isWithinRange?: (a: SpeciesNode2D, b: SpeciesNode2D, dist: number) => boolean;
  /** Curvature offset bounds in coordinate units. */
  minArcOffset?: number;
  maxArcOffset?: number;
  arcRatio?: number;
  /** Format a human-readable distance readout for tooltips (e.g. "45 cm" or "0.8 m"). */
  formatDistance?: (dist: number) => string;
  /**
   * When true, keeps only the single closest pair of instances for each unique species pair
   * within a given bed (or between a given pair of beds) to eliminate dense-bed clutter.
   */
  deduplicateSpeciesPairsPerBedScope?: boolean;
  /**
   * Optional uniform spatial grid bucket size for pruning distant pairs on large gardens.
   * Defaults to maxDistance when provided.
   */
  spatialBucketSize?: number;
}

/**
 * Computes a deterministic quadratic Bézier curve and its exact midpoint (t = 0.5)
 * between two 2D points, with optional curvature staggering to avoid overlapping co-linear arcs.
 */
export function computeCurvedConnectionArc(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  options: {
    arcRatio?: number;
    minArcOffset?: number;
    maxArcOffset?: number;
    directionSign?: 1 | -1;
    staggerMultiplier?: number;
  } = {}
): {
  cx: number;
  cy: number;
  midX: number;
  midY: number;
  pathD: string;
} {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);

  const midBaseX = (x1 + x2) / 2;
  const midBaseY = (y1 + y2) / 2;

  if (dist < 0.001) {
    return {
      cx: midBaseX,
      cy: midBaseY,
      midX: midBaseX,
      midY: midBaseY,
      pathD: `M ${x1.toFixed(2)} ${y1.toFixed(2)} Q ${midBaseX.toFixed(2)} ${midBaseY.toFixed(2)} ${x2.toFixed(2)} ${y2.toFixed(2)}`
    };
  }

  const arcRatio = options.arcRatio ?? 0.22;
  const minArcOffset = options.minArcOffset ?? 8;
  const maxArcOffset = options.maxArcOffset ?? 56;
  const directionSign = options.directionSign ?? 1;
  const staggerMultiplier = options.staggerMultiplier ?? 1;

  const baseOffset = Math.max(minArcOffset, Math.min(maxArcOffset, dist * arcRatio));
  const signedOffset = baseOffset * staggerMultiplier * directionSign;

  // Unit perpendicular normal
  const nx = -dy / dist;
  const ny = dx / dist;

  const cx = midBaseX + nx * signedOffset;
  const cy = midBaseY + ny * signedOffset;

  // Quadratic Bézier midpoint at t = 0.5: B(0.5) = 0.25*P0 + 0.5*P1 + 0.25*P2
  const midX = 0.25 * x1 + 0.5 * cx + 0.25 * x2;
  const midY = 0.25 * y1 + 0.5 * cy + 0.25 * y2;

  const pathD = `M ${x1.toFixed(2)} ${y1.toFixed(2)} Q ${cx.toFixed(2)} ${cy.toFixed(2)} ${x2.toFixed(2)} ${y2.toFixed(2)}`;

  return { cx, cy, midX, midY, pathD };
}

/**
 * Deterministic hash from two node IDs so curve arch directions stay stable across re-renders
 * and alternate naturally when multiple arcs fan out from a shared species.
 */
function deterministicDirectionSign(a: SpeciesNode2D, b: SpeciesNode2D, index: number): 1 | -1 {
  // Prefer arching slightly upward/outward for horizontal segments and alternating on longer spans
  const spanScore = Math.round(Math.hypot(b.x - a.x, b.y - a.y));
  const seed = (a.id.length * 7 + b.id.length * 13 + spanScore + index) % 2;
  return seed === 0 ? 1 : -1;
}

/**
 * Builds curved, color-coded companion relationship edges from any normalized 2D species node list.
 * Evaluates nearby pairs against CompanionEngine using spatial bucketing for large gardens
 * and returns positive ('beneficial') and negative ('incompatible') arcs.
 */
export function buildCompanionConnectionEdges(
  nodes: SpeciesNode2D[],
  options: BuildConnectionsOptions
): CompanionConnectionEdge[] {
  if (nodes.length < 2) return [];

  const {
    allPlants,
    language = 'et',
    filter = 'all',
    maxDistance,
    isWithinRange,
    minArcOffset = 10,
    maxArcOffset = 52,
    arcRatio = 0.22,
    formatDistance,
    deduplicateSpeciesPairsPerBedScope = false,
    spatialBucketSize
  } = options;

  interface CandidateEdge {
    a: SpeciesNode2D;
    b: SpeciesNode2D;
    dist: number;
    classification: 'beneficial' | 'incompatible';
    confidence: EvidenceConfidence;
    category: SynergyCategory;
    reason: string;
    canonicalKey: string;
    scopeKey: string;
    isCrossBed: boolean;
  }

  const candidates: CandidateEdge[] = [];

  const evaluateNodePair = (a: SpeciesNode2D, b: SpeciesNode2D) => {
    // Skip identical plant species
    if (a.plantId === b.plantId) return;

    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy);

    if (isWithinRange) {
      if (!isWithinRange(a, b, dist)) return;
    } else if (typeof maxDistance === 'number') {
      if (dist > maxDistance) return;
    }

    const rec = CompanionEngine.evaluatePair(a.plantId, b.plantId, allPlants, language);
    if (rec.classification !== 'beneficial' && rec.classification !== 'incompatible') {
      return;
    }

    if (filter === 'beneficial' && rec.classification !== 'beneficial') return;
    if (filter === 'incompatible' && rec.classification !== 'incompatible') return;
    if (filter === 'uncertain' && rec.confidence === 'established') return;

    const sortedSpecies = [rec.canonicalIdA, rec.canonicalIdB].sort().join('__');
    const sortedBeds = [a.bedId || 'bed', b.bedId || 'bed'].sort().join('__');
    const isCrossBed = Boolean(a.bedId && b.bedId && a.bedId !== b.bedId);

    candidates.push({
      a,
      b,
      dist,
      classification: rec.classification,
      confidence: rec.confidence,
      category: rec.category,
      reason: rec.explanation || (language === 'en' ? rec.explanationEn : rec.explanationEt),
      canonicalKey: sortedSpecies,
      scopeKey: `${sortedBeds}::${sortedSpecies}`,
      isCrossBed
    });
  };

  const bucketSize = spatialBucketSize ?? maxDistance;
  if (typeof bucketSize === 'number' && bucketSize > 0 && nodes.length >= 16) {
    const grid = new Map<string, SpeciesNode2D[]>();
    const cellCoords: Array<{ cx: number; cy: number; key: string; list: SpeciesNode2D[] }> = [];

    for (const node of nodes) {
      const cx = Math.floor(node.x / bucketSize);
      const cy = Math.floor(node.y / bucketSize);
      const key = `${cx},${cy}`;
      let list = grid.get(key);
      if (!list) {
        list = [];
        grid.set(key, list);
        cellCoords.push({ cx, cy, key, list });
      }
      list.push(node);
    }

    // Check same cell + 4 forward neighbor cells so each pair is visited exactly once
    const neighborOffsets: ReadonlyArray<readonly [number, number]> = [
      [1, 0],
      [1, 1],
      [0, 1],
      [-1, 1]
    ];

    for (const cell of cellCoords) {
      const listA = cell.list;
      for (let i = 0; i < listA.length; i++) {
        for (let j = i + 1; j < listA.length; j++) {
          evaluateNodePair(listA[i], listA[j]);
        }
      }

      for (const [ox, oy] of neighborOffsets) {
        const listB = grid.get(`${cell.cx + ox},${cell.cy + oy}`);
        if (!listB) continue;
        for (let i = 0; i < listA.length; i++) {
          for (let j = 0; j < listB.length; j++) {
            evaluateNodePair(listA[i], listB[j]);
          }
        }
      }
    }
  } else {
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        evaluateNodePair(nodes[i], nodes[j]);
      }
    }
  }

  let selectedCandidates = candidates;

  if (deduplicateSpeciesPairsPerBedScope) {
    // Keep only the single closest instance pair per (bed scope, species pair) to avoid tangled duplicates
    const bestByScope = new Map<string, CandidateEdge>();
    for (const candidate of candidates) {
      const existing = bestByScope.get(candidate.scopeKey);
      if (!existing || candidate.dist < existing.dist) {
        bestByScope.set(candidate.scopeKey, candidate);
      }
    }
    selectedCandidates = Array.from(bestByScope.values());
  }

  // Sort so beneficial render underneath incompatible (conflicts stay prominent on top)
  selectedCandidates.sort((lhs, rhs) => {
    if (lhs.classification !== rhs.classification) {
      return lhs.classification === 'beneficial' ? -1 : 1;
    }
    return lhs.dist - rhs.dist;
  });

  // Track how many arcs share the same endpoint to subtly stagger overlapping bows
  const endpointDegree = new Map<string, number>();

  return selectedCandidates.map((item, idx) => {
    const countA = endpointDegree.get(item.a.id) ?? 0;
    const countB = endpointDegree.get(item.b.id) ?? 0;
    endpointDegree.set(item.a.id, countA + 1);
    endpointDegree.set(item.b.id, countB + 1);

    // Subtle stagger multiplier (1.0, 1.18, 0.85, 1.32) for shared hubs
    const hubIndex = (countA + countB) % 4;
    const staggerSteps = [1.0, 1.2, 0.84, 1.34];
    const staggerMultiplier = staggerSteps[hubIndex];
    const directionSign = deterministicDirectionSign(item.a, item.b, idx);

    const arc = computeCurvedConnectionArc(item.a.x, item.a.y, item.b.x, item.b.y, {
      arcRatio,
      minArcOffset,
      maxArcOffset,
      directionSign,
      staggerMultiplier
    });

    const stableIds = [item.a.id, item.b.id].sort();

    return {
      id: `conn_${stableIds[0]}_${stableIds[1]}`,
      sourceNodeId: item.a.id,
      targetNodeId: item.b.id,
      sourceBedId: item.a.bedId,
      targetBedId: item.b.bedId,
      plantAId: item.a.plantId,
      plantBId: item.b.plantId,
      plantAName: item.a.plantName,
      plantBName: item.b.plantName,
      classification: item.classification,
      confidence: item.confidence,
      category: item.category,
      reason: item.reason,
      distanceUnits: item.dist,
      distanceLabel: formatDistance ? formatDistance(item.dist) : undefined,
      x1: item.a.x,
      y1: item.a.y,
      cx: arc.cx,
      cy: arc.cy,
      x2: item.b.x,
      y2: item.b.y,
      midX: arc.midX,
      midY: arc.midY,
      pathD: arc.pathD,
      isCrossBed: item.isCrossBed
    };
  });
}

/**
 * Projects 50 cm grid plantings into a normalized SVG coordinate space (100 units per cell)
 * aligned to cell centers so curved arcs connect grid species accurately at any screen width.
 */
export function buildGridSpeciesNodes(
  plantings: BedPlantingCell[],
  cols: number,
  rows: number,
  cellUnit = 100
): SpeciesNode2D[] {
  return plantings
    .filter((p) => p.gridX >= 0 && p.gridX < cols && p.gridY >= 0 && p.gridY < rows)
    .map((p) => ({
      id: p.id,
      plantId: p.plantId,
      plantName: p.plantName,
      x: (p.gridX + 0.5) * cellUnit,
      y: (p.gridY + 0.5) * cellUnit,
      gridX: p.gridX,
      gridY: p.gridY
    }));
}

/**
 * Builds curved companion connection edges for Bed Designer 50 cm Grid Mode.
 * Connects interacting species within 2 grid cells (~1.0 m) so immediate & near neighbors show clearly.
 */
export function buildGridCompanionConnections(
  plantings: BedPlantingCell[],
  cols: number,
  rows: number,
  allPlants: Plant[],
  language: 'et' | 'en' = 'et',
  filter: CompanionConnectionFilter = 'all',
  cellUnit = 100
): CompanionConnectionEdge[] {
  const nodes = buildGridSpeciesNodes(plantings, cols, rows, cellUnit);
  const maxGridDist = cellUnit * 2.1; // up to 2 cells (1.0m) including diagonals
  return buildCompanionConnectionEdges(nodes, {
    allPlants,
    language,
    filter,
    maxDistance: maxGridDist,
    minArcOffset: cellUnit * 0.16,
    maxArcOffset: cellUnit * 0.42,
    arcRatio: 0.24,
    formatDistance: (dist) => `${Math.round((dist / cellUnit) * 50)} cm`
  });
}

/**
 * Maps Free-Placement Bed Canvas spacing nodes (in cm) into SpeciesNode2D,
 * optionally applying live dragged coordinates so curved arcs flex smoothly during drag.
 */
export function buildFreeSpeciesNodes(
  spacingNodes: SpacingNode[],
  draggingOverride?: { plantingId: string; xCm: number; yCm: number } | null
): SpeciesNode2D[] {
  return spacingNodes.map((node) => {
    const isDragging = draggingOverride?.plantingId === node.planting.id;
    return {
      id: node.planting.id,
      plantId: node.planting.plantId,
      plantName: node.planting.plantName,
      x: isDragging && draggingOverride ? draggingOverride.xCm : node.xCm,
      y: isDragging && draggingOverride ? draggingOverride.yCm : node.yCm,
      spacingCm: node.spacingCm
    };
  });
}

/**
 * Builds curved companion connection edges for Bed Designer Free Placement Mode (cm coordinates).
 */
export function buildFreeCompanionConnections(
  spacingNodes: SpacingNode[],
  allPlants: Plant[],
  language: 'et' | 'en' = 'et',
  filter: CompanionConnectionFilter = 'all',
  draggingOverride?: { plantingId: string; xCm: number; yCm: number } | null
): CompanionConnectionEdge[] {
  const nodes = buildFreeSpeciesNodes(spacingNodes, draggingOverride);
  let maxSpacingCm = 30;
  for (const n of nodes) {
    if ((n.spacingCm ?? 30) > maxSpacingCm) {
      maxSpacingCm = n.spacingCm ?? 30;
    }
  }
  const bucketSize = Math.max(85, maxSpacingCm * 3);

  return buildCompanionConnectionEdges(nodes, {
    allPlants,
    language,
    filter,
    spatialBucketSize: bucketSize,
    isWithinRange: (a, b, dist) => {
      const spacingSum = (a.spacingCm ?? 30) + (b.spacingCm ?? 30);
      const maxDist = Math.max(85, spacingSum * 1.5);
      return dist <= maxDist;
    },
    minArcOffset: 7,
    maxArcOffset: 28,
    arcRatio: 0.22,
    formatDistance: (dist) => `${Math.round(dist)} cm`
  });
}

/**
 * Incrementally updates companion edges while dragging a single plant in Free Placement mode.
 * Preserves all unaffected edges verbatim by reference and recomputes only edges involving the moved plant.
 */
export function updateFreeCompanionConnectionsForMovedNode(
  baseEdges: CompanionConnectionEdge[],
  spacingNodes: SpacingNode[],
  allPlants: Plant[],
  language: 'et' | 'en' = 'et',
  filter: CompanionConnectionFilter = 'all',
  draggingOverride: { plantingId: string; xCm: number; yCm: number }
): CompanionConnectionEdge[] {
  const movedId = draggingOverride.plantingId;
  const staticEdges = baseEdges.filter(
    (edge) => edge.sourceNodeId !== movedId && edge.targetNodeId !== movedId
  );

  const movedSpacingNode = spacingNodes.find((n) => n.planting.id === movedId);
  if (!movedSpacingNode) {
    return staticEdges;
  }

  const movedNode: SpeciesNode2D = {
    id: movedSpacingNode.planting.id,
    plantId: movedSpacingNode.planting.plantId,
    plantName: movedSpacingNode.planting.plantName,
    x: draggingOverride.xCm,
    y: draggingOverride.yCm,
    spacingCm: movedSpacingNode.spacingCm
  };

  const movedEdges: CompanionConnectionEdge[] = [];
  let idx = 0;

  for (const other of spacingNodes) {
    if (other.planting.id === movedId) continue;
    if (other.planting.plantId === movedNode.plantId) continue;

    const dx = other.xCm - movedNode.x;
    const dy = other.yCm - movedNode.y;
    const spacingSum = (movedNode.spacingCm ?? 30) + (other.spacingCm ?? 30);
    const maxDist = Math.max(85, spacingSum * 1.5);

    if (Math.abs(dx) > maxDist || Math.abs(dy) > maxDist) continue;
    const dist = Math.hypot(dx, dy);
    if (dist > maxDist) continue;

    const rec = CompanionEngine.evaluatePair(movedNode.plantId, other.planting.plantId, allPlants, language);
    if (rec.classification !== 'beneficial' && rec.classification !== 'incompatible') continue;
    if (filter === 'beneficial' && rec.classification !== 'beneficial') continue;
    if (filter === 'incompatible' && rec.classification !== 'incompatible') continue;
    if (filter === 'uncertain' && rec.confidence === 'established') continue;

    const otherNode: SpeciesNode2D = {
      id: other.planting.id,
      plantId: other.planting.plantId,
      plantName: other.planting.plantName,
      x: other.xCm,
      y: other.yCm,
      spacingCm: other.spacingCm
    };

    const directionSign = deterministicDirectionSign(movedNode, otherNode, idx++);
    const arc = computeCurvedConnectionArc(movedNode.x, movedNode.y, otherNode.x, otherNode.y, {
      arcRatio: 0.22,
      minArcOffset: 7,
      maxArcOffset: 28,
      directionSign
    });

    const stableIds = [movedNode.id, otherNode.id].sort();
    movedEdges.push({
      id: `conn_${stableIds[0]}_${stableIds[1]}`,
      sourceNodeId: movedNode.id,
      targetNodeId: otherNode.id,
      plantAId: movedNode.plantId,
      plantBId: otherNode.plantId,
      plantAName: movedNode.plantName,
      plantBName: otherNode.plantName,
      classification: rec.classification,
      confidence: rec.confidence,
      category: rec.category,
      reason: rec.explanation || (language === 'en' ? rec.explanationEn : rec.explanationEt),
      distanceUnits: dist,
      distanceLabel: `${Math.round(dist)} cm`,
      x1: movedNode.x,
      y1: movedNode.y,
      cx: arc.cx,
      cy: arc.cy,
      x2: otherNode.x,
      y2: otherNode.y,
      midX: arc.midX,
      midY: arc.midY,
      pathD: arc.pathD,
      isCrossBed: false
    });
  }

  movedEdges.sort((lhs, rhs) => {
    if (lhs.classification !== rhs.classification) {
      return lhs.classification === 'beneficial' ? -1 : 1;
    }
    return lhs.distanceUnits - rhs.distanceUnits;
  });

  return [...staticEdges, ...movedEdges];
}

/**
 * Rotates a local point around the center of a bed entity to match YardEntitiesLayer SVG transform:
 * translate(x*zoom, y*zoom) rotate(rotationDeg, widthPx/2, lengthPx/2)
 */
function projectLocalPointToYardPx(
  entity: GardenEntity,
  localU: number, // 0..1 along widthPx (X)
  localV: number, // 0..1 along lengthPx (Y)
  zoom: number
): { x: number; y: number } {
  const widthPx = entity.width * zoom;
  const lengthPx = entity.length * zoom;
  const cx = widthPx / 2;
  const cy = lengthPx / 2;

  const lx = localU * widthPx - cx;
  const ly = localV * lengthPx - cy;

  const rad = ((entity.rotation || 0) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const rx = lx * cos - ly * sin + cx;
  const ry = lx * sin + ly * cos + cy;

  return {
    x: entity.x * zoom + rx,
    y: entity.y * zoom + ry
  };
}

/**
 * Projects all planted species inside visible Yard Master Plan beds into pixel coordinates,
 * accurately respecting bed geometry, layout mode (grid vs free), and bed rotation.
 */
export function buildYardSpeciesNodes(
  entities: GardenEntity[],
  beds: GardenBed[],
  zoom: number
): SpeciesNode2D[] {
  const bedLookup = new Map<string, GardenBed>(beds.map((b) => [b.id, b]));
  const nodes: SpeciesNode2D[] = [];

  const visibleBeds = entities.filter(
    (e) => !e.deletedAt && e.visible !== false && (e.category === 'bed' || e.category === 'structure')
  );

  for (const entity of visibleBeds) {
    const linkedBed = bedLookup.get(entity.id);
    const plantings =
      entity.bedData?.plantings && entity.bedData.plantings.length > 0
        ? entity.bedData.plantings
        : linkedBed?.plantings || [];

    if (plantings.length === 0) continue;

    const bedLengthM = linkedBed?.length || entity.length || 2;
    const bedWidthM = linkedBed?.width || entity.width || 1;
    const cols = Math.max(3, Math.round(bedLengthM / 0.5));
    const rows = Math.max(2, Math.round(bedWidthM / 0.5));
    const lengthCm = Math.max(50, bedLengthM * 100);
    const widthCm = Math.max(50, bedWidthM * 100);
    const isFree = (linkedBed?.layoutMode || entity.bedData?.layoutMode) === 'free';

    for (const planting of plantings) {
      let normAlongLength: number;
      let normAlongWidth: number;

      if (isFree && typeof planting.xCm === 'number' && typeof planting.yCm === 'number') {
        normAlongLength = planting.xCm / lengthCm;
        normAlongWidth = planting.yCm / widthCm;
      } else {
        normAlongLength = (planting.gridX + 0.5) / cols;
        normAlongWidth = (planting.gridY + 0.5) / rows;
      }

      // Clamp cleanly inside bed borders so species endpoints sit neatly over soil
      const u = Math.max(0.12, Math.min(0.88, normAlongWidth));
      const v = Math.max(0.12, Math.min(0.88, normAlongLength));

      const worldPt = projectLocalPointToYardPx(entity, u, v, zoom);

      nodes.push({
        id: `${entity.id}__${planting.id}`,
        plantId: planting.plantId,
        plantName: planting.plantName,
        x: worldPt.x,
        y: worldPt.y,
        bedId: entity.id,
        bedName: entity.name
      });
    }
  }

  return nodes;
}

/**
 * Builds intra-bed and nearby cross-bed curved species-to-species connections for the Yard Master Plan 2D canvas.
 */
export function buildYardCompanionConnections(
  entities: GardenEntity[],
  beds: GardenBed[],
  zoom: number,
  allPlants: Plant[],
  language: 'et' | 'en' = 'et',
  filter: CompanionConnectionFilter = 'all',
  maxCrossBedDistanceM = 1.8
): CompanionConnectionEdge[] {
  const nodes = buildYardSpeciesNodes(entities, beds, zoom);
  if (nodes.length < 2) return [];

  const maxCrossBedPx = maxCrossBedDistanceM * zoom;
  // Allow intra-bed species connections across the bed footprint (up to ~2.4m)
  const maxIntraBedPx = 2.4 * zoom;

  return buildCompanionConnectionEdges(nodes, {
    allPlants,
    language,
    filter,
    spatialBucketSize: Math.max(maxIntraBedPx, maxCrossBedPx),
    isWithinRange: (a, b, dist) => {
      if (a.bedId && b.bedId && a.bedId === b.bedId) {
        return dist <= maxIntraBedPx;
      }
      return dist <= maxCrossBedPx;
    },
    minArcOffset: Math.max(6, zoom * 0.22),
    maxArcOffset: Math.max(24, zoom * 0.9),
    arcRatio: 0.22,
    deduplicateSpeciesPairsPerBedScope: true,
    formatDistance: (distPx) => `${(distPx / Math.max(1, zoom)).toFixed(1)} m`
  });
}

/**
 * Incrementally updates Yard companion connection edges while dragging a single bed entity.
 * Preserves all unaffected edges verbatim by reference and recomputes only edges involving the moved bed
 * (translating its intra-bed edges and recalculating cross-bed edges against nearby beds only).
 */
export function updateYardCompanionConnectionsForMovedBed(
  baseEdges: CompanionConnectionEdge[],
  entities: GardenEntity[],
  beds: GardenBed[],
  zoom: number,
  allPlants: Plant[],
  language: 'et' | 'en' = 'et',
  filter: CompanionConnectionFilter = 'all',
  movedBedOverride: { id: string; x: number; y: number },
  maxCrossBedDistanceM = 1.8
): CompanionConnectionEdge[] {
  const movedId = movedBedOverride.id;
  const staticEdges = baseEdges.filter(
    (edge) => edge.sourceBedId !== movedId && edge.targetBedId !== movedId
  );

  const originalMoved = entities.find((e) => e.id === movedId);
  if (!originalMoved || originalMoved.deletedAt || originalMoved.visible === false) {
    return staticEdges;
  }

  const movedEntity: GardenEntity = {
    ...originalMoved,
    x: movedBedOverride.x,
    y: movedBedOverride.y
  };

  // Only inspect beds whose bounding box is within proximity of the moved bed
  const movedMaxSpan = Math.max(movedEntity.width, movedEntity.length);
  const relevantEntities: GardenEntity[] = [movedEntity];

  for (const entity of entities) {
    if (
      entity.id === movedId ||
      entity.deletedAt ||
      entity.visible === false ||
      (entity.category !== 'bed' && entity.category !== 'structure')
    ) {
      continue;
    }

    const otherMaxSpan = Math.max(entity.width, entity.length);
    const maxCenterDistM = maxCrossBedDistanceM + (movedMaxSpan + otherMaxSpan) * 0.75 + 0.5;
    const dx = entity.x + entity.width / 2 - (movedEntity.x + movedEntity.width / 2);
    const dy = entity.y + entity.length / 2 - (movedEntity.y + movedEntity.length / 2);
    if (Math.abs(dx) <= maxCenterDistM && Math.abs(dy) <= maxCenterDistM) {
      relevantEntities.push(entity);
    }
  }

  const localNodes = buildYardSpeciesNodes(relevantEntities, beds, zoom);
  if (localNodes.length < 2) return staticEdges;

  const maxCrossBedPx = maxCrossBedDistanceM * zoom;
  const maxIntraBedPx = 2.4 * zoom;

  const updatedMovedEdges = buildCompanionConnectionEdges(localNodes, {
    allPlants,
    language,
    filter,
    spatialBucketSize: Math.max(maxIntraBedPx, maxCrossBedPx),
    isWithinRange: (a, b, dist) => {
      // Only compute edges touching the moved bed (static-to-static neighbor edges are already in staticEdges)
      if (a.bedId !== movedId && b.bedId !== movedId) {
        return false;
      }
      if (a.bedId === movedId && b.bedId === movedId) {
        return dist <= maxIntraBedPx;
      }
      return dist <= maxCrossBedPx;
    },
    minArcOffset: Math.max(6, zoom * 0.22),
    maxArcOffset: Math.max(24, zoom * 0.9),
    arcRatio: 0.22,
    deduplicateSpeciesPairsPerBedScope: true,
    formatDistance: (distPx) => `${(distPx / Math.max(1, zoom)).toFixed(1)} m`
  });

  return [...staticEdges, ...updatedMovedEdges];
}
