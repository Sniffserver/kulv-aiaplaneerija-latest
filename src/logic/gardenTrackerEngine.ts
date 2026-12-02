import {
  BedGeometry,
  BedStructure,
  GardenBed,
  Plant,
  SeasonWave
} from '../types';
import { EstonianRegionId } from '../types/rotation';
import { calculateBedVolumes, resolveComposableBed } from './bedConstructionEngine';
import { resolvePlantingWave } from './bedRowPlantingEngine';
import {
  buildSeedShoppingReport,
  SeedActionScheduleItem,
  SeedActionType
} from './seedTransplantShoppingEngine';

export type BedTrackerFilter = 'all' | 'planted' | 'empty' | 'covered';
export type BedTrackerSort = 'name' | 'area' | 'next_action';
export type BedReadinessStatus = 'empty' | 'partial' | 'multi_wave';

export interface BedWaveProgress {
  wave: SeasonWave;
  cellCount: number;
  uniqueCropCount: number;
  cropIcons: string[];
  cropNamesEt: string[];
  cropNamesEn: string[];
}

export interface BedTrackerNextAction {
  actionType: SeedActionType;
  doy: number;
  labelEt: string;
  labelEn: string;
  plantName: string;
  plantNameEn: string;
  plantIcon: string;
}

export interface BedTrackerSummary {
  bedId: string;
  bedName: string;
  structure: BedStructure;
  structureLabelEt: string;
  structureLabelEn: string;
  coverType: GardenBed['coverType'];
  coverLabelEt: string;
  coverLabelEn: string;
  geometry: BedGeometry;
  boundingWidthM: number;
  boundingLengthM: number;
  netAreaM2: number;
  cutoutAreaM2: number;
  cutoutCount: number;
  totalVolumeLiters: number;
  totalVolumeM3: number;
  totalPlantings: number;
  uniqueCropNamesEt: string[];
  uniqueCropNamesEn: string[];
  activeWaveCount: number;
  status: BedReadinessStatus;
  waves: Record<SeasonWave, BedWaveProgress>;
  nextAction: BedTrackerNextAction | null;
  irrigationEnabled: boolean;
  sunHours: number;
}

export interface GardenTrackerSnapshot {
  bedCount: number;
  plantedBedCount: number;
  emptyBedCount: number;
  coveredBedCount: number;
  totalNetAreaM2: number;
  totalSoilLiters: number;
  totalSoilM3: number;
  totalPlantsPlanned: number;
  totalSeedPackets: number;
  totalSeedlingPlugs: number;
  waveTotals: Record<SeasonWave, number>;
  nextYardAction: (BedTrackerNextAction & { bedId: string; bedName: string }) | null;
  upcomingYardActions: SeedActionScheduleItem[];
  beds: BedTrackerSummary[];
}

const STRUCTURE_LABELS: Record<BedStructure, { et: string; en: string }> = {
  ground: { et: 'Maapinnapeenar', en: 'Ground Bed' },
  raised: { et: 'Kõrgpeenar', en: 'Raised Bed' },
  mound: { et: 'Kühmpeenar', en: 'Mounded Bed' },
  tall: { et: 'Jalgadel kõrge', en: 'Tall / Elevated' },
  terraced: { et: 'Terrasspeenar', en: 'Terraced / Contour' },
  perennial: { et: 'Püsipeenar', en: 'Perennial Bed' },
  container: { et: 'Konteiner / pott', en: 'Container' },
  vertical: { et: 'Vertikaalpeenar', en: 'Vertical Bed' }
};

const COVER_LABELS: Record<GardenBed['coverType'], { et: string; en: string }> = {
  none: { et: 'Avamaa', en: 'Open Air' },
  coldFrame: { et: 'Külmraam', en: 'Cold Frame' },
  greenhouse: { et: 'Kasvuhoone', en: 'Greenhouse' },
  fleece: { et: 'Katteloor', en: 'Frost Fleece' }
};

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

/**
 * Builds a single authoritative Garden Tracker snapshot composing geometry,
 * construction soil volumes, 3-wave plantings, and frost-adjusted seed actions.
 */
