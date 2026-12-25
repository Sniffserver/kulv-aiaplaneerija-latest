import type {
  BedPlantingCell,
  GardenBed,
  GrowingCycle,
  Plant,
  SeasonWave,
  SeedPacket,
  SeedViabilityStatus
} from '../types';
import { resolveCropCanopyProfile, getBedDimensionsCm } from './bedDesignerEngine';
import {
  evaluatePacketViability,
  packetMatchesCrop
} from './seedInventoryEngine';
import {
  findMatchingPacketsForVariety,
  getUsableVaultPacketsForPlant,
  normalizeVarietyKey,
  resolvePacketCatalogPlant
} from './seedToBedLinker';

export interface CycleSeedPacketMatch {
  packet: SeedPacket | null;
  viabilityStatus?: SeedViabilityStatus;
  matchedByVariety: boolean;
  isUsable: boolean;
}

export interface BedSlotCapacitySummary {
  bedId: string;
  bedName: string;
  cols: number;
  rows: number;
  totalSlots: number;
  occupiedSlots: number;
  openSlots: number;
  openCoords: Array<{ gridX: number; gridY: number }>;
  isGreenhouse: boolean;
}

export interface AutoFillTransplantResult {
  newPlantings: BedPlantingCell[];
  nextBedPlantings: BedPlantingCell[];
  placedCount: number;
  requestedCount: number;
  remainingShortfall: number;
  totalOpenBefore: number;
  totalOpenAfter: number;
}

export interface CycleBedSlotSummary {
  placedSlots: number;
  primaryBedId: string | null;
  primaryBedName: string | null;
  byBed: Array<{ bedId: string; bedName: string; count: number }>;
}

/**
 * Infers a season wave ('spring' | 'summer' | 'autumn') from an ISO date string (YYYY-MM-DD).
 */
export function inferSeasonWaveFromIsoDate(isoDate?: string | null): SeasonWave {
  const match = /^\d{4}-(\d{2})-\d{2}$/.exec((isoDate || '').trim());
  const month = match ? Number(match[1]) : 5;
  if (month <= 5) return 'spring';
  if (month <= 8) return 'summer';
  return 'autumn';
}

/**
 * Silently matches an owned Seed Vault packet for a growing cycle by explicit seedPacketId
 * or by crop + normalized variety name (preferring usable, expiring-soon packets first).
 */
