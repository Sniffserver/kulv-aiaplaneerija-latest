import {
  BedPlantingCell,
  GardenBed,
  Plant,
  SeasonWave,
  SeasonWaveFilter
} from '../types';
import { CropProtectionType, EstonianRegionId } from '../types/rotation';
import { ESTONIAN_REGIONS, PROTECTION_OFFSETS } from './estonianFrostEngine';
import { resolvePlantingWave } from './bedRowPlantingEngine';
import { sanitizeCsvCell } from './csvExport';

export type PropagationMethod = 'indoor_transplant' | 'direct_sow' | 'sets_tubers';
export type SeedShoppingMethodFilter = 'all' | PropagationMethod;
export type SeedBufferPct = 10 | 20 | 35;
export type SeedActionType = 'indoor_sow' | 'transplant_out' | 'direct_sow' | 'plant_sets';

export interface SeedShoppingDateInfo {
  doy: number;
  isoDate: string; // YYYY-MM-DD
  labelEt: string; // e.g. "18.03"
  labelEn: string; // e.g. "18 Mar"
}

export interface SeedShoppingLineItem {
  plantId: string;
  plantName: string;
  plantNameEn: string;
  plantIcon: string;
  family: string;
  method: PropagationMethod;
  totalPlants: number;
  bufferedQuantity: number; // seeds (for seed crops) or pieces (for sets/tubers)
  seedlingPlugs: number; // > 0 only for indoor_transplant
  seedsPerPacket: number; // 0 for sets_tubers
  packetsNeeded: number; // 0 for sets_tubers
  earliestIndoorStart?: SeedShoppingDateInfo;
  earliestOutdoorAction: SeedShoppingDateInfo;
  bedNames: string[];
  waves: SeasonWave[];
  hasCoverShift: boolean;
}

export interface SeedActionScheduleItem {
  id: string;
  actionType: SeedActionType;
  actionDate: SeedShoppingDateInfo;
  plantId: string;
  plantName: string;
  plantNameEn: string;
  plantIcon: string;
  bedId: string;
  bedName: string;
  coverType: GardenBed['coverType'];
  wave: SeasonWave;
  quantity: number;
  unitKind: 'seeds' | 'plugs' | 'sets';
}

export interface SeedTransplantShoppingReport {
  scope: 'bed' | 'yard';
  regionId: EstonianRegionId;
  regionLabelEt: string;
  regionLabelEn: string;
  year: number;
  bufferPct: SeedBufferPct;
  waveFilter: SeasonWaveFilter;
  methodFilter: SeedShoppingMethodFilter;
  bedCount: number;
  plantedBedCount: number;
  uniqueCropCount: number;
  totalPlants: number;
  totalBufferedSeeds: number;
  totalSeedPackets: number;
  totalSeedlingPlugs: number;
  estimatedTrays40Cell: number;
  totalSetsOrTubers: number;
  items: SeedShoppingLineItem[];
  schedule: SeedActionScheduleItem[];
}

export interface BuildSeedShoppingParams {
  beds: GardenBed[];
  allPlants: Plant[];
  regionId?: EstonianRegionId;
  year?: number;
  scope?: 'bed' | 'yard';
  waveFilter?: SeasonWaveFilter;
  methodFilter?: SeedShoppingMethodFilter;
  bufferPct?: SeedBufferPct;
}

const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function doyToDateInfo(year: number, rawDoy: number): SeedShoppingDateInfo {
  const doy = Math.max(1, Math.min(365, Math.round(rawDoy)));
  const date = new Date(Date.UTC(year, 0, doy));
  const mm = date.getUTCMonth() + 1;
  const dd = date.getUTCDate();
  const mmStr = String(mm).padStart(2, '0');
  const ddStr = String(dd).padStart(2, '0');
  return {
    doy,
    isoDate: `${year}-${mmStr}-${ddStr}`,
    labelEt: `${ddStr}.${mmStr}`,
    labelEn: `${dd} ${MONTHS_EN[mm - 1]}`
  };
}

function mapBedCoverToProtection(coverType: GardenBed['coverType']): CropProtectionType {
  if (coverType === 'greenhouse') return 'greenhouse';
  if (coverType === 'fleece') return 'fleece';
  if (coverType === 'coldFrame') return 'cold_frame';
  return 'none';
}

