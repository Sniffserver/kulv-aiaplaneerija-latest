import { BedPlantingCell, GardenBed, Plant, SeasonWave, SeasonWaveFilter } from '../types';
import { BedSuccessionSlot, CropProtectionType, EstonianRegionId, SeasonSlot } from '../types/rotation';
import { computeBedPlantingGuides, getPlantingCanvasDimsCm, isBedCmInsideUsableSoil } from './bedPlantingGeometry';
import { computeGeometryMetrics, resolveBedGeometry } from './bedGeometryEngine';
import { CropRotationEngine } from './cropRotationEngine';
import { dayOfYearToMMDD, EstonianFrostEngine, PROTECTION_OFFSETS } from './estonianFrostEngine';
import { getLocalTodayDateStr } from './dateTime';

export const SEASON_WAVES: SeasonWave[] = ['spring', 'summer', 'autumn'];

export type SmartRowPattern = 'orthogonal' | 'staggered';
export type SmartRowFillMode = 'open-soil' | 'replace-wave';

export interface WaveWindowInfo {
  wave: SeasonWave;
  labelEt: string;
  labelEn: string;
  shortLabelEt: string;
  shortLabelEn: string;
  startDoy: number;
  endDoy: number;
  startDate: string; // MM-DD
  endDate: string; // MM-DD
  seasonSlot: SeasonSlot;
}

export interface BedWaveScheduleProfile {
  regionId: EstonianRegionId;
  protectionType: CropProtectionType;
  coverBoostDays: number;
  springFrostDoy: number;
  autumnFrostDoy: number;
  springFrostDate: string;
  autumnFrostDate: string;
  timelineStartDoy: number; // Apr 1 (91)
  timelineEndDoy: number; // Oct 31 (304)
  windows: Record<SeasonWave, WaveWindowInfo>;
}

export interface SmartRowGenerationParams {
  bed: GardenBed;
  plant: Plant;
  pattern: SmartRowPattern;
  targetWave: SeasonWave;
  fillMode?: SmartRowFillMode;
  existingPlantings?: BedPlantingCell[];
  allPlants?: Plant[];
  alignToGroundFurrows?: boolean;
  year?: number;
}

export interface SmartRowGenerationResult {
  allPlantings: BedPlantingCell[];
  addedPlantings: BedPlantingCell[];
  addedCount: number;
  rowCount: number;
  plantsPerRowAvg: number;
  skippedOutsideShape: number;
  skippedOccupied: number;
  densityPerSqm: number;
  alignedToFurrows: boolean;
  effectiveSpacingCm: number;
  effectiveRowSpacingCm: number;
}

export interface NordicSuccessionPreset {
  id: string;
  titleEt: string;
  titleEn: string;
  summaryEt: string;
  summaryEn: string;
  waves: Record<SeasonWave, string>; // plant IDs
}

export interface ThreeWavePresetPlanResult {
  preset: NordicSuccessionPreset;
  plantings: BedPlantingCell[];
  waveCounts: Record<SeasonWave, number>;
  resolvedPlants: Record<SeasonWave, Plant | null>;
  successionSlots: Array<Omit<BedSuccessionSlot, 'id'>>;
  uniqueFamiliesCount: number;
  skippedOutsideShapeTotal: number;
}

