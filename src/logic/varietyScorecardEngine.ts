import type {
  GardenBed,
  GrowAgainVerdict,
  HarvestQuality,
  JournalEntry,
  Plant,
  SeedPacket
} from '../types';
import { getEstonianVarietiesForPlant } from '../data/estonianVarieties';
import {
  getUsableVaultPacketsForPlant,
  normalizeVarietyKey
} from './seedToBedLinker';

export interface PlantedBedVarietyOption {
  id: string;
  varietyName: string;
  source: 'bed' | 'vault' | 'estonian';
  bedSlotCount?: number;
  seedPacketId?: string;
  isMetk?: boolean;
}

export interface VarietyScorecardRow {
  key: string;
  plantId: string;
  plantName: string;
  plantNameEn?: string;
  varietyName: string;
  isGenericVariety: boolean;
  totalWeightKg: number;
  totalPieces: number;
  harvestCount: number;
  firstHarvestDate: string;
  lastHarvestDate: string;
  avgQualityScore: number | null;
  dominantQuality: HarvestQuality | null;
  growAgain: GrowAgainVerdict | null;
  bedNames: string[];
  seedPacketId: string | null;
  isTopPerformer: boolean;
}

export interface VarietyScorecardSummary {
  rows: VarietyScorecardRow[];
  totalVarieties: number;
  growAgainCount: number;
  totalWeightKg: number;
  totalHarvests: number;
  cropOptions: Array<{ plantId: string; plantName: string; plantNameEn?: string; count: number }>;
}

const QUALITY_SCORE: Record<HarvestQuality, number> = {
  excellent: 4,
  good: 3,
  fair: 2,
  poor: 1
};

function scoreToDominantQuality(avgScore: number | null): HarvestQuality | null {
  if (avgScore === null) return null;
  if (avgScore >= 3.5) return 'excellent';
  if (avgScore >= 2.5) return 'good';
  if (avgScore >= 1.5) return 'fair';
  return 'poor';
}

function resolveEntryWeightKg(entry: JournalEntry): number {
  if (typeof entry.harvestWeightKg === 'number' && Number.isFinite(entry.harvestWeightKg) && entry.harvestWeightKg > 0) {
    return entry.harvestWeightKg;
  }
  if (typeof entry.yieldAmount === 'number' && Number.isFinite(entry.yieldAmount) && entry.yieldAmount > 0) {
    if (entry.yieldUnit === 'g') return entry.yieldAmount / 1000;
    if (entry.yieldUnit === 'kg' || !entry.yieldUnit) return entry.yieldAmount;
  }
  return 0;
}

function resolveEntryPieces(entry: JournalEntry): number {
  if (
    entry.yieldUnit === 'tk' &&
    typeof entry.yieldAmount === 'number' &&
    Number.isFinite(entry.yieldAmount) &&
    entry.yieldAmount > 0
  ) {
    return entry.yieldAmount;
  }
  return 0;
}

function getEntryYear(dateStr?: string | null): number | null {
  if (!dateStr) return null;
  const match = /^(\d{4})/.exec(dateStr.trim());
  if (!match) return null;
  const parsed = Number(match[1]);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Returns deduplicated 1-tap variety options for harvest logging:
 * 1) Varieties actually planted in the selected bed for this crop (with slot counts + seedPacketId)
 * 2) Owned usable Seed Vault packets for this crop
 * 3) Estonian Variety Registry varieties (kept compact so chips remain calm)
 */
