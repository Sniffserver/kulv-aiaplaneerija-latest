import { GardenBed, HarvestQuality, JournalEntry } from '../types';

export interface PlantHarvestBreakdown {
  plantId: string;
  plantName: string;
  harvests: number;
  totalWeightKg: number;
  totalPieces: number;
  latestDate: string;
}

export interface BedHarvestSummary {
  bedId: string;
  bedName: string;
  bedAreaSqm: number;
  totalHarvests: number;
  totalWeightKg: number;
  totalPieces: number;
  yieldPerSqmKg: number;
  qualityBreakdown: Record<HarvestQuality | 'unrated', number>;
  byPlant: PlantHarvestBreakdown[];
  recentHarvests: JournalEntry[];
  assumptionsEt: string[];
  assumptionsEn: string[];
}

export function normalizeHarvestWeightKg(entry: Pick<JournalEntry, 'yieldAmount' | 'yieldUnit' | 'harvestWeightKg'>): number {
  if (typeof entry.harvestWeightKg === 'number' && Number.isFinite(entry.harvestWeightKg) && entry.harvestWeightKg > 0) {
    return entry.harvestWeightKg;
  }
  const amount = typeof entry.yieldAmount === 'number' && Number.isFinite(entry.yieldAmount) ? entry.yieldAmount : 0;
  if (amount <= 0) return 0;

  if (entry.yieldUnit === 'g') {
    return amount / 1000;
  }
  if (entry.yieldUnit === 'kg' || !entry.yieldUnit) {
    return amount;
  }
  // Pieces ('tk') do not convert to kg unless harvestWeightKg was explicitly supplied
  return 0;
}

export function isHarvestEntryForBed(entry: JournalEntry, bed: Pick<GardenBed, 'id' | 'name'>): boolean {
  if (entry.category !== 'harvest') return false;
  if (entry.bedId) {
    return entry.bedId === bed.id;
  }
  // Backward-compatible fallback for older quick-harvest entries that mentioned bed name in content
  const normalizedBedName = bed.name.trim().toLowerCase();
  if (!normalizedBedName) return false;
  return (
    (entry.bedName && entry.bedName.trim().toLowerCase() === normalizedBedName) ||
    entry.content.toLowerCase().includes(`"${normalizedBedName}"`)
  );
}

export function calculateBedHarvestSummary(
  bed: Pick<GardenBed, 'id' | 'name' | 'length' | 'width'>,
  journalEntries: JournalEntry[]
): BedHarvestSummary {
  const bedAreaSqm = Number(Math.max(0.25, bed.length * bed.width).toFixed(2));
  const bedHarvests = journalEntries
    .filter((entry) => isHarvestEntryForBed(entry, bed))
    .sort((a, b) => b.date.localeCompare(a.date));

  let totalWeightRaw = 0;
  let totalPieces = 0;
  const qualityBreakdown: Record<HarvestQuality | 'unrated', number> = {
    excellent: 0,
    good: 0,
    fair: 0,
    poor: 0,
    unrated: 0
  };

  const plantMap = new Map<string, PlantHarvestBreakdown>();

  for (const entry of bedHarvests) {
    const weightKg = normalizeHarvestWeightKg(entry);
    const pieces =
      entry.yieldUnit === 'tk' && typeof entry.yieldAmount === 'number' && Number.isFinite(entry.yieldAmount)
        ? Math.max(0, entry.yieldAmount)
        : 0;

    totalWeightRaw += weightKg;
    totalPieces += pieces;

    if (entry.harvestQuality && entry.harvestQuality in qualityBreakdown) {
      qualityBreakdown[entry.harvestQuality] += 1;
    } else {
      qualityBreakdown.unrated += 1;
    }

    const plantKey = entry.plantId || entry.plantName || 'unknown';
    const plantName = entry.plantName || entry.title.replace(/^Saagikoristus:\s*/i, '') || 'Muu kultuur';
    const existing = plantMap.get(plantKey);
    if (existing) {
      existing.harvests += 1;
      existing.totalWeightKg = Number((existing.totalWeightKg + weightKg).toFixed(2));
      existing.totalPieces = Number((existing.totalPieces + pieces).toFixed(1));
      if (entry.date > existing.latestDate) {
        existing.latestDate = entry.date;
      }
    } else {
      plantMap.set(plantKey, {
        plantId: plantKey,
        plantName,
        harvests: 1,
        totalWeightKg: Number(weightKg.toFixed(2)),
        totalPieces: Number(pieces.toFixed(1)),
        latestDate: entry.date
      });
    }
  }

  const totalWeightKg = Number(totalWeightRaw.toFixed(2));
  const yieldPerSqmKg = bedAreaSqm > 0 ? Number((totalWeightKg / bedAreaSqm).toFixed(2)) : 0;

  const byPlant = Array.from(plantMap.values()).sort(
    (a, b) => b.totalWeightKg - a.totalWeightKg || b.totalPieces - a.totalPieces || b.harvests - a.harvests
  );

  return {
    bedId: bed.id,
    bedName: bed.name,
    bedAreaSqm,
    totalHarvests: bedHarvests.length,
    totalWeightKg,
    totalPieces: Number(totalPieces.toFixed(1)),
    yieldPerSqmKg,
    qualityBreakdown,
    byPlant,
    recentHarvests: bedHarvests,
    assumptionsEt: [
      `Massi ümberarvutus: 1 kg = 1000 g. Tükikaupa (tk) sisestatud saak loendatakse eraldi, välja arvatud juhul kui lisati kaal (kg).`,
      `Saagikuse efektiivsus (kg/m²) = kogukaal (${totalWeightKg} kg) / peenra pindala (${bedAreaSqm} m²).`,
      `Kõik peenra saagikirjed salvestatakse otse aiapäevikusse ja varukoopiasse.`
    ],
    assumptionsEn: [
      `Mass conversion: 1 kg = 1000 g. Piece counts (tk) are tallied separately unless an explicit weight (kg) is provided.`,
      `Yield efficiency (kg/m²) = total mass (${totalWeightKg} kg) / bed area (${bedAreaSqm} m²).`,
      `Every harvest logged here is stored directly in the authoritative Garden Journal and included in backups.`
    ]
  };
}
