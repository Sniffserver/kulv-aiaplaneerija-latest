import {
  CustomShoppingCategory,
  CustomShoppingItem,
  SeedPacket,
  SeedStockStatus,
  SeedViabilityStatus,
  ShoppingItemCheckState
} from '../types';
import {
  SeedShoppingLineItem,
  SeedTransplantShoppingReport
} from './seedTransplantShoppingEngine';
import { sanitizeCsvCell } from './csvExport';

export interface PacketViabilityInfo {
  status: SeedViabilityStatus;
  yearsRemaining: number;
  isUsable: boolean;
  estimatedGerminationPct: number;
  labelEt: string;
  labelEn: string;
}

export interface ReconciledShoppingLineItem {
  checkKey: string;
  demand: SeedShoppingLineItem;
  unitKind: 'packets' | 'sets';
  neededUnits: number;
  usableStockPackets: number;
  usableStockSeeds: number;
  expiredStockPackets: number;
  netNeededUnits: number;
  plannedBuyUnits: number;
  checked: boolean;
  unitPriceEur?: number;
  lineTotalEur: number;
  stockStatus: SeedStockStatus;
  matchingPackets: SeedPacket[];
}

export interface ReconciledSeedShoppingSummary {
  year: number;
  items: ReconciledShoppingLineItem[];
  totalPlannedCrops: number;
  coveredCount: number;
  toBuyCropCount: number;
  customToBuyCount: number;
  totalToBuyItems: number;
  purchasedCropCount: number;
  purchasedCustomCount: number;
  purchasedCount: number;
  estimatedBudgetEur: number;
  vaultTotalPackets: number;
  vaultUsablePackets: number;
  vaultExpiringSoonCount: number;
  vaultExpiredCount: number;
}

export interface PlantVaultSummary {
  totalPackets: number;
  usablePackets: number;
  expiredPackets: number;
  expiringSoonPackets: number;
  matchingPackets: SeedPacket[];
}

/**
 * Returns standard Nordic home-garden seed longevity (in years) from purchase/harvest
 * based on botanical family or crop ID.
 */
export function getDefaultSeedLongevityYears(familyOrPlantId?: string): number {
  const key = (familyOrPlantId || '').toLowerCase();
  if (!key) return 3;

  // Short-lived seeds (1–2 years): Alliums, Parsnip, Parsley
  if (
    key.includes('allioideae') ||
    key.includes('sibul') ||
    key.includes('porru') ||
    key.includes('küüslauk') ||
    key.includes('kuuslauk') ||
    key.includes('pastinaak') ||
    key.includes('parsnip') ||
    key.includes('onion') ||
    key.includes('leek')
  ) {
    return 2;
  }

  // Long-lived seeds (5 years): Solanaceae & Cucurbitaceae
  if (
    key.includes('solanaceae') ||
    key.includes('maavitsalised') ||
    key.includes('cucurbitaceae') ||
    key.includes('kõrvitsalised') ||
    key.includes('tomat') ||
    key.includes('paprika') ||
    key.includes('kurk') ||
    key.includes('kõrvits') ||
    key.includes('korvits') ||
    key.includes('suvikõrvits') ||
    key.includes('melon') ||
    key.includes('cucumber') ||
    key.includes('squash')
  ) {
    return 5;
  }

  // Medium-long seeds (4 years): Brassicaceae & Beets
  if (
    key.includes('brassicaceae') ||
    key.includes('ristõielised') ||
    key.includes('kapsas') ||
    key.includes('redis') ||
    key.includes('rukola') ||
    key.includes('kaalikas') ||
    key.includes('peet') ||
    key.includes('cabbage') ||
    key.includes('radish') ||
    key.includes('broccoli') ||
    key.includes('kale')
  ) {
    return 4;
  }

  // Standard 3-year seeds: Apiaceae (carrots, dill), Asteraceae (lettuce), Fabaceae (peas, beans), Lamiaceae
  return 3;
}

/**
 * Evaluates a seed packet's viability against the active gardening year.
 */
