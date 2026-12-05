import { describe, it, expect, beforeEach } from 'vitest';
import {
  buildShoppingCheckKey,
  evaluatePacketViability,
  formatReconciledShoppingClipboardText,
  generateReconciledShoppingCSV,
  generateSeedVaultCSV,
  getDefaultSeedLongevityYears,
  getPlantVaultSummary,
  packetMatchesCrop,
  reconcileSeedShopping
} from './seedInventoryEngine';
import { buildSeedShoppingReport } from './seedTransplantShoppingEngine';
import { useSeedInventoryStore, createInitialSeedInventorySnapshot } from '../stores/seedInventoryStore';
import { DEFAULT_PLANTS } from '../data/defaultPlants';
import { CustomShoppingItem, GardenBed, SeedPacket } from '../types';

const makeBed = (plantings: { plantId: string; plantName: string; count: number }[]): GardenBed => {
  const cells = plantings.flatMap((group, gIdx) =>
    Array.from({ length: group.count }, (_, idx) => ({
      id: `cell-${gIdx}-${idx}`,
      bedId: 'bed-test-1',
      plantId: group.plantId,
      plantName: group.plantName,
      plantIcon: '🌱',
      gridX: idx % 4,
      gridY: gIdx * 2 + Math.floor(idx / 4),
      year: 2026,
      seasonWave: 'spring' as const,
      dateAdded: '2026-04-01'
    }))
  );

  return {
    id: 'bed-test-1',
    name: 'Külvipeenar',
    type: 'raisedBed',
    x: 0,
    y: 0,
    width: 1.2,
    length: 2.4,
    height: 0.4,
    rotation: 0,
    coverType: 'none',
    notes: '',
    calculatedSunHours: 8,
    plantings: cells
  };
};