export const NORDIC_SUCCESSION_PRESETS: NordicSuccessionPreset[] = [
  {
    id: 'quick_greens_roots',
    titleEt: 'Kiired leht- ja juurviljad',
    titleEn: 'Quick Greens & Roots',
    summaryEt: 'Klassikaline 3-laineline Eesti peenar: varane redis → suvine salat → sügisene spinat (3 eri sugukonda).',
    summaryEn: 'Classic 3-wave Nordic relay: early radish → summer lettuce → autumn spinach (3 distinct plant families).',
    waves: {
      spring: 'redis',
      summer: 'lehtsalat',
      autumn: 'spinat'
    }
  },
  {
    id: 'nitrogen_relay',
    titleEt: 'Mullaviljakuse taastaja',
    titleEn: 'Nitrogen-Fixing Relay',
    summaryEt: 'Kevadine spinat → suvine lämmastikku siduv aeduba → sügisene rukola.',
    summaryEn: 'Spring spinach → summer nitrogen-fixing bush beans → crisp autumn arugula.',
    waves: {
      spring: 'spinat',
      summer: 'aeduba',
      autumn: 'rucola'
    }
  },
  {
    id: 'nordic_hardy_harvest',
    titleEt: 'Kevad-sügisene saagikett',
    titleEn: 'Nordic Hardy Harvest',
    summaryEt: 'Külmakindel kevadine hernes → suvine punapeet → sügisene lehtsalat.',
    summaryEn: 'Cold-hardy spring peas → summer beetroot → cool-season autumn lettuce.',
    waves: {
      spring: 'hernes',
      summer: 'peet',
      autumn: 'lehtsalat'
    }
  },
  {
    id: 'early_greens_roots',
    titleEt: 'Maitsetaimed ja suvised juured',
    titleEn: 'Early Greens & Summer Roots',
    summaryEt: 'Kiire kevadine rukola → suvine aedporgand → hilissügisene aedspinat.',
    summaryEn: 'Fast spring arugula → summer carrots → late-autumn spinach.',
    waves: {
      spring: 'rucola',
      summer: 'porgand',
      autumn: 'spinat'
    }
  }
];

export function resolvePlantingWave(planting: Pick<BedPlantingCell, 'seasonWave'>): SeasonWave {
  return planting.seasonWave || 'summer';
}

export function filterPlantingsByWave(
  plantings: BedPlantingCell[],
  filter: SeasonWaveFilter
): BedPlantingCell[] {
  if (filter === 'all') return plantings;
  return plantings.filter((p) => resolvePlantingWave(p) === filter);
}

export function getWavePlantCounts(plantings: BedPlantingCell[]): Record<SeasonWaveFilter, number> {
  let spring = 0;
  let summer = 0;
  let autumn = 0;
  for (const p of plantings) {
    const w = resolvePlantingWave(p);
    if (w === 'spring') spring += 1;
    else if (w === 'autumn') autumn += 1;
    else summer += 1;
  }
  return {
    all: plantings.length,
    spring,
    summer,
    autumn
  };
}

export function mapBedCoverToProtectionType(coverType: GardenBed['coverType']): CropProtectionType {
  if (coverType === 'greenhouse') return 'greenhouse';
  if (coverType === 'coldFrame') return 'cold_frame';
  if (coverType === 'fleece') return 'fleece';
  return 'none';
}

/**
 * Computes frost-adjusted Spring, Summer, and Autumn growing windows for a bed
 * based on regional Estonian frost dates and the bed's cover protection.
 */
