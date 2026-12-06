import { describe, it, expect } from 'vitest';
import { DEFAULT_PLANTS } from '../../data/defaultPlants';
import { CompanionEngine } from '../companionEngine';
import { optimizeBedLayout } from '../bedDesignerEngine';
import {
  evaluateCropsRotationSafety,
  evaluateGuildSeedReadiness,
  NORDIC_COMPANION_GUILDS,
  resolveGuildPlants
} from '../companionGuildEngine';
import { BedPlantingCell, GardenBed, SeedPacket } from '../../types';
import { BedYearHistoryRecord } from '../../types/rotation';

function makeBed(overrides: Partial<GardenBed> = {}): GardenBed {
  return {
    id: 'bed_opt_test',
    name: 'Testpeenar',
    type: 'raisedBed',
    x: 1,
    y: 1,
    width: 1.5, // 3 rows (50cm)
    length: 2.5, // 5 cols (50cm)
    height: 0.35,
    rotation: 0,
    coverType: 'none',
    notes: '',
    calculatedSunHours: 8,
    layoutMode: 'grid',
    plantings: [],
    ...overrides
  };
}

function cell(
  id: string,
  plantId: string,
  gridX: number,
  gridY: number,
  extra: Partial<BedPlantingCell> = {}
): BedPlantingCell {
  const plant = DEFAULT_PLANTS.find((p) => p.id === plantId);
  return {
    id,
    bedId: 'bed_opt_test',
    plantId,
    plantName: plant?.name || plantId,
    plantIcon: plant?.icon || '🌱',
    gridX,
    gridY,
    year: 2026,
    dateAdded: '2026-05-01',
    ...extra
  };
}

describe('Companion Matrix & Pair Comparator helpers', () => {
  it('returns symmetric established verdicts for key Nordic pairs', () => {
    const ab = CompanionEngine.compareCropPair('tomat', 'basiilik', DEFAULT_PLANTS, 'en');
    const ba = CompanionEngine.compareCropPair('basiilik', 'tomat', DEFAULT_PLANTS, 'en');
    expect(ab.classification).toBe('beneficial');
    expect(ba.classification).toBe('beneficial');
    expect(ab.confidence).toBe('established');

    const conflict = CompanionEngine.compareCropPair('tomat', 'kartul', DEFAULT_PLANTS, 'en');
    expect(conflict.classification).toBe('incompatible');
    expect(conflict.isHarmful).toBe(true);
    expect(conflict.category).toBe('disease_vector');
  });

  it('builds a sorted plant companion profile separating beneficial, incompatible, and neutral neighbors', () => {
    const profile = CompanionEngine.getPlantCompanionProfile('tomat', DEFAULT_PLANTS, 'en');
    expect(profile).not.toBeNull();
    expect(profile!.focalPlant.id).toBe('tomat');
    expect(profile!.beneficial.some((e) => e.plant.id === 'basiilik')).toBe(true);
    expect(profile!.incompatible.some((e) => e.plant.id === 'kartul')).toBe(true);
    expect(profile!.beneficial[0].recommendation.confidence).toBe('established');
  });
});

