/**
 * Browser-side client for KÜLV AI Garden Advisor.
 * Never imports @google/genai or touches API keys — communicates solely with POST /api/garden-advisor.
 */

import type { AppSettings, GardenBed, JournalEntry, Plant, WeatherInfo } from '../types';
import type {
  GardenAdvisorBedContext,
  GardenAdvisorErrorCode,
  GardenAdvisorRequest,
  GardenAdvisorResponse
} from '../types/gardenAdvisor';

export class GardenAdvisorClientError extends Error {
  readonly code: GardenAdvisorErrorCode;
  readonly status: number;

  constructor(message: string, code: GardenAdvisorErrorCode, status: number) {
    super(message);
    this.name = 'GardenAdvisorClientError';
    this.code = code;
    this.status = status;
  }
}

export function buildGardenAdvisorContext(params: {
  beds: GardenBed[];
  plants: Plant[];
  journal: JournalEntry[];
  settings: AppSettings;
  weather: WeatherInfo | null;
  language: 'et' | 'en';
  focusBedId?: string | null;
}): Omit<GardenAdvisorRequest, 'question' | 'language'> {
  const { beds, plants, journal, settings, weather, language, focusBedId } = params;
  const isEn = language === 'en';
  const plantMap = new Map(plants.map((p) => [p.id, p]));

  const prioritizedBeds = focusBedId
    ? [...beds].sort((a, b) => (a.id === focusBedId ? -1 : b.id === focusBedId ? 1 : 0))
    : beds;

  const bedContexts: GardenAdvisorBedContext[] = prioritizedBeds.slice(0, 12).map((bed) => {
    const uniqueCrops = Array.from(
      new Set(
        (bed.plantings || []).map((cell) => {
          const p = plantMap.get(cell.plantId);
          if (p) return isEn && p.nameEn ? p.nameEn : p.name;
          return cell.plantName;
        })
      )
    ).slice(0, 12);

    const environment: GardenAdvisorBedContext['environment'] =
      bed.type === 'greenhouse' || bed.coverType === 'greenhouse'
        ? 'greenhouse'
        : bed.type === 'raisedBed'
          ? 'raised_bed'
          : bed.type === 'pot'
            ? 'container'
            : 'open_bed';

    return {
      name: bed.name.slice(0, 80),
      environment,
      crops: uniqueCrops
    };
  });

  const now = new Date();
  const seasonMonth = now.toLocaleDateString(isEn ? 'en-GB' : 'et-EE', {
    month: 'long',
    year: 'numeric'
  });

  let weatherSummary: string | undefined;
  let frostWarning: string | undefined;
  if (weather) {
    const curTemp = Math.round(weather.temperature);
    const cond = weather.weatherDescription || '';
    const nextMin =
      weather.dailyForecast && weather.dailyForecast.length > 0
        ? Math.min(...weather.dailyForecast.slice(0, 4).map((d) => d.tempMin))
        : typeof weather.lowestUpcomingNightTemp === 'number'
          ? weather.lowestUpcomingNightTemp
          : undefined;
    weatherSummary = isEn
      ? `${curTemp}°C ${cond}${nextMin !== undefined ? `, 4-day night low ${Math.round(nextMin)}°C` : ''}`
      : `${curTemp}°C ${cond}${nextMin !== undefined ? `, järgmise 4 öö miinimum ${Math.round(nextMin)}°C` : ''}`;

    if (nextMin !== undefined && nextMin <= 2) {
      frostWarning = isEn
        ? `Night frost risk (${Math.round(nextMin)}°C expected within 4 days)`
        : `Öökülma oht (järgmise 4 öö jooksul kuni ${Math.round(nextMin)}°C)`;
    }
  }

  const recentHarvests = journal
    .filter((entry) => entry.category === 'harvest' && entry.plantName)
    .slice(0, 6)
    .map((entry) => {
      const qty =
        entry.yieldAmount !== undefined && entry.yieldUnit
          ? ` (${entry.yieldAmount} ${entry.yieldUnit})`
          : '';
      return `${entry.plantName}${qty}`.slice(0, 80);
    });

  return {
    locationName: settings.locationName || undefined,
    seasonMonth,
    weatherSummary,
    frostWarning,
    beds: bedContexts,
    recentHarvests
  };
}

export async function requestGardenAdvice(
  payload: GardenAdvisorRequest,
  signal?: AbortSignal
): Promise<GardenAdvisorResponse> {
  let response: Response;
  try {
    response = await fetch('/api/garden-advisor', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload),
      signal
    });
  } catch (err: unknown) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    throw new GardenAdvisorClientError(
      payload.language === 'en'
        ? 'Cannot reach the garden advisor right now. Check your connection and try again.'
        : 'Aianõustajaga ei saadud ühendust. Kontrolli internetiühendust ja proovi uuesti.',
      'NETWORK_ERROR',
      0
    );
  }

  let body: Record<string, unknown> | null = null;
  try {
    body = (await response.json()) as Record<string, unknown>;
  } catch {
    body = null;
  }

  if (!response.ok) {
    const serverMessage = typeof body?.error === 'string' ? body.error : undefined;
    const serverCode = (typeof body?.code === 'string'
      ? body.code
      : 'UPSTREAM_ERROR') as GardenAdvisorErrorCode;

    throw new GardenAdvisorClientError(
      serverMessage ||
        (payload.language === 'en'
          ? 'Could not get garden advice right now. Please try again.'
          : 'Aianõu küsimine ebaõnnestus. Palun proovi uuesti.'),
      serverCode,
      response.status
    );
  }

  return body as unknown as GardenAdvisorResponse;
}