export function getPlantedVarietiesForBedCrop(
  bed: GardenBed | null,
  plant: Plant | null,
  seedPackets: SeedPacket[],
  referenceYear: number
): PlantedBedVarietyOption[] {
  if (!plant) return [];

  const options: PlantedBedVarietyOption[] = [];
  const seenKeys = new Set<string>();

  // 1. Varieties actually planted in this bed for this crop
  if (bed && Array.isArray(bed.plantings)) {
    const bedCounts = new Map<
      string,
      { varietyName: string; count: number; seedPacketId?: string }
    >();

    for (const cell of bed.plantings) {
      if (cell.plantId !== plant.id) continue;
      const trimmed = (cell.varietyName || '').trim();
      if (!trimmed) continue;
      const key = normalizeVarietyKey(trimmed);
      if (!key) continue;
      const existing = bedCounts.get(key);
      if (existing) {
        existing.count += 1;
        if (!existing.seedPacketId && cell.seedPacketId) {
          existing.seedPacketId = cell.seedPacketId;
        }
      } else {
        bedCounts.set(key, {
          varietyName: trimmed,
          count: 1,
          seedPacketId: cell.seedPacketId
        });
      }
    }

    const sortedBedVarieties = Array.from(bedCounts.entries()).sort((a, b) => b[1].count - a[1].count);
    for (const [key, info] of sortedBedVarieties) {
      seenKeys.add(key);
      options.push({
        id: `bed:${key}`,
        varietyName: info.varietyName,
        source: 'bed',
        bedSlotCount: info.count,
        seedPacketId: info.seedPacketId
      });
    }
  }

  // 2. Owned usable Seed Vault packets for this crop
  const usablePackets = getUsableVaultPacketsForPlant(plant, seedPackets, referenceYear);
  for (const { packet } of usablePackets) {
    const trimmed = (packet.variety || '').trim();
    if (!trimmed) continue;
    const key = normalizeVarietyKey(trimmed);
    if (!key || seenKeys.has(key)) continue;
    seenKeys.add(key);
    options.push({
      id: `vault:${packet.id}`,
      varietyName: trimmed,
      source: 'vault',
      seedPacketId: packet.id
    });
  }

  // 3. Estonian Variety Registry fallback (limit to keep chip list crisp)
  const estonianVarieties = getEstonianVarietiesForPlant(plant.id);
  let addedRegistry = 0;
  for (const v of estonianVarieties) {
    if (addedRegistry >= 6 && options.length >= 6) break;
    const key = normalizeVarietyKey(v.name);
    if (!key || seenKeys.has(key)) continue;
    seenKeys.add(key);
    addedRegistry += 1;
    options.push({
      id: `estonian:${v.id}`,
      varietyName: v.name,
      source: 'estonian',
      isMetk: v.origin === 'metk_jogeva'
    });
  }

  return options;
}

/**
 * Formats an ISO date (YYYY-MM-DD) as compact DD.MM (Estonian fieldbook style).
 */
export function formatShortEstonianDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec((isoDate || '').trim());
  if (!match) return isoDate || '—';
  return `${match[3]}.${match[2]}`;
}

export function formatGrowAgainLabel(
  verdict: GrowAgainVerdict | null | undefined,
  language: 'et' | 'en'
): string {
  const isEn = language === 'en';
  switch (verdict) {
    case 'yes':
      return isEn ? 'Grow again' : 'Kasvatan jälle';
    case 'maybe':
      return isEn ? 'Maybe' : 'Võib-olla';
    case 'no':
      return isEn ? 'Skip next year' : 'Ei korda';
    default:
      return isEn ? 'Unrated' : 'Hindamata';
  }
}

/**
 * Computes seasonal per-variety harvest performance metrics from Journal entries.
 */
