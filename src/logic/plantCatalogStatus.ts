import type { CustomShoppingItem, GardenBed, Plant, SeedPacket } from '../types';
import {
  evaluatePacketViability,
  getDefaultSeedLongevityYears,
  getPlantVaultSummary
} from './seedInventoryEngine';

export interface PlantCatalogQuickStatus {
  plantedCount: number;
  bedNames: string[];
  usablePackets: number;
  expiringSoonPackets: number;
  expiredPackets: number;
  inShoppingList: boolean;
  isSowOrPlantNow: boolean;
}

export interface CatalogSeedVaultSummary {
  totalPackets: number;
  freshCount: number;
  lowStockCount: number;
  expiringSoonCount: number;
  expiredCount: number;
  restockCount: number;
}

/**
 * Checks whether a catalog plant already appears in the user's custom shopping list.
 */
export function isPlantInShoppingList(
  plant: Pick<Plant, 'name' | 'nameEn'>,
  customItems: CustomShoppingItem[]
): boolean {
  const candidates = [plant.name, plant.nameEn]
    .filter((value): value is string => Boolean(value && value.trim().length > 0))
    .map((value) => value.trim().toLowerCase());

  if (candidates.length === 0 || customItems.length === 0) return false;

  return customItems.some((item) => {
    if (item.category !== 'seeds') return false;
    const itemName = item.name.trim().toLowerCase();
    return candidates.some(
      (candidate) =>
        itemName === candidate ||
        itemName.startsWith(`${candidate} (`) ||
        itemName.startsWith(`${candidate} `)
    );
  });
}

/**
 * Computes calm, compact Seed Vault totals for the Plant Catalog Seed Vault tab header.
 */
export function summarizeSeedVaultForCatalog(
  packets: SeedPacket[],
  referenceYear: number
): CatalogSeedVaultSummary {
  let totalPackets = 0;
  let freshCount = 0;
  let lowStockCount = 0;
  let expiringSoonCount = 0;
  let expiredCount = 0;
  let restockCount = 0;

  for (const packet of packets) {
    const qty = Math.max(0, Math.round(packet.packetsRemaining));
    totalPackets += qty;
    const viability = evaluatePacketViability(packet, referenceYear);
    if (viability.status === 'expired') {
      expiredCount += 1;
      restockCount += 1;
    } else if (viability.status === 'expiring_soon') {
      expiringSoonCount += 1;
      if (qty <= 1) {
        lowStockCount += 1;
      }
      restockCount += 1;
    } else {
      freshCount += 1;
      if (qty <= 1) {
        lowStockCount += 1;
        restockCount += 1;
      }
    }
  }

  return {
    totalPackets,
    freshCount,
    lowStockCount,
    expiringSoonCount,
    expiredCount,
    restockCount
  };
}

/**
 * Computes live cross-feature status for a Plant Catalog entry
 * (bed presence, Seed Vault packet stock/expiry, shopping list state, and active sowing window).
 */
export function buildPlantCatalogStatus(params: {
  plant: Plant;
  beds: GardenBed[];
  seedPackets: SeedPacket[];
  customShoppingItems?: CustomShoppingItem[];
  referenceYear: number;
  isSowOrPlantNow?: boolean;
}): PlantCatalogQuickStatus {
  const {
    plant,
    beds,
    seedPackets,
    customShoppingItems = [],
    referenceYear,
    isSowOrPlantNow = false
  } = params;
  const bedNames: string[] = [];
  let plantedCount = 0;

  for (const bed of beds || []) {
    const matches = (bed.plantings || []).filter((cell) => cell.plantId === plant.id);
    if (matches.length > 0) {
      plantedCount += matches.length;
      if (bed.name && !bedNames.includes(bed.name)) {
        bedNames.push(bed.name);
      }
    }
  }

  const vault = getPlantVaultSummary(
    plant.id,
    plant.name,
    plant.nameEn,
    seedPackets,
    referenceYear
  );

  return {
    plantedCount,
    bedNames,
    usablePackets: vault.usablePackets,
    expiringSoonPackets: vault.expiringSoonPackets,
    expiredPackets: vault.expiredPackets,
    inShoppingList: isPlantInShoppingList(plant, customShoppingItems),
    isSowOrPlantNow
  };
}

/**
 * Builds a clean default Seed Vault packet draft for 1-tap saving from the Plant Catalog.
 */
export function buildQuickSeedPacketDraft(
  plant: Plant,
  purchaseYear: number
): Omit<SeedPacket, 'id' | 'updatedAt'> {
  const longevity = getDefaultSeedLongevityYears(plant.family || plant.id);
  const firstVariety = plant.varieties?.find((v) => v.trim().length > 0)?.trim() || '';

  return {
    plantId: plant.id,
    cropName: plant.name,
    cropNameEn: plant.nameEn,
    plantIcon: plant.icon,
    family: plant.family,
    variety: firstVariety,
    brand: '',
    packetsRemaining: 1,
    seedsPerPacket: 25,
    purchaseYear,
    expiryYear: purchaseYear + longevity,
    storageLocation: '',
    notes: ''
  };
}
