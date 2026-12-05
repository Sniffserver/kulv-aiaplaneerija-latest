import { GardenBed, HarvestQuality, JournalEntry, Plant } from '../types';
import { computeGeometryMetrics, resolveBedGeometry } from './bedGeometryEngine';
import { computePlantingCellPlantCount } from './seedTransplantShoppingEngine';
import { extractHarvestYears } from './cropYieldComparison';
import { sanitizeCsvCell } from './csvExport';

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
  cutoutAreaSqm: number;
  totalHarvests: number;
  totalWeightKg: number;
  expectedYieldKg: number;
  targetProgressPct: number | null;
  totalPieces: number;
  yieldPerSqmKg: number;
  qualityBreakdown: Record<HarvestQuality | 'unrated', number>;
  byPlant: PlantHarvestBreakdown[];
  recentHarvests: JournalEntry[];
  assumptionsEt: string[];
  assumptionsEn: string[];
}

export interface SeasonCumulativePoint {
  date: string;
  mmdd: string;
  labelEt: string;
  labelEn: string;
  dayWeightKg: number;
  cumulativeKg: number;
  compareCumulativeKg: number | null;
}

export interface YardYieldReport {
  year: number;
  compareYear: number;
  availableYears: number[];
  totalWeightKg: number;
  totalExpectedKg: number;
  targetProgressPct: number | null;
  totalPieces: number;
  totalHarvests: number;
  totalNetAreaSqm: number;
  avgYieldPerSqmKg: number;
  qualityTotals: Record<HarvestQuality | 'unrated', number>;
  bedSummaries: BedHarvestSummary[];
  topBed: BedHarvestSummary | null;
  cumulativeSeries: SeasonCumulativePoint[];
  unassignedWeightKg: number;
  unassignedHarvests: number;
}

const MONTHS_ET = ['Jaan', 'Veebr', 'Märts', 'Apr', 'Mai', 'Juuni', 'Juuli', 'Aug', 'Sept', 'Okt', 'Nov', 'Dets'];
const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Conservative Nordic per-plant seasonal yield benchmarks (kg/plant)
 * used to compute realistic per-bed yield progress targets.
 */
const NORDIC_KG_PER_PLANT_BY_ID: Record<string, number> = {
  tomat: 3.2,
  tomato: 3.2,
  kurk: 2.8,
  cucumber: 2.8,
  suvikorvits: 3.5,
  korvits: 4.0,
  kartul: 0.9,
  potato: 0.9,
  peakapsas: 1.4,
  kapsas: 1.3,
  cabbage: 1.3,
  lillkapsas: 1.0,
  brokoli: 0.6,
  porgand: 0.11,
  carrot: 0.11,
  peet: 0.22,
  punapeet: 0.22,
  sibul: 0.12,
  onion: 0.12,
  kuuslauk: 0.06,
  garlic: 0.06,
  redis: 0.03,
  radish: 0.03,
  salat: 0.25,
  lettuce: 0.25,
  spinat: 0.2,
  rukola: 0.18,
  lehtkapsas: 0.55,
  hernes: 0.18,
  pea: 0.18,
  uba: 0.24,
  bean: 0.24,
  maasikas: 0.45,
  strawberry: 0.45,
  paprika: 1.1,
  basiilik: 0.15,
  till: 0.12,
  petersell: 0.18
};

