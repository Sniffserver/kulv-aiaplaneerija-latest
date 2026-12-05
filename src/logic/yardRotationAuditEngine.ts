import { GardenBed, Plant } from '../types';
import {
  AgronomicGuild,
  BedSuccessionSlot,
  BedYearHistoryRecord,
  BotanicalFamilyId,
  RotationConflictAlert
} from '../types/rotation';
import { BOTANICAL_FAMILY_DETAILS, CropRotationEngine } from './cropRotationEngine';
import { sanitizeCsvCell } from './csvExport';

export type BedRotationStatus = 'conflict' | 'caution' | 'synergy' | 'safe' | 'no_history';
export type RotationFilterStatus = 'all' | 'conflict' | 'caution' | 'safe' | 'no_history';

export interface RotationAuditCrop {
  plantId: string;
  plantName: string;
  plantNameEn?: string;
  plantIcon?: string;
  family: BotanicalFamilyId;
  guild: AgronomicGuild;
  source: 'yard_plan' | 'succession' | 'history';
}

export interface BedYearTimelineCell {
  year: number;
  kind: 'past' | 'active' | 'next';
  crops: RotationAuditCrop[];
  families: BotanicalFamilyId[];
  guilds: AgronomicGuild[];
}

export interface NextSeasonFamilyRecommendation {
  family: BotanicalFamilyId;
  familyNameEt: string;
  familyNameEn: string;
  guild: AgronomicGuild;
  score: number;
  safeBreakClear: boolean;
  yearsSinceLastGrown: number | null;
  reasonEt: string;
  reasonEn: string;
  plants: Plant[];
}

export interface BedRotationAudit {
  bedId: string;
  bedName: string;
  isGreenhouse: boolean;
  status: BedRotationStatus;
  activeCrops: RotationAuditCrop[];
  activeFamilies: BotanicalFamilyId[];
  nextPlannedCrops: RotationAuditCrop[];
  historyYearsCount: number;
  alerts: RotationConflictAlert[];
  dangerCount: number;
  warningCount: number;
  synergyCount: number;
  yearTimeline: BedYearTimelineCell[];
  recommendations: NextSeasonFamilyRecommendation[];
}

export interface YardRotationAuditSummary {
  selectedYear: number;
  nextYear: number;
  totalBeds: number;
  conflictBeds: number;
  cautionBeds: number;
  synergyBeds: number;
  safeBeds: number;
  noHistoryBeds: number;
  bedsWithHistory: number;
  historyCoveragePct: number;
  totalDangerAlerts: number;
  totalWarningAlerts: number;
  beds: BedRotationAudit[];
}

const CANDIDATE_ROTATION_FAMILIES: BotanicalFamilyId[] = [
  'Fabaceae',
  'Brassicaceae',
  'Apiaceae',
  'Allioideae',
  'Solanaceae',
  'Cucurbitaceae',
  'Amaranthaceae',
  'Asteraceae'
];

const SEVERITY_RANK: Record<RotationConflictAlert['severity'], number> = {
  danger: 0,
  warning: 1,
  info: 2,
  good: 3
};

function isBedGreenhouse(bed: GardenBed): boolean {
  return bed.type === 'greenhouse' || bed.coverType === 'greenhouse';
}

function uniqueFamilies(crops: RotationAuditCrop[]): BotanicalFamilyId[] {
  const seen = new Set<BotanicalFamilyId>();
  const out: BotanicalFamilyId[] = [];
  for (const crop of crops) {
    if (!seen.has(crop.family)) {
      seen.add(crop.family);
      out.push(crop.family);
    }
  }
  return out;
}

function uniqueGuilds(crops: RotationAuditCrop[]): AgronomicGuild[] {
  const seen = new Set<AgronomicGuild>();
  const out: AgronomicGuild[] = [];
  for (const crop of crops) {
    if (!seen.has(crop.guild)) {
      seen.add(crop.guild);
      out.push(crop.guild);
    }
  }
  return out;
}

