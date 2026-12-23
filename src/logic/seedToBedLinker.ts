import type {
  GardenBed,
  Plant,
  SeedPacket,
  SeedViabilityStatus
} from '../types';
import {
  getEstonianVarietiesForPlant,
  type EstonianVarietyRecord
} from '../data/estonianVarieties';
import {
  evaluatePacketViability,
  getDefaultSeedLongevityYears,
  packetMatchesCrop
} from './seedInventoryEngine';
import { normalizeEstonianSearch } from './quickJumpEngine';

export interface VarietyPlacementOption {
  id: string;
  varietyName: string;
  source: 'vault' | 'estonian' | 'catalog';
  seedPacketId?: string;
  packetsRemaining?: number;
  viabilityStatus?: SeedViabilityStatus;
  isMetk?: boolean;
  expiryYear?: number;
}

export interface PacketBedPlacementSummary {
  bedId: string;
  bedName: string;
  count: number;
  matchedByVariety: boolean;
}

export interface VarietyVaultMatch {
  isOwned: boolean;
  usablePackets: number;
  matchingPackets: SeedPacket[];
  primaryPacket: SeedPacket | null;
}

export function normalizeVarietyKey(value?: string | null): string {
  return normalizeEstonianSearch(value || '');
}

/**
 * Resolves a SeedPacket to its matching Plant in the catalog (by plantId first, then Estonian/English crop name).
 */
export function resolvePacketCatalogPlant(
  packet: SeedPacket,
  allPlants: Plant[]
): Plant | null {
  if (packet.plantId) {
    const byId = allPlants.find((p) => p.id === packet.plantId);
    if (byId) return byId;
  }
  const byName = allPlants.find((p) =>
    packetMatchesCrop(packet, p.id, p.name, p.nameEn)
  );
  return byName || null;
}

/**
 * Returns usable (non-expired, packetsRemaining > 0) seed packets for a given plant,
 * sorted with expiring-soon packets first so gardeners use older viable seeds before fresh ones.
 */
export function getUsableVaultPacketsForPlant(
  plant: Plant,
  packets: SeedPacket[],
  referenceYear: number
): Array<{ packet: SeedPacket; viabilityStatus: SeedViabilityStatus }> {
  const rank: Record<SeedViabilityStatus, number> = {
    expiring_soon: 0,
    aging: 1,
    fresh: 2,
    expired: 3
  };

  return packets
    .filter((pkt) => packetMatchesCrop(pkt, plant.id, plant.name, plant.nameEn))
    .map((pkt) => ({
      packet: pkt,
      viability: evaluatePacketViability(pkt, referenceYear)
    }))
    .filter(({ packet, viability }) => viability.isUsable && packet.packetsRemaining > 0)
    .sort((a, b) => {
      const rankDiff = rank[a.viability.status] - rank[b.viability.status];
      if (rankDiff !== 0) return rankDiff;
      return a.packet.expiryYear - b.packet.expiryYear;
    })
    .map(({ packet, viability }) => ({
      packet,
      viabilityStatus: viability.status
    }));
}

/**
 * Checks whether the gardener owns usable seed packets for a specific Estonian variety of a plant.
 */
export function findMatchingPacketsForVariety(
  plant: Plant,
  varietyName: string,
  packets: SeedPacket[],
  referenceYear: number
): VarietyVaultMatch {
  const targetKey = normalizeVarietyKey(varietyName);
  if (!targetKey) {
    return { isOwned: false, usablePackets: 0, matchingPackets: [], primaryPacket: null };
  }

  const matchingPackets = packets.filter((pkt) => {
    if (!packetMatchesCrop(pkt, plant.id, plant.name, plant.nameEn)) return false;
    const pktKey = normalizeVarietyKey(pkt.variety);
    if (!pktKey) return false;
    return pktKey === targetKey || pktKey.includes(targetKey) || targetKey.includes(pktKey);
  });

  let usablePackets = 0;
  let primaryPacket: SeedPacket | null = null;
  for (const pkt of matchingPackets) {
    const v = evaluatePacketViability(pkt, referenceYear);
    if (v.isUsable && pkt.packetsRemaining > 0) {
      usablePackets += Math.max(0, Math.round(pkt.packetsRemaining));
      if (!primaryPacket) primaryPacket = pkt;
    }
  }

  return {
    isOwned: usablePackets > 0,
    usablePackets,
    matchingPackets,
    primaryPacket: primaryPacket || matchingPackets[0] || null
  };
}

/**
 * Builds the deduplicated list of selectable varieties for a plant inside the Bed Designer dock:
 * 1) Owned usable Seed Vault packets (highest priority)
 * 2) Estonian Variety Registry varieties
 * 3) Plant catalog fallback varieties
 */
