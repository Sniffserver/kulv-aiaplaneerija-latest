import type {
  CustomShoppingItem,
  DailyForecastItem,
  GardenBed,
  Plant,
  SeedPacket,
  ShoppingItemCheckState,
  Task
} from '../types';
import type { EstonianRegionId } from '../types/rotation';
import type { MicroclimateProfile } from './microclimateEngine';
import {
  buildHomeFrostMicroclimateAdvisory,
  type HomeFrostMicroclimateAdvisory
} from './homeFrostMicroclimateEngine';
import {
  buildSeedShoppingReport,
  type SeedActionType
} from './seedTransplantShoppingEngine';
import { reconcileSeedShopping } from './seedInventoryEngine';
import { DEFAULT_GARDEN_TIMEZONE } from './dateTime';

export type DigestCategory = 'frost_alert' | SeedActionType;
export type DigestFilter = 'all' | 'frost' | 'indoor' | 'outdoor';
export type DigestSeedVaultStatus = 'in_vault' | 'need_to_buy' | 'not_applicable';

export interface DigestTaskDraft {
  titleEt: string;
  titleEn: string;
  dueDate: string;
  milestoneKey: string;
  bedId: string | null;
  bedName: string | null;
}

export interface SeasonalDigestItem {
  id: string;
  milestoneKey: string;
  category: DigestCategory;
  priority: 'urgent' | 'high' | 'normal';
  icon: string;
  titleEt: string;
  titleEn: string;
  detailEt: string;
  detailEn: string;
  targetDateIso: string;
  displayDateEt: string;
  displayDateEn: string;
  daysUntil: number;
  bedNames: string[];
  plantId?: string;
  seedVaultStatus: DigestSeedVaultStatus;
  vaultPacketsCount?: number;
  alreadyScheduled: boolean;
  isSeasonalBaseline?: boolean;
  taskDraft: DigestTaskDraft;
}

export interface ReminderAlertCandidate {
  alertKey: string;
  kind: 'frost' | 'sowing';
  titleEt: string;
  titleEn: string;
  bodyEt: string;
  bodyEn: string;
  tag: string;
}

export interface EstonianSeasonalDigestSummary {
  regionId: EstonianRegionId;
  regionLabelEt: string;
  regionLabelEn: string;
  todayIso: string;
  windowDays: number;
  frostThresholdC: number;
  frostAlertCount: number;
  indoorSowCount: number;
  outdoorActionCount: number;
  missingSeedsCount: number;
  coldestNightMinC: number | null;
  coldestNightDate: string | null;
  hasFrostThreat: boolean;
  hasPersonalizedSchedule: boolean;
  frostAdvisory: HomeFrostMicroclimateAdvisory;
  items: SeasonalDigestItem[];
  alertCandidates: ReminderAlertCandidate[];
}

export interface BuildEstonianSeasonalDigestInput {
  regionId: EstonianRegionId;
  dailyForecast: DailyForecastItem[];
  microclimateProfile?: MicroclimateProfile;
  beds: GardenBed[];
  allPlants: Plant[];
  tasks: Task[];
  packets: SeedPacket[];
  shoppingChecks: Record<string, ShoppingItemCheckState>;
  customItems: CustomShoppingItem[];
  todayIso: string;
  year: number;
  language: 'et' | 'en';
  weatherSource?: 'live' | 'cached' | 'fallback';
  timeZone?: string;
  windowDays?: number;
  frostThresholdC?: number;
  sowingLeadDays?: number;
}

const ET_MONTHS_SHORT = [
  'jaan',
  'veebr',
  'märts',
  'apr',
  'mai',
  'juuni',
  'juuli',
  'aug',
  'sept',
  'okt',
  'nov',
  'dets'
];

const EN_MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec'
];

function parseIsoDayUtc(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y || 2026, (m || 1) - 1, d || 1);
}

function diffDaysIso(targetIso: string, todayIso: string): number {
  const ms = parseIsoDayUtc(targetIso) - parseIsoDayUtc(todayIso);
  return Math.round(ms / (24 * 60 * 60 * 1000));
}

function formatShortDate(isoDate: string, language: 'et' | 'en'): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length < 3 || !parts[1] || !parts[2]) return isoDate;
  const monthIdx = Math.max(0, Math.min(11, parts[1] - 1));
  const day = parts[2];
  return language === 'en'
    ? `${EN_MONTHS_SHORT[monthIdx]} ${day}`
    : `${day}. ${ET_MONTHS_SHORT[monthIdx]}`;
}

