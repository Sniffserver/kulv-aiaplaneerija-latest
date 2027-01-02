import { DailyForecastItem, WeatherInfo } from '../types';
import { SolarEngine, TALLINN_DEFAULT_LAT } from './solarEngine';
import { DataProvenance, NORDIC_PROVENANCE } from './nordicProvenance';
import { formatEtDecimal } from '../i18n/estonianGrammar';

export interface MicroclimateSample {
  id: string;
  date: string; // YYYY-MM-DD
  forecastMin: number; // What Open-Meteo predicted for the night (°C)
  measuredMin: number; // What user's backyard thermometer measured (°C)
  offset: number; // measuredMin - forecastMin
  environment: 'open_bed' | 'greenhouse' | 'cold_frame';
}

export interface MicroclimateProfile {
  name: string;
  averageNightOffset: number; // e.g., -2.3°C for a frost pocket, +1.5°C for warm south slope (open_bed only)
  terrainClassification: 'frost_pocket' | 'standard' | 'sheltered' | 'greenhouse';
  description: string;
  samplesCount: number;
  lastCalibratedDate?: string;
  samples?: MicroclimateSample[];
  dataProvenance?: 'uncalibrated_default' | 'user_measured';
  openBedSamplesCount?: number;
  greenhouseSamplesCount?: number;
  greenhouseAverageNightOffset?: number | null;
  coldFrameSamplesCount?: number;
  coldFrameAverageNightOffset?: number | null;
}

export interface ColdFrameFrostEvaluation {
  status: 'no_forecast' | 'frost_danger' | 'chilly_tender' | 'no_alert';
  estimatedMinC: number | null;
  calibrationCount: number;
  basis: 'unavailable' | 'calibrated_cold_frame' | 'outdoor_forecast_fallback';
}

export interface GreenhouseThermalAnalytics {
  glazingType: 'polycarbonate' | 'glass';
  outdoorTempMaxC: number;
  outdoorTempMinC: number;
  estimatedPeakDayC: number;
  estimatedSolarGainC: number;
  estimatedNightMinC: number;
  nightRetentionOffsetC: number;
  isNightCalibrated: boolean;
  greenhouseSamplesCount: number;
  solarNoonAltitudeDeg: number;
  cloudTransmissionFactor: number;
  ventilationStatus: 'critical_overheat' | 'ventilate' | 'optimal' | 'cool';
  nightFrostStatus: 'frost_danger' | 'chilly_tender' | 'safe';
  summaryEt: string;
  summaryEn: string;
  adviceEt: string;
  adviceEn: string;
  provenance: DataProvenance;
}

const STORAGE_KEY = 'kulv_microclimate_profile';

function summarizeEnvironment(
  samples: readonly MicroclimateSample[],
  environment: MicroclimateSample['environment']
): { count: number; average: number | null } {
  const matching = samples.filter((sample) => sample.environment === environment);

  if (matching.length === 0) {
    return { count: 0, average: null };
  }

  const total = matching.reduce((sum, sample) => sum + sample.offset, 0);
  return {
    count: matching.length,
    average: Number((total / matching.length).toFixed(1))
  };
}

