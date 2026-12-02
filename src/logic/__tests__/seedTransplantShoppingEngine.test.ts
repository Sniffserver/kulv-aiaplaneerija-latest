import { describe, it, expect } from 'vitest';
import { DEFAULT_PLANTS } from '../../data/defaultPlants';
import { GardenBed, Plant } from '../../types';
import {
  buildSeedShoppingReport,
  classifyPropagationMethod,
  computePlantingCellPlantCount,
  formatSeedShoppingClipboardText,
  generateSeedShoppingCSV
} from '../seedTransplantShoppingEngine';

const makeBed = (overrides: Partial<GardenBed>): GardenBed => ({
  id: 'bed-1',
  name: 'Põhipeenar',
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
  plantings: [],
  ...overrides
});

describe('Seed & Transplant Shopping List Engine', () => {
  const tomato = DEFAULT_PLANTS.find((p) => p.id === 'tomat')!;
  const carrot = DEFAULT_PLANTS.find((p) => p.id === 'porgand')!;
  const garlic = DEFAULT_PLANTS.find((p) => p.id === 'kuuslauk')!;
  const radish = DEFAULT_PLANTS.find((p) => p.id === 'redis')!;

  it('classifies indoor transplants, direct-sow seeds, and sets/cloves accurately', () => {
    expect(classifyPropagationMethod(tomato)).toBe('indoor_transplant');
    expect(classifyPropagationMethod(carrot)).toBe('direct_sow');
    expect(classifyPropagationMethod(garlic)).toBe('sets_tubers');
  });

  it('aggregates multi-bed grid and freeform plantings across waves and scales with germination buffer', () => {
    const beds: GardenBed[] = [
      makeBed({
        id: 'b-greenhouse',
        name: 'Kasvuhoone',
        type: 'greenhouse',
        coverType: 'greenhouse',
        plantings: [
          // 12 freeform tomatoes (summer wave)
          ...Array.from({ length: 12 }, (_, idx) => ({
            id: `t_${idx}`,
            bedId: 'b-greenhouse',
            plantId: tomato.id,
            plantName: tomato.name,
            plantIcon: tomato.icon,
            gridX: 0,
            gridY: 0,
            xCm: 30 + idx * 15,
            yCm: 40,
            placementMode: 'free' as const,
            seasonWave: 'summer' as const,
            year: 2026,
            dateAdded: '2026-03-01'
          }))
        ]
      }),
      makeBed({
        id: 'b-open',
        name: 'Avamaapeenar',
        coverType: 'none',
        plantings: [
          // 2 grid cells of carrots (summer) + 1 grid cell of garlic (spring) + 2 grid cells of radish (autumn)
          {
            id: 'c_1',
            bedId: 'b-open',
            plantId: carrot.id,
            plantName: carrot.name,
            plantIcon: carrot.icon,
            gridX: 0,
            gridY: 0,
            placementMode: 'grid',
            seasonWave: 'summer',
            year: 2026,
            dateAdded: '2026-03-01'
          },
          {
            id: 'c_2',
            bedId: 'b-open',
            plantId: carrot.id,
            plantName: carrot.name,
            plantIcon: carrot.icon,
            gridX: 1,
            gridY: 0,
            placementMode: 'grid',
            seasonWave: 'summer',
            year: 2026,
            dateAdded: '2026-03-01'
          },
          {
            id: 'g_1',
            bedId: 'b-open',
            plantId: garlic.id,
            plantName: garlic.name,
            plantIcon: garlic.icon,
            gridX: 2,
            gridY: 0,
            placementMode: 'grid',
            seasonWave: 'spring',
            year: 2026,
            dateAdded: '2026-03-01'
          },
          {
            id: 'r_1',
            bedId: 'b-open',
            plantId: radish.id,
            plantName: radish.name,
            plantIcon: radish.icon,
            gridX: 0,
            gridY: 1,
            placementMode: 'grid',
            seasonWave: 'autumn',
            year: 2026,
            dateAdded: '2026-03-01'
          }
        ]
      })
    ];

    const report20 = buildSeedShoppingReport({
      beds,
      allPlants: DEFAULT_PLANTS,
      regionId: 'north_coast',
      year: 2026,
      scope: 'yard',
      bufferPct: 20
    });

    const report35 = buildSeedShoppingReport({
      beds,
      allPlants: DEFAULT_PLANTS,
      regionId: 'north_coast',
      year: 2026,
      scope: 'yard',
      bufferPct: 35
    });

    expect(report20.bedCount).toBe(2);
    expect(report20.plantedBedCount).toBe(2);
    expect(report20.uniqueCropCount).toBe(4);
    expect(report20.totalSeedlingPlugs).toBe(12);
    expect(report20.estimatedTrays40Cell).toBe(1);
    expect(report20.totalSetsOrTubers).toBeGreaterThan(0);

    const tomatoLine = report20.items.find((i) => i.plantId === tomato.id)!;
    expect(tomatoLine.method).toBe('indoor_transplant');
    expect(tomatoLine.totalPlants).toBe(12);
    expect(tomatoLine.bufferedQuantity).toBe(Math.ceil(12 * 1.2));
    expect(tomatoLine.packetsNeeded).toBe(1);
    expect(tomatoLine.earliestIndoorStart).toBeDefined();
    expect(tomatoLine.earliestIndoorStart!.doy).toBeLessThan(tomatoLine.earliestOutdoorAction.doy);

    const garlicLine = report20.items.find((i) => i.plantId === garlic.id)!;
    expect(garlicLine.method).toBe('sets_tubers');
    expect(garlicLine.packetsNeeded).toBe(0);
    expect(garlicLine.seedsPerPacket).toBe(0);

    // Higher safety buffer produces strictly more buffered seeds
    expect(report35.totalBufferedSeeds).toBeGreaterThan(report20.totalBufferedSeeds);

    // Schedule sorted chronologically
    for (let i = 1; i < report20.schedule.length; i++) {
      expect(report20.schedule[i].actionDate.doy).toBeGreaterThanOrEqual(
        report20.schedule[i - 1].actionDate.doy
      );
    }

    // Wave filter isolates autumn radish cleanly
    const autumnOnly = buildSeedShoppingReport({
      beds,
      allPlants: DEFAULT_PLANTS,
      regionId: 'north_coast',
      year: 2026,
      waveFilter: 'autumn'
    });
    expect(autumnOnly.items).toHaveLength(1);
    expect(autumnOnly.items[0].plantId).toBe(radish.id);
  });

  it('shifts greenhouse indoor start & transplant dates earlier than open-air beds', () => {
    const ghBed = makeBed({
      id: 'gh',
      name: 'Kasvuhoone',
      coverType: 'greenhouse',
      plantings: [
        {
          id: 't1',
          bedId: 'gh',
          plantId: tomato.id,
          plantName: tomato.name,
          plantIcon: tomato.icon,
          gridX: 0,
          gridY: 0,
          placementMode: 'free',
          seasonWave: 'summer',
          year: 2026,
          dateAdded: '2026-03-01'
        }
      ]
    });

    const openBed = makeBed({
      id: 'open',
      name: 'Avamaa',
      coverType: 'none',
      plantings: [
        {
          id: 't2',
          bedId: 'open',
          plantId: tomato.id,
          plantName: tomato.name,
          plantIcon: tomato.icon,
          gridX: 0,
          gridY: 0,
          placementMode: 'free',
          seasonWave: 'summer',
          year: 2026,
          dateAdded: '2026-03-01'
        }
      ]
    });

    const ghReport = buildSeedShoppingReport({
      beds: [ghBed],
      allPlants: DEFAULT_PLANTS,
      regionId: 'central',
      year: 2026
    });
    const openReport = buildSeedShoppingReport({
      beds: [openBed],
      allPlants: DEFAULT_PLANTS,
      regionId: 'central',
      year: 2026
    });

    expect(ghReport.items[0].earliestIndoorStart!.doy).toBeLessThan(
      openReport.items[0].earliestIndoorStart!.doy
    );
    expect(ghReport.items[0].earliestOutdoorAction.doy).toBeLessThan(
      openReport.items[0].earliestOutdoorAction.doy
    );
  });

  it('exports formula-injection-safe UTF-8 BOM CSV and bilingual clipboard checklists', () => {
    const customPlant: Plant = {
      ...tomato,
      id: 'custom-evil',
      name: '=HYPERLINK("http://evil")',
      nameEn: '+CMD("calc")'
    };

    const evilBed = makeBed({
      id: 'evil-bed',
      name: '@SUM(A1:A5) "Peenar"',
      plantings: [
        {
          id: 'p1',
          bedId: 'evil-bed',
          plantId: customPlant.id,
          plantName: customPlant.name,
          plantIcon: '🍅',
          gridX: 0,
          gridY: 0,
          count: 8,
          placementMode: 'free',
          seasonWave: 'summer',
          year: 2026,
          dateAdded: '2026-03-01'
        }
      ]
    });

    expect(computePlantingCellPlantCount(evilBed.plantings[0], customPlant)).toBe(8);

    const report = buildSeedShoppingReport({
      beds: [evilBed],
      allPlants: [customPlant],
      regionId: 'north_coast',
      year: 2026,
      scope: 'yard'
    });

    const csvEt = generateSeedShoppingCSV(report, 'et');
    const csvEn = generateSeedShoppingCSV(report, 'en');

    expect(csvEt.startsWith('\uFEFF')).toBe(true);
    expect(csvEn.startsWith('\uFEFF')).toBe(true);
    expect(csvEt).toContain('"\'=HYPERLINK(""http://evil"")"');
    expect(csvEn).toContain('"\'+CMD(""calc"")"');
    expect(csvEn).toContain('"\'@SUM(A1:A5) ""Peenar"""');

    const textEt = formatSeedShoppingClipboardText(report, 'et');
    const textEn = formatSeedShoppingClipboardText(report, 'en');
    expect(textEt).toContain('ETTEKASVATUS JA ISTIKUD');
    expect(textEt).toContain('[ ]');
    expect(textEn).toContain('INDOOR STARTS & TRANSPLANTS');
    expect(textEn).toContain('KEY SOWING & TRANSPLANT DATES');
  });
});