function formatTempC(val: number): string {
  return `${val > 0 ? '+' : ''}${val.toFixed(1)}°C`;
}

function actionHeading(action: SeedActionType, plantNameEt: string, plantNameEn: string): {
  et: string;
  en: string;
} {
  switch (action) {
    case 'indoor_sow':
      return { et: `Külva toas: ${plantNameEt}`, en: `Start indoors: ${plantNameEn}` };
    case 'transplant_out':
      return { et: `Istuta õue: ${plantNameEt}`, en: `Transplant outdoors: ${plantNameEn}` };
    case 'plant_sets':
      return { et: `Pane maha: ${plantNameEt}`, en: `Plant sets: ${plantNameEn}` };
    default:
      return { et: `Otsekülv peenrasse: ${plantNameEt}`, en: `Direct sow: ${plantNameEn}` };
  }
}

function buildEstonianMonthlyBaselineItems(
  todayIso: string,
  tasks: Task[]
): SeasonalDigestItem[] {
  const month = Number(todayIso.split('-')[1]) || 4;
  const existingKeys = new Set(tasks.map((t) => t.milestoneKey).filter(Boolean));

  const presets: Array<{
    key: string;
    category: SeedActionType;
    icon: string;
    titleEt: string;
    titleEn: string;
    detailEt: string;
    detailEn: string;
  }> =
    month >= 3 && month <= 4
      ? [
          {
            key: 'baseline_indoor_tomato',
            category: 'indoor_sow',
            icon: '🍅',
            titleEt: 'Ettekasvatus: tomat ja paprika',
            titleEn: 'Indoor start: tomatoes & peppers',
            detailEt: 'Eesti kevade põhiline aknalaua külviaken soojalembestele taimedele.',
            detailEn: 'Core Estonian spring indoor window for warm-season starts.'
          },
          {
            key: 'baseline_direct_radish',
            category: 'direct_sow',
            icon: '🌱',
            titleEt: 'Varajane otsekülv: redis, spinat, till',
            titleEn: 'Early direct sow: radish, spinach, dill',
            detailEt: 'Külmakindlad kultuurid võib külvata kohe, kui muld on +4…+5°C.',
            detailEn: 'Cold-hardy greens can go outdoors once soil reaches +4–5°C.'
          }
        ]
      : month >= 5 && month <= 6
        ? [
            {
              key: 'baseline_direct_carrot',
              category: 'direct_sow',
              icon: '🥕',
              titleEt: 'Peenrakülv: porgand, peet ja hernes',
              titleEn: 'Direct sow: carrots, beetroot & peas',
              detailEt: 'Külva niiskesse mulda ja kata vajadusel kattelooriga.',
              detailEn: 'Sow into moist loam and use fleece against late spring chills.'
            },
            {
              key: 'baseline_transplant_warm',
              category: 'transplant_out',
              icon: '🌿',
              titleEt: 'Istutus õue pärast öökülmaohtu',
              titleEn: 'Transplant tender starts after frost',
              detailEt: 'Karasta taimi 5–7 päeva enne kasvuhoonesse või avamaale istutamist.',
              detailEn: 'Harden off seedlings for 5–7 days before moving outdoors.'
            }
          ]
        : month >= 7 && month <= 8
          ? [
              {
                key: 'baseline_succession_greens',
                category: 'direct_sow',
                icon: '🥬',
                titleEt: 'Järelkülv: rukola, spinat ja suvised salatid',
                titleEn: 'Succession sow: arugula, spinach & salads',
                detailEt: 'Täida vabanenud peenrakohad kiirekasvuliste sügissaagi kultuuridega.',
                detailEn: 'Refill harvested bed spaces for an autumn leafy harvest.'
              }
            ]
          : month >= 9 && month <= 11
            ? [
                {
                  key: 'baseline_autumn_garlic',
                  category: 'plant_sets',
                  icon: '🧄',
                  titleEt: 'Taliküüslaugu mahapanek (sept–okt)',
                  titleEn: 'Autumn garlic planting window',
                  detailEt: 'Istuta 3–4 nädalat enne püsivat maapinna külmumist.',
                  detailEn: 'Plant cloves 3–4 weeks before permanent ground freeze.'
                }
              ]
            : [
                {
                  key: 'baseline_winter_seed_audit',
                  category: 'indoor_sow',
                  icon: '📦',
                  titleEt: 'Seemnevaru ülevaatus ja hooaja plaan',
                  titleEn: 'Seed vault audit & spring bed plan',
                  detailEt: 'Kontrolli seemnepakkide idanevust ja planeeri kevadised peenrad ette.',
                  detailEn: 'Check packet expiry dates and map spring crop rotation early.'
                }
              ];

  return presets.map((preset) => {
    const milestoneKey = `digest_${preset.key}_${todayIso.slice(0, 7)}`;
    return {
      id: milestoneKey,
      milestoneKey,
      category: preset.category,
      priority: 'normal',
      icon: preset.icon,
      titleEt: preset.titleEt,
      titleEn: preset.titleEn,
      detailEt: preset.detailEt,
      detailEn: preset.detailEn,
      targetDateIso: todayIso,
      displayDateEt: formatShortDate(todayIso, 'et'),
      displayDateEn: formatShortDate(todayIso, 'en'),
      daysUntil: 0,
      bedNames: [],
      seedVaultStatus: 'not_applicable',
      alreadyScheduled: existingKeys.has(milestoneKey),
      isSeasonalBaseline: true,
      taskDraft: {
        titleEt: preset.titleEt,
        titleEn: preset.titleEn,
        dueDate: todayIso,
        milestoneKey,
        bedId: null,
        bedName: null
      }
    };
  });
}