export function evaluatePacketViability(
  packet: Pick<SeedPacket, 'expiryYear' | 'packetsRemaining'>,
  referenceYear: number
): PacketViabilityInfo {
  const yearsRemaining = Math.round(packet.expiryYear - referenceYear);
  const hasStock = packet.packetsRemaining > 0;

  if (yearsRemaining < 0) {
    return {
      status: 'expired',
      yearsRemaining,
      isUsable: false,
      estimatedGerminationPct: 25,
      labelEt: 'Aegunud',
      labelEn: 'Expired'
    };
  }

  if (yearsRemaining === 0) {
    return {
      status: 'expiring_soon',
      yearsRemaining,
      isUsable: hasStock,
      estimatedGerminationPct: 62,
      labelEt: 'Kasuta sel hooajal',
      labelEn: 'Use this season'
    };
  }

  if (yearsRemaining === 1) {
    return {
      status: 'aging',
      yearsRemaining,
      isUsable: hasStock,
      estimatedGerminationPct: 78,
      labelEt: 'Hea · 1 a jäänud',
      labelEn: 'Good · 1 yr left'
    };
  }

  return {
    status: 'fresh',
    yearsRemaining,
    isUsable: hasStock,
    estimatedGerminationPct: 90,
    labelEt: 'Värske',
    labelEn: 'Fresh'
  };
}

export function buildShoppingCheckKey(year: number, plantId: string): string {
  return `${year}:${plantId}`;
}

function normalizeCropKey(value: string | undefined): string {
  return (value || '').trim().toLowerCase();
}

export function packetMatchesCrop(
  packet: SeedPacket,
  plantId: string,
  plantName?: string,
  plantNameEn?: string
): boolean {
  if (packet.plantId && packet.plantId === plantId) {
    return true;
  }
  const pCrop = normalizeCropKey(packet.cropName);
  const pCropEn = normalizeCropKey(packet.cropNameEn);
  const targetEt = normalizeCropKey(plantName);
  const targetEn = normalizeCropKey(plantNameEn);

  if (targetEt && (pCrop === targetEt || pCropEn === targetEt)) return true;
  if (targetEn && (pCrop === targetEn || pCropEn === targetEn)) return true;
  return false;
}

export function getPlantVaultSummary(
  plantId: string,
  plantName: string,
  plantNameEn: string | undefined,
  packets: SeedPacket[],
  referenceYear: number
): PlantVaultSummary {
  const matchingPackets = packets.filter((pkt) =>
    packetMatchesCrop(pkt, plantId, plantName, plantNameEn)
  );

  let totalPackets = 0;
  let usablePackets = 0;
  let expiredPackets = 0;
  let expiringSoonPackets = 0;

  for (const pkt of matchingPackets) {
    const qty = Math.max(0, Math.round(pkt.packetsRemaining));
    totalPackets += qty;
    const viability = evaluatePacketViability(pkt, referenceYear);
    if (viability.status === 'expired') {
      expiredPackets += qty;
    } else if (qty > 0) {
      usablePackets += qty;
      if (viability.status === 'expiring_soon') {
        expiringSoonPackets += qty;
      }
    }
  }

  return {
    totalPackets,
    usablePackets,
    expiredPackets,
    expiringSoonPackets,
    matchingPackets
  };
}

/**
 * Reconciles planned yard/bed seed demand against physical Seed Vault packets,
 * user check-offs, manual quantity overrides, optional EUR prices, and custom nursery supplies.
 */
