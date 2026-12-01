import { BedSuccessionSlot, CropProtectionType, EstonianRegionId, FrostAlert } from '../types/rotation';
import { DailyForecastItem, Plant } from '../types';
import { DEFAULT_GARDEN_TIMEZONE, getDaysInYear, isLeapYear } from './dateTime';
import { DataProvenance, NORDIC_PROVENANCE } from './nordicProvenance';

export interface RegionalFrostProfile {
  id: EstonianRegionId;
  name: string;
  nameEt: string;
  nameEn: string;
  hardinessZone: string;
  description: string;
  descriptionEn: string;
  avgLastSpringFrost: string; // MM-DD
  avgFirstAutumnFrost: string; // MM-DD
  springFrostDoy: number; // Day of year (1-365)
  autumnFrostDoy: number; // Day of year (1-365)
}

export const ESTONIAN_REGIONS: Record<EstonianRegionId, RegionalFrostProfile> = {
  north_coast: {
    id: 'north_coast',
    name: 'Põhja-Eesti / Rannik (Tallinn, Harjumaa, Virumaa)',
    nameEt: 'Põhja-Eesti / Rannik (Tallinn, Harjumaa, Virumaa)',
    nameEn: 'Northern Coast (Tallinn, Harjumaa, Virumaa)',
    hardinessZone: '5b',
    description: 'Meri pehmendab sügist ja hoiab öökülmad hilisemad, kuid kevad on jaheda meretuule tõttu aeglasem.',
    descriptionEn: 'Baltic sea warmth delays autumn frost, while cool sea breezes slow spring warm-up.',
    avgLastSpringFrost: '05-15',
    avgFirstAutumnFrost: '10-05',
    springFrostDoy: 135,
    autumnFrostDoy: 278
  },
  central: {
    id: 'central',
    name: 'Kesk-Eesti (Järva, Rapla, Viljandi, Jõgeva)',
    nameEt: 'Kesk-Eesti (Järva, Rapla, Viljandi, Jõgeva)',
    nameEn: 'Central Estonia (Järva, Rapla, Viljandi, Jõgeva)',
    hardinessZone: '5a',
    description: 'Mandriline kliima: jahedad kevadööd ja varasemad sügisöökülmad (sh Jõgeva külmapoolus).',
    descriptionEn: 'Continental inland nights with later spring frosts and earlier autumn freezes.',
    avgLastSpringFrost: '05-24',
    avgFirstAutumnFrost: '09-18',
    springFrostDoy: 144,
    autumnFrostDoy: 261
  },
  southeast: {
    id: 'southeast',
    name: 'Lõuna- ja Kagu-Eesti (Tartu, Võru, Põlva, Valga)',
    nameEt: 'Lõuna- ja Kagu-Eesti (Tartu, Võru, Põlva, Valga)',
    nameEn: 'South & Southeast Estonia (Tartu, Võru, Põlva)',
    hardinessZone: '5a',
    description: 'Soojem kevadine päevane päike, kuid selgetel öödel püsib öökülmaoht mai lõpuni.',
    descriptionEn: 'Warmer spring daytime heat, yet clear nights keep ground frost risk until late May.',
    avgLastSpringFrost: '05-20',
    avgFirstAutumnFrost: '09-22',
    springFrostDoy: 140,
    autumnFrostDoy: 265
  },
  islands: {
    id: 'islands',
    name: 'Lääne-Eesti ja Saared (Saaremaa, Hiiumaa, Pärnu)',
    nameEt: 'Lääne-Eesti ja Saared (Saaremaa, Hiiumaa, Pärnu)',
    nameEn: 'Western Estonia & Islands (Saaremaa, Hiiumaa, Pärnu)',
    hardinessZone: '6a',
    description: 'Eesti pikim öökülmavaba hooaeg; soe meri kaitseb aeda sageli oktoobri lõpuni.',
    descriptionEn: 'Estonia’s longest frost-free window; maritime warmth often shields gardens into late October.',
    avgLastSpringFrost: '05-05',
    avgFirstAutumnFrost: '10-20',
    springFrostDoy: 125,
    autumnFrostDoy: 293
  }
};

