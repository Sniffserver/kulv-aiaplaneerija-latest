/**
 * Seasonal Garden Health Report Engine for KÜLV.
 * Aggregates deterministic agronomy diagnostics from rotation history,
 * companion planting adjacency, seed vault viability & shortages,
 * rainfall-tuned irrigation, and seasonal harvest totals.
 *
 * Intentionally reports transparent, verifiable counts and concrete next steps
 * rather than synthetic 0–100 vanity scores.
 */

import {
  CustomShoppingItem,
  DailyForecastItem,
  GardenBed,
  JournalEntry,
  Plant,
  SeedPacket,
  ShoppingItemCheckState,
  Task
} from '../types';
import { BedSuccessionSlot, BedYearHistoryRecord } from '../types/rotation';
import { buildYardRotationAudit } from './yardRotationAuditEngine';
import { CompanionEngine } from './companionEngine';
import { buildSeedShoppingReport } from './seedTransplantShoppingEngine';
import { evaluatePacketViability, reconcileSeedShopping } from './seedInventoryEngine';
import { IrrigationAdvisor, SoilType } from './irrigationAdvisor';
import { normalizeHarvestWeightKg } from './harvestAnalytics';
import { buildBedHealthLog, type BedHealthLogSummary } from './bedHealthLogEngine';

export interface RotationAlertSummaryItem {
  bedId: string;
  bedName: string;
  severity: 'danger' | 'warning';
  message: string;
}

export interface CompanionConflictSummaryItem {
  bedId: string;
  bedName: string;
  plantA: string;
  plantB: string;
  reason: string;
}

export interface HealthPriorityAction {
  id: string;
  area: 'rotation' | 'companions' | 'seeds' | 'watering' | 'health';
  severity: 'high' | 'medium' | 'info';
  title: string;
  detail: string;
}

export interface SeasonalGardenHealthReport {
  year: number;
  generatedAtIso: string;
  locationName: string;
  soilType: SoilType;
  overview: {
    bedCount: number;
    plantedBedCount: number;
    totalAreaM2: number;
    totalPlantCount: number;
    uniqueCropCount: number;
  };
  rotation: {
    conflictBedsCount: number;
    cautionBedsCount: number;
    safeBedsCount: number;
    historyCoveragePct: number;
    alerts: RotationAlertSummaryItem[];
  };
  companions: {
    beneficialPairsCount: number;
    conflictPairsCount: number;
    conflicts: CompanionConflictSummaryItem[];
  };
  seeds: {
    totalPackets: number;
    usablePackets: number;
    expiringSoonCount: number;
    expiredCount: number;
    uncoveredCropsCount: number;
    expiringPacketNames: string[];
    uncoveredCropNames: string[];
  };
  hydration: {
    level: 'urgent' | 'moderate' | 'sufficient' | 'excess';
    headline: string;
    totalRain7Days: number;
    totalLitersNeeded: number;
    bedsNeedingWaterCount: number;
    greenhouseBedCount: number;
    heavyFeederBedCount: number;
  };
  harvest: {
    totalSeasonKg: number;
    harvestEntriesCount: number;
    topCropName: string | null;
    topCropKg: number;
  };
  bedHealth: BedHealthLogSummary;
  priorityActions: HealthPriorityAction[];
}

export interface BuildSeasonalGardenHealthParams {
  beds: GardenBed[];
  plants: Plant[];
  journal: JournalEntry[];
  tasks?: Task[];
  dailyForecast: DailyForecastItem[];
  successionSlots: BedSuccessionSlot[];
  historyRecords: BedYearHistoryRecord[];
  packets: SeedPacket[];
  shoppingChecks: Record<string, ShoppingItemCheckState>;
  customItems: CustomShoppingItem[];
  selectedYear?: number;
  selectedRegion?: string;
  soilType?: SoilType;
  locationName?: string;
  language?: 'et' | 'en';
  generatedAtIso?: string;
}