describe('Nordic Companion Guild blueprints & Seed Vault readiness', () => {
  it('resolves all 15 Nordic & Estonian Rahvatarkus guilds to real catalog species', () => {
    expect(NORDIC_COMPANION_GUILDS.length).toBe(15);
    const folkGuilds = NORDIC_COMPANION_GUILDS.filter((g) => g.confidence === 'traditional');
    expect(folkGuilds.length).toBeGreaterThanOrEqual(4);
    for (const guild of NORDIC_COMPANION_GUILDS) {
      const resolved = resolveGuildPlants(guild, DEFAULT_PLANTS);
      expect(resolved.length).toBe(guild.crops.length);
    }
  });

  it('evaluates Seed Vault stock vs expired vs missing packets accurately', () => {
    const greenhouseGuild = NORDIC_COMPANION_GUILDS[0]; // tomat, basiilik, tagetes, petersell
    const packets: SeedPacket[] = [
      {
        id: 'p1',
        plantId: 'tomat',
        cropName: 'Tomat',
        variety: 'Malle',
        packetsRemaining: 1,
        seedsPerPacket: 20,
        purchaseYear: 2025,
        expiryYear: 2029,
        updatedAt: '2026-03-01T00:00:00Z'
      },
      {
        id: 'p2',
        plantId: 'basiilik',
        cropName: 'Basiilik',
        variety: 'Genovese',
        packetsRemaining: 1,
        seedsPerPacket: 100,
        purchaseYear: 2020,
        expiryYear: 2023,
        updatedAt: '2026-03-01T00:00:00Z'
      }
    ];

    const readiness = evaluateGuildSeedReadiness(greenhouseGuild, DEFAULT_PLANTS, packets, 2026);
    expect(readiness.inStockPlantIds).toContain('tomat');
    expect(readiness.expiredOnlyPlantIds).toContain('basiilik');
    expect(readiness.missingPlantIds.length).toBeGreaterThanOrEqual(2);
    expect(readiness.readinessPct).toBe(25);
  });

  it('flags crop rotation conflicts when a guild repeats a recent botanical family', () => {
    const bedHistory: BedYearHistoryRecord[] = [
      {
        bedId: 'bed_opt_test',
        year: 2025,
        plantings: [
          {
            plantId: 'kartul',
            plantName: 'Kartul',
            family: 'Solanaceae',
            guild: 'heavy_feeder'
          }
        ]
      }
    ];
    const greenhousePlants = resolveGuildPlants(NORDIC_COMPANION_GUILDS[0], DEFAULT_PLANTS);
    const warnings = evaluateCropsRotationSafety(greenhousePlants, bedHistory, 2026);
    expect(warnings.some((w) => w.plantId === 'tomat' && w.severity === 'danger')).toBe(true);
  });
});

