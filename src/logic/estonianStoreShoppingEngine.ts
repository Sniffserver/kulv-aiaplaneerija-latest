/**
 * Smart Estonian garden store routing, estimated EUR reference pricing,
 * store-grouped shopping baskets, and automatic starter supply suggestions.
 *
 * All outbound URLs are built strictly through the allowlisted HTTPS helper
 * in src/data/estonianSeedStores.ts (zero PII, zero unvalidated origins).
 */

import {
  buildEstonianStoreSearchUrl,
  ESTONIAN_SEED_STORES,
  type EstonianSeedStore,
  type EstonianStoreId
} from '../data/estonianSeedStores';
import type {
  CustomShoppingCategory,
  CustomShoppingItem,
  EstonianStorePreference,
  GardenBed
} from '../types';
import type {
  ReconciledSeedShoppingSummary,
  ReconciledShoppingLineItem
} from './seedInventoryEngine';
import type {
  PropagationMethod,
  SeedTransplantShoppingReport
} from './seedTransplantShoppingEngine';

export interface EstonianStoreBasketEntry {
  id: string;
  kind: 'crop' | 'custom';
  checkKey?: string;
  customItemId?: string;
  plantId?: string;
  icon: string;
  nameEt: string;
  nameEn: string;
  searchQuery: string;
  storeUrl: string;
  quantity: number;
  unitEt: string;
  unitEn: string;
  checked: boolean;
  unitPriceEur: number;
  isEstimatedPrice: boolean;
  lineTotalEur: number;
  reasonEt: string;
  reasonEn: string;
  method?: PropagationMethod;
  category?: CustomShoppingCategory;
}

export interface EstonianStoreBasket {
  store: EstonianSeedStore;
  entries: EstonianStoreBasketEntry[];
  totalItems: number;
  remainingItems: number;
  checkedItems: number;
  estimatedSubtotalEur: number;
  hasEstimatedPrices: boolean;
}

export interface EstonianStoreShoppingPlan {
  preference: EstonianStorePreference;
  baskets: EstonianStoreBasket[];
  totalStoresWithItems: number;
  totalItems: number;
  totalRemainingItems: number;
  grandEstimatedTotalEur: number;
  hasEstimatedPrices: boolean;
}

export interface RecommendedStarterSupply {
  key: string;
  nameEt: string;
  nameEn: string;
  category: CustomShoppingCategory;
  quantity: number;
  unitEt: string;
  unitEn: string;
  unitPriceEur: number;
  storeId: EstonianStoreId;
  reasonEt: string;
  reasonEn: string;
}

/**
 * Transparent Estonian reference unit prices (EUR) used only when the gardener
 * has not entered a custom price for an item.
 */
export function estimateEstonianCropUnitPriceEur(row: ReconciledShoppingLineItem): number {
  const key = `${row.demand.plantId} ${row.demand.plantName} ${row.demand.plantNameEn} ${row.demand.family}`.toLowerCase();

  if (row.unitKind === 'sets') {
    if (key.includes('kartul') || key.includes('potato')) return 0.35;
    if (key.includes('küüslauk') || key.includes('garlic')) return 0.3;
    return 0.25;
  }

  // Hybrid fruiting crops (tomatoes, peppers, cucumbers, squash)
  if (
    key.includes('tomat') ||
    key.includes('paprika') ||
    key.includes('pepper') ||
    key.includes('kurk') ||
    key.includes('cucumber') ||
    key.includes('kõrvits') ||
    key.includes('squash') ||
    key.includes('melon') ||
    key.includes('arbuus')
  ) {
    return 2.6;
  }

  // Legumes
  if (key.includes('hernes') || key.includes('pea') || key.includes('uba') || key.includes('bean')) {
    return 2.1;
  }

  // Brassicas & Alliums
  if (
    key.includes('kapsas') ||
    key.includes('cabbage') ||
    key.includes('brokoli') ||
    key.includes('porru') ||
    key.includes('seller')
  ) {
    return 1.95;
  }

  // Small-seeded roots, herbs & salads
  return 1.65;
}

export function estimateEstonianCustomUnitPriceEur(category: CustomShoppingCategory): number {
  switch (category) {
    case 'seeds':
      return 2.2;
    case 'seedlings':
      return 3.5;
    case 'soil':
      return 7.9;
    case 'supplies':
    default:
      return 6.5;
  }
}

