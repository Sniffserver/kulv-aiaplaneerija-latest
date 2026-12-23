/**
 * Warm earthy flat botanical palette tokens for all 73 KÜLV plant logos.
 * Uses CSS custom properties with safe hex fallbacks so silhouettes adapt
 * cleanly across Meadow (Light/Dark), Gruvbox, Catppuccin, and print sheets.
 */
export const BOTANICAL_PALETTE = {
  // Foliage & Stems
  leaf: 'var(--kulv-bot-leaf, #527349)',
  leafDeep: 'var(--kulv-bot-leaf-deep, #365032)',
  leafBright: 'var(--kulv-bot-leaf-bright, #76995C)',
  sage: 'var(--kulv-bot-sage, #9BB08A)',
  sagePale: 'var(--kulv-bot-sage-pale, #C8D6B9)',
  blueGreen: 'var(--kulv-bot-blue-green, #5C7D72)',
  stem: 'var(--kulv-bot-stem, #435C3B)',

  // Earth, Soil & Wood
  soil: 'var(--kulv-bot-soil, #8C6E52)',
  soilDeep: 'var(--kulv-bot-soil-deep, #634B37)',
  soilLight: 'var(--kulv-bot-soil-light, #B89977)',

  // Warm Terracotta, Ochre & Honey
  terra: 'var(--kulv-bot-terra, #D9793B)',
  terraDeep: 'var(--kulv-bot-terra-deep, #B05626)',
  ochre: 'var(--kulv-bot-ochre, #E3AD42)',
  ochreLight: 'var(--kulv-bot-ochre-light, #F4D37B)',
  amber: 'var(--kulv-bot-amber, #CC8B2D)',

  // Heirloom Reds, Berries & Plums
  berry: 'var(--kulv-bot-berry, #C44D3D)',
  berryDeep: 'var(--kulv-bot-berry-deep, #943228)',
  rose: 'var(--kulv-bot-rose, #D47A76)',
  plum: 'var(--kulv-bot-plum, #7E4863)',
  plumDeep: 'var(--kulv-bot-plum-deep, #572D45)',
  plumLight: 'var(--kulv-bot-plum-light, #A8748E)',

  // Berries & Blossoms (Indigo, Lavender, Sky)
  indigo: 'var(--kulv-bot-indigo, #4B5B7D)',
  indigoDeep: 'var(--kulv-bot-indigo-deep, #323D59)',
  lavender: 'var(--kulv-bot-lavender, #8D7AA8)',
  sky: 'var(--kulv-bot-sky, #6D8EB3)',

  // Cream, Parchment & Highlights
  cream: 'var(--kulv-bot-cream, #F2E7D3)',
  creamWarm: 'var(--kulv-bot-cream-warm, #E3D1B4)',
  ivory: 'var(--kulv-bot-ivory, #FBF6EC)',
  ink: 'var(--kulv-bot-ink, #2E3D29)',
} as const;

export type PlantLogoKey =
  // Group A: Fruiting Vegetables & Grain (14)
  | 'tomat'
  | 'kurk'
  | 'suvikorvits'
  | 'korvits'
  | 'paprika'
  | 'tsilli'
  | 'baklazaan'
  | 'tomatillo'
  | 'jalapeno'
  | 'habanero'
  | 'arbuus'
  | 'melon'
  | 'fuusal'
  | 'mais'
  // Group B: Roots, Tubers & Alliums (14)
  | 'porgand'
  | 'peet'
  | 'redis'
  | 'kartul'
  | 'bataat'
  | 'sibul'
  | 'kuuslauk'
  | 'porrulauk'
  | 'murulauk'
  | 'pastinaak'
  | 'seller_juur'
  | 'lehtpetersell'
  | 'kaalikas'
  | 'naeris'
  // Group C: Brassicas, Leafy Greens & Stalks (15 — lehtsalat also serves 'salat' alias)
  | 'kapsas'
  | 'lehtkapsas'
  | 'brokoli'
  | 'lillkapsas'
  | 'nuikapsas'
  | 'pakchoi'
  | 'mizuna'
  | 'lehtsalat'
  | 'spinat'
  | 'mangold'
  | 'rucola'
  | 'seller_vars'
  | 'rabarber'
  | 'spargel'
  | 'tatar'
  // Group D: Legumes, Culinary & Medicinal Leaf Herbs (20)
  | 'hernes'
  | 'aeduba'
  | 'polduba'
  | 'basiilik'
  | 'till'
  | 'petersell'
  | 'koriander'
  | 'piparmunt'
  | 'meliss'
  | 'tuumian'
  | 'rosmariin'
  | 'salvei'
  | 'oregano'
  | 'lavendel'
  | 'iisop'
  | 'varemerohi'
  | 'leeskputk'
  | 'kikkaputk'
  | 'kassimunt'
  | 'apteegitill'
  // Group E: Berries & Orchard Fruit (14)
  | 'maasikas'
  | 'metsmaasikas'
  | 'vaarikas'
  | 'mustsorstar'
  | 'punanesorstar'
  | 'karusmari'
  | 'mustikas'
  | 'viinapuu'
  | 'astelpaju'
  | 'aroonia'
  | 'kuslapuu'
  | 'ounapuu'
  | 'ploomipuu'
  | 'kirsipuu'
  // Group F: Medicinal Blossoms, Companion Flowers & Fallback Sprout (13)
  | 'saialill'
  | 'tagetes'
  | 'kurgirohi'
  | 'mungalill'
  | 'paevalill'
  | 'kummel'
  | 'siilkubar'
  | 'raudrohi'
  | 'naistepuna'
  | 'palderjan'
  | 'monarda'
  | 'mustkoomen'
  | 'sprout';
