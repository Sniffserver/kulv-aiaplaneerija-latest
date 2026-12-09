export type HerbariumPlateId =
  | 'homeHero'
  | 'plantLibrary'
  | 'journalFieldbook'
  | 'plantClinic'
  | 'sowingAlmanac'
  | 'blogAlmanac'
  | 'landingShowcase';

export interface HerbariumPlateAsset {
  id: HerbariumPlateId;
  src: string;
  width: 640;
  height: 480;
  aspectRatio: '4/3';
  plateNumberEt: string;
  plateNumberEn: string;
  captionEt: string;
  captionEn: string;
  altEt: string;
  altEn: string;
}

export const HERBARIUM_PLATES: Record<HerbariumPlateId, HerbariumPlateAsset> = {
  homeHero: {
    id: 'homeHero',
    src: '/assets/kulv-plates/plate-home-hero.png',
    width: 640,
    height: 480,
    aspectRatio: '4/3',
    plateNumberEt: 'Tahvel I',
    plateNumberEn: 'Plate I',
    captionEt: 'Kevadine külvileht · taimed ja tööriistad',
    captionEn: 'Seasonal sowing folio · seedlings & hand trowel',
    altEt:
      'Põhjamaine botaaniline märkmikuillustratsioon savipotis tomatitaimede, hernevõrse ja istutuskühvliga.',
    altEn:
      'Nordic botanical field-notebook illustration of potted tomato seedlings, climbing pea tendril, and garden hand trowel.'
  },
  plantLibrary: {
    id: 'plantLibrary',
    src: '/assets/kulv-plates/plate-plant-library.png',
    width: 640,
    height: 480,
    aspectRatio: '4/3',
    plateNumberEt: 'Tahvel II',
    plateNumberEn: 'Plate II',
    captionEt: 'Põhjamaised pärandsordid · porgand, tomat, till ja küüslauk',
    captionEn: 'Nordic heirloom specimens · carrot, tomato, dill & garlic',
    altEt:
      'Põhjamaine botaaniline illustratsioon porgandi, tomatikobara, küüslaugu ja tillioksaga.',
    altEn:
      'Nordic botanical field-notebook study depicting a leafy carrot, twin vine tomatoes, garlic bulb, and feathery dill sprig.'
  },
  journalFieldbook: {
    id: 'journalFieldbook',
    src: '/assets/kulv-plates/plate-journal-fieldbook.png',
    width: 640,
    height: 480,
    aspectRatio: '4/3',
    plateNumberEt: 'Tahvel III',
    plateNumberEn: 'Plate III',
    captionEt: 'Aiapäeviku ja saagikoristuse märkmed',
    captionEn: 'Harvest basket & botanical fieldbook study',
    altEt:
      'Põhjamaine botaaniline illustratsioon punutud saagikorvist ürtide ja redistega, nöörirullist, aiakääridest ja pressitud lehest.',
    altEn:
      'Nordic botanical field-notebook illustration of a woven harvest basket filled with herbs and radishes, twine spool, pruning shears, and a pressed leaf.'
  },
  plantClinic: {
    id: 'plantClinic',
    src: '/assets/kulv-plates/plate-plant-clinic.png',
    width: 640,
    height: 480,
    aspectRatio: '4/3',
    plateNumberEt: 'Tahvel IV',
    plateNumberEn: 'Plate IV',
    captionEt: 'Leheanatoomia ja taime tervise vaatlus',
    captionEn: 'Foliar venation & botanical health study',
    altEt:
      'Põhjamaine botaaniline joonistus rohelisest taimest, juurestikust, kastepiisast ja vaatlusluubist.',
    altEn:
      'Nordic botanical field-notebook health study of a veined garden stem with roots, morning dew droplet, and magnifying glass.'
  },
  sowingAlmanac: {
    id: 'sowingAlmanac',
    src: '/assets/kulv-plates/plate-sowing-almanac.png',
    width: 640,
    height: 480,
    aspectRatio: '4/3',
    plateNumberEt: 'Tahvel V',
    plateNumberEn: 'Plate V',
    captionEt: 'Külviaja almanahh · seemned, võrsed ja külvipulk',
    captionEn: 'Seasonal sowing almanac · seeds, sprouts & wooden dibber',
    altEt:
      'Põhjamaine botaaniline illustratsioon puidust külvipulgast, noortest võrsetest, seemnetest ja hooajarattast.',
    altEn:
      'Nordic botanical field-notebook illustration featuring a wooden planting dibber, young sprouts, loose seeds, and a minimalist seasonal wheel.'
  },
  blogAlmanac: {
    id: 'blogAlmanac',
    src: '/assets/kulv-plates/plate-blog-almanac.svg',
    width: 640,
    height: 480,
    aspectRatio: '4/3',
    plateNumberEt: 'Tahvel VI',
    plateNumberEn: 'Plate VI',
    captionEt: 'Põhjamaine aia-almanahh · niidutaimed ja mullaläbilõige',
    captionEn: 'Nordic field almanac · pressed meadow herbs & soil study',
    altEt:
      'Põhjamaine botaaniline illustratsioon avatud aiamärkmikust, pressitud niidulillest ja mulla juurestiku läbilõikest.',
    altEn:
      'Nordic botanical field-notebook illustration showing an open linen gardener almanac, pressed meadow blossom, and a loamy soil root cross-section.'
  },
  landingShowcase: {
    id: 'landingShowcase',
    src: '/assets/kulv-plates/plate-landing-showcase.png',
    width: 640,
    height: 480,
    aspectRatio: '4/3',
    plateNumberEt: 'Tahvel VII',
    plateNumberEn: 'Plate VII',
    captionEt: 'Eesti koduaed · kõrgpeenrad, klaaskasvuhoone ja kased',
    captionEn: 'Estonian kitchen garden · raised beds, glasshouse & birches',
    altEt:
      'Põhjamaine botaaniline illustratsioon Eesti koduaiast puidust kõrgpeenarde, klaaskasvuhoone, savipoti ja kaseokstega.',
    altEn:
      'Nordic botanical field-notebook vignette of an Estonian kitchen garden with timber raised beds, peaked glasshouse, terracotta pot, and birch branches.'
  }
};
