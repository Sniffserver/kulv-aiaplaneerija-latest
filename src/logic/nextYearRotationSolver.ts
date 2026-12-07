/**
 * Next-Year Bed Cloning & Auto-Rotation Solver for KÜLV.
 * Deterministically evaluates multi-year botanical family break rules (3–4 years),
 * nitrogen-fixer -> heavy-feeder synergies, open-bed crop swaps, and single-greenhouse
 * soil-refresh guidance to propose conflict-free next-season bed plans.
 */

import { GardenBed, Plant } from '../types';
import {
  AgronomicGuild,
  BedSuccessionSlot,
  BedYearHistoryRecord,
  BotanicalFamilyId,
  CropProtectionType
} from '../types/rotation';
import { BOTANICAL_FAMILY_DETAILS, CropRotationEngine } from './cropRotationEngine';
import {
  buildSeasonArchivePayloads,
  rankNextSeasonRecommendations,
  resolveBedCropsForYear,
  RotationAuditCrop
} from './yardRotationAuditEngine';

export type NextYearRotationStrategy = 'auto_rotate' | 'clone_layout';
export type BedAssignmentStrategy =
  | 'swapped'
  | 'recommended'
  | 'greenhouse_alternate'
  | 'cloned'
  | 'fallow';

export interface BedRotationCandidateOption {
  id: string;
  plantId: string | null;
  plantName: string;
  plantNameEn: string;
  plantIcon: string;
  family: BotanicalFamilyId;
  guild: AgronomicGuild;
  isFallow?: boolean;
  sourceBedId?: string;
  sourceBedName?: string;
  conflictCount: number;
  hasNitrogenSynergy: boolean;
  reasonEt: string;
  reasonEn: string;
  strategy: BedAssignmentStrategy;
}

export interface NextYearBedProposal {
  bedId: string;
  bedName: string;
  isGreenhouse: boolean;
  sourceCrops: RotationAuditCrop[];
  sourceFamilies: BotanicalFamilyId[];
  selectedOptionId: string;
  selectedOption: BedRotationCandidateOption;
  options: BedRotationCandidateOption[];
  greenhouseSoilNoteEt?: string;
  greenhouseSoilNoteEn?: string;
}

export interface NextYearRotationPlan {
  sourceYear: number;
  targetYear: number;
  strategy: NextYearRotationStrategy;
  proposals: NextYearBedProposal[];
  totalBeds: number;
  conflictBedsCount: number;
  rotatedBedsCount: number;
  synergyBedsCount: number;
  fallowBedsCount: number;
  archivePayloads: BedYearHistoryRecord[];
}

function isBedGreenhouse(bed: GardenBed): boolean {
  return bed.type === 'greenhouse' || bed.coverType === 'greenhouse';
}

function evaluateCandidateAgainstHistory(params: {
  family: BotanicalFamilyId;
  guild: AgronomicGuild;
  targetYear: number;
  bedHistory: BedYearHistoryRecord[];
}): {
  conflictCount: number;
  yearsSinceLastGrown: number | null;
  minBreakYears: number;
  hasNitrogenSynergy: boolean;
} {
  const { family, guild, targetYear, bedHistory } = params;
  const info = BOTANICAL_FAMILY_DETAILS[family];
  const minBreakYears = info?.minimumRotationYears ?? 3;

  const sortedHistory = [...bedHistory]
    .filter((r) => r.year < targetYear && r.plantings.length > 0)
    .sort((a, b) => b.year - a.year);

  const matchingRec = sortedHistory.find((r) => r.plantings.some((p) => p.family === family));
  const yearsSinceLastGrown = matchingRec ? targetYear - matchingRec.year : null;
  const conflictCount =
    family !== 'Other' && yearsSinceLastGrown !== null && yearsSinceLastGrown < minBreakYears ? 1 : 0;

  const prevYearRecord = sortedHistory[0] || null;
  const hadLegumeLastYear = Boolean(
    prevYearRecord?.plantings.some((p) => p.guild === 'nitrogen_fixer' || p.family === 'Fabaceae')
  );
  const hadHeavyLastYear = Boolean(
    prevYearRecord?.plantings.some((p) => p.guild === 'heavy_feeder')
  );

  const hasNitrogenSynergy =
    conflictCount === 0 &&
    ((hadLegumeLastYear && guild === 'heavy_feeder') ||
      (hadHeavyLastYear && guild === 'nitrogen_fixer'));

  return {
    conflictCount,
    yearsSinceLastGrown,
    minBreakYears,
    hasNitrogenSynergy
  };
}

