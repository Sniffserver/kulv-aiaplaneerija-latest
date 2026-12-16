import { JournalEntry, Plant } from '../types';

export interface CropYieldRow {
  cropKey: string;
  cropName: string;
  plantId?: string;
  currentYearKg: number;
  compareYearKg: number | null; // null if crop had no records in compare year
  currentYearPicks: number;
  compareYearPicks: number;
  currentYearPieces: number;
  compareYearPieces: number;
  avgKgPerPick: number;
  diffPercentage: number | null; // null if not present in compare year or base was 0
  diffText: string; // e.g. "+25% rohkem", "-10% vähem", "—" (when not grown in previous year)
}

export interface YearHarvestComparisonSummary {
  currentYear: number;
  compareYear: number;
  availableYears: number[];
  rows: CropYieldRow[];
  totalCurrentKg: number;
  totalCompareKg: number;
}

export interface MultiSeasonCropRow {
  cropKey: string;
  cropName: string;
  plantId?: string;
  yearlyKg: Record<number, number>;
  yearlyPicks: Record<number, number>;
  yearlyPieces: Record<number, number>;
  totalMultiSeasonKg: number;
  totalPicks: number;
  totalPieces: number;
  avgKgPerPick: number;
  peakYear: number | null;
  peakYearKg: number;
  earliestMmdd: string | null;
  latestMmdd: string | null;
  seasonsGrown: number;
}

