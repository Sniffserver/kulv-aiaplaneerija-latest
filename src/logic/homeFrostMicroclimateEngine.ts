import { DailyForecastItem, GardenBed, Plant, Task } from '../types';
import { CropProtectionType, EstonianRegionId } from '../types/rotation';
import {
  CombinedFrostRiskAssessment,
  ESTONIAN_REGIONS,
  EstonianFrostEngine,
  PROTECTION_OFFSETS,
  ProtectionFrostOffset,
  RegionalFrostProfile
} from './estonianFrostEngine';
import { MicroclimateEngine, MicroclimateProfile } from './microclimateEngine';
import { DEFAULT_GARDEN_TIMEZONE } from './dateTime';

export type FrostSeverityLevel = 'none' | 'watch' | 'light' | 'moderate' | 'severe';
export type CropFrostSensitivity = 'tender' | 'half_hardy' | 'cold_hardy';

export interface CalibratedNightEntry {
  date: string;
  dayName: string;
  rawMinC: number;
  calibratedMinC: number;
  groundChillMinC: number;
  simulatedMinC: number;
  riskLevel: FrostSeverityLevel;
  isTonight: boolean;
}

export interface BedFrostExposure {
  bedId: string;
  bedName: string;
  coverType: CropProtectionType;
  effectiveBufferC: number;
  projectedMinC: number | null;
  riskLevel: FrostSeverityLevel;
  isExposed: boolean;
  tenderPlants: string[];
  halfHardyPlants: string[];
  coldHardyPlants: string[];
  recommendedActionEt: string;
  recommendedActionEn: string;
}

export interface FrostCoverTaskDraft {
  milestoneKey: string;
  dueDate: string;
  titleEt: string;
  titleEn: string;
  bedId: string | null;
  bedName: string | null;
  alreadyScheduled: boolean;
}

export interface HomeFrostMicroclimateAdvisory {
  region: RegionalFrostProfile;
  climatology: CombinedFrostRiskAssessment['climatology'];
  forecastAssessment: CombinedFrostRiskAssessment['forecast'];
  simulatedProtection: ProtectionFrostOffset;
  simulatedColdestMinC: number | null;
  simulatedRiskLevel: FrostSeverityLevel;
  nights: CalibratedNightEntry[];
  tonight: CalibratedNightEntry | null;
  coldestNight: CalibratedNightEntry | null;
  bedExposures: BedFrostExposure[];
  atRiskBeds: BedFrostExposure[];
  totalPlantedBeds: number;
  microclimate: {
    offsetC: number;
    isCalibrated: boolean;
    samplesCount: number;
    terrainClass: MicroclimateProfile['terrainClassification'];
    labelEt: string;
    labelEn: string;
  };
  taskDraft: FrostCoverTaskDraft;
}

const TENDER_CROP_IDS = new Set([
  'tomat',
  'kurk',
  'paprika',
  'tsilli',
  'basiilik',
  'suvikorvits',
  'korvits',
  'aeduba',
  'mais',
  'bataat',
  'fuusal',
  'mungalill',
  'tagetes'
]);

const COLD_HARDY_CROP_IDS = new Set([
  'spinat',
  'redis',
  'hernes',
  'porgand',
  'sibul',
  'kuuslauk',
  'kapsas',
  'lehtkapsas',
  'kaalikas',
  'naeris',
  'pastinaak',
  'porrulauk',
  'murulauk',
  'polduba',
  'rucola',
  'mangold',
  'rabarber',
  'spargel',
  'mustsorstar',
  'punanesorstar',
  'karusmari',
  'maasikas',
  'metsmaasikas',
  'ounapuu',
  'ploomipuu',
  'kirsipuu'
]);

export function evaluateFrostSeverity(tempC: number): FrostSeverityLevel {
  if (tempC <= -3.0) return 'severe';
  if (tempC <= -0.5) return 'moderate';
  if (tempC <= 1.0) return 'light';
  if (tempC <= 3.0) return 'watch';
  return 'none';
}

