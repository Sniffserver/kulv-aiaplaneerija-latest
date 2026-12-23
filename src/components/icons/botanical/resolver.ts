import type { PlantLogoKey } from './palette';

export interface BotanicalIconPreset {
  /** Stored icon value: canonical 'logo:<key>' token for the botanical picker */
  icon: string;
  /** Canonical PlantLogoKey */
  logoKey: PlantLogoKey;
  /** Backwards-compatible alias for logoKey */
  category: PlantLogoKey;
  labelEt: string;
  labelEn: string;
  group: 'fruiting' | 'roots' | 'greens' | 'herbs' | 'berries' | 'flowers';
}

export interface BotanicalLogoGroupMeta {
  id: BotanicalIconPreset['group'];
  labelEt: string;
  labelEn: string;
}

export const BOTANICAL_LOGO_GROUPS: BotanicalLogoGroupMeta[] = [
  { id: 'fruiting', labelEt: 'Viljaköögiviljad', labelEn: 'Fruiting & Grains' },
  { id: 'roots', labelEt: 'Juurviljad ja laugud', labelEn: 'Roots & Alliums' },
  { id: 'greens', labelEt: 'Kapsad ja lehtköögiviljad', labelEn: 'Brassicas & Greens' },
  { id: 'herbs', labelEt: 'Kaunviljad ja ürdid', labelEn: 'Legumes & Herbs' },
  { id: 'berries', labelEt: 'Marjad ja viljapuud', labelEn: 'Berries & Orchard' },
  { id: 'flowers', labelEt: 'Õistaimed ja üldtaim', labelEn: 'Flowers & General' },
];