function buildBedHistoryThroughSourceYear(
  bedId: string,
  sourceYear: number,
  sourceCrops: RotationAuditCrop[],
  historyRecords: BedYearHistoryRecord[]
): BedYearHistoryRecord[] {
  const existing = historyRecords.filter((r) => r.bedId === bedId && r.year !== sourceYear);
  if (sourceCrops.length === 0) {
    return existing;
  }
  return [
    ...existing,
    {
      bedId,
      year: sourceYear,
      plantings: sourceCrops.map((c) => ({
        plantId: c.plantId,
        plantName: c.plantName,
        plantNameEn: c.plantNameEn,
        plantIcon: c.plantIcon,
        family: c.family,
        guild: c.guild
      }))
    }
  ];
}

export function buildNextYearRotationPlan(params: {
  beds: GardenBed[];
  allPlants: Plant[];
  successionSlots: BedSuccessionSlot[];
  historyRecords: BedYearHistoryRecord[];
  sourceYear: number;
  targetYear?: number;
  strategy?: NextYearRotationStrategy;
  overrides?: Record<string, string>;
  currentSeasonYear?: number;
}): NextYearRotationPlan {
  const {
    beds,
    allPlants,
    successionSlots,
    historyRecords,
    sourceYear,
    targetYear = sourceYear + 1,
    strategy = 'auto_rotate',
    overrides = {},
    currentSeasonYear = sourceYear
  } = params;

  const plantById = new Map<string, Plant>(allPlants.map((p) => [p.id, p]));
  const greenhouseCount = beds.filter(isBedGreenhouse).length;

  // Resolve source-year crops and full history per bed
  const bedContextMap = new Map<
    string,
    {
      bed: GardenBed;
      isGreenhouse: boolean;
      sourceCrops: RotationAuditCrop[];
      primarySourceCrop: RotationAuditCrop | null;
      historyThroughSource: BedYearHistoryRecord[];
    }
  >();

  for (const bed of beds) {
    const sourceCrops = resolveBedCropsForYear(
      bed,
      sourceYear,
      successionSlots,
      allPlants,
      currentSeasonYear
    );
    const historyThroughSource = buildBedHistoryThroughSourceYear(
      bed.id,
      sourceYear,
      sourceCrops,
      historyRecords
    );
    bedContextMap.set(bed.id, {
      bed,
      isGreenhouse: isBedGreenhouse(bed),
      sourceCrops,
      primarySourceCrop: sourceCrops[0] || null,
      historyThroughSource
    });
  }

  // Pass 1: Compute conflict-free bed-to-bed swaps among open-air beds that have active crops
  const openPlantedBeds = beds.filter((b) => {
    const ctx = bedContextMap.get(b.id);
    return ctx && !ctx.isGreenhouse && ctx.primarySourceCrop !== null;
  });

  const swapAssignment = new Map<string, { fromBedId: string; fromBedName: string; crop: RotationAuditCrop; score: number }>();

  if (openPlantedBeds.length >= 2) {
    const usedSourceBedIds = new Set<string>();
    // Sort target beds by most constrained history first so harder beds get safe swaps first
    const orderedTargets = [...openPlantedBeds].sort((a, b) => {
      const aHist = bedContextMap.get(a.id)?.historyThroughSource.length ?? 0;
      const bHist = bedContextMap.get(b.id)?.historyThroughSource.length ?? 0;
      return bHist - aHist;
    });

    for (const targetBed of orderedTargets) {
      const targetCtx = bedContextMap.get(targetBed.id);
      if (!targetCtx) continue;

      let bestCandidate: {
        fromBedId: string;
        fromBedName: string;
        crop: RotationAuditCrop;
        score: number;
      } | null = null;

      for (const donorBed of openPlantedBeds) {
        if (donorBed.id === targetBed.id || usedSourceBedIds.has(donorBed.id)) continue;
        const donorCtx = bedContextMap.get(donorBed.id);
        const donorCrop = donorCtx?.primarySourceCrop;
        if (!donorCrop) continue;

        const evalRes = evaluateCandidateAgainstHistory({
          family: donorCrop.family,
          guild: donorCrop.guild,
          targetYear,
          bedHistory: targetCtx.historyThroughSource
        });

        // Only accept conflict-free swaps in Pass 1
        if (evalRes.conflictCount > 0) continue;

        let score = 40;
        if (evalRes.hasNitrogenSynergy) score += 35;
        if (evalRes.yearsSinceLastGrown === null) score += 10;

        if (!bestCandidate || score > bestCandidate.score) {
          bestCandidate = {
            fromBedId: donorBed.id,
            fromBedName: donorBed.name,
            crop: donorCrop,
            score
          };
        }
      }

      if (bestCandidate) {
        usedSourceBedIds.add(bestCandidate.fromBedId);
        swapAssignment.set(targetBed.id, bestCandidate);
      }
    }
  }

  // Pass 2: Build complete per-bed proposals and selectable alternatives
  const proposals: NextYearBedProposal[] = beds.map((bed) => {
    const ctx = bedContextMap.get(bed.id)!;
    const { sourceCrops, primarySourceCrop, historyThroughSource, isGreenhouse } = ctx;
    const sourceFamilies = Array.from(new Set(sourceCrops.map((c) => c.family)));

    const options: BedRotationCandidateOption[] = [];
    const seenOptionKeys = new Set<string>();

    const pushOption = (opt: BedRotationCandidateOption) => {
      const key = `${opt.strategy}:${opt.plantId || 'fallow'}:${opt.family}`;
      if (seenOptionKeys.has(key)) return;
      seenOptionKeys.add(key);
      options.push(opt);
    };

    // Option A: Bed-to-bed swap (open beds)
    const assignedSwap = swapAssignment.get(bed.id);
    if (assignedSwap) {
      const swapEval = evaluateCandidateAgainstHistory({
        family: assignedSwap.crop.family,
        guild: assignedSwap.crop.guild,
        targetYear,
        bedHistory: historyThroughSource
      });
      const catalogPlant = plantById.get(assignedSwap.crop.plantId);
      const famInfo = BOTANICAL_FAMILY_DETAILS[assignedSwap.crop.family];
      pushOption({
        id: `swap-${bed.id}-${assignedSwap.crop.plantId}`,
        plantId: assignedSwap.crop.plantId,
        plantName: assignedSwap.crop.plantName,
        plantNameEn: assignedSwap.crop.plantNameEn || catalogPlant?.nameEn || assignedSwap.crop.plantName,
        plantIcon: assignedSwap.crop.plantIcon || catalogPlant?.icon || '🌱',
        family: assignedSwap.crop.family,
        guild: assignedSwap.crop.guild,
        sourceBedId: assignedSwap.fromBedId,
        sourceBedName: assignedSwap.fromBedName,
        conflictCount: swapEval.conflictCount,
        hasNitrogenSynergy: swapEval.hasNitrogenSynergy,
        reasonEt: swapEval.hasNitrogenSynergy
          ? `Ümber tõstetud peenralt "${assignedSwap.fromBedName}" — ${famInfo?.nameEt || assignedSwap.crop.family} puhkeaeg on täidetud ja annab lämmastikusünergia.`
          : `Ümber tõstetud peenralt "${assignedSwap.fromBedName}" — hoiab ${famInfo?.nameEt || assignedSwap.crop.family} sugukonna konfliktivabana.`,
        reasonEn: swapEval.hasNitrogenSynergy
          ? `Rotated from "${assignedSwap.fromBedName}" — ${famInfo?.nameEn || assignedSwap.crop.family} break clear with nitrogen synergy.`
          : `Rotated from "${assignedSwap.fromBedName}" — preserves your crop mix with a clean ${famInfo?.nameEn || assignedSwap.crop.family} break.`,
        strategy: 'swapped'
      });
    }

    // Option B: Ranked safe Nordic catalog recommendations
    const rankedRecs = rankNextSeasonRecommendations({
      bed,
      targetYear,
      historyThroughActiveYear: historyThroughSource,
      allPlants,
      limitFamilies: 4,
      plantsPerFamily: 1
    });

    for (const rec of rankedRecs) {
      const topPlant = rec.plants[0];
      if (!topPlant) continue;
      const evalRes = evaluateCandidateAgainstHistory({
        family: rec.family,
        guild: rec.guild,
        targetYear,
        bedHistory: historyThroughSource
      });
      const isGhAlt = isGreenhouse && sourceFamilies.length > 0 && !sourceFamilies.includes(rec.family);
      pushOption({
        id: `rec-${bed.id}-${rec.family}-${topPlant.id}`,
        plantId: topPlant.id,
        plantName: topPlant.name,
        plantNameEn: topPlant.nameEn || topPlant.name,
        plantIcon: topPlant.icon || '🌱',
        family: rec.family,
        guild: rec.guild,
        conflictCount: evalRes.conflictCount,
        hasNitrogenSynergy: evalRes.hasNitrogenSynergy,
        reasonEt: rec.reasonEt,
        reasonEn: rec.reasonEn,
        strategy: isGhAlt ? 'greenhouse_alternate' : 'recommended'
      });
    }

    // Option C: Keep / clone current source-year crop
    if (primarySourceCrop) {
      const cloneEval = evaluateCandidateAgainstHistory({
        family: primarySourceCrop.family,
        guild: primarySourceCrop.guild,
        targetYear,
        bedHistory: historyThroughSource
      });
      const catalogPlant = plantById.get(primarySourceCrop.plantId);
      const famInfo = BOTANICAL_FAMILY_DETAILS[primarySourceCrop.family];
      pushOption({
        id: `clone-${bed.id}-${primarySourceCrop.plantId}`,
        plantId: primarySourceCrop.plantId,
        plantName: primarySourceCrop.plantName,
        plantNameEn: primarySourceCrop.plantNameEn || catalogPlant?.nameEn || primarySourceCrop.plantName,
        plantIcon: primarySourceCrop.plantIcon || catalogPlant?.icon || '🌱',
        family: primarySourceCrop.family,
        guild: primarySourceCrop.guild,
        conflictCount: cloneEval.conflictCount,
        hasNitrogenSynergy: cloneEval.hasNitrogenSynergy,
        reasonEt:
          cloneEval.conflictCount > 0
            ? `Kordab sama sugukonda (${famInfo?.nameEt || primarySourceCrop.family}) — soovitatav paus on ${cloneEval.minBreakYears} aastat.`
            : `Säilitab ${sourceYear}. aasta kultuuri ilma tuvastatud konfliktita.`,
        reasonEn:
          cloneEval.conflictCount > 0
            ? `Repeats ${famInfo?.nameEn || primarySourceCrop.family} in the same bed — ${cloneEval.minBreakYears}-year break recommended.`
            : `Keeps your ${sourceYear} crop with no recorded rotation break conflict.`,
        strategy: 'cloned'
      });
    }

    // Option D: Green manure / Fallow rest option
    pushOption({
      id: `fallow-${bed.id}`,
      plantId: null,
      plantName: 'Haljasväetis / puhkeaasta (keeritspea)',
      plantNameEn: 'Cover crop / soil rest (phacelia)',
      plantIcon: '🌾',
      family: 'Other',
      guild: 'cover_crop',
      isFallow: true,
      conflictCount: 0,
      hasNitrogenSynergy: false,
      reasonEt: 'Annab mullale taastumisaasta, parandab struktuuri ja toidab tolmeldajaid.',
      reasonEn: 'Rests the soil, builds organic matter, and supports pollinators without adding disease pressure.',
      strategy: 'fallow'
    });

    // Pick default option according to strategy
    let defaultOption: BedRotationCandidateOption;
    if (strategy === 'clone_layout') {
      defaultOption =
        options.find((o) => o.strategy === 'cloned') ||
        options.find((o) => o.conflictCount === 0) ||
        options[0];
    } else {
      // auto_rotate: prefer conflict-free swap -> conflict-free greenhouse alternate -> conflict-free recommendation -> fallow
      defaultOption =
        options.find((o) => o.strategy === 'swapped' && o.conflictCount === 0) ||
        options.find((o) => o.strategy === 'greenhouse_alternate' && o.conflictCount === 0) ||
        options.find((o) => o.strategy === 'recommended' && o.conflictCount === 0) ||
        options.find((o) => o.conflictCount === 0) ||
        options[0];
    }

    const overrideId = overrides[bed.id];
    const selectedOption =
      (overrideId ? options.find((o) => o.id === overrideId) : undefined) || defaultOption;

    const needsSingleGreenhouseNote = isGreenhouse && greenhouseCount === 1;

    return {
      bedId: bed.id,
      bedName: bed.name,
      isGreenhouse,
      sourceCrops,
      sourceFamilies,
      selectedOptionId: selectedOption.id,
      selectedOption,
      options,
      greenhouseSoilNoteEt: needsSingleGreenhouseNote
        ? 'Ainsa kasvuhoone puhul vaheta tomat/paprika võimalusel kurgi või ubade vastu ja värskenda kevadel 5–10 cm pealmist kompostikihti.'
        : undefined,
      greenhouseSoilNoteEn: needsSingleGreenhouseNote
        ? 'With a single greenhouse, alternate nightshades with cucumbers or beans where possible and refresh the top 5–10 cm with compost in spring.'
        : undefined
    };
  });

  const conflictBedsCount = proposals.filter((p) => p.selectedOption.conflictCount > 0).length;
  const fallowBedsCount = proposals.filter((p) => p.selectedOption.isFallow).length;
  const synergyBedsCount = proposals.filter((p) => p.selectedOption.hasNitrogenSynergy).length;
  const rotatedBedsCount = proposals.filter(
    (p) =>
      !p.selectedOption.isFallow &&
      p.selectedOption.strategy !== 'cloned'
  ).length;

  const archivePayloads = buildSeasonArchivePayloads({
    beds,
    year: sourceYear,
    successionSlots,
    allPlants,
    currentSeasonYear
  });

  return {
    sourceYear,
    targetYear,
    strategy,
    proposals,
    totalBeds: beds.length,
    conflictBedsCount,
    rotatedBedsCount,
    synergyBedsCount,
    fallowBedsCount,
    archivePayloads
  };
}