function buildSyntheticPlant(crop: RotationAuditCrop, catalogById: Map<string, Plant>): Plant {
  const fromCatalog = catalogById.get(crop.plantId);
  if (fromCatalog) return fromCatalog;

  return {
    id: crop.plantId,
    name: crop.plantName,
    nameEn: crop.plantNameEn || crop.plantName,
    scientificName: crop.family,
    family: crop.family,
    icon: crop.plantIcon || '🌱',
    varieties: [],
    optimalSowDateStart: '04-15',
    optimalPlantOutDate: '05-20',
    optimalHarvestDate: '08-20',
    spacingCm: 30,
    rowSpacingCm: 40,
    depthCm: 2,
    daysToMaturity: 75,
    sunNeed: 'full',
    sunHoursMin: 6,
    waterNeed: 'medium',
    weeksBeforeFrostSowIndoors: null,
    weeksAfterFrostPlantOut: 0,
    greenhouseShiftWeeks: null,
    companionsGood: [],
    companionsBad: [],
    description: '',
    isNordicSuitable: true
  };
}

/**
 * Resolves all unique crops planned or planted for a bed in a given calendar year.
 * Merges live 2D yard-plan plantings with explicit succession slots.
 */
export function resolveBedCropsForYear(
  bed: GardenBed,
  year: number,
  successionSlots: BedSuccessionSlot[],
  allPlants: Plant[],
  currentSeasonYear = 2026
): RotationAuditCrop[] {
  const catalogById = new Map(allPlants.map((p) => [p.id, p]));
  const byPlantId = new Map<string, RotationAuditCrop>();

  // 1. Live 2D bed plantings matching this year (or active season default)
  for (const cell of bed.plantings || []) {
    const cellYear = typeof cell.year === 'number' && Number.isFinite(cell.year) ? cell.year : currentSeasonYear;
    if (cellYear !== year) continue;

    const catalog = catalogById.get(cell.plantId);
    const plantName = catalog?.name || cell.plantName || cell.plantId;
    const plantNameEn = catalog?.nameEn || plantName;
    const family = CropRotationEngine.resolveFamilyId(catalog || plantName);
    const guild = CropRotationEngine.resolveGuild(catalog || family);

    if (!byPlantId.has(cell.plantId)) {
      byPlantId.set(cell.plantId, {
        plantId: cell.plantId,
        plantName,
        plantNameEn,
        plantIcon: catalog?.icon || cell.plantIcon,
        family,
        guild,
        source: 'yard_plan'
      });
    }
  }

  // 2. Explicit seasonal succession slots for this bed and year
  for (const slot of successionSlots) {
    if (slot.bedId !== bed.id || slot.year !== year) continue;
    if (byPlantId.has(slot.plantId)) continue;

    const catalog = catalogById.get(slot.plantId);
    const family = slot.botanicalFamily || CropRotationEngine.resolveFamilyId(catalog || slot.plantName);
    const guild = slot.guild || CropRotationEngine.resolveGuild(catalog || family);

    byPlantId.set(slot.plantId, {
      plantId: slot.plantId,
      plantName: slot.plantName || catalog?.name || slot.plantId,
      plantNameEn: slot.plantNameEn || catalog?.nameEn || slot.plantName,
      plantIcon: slot.plantIcon || catalog?.icon,
      family,
      guild,
      source: 'succession'
    });
  }

  return Array.from(byPlantId.values());
}

/**
 * Resolves historical records for a bed prior to `beforeYear`, combining stored
 * BedYearHistoryRecord entries with any earlier-year succession slots if present.
 */
function buildEffectiveHistoryRecords(
  bedId: string,
  beforeYear: number,
  historyRecords: BedYearHistoryRecord[],
  successionSlots: BedSuccessionSlot[]
): BedYearHistoryRecord[] {
  const byYear = new Map<number, BedYearHistoryRecord['plantings']>();

  for (const rec of historyRecords) {
    if (rec.bedId !== bedId || rec.year >= beforeYear) continue;
    if (!rec.plantings || rec.plantings.length === 0) continue;
    const list = byYear.get(rec.year) || [];
    for (const p of rec.plantings) {
      if (!list.some((existing) => existing.plantId === p.plantId)) {
        list.push({
          ...p,
          family: CropRotationEngine.resolveFamilyId(p.family || p.plantName),
          guild: p.guild || CropRotationEngine.resolveGuild(p.family || p.plantName)
        });
      }
    }
    byYear.set(rec.year, list);
  }

  for (const slot of successionSlots) {
    if (slot.bedId !== bedId || slot.year >= beforeYear) continue;
    const list = byYear.get(slot.year) || [];
    if (!list.some((existing) => existing.plantId === slot.plantId)) {
      list.push({
        plantId: slot.plantId,
        plantName: slot.plantName,
        plantNameEn: slot.plantNameEn,
        plantIcon: slot.plantIcon,
        family: slot.botanicalFamily,
        guild: slot.guild
      });
    }
    byYear.set(slot.year, list);
  }

  return Array.from(byYear.entries())
    .sort((a, b) => b[0] - a[0])
    .map(([year, plantings]) => ({ bedId, year, plantings }));
}