function resolveKgPerPlant(plantId: string, plant?: Plant): number {
  const key = plantId.trim().toLowerCase();
  if (key in NORDIC_KG_PER_PLANT_BY_ID) {
    return NORDIC_KG_PER_PLANT_BY_ID[key];
  }
  const family = (plant?.family || '').toLowerCase();
  if (family.includes('maavits') || family.includes('solan')) return 2.2;
  if (family.includes('kõrvits') || family.includes('cucurbit')) return 2.8;
  if (family.includes('ristõie') || family.includes('brassic')) return 0.7;
  if (family.includes('sarikal') || family.includes('apiac')) return 0.12;
  if (family.includes('laugul') || family.includes('amaryll') || family.includes('allium')) return 0.1;
  if (family.includes('liblikõie') || family.includes('fabac')) return 0.2;
  if (family.includes('korvõie') || family.includes('asterac')) return 0.25;
  return 0.35;
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

export function resolveBedAreaMetrics(
  bed: Pick<GardenBed, 'length' | 'width'> & Partial<Pick<GardenBed, 'geometry'>>
): { netAreaSqm: number; cutoutAreaSqm: number } {
  if (bed.geometry) {
    const geom = resolveBedGeometry({ width: bed.width, length: bed.length, geometry: bed.geometry });
    const metrics = computeGeometryMetrics(geom);
    return {
      netAreaSqm: round2(Math.max(0.25, metrics.netAreaM2)),
      cutoutAreaSqm: round2(Math.max(0, metrics.holesAreaM2))
    };
  }
  return {
    netAreaSqm: round2(Math.max(0.25, (bed.length || 0.5) * (bed.width || 0.5))),
    cutoutAreaSqm: 0
  };
}

/**
 * Estimates a realistic Nordic seasonal yield target (kg) from a bed's actual plantings.
 * Returns 0 for unplanted beds so empty beds never show fabricated targets.
 */
export function estimateBedExpectedYieldKg(
  bed: Partial<Pick<GardenBed, 'plantings' | 'coverType'>>,
  allPlants: Plant[] = [],
  year?: number
): number {
  const allCells = bed.plantings || [];
  const plantings =
    year !== undefined
      ? allCells.filter((cell) => typeof cell.year !== 'number' || !Number.isFinite(cell.year) || cell.year === year)
      : allCells;
  if (plantings.length === 0) return 0;

  const plantMap = new Map<string, Plant>(allPlants.map((p) => [p.id, p]));
  const coverBoost = bed.coverType === 'greenhouse' ? 1.2 : bed.coverType === 'coldFrame' ? 1.08 : 1.0;

  let totalKg = 0;
  for (const cell of plantings) {
    const catalog = plantMap.get(cell.plantId);
    const plantsInCell = computePlantingCellPlantCount(cell, catalog ?? null);
    const kgPerPlant = resolveKgPerPlant(cell.plantId, catalog);
    totalKg += plantsInCell * kgPerPlant;
  }

  return round2(totalKg * coverBoost);
}

export function normalizeHarvestWeightKg(
  entry: Pick<JournalEntry, 'yieldAmount' | 'yieldUnit' | 'harvestWeightKg'>
): number {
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
  bed: Pick<GardenBed, 'id' | 'name' | 'length' | 'width'> &
    Partial<Pick<GardenBed, 'geometry' | 'coverType' | 'plantings'>>,
  journalEntries: JournalEntry[],
  options?: { year?: number; allPlants?: Plant[] }
): BedHarvestSummary {
  const { netAreaSqm: bedAreaSqm, cutoutAreaSqm } = resolveBedAreaMetrics(bed);
  const targetYear = options?.year;

  const bedHarvests = journalEntries
    .filter((entry) => {
      if (!isHarvestEntryForBed(entry, bed)) return false;
      if (targetYear !== undefined) {
        const entryYear = parseInt((entry.date || '').substring(0, 4), 10);
        if (entryYear !== targetYear) return false;
      }
      return true;
    })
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
      existing.totalWeightKg = round2(existing.totalWeightKg + weightKg);
      existing.totalPieces = Number((existing.totalPieces + pieces).toFixed(1));
      if (entry.date > existing.latestDate) {
        existing.latestDate = entry.date;
      }
    } else {
      plantMap.set(plantKey, {
        plantId: plantKey,
        plantName,
        harvests: 1,
        totalWeightKg: round2(weightKg),
        totalPieces: Number(pieces.toFixed(1)),
        latestDate: entry.date
      });
    }
  }

  const totalWeightKg = round2(totalWeightRaw);
  const yieldPerSqmKg = bedAreaSqm > 0 ? round2(totalWeightKg / bedAreaSqm) : 0;
  const expectedYieldKg = estimateBedExpectedYieldKg(bed, options?.allPlants || [], targetYear);
  const targetProgressPct =
    expectedYieldKg > 0 ? Math.min(999, Math.round((totalWeightKg / expectedYieldKg) * 100)) : null;

  const byPlant = Array.from(plantMap.values()).sort(
    (a, b) => b.totalWeightKg - a.totalWeightKg || b.totalPieces - a.totalPieces || b.harvests - a.harvests
  );

  return {
    bedId: bed.id,
    bedName: bed.name,
    bedAreaSqm,
    cutoutAreaSqm,
    totalHarvests: bedHarvests.length,
    totalWeightKg,
    expectedYieldKg,
    targetProgressPct,
    totalPieces: Number(totalPieces.toFixed(1)),
    yieldPerSqmKg,
    qualityBreakdown,
    byPlant,
    recentHarvests: bedHarvests,
    assumptionsEt: [
      `Massi ümberarvutus: 1 kg = 1000 g. Tükikaupa (tk) sisestatud saak loendatakse eraldi, välja arvatud juhul kui lisati kaal (kg).`,
      `Saagikuse efektiivsus (kg/m²) = kogukaal (${totalWeightKg} kg) / neto kasvupind (${bedAreaSqm} m²${cutoutAreaSqm > 0 ? `, sh -${cutoutAreaSqm} m² avad` : ''}).`,
      `Eeldatav sihtsaak põhineb peenra istutustel ja põhjamaisel konservatiivsel keskmisel saagikusel (kasvuhoone +20%).`,
      `Kõik peenra saagikirjed salvestatakse otse aiapäevikusse ja varukoopiasse.`
    ],
    assumptionsEn: [
      `Mass conversion: 1 kg = 1000 g. Piece counts (tk) are tallied separately unless an explicit weight (kg) is provided.`,
      `Yield efficiency (kg/m²) = total mass (${totalWeightKg} kg) / net soil area (${bedAreaSqm} m²${cutoutAreaSqm > 0 ? `, after -${cutoutAreaSqm} m² cutouts` : ''}).`,
      `Seasonal yield target is estimated from planted crops and conservative Nordic per-plant averages (greenhouse +20%).`,
      `Every harvest logged here is stored directly in the authoritative Garden Journal and included in backups.`
    ]
  };
}

