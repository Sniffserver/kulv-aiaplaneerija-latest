import type { EstonianRegionId } from '../types/rotation';

/**
 * Canonical Estonian counties (maakonnad), geographic weather centroids,
 * agroclimatic zone mapping, and city/location-to-county normalization.
 */

export const ESTONIAN_COUNTIES = [
  'Harjumaa',
  'Tartumaa',
  'Pärnumaa',
  'Ida-Virumaa',
  'Lääne-Virumaa',
  'Viljandimaa',
  'Saaremaa',
  'Raplamaa',
  'Võrumaa',
  'Järvamaa',
  'Valgamaa',
  'Jõgevamaa',
  'Põlvamaa',
  'Läänemaa',
  'Hiiumaa'
] as const;

export type EstonianCounty = (typeof ESTONIAN_COUNTIES)[number];

export interface EstonianCountyProfile {
  county: EstonianCounty;
  center: string;
  lat: number;
  lng: number;
  regionId: EstonianRegionId;
  hardinessZone: '5a' | '5b' | '6a';
  locationLabelEt: string;
  locationLabelEn: string;
}

export const ESTONIAN_COUNTY_PROFILES: Record<EstonianCounty, EstonianCountyProfile> = {
  Harjumaa: {
    county: 'Harjumaa',
    center: 'Tallinn',
    lat: 59.437,
    lng: 24.7536,
    regionId: 'north_coast',
    hardinessZone: '5b',
    locationLabelEt: 'Tallinn, Harjumaa',
    locationLabelEn: 'Tallinn, Harju County'
  },
  Tartumaa: {
    county: 'Tartumaa',
    center: 'Tartu',
    lat: 58.378,
    lng: 26.729,
    regionId: 'southeast',
    hardinessZone: '5a',
    locationLabelEt: 'Tartu, Tartumaa',
    locationLabelEn: 'Tartu, Tartu County'
  },
  Pärnumaa: {
    county: 'Pärnumaa',
    center: 'Pärnu',
    lat: 58.3859,
    lng: 24.4971,
    regionId: 'islands',
    hardinessZone: '6a',
    locationLabelEt: 'Pärnu, Pärnumaa',
    locationLabelEn: 'Pärnu, Pärnu County'
  },
  'Ida-Virumaa': {
    county: 'Ida-Virumaa',
    center: 'Jõhvi',
    lat: 59.3592,
    lng: 27.4211,
    regionId: 'north_coast',
    hardinessZone: '5b',
    locationLabelEt: 'Jõhvi, Ida-Virumaa',
    locationLabelEn: 'Jõhvi, Ida-Viru County'
  },
  'Lääne-Virumaa': {
    county: 'Lääne-Virumaa',
    center: 'Rakvere',
    lat: 59.3464,
    lng: 26.3558,
    regionId: 'north_coast',
    hardinessZone: '5b',
    locationLabelEt: 'Rakvere, Lääne-Virumaa',
    locationLabelEn: 'Rakvere, Lääne-Viru County'
  },
  Viljandimaa: {
    county: 'Viljandimaa',
    center: 'Viljandi',
    lat: 58.3639,
    lng: 25.59,
    regionId: 'central',
    hardinessZone: '5a',
    locationLabelEt: 'Viljandi, Viljandimaa',
    locationLabelEn: 'Viljandi, Viljandi County'
  },
  Saaremaa: {
    county: 'Saaremaa',
    center: 'Kuressaare',
    lat: 58.2481,
    lng: 22.5039,
    regionId: 'islands',
    hardinessZone: '6a',
    locationLabelEt: 'Kuressaare, Saaremaa',
    locationLabelEn: 'Kuressaare, Saare County'
  },
  Raplamaa: {
    county: 'Raplamaa',
    center: 'Rapla',
    lat: 59.0072,
    lng: 24.7928,
    regionId: 'central',
    hardinessZone: '5a',
    locationLabelEt: 'Rapla, Raplamaa',
    locationLabelEn: 'Rapla, Rapla County'
  },
  Võrumaa: {
    county: 'Võrumaa',
    center: 'Võru',
    lat: 57.8339,
    lng: 27.0194,
    regionId: 'southeast',
    hardinessZone: '5a',
    locationLabelEt: 'Võru, Võrumaa',
    locationLabelEn: 'Võru, Võru County'
  },
  Järvamaa: {
    county: 'Järvamaa',
    center: 'Paide',
    lat: 58.8856,
    lng: 25.5572,
    regionId: 'central',
    hardinessZone: '5a',
    locationLabelEt: 'Paide, Järvamaa',
    locationLabelEn: 'Paide, Järva County'
  },
  Valgamaa: {
    county: 'Valgamaa',
    center: 'Valga',
    lat: 57.7778,
    lng: 26.0472,
    regionId: 'southeast',
    hardinessZone: '5a',
    locationLabelEt: 'Valga, Valgamaa',
    locationLabelEn: 'Valga, Valga County'
  },
  Jõgevamaa: {
    county: 'Jõgevamaa',
    center: 'Jõgeva',
    lat: 58.7467,
    lng: 26.3939,
    regionId: 'central',
    hardinessZone: '5a',
    locationLabelEt: 'Jõgeva, Jõgevamaa',
    locationLabelEn: 'Jõgeva, Jõgeva County'
  },
  Põlvamaa: {
    county: 'Põlvamaa',
    center: 'Põlva',
    lat: 58.0603,
    lng: 27.0694,
    regionId: 'southeast',
    hardinessZone: '5a',
    locationLabelEt: 'Põlva, Põlvamaa',
    locationLabelEn: 'Põlva, Põlva County'
  },
  Läänemaa: {
    county: 'Läänemaa',
    center: 'Haapsalu',
    lat: 58.9431,
    lng: 23.5414,
    regionId: 'islands',
    hardinessZone: '6a',
    locationLabelEt: 'Haapsalu, Läänemaa',
    locationLabelEn: 'Haapsalu, Lääne County'
  },
  Hiiumaa: {
    county: 'Hiiumaa',
    center: 'Kärdla',
    lat: 58.9978,
    lng: 22.7492,
    regionId: 'islands',
    hardinessZone: '6a',
    locationLabelEt: 'Kärdla, Hiiumaa',
    locationLabelEn: 'Kärdla, Hiiu County'
  }
};