/**
 * Classifies how a crop is purchased & started in Nordic home gardening:
 * vegetative cloves/sets/tubers vs indoor-started transplants vs direct-sown seeds.
 */
export function classifyPropagationMethod(plant: Plant | null, fallbackName = ''): PropagationMethod {
  const key = `${plant?.id || ''} ${plant?.name || ''} ${plant?.nameEn || ''} ${fallbackName}`.toLowerCase();

  if (
    key.includes('küüslauk') ||
    key.includes('kuuslauk') ||
    key.includes('garlic') ||
    key.includes('kartul') ||
    key.includes('potato') ||
    key.includes('šalott') ||
    key.includes('shallot') ||
    key.includes('maapirn') ||
    key.includes('tippsibul') ||
    (/\bsibul\b/.test(key) && !key.includes('roheline') && !key.includes('tali') && !key.includes('porru'))
  ) {
    return 'sets_tubers';
  }

  if (plant?.weeksBeforeFrostSowIndoors != null && plant.weeksBeforeFrostSowIndoors > 0) {
    return 'indoor_transplant';
  }

  return 'direct_sow';
}

/**
 * Transparent standard seed-per-packet reference values by crop family / seed size.
 */
export function getStandardSeedsPerPacket(plant: Plant | null, method: PropagationMethod): number {
  if (method === 'sets_tubers') return 0;

  const key = `${plant?.id || ''} ${plant?.name || ''} ${plant?.nameEn || ''} ${plant?.family || ''}`.toLowerCase();

  // Solanaceae & Cucurbits (larger or specialty hybrid seeds: ~25 seeds/pkt)
  if (
    key.includes('tomat') ||
    key.includes('paprika') ||
    key.includes('pepper') ||
    key.includes('baklažaan') ||
    key.includes('eggplant') ||
    key.includes('kurk') ||
    key.includes('cucumber') ||
    key.includes('kõrvits') ||
    key.includes('squash') ||
    key.includes('zucchini') ||
    key.includes('melon') ||
    key.includes('arbuus') ||
    key.includes('maavitsalised') ||
    key.includes('kõrvitsalised')
  ) {
    return 25;
  }

  // Legumes (large seeds: ~40 seeds/pkt)
  if (
    key.includes('hernes') ||
    key.includes('pea') ||
    key.includes('uba') ||
    key.includes('bean') ||
    key.includes('liblikõielised')
  ) {
    return 40;
  }

  // Brassicas & Alliums (~100 seeds/pkt)
  if (
    key.includes('kapsas') ||
    key.includes('cabbage') ||
    key.includes('brokoli') ||
    key.includes('broccoli') ||
    key.includes('lillkapsas') ||
    key.includes('porru') ||
    key.includes('leek') ||
    key.includes('seller') ||
    key.includes('celery') ||
    key.includes('ristõielised')
  ) {
    return 100;
  }

  // Small-seeded roots, salads & herbs (~300 seeds/pkt)
  if (
    key.includes('porgand') ||
    key.includes('carrot') ||
    key.includes('redis') ||
    key.includes('radish') ||
    key.includes('salat') ||
    key.includes('lettuce') ||
    key.includes('spinat') ||
    key.includes('spinach') ||
    key.includes('till') ||
    key.includes('dill') ||
    key.includes('petersell') ||
    key.includes('parsley') ||
    key.includes('peet') ||
    key.includes('beet') ||
    key.includes('basiilik') ||
    key.includes('basil') ||
    key.includes('rukola') ||
    key.includes('arugula') ||
    key.includes('sarikalised')
  ) {
    return 300;
  }

  return 100;
}

/**
 * Computes exact plant count for a single BedPlantingCell (both 50 cm grid cells and freeform nodes).
 */
export function computePlantingCellPlantCount(cell: BedPlantingCell, plant: Plant | null): number {
  if (cell.count != null && cell.count > 0 && Number.isFinite(cell.count)) {
    return Math.round(cell.count);
  }
  if (cell.placementMode === 'free') {
    return 1;
  }
  // 50 x 50 cm grid cell density derived from crop spacing rules
  const spacingCm = Math.max(4, plant?.spacingCm || 25);
  const rowSpacingCm = Math.max(spacingCm, plant?.rowSpacingCm || spacingCm);
  const perRow = Math.max(1, Math.floor(50 / spacingCm));
  const rows = Math.max(1, Math.floor(50 / rowSpacingCm));
  return Math.max(1, Math.min(36, perRow * rows));
}

