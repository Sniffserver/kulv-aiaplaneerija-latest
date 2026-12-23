import { Plant } from '../types';
import rawPlants from '../assets/data/plants.json';

// English translations and agronomy metadata mapping for Nordic plants
const PLANT_METADATA_EXTENSIONS: Record<
  string,
  {
    nameEn: string;
    hardinessZone?: string;
    targetPh?: string;
    soilPreference?: string;
    optimalSow?: string;
    optimalPlantOut?: string;
    optimalHarvest?: string;
    prickOutDaysAfterSow?: number;
    isGreenhouseCrop?: boolean;
    isMedicinalHerb?: boolean;
  }
> = {
  tomat: {
    nameEn: 'Tomato',
    hardinessZone: 'Zone 4-8 (greenhouse/protected)',
    targetPh: '6.0–6.8',
    soilPreference: 'Rikkalik kompostimuld, kergelt happeline',
    optimalSow: '03-15',
    optimalPlantOut: '05-20',
    optimalHarvest: '08-01'
  },
  kurk: {
    nameEn: 'Cucumber',
    hardinessZone: 'Zone 4-7 (warm bed/greenhouse)',
    targetPh: '5.8–6.8',
    soilPreference: 'Soe huumusrikas kõdumuld, niiske',
    optimalSow: '04-15',
    optimalPlantOut: '05-25',
    optimalHarvest: '07-15'
  },
  porgand: {
    nameEn: 'Carrot',
    hardinessZone: 'Zone 3-9 (very hardy)',
    targetPh: '6.0–6.8',
    soilPreference: 'Sügav liivsavimuld ilma kivideta',
    optimalSow: '04-20',
    optimalPlantOut: '04-20',
    optimalHarvest: '08-15'
  },
  sibul: {
    nameEn: 'Onion',
    hardinessZone: 'Zone 3-8 (hardy)',
    targetPh: '6.2–7.0',
    soilPreference: 'Hea drenaažiga liivsavi, mitte värske sõnnik',
    optimalSow: '05-05',
    optimalPlantOut: '05-05',
    optimalHarvest: '08-25'
  },
  kuuslauk: {
    nameEn: 'Garlic',
    hardinessZone: 'Zone 3-8 (winter hardy to -30°C)',
    targetPh: '6.0–7.0',
    soilPreference: 'Toitainerikas kobe aiamuld',
    optimalSow: '09-25',
    optimalPlantOut: '09-25',
    optimalHarvest: '07-25'
  },
  hernes: {
    nameEn: 'Garden Pea',
    hardinessZone: 'Zone 2-8 (cold hardy)',
    targetPh: '6.0–7.5',
    soilPreference: 'Kergem aiamuld, ei vaja liigset lämmastikku',
    optimalSow: '04-15',
    optimalPlantOut: '04-15',
    optimalHarvest: '07-01'
  },
  peet: {
    nameEn: 'Beetroot',
    hardinessZone: 'Zone 3-8 (hardy)',
    targetPh: '6.5–7.5',
    soilPreference: 'Huumusrikas liivsavi, boorivajadus',
    optimalSow: '05-01',
    optimalPlantOut: '05-01',
    optimalHarvest: '08-20'
  },
  suvikorvits: {
    nameEn: 'Zucchini / Courgette',
    hardinessZone: 'Zone 4-8',
    targetPh: '6.0–7.5',
    soilPreference: 'Väga toitainerikas kompostipeenar',
    optimalSow: '04-20',
    optimalPlantOut: '05-25',
    optimalHarvest: '07-20'
  },
  korvits: {
    nameEn: 'Pumpkin / Winter Squash',
    hardinessZone: 'Zone 4-8',
    targetPh: '6.0–7.0',
    soilPreference: 'Soe kompostihunnik või kõdumuld',
    optimalSow: '04-20',
    optimalPlantOut: '05-25',
    optimalHarvest: '09-15'
  },
  kartul: {
    nameEn: 'Potato',
    hardinessZone: 'Zone 3-8',
    targetPh: '5.0–6.0',
    soilPreference: 'Kobe kergelt happeline muld, ei talu liialt lupja',
    optimalSow: '05-05',
    optimalPlantOut: '05-05',
    optimalHarvest: '08-20'
  },
  lehtsalat: {
    nameEn: 'Leaf Lettuce',
    hardinessZone: 'Zone 3-8 (frost tolerant)',
    targetPh: '6.0–7.0',
    soilPreference: 'Niiske jahe huumusmuld',
    optimalSow: '04-25',
    optimalPlantOut: '05-10',
    optimalHarvest: '06-15'
  },
  salat: {
    nameEn: 'Leaf Lettuce',
    hardinessZone: 'Zone 3-8 (frost tolerant)',
    targetPh: '6.0–7.0',
    soilPreference: 'Niiske jahe huumusmuld',
    optimalSow: '04-25',
    optimalPlantOut: '05-10',
    optimalHarvest: '06-15'
  },
  spinat: {
    nameEn: 'Spinach',
    hardinessZone: 'Zone 2-8 (very cold hardy)',
    targetPh: '6.5–7.5',
    soilPreference: 'Niiske jahe toitainerikas muld',
    optimalSow: '04-10',
    optimalPlantOut: '04-10',
    optimalHarvest: '05-25'
  },
  redis: {
    nameEn: 'Radish',
    hardinessZone: 'Zone 2-8 (quick cool season)',
    targetPh: '6.0–7.0',
    soilPreference: 'Kobe niiske liivsavi',
    optimalSow: '04-15',
    optimalPlantOut: '04-15',
    optimalHarvest: '05-25'
  },
  kapsas: {
    nameEn: 'White Cabbage',
    hardinessZone: 'Zone 3-8',
    targetPh: '6.5–7.5',
    soilPreference: 'Raske savimuld rohke lubjaga (kapsanuutri vastu)',
    optimalSow: '03-25',
    optimalPlantOut: '05-15',
    optimalHarvest: '09-15'
  },
  lehtkapsas: {
    nameEn: 'Kale',
    hardinessZone: 'Zone 2-9 (survives snow & -15°C)',
    targetPh: '6.5–7.5',
    soilPreference: 'Lubjarikas jahe muld',
    optimalSow: '04-15',
    optimalPlantOut: '05-20',
    optimalHarvest: '10-15'
  },
  brokoli: {
    nameEn: 'Broccoli',
    hardinessZone: 'Zone 3-8',
    targetPh: '6.0–7.0',
    soilPreference: 'Toitainerikas niiske aiamuld',
    optimalSow: '04-01',
    optimalPlantOut: '05-15',
    optimalHarvest: '07-25'
  },
  lillkapsas: {
    nameEn: 'Cauliflower',
    hardinessZone: 'Zone 3-8',
    targetPh: '6.5–7.2',
    soilPreference: 'Kõrge niiskus ja rikkalik toitainesisaldus',
    optimalSow: '03-25',
    optimalPlantOut: '05-15',
    optimalHarvest: '07-30'
  },
  kaalikas: {
    nameEn: 'Rutabaga / Swede',
    hardinessZone: 'Zone 2-8 (classic Nordic staple)',
    targetPh: '6.0–7.0',
    soilPreference: 'Raskem jahedam saviliivmuld',
    optimalSow: '05-10',
    optimalPlantOut: '05-10',
    optimalHarvest: '09-30'
  },
  naeris: {
    nameEn: 'Turnip',
    hardinessZone: 'Zone 2-8',
    targetPh: '6.0–7.0',
    soilPreference: 'Kobe jahe aiamuld',
    optimalSow: '05-01',
    optimalPlantOut: '05-01',
    optimalHarvest: '07-15'
  },
  aeduba: {
    nameEn: 'Bush Bean',
    hardinessZone: 'Zone 4-8',
    targetPh: '6.0–7.0',
    soilPreference: 'Soe kerge aiamuld, ei talu külma',
    optimalSow: '05-10',
    optimalPlantOut: '06-01',
    optimalHarvest: '08-01'
  },
  polduba: {
    nameEn: 'Fava Bean / Broad Bean',
    hardinessZone: 'Zone 2-8 (classic Estonian food)',
    targetPh: '6.0–7.5',
    soilPreference: 'Raskem niiske savimuld',
    optimalSow: '04-15',
    optimalPlantOut: '04-15',
    optimalHarvest: '07-25'
  },
  paprika: {
    nameEn: 'Sweet Pepper',
    hardinessZone: 'Zone 5-8 (greenhouse)',
    targetPh: '6.0–6.8',
    soilPreference: 'Soe ja kohev kompostimuld',
    optimalSow: '03-01',
    optimalPlantOut: '05-25',
    optimalHarvest: '08-15'
  },
  porrulauk: {
    nameEn: 'Leek',
    hardinessZone: 'Zone 3-8 (hardy, stays till winter)',
    targetPh: '6.5–7.0',
    soilPreference: 'Sügavalt haritud rammus muld',
    optimalSow: '03-10',
    optimalPlantOut: '05-15',
    optimalHarvest: '10-01'
  },
  pastinaak: {
    nameEn: 'Parsnip',
    hardinessZone: 'Zone 2-8 (sweetens after frost)',
    targetPh: '6.0–7.0',
    soilPreference: 'Väga sügav kivideta liivsavimuld',
    optimalSow: '04-15',
    optimalPlantOut: '04-15',
    optimalHarvest: '10-15'
  },
  rabarber: {
    nameEn: 'Rhubarb',
    hardinessZone: 'Zone 2-8 (perennial)',
    targetPh: '5.5–6.8',
    soilPreference: 'Sügav toitainerikas püsiv kasvukoht',
    optimalSow: '05-01',
    optimalPlantOut: '05-01',
    optimalHarvest: '05-20'
  },
  spargel: {
    nameEn: 'Asparagus',
    hardinessZone: 'Zone 3-8 (perennial)',
    targetPh: '6.5–7.5',
    soilPreference: 'Liivakas hästi dreenitud sügav muld',
    optimalSow: '04-20',
    optimalPlantOut: '05-15',
    optimalHarvest: '05-15'
  },
  mais: {
    nameEn: 'Sweet Corn',
    hardinessZone: 'Zone 4-8',
    targetPh: '6.0–6.8',
    soilPreference: 'Soe kiiresti soojenev muld rohke lämmastikuga',
    optimalSow: '04-25',
    optimalPlantOut: '06-01',
    optimalHarvest: '08-25'
  },
  basiilik: {
    nameEn: 'Sweet Basil',
    hardinessZone: 'Zone 5-9 (tender annual)',
    targetPh: '6.0–7.0',
    soilPreference: 'Kobe soe kompostmuld',
    optimalSow: '03-25',
    optimalPlantOut: '06-01',
    optimalHarvest: '07-01'
  },
  till: {
    nameEn: 'Dill',
    hardinessZone: 'Zone 3-8 (Nordic herb staple)',
    targetPh: '5.8–7.0',
    soilPreference: 'Niiske kerge aiamuld',
    optimalSow: '04-20',
    optimalPlantOut: '04-20',
    optimalHarvest: '06-01'
  },
  petersell: {
    nameEn: 'Parsley',
    hardinessZone: 'Zone 3-8 (biennial, winter hardy)',
    targetPh: '6.0–7.0',
    soilPreference: 'Sügav niiske aiamuld',
    optimalSow: '04-15',
    optimalPlantOut: '04-15',
    optimalHarvest: '06-20'
  },
  piparmunt: {
    nameEn: 'Peppermint',
    hardinessZone: 'Zone 3-8 (vigorous perennial)',
    targetPh: '6.0–7.0',
    soilPreference: 'Niiske poolvarjuline huumusmuld',
    optimalSow: '05-01',
    optimalPlantOut: '05-01',
    optimalHarvest: '06-15'
  },
  tuumian: {
    nameEn: 'Thyme',
    hardinessZone: 'Zone 4-8 (evergreen perennial)',
    targetPh: '6.5–8.0',
    soilPreference: 'Kuiv lubjarikas kivine liivmuld',
    optimalSow: '04-01',
    optimalPlantOut: '05-15',
    optimalHarvest: '06-15'
  },
  rosmariin: {
    nameEn: 'Rosemary',
    hardinessZone: 'Zone 7 (pot herb in Estonia)',
    targetPh: '6.0–7.5',
    soilPreference: 'Kuiv hästi dreenitud liivsavimuld',
    optimalSow: '03-01',
    optimalPlantOut: '05-25',
    optimalHarvest: '06-15'
  },
  maasikas: {
    nameEn: 'Garden Strawberry',
    hardinessZone: 'Zone 3-8 (perennial)',
    targetPh: '5.5–6.5',
    soilPreference: 'Kergelt happeline huumusrikas liivsavi',
    optimalSow: '05-15',
    optimalPlantOut: '05-15',
    optimalHarvest: '06-25'
  },
  vaarikas: {
    nameEn: 'Raspberry',
    hardinessZone: 'Zone 3-8 (perennial)',
    targetPh: '5.8–6.5',
    soilPreference: 'Toitainerikas niiske, rohke multšiga',
    optimalSow: '05-01',
    optimalPlantOut: '05-01',
    optimalHarvest: '07-15'
  },
  mustsorstar: {
    nameEn: 'Blackcurrant',
    hardinessZone: 'Zone 2-8 (hardy Nordic bush)',
    targetPh: '6.0–7.0',
    soilPreference: 'Rammus niiske saviliivmuld',
    optimalSow: '05-01',
    optimalPlantOut: '05-01',
    optimalHarvest: '07-20'
  },
  punanesorstar: {
    nameEn: 'Redcurrant',
    hardinessZone: 'Zone 2-8 (hardy Nordic bush)',
    targetPh: '6.0–7.0',
    soilPreference: 'Toitainerikas parasniiske aiamuld',
    optimalSow: '05-01',
    optimalPlantOut: '05-01',
    optimalHarvest: '07-15'
  },
  karusmari: {
    nameEn: 'Gooseberry',
    hardinessZone: 'Zone 3-8',
    targetPh: '6.0–6.8',
    soilPreference: 'Õhurikas saviliivmuld',
    optimalSow: '05-01',
    optimalPlantOut: '05-01',
    optimalHarvest: '07-25'
  },
  mustikas: {
    nameEn: 'Northern Highbush Blueberry',
    hardinessZone: 'Zone 3-7 (acid peat lover)',
    targetPh: '4.2–4.8',
    soilPreference: 'Hapu rabaturvas, männikoor, liiv',
    optimalSow: '05-01',
    optimalPlantOut: '05-01',
    optimalHarvest: '08-01'
  },
  ounapuu: {
    nameEn: 'Apple Tree',
    hardinessZone: 'Zone 3-8 (Estonian heritage fruit)',
    targetPh: '6.0–6.8',
    soilPreference: 'Sügav vett läbilaskev viljakas saviliivmuld',
    optimalSow: '05-01',
    optimalPlantOut: '05-01',
    optimalHarvest: '09-10'
  },
  ploomipuu: {
    nameEn: 'Plum Tree',
    hardinessZone: 'Zone 4-8',
    targetPh: '6.0–7.0',
    soilPreference: 'Soe lubjarikas saviliivmuld',
    optimalSow: '05-01',
    optimalPlantOut: '05-01',
    optimalHarvest: '08-25'
  },
  kirsipuu: {
    nameEn: 'Sour / Sweet Cherry Tree',
    hardinessZone: 'Zone 4-8',
    targetPh: '6.5–7.5',
    soilPreference: 'Hea drenaažiga lubjarikas soe muld',
    optimalSow: '05-01',
    optimalPlantOut: '05-01',
    optimalHarvest: '07-20'
  },
  saialill: {
    nameEn: 'Pot Marigold / Calendula',
    hardinessZone: 'Zone 3-9 (beneficial companion)',
    targetPh: '6.0–7.5',
    soilPreference: 'Tavaline aiamuld, vähenõudlik',
    optimalSow: '04-20',
    optimalPlantOut: '04-20',
    optimalHarvest: '06-20'
  },
  tagetes: {
    nameEn: 'French Marigold (Tagetes)',
    hardinessZone: 'Zone 4-9 (nematode suppressor)',
    targetPh: '6.0–7.5',
    soilPreference: 'Mõõdukalt viljakas aiamuld',
    optimalSow: '04-01',
    optimalPlantOut: '05-20',
    optimalHarvest: '06-25'
  },
  kurgirohi: {
    nameEn: 'Borage',
    hardinessZone: 'Zone 3-8 (pollinator magnet)',
    targetPh: '6.0–7.0',
    soilPreference: 'Tavaline aiamuld, isekülvav',
    optimalSow: '05-01',
    optimalPlantOut: '05-01',
    optimalHarvest: '06-15'
  },
  mungalill: {
    nameEn: 'Nasturtium',
    hardinessZone: 'Zone 4-9 (aphid trap crop)',
    targetPh: '6.0–7.0',
    soilPreference: 'Lahjem muld rohke õitsemise tagamiseks',
    optimalSow: '05-05',
    optimalPlantOut: '05-20',
    optimalHarvest: '07-01'
  },
  paevalill: {
    nameEn: 'Sunflower',
    hardinessZone: 'Zone 3-8 (living trellis & windbreak)',
    targetPh: '6.0–7.5',
    soilPreference: 'Sügav toitainerikas muld rohke päikesega',
    optimalSow: '05-01',
    optimalPlantOut: '05-15',
    optimalHarvest: '08-25'
  },
  // New greenhouse crops (6)
  baklazaan: {
    nameEn: 'Eggplant (Aubergine)',
    hardinessZone: 'Zone 5-9 (greenhouse required in Estonia)',
    targetPh: '6.0–6.8',
    soilPreference: 'Soe, huumusrikas ja hästi vett läbilaskev kasvuhoonemuld',
    optimalSow: '02-25',
    optimalPlantOut: '05-20',
    optimalHarvest: '08-05',
    prickOutDaysAfterSow: 21,
    isGreenhouseCrop: true
  },
  tomatillo: {
    nameEn: 'Tomatillo (Husk Tomato)',
    hardinessZone: 'Zone 4-9 (greenhouse / sheltered warm wall)',
    targetPh: '6.0–7.0',
    soilPreference: 'Kerge, hästi drenaažitud ja mõõdukalt viljakas muld',
    optimalSow: '03-20',
    optimalPlantOut: '05-20',
    optimalHarvest: '08-10',
    prickOutDaysAfterSow: 18,
    isGreenhouseCrop: true
  },
  pakchoi: {
    nameEn: 'Pak Choi (Bok Choy)',
    hardinessZone: 'Zone 3-9 (spring & autumn greenhouse crop)',
    targetPh: '6.2–7.2',
    soilPreference: 'Ühtlaselt niiske, kompostirikas kasvuhoone- või peenramuld',
    optimalSow: '03-25',
    optimalPlantOut: '04-18',
    optimalHarvest: '05-25',
    prickOutDaysAfterSow: 14,
    isGreenhouseCrop: true
  },
  mizuna: {
    nameEn: 'Mizuna (Japanese Mustard Greens)',
    hardinessZone: 'Zone 3-9 (early spring & late autumn greenhouse)',
    targetPh: '6.0–7.0',
    soilPreference: 'Kobe, mõõdukalt niiske ja viljakas aia- või kasvuhoonemuld',
    optimalSow: '03-18',
    optimalPlantOut: '04-12',
    optimalHarvest: '05-05',
    prickOutDaysAfterSow: 14,
    isGreenhouseCrop: true
  },
  jalapeno: {
    nameEn: 'Jalapeño Pepper',
    hardinessZone: 'Zone 5-9 (greenhouse / sunny container)',
    targetPh: '6.0–6.8',
    soilPreference: 'Soe, õhuline ja toitainerikas kasvuhoonemuld',
    optimalSow: '02-20',
    optimalPlantOut: '05-20',
    optimalHarvest: '08-01',
    prickOutDaysAfterSow: 21,
    isGreenhouseCrop: true
  },
  habanero: {
    nameEn: 'Habanero Pepper',
    hardinessZone: 'Zone 6-10 (warm greenhouse essential in Estonia)',
    targetPh: '6.0–6.8',
    soilPreference: 'Väga soe, kerge ja huumusrikas kasvuhoonemuld (lisavalgus kevadel)',
    optimalSow: '02-05',
    optimalPlantOut: '05-25',
    optimalHarvest: '08-25',
    prickOutDaysAfterSow: 24,
    isGreenhouseCrop: true
  },
  // New Estonian medicinal herbs (11)
  siilkubar: {
    nameEn: 'Purple Coneflower (Echinacea)',
    hardinessZone: 'Zone 3-9 (hardy Estonian perennial)',
    targetPh: '6.0–7.2',
    soilPreference: 'Hästi kuivendatud, päikeseline ja kergelt lubjarikas muld',
    optimalSow: '03-20',
    optimalPlantOut: '05-20',
    optimalHarvest: '07-25',
    prickOutDaysAfterSow: 24,
    isMedicinalHerb: true
  },
  raudrohi: {
    nameEn: 'Yarrow',
    hardinessZone: 'Zone 2-9 (native Estonian perennial)',
    targetPh: '5.8–7.5',
    soilPreference: 'Kuivemapoolne, kobe ja päikeseline kasvukoht',
    optimalSow: '04-20',
    optimalPlantOut: '05-15',
    optimalHarvest: '07-10',
    isMedicinalHerb: true
  },
  naistepuna: {
    nameEn: "St. John's Wort",
    hardinessZone: 'Zone 3-8 (native Estonian perennial)',
    targetPh: '6.0–7.5',
    soilPreference: 'Kuiv, päikeseline ja hea drenaažiga kerge liivsavimuld',
    optimalSow: '04-01',
    optimalPlantOut: '05-20',
    optimalHarvest: '07-05',
    prickOutDaysAfterSow: 24,
    isMedicinalHerb: true
  },
  palderjan: {
    nameEn: 'Valerian',
    hardinessZone: 'Zone 3-8 (hardy perennial)',
    targetPh: '6.0–7.2',
    soilPreference: 'Parasniiske, huumusrikas ja sügav aiamuld',
    optimalSow: '04-01',
    optimalPlantOut: '05-18',
    optimalHarvest: '09-25',
    prickOutDaysAfterSow: 21,
    isMedicinalHerb: true
  },
  monarda: {
    nameEn: 'Bee Balm (Bergamot)',
    hardinessZone: 'Zone 3-9 (aromatic tea perennial)',
    targetPh: '6.0–7.2',
    soilPreference: 'Parasniiske, viljakas ja päikeseline kuni poolvarjuline muld',
    optimalSow: '03-25',
    optimalPlantOut: '05-20',
    optimalHarvest: '07-15',
    prickOutDaysAfterSow: 21,
    isMedicinalHerb: true
  },
  varemerohi: {
    nameEn: 'Comfrey',
    hardinessZone: 'Zone 3-9 (deep-rooted bio-accumulator)',
    targetPh: '6.0–7.2',
    soilPreference: 'Sügav, niiske ja toitainerikas püsikupeenar (eraldi nurgas)',
    optimalSow: '04-15',
    optimalPlantOut: '05-15',
    optimalHarvest: '06-20',
    isMedicinalHerb: true
  },
  leeskputk: {
    nameEn: 'Lovage',
    hardinessZone: 'Zone 3-8 (classic Estonian homestead perennial)',
    targetPh: '6.0–7.2',
    soilPreference: 'Sügav, niiske ja huumusrikas aiamuld',
    optimalSow: '04-10',
    optimalPlantOut: '05-15',
    optimalHarvest: '06-10',
    prickOutDaysAfterSow: 21,
    isMedicinalHerb: true
  },
  kikkaputk: {
    nameEn: 'Garden Angelica',
    hardinessZone: 'Zone 3-8 (Nordic biennial / short-lived perennial)',
    targetPh: '6.0–7.2',
    soilPreference: 'Niiske, jahedam ja huumusrikas muld poolvarjus',
    optimalSow: '04-05',
    optimalPlantOut: '05-15',
    optimalHarvest: '07-20',
    prickOutDaysAfterSow: 21,
    isMedicinalHerb: true
  },
  kassimunt: {
    nameEn: 'Catnip',
    hardinessZone: 'Zone 3-8 (hardy calming tea & pollinator herb)',
    targetPh: '6.0–7.5',
    soilPreference: 'Kerge, hästi kuivendatud ja päikeseline muld',
    optimalSow: '04-05',
    optimalPlantOut: '05-18',
    optimalHarvest: '07-01',
    prickOutDaysAfterSow: 18,
    isMedicinalHerb: true
  },
  apteegitill: {
    nameEn: 'Medicinal Fennel',
    hardinessZone: 'Zone 4-9 (seed & tea herb)',
    targetPh: '6.2–7.2',
    soilPreference: 'Soe, päikeseline ja kobe muld (eraldi tillist)',
    optimalSow: '04-10',
    optimalPlantOut: '05-18',
    optimalHarvest: '08-15',
    prickOutDaysAfterSow: 18,
    isMedicinalHerb: true
  },
  mustkoomen: {
    nameEn: 'Black Cumin (Nigella sativa)',
    hardinessZone: 'Zone 4-9 (annual medicinal seed & flower)',
    targetPh: '6.2–7.5',
    soilPreference: 'Päikeseline, kobe ja hea drenaažiga aiamuld',
    optimalSow: '04-28',
    optimalPlantOut: '04-28',
    optimalHarvest: '08-20',
    isMedicinalHerb: true
  }
};