export function reconcileSeedShopping(params: {
  report: SeedTransplantShoppingReport;
  packets: SeedPacket[];
  shoppingChecks: Record<string, ShoppingItemCheckState>;
  customItems: CustomShoppingItem[];
  referenceYear?: number;
}): ReconciledSeedShoppingSummary {
  const { report, packets, shoppingChecks, customItems } = params;
  const referenceYear = params.referenceYear ?? report.year;

  let vaultTotalPackets = 0;
  let vaultUsablePackets = 0;
  let vaultExpiringSoonCount = 0;
  let vaultExpiredCount = 0;

  for (const pkt of packets) {
    const qty = Math.max(0, Math.round(pkt.packetsRemaining));
    vaultTotalPackets += qty;
    const viability = evaluatePacketViability(pkt, referenceYear);
    if (viability.status === 'expired') {
      if (qty > 0) vaultExpiredCount += 1;
    } else {
      vaultUsablePackets += qty;
      if (viability.status === 'expiring_soon' && qty > 0) {
        vaultExpiringSoonCount += 1;
      }
    }
  }

  const items: ReconciledShoppingLineItem[] = report.items.map((demand) => {
    const unitKind: 'packets' | 'sets' = demand.method === 'sets_tubers' ? 'sets' : 'packets';
    const neededUnits = unitKind === 'sets' ? demand.bufferedQuantity : demand.packetsNeeded;

    const matchingPackets = packets.filter((pkt) =>
      packetMatchesCrop(pkt, demand.plantId, demand.plantName, demand.plantNameEn)
    );

    let usableStockPackets = 0;
    let usableStockSeeds = 0;
    let expiredStockPackets = 0;

    for (const pkt of matchingPackets) {
      const qty = Math.max(0, Math.round(pkt.packetsRemaining));
      if (qty <= 0) continue;
      const viability = evaluatePacketViability(pkt, referenceYear);
      if (viability.status === 'expired') {
        expiredStockPackets += qty;
      } else {
        usableStockPackets += qty;
        usableStockSeeds += qty * Math.max(0, Math.round(pkt.seedsPerPacket));
      }
    }

    // For vegetative sets/tubers, compare against usable stock seed/set count when seedsPerPacket > 0, else packet count
    const usableComparisonUnits =
      unitKind === 'sets' && usableStockSeeds > 0 ? usableStockSeeds : usableStockPackets;

    const netNeededUnits = Math.max(0, neededUnits - usableComparisonUnits);
    const checkKey = buildShoppingCheckKey(report.year, demand.plantId);
    const checkState = shoppingChecks[checkKey];

    const plannedBuyUnits =
      checkState?.quantityOverride !== undefined && Number.isFinite(checkState.quantityOverride)
        ? Math.max(0, Math.round(checkState.quantityOverride))
        : netNeededUnits;

    const checked = Boolean(checkState?.checked);
    const unitPriceEur =
      checkState?.unitPriceEur !== undefined &&
      Number.isFinite(checkState.unitPriceEur) &&
      checkState.unitPriceEur >= 0
        ? Math.round(checkState.unitPriceEur * 100) / 100
        : undefined;

    const lineTotalEur =
      unitPriceEur !== undefined && plannedBuyUnits > 0
        ? Math.round(unitPriceEur * plannedBuyUnits * 100) / 100
        : 0;

    let stockStatus: SeedStockStatus;
    if (neededUnits === 0 || usableComparisonUnits >= neededUnits) {
      stockStatus = 'covered';
    } else if (usableComparisonUnits > 0) {
      stockStatus = 'partial';
    } else if (expiredStockPackets > 0) {
      stockStatus = 'expired_only';
    } else {
      stockStatus = 'missing';
    }

    return {
      checkKey,
      demand,
      unitKind,
      neededUnits,
      usableStockPackets,
      usableStockSeeds,
      expiredStockPackets,
      netNeededUnits,
      plannedBuyUnits,
      checked,
      unitPriceEur,
      lineTotalEur,
      stockStatus,
      matchingPackets
    };
  });

  const coveredCount = items.filter((item) => item.stockStatus === 'covered').length;
  const toBuyCropCount = items.filter((item) => item.plannedBuyUnits > 0 && !item.checked).length;
  const purchasedCropCount = items.filter((item) => item.checked && item.plannedBuyUnits > 0).length;

  const customToBuyCount = customItems.filter((item) => !item.checked && item.quantity > 0).length;
  const purchasedCustomCount = customItems.filter((item) => item.checked).length;

  const customBudgetEur = customItems.reduce((sum, item) => {
    if (item.unitPriceEur && Number.isFinite(item.unitPriceEur) && item.unitPriceEur > 0) {
      return sum + item.unitPriceEur * Math.max(0, item.quantity);
    }
    return sum;
  }, 0);

  const cropBudgetEur = items.reduce((sum, item) => sum + item.lineTotalEur, 0);
  const estimatedBudgetEur = Math.round((cropBudgetEur + customBudgetEur) * 100) / 100;

  return {
    year: report.year,
    items,
    totalPlannedCrops: items.length,
    coveredCount,
    toBuyCropCount,
    customToBuyCount,
    totalToBuyItems: toBuyCropCount + customToBuyCount,
    purchasedCropCount,
    purchasedCustomCount,
    purchasedCount: purchasedCropCount + purchasedCustomCount,
    estimatedBudgetEur,
    vaultTotalPackets,
    vaultUsablePackets,
    vaultExpiringSoonCount,
    vaultExpiredCount
  };
}