export function calculateVarietyScorecard(params: {
  journal: JournalEntry[];
  beds: GardenBed[];
  allPlants: Plant[];
  year?: number | 'all';
}): VarietyScorecardSummary {
  const { journal, beds, allPlants, year = 'all' } = params;

  const plantById = new Map(allPlants.map((p) => [p.id, p]));
  const bedById = new Map(beds.map((b) => [b.id, b]));

  interface GroupAccumulator {
    key: string;
    plantId: string;
    plantName: string;
    plantNameEn?: string;
    varietyName: string;
    isGenericVariety: boolean;
    totalWeightKg: number;
    totalPieces: number;
    harvestCount: number;
    firstHarvestDate: string;
    lastHarvestDate: string;
    qualitySum: number;
    qualityCount: number;
    growAgain: GrowAgainVerdict | null;
    growAgainDate: string;
    bedNamesSet: Set<string>;
    seedPacketId: string | null;
  }

  const groups = new Map<string, GroupAccumulator>();

  for (const entry of journal) {
    if (entry.category !== 'harvest') continue;
    if (year !== 'all') {
      const entryYear = getEntryYear(entry.date);
      if (entryYear !== year) continue;
    }

    const plantObj = entry.plantId ? plantById.get(entry.plantId) : undefined;
    const plantId = entry.plantId || plantObj?.id || normalizeVarietyKey(entry.plantName || entry.title) || 'unknown';
    const plantName = plantObj?.name || entry.plantName || entry.title;
    const plantNameEn = plantObj?.nameEn;

    const trimmedVariety = (entry.varietyName || '').trim();
    const isGenericVariety = trimmedVariety.length === 0;
    const varietyNorm = isGenericVariety ? '__generic__' : normalizeVarietyKey(trimmedVariety);
    const key = `${plantId}::${varietyNorm}`;

    const weightKg = resolveEntryWeightKg(entry);
    const pieces = resolveEntryPieces(entry);
    const dateStr = (entry.date || '').trim();
    const resolvedBedName =
      entry.bedName || (entry.bedId ? bedById.get(entry.bedId)?.name : undefined) || null;

    let acc = groups.get(key);
    if (!acc) {
      acc = {
        key,
        plantId,
        plantName,
        plantNameEn,
        varietyName: trimmedVariety,
        isGenericVariety,
        totalWeightKg: 0,
        totalPieces: 0,
        harvestCount: 0,
        firstHarvestDate: dateStr,
        lastHarvestDate: dateStr,
        qualitySum: 0,
        qualityCount: 0,
        growAgain: null,
        growAgainDate: '',
        bedNamesSet: new Set<string>(),
        seedPacketId: entry.seedPacketId || null
      };
      groups.set(key, acc);
    }

    acc.totalWeightKg += weightKg;
    acc.totalPieces += pieces;
    acc.harvestCount += 1;

    if (dateStr) {
      if (!acc.firstHarvestDate || dateStr < acc.firstHarvestDate) {
        acc.firstHarvestDate = dateStr;
      }
      if (!acc.lastHarvestDate || dateStr > acc.lastHarvestDate) {
        acc.lastHarvestDate = dateStr;
      }
    }

    if (entry.harvestQuality && entry.harvestQuality in QUALITY_SCORE) {
      acc.qualitySum += QUALITY_SCORE[entry.harvestQuality];
      acc.qualityCount += 1;
    }

    if (entry.growAgain) {
      if (!acc.growAgain || dateStr >= acc.growAgainDate) {
        acc.growAgain = entry.growAgain;
        acc.growAgainDate = dateStr;
      }
    }

    if (resolvedBedName) {
      acc.bedNamesSet.add(resolvedBedName);
    }

    if (!acc.seedPacketId && entry.seedPacketId) {
      acc.seedPacketId = entry.seedPacketId;
    }
  }

  const rawRows: VarietyScorecardRow[] = Array.from(groups.values()).map((acc) => {
    const avgQualityScore =
      acc.qualityCount > 0 ? Math.round((acc.qualitySum / acc.qualityCount) * 10) / 10 : null;
    const dominantQuality = scoreToDominantQuality(avgQualityScore);
    const totalWeightKg = Math.round(acc.totalWeightKg * 100) / 100;
    const totalPieces = Math.round(acc.totalPieces * 10) / 10;

    const isTopPerformer =
      !acc.isGenericVariety &&
      (acc.growAgain === 'yes' ||
        (acc.growAgain !== 'no' && avgQualityScore !== null && avgQualityScore >= 3.5));

    return {
      key: acc.key,
      plantId: acc.plantId,
      plantName: acc.plantName,
      plantNameEn: acc.plantNameEn,
      varietyName: acc.varietyName,
      isGenericVariety: acc.isGenericVariety,
      totalWeightKg,
      totalPieces,
      harvestCount: acc.harvestCount,
      firstHarvestDate: acc.firstHarvestDate,
      lastHarvestDate: acc.lastHarvestDate,
      avgQualityScore,
      dominantQuality,
      growAgain: acc.growAgain,
      bedNames: Array.from(acc.bedNamesSet),
      seedPacketId: acc.seedPacketId,
      isTopPerformer
    };
  });

  // Sort: named varieties before generic, then Grow Again ('yes' > 'maybe' > null > 'no'), then avg quality, then total weight/pieces
  const verdictRank = (v: GrowAgainVerdict | null): number => {
    if (v === 'yes') return 3;
    if (v === 'maybe') return 2;
    if (v === null) return 1;
    return 0;
  };

  rawRows.sort((a, b) => {
    if (a.isGenericVariety !== b.isGenericVariety) return a.isGenericVariety ? 1 : -1;
    const verdictDiff = verdictRank(b.growAgain) - verdictRank(a.growAgain);
    if (verdictDiff !== 0) return verdictDiff;
    const qualDiff = (b.avgQualityScore ?? 0) - (a.avgQualityScore ?? 0);
    if (qualDiff !== 0) return qualDiff;
    if (b.totalWeightKg !== a.totalWeightKg) return b.totalWeightKg - a.totalWeightKg;
    if (b.totalPieces !== a.totalPieces) return b.totalPieces - a.totalPieces;
    return b.harvestCount - a.harvestCount;
  });

  const cropCounts = new Map<string, { plantId: string; plantName: string; plantNameEn?: string; count: number }>();
  let totalWeightKg = 0;
  let totalHarvests = 0;
  let growAgainCount = 0;

  for (const row of rawRows) {
    totalWeightKg += row.totalWeightKg;
    totalHarvests += row.harvestCount;
    if (row.growAgain === 'yes') growAgainCount += 1;
    const existing = cropCounts.get(row.plantId);
    if (existing) {
      existing.count += 1;
    } else {
      cropCounts.set(row.plantId, {
        plantId: row.plantId,
        plantName: row.plantName,
        plantNameEn: row.plantNameEn,
        count: 1
      });
    }
  }

  return {
    rows: rawRows,
    totalVarieties: rawRows.filter((r) => !r.isGenericVariety).length,
    growAgainCount,
    totalWeightKg: Math.round(totalWeightKg * 100) / 100,
    totalHarvests,
    cropOptions: Array.from(cropCounts.values()).sort((a, b) => b.count - a.count)
  };
}