function formatMmddLabels(mmdd: string): { labelEt: string; labelEn: string } {
  const parts = mmdd.split('-');
  const monthIdx = Math.max(0, Math.min(11, parseInt(parts[0] || '1', 10) - 1));
  const day = parseInt(parts[1] || '1', 10) || 1;
  return {
    labelEt: `${day}. ${MONTHS_ET[monthIdx]}`,
    labelEn: `${MONTHS_EN[monthIdx]} ${day}`
  };
}

/**
 * Builds a complete yard-wide harvest & yield progress report for a given season year,
 * including per-bed actual vs target rows, net-area efficiency, and cumulative curves.
 */
export function buildYardYieldReport(params: {
  beds: GardenBed[];
  journal: JournalEntry[];
  allPlants: Plant[];
  year?: number;
  compareYear?: number;
}): YardYieldReport {
  const { beds, journal, allPlants } = params;
  const availableYears = extractHarvestYears(journal);
  const year = params.year ?? availableYears[0] ?? new Date().getFullYear();
  const compareYear = params.compareYear ?? year - 1;

  // Tally all harvests for the selected year (assigning each entry to at most one bed to prevent double-counting)
  const yearHarvests = journal.filter((e) => {
    if (e.category !== 'harvest' || !e.date) return false;
    return parseInt(e.date.substring(0, 4), 10) === year;
  });

  const compareHarvests = journal.filter((e) => {
    if (e.category !== 'harvest' || !e.date) return false;
    return parseInt(e.date.substring(0, 4), 10) === compareYear;
  });

  const harvestsByBedId = new Map<string, JournalEntry[]>();
  for (const bed of beds) {
    harvestsByBedId.set(bed.id, []);
  }

  let unassignedWeightRaw = 0;
  let unassignedHarvests = 0;
  const qualityTotals: Record<HarvestQuality | 'unrated', number> = {
    excellent: 0,
    good: 0,
    fair: 0,
    poor: 0,
    unrated: 0
  };

  for (const entry of yearHarvests) {
    if (entry.harvestQuality && entry.harvestQuality in qualityTotals) {
      qualityTotals[entry.harvestQuality] += 1;
    } else {
      qualityTotals.unrated += 1;
    }

    // Prefer exact bedId match first, then first name-matched bed so same-named beds never double-count
    const matchedBed =
      (entry.bedId ? beds.find((b) => b.id === entry.bedId) : undefined) ||
      beds.find((b) => isHarvestEntryForBed(entry, b));

    if (matchedBed) {
      harvestsByBedId.get(matchedBed.id)!.push(entry);
    } else {
      unassignedHarvests += 1;
      unassignedWeightRaw += normalizeHarvestWeightKg(entry);
    }
  }

  const bedSummaries = beds
    .map((bed) => calculateBedHarvestSummary(bed, harvestsByBedId.get(bed.id) || [], { year, allPlants }))
    .sort(
      (a, b) =>
        b.totalWeightKg - a.totalWeightKg ||
        b.expectedYieldKg - a.expectedYieldKg ||
        a.bedName.localeCompare(b.bedName)
    );

  const bedWeightKg = bedSummaries.reduce((sum, b) => sum + b.totalWeightKg, 0);
  const totalWeightKg = round2(bedWeightKg + unassignedWeightRaw);
  const totalExpectedKg = round2(bedSummaries.reduce((sum, b) => sum + b.expectedYieldKg, 0));
  const targetProgressPct =
    totalExpectedKg > 0 ? Math.min(999, Math.round((totalWeightKg / totalExpectedKg) * 100)) : null;

  const totalPieces = Number(
    yearHarvests
      .reduce(
        (sum, e) =>
          sum +
          (e.yieldUnit === 'tk' && typeof e.yieldAmount === 'number' && Number.isFinite(e.yieldAmount)
            ? Math.max(0, e.yieldAmount)
            : 0),
        0
      )
      .toFixed(1)
  );

  const totalNetAreaSqm = round2(bedSummaries.reduce((sum, b) => sum + b.bedAreaSqm, 0));
  const avgYieldPerSqmKg = totalNetAreaSqm > 0 ? round2(bedWeightKg / totalNetAreaSqm) : 0;

  const topBed =
    bedSummaries
      .filter((b) => b.totalWeightKg > 0)
      .sort((a, b) => b.yieldPerSqmKg - a.yieldPerSqmKg || b.totalWeightKg - a.totalWeightKg)[0] || null;

  // Build cumulative curve keyed by MM-DD so current year and comparison year align cleanly
  const currentByMmdd = new Map<string, number>();
  for (const e of yearHarvests) {
    const mmdd = e.date.substring(5, 10);
    if (mmdd.length === 5) {
      currentByMmdd.set(mmdd, (currentByMmdd.get(mmdd) || 0) + normalizeHarvestWeightKg(e));
    }
  }

  const compareByMmdd = new Map<string, number>();
  for (const e of compareHarvests) {
    const mmdd = e.date.substring(5, 10);
    if (mmdd.length === 5) {
      compareByMmdd.set(mmdd, (compareByMmdd.get(mmdd) || 0) + normalizeHarvestWeightKg(e));
    }
  }

  const allMmdd = Array.from(new Set<string>([...currentByMmdd.keys(), ...compareByMmdd.keys()])).sort();
  const hasCompareData = compareHarvests.length > 0;

  let runCurrent = 0;
  let runCompare = 0;
  const cumulativeSeries: SeasonCumulativePoint[] = allMmdd.map((mmdd) => {
    const dayW = currentByMmdd.get(mmdd) || 0;
    const compW = compareByMmdd.get(mmdd) || 0;
    runCurrent += dayW;
    runCompare += compW;
    const labels = formatMmddLabels(mmdd);
    return {
      date: `${year}-${mmdd}`,
      mmdd,
      labelEt: labels.labelEt,
      labelEn: labels.labelEn,
      dayWeightKg: round2(dayW),
      cumulativeKg: round2(runCurrent),
      compareCumulativeKg: hasCompareData ? round2(runCompare) : null
    };
  });

  return {
    year,
    compareYear,
    availableYears,
    totalWeightKg,
    totalExpectedKg,
    targetProgressPct,
    totalPieces,
    totalHarvests: yearHarvests.length,
    totalNetAreaSqm,
    avgYieldPerSqmKg,
    qualityTotals,
    bedSummaries,
    topBed,
    cumulativeSeries,
    unassignedWeightKg: round2(unassignedWeightRaw),
    unassignedHarvests
  };
}

