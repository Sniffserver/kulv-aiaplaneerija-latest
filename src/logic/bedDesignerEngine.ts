import { BedLayoutMode, BedPlantingCell, GardenBed, Plant } from '../types';
import { CompanionEngine, CompanionRecommendation, EvidenceConfidence } from './companionEngine';
import { computeGeometryMetrics } from './bedGeometryEngine';
import { isBedCmInsideUsableSoil } from './bedPlantingGeometry';

export type CanopyTier = 'tall' | 'medium' | 'low';

export interface CropCanopyProfile {
  tier: CanopyTier;
  estimatedHeightCm: number;
  rationaleEt: string;
  rationaleEn: string;
}

export interface BedDimensionsCm {
  lengthCm: number;
  widthCm: number;
  areaSqm: number;
  cols: number;
  rows: number;
  cellWidthCm: number;
  cellHeightCm: number;
}

export interface BedCapacityEstimate {
  plantId: string;
  plantName: string;
  spacingCm: number;
  rowSpacingCm: number;
  edgeMarginCm: number;
  usableLengthCm: number;
  usableWidthCm: number;
  areaSqm: number;
  orthogonal: {
    plantsPerRow: number;
    rowCount: number;
    totalPlants: number;
    densityPerSqm: number;
    formula: string;
  };
  staggered: {
    rowStepCm: number;
    rowCount: number;
    totalPlants: number;
    densityPerSqm: number;
    formula: string;
  };
  gridBlock: {
    cols: number;
    rows: number;
    totalCells: number;
    plantsPerCell: number;
    totalPlants: number;
    formula: string;
  };
  assumptionsEt: string[];
  assumptionsEn: string[];
}

export interface SpacingNode {
  planting: BedPlantingCell;
  plant: Plant | null;
  xCm: number;
  yCm: number;
  spacingCm: number;
  rowSpacingCm: number;
  radiusCm: number;
  canopyTier: CanopyTier;
  isCrowded: boolean;
  crowdCount: number;
}

export interface SpacingOverlapWarning {
  idA: string;
  idB: string;
  plantAName: string;
  plantBName: string;
  distanceCm: number;
  recommendedMinCm: number;
  deficitCm: number;
  severity: 'moderate' | 'severe';
  explanationEt: string;
  explanationEn: string;
}

export interface BedSpacingAnalysis {
  dimensions: BedDimensionsCm;
  nodes: SpacingNode[];
  overlaps: SpacingOverlapWarning[];
  footprintAreaSqm: number;
  utilizationPct: number;
  tolerancePct: number;
  assumptionsEt: string[];
  assumptionsEn: string[];
}

export interface GridConversionCollision {
  gridX: number;
  gridY: number;
  kept: BedPlantingCell;
  dropped: BedPlantingCell[];
}

export interface ArrangementBandSummary {
  plantId: string;
  plantName: string;
  tier: CanopyTier;
  estimatedHeightCm: number;
  placedCount: number;
  bandLabelEt: string;
  bandLabelEn: string;
}

export interface ArrangementCompanionWin {
  plantA: string;
  plantB: string;
  mechanism: string;
  source: string;
  confidence: EvidenceConfidence;
}

export interface AutoArrangementExplanation {
  northEdge: 'top' | 'bottom';
  northAngleDeg: number;
  summaryEt: string;
  summaryEn: string;
  assumptionsEt: string[];
  assumptionsEn: string[];
  bandAssignments: ArrangementBandSummary[];
  beneficialPairs: ArrangementCompanionWin[];
  avoidedConflictsCount: number;
  remainingConflictsCount: number;
  overflowCrops: Array<{ plantId: string; plantName: string; reasonEt: string; reasonEn: string }>;
}

export interface AutoArrangementResult {
  plantings: BedPlantingCell[];
  explanation: AutoArrangementExplanation;
}

export const SPACING_OVERLAP_TOLERANCE = 0.1; // 10% canopy contact tolerance

const TALL_KEYWORDS = [
  'tomat',
  'tomato',
  'mais',
  'corn',
  'päevalill',
  'sunflower',
  'hernes',
  'pea',
  'lattuba',
  'runner',
  'pole',
  'kurk',
  'cucumber',
  'artišokk',
  'artichoke'
];

const MEDIUM_KEYWORDS = [
  'kapsas',
  'cabbage',
  'brokoli',
  'broccoli',
  'lillkapsas',
  'cauliflower',
  'lehtkapsas',
  'kale',
  'paprika',
  'pepper',
  'tšilli',
  'chili',
  'baklažaan',
  'eggplant',
  'kartul',
  'potato',
  'suvikõrvits',
  'zucchini',
  'kõrvits',
  'squash',
  'pumpkin',
  'apteegitill',
  'fennel',
  'till',
  'dill',
  'seller',
  'celery',
  'uba',
  'bean',
  'porru',
  'leek',
  'nuikapsas',
  'kohlrabi',
  'lehtpeet',
  'chard',
  'rabarber',
  'rhubarb',
  'lavendel',
  'lavender'
];