export function buildGardenTrackerSnapshot(params: {
  beds: GardenBed[];
  allPlants: Plant[];
  regionId?: EstonianRegionId;
  year?: number;
}): GardenTrackerSnapshot {
  const { beds, allPlants, regionId = 'north_coast', year = new Date().getFullYear() } = params;
  const plantMap = new Map<string, Plant>(allPlants.map((p) => [p.id, p]));

  const seedReport = buildSeedShoppingReport({
    beds,
    allPlants,
    regionId,
    year,
    scope: 'yard',
    bufferPct: 20
  });

  // Group schedule items by bedId (already sorted ascending by DOY)
  const earliestByBed = new Map<string, SeedActionScheduleItem>();
  for (const step of seedReport.schedule) {
    if (!earliestByBed.has(step.bedId)) {
      earliestByBed.set(step.bedId, step);
    }
  }

  let plantedBedCount = 0;
  let emptyBedCount = 0;
  let coveredBedCount = 0;
  let totalNetAreaM2 = 0;
  let totalSoilLiters = 0;
  const waveTotals: Record<SeasonWave, number> = { spring: 0, summer: 0, autumn: 0 };

  const summaries: BedTrackerSummary[] = beds.map((bed) => {
    const spec = resolveComposableBed(bed);
    const vol = calculateBedVolumes(spec);
    const cutoutCount = (spec.geometry.holes || []).filter((h) => h.length >= 3).length;

    const waveBuckets: Record<
      SeasonWave,
      {
        cellCount: number;
        cropIds: Set<string>;
        icons: string[];
        namesEt: string[];
        namesEn: string[];
      }
    > = {
      spring: { cellCount: 0, cropIds: new Set(), icons: [], namesEt: [], namesEn: [] },
      summer: { cellCount: 0, cropIds: new Set(), icons: [], namesEt: [], namesEn: [] },
      autumn: { cellCount: 0, cropIds: new Set(), icons: [], namesEt: [], namesEn: [] }
    };

    const allCropNamesEt = new Set<string>();
    const allCropNamesEn = new Set<string>();

    for (const cell of bed.plantings || []) {
      const wave = resolvePlantingWave(cell);
      const bucket = waveBuckets[wave];
      bucket.cellCount += 1;
      waveTotals[wave] += 1;

      const catalog = plantMap.get(cell.plantId);
      const nameEt = catalog?.name || cell.plantName || cell.plantId;
      const nameEn = catalog?.nameEn || nameEt;
      const icon = catalog?.icon || cell.plantIcon || '🌱';

      allCropNamesEt.add(nameEt);
      allCropNamesEn.add(nameEn);

      if (!bucket.cropIds.has(cell.plantId)) {
        bucket.cropIds.add(cell.plantId);
        bucket.icons.push(icon);
        bucket.namesEt.push(nameEt);
        bucket.namesEn.push(nameEn);
      }
    }

    const waves: Record<SeasonWave, BedWaveProgress> = {
      spring: {
        wave: 'spring',
        cellCount: waveBuckets.spring.cellCount,
        uniqueCropCount: waveBuckets.spring.cropIds.size,
        cropIcons: waveBuckets.spring.icons,
        cropNamesEt: waveBuckets.spring.namesEt,
        cropNamesEn: waveBuckets.spring.namesEn
      },
      summer: {
        wave: 'summer',
        cellCount: waveBuckets.summer.cellCount,
        uniqueCropCount: waveBuckets.summer.cropIds.size,
        cropIcons: waveBuckets.summer.icons,
        cropNamesEt: waveBuckets.summer.namesEt,
        cropNamesEn: waveBuckets.summer.namesEn
      },
      autumn: {
        wave: 'autumn',
        cellCount: waveBuckets.autumn.cellCount,
        uniqueCropCount: waveBuckets.autumn.cropIds.size,
        cropIcons: waveBuckets.autumn.icons,
        cropNamesEt: waveBuckets.autumn.namesEt,
        cropNamesEn: waveBuckets.autumn.namesEn
      }
    };

    const activeWaveCount = (['spring', 'summer', 'autumn'] as SeasonWave[]).filter(
      (w) => waves[w].cellCount > 0
    ).length;

    const totalPlantings = (bed.plantings || []).length;
    const status: BedReadinessStatus =
      totalPlantings === 0 ? 'empty' : activeWaveCount >= 2 ? 'multi_wave' : 'partial';

    if (totalPlantings > 0) plantedBedCount += 1;
    else emptyBedCount += 1;
    if (spec.coverType !== 'none') coveredBedCount += 1;

    totalNetAreaM2 += spec.metrics.netAreaM2;
    totalSoilLiters += vol.totalVolumeLiters;

    const nextStep = earliestByBed.get(bed.id);
    const nextAction: BedTrackerNextAction | null = nextStep
      ? {
          actionType: nextStep.actionType,
          doy: nextStep.actionDate.doy,
          labelEt: nextStep.actionDate.labelEt,
          labelEn: nextStep.actionDate.labelEn,
          plantName: nextStep.plantName,
          plantNameEn: nextStep.plantNameEn,
          plantIcon: nextStep.plantIcon
        }
      : null;

    const structureMeta = STRUCTURE_LABELS[spec.structure] || STRUCTURE_LABELS.raised;
    const coverMeta = COVER_LABELS[spec.coverType] || COVER_LABELS.none;

    return {
      bedId: bed.id,
      bedName: bed.name || structureMeta.et,
      structure: spec.structure,
      structureLabelEt: structureMeta.et,
      structureLabelEn: structureMeta.en,
      coverType: spec.coverType,
      coverLabelEt: coverMeta.et,
      coverLabelEn: coverMeta.en,
      geometry: spec.geometry,
      boundingWidthM: spec.metrics.boundingWidthM,
      boundingLengthM: spec.metrics.boundingLengthM,
      netAreaM2: round2(spec.metrics.netAreaM2),
      cutoutAreaM2: round2(spec.metrics.holesAreaM2),
      cutoutCount,
      totalVolumeLiters: Math.round(vol.totalVolumeLiters),
      totalVolumeM3: round2(vol.totalVolumeM3),
      totalPlantings,
      uniqueCropNamesEt: Array.from(allCropNamesEt),
      uniqueCropNamesEn: Array.from(allCropNamesEn),
      activeWaveCount,
      status,
      waves,
      nextAction,
      irrigationEnabled: Boolean(spec.features.irrigationEnabled),
      sunHours: bed.calculatedSunHours || 0
    };
  });

  const firstYardStep = seedReport.schedule[0];
  const nextYardAction = firstYardStep
    ? {
        actionType: firstYardStep.actionType,
        doy: firstYardStep.actionDate.doy,
        labelEt: firstYardStep.actionDate.labelEt,
        labelEn: firstYardStep.actionDate.labelEn,
        plantName: firstYardStep.plantName,
        plantNameEn: firstYardStep.plantNameEn,
        plantIcon: firstYardStep.plantIcon,
        bedId: firstYardStep.bedId,
        bedName: firstYardStep.bedName
      }
    : null;

  const roundedSoilLiters = Math.round(totalSoilLiters);

  return {
    bedCount: beds.length,
    plantedBedCount,
    emptyBedCount,
    coveredBedCount,
    totalNetAreaM2: round2(totalNetAreaM2),
    totalSoilLiters: roundedSoilLiters,
    totalSoilM3: round2(roundedSoilLiters / 1000),
    totalPlantsPlanned: seedReport.totalPlants,
    totalSeedPackets: seedReport.totalSeedPackets,
    totalSeedlingPlugs: seedReport.totalSeedlingPlugs,
    waveTotals,
    nextYardAction,
    upcomingYardActions: seedReport.schedule,
    beds: summaries
  };
}

