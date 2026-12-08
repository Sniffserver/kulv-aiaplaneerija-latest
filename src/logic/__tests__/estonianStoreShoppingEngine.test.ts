import { describe, expect, it } from 'vitest';
import {
  buildEstonianStoreBaskets,
  computeRecommendedStarterSupplies,
  formatEstonianStoreBasketText
} from '../estonianStoreShoppingEngine';
import { buildSeedShoppingReport } from '../seedTransplantShoppingEngine';
import { reconcileSeedShopping } from '../seedInventoryEngine';
import {
  buildReceiptFromOrder,
  formatEstonianVatReceiptText
} from '../../services/billingClient';
import { ESTONIAN_SEED_STORES } from '../../data/estonianSeedStores';
import { DEFAULT_PLANTS } from '../../data/defaultPlants';
import type { CustomShoppingItem, GardenBed } from '../../types';

const ALLOWED_STORE_HOSTS = new Set(
  ESTONIAN_SEED_STORES.map((store) => new URL(store.origin).hostname)
);

function makeSampleBed(): GardenBed {
  const tomato = DEFAULT_PLANTS.find((p) => p.id === 'tomat') || DEFAULT_PLANTS[0];
  const carrot = DEFAULT_PLANTS.find((p) => p.id === 'porgand') || DEFAULT_PLANTS[1];
  const garlic = DEFAULT_PLANTS.find((p) => p.id === 'kuuslauk') || DEFAULT_PLANTS[2];

  return {
    id: 'bed-estonia-1',
    name: 'Lõunapeenar',
    type: 'raisedBed',
    width: 1.2,
    length: 2.4,
    height: 0.35,
    x: 1,
    y: 1,
    rotation: 0,
    coverType: 'none',
    notes: '',
    calculatedSunHours: 8,
    plantings: [
      {
        id: 'bp-1',
        bedId: 'bed-estonia-1',
        plantId: tomato.id,
        plantName: tomato.name,
        plantIcon: tomato.icon,
        gridX: 0,
        gridY: 0,
        year: 2026,
        dateAdded: '2026-03-01',
        seasonWave: 'spring',
        count: 2
      },
      {
        id: 'bp-2',
        bedId: 'bed-estonia-1',
        plantId: carrot.id,
        plantName: carrot.name,
        plantIcon: carrot.icon,
        gridX: 1,
        gridY: 0,
        year: 2026,
        dateAdded: '2026-03-01',
        seasonWave: 'spring',
        count: 16
      },
      {
        id: 'bp-3',
        bedId: 'bed-estonia-1',
        plantId: garlic.id,
        plantName: garlic.name,
        plantIcon: garlic.icon,
        gridX: 2,
        gridY: 0,
        year: 2026,
        dateAdded: '2026-03-01',
        seasonWave: 'spring',
        count: 8
      }
    ]
  };
}