export function getCustomCategoryLabel(
  category: CustomShoppingCategory,
  language: 'et' | 'en'
): string {
  const isEn = language === 'en';
  switch (category) {
    case 'seeds':
      return isEn ? 'Seeds' : 'Seemned';
    case 'seedlings':
      return isEn ? 'Seedlings' : 'Istikud';
    case 'soil':
      return isEn ? 'Soil & Substrate' : 'Muld ja substraat';
    case 'supplies':
    default:
      return isEn ? 'Supplies' : 'Tarvikud';
  }
}

export function getStockStatusLabel(
  status: SeedStockStatus,
  language: 'et' | 'en'
): string {
  const isEn = language === 'en';
  switch (status) {
    case 'covered':
      return isEn ? 'In Stock' : 'Olemas';
    case 'partial':
      return isEn ? 'Partial Stock' : 'Osaliselt olemas';
    case 'expired_only':
      return isEn ? 'Expired in Vault' : 'Varus aegunud';
    case 'missing':
    default:
      return isEn ? 'Need to Buy' : 'Vaja osta';
  }
}

function quoteCsvRow(cells: Array<string | number | undefined | null>): string {
  return cells.map((cell) => `"${sanitizeCsvCell(cell ?? '')}"`).join(',');
}

/**
 * Generates an RFC 4180 compliant, formula-safe CSV of the reconciled shopping list
 * (both planned bed crops and custom nursery items).
 */
export function generateReconciledShoppingCSV(
  reconciled: ReconciledSeedShoppingSummary,
  customItems: CustomShoppingItem[],
  language: 'et' | 'en' = 'et'
): string {
  const isEn = language === 'en';
  const headers = isEn
    ? ['Item', 'Category', 'Status', 'Needed', 'In Vault', 'To Buy', 'Unit', 'Est. Price (EUR)', 'Purchased']
    : ['Toode', 'Kategooria', 'Varu seis', 'Vaja', 'Laos', 'Osta juurde', 'Ühik', 'Hind kokku (EUR)', 'Ostetud'];

  const rows: string[] = [quoteCsvRow(headers)];

  for (const row of reconciled.items) {
    const name = isEn ? row.demand.plantNameEn : row.demand.plantName;
    const unit =
      row.unitKind === 'sets'
        ? isEn
          ? 'pcs'
          : 'tk'
        : isEn
          ? 'packets'
          : 'pakki';
    rows.push(
      quoteCsvRow([
        name,
        isEn ? 'Planned Crop' : 'Planeeritud kultuur',
        getStockStatusLabel(row.stockStatus, language),
        row.neededUnits,
        row.usableStockPackets,
        row.plannedBuyUnits,
        unit,
        row.lineTotalEur > 0 ? row.lineTotalEur.toFixed(2) : '',
        row.checked ? (isEn ? 'Yes' : 'Jah') : isEn ? 'No' : 'Ei'
      ])
    );
  }

  for (const item of customItems) {
    const totalEur =
      item.unitPriceEur && item.unitPriceEur > 0
        ? (item.unitPriceEur * item.quantity).toFixed(2)
        : '';
    rows.push(
      quoteCsvRow([
        item.name,
        getCustomCategoryLabel(item.category, language),
        isEn ? 'Custom Item' : 'Lisatoode',
        item.quantity,
        0,
        item.quantity,
        item.unit,
        totalEur,
        item.checked ? (isEn ? 'Yes' : 'Jah') : isEn ? 'No' : 'Ei'
      ])
    );
  }

  return '\uFEFF' + rows.join('\n');
}

/**
 * Generates an RFC 4180 compliant, formula-safe CSV of the gardener's Seed Vault inventory.
 */