/**
 * Generates an RFC 4180 formula-sanitized CSV report of per-bed harvest yields for the chosen season.
 */
export function generateBedYieldCSV(report: YardYieldReport, language: 'et' | 'en' = 'et'): string {
  const isEn = language === 'en';
  const headers = isEn
    ? [
        'Season',
        'Bed',
        'Net Area (m²)',
        'Harvested (kg)',
        'Expected Target (kg)',
        'Target Progress (%)',
        'Efficiency (kg/m²)',
        'Pieces (tk)',
        'Harvest Count',
        'Top Crop'
      ]
    : [
        'Hooaeg',
        'Peenar',
        'Neto pindala (m²)',
        'Korjatud (kg)',
        'Eeldatav siht (kg)',
        'Sihi täitumus (%)',
        'Saagikus (kg/m²)',
        'Tükikaupa (tk)',
        'Koristuste arv',
        'Peamine kultuur'
      ];

  const rows = [
    headers,
    ...report.bedSummaries.map((b) => [
      String(report.year),
      b.bedName,
      b.bedAreaSqm.toFixed(2),
      b.totalWeightKg.toFixed(2),
      b.expectedYieldKg.toFixed(2),
      b.targetProgressPct !== null ? `${b.targetProgressPct}%` : '-',
      b.yieldPerSqmKg.toFixed(2),
      String(b.totalPieces),
      String(b.totalHarvests),
      b.byPlant[0]?.plantName || '-'
    ])
  ];

  return '\uFEFF' + rows.map((row) => row.map((cell) => `"${sanitizeCsvCell(cell)}"`).join(',')).join('\n');
}