export function resolveCropCanopyProfile(plant?: Plant | null): CropCanopyProfile {
  if (!plant) {
    return {
      tier: 'medium',
      estimatedHeightCm: 55,
      rationaleEt: 'Kataloogi kõrgus puudub — eeldatud keskmine rinne (~55 cm).',
      rationaleEn: 'Catalog height unavailable — defaulted to medium canopy (~55 cm).'
    };
  }

  const hay = `${plant.id} ${plant.name} ${plant.nameEn || ''} ${plant.family}`.toLowerCase();

  if (TALL_KEYWORDS.some((kw) => hay.includes(kw))) {
    return {
      tier: 'tall',
      estimatedHeightCm: 150,
      rationaleEt: 'Kõrgekasvuline või toestust vajav kultuur (eeldus ~140–180 cm) — asetatakse põhjaserva, et mitte varjata madalamaid taimi.',
      rationaleEn: 'Tall or trellised crop (assumed ~140–180 cm) — placed on the northern edge to prevent shading lower crops.'
    };
  }

  if (MEDIUM_KEYWORDS.some((kw) => hay.includes(kw)) || plant.spacingCm >= 40) {
    return {
      tier: 'medium',
      estimatedHeightCm: 65,
      rationaleEt: 'Keskmise kõrgusega põõsasjas kultuur (eeldus ~50–85 cm) — sobib peenra keskmisesse tsooni.',
      rationaleEn: 'Medium-height bushy crop (assumed ~50–85 cm) — suited to the middle sun band.'
    };
  }

  return {
    tier: 'low',
    estimatedHeightCm: 25,
    rationaleEt: 'Madalakasvuline juurvili, lehtköögivili või maitsetaim (eeldus ~15–35 cm) — paigutatakse lõunaserva maksimaalse päikese kätte.',
    rationaleEn: 'Low-growing root, leafy green, or herb (assumed ~15–35 cm) — placed along the sunny southern edge.'
  };
}

export function getBedDimensionsCm(bed: Pick<GardenBed, 'length' | 'width' | 'geometry'>): BedDimensionsCm {
  const lengthM = Math.max(0.5, Number.isFinite(bed.length) ? bed.length : 1);
  const widthM = Math.max(0.5, Number.isFinite(bed.width) ? bed.width : 1);
  const lengthCm = Math.max(50, Math.round(lengthM * 100));
  const widthCm = Math.max(50, Math.round(widthM * 100));
  const cols = Math.max(3, Math.round(lengthM / 0.5));
  const rows = Math.max(2, Math.round(widthM / 0.5));
  const areaSqm = bed.geometry
    ? computeGeometryMetrics(bed.geometry).netAreaM2
    : Number((lengthM * widthM).toFixed(2));
  return {
    lengthCm,
    widthCm,
    areaSqm,
    cols,
    rows,
    cellWidthCm: lengthCm / cols,
    cellHeightCm: widthCm / rows
  };
}

export function resolvePlantingCenterCm(
  planting: BedPlantingCell,
  bed: Pick<GardenBed, 'length' | 'width'>,
  mode: BedLayoutMode
): { xCm: number; yCm: number } {
  const dims = getBedDimensionsCm(bed);
  if (
    mode === 'free' &&
    typeof planting.xCm === 'number' &&
    Number.isFinite(planting.xCm) &&
    typeof planting.yCm === 'number' &&
    Number.isFinite(planting.yCm)
  ) {
    return {
      xCm: Math.max(5, Math.min(dims.lengthCm - 5, Math.round(planting.xCm))),
      yCm: Math.max(5, Math.min(dims.widthCm - 5, Math.round(planting.yCm)))
    };
  }

  const clampedCol = Math.max(0, Math.min(dims.cols - 1, planting.gridX));
  const clampedRow = Math.max(0, Math.min(dims.rows - 1, planting.gridY));
  return {
    xCm: Math.round((clampedCol + 0.5) * dims.cellWidthCm),
    yCm: Math.round((clampedRow + 0.5) * dims.cellHeightCm)
  };
}