export interface ProtectionFrostOffset {
  type: CropProtectionType;
  labelEt: string;
  labelEn: string;
  springDays: number;
  autumnDays: number;
  springEarlierDays: number;
  autumnLaterDays: number;
  estimatedNightBufferC: number;
  description: string;
  descriptionEn: string;
}

export const PROTECTION_OFFSETS: Record<CropProtectionType, ProtectionFrostOffset> = {
  none: {
    type: 'none',
    labelEt: 'Avamaa (katmata)',
    labelEn: 'Open ground (uncovered)',
    springDays: 0,
    autumnDays: 0,
    springEarlierDays: 0,
    autumnLaterDays: 0,
    estimatedNightBufferC: 0,
    description: 'Kaitseta avamaa peenar. Otsene kokkupuude öökülmaga.',
    descriptionEn: 'Exposed outdoor bed with no passive thermal buffer.'
  },
  fleece: {
    type: 'fleece',
    labelEt: 'Katteloor (17–30 g/m²)',
    labelEn: 'Horticultural fleece (17–30 g/m²)',
    springDays: 10,
    autumnDays: 10,
    springEarlierDays: 10,
    autumnLaterDays: 10,
    estimatedNightBufferC: 2.0,
    description: 'Hinnanguliselt +1.5…+2.5°C öine puhver ja u 10 päeva pikem hooaeg.',
    descriptionEn: 'Estimated +1.5 to +2.5°C radiative frost buffer (~10 days season extension).'
  },
  cold_frame: {
    type: 'cold_frame',
    labelEt: 'Kiletunnel / Lavalava',
    labelEn: 'Cold frame / Hoop tunnel',
    springDays: 18,
    autumnDays: 18,
    springEarlierDays: 18,
    autumnLaterDays: 18,
    estimatedNightBufferC: 3.0,
    description: 'Hinnanguliselt +2.5…+3.5°C öine kaitse ja kiirem mullasoojenemine.',
    descriptionEn: 'Estimated +2.5 to +3.5°C passive night buffer and faster soil warm-up.'
  },
  greenhouse: {
    type: 'greenhouse',
    labelEt: 'Kasvuhoone (polükarbonaat / klaas)',
    labelEn: 'Unheated greenhouse (polycarbonate / glass)',
    springDays: 28,
    autumnDays: 24,
    springEarlierDays: 28,
    autumnLaterDays: 24,
    estimatedNightBufferC: 2.5,
    description: 'Kütmata kasvuhoone: päeval tugev päikeseküte, öösel hinnanguliselt +2…+3.5°C puhver.',
    descriptionEn: 'Unheated greenhouse: strong daytime solar gain and ~+2 to +3.5°C passive night retention.'
  }
};

export interface CombinedFrostRiskAssessment {
  region: RegionalFrostProfile;
  protection: ProtectionFrostOffset;
  climatology: {
    springFrostDate: string;
    autumnFrostDate: string;
    springFrostMMDD: string;
    autumnFrostMMDD: string;
    springFrostDoy: number;
    autumnFrostDoy: number;
    frostFreeDays: number;
    provenance: DataProvenance;
  };
  forecast: {
    hasForecast: boolean;
    lowestOutdoorMinC: number | null;
    lowestCalibratedMinC: number | null;
    lowestProtectedMinC: number | null;
    coldestDate: string | null;
    coldestDayName: string | null;
    frostNightsCount: number;
    riskLevel: 'none' | 'watch' | 'light' | 'moderate' | 'severe';
    localOffsetC: number;
    isOffsetMeasured: boolean;
    samplesCount: number;
    summaryEt: string;
    summaryEn: string;
    adviceEt: string;
    adviceEn: string;
    forecastProvenance: DataProvenance;
    microclimateProvenance: DataProvenance;
  };
  timeZone: string;
}