function getGuildForFamily(family: BotanicalFamilyId): AgronomicGuild {
  if (family === 'Fabaceae') return 'nitrogen_fixer';
  if (family === 'Solanaceae' || family === 'Brassicaceae' || family === 'Cucurbitaceae') return 'heavy_feeder';
  return 'light_feeder';
}

/**
 * Scores and ranks the safest, highest-synergy botanical families and Nordic crops
 * for `targetYear` (typically `selectedYear + 1`) based on a bed's full multi-year history
 * including active-year crops.
 */
export function rankNextSeasonRecommendations(params: {
  bed: GardenBed;
  targetYear: number;
  historyThroughActiveYear: BedYearHistoryRecord[];
  allPlants: Plant[];
  limitFamilies?: number;
  plantsPerFamily?: number;
}): NextSeasonFamilyRecommendation[] {
  const { bed, targetYear, historyThroughActiveYear, allPlants, limitFamilies = 3, plantsPerFamily = 3 } = params;
  const greenhouse = isBedGreenhouse(bed);

  const sortedHistory = [...historyThroughActiveYear]
    .filter((r) => r.year < targetYear && r.plantings.length > 0)
    .sort((a, b) => b.year - a.year);

  const mostRecentRecord = sortedHistory[0] || null;
  const recentGuilds = mostRecentRecord ? new Set(mostRecentRecord.plantings.map((p) => p.guild)) : new Set<AgronomicGuild>();
  const recentFamilies = mostRecentRecord
    ? new Set(mostRecentRecord.plantings.map((p) => p.family))
    : new Set<BotanicalFamilyId>();

  const hasRecentLegume = recentGuilds.has('nitrogen_fixer') || recentFamilies.has('Fabaceae');
  const hasRecentHeavy = recentGuilds.has('heavy_feeder');
  const hasRecentLight = recentGuilds.has('light_feeder');

  // Group candidate plants by botanical family
  const plantsByFamily = new Map<BotanicalFamilyId, Plant[]>();
  for (const plant of allPlants) {
    const fam = CropRotationEngine.resolveFamilyId(plant);
    const list = plantsByFamily.get(fam) || [];
    list.push(plant);
    plantsByFamily.set(fam, list);
  }

  const scored: NextSeasonFamilyRecommendation[] = [];

  for (const family of CANDIDATE_ROTATION_FAMILIES) {
    const info = BOTANICAL_FAMILY_DETAILS[family];
    if (!info) continue;

    const guild = getGuildForFamily(family);
    const matchingRec = sortedHistory.find((r) => r.plantings.some((p) => p.family === family));
    const yearsSinceLastGrown = matchingRec ? targetYear - matchingRec.year : null;
    const safeBreakClear =
      yearsSinceLastGrown === null || yearsSinceLastGrown >= info.minimumRotationYears;

    let score = 50;
    let reasonEt = `${info.nameEt} hoiab peenras tasakaalustatud mitmeaastast viljavaheldust.`;
    let reasonEn = `${info.nameEn} maintains a healthy multi-year botanical break in this bed.`;

    if (!safeBreakClear && yearsSinceLastGrown !== null) {
      score -= 85 - yearsSinceLastGrown * 10;
      reasonEt = `Liiga lühike puhkeaeg (${yearsSinceLastGrown} a vs nõutav ${info.minimumRotationYears} a).`;
      reasonEn = `Rotation break too short (${yearsSinceLastGrown} yr vs required ${info.minimumRotationYears} yrs).`;
    } else {
      if (yearsSinceLastGrown === null) {
        score += 12; // Never grown here in recorded history
      }

      if (hasRecentLegume && guild === 'heavy_feeder') {
        score += 42;
        reasonEt =
          'Liblikõieliste eelvili rikastas mulda lämmastikuga — ideaalne stardibaas toitainenõudlikele kultuuridele.';
        reasonEn =
          'Preceding legumes fixed biological nitrogen — ideal high-fertility window for heavy feeders.';
      } else if (hasRecentHeavy && !hasRecentLegume && family === 'Fabaceae') {
        score += 40;
        reasonEt =
          'Rasketoiteliste järel taastavad herned ja oad mulla lämmastikuvarud looduslikult.';
        reasonEn =
          'Following heavy feeders, peas and beans naturally rebuild depleted soil nitrogen.';
      } else if (hasRecentHeavy && guild === 'light_feeder') {
        score += 32;
        reasonEt =
          'Vähenõudlikud juurviljad ja laugud kasutavad ära eelmise hooaja jääktoitained ilma värsket sõnnikut vajamata.';
        reasonEn =
          'Light-feeding roots and alliums scavenge residual nutrients left by prior heavy feeders.';
      } else if (hasRecentLight && family === 'Fabaceae') {
        score += 34;
        reasonEt =
          'Liblikõielised laevad mulla järgmise hooaja rasketoiteliste kultuuride jaoks lämmastikuga täis.';
        reasonEn =
          'Legumes recharge soil nitrogen ahead of the next heavy-feeder rotation step.';
      } else if (!mostRecentRecord && family === 'Fabaceae') {
        score += 24;
        reasonEt =
          'Kindel alguspunkt viljavahelduse käivitamiseks — parandab mulla struktuuri ja lämmastikubilanssi.';
        reasonEn =
          'Reliable starting point for a fresh rotation cycle — improves soil structure and nitrogen balance.';
      }

      if (greenhouse && (family === 'Cucurbitaceae' || family === 'Fabaceae' || family === 'Solanaceae')) {
        score += 12;
        if (family === 'Cucurbitaceae') {
          reasonEt = 'Kasvuhoone soe mikrokliima sobib kurgile ja paprikavabaks maavitsaliste vaheaastaks.';
          reasonEn = 'Greenhouse warmth suits cucumbers while giving Solanaceae soil a clean pathogen break.';
        }
      }
    }

    const familyPlants = [...(plantsByFamily.get(family) || [])].sort((a, b) => {
      if (greenhouse) {
        const aGh = a.greenhouseShiftWeeks !== null ? 1 : 0;
        const bGh = b.greenhouseShiftWeeks !== null ? 1 : 0;
        if (bGh !== aGh) return bGh - aGh;
      }
      if (a.isNordicSuitable !== b.isNordicSuitable) return a.isNordicSuitable ? -1 : 1;
      return a.name.localeCompare(b.name);
    });

    if (familyPlants.length === 0) continue;

    scored.push({
      family,
      familyNameEt: info.nameEt,
      familyNameEn: info.nameEn,
      guild,
      score,
      safeBreakClear,
      yearsSinceLastGrown,
      reasonEt,
      reasonEn,
      plants: familyPlants.slice(0, plantsPerFamily)
    });
  }

  scored.sort((a, b) => {
    if (a.safeBreakClear !== b.safeBreakClear) return a.safeBreakClear ? -1 : 1;
    return b.score - a.score;
  });

  return scored.slice(0, limitFamilies);
}