describe('seedInventoryEngine', () => {
  beforeEach(() => {
    useSeedInventoryStore.getState().hydrateSeedInventoryState(createInitialSeedInventorySnapshot());
  });

  it('returns agronomically grounded botanical seed longevity defaults', () => {
    expect(getDefaultSeedLongevityYears('Allioideae')).toBe(2);
    expect(getDefaultSeedLongevityYears('pastinaak')).toBe(2);
    expect(getDefaultSeedLongevityYears('Apiaceae')).toBe(3);
    expect(getDefaultSeedLongevityYears('Fabaceae')).toBe(3);
    expect(getDefaultSeedLongevityYears('Brassicaceae')).toBe(4);
    expect(getDefaultSeedLongevityYears('Solanaceae')).toBe(5);
    expect(getDefaultSeedLongevityYears('Cucurbitaceae')).toBe(5);
    expect(getDefaultSeedLongevityYears('UnknownFamily')).toBe(3);
  });

  it('classifies seed packet viability across fresh, aging, expiring_soon, and expired states', () => {
    const base: SeedPacket = {
      id: 'pkt-1',
      plantId: 'tomat',
      cropName: 'Tomat',
      variety: 'Malle F1',
      packetsRemaining: 1,
      seedsPerPacket: 30,
      purchaseYear: 2025,
      expiryYear: 2030,
      updatedAt: '2026-01-01T00:00:00.000Z'
    };

    expect(evaluatePacketViability({ ...base, expiryYear: 2029 }, 2026).status).toBe('fresh');
    expect(evaluatePacketViability({ ...base, expiryYear: 2027 }, 2026).status).toBe('aging');
    expect(evaluatePacketViability({ ...base, expiryYear: 2026 }, 2026).status).toBe('expiring_soon');
    const expired = evaluatePacketViability({ ...base, expiryYear: 2025 }, 2026);
    expect(expired.status).toBe('expired');
    expect(expired.yearsRemaining).toBe(-1);
  });

  it('matches vault packets by plantId or normalized crop name and summarizes usable vs expired stock', () => {
    const tomato = DEFAULT_PLANTS.find((p) => p.id === 'tomat')!;
    const packets: SeedPacket[] = [
      {
        id: 'p1',
        plantId: 'tomat',
        cropName: 'Tomat',
        variety: 'Malle F1',
        packetsRemaining: 2,
        seedsPerPacket: 30,
        purchaseYear: 2025,
        expiryYear: 2030,
        updatedAt: '2026-01-01T00:00:00.000Z'
      },
      {
        id: 'p2',
        cropName: 'Tomato',
        cropNameEn: 'Tomato',
        variety: 'Moneymaker',
        packetsRemaining: 1,
        seedsPerPacket: 30,
        purchaseYear: 2020,
        expiryYear: 2024,
        updatedAt: '2026-01-01T00:00:00.000Z'
      }
    ];

    expect(packetMatchesCrop(packets[0], tomato.id, tomato.name, tomato.nameEn)).toBe(true);
    expect(packetMatchesCrop(packets[1], tomato.id, tomato.name, tomato.nameEn)).toBe(true);

    const summary = getPlantVaultSummary(tomato.id, tomato.name, tomato.nameEn, packets, 2026);
    expect(summary.usablePackets).toBe(2);
    expect(summary.expiredPackets).toBe(1);
    expect(summary.matchingPackets).toHaveLength(2);
  });

  it('reconciles bed demand against usable non-expired vault stock, ignoring expired packets and summing EUR budgets', () => {
    const bed = makeBed([
      { plantId: 'tomat', plantName: 'Tomat', count: 4 },
      { plantId: 'till', plantName: 'Till', count: 2 },
      { plantId: 'porgand', plantName: 'Porgand', count: 6 }
    ]);

    const report = buildSeedShoppingReport({
      beds: [bed],
      allPlants: DEFAULT_PLANTS,
      regionId: 'central',
      year: 2026,
      scope: 'yard',
      bufferPct: 20
    });

    const packets: SeedPacket[] = [
      {
        id: 'pkt-tomat',
        plantId: 'tomat',
        cropName: 'Tomat',
        variety: 'Malle F1',
        packetsRemaining: 3, // covers demand completely
        seedsPerPacket: 30,
        purchaseYear: 2025,
        expiryYear: 2030,
        updatedAt: '2026-01-01T00:00:00.000Z'
      },
      {
        id: 'pkt-till-expired',
        plantId: 'till',
        cropName: 'Till',
        variety: 'Mammut',
        packetsRemaining: 2, // expired -> must NOT reduce buy gap
        seedsPerPacket: 200,
        purchaseYear: 2022,
        expiryYear: 2025,
        updatedAt: '2026-01-01T00:00:00.000Z'
      }
    ];

    const dillKey = buildShoppingCheckKey(2026, 'till');
    const carrotKey = buildShoppingCheckKey(2026, 'porgand');

    const customItems: CustomShoppingItem[] = [
      {
        id: 'cust-1',
        name: 'Külvimuld 20L',
        category: 'soil',
        quantity: 2,
        unit: 'kott',
        unitPriceEur: 6.5,
        checked: false
      }
    ];

    const summary = reconcileSeedShopping({
      report,
      packets,
      shoppingChecks: {
        [dillKey]: { checked: true, quantityOverride: 2, unitPriceEur: 1.5 },
        [carrotKey]: { checked: false, unitPriceEur: 2.0 }
      },
      customItems,
      referenceYear: 2026
    });

    const tomatoRow = summary.items.find((r) => r.demand.plantId === 'tomat')!;
    const dillRow = summary.items.find((r) => r.demand.plantId === 'till')!;
    const carrotRow = summary.items.find((r) => r.demand.plantId === 'porgand')!;

    expect(tomatoRow.stockStatus).toBe('covered');
    expect(tomatoRow.netNeededUnits).toBe(0);
    expect(tomatoRow.plannedBuyUnits).toBe(0);

    expect(dillRow.stockStatus).toBe('expired_only');
    expect(dillRow.usableStockPackets).toBe(0);
    expect(dillRow.expiredStockPackets).toBe(2);
    expect(dillRow.netNeededUnits).toBeGreaterThan(0);
    expect(dillRow.plannedBuyUnits).toBe(2); // manual override
    expect(dillRow.lineTotalEur).toBeCloseTo(3.0, 2);

    expect(carrotRow.stockStatus).toBe('missing');
    expect(carrotRow.plannedBuyUnits).toBeGreaterThan(0);

    // Budget includes dill (2 * 1.50) + carrot (plannedBuyUnits * 2.00) + soil (2 * 6.50)
    const expectedTotal = 3.0 + carrotRow.plannedBuyUnits * 2.0 + 13.0;
    expect(summary.estimatedBudgetEur).toBeCloseTo(expectedTotal, 2);
    expect(summary.purchasedCropCount).toBe(1);
    expect(summary.vaultExpiredCount).toBe(1);
  });

  it('moves checked purchased seeds into the Seed Vault and clears their checked flags', () => {
    const store = useSeedInventoryStore.getState();
    const tomatoCheckKey = buildShoppingCheckKey(2026, 'tomat');
    const basilCheckKey = buildShoppingCheckKey(2026, 'basiilik');

    store.toggleShoppingCheck(tomatoCheckKey);
    store.toggleShoppingCheck(basilCheckKey);

    const beforeTomatPackets = useSeedInventoryStore
      .getState()
      .packets.find((p) => p.plantId === 'tomat')!.packetsRemaining;

    const moved = useSeedInventoryStore.getState().movePurchasedSeedsToVault(
      [
        {
          checkKey: tomatoCheckKey,
          plantId: 'tomat',
          cropName: 'Tomat',
          cropNameEn: 'Tomato',
          plantIcon: '🍅',
          family: 'Solanaceae',
          packetsBought: 2,
          seedsPerPacket: 30
        },
        {
          checkKey: basilCheckKey,
          plantId: 'basiilik',
          cropName: 'Basiilik',
          cropNameEn: 'Basil',
          plantIcon: '🌿',
          family: 'Lamiaceae',
          packetsBought: 1,
          seedsPerPacket: 150
        }
      ],
      2026
    );

    expect(moved).toBe(3);
    const updated = useSeedInventoryStore.getState();
    const totalTomatPackets = updated.packets
      .filter((p) => p.plantId === 'tomat')
      .reduce((sum, p) => sum + p.packetsRemaining, 0);
    expect(totalTomatPackets).toBe(beforeTomatPackets + 2);
    expect(updated.packets.some((p) => p.plantId === 'basiilik' && p.packetsRemaining === 1)).toBe(true);
    expect(updated.shoppingChecks[tomatoCheckKey]?.checked).toBe(false);
    expect(updated.shoppingChecks[basilCheckKey]?.checked).toBe(false);
  });

  it('produces RFC 4180 formula-safe CSV exports and bilingual clipboard checklists', () => {
    const bed = makeBed([{ plantId: 'porgand', plantName: 'Porgand', count: 2 }]);
    const report = buildSeedShoppingReport({
      beds: [bed],
      allPlants: DEFAULT_PLANTS,
      regionId: 'central',
      year: 2026,
      scope: 'yard'
    });

    const dangerousCustom: CustomShoppingItem[] = [
      {
        id: 'evil-1',
        name: '=HYPERLINK("http://evil.example","Click")',
        category: 'supplies',
        quantity: 1,
        unit: 'tk',
        unitPriceEur: 4.5,
        checked: false
      }
    ];

    const summary = reconcileSeedShopping({
      report,
      packets: [],
      shoppingChecks: {},
      customItems: dangerousCustom,
      referenceYear: 2026
    });

    const shoppingCsv = generateReconciledShoppingCSV(summary, dangerousCustom, 'en');
    expect(shoppingCsv).toContain('"\'=HYPERLINK(""http://evil.example"",""Click"")"');
    expect(shoppingCsv).toContain('"Item"');

    const vaultCsv = generateSeedVaultCSV(
      [
        {
          id: 'pkt-evil',
          cropName: '+SUM(A1:A5)',
          variety: '@cmd',
          packetsRemaining: 1,
          seedsPerPacket: 50,
          purchaseYear: 2026,
          expiryYear: 2029,
          updatedAt: '2026-01-01T00:00:00.000Z'
        }
      ],
      2026,
      'et'
    );
    expect(vaultCsv).toContain('"\'+SUM(A1:A5)"');
    expect(vaultCsv).toContain('"\'@cmd"');

    const clipEn = formatReconciledShoppingClipboardText(summary, dangerousCustom, 'en');
    const clipEt = formatReconciledShoppingClipboardText(summary, dangerousCustom, 'et');
    expect(clipEn).toContain('KÜLV Seed & Garden Shopping List');
    expect(clipEt).toContain('KÜLV seemne- ja aiaostunimekiri');
  });
});