/**
 * Routes a planned crop to its strongest Estonian garden retailer unless the user
 * chose a specific preferred store.
 */
export function resolveEstonianStoreForCrop(
  row: ReconciledShoppingLineItem,
  preference: EstonianStorePreference = 'auto'
): EstonianStoreId {
  if (preference !== 'auto') {
    return preference;
  }

  if (row.demand.method === 'indoor_transplant') {
    return 'hansaplant';
  }
  if (row.demand.method === 'sets_tubers') {
    return 'gardest';
  }
  return 'seemnemaailm';
}

export function resolveEstonianStoreForCustomItem(
  item: CustomShoppingItem,
  preference: EstonianStorePreference = 'auto'
): EstonianStoreId {
  if (preference !== 'auto') {
    return preference;
  }

  const lowerName = item.name.toLowerCase();
  if (item.category === 'seeds') return 'seemnemaailm';
  if (item.category === 'seedlings') return 'hansaplant';
  if (item.category === 'soil') return 'bauhof';
  if (
    lowerName.includes('väetis') ||
    lowerName.includes('kompost') ||
    lowerName.includes('mahe') ||
    lowerName.includes('fertilizer')
  ) {
    return 'gardest';
  }
  if (
    lowerName.includes('kastmis') ||
    lowerName.includes('voolik') ||
    lowerName.includes('kasvuhoone') ||
    lowerName.includes('irrigation')
  ) {
    return 'krauta';
  }
  return 'bauhof';
}

/**
 * Builds clean Estonian search queries for store catalog URLs.
 */
export function buildEstonianCropSearchQuery(row: ReconciledShoppingLineItem): string {
  const baseName = row.demand.plantName.trim() || row.demand.plantNameEn.trim();
  if (row.demand.method === 'sets_tubers') {
    if (baseName.toLowerCase().includes('sibul') && !baseName.toLowerCase().includes('tippsibul')) {
      return 'tippsibul';
    }
    return baseName;
  }
  return `${baseName} seemned`;
}

/**
 * Groups all items still needing purchase (plus custom supplies) into actionable
 * Estonian store baskets with estimated EUR totals and direct partner search links.
 */
