/**
 * Curated Estonian seed & garden center partner directory.
 * All outbound URLs are built strictly from allowlisted HTTPS origins with encoded search queries
 * and transparent UTM attribution (zero third-party tracking scripts or PII).
 */

export type EstonianStoreId = 'seemnemaailm' | 'hansaplant' | 'gardest' | 'bauhof' | 'krauta';

export interface EstonianSeedStore {
  id: EstonianStoreId;
  name: string;
  regionEt: string;
  regionEn: string;
  specialtyEt: string;
  specialtyEn: string;
  origin: string;
  searchPath: string;
  queryParam: string;
  priorityForSeeds: boolean;
}

export const ESTONIAN_SEED_STORES: EstonianSeedStore[] = [
  {
    id: 'seemnemaailm',
    name: 'Seemnemaailm',
    regionEt: 'E-pood üle Eesti',
    regionEn: 'Nationwide e-shop',
    specialtyEt: 'Pärandsordid, köögivilja- ja ürdiseemned',
    specialtyEn: 'Heirloom vegetable & herb seeds',
    origin: 'https://www.seemnemaailm.ee',
    searchPath: '/index.php',
    queryParam: 'searchstring',
    priorityForSeeds: true
  },
  {
    id: 'hansaplant',
    name: 'Hansaplant',
    regionEt: 'Harjumaa / E-pood',
    regionEn: 'Harju County & online',
    specialtyEt: 'Istikud, seemned, kasvuhoonemuld',
    specialtyEn: 'Seedlings, seeds & greenhouse soil',
    origin: 'https://www.hansaplant.ee',
    searchPath: '/otsing',
    queryParam: 'q',
    priorityForSeeds: true
  },
  {
    id: 'gardest',
    name: 'Gardest',
    regionEt: 'Tartu / Lõuna-Eesti',
    regionEn: 'Tartu & South Estonia',
    specialtyEt: 'Aianduskeskus, maheväetised, seemned',
    specialtyEn: 'Garden center, organic fertilizers & seeds',
    origin: 'https://gardest.ee',
    searchPath: '/',
    queryParam: 's',
    priorityForSeeds: true
  },
  {
    id: 'bauhof',
    name: 'Bauhof Aiaparadiis',
    regionEt: 'Üle Eesti',
    regionEn: 'Nationwide stores',
    specialtyEt: 'Kõrgpeenrad, kasvuturvas, seemnepakid',
    specialtyEn: 'Raised beds, potting soil & seed packs',
    origin: 'https://www.bauhof.ee',
    searchPath: '/et/catalogsearch/result/',
    queryParam: 'q',
    priorityForSeeds: false
  },
  {
    id: 'krauta',
    name: 'K-rauta',
    regionEt: 'Üle Eesti',
    regionEn: 'Nationwide stores',
    specialtyEt: 'Kasvuhooned, kastmistarvikud, seemned',
    specialtyEn: 'Greenhouses, irrigation & seeds',
    origin: 'https://www.k-rauta.ee',
    searchPath: '/otsing/',
    queryParam: 'q',
    priorityForSeeds: false
  }
];

const ALLOWLISTED_ORIGINS = new Set(ESTONIAN_SEED_STORES.map((s) => s.origin));

export type EstonianStoreMedium =
  | 'plant_detail'
  | 'shopping_list'
  | 'landing'
  | 'yard_bom'
  | 'plant_clinic';

export type EstonianStoreCategory = 'seeds' | 'materials' | 'remedies';

export function buildEstonianStoreSearchUrl(
  storeId: EstonianStoreId,
  cropQuery: string,
  medium: EstonianStoreMedium = 'plant_detail',
  category: EstonianStoreCategory = 'seeds'
): string {
  const store = ESTONIAN_SEED_STORES.find((s) => s.id === storeId) ?? ESTONIAN_SEED_STORES[0];
  const safeQuery = cropQuery.trim().slice(0, 80) || 'seemned';
  const url = new URL(store.searchPath, store.origin);

  if (url.protocol !== 'https:' || !ALLOWLISTED_ORIGINS.has(url.origin)) {
    return 'https://www.seemnemaailm.ee/';
  }

  url.searchParams.set(store.queryParam, safeQuery);
  url.searchParams.set('utm_source', 'kulv');
  url.searchParams.set('utm_medium', medium);
  url.searchParams.set('utm_campaign', category === 'seeds' ? 'estonia_seeds' : `estonia_${category}`);
  return url.toString();
}

/**
 * Builds a first-party server redirect URL (`/go/store/:storeId`) so server-configured
 * affiliate partner tags and anonymized click analytics apply cleanly without leaking PII.
 */
export function buildAffiliateStoreRedirectUrl(
  storeId: EstonianStoreId,
  cropQuery: string,
  medium: EstonianStoreMedium = 'plant_detail',
  category: EstonianStoreCategory = 'seeds'
): string {
  const safeQuery = cropQuery.trim().slice(0, 80) || (category === 'materials' ? 'kasvuturvas' : 'seemned');
  const params = new URLSearchParams({
    q: safeQuery,
    medium,
    category
  });
  return `/go/store/${encodeURIComponent(storeId)}?${params.toString()}`;
}

const OUTBOUND_CLICKS_KEY = 'kulv_estonian_store_clicks_v1';

export function recordLocalStoreOutboundClick(storeId: EstonianStoreId): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(OUTBOUND_CLICKS_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    parsed[storeId] = (parsed[storeId] ?? 0) + 1;
    window.localStorage.setItem(OUTBOUND_CLICKS_KEY, JSON.stringify(parsed));
  } catch {
    // Ignore storage unavailability
  }
}