describe('Deterministic 2-stage Bed Auto-Layout Optimizer', () => {
  it('preserves 100% of existing plant instances and resolves adjacent Tomato + Potato conflicts', () => {
    const bed = makeBed({
      plantings: [
        cell('c1', 'tomat', 0, 1, { plantName: 'Tomat Malle F1' }),
        cell('c2', 'kartul', 1, 1, { plantName: 'Kartul Laura' }), // adjacent conflict!
        cell('c3', 'basiilik', 4, 2),
        cell('c4', 'porgand', 3, 2)
      ]
    });

    const preview = optimizeBedLayout({
      bed,
      allPlants: DEFAULT_PLANTS,
      strategy: 'preserve',
      mode: 'grid',
      northAngleDeg: 0,
      language: 'en'
    });

    // Exact preservation of every plant instance & custom name
    expect(preview.preservedCount).toBe(4);
    expect(preview.afterPlantings).toHaveLength(4);
    expect(preview.afterPlantings.find((p) => p.id === 'c1')?.plantName).toBe('Tomat Malle F1');
    expect(preview.afterPlantings.find((p) => p.id === 'c2')?.plantName).toBe('Kartul Laura');

    // Conflict resolved & harmony improved
    expect(preview.beforeHarmony.negativePairs).toBeGreaterThan(0);
    expect(preview.afterHarmony.negativePairs).toBe(0);
    expect(preview.conflictsResolved).toBeGreaterThan(0);
    expect(preview.afterHarmony.harmonyPercentage).toBeGreaterThan(preview.beforeHarmony.harmonyPercentage);

    // Deterministic repeatability
    const preview2 = optimizeBedLayout({
      bed,
      allPlants: DEFAULT_PLANTS,
      strategy: 'preserve',
      mode: 'grid',
      northAngleDeg: 0,
      language: 'en'
    });
    expect(preview2.afterPlantings.map((p) => `${p.id}:${p.gridX},${p.gridY}`)).toEqual(
      preview.afterPlantings.map((p) => `${p.id}:${p.gridX},${p.gridY}`)
    );
  });

  it('aligns tall crops north of low crops for both northAngleDeg=0 and northAngleDeg=180', () => {
    const bed = makeBed({
      width: 1.5,
      length: 2.0,
      plantings: [
        cell('t1', 'tomat', 0, 2), // tall currently at south (row 2)
        cell('t2', 'tomat', 1, 2),
        cell('l1', 'redis', 0, 0), // low currently at north (row 0)
        cell('l2', 'redis', 1, 0)
      ]
    });

    const northTop = optimizeBedLayout({
      bed,
      allPlants: DEFAULT_PLANTS,
      strategy: 'preserve',
      mode: 'grid',
      northAngleDeg: 0,
      language: 'en'
    });
    const avgTomYTop =
      northTop.afterPlantings.filter((p) => p.plantId === 'tomat').reduce((s, p) => s + p.gridY, 0) / 2;
    const avgRadYTop =
      northTop.afterPlantings.filter((p) => p.plantId === 'redis').reduce((s, p) => s + p.gridY, 0) / 2;
    expect(avgTomYTop).toBeLessThanOrEqual(avgRadYTop);
    expect(northTop.canopyOrderScorePct).toBeGreaterThanOrEqual(80);

    const northBottom = optimizeBedLayout({
      bed,
      allPlants: DEFAULT_PLANTS,
      strategy: 'preserve',
      mode: 'grid',
      northAngleDeg: 180,
      language: 'en'
    });
    const avgTomYBot =
      northBottom.afterPlantings.filter((p) => p.plantId === 'tomat').reduce((s, p) => s + p.gridY, 0) / 2;
    const avgRadYBot =
      northBottom.afterPlantings.filter((p) => p.plantId === 'redis').reduce((s, p) => s + p.gridY, 0) / 2;
    expect(avgTomYBot).toBeGreaterThanOrEqual(avgRadYBot);
  });

  it('optimizes only the active seasonal wave without disturbing other waves in mergedPlantings', () => {
    const bed = makeBed({
      plantings: [
        cell('sp1', 'hernes', 0, 0, { seasonWave: 'spring' }),
        cell('sp2', 'sibul', 1, 0, { seasonWave: 'spring' }), // adjacent conflict in spring wave
        cell('su1', 'tomat', 2, 1, { seasonWave: 'summer' }) // untouched summer wave
      ]
    });

    const preview = optimizeBedLayout({
      bed,
      allPlants: DEFAULT_PLANTS,
      strategy: 'preserve',
      mode: 'grid',
      activeWave: 'spring',
      language: 'en'
    });

    expect(preview.afterPlantings).toHaveLength(2);
    expect(preview.afterHarmony.negativePairs).toBe(0);
    expect(preview.mergedPlantings).toHaveLength(3);
    const summerPlant = preview.mergedPlantings.find((p) => p.id === 'su1');
    expect(summerPlant).toBeDefined();
    expect(summerPlant?.gridX).toBe(2);
    expect(summerPlant?.gridY).toBe(1);
  });

  it('generates conflict-free high-harmony layouts for Nordic guilds in mix mode', () => {
    const bed = makeBed({ length: 2.0, width: 1.0 });
    const guildPlants = resolveGuildPlants(NORDIC_COMPANION_GUILDS[1], DEFAULT_PLANTS); // Root & Allium Shield

    const preview = optimizeBedLayout({
      bed,
      allPlants: DEFAULT_PLANTS,
      strategy: 'mix',
      selectedPlants: guildPlants,
      mode: 'grid',
      northAngleDeg: 0,
      language: 'en'
    });

    expect(preview.afterPlantings.length).toBeGreaterThan(0);
    expect(preview.afterHarmony.negativePairs).toBe(0);
    expect(preview.afterHarmony.positivePairs).toBeGreaterThan(0);
    expect(preview.afterHarmony.harmonyPercentage).toBeGreaterThanOrEqual(85);
  });
});