export function buildEstonianStoreBaskets(params: {
  reconciled: ReconciledSeedShoppingSummary;
  customItems: CustomShoppingItem[];
  preference?: EstonianStorePreference;
}): EstonianStoreShoppingPlan {
  const { reconciled, customItems, preference = 'auto' } = params;
  const storeMap = new Map<EstonianStoreId, EstonianSeedStore>(
    ESTONIAN_SEED_STORES.map((s) => [s.id, s])
  );
  const grouped = new Map<EstonianStoreId, EstonianStoreBasketEntry[]>();

  const pushEntry = (storeId: EstonianStoreId, entry: EstonianStoreBasketEntry) => {
    const existing = grouped.get(storeId);
    if (existing) {
      existing.push(entry);
    } else {
      grouped.set(storeId, [entry]);
    }
  };

  for (const row of reconciled.items) {
    if (row.plannedBuyUnits <= 0) continue;

    const storeId = resolveEstonianStoreForCrop(row, preference);
    const searchQuery = buildEstonianCropSearchQuery(row);
    const hasCustomPrice =
      row.unitPriceEur !== undefined && Number.isFinite(row.unitPriceEur) && row.unitPriceEur >= 0;
    const unitPriceEur = hasCustomPrice ? row.unitPriceEur! : estimateEstonianCropUnitPriceEur(row);
    const lineTotalEur = Math.round(unitPriceEur * row.plannedBuyUnits * 100) / 100;

    const unitEt =
      row.unitKind === 'sets' ? 'tk' : row.plannedBuyUnits === 1 ? 'pakk' : 'pakki';
    const unitEn =
      row.unitKind === 'sets' ? 'pcs' : row.plannedBuyUnits === 1 ? 'pkt' : 'pkts';

    const reasonEt =
      row.demand.method === 'indoor_transplant'
        ? `Ettekasvatus (${row.demand.seedlingPlugs} istikut)`
        : row.demand.method === 'sets_tubers'
          ? 'Tippsibulad / küüned / mugulad'
          : `Otsekülv (${row.demand.totalPlants} taime)`;
    const reasonEn =
      row.demand.method === 'indoor_transplant'
        ? `Indoor start (${row.demand.seedlingPlugs} plugs)`
        : row.demand.method === 'sets_tubers'
          ? 'Sets, cloves & tubers'
          : `Direct sow (${row.demand.totalPlants} plants)`;

    pushEntry(storeId, {
      id: `crop:${row.checkKey}`,
      kind: 'crop',
      checkKey: row.checkKey,
      plantId: row.demand.plantId,
      icon: row.demand.plantIcon || '🌱',
      nameEt: row.demand.plantName,
      nameEn: row.demand.plantNameEn,
      searchQuery,
      storeUrl: buildEstonianStoreSearchUrl(storeId, searchQuery, 'shopping_list'),
      quantity: row.plannedBuyUnits,
      unitEt,
      unitEn,
      checked: row.checked,
      unitPriceEur,
      isEstimatedPrice: !hasCustomPrice,
      lineTotalEur,
      reasonEt,
      reasonEn,
      method: row.demand.method
    });
  }

  for (const item of customItems) {
    if (item.quantity <= 0) continue;

    const storeId = resolveEstonianStoreForCustomItem(item, preference);
    const searchQuery = item.name.trim().slice(0, 64);
    const hasCustomPrice =
      item.unitPriceEur !== undefined &&
      Number.isFinite(item.unitPriceEur) &&
      item.unitPriceEur >= 0;
    const unitPriceEur = hasCustomPrice
      ? item.unitPriceEur!
      : estimateEstonianCustomUnitPriceEur(item.category);
    const lineTotalEur = Math.round(unitPriceEur * item.quantity * 100) / 100;

    pushEntry(storeId, {
      id: `custom:${item.id}`,
      kind: 'custom',
      customItemId: item.id,
      icon: item.category === 'soil' ? '🪴' : item.category === 'seedlings' ? '🌱' : '🧰',
      nameEt: item.name,
      nameEn: item.name,
      searchQuery,
      storeUrl: buildEstonianStoreSearchUrl(storeId, searchQuery, 'shopping_list'),
      quantity: item.quantity,
      unitEt: item.unit,
      unitEn: item.unit,
      checked: item.checked,
      unitPriceEur,
      isEstimatedPrice: !hasCustomPrice,
      lineTotalEur,
      reasonEt: item.notes || 'Lisatoode',
      reasonEn: item.notes || 'Extra supply',
      category: item.category
    });
  }

  const baskets: EstonianStoreBasket[] = [];
  for (const store of ESTONIAN_SEED_STORES) {
    const entries = grouped.get(store.id);
    if (!entries || entries.length === 0) continue;

    const remainingItems = entries.filter((e) => !e.checked).length;
    const checkedItems = entries.length - remainingItems;
    const estimatedSubtotalEur =
      Math.round(entries.reduce((sum, entry) => sum + entry.lineTotalEur, 0) * 100) / 100;
    const hasEstimatedPrices = entries.some((entry) => entry.isEstimatedPrice);

    baskets.push({
      store: storeMap.get(store.id)!,
      entries,
      totalItems: entries.length,
      remainingItems,
      checkedItems,
      estimatedSubtotalEur,
      hasEstimatedPrices
    });
  }

  baskets.sort((a, b) => b.remainingItems - a.remainingItems || b.totalItems - a.totalItems);

  const totalItems = baskets.reduce((sum, b) => sum + b.totalItems, 0);
  const totalRemainingItems = baskets.reduce((sum, b) => sum + b.remainingItems, 0);
  const grandEstimatedTotalEur =
    Math.round(baskets.reduce((sum, b) => sum + b.estimatedSubtotalEur, 0) * 100) / 100;
  const hasEstimatedPrices = baskets.some((b) => b.hasEstimatedPrices);

  return {
    preference,
    baskets,
    totalStoresWithItems: baskets.length,
    totalItems,
    totalRemainingItems,
    grandEstimatedTotalEur,
    hasEstimatedPrices
  };
}

/**
 * Derives practical Estonian starter supplies directly from planned beds & indoor starts,
 * excluding any supply already added to customItems.
 */