function computeCropActionDates(
  plant: Plant | null,
  bed: GardenBed,
  wave: SeasonWave,
  method: PropagationMethod,
  regionId: EstonianRegionId,
  year: number
): { indoorStart?: SeedShoppingDateInfo; outdoorAction: SeedShoppingDateInfo; hasCoverShift: boolean } {
  const region = ESTONIAN_REGIONS[regionId] || ESTONIAN_REGIONS.north_coast;
  const protection = PROTECTION_OFFSETS[mapBedCoverToProtection(bed.coverType)] || PROTECTION_OFFSETS.none;
  const hasCoverShift = protection.springEarlierDays > 0;

  const effectiveSpringFrostDoy = region.springFrostDoy - protection.springEarlierDays;
  const effectiveAutumnFrostDoy = region.autumnFrostDoy + protection.autumnLaterDays;
  const dtm = plant?.daysToMaturity || 60;

  if (method === 'indoor_transplant') {
    const weeksBefore = plant?.weeksBeforeFrostSowIndoors ?? 6;
    const weeksAfter = plant?.weeksAfterFrostPlantOut ?? 1;

    let outDoy: number;
    if (wave === 'spring') {
      outDoy = Math.max(95, effectiveSpringFrostDoy - 7);
    } else if (wave === 'autumn') {
      outDoy = Math.max(185, Math.min(220, effectiveAutumnFrostDoy - dtm - 7));
    } else {
      outDoy = Math.max(100, effectiveSpringFrostDoy + Math.round(weeksAfter * 7));
    }

    const indoorDoy = Math.max(35, outDoy - Math.round(weeksBefore * 7));
    return {
      indoorStart: doyToDateInfo(year, indoorDoy),
      outdoorAction: doyToDateInfo(year, outDoy),
      hasCoverShift
    };
  }

  let sowDoy: number;
  if (wave === 'spring') {
    sowDoy = Math.max(90, effectiveSpringFrostDoy - 24);
  } else if (wave === 'autumn') {
    sowDoy = Math.max(195, Math.min(235, effectiveAutumnFrostDoy - dtm - 14));
  } else {
    const weeksAfter = plant?.weeksAfterFrostPlantOut;
    if (weeksAfter != null && weeksAfter > 0) {
      sowDoy = effectiveSpringFrostDoy + Math.round(weeksAfter * 7);
    } else {
      sowDoy = Math.max(105, effectiveSpringFrostDoy - 10);
    }
  }

  return {
    outdoorAction: doyToDateInfo(year, sowDoy),
    hasCoverShift
  };
}

/**
 * Builds the consolidated Yard-Wide (or Single-Bed) Seed & Transplant Shopping List
 * and chronological sowing/start-date schedule.
 */