export function generateSeedVaultCSV(
  packets: SeedPacket[],
  referenceYear: number,
  language: 'et' | 'en' = 'et'
): string {
  const isEn = language === 'en';
  const headers = isEn
    ? ['Crop', 'Variety', 'Brand', 'Packets', 'Seeds / Packet', 'Purchase Year', 'Expiry Year', 'Viability', 'Storage', 'Notes']
    : ['Kultuur', 'Sort', 'Tootja', 'Pakke', 'Seemneid / pakk', 'Ostuaasta', 'Säilivus', 'Idanevus', 'Hoiukoht', 'Märkmed'];

  const rows: string[] = [quoteCsvRow(headers)];

  for (const pkt of packets) {
    const viability = evaluatePacketViability(pkt, referenceYear);
    rows.push(
      quoteCsvRow([
        isEn && pkt.cropNameEn ? pkt.cropNameEn : pkt.cropName,
        pkt.variety,
        pkt.brand || '',
        pkt.packetsRemaining,
        pkt.seedsPerPacket,
        pkt.purchaseYear,
        pkt.expiryYear,
        isEn ? viability.labelEn : viability.labelEt,
        pkt.storageLocation || '',
        pkt.notes || ''
      ])
    );
  }

  return '\uFEFF' + rows.join('\n');
}

/**
 * Formats a concise, store-ready plain-text checklist for mobile clipboard sharing.
 */
export function formatReconciledShoppingClipboardText(
  reconciled: ReconciledSeedShoppingSummary,
  customItems: CustomShoppingItem[],
  language: 'et' | 'en' = 'et'
): string {
  const isEn = language === 'en';
  const lines: string[] = [
    isEn
      ? `KÜLV Seed & Garden Shopping List (${reconciled.year})`
      : `KÜLV seemne- ja aiaostunimekiri (${reconciled.year})`,
    isEn
      ? `To buy: ${reconciled.totalToBuyItems} · Covered by vault: ${reconciled.coveredCount}${reconciled.estimatedBudgetEur > 0 ? ` · Est. €${reconciled.estimatedBudgetEur.toFixed(2)}` : ''}`
      : `Osta vaja: ${reconciled.totalToBuyItems} · Varuga kaetud: ${reconciled.coveredCount}${reconciled.estimatedBudgetEur > 0 ? ` · Hinnang €${reconciled.estimatedBudgetEur.toFixed(2)}` : ''}`,
    ''
  ];

  const cropLines = reconciled.items.filter((row) => row.plannedBuyUnits > 0);
  if (cropLines.length > 0) {
    lines.push(isEn ? 'Seeds & Sets to Buy:' : 'Osta vajalikud seemned ja istikud:');
    for (const row of cropLines) {
      const box = row.checked ? '[x]' : '[ ]';
      const name = isEn ? row.demand.plantNameEn : row.demand.plantName;
      const unit =
        row.unitKind === 'sets'
          ? isEn
            ? 'pcs'
            : 'tk'
          : isEn
            ? row.plannedBuyUnits === 1
              ? 'pkt'
              : 'pkts'
            : row.plannedBuyUnits === 1
              ? 'pakk'
              : 'pakki';
      const priceNote = row.lineTotalEur > 0 ? ` (€${row.lineTotalEur.toFixed(2)})` : '';
      lines.push(`${box} ${name} — ${row.plannedBuyUnits} ${unit}${priceNote}`);
    }
    lines.push('');
  }

  if (customItems.length > 0) {
    lines.push(isEn ? 'Extra Supplies:' : 'Lisatarvikud:');
    for (const item of customItems) {
      const box = item.checked ? '[x]' : '[ ]';
      const priceNote =
        item.unitPriceEur && item.unitPriceEur > 0
          ? ` (€${(item.unitPriceEur * item.quantity).toFixed(2)})`
          : '';
      lines.push(`${box} ${item.name} — ${item.quantity} ${item.unit}${priceNote}`);
    }
  }

  return lines.join('\n').trim();
}

export function downloadReconciledShoppingCsv(
  reconciled: ReconciledSeedShoppingSummary,
  customItems: CustomShoppingItem[],
  language: 'et' | 'en' = 'et'
): void {
  const csv = generateReconciledShoppingCSV(reconciled, customItems, language);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `kulv-seed-shopping-${reconciled.year}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadSeedVaultCsv(
  packets: SeedPacket[],
  referenceYear: number,
  language: 'et' | 'en' = 'et'
): void {
  const csv = generateSeedVaultCSV(packets, referenceYear, language);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `kulv-seed-vault-${referenceYear}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
