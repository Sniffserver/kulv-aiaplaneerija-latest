import type { Plant } from '../types';

/**
 * Returns the localized display name for a catalog plant.
 * Falls back cleanly to Estonian `name` or a supplied fallback if `nameEn` is absent.
 */
export function getLocalizedPlantName(
  plant: Pick<Plant, 'name' | 'nameEn'> | null | undefined,
  language: 'et' | 'en',
  fallback = ''
): string {
  if (!plant) return fallback;
  if (language === 'en') {
    const en = plant.nameEn?.trim();
    if (en) return en;
  }
  return plant.name || fallback;
}

/**
 * Resolves a localized plant name from a saved planting reference (`plantId` + saved `plantName`).
 * Ensures beds planted in one language render properly when the user switches between ET and EN.
 */
export function resolvePlantDisplayName(
  plantId: string | null | undefined,
  fallbackName: string,
  allPlants: readonly Plant[],
  language: 'et' | 'en'
): string {
  if (plantId) {
    const match = allPlants.find((p) => p.id === plantId);
    if (match) {
      return getLocalizedPlantName(match, language, fallbackName);
    }
  }
  return fallbackName;
}