const GREENHOUSE_CROP_IDS = new Set<string>([
  'tomat',
  'kurk',
  'paprika',
  'tsilli',
  'baklazaan',
  'tomatillo',
  'pakchoi',
  'mizuna',
  'jalapeno',
  'habanero',
  'arbuus',
  'melon',
  'fuusal',
  'basiilik',
  'viinapuu',
  'redis',
  'lehtsalat',
  'salat',
  'spinat'
]);

const MEDICINAL_HERB_IDS = new Set<string>([
  'kummel',
  'saialill',
  'piparmunt',
  'meliss',
  'salvei',
  'lavendel',
  'iisop',
  'tuumian',
  'oregano',
  'kurgirohi',
  'siilkubar',
  'raudrohi',
  'naistepuna',
  'palderjan',
  'monarda',
  'varemerohi',
  'leeskputk',
  'kikkaputk',
  'kassimunt',
  'apteegitill',
  'mustkoomen'
]);

const DEFAULT_PRICK_OUT_DAYS: Record<string, number> = {
  tomat: 18,
  paprika: 21,
  tsilli: 21,
  baklazaan: 21,
  jalapeno: 21,
  habanero: 24,
  tomatillo: 18,
  fuusal: 21,
  pakchoi: 14,
  mizuna: 14,
  kapsas: 16,
  brokoli: 16,
  lillkapsas: 16,
  lehtkapsas: 16,
  nuikapsas: 14,
  seller_juur: 28,
  seller_vars: 26,
  porrulauk: 25,
  basiilik: 18,
  lehtsalat: 14,
  salat: 14,
  siilkubar: 24,
  naistepuna: 24,
  palderjan: 21,
  monarda: 21,
  leeskputk: 21,
  kikkaputk: 21,
  kassimunt: 18,
  apteegitill: 18
};