export const ALL_BOTANICAL_LOGO_PRESETS: BotanicalIconPreset[] = [
  // Group 1: Fruiting & Grains (10)
  { icon: 'logo:tomat', logoKey: 'tomat', category: 'tomat', labelEt: 'Tomat', labelEn: 'Tomato', group: 'fruiting' },
  { icon: 'logo:kurk', logoKey: 'kurk', category: 'kurk', labelEt: 'Kurk', labelEn: 'Cucumber', group: 'fruiting' },
  { icon: 'logo:suvikorvits', logoKey: 'suvikorvits', category: 'suvikorvits', labelEt: 'Suvikõrvits', labelEn: 'Zucchini', group: 'fruiting' },
  { icon: 'logo:korvits', logoKey: 'korvits', category: 'korvits', labelEt: 'Kõrvits', labelEn: 'Pumpkin', group: 'fruiting' },
  { icon: 'logo:paprika', logoKey: 'paprika', category: 'paprika', labelEt: 'Paprika', labelEn: 'Sweet pepper', group: 'fruiting' },
  { icon: 'logo:tsilli', logoKey: 'tsilli', category: 'tsilli', labelEt: 'Tšillipipar', labelEn: 'Chili pepper', group: 'fruiting' },
  { icon: 'logo:baklazaan', logoKey: 'baklazaan', category: 'baklazaan', labelEt: 'Baklažaan', labelEn: 'Eggplant', group: 'fruiting' },
  { icon: 'logo:tomatillo', logoKey: 'tomatillo', category: 'tomatillo', labelEt: 'Tomatillo', labelEn: 'Tomatillo', group: 'fruiting' },
  { icon: 'logo:jalapeno', logoKey: 'jalapeno', category: 'jalapeno', labelEt: 'Jalapeno pipar', labelEn: 'Jalapeño pepper', group: 'fruiting' },
  { icon: 'logo:habanero', logoKey: 'habanero', category: 'habanero', labelEt: 'Habanero pipar', labelEn: 'Habanero pepper', group: 'fruiting' },
  { icon: 'logo:arbuus', logoKey: 'arbuus', category: 'arbuus', labelEt: 'Arbuus', labelEn: 'Watermelon', group: 'fruiting' },
  { icon: 'logo:melon', logoKey: 'melon', category: 'melon', labelEt: 'Melon', labelEn: 'Melon', group: 'fruiting' },
  { icon: 'logo:fuusal', logoKey: 'fuusal', category: 'fuusal', labelEt: 'Füüsal', labelEn: 'Physalis', group: 'fruiting' },
  { icon: 'logo:mais', logoKey: 'mais', category: 'mais', labelEt: 'Suhkrumais', labelEn: 'Sweet corn', group: 'fruiting' },

  // Group 2: Roots, Tubers & Alliums (14)
  { icon: 'logo:porgand', logoKey: 'porgand', category: 'porgand', labelEt: 'Porgand', labelEn: 'Carrot', group: 'roots' },
  { icon: 'logo:peet', logoKey: 'peet', category: 'peet', labelEt: 'Punapeet', labelEn: 'Beetroot', group: 'roots' },
  { icon: 'logo:redis', logoKey: 'redis', category: 'redis', labelEt: 'Redis', labelEn: 'Radish', group: 'roots' },
  { icon: 'logo:kartul', logoKey: 'kartul', category: 'kartul', labelEt: 'Kartul', labelEn: 'Potato', group: 'roots' },
  { icon: 'logo:bataat', logoKey: 'bataat', category: 'bataat', labelEt: 'Bataat', labelEn: 'Sweet potato', group: 'roots' },
  { icon: 'logo:sibul', logoKey: 'sibul', category: 'sibul', labelEt: 'Sibul', labelEn: 'Onion', group: 'roots' },
  { icon: 'logo:kuuslauk', logoKey: 'kuuslauk', category: 'kuuslauk', labelEt: 'Küüslauk', labelEn: 'Garlic', group: 'roots' },
  { icon: 'logo:porrulauk', logoKey: 'porrulauk', category: 'porrulauk', labelEt: 'Porrulauk', labelEn: 'Leek', group: 'roots' },
  { icon: 'logo:murulauk', logoKey: 'murulauk', category: 'murulauk', labelEt: 'Murulauk', labelEn: 'Chives', group: 'roots' },
  { icon: 'logo:pastinaak', logoKey: 'pastinaak', category: 'pastinaak', labelEt: 'Pastinaak', labelEn: 'Parsnip', group: 'roots' },
  { icon: 'logo:seller_juur', logoKey: 'seller_juur', category: 'seller_juur', labelEt: 'Juurseller', labelEn: 'Celeriac', group: 'roots' },
  { icon: 'logo:lehtpetersell', logoKey: 'lehtpetersell', category: 'lehtpetersell', labelEt: 'Juurpetersell', labelEn: 'Parsley root', group: 'roots' },
  { icon: 'logo:kaalikas', logoKey: 'kaalikas', category: 'kaalikas', labelEt: 'Kaalikas', labelEn: 'Rutabaga', group: 'roots' },
  { icon: 'logo:naeris', logoKey: 'naeris', category: 'naeris', labelEt: 'Naeris', labelEn: 'Turnip', group: 'roots' },

  // Group 3: Brassicas, Leafy Greens & Stalks (13)
  { icon: 'logo:kapsas', logoKey: 'kapsas', category: 'kapsas', labelEt: 'Peakapsas', labelEn: 'Cabbage', group: 'greens' },
  { icon: 'logo:lehtkapsas', logoKey: 'lehtkapsas', category: 'lehtkapsas', labelEt: 'Lehtkapsas', labelEn: 'Kale', group: 'greens' },
  { icon: 'logo:brokoli', logoKey: 'brokoli', category: 'brokoli', labelEt: 'Brokoli', labelEn: 'Broccoli', group: 'greens' },
  { icon: 'logo:lillkapsas', logoKey: 'lillkapsas', category: 'lillkapsas', labelEt: 'Lillkapsas', labelEn: 'Cauliflower', group: 'greens' },
  { icon: 'logo:nuikapsas', logoKey: 'nuikapsas', category: 'nuikapsas', labelEt: 'Nuikapsas', labelEn: 'Kohlrabi', group: 'greens' },
  { icon: 'logo:pakchoi', logoKey: 'pakchoi', category: 'pakchoi', labelEt: 'Pak-choi', labelEn: 'Pak choi', group: 'greens' },
  { icon: 'logo:mizuna', logoKey: 'mizuna', category: 'mizuna', labelEt: 'Mizuna', labelEn: 'Mizuna', group: 'greens' },
  { icon: 'logo:lehtsalat', logoKey: 'lehtsalat', category: 'lehtsalat', labelEt: 'Lehtsalat', labelEn: 'Leaf lettuce', group: 'greens' },
  { icon: 'logo:spinat', logoKey: 'spinat', category: 'spinat', labelEt: 'Spinat', labelEn: 'Spinach', group: 'greens' },
  { icon: 'logo:mangold', logoKey: 'mangold', category: 'mangold', labelEt: 'Mangold', labelEn: 'Swiss chard', group: 'greens' },
  { icon: 'logo:rucola', logoKey: 'rucola', category: 'rucola', labelEt: 'Rukola', labelEn: 'Arugula', group: 'greens' },
  { icon: 'logo:seller_vars', logoKey: 'seller_vars', category: 'seller_vars', labelEt: 'Varsseller', labelEn: 'Stalk celery', group: 'greens' },
  { icon: 'logo:rabarber', logoKey: 'rabarber', category: 'rabarber', labelEt: 'Rabarber', labelEn: 'Rhubarb', group: 'greens' },
  { icon: 'logo:spargel', logoKey: 'spargel', category: 'spargel', labelEt: 'Spargel', labelEn: 'Asparagus', group: 'greens' },
  { icon: 'logo:tatar', logoKey: 'tatar', category: 'tatar', labelEt: 'Tatar', labelEn: 'Buckwheat', group: 'greens' },

  // Group 4: Legumes & Herbs (15)
  { icon: 'logo:hernes', logoKey: 'hernes', category: 'hernes', labelEt: 'Aedhernes', labelEn: 'Garden pea', group: 'herbs' },
  { icon: 'logo:aeduba', logoKey: 'aeduba', category: 'aeduba', labelEt: 'Aeduba', labelEn: 'Bush bean', group: 'herbs' },
  { icon: 'logo:polduba', logoKey: 'polduba', category: 'polduba', labelEt: 'Põlduba', labelEn: 'Fava bean', group: 'herbs' },
  { icon: 'logo:basiilik', logoKey: 'basiilik', category: 'basiilik', labelEt: 'Basiilik', labelEn: 'Sweet basil', group: 'herbs' },
  { icon: 'logo:till', logoKey: 'till', category: 'till', labelEt: 'Aedtill', labelEn: 'Dill', group: 'herbs' },
  { icon: 'logo:petersell', logoKey: 'petersell', category: 'petersell', labelEt: 'Petersell', labelEn: 'Parsley', group: 'herbs' },
  { icon: 'logo:koriander', logoKey: 'koriander', category: 'koriander', labelEt: 'Koriander', labelEn: 'Coriander', group: 'herbs' },
  { icon: 'logo:piparmunt', logoKey: 'piparmunt', category: 'piparmunt', labelEt: 'Piparmünt', labelEn: 'Peppermint', group: 'herbs' },
  { icon: 'logo:meliss', logoKey: 'meliss', category: 'meliss', labelEt: 'Sidrunmeliss', labelEn: 'Lemon balm', group: 'herbs' },
  { icon: 'logo:tuumian', logoKey: 'tuumian', category: 'tuumian', labelEt: 'Tüümian', labelEn: 'Thyme', group: 'herbs' },
  { icon: 'logo:rosmariin', logoKey: 'rosmariin', category: 'rosmariin', labelEt: 'Rosmariin', labelEn: 'Rosemary', group: 'herbs' },
  { icon: 'logo:salvei', logoKey: 'salvei', category: 'salvei', labelEt: 'Salvei', labelEn: 'Sage', group: 'herbs' },
  { icon: 'logo:oregano', logoKey: 'oregano', category: 'oregano', labelEt: 'Oregano / pune', labelEn: 'Oregano', group: 'herbs' },
  { icon: 'logo:lavendel', logoKey: 'lavendel', category: 'lavendel', labelEt: 'Lavendel', labelEn: 'Lavender', group: 'herbs' },
  { icon: 'logo:iisop', logoKey: 'iisop', category: 'iisop', labelEt: 'Iisop', labelEn: 'Hyssop', group: 'herbs' },
  { icon: 'logo:varemerohi', logoKey: 'varemerohi', category: 'varemerohi', labelEt: 'Varemerohi', labelEn: 'Comfrey', group: 'herbs' },
  { icon: 'logo:leeskputk', logoKey: 'leeskputk', category: 'leeskputk', labelEt: 'Leeskputk', labelEn: 'Lovage', group: 'herbs' },
  { icon: 'logo:kikkaputk', logoKey: 'kikkaputk', category: 'kikkaputk', labelEt: 'Kikkaputk', labelEn: 'Angelica', group: 'herbs' },
  { icon: 'logo:kassimunt', logoKey: 'kassimunt', category: 'kassimunt', labelEt: 'Kassimünt', labelEn: 'Catnip', group: 'herbs' },
  { icon: 'logo:apteegitill', logoKey: 'apteegitill', category: 'apteegitill', labelEt: 'Apteegitill', labelEn: 'Medicinal fennel', group: 'herbs' },

  // Group 5: Berries & Orchard Fruit (14)
  { icon: 'logo:maasikas', logoKey: 'maasikas', category: 'maasikas', labelEt: 'Aedmaasikas', labelEn: 'Strawberry', group: 'berries' },
  { icon: 'logo:metsmaasikas', logoKey: 'metsmaasikas', category: 'metsmaasikas', labelEt: 'Metsmaasikas', labelEn: 'Wild strawberry', group: 'berries' },
  { icon: 'logo:vaarikas', logoKey: 'vaarikas', category: 'vaarikas', labelEt: 'Vaarikas', labelEn: 'Raspberry', group: 'berries' },
  { icon: 'logo:mustsorstar', logoKey: 'mustsorstar', category: 'mustsorstar', labelEt: 'Must sõstar', labelEn: 'Blackcurrant', group: 'berries' },
  { icon: 'logo:punanesorstar', logoKey: 'punanesorstar', category: 'punanesorstar', labelEt: 'Punane sõstar', labelEn: 'Redcurrant', group: 'berries' },
  { icon: 'logo:karusmari', logoKey: 'karusmari', category: 'karusmari', labelEt: 'Karusmari', labelEn: 'Gooseberry', group: 'berries' },
  { icon: 'logo:mustikas', logoKey: 'mustikas', category: 'mustikas', labelEt: 'Mustikas', labelEn: 'Blueberry', group: 'berries' },
  { icon: 'logo:viinapuu', logoKey: 'viinapuu', category: 'viinapuu', labelEt: 'Viinapuu', labelEn: 'Grapevine', group: 'berries' },
  { icon: 'logo:astelpaju', logoKey: 'astelpaju', category: 'astelpaju', labelEt: 'Astelpaju', labelEn: 'Sea buckthorn', group: 'berries' },
  { icon: 'logo:aroonia', logoKey: 'aroonia', category: 'aroonia', labelEt: 'Must aroonia', labelEn: 'Aronia', group: 'berries' },
  { icon: 'logo:kuslapuu', logoKey: 'kuslapuu', category: 'kuslapuu', labelEt: 'Kuslapuu', labelEn: 'Honeyberry', group: 'berries' },
  { icon: 'logo:ounapuu', logoKey: 'ounapuu', category: 'ounapuu', labelEt: 'Õunapuu', labelEn: 'Apple tree', group: 'berries' },
  { icon: 'logo:ploomipuu', logoKey: 'ploomipuu', category: 'ploomipuu', labelEt: 'Ploomipuu', labelEn: 'Plum tree', group: 'berries' },
  { icon: 'logo:kirsipuu', logoKey: 'kirsipuu', category: 'kirsipuu', labelEt: 'Kirsipuu', labelEn: 'Cherry tree', group: 'berries' },

  // Group 6: Companion Flowers & General Sprout (7)
  { icon: 'logo:saialill', logoKey: 'saialill', category: 'saialill', labelEt: 'Saialill', labelEn: 'Calendula', group: 'flowers' },
  { icon: 'logo:tagetes', logoKey: 'tagetes', category: 'tagetes', labelEt: 'Peiulill', labelEn: 'Marigold', group: 'flowers' },
  { icon: 'logo:kurgirohi', logoKey: 'kurgirohi', category: 'kurgirohi', labelEt: 'Kurgirohi', labelEn: 'Borage', group: 'flowers' },
  { icon: 'logo:mungalill', logoKey: 'mungalill', category: 'mungalill', labelEt: 'Mungalill', labelEn: 'Nasturtium', group: 'flowers' },
  { icon: 'logo:paevalill', logoKey: 'paevalill', category: 'paevalill', labelEt: 'Päevalill', labelEn: 'Sunflower', group: 'flowers' },
  { icon: 'logo:kummel', logoKey: 'kummel', category: 'kummel', labelEt: 'Teekummel', labelEn: 'Chamomile', group: 'flowers' },
  { icon: 'logo:siilkubar', logoKey: 'siilkubar', category: 'siilkubar', labelEt: 'Punane siilkübar', labelEn: 'Echinacea', group: 'flowers' },
  { icon: 'logo:raudrohi', logoKey: 'raudrohi', category: 'raudrohi', labelEt: 'Raudrohi', labelEn: 'Yarrow', group: 'flowers' },
  { icon: 'logo:naistepuna', logoKey: 'naistepuna', category: 'naistepuna', labelEt: 'Naistepuna', labelEn: "St. John's wort", group: 'flowers' },
  { icon: 'logo:palderjan', logoKey: 'palderjan', category: 'palderjan', labelEt: 'Palderjan', labelEn: 'Valerian', group: 'flowers' },
  { icon: 'logo:monarda', logoKey: 'monarda', category: 'monarda', labelEt: 'Aedmonarda', labelEn: 'Bee balm', group: 'flowers' },
  { icon: 'logo:mustkoomen', logoKey: 'mustkoomen', category: 'mustkoomen', labelEt: 'Mustköömen', labelEn: 'Black cumin', group: 'flowers' },
  { icon: 'logo:sprout', logoKey: 'sprout', category: 'sprout', labelEt: 'Võrse / üldtaim', labelEn: 'Sprout / General', group: 'flowers' },
];