export function classifyCropFrostSensitivity(plantId: string, plant?: Plant): CropFrostSensitivity {
  const normalized = plantId.toLowerCase();
  if (TENDER_CROP_IDS.has(normalized)) return 'tender';
  if (COLD_HARDY_CROP_IDS.has(normalized)) return 'cold_hardy';

  if (plant?.weeksAfterFrostPlantOut !== undefined && plant.weeksAfterFrostPlantOut !== null) {
    if (plant.weeksAfterFrostPlantOut >= 1) return 'tender';
    if (plant.weeksAfterFrostPlantOut <= -2) return 'cold_hardy';
  }
  if (plant?.family && /Solanaceae|Cucurbitaceae/i.test(plant.family)) {
    return 'tender';
  }
  return 'half_hardy';
}

export function mapBedCoverToProtection(bed: Pick<GardenBed, 'type' | 'coverType'>): CropProtectionType {
  if (bed.type === 'greenhouse' || bed.coverType === 'greenhouse') return 'greenhouse';
  if (bed.coverType === 'coldFrame') return 'cold_frame';
  if (bed.coverType === 'fleece') return 'fleece';
  return 'none';
}

function formatMicroclimateLabel(profile: MicroclimateProfile): { labelEt: string; labelEn: string } {
  if (!profile.samplesCount) {
    return {
      labelEt: 'Kalibreerimata (piirkonna norm)',
      labelEn: 'Uncalibrated (regional baseline)'
    };
  }
  switch (profile.terrainClassification) {
    case 'frost_pocket':
      return {
        labelEt: 'Külmalohk (külmemad ööd)',
        labelEn: 'Frost pocket (colder nights)'
      };
    case 'greenhouse':
      return {
        labelEt: 'Kaitstud / kasvuhoone puhver',
        labelEn: 'Protected / greenhouse buffer'
      };
    case 'sheltered':
      return {
        labelEt: 'Tuulevarjuline / soe nõlv',
        labelEn: 'Sheltered / warm slope'
      };
    default:
      return {
        labelEt: 'Tasakaalus avamaa',
        labelEn: 'Standard open yard'
      };
  }
}