export function buildEstonianSeasonalDigest(
  input: BuildEstonianSeasonalDigestInput
): EstonianSeasonalDigestSummary {
  const windowDays = input.windowDays ?? 14;
  const frostThresholdC = input.frostThresholdC ?? 2;
  const sowingLeadDays = input.sowingLeadDays ?? 7;
  const timeZone = input.timeZone || DEFAULT_GARDEN_TIMEZONE;

  const frostAdvisory = buildHomeFrostMicroclimateAdvisory({
    regionId: input.regionId,
    dailyForecast: input.dailyForecast,
    microclimateProfile: input.microclimateProfile,
    simulatedProtection: 'none',
    beds: input.beds,
    allPlants: input.allPlants,
    tasks: input.tasks,
    todayIso: input.todayIso,
    language: input.language,
    weatherSource: input.weatherSource,
    year: input.year,
    timeZone
  });

  const report = buildSeedShoppingReport({
    beds: input.beds,
    allPlants: input.allPlants,
    regionId: input.regionId,
    year: input.year,
    scope: 'yard',
    waveFilter: 'all',
    methodFilter: 'all',
    bufferPct: 20
  });

  const reconciled = reconcileSeedShopping({
    report,
    packets: input.packets,
    shoppingChecks: input.shoppingChecks,
    customItems: input.customItems,
    referenceYear: input.year
  });

  const reconciledByPlant = new Map(
    reconciled.items.map((row) => [row.demand.plantId, row])
  );
  const existingTaskKeys = new Set(
    input.tasks.map((t) => t.milestoneKey).filter(Boolean)
  );

  const items: SeasonalDigestItem[] = [];
  const alertCandidates: ReminderAlertCandidate[] = [];

  // 1. Live Night Frost Threat Detection (calibrated min <= user threshold or exposed beds)
  const coldNights = frostAdvisory.nights.filter(
    (night) => night.calibratedMinC <= frostThresholdC
  );
  const coldestThreatNight =
    coldNights.length > 0
      ? [...coldNights].sort((a, b) => a.calibratedMinC - b.calibratedMinC)[0]
      : null;

  const hasFrostThreat = Boolean(
    coldestThreatNight || frostAdvisory.atRiskBeds.length > 0
  );

  if (hasFrostThreat) {
    const targetNight = coldestThreatNight || frostAdvisory.coldestNight;
    const nightDate = targetNight?.date || input.todayIso;
    const nightMinC = targetNight?.calibratedMinC ?? 0;
    const atRiskBedNames = frostAdvisory.atRiskBeds.map((b) => b.bedName);
    const daysUntil = Math.max(0, diffDaysIso(nightDate, input.todayIso));
    const milestoneKey = frostAdvisory.taskDraft.milestoneKey;

    const detailEt =
      atRiskBedNames.length > 0
        ? `Oodatav miinimum ${formatTempC(nightMinC)} · Ohus peenrad: ${atRiskBedNames.join(', ')}. Kata kattelooriga õhtul enne päikeseloojangut.`
        : `Oodatav miinimum ${formatTempC(nightMinC)} (${frostAdvisory.region.nameEt}). Kontrolli õrnu taimi ja kata kattelooriga.`;

    const detailEn =
      atRiskBedNames.length > 0
        ? `Expected minimum ${formatTempC(nightMinC)} · Exposed beds: ${atRiskBedNames.join(', ')}. Cover with frost fleece before sunset.`
        : `Expected minimum ${formatTempC(nightMinC)} (${frostAdvisory.region.nameEn}). Protect tender seedlings with fleece overnight.`;

    items.push({
      id: `digest_frost_${nightDate}`,
      milestoneKey,
      category: 'frost_alert',
      priority: nightMinC <= 0 ? 'urgent' : 'high',
      icon: '❄️',
      titleEt:
        nightMinC <= 0
          ? `Öökülmahoiatus (${formatTempC(nightMinC)})`
          : `Jahe öö / maapinnakülma oht (${formatTempC(nightMinC)})`,
      titleEn:
        nightMinC <= 0
          ? `Night frost warning (${formatTempC(nightMinC)})`
          : `Chilly night / ground frost watch (${formatTempC(nightMinC)})`,
      detailEt,
      detailEn,
      targetDateIso: nightDate,
      displayDateEt: formatShortDate(nightDate, 'et'),
      displayDateEn: formatShortDate(nightDate, 'en'),
      daysUntil,
      bedNames: atRiskBedNames,
      seedVaultStatus: 'not_applicable',
      alreadyScheduled: frostAdvisory.taskDraft.alreadyScheduled,
      taskDraft: {
        titleEt: frostAdvisory.taskDraft.titleEt,
        titleEn: frostAdvisory.taskDraft.titleEn,
        dueDate: frostAdvisory.taskDraft.dueDate,
        milestoneKey,
        bedId: frostAdvisory.taskDraft.bedId,
        bedName: frostAdvisory.taskDraft.bedName
      }
    });

    alertCandidates.push({
      alertKey: `frost:${nightDate}:${frostThresholdC}`,
      kind: 'frost',
      titleEt: `KÜLV öökülmahoiatus · ${formatTempC(nightMinC)}`,
      titleEn: `KÜLV Frost Alert · ${formatTempC(nightMinC)}`,
      bodyEt: detailEt,
      bodyEn: detailEn,
      tag: `kulv-frost-${nightDate}`
    });
  }

  // 2. Personalized 14-Day Sowing & Transplanting Windows from Planned Beds
  const upcomingScheduleEntries = report.schedule
    .map((entry) => ({
      entry,
      daysUntil: diffDaysIso(entry.actionDate.isoDate, input.todayIso)
    }))
    .filter(({ daysUntil }) => daysUntil >= -3 && daysUntil <= windowDays)
    .sort((a, b) => a.daysUntil - b.daysUntil);

  for (const { entry, daysUntil } of upcomingScheduleEntries) {
    const rec = reconciledByPlant.get(entry.plantId);
    const seedVaultStatus: DigestSeedVaultStatus = !rec
      ? 'not_applicable'
      : rec.plannedBuyUnits > 0
        ? 'need_to_buy'
        : 'in_vault';

    const targetIso = entry.actionDate.isoDate;
    const milestoneKey = `digest_${entry.actionType}_${entry.plantId}_${targetIso}`;
    const heading = actionHeading(entry.actionType, entry.plantName, entry.plantNameEn);
    const countLabelEt =
      entry.unitKind === 'plugs'
        ? `${entry.quantity} istikut`
        : entry.unitKind === 'sets'
          ? `${entry.quantity} tk`
          : `${entry.quantity} seemet`;
    const countLabelEn =
      entry.unitKind === 'plugs'
        ? `${entry.quantity} plugs`
        : entry.unitKind === 'sets'
          ? `${entry.quantity} sets`
          : `${entry.quantity} seeds`;

    const bedSuffixEt = entry.bedName ? ` · ${entry.bedName}` : '';
    const bedSuffixEn = entry.bedName ? ` · ${entry.bedName}` : '';

    items.push({
      id: entry.id,
      milestoneKey,
      category: entry.actionType,
      priority: daysUntil <= 3 ? 'high' : 'normal',
      icon: entry.plantIcon,
      titleEt: heading.et,
      titleEn: heading.en,
      detailEt: `${countLabelEt}${bedSuffixEt}`,
      detailEn: `${countLabelEn}${bedSuffixEn}`,
      targetDateIso: targetIso,
      displayDateEt: formatShortDate(targetIso, 'et'),
      displayDateEn: formatShortDate(targetIso, 'en'),
      daysUntil,
      bedNames: entry.bedName ? [entry.bedName] : [],
      plantId: entry.plantId,
      seedVaultStatus,
      vaultPacketsCount: rec?.usableStockPackets,
      alreadyScheduled: existingTaskKeys.has(milestoneKey),
      taskDraft: {
        titleEt: `${heading.et} (${countLabelEt})`,
        titleEn: `${heading.en} (${countLabelEn})`,
        dueDate: targetIso,
        milestoneKey,
        bedId: entry.bedId || null,
        bedName: entry.bedName || null
      }
    });
  }

  const hasPersonalizedSchedule = upcomingScheduleEntries.length > 0;

  // Consolidated browser alert candidate for imminent sowing windows (within sowingLeadDays)
  const imminentSowings = items.filter(
    (item) => item.category !== 'frost_alert' && item.daysUntil <= sowingLeadDays
  );
  if (imminentSowings.length > 0) {
    const namesEt = imminentSowings
      .slice(0, 3)
      .map((i) => i.titleEt.replace(/^[^:]+:\s*/, ''))
      .join(', ');
    const namesEn = imminentSowings
      .slice(0, 3)
      .map((i) => i.titleEn.replace(/^[^:]+:\s*/, ''))
      .join(', ');
    const weekBucket = input.todayIso.slice(0, 10);
    alertCandidates.push({
      alertKey: `sowing:${weekBucket}:${imminentSowings.length}`,
      kind: 'sowing',
      titleEt: `KÜLV külviaken: ${imminentSowings.length} tööd ootel`,
      titleEn: `KÜLV Sowing Window: ${imminentSowings.length} upcoming`,
      bodyEt: `Lähima ${sowingLeadDays} päeva sees: ${namesEt}.`,
      bodyEn: `Coming up in the next ${sowingLeadDays} days: ${namesEn}.`,
      tag: `kulv-sowing-${weekBucket}`
    });
  }

  // If no personalized sowings fall inside the 14-day window, append Estonian monthly guidance
  if (!hasPersonalizedSchedule) {
    items.push(...buildEstonianMonthlyBaselineItems(input.todayIso, input.tasks));
  }

  const frostAlertCount = items.filter((i) => i.category === 'frost_alert').length;
  const indoorSowCount = items.filter((i) => i.category === 'indoor_sow').length;
  const outdoorActionCount = items.filter(
    (i) =>
      i.category === 'direct_sow' ||
      i.category === 'transplant_out' ||
      i.category === 'plant_sets'
  ).length;
  const missingSeedsCount = items.filter(
    (i) => i.seedVaultStatus === 'need_to_buy'
  ).length;

  return {
    regionId: input.regionId,
    regionLabelEt: frostAdvisory.region.nameEt,
    regionLabelEn: frostAdvisory.region.nameEn,
    todayIso: input.todayIso,
    windowDays,
    frostThresholdC,
    frostAlertCount,
    indoorSowCount,
    outdoorActionCount,
    missingSeedsCount,
    coldestNightMinC: frostAdvisory.coldestNight?.calibratedMinC ?? null,
    coldestNightDate: frostAdvisory.coldestNight?.date ?? null,
    hasFrostThreat,
    hasPersonalizedSchedule,
    frostAdvisory,
    items,
    alertCandidates
  };
}

