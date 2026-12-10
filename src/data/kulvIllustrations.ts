/**
 * Unified KÜLV Nordic botanical field-notebook illustration registry.
 * All 22 assets are 640×480 (landscape 4:3) halo-free RGBA transparent PNGs
 * sharing the #3E5637 forest-green outline, #4F6B45 leaf green, #A9B89A sage,
 * #79634F soil brown, #FFFDF8 off-white, and #E08A3C terracotta palette.
 */

export type KulvIllustrationKey =
  | 'emptyGarden'
  | 'emptyPlants'
  | 'emptyCalendar'
  | 'emptyJournal'
  | 'homeWatering'
  | 'homeGarden'
  | 'homeWeather'
  | 'homeAllDone'
  | 'guideSoilRecipes'
  | 'guideGreenhouse'
  | 'guideHarvest'
  | 'guideBerryBush'
  | 'guideFruitTree'
  | 'guideSeeds'
  | 'guideWaterBarrel'
  | 'guideWinterGarden'
  | 'editorialCompanionGuild'
  | 'editorialHerbalBrews'
  | 'editorialMoonWeather'
  | 'editorialSoilRoots'
  | 'editorialSpringFrost'
  | 'socialShareVignette';

export interface KulvIllustrationAsset {
  readonly key: KulvIllustrationKey;
  readonly src: string;
  readonly width: 640;
  readonly height: 480;
  readonly aspectRatio: '4/3';
  readonly altEt: string;
  readonly altEn: string;
}

/**
 * Subtle dark-mode lift for transparent cutouts with dark #3E5637 outlines
 * resting on deep dark loam (#191F18 / #212920) surfaces—no boxed backdrop.
 */
export const KULV_ILLUSTRATION_DARK_LIFT_CLASS =
  'bg-transparent dark:brightness-[1.12] dark:contrast-[1.04] dark:drop-shadow-[0_3px_10px_rgba(0,0,0,0.45)]';

/**
 * Identifies unified transparent field-notebook cutout assets so shared image frames
 * present them with object-contain breathing room and dark-mode lift instead of cropping.
 */
export function isKulvTransparentCutoutSrc(src: string): boolean {
  return (
    src.startsWith('/assets/kulv-illustrations/') ||
    src.startsWith('/assets/kulv-plates/') ||
    src.startsWith('/assets/yard-botanical/')
  );
}