export class MicroclimateEngine {
  /**
   * Computes a garden microclimate profile from user thermometer calibration samples.
   * Keeps open-bed, greenhouse, and cold-frame night offsets strictly isolated so covered
   * measurements never inflate outdoor frost forecasts.
   */
  static calculateProfile(samples: MicroclimateSample[]): MicroclimateProfile {
    if (!samples || samples.length === 0) {
      return {
        name: 'Kalibreerimata (Piirkondlik keskmine)',
        averageNightOffset: 0.0,
        terrainClassification: 'standard',
        description:
          'Sisesta oma aia termomeetri öised mõõtmised, et arvutada kohalik öökülma nihe (vaikeväärtus on kalibreerimata 0,0 °C).',
        samplesCount: 0,
        samples: [],
        dataProvenance: 'uncalibrated_default',
        greenhouseSamplesCount: 0,
        greenhouseAverageNightOffset: null,
        coldFrameSamplesCount: 0,
        coldFrameAverageNightOffset: null
      };
    }

    const normalizedSamples = samples.map((s) => ({
      ...s,
      offset: Number((s.measuredMin - s.forecastMin).toFixed(1))
    }));

    const open = summarizeEnvironment(normalizedSamples, 'open_bed');
    const greenhouse = summarizeEnvironment(normalizedSamples, 'greenhouse');
    const coldFrame = summarizeEnvironment(normalizedSamples, 'cold_frame');

    const avgOffset = open.average ?? 0;

    let terrainClassification: MicroclimateProfile['terrainClassification'] = 'standard';
    let name = 'Tavapärane avamaa';
    let description = 'Sinu aia öised mõõdetud temperatuurid vastavad lähedaselt ilmaprognoosile.';

    if (open.count === 0) {
      terrainClassification = 'standard';
      name = 'Avamaa kalibreerimata';
      description =
        'Avamaa kalibreerimata: salvestatud on ainult kattealused mõõtmised, mistõttu avamaa prognoos kasutab 0,0 °C nihet.';
    } else if (avgOffset <= -1.8) {
      terrainClassification = 'frost_pocket';
      name = 'Külmalohk (kõrgendatud öökülmaoht)';
      description = `Mõõdetud ööd on keskmiselt ${formatEtDecimal(Math.abs(avgOffset), 1)} °C külmemad kui piirkonna prognoos. Külmalohus koguneb jahe õhk maapinnale.`;
    } else if (avgOffset >= 3.0) {
      terrainClassification = 'greenhouse';
      name = 'Soojapuhver / kasvuhoone';
      description = `Kaitstud mikrokliima: mõõdetud ööd püsivad keskmiselt +${formatEtDecimal(avgOffset, 1)} °C soojemad kui avamaal.`;
    } else if (avgOffset >= 1.2) {
      terrainClassification = 'sheltered';
      name = 'Tuulevarjuline / lõunanõlv';
      description = `Soodne mikrokliima: mõõdetud ööd on keskmiselt +${formatEtDecimal(avgOffset, 1)} °C soojemad kui prognoosis.`;
    }

    return {
      name,
      averageNightOffset: avgOffset,
      terrainClassification,
      description,
      samplesCount: normalizedSamples.length,
      lastCalibratedDate: normalizedSamples[normalizedSamples.length - 1]?.date,
      samples: normalizedSamples,
      dataProvenance: open.count > 0 ? 'user_measured' : 'uncalibrated_default',
      greenhouseSamplesCount: greenhouse.count,
      greenhouseAverageNightOffset: greenhouse.average,
      coldFrameSamplesCount: coldFrame.count,
      coldFrameAverageNightOffset: coldFrame.average
    };
  }

  /**
   * Pure helper: appends a new user thermometer calibration sample and recalculates the profile.
   */
  static addCalibrationSample(
    currentProfile: MicroclimateProfile,
    input: {
      id: string;
      date: string;
      forecastMin: number;
      measuredMin: number;
      environment: 'open_bed' | 'greenhouse' | 'cold_frame';
    }
  ): MicroclimateProfile {
    const existingSamples = Array.isArray(currentProfile.samples) ? currentProfile.samples : [];
    const newSample: MicroclimateSample = {
      id: input.id,
      date: input.date,
      forecastMin: Number(input.forecastMin.toFixed(1)),
      measuredMin: Number(input.measuredMin.toFixed(1)),
      offset: Number((input.measuredMin - input.forecastMin).toFixed(1)),
      environment: input.environment
    };
    // Keep up to 30 most recent calibration readings
    const nextSamples = [...existingSamples, newSample].slice(-30);
    return this.calculateProfile(nextSamples);
  }

  /**
   * Pure helper: removes a calibration sample by ID and recalculates the profile.
   */
  static removeCalibrationSample(currentProfile: MicroclimateProfile, sampleId: string): MicroclimateProfile {
    const existingSamples = Array.isArray(currentProfile.samples) ? currentProfile.samples : [];
    const nextSamples = existingSamples.filter((s) => s.id !== sampleId);
    return this.calculateProfile(nextSamples);
  }

  /**
   * Adjusts an outdoor weather forecast temperature using the user's learned microclimate offset.
   */
  static adjustNightTemperature(forecastTemp: number, offset: number): number {
    return Number((forecastTemp + offset).toFixed(1));
  }