export function filterDigestItems(
  items: SeasonalDigestItem[],
  filter: DigestFilter
): SeasonalDigestItem[] {
  if (filter === 'all') return items;
  if (filter === 'frost') return items.filter((i) => i.category === 'frost_alert');
  if (filter === 'indoor') return items.filter((i) => i.category === 'indoor_sow');
  return items.filter(
    (i) =>
      i.category === 'direct_sow' ||
      i.category === 'transplant_out' ||
      i.category === 'plant_sets'
  );
}

export function formatEstonianDigestSummaryText(
  digest: EstonianSeasonalDigestSummary,
  language: 'et' | 'en'
): string {
  const isEn = language === 'en';
  const lines: string[] = [
    isEn
      ? `KÜLV Seasonal Digest — ${digest.regionLabelEn} (${digest.todayIso})`
      : `KÜLV külvi- ja öökülmakokkuvõte — ${digest.regionLabelEt} (${digest.todayIso})`,
    '────────────────────────────────────────'
  ];

  for (const item of digest.items) {
    const dateLabel = isEn ? item.displayDateEn : item.displayDateEt;
    const title = isEn ? item.titleEn : item.titleEt;
    const detail = isEn ? item.detailEn : item.detailEt;
    const stockNote =
      item.seedVaultStatus === 'need_to_buy'
        ? isEn
          ? ' [Need seeds]'
          : ' [Vaja osta seeme]'
        : item.seedVaultStatus === 'in_vault'
          ? isEn
            ? ' [In Seed Vault]'
            : ' [Seeme varus]'
          : '';
    lines.push(`• [${dateLabel}] ${title} — ${detail}${stockNote}`);
  }

  return lines.join('\n');
}
