import kulvDailyWreathUrl from '../assets/images/kulv_daily_wreath_1797545295452.webp';
import kulvEstonianWeatherUrl from '../assets/images/kulv_estonian_weather_1797545295761.webp';
import kulvGardenSproutsUrl from '../assets/images/kulv_garden_sprouts_1797545296457.webp';
import kulvFieldNotebookUrl from '../assets/images/kulv_field_notebook_1797545297515.webp';

export type OrganicBotanicalArtKey =
  | 'dailyWreath'
  | 'estonianWeather'
  | 'gardenSprouts'
  | 'fieldNotebook';

export interface OrganicBotanicalArtAsset {
  readonly key: OrganicBotanicalArtKey;
  readonly src: string;
  readonly aspectRatio: '4/3' | '16/9';
  readonly altEt: string;
  readonly altEn: string;
}

/**
 * Bespoke Nordic botanical watercolor-and-ink illustrations harmonized with
 * KÜLV's warm parchment (#F7F1E8), sage forest (#4F6B45), and terracotta (#E08A3C) aesthetic.
 */
export const ORGANIC_BOTANICAL_ART: Record<OrganicBotanicalArtKey, OrganicBotanicalArtAsset> = {
  dailyWreath: {
    key: 'dailyWreath',
    src: kulvDailyWreathUrl,
    aspectRatio: '4/3',
    altEt: 'Põhjamaine botaaniline pärg ürtidest, sõnajalgadest, kummelist ja saialillest',
    altEn: 'Nordic botanical wreath of herb sprigs, fern fronds, chamomile, and calendula'
  },
  estonianWeather: {
    key: 'estonianWeather',
    src: kulvEstonianWeatherUrl,
    aspectRatio: '16/9',
    altEt: 'Eesti koduaia horisont hommikupäikese, pilvede, tilliõisikute ja salveilehtedega',
    altEn: 'Estonian kitchen garden horizon beneath soft clouds with dill umbels and sage leaves'
  },
  gardenSprouts: {
    key: 'gardenSprouts',
    src: kulvGardenSproutsUrl,
    aspectRatio: '4/3',
    altEt: 'Puidust kõrgpeenar noorte võrsete, kühvli ja savipotiga',
    altEn: 'Timber raised garden bed with young seedlings, hand trowel, and terracotta pot'
  },
  fieldNotebook: {
    key: 'fieldNotebook',
    src: kulvFieldNotebookUrl,
    aspectRatio: '4/3',
    altEt: 'Avatud linane aiapäevik kuivatatud ürtide, saagikorvi ja pliiatsiga',
    altEn: 'Open linen garden field notebook with pressed herbs, harvest basket, and wooden pencil'
  }
};