export function autoMatchCycleSeedPacket(
  target: {
    plantId?: string | null;
    plantName?: string | null;
    variety?: string | null;
    seedPacketId?: string | null;
  },
  packets: SeedPacket[],
  allPlants: Plant[],
  referenceYear: number
): CycleSeedPacketMatch {
  if (!packets || packets.length === 0) {
    return { packet: null, matchedByVariety: false, isUsable: false };
  }

  // 1) Explicit stored link if still present in vault
  if (target.seedPacketId) {
    const explicit = packets.find((p) => p.id === target.seedPacketId);
    if (explicit) {
      const viability = evaluatePacketViability(explicit, referenceYear);
      const varietyMatch =
        Boolean(normalizeVarietyKey(target.variety)) &&
        normalizeVarietyKey(explicit.variety) === normalizeVarietyKey(target.variety);
      return {
        packet: explicit,
        viabilityStatus: viability.status,
        matchedByVariety: varietyMatch || Boolean(explicit.variety?.trim()),
        isUsable: viability.isUsable && explicit.packetsRemaining > 0
      };
    }
  }

  // Resolve plant record for robust crop matching
  const resolvedPlant: Plant | null =
    (target.plantId ? allPlants.find((p) => p.id === target.plantId) : null) ||
    (target.plantName
      ? allPlants.find(
          (p) =>
            normalizeVarietyKey(p.name) === normalizeVarietyKey(target.plantName) ||
            normalizeVarietyKey(p.nameEn) === normalizeVarietyKey(target.plantName)
        )
      : null) ||
    null;

  const trimmedVariety = (target.variety || '').trim();
  const targetVarietyKey = normalizeVarietyKey(trimmedVariety);

  // 2) Exact or partial variety match via catalog plant (prefer usable + earliest expiryYear)
  if (resolvedPlant && targetVarietyKey) {
    const vaultMatch = findMatchingPacketsForVariety(
      resolvedPlant,
      trimmedVariety,
      packets,
      referenceYear
    );
    if (vaultMatch.matchingPackets.length > 0) {
      const sorted = [...vaultMatch.matchingPackets].sort((a, b) => {
        const av = evaluatePacketViability(a, referenceYear);
        const bv = evaluatePacketViability(b, referenceYear);
        const aUsable = av.isUsable && a.packetsRemaining > 0 ? 0 : 1;
        const bUsable = bv.isUsable && b.packetsRemaining > 0 ? 0 : 1;
        if (aUsable !== bUsable) return aUsable - bUsable;
        return a.expiryYear - b.expiryYear;
      });
      const best = sorted[0];
      const viability = evaluatePacketViability(best, referenceYear);
      return {
        packet: best,
        viabilityStatus: viability.status,
        matchedByVariety: true,
        isUsable: viability.isUsable && best.packetsRemaining > 0
      };
    }
  }

  // 3) Custom crop (not in catalog) with crop name + variety match
  if (!resolvedPlant && target.plantName && targetVarietyKey) {
    const customCandidates = packets.filter((pkt) => {
      if (!packetMatchesCrop(pkt, target.plantId || '', target.plantName || '', target.plantName || '')) {
        return false;
      }
      const pktVar = normalizeVarietyKey(pkt.variety);
      if (!pktVar) return false;
      return pktVar === targetVarietyKey || pktVar.includes(targetVarietyKey) || targetVarietyKey.includes(pktVar);
    });
    if (customCandidates.length > 0) {
      const sorted = [...customCandidates].sort((a, b) => {
        const av = evaluatePacketViability(a, referenceYear);
        const bv = evaluatePacketViability(b, referenceYear);
        const aScore = av.isUsable && a.packetsRemaining > 0 ? 0 : 1;
        const bScore = bv.isUsable && b.packetsRemaining > 0 ? 0 : 1;
        if (aScore !== bScore) return aScore - bScore;
        return a.expiryYear - b.expiryYear;
      });
      const best = sorted[0];
      const viability = evaluatePacketViability(best, referenceYear);
      return {
        packet: best,
        viabilityStatus: viability.status,
        matchedByVariety: true,
        isUsable: viability.isUsable && best.packetsRemaining > 0
      };
    }
  }

  // 4) No variety typed: gently match a single usable crop-level packet if owned
  if (!targetVarietyKey && resolvedPlant) {
    const usable = getUsableVaultPacketsForPlant(resolvedPlant, packets, referenceYear);
    if (usable.length > 0) {
      return {
        packet: usable[0].packet,
        viabilityStatus: usable[0].viabilityStatus,
        matchedByVariety: false,
        isUsable: true
      };
    }
  }

  return { packet: null, matchedByVariety: false, isUsable: false };
}

/**
 * Computes open grid slot capacity for a garden bed, ordering open slots agronomically
 * (tall crops start from northern/back rows; low crops start from southern/front rows).
 */
export function getBedSlotCapacitySummary(
  bed: GardenBed,
  options: {
    plant?: Plant | null;
    seasonWave?: SeasonWave;
  } = {}
): BedSlotCapacitySummary {
  const dims = getBedDimensionsCm(bed);
  const occupied = new Set<string>();

  for (const cell of bed.plantings || []) {
    if (
      options.seasonWave &&
      cell.seasonWave &&
      cell.seasonWave !== options.seasonWave
    ) {
      continue;
    }
    const cx = Math.max(0, Math.min(dims.cols - 1, Math.round(cell.gridX)));
    const cy = Math.max(0, Math.min(dims.rows - 1, Math.round(cell.gridY)));
    occupied.add(`${cx}:${cy}`);
  }

  const heightTier = options.plant ? resolveCropCanopyProfile(options.plant).tier : 'medium';
  const rowOrder: number[] = [];
  if (heightTier === 'low') {
    for (let y = dims.rows - 1; y >= 0; y -= 1) rowOrder.push(y);
  } else {
    for (let y = 0; y < dims.rows; y += 1) rowOrder.push(y);
  }

  const openCoords: Array<{ gridX: number; gridY: number }> = [];
  for (const gridY of rowOrder) {
    for (let gridX = 0; gridX < dims.cols; gridX += 1) {
      if (!occupied.has(`${gridX}:${gridY}`)) {
        openCoords.push({ gridX, gridY });
      }
    }
  }

  const totalSlots = dims.cols * dims.rows;
  return {
    bedId: bed.id,
    bedName: bed.name,
    cols: dims.cols,
    rows: dims.rows,
    totalSlots,
    occupiedSlots: totalSlots - openCoords.length,
    openSlots: openCoords.length,
    openCoords,
    isGreenhouse: bed.type === 'greenhouse' || bed.coverType === 'greenhouse'
  };
}