export function buildSeedShoppingReport(params: BuildSeedShoppingParams): SeedTransplantShoppingReport {
  const {
    beds,
    allPlants,
    regionId = 'north_coast',
    year = new Date().getFullYear(),
    scope = 'yard',
    waveFilter = 'all',
    methodFilter = 'all',
    bufferPct = 20
  } = params;

  const region = ESTONIAN_REGIONS[regionId] || ESTONIAN_REGIONS.north_coast;
  const plantMap = new Map<string, Plant>(allPlants.map((p) => [p.id, p]));
  const bufferMultiplier = 1 + bufferPct / 100;

  interface CropAccumulator {
    plantId: string;
    plantName: string;
    plantNameEn: string;
    plantIcon: string;
    family: string;
    plant: Plant | null;
    method: PropagationMethod;
    totalPlants: number;
    earliestIndoorStart?: SeedShoppingDateInfo;
    earliestOutdoorAction: SeedShoppingDateInfo;
    bedNames: Set<string>;
    waves: Set<SeasonWave>;
    hasCoverShift: boolean;
  }

  interface ScheduleGroup {
    plantId: string;
    plantName: string;
    plantNameEn: string;
    plantIcon: string;
    bedId: string;
    bedName: string;
    coverType: GardenBed['coverType'];
    wave: SeasonWave;
    method: PropagationMethod;
    plantCount: number;
    indoorStart?: SeedShoppingDateInfo;
    outdoorAction: SeedShoppingDateInfo;
  }

  const cropAgg = new Map<string, CropAccumulator>();
  const scheduleGroups = new Map<string, ScheduleGroup>();
  const plantedBedIds = new Set<string>();

  for (const bed of beds) {
    for (const cell of bed.plantings || []) {
      const wave = resolvePlantingWave(cell);
      if (waveFilter !== 'all' && wave !== waveFilter) continue;

      const plant = plantMap.get(cell.plantId) || null;
      const method = classifyPropagationMethod(plant, cell.plantName);
      if (methodFilter !== 'all' && method !== methodFilter) continue;

      const count = computePlantingCellPlantCount(cell, plant);
      const dates = computeCropActionDates(plant, bed, wave, method, regionId, year);
      plantedBedIds.add(bed.id);

      const plantName = plant?.name || cell.plantName || cell.plantId;
      const plantNameEn = plant?.nameEn || plantName;
      const plantIcon = plant?.icon || cell.plantIcon || '🌱';
      const family = plant?.family || '';

      const existing = cropAgg.get(cell.plantId);
      if (existing) {
        existing.totalPlants += count;
        existing.bedNames.add(bed.name);
        existing.waves.add(wave);
        if (dates.hasCoverShift) existing.hasCoverShift = true;
        if (
          dates.indoorStart &&
          (!existing.earliestIndoorStart || dates.indoorStart.doy < existing.earliestIndoorStart.doy)
        ) {
          existing.earliestIndoorStart = dates.indoorStart;
        }
        if (dates.outdoorAction.doy < existing.earliestOutdoorAction.doy) {
          existing.earliestOutdoorAction = dates.outdoorAction;
        }
      } else {
        cropAgg.set(cell.plantId, {
          plantId: cell.plantId,
          plantName,
          plantNameEn,
          plantIcon,
          family,
          plant,
          method,
          totalPlants: count,
          earliestIndoorStart: dates.indoorStart,
          earliestOutdoorAction: dates.outdoorAction,
          bedNames: new Set([bed.name]),
          waves: new Set([wave]),
          hasCoverShift: dates.hasCoverShift
        });
      }

      const schedKey = `${bed.id}__${cell.plantId}__${wave}`;
      const existingSched = scheduleGroups.get(schedKey);
      if (existingSched) {
        existingSched.plantCount += count;
      } else {
        scheduleGroups.set(schedKey, {
          plantId: cell.plantId,
          plantName,
          plantNameEn,
          plantIcon,
          bedId: bed.id,
          bedName: bed.name,
          coverType: bed.coverType,
          wave,
          method,
          plantCount: count,
          indoorStart: dates.indoorStart,
          outdoorAction: dates.outdoorAction
        });
      }
    }
  }

  const waveOrder: SeasonWave[] = ['spring', 'summer', 'autumn'];

  const items: SeedShoppingLineItem[] = Array.from(cropAgg.values())
    .map((entry) => {
      const seedsPerPacket = getStandardSeedsPerPacket(entry.plant, entry.method);
      const bufferedQuantity = Math.ceil(entry.totalPlants * bufferMultiplier);
      const seedlingPlugs = entry.method === 'indoor_transplant' ? entry.totalPlants : 0;
      const packetsNeeded =
        seedsPerPacket > 0 ? Math.max(1, Math.ceil(bufferedQuantity / seedsPerPacket)) : 0;

      return {
        plantId: entry.plantId,
        plantName: entry.plantName,
        plantNameEn: entry.plantNameEn,
        plantIcon: entry.plantIcon,
        family: entry.family,
        method: entry.method,
        totalPlants: entry.totalPlants,
        bufferedQuantity,
        seedlingPlugs,
        seedsPerPacket,
        packetsNeeded,
        earliestIndoorStart: entry.earliestIndoorStart,
        earliestOutdoorAction: entry.earliestOutdoorAction,
        bedNames: Array.from(entry.bedNames),
        waves: waveOrder.filter((w) => entry.waves.has(w)),
        hasCoverShift: entry.hasCoverShift
      };
    })
    .sort((a, b) => {
      const aDoy = a.earliestIndoorStart?.doy ?? a.earliestOutdoorAction.doy;
      const bDoy = b.earliestIndoorStart?.doy ?? b.earliestOutdoorAction.doy;
      return aDoy - bDoy || b.totalPlants - a.totalPlants;
    });

  const schedule: SeedActionScheduleItem[] = [];
  for (const group of scheduleGroups.values()) {
    const buffered = Math.ceil(group.plantCount * bufferMultiplier);
    if (group.method === 'indoor_transplant' && group.indoorStart) {
      schedule.push({
        id: `${group.bedId}_${group.plantId}_${group.wave}_indoor`,
        actionType: 'indoor_sow',
        actionDate: group.indoorStart,
        plantId: group.plantId,
        plantName: group.plantName,
        plantNameEn: group.plantNameEn,
        plantIcon: group.plantIcon,
        bedId: group.bedId,
        bedName: group.bedName,
        coverType: group.coverType,
        wave: group.wave,
        quantity: buffered,
        unitKind: 'seeds'
      });
      schedule.push({
        id: `${group.bedId}_${group.plantId}_${group.wave}_transplant`,
        actionType: 'transplant_out',
        actionDate: group.outdoorAction,
        plantId: group.plantId,
        plantName: group.plantName,
        plantNameEn: group.plantNameEn,
        plantIcon: group.plantIcon,
        bedId: group.bedId,
        bedName: group.bedName,
        coverType: group.coverType,
        wave: group.wave,
        quantity: group.plantCount,
        unitKind: 'plugs'
      });
    } else if (group.method === 'sets_tubers') {
      schedule.push({
        id: `${group.bedId}_${group.plantId}_${group.wave}_sets`,
        actionType: 'plant_sets',
        actionDate: group.outdoorAction,
        plantId: group.plantId,
        plantName: group.plantName,
        plantNameEn: group.plantNameEn,
        plantIcon: group.plantIcon,
        bedId: group.bedId,
        bedName: group.bedName,
        coverType: group.coverType,
        wave: group.wave,
        quantity: buffered,
        unitKind: 'sets'
      });
    } else {
      schedule.push({
        id: `${group.bedId}_${group.plantId}_${group.wave}_direct`,
        actionType: 'direct_sow',
        actionDate: group.outdoorAction,
        plantId: group.plantId,
        plantName: group.plantName,
        plantNameEn: group.plantNameEn,
        plantIcon: group.plantIcon,
        bedId: group.bedId,
        bedName: group.bedName,
        coverType: group.coverType,
        wave: group.wave,
        quantity: buffered,
        unitKind: 'seeds'
      });
    }
  }

  schedule.sort((a, b) => a.actionDate.doy - b.actionDate.doy || a.plantName.localeCompare(b.plantName));

  const totalPlants = items.reduce((s, item) => s + item.totalPlants, 0);
  const totalBufferedSeeds = items
    .filter((i) => i.method !== 'sets_tubers')
    .reduce((s, item) => s + item.bufferedQuantity, 0);
  const totalSeedPackets = items.reduce((s, item) => s + item.packetsNeeded, 0);
  const totalSeedlingPlugs = items.reduce((s, item) => s + item.seedlingPlugs, 0);
  const totalSetsOrTubers = items
    .filter((i) => i.method === 'sets_tubers')
    .reduce((s, item) => s + item.bufferedQuantity, 0);

  return {
    scope,
    regionId,
    regionLabelEt: region.nameEt,
    regionLabelEn: region.nameEn,
    year,
    bufferPct,
    waveFilter,
    methodFilter,
    bedCount: beds.length,
    plantedBedCount: plantedBedIds.size,
    uniqueCropCount: items.length,
    totalPlants,
    totalBufferedSeeds,
    totalSeedPackets,
    totalSeedlingPlugs,
    estimatedTrays40Cell: totalSeedlingPlugs > 0 ? Math.ceil(totalSeedlingPlugs / 40) : 0,
    totalSetsOrTubers,
    items,
    schedule
  };
}