export const ESTONIAN_COUNTY_LIST: ReadonlyArray<EstonianCountyProfile> = ESTONIAN_COUNTIES.map(
  (county) => ESTONIAN_COUNTY_PROFILES[county]
);

const DEFAULT_COUNTY_BY_REGION: Record<EstonianRegionId, EstonianCounty> = {
  north_coast: 'Harjumaa',
  central: 'Järvamaa',
  southeast: 'Tartumaa',
  islands: 'Saaremaa'
};

export const UNSPECIFIED_REGION = 'Unspecified';

const COUNTY_LOOKUP_ALIASES: ReadonlyArray<{ county: EstonianCounty; tokens: ReadonlyArray<string> }> = [
  {
    county: 'Harjumaa',
    tokens: ['harju', 'tallinn', 'viimsi', 'keila', 'saue', 'maardu', 'saku', 'tabasalu', 'harku', 'rae', 'jüri', 'juri', 'paldiski', 'loksa', 'kose', 'kehra', 'laagri']
  },
  {
    county: 'Tartumaa',
    tokens: ['tartu', 'elva', 'kambja', 'luunja', 'nõo', 'noo', 'kallaste', 'peipsiääre', 'peipsiaare', 'ülenurme', 'ulenurme']
  },
  {
    county: 'Pärnumaa',
    tokens: ['pärnu', 'parnu', 'sindi', 'paikuse', 'vandra', 'vändra', 'kilingi-nõmme', 'kilingi', 'häädemeeste', 'haademeeste', 'tori', 'audru', 'lihula']
  },
  {
    county: 'Ida-Virumaa',
    tokens: ['ida-viru', 'idaviru', 'narva', 'jõhvi', 'johvi', 'kohtla-järve', 'kohtla', 'sillamäe', 'sillamae', 'kiviõli', 'kivioli', 'toila', 'alutaguse']
  },
  {
    county: 'Lääne-Virumaa',
    tokens: ['lääne-viru', 'laane-viru', 'laaneviru', 'rakvere', 'tapa', 'kunda', 'tamsalu', 'väike-maarja', 'vaike-maarja', 'haljala', 'kadrina', 'vinni']
  },
  {
    county: 'Viljandimaa',
    tokens: ['viljandi', 'suure-jaani', 'suurejaani', 'karksi', 'abja', 'mõisaküla', 'moisakula', 'võhma', 'vohma', 'mulgi']
  },
  {
    county: 'Saaremaa',
    tokens: ['saare', 'kuressaare', 'muhu', 'orissaare', 'kihelkonna', 'salme', 'leisi', 'ruhnu']
  },
  {
    county: 'Raplamaa',
    tokens: ['rapla', 'kohila', 'märjamaa', 'marjamaa', 'kehtna', 'järvakandi', 'jarvakandi']
  },
  {
    county: 'Võrumaa',
    tokens: ['võru', 'voru', 'antsla', 'rõuge', 'rouge', 'setomaa', 'vastseliina']
  },
  {
    county: 'Järvamaa',
    tokens: ['järva', 'jarva', 'paide', 'türi', 'turi', 'koeru', 'imavere']
  },
  {
    county: 'Valgamaa',
    tokens: ['valga', 'otepää', 'otepaa', 'tõrva', 'torva']
  },
  {
    county: 'Jõgevamaa',
    tokens: ['jõgeva', 'jogeva', 'põltsamaa', 'poltsamaa', 'mustvee']
  },
  {
    county: 'Põlvamaa',
    tokens: ['põlva', 'polva', 'räpina', 'rapina', 'kanepi']
  },
  {
    county: 'Läänemaa',
    tokens: ['läänemaa', 'laanemaa', 'lääne maakond', 'laane maakond', 'lääne county', 'laane county', 'haapsalu', 'vormsi', 'taebla', 'noarootsi']
  },
  {
    county: 'Hiiumaa',
    tokens: ['hiiu', 'kärdla', 'kardla', 'käina', 'kaina', 'emmaste']
  }
];