export const KULV_ILLUSTRATIONS: Record<KulvIllustrationKey, KulvIllustrationAsset> = {
  emptyGarden: {
    key: 'emptyGarden',
    src: '/assets/kulv-illustrations/empty-garden.png',
    width: 640,
    height: 480,
    aspectRatio: '4/3',
    altEt: 'Tühi puitpeenar noorte võrsete ja aialabidaga',
    altEn: 'Timber raised garden bed with young sprouts and hand trowel'
  },
  emptyPlants: {
    key: 'emptyPlants',
    src: '/assets/kulv-illustrations/empty-plants.png',
    width: 640,
    height: 480,
    aspectRatio: '4/3',
    altEt: 'Terrakotapott istiku, leheokste ja luubiga',
    altEn: 'Terracotta seedling pot with botanical leaf sprigs and magnifying glass'
  },
  emptyCalendar: {
    key: 'emptyCalendar',
    src: '/assets/kulv-illustrations/empty-calendar.png',
    width: 640,
    height: 480,
    aspectRatio: '4/3',
    altEt: 'Minimalistlik külvikalender leheväänaga',
    altEn: 'Minimalist sowing calendar grid accented with a leafy vine'
  },
  emptyJournal: {
    key: 'emptyJournal',
    src: '/assets/kulv-illustrations/empty-journal.png',
    width: 640,
    height: 480,
    aspectRatio: '4/3',
    altEt: 'Avatud aiapäevik pliiatsi ja kuivatatud lehega',
    altEn: 'Open garden field notebook with pencil and pressed leaf'
  },
  homeWatering: {
    key: 'homeWatering',
    src: '/assets/kulv-illustrations/home-watering.png',
    width: 640,
    height: 480,
    aspectRatio: '4/3',
    altEt: 'Peenarde ja taimede kastmise illustratsioon',
    altEn: 'Garden watering can nourishing a potted sprout'
  },
  homeGarden: {
    key: 'homeGarden',
    src: '/assets/kulv-illustrations/home-garden.png',
    width: 640,
    height: 480,
    aspectRatio: '4/3',
    altEt: 'Kõrgpeenar võrsete ja seemnetega',
    altEn: 'Raised garden bed with young sprouts and loose seeds'
  },
  homeWeather: {
    key: 'homeWeather',
    src: '/assets/kulv-illustrations/home-weather.png',
    width: 640,
    height: 480,
    aspectRatio: '4/3',
    altEt: 'Ilma, päikese ja vihmapiiskade illustratsioon',
    altEn: 'Nordic weather cloud, warm sun, and rain droplets'
  },
  homeAllDone: {
    key: 'homeAllDone',
    src: '/assets/kulv-illustrations/home-all-done.png',
    width: 640,
    height: 480,
    aspectRatio: '4/3',
    altEt: 'Kõik aiatööd tehtud – võrsuv taim botaanilises raamis',
    altEn: 'Flourishing sprout framed by an open botanical ring'
  },
  guideSoilRecipes: {
    key: 'guideSoilRecipes',
    src: '/assets/kulv-illustrations/guide-soil-recipes.png',
    width: 640,
    height: 480,
    aspectRatio: '4/3',
    altEt: 'Mullaretseptide kauss, aiakühvel, kompost ja istik',
    altEn: 'Soil mixing bowl, hand trowel, compost mounds, and young sprout'
  },
  guideGreenhouse: {
    key: 'guideGreenhouse',
    src: '/assets/kulv-illustrations/guide-greenhouse.png',
    width: 640,
    height: 480,
    aspectRatio: '4/3',
    altEt: 'Põhjamaine kasvuhoone peenarde ja savipotiga',
    altEn: 'Nordic glasshouse with interior beds, seedlings, and terracotta pot'
  },
  guideHarvest: {
    key: 'guideHarvest',
    src: '/assets/kulv-illustrations/guide-harvest.png',
    width: 640,
    height: 480,
    aspectRatio: '4/3',
    altEt: 'Saagikorv porgandi, tomatite ja lehtrohelisega',
    altEn: 'Harvest basket brimming with carrot, tomatoes, and leafy greens'
  },
  guideBerryBush: {
    key: 'guideBerryBush',
    src: '/assets/kulv-illustrations/guide-berry-bush.png',
    width: 640,
    height: 480,
    aspectRatio: '4/3',
    altEt: 'Põhjamaine marjapõõsas küpsete sõstrakobaratega',
    altEn: 'Nordic currant berry bush laden with warm berry clusters'
  },
  guideFruitTree: {
    key: 'guideFruitTree',
    src: '/assets/kulv-illustrations/guide-fruit-tree.png',
    width: 640,
    height: 480,
    aspectRatio: '4/3',
    altEt: 'Viljapuu ja õunad Eesti koduaia viljapuuaias',
    altEn: 'Orchard apple tree bearing ripe autumn apples'
  },
  guideSeeds: {
    key: 'guideSeeds',
    src: '/assets/kulv-illustrations/guide-seeds.png',
    width: 640,
    height: 480,
    aspectRatio: '4/3',
    altEt: 'Seemnekauss, puidust külvikastike ja aiapliiats',
    altEn: 'Ceramic seed-sorting dish, wooden tray with sprout, and garden pencil'
  },
  guideWaterBarrel: {
    key: 'guideWaterBarrel',
    src: '/assets/kulv-illustrations/guide-water-barrel.png',
    width: 640,
    height: 480,
    aspectRatio: '4/3',
    altEt: 'Vihmaveetünn kraani ja langevate vihmapiiskadega',
    altEn: 'Garden rainwater barrel with brass tap, sprouts, and falling droplets'
  },
  guideWinterGarden: {
    key: 'guideWinterGarden',
    src: '/assets/kulv-illustrations/guide-winter-garden.png',
    width: 640,
    height: 480,
    aspectRatio: '4/3',
    altEt: 'Talvine lumekirmega kõrgpeenar, sõrestik ja aiapäevik',
    altEn: 'Winter raised garden bed dusted with snow, trellis, and closed field notebook'
  },
  editorialCompanionGuild: {
    key: 'editorialCompanionGuild',
    src: '/assets/kulv-illustrations/editorial-companion-guild.png',
    width: 640,
    height: 480,
    aspectRatio: '4/3',
    altEt: 'Põhjamaine kõrgpeenar tomati, peiulillede, basiiliku ja tilliga',
    altEn: 'Nordic raised garden bed with companion tomato, marigolds, basil, and dill'
  },
  editorialHerbalBrews: {
    key: 'editorialHerbalBrews',
    src: '/assets/kulv-illustrations/editorial-herbal-brews.png',
    width: 640,
    height: 480,
    aspectRatio: '4/3',
    altEt: 'Keraamiline leotispott puulusika, nõgeselehtede ja põldosjaga',
    altEn: 'Stoneware steeping crock with wooden spoon, nettle leaves, and horsetail stem'
  },
  editorialMoonWeather: {
    key: 'editorialMoonWeather',
    src: '/assets/kulv-illustrations/editorial-moon-weather.png',
    width: 640,
    height: 480,
    aspectRatio: '4/3',
    altEt: 'Kuusirp, pilv, vihmapiisad ja mullast tärkav võrse',
    altEn: 'Crescent moon over cloud, rain droplets, and young seedling emerging from soil'
  },
  editorialSoilRoots: {
    key: 'editorialSoilRoots',
    src: '/assets/kulv-illustrations/editorial-soil-roots.png',
    width: 640,
    height: 480,
    aspectRatio: '4/3',
    altEt: 'Mullakihtide läbilõige juurestiku, huumuse ja vihmaussiga',
    altEn: 'Garden soil cross-section with branching roots, humus layers, and earthworm'
  },
  editorialSpringFrost: {
    key: 'editorialSpringFrost',
    src: '/assets/kulv-illustrations/editorial-spring-frost.png',
    width: 640,
    height: 480,
    aspectRatio: '4/3',
    altEt: 'Katteloori kaaretunnel kevadiste istikute ja öökülmatähtedega',
    altEn: 'Frost-fleece hoop tunnel shielding spring seedlings beneath subtle frost stars'
  },
  socialShareVignette: {
    key: 'socialShareVignette',
    src: '/assets/kulv-illustrations/social-share-vignette.png',
    width: 640,
    height: 480,
    aspectRatio: '4/3',
    altEt: 'Eesti koduaia puitpeenar võrsete, avatud aiapäeviku, ürdiokste ja kühvliga',
    altEn: 'Estonian kitchen garden raised bed with sprouts, open field notebook, herbs, and hand trowel'
  }
};
