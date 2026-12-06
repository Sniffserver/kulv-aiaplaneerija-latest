import { Plant, SeedPacket } from '../types';
import { BedYearHistoryRecord } from '../types/rotation';
import { CompanionEngine, EvidenceConfidence } from './companionEngine';
import { CropRotationEngine } from './cropRotationEngine';

export interface NordicGuildCropRole {
  plantId: string;
  fallbackIds?: string[];
  canopyLayer: 'north' | 'middle' | 'south';
  roleEt: string;
  roleEn: string;
}

export interface NordicCompanionGuild {
  id: string;
  nameEt: string;
  nameEn: string;
  subtitleEt: string;
  subtitleEn: string;
  environment: 'greenhouse' | 'open_bed' | 'perennial';
  environmentLabelEt: string;
  environmentLabelEn: string;
  seasonWindowEt: string;
  seasonWindowEn: string;
  confidence: EvidenceConfidence;
  source: string;
  rationaleEt: string;
  rationaleEn: string;
  crops: NordicGuildCropRole[];
}

export interface GuildSeedReadiness {
  totalCrops: number;
  inStockPlantIds: string[];
  expiredOnlyPlantIds: string[];
  missingPlantIds: string[];
  readinessPct: number;
}

export interface GuildRotationWarning {
  plantId: string;
  plantName: string;
  family: string;
  severity: 'danger' | 'warning';
  messageEt: string;
  messageEn: string;
}