export interface MultiSeasonCropMatrix {
  years: number[]; // Descending, up to maxYears
  rows: MultiSeasonCropRow[];
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Normalizes a journal harvest entry's weight to kilograms.
 * Explicit `harvestWeightKg` wins; `g` converts to kg; `kg` or missing unit uses `yieldAmount`;
 * piece-only (`tk`) entries return 0 kg so piece counts never inflate kilogram totals.
 */
export function resolveHarvestWeightKg(
  entry: Pick<JournalEntry, 'yieldAmount' | 'yieldUnit' | 'harvestWeightKg'>
): number {
  if (
    typeof entry.harvestWeightKg === 'number' &&
    Number.isFinite(entry.harvestWeightKg) &&
    entry.harvestWeightKg > 0
  ) {
    return entry.harvestWeightKg;
  }
  const amount =
    typeof entry.yieldAmount === 'number' && Number.isFinite(entry.yieldAmount)
      ? entry.yieldAmount
      : 0;
  if (amount <= 0) return 0;

  if (entry.yieldUnit === 'g') {
    return amount / 1000;
  }
  if (entry.yieldUnit === 'kg' || !entry.yieldUnit) {
    return amount;
  }
  // Pieces ('tk') are tracked separately unless harvestWeightKg was explicitly provided
  return 0;
}

function resolveHarvestPieces(entry: Pick<JournalEntry, 'yieldAmount' | 'yieldUnit'>): number {
  if (
    entry.yieldUnit === 'tk' &&
    typeof entry.yieldAmount === 'number' &&
    Number.isFinite(entry.yieldAmount) &&
    entry.yieldAmount > 0
  ) {
    return entry.yieldAmount;
  }
  return 0;
}

function buildPlantLookup(plants: Plant[] = []): Map<string, Plant> {
  const map = new Map<string, Plant>();
  for (const p of plants) {
    if (p.id) {
      map.set(p.id.trim().toLowerCase(), p);
    }
  }
  return map;
}

function resolveCanonicalCropKey(entry: JournalEntry): string {
  const plantId = entry.plantId?.trim().toLowerCase();
  if (plantId) {
    return `plant:${plantId}`;
  }
  const fallbackName = (entry.plantName || entry.title || '').trim().toLowerCase();
  return fallbackName ? `name:${fallbackName}` : 'name:__unnamed__';
}

function resolveDisplayCropName(
  plantId: string | undefined,
  fallbackLabel: string,
  plantLookup: Map<string, Plant>,
  language: 'et' | 'en'
): string {
  const isEn = language === 'en';
  if (plantId) {
    const matched = plantLookup.get(plantId.trim().toLowerCase());
    if (matched) {
      return isEn ? matched.nameEn || matched.name : matched.name;
    }
  }
  return fallbackLabel || (isEn ? 'Unnamed crop' : 'Määramata kultuur');
}

/**
 * Extracts all unique years from harvest journal entries plus sensible defaults.
 */
export function extractHarvestYears(journal: JournalEntry[]): number[] {
  const years = new Set<number>();
  const nowYear = new Date().getFullYear();
  years.add(nowYear);
  years.add(nowYear - 1);

  for (const entry of journal) {
    if (entry.category === 'harvest' && entry.date) {
      const y = parseInt(entry.date.substring(0, 4), 10);
      if (!isNaN(y)) {
        years.add(y);
      }
    }
  }

  return Array.from(years).sort((a, b) => b - a);
}

/**
 * Calculates per-crop year-over-year harvest comparison.
 * Rules:
 * 1. Base comparison year is user-selectable (defaults to previous year).
 * 2. If a crop was not harvested/recorded in the comparison year, diffText is "—", NEVER "0%".
 * 3. Percentage differences ("X% rohkem" / "X% vähem") are calculated per specific crop, NOT aggregated total.
 * 4. Distinct rows are returned for every canonical crop (merging bilingual entries sharing `plantId`).
 * 5. Piece-only harvests (`tk`) do not inflate kg totals and are tallied separately.
 */
export function calculateCropYieldComparison(
  journal: JournalEntry[],
  currentYear: number,
  compareYear: number,
  language: 'et' | 'en' = 'et',
  plants: Plant[] = []
): YearHarvestComparisonSummary {
  const isEn = language === 'en';
  const harvestEntries = journal.filter((e) => e.category === 'harvest');
  const plantLookup = buildPlantLookup(plants);

  interface CropSeasonBucket {
    kg: number;
    picks: number;
    weighedPicks: number;
    pieces: number;
  }

  const currentCropMap = new Map<string, CropSeasonBucket>();
  const compareCropMap = new Map<string, CropSeasonBucket>();
  const cropMetaMap = new Map<string, { plantId?: string; preferredLabel: string; hasCurrentLabel: boolean }>();

  const ensureBucket = (map: Map<string, CropSeasonBucket>, key: string): CropSeasonBucket => {
    let bucket = map.get(key);
    if (!bucket) {
      bucket = { kg: 0, picks: 0, weighedPicks: 0, pieces: 0 };
      map.set(key, bucket);
    }
    return bucket;
  };

  for (const entry of harvestEntries) {
    if (!entry.date) continue;
    const year = parseInt(entry.date.substring(0, 4), 10);
    if (year !== currentYear && year !== compareYear) continue;

    const cropKey = resolveCanonicalCropKey(entry);
    const rawLabel = (entry.plantName || entry.title || '').trim();
    const kg = resolveHarvestWeightKg(entry);
    const pieces = resolveHarvestPieces(entry);

    const existingMeta = cropMetaMap.get(cropKey);
    const isCurrent = year === currentYear;
    if (!existingMeta) {
      cropMetaMap.set(cropKey, {
        plantId: entry.plantId?.trim() || undefined,
        preferredLabel: rawLabel,
        hasCurrentLabel: isCurrent && Boolean(rawLabel)
      });
    } else {
      if (!existingMeta.plantId && entry.plantId?.trim()) {
        existingMeta.plantId = entry.plantId.trim();
      }
      if (isCurrent && rawLabel && !existingMeta.hasCurrentLabel) {
        existingMeta.preferredLabel = rawLabel;
        existingMeta.hasCurrentLabel = true;
      } else if (!existingMeta.preferredLabel && rawLabel) {
        existingMeta.preferredLabel = rawLabel;
      }
    }

    const targetMap = isCurrent ? currentCropMap : compareCropMap;
    const bucket = ensureBucket(targetMap, cropKey);
    bucket.kg += kg;
    bucket.picks += 1;
    if (kg > 0) bucket.weighedPicks += 1;
    bucket.pieces += pieces;
  }

  const allCropKeys = new Set<string>([...currentCropMap.keys(), ...compareCropMap.keys()]);
  const rows: CropYieldRow[] = [];

  for (const cropKey of allCropKeys) {
    const meta = cropMetaMap.get(cropKey);
    const cropName = resolveDisplayCropName(
      meta?.plantId,
      meta?.preferredLabel || '',
      plantLookup,
      language
    );
    const cur = currentCropMap.get(cropKey);
    const cmp = compareCropMap.get(cropKey);

    const currentKg = round2(cur?.kg || 0);
    const hasInCompare = cmp !== undefined;
    const compareKg = hasInCompare ? round2(cmp.kg) : null;
    const avgKgPerPick = cur && cur.weighedPicks > 0 ? round2(cur.kg / cur.weighedPicks) : 0;

    let diffPercentage: number | null = null;
    let diffText = '—';

    if (compareKg !== null && compareKg > 0) {
      diffPercentage = Math.round(((currentKg - compareKg) / compareKg) * 100);
      if (diffPercentage > 0) {
        diffText = isEn ? `+${diffPercentage}% more` : `+${diffPercentage}% rohkem`;
      } else if (diffPercentage < 0) {
        diffText = isEn ? `${diffPercentage}% less` : `${diffPercentage}% vähem`;
      } else {
        diffText = '0%';
      }
    } else if (compareKg === 0 && currentKg > 0) {
      diffText = isEn ? 'New harvest' : 'Uus saak';
    } else {
      // Not present in comparison year: strictly "—", not "0%"
      diffText = '—';
    }

    rows.push({
      cropKey,
      cropName,
      ...(meta?.plantId ? { plantId: meta.plantId } : {}),
      currentYearKg: currentKg,
      compareYearKg: compareKg,
      currentYearPicks: cur?.picks || 0,
      compareYearPicks: cmp?.picks || 0,
      currentYearPieces: Number((cur?.pieces || 0).toFixed(1)),
      compareYearPieces: Number((cmp?.pieces || 0).toFixed(1)),
      avgKgPerPick,
      diffPercentage,
      diffText
    });
  }

  // Sort by current year yield descending, then pick count, then crop name
  rows.sort(
    (a, b) =>
      b.currentYearKg - a.currentYearKg ||
      b.currentYearPicks - a.currentYearPicks ||
      a.cropName.localeCompare(b.cropName)
  );

  const totalCurrentKg = round2(
    Array.from(currentCropMap.values()).reduce((sum, b) => sum + b.kg, 0)
  );
  const totalCompareKg = round2(
    Array.from(compareCropMap.values()).reduce((sum, b) => sum + b.kg, 0)
  );

  return {
    currentYear,
    compareYear,
    availableYears: extractHarvestYears(journal),
    rows,
    totalCurrentKg,
    totalCompareKg
  };
}

/**
 * Builds a multi-season per-crop matrix across up to `maxYears` (default 4) recorded seasons.
 */
export function getMultiSeasonCropMatrix(
  journal: JournalEntry[],
  options?: {
    language?: 'et' | 'en';
    plants?: Plant[];
    maxYears?: number;
  }
): MultiSeasonCropMatrix {
  const language = options?.language ?? 'et';
  const maxYears = options?.maxYears ?? 4;
  const plantLookup = buildPlantLookup(options?.plants || []);

  const harvestEntries = journal.filter((e) => e.category === 'harvest' && Boolean(e.date));
  const recordedYearsSet = new Set<number>();
  for (const e of harvestEntries) {
    const y = parseInt(e.date.substring(0, 4), 10);
    if (!Number.isNaN(y)) recordedYearsSet.add(y);
  }

  const years = (
    recordedYearsSet.size > 0
      ? Array.from(recordedYearsSet).sort((a, b) => b - a)
      : extractHarvestYears(journal)
  ).slice(0, maxYears);
  const yearSet = new Set<number>(years);

  interface CropAccumulator {
    cropKey: string;
    plantId?: string;
    preferredLabel: string;
    latestYearSeen: number;
    yearlyKg: Record<number, number>;
    yearlyPicks: Record<number, number>;
    yearlyPieces: Record<number, number>;
    weighedPicks: number;
    totalKg: number;
    totalPicks: number;
    totalPieces: number;
    earliestMmdd: string | null;
    latestMmdd: string | null;
  }

  const map = new Map<string, CropAccumulator>();

  for (const entry of harvestEntries) {
    const year = parseInt(entry.date.substring(0, 4), 10);
    if (!yearSet.has(year)) continue;

    const cropKey = resolveCanonicalCropKey(entry);
    const rawLabel = (entry.plantName || entry.title || '').trim();
    const kg = resolveHarvestWeightKg(entry);
    const pieces = resolveHarvestPieces(entry);
    const mmdd = entry.date.length >= 10 ? entry.date.substring(5, 10) : null;

    let acc = map.get(cropKey);
    if (!acc) {
      acc = {
        cropKey,
        plantId: entry.plantId?.trim() || undefined,
        preferredLabel: rawLabel,
        latestYearSeen: year,
        yearlyKg: {},
        yearlyPicks: {},
        yearlyPieces: {},
        weighedPicks: 0,
        totalKg: 0,
        totalPicks: 0,
        totalPieces: 0,
        earliestMmdd: null,
        latestMmdd: null
      };
      map.set(cropKey, acc);
    } else {
      if (!acc.plantId && entry.plantId?.trim()) {
        acc.plantId = entry.plantId.trim();
      }
      if (rawLabel && (year >= acc.latestYearSeen || !acc.preferredLabel)) {
        acc.preferredLabel = rawLabel;
        acc.latestYearSeen = year;
      }
    }

    acc.yearlyKg[year] = (acc.yearlyKg[year] || 0) + kg;
    acc.yearlyPicks[year] = (acc.yearlyPicks[year] || 0) + 1;
    acc.yearlyPieces[year] = (acc.yearlyPieces[year] || 0) + pieces;
    acc.totalKg += kg;
    acc.totalPicks += 1;
    if (kg > 0) acc.weighedPicks += 1;
    acc.totalPieces += pieces;

    if (mmdd && /^\d{2}-\d{2}$/.test(mmdd)) {
      if (!acc.earliestMmdd || mmdd < acc.earliestMmdd) {
        acc.earliestMmdd = mmdd;
      }
      if (!acc.latestMmdd || mmdd > acc.latestMmdd) {
        acc.latestMmdd = mmdd;
      }
    }
  }

  const rows: MultiSeasonCropRow[] = Array.from(map.values()).map((acc) => {
    const roundedYearlyKg: Record<number, number> = {};
    const roundedYearlyPieces: Record<number, number> = {};
    let peakYear: number | null = null;
    let peakYearKg = 0;
    let seasonsGrown = 0;

    for (const yr of years) {
      const yrKg = round2(acc.yearlyKg[yr] || 0);
      const yrPicks = acc.yearlyPicks[yr] || 0;
      roundedYearlyKg[yr] = yrKg;
      roundedYearlyPieces[yr] = Number((acc.yearlyPieces[yr] || 0).toFixed(1));
      if (yrPicks > 0) seasonsGrown += 1;
      if (yrKg > peakYearKg) {
        peakYearKg = yrKg;
        peakYear = yr;
      }
    }

    return {
      cropKey: acc.cropKey,
      cropName: resolveDisplayCropName(acc.plantId, acc.preferredLabel, plantLookup, language),
      ...(acc.plantId ? { plantId: acc.plantId } : {}),
      yearlyKg: roundedYearlyKg,
      yearlyPicks: acc.yearlyPicks,
      yearlyPieces: roundedYearlyPieces,
      totalMultiSeasonKg: round2(acc.totalKg),
      totalPicks: acc.totalPicks,
      totalPieces: Number(acc.totalPieces.toFixed(1)),
      avgKgPerPick: acc.weighedPicks > 0 ? round2(acc.totalKg / acc.weighedPicks) : 0,
      peakYear,
      peakYearKg,
      earliestMmdd: acc.earliestMmdd,
      latestMmdd: acc.latestMmdd,
      seasonsGrown
    };
  });

  rows.sort(
    (a, b) =>
      b.totalMultiSeasonKg - a.totalMultiSeasonKg ||
      b.totalPicks - a.totalPicks ||
      a.cropName.localeCompare(b.cropName)
  );

  return { years, rows };
}

export interface HarvestSeasonInsights {
  harvestCount: number;
  topCropName: string | null;
  topCropPlantId?: string;
  topCropKg: number;
  bestDayDate: string | null;
  bestDayKg: number;
}

export interface HarvestBedYieldRow {
  bedName: string;
  totalKg: number;
  entryCount: number;
}

export interface MonthlyHarvestPoint {
  monthIndex: number; // 1..12
  label: string;
  totalKg: number;
}

const MONTH_LABELS_ET = ['Jaan', 'Veebr', 'Märts', 'Apr', 'Mai', 'Juuni', 'Juuli', 'Aug', 'Sept', 'Okt', 'Nov', 'Dets'];
const MONTH_LABELS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function getHarvestSeasonInsights(
  journal: JournalEntry[],
  year: number,
  language: 'et' | 'en' = 'et',
  plants: Plant[] = []
): HarvestSeasonInsights {
  const entries = journal.filter(
    (e) => e.category === 'harvest' && e.date && parseInt(e.date.substring(0, 4), 10) === year
  );
  const plantLookup = buildPlantLookup(plants);

  const byCrop = new Map<string, { kg: number; label: string; plantId?: string }>();
  const byDay = new Map<string, number>();

  for (const e of entries) {
    const kg = resolveHarvestWeightKg(e);
    const cropKey = resolveCanonicalCropKey(e);
    const label = resolveDisplayCropName(
      e.plantId?.trim() || undefined,
      (e.plantName || e.title || 'Saak').trim(),
      plantLookup,
      language
    );
    const prev = byCrop.get(cropKey);
    byCrop.set(cropKey, {
      kg: (prev?.kg || 0) + kg,
      label: prev?.label || label,
      plantId: prev?.plantId || e.plantId?.trim() || undefined
    });
    byDay.set(e.date, (byDay.get(e.date) || 0) + kg);
  }

  let topCropName: string | null = null;
  let topCropPlantId: string | undefined;
  let topCropKg = 0;
  for (const bucket of byCrop.values()) {
    if (bucket.kg > topCropKg) {
      topCropKg = round2(bucket.kg);
      topCropName = bucket.label;
      topCropPlantId = bucket.plantId;
    }
  }

  let bestDayDate: string | null = null;
  let bestDayKg = 0;
  for (const [date, kg] of byDay.entries()) {
    if (kg > bestDayKg) {
      bestDayKg = round2(kg);
      bestDayDate = date;
    }
  }

  return {
    harvestCount: entries.length,
    topCropName,
    ...(topCropPlantId ? { topCropPlantId } : {}),
    topCropKg,
    bestDayDate,
    bestDayKg
  };
}

export function getHarvestBedLeaderboard(
  journal: JournalEntry[],
  year: number,
  language: 'et' | 'en' = 'et'
): HarvestBedYieldRow[] {
  const isEn = language === 'en';
  const map = new Map<string, { totalKg: number; entryCount: number }>();

  for (const entry of journal) {
    if (entry.category !== 'harvest' || !entry.date) continue;
    if (parseInt(entry.date.substring(0, 4), 10) !== year) continue;
    const kg = resolveHarvestWeightKg(entry);
    const bedLabel =
      entry.bedName?.trim() || (isEn ? 'Unassigned bed' : 'Määramata peenar');
    const prev = map.get(bedLabel) || { totalKg: 0, entryCount: 0 };
    map.set(bedLabel, {
      totalKg: prev.totalKg + kg,
      entryCount: prev.entryCount + 1
    });
  }

  return Array.from(map.entries())
    .map(([bedName, data]) => ({
      bedName,
      totalKg: round2(data.totalKg),
      entryCount: data.entryCount
    }))
    .sort((a, b) => b.totalKg - a.totalKg)
    .slice(0, 5);
}

export function getMonthlyHarvestCadence(
  journal: JournalEntry[],
  year: number,
  language: 'et' | 'en' = 'et'
): MonthlyHarvestPoint[] {
  const labels = language === 'en' ? MONTH_LABELS_EN : MONTH_LABELS_ET;
  const totals = new Array<number>(12).fill(0);

  for (const entry of journal) {
    if (entry.category !== 'harvest' || !entry.date) continue;
    if (parseInt(entry.date.substring(0, 4), 10) !== year) continue;
    const month = parseInt(entry.date.substring(5, 7), 10);
    if (Number.isNaN(month) || month < 1 || month > 12) continue;
    totals[month - 1] += resolveHarvestWeightKg(entry);
  }

  const activeIndices = new Set<number>([4, 5, 6, 7, 8, 9]); // May..Oct Nordic growing season
  totals.forEach((kg, idx) => {
    if (kg > 0) activeIndices.add(idx);
  });

  return Array.from(activeIndices)
    .sort((a, b) => a - b)
    .map((idx) => ({
      monthIndex: idx + 1,
      label: labels[idx],
      totalKg: round2(totals[idx])
    }));
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Neutralizes spreadsheet formula injection on untrusted user-authored text cells
 * before standard RFC 4180 CSV escaping.
 */
function escapeUserCsvTextCell(value: string): string {
  const neutralized = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return escapeCsvCell(neutralized);
}

export function buildHarvestArchiveCsv(
  summary: YearHarvestComparisonSummary,
  language: 'et' | 'en' = 'et'
): string {
  const isEn = language === 'en';
  const header = isEn
    ? ['Crop', `${summary.currentYear} (kg)`, `${summary.compareYear} (kg)`, 'Change']
    : ['Kultuur', `${summary.currentYear} (kg)`, `${summary.compareYear} (kg)`, 'Muutus'];

  const lines = [header.map(escapeCsvCell).join(',')];
  for (const row of summary.rows) {
    lines.push(
      [
        escapeUserCsvTextCell(row.cropName),
        escapeCsvCell(row.currentYearKg.toFixed(2)),
        escapeCsvCell(row.compareYearKg !== null ? row.compareYearKg.toFixed(2) : '—'),
        escapeCsvCell(row.diffText)
      ].join(',')
    );
  }
  lines.push(
    [
      isEn ? 'Total' : 'Kokku',
      summary.totalCurrentKg.toFixed(2),
      summary.totalCompareKg.toFixed(2),
      ''
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return `\uFEFF${lines.join('\r\n')}\r\n`;
}
