/**
 * Server-side Estonian garden & seed store affiliate redirect gateway and
 * privacy-preserving anonymized click aggregator.
 *
 * Security:
 * - Strict allowlist of 5 Estonian HTTPS retail origins (zero open-redirect risk).
 * - Optional partner affiliate query parameters read solely from server process.env.
 * - Zero PII stored (no IPs, user IDs, cookies, or emails recorded in metrics).
 */

export type AffiliateStoreId = 'seemnemaailm' | 'hansaplant' | 'gardest' | 'bauhof' | 'krauta';

export type AffiliateMedium =
  | 'plant_detail'
  | 'shopping_list'
  | 'landing'
  | 'yard_bom'
  | 'plant_clinic';

export type AffiliateCategory = 'seeds' | 'materials' | 'remedies';

interface AffiliateStoreSpec {
  id: AffiliateStoreId;
  name: string;
  origin: string;
  searchPath: string;
  queryParam: string;
  envTagKey: string;
  defaultAffiliateParam: string;
}

const AFFILIATE_STORES: Record<AffiliateStoreId, AffiliateStoreSpec> = {
  seemnemaailm: {
    id: 'seemnemaailm',
    name: 'Seemnemaailm',
    origin: 'https://www.seemnemaailm.ee',
    searchPath: '/index.php',
    queryParam: 'searchstring',
    envTagKey: 'AFFILIATE_TAG_SEEMNEMAALIM',
    defaultAffiliateParam: 'ref'
  },
  hansaplant: {
    id: 'hansaplant',
    name: 'Hansaplant',
    origin: 'https://www.hansaplant.ee',
    searchPath: '/otsing',
    queryParam: 'q',
    envTagKey: 'AFFILIATE_TAG_HANSAPLANT',
    defaultAffiliateParam: 'ref'
  },
  gardest: {
    id: 'gardest',
    name: 'Gardest',
    origin: 'https://gardest.ee',
    searchPath: '/',
    queryParam: 's',
    envTagKey: 'AFFILIATE_TAG_GARDEST',
    defaultAffiliateParam: 'ref'
  },
  bauhof: {
    id: 'bauhof',
    name: 'Bauhof Aiaparadiis',
    origin: 'https://www.bauhof.ee',
    searchPath: '/et/catalogsearch/result/',
    queryParam: 'q',
    envTagKey: 'AFFILIATE_TAG_BAUHOF',
    defaultAffiliateParam: 'ref'
  },
  krauta: {
    id: 'krauta',
    name: 'K-rauta',
    origin: 'https://www.k-rauta.ee',
    searchPath: '/otsing/',
    queryParam: 'q',
    envTagKey: 'AFFILIATE_TAG_KRAUTA',
    defaultAffiliateParam: 'ref'
  }
};

const ALLOWLISTED_ORIGINS = new Set(Object.values(AFFILIATE_STORES).map((s) => s.origin));

const VALID_MEDIUMS = new Set<AffiliateMedium>([
  'plant_detail',
  'shopping_list',
  'landing',
  'yard_bom',
  'plant_clinic'
]);

const VALID_CATEGORIES = new Set<AffiliateCategory>(['seeds', 'materials', 'remedies']);

const SAFE_AFFILIATE_VALUE = /^[A-Za-z0-9._-]{1,64}$/;

export function isValidAffiliateStoreId(raw: string): raw is AffiliateStoreId {
  return Object.prototype.hasOwnProperty.call(AFFILIATE_STORES, raw);
}

export function sanitizeAffiliateQuery(raw: unknown, category: AffiliateCategory): string {
  const fallback =
    category === 'materials'
      ? 'kasvuturvas'
      : category === 'remedies'
        ? 'taimekaitse'
        : 'seemned';
  if (typeof raw !== 'string') return fallback;
  // Strip control characters and collapse whitespace
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
  return cleaned || fallback;
}

export function sanitizeAffiliateMedium(raw: unknown): AffiliateMedium {
  if (typeof raw === 'string' && VALID_MEDIUMS.has(raw as AffiliateMedium)) {
    return raw as AffiliateMedium;
  }
  return 'plant_detail';
}

export function sanitizeAffiliateCategory(raw: unknown): AffiliateCategory {
  if (typeof raw === 'string' && VALID_CATEGORIES.has(raw as AffiliateCategory)) {
    return raw as AffiliateCategory;
  }
  return 'seeds';
}

export interface AffiliateMetricsSnapshot {
  since: string;
  totalClicks: number;
  byStore: Record<AffiliateStoreId, number>;
  byCategory: Record<AffiliateCategory, number>;
  byMedium: Record<AffiliateMedium, number>;
  partnerTagsConfigured: Record<AffiliateStoreId, boolean>;
}