export const NORDIC_COMPANION_GUILDS: NordicCompanionGuild[] = [
  {
    id: 'nordic-greenhouse-classic',
    nameEt: 'Põhjamaine kasvuhoone klassika',
    nameEn: 'Nordic Greenhouse Classic',
    subtitleEt: 'Tomat · Basiilik · Peiulill · Petersell',
    subtitleEn: 'Tomato · Basil · Marigold · Parsley',
    environment: 'greenhouse',
    environmentLabelEt: 'Kasvuhoone / soe peenar',
    environmentLabelEn: 'Greenhouse / warm bed',
    seasonWindowEt: 'Mai – September',
    seasonWindowEn: 'May – September',
    confidence: 'established',
    source: 'METK, RHS & USDA ARS',
    rationaleEt:
      'Kõrged tomatid põhjaservas ei varjuta basiilikut ega peterselli. Basiiliku eeterlikud õlid peletavad ripslasi ja kedriklesta, peiulill (Tagetes) pärsib mullanematoode ja karilast.',
    rationaleEn:
      'Tall tomatoes on the north edge leave full sun for basil and parsley. Basil volatiles deter spider mites and thrips, while marigolds suppress root nematodes and whiteflies.',
    crops: [
      {
        plantId: 'tomat',
        canopyLayer: 'north',
        roleEt: 'Kõrge põhikultuur (põhjaserv)',
        roleEn: 'Tall main crop (north edge)'
      },
      {
        plantId: 'basiilik',
        canopyLayer: 'middle',
        roleEt: 'Aromaatne kahjuripeletaja',
        roleEn: 'Aromatic pest repellent'
      },
      {
        plantId: 'tagetes',
        fallbackIds: ['saialill'],
        canopyLayer: 'south',
        roleEt: 'Nematoodi- ja karilasetõrje',
        roleEn: 'Nematode & whitefly shield'
      },
      {
        plantId: 'petersell',
        canopyLayer: 'south',
        roleEt: 'Madal aluskatte ürt',
        roleEn: 'Low understory herb'
      }
    ]
  },
  {
    id: 'root-allium-shield',
    nameEt: 'Juurvilja ja laugu kahjurikilp',
    nameEn: 'Root & Allium Pest Shield',
    subtitleEt: 'Porgand · Sibul · Lehtsalat · Redis',
    subtitleEn: 'Carrot · Onion · Lettuce · Radish',
    environment: 'open_bed',
    environmentLabelEt: 'Avamaa kõrgpeenar',
    environmentLabelEn: 'Open raised bed',
    seasonWindowEt: 'Aprill – September',
    seasonWindowEn: 'April – September',
    confidence: 'established',
    source: 'METK & RHS Companion Guide',
    rationaleEt:
      'Sibula väävliaurud eksitavad porgandikärbest (Psila rosae), porgand peletab sibulakärbest. Kiire redis ja salat valmivad enne porgandi sammasjuure laienemist ning hoiavad mulla niiskena.',
    rationaleEn:
      'Onion sulfur volatiles mask carrot rust fly while carrot foliage deters onion fly. Fast radish and lettuce harvest early and act as living mulch before carrot taproots expand.',
    crops: [
      {
        plantId: 'sibul',
        canopyLayer: 'middle',
        roleEt: 'Lõhnakilp porgandikärbse vastu',
        roleEn: 'Aromatic shield against carrot fly'
      },
      {
        plantId: 'porgand',
        canopyLayer: 'middle',
        roleEt: 'Sügav sammasjuur',
        roleEn: 'Deep taproot main crop'
      },
      {
        plantId: 'lehtsalat',
        fallbackIds: ['salat'],
        canopyLayer: 'south',
        roleEt: 'Elav multš ja niiskuse hoidja',
        roleEn: 'Living mulch & moisture keeper'
      },
      {
        plantId: 'redis',
        canopyLayer: 'south',
        roleEt: 'Kiire kevadine vahekultuur',
        roleEn: 'Fast spring catch crop'
      }
    ]
  },
  {
    id: 'nordic-three-sisters',
    nameEt: 'Põhjamaa Kolm Õde',
    nameEn: 'Nordic Three Sisters',
    subtitleEt: 'Suhkrumais · Aeduba · Suvikõrvits · Saialill',
    subtitleEn: 'Sweet Corn · Bush Bean · Zucchini · Calendula',
    environment: 'open_bed',
    environmentLabelEt: 'Päikeseline avamaapeenar',
    environmentLabelEn: 'Sunny open bed',
    seasonWindowEt: 'Mai – September',
    seasonWindowEn: 'May – September',
    confidence: 'established',
    source: 'FAO & USDA ARS Agroecology',
    rationaleEt:
      'Mais pakub tuulekaitset põhjaservas, aeduba seob õhulämmastikku mügarbakterite abil, suvikõrvitsa laiad lehed hoiavad mulla jaheda ja umbrohuvabana ning saialill toob tolmeldajad.',
    rationaleEn:
      'Corn anchors the northern windbreak, beans fix atmospheric nitrogen for heavy feeders, zucchini foliage suppresses weeds and retains moisture, and calendula draws pollinators.',
    crops: [
      {
        plantId: 'mais',
        canopyLayer: 'north',
        roleEt: 'Kõrge tuulevari ja struktuur',
        roleEn: 'Tall windbreak & canopy'
      },
      {
        plantId: 'aeduba',
        fallbackIds: ['hernes'],
        canopyLayer: 'middle',
        roleEt: 'Lämmastiku siduja (Rhizobium)',
        roleEn: 'Nitrogen fixer (Rhizobium)'
      },
      {
        plantId: 'suvikorvits',
        fallbackIds: ['korvits'],
        canopyLayer: 'south',
        roleEt: 'Lai umbrohutõrje pinnakate',
        roleEn: 'Broadleaf groundcover'
      },
      {
        plantId: 'saialill',
        canopyLayer: 'south',
        roleEt: 'Tolmeldajate ja kiskjate magnet',
        roleEn: 'Pollinator & predator magnet'
      }
    ]
  },
  {
    id: 'brassica-defender',
    nameEt: 'Kapsapeenra biokaitse',
    nameEn: 'Brassica Defender Guild',
    subtitleEt: 'Peakapsas · Punapeet · Aedtill · Saialill',
    subtitleEn: 'Cabbage · Beetroot · Dill · Calendula',
    environment: 'open_bed',
    environmentLabelEt: 'Avamaa köögiviljapeenar',
    environmentLabelEn: 'Open vegetable bed',
    seasonWindowEt: 'Mai – Oktoober',
    seasonWindowEn: 'May – October',
    confidence: 'established',
    source: 'METK, EMÜ & RHS',
    rationaleEt:
      'Peedi sügav sammasjuur ja kapsa pinnapealne juurestik ei konkureeri. Aedtilli sarikõied ja saialill meelitavad parasiitherilasi ja lepatriinusid, kes piiravad kapsakoi röövikuid.',
    rationaleEn:
      'Beet taproots and shallow cabbage roots feed at different depths without competition. Dill umbels and calendula attract parasitic wasps and ladybugs that suppress cabbage loopers.',
    crops: [
      {
        plantId: 'till',
        canopyLayer: 'north',
        roleEt: 'Röövputukate meelitaja',
        roleEn: 'Beneficial wasp attractant'
      },
      {
        plantId: 'kapsas',
        canopyLayer: 'middle',
        roleEt: 'Põhikultuur (pinnapealne juur)',
        roleEn: 'Main crop (shallow roots)'
      },
      {
        plantId: 'peet',
        canopyLayer: 'south',
        roleEt: 'Sügava juurekihi kaaslane',
        roleEn: 'Deep-root companion'
      },
      {
        plantId: 'saialill',
        canopyLayer: 'south',
        roleEt: 'Lehetäide püünistaim',
        roleEn: 'Aphid trap crop'
      }
    ]
  },
  {
    id: 'berry-allium-understory',
    nameEt: 'Maasika ja küüslaugu püsipeenar',
    nameEn: 'Berry & Allium Understory',
    subtitleEt: 'Aedmaasikas · Küüslauk · Aedspinat',
    subtitleEn: 'Strawberry · Garlic · Spinach',
    environment: 'perennial',
    environmentLabelEt: 'Püsipeenar multšiga',
    environmentLabelEn: 'Mulched perennial bed',
    seasonWindowEt: 'Aprill – August',
    seasonWindowEn: 'April – August',
    confidence: 'established',
    source: 'EMÜ Aiandusosakond & RHS',
    rationaleEt:
      'Küüslaugu allitsiiniaurud toimivad loodusliku biofungitsiidina maasika-hahkhallituse (Botrytis) vastu, spinati saponiinid rikastavad mulda ja varjutavad maasikajuuri.',
    rationaleEn:
      'Garlic allicin vapors act as a natural bio-fungicide against strawberry gray mold (Botrytis), while spinach saponins enrich soil biology and shade shallow berry roots.',
    crops: [
      {
        plantId: 'kuuslauk',
        canopyLayer: 'middle',
        roleEt: 'Hahkhallituse biofungitsiid',
        roleEn: 'Gray mold bio-fungicide'
      },
      {
        plantId: 'maasikas',
        canopyLayer: 'south',
        roleEt: 'Püsiv marjakultuur',
        roleEn: 'Perennial berry crop'
      },
      {
        plantId: 'spinat',
        canopyLayer: 'south',
        roleEt: 'Saponiinirikas elav multš',
        roleEn: 'Saponin-rich living mulch'
      }
    ]
  },
  {
    id: 'cucumber-pollinator-trellis',
    nameEt: 'Kurgi ja tolmeldajate võre',
    nameEn: 'Cucumber & Pollinator Trellis',
    subtitleEt: 'Päevalill · Kurk · Aedtill · Basiilik',
    subtitleEn: 'Sunflower · Cucumber · Dill · Basil',
    environment: 'greenhouse',
    environmentLabelEt: 'Soe peenar / võretugi',
    environmentLabelEn: 'Warm bed / trellis',
    seasonWindowEt: 'Mai – September',
    seasonWindowEn: 'May – September',
    confidence: 'established',
    source: 'EMÜ & RHS Horticultural Science',
    rationaleEt:
      'Päevalill loob põhjaservas tuulekaitse ja ronimistoe, till tõmbab ligi tolmeldajaid kurgiõite viljumiseks ning basiilik vähendab ripslaste ja jahukaste survet.',
    rationaleEn:
      'Sunflowers shelter the northern edge and support climbing vines, dill boosts cucumber blossom pollination, and basil essential oils deter thrips and downy mildew.',
    crops: [
      {
        plantId: 'paevalill',
        canopyLayer: 'north',
        roleEt: 'Tuulekaitse ja looduslik tugi',
        roleEn: 'Windbreak & natural trellis'
      },
      {
        plantId: 'kurk',
        canopyLayer: 'north',
        roleEt: 'Roniv põhikultuur',
        roleEn: 'Climbing main crop'
      },
      {
        plantId: 'till',
        canopyLayer: 'middle',
        roleEt: 'Tolmeldajate magnet',
        roleEn: 'Pollinator magnet'
      },
      {
        plantId: 'basiilik',
        canopyLayer: 'south',
        roleEt: 'Ripslaste ja hallituse tõrje',
        roleEn: 'Thrips & mildew deterrent'
      }
    ]
  },
  {
    id: 'nordic-potato-bean-shield',
    nameEt: 'Kartuli, põldoa ja mungalille peenar',
    nameEn: 'Nordic Potato, Broad Bean & Nasturtium Guild',
    subtitleEt: 'Kartul · Põlduba · Mungalill · Peiulill',
    subtitleEn: 'Potato · Broad Bean · Nasturtium · Marigold',
    environment: 'open_bed',
    environmentLabelEt: 'Avamaa mugulapeenar',
    environmentLabelEn: 'Open tuber bed',
    seasonWindowEt: 'Mai – September',
    seasonWindowEn: 'May – September',
    confidence: 'established',
    source: 'METK & Nordic Agronomy',
    rationaleEt:
      'Põlduba seob mullas õhulämmastikku, toetades toitaineterikast mulda vajavat kartulit. Mungalill toimib lehetäide püünistaimena ning peiulill pärsib mullas kartuli-kiduussi ja nematoode.',
    rationaleEn:
      'Broad beans fix atmospheric nitrogen alongside heavy-feeding potatoes. Nasturtiums act as sacrificial trap crops for blackfly aphids while marigolds suppress root nematodes.',
    crops: [
      {
        plantId: 'polduba',
        fallbackIds: ['aeduba'],
        canopyLayer: 'north',
        roleEt: 'Lämmastiku siduja ja tuulevari',
        roleEn: 'Nitrogen fixer & windbreak'
      },
      {
        plantId: 'kartul',
        canopyLayer: 'middle',
        roleEt: 'Põhikultuur (mugulasaak)',
        roleEn: 'Main tuber crop'
      },
      {
        plantId: 'mungalill',
        canopyLayer: 'south',
        roleEt: 'Lehetäide püünistaim ja pinnakate',
        roleEn: 'Aphid trap crop & groundcover'
      },
      {
        plantId: 'tagetes',
        fallbackIds: ['saialill'],
        canopyLayer: 'south',
        roleEt: 'Mullanematoodide tõrje',
        roleEn: 'Soil nematode suppressor'
      }
    ]
  },
  {
    id: 'early-fleece-greens',
    nameEt: 'Katteloori varakevadine rohepeenar',
    nameEn: 'Early Spring Fleece Greens Bed',
    subtitleEt: 'Spinat · Rukola · Redis · Murulauk',
    subtitleEn: 'Spinach · Arugula · Radish · Chives',
    environment: 'open_bed',
    environmentLabelEt: 'Katteloori kevadpeenar',
    environmentLabelEn: 'Fleece spring bed',
    seasonWindowEt: 'Aprill – Juuni',
    seasonWindowEn: 'April – June',
    confidence: 'established',
    source: 'METK & Nordic Tunnel Trials',
    rationaleEt:
      'Külmakindlad lühikese kasvuperioodiga kultuurid idanevad 4–6 °C mullas ja taluvad kergeid öökülmi. 17–30 g/m² katteloor tõstab öist temperatuuri 2–4 °C ning kaitseb redise ja rukola lehti maakirpude eest.',
    rationaleEn:
      'Cold-hardy fast greens germinate in 4–6°C soil and tolerate light frosts. A 17–30 g/m² frost fleece raises night temperatures by 2–4°C while physically blocking flea beetles from radish and arugula.',
    crops: [
      {
        plantId: 'murulauk',
        canopyLayer: 'north',
        roleEt: 'Talvekindel servataim',
        roleEn: 'Winter-hardy edge crop'
      },
      {
        plantId: 'spinat',
        canopyLayer: 'middle',
        roleEt: 'Külmakindel lehekultuur',
        roleEn: 'Cold-hardy leaf crop'
      },
      {
        plantId: 'rucola',
        canopyLayer: 'middle',
        roleEt: 'Kiire lõikesalat',
        roleEn: 'Fast cut-and-come-again green'
      },
      {
        plantId: 'redis',
        canopyLayer: 'south',
        roleEt: '25-päevane varakevadine saak',
        roleEn: '25-day early spring harvest'
      }
    ]
  },
  {
    id: 'frost-sweet-kale-rutabaga',
    nameEt: 'Sügiskülma lehtkapsa ja kaalika peenar',
    nameEn: 'Frost-Sweetened Kale & Rutabaga Bed',
    subtitleEt: 'Lehtkapsas · Kaalikas · Mangold · Aedtill',
    subtitleEn: 'Kale · Rutabaga · Swiss Chard · Dill',
    environment: 'open_bed',
    environmentLabelEt: 'Sügisene avamaapeenar',
    environmentLabelEn: 'Autumn open bed',
    seasonWindowEt: 'Juuni – November',
    seasonWindowEn: 'June – November',
    confidence: 'established',
    source: 'EMÜ & Nordic Vegetable Trials',
    rationaleEt:
      'Esimeste sügiseste öökülmade järel muudavad lehtkapsas ja kaalikas tärklise suhkruteks, muutudes magusamaks. Mangold kasutab keskmist mullakihti ja till meelitab suve teises pooles röövputukaid.',
    rationaleEn:
      'Light autumn frosts trigger starch-to-sugar conversion in kale and rutabaga for sweeter flavor. Swiss chard fills the mid-canopy without shading, while dill draws late-summer beneficial wasps.',
    crops: [
      {
        plantId: 'lehtkapsas',
        canopyLayer: 'north',
        roleEt: 'Külma taluv kõrge lehtvili',
        roleEn: 'Frost-hardy tall leafy green'
      },
      {
        plantId: 'till',
        canopyLayer: 'north',
        roleEt: 'Röövputukate nektaritaim',
        roleEn: 'Beneficial insect nectar plant'
      },
      {
        plantId: 'kaalikas',
        canopyLayer: 'middle',
        roleEt: 'Säiliv sügisene juurvili',
        roleEn: 'Storage autumn root crop'
      },
      {
        plantId: 'mangold',
        canopyLayer: 'south',
        roleEt: 'Pika saagiga peedileht',
        roleEn: 'Long-harvest chard companion'
      }
    ]
  },
  {
    id: 'berry-pollinator-understory',
    nameEt: 'Mustsõstra ja meetaimede alusrinne',
    nameEn: 'Blackcurrant & Pollinator Understory',
    subtitleEt: 'Mustsõstar · Metsmaasikas · Kurgirohi · Murulauk',
    subtitleEn: 'Blackcurrant · Alpine Strawberry · Borage · Chives',
    environment: 'perennial',
    environmentLabelEt: 'Marjapõõsa püsialus',
    environmentLabelEn: 'Perennial berry understory',
    seasonWindowEt: 'Aprill – September',
    seasonWindowEn: 'April – September',
    confidence: 'established',
    source: 'EMÜ Polli Aiandusuuringute Keskus & RHS',
    rationaleEt:
      'Kurgirohi õitseb rikkalikult just sõstarde ja maasikate õitsemise ajal, kasvatades kimalaste tolmeldamist. Metsmaasikas katab põõsaaluse elava multšina ja murulauk vähendab jahukaste riski.',
    rationaleEn:
      'Borage blooms profusely alongside currants and strawberries to boost bumblebee pollination. Alpine strawberries form a weed-suppressing living mulch while chives help deter powdery mildew.',
    crops: [
      {
        plantId: 'mustsorstar',
        fallbackIds: ['punanesorstar'],
        canopyLayer: 'north',
        roleEt: 'Püsiv marjapõõsas',
        roleEn: 'Perennial berry shrub'
      },
      {
        plantId: 'kurgirohi',
        canopyLayer: 'middle',
        roleEt: 'Kimalaste meetaim',
        roleEn: 'Bumblebee pollinator magnet'
      },
      {
        plantId: 'murulauk',
        canopyLayer: 'south',
        roleEt: 'Aromaatne servakaitse',
        roleEn: 'Aromatic border shield'
      },
      {
        plantId: 'metsmaasikas',
        fallbackIds: ['maasikas'],
        canopyLayer: 'south',
        roleEt: 'Elav multš ja marjasaak',
        roleEn: 'Living mulch & berry layer'
      }
    ]
  },
  {
    id: 'nordic-pollinator-herb-border',
    nameEt: 'Põhjamaine ürdi- ja tolmeldajapeenar',
    nameEn: 'Nordic Pollinator Herb Border',
    subtitleEt: 'Lavendel · Salvei · Tüümian · Pune (Oregano)',
    subtitleEn: 'Lavender · Sage · Thyme · Oregano',
    environment: 'perennial',
    environmentLabelEt: 'Päikeseline ürdipeenar',
    environmentLabelEn: 'Sunny herb border',
    seasonWindowEt: 'Mai – September',
    seasonWindowEn: 'May – September',
    confidence: 'established',
    source: 'RHS & Nordic Pollinator Studies',
    rationaleEt:
      'Kuivemat ja päikeselist kasvukohta armastavad püsikürdid loovad kogu suveks pideva nektarikonveieri kimalastele ja sirelastele, pakkudes samas köögiürte varakevadest sügiseni.',
    rationaleEn:
      'Sun-loving, drought-tolerant perennial herbs create a continuous summer nectar corridor for bumblebees and hoverflies while supplying culinary herbs from spring to autumn.',
    crops: [
      {
        plantId: 'lavendel',
        canopyLayer: 'north',
        roleEt: 'Kõrge tolmeldajate magnet',
        roleEn: 'Tall pollinator attractor'
      },
      {
        plantId: 'salvei',
        canopyLayer: 'middle',
        roleEt: 'Aromaatne püsikürt',
        roleEn: 'Aromatic perennial herb'
      },
      {
        plantId: 'oregano',
        canopyLayer: 'middle',
        roleEt: 'Suvine nektaririkas puhmas',
        roleEn: 'Mid-summer nectar clump'
      },
      {
        plantId: 'tuumian',
        canopyLayer: 'south',
        roleEt: 'Madal lõhnav ääristaim',
        roleEn: 'Low fragrant edging herb'
      }
    ]
  },
  {
    id: 'folk-homestead-potato-calendula',
    nameEt: 'Taluaia kartuli, aedoa ja saialille kooslus',
    nameEn: 'Estonian Homestead Potato, Bean & Calendula Bed',
    subtitleEt: 'Kartul · Aeduba · Saialill · Teekummel',
    subtitleEn: 'Potato · Bush Bean · Calendula · Chamomile',
    environment: 'open_bed',
    environmentLabelEt: 'Taluaia avamaapeenar',
    environmentLabelEn: 'Homestead open bed',
    seasonWindowEt: 'Mai – September',
    seasonWindowEn: 'May – September',
    confidence: 'traditional',
    source: 'Eesti rahvatarkus',
    rationaleEt:
      'Vanades Eesti taluaedades külvati kartulivagude äärde aeduba ja kuldset saialille, et peenar püsiks elujõuline ja kahjuritest prii. Kummelit peeti „taimede arstiks“, mis hoiab naabrite kasvu rõõmsa ja tugeva.',
    rationaleEn:
      'In traditional Estonian homestead gardens, bush beans and bright calendula bordered potato rows to keep the plot vigorous and balanced, while chamomile was treasured as the garden’s caretaker herb.',
    crops: [
      {
        plantId: 'kartul',
        canopyLayer: 'north',
        roleEt: 'Taluaia põhikultuur',
        roleEn: 'Homestead staple crop'
      },
      {
        plantId: 'aeduba',
        canopyLayer: 'middle',
        roleEt: 'Vagude vaheline kaaslane',
        roleEn: 'Between-row companion'
      },
      {
        plantId: 'saialill',
        canopyLayer: 'south',
        roleEt: 'Peenra kuldne kaitsja',
        roleEn: 'Golden border companion'
      },
      {
        plantId: 'kummel',
        canopyLayer: 'south',
        roleEt: 'Rahvapärane taimede arst',
        roleEn: 'Traditional garden caretaker herb'
      }
    ]
  },
  {
    id: 'folk-grandma-cabbage-chamomile',
    nameEt: 'Vanaema kapsa, tilli ja kummeli peenar',
    nameEn: "Grandmother's Cabbage, Dill & Chamomile Bed",
    subtitleEt: 'Peakapsas · Aedtill · Teekummel · Mungalill',
    subtitleEn: 'Cabbage · Dill · Chamomile · Nasturtium',
    environment: 'open_bed',
    environmentLabelEt: 'Taluaia kapsapeenar',
    environmentLabelEn: 'Homestead cabbage bed',
    seasonWindowEt: 'Mai – Oktoober',
    seasonWindowEn: 'May – October',
    confidence: 'traditional',
    source: 'Eesti rahvatarkus',
    rationaleEt:
      'Rahvasuu õpetab külvama kapsataimede vahele lõhnavat tilli ja kummelit ning peenra servadesse mungalille. Nii kasvavad kapsapead mahlakad ja kapsaliblikad hoiavad lõhnavast peenrast kaugemale.',
    rationaleEn:
      'Estonian garden lore scatters fragrant dill and chamomile among cabbages with nasturtiums along the rim, keeping cabbage heads crisp and helping steer cabbage butterflies away.',
    crops: [
      {
        plantId: 'till',
        canopyLayer: 'north',
        roleEt: 'Lõhnav vahekultuur',
        roleEn: 'Fragrant intercrop'
      },
      {
        plantId: 'kapsas',
        canopyLayer: 'middle',
        roleEt: 'Talvevaru põhikultuur',
        roleEn: 'Main autumn harvest crop'
      },
      {
        plantId: 'kummel',
        canopyLayer: 'south',
        roleEt: 'Õrn naabritaim ja teetaim',
        roleEn: 'Gentle companion & tea herb'
      },
      {
        plantId: 'mungalill',
        canopyLayer: 'south',
        roleEt: 'Äärekülv kahjurite eemalhoidmiseks',
        roleEn: 'Border planting for protection'
      }
    ]
  },
  {
    id: 'folk-orchard-apple-chive',
    nameEt: 'Õunapuu, murulaugu ja mungalille alusrinne',
    nameEn: 'Homestead Apple, Chive & Nasturtium Understory',
    subtitleEt: 'Õunapuu · Murulauk · Mungalill · Teekummel',
    subtitleEn: 'Apple Tree · Chives · Nasturtium · Chamomile',
    environment: 'perennial',
    environmentLabelEt: 'Viljapuuaia puualus',
    environmentLabelEn: 'Orchard tree ring',
    seasonWindowEt: 'Aprill – Oktoober',
    seasonWindowEn: 'April – October',
    confidence: 'traditional',
    source: 'Eesti rahvatarkus',
    rationaleEt:
      'Eesti taluõuedes istutati õunapuu tüve ümber murulauku ja külvati kevadel mungalille ning kummelit. Lopsakas puualune hoiab juured jahedas, meelitab mesilasi ja annab varakult rohelist toidulauale.',
    rationaleEn:
      'Estonian farmsteads ringed apple tree trunks with chives, nasturtiums, and chamomile to keep tree roots cool, welcome spring bees, and yield early kitchen greens.',
    crops: [
      {
        plantId: 'ounapuu',
        canopyLayer: 'north',
        roleEt: 'Viljapuuaia süda',
        roleEn: 'Orchard centerpiece'
      },
      {
        plantId: 'murulauk',
        canopyLayer: 'middle',
        roleEt: 'Tüveümbruse püsik',
        roleEn: 'Perennial trunk ring'
      },
      {
        plantId: 'mungalill',
        canopyLayer: 'south',
        roleEt: 'Õitsev puualune kate',
        roleEn: 'Flowering understory cover'
      },
      {
        plantId: 'kummel',
        canopyLayer: 'south',
        roleEt: 'Suvine õitseja ja lõhnataim',
        roleEn: 'Summer bloomer & tea herb'
      }
    ]
  },
  {
    id: 'folk-spring-pea-carrot-radish',
    nameEt: 'Kevadine herne, porgandi ja redise rahvapeenar',
    nameEn: 'Traditional Spring Pea, Carrot & Radish Bed',
    subtitleEt: 'Hernes · Porgand · Redis · Lehtsalat',
    subtitleEn: 'Pea · Carrot · Radish · Lettuce',
    environment: 'open_bed',
    environmentLabelEt: 'Kevadine talupeenar',
    environmentLabelEn: 'Traditional spring bed',
    seasonWindowEt: 'Aprill – August',
    seasonWindowEn: 'April – August',
    confidence: 'traditional',
    source: 'Eesti rahvatarkus',
    rationaleEt:
      'Vana nipp aeglaselt tärkava porgandi külvamiseks: sega ritta kiireid rediseseemneid, mis tärkavad esimestena ja märgivad read rohimiseks ära. Põhjaservas kasvav hernes annab rammusat tuge ja varju.',
    rationaleEn:
      'An age-old Estonian sowing trick mixes quick-sprouting radish seeds into slow carrot rows to mark lines for weeding before carrots emerge, backed by sweet spring peas along the north edge.',
    crops: [
      {
        plantId: 'hernes',
        canopyLayer: 'north',
        roleEt: 'Kõrge kevadine kaunvili',
        roleEn: 'Tall spring climbing pea'
      },
      {
        plantId: 'porgand',
        canopyLayer: 'middle',
        roleEt: 'Aeglaselt tärkav põhikultuur',
        roleEn: 'Slow-emerging main root'
      },
      {
        plantId: 'redis',
        canopyLayer: 'south',
        roleEt: 'Ridade märgistaja ja varajane saak',
        roleEn: 'Row marker & early crunch'
      },
      {
        plantId: 'lehtsalat',
        canopyLayer: 'south',
        roleEt: 'Õrn kevadine servakülv',
        roleEn: 'Tender spring border green'
      }
    ]
  }
];