export function convertPlantingsToFree(bed: GardenBed): BedPlantingCell[] {
  const dims = getBedDimensionsCm(bed);
  return bed.plantings.map((item) => {
    const center =
      typeof item.xCm === 'number' &&
      Number.isFinite(item.xCm) &&
      typeof item.yCm === 'number' &&
      Number.isFinite(item.yCm)
        ? {
            xCm: Math.max(5, Math.min(dims.lengthCm - 5, Math.round(item.xCm))),
            yCm: Math.max(5, Math.min(dims.widthCm - 5, Math.round(item.yCm)))
          }
        : resolvePlantingCenterCm(item, bed, 'grid');
    return {
      ...item,
      xCm: center.xCm,
      yCm: center.yCm,
      placementMode: 'free'
    };
  });
}

export function convertPlantingsToGrid(bed: GardenBed): {
  plantings: BedPlantingCell[];
  collisions: GridConversionCollision[];
} {
  const dims = getBedDimensionsCm(bed);
  const cellMap = new Map<string, BedPlantingCell[]>();

  for (const item of bed.plantings) {
    const center = resolvePlantingCenterCm(item, bed, 'free');
    const gridX = Math.max(0, Math.min(dims.cols - 1, Math.floor((center.xCm / dims.lengthCm) * dims.cols)));
    const gridY = Math.max(0, Math.min(dims.rows - 1, Math.floor((center.yCm / dims.widthCm) * dims.rows)));
    const waveKey = item.seasonWave || 'summer';
    const key = `${gridX}_${gridY}_${waveKey}`;
    const existing = cellMap.get(key) || [];
    existing.push({
      ...item,
      gridX,
      gridY,
      placementMode: 'grid'
    });
    cellMap.set(key, existing);
  }

  const plantings: BedPlantingCell[] = [];
  const collisions: GridConversionCollision[] = [];

  for (const bucket of cellMap.values()) {
    const kept = bucket[0];
    plantings.push(kept);
    if (bucket.length > 1) {
      collisions.push({
        gridX: kept.gridX,
        gridY: kept.gridY,
        kept,
        dropped: bucket.slice(1)
      });
    }
  }

  return { plantings, collisions };
}

export function calculateBedCapacity(bed: Pick<GardenBed, 'length' | 'width'>, plant: Plant): BedCapacityEstimate {
  const dims = getBedDimensionsCm(bed);
  const spacingCm = Math.max(5, Math.round(plant.spacingCm || 25));
  const rowSpacingCm = Math.max(spacingCm, Math.round(plant.rowSpacingCm || spacingCm + 10));
  const edgeMarginCm = Math.min(15, Math.max(5, Math.round(spacingCm * 0.4)));

  const usableLengthCm = Math.max(0, dims.lengthCm - 2 * edgeMarginCm);
  const usableWidthCm = Math.max(0, dims.widthCm - 2 * edgeMarginCm);

  const plantsPerRow = Math.max(1, Math.floor(usableLengthCm / spacingCm) + 1);
  const rowCount = Math.max(1, Math.floor(usableWidthCm / rowSpacingCm) + 1);
  const orthogonalTotal = plantsPerRow * rowCount;
  const orthogonalDensity = Number((orthogonalTotal / dims.areaSqm).toFixed(1));

  // Hexagonal staggered rows reduce inter-row distance by sin(60°) = √3 / 2 ≈ 0.866
  const staggeredRowStepCm = Math.max(5, Math.round(rowSpacingCm * 0.866));
  const staggeredRows = Math.max(1, Math.floor(usableWidthCm / staggeredRowStepCm) + 1);
  const shiftedSpan = Math.max(0, usableLengthCm - spacingCm / 2);
  const shiftedPlantsPerRow = Math.max(1, Math.floor(shiftedSpan / spacingCm) + 1);

  let staggeredTotal = 0;
  for (let r = 0; r < staggeredRows; r++) {
    staggeredTotal += r % 2 === 0 ? plantsPerRow : shiftedPlantsPerRow;
  }
  const staggeredDensity = Number((staggeredTotal / dims.areaSqm).toFixed(1));

  const perCellX = Math.max(1, Math.floor(50 / spacingCm));
  const perCellY = Math.max(1, Math.floor(50 / Math.min(50, rowSpacingCm)));
  const plantsPerCell = perCellX * perCellY;
  const totalCells = dims.cols * dims.rows;
  const totalGridPlants = totalCells * plantsPerCell;

  return {
    plantId: plant.id,
    plantName: plant.name,
    spacingCm,
    rowSpacingCm,
    edgeMarginCm,
    usableLengthCm,
    usableWidthCm,
    areaSqm: dims.areaSqm,
    orthogonal: {
      plantsPerRow,
      rowCount,
      totalPlants: orthogonalTotal,
      densityPerSqm: orthogonalDensity,
      formula: `${rowCount} × ${plantsPerRow} = ${orthogonalTotal}`
    },
    staggered: {
      rowStepCm: staggeredRowStepCm,
      rowCount: staggeredRows,
      totalPlants: staggeredTotal,
      densityPerSqm: staggeredDensity,
      formula: `${staggeredRows} rida (samm ${staggeredRowStepCm} cm) ≈ ${staggeredTotal}`
    },
    gridBlock: {
      cols: dims.cols,
      rows: dims.rows,
      totalCells,
      plantsPerCell,
      totalPlants: totalGridPlants,
      formula: `${totalCells} lahtrit × ${plantsPerCell} taime/lahter = ${totalGridPlants}`
    },
    assumptionsEt: [
      `Peenra pindala: ${dims.lengthCm} cm × ${dims.widthCm} cm (${dims.areaSqm} m²).`,
      `Servavaru: ${edgeMarginCm} cm peenra piirdest esimese taime keskpunktini (min(15 cm, 0.4 × taimede vahe)).`,
      `Kataloogi vahekaugused: taimede vahe ${spacingCm} cm, reavahe ${rowSpacingCm} cm.`,
      `Intensiivne kolmnurk-istutus (staggered) kasutab geomeetrilist kordajat √3/2 ≈ 0.866 (${staggeredRowStepCm} cm reasamm).`
    ],
    assumptionsEn: [
      `Bed footprint: ${dims.lengthCm} cm × ${dims.widthCm} cm (${dims.areaSqm} m²).`,
      `Edge margin: ${edgeMarginCm} cm inset from bed border to first plant center (min(15 cm, 0.4 × spacing)).`,
      `Catalog spacing: ${spacingCm} cm in-row spacing, ${rowSpacingCm} cm between rows.`,
      `Intensive staggered (hexagonal) spacing applies the √3/2 ≈ 0.866 row-step factor (${staggeredRowStepCm} cm between offset rows).`
    ]
  };
}