function getMethodLabel(method: PropagationMethod, isEn: boolean): string {
  if (method === 'indoor_transplant') return isEn ? 'Indoor Start / Transplant' : 'Ettekasvatus / istik';
  if (method === 'sets_tubers') return isEn ? 'Sets, Cloves & Tubers' : 'Tippsibul / küüned / mugulad';
  return isEn ? 'Direct Sow' : 'Otsekülv';
}

function getActionLabel(action: SeedActionType, isEn: boolean): string {
  if (action === 'indoor_sow') return isEn ? 'Start Indoors' : 'Külv ettekasvatuseks';
  if (action === 'transplant_out') return isEn ? 'Transplant Out' : 'Istutus peenrasse';
  if (action === 'plant_sets') return isEn ? 'Plant Sets / Cloves' : 'Mahapanek (küüned/mugulad)';
  return isEn ? 'Direct Sow' : 'Otsekülv peenrasse';
}

/**
 * Generates an RFC 4180 compliant CSV string with UTF-8 BOM and formula-injection sanitization
 * on every cell via sanitizeCsvCell.
 */
export function generateSeedShoppingCSV(
  report: SeedTransplantShoppingReport,
  language: 'et' | 'en'
): string {
  const isEn = language === 'en';
  const headers = isEn
    ? [
        'Crop',
        'Method',
        'Plants Planned',
        `Seeds or Sets (+${report.bufferPct}%)`,
        'Seed Packets',
        'Packet Norm',
        'Seedling Plugs',
        'Start Indoors',
        'Plant / Sow Outdoors',
        'Waves',
        'Beds'
      ]
    : [
        'Kultuur',
        'Kasvatusviis',
        'Taimi kokku',
        `Seemneid / tk (+${report.bufferPct}%)`,
        'Seemnepakke',
        'Paki norm',
        'Istikupotte',
        'Ettekasvatus toas',
        'Külv / istutus õue',
        'Lained',
        'Peenrad'
      ];

  const rows: string[][] = [headers];

  for (const item of report.items) {
    const name = isEn ? item.plantNameEn : item.plantName;
    rows.push([
      name,
      getMethodLabel(item.method, isEn),
      String(item.totalPlants),
      String(item.bufferedQuantity),
      item.packetsNeeded > 0 ? String(item.packetsNeeded) : '0',
      item.seedsPerPacket > 0 ? `${item.seedsPerPacket}/${isEn ? 'pkt' : 'pakk'}` : '-',
      item.seedlingPlugs > 0 ? String(item.seedlingPlugs) : '0',
      item.earliestIndoorStart ? item.earliestIndoorStart.isoDate : '-',
      item.earliestOutdoorAction.isoDate,
      item.waves.join(', '),
      item.bedNames.join('; ')
    ]);
  }

  return '\uFEFF' + rows.map((row) => row.map((cell) => `"${sanitizeCsvCell(cell)}"`).join(',')).join('\n');
}