/**
 * Picks the smartest default bed for transplanting a cycle:
 * 1) Existing cycle.bedId if valid (and prefers one with open slots if available)
 * 2) Greenhouse bed for greenhouse crops with open slots
 * 3) lastUsedBedId if it has open slots
 * 4) First bed with open slots, otherwise first bed
 */
export function pickRecommendedBedForCycle(
  cycle: Pick<GrowingCycle, 'bedId' | 'plantId'>,
  beds: GardenBed[],
  plant: Plant | null,
  lastUsedBedId?: string | null
): GardenBed | null {
  if (beds.length === 0) return null;

  if (cycle.bedId) {
    const assigned = beds.find((b) => b.id === cycle.bedId);
    if (assigned) return assigned;
  }

  const summaries = beds.map((bed) => ({
    bed,
    cap: getBedSlotCapacitySummary(bed, { plant })
  }));

  if (plant?.isGreenhouseCrop) {
    const openGh = summaries.find((s) => s.cap.isGreenhouse && s.cap.openSlots > 0);
    if (openGh) return openGh.bed;
    const anyGh = summaries.find((s) => s.cap.isGreenhouse);
    if (anyGh) return anyGh.bed;
  }

  if (lastUsedBedId) {
    const lastUsed = summaries.find((s) => s.bed.id === lastUsedBedId && s.cap.openSlots > 0);
    if (lastUsed) return lastUsed.bed;
  }

  const firstWithRoom = summaries.find((s) => s.cap.openSlots > 0);
  return firstWithRoom ? firstWithRoom.bed : beds[0];
}

/**
 * Builds BedPlantingCell items to immediately auto-fill open slots in `bed`
 * when transplanting seedlings from a GrowingCycle.
 */
export function buildAutoFillTransplantPlantings(
  bed: GardenBed,
  cycle: GrowingCycle,
  plant: Plant | null,
  options: {
    requestedCount: number;
    actualDate: string;
    seedPacketId?: string | null;
    seasonWave?: SeasonWave;
    createCellId: () => string;
  }
): AutoFillTransplantResult {
  const safeRequested = Math.max(1, Math.round(options.requestedCount));
  const seasonWave = options.seasonWave || inferSeasonWaveFromIsoDate(options.actualDate);
  const dims = getBedDimensionsCm(bed);
  const capacity = getBedSlotCapacitySummary(bed, { plant, seasonWave });

  const slotsToFill = capacity.openCoords.slice(0, safeRequested);
  const parsedYear = Number((options.actualDate || '').slice(0, 4));
  const year = Number.isFinite(parsedYear) && parsedYear >= 2000 ? parsedYear : cycle.seasonYear;
  const resolvedPlantId = plant?.id || cycle.plantId || `custom_${normalizeVarietyKey(cycle.plantName) || 'crop'}`;
  const resolvedPlantName = plant?.name || cycle.plantName;
  const resolvedPlantIcon = plant?.icon || cycle.plantIcon || '🌱';
  const resolvedVariety = cycle.variety?.trim() || undefined;
  const resolvedSeedPacketId = options.seedPacketId ?? cycle.seedPacketId ?? undefined;

  const newPlantings: BedPlantingCell[] = slotsToFill.map(({ gridX, gridY }) => ({
    id: options.createCellId(),
    bedId: bed.id,
    plantId: resolvedPlantId,
    plantName: resolvedPlantName,
    plantIcon: resolvedPlantIcon,
    ...(resolvedVariety ? { varietyName: resolvedVariety } : {}),
    ...(resolvedSeedPacketId ? { seedPacketId: resolvedSeedPacketId } : {}),
    growingCycleId: cycle.id,
    gridX,
    gridY,
    xCm: Math.round((gridX + 0.5) * dims.cellWidthCm),
    yCm: Math.round((gridY + 0.5) * dims.cellHeightCm),
    placementMode: bed.layoutMode || 'grid',
    year,
    dateAdded: options.actualDate,
    seasonWave
  }));

  const existingPlantings = bed.plantings || [];
  const nextBedPlantings = [...existingPlantings, ...newPlantings];

  return {
    newPlantings,
    nextBedPlantings,
    placedCount: newPlantings.length,
    requestedCount: safeRequested,
    remainingShortfall: Math.max(0, safeRequested - newPlantings.length),
    totalOpenBefore: capacity.openSlots,
    totalOpenAfter: Math.max(0, capacity.openSlots - newPlantings.length)
  };
}