export function evaluateBedSpacing(
  bed: Pick<GardenBed, 'length' | 'width'>,
  plantings: BedPlantingCell[],
  allPlants: Plant[],
  mode: BedLayoutMode
): BedSpacingAnalysis {
  const dims = getBedDimensionsCm(bed);
  const plantById = new Map(allPlants.map((p) => [p.id, p]));

  const nodes: SpacingNode[] = plantings.map((planting) => {
    const plant = plantById.get(planting.plantId) || null;
    const spacingCm = Math.max(8, Math.round(plant?.spacingCm || 30));
    const rowSpacingCm = Math.max(spacingCm, Math.round(plant?.rowSpacingCm || spacingCm + 10));
    const center = resolvePlantingCenterCm(planting, bed, mode);
    const canopy = resolveCropCanopyProfile(plant);

    return {
      planting,
      plant,
      xCm: center.xCm,
      yCm: center.yCm,
      spacingCm,
      rowSpacingCm,
      radiusCm: spacingCm / 2,
      canopyTier: canopy.tier,
      isCrowded: false,
      crowdCount: 0
    };
  });

  const overlaps: SpacingOverlapWarning[] = [];
  const toleranceFactor = 1 - SPACING_OVERLAP_TOLERANCE;

  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i];
      const b = nodes[j];
      // Crops grown in different seasonal waves do not compete for canopy space
      if ((a.planting.seasonWave || 'summer') !== (b.planting.seasonWave || 'summer')) {
        continue;
      }
      const distCm = Math.round(Math.hypot(a.xCm - b.xCm, a.yCm - b.yCm));
      const recommendedMinCm = Math.round((a.spacingCm + b.spacingCm) / 2);

      if (distCm < recommendedMinCm * toleranceFactor) {
        const deficitCm = Math.max(1, recommendedMinCm - distCm);
        const severity: 'moderate' | 'severe' = distCm < recommendedMinCm * 0.65 ? 'severe' : 'moderate';
        a.isCrowded = true;
        a.crowdCount += 1;
        b.isCrowded = true;
        b.crowdCount += 1;

        overlaps.push({
          idA: a.planting.id,
          idB: b.planting.id,
          plantAName: a.planting.plantName,
          plantBName: b.planting.plantName,
          distanceCm: distCm,
          recommendedMinCm,
          deficitCm,
          severity,
          explanationEt: `${a.planting.plantName} ja ${b.planting.plantName} asuvad ${distCm} cm kaugusel (soovituslik miinimum ${recommendedMinCm} cm — ${deficitCm} cm liiga tihe).`,
          explanationEn: `${a.planting.plantName} and ${b.planting.plantName} are ${distCm} cm apart (recommended minimum ${recommendedMinCm} cm — ${deficitCm} cm crowded).`
        });
      }
    }
  }

  // Canopy/root-zone footprint utilization
  const footprintCm2 = nodes.reduce((sum, n) => sum + Math.PI * n.radiusCm * n.radiusCm, 0);
  const bedAreaCm2 = dims.lengthCm * dims.widthCm;
  const footprintAreaSqm = Number((footprintCm2 / 10000).toFixed(2));
  const utilizationPct = bedAreaCm2 > 0 ? Math.min(200, Math.round((footprintCm2 / bedAreaCm2) * 100)) : 0;

  return {
    dimensions: dims,
    nodes,
    overlaps,
    footprintAreaSqm,
    utilizationPct,
    tolerancePct: Math.round(SPACING_OVERLAP_TOLERANCE * 100),
    assumptionsEt: [
      'Iga taime ruumivajaduse ringi raadius = taimede vahe / 2 (cm).',
      'Kitsikushoiatus tekib, kui kahe taime keskpunktide vahekaugus on väiksem kui 90% soovituslikust miinimumist ((vaheA + vaheB) / 2).',
      mode === 'grid'
        ? 'Ruudustikurežiimis eeldab analüüs taime keskpunkti 50 cm lahtri keskel.'
        : 'Vabapaigutuses kasutatakse iga taime täpseid sentimeetrikoordinaate (x, y).'
    ],
    assumptionsEn: [
      'Each plant spacing ring radius equals spacingCm / 2.',
      'Crowding is flagged when center-to-center distance is less than 90% of the combined minimum ((spacingA + spacingB) / 2).',
      mode === 'grid'
        ? 'In Grid mode, plant centers are evaluated at the center of each 50 cm cell.'
        : 'In Free mode, exact centimetre coordinates (x, y) are evaluated directly.'
    ]
  };
}