describe('Estonian Store Routing, Shopping Baskets & VAT Receipt Formatting', () => {
  it('routes crops and custom supplies to matching Estonian stores with allowlisted HTTPS links', () => {
    const bed = makeSampleBed();
    const report = buildSeedShoppingReport({
      beds: [bed],
      allPlants: DEFAULT_PLANTS,
      regionId: 'central',
      year: 2026,
      scope: 'yard',
      waveFilter: 'all',
      methodFilter: 'all',
      bufferPct: 20
    });

    const customItems: CustomShoppingItem[] = [
      {
        id: 'custom-soil-1',
        name: 'Külvimuld 20 L',
        category: 'soil',
        quantity: 2,
        unit: 'kott',
        checked: false,
        unitPriceEur: 5.5
      }
    ];

    const reconciled = reconcileSeedShopping({
      report,
      packets: [],
      shoppingChecks: {},
      customItems,
      referenceYear: 2026
    });

    const plan = buildEstonianStoreBaskets({
      reconciled,
      customItems,
      preference: 'auto'
    });

    expect(plan.totalStoresWithItems).toBeGreaterThanOrEqual(2);
    expect(plan.grandEstimatedTotalEur).toBeGreaterThan(11);

    // Soil item must route to Bauhof Aiaparadiis with exact user price (2 * 5.50 = 11.00)
    const bauhofBasket = plan.baskets.find((b) => b.store.id === 'bauhof');
    expect(bauhofBasket).toBeDefined();
    const soilEntry = bauhofBasket?.entries.find((e) => e.customItemId === 'custom-soil-1');
    expect(soilEntry).toBeDefined();
    expect(soilEntry?.isEstimatedPrice).toBe(false);
    expect(soilEntry?.lineTotalEur).toBe(11);

    // Every generated outbound link must be HTTPS and on an allowlisted Estonian store domain
    for (const basket of plan.baskets) {
      for (const entry of basket.entries) {
        const parsed = new URL(entry.storeUrl);
        expect(parsed.protocol).toBe('https:');
        expect(ALLOWED_STORE_HOSTS.has(parsed.hostname)).toBe(true);
      }
    }

    // Clipboard text formatting includes store name, item, and EUR subtotal
    const textEt = formatEstonianStoreBasketText(bauhofBasket!, 2026, 'et');
    expect(textEt).toContain('Bauhof Aiaparadiis');
    expect(textEt).toContain('Külvimuld 20 L');
    expect(textEt).toContain('€11.00');
  });

  it('consolidates all items into a single Estonian store when user selects a preferred store', () => {
    const bed = makeSampleBed();
    const report = buildSeedShoppingReport({
      beds: [bed],
      allPlants: DEFAULT_PLANTS,
      regionId: 'central',
      year: 2026,
      scope: 'yard',
      waveFilter: 'all',
      methodFilter: 'all',
      bufferPct: 20
    });
    const reconciled = reconcileSeedShopping({
      report,
      packets: [],
      shoppingChecks: {},
      customItems: [],
      referenceYear: 2026
    });

    const singleStorePlan = buildEstonianStoreBaskets({
      reconciled,
      customItems: [],
      preference: 'gardest'
    });

    expect(singleStorePlan.baskets).toHaveLength(1);
    expect(singleStorePlan.baskets[0].store.id).toBe('gardest');
    expect(singleStorePlan.baskets[0].totalItems).toBe(reconciled.toBuyCropCount);
  });

  it('computes idempotent starter supplies from planned beds and stops recommending once added', () => {
    const bed = makeSampleBed();
    const report = buildSeedShoppingReport({
      beds: [bed],
      allPlants: DEFAULT_PLANTS,
      regionId: 'central',
      year: 2026,
      scope: 'yard',
      waveFilter: 'all',
      methodFilter: 'all',
      bufferPct: 20
    });

    const initialSuggestions = computeRecommendedStarterSupplies({
      beds: [bed],
      report,
      existingCustomItems: []
    });
    expect(initialSuggestions.length).toBeGreaterThanOrEqual(2);

    const addedItems: CustomShoppingItem[] = initialSuggestions.map((s, idx) => ({
      id: `added-${idx}`,
      name: s.nameEt,
      category: s.category,
      quantity: s.quantity,
      unit: s.unitEt,
      checked: false,
      unitPriceEur: s.unitPriceEur
    }));

    const afterAddSuggestions = computeRecommendedStarterSupplies({
      beds: [bed],
      report,
      existingCustomItems: addedItems
    });
    expect(afterAddSuggestions).toHaveLength(0);
  });

  it('formats bilingual Estonian 24% VAT plain-text receipts accurately', () => {
    const receipt = buildReceiptFromOrder({
      merchantReference: 'KULV-2026-TEST01',
      provider: 'montonio',
      planId: 'pro_annual',
      status: 'paid',
      amountCents: 2320,
      originalCents: 2900,
      discountCents: 580,
      netCents: 1871,
      vatCents: 449,
      vatRatePercent: 24,
      currency: 'EUR',
      paymentMethod: 'swedbank',
      referralCode: 'MAAKODU20',
      issuedAt: '2026-04-12T10:00:00.000Z',
      updatedAt: '2026-04-12T10:00:00.000Z',
      expiresAt: '2027-04-12T10:00:00.000Z'
    });

    const etText = formatEstonianVatReceiptText(receipt, 'et');
    expect(etText).toContain('KVIITUNG / ARVE');
    expect(etText).toContain('KULV-2026-TEST01');
    expect(etText).toContain('24%');
    expect(etText).toContain('18,71 €');
    expect(etText).toContain('4,49 €');
    expect(etText).toContain('23,20 €');

    const enText = formatEstonianVatReceiptText(receipt, 'en');
    expect(enText).toContain('VAT RECEIPT');
    expect(enText).toContain('€23.20');
  });
});