export function computeBedWaveWindows(
  bed: Pick<GardenBed, 'coverType'>,
  regionId: EstonianRegionId = 'central'
): BedWaveScheduleProfile {
  const protectionType = mapBedCoverToProtectionType(bed.coverType);
  const frost = EstonianFrostEngine.getAdjustedFrostDates(regionId, protectionType);
  const offset = PROTECTION_OFFSETS[protectionType];

  // Cold-tolerant spring sowings begin ~3 weeks before adjusted last spring frost
  const springStart = Math.max(85, frost.springFrostDoy - 26);
  const springEnd = Math.min(172, Math.max(springStart + 42, frost.springFrostDoy + 22));

  // Main summer wave overlaps lightly with harvest turnover (+2 days)
  const summerStart = Math.min(180, springEnd + 2);
  const summerEnd = Math.min(242, Math.max(summerStart + 52, frost.autumnFrostDoy - 32));

  // Autumn cool-season wave runs until adjusted frost + cool-crop buffer
  const autumnStart = Math.min(248, summerEnd + 2);
  const autumnEnd = Math.min(312, frost.autumnFrostDoy + 12);

  return {
    regionId,
    protectionType,
    coverBoostDays: offset.springEarlierDays,
    springFrostDoy: frost.springFrostDoy,
    autumnFrostDoy: frost.autumnFrostDoy,
    springFrostDate: frost.springFrostDate,
    autumnFrostDate: frost.autumnFrostDate,
    timelineStartDoy: 85, // Late March / Apr 1 visual edge
    timelineEndDoy: 312, // Early Nov visual edge
    windows: {
      spring: {
        wave: 'spring',
        labelEt: 'Kevadine laine',
        labelEn: 'Spring wave',
        shortLabelEt: 'Kevad',
        shortLabelEn: 'Spring',
        startDoy: springStart,
        endDoy: springEnd,
        startDate: dayOfYearToMMDD(springStart),
        endDate: dayOfYearToMMDD(springEnd),
        seasonSlot: 'early_spring'
      },
      summer: {
        wave: 'summer',
        labelEt: 'Suvine põhilaine',
        labelEn: 'Summer main wave',
        shortLabelEt: 'Suvi',
        shortLabelEn: 'Summer',
        startDoy: summerStart,
        endDoy: summerEnd,
        startDate: dayOfYearToMMDD(summerStart),
        endDate: dayOfYearToMMDD(summerEnd),
        seasonSlot: 'main_crop'
      },
      autumn: {
        wave: 'autumn',
        labelEt: 'Sügisene järellaine',
        labelEn: 'Autumn follow-up',
        shortLabelEt: 'Sügis',
        shortLabelEn: 'Autumn',
        startDoy: autumnStart,
        endDoy: autumnEnd,
        startDate: dayOfYearToMMDD(autumnStart),
        endDate: dayOfYearToMMDD(autumnEnd),
        seasonSlot: 'autumn_late'
      }
    }
  };
}

/**
 * Generates spacing-accurate, shape-aware row plantings for a target seasonal wave.
 * Honors custom polygons, circles, keyhole cutouts, and Ground Bed furrow geometry.
 */