export function buildSeasonalGardenHealthReport(
  params: BuildSeasonalGardenHealthParams
): SeasonalGardenHealthReport {
  const {
    beds,
    plants,
    journal,
    tasks = [],
    dailyForecast,
    successionSlots,
    historyRecords,
    packets,
    shoppingChecks,
    customItems,
    selectedYear = new Date().getFullYear(),
    selectedRegion = 'north_coast',
    soilType = 'loam',
    locationName = '',
    language = 'et',
    generatedAtIso = new Date().toISOString()
  } = params;

  const isEn = language === 'en';
  const plantMap = new Map<string, Plant>(plants.map((p) => [p.id, p]));

  // 1. Overview metrics
  let plantedBedCount = 0;
  let totalAreaM2 = 0;
  let totalPlantCount = 0;
  const uniqueCropIds = new Set<string>();

  for (const bed of beds) {
    totalAreaM2 += Math.max(0, bed.width * bed.length);
    const postings = bed.plantings || [];
    if (postings.length > 0) {
      plantedBedCount += 1;
    }
    for (const cell of postings) {
      uniqueCropIds.add(cell.plantId);
      totalPlantCount += Math.max(1, Number(cell.count) || 1);
    }
  }
  totalAreaM2 = Math.round(totalAreaM2 * 10) / 10;

  // 2. Multi-year Crop Rotation Audit
  const rotationAudit = buildYardRotationAudit({
    beds,
    allPlants: plants,
    successionSlots,
    historyRecords,
    selectedYear,
    currentSeasonYear: selectedYear
  });

  const rotationAlerts: RotationAlertSummaryItem[] = [];
  for (const bedAudit of rotationAudit.beds) {
    for (const alert of bedAudit.alerts) {
      if (alert.severity === 'danger' || alert.severity === 'warning') {
        rotationAlerts.push({
          bedId: bedAudit.bedId,
          bedName: bedAudit.bedName,
          severity: alert.severity,
          message: isEn ? alert.messageEn || alert.messageEt : alert.messageEt
        });
      }
    }
  }

  // 3. Companion Planting Adjacency Audit across all beds
  let beneficialPairsCount = 0;
  let conflictPairsCount = 0;
  const companionConflicts: CompanionConflictSummaryItem[] = [];
  const seenConflictKeys = new Set<string>();

  for (const bed of beds) {
    const plantings = bed.plantings || [];
    if (plantings.length < 2) continue;

    const pairs = CompanionEngine.evaluateBedCompanions(plantings, plants, language);
    for (const pair of pairs) {
      if (pair.isHarmful) {
        conflictPairsCount += 1;
        const pairKey = `${bed.id}::${[pair.plantA, pair.plantB].sort().join('::')}`;
        if (!seenConflictKeys.has(pairKey)) {
          seenConflictKeys.add(pairKey);
          companionConflicts.push({
            bedId: bed.id,
            bedName: bed.name,
            plantA: pair.plantA,
            plantB: pair.plantB,
            reason: isEn
              ? pair.botanicalReasonEn || pair.message
              : pair.botanicalReason || pair.message
          });
        }
      } else {
        beneficialPairsCount += 1;
      }
    }
  }

  // 4. Seed Vault Viability & Shopping Readiness
  const shoppingDemand = buildSeedShoppingReport({
    beds,
    allPlants: plants,
    regionId: selectedRegion as never,
    year: selectedYear,
    scope: 'yard'
  });

  const reconciledSeeds = reconcileSeedShopping({
    report: shoppingDemand,
    packets,
    shoppingChecks,
    customItems,
    referenceYear: selectedYear
  });

  const expiringPacketNames: string[] = [];
  for (const pkt of packets) {
    if (pkt.packetsRemaining <= 0) continue;
    const viability = evaluatePacketViability(pkt, selectedYear);
    if (viability.status === 'expired' || viability.status === 'expiring_soon') {
      const name = isEn && pkt.cropNameEn ? pkt.cropNameEn : pkt.cropName;
      const suffix = pkt.variety ? ` (${pkt.variety})` : '';
      expiringPacketNames.push(`${name}${suffix}`);
    }
  }

  const uncoveredCropNames = reconciledSeeds.items
    .filter((item) => item.netNeededUnits > 0 && !item.checked)
    .map((item) => (isEn && item.demand.plantNameEn ? item.demand.plantNameEn : item.demand.plantName));

  // 5. Rainfall-Tuned Watering & Feeding Status
  const careSchedule = IrrigationAdvisor.buildGardenCareSchedule({
    dailyForecast,
    soilType,
    beds,
    plants,
    language
  });

  // 6. Seasonal Harvest Totals for Selected Year
  const yearPrefix = `${selectedYear}-`;
  let totalSeasonKg = 0;
  let harvestEntriesCount = 0;
  const cropKgMap = new Map<string, number>();

  for (const entry of journal || []) {
    if (entry.category !== 'harvest') continue;
    if (entry.date && !entry.date.startsWith(yearPrefix)) continue;

    harvestEntriesCount += 1;
    const kg = normalizeHarvestWeightKg(entry);
    if (kg > 0) {
      totalSeasonKg += kg;
      const plant = entry.plantId ? plantMap.get(entry.plantId) : undefined;
      const cropLabel =
        (isEn && plant?.nameEn ? plant.nameEn : plant?.name) ||
        entry.title ||
        (isEn ? 'Mixed harvest' : 'Segasaak');
      cropKgMap.set(cropLabel, (cropKgMap.get(cropLabel) || 0) + kg);
    }
  }
  totalSeasonKg = Math.round(totalSeasonKg * 100) / 100;

  let topCropName: string | null = null;
  let topCropKg = 0;
  cropKgMap.forEach((kg, name) => {
    if (kg > topCropKg) {
      topCropKg = Math.round(kg * 100) / 100;
      topCropName = name;
    }
  });

  // 6b. Active Pest, Disease & Plant Clinic Treatment Log
  const bedHealth = buildBedHealthLog({
    journal,
    tasks,
    beds,
    plants,
    language,
    selectedYear,
    maxIssues: 12
  });

  // 7. Priority Action Checklist (max 4 clear, non-redundant actions)
  const priorityActions: HealthPriorityAction[] = [];

  if (bedHealth.unresolvedWithoutTaskCount > 0) {
    const firstOpen = bedHealth.issues.find((i) => i.treatmentStatus === 'none') || bedHealth.issues[0];
    priorityActions.push({
      id: 'action-bed-health-treatments',
      area: 'health',
      severity: 'high',
      title: isEn
        ? `Schedule treatment for ${bedHealth.unresolvedWithoutTaskCount} active pest/disease ${bedHealth.unresolvedWithoutTaskCount === 1 ? 'issue' : 'issues'}`
        : `Planeeri ravi ${bedHealth.unresolvedWithoutTaskCount} aktiivsele taimeprobleemile`,
      detail: firstOpen
        ? `${firstOpen.bedName ? `${firstOpen.bedName}: ` : ''}${firstOpen.title}`
        : isEn
          ? 'Open Plant Clinic or add a follow-up inspection task.'
          : 'Ava taimekliinik või lisa järelkontrolli ülesanne.'
    });
  }

  if (rotationAudit.conflictBeds > 0) {
    const firstConflict = rotationAlerts.find((a) => a.severity === 'danger') || rotationAlerts[0];
    priorityActions.push({
      id: 'action-rotation-conflict',
      area: 'rotation',
      severity: 'high',
      title: isEn
        ? `Resolve ${rotationAudit.conflictBeds} crop rotation ${rotationAudit.conflictBeds === 1 ? 'conflict' : 'conflicts'}`
        : `Lahenda ${rotationAudit.conflictBeds} viljavahelduse ${rotationAudit.conflictBeds === 1 ? 'konflikt' : 'konflikti'}`,
      detail: firstConflict
        ? `${firstConflict.bedName}: ${firstConflict.message}`
        : isEn
          ? 'Avoid repeating the same botanical family in consecutive years to prevent soil-borne diseases.'
          : 'Väldi sama taimesugukonna kordamist järjestikustel aastatel mullahaiguste ennetamiseks.'
    });
  }

  if (companionConflicts.length > 0) {
    const first = companionConflicts[0];
    priorityActions.push({
      id: 'action-companion-conflict',
      area: 'companions',
      severity: 'high',
      title: isEn
        ? `Separate ${companionConflicts.length} incompatible neighbor ${companionConflicts.length === 1 ? 'pair' : 'pairs'}`
        : `Eralda ${companionConflicts.length} sobimatu ${companionConflicts.length === 1 ? 'naabripaar' : 'naabripaari'}`,
      detail: `${first.bedName}: ${first.plantA} + ${first.plantB} — ${first.reason}`
    });
  }

  if (careSchedule.bedsNeedingWaterCount > 0 && (careSchedule.advice.level === 'urgent' || careSchedule.advice.level === 'moderate')) {
    priorityActions.push({
      id: 'action-watering-plan',
      area: 'watering',
      severity: careSchedule.advice.level === 'urgent' ? 'high' : 'medium',
      title: isEn
        ? `Water ${careSchedule.bedsNeedingWaterCount} ${careSchedule.bedsNeedingWaterCount === 1 ? 'bed' : 'beds'} (~${careSchedule.totalLitersNeeded} L total)`
        : `Kasta ${careSchedule.bedsNeedingWaterCount} ${careSchedule.bedsNeedingWaterCount === 1 ? 'peenar' : 'peenart'} (~${careSchedule.totalLitersNeeded} l kokku)`,
      detail: careSchedule.advice.headline
    });
  }

  if (uncoveredCropNames.length > 0 || reconciledSeeds.vaultExpiredCount > 0 || reconciledSeeds.vaultExpiringSoonCount > 0) {
    const parts: string[] = [];
    if (uncoveredCropNames.length > 0) {
      parts.push(
        isEn
          ? `${uncoveredCropNames.length} planned ${uncoveredCropNames.length === 1 ? 'crop needs' : 'crops need'} seed stock (${uncoveredCropNames.slice(0, 3).join(', ')})`
          : `${uncoveredCropNames.length} planeeritud kultuuril puudub seemnevaru (${uncoveredCropNames.slice(0, 3).join(', ')})`
      );
    }
    if (reconciledSeeds.vaultExpiredCount > 0 || reconciledSeeds.vaultExpiringSoonCount > 0) {
      parts.push(
        isEn
          ? `${reconciledSeeds.vaultExpiredCount} expired, ${reconciledSeeds.vaultExpiringSoonCount} expiring this season`
          : `${reconciledSeeds.vaultExpiredCount} aegunud, ${reconciledSeeds.vaultExpiringSoonCount} aegub sel hooajal`
      );
    }
    priorityActions.push({
      id: 'action-seeds-readiness',
      area: 'seeds',
      severity: uncoveredCropNames.length > 0 ? 'medium' : 'info',
      title: isEn ? 'Review seed vault & shopping list' : 'Vaata üle seemnevaru ja ostunimekiri',
      detail: parts.join(' · ')
    });
  }

  if (priorityActions.length === 0) {
    priorityActions.push({
      id: 'action-all-clear',
      area: 'watering',
      severity: 'info',
      title: isEn ? 'Garden plan is well balanced' : 'Aiaplaan on heas tasakaalus',
      detail: isEn
        ? 'No rotation conflicts, incompatible neighbors, or urgent seed gaps detected for this season.'
        : 'Sel hooajal ei tuvastatud viljavahelduse konflikte, sobimatuid naabreid ega kriitilisi seemnepuudusi.'
    });
  }

  return {
    year: selectedYear,
    generatedAtIso,
    locationName,
    soilType,
    overview: {
      bedCount: beds.length,
      plantedBedCount,
      totalAreaM2,
      totalPlantCount,
      uniqueCropCount: uniqueCropIds.size
    },
    rotation: {
      conflictBedsCount: rotationAudit.conflictBeds,
      cautionBedsCount: rotationAudit.cautionBeds,
      safeBedsCount: rotationAudit.safeBeds + rotationAudit.synergyBeds,
      historyCoveragePct: rotationAudit.historyCoveragePct,
      alerts: rotationAlerts.slice(0, 8)
    },
    companions: {
      beneficialPairsCount,
      conflictPairsCount,
      conflicts: companionConflicts.slice(0, 8)
    },
    seeds: {
      totalPackets: reconciledSeeds.vaultTotalPackets,
      usablePackets: reconciledSeeds.vaultUsablePackets,
      expiringSoonCount: reconciledSeeds.vaultExpiringSoonCount,
      expiredCount: reconciledSeeds.vaultExpiredCount,
      uncoveredCropsCount: uncoveredCropNames.length,
      expiringPacketNames: expiringPacketNames.slice(0, 6),
      uncoveredCropNames: uncoveredCropNames.slice(0, 6)
    },
    hydration: {
      level: careSchedule.advice.level,
      headline: careSchedule.advice.headline,
      totalRain7Days: careSchedule.advice.totalRain7Days,
      totalLitersNeeded: careSchedule.totalLitersNeeded,
      bedsNeedingWaterCount: careSchedule.bedsNeedingWaterCount,
      greenhouseBedCount: careSchedule.greenhouseBedCount,
      heavyFeederBedCount: careSchedule.heavyFeederBedCount
    },
    harvest: {
      totalSeasonKg,
      harvestEntriesCount,
      topCropName,
      topCropKg
    },
    bedHealth,
    priorityActions: priorityActions.slice(0, 4)
  };
}
