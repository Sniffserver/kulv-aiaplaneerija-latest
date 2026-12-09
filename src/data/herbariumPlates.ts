import homeHeroPlateUrl from '../assets/images/herbarium_home_hero_1796809385522.jpg';
import plantLibraryPlateUrl from '../assets/images/herbarium_plant_library_1796809385856.jpg';
import journalFieldbookPlateUrl from '../assets/images/herbarium_journal_fieldbook_1796809386944.jpg';
import plantClinicPlateUrl from '../assets/images/herbarium_plant_clinic_1796809386476.jpg';
import sowingAlmanacPlateUrl from '../assets/images/herbarium_sowing_almanac_1796810647026.jpg';
import blogAlmanacPlateUrl from '../assets/images/herbarium_blog_almanac_1796810646884.jpg';
import landingPanoramaPlateUrl from '../assets/images/herbarium_landing_panorama_1796810648056.jpg';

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
  aspectRatio: '16/9' | '4/3';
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
    src: homeHeroPlateUrl,
    aspectRatio: '16/9',
    plateNumberEt: 'Tahvel I',
    plateNumberEn: 'Plate I',
    captionEt: 'Kevadine külvileht · taimed ja tööriistad',
    captionEn: 'Seasonal sowing folio · seedlings & brass trowel',
    altEt:
      'Botaaniline herbaariumitahvel savipotis tomatitaimede, hernevõrsete ja vaskse istutuskühvliga soojal arhiivipaberil.',
    altEn:
      'Botanical herbarium plate illustrating potted tomato seedlings, climbing pea tendrils, and a brass hand trowel on warm archival paper.'
  },
  plantLibrary: {
    id: 'plantLibrary',
    src: plantLibraryPlateUrl,
    aspectRatio: '16/9',
    plateNumberEt: 'Tahvel II',
    plateNumberEn: 'Plate II',
    captionEt: 'Põhjamaised pärandsordid · tomat, porgand, till ja küüslauk',
    captionEn: 'Nordic heirloom specimens · tomato, carrot, dill & garlic',
    altEt:
      'Botaaniline herbaariumi näidistahvel tomatikobara, sulelise porgandi, õitseva tilli ja küüslauguga kreemikal paberil.',
    altEn:
      'Archival botanical specimen plate depicting heirloom tomatoes on the vine, a feathery carrot, flowering dill umbel, and garlic bulb.'
  },
  journalFieldbook: {
    id: 'journalFieldbook',
    src: journalFieldbookPlateUrl,
    aspectRatio: '16/9',
    plateNumberEt: 'Tahvel III',
    plateNumberEn: 'Plate III',
    captionEt: 'Aiapäeviku ja saagikoristuse märkmed',
    captionEn: 'Harvest basket & botanical fieldbook study',
    altEt:
      'Akvarell- ja tušijoonistus punutud saagikorvist rediste ja ürtidega, nöörirullist, aiakääridest ja pressitud lehtedest.',
    altEn:
      'Watercolor and ink botanical study of a woven harvest basket filled with radishes and herbs, linen twine, brass shears, and pressed leaves.'
  },
  plantClinic: {
    id: 'plantClinic',
    src: plantClinicPlateUrl,
    aspectRatio: '4/3',
    plateNumberEt: 'Tahvel IV',
    plateNumberEn: 'Plate IV',
    captionEt: 'Leheanatoomia ja taime tervise vaatlus',
    captionEn: 'Foliar venation & botanical health study',
    altEt:
      'Teaduslik botaaniline joonistus hommikukastega rohelisest lehest, leheroodudest ja juurestikust arhiivipaberil.',
    altEn:
      'Scientific botanical anatomy illustration of a dew-kissed green leaf showing fine venation, stem, and delicate root structure.'
  },
  sowingAlmanac: {
    id: 'sowingAlmanac',
    src: sowingAlmanacPlateUrl,
    aspectRatio: '16/9',
    plateNumberEt: 'Tahvel V',
    plateNumberEn: 'Plate V',
    captionEt: 'Külviaja almanahh · seemnepakid, idud ja külvipulk',
    captionEn: 'Seasonal sowing almanac · linen seed packets & dibber',
    altEt:
      'Botaaniline akvarell- ja tušijoonistus linastest seemnepakkidest, vaskse külvipulgast, herne- ja porgandivõrsetest ning hooajakompassist kreemikal arhiivipaberil.',
    altEn:
      'Botanical watercolor and ink plate featuring linen seed packets, a brass planting dibber, tender pea and carrot sprouts, and a phenology compass on warm archival paper.'
  },
  blogAlmanac: {
    id: 'blogAlmanac',
    src: blogAlmanacPlateUrl,
    aspectRatio: '16/9',
    plateNumberEt: 'Tahvel VI',
    plateNumberEn: 'Plate VI',
    captionEt: 'Põhjamaine aia-almanahh · niidutaimed ja mullaläbilõige',
    captionEn: 'Nordic field almanac · pressed meadow herbs & soil study',
    altEt:
      'Botaaniline herbaariumijoonistus avatud aiamärkmikust, saialillest, raudrohust, kummelist ja mulla juurestiku läbilõikest sulepeaga.',
    altEn:
      'Botanical herbarium plate showing an open linen gardener almanac, pressed calendula, yarrow, chamomile, a loamy soil root cross-section, and a brass nib pen.'
  },
  landingShowcase: {
    id: 'landingShowcase',
    src: landingPanoramaPlateUrl,
    aspectRatio: '16/9',
    plateNumberEt: 'Tahvel VII',
    plateNumberEn: 'Plate VII',
    captionEt: 'Eesti koduaed · kõrgpeenrad, klaaskasvuhoone ja kased',
    captionEn: 'Estonian kitchen garden · raised beds, glasshouse & birches',
    altEt:
      'Botaaniline akvarell- ja tušipanoraam Eesti koduaiast puidust kõrgpeenarde, tomatitaimede, tilli, ronivate ubade ja klaaskasvuhoonega kaskede vahel.',
    altEn:
      'Botanical watercolor and sepia ink panorama of an Estonian kitchen garden with timber raised beds, heirloom tomatoes, dill, climbing beans, and a glass greenhouse framed by birch trees.'
  }
};