/**
 * Helper to convert MM-DD into day-of-year (1..365 or 1..366 for leap years).
 * Defaults to a non-leap year (2026) when `year` is omitted for backward compatibility.
 */
export function getDayOfYear(mmdd: string, year = 2026): number {
  const cleaned = mmdd.length === 10 && mmdd.includes('-') ? mmdd.slice(5) : mmdd;
  const parts = cleaned.split('-').map(Number);
  if (parts.length !== 2 || isNaN(parts[0]) || isNaN(parts[1])) return 140;
  const [month, day] = parts;
  const daysInMonths = [0, 31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  let doy = 0;
  for (let m = 1; m < Math.max(1, Math.min(12, month)); m++) {
    doy += daysInMonths[m];
  }
  return Math.max(1, Math.min(getDaysInYear(year), doy + day));
}

/**
 * Helper to convert day-of-year (1..365/366) back into MM-DD.
 */
export function dayOfYearToMMDD(doy: number, year = 2026): string {
  const maxDoy = getDaysInYear(year);
  let remaining = Math.max(1, Math.min(maxDoy, Math.round(doy)));
  const daysInMonths = [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  let month = 1;
  for (let i = 0; i < 12; i++) {
    if (remaining <= daysInMonths[i]) {
      month = i + 1;
      break;
    }
    remaining -= daysInMonths[i];
  }
  return `${String(month).padStart(2, '0')}-${String(remaining).padStart(2, '0')}`;
}

export class EstonianFrostEngine {
  /**
   * Calculates climatological effective spring & autumn frost dates given a region and crop protection.
   * Explicitly represents historical regional averages + estimated cover shifts, never live measurements.
   */
  static getAdjustedFrostDates(
    regionId: EstonianRegionId,
    protection: CropProtectionType = 'none',
    year = 2026
  ): {
    springFrostDoy: number;
    autumnFrostDoy: number;
    springFrostDate: string;
    autumnFrostDate: string;
    springFrostMMDD: string;
    autumnFrostMMDD: string;
    frostFreeDays: number;
    provenance: DataProvenance;
  } {
    const region = ESTONIAN_REGIONS[regionId] || ESTONIAN_REGIONS.central;
    const offset = PROTECTION_OFFSETS[protection] || PROTECTION_OFFSETS.none;

    const baseSpringDoy = getDayOfYear(region.avgLastSpringFrost, year);
    const baseAutumnDoy = getDayOfYear(region.avgFirstAutumnFrost, year);

    const springFrostDoy = Math.max(60, baseSpringDoy - offset.springEarlierDays);
    const autumnFrostDoy = Math.min(getDaysInYear(year) - 10, baseAutumnDoy + offset.autumnLaterDays);
    const springFrostDate = dayOfYearToMMDD(springFrostDoy, year);
    const autumnFrostDate = dayOfYearToMMDD(autumnFrostDoy, year);

    return {
      springFrostDoy,
      autumnFrostDoy,
      springFrostDate,
      autumnFrostDate,
      springFrostMMDD: springFrostDate,
      autumnFrostMMDD: autumnFrostDate,
      frostFreeDays: autumnFrostDoy - springFrostDoy,
      provenance: NORDIC_PROVENANCE.climatologicalFrost(region.nameEt, region.nameEn)
    };
  }

  /**
   * Layered frost prediction combining:
   * 1. Historical Estonian Weather Service regional climatology (explicitly labeled climatological normal),
   * 2. 7-day forecast night minimums adjusted by local microclimate offset (explicitly labeled forecast + measured/uncalibrated offset),
   * 3. Selected cover protection buffer (explicitly labeled modelled estimate).
   */
  static evaluateCombinedFrostRisk(params: {
    regionId: EstonianRegionId;
    dailyForecast?: DailyForecastItem[];
    localNightOffsetC?: number;
    microclimateSamplesCount?: number;
    protectionType?: CropProtectionType;
    weatherSource?: 'live' | 'cached' | 'fallback';
    year?: number;
    timeZone?: string;
  }): CombinedFrostRiskAssessment {
    const {
      regionId,
      dailyForecast = [],
      localNightOffsetC = 0,
      microclimateSamplesCount = 0,
      protectionType = 'none',
      weatherSource = 'live',
      year = 2026,
      timeZone = DEFAULT_GARDEN_TIMEZONE
    } = params;

    const region = ESTONIAN_REGIONS[regionId] || ESTONIAN_REGIONS.central;
    const protection = PROTECTION_OFFSETS[protectionType] || PROTECTION_OFFSETS.none;
    const climatology = this.getAdjustedFrostDates(regionId, protectionType, year);
    const forecastProvenance = NORDIC_PROVENANCE.forecastWeather(weatherSource);
    const microclimateProvenance = NORDIC_PROVENANCE.microclimateCalibration(
      microclimateSamplesCount,
      localNightOffsetC
    );
    const isOffsetMeasured = microclimateSamplesCount > 0;

    if (!dailyForecast || dailyForecast.length === 0) {
      return {
        region,
        protection,
        climatology,
        forecast: {
          hasForecast: false,
          lowestOutdoorMinC: null,
          lowestCalibratedMinC: null,
          lowestProtectedMinC: null,
          coldestDate: null,
          coldestDayName: null,
          frostNightsCount: 0,
          riskLevel: 'none',
          localOffsetC: localNightOffsetC,
          isOffsetMeasured,
          samplesCount: microclimateSamplesCount,
          summaryEt: '7 päeva ööprognoos puudub — kasuta kliimanormi orientiirina.',
          summaryEn: '7-day night forecast unavailable — use the regional climatological normal as a baseline.',
          adviceEt: 'Värskenda ilmaprognoosi enne õrnade taimede väljaistutamist.',
          adviceEn: 'Refresh the weather forecast before transplanting tender crops.',
          forecastProvenance,
          microclimateProvenance
        },
        timeZone
      };
    }

    let coldestDay = dailyForecast[0];
    let frostNightsCount = 0;

    for (const day of dailyForecast) {
      const calibratedMin = Number((day.tempMin + localNightOffsetC).toFixed(1));
      if (calibratedMin <= 1.0) frostNightsCount++;
      if (day.tempMin < coldestDay.tempMin) {
        coldestDay = day;
      }
    }

    const lowestOutdoorMinC = Number(coldestDay.tempMin.toFixed(1));
    const lowestCalibratedMinC = Number((lowestOutdoorMinC + localNightOffsetC).toFixed(1));
    const lowestProtectedMinC = Number((lowestCalibratedMinC + protection.estimatedNightBufferC).toFixed(1));

    let riskLevel: CombinedFrostRiskAssessment['forecast']['riskLevel'] = 'none';
    if (lowestCalibratedMinC <= -3.0) riskLevel = 'severe';
    else if (lowestCalibratedMinC <= -0.5) riskLevel = 'moderate';
    else if (lowestCalibratedMinC <= 1.0) riskLevel = 'light';
    else if (lowestCalibratedMinC <= 3.0) riskLevel = 'watch';

    const tempStr = `${lowestCalibratedMinC > 0 ? '+' : ''}${lowestCalibratedMinC.toFixed(1)}°C`;
    const dayLabel = coldestDay.dayName || coldestDay.date;

    let summaryEt = `7p külmim prognoositud öö: ${tempStr} (${dayLabel}) — öökülmaoht madal.`;
    let summaryEn = `Coldest 7d forecast night: ${tempStr} (${dayLabel}) — low frost risk.`;
    let adviceEt = 'Ööd püsivad soojad; sobiv aken karastamiseks ja avamaale istutamiseks.';
    let adviceEn = 'Nights remain mild; favorable window for hardening off and outdoor planting.';

    if (riskLevel === 'severe') {
      summaryEt = `Tugev öökülmarisk (${tempStr}, ${dayLabel}) — ${frostNightsCount} kriitilist ööd.`;
      summaryEn = `Severe frost risk (${tempStr}, ${dayLabel}) — ${frostNightsCount} critical night(s).`;
      adviceEt = 'Tõsta potitaimed siseruumi; katteloor üksi ei pruugi õrnu taimi kaitsta, kasvuhoone vajab lisasoojust.';
      adviceEn = 'Move potted crops indoors; fleece alone may be insufficient and unheated greenhouses need backup heat.';
    } else if (riskLevel === 'moderate') {
      summaryEt = `Mõõdukas öökülmaoht (${tempStr}, ${dayLabel}) — ${frostNightsCount} öökülmaööd.`;
      summaryEn = `Moderate frost risk (${tempStr}, ${dayLabel}) — ${frostNightsCount} freezing night(s).`;
      adviceEt = 'Kata õrnad kultuurid kahekordse kattelooriga (hinnanguliselt +2°C) ja sulge kasvuhoone enne päikeseloojangut.';
      adviceEn = 'Cover tender crops with double fleece (~+2°C estimate) and close greenhouse vents before sunset.';
    } else if (riskLevel === 'light') {
      summaryEt = `Kerge maapinna öökülma oht (${tempStr}, ${dayLabel}).`;
      summaryEn = `Light ground frost risk (${tempStr}, ${dayLabel}).`;
      adviceEt = 'Selge ja tuulevaikse ööga langeb maapinnatemperatuur 1–2°C madalamale kui õhutemperatuur 2m kõrgusel.';
      adviceEn = 'On clear calm nights, ground-level temperatures can drop 1–2°C colder than 2m forecast air temperature.';
    } else if (riskLevel === 'watch') {
      summaryEt = `Jahe öö (${tempStr}, ${dayLabel}) — jälgi soojalembeseid kultuure.`;
      summaryEn = `Chilly night (${tempStr}, ${dayLabel}) — monitor heat-loving crops.`;
      adviceEt = 'Kurk, kõrvits ja basiilik aeglustavad kasvu alla +4°C; hoia katteloor käepärast.';
      adviceEn = 'Cucumber, squash, and basil stall below +4°C; keep fleece ready for clear calm nights.';
    }

    return {
      region,
      protection,
      climatology,
      forecast: {
        hasForecast: true,
        lowestOutdoorMinC,
        lowestCalibratedMinC,
        lowestProtectedMinC,
        coldestDate: coldestDay.date,
        coldestDayName: coldestDay.dayName,
        frostNightsCount,
        riskLevel,
        localOffsetC: localNightOffsetC,
        isOffsetMeasured,
        samplesCount: microclimateSamplesCount,
        summaryEt,
        summaryEn,
        adviceEt,
        adviceEn,
        forecastProvenance,
        microclimateProvenance
      },
      timeZone
    };
  }

  /**
   * Evaluates whether a succession crop slot collides with spring or autumn climatological frost bounds.
   */
  static evaluateSlotFrostRisk(
    slot: BedSuccessionSlot,
    regionId: EstonianRegionId,
    plant?: Plant
  ): FrostAlert | null {
    const protection = slot.protectionType || 'none';
    const year = slot.year || 2026;
    const frostDates = this.getAdjustedFrostDates(regionId, protection, year);
    const region = ESTONIAN_REGIONS[regionId] || ESTONIAN_REGIONS.central;

    const sowDoy = getDayOfYear(slot.sowDate, year);
    const harvestDoy = getDayOfYear(slot.harvestDate, year);

    const coldHardyIds = ['spinat', 'redis', 'hernes', 'porgand', 'sibul', 'kuuslauk', 'kapsas', 'lehtkapsas', 'salat'];
    const isColdHardy =
      coldHardyIds.includes(slot.plantId.toLowerCase()) ||
      (plant?.weeksAfterFrostPlantOut !== undefined &&
        plant.weeksAfterFrostPlantOut !== null &&
        plant.weeksAfterFrostPlantOut < 0);

    const springBuffer = isColdHardy ? 21 : 0;
    const effectiveSafeSpringDoy = frostDates.springFrostDoy - springBuffer;

    if (sowDoy < effectiveSafeSpringDoy) {
      const daysTooEarly = effectiveSafeSpringDoy - sowDoy;
      const safeMMDD = dayOfYearToMMDD(effectiveSafeSpringDoy, year);
      return {
        id: `frost_spring_${slot.id}`,
        slotId: slot.id,
        bedId: slot.bedId,
        plantName: slot.plantName,
        severity: daysTooEarly > 14 ? 'danger' : 'warning',
        titleEt: `Kevadine öökülmaoht (kliimanorm): ${slot.plantName} (${slot.sowDate})`,
        titleEn: `Spring frost risk (climatological normal): ${slot.plantName} (${slot.sowDate})`,
        messageEt: `${region.nameEt} kliimanormi viimane öökülm on ${frostDates.springFrostDate} (${PROTECTION_OFFSETS[protection].labelEt} hinnang). Külv on ${daysTooEarly} päeva enne keskmist ohutut akent.`,
        messageEn: `${region.nameEn} climatological last frost averages ${frostDates.springFrostDate} (${PROTECTION_OFFSETS[protection].labelEn} estimate). Sowing is ${daysTooEarly} days before the typical safe window.`,
        recommendedActionEt:
          protection === 'none'
            ? `Lükka külv/istutus kuupäevale ${safeMMDD} või kasuta katteloori (+10p hinnang).`
            : `Kasuta lisakaitset või nihuta istutus ${daysTooEarly} päeva hilisemaks.`,
        recommendedActionEn:
          protection === 'none'
            ? `Delay planting to ${safeMMDD} or add horticultural fleece (~10d estimate).`
            : `Add extra thermal cover or delay planting by ${daysTooEarly} days.`,
        daysAtRisk: daysTooEarly,
        frostPhase: 'spring_frost'
      };
    }

    const autumnBuffer = isColdHardy ? 14 : 0;
    const effectiveSafeAutumnDoy = frostDates.autumnFrostDoy + autumnBuffer;

    if (harvestDoy > effectiveSafeAutumnDoy) {
      const daysOverdue = harvestDoy - effectiveSafeAutumnDoy;
      return {
        id: `frost_autumn_${slot.id}`,
        slotId: slot.id,
        bedId: slot.bedId,
        plantName: slot.plantName,
        severity: daysOverdue > 14 ? 'danger' : 'warning',
        titleEt: `Sügisene öökülmaoht (kliimanorm): ${slot.plantName} (saak ${slot.harvestDate})`,
        titleEn: `Autumn frost risk (climatological normal): ${slot.plantName} (harvest ${slot.harvestDate})`,
        messageEt: `${region.nameEt} esimene sügisene öökülm saabub kliimanormi järgi ${frostDates.autumnFrostDate}. Kultuur ulatub ${daysOverdue} päeva üle keskmise külmapiiri.`,
        messageEn: `${region.nameEn} first autumn frost averages ${frostDates.autumnFrostDate}. Harvest extends ${daysOverdue} days past the typical freeze window.`,
        recommendedActionEt:
          protection === 'none'
            ? 'Kasuta sügisel katteloori või vali kiirema kasvuga sort (vähem kasvupäevi).'
            : 'Jälgi 7p ilmaprognoosi ja korista saak enne esimest tugevamat öökülma.',
        recommendedActionEn:
          protection === 'none'
            ? 'Use autumn fleece cover or select a faster-maturing variety.'
            : 'Monitor the 7-day forecast and harvest ahead of the first hard freeze.',
        daysAtRisk: daysOverdue,
        frostPhase: 'autumn_frost'
      };
    }

    return null;
  }
}