export function generateSmartRowPlantings(params: SmartRowGenerationParams): SmartRowGenerationResult {
  const {
    bed,
    plant,
    pattern,
    targetWave,
    fillMode = 'open-soil',
    existingPlantings = bed.plantings,
    allPlants = [],
    alignToGroundFurrows = true,
    year = new Date().getFullYear()
  } = params;

  const { lengthCm, widthCm } = getPlantingCanvasDimsCm(bed);
  const cols = Math.max(3, Math.round(bed.length / 0.5));
  const rowsGrid = Math.max(2, Math.round(bed.width / 0.5));
  const metrics = computeGeometryMetrics(resolveBedGeometry(bed));
  const guides = computeBedPlantingGuides(bed);

  // Enforce practical interactive marker spacing floor (14cm in-row, 18cm row spacing) so micro-crops stay legible
  const effectiveSpacingCm = Math.max(14, Math.round(plant.spacingCm || 25));
  const effectiveRowSpacingCm = Math.max(18, Math.round(plant.rowSpacingCm || effectiveSpacingCm * 1.25));
  const edgeMarginCm = Math.max(10, Math.min(22, Math.round(effectiveSpacingCm * 0.45)));

  const otherWavePlantings = existingPlantings.filter((p) => resolvePlantingWave(p) !== targetWave);
  const sameWaveExisting =
    fillMode === 'replace-wave'
      ? []
      : existingPlantings.filter((p) => resolvePlantingWave(p) === targetWave);

  // Resolve existing plant positions in cm for overlap checks in open-soil mode
  const occupiedNodes = sameWaveExisting.map((p) => {
    const cx = p.xCm !== undefined ? p.xCm : ((p.gridX + 0.5) / cols) * lengthCm;
    const cy = p.yCm !== undefined ? p.yCm : ((p.gridY + 0.5) / rowsGrid) * widthCm;
    const refPlant = allPlants.find((pl) => pl.id === p.plantId);
    const sp = Math.max(14, refPlant?.spacingCm || 25);
    return { xCm: cx, yCm: cy, spacingCm: sp };
  });

  const candidates: Array<{ xCm: number; yCm: number; rowIndex: number }> = [];
  let alignedToFurrows = false;

  // 1. Align directly to configured Ground Bed furrows when orthogonal + ground bed
  if (
    alignToGroundFurrows &&
    pattern === 'orthogonal' &&
    bed.structure === 'ground' &&
    guides.furrowLines.length > 0
  ) {
    alignedToFurrows = true;
    const isCrosswise = bed.features?.ground?.furrowOrientation === 'crosswise';
    guides.furrowLines.forEach((line, rowIdx) => {
      if (isCrosswise) {
        const xCm = Math.round(line.x1);
        for (let yCm = edgeMarginCm; yCm <= widthCm - edgeMarginCm; yCm += effectiveSpacingCm) {
          candidates.push({ xCm, yCm: Math.round(yCm), rowIndex: rowIdx });
        }
      } else {
        const yCm = Math.round(line.y1);
        for (let xCm = edgeMarginCm; xCm <= lengthCm - edgeMarginCm; xCm += effectiveSpacingCm) {
          candidates.push({ xCm: Math.round(xCm), yCm, rowIndex: rowIdx });
        }
      }
    });
  } else {
    // 2. Standard Orthogonal or Bio-Intensive Staggered (Hexagonal 0.866x row pitch)
    const stepY =
      pattern === 'staggered'
        ? Math.max(16, Math.round(effectiveSpacingCm * 0.866))
        : effectiveRowSpacingCm;
    const stepX = effectiveSpacingCm;

    const usableW = Math.max(0, widthCm - edgeMarginCm * 2);
    const rowCountTarget = Math.max(1, Math.floor(usableW / stepY) + 1);
    const usedSpanY = (rowCountTarget - 1) * stepY;
    const startY = Math.round((widthCm - usedSpanY) / 2);

    for (let r = 0; r < rowCountTarget; r++) {
      const yCm = Math.round(startY + r * stepY);
      if (yCm < 8 || yCm > widthCm - 8) continue;

      const xOffset = pattern === 'staggered' && r % 2 === 1 ? Math.round(stepX / 2) : 0;
      const usableL = Math.max(0, lengthCm - edgeMarginCm * 2 - xOffset);
      const countInRow = Math.max(1, Math.floor(usableL / stepX) + 1);
      const usedSpanX = (countInRow - 1) * stepX;
      const startX = Math.round((lengthCm - usedSpanX) / 2 + (xOffset > 0 ? Math.min(xOffset * 0.25, 6) : 0));

      for (let c = 0; c < countInRow; c++) {
        const xCm = Math.round(startX + c * stepX);
        if (xCm < 8 || xCm > lengthCm - 8) continue;
        candidates.push({ xCm, yCm, rowIndex: r });
      }
    }
  }

  const MAX_MARKERS_PER_WAVE = 64;
  const dateAdded = getLocalTodayDateStr();
  const addedPlantings: BedPlantingCell[] = [];
  const usedRows = new Set<number>();
  let skippedOutsideShape = 0;
  let skippedOccupied = 0;

  for (const cand of candidates) {
    if (addedPlantings.length >= MAX_MARKERS_PER_WAVE) break;

    if (!isBedCmInsideUsableSoil(bed, cand.xCm, cand.yCm)) {
      skippedOutsideShape += 1;
      continue;
    }

    const clashesExisting = occupiedNodes.some((occ) => {
      const minClearance = ((occ.spacingCm + effectiveSpacingCm) / 2) * 0.85;
      return Math.hypot(occ.xCm - cand.xCm, occ.yCm - cand.yCm) < minClearance;
    });
    if (clashesExisting) {
      skippedOccupied += 1;
      continue;
    }

    const gridX = Math.max(0, Math.min(cols - 1, Math.floor((cand.xCm / lengthCm) * cols)));
    const gridY = Math.max(0, Math.min(rowsGrid - 1, Math.floor((cand.yCm / widthCm) * rowsGrid)));

    addedPlantings.push({
      id: `row_${targetWave}_${bed.id}_${cand.xCm}_${cand.yCm}_${plant.id}`,
      bedId: bed.id,
      plantId: plant.id,
      plantName: plant.name,
      plantIcon: plant.icon,
      gridX,
      gridY,
      xCm: cand.xCm,
      yCm: cand.yCm,
      placementMode: 'free',
      seasonWave: targetWave,
      year,
      dateAdded
    });
    usedRows.add(cand.rowIndex);
  }

  const allPlantings = [...otherWavePlantings, ...sameWaveExisting, ...addedPlantings];
  const rowCount = usedRows.size;
  const plantsPerRowAvg = rowCount > 0 ? Math.round((addedPlantings.length / rowCount) * 10) / 10 : 0;
  const densityPerSqm =
    metrics.netAreaM2 > 0 ? Math.round((addedPlantings.length / metrics.netAreaM2) * 10) / 10 : 0;

  return {
    allPlantings,
    addedPlantings,
    addedCount: addedPlantings.length,
    rowCount,
    plantsPerRowAvg,
    skippedOutsideShape,
    skippedOccupied,
    densityPerSqm,
    alignedToFurrows,
    effectiveSpacingCm,
    effectiveRowSpacingCm
  };
}