  /**
   * Estimates passive unheated greenhouse daytime overheating risk & overnight thermal floor.
   * Uses outdoor forecast max/min, Nordic solar noon altitude, weather cloud proxy, and glazing type.
   * If user-logged greenhouse thermometer samples exist, night retention uses the calibrated mean offset.
   * All outputs carry explicit Modelled Estimate provenance so estimates are never mistaken for live sensors.
   */
  static evaluateGreenhouseClimate(params: {
    dailyForecast?: DailyForecastItem[];
    weather?: Pick<WeatherInfo, 'tempMax' | 'tempMin' | 'precipitation' | 'weatherCode'>;
    lat?: number;
    dayOfYear: number;
    microclimateProfile?: MicroclimateProfile;
    glazingType?: 'polycarbonate' | 'glass';
  }): GreenhouseThermalAnalytics {
    const {
      dailyForecast = [],
      weather,
      lat = TALLINN_DEFAULT_LAT,
      dayOfYear,
      microclimateProfile,
      glazingType = 'polycarbonate'
    } = params;

    const todayForecast = dailyForecast[0];
    const outdoorTempMaxC = Number((todayForecast?.tempMax ?? weather?.tempMax ?? 16).toFixed(1));
    const outdoorTempMinC = Number((todayForecast?.tempMin ?? weather?.tempMin ?? 6).toFixed(1));
    const precipitation = todayForecast?.precipitationSum ?? weather?.precipitation ?? 0;
    const weatherCode = todayForecast?.weatherCode ?? weather?.weatherCode ?? 2;

    const solarNoonAltitudeDeg = Number(
      Math.max(0, SolarEngine.calculateSolarNoonAltitude(lat, dayOfYear)).toFixed(1)
    );
    const solarLoadFactor = Math.sin((Math.min(60, Math.max(5, solarNoonAltitudeDeg)) * Math.PI) / 180.0);

    // Deterministic cloud attenuation proxy from WMO weather code & precipitation (NOT a pyranometer measurement)
    let cloudTransmissionFactor = 0.72; // Default partly cloudy Baltic day
    if (weatherCode <= 1 && precipitation < 0.2) {
      cloudTransmissionFactor = 1.0; // Clear / mostly clear
    } else if (weatherCode <= 2 && precipitation < 1.0) {
      cloudTransmissionFactor = 0.75; // Partly cloudy
    } else if (weatherCode === 3 && precipitation < 1.5) {
      cloudTransmissionFactor = 0.45; // Overcast
    } else if (precipitation >= 1.5 || weatherCode >= 51) {
      cloudTransmissionFactor = 0.3; // Rain / dense cloud
    }

    const glazingGainMultiplier = glazingType === 'glass' ? 1.08 : 1.0;
    const estimatedSolarGainC = Number(
      ((4.0 + 11.5 * solarLoadFactor) * cloudTransmissionFactor * glazingGainMultiplier).toFixed(1)
    );
    const estimatedPeakDayC = Number((outdoorTempMaxC + estimatedSolarGainC).toFixed(1));

    // Overnight thermal buffer: prefer user-measured greenhouse calibration samples if available
    const greenhouseSummary = summarizeEnvironment(microclimateProfile?.samples ?? [], 'greenhouse');
    const greenhouseSamplesCount =
      microclimateProfile?.greenhouseSamplesCount ?? greenhouseSummary.count;
    const calibratedGhOffset =
      microclimateProfile?.greenhouseAverageNightOffset !== undefined &&
      microclimateProfile?.greenhouseAverageNightOffset !== null
        ? microclimateProfile.greenhouseAverageNightOffset
        : greenhouseSummary.average;

    const isNightCalibrated = calibratedGhOffset !== null && greenhouseSamplesCount > 0;
    const defaultRetentionC = glazingType === 'polycarbonate' ? 2.5 : 2.0;
    const nightRetentionOffsetC = isNightCalibrated ? calibratedGhOffset : defaultRetentionC;
    const estimatedNightMinC = Number((outdoorTempMinC + nightRetentionOffsetC).toFixed(1));

    let ventilationStatus: GreenhouseThermalAnalytics['ventilationStatus'] = 'optimal';
    if (estimatedPeakDayC >= 30) ventilationStatus = 'critical_overheat';
    else if (estimatedPeakDayC >= 26) ventilationStatus = 'ventilate';
    else if (estimatedPeakDayC < 16) ventilationStatus = 'cool';

    let nightFrostStatus: GreenhouseThermalAnalytics['nightFrostStatus'] = 'safe';
    if (estimatedNightMinC <= 0.5) nightFrostStatus = 'frost_danger';
    else if (estimatedNightMinC <= 4.0) nightFrostStatus = 'chilly_tender';

    let summaryEt = `Päevane hinnang ~${estimatedPeakDayC}°C · Öine põhi ~${estimatedNightMinC}°C`;
    let summaryEn = `Est. day peak ~${estimatedPeakDayC}°C · Est. night floor ~${estimatedNightMinC}°C`;
    let adviceEt = 'Kasvuhoone temperatuur püsib taimedele soodsas vahemikus.';
    let adviceEn = 'Estimated greenhouse temperatures stay within a comfortable crop range.';

    if (ventilationStatus === 'critical_overheat') {
      summaryEt = `Ülekuumenemise oht (~${estimatedPeakDayC}°C) · Ava mõlemad uksed/aknad`;
      summaryEn = `Overheating risk (~${estimatedPeakDayC}°C) · Full ventilation needed`;
      adviceEt =
        'Üle +30°C halveneb tomati õietolmu viljastumine; taga tuuletõmbus ja kasta hommikul, mitte keskpäeval.';
      adviceEn =
        'Above +30°C tomato pollen viability drops sharply; open roof vents and doors early and water in the morning.';
    } else if (ventilationStatus === 'ventilate') {
      summaryEt = `Tuuluta päeval (~${estimatedPeakDayC}°C) · Öösel ~${estimatedNightMinC}°C`;
      summaryEn = `Ventilate midday (~${estimatedPeakDayC}°C) · Night ~${estimatedNightMinC}°C`;
      adviceEt = 'Ava katuseluugid ennelõunal enne päikese maksimumi (Tallinnas ~13:20 suveajal).';
      adviceEn = 'Open vents late morning before Tallinn solar noon (~13:20 EEST in summer).';
    }

    if (nightFrostStatus === 'frost_danger') {
      adviceEt += ' Öine hinnang langeb alla +0,5 °C — sulge kasvuhoone varakult ja kasuta sisemist katteloori või öökülmakaitset.';
      adviceEn += ' Estimated night low drops near freezing — close vents early and add internal fleece or frost protection.';
    } else if (nightFrostStatus === 'chilly_tender') {
      adviceEt += ' Öö jääb jahedaks (+0,5…+4 °C) — sulge luugid 2 tundi enne loojangut, et salvestada päevasoojust.';
      adviceEn += ' Night remains chilly (+0.5–4 °C) — close vents 2 hours before sunset to hold daytime warmth.';
    }

    return {
      glazingType,
      outdoorTempMaxC,
      outdoorTempMinC,
      estimatedPeakDayC,
      estimatedSolarGainC,
      estimatedNightMinC,
      nightRetentionOffsetC,
      isNightCalibrated,
      greenhouseSamplesCount,
      solarNoonAltitudeDeg,
      cloudTransmissionFactor,
      ventilationStatus,
      nightFrostStatus,
      summaryEt,
      summaryEn,
      adviceEt,
      adviceEn,
      provenance: NORDIC_PROVENANCE.greenhouseThermal(isNightCalibrated, greenhouseSamplesCount)
    };
  }