/**
 * Runs a complete multi-year rotation and bed-history audit for a single bed.
 */
export function auditSingleBedRotation(params: {
  bed: GardenBed;
  allPlants: Plant[];
  successionSlots: BedSuccessionSlot[];
  historyRecords: BedYearHistoryRecord[];
  selectedYear: number;
  currentSeasonYear?: number;
}): BedRotationAudit {
  const { bed, allPlants, successionSlots, historyRecords, selectedYear, currentSeasonYear = 2026 } = params;
  const catalogById = new Map(allPlants.map((p) => [p.id, p]));
  const nextYear = selectedYear + 1;

  const activeCrops = resolveBedCropsForYear(bed, selectedYear, successionSlots, allPlants, currentSeasonYear);
  const nextPlannedCrops = resolveBedCropsForYear(bed, nextYear, successionSlots, allPlants, currentSeasonYear);
  const pastHistory = buildEffectiveHistoryRecords(bed.id, selectedYear, historyRecords, successionSlots);

  // Run botanical pathogen & nutrient checks for every active crop against bed history
  const dedupedAlerts = new Map<string, RotationConflictAlert>();
  for (const crop of activeCrops) {
    const plantObj = buildSyntheticPlant(crop, catalogById);
    const cropAlerts = CropRotationEngine.checkBedBotanicalRotationWarnings(pastHistory, plantObj, selectedYear);

    for (const alert of cropAlerts) {
      const normalizedAlert: RotationConflictAlert = {
        ...alert,
        bedId: bed.id
      };
      const key = `${normalizedAlert.family}|${normalizedAlert.severity}|${normalizedAlert.titleEn}`;
      if (!dedupedAlerts.has(key)) {
        dedupedAlerts.set(key, normalizedAlert);
      }
    }
  }

  const alerts = Array.from(dedupedAlerts.values()).sort(
    (a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]
  );

  const dangerCount = alerts.filter((a) => a.severity === 'danger').length;
  const warningCount = alerts.filter((a) => a.severity === 'warning').length;
  const synergyCount = alerts.filter((a) => a.severity === 'good').length;

  let status: BedRotationStatus = 'safe';
  if (dangerCount > 0) {
    status = 'conflict';
  } else if (warningCount > 0) {
    status = 'caution';
  } else if (pastHistory.length === 0) {
    status = 'no_history';
  } else if (synergyCount > 0) {
    status = 'synergy';
  }

  // Build 5-year chronological timeline: selectedYear - 3 .. selectedYear + 1
  const historyByYear = new Map(pastHistory.map((r) => [r.year, r]));
  const timelineYears = [selectedYear - 3, selectedYear - 2, selectedYear - 1, selectedYear, nextYear];

  const yearTimeline: BedYearTimelineCell[] = timelineYears.map((yr) => {
    if (yr < selectedYear) {
      const rec = historyByYear.get(yr);
      const crops: RotationAuditCrop[] = (rec?.plantings || []).map((p) => ({
        plantId: p.plantId,
        plantName: p.plantName,
        plantNameEn: p.plantNameEn,
        plantIcon: p.plantIcon,
        family: CropRotationEngine.resolveFamilyId(p.family || p.plantName),
        guild: p.guild || CropRotationEngine.resolveGuild(p.family || p.plantName),
        source: 'history'
      }));
      return {
        year: yr,
        kind: 'past',
        crops,
        families: uniqueFamilies(crops),
        guilds: uniqueGuilds(crops)
      };
    }

    if (yr === selectedYear) {
      return {
        year: yr,
        kind: 'active',
        crops: activeCrops,
        families: uniqueFamilies(activeCrops),
        guilds: uniqueGuilds(activeCrops)
      };
    }

    return {
      year: yr,
      kind: 'next',
      crops: nextPlannedCrops,
      families: uniqueFamilies(nextPlannedCrops),
      guilds: uniqueGuilds(nextPlannedCrops)
    };
  });

  // Combine past history + active year crops to score next-season recommendations
  const historyThroughActiveYear: BedYearHistoryRecord[] = [...pastHistory];
  if (activeCrops.length > 0) {
    historyThroughActiveYear.unshift({
      bedId: bed.id,
      year: selectedYear,
      plantings: activeCrops.map((c) => ({
        plantId: c.plantId,
        plantName: c.plantName,
        plantNameEn: c.plantNameEn,
        plantIcon: c.plantIcon,
        family: c.family,
        guild: c.guild
      }))
    });
  }

  const recommendations = rankNextSeasonRecommendations({
    bed,
    targetYear: nextYear,
    historyThroughActiveYear,
    allPlants
  });

  return {
    bedId: bed.id,
    bedName: bed.name,
    isGreenhouse: isBedGreenhouse(bed),
    status,
    activeCrops,
    activeFamilies: uniqueFamilies(activeCrops),
    nextPlannedCrops,
    historyYearsCount: pastHistory.length,
    alerts,
    dangerCount,
    warningCount,
    synergyCount,
    yearTimeline,
    recommendations
  };
}

