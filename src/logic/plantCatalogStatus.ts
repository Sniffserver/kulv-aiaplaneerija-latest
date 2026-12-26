import type { GardenBed, Plant, SeedPacket } from '../types';
import { getDefaultSeedLongevityYears, getPlantVaultSummary } from './seedInventoryEngine';

export interface PlantCatalogQuickStatus {
  plantedCount: number;
  bedNames: string[];
  usablePackets: number;
  expiredPackets: number;
  isSowOrPlantNow: boolean;
}

/**
 * Computes live cross-feature status for a Plant Catalog entry
 * (bed presence, Seed Vault packet stock, and active sowing window).
 */
export function buildPlantCatalogStatus(params: {
  plant: Plant;
  beds: GardenBed[];
  seedPackets: SeedPacket[];
  referenceYear: number;
  isSowOrPlantNow?: boolean;
}): PlantCatalogQuickStatus {
  const { plant, beds, seedPackets, referenceYear, isSowOrPlantNow = false } = params;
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
    expiredPackets: vault.expiredPackets,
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