/**
 * Filters and sorts bed tracker summaries by readiness filter, bilingual query, and sort order.
 */
export function filterAndSortBedSummaries(
  items: BedTrackerSummary[],
  options: {
    filter: BedTrackerFilter;
    query: string;
    sort: BedTrackerSort;
  }
): BedTrackerSummary[] {
  const q = options.query.trim().toLowerCase();

  const filtered = items.filter((item) => {
    if (options.filter === 'planted' && item.totalPlantings === 0) return false;
    if (options.filter === 'empty' && item.totalPlantings > 0) return false;
    if (options.filter === 'covered' && item.coverType === 'none') return false;

    if (!q) return true;
    const haystack = [
      item.bedName,
      item.structureLabelEt,
      item.structureLabelEn,
      item.coverLabelEt,
      item.coverLabelEn,
      ...item.uniqueCropNamesEt,
      ...item.uniqueCropNamesEn
    ]
      .join(' ')
      .toLowerCase();

    return haystack.includes(q);
  });

  return [...filtered].sort((a, b) => {
    if (options.sort === 'area') {
      return b.netAreaM2 - a.netAreaM2 || a.bedName.localeCompare(b.bedName);
    }
    if (options.sort === 'next_action') {
      const aDoy = a.nextAction?.doy ?? 999;
      const bDoy = b.nextAction?.doy ?? 999;
      return aDoy - bDoy || a.bedName.localeCompare(b.bedName);
    }
    return a.bedName.localeCompare(b.bedName);
  });
}