const VALID_LOGO_KEYS = new Set<string>(ALL_BOTANICAL_LOGO_PRESETS.map((p) => p.logoKey));

/** Direct canonical ID aliases (all 72 plants.json IDs + 'salat' alias + common English keys) */
const EXACT_ID_MAP: Record<string, PlantLogoKey> = {
  salat: 'lehtsalat',
  tomato: 'tomat',
  cucumber: 'kurk',
  zucchini: 'suvikorvits',
  courgette: 'suvikorvits',
  pumpkin: 'korvits',
  squash: 'korvits',
  pepper: 'paprika',
  chili: 'tsilli',
  watermelon: 'arbuus',
  cantaloupe: 'melon',
  physalis: 'fuusal',
  corn: 'mais',
  carrot: 'porgand',
  beet: 'peet',
  beetroot: 'peet',
  radish: 'redis',
  potato: 'kartul',
  sweet_potato: 'bataat',
  onion: 'sibul',
  garlic: 'kuuslauk',
  leek: 'porrulauk',
  chives: 'murulauk',
  chive: 'murulauk',
  parsnip: 'pastinaak',
  celeriac: 'seller_juur',
  parsley_root: 'lehtpetersell',
  rutabaga: 'kaalikas',
  swede: 'kaalikas',
  turnip: 'naeris',
  cabbage: 'kapsas',
  kale: 'lehtkapsas',
  broccoli: 'brokoli',
  cauliflower: 'lillkapsas',
  kohlrabi: 'nuikapsas',
  lettuce: 'lehtsalat',
  spinach: 'spinat',
  chard: 'mangold',
  arugula: 'rucola',
  rocket: 'rucola',
  celery: 'seller_vars',
  rhubarb: 'rabarber',
  asparagus: 'spargel',
  buckwheat: 'tatar',
  pea: 'hernes',
  bean: 'aeduba',
  fava: 'polduba',
  basil: 'basiilik',
  dill: 'till',
  parsley: 'petersell',
  coriander: 'koriander',
  cilantro: 'koriander',
  mint: 'piparmunt',
  peppermint: 'piparmunt',
  lemon_balm: 'meliss',
  thyme: 'tuumian',
  rosemary: 'rosmariin',
  sage: 'salvei',
  lavender: 'lavendel',
  hyssop: 'iisop',
  strawberry: 'maasikas',
  wild_strawberry: 'metsmaasikas',
  raspberry: 'vaarikas',
  blackcurrant: 'mustsorstar',
  redcurrant: 'punanesorstar',
  gooseberry: 'karusmari',
  blueberry: 'mustikas',
  grape: 'viinapuu',
  sea_buckthorn: 'astelpaju',
  aronia: 'aroonia',
  honeyberry: 'kuslapuu',
  apple: 'ounapuu',
  plum: 'ploomipuu',
  cherry: 'kirsipuu',
  calendula: 'saialill',
  marigold: 'tagetes',
  borage: 'kurgirohi',
  nasturtium: 'mungalill',
  sunflower: 'paevalill',
  chamomile: 'kummel',
  eggplant: 'baklazaan',
  aubergine: 'baklazaan',
  bok_choy: 'pakchoi',
  echinacea: 'siilkubar',
  yarrow: 'raudrohi',
  st_johns_wort: 'naistepuna',
  valerian: 'palderjan',
  bergamot: 'monarda',
  bee_balm: 'monarda',
  comfrey: 'varemerohi',
  lovage: 'leeskputk',
  angelica: 'kikkaputk',
  catnip: 'kassimunt',
  fennel: 'apteegitill',
  nigella: 'mustkoomen',
  black_cumin: 'mustkoomen',
  seedling: 'sprout',
  seemik: 'sprout',
  idu: 'sprout',
};