export function resolveGuildPlants(guild: NordicCompanionGuild, allPlants: Plant[]): Plant[] {
  const resolved: Plant[] = [];
  const seen = new Set<string>();

  for (const role of guild.crops) {
    const candidates = [role.plantId, ...(role.fallbackIds || [])];
    let match: Plant | undefined;
    for (const candidateId of candidates) {
      const canonical = CompanionEngine.normalizePlantId(candidateId, allPlants);
      match = allPlants.find(
        (p) =>
          p.id.toLowerCase() === candidateId.toLowerCase() ||
          CompanionEngine.normalizePlantId(p.id, allPlants) === canonical
      );
      if (match) break;
    }
    if (match && !seen.has(match.id)) {
      seen.add(match.id);
      resolved.push(match);
    }
  }

  return resolved;
}

export function evaluateGuildSeedReadiness(
  guild: NordicCompanionGuild,
  allPlants: Plant[],
  seedPackets: SeedPacket[],
  currentYear: number = new Date().getFullYear()
): GuildSeedReadiness {
  const plants = resolveGuildPlants(guild, allPlants);
  const inStockPlantIds: string[] = [];
  const expiredOnlyPlantIds: string[] = [];
  const missingPlantIds: string[] = [];

  for (const plant of plants) {
    const canonicalPlant = CompanionEngine.normalizePlantId(plant.id, allPlants);
    const matchingPackets = seedPackets.filter(
      (pkt) =>
        pkt.packetsRemaining > 0 &&
        Boolean(pkt.plantId) &&
        (pkt.plantId!.toLowerCase() === plant.id.toLowerCase() ||
          CompanionEngine.normalizePlantId(pkt.plantId!, allPlants) === canonicalPlant)
    );

    if (matchingPackets.some((pkt) => pkt.expiryYear >= currentYear)) {
      inStockPlantIds.push(plant.id);
    } else if (matchingPackets.length > 0) {
      expiredOnlyPlantIds.push(plant.id);
    } else {
      missingPlantIds.push(plant.id);
    }
  }

  const totalCrops = plants.length;
  const readinessPct = totalCrops > 0 ? Math.round((inStockPlantIds.length / totalCrops) * 100) : 0;

  return {
    totalCrops,
    inStockPlantIds,
    expiredOnlyPlantIds,
    missingPlantIds,
    readinessPct
  };
}

export function evaluateCropsRotationSafety(
  candidatePlants: Plant[],
  bedHistory: BedYearHistoryRecord[],
  currentYear: number = new Date().getFullYear()
): GuildRotationWarning[] {
  if (!bedHistory || bedHistory.length === 0) return [];

  const warnings: GuildRotationWarning[] = [];
  const seenPlantIds = new Set<string>();

  for (const plant of candidatePlants) {
    if (seenPlantIds.has(plant.id)) continue;
    seenPlantIds.add(plant.id);

    const family = CropRotationEngine.resolveFamilyId(plant);
    const alerts = CropRotationEngine.checkBedBotanicalRotationWarnings(bedHistory, plant, currentYear);
    const highest = alerts.find((a) => a.severity === 'danger') || alerts.find((a) => a.severity === 'warning');

    if (highest) {
      warnings.push({
        plantId: plant.id,
        plantName: plant.name,
        family,
        severity: highest.severity === 'danger' ? 'danger' : 'warning',
        messageEt: highest.messageEt,
        messageEn: highest.messageEn
      });
    }
  }

  return warnings;
}