/**
 * Converts a finalized NextYearRotationPlan into target-year BedSuccessionSlot payloads
 * ready to persist into the CropRotationStore.
 */
export function buildTargetYearSuccessionSlots(
  plan: NextYearRotationPlan,
  allPlants: Plant[],
  defaultProtection: CropProtectionType = 'none'
): Omit<BedSuccessionSlot, 'id'>[] {
  const plantById = new Map<string, Plant>(allPlants.map((p) => [p.id, p]));
  const slots: Omit<BedSuccessionSlot, 'id'>[] = [];

  for (const proposal of plan.proposals) {
    const opt = proposal.selectedOption;
    if (opt.isFallow || !opt.plantId) continue;

    const plant = plantById.get(opt.plantId);
    const family = plant ? CropRotationEngine.resolveFamilyId(plant) : opt.family;

    slots.push({
      bedId: proposal.bedId,
      year: plan.targetYear,
      seasonSlot: 'main_crop',
      plantId: opt.plantId,
      plantName: opt.plantName,
      plantNameEn: opt.plantNameEn,
      plantIcon: opt.plantIcon,
      botanicalFamily: family,
      guild: opt.guild,
      sowDate: plant?.optimalSowDateStart || '05-05',
      transplantDate: plant?.optimalPlantOutDate,
      harvestDate: plant?.optimalHarvestDate || '08-25',
      daysToMaturity: plant?.daysToMaturity || 75,
      protectionType: proposal.isGreenhouse ? 'greenhouse' : defaultProtection,
      notes: opt.reasonEt
    });
  }

  return slots;
}