function normalizeLookupText(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/š/g, 's')
    .replace(/ž/g, 'z')
    .replace(/õ/g, 'o')
    .replace(/ä/g, 'a')
    .replace(/ö/g, 'o')
    .replace(/ü/g, 'u');
}

export function extractLogoKeyFromToken(token?: string): PlantLogoKey | null {
  if (!token) return null;
  const trimmed = token.trim();
  if (trimmed.startsWith('logo:')) {
    const rawKey = normalizeLookupText(trimmed.slice(5));
    if (VALID_LOGO_KEYS.has(rawKey)) return rawKey as PlantLogoKey;
    if (EXACT_ID_MAP[rawKey]) return EXACT_ID_MAP[rawKey];
  }
  return null;
}

/**
 * Resolves any combination of plantId, plantName, and stored plantIcon (emoji or 'logo:<key>')
 * to one of the 73 canonical PlantLogoKey values.
 */
export function resolvePlantLogoKey(params: {
  plantId?: string;
  plantName?: string;
  plantIcon?: string;
}): PlantLogoKey {
  const { plantId = '', plantName = '', plantIcon = '' } = params;

  // 1. Explicit botanical logo token (e.g., user picked a custom botanical logo)
  const explicitFromIcon = extractLogoKeyFromToken(plantIcon);
  if (explicitFromIcon && (!plantId || plantId.startsWith('custom-'))) {
    return explicitFromIcon;
  }

  // 2. Direct exact canonical ID match (100% deterministic for all 73 catalog plants)
  const cleanId = normalizeLookupText(plantId);
  if (cleanId) {
    if (VALID_LOGO_KEYS.has(cleanId)) return cleanId as PlantLogoKey;
    if (EXACT_ID_MAP[cleanId]) return EXACT_ID_MAP[cleanId];
  }

  // 3. Explicit token even when plantId is non-standard
  if (explicitFromIcon) return explicitFromIcon;

  // 4. Ordered diacritic-insensitive Estonian & English name matching (most specific compounds first!)
  const key = normalizeLookupText(`${plantId} ${plantName}`);

  if (key) {
    // Specific compounds before shorter base words
    if (key.includes('suvikorvits') || key.includes('tsukiini') || key.includes('zucchini') || key.includes('courgette') || key.includes('kabatsok')) return 'suvikorvits';
    if (key.includes('korvits') || key.includes('pumpkin') || key.includes('squash')) return 'korvits';

    if (key.includes('metsmaasikas') || key.includes('kuumaasikas') || key.includes('wild strawberry')) return 'metsmaasikas';
    if (key.includes('maasikas') || key.includes('strawberry')) return 'maasikas';

    if (key.includes('lehtkapsas') || key.includes('kale')) return 'lehtkapsas';
    if (key.includes('lillkapsas') || key.includes('cauliflower')) return 'lillkapsas';
    if (key.includes('nuikapsas') || key.includes('koolrabi') || key.includes('kohlrabi')) return 'nuikapsas';
    if (key.includes('brokoli') || key.includes('spargelkapsas') || key.includes('broccoli')) return 'brokoli';
    if (key.includes('rucola') || key.includes('rukola') || key.includes('rukkola') || key.includes('voor') || key.includes('arugula') || key.includes('rocket')) return 'rucola';
    if (key.includes('kapsas') || key.includes('cabbage') || key.includes('brussels')) return 'kapsas';

    if (key.includes('lehtpetersell') || key.includes('juurpetersell') || key.includes('parsley root')) return 'lehtpetersell';
    if (key.includes('petersell') || key.includes('parsley')) return 'petersell';
    if (key.includes('koriander') || key.includes('kinza') || key.includes('coriander') || key.includes('cilantro')) return 'koriander';

    if (key.includes('seller_juur') || key.includes('juurseller') || key.includes('celeriac')) return 'seller_juur';
    if (key.includes('seller_vars') || key.includes('varsseller') || key.includes('seller') || key.includes('celery')) return 'seller_vars';

    if (key.includes('mangold') || key.includes('lehtpeet') || key.includes('chard')) return 'mangold';
    if (key.includes('peet') || key.includes('beet')) return 'peet';

    if (key.includes('porrulauk') || key.includes('porru') || key.includes('leek')) return 'porrulauk';
    if (key.includes('murulauk') || key.includes('chive')) return 'murulauk';
    if (key.includes('kuuslauk') || key.includes('garlic')) return 'kuuslauk';
    if (key.includes('sibul') || key.includes('onion') || key.includes('shallot')) return 'sibul';

    if (key.includes('bataat') || key.includes('maguskartul') || key.includes('sweet potato')) return 'bataat';
    if (key.includes('kartul') || key.includes('potato')) return 'kartul';

    if (key.includes('jalapeno')) return 'jalapeno';
    if (key.includes('habanero')) return 'habanero';
    if (key.includes('tsilli') || key.includes('chili') || key.includes('chilli') || key.includes('cayenne')) return 'tsilli';
    if (key.includes('paprika') || key.includes('maguspipar') || key.includes('pepper')) return 'paprika';

    if (key.includes('baklazaan') || key.includes('eggplant') || key.includes('aubergine')) return 'baklazaan';
    if (key.includes('tomatillo')) return 'tomatillo';
    if (key.includes('pakchoi') || key.includes('pak-choi') || key.includes('pak choi') || key.includes('bok choy')) return 'pakchoi';
    if (key.includes('mizuna')) return 'mizuna';

    if (key.includes('polduba') || key.includes('fava') || key.includes('broad bean')) return 'polduba';
    if (key.includes('aeduba') || key.includes('poosasuba') || key.includes('uba') || key.includes('bean')) return 'aeduba';
    if (key.includes('hernes') || key.includes('pea')) return 'hernes';

    if (key.includes('kurgirohi') || key.includes('borage')) return 'kurgirohi';
    if (key.includes('kurk') || key.includes('cucumber')) return 'kurk';

    if (key.includes('tomat') || key.includes('tomato')) return 'tomat';
    if (key.includes('arbuus') || key.includes('watermelon')) return 'arbuus';
    if (key.includes('melon') || key.includes('kantalupp') || key.includes('cantaloupe')) return 'melon';
    if (key.includes('fuusal') || key.includes('physalis') || key.includes('ground cherry')) return 'fuusal';
    if (key.includes('mais') || key.includes('corn')) return 'mais';

    if (key.includes('porgand') || key.includes('carrot')) return 'porgand';
    if (key.includes('pastinaak') || key.includes('parsnip')) return 'pastinaak';
    if (key.includes('redis') || key.includes('radish')) return 'redis';
    if (key.includes('kaalikas') || key.includes('rutabaga') || key.includes('swede')) return 'kaalikas';
    if (key.includes('naeris') || key.includes('turnip')) return 'naeris';

    if (key.includes('lehtsalat') || key.includes('aedsalat') || key.includes('salat') || key.includes('lettuce')) return 'lehtsalat';
    if (key.includes('spinat') || key.includes('spinach')) return 'spinat';
    if (key.includes('rabarber') || key.includes('rhubarb')) return 'rabarber';
    if (key.includes('spargel') || key.includes('asparagus')) return 'spargel';
    if (key.includes('tatar') || key.includes('buckwheat')) return 'tatar';

    if (key.includes('apteegitill') || key.includes('fennel')) return 'apteegitill';
    if (key.includes('kassimunt') || key.includes('catnip')) return 'kassimunt';
    if (key.includes('basiilik') || key.includes('basil')) return 'basiilik';
    if (key.includes('till') || key.includes('dill')) return 'till';
    if (key.includes('piparmunt') || key.includes('munt') || key.includes('mint')) return 'piparmunt';
    if (key.includes('meliss') || key.includes('lemon balm') || key.includes('balm')) return 'meliss';
    if (key.includes('tuumian') || key.includes('liivatee') || key.includes('thyme')) return 'tuumian';
    if (key.includes('rosmariin') || key.includes('rosemary')) return 'rosmariin';
    if (key.includes('salvei') || key.includes('sage')) return 'salvei';
    if (key.includes('oregano') || key.includes('pune')) return 'oregano';
    if (key.includes('lavendel') || key.includes('lavender')) return 'lavendel';
    if (key.includes('iisop') || key.includes('hyssop')) return 'iisop';
    if (key.includes('varemerohi') || key.includes('comfrey')) return 'varemerohi';
    if (key.includes('leeskputk') || key.includes('lovage')) return 'leeskputk';
    if (key.includes('kikkaputk') || key.includes('angelica')) return 'kikkaputk';

    if (key.includes('mustsorstar') || key.includes('must sostar') || key.includes('blackcurrant')) return 'mustsorstar';
    if (key.includes('punanesorstar') || key.includes('punane sostar') || key.includes('redcurrant') || key.includes('sostar') || key.includes('currant')) return 'punanesorstar';
    if (key.includes('karusmari') || key.includes('tikker') || key.includes('gooseberry')) return 'karusmari';
    if (key.includes('vaarikas') || key.includes('raspberry')) return 'vaarikas';
    if (key.includes('mustikas') || key.includes('blueberry')) return 'mustikas';
    if (key.includes('viinapuu') || key.includes('viinamari') || key.includes('grape')) return 'viinapuu';
    if (key.includes('astelpaju') || key.includes('sea buckthorn') || key.includes('buckthorn')) return 'astelpaju';
    if (key.includes('aroonia') || key.includes('aronia') || key.includes('chokeberry')) return 'aroonia';
    if (key.includes('kuslapuu') || key.includes('honeyberry') || key.includes('haskap')) return 'kuslapuu';
    if (key.includes('ounapuu') || key.includes('oun') || key.includes('apple')) return 'ounapuu';
    if (key.includes('ploomipuu') || key.includes('ploom') || key.includes('plum')) return 'ploomipuu';
    if (key.includes('kirsipuu') || key.includes('kirss') || key.includes('cherry')) return 'kirsipuu';

    if (key.includes('siilkubar') || key.includes('echinacea')) return 'siilkubar';
    if (key.includes('raudrohi') || key.includes('yarrow')) return 'raudrohi';
    if (key.includes('naistepuna') || key.includes('st. john') || key.includes('hypericum')) return 'naistepuna';
    if (key.includes('palderjan') || key.includes('valerian')) return 'palderjan';
    if (key.includes('monarda') || key.includes('bergamot') || key.includes('bee balm')) return 'monarda';
    if (key.includes('mustkoomen') || key.includes('nigella') || key.includes('black cumin')) return 'mustkoomen';
    if (key.includes('saialill') || key.includes('calendula')) return 'saialill';
    if (key.includes('tagetes') || key.includes('peiulill') || key.includes('marigold')) return 'tagetes';
    if (key.includes('mungalill') || key.includes('nasturtium')) return 'mungalill';
    if (key.includes('paevalill') || key.includes('sunflower')) return 'paevalill';
    if (key.includes('kummel') || key.includes('chamomile')) return 'kummel';
    if (key.includes('lill') || key.includes('flower') || key.includes('ois')) return 'saialill';
    if (key.includes('urt') || key.includes('herb')) return 'basiilik';
    if (key.includes('puu') || key.includes('tree') || key.includes('pirn')) return 'ounapuu';
    if (key.includes('mari') || key.includes('berry') || key.includes('poosas')) return 'mustikas';
  }

  // 5. Legacy stored emoji bridge (keeps previously saved custom plants & backups seamless)
  if (plantIcon) {
    if (plantIcon.includes('🍅')) return 'tomat';
    if (plantIcon.includes('🥒')) return 'kurk';
    if (plantIcon.includes('🎃')) return 'korvits';
    if (plantIcon.includes('🫑')) return 'paprika';
    if (plantIcon.includes('🌶')) return 'tsilli';
    if (plantIcon.includes('🍉')) return 'arbuus';
    if (plantIcon.includes('🍈')) return 'melon';
    if (plantIcon.includes('🏮')) return 'fuusal';
    if (plantIcon.includes('🌽')) return 'mais';
    if (plantIcon.includes('🥕')) return 'porgand';
    if (plantIcon.includes('🟣')) return 'peet';
    if (plantIcon.includes('🔴')) return 'redis';
    if (plantIcon.includes('🥔')) return 'kartul';
    if (plantIcon.includes('🍠')) return 'bataat';
    if (plantIcon.includes('🧅')) return 'sibul';
    if (plantIcon.includes('🧄')) return 'kuuslauk';
    if (plantIcon.includes('🥦')) return 'brokoli';
    if (plantIcon.includes('🥬')) return 'lehtsalat';
    if (plantIcon.includes('🥗')) return 'rucola';
    if (plantIcon.includes('🍃')) return 'spinat';
    if (plantIcon.includes('🌾')) return 'spargel';
    if (plantIcon.includes('🫛')) return 'hernes';
    if (plantIcon.includes('🫘')) return 'aeduba';
    if (plantIcon.includes('🌿')) return 'basiilik';
    if (plantIcon.includes('🪻')) return 'lavendel';
    if (plantIcon.includes('🍓')) return 'maasikas';
    if (plantIcon.includes('🍇')) return 'viinapuu';
    if (plantIcon.includes('🍊')) return 'astelpaju';
    if (plantIcon.includes('🫐')) return 'mustikas';
    if (plantIcon.includes('🍒')) return 'kirsipuu';
    if (plantIcon.includes('🍎') || plantIcon.includes('🌳') || plantIcon.includes('🍐')) return 'ounapuu';
    if (plantIcon.includes('🌻')) return 'paevalill';
    if (plantIcon.includes('🌺')) return 'mungalill';
    if (plantIcon.includes('🌼')) return 'saialill';
    if (plantIcon.includes('🌸')) return 'kurgirohi';
  }

  return 'sprout';
}