/**
 * Runs the yard-wide Multi-Year Crop Rotation & Bed History Audit across all beds.
 */
export function buildYardRotationAudit(params: {
  beds: GardenBed[];
  allPlants: Plant[];
  successionSlots: BedSuccessionSlot[];
  historyRecords: BedYearHistoryRecord[];
  selectedYear: number;
  currentSeasonYear?: number;
}): YardRotationAuditSummary {
  const { beds, allPlants, successionSlots, historyRecords, selectedYear, currentSeasonYear = 2026 } = params;

  const auditedBeds = beds.map((bed) =>
    auditSingleBedRotation({
      bed,
      allPlants,
      successionSlots,
      historyRecords,
      selectedYear,
      currentSeasonYear
    })
  );

  // Order highest urgency first: conflict -> caution -> synergy -> safe -> no_history
  const statusOrder: Record<BedRotationStatus, number> = {
    conflict: 0,
    caution: 1,
    synergy: 2,
    safe: 3,
    no_history: 4
  };
  auditedBeds.sort((a, b) => {
    const diff = statusOrder[a.status] - statusOrder[b.status];
    if (diff !== 0) return diff;
    return a.bedName.localeCompare(b.bedName);
  });

  const conflictBeds = auditedBeds.filter((b) => b.status === 'conflict').length;
  const cautionBeds = auditedBeds.filter((b) => b.status === 'caution').length;
  const synergyBeds = auditedBeds.filter((b) => b.status === 'synergy').length;
  const safeBeds = auditedBeds.filter((b) => b.status === 'safe').length;
  const noHistoryBeds = auditedBeds.filter((b) => b.status === 'no_history').length;
  const bedsWithHistory = auditedBeds.filter((b) => b.historyYearsCount > 0).length;
  const historyCoveragePct = beds.length > 0 ? Math.round((bedsWithHistory / beds.length) * 100) : 0;

  const totalDangerAlerts = auditedBeds.reduce((sum, b) => sum + b.dangerCount, 0);
  const totalWarningAlerts = auditedBeds.reduce((sum, b) => sum + b.warningCount, 0);

  return {
    selectedYear,
    nextYear: selectedYear + 1,
    totalBeds: beds.length,
    conflictBeds,
    cautionBeds,
    synergyBeds,
    safeBeds,
    noHistoryBeds,
    bedsWithHistory,
    historyCoveragePct,
    totalDangerAlerts,
    totalWarningAlerts,
    beds: auditedBeds
  };
}

