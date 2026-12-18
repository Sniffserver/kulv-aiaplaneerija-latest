import type { WeatherInfo } from '../types';
import type { MicroclimateProfile } from './microclimateEngine';

export type WeatherProvenanceKind = 'user_calibrated' | 'external_forecast' | 'model_estimate';
export type ForecastAvailabilityState = 'missing' | 'stale' | 'fresh';

export interface WeatherProvenanceSummary {
  availability: ForecastAvailabilityState;
  provenanceKind: WeatherProvenanceKind;
  provenanceLabelEt: string;
  provenanceLabelEn: string;
  timestampLabelEt: string;
  timestampLabelEn: string;
  noAlertLabelEt: string;
  noAlertLabelEn: string;
  isDataReliable: boolean;
}

const STALE_FORECAST_THRESHOLD_MS = 12 * 60 * 60 * 1000; // 12 hours

function formatTimestamp(isoOrText: string | undefined, language: 'et' | 'en'): string {
  if (!isoOrText || !isoOrText.trim()) {
    return language === 'en' ? 'Time unknown' : 'Aeg teadmata';
  }
  const parsedMs = Date.parse(isoOrText);
  if (Number.isFinite(parsedMs)) {
    const dt = new Date(parsedMs);
    const day = String(dt.getDate()).padStart(2, '0');
    const month = String(dt.getMonth() + 1).padStart(2, '0');
    const hours = String(dt.getHours()).padStart(2, '0');
    const mins = String(dt.getMinutes()).padStart(2, '0');
    return `${day}.${month} ${hours}:${mins}`;
  }
  return isoOrText.trim();
}

/**
 * Evaluates weather & frost data honesty:
 * - Clearly distinguishes missing/stale forecasts ("Andmed puuduvad" / "Aegunud prognoos")
 *   from valid forecasts where no alert threshold was crossed ("Hoiatusläve ei ületatud").
 * - Clearly labels whether temperatures are an outdoor forecast, model estimate, or
 *   calibrated with the user's own yard measurements.
 */
export function resolveWeatherProvenance(input: {
  weather?: WeatherInfo;
  microclimateProfile?: Pick<
    MicroclimateProfile,
    'samplesCount' | 'dataProvenance' | 'openBedSamplesCount'
  >;
  now?: Date;
}): WeatherProvenanceSummary {
  const { weather, microclimateProfile, now = new Date() } = input;
  const forecastCount = weather?.dailyForecast?.length ?? 0;

  let availability: ForecastAvailabilityState = 'fresh';
  if (!weather || forecastCount === 0) {
    availability = 'missing';
  } else if (weather.fetchedAtIso) {
    const fetchedMs = Date.parse(weather.fetchedAtIso);
    if (Number.isFinite(fetchedMs) && now.getTime() - fetchedMs > STALE_FORECAST_THRESHOLD_MS) {
      availability = 'stale';
    }
  }

  const hasUserYardCalibration =
    microclimateProfile?.dataProvenance === 'user_measured' ||
    (microclimateProfile?.openBedSamplesCount ?? 0) > 0 ||
    (microclimateProfile?.samplesCount ?? 0) > 0;

  const isFallbackModel = !weather || weather.source === 'fallback' || forecastCount === 0;

  let provenanceKind: WeatherProvenanceKind;
  if (isFallbackModel) {
    provenanceKind = 'model_estimate';
  } else if (hasUserYardCalibration) {
    provenanceKind = 'user_calibrated';
  } else {
    provenanceKind = 'external_forecast';
  }

  const provenanceLabelEt =
    provenanceKind === 'user_calibrated'
      ? 'Sinu aia mõõtmistega korrigeeritud prognoos'
      : provenanceKind === 'external_forecast'
        ? 'Välisprognoos'
        : 'Mudelhinnang';

  const provenanceLabelEn =
    provenanceKind === 'user_calibrated'
      ? 'Forecast calibrated with your yard readings'
      : provenanceKind === 'external_forecast'
        ? 'External forecast'
        : 'Model estimate';

  const rawTime = weather?.fetchedAtIso || weather?.lastUpdated;
  const formattedEt = formatTimestamp(rawTime, 'et');
  const formattedEn = formatTimestamp(rawTime, 'en');

  const timestampLabelEt =
    availability === 'missing'
      ? 'Andmed puuduvad'
      : availability === 'stale'
        ? `Aegunud prognoos (${formattedEt})`
        : `Uuendatud: ${formattedEt}`;

  const timestampLabelEn =
    availability === 'missing'
      ? 'Data unavailable'
      : availability === 'stale'
        ? `Stale forecast (${formattedEn})`
        : `Updated: ${formattedEn}`;

  const noAlertLabelEt =
    availability === 'missing'
      ? 'Andmed puuduvad'
      : availability === 'stale'
        ? 'Andmed puuduvad (prognoos on aegunud)'
        : 'Hoiatusläve ei ületatud';

  const noAlertLabelEn =
    availability === 'missing'
      ? 'Data unavailable'
      : availability === 'stale'
        ? 'Data unavailable (forecast is stale)'
        : 'No alert threshold exceeded';

  return {
    availability,
    provenanceKind,
    provenanceLabelEt,
    provenanceLabelEn,
    timestampLabelEt,
    timestampLabelEn,
    noAlertLabelEt,
    noAlertLabelEn,
    isDataReliable: availability === 'fresh'
  };
}