function getNormalizedNorthEdge(northAngleDeg: number): { edge: 'top' | 'bottom'; isEastWestRotated: boolean } {
  const norm = ((northAngleDeg % 360) + 360) % 360;
  if (norm >= 135 && norm <= 225) {
    return { edge: 'bottom', isEastWestRotated: false };
  }
  const isEastWestRotated = (norm > 45 && norm < 135) || (norm > 225 && norm < 315);
  return { edge: 'top', isEastWestRotated };
}

function scoreCompanionAdjacency(
  candidate: Plant,
  neighbors: Array<{ plantId: string }>,
  allPlants: Plant[],
  language: 'et' | 'en'
): { score: number; conflicts: number; wins: CompanionRecommendation[] } {
  let score = 0;
  let conflicts = 0;
  const wins: CompanionRecommendation[] = [];

  for (const nb of neighbors) {
    if (nb.plantId === candidate.id) {
      // Mild preference for clustering small groups, but not over-monoculturing
      score += 2;
      continue;
    }
    const rec = CompanionEngine.evaluatePair(candidate.id, nb.plantId, allPlants, language);
    if (rec.classification === 'beneficial') {
      score += rec.confidence === 'established' ? 35 : 22;
      wins.push(rec);
    } else if (rec.classification === 'incompatible') {
      score -= 120;
      conflicts += 1;
    }
  }

  return { score, conflicts, wins };
}