export function buildVarietyOptionsForPlant(
  plant: Plant,
  packets: SeedPacket[],
  referenceYear: number
): VarietyPlacementOption[] {
  const options: VarietyPlacementOption[] = [];
  const seenKeys = new Set<string>();

  const usablePackets = getUsableVaultPacketsForPlant(plant, packets, referenceYear);
  for (const { packet, viabilityStatus } of usablePackets) {
    const trimmed = (packet.variety || '').trim();
    if (!trimmed) continue;
    const key = normalizeVarietyKey(trimmed);
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    options.push({
      id: `vault:${packet.id}`,
      varietyName: trimmed,
      source: 'vault',
      seedPacketId: packet.id,
      packetsRemaining: packet.packetsRemaining,
      viabilityStatus,
      expiryYear: packet.expiryYear
    });
  }

  const estonianVarieties = getEstonianVarietiesForPlant(plant.id);
  for (const v of estonianVarieties) {
    const key = normalizeVarietyKey(v.name);
    if (!key || seenKeys.has(key)) continue;
    seenKeys.add(key);
    options.push({
      id: `estonian:${v.id}`,
      varietyName: v.name,
      source: 'estonian',
      isMetk: v.origin === 'metk_jogeva'
    });
  }

  for (const rawName of plant.varieties || []) {
    const trimmed = rawName.trim();
    const key = normalizeVarietyKey(trimmed);
    if (!key || seenKeys.has(key)) continue;
    seenKeys.add(key);
    options.push({
      id: `catalog:${key}`,
      varietyName: trimmed,
      source: 'catalog'
    });
  }

  return options;
}

/**
 * Returns which beds currently contain plantings linked to a specific seed packet
 * (matching explicit seedPacketId, or same plantId + matching varietyName, or generic crop if packet has no variety).
 */
export function getPacketBedPlacements(
  packet: SeedPacket,
  beds: GardenBed[],
  allPlants: Plant[]
): PacketBedPlacementSummary[] {
  const resolvedPlant = resolvePacketCatalogPlant(packet, allPlants);
  const targetPlantId = packet.plantId || resolvedPlant?.id;
  const packetVarietyKey = normalizeVarietyKey(packet.variety);

  const summaries: PacketBedPlacementSummary[] = [];

  for (const bed of beds) {
    let exactCount = 0;
    let cropFallbackCount = 0;

    for (const cell of bed.plantings || []) {
      if (cell.seedPacketId && cell.seedPacketId === packet.id) {
        exactCount += 1;
        continue;
      }

      if (targetPlantId && cell.plantId === targetPlantId) {
        const cellVarietyKey = normalizeVarietyKey(cell.varietyName);
        if (packetVarietyKey && cellVarietyKey) {
          if (
            cellVarietyKey === packetVarietyKey ||
            cellVarietyKey.includes(packetVarietyKey) ||
            packetVarietyKey.includes(cellVarietyKey)
          ) {
            exactCount += 1;
          }
        } else if (!packetVarietyKey) {
          cropFallbackCount += 1;
        }
      }
    }

    if (exactCount > 0) {
      summaries.push({
        bedId: bed.id,
        bedName: bed.name,
        count: exactCount,
        matchedByVariety: true
      });
    } else if (cropFallbackCount > 0) {
      summaries.push({
        bedId: bed.id,
        bedName: bed.name,
        count: cropFallbackCount,
        matchedByVariety: false
      });
    }
  }

  return summaries;
}

/**
 * Returns beds where a specific Estonian variety is currently planted.
 */
export function getVarietyBedPlacements(
  plantId: string,
  varietyName: string,
  beds: GardenBed[]
): Array<{ bedId: string; bedName: string; count: number }> {
  const targetKey = normalizeVarietyKey(varietyName);
  if (!targetKey) return [];

  const result: Array<{ bedId: string; bedName: string; count: number }> = [];
  for (const bed of beds) {
    let count = 0;
    for (const cell of bed.plantings || []) {
      if (cell.plantId !== plantId) continue;
      const cellKey = normalizeVarietyKey(cell.varietyName);
      if (!cellKey) continue;
      if (cellKey === targetKey || cellKey.includes(targetKey) || targetKey.includes(cellKey)) {
        count += 1;
      }
    }
    if (count > 0) {
      result.push({ bedId: bed.id, bedName: bed.name, count });
    }
  }
  return result;
}

/**
 * Creates a ready-to-save SeedPacket payload from an Estonian Variety Registry record.
 */
export function buildSeedPacketDraftFromVariety(
  plant: Plant,
  variety: EstonianVarietyRecord,
  referenceYear: number,
  language: 'et' | 'en'
): Omit<SeedPacket, 'id' | 'updatedAt'> {
  const longevity = getDefaultSeedLongevityYears(plant.family || plant.id);
  const purchaseYear = referenceYear;
  const expiryYear = purchaseYear + longevity;
  const brand =
    variety.origin === 'metk_jogeva'
      ? 'METK / Jõgeva'
      : language === 'en'
        ? variety.breederEn
        : variety.breederEt;

  return {
    plantId: plant.id,
    cropName: plant.name,
    cropNameEn: plant.nameEn,
    plantIcon: plant.icon,
    family: plant.family,
    variety: variety.name,
    brand,
    packetsRemaining: 1,
    seedsPerPacket: plant.id === 'tomat' || plant.id === 'baklazaan' || plant.id === 'jalapeno' || plant.id === 'habanero' ? 20 : 50,
    purchaseYear,
    expiryYear,
    notes: language === 'en' ? variety.traitsEn : variety.traitsEt
  };
}
