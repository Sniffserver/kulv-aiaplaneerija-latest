/**
 * Canonical Estonian counties (maakonnad) and city/location-to-county normalization
 * used for regional subscriber metrics and checkout attribution.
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
    tokens: ['läänemaa', 'laanemaa', 'lääne maakond', 'laane maakond', 'haapsalu', 'vormsi', 'taebla', 'noarootsi']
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

export function formatRegionLabel(region: string, language: 'et' | 'en'): string {
  if (!region || region === UNSPECIFIED_REGION) {
    return language === 'en' ? 'Estonia (Unspecified)' : 'Eesti (määramata)';
  }
  return region;
}