export function autoArrangeBed(params: {
  bed: GardenBed;
  selectedPlants: Plant[];
  allPlants: Plant[];
  mode: BedLayoutMode;
  northAngleDeg?: number;
  language?: 'et' | 'en';
}): AutoArrangementResult {
  const { bed, selectedPlants, allPlants, mode, northAngleDeg = 0, language = 'et' } = params;
  const dims = getBedDimensionsCm(bed);
  const { edge: northEdge, isEastWestRotated } = getNormalizedNorthEdge(northAngleDeg);

  // Deduplicate selected plants deterministically
  const uniqueSelected: Plant[] = [];
  const seen = new Set<string>();
  for (const p of selectedPlants) {
    if (!seen.has(p.id)) {
      seen.add(p.id);
      uniqueSelected.push(p);
    }
  }

  if (uniqueSelected.length === 0) {
    return {
      plantings: [],
      explanation: {
        northEdge,
        northAngleDeg,
        summaryEt: 'Vali vähemalt üks taim, et koostada automaatne peenraplaan.',
        summaryEn: 'Select at least one crop to generate an automatic bed layout.',
        assumptionsEt: [],
        assumptionsEn: [],
        bandAssignments: [],
        beneficialPairs: [],
        avoidedConflictsCount: 0,
        remainingConflictsCount: 0,
        overflowCrops: []
      }
    };
  }

  // Classify crops into Tall / Medium / Low height bands
  const tierRank: Record<CanopyTier, number> = { tall: 0, medium: 1, low: 2 };
  const profiled = uniqueSelected
    .map((plant) => ({ plant, canopy: resolveCropCanopyProfile(plant) }))
    .sort((a, b) => {
      const diff = tierRank[a.canopy.tier] - tierRank[b.canopy.tier];
      if (diff !== 0) return diff;
      return b.plant.spacingCm - a.plant.spacingCm;
    });

  const tallGroup = profiled.filter((p) => p.canopy.tier === 'tall');
  const mediumGroup = profiled.filter((p) => p.canopy.tier === 'medium');
  const lowGroup = profiled.filter((p) => p.canopy.tier === 'low');

  const activeGroups = [
    { tier: 'tall' as CanopyTier, items: tallGroup },
    { tier: 'medium' as CanopyTier, items: mediumGroup },
    { tier: 'low' as CanopyTier, items: lowGroup }
  ].filter((g) => g.items.length > 0);

  const placed: BedPlantingCell[] = [];
  const countsByPlant = new Map<string, number>();
  let avoidedConflictsCount = 0;
  let remainingConflictsCount = 0;
  let skippedOutsideShapeCount = 0;
  const winMap = new Map<string, ArrangementCompanionWin>();
  const year = new Date().getFullYear();
  const dateAdded = new Date().toISOString().split('T')[0];

  const recordWins = (wins: CompanionRecommendation[]) => {
    for (const w of wins) {
      const key = [w.canonicalIdA, w.canonicalIdB].sort().join('__');
      if (!winMap.has(key)) {
        winMap.set(key, {
          plantA: w.plantA,
          plantB: w.plantB,
          mechanism: language === 'en' ? w.explanationEn : w.explanationEt,
          source: w.source,
          confidence: w.confidence
        });
      }
    }
  };

  if (mode === 'grid') {
    // Map rows from North -> South
    const rowOrder =
      northEdge === 'top'
        ? Array.from({ length: dims.rows }, (_, i) => i)
        : Array.from({ length: dims.rows }, (_, i) => dims.rows - 1 - i);

    // Assign each row to an active height tier band proportionally
    const rowTierAssignments: CanopyTier[] = rowOrder.map((_, idx) => {
      const bandIndex = Math.min(
        activeGroups.length - 1,
        Math.floor((idx / Math.max(1, rowOrder.length)) * activeGroups.length)
      );
      return activeGroups[bandIndex].tier;
    });

    for (let rIdx = 0; rIdx < rowOrder.length; rIdx++) {
      const gridY = rowOrder[rIdx];
      const targetTier = rowTierAssignments[rIdx];
      const tierCandidates = activeGroups.find((g) => g.tier === targetTier)?.items.map((x) => x.plant) || uniqueSelected;

      for (let gridX = 0; gridX < dims.cols; gridX++) {
        const cellCenterXCm = (gridX + 0.5) * dims.cellWidthCm;
        const cellCenterYCm = (gridY + 0.5) * dims.cellHeightCm;
        if (!isBedCmInsideUsableSoil(bed, cellCenterXCm, cellCenterYCm)) {
          skippedOutsideShapeCount += 1;
          continue;
        }
        const neighbors = placed.filter(
          (cell) => Math.abs(cell.gridX - gridX) <= 1 && Math.abs(cell.gridY - gridY) <= 1
        );

        let bestPlant: Plant | null = null;
        let bestScore = -Infinity;
        let bestConflicts = 0;
        let bestWins: CompanionRecommendation[] = [];
        let candidateHadConflict = false;

        // Evaluate tier candidates first; if all conflict, evaluate full selected pool as fallback
        const evalPool = (pool: Plant[]) => {
          for (const cand of pool) {
            const adj = scoreCompanionAdjacency(cand, neighbors, allPlants, language);
            if (adj.conflicts > 0) candidateHadConflict = true;
            const currentCount = countsByPlant.get(cand.id) || 0;
            // Encourage balanced representation of every selected crop
            const balanceBonus = -currentCount * 10;
            const totalScore = adj.score + balanceBonus;

            if (totalScore > bestScore) {
              bestScore = totalScore;
              bestPlant = cand;
              bestConflicts = adj.conflicts;
              bestWins = adj.wins;
            }
          }
        };

        evalPool(tierCandidates);
        if (bestConflicts > 0 && tierCandidates.length < uniqueSelected.length) {
          evalPool(uniqueSelected);
        }

        if (bestPlant) {
          const chosen: Plant = bestPlant;
          if (candidateHadConflict && bestConflicts === 0) {
            avoidedConflictsCount += 1;
          }
          if (bestConflicts > 0) {
            remainingConflictsCount += bestConflicts;
          }
          recordWins(bestWins);
          countsByPlant.set(chosen.id, (countsByPlant.get(chosen.id) || 0) + 1);
          placed.push({
            id: `auto_${bed.id}_${gridX}_${gridY}_${chosen.id}`,
            bedId: bed.id,
            plantId: chosen.id,
            plantName: chosen.name,
            plantIcon: chosen.icon,
            gridX,
            gridY,
            xCm: Math.round((gridX + 0.5) * dims.cellWidthCm),
            yCm: Math.round((gridY + 0.5) * dims.cellHeightCm),
            placementMode: 'grid',
            year,
            dateAdded
          });
        }
      }
    }
  } else {
    // FREE MODE: True centimetre spacing inside North -> South height bands
    const bandHeightCm = dims.widthCm / activeGroups.length;
    const minBandCount = activeGroups.length;

    for (let gIdx = 0; gIdx < minBandCount; gIdx++) {
      const group = activeGroups[gIdx];
      const bandStartY =
        northEdge === 'top' ? gIdx * bandHeightCm : dims.widthCm - (gIdx + 1) * bandHeightCm;
      const bandEndY = bandStartY + bandHeightCm;

      const groupPlants = group.items.map((x) => x.plant);
      const minSpacingInGroup = Math.max(12, Math.min(...groupPlants.map((p) => p.spacingCm || 25)));
      const stepY = Math.max(18, Math.min(45, Math.round(minSpacingInGroup * 0.9)));
      const stepX = Math.max(16, Math.min(40, Math.round(minSpacingInGroup * 0.85)));

      const marginY = Math.min(14, Math.max(8, Math.round(minSpacingInGroup * 0.35)));
      const yMin = Math.max(10, Math.round(bandStartY + marginY));
      const yMax = Math.min(dims.widthCm - 10, Math.round(bandEndY - marginY));
      const yPositions: number[] = [];

      if (yMax <= yMin) {
        yPositions.push(Math.round((bandStartY + bandEndY) / 2));
      } else {
        for (let y = yMin; y <= yMax; y += stepY) {
          yPositions.push(y);
        }
      }

      for (const yCm of yPositions) {
        const marginX = Math.min(15, Math.max(10, Math.round(minSpacingInGroup * 0.4)));
        for (let xCm = marginX; xCm <= dims.lengthCm - marginX; xCm += stepX) {
          if (!isBedCmInsideUsableSoil(bed, xCm, yCm)) {
            skippedOutsideShapeCount += 1;
            continue;
          }
          let bestPlant: Plant | null = null;
          let bestScore = -Infinity;
          let bestWins: CompanionRecommendation[] = [];
          let candidateHadConflict = false;

          for (const cand of groupPlants) {
            const candSpacing = Math.max(10, cand.spacingCm || 25);

            // Strict spacing clearance check against all already-placed plants
            const hasSpacingClash = placed.some((existing) => {
              const exPlant = allPlants.find((p) => p.id === existing.plantId);
              const exSpacing = Math.max(10, exPlant?.spacingCm || 25);
              const minRequired = (candSpacing + exSpacing) / 2;
              const dist = Math.hypot((existing.xCm ?? 0) - xCm, (existing.yCm ?? 0) - yCm);
              return dist < minRequired * 0.95;
            });
            if (hasSpacingClash) continue;

            // Find companion-relevant neighbors within proximity radius
            const nearby = placed.filter((existing) => {
              const dist = Math.hypot((existing.xCm ?? 0) - xCm, (existing.yCm ?? 0) - yCm);
              return dist <= Math.max(65, candSpacing * 2.2);
            });

            const adj = scoreCompanionAdjacency(cand, nearby, allPlants, language);
            if (adj.conflicts > 0) {
              candidateHadConflict = true;
              continue; // Skip incompatible placement in Free mode
            }

            const currentCount = countsByPlant.get(cand.id) || 0;
            const totalScore = adj.score - currentCount * 14;
            if (totalScore > bestScore) {
              bestScore = totalScore;
              bestPlant = cand;
              bestWins = adj.wins;
            }
          }

          if (bestPlant) {
            const chosen: Plant = bestPlant;
            if (candidateHadConflict) {
              avoidedConflictsCount += 1;
            }
            recordWins(bestWins);
            countsByPlant.set(chosen.id, (countsByPlant.get(chosen.id) || 0) + 1);
            const gridX = Math.max(0, Math.min(dims.cols - 1, Math.floor((xCm / dims.lengthCm) * dims.cols)));
            const gridY = Math.max(0, Math.min(dims.rows - 1, Math.floor((yCm / dims.widthCm) * dims.rows)));

            placed.push({
              id: `auto_free_${bed.id}_${Math.round(xCm)}_${Math.round(yCm)}_${chosen.id}`,
              bedId: bed.id,
              plantId: chosen.id,
              plantName: chosen.name,
              plantIcon: chosen.icon,
              gridX,
              gridY,
              xCm: Math.round(xCm),
              yCm: Math.round(yCm),
              placementMode: 'free',
              year,
              dateAdded
            });
          }
        }
      }
    }
  }

  const bandLabels: Record<CanopyTier, { et: string; en: string }> = {
    tall: { et: 'Põhjaserv (kõrge rinne)', en: 'North edge (tall canopy)' },
    medium: { et: 'Keskosa (keskmine rinne)', en: 'Middle band (medium canopy)' },
    low: { et: 'Lõunaserv (madal rinne)', en: 'South edge (low canopy)' }
  };

  const bandAssignments: ArrangementBandSummary[] = profiled.map(({ plant, canopy }) => ({
    plantId: plant.id,
    plantName: plant.name,
    tier: canopy.tier,
    estimatedHeightCm: canopy.estimatedHeightCm,
    placedCount: countsByPlant.get(plant.id) || 0,
    bandLabelEt: bandLabels[canopy.tier].et,
    bandLabelEn: bandLabels[canopy.tier].en
  }));

  const overflowCrops = bandAssignments
    .filter((b) => b.placedCount === 0)
    .map((b) => ({
      plantId: b.plantId,
      plantName: b.plantName,
      reasonEt: 'Ei mahtunud peenrasse minimaalset taimede vahet või kaaslaste sobivust rikkumata.',
      reasonEn: 'Could not fit without violating minimum plant spacing or companion compatibility.'
    }));

  const beneficialPairs = Array.from(winMap.values());

  const assumptionsEt = [
    `Päikesesuund: põhjaserv on ${northEdge === 'top' ? 'peenra ülemine serv' : 'peenra alumine serv'} (krundi põhjasuuna nurk ${Math.round(northAngleDeg)}°).${isEastWestRotated ? ' Kuna peenar on pööratud ida-lääne teljele, kasutatakse ülemist serva kõrgete taimede varjutuse vältimiseks.' : ''}`,
    'Kõrgusjärjestus (tall-north): kõrged kultuurid (~140–180 cm) paigutatakse põhjaserva, keskmised (~50–85 cm) keskele ja madalad (~15–35 cm) lõunaserva.',
    mode === 'free'
      ? 'Vahekauguste kaitse: vabapaigutuses ei asetata ühtegi taime lähemale kui 95% keskmisest soovituslikust vahest ((vaheA + vaheB) / 2).'
      : 'Ruudustikurežiim: iga 50 cm lahter täidetakse kõrgusrinde ja kaaslastaimede sünergia alusel.',
    ...(skippedOutsideShapeCount > 0
      ? [
          `Kuju ja avade piirang: välistati ${skippedOutsideShapeCount} positsiooni väljaspool peenra kontuuri või sisemistes avades (nt võtmeaugu kompostisüdamik).`
        ]
      : []),
    'Kaaslastaimede optimeerimine põhineb KÜLV botaanilisel teadmusbaasil (METK, EMÜ, RHS, USDA ARS).'
  ];

  const assumptionsEn = [
    `Sun orientation: northern edge mapped to the ${northEdge} side of the bed (yard north angle ${Math.round(northAngleDeg)}°).${isEastWestRotated ? ' Because the yard axis is rotated east-west, the top edge is used as the tall canopy zone.' : ''}`,
    'Tall-north canopy ordering: tall crops (~140–180 cm) occupy the northern band, medium (~50–85 cm) the center, and low (~15–35 cm) the sunny southern edge.',
    mode === 'free'
      ? 'Spacing protection: in Free mode, no two plants are placed closer than 95% of their combined recommended spacing ((spacingA + spacingB) / 2).'
      : 'Grid mode: each 50 cm cell is assigned by canopy height band and companion synergy score.',
    ...(skippedOutsideShapeCount > 0
      ? [
          `Shape & cutout boundaries: excluded ${skippedOutsideShapeCount} candidate position(s) outside the custom bed outline or inside cutout voids.`
        ]
      : []),
    'Companion scoring uses KÜLV botanical rules (METK, EMÜ, RHS, USDA ARS).'
  ];

  const summaryEt = `Paigutatud ${placed.length} taime (${bandAssignments.filter((b) => b.placedCount > 0).length} kultuuri). Loodud ${beneficialPairs.length} toetavat kaaslaspaari, välditud ${avoidedConflictsCount} ebasoodsat naabrust.`;
  const summaryEn = `Placed ${placed.length} plants across ${bandAssignments.filter((b) => b.placedCount > 0).length} crops. Created ${beneficialPairs.length} beneficial companion pairs and avoided ${avoidedConflictsCount} incompatible adjacencies.`;

  return {
    plantings: placed,
    explanation: {
      northEdge,
      northAngleDeg,
      summaryEt,
      summaryEn,
      assumptionsEt,
      assumptionsEn,
      bandAssignments,
      beneficialPairs,
      avoidedConflictsCount,
      remainingConflictsCount,
      overflowCrops
    }
  };
}