/**
 * Formats a clean bilingual plain-text shopping & seed-starting checklist for clipboard copy.
 */
export function formatSeedShoppingClipboardText(
  report: SeedTransplantShoppingReport,
  language: 'et' | 'en'
): string {
  const isEn = language === 'en';
  const lines: string[] = [];

  const title =
    report.scope === 'yard'
      ? isEn
        ? `KÜLV Yard Seed & Transplant Shopping List (${report.year} · ${report.plantedBedCount}/${report.bedCount} beds)`
        : `KÜLV Aia seemne- ja istikunimekiri (${report.year} · ${report.plantedBedCount}/${report.bedCount} peenart)`
      : isEn
        ? `KÜLV Bed Seed & Transplant List (${report.year})`
        : `KÜLV Peenra seemne- ja istikunimekiri (${report.year})`;

  lines.push(title);
  lines.push('─'.repeat(Math.min(64, title.length)));
  lines.push(
    isEn
      ? `Region: ${report.regionLabelEn} · Safety Buffer: +${report.bufferPct}%`
      : `Piirkond: ${report.regionLabelEt} · Idanemisvaru: +${report.bufferPct}%`
  );
  lines.push(
    isEn
      ? `Summary: ${report.totalPlants} plants · ${report.totalSeedPackets} seed packets · ${report.totalSeedlingPlugs} seedling plugs (${report.estimatedTrays40Cell} × 40-cell trays)${
          report.totalSetsOrTubers > 0 ? ` · ${report.totalSetsOrTubers} sets/cloves` : ''
        }`
      : `Kokkuvõte: ${report.totalPlants} taime · ${report.totalSeedPackets} seemnepakki · ${report.totalSeedlingPlugs} istikut (${report.estimatedTrays40Cell} × 40-kassett)${
          report.totalSetsOrTubers > 0 ? ` · ${report.totalSetsOrTubers} tk tippsibulat/küünt` : ''
        }`
  );
  lines.push('');

  const indoorItems = report.items.filter((i) => i.method === 'indoor_transplant');
  const directItems = report.items.filter((i) => i.method === 'direct_sow');
  const setItems = report.items.filter((i) => i.method === 'sets_tubers');

  if (indoorItems.length > 0) {
    lines.push(isEn ? 'INDOOR STARTS & TRANSPLANTS' : 'ETTEKASVATUS JA ISTIKUD');
    for (const item of indoorItems) {
      const name = isEn ? item.plantNameEn : item.plantName;
      const indoorLabel = item.earliestIndoorStart
        ? isEn
          ? item.earliestIndoorStart.labelEn
          : item.earliestIndoorStart.labelEt
        : '-';
      const outLabel = isEn ? item.earliestOutdoorAction.labelEn : item.earliestOutdoorAction.labelEt;
      lines.push(
        `[ ] ${name}: ${item.packetsNeeded} ${isEn ? 'pkt' : 'pakk'} (${item.bufferedQuantity} ${
          isEn ? 'seeds' : 'seemet'
        } · ${item.seedlingPlugs} ${isEn ? 'plugs' : 'istikut'}) | ${
          isEn ? 'Indoor' : 'Toas'
        }: ${indoorLabel} → ${isEn ? 'Out' : 'Õue'}: ${outLabel}`
      );
    }
    lines.push('');
  }

  if (directItems.length > 0) {
    lines.push(isEn ? 'DIRECT-SOW SEED PACKETS' : 'OTSEKÜLVI SEEMNEPAKID');
    for (const item of directItems) {
      const name = isEn ? item.plantNameEn : item.plantName;
      const outLabel = isEn ? item.earliestOutdoorAction.labelEn : item.earliestOutdoorAction.labelEt;
      lines.push(
        `[ ] ${name}: ${item.packetsNeeded} ${isEn ? 'pkt' : 'pakk'} (${item.bufferedQuantity} ${
          isEn ? 'seeds' : 'seemet'
        } / ${item.totalPlants} ${isEn ? 'plants' : 'taime'}) | ${isEn ? 'Sow' : 'Külv'}: ${outLabel}`
      );
    }
    lines.push('');
  }

  if (setItems.length > 0) {
    lines.push(isEn ? 'SETS, CLOVES & SEED TUBERS' : 'TIPPSIBULAD, KÜÜNED JA MUGULAD');
    for (const item of setItems) {
      const name = isEn ? item.plantNameEn : item.plantName;
      const outLabel = isEn ? item.earliestOutdoorAction.labelEn : item.earliestOutdoorAction.labelEt;
      lines.push(
        `[ ] ${name}: ${item.bufferedQuantity} ${isEn ? 'pcs' : 'tk'} (${item.totalPlants} ${
          isEn ? 'plants' : 'taime'
        }) | ${isEn ? 'Plant' : 'Mahapanek'}: ${outLabel}`
      );
    }
    lines.push('');
  }

  if (report.schedule.length > 0) {
    lines.push(isEn ? 'KEY SOWING & TRANSPLANT DATES' : 'OLULISEMAD KÜLVI- JA ISTUTUSKUUPÄEVAD');
    for (const item of report.schedule.slice(0, 20)) {
      const name = isEn ? item.plantNameEn : item.plantName;
      const dateStr = isEn ? item.actionDate.labelEn : item.actionDate.labelEt;
      const unitStr =
        item.unitKind === 'plugs'
          ? isEn
            ? 'plugs'
            : 'istikut'
          : item.unitKind === 'sets'
            ? isEn
              ? 'pcs'
              : 'tk'
            : isEn
              ? 'seeds'
              : 'seemet';
      lines.push(
        `- ${dateStr} · ${getActionLabel(item.actionType, isEn)}: ${name} (${item.quantity} ${unitStr}) — ${item.bedName}`
      );
    }
  }

  return lines.join('\n').trim();
}

/**
 * Triggers a safe Blob CSV download without using window.open or popups.
 */
export function downloadSeedShoppingCsv(
  report: SeedTransplantShoppingReport,
  language: 'et' | 'en',
  filenamePrefix = 'kulv-seed-shopping-list'
): void {
  const csv = generateSeedShoppingCSV(report, language);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const dateStamp = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `${filenamePrefix}-${report.scope}-${dateStamp}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