interface RawPlantRecord {
  id: string;
  name: string;
  scientificName?: string;
  family?: string;
  familyId?: Plant['botanicalFamilyId'];
  icon?: string;
  nordicVarieties?: string[];
  varieties?: string[];
  spacingCm?: number;
  depthCm?: number;
  daysToMaturity?: number;
  sunNeed?: Plant['sunNeed'];
  sunHoursMin?: number;
  waterNeed?: Plant['waterNeed'];
  weeksBeforeFrostSowIndoors?: number | null;
  weeksAfterFrostPlantOut?: number | null;
  greenhouseShiftWeeks?: number | null;
  companionsGood?: string[];
  companionsBad?: string[];
  description?: string;
  isNordicSuitable?: boolean;
}

export const DEFAULT_PLANTS: Plant[] = (() => {
  const list: Plant[] = (rawPlants as readonly RawPlantRecord[]).map((raw) => {
    const meta = PLANT_METADATA_EXTENSIONS[raw.id] || {};
    return {
      id: raw.id,
      name: raw.name,
      scientificName: raw.scientificName || '',
      family: raw.family || '',
      icon: raw.icon || '🌱',
      varieties: raw.nordicVarieties || raw.varieties || [],
      optimalSowDateStart: meta.optimalSow || '04-15',
      optimalPlantOutDate: meta.optimalPlantOut || '05-20',
      optimalHarvestDate: meta.optimalHarvest || '08-15',
      spacingCm: raw.spacingCm || 30,
      rowSpacingCm: Math.round((raw.spacingCm || 30) * 1.5),
      depthCm: raw.depthCm || 1.5,
      daysToMaturity: raw.daysToMaturity || 70,
      sunNeed: raw.sunNeed || 'full',
      sunHoursMin: raw.sunHoursMin || 6,
      waterNeed: raw.waterNeed || 'medium',
      weeksBeforeFrostSowIndoors: raw.weeksBeforeFrostSowIndoors ?? null,
      weeksAfterFrostPlantOut: raw.weeksAfterFrostPlantOut ?? null,
      greenhouseShiftWeeks: raw.greenhouseShiftWeeks ?? null,
      prickOutDaysAfterSow: meta.prickOutDaysAfterSow ?? DEFAULT_PRICK_OUT_DAYS[raw.id] ?? null,
      isGreenhouseCrop: meta.isGreenhouseCrop ?? GREENHOUSE_CROP_IDS.has(raw.id),
      isMedicinalHerb: meta.isMedicinalHerb ?? MEDICINAL_HERB_IDS.has(raw.id),
      companionsGood: raw.companionsGood || [],
      companionsBad: raw.companionsBad || [],
      description: raw.description || '',
      isNordicSuitable: raw.isNordicSuitable ?? true,
      nameEn: meta.nameEn || raw.name,
      hardinessZone: meta.hardinessZone,
      targetPh: meta.targetPh,
      soilPreference: meta.soilPreference,
      botanicalFamilyId: raw.familyId
    };
  });

  // Ensure 'salat' alias is also in the list if lehtsalat is present, so legacy references never break
  const lehtsalat = list.find((p) => p.id === 'lehtsalat');
  if (lehtsalat && !list.some((p) => p.id === 'salat')) {
    list.push({
      ...lehtsalat,
      id: 'salat',
      name: 'Lehtsalat'
    });
  }

  return list;
})();