/**
 * Generates a full 3-wave (Spring -> Summer -> Autumn) succession layout for a bed
 * from a curated Nordic preset, plus matching CropRotationStore succession slots.
 */
export function buildThreeWavePresetPlan(params: {
  bed: GardenBed;
  preset: NordicSuccessionPreset;
  allPlants: Plant[];
  regionId?: EstonianRegionId;
  pattern?: SmartRowPattern;
  year?: number;
  language?: 'et' | 'en';
}): ThreeWavePresetPlanResult {
  const {
    bed,
    preset,
    allPlants,
    regionId = 'central',
    pattern = 'orthogonal',
    year = new Date().getFullYear(),
    language = 'et'
  } = params;

  const schedule = computeBedWaveWindows(bed, regionId);
  const resolvedPlants: Record<SeasonWave, Plant | null> = {
    spring: allPlants.find((p) => p.id === preset.waves.spring) || null,
    summer: allPlants.find((p) => p.id === preset.waves.summer) || null,
    autumn: allPlants.find((p) => p.id === preset.waves.autumn) || null
  };

  let combinedPlantings: BedPlantingCell[] = [];
  const waveCounts: Record<SeasonWave, number> = { spring: 0, summer: 0, autumn: 0 };
  const successionSlots: Array<Omit<BedSuccessionSlot, 'id'>> = [];
  const families = new Set<string>();
  let skippedOutsideShapeTotal = 0;

  for (const wave of SEASON_WAVES) {
    const plant = resolvedPlants[wave];
    if (!plant) continue;

    const gen = generateSmartRowPlantings({
      bed,
      plant,
      pattern,
      targetWave: wave,
      fillMode: 'replace-wave',
      existingPlantings: combinedPlantings,
      allPlants,
      year
    });

    combinedPlantings = gen.allPlantings;
    waveCounts[wave] = gen.addedCount;
    skippedOutsideShapeTotal += gen.skippedOutsideShape;

    const family = CropRotationEngine.resolveFamilyId(plant);
    families.add(family);
    const guild = CropRotationEngine.resolveGuild(plant);
    const win = schedule.windows[wave];

    successionSlots.push({
      bedId: bed.id,
      year,
      seasonSlot: win.seasonSlot,
      plantId: plant.id,
      plantName: plant.name,
      plantNameEn: plant.nameEn,
      plantIcon: plant.icon,
      botanicalFamily: family,
      guild,
      sowDate: win.startDate,
      harvestDate: win.endDate,
      daysToMaturity: plant.daysToMaturity || 50,
      protectionType: schedule.protectionType,
      notes: language === 'en' ? preset.titleEn : preset.titleEt
    });
  }

  return {
    preset,
    plantings: combinedPlantings,
    waveCounts,
    resolvedPlants,
    successionSlots,
    uniqueFamiliesCount: families.size,
    skippedOutsideShapeTotal
  };
}