/**
 * Computes how many live slots across all beds belong to a given GrowingCycle.
 * Checks explicit `growingCycleId` first, then falls back to `placedSlotIds`,
 * then (only if cycle is transplanted/harvesting with an assigned bedId) same bed + plant + variety.
 */
export function getCycleBedSlotSummary(
  cycle: GrowingCycle,
  beds: GardenBed[]
): CycleBedSlotSummary {
  const placedSlotIdSet = new Set(cycle.placedSlotIds || []);
  const cycleVarietyKey = normalizeVarietyKey(cycle.variety);
  const byBed: Array<{ bedId: string; bedName: string; count: number }> = [];
  let total = 0;

  for (const bed of beds) {
    let explicitCount = 0;
    let inferredCount = 0;

    for (const cell of bed.plantings || []) {
      if (cell.growingCycleId === cycle.id || (placedSlotIdSet.size > 0 && placedSlotIdSet.has(cell.id))) {
        explicitCount += 1;
        continue;
      }

      if (
        (cycle.stage === 'transplanted' || cycle.stage === 'harvesting') &&
        cycle.bedId === bed.id &&
        cycle.plantId &&
        cell.plantId === cycle.plantId
      ) {
        const cellVarKey = normalizeVarietyKey(cell.varietyName);
        if (!cycleVarietyKey || !cellVarKey || cellVarKey === cycleVarietyKey) {
          inferredCount += 1;
        }
      }
    }

    const bedCount = explicitCount > 0 ? explicitCount : inferredCount;
    if (bedCount > 0) {
      byBed.push({ bedId: bed.id, bedName: bed.name, count: bedCount });
      total += bedCount;
    }
  }

  const primary = byBed.find((b) => b.bedId === cycle.bedId) || byBed[0] || null;
  return {
    placedSlots: total,
    primaryBedId: primary?.bedId || cycle.bedId || null,
    primaryBedName: primary?.bedName || cycle.bedName || null,
    byBed
  };
}

/**
 * Finds active (non-completed) GrowingCycles linked to a given SeedPacket,
 * either via explicit seedPacketId or silent plant + variety matching.
 */
export function getActiveCyclesForSeedPacket(
  packet: SeedPacket,
  cycles: GrowingCycle[],
  allPlants: Plant[]
): GrowingCycle[] {
  if (!cycles || cycles.length === 0) return [];
  const resolvedPlant = resolvePacketCatalogPlant(packet, allPlants);
  const targetPlantId = packet.plantId || resolvedPlant?.id || null;
  const pktVarietyKey = normalizeVarietyKey(packet.variety);

  return cycles.filter((cycle) => {
    if (cycle.stage === 'completed') return false;
    if (cycle.seedPacketId && cycle.seedPacketId === packet.id) return true;

    const plantMatch =
      (targetPlantId && cycle.plantId === targetPlantId) ||
      packetMatchesCrop(packet, cycle.plantId || '', cycle.plantName, cycle.plantName);
    if (!plantMatch) return false;

    const cycleVarKey = normalizeVarietyKey(cycle.variety);
    if (pktVarietyKey && cycleVarKey) {
      return (
        cycleVarKey === pktVarietyKey ||
        cycleVarKey.includes(pktVarietyKey) ||
        pktVarietyKey.includes(cycleVarKey)
      );
    }
    return !pktVarietyKey && !cycleVarKey;
  });
}