export interface DurableAffiliateMetricsStore {
  recordClick: (
    storeId: AffiliateStoreId,
    category: AffiliateCategory,
    medium: AffiliateMedium
  ) => Promise<void>;
  getAggregatedMetrics: (fallbackSinceIso: string) => Promise<{
    since: string;
    totalClicks: number;
    byStore: Record<AffiliateStoreId, number>;
    byCategory: Record<AffiliateCategory, number>;
    byMedium: Record<AffiliateMedium, number>;
  }>;
}

export function createAffiliateService(options: {
  env?: NodeJS.ProcessEnv;
  now?: () => number;
  durableStore?: DurableAffiliateMetricsStore;
} = {}) {
  const getEnv = () => options.env ?? process.env;
  const getNow = options.now ?? (() => Date.now());
  const durableStore = options.durableStore;
  const startedAt = new Date(getNow()).toISOString();

  const byStore: Record<AffiliateStoreId, number> = {
    seemnemaailm: 0,
    hansaplant: 0,
    gardest: 0,
    bauhof: 0,
    krauta: 0
  };
  const byCategory: Record<AffiliateCategory, number> = {
    seeds: 0,
    materials: 0,
    remedies: 0
  };
  const byMedium: Record<AffiliateMedium, number> = {
    plant_detail: 0,
    shopping_list: 0,
    landing: 0,
    yard_bom: 0,
    plant_clinic: 0
  };
  let totalClicks = 0;

  const getConfiguredPartnerTag = (spec: AffiliateStoreSpec): string | null => {
    const raw = getEnv()[spec.envTagKey]?.trim();
    if (!raw || raw === '-' || !SAFE_AFFILIATE_VALUE.test(raw)) {
      return null;
    }
    return raw;
  };

  const getPartnerTagsConfigured = (): Record<AffiliateStoreId, boolean> => ({
    seemnemaailm: Boolean(getConfiguredPartnerTag(AFFILIATE_STORES.seemnemaailm)),
    hansaplant: Boolean(getConfiguredPartnerTag(AFFILIATE_STORES.hansaplant)),
    gardest: Boolean(getConfiguredPartnerTag(AFFILIATE_STORES.gardest)),
    bauhof: Boolean(getConfiguredPartnerTag(AFFILIATE_STORES.bauhof)),
    krauta: Boolean(getConfiguredPartnerTag(AFFILIATE_STORES.krauta))
  });

  const resolveRedirectUrl = (input: {
    storeId: string;
    query?: unknown;
    medium?: unknown;
    category?: unknown;
    recordClick?: boolean;
  }): { ok: true; url: string; storeId: AffiliateStoreId; category: AffiliateCategory; medium: AffiliateMedium } | { ok: false } => {
    const normalizedId = input.storeId.trim().toLowerCase();
    if (!isValidAffiliateStoreId(normalizedId)) {
      return { ok: false };
    }

    const spec = AFFILIATE_STORES[normalizedId];
    const category = sanitizeAffiliateCategory(input.category);
    const medium = sanitizeAffiliateMedium(input.medium);
    const query = sanitizeAffiliateQuery(input.query, category);

    const url = new URL(spec.searchPath, spec.origin);
    if (url.protocol !== 'https:' || !ALLOWLISTED_ORIGINS.has(url.origin)) {
      return { ok: false };
    }

    url.searchParams.set(spec.queryParam, query);
    url.searchParams.set('utm_source', 'kulv');
    url.searchParams.set('utm_medium', medium);
    url.searchParams.set('utm_campaign', `estonia_${category}`);

    const partnerTag = getConfiguredPartnerTag(spec);
    if (partnerTag) {
      url.searchParams.set(spec.defaultAffiliateParam, partnerTag);
    }

    if (input.recordClick !== false) {
      totalClicks += 1;
      byStore[normalizedId] += 1;
      byCategory[category] += 1;
      byMedium[medium] += 1;
      if (durableStore) {
        void durableStore.recordClick(normalizedId, category, medium).catch((err: unknown) => {
          console.warn(
            '[KÜLV Affiliate] Durable click recording failed:',
            err instanceof Error ? err.message : 'unknown'
          );
        });
      }
    }

    return {
      ok: true,
      url: url.toString(),
      storeId: normalizedId,
      category,
      medium
    };
  };

  const getMetrics = (): AffiliateMetricsSnapshot => ({
    since: startedAt,
    totalClicks,
    byStore: { ...byStore },
    byCategory: { ...byCategory },
    byMedium: { ...byMedium },
    partnerTagsConfigured: getPartnerTagsConfigured()
  });

  const getMetricsAsync = async (): Promise<AffiliateMetricsSnapshot> => {
    if (!durableStore) {
      return getMetrics();
    }
    const aggregated = await durableStore.getAggregatedMetrics(startedAt);
    return {
      ...aggregated,
      partnerTagsConfigured: getPartnerTagsConfigured()
    };
  };

  return {
    resolveRedirectUrl,
    getMetrics,
    getMetricsAsync
  };
}

export type AffiliateService = ReturnType<typeof createAffiliateService>;