/**
 * Filters audited beds by status filter and free-text query (bed name, crops, or family names).
 */
export function filterBedRotationAudits(
  beds: BedRotationAudit[],
  options: { filter: RotationFilterStatus; query: string }
): BedRotationAudit[] {
  const q = options.query.trim().toLowerCase();

  return beds.filter((bed) => {
    if (options.filter === 'conflict' && bed.status !== 'conflict') return false;
    if (options.filter === 'caution' && bed.status !== 'caution') return false;
    if (options.filter === 'safe' && bed.status !== 'safe' && bed.status !== 'synergy') return false;
    if (options.filter === 'no_history' && bed.status !== 'no_history') return false;

    if (!q) return true;

    const haystacks = [
      bed.bedName,
      ...bed.activeCrops.map((c) => c.plantName),
      ...bed.activeCrops.map((c) => c.plantNameEn || ''),
      ...bed.activeFamilies.map((f) => BOTANICAL_FAMILY_DETAILS[f]?.nameEt || f),
      ...bed.activeFamilies.map((f) => BOTANICAL_FAMILY_DETAILS[f]?.nameEn || f),
      ...bed.recommendations.map((r) => r.familyNameEt),
      ...bed.recommendations.map((r) => r.familyNameEn),
      ...bed.yearTimeline.flatMap((y) => y.crops.map((c) => c.plantName))
    ];

    return haystacks.some((h) => h.toLowerCase().includes(q));
  });
}

/**
 * Creates BedYearHistoryRecord payloads from the active season's resolved plantings
 * so gardeners can archive an entire season into multi-year bed history in one tap.
 */
