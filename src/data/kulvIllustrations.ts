/**
 * Unified KÜLV Nordic botanical field-notebook illustration registry.
 * All assets are 640×480 (landscape 4:3) halo-free RGBA transparent PNGs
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
  | 'homeAllDone';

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
  }
};