export function buildHomeFrostMicroclimateAdvisory(params: {
  regionId: EstonianRegionId;
  dailyForecast?: DailyForecastItem[];
  microclimateProfile?: MicroclimateProfile;
  simulatedProtection?: CropProtectionType;
  beds?: GardenBed[];
  allPlants?: Plant[];
  tasks?: Task[];
  todayIso: string;
  language: 'et' | 'en';
  weatherSource?: 'live' | 'cached' | 'fallback';
  year?: number;
  timeZone?: string;
}): HomeFrostMicroclimateAdvisory {
  const {
    regionId,
    dailyForecast = [],
    microclimateProfile,
    simulatedProtection = 'none',
    beds = [],
    allPlants = [],
    tasks = [],
    todayIso,
    language,
    weatherSource = 'live',
    year = Number(todayIso.slice(0, 4)) || 2026,
    timeZone = DEFAULT_GARDEN_TIMEZONE
  } = params;

  const safeProfile = microclimateProfile ?? MicroclimateEngine.calculateProfile([]);
  const localOffsetC = safeProfile.averageNightOffset ?? 0;
  const protection = PROTECTION_OFFSETS[simulatedProtection] || PROTECTION_OFFSETS.none;

  const combined = EstonianFrostEngine.evaluateCombinedFrostRisk({
    regionId,
    dailyForecast,
    localNightOffsetC: localOffsetC,
    microclimateSamplesCount: safeProfile.samplesCount,
    protectionType: simulatedProtection,
    weatherSource,
    year,
    timeZone
  });

  const nights: CalibratedNightEntry[] = dailyForecast.slice(0, 7).map((day, idx) => {
    const rawMinC = Number(day.tempMin.toFixed(1));
    const calibratedMinC = Number((rawMinC + localOffsetC).toFixed(1));
    // Clear calm nights cool ground-level foliage ~1.5°C below 2m air temp; cloudy nights ~0.5°C
    const clearNightPenalty = (day.weatherCode ?? 2) <= 2 ? 1.5 : 0.5;
    const groundChillMinC = Number((calibratedMinC - clearNightPenalty).toFixed(1));
    const simulatedMinC = Number((calibratedMinC + protection.estimatedNightBufferC).toFixed(1));
    return {
      date: day.date,
      dayName: day.dayName || day.date.slice(5),
      rawMinC,
      calibratedMinC,
      groundChillMinC,
      simulatedMinC,
      riskLevel: evaluateFrostSeverity(simulatedMinC),
      isTonight: idx === 0
    };
  });

  const tonight = nights[0] ?? null;
  const coldestNight =
    nights.length > 0
      ? nights.reduce((min, cur) => (cur.calibratedMinC < min.calibratedMinC ? cur : min), nights[0])
      : null;

  const simulatedColdestMinC = coldestNight ? coldestNight.simulatedMinC : null;
  const simulatedRiskLevel =
    simulatedColdestMinC !== null ? evaluateFrostSeverity(simulatedColdestMinC) : 'none';

  const plantLookup = new Map<string, Plant>();
  for (const plant of allPlants) {
    plantLookup.set(plant.id.toLowerCase(), plant);
  }

  const bedExposures: BedFrostExposure[] = [];
  for (const bed of beds) {
    if (!Array.isArray(bed.plantings) || bed.plantings.length === 0) continue;

    const bedCover = mapBedCoverToProtection(bed);
    const bedBufferC = PROTECTION_OFFSETS[bedCover].estimatedNightBufferC;
    const projectedMinC =
      coldestNight !== null ? Number((coldestNight.calibratedMinC + bedBufferC).toFixed(1)) : null;

    const tenderSet = new Set<string>();
    const halfHardySet = new Set<string>();
    const coldHardySet = new Set<string>();

    for (const cell of bed.plantings) {
      const matched = plantLookup.get(cell.plantId.toLowerCase());
      const displayName =
        language === 'en' && matched?.nameEn ? matched.nameEn : matched?.name || cell.plantName;
      const tier = classifyCropFrostSensitivity(cell.plantId, matched);
      if (tier === 'tender') tenderSet.add(displayName);
      else if (tier === 'cold_hardy') coldHardySet.add(displayName);
      else halfHardySet.add(displayName);
    }

    const tenderPlants = Array.from(tenderSet);
    const halfHardyPlants = Array.from(halfHardySet);
    const coldHardyPlants = Array.from(coldHardySet);

    let isExposed = false;
    let riskLevel: FrostSeverityLevel = 'none';

    if (projectedMinC !== null) {
      if (tenderPlants.length > 0 && projectedMinC <= 3.0) {
        isExposed = true;
        riskLevel = evaluateFrostSeverity(projectedMinC);
      } else if (halfHardyPlants.length > 0 && projectedMinC <= 0.5) {
        isExposed = true;
        riskLevel = evaluateFrostSeverity(projectedMinC);
      } else if (coldHardyPlants.length > 0 && projectedMinC <= -3.5) {
        isExposed = true;
        riskLevel = 'severe';
      }
    }

    const recommendedActionEt =
      bedCover === 'greenhouse'
        ? 'Sulge kasvuhoone uksed ja katuseluugid 2h enne loojangut; tugeva külma korral lisa sisemine katteloor.'
        : bedCover === 'none'
          ? 'Kata peenar õhtul 17–30 g/m² kattelooriga ja kinnita servad tuulekindlalt.'
          : 'Kontrolli katte servade kinnitust ja lisa tugevama öökülma korral teine kiht katteloori.';

    const recommendedActionEn =
      bedCover === 'greenhouse'
        ? 'Close greenhouse doors and roof vents 2h before sunset; drape internal fleece on freezing nights.'
        : bedCover === 'none'
          ? 'Drape 17–30 g/m² horticultural fleece before dusk and weight edges against wind chill.'
          : 'Check cover edge seals and double-layer fleece if temperatures drop below freezing.';

    bedExposures.push({
      bedId: bed.id,
      bedName: bed.name,
      coverType: bedCover,
      effectiveBufferC: bedBufferC,
      projectedMinC,
      riskLevel,
      isExposed,
      tenderPlants,
      halfHardyPlants,
      coldHardyPlants,
      recommendedActionEt,
      recommendedActionEn
    });
  }

  const atRiskBeds = bedExposures.filter((b) => b.isExposed);
  const dueDate = coldestNight?.date || todayIso;
  const milestoneKey = `frost_cover_${dueDate}_${regionId}`;

  const primaryRiskBed = atRiskBeds[0] ?? null;
  const riskBedNames = atRiskBeds
    .slice(0, 2)
    .map((b) => b.bedName)
    .join(', ');
  const tenderSample = atRiskBeds
    .flatMap((b) => b.tenderPlants)
    .slice(0, 3)
    .join(', ');

  const coldestStr =
    coldestNight !== null
      ? `${coldestNight.calibratedMinC > 0 ? '+' : ''}${coldestNight.calibratedMinC.toFixed(1)}°C`
      : null;

  const titleEt =
    atRiskBeds.length > 0
      ? `Öökülma kaitse (${coldestStr ?? 'öökülm'}): kata ${riskBedNames}${tenderSample ? ` (${tenderSample})` : ''}`
      : `Kontrolli katteloori ja öökülma valmidust (${ESTONIAN_REGIONS[regionId]?.nameEt.split('(')[0].trim() || regionId})`;

  const titleEn =
    atRiskBeds.length > 0
      ? `Frost cover (${coldestStr ?? 'frost'}): protect ${riskBedNames}${tenderSample ? ` (${tenderSample})` : ''}`
      : `Check frost fleece & cover readiness (${ESTONIAN_REGIONS[regionId]?.nameEn.split('(')[0].trim() || regionId})`;

  const alreadyScheduled = tasks.some(
    (t) => !t.completed && (t.milestoneKey === milestoneKey || t.title === titleEt || t.title === titleEn)
  );

  const mcLabels = formatMicroclimateLabel(safeProfile);

  return {
    region: combined.region,
    climatology: combined.climatology,
    forecastAssessment: combined.forecast,
    simulatedProtection: protection,
    simulatedColdestMinC,
    simulatedRiskLevel,
    nights,
    tonight,
    coldestNight,
    bedExposures,
    atRiskBeds,
    totalPlantedBeds: bedExposures.length,
    microclimate: {
      offsetC: localOffsetC,
      isCalibrated: safeProfile.samplesCount > 0,
      samplesCount: safeProfile.samplesCount,
      terrainClass: safeProfile.terrainClassification,
      labelEt: mcLabels.labelEt,
      labelEn: mcLabels.labelEn
    },
    taskDraft: {
      milestoneKey,
      dueDate,
      titleEt,
      titleEn,
      bedId: primaryRiskBed?.bedId ?? null,
      bedName: primaryRiskBed?.bedName ?? null,
      alreadyScheduled
    }
  };
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

export interface FrostWatchIcsInput {
  dateIso: string; // YYYY-MM-DD
  minTempC: number;
  regionName: string;
  bedNames: string[];
  language: 'et' | 'en';
}

/**
 * Generates an RFC 5545 .ics evening frost-protection reminder (19:00 local)
 * so Estonian gardeners can add cold-night fleece reminders to phone calendars.
 */
export function buildFrostWatchIcs(input: FrostWatchIcsInput): string {
  const isEn = input.language === 'en';
  const compactDate = input.dateIso.replace(/[^0-9]/g, '').slice(0, 8) || '20260515';
  const tempStr = `${input.minTempC > 0 ? '+' : ''}${input.minTempC.toFixed(1)}°C`;
  const summary = isEn
    ? `KÜLV Frost Watch (${tempStr}) – Cover tender beds`
    : `KÜLV öökülmahoiatus (${tempStr}) – Kata õrnad peenrad`;
  const bedsLine =
    input.bedNames.length > 0
      ? isEn
        ? `At-risk beds: ${input.bedNames.join(', ')}`
        : `Ohustatud peenrad: ${input.bedNames.join(', ')}`
      : isEn
        ? 'Check tender seedlings and greenhouse vents before dusk.'
        : 'Kontrolli õrnu istikuid ja sulge kasvuhoone enne hämarikku.';
  const description = isEn
    ? `${bedsLine}\nDrape 17-30 g/m2 horticultural fleece before sunset and anchor edges against wind chill.`
    : `${bedsLine}\nKata taimed enne päikeseloojangut 17-30 g/m2 kattelooriga ja kinnita servad tuule eest.`;
  const uid = `kulv-frost-${compactDate}@kulv.ee`;
  const dtStamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//KULV//Estonian Frost Watch//ET',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${compactDate}T190000`,
    `DTEND:${compactDate}T193000`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    `LOCATION:${escapeIcsText(input.regionName)}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT30M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(summary)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    ''
  ].join('\r\n');
}

