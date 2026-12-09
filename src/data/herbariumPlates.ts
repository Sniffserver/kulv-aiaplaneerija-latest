import homeHeroPlateUrl from '../assets/images/herbarium_home_hero_1796809385522.jpg';
import plantLibraryPlateUrl from '../assets/images/herbarium_plant_library_1796809385856.jpg';
import journalFieldbookPlateUrl from '../assets/images/herbarium_journal_fieldbook_1796809386944.jpg';
import plantClinicPlateUrl from '../assets/images/herbarium_plant_clinic_1796809386476.jpg';

export type HerbariumPlateId = 'homeHero' | 'plantLibrary' | 'journalFieldbook' | 'plantClinic';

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
  }
};