/**
 * Normalizes a free-text Estonian city, town, or county name into a canonical EstonianCounty.
 * Returns null if the input does not match a known Estonian county.
 */
export function normalizeEstonianCounty(raw: string | null | undefined): EstonianCounty | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().toLowerCase();
  if (!cleaned) return null;

  for (const county of ESTONIAN_COUNTIES) {
    if (cleaned === county.toLowerCase()) {
      return county;
    }
  }

  for (const entry of COUNTY_LOOKUP_ALIASES) {
    for (const token of entry.tokens) {
      if (cleaned.includes(token)) {
        return entry.county;
      }
    }
  }

  return null;
}

export function getEstonianCountyProfile(county: EstonianCounty): EstonianCountyProfile {
  return ESTONIAN_COUNTY_PROFILES[county];
}

/**
 * Resolves the active Estonian county profile from a saved location name,
 * WGS84 coordinates (within Estonia), or fallback agroclimatic region.
 */
export function resolveEstonianCountyProfile(params: {
  locationName?: string | null;
  lat?: number | null;
  lng?: number | null;
  fallbackRegionId?: EstonianRegionId | null;
}): EstonianCountyProfile {
  const fromName = normalizeEstonianCounty(params.locationName);
  if (fromName) {
    return ESTONIAN_COUNTY_PROFILES[fromName];
  }

  const { lat, lng } = params;
  if (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= 57.2 &&
    lat <= 60.2 &&
    lng >= 21.5 &&
    lng <= 28.5
  ) {
    let best = ESTONIAN_COUNTY_LIST[0];
    let bestDistSq = Number.POSITIVE_INFINITY;
    for (const profile of ESTONIAN_COUNTY_LIST) {
      const dLat = profile.lat - lat;
      const dLng = (profile.lng - lng) * Math.cos((58.8 * Math.PI) / 180);
      const distSq = dLat * dLat + dLng * dLng;
      if (distSq < bestDistSq) {
        bestDistSq = distSq;
        best = profile;
      }
    }
    return best;
  }

  if (params.fallbackRegionId && DEFAULT_COUNTY_BY_REGION[params.fallbackRegionId]) {
    return ESTONIAN_COUNTY_PROFILES[DEFAULT_COUNTY_BY_REGION[params.fallbackRegionId]];
  }

  return ESTONIAN_COUNTY_PROFILES.Harjumaa;
}

export function formatRegionLabel(region: string, language: 'et' | 'en'): string {
  if (!region || region === UNSPECIFIED_REGION) {
    return language === 'en' ? 'Estonia (Unspecified)' : 'Eesti (määramata)';
  }
  return region;
}
