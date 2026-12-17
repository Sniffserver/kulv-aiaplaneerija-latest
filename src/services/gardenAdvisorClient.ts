/**
 * Browser-side client for KÜLV AI Garden Advisor.
 * Never imports @google/genai or touches API keys — communicates solely with /api/garden-advisor*.
 */

import type { AppSettings, GardenBed, JournalEntry, Plant, WeatherInfo } from '../types';
import type {
  GardenAdvisorBedContext,
  GardenAdvisorErrorCode,
  GardenAdvisorQuotaSnapshot,
  GardenAdvisorRequest,
  GardenAdvisorResponse
} from '../types/gardenAdvisor';
import { getAuthHeaders } from './authTokenHelper';
import { loadStoredVerifiedPlan } from './billingClient';

export class GardenAdvisorClientError extends Error {
  readonly code: GardenAdvisorErrorCode;
  readonly status: number;
  readonly quota?: GardenAdvisorQuotaSnapshot;

  constructor(
    message: string,
    code: GardenAdvisorErrorCode,
    status: number,
    quota?: GardenAdvisorQuotaSnapshot
  ) {
    super(message);
    this.name = 'GardenAdvisorClientError';
    this.code = code;
    this.status = status;
    this.quota = quota;
  }
}

function buildAdvisorAuthHeaders(): Record<string, string> {
  const headers: Record<string, string> = {};
  const verified = loadStoredVerifiedPlan();
  if (verified?.merchantReference) {
    headers['X-Kulv-Order-Ref'] = verified.merchantReference;
  }
  if (verified?.entitlementToken) {
    headers['X-Kulv-Entitlement-Token'] = verified.entitlementToken;
  }
  return headers;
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

export async function fetchGardenAdvisorQuota(
  signal?: AbortSignal
): Promise<GardenAdvisorQuotaSnapshot | null> {
  try {
    const authHeaders = await getAuthHeaders();
    const response = await fetch('/api/garden-advisor/quota', {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        ...authHeaders,
        ...buildAdvisorAuthHeaders()
      },
      signal
    });
    if (!response.ok) return null;
    const data = (await response.json()) as Partial<GardenAdvisorQuotaSnapshot>;
    if (
      typeof data.used === 'number' &&
      typeof data.limit === 'number' &&
      typeof data.remaining === 'number'
    ) {
      return {
        plan: data.plan === 'pro' ? 'pro' : data.plan === 'trial' ? 'trial' : 'free',
        used: data.used,
        limit: data.limit,
        remaining: data.remaining,
        monthKey: typeof data.monthKey === 'string' ? data.monthKey : '',
        resetAt: typeof data.resetAt === 'string' ? data.resetAt : ''
      };
    }
    return null;
  } catch {
    return null;
  }
}

export interface GardenAdviceWithQuotaResult {
  advice: GardenAdvisorResponse;
  quota: GardenAdvisorQuotaSnapshot | null;
}

function parseAdvisorQuotaHeaders(response: Response): GardenAdvisorQuotaSnapshot | null {
  const usedRaw = response.headers.get('X-Kulv-Advisor-Used');
  const limitRaw = response.headers.get('X-Kulv-Advisor-Limit');
  const remainingRaw = response.headers.get('X-Kulv-Advisor-Remaining');
  if (usedRaw === null || limitRaw === null || remainingRaw === null) {
    return null;
  }
  const used = Number.parseInt(usedRaw, 10);
  const limit = Number.parseInt(limitRaw, 10);
  const remaining = Number.parseInt(remainingRaw, 10);
  if (!Number.isFinite(used) || !Number.isFinite(limit) || !Number.isFinite(remaining)) {
    return null;
  }
  const planRaw = response.headers.get('X-Kulv-Advisor-Plan');
  const plan: GardenAdvisorQuotaSnapshot['plan'] =
    planRaw === 'pro' ? 'pro' : planRaw === 'trial' ? 'trial' : 'free';
  return {
    plan,
    used,
    limit,
    remaining,
    monthKey: response.headers.get('X-Kulv-Advisor-Month') || '',
    resetAt: response.headers.get('X-Kulv-Advisor-Reset') || ''
  };
}

export async function requestGardenAdviceWithQuota(
  payload: GardenAdvisorRequest,
  signal?: AbortSignal
): Promise<GardenAdviceWithQuotaResult> {
  let response: Response;
  try {
    const authHeaders = await getAuthHeaders();
    response = await fetch('/api/garden-advisor', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
        ...buildAdvisorAuthHeaders()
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
    const serverQuota =
      body?.quota && typeof body.quota === 'object'
        ? (body.quota as GardenAdvisorQuotaSnapshot)
        : undefined;

    throw new GardenAdvisorClientError(
      serverMessage ||
        (payload.language === 'en'
          ? 'Could not get garden advice right now. Please try again.'
          : 'Aianõu küsimine ebaõnnestus. Palun proovi uuesti.'),
      serverCode,
      response.status,
      serverQuota
    );
  }

  return {
    advice: body as unknown as GardenAdvisorResponse,
    quota: parseAdvisorQuotaHeaders(response)
  };
}

export async function requestGardenAdvice(
  payload: GardenAdvisorRequest,
  signal?: AbortSignal
): Promise<GardenAdvisorResponse> {
  const { advice } = await requestGardenAdviceWithQuota(payload, signal);
  return advice;
}