export function computeRecommendedStarterSupplies(params: {
  beds: GardenBed[];
  report: SeedTransplantShoppingReport;
  existingCustomItems: CustomShoppingItem[];
}): RecommendedStarterSupply[] {
  const { beds, report, existingCustomItems } = params;
  const existingNames = new Set(existingCustomItems.map((i) => i.name.trim().toLowerCase()));
  const suggestions: RecommendedStarterSupply[] = [];

  const pushIfMissing = (item: RecommendedStarterSupply) => {
    const normEt = item.nameEt.trim().toLowerCase();
    const normEn = item.nameEn.trim().toLowerCase();
    if (!existingNames.has(normEt) && !existingNames.has(normEn)) {
      suggestions.push(item);
    }
  };

  if (report.estimatedTrays40Cell > 0) {
    pushIfMissing({
      key: 'trays_40_cell',
      nameEt: 'Külvikassett (40-pesaline)',
      nameEn: 'Seedling tray (40-cell)',
      category: 'supplies',
      quantity: report.estimatedTrays40Cell,
      unitEt: 'tk',
      unitEn: 'pcs',
      unitPriceEur: 3.5,
      storeId: 'bauhof',
      reasonEt: `${report.totalSeedlingPlugs} ettekasvatatava istiku jaoks`,
      reasonEn: `For ${report.totalSeedlingPlugs} planned indoor seedlings`
    });

    const soilBags = Math.max(1, Math.ceil(report.estimatedTrays40Cell / 2));
    pushIfMissing({
      key: 'seed_starting_soil_20l',
      nameEt: 'Külvi- ja pikeerimismuld (20 L)',
      nameEn: 'Seed-starting potting soil (20 L)',
      category: 'soil',
      quantity: soilBags,
      unitEt: 'kott',
      unitEn: 'bag',
      unitPriceEur: 5.9,
      storeId: 'bauhof',
      reasonEt: `${report.estimatedTrays40Cell} külvikasseti täitmiseks`,
      reasonEn: `To fill ${report.estimatedTrays40Cell} seedling tray(s)`
    });
  }

  const protectedBeds = beds.filter((b) => b.coverType === 'fleece' || b.coverType === 'coldFrame');
  if (protectedBeds.length > 0) {
    pushIfMissing({
      key: 'frost_fleece',
      nameEt: 'Katteloor (17 g/m², 1,6×10 m)',
      nameEn: 'Frost protection fleece (1.6×10 m)',
      category: 'supplies',
      quantity: Math.max(1, Math.ceil(protectedBeds.length / 2)),
      unitEt: 'rull',
      unitEn: 'roll',
      unitPriceEur: 6.9,
      storeId: 'bauhof',
      reasonEt: `${protectedBeds.length} kaetud peenra kevadise öökülma kaitseks`,
      reasonEn: `Spring frost protection for ${protectedBeds.length} covered bed(s)`
    });
  }

  if (report.uniqueCropCount >= 2) {
    pushIfMissing({
      key: 'plant_labels',
      nameEt: 'Taimesildid ja veekindel marker',
      nameEn: 'Plant labels & waterproof marker',
      category: 'supplies',
      quantity: 1,
      unitEt: 'kompl',
      unitEn: 'set',
      unitPriceEur: 3.2,
      storeId: 'gardest',
      reasonEt: `${report.uniqueCropCount} planeeritud kultuuri märgistamiseks`,
      reasonEn: `For labeling ${report.uniqueCropCount} planned crops`
    });
  }

  return suggestions;
}

/**
 * Formats a clean store-ready checklist for clipboard copy (single Estonian store or all stores).
 */
export function formatEstonianStoreBasketText(
  basket: EstonianStoreBasket,
  year: number,
  language: 'et' | 'en'
): string {
  const isEn = language === 'en';
  const lines: string[] = [
    `${basket.store.name} — ${isEn ? `KÜLV Shopping List (${year})` : `KÜLV ostunimekiri (${year})`}`,
    `${isEn ? basket.store.regionEn : basket.store.regionEt} · ${basket.remainingItems}/${basket.totalItems} ${
      isEn ? 'remaining' : 'osta jäänud'
    } · ${basket.hasEstimatedPrices ? '~' : ''}€${basket.estimatedSubtotalEur.toFixed(2)}`,
    '────────────────────────────────────────'
  ];

  for (const entry of basket.entries) {
    const box = entry.checked ? '[x]' : '[ ]';
    const name = isEn ? entry.nameEn : entry.nameEt;
    const unit = isEn ? entry.unitEn : entry.unitEt;
    const estPrefix = entry.isEstimatedPrice ? '~' : '';
    lines.push(
      `${box} ${name} — ${entry.quantity} ${unit} (${estPrefix}€${entry.lineTotalEur.toFixed(2)})`
    );
  }

  return lines.join('\n');
}