  static saveProfile(profile: MicroclimateProfile): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // ignore storage quota errors
    }
  }

  static loadProfile(): MicroclimateProfile {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as MicroclimateProfile;
        if (parsed && Array.isArray(parsed.samples) && parsed.samples.length > 0) {
          return this.calculateProfile(parsed.samples);
        }
        if (parsed && typeof parsed.averageNightOffset === 'number') {
          return {
            ...parsed,
            samples: [],
            dataProvenance:
              parsed.dataProvenance ??
              (parsed.samplesCount > 0 ? 'user_measured' : 'uncalibrated_default'),
            greenhouseSamplesCount: parsed.greenhouseSamplesCount ?? 0,
            greenhouseAverageNightOffset: parsed.greenhouseAverageNightOffset ?? null,
            coldFrameSamplesCount: parsed.coldFrameSamplesCount ?? 0,
            coldFrameAverageNightOffset: parsed.coldFrameAverageNightOffset ?? null
          };
        }
      }
    } catch {
      // ignore
    }
    return this.calculateProfile([]);
  }
}

export function evaluateColdFrameFrost(
  forecastMinC: number | null | undefined,
  profile?: MicroclimateProfile
): ColdFrameFrostEvaluation {
  const samples = summarizeEnvironment(profile?.samples ?? [], 'cold_frame');
  const count = profile?.coldFrameSamplesCount ?? samples.count;
  const offset = profile?.coldFrameAverageNightOffset ?? samples.average;
  const calibrated =
    count > 0 && typeof offset === 'number' && Number.isFinite(offset);

  if (typeof forecastMinC !== 'number' || !Number.isFinite(forecastMinC)) {
    return {
      status: 'no_forecast' as const,
      estimatedMinC: null,
      calibrationCount: count,
      basis: 'unavailable' as const
    };
  }

  // Mõõtmisteta ei eelda külmlavale kindlat soojavõitu.
  const estimatedMinC = MicroclimateEngine.adjustNightTemperature(
    forecastMinC,
    calibrated ? offset : 0
  );

  const status =
    estimatedMinC <= 0.5
      ? ('frost_danger' as const)
      : estimatedMinC <= 4
        ? ('chilly_tender' as const)
        : ('no_alert' as const);

  return {
    status,
    estimatedMinC,
    calibrationCount: count,
    basis: calibrated
      ? ('calibrated_cold_frame' as const)
      : ('outdoor_forecast_fallback' as const)
  };
}