/**
 * Maps each of the 73 exact PlantLogoKey values to its coarse botanical category
 * for backwards-compatible `data-plant-category` metadata.
 */
export function getLegacyPlantCategory(logoKey: PlantLogoKey): string {
  switch (logoKey) {
    case 'tomat':
    case 'fuusal':
    case 'baklazaan':
    case 'tomatillo':
      return 'tomato';
    case 'kurk':
      return 'cucumber';
    case 'porgand':
    case 'pastinaak':
    case 'lehtpetersell':
      return 'carrot';
    case 'sibul':
    case 'porrulauk':
    case 'murulauk':
      return 'onion';
    case 'kuuslauk':
      return 'garlic';
    case 'kartul':
    case 'bataat':
    case 'seller_juur':
      return 'potato';
    case 'kapsas':
    case 'lehtkapsas':
    case 'brokoli':
    case 'lillkapsas':
    case 'nuikapsas':
    case 'pakchoi':
    case 'mizuna':
      return 'cabbage';
    case 'hernes':
      return 'pea';
    case 'aeduba':
    case 'polduba':
      return 'bean';
    case 'peet':
      return 'beetroot';
    case 'redis':
    case 'kaalikas':
    case 'naeris':
      return 'radish';
    case 'lehtsalat':
    case 'spinat':
    case 'mangold':
    case 'rucola':
    case 'seller_vars':
    case 'rabarber':
    case 'spargel':
    case 'tatar':
      return 'lettuce';
    case 'basiilik':
    case 'piparmunt':
    case 'meliss':
    case 'salvei':
    case 'oregano':
    case 'lavendel':
    case 'iisop':
    case 'varemerohi':
    case 'kassimunt':
      return 'basil';
    case 'till':
    case 'tuumian':
    case 'rosmariin':
    case 'apteegitill':
      return 'dill';
    case 'petersell':
    case 'koriander':
    case 'leeskputk':
    case 'kikkaputk':
      return 'parsley';
    case 'maasikas':
    case 'metsmaasikas':
      return 'strawberry';
    case 'korvits':
    case 'suvikorvits':
    case 'arbuus':
    case 'melon':
    case 'mais':
      return 'pumpkin';
    case 'paprika':
    case 'tsilli':
    case 'jalapeno':
    case 'habanero':
      return 'pepper';
    case 'saialill':
    case 'tagetes':
    case 'kurgirohi':
    case 'mungalill':
    case 'paevalill':
    case 'kummel':
    case 'siilkubar':
    case 'raudrohi':
    case 'naistepuna':
    case 'palderjan':
    case 'monarda':
    case 'mustkoomen':
      return 'flower';
    case 'vaarikas':
    case 'mustsorstar':
    case 'punanesorstar':
    case 'karusmari':
    case 'mustikas':
    case 'viinapuu':
    case 'astelpaju':
    case 'aroonia':
    case 'kuslapuu':
      return 'berry_bush';
    case 'ounapuu':
    case 'ploomipuu':
    case 'kirsipuu':
      return 'fruit_tree';
    case 'sprout':
    default:
      return 'sprout';
  }
}