export function buildSeasonArchivePayloads(params: {
  beds: GardenBed[];
  year: number;
  successionSlots: BedSuccessionSlot[];
  allPlants: Plant[];
  currentSeasonYear?: number;
}): BedYearHistoryRecord[] {
  const { beds, year, successionSlots, allPlants, currentSeasonYear = 2026 } = params;
  const payloads: BedYearHistoryRecord[] = [];

  for (const bed of beds) {
    const crops = resolveBedCropsForYear(bed, year, successionSlots, allPlants, currentSeasonYear);
    if (crops.length === 0) continue;

    payloads.push({
      bedId: bed.id,
      year,
      plantings: crops.map((c) => ({
        plantId: c.plantId,
        plantName: c.plantName,
        plantNameEn: c.plantNameEn,
        plantIcon: c.plantIcon,
        family: c.family,
        guild: c.guild
      }))
    });
  }

  return payloads;
}

/**
 * Generates a UTF-8 BOM, formula-injection-sanitized bilingual CSV report
 * summarizing multi-year bed history, active conflicts, and next-season suggestions.
 */
export function generateYardRotationCSV(summary: YardRotationAuditSummary, language: 'et' | 'en' = 'et'): string {
  const isEn = language === 'en';
  const y = summary.selectedYear;

  const headers = isEn
    ? [
        'Bed',
        'Environment',
        'Status',
        `${y - 3}`,
        `${y - 2}`,
        `${y - 1}`,
        `${y} (Active)`,
        `${y + 1} (Planned)`,
        'Active Alerts',
        `Top ${y + 1} Recommendation`
      ]
    : [
        'Peenar',
        'Keskkond',
        'Olek',
        `${y - 3}`,
        `${y - 2}`,
        `${y - 1}`,
        `${y} (Aktiivne)`,
        `${y + 1} (Planeeritud)`,
        'Hoiatused',
        `Parim ${y + 1} soovitus`
      ];

  const statusText = (status: BedRotationStatus): string => {
    if (status === 'conflict') return isEn ? 'Conflict' : 'Konflikt';
    if (status === 'caution') return isEn ? 'Caution' : 'Ettevaatust';
    if (status === 'synergy') return isEn ? 'Nitrogen Boost' : 'Lämmastikusünergia';
    if (status === 'no_history') return isEn ? 'No History' : 'Ajalugu puudub';
    return isEn ? 'Safe' : 'Tasakaalus';
  };

  const formatYearCell = (bed: BedRotationAudit, yr: number): string => {
    const cell = bed.yearTimeline.find((c) => c.year === yr);
    if (!cell || cell.crops.length === 0) return '-';
    return cell.crops
      .map((c) => {
        const fam = BOTANICAL_FAMILY_DETAILS[c.family];
        const famName = fam ? (isEn ? fam.nameEn : fam.nameEt) : c.family;
        const name = isEn ? c.plantNameEn || c.plantName : c.plantName;
        return `${name} (${famName})`;
      })
      .join('; ');
  };

  const rows = summary.beds.map((bed) => {
    const topRec = bed.recommendations[0];
    const recText = topRec
      ? `${isEn ? topRec.familyNameEn : topRec.familyNameEt}: ${topRec.plants
          .map((p) => (isEn ? p.nameEn || p.name : p.name))
          .join(', ')}`
      : '-';

    const alertText =
      bed.alerts.filter((a) => a.severity === 'danger' || a.severity === 'warning').length > 0
        ? bed.alerts
            .filter((a) => a.severity === 'danger' || a.severity === 'warning')
            .map((a) => (isEn ? a.titleEn : a.titleEt))
            .join('; ')
        : isEn
          ? 'None'
          : 'Puuduvad';

    return [
      bed.bedName,
      bed.isGreenhouse ? (isEn ? 'Greenhouse' : 'Kasvuhoone') : isEn ? 'Open Ground' : 'Avamaa',
      statusText(bed.status),
      formatYearCell(bed, y - 3),
      formatYearCell(bed, y - 2),
      formatYearCell(bed, y - 1),
      formatYearCell(bed, y),
      formatYearCell(bed, y + 1),
      alertText,
      recText
    ]
      .map((cell) => `"${sanitizeCsvCell(cell)}"`)
      .join(',');
  });

  return `\uFEFF${[headers.map((cell) => `"${sanitizeCsvCell(cell)}"`).join(','), ...rows].join('\n')}`;
}
