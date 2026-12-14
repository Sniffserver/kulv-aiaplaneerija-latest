import type { GardenBed, GardenEntity } from '../types';

export type PerennialCareGroup = 'fruit_tree' | 'berry_bush' | 'perennial';

export type PerennialCareSeason =
  | 'dormant_winter'
  | 'spring_bloom'
  | 'summer_harvest'
  | 'autumn_prep';

export type PerennialTaskCategory = 'sow' | 'water' | 'plant' | 'feed' | 'harvest' | 'general';

export interface PerennialSeasonTask {
  season: PerennialCareSeason;
  targetMonth: number;
  targetDay: number;
  windowEt: string;
  windowEn: string;
  titleEt: string;
  titleEn: string;
  detailEt: string;
  detailEn: string;
  taskCategory: PerennialTaskCategory;
}

export interface PerennialCareProfile {
  plantId: string;
  group: PerennialCareGroup;
  nameEt: string;
  nameEn: string;
  scientificName: string;
  hardinessZone: string;
  targetPh: string;
  soilTypeHintEt: string;
  soilTypeHintEn: string;
  pruningWindowEt: string;
  pruningWindowEn: string;
  pollinationNoteEt: string;
  pollinationNoteEn: string;
  winterGuardEt: string;
  winterGuardEn: string;
  estonianVarieties: string[];
  seasons: PerennialSeasonTask[];
}

export interface OwnedPerennialMatch {
  plantId: string;
  count: number;
  sources: string[];
}

export interface PerennialTaskBatchItem {
  title: string;
  dueDate: string;
  category: PerennialTaskCategory;
  plantId: string;
  milestoneKey: string;
  source: 'milestone';
}

export const PERENNIAL_SEASON_ORDER: PerennialCareSeason[] = [
  'dormant_winter',
  'spring_bloom',
  'summer_harvest',
  'autumn_prep'
];

export function getEstonianPerennialSeasonForMonth(month: number): PerennialCareSeason {
  if (month >= 1 && month <= 3) return 'dormant_winter';
  if (month >= 4 && month <= 6) return 'spring_bloom';
  if (month >= 7 && month <= 8) return 'summer_harvest';
  return 'autumn_prep';
}

export function getPerennialSeasonMeta(
  season: PerennialCareSeason,
  language: 'et' | 'en'
): {
  label: string;
  shortLabel: string;
  monthsLabel: string;
  summary: string;
} {
  const isEn = language === 'en';
  switch (season) {
    case 'dormant_winter':
      return {
        label: isEn ? 'Dormant Winter & Early Pruning' : 'Talvine puhkeaeg ja lõikus',
        shortLabel: isEn ? 'Winter / Early Spring' : 'Talv / Varakevad',
        monthsLabel: isEn ? 'Jan–Mar' : 'Jaan–Märts',
        summary: isEn
          ? 'Whitewash fruit tree trunks against late-winter sunscald and prune dormant apple trees and currant bushes above −5°C.'
          : 'Valgenda viljapuutüved veebruaripäikese vastu ning lõika õunapuid ja sõstraid pehmel ilmal üle −5 °C.'
      };
    case 'spring_bloom':
      return {
        label: isEn ? 'Spring Bloom, pH & Mulch' : 'Kevadine õitsemine, pH ja multš',
        shortLabel: isEn ? 'Spring' : 'Kevad',
        monthsLabel: isEn ? 'Apr–Jun' : 'Apr–Juuni',
        summary: isEn
          ? 'Top-dress compost, refresh acid peat mulch on blueberries, protect blossoms during May frost nights, and support pollinators.'
          : 'Lisa komposti, värskenda mustikate turbamultši, kaitse õisi mai öökülmadel ja toeta aias tolmeldajaid.'
      };
    case 'summer_harvest':
      return {
        label: isEn ? 'Summer Harvest & Cane Care' : 'Suvine saak ja võrsehooldus',
        shortLabel: isEn ? 'Summer' : 'Suvi',
        monthsLabel: isEn ? 'Jul–Aug' : 'Juuli–Aug',
        summary: isEn
          ? 'Prune stone fruits (plum, cherry) right after harvest, cut fruited raspberry canes to ground, and keep berries evenly watered.'
          : 'Lõika luuviljalisi (ploom, kirss) kohe pärast saaki, eemalda saaki kandnud vaarikavarred ja hoia marjadel ühtlane niiskus.'
      };
    case 'autumn_prep':
      return {
        label: isEn ? 'Autumn Winterization' : 'Sügisene talvekaitse',
        shortLabel: isEn ? 'Autumn' : 'Sügis',
        monthsLabel: isEn ? 'Sep–Dec' : 'Sept–Dets',
        summary: isEn
          ? 'Clear fallen mummified fruit, water evergreens deeply before freeze, install hare guards on young trunks, and mulch perennial crowns.'
          : 'Korja puude alt haiged lehed ja viljad, kasta enne külmumist sügavalt, paigalda tüvekaitsed jäneste vastu ja multši püsikud.'
      };
  }
}

export const ESTONIAN_PERENNIAL_PROFILES: PerennialCareProfile[] = [
  {
    plantId: 'ounapuu',
    group: 'fruit_tree',
    nameEt: 'Õunapuu',
    nameEn: 'Apple Tree',
    scientificName: 'Malus domestica',
    hardinessZone: '3–7',
    targetPh: '6.0–6.8',
    soilTypeHintEt: 'Sügav viljakas saviliivmuld hea drenaažiga',
    soilTypeHintEn: 'Deep fertile sandy loam with clean drainage',
    pruningWindowEt: 'Märts–aprill enne pungade puhkemist (üle −5 °C)',
    pruningWindowEn: 'March–April before bud break (above −5°C)',
    pollinationNoteEt: 'Vajab teist sama õitseajaga sorti (nt Valge klaar + Liivi kuldrenett).',
    pollinationNoteEn: 'Needs a second compatible cultivar blooming at the same time.',
    winterGuardEt: 'Valgenda tüvi veebruaris päikesepõletuse vastu ja pane noorele puule tüvevõrk.',
    winterGuardEn: 'Whitewash trunk in February against sunscald and fit rodent mesh.',
    estonianVarieties: ['Valge klaar', 'Liivi kuldrenett', 'Krista', 'Suislepp', 'Talvenauding'],
    seasons: [
      {
        season: 'dormant_winter',
        targetMonth: 3,
        targetDay: 15,
        windowEt: 'Märts',
        windowEn: 'Mar',
        titleEt: 'Õunapuu hoolduslõikus ja tüve valgendamine',
        titleEn: 'Prune dormant apple tree & check trunk whitewash',
        detailEt: 'Eemalda ristuvad, kuivanud ja vesivõsud pehmel päeval (üle −5 °C).',
        detailEn: 'Remove crossing, dead, and vertical water sprouts on a mild day above −5°C.',
        taskCategory: 'general'
      },
      {
        season: 'spring_bloom',
        targetMonth: 5,
        targetDay: 10,
        windowEt: 'Mai',
        windowEn: 'May',
        titleEt: 'Õunapuu võraaluse kompost ja liimivöö',
        titleEn: 'Top-dress apple drip line & inspect blossom pests',
        detailEt: 'Laota kompost tüvest 20 cm kaugusele ja kontrolli õunamähkuri lendlust.',
        detailEn: 'Spread aged compost 20 cm clear of the trunk and monitor codling moth traps.',
        taskCategory: 'feed'
      },
      {
        season: 'summer_harvest',
        targetMonth: 7,
        targetDay: 20,
        windowEt: 'Juuli',
        windowEn: 'Jul',
        titleEt: 'Õunte harvendamine ja vesivõsude murdmine',
        titleEn: 'Thin crowded apple clusters & rub off water shoots',
        detailEt: 'Jäta viljakobaras alles 1–2 tugevamat vilja ja toesta saagirikkad oksad.',
        detailEn: 'Thin clusters to 1–2 strong apples and prop heavily laden branches.',
        taskCategory: 'harvest'
      },
      {
        season: 'autumn_prep',
        targetMonth: 10,
        targetDay: 20,
        windowEt: 'Okt',
        windowEn: 'Oct',
        titleEt: 'Õunapuu aluse puhastus ja tüvekaitse jäneste vastu',
        titleEn: 'Clear fallen apples/leaves & fit winter trunk guard',
        detailEt: 'Korja ära kärntõves lehed ja muumiaviljad ning kinnita tüvevõrk enne lund.',
        detailEn: 'Remove scabby leaves and mummified fruit; wrap young trunks against hares.',
        taskCategory: 'general'
      }
    ]
  },
  {
    plantId: 'ploomipuu',
    group: 'fruit_tree',
    nameEt: 'Ploomipuu',
    nameEn: 'Plum Tree',
    scientificName: 'Prunus domestica',
    hardinessZone: '4–7',
    targetPh: '6.2–7.0',
    soilTypeHintEt: 'Soe lubjarikas muld, ei talu seisvat pinnavett',
    soilTypeHintEn: 'Warm calcium-rich soil; avoid waterlogged pockets',
    pruningWindowEt: 'August–september pärast saaki (väldib kummivoolust)',
    pruningWindowEn: 'August–September after harvest (prevents gummosis)',
    pollinationNoteEt: 'Emma Leppermann ja Ave on osaliselt isetolmlevad; Liisu vajab tolmuandjat.',
    pollinationNoteEn: 'Plant two cultivars (e.g. Ave + Liisu) for heavy Estonian fruit set.',
    winterGuardEt: 'Väldi sügisel lämmastikväetist, et võrsed jõuaksid enne pakast puituda.',
    winterGuardEn: 'Stop nitrogen feeding after July so new shoots harden before winter.',
    estonianVarieties: ['Ave', 'Liisu', 'Kadri', 'Emma Leppermann', 'Victoria'],
    seasons: [
      {
        season: 'dormant_winter',
        targetMonth: 2,
        targetDay: 20,
        windowEt: 'Veebr',
        windowEn: 'Feb',
        titleEt: 'Ploomipuu tüve päikesekaitse ja lumekoorma kontroll',
        titleEn: 'Inspect plum trunk whitewash & clear heavy snow',
        detailEt: 'Kaitse tumedat koort kevadpäikese lõhede eest lubjapiima või varjutuskangaga.',
        detailEn: 'Shield dark bark from late-winter sun cracks with whitewash or shade cloth.',
        taskCategory: 'general'
      },
      {
        season: 'spring_bloom',
        targetMonth: 4,
        targetDay: 25,
        windowEt: 'Apr–Mai',
        windowEn: 'Apr–May',
        titleEt: 'Ploomipuu kevadine lubi-kompost ja lehetäi kontroll',
        titleEn: 'Feed plum tree with compost & wood ash; check aphids',
        detailEt: 'Puista võra alla peotäis puutuhka ja komposti; jälgi lehtede keerdumist.',
        detailEn: 'Apply compost and a light dusting of wood ash around the drip line.',
        taskCategory: 'feed'
      },
      {
        season: 'summer_harvest',
        targetMonth: 8,
        targetDay: 25,
        windowEt: 'Aug',
        windowEn: 'Aug',
        titleEt: 'Ploomipuu suvine lõikus pärast saaki',
        titleEn: 'Prune plum tree right after summer harvest',
        detailEt: 'Lõika sissepoole kasvavad ja kuivanud oksad kuival päeval, et haavad kiiresti paraneksid.',
        detailEn: 'Thin inward-growing branches on a dry day so stone-fruit cuts heal cleanly.',
        taskCategory: 'general'
      },
      {
        season: 'autumn_prep',
        targetMonth: 10,
        targetDay: 15,
        windowEt: 'Okt',
        windowEn: 'Oct',
        titleEt: 'Ploomipuu sügisene sügavkastmine ja juurevõsude eemaldamine',
        titleEn: 'Remove plum root suckers & deep-water before freeze',
        detailEt: 'Lõika välja aluse juurevõsud ja korja mädanenud viljad monilioosi tõrjeks.',
        detailEn: 'Cut away rootstock suckers and clear rotten fruit to prevent brown rot.',
        taskCategory: 'general'
      }
    ]
  },
  {
    plantId: 'kirsipuu',
    group: 'fruit_tree',
    nameEt: 'Kirsipuu',
    nameEn: 'Sour & Sweet Cherry Tree',
    scientificName: 'Prunus cerasus / avium',
    hardinessZone: '4–7',
    targetPh: '6.5–7.4',
    soilTypeHintEt: 'Õhurikas lubjarikas soe kasvukoht tuulevarjus',
    soilTypeHintEn: 'Well-drained calcium-rich warm site sheltered from north winds',
    pruningWindowEt: 'Juuli lõpp – august kohe pärast marjade korjamist',
    pruningWindowEn: 'Late July–August right after picking cherries',
    pollinationNoteEt: 'Läti madalkirss on isetolmlev; maguskirsid (Meelika, Artur) vajavad paarilist.',
    pollinationNoteEn: 'Sour cherry is self-fertile; sweet cherries require a cross-pollinator.',
    winterGuardEt: 'Multši juureala sügisel 5 cm kompostiga, kuid hoia tüvekael kuivana.',
    winterGuardEn: 'Mulch root zone lightly in autumn while keeping mulch clear of the trunk collar.',
    estonianVarieties: ['Läti madalkirss', 'Meelika', 'Artur', 'Turgenevka', 'Leningradi must'],
    seasons: [
      {
        season: 'dormant_winter',
        targetMonth: 3,
        targetDay: 5,
        windowEt: 'Märts',
        windowEn: 'Mar',
        titleEt: 'Kirsipuu koore ja pungade talvekontroll',
        titleEn: 'Check cherry bark for sunscald & frost splits',
        detailEt: 'Värskenda tüvevalgendust ja hoidu tugevast talvisest oksalõikusest.',
        detailEn: 'Refresh trunk whitewash and defer structural pruning until after harvest.',
        taskCategory: 'general'
      },
      {
        season: 'spring_bloom',
        targetMonth: 5,
        targetDay: 5,
        windowEt: 'Mai',
        windowEn: 'May',
        titleEt: 'Kirsipuu õitsemisaegne kaitse ja lubi-kompost',
        titleEn: 'Support cherry pollination & guard blossoms from frost',
        detailEt: 'Hoia õitsemise ajal katteloor noorte puude lähedal ja lisa võra alla puutuhka.',
        detailEn: 'Keep fleece ready for young trees on frost nights and apply light wood ash.',
        taskCategory: 'feed'
      },
      {
        season: 'summer_harvest',
        targetMonth: 7,
        targetDay: 25,
        windowEt: 'Juuli',
        windowEn: 'Jul',
        titleEt: 'Kirsside korje, linnuvõrk ja suvelõikus',
        titleEn: 'Harvest cherries & prune congested shoots right after',
        detailEt: 'Eemalda haiged oksatipud (luuviljaliste mädanik) ja ava võra keskpunkt.',
        detailEn: 'Remove blighted twig tips immediately and open the crown center to airflow.',
        taskCategory: 'harvest'
      },
      {
        season: 'autumn_prep',
        targetMonth: 10,
        targetDay: 10,
        windowEt: 'Okt',
        windowEn: 'Oct',
        titleEt: 'Kirsipuu lehevarise koristus kirsilehevarisemistõve vastu',
        titleEn: 'Rake fallen cherry leaves & install rodent guard',
        detailEt: 'Komposti või eemalda täpilised lehed, et seenhaigus ei talvituks puu all.',
        detailEn: 'Remove spotted leaves under the canopy to break leaf-spot overwintering.',
        taskCategory: 'general'
      }
    ]
  },
  {
    plantId: 'mustsorstar',
    group: 'berry_bush',
    nameEt: 'Must sõstar',
    nameEn: 'Blackcurrant',
    scientificName: 'Ribes nigrum',
    hardinessZone: '2–7',
    targetPh: '6.0–6.8',
    soilTypeHintEt: 'Rammus parasniiske huumusmuld päikeses või kerges poolvarjus',
    soilTypeHintEn: 'Rich moist humus soil in sun or light partial shade',
    pruningWindowEt: 'Märts või oktoober — lõika välja 4+ aastased tumedad oksad',
    pruningWindowEn: 'March or October — remove dark 4+ year old stems at ground',
    pollinationNoteEt: 'Enamik sorte on isetolmlevad, kuid 2–3 sorti koos suurendavad saaki.',
    pollinationNoteEn: 'Mostly self-fertile, though 2–3 varieties together noticeably lift yield.',
    winterGuardEt: 'Talvekindel kogu Eestis; sügisene kompostimultš kaitseb pindmisi juuri.',
    winterGuardEn: 'Fully hardy across Estonia; autumn compost mulch insulates shallow roots.',
    estonianVarieties: ['Pamjati Vavilova', 'Karri', 'Ats', 'Varmas', 'Intercontinental'],
    seasons: [
      {
        season: 'dormant_winter',
        targetMonth: 3,
        targetDay: 10,
        windowEt: 'Märts',
        windowEn: 'Mar',
        titleEt: 'Musta sõstra vanade okste lõikus ja pahklesta kontroll',
        titleEn: 'Prune old blackcurrant stems & pick big-bud mite galls',
        detailEt: 'Eemalda ebanormaalselt ümarad paisunud pungad ja 2–3 vanimat tumedat oksa maapinnalt.',
        detailEn: 'Pick off swollen round mite-infested buds and cut 2–3 oldest dark canes to base.',
        taskCategory: 'general'
      },
      {
        season: 'spring_bloom',
        targetMonth: 4,
        targetDay: 25,
        windowEt: 'Apr–Mai',
        windowEn: 'Apr–May',
        titleEt: 'Musta sõstra kevadine kompostimultš ja kastmine',
        titleEn: 'Mulch blackcurrants with compost & water during bloom',
        detailEt: 'Lisa 5 cm küpset komposti põõsa ümber ja kasta kuival kevadperioodil.',
        detailEn: 'Apply 5 cm of ripe compost around the crown and keep soil evenly moist.',
        taskCategory: 'feed'
      },
      {
        season: 'summer_harvest',
        targetMonth: 7,
        targetDay: 20,
        windowEt: 'Juuli',
        windowEn: 'Jul',
        titleEt: 'Mustade sõstarde korje ja jahukaste kontroll',
        titleEn: 'Harvest ripe blackcurrants & inspect shoot tips',
        detailEt: 'Korja marjad kuiva ilmaga; pärast korjet kasta põõsaid järgmise aasta õiepungadeks.',
        detailEn: 'Pick dry berries and water deeply post-harvest to set next year’s flower buds.',
        taskCategory: 'harvest'
      },
      {
        season: 'autumn_prep',
        targetMonth: 10,
        targetDay: 15,
        windowEt: 'Okt',
        windowEn: 'Oct',
        titleEt: 'Musta sõstra sügisene harvendus ja puutuhk',
        titleEn: 'Autumn blackcurrant thinning & potassium wood-ash feed',
        detailEt: 'Jäta põõsasse 10–12 erivanuselist tugevat oksa ja puista juurealale puutuhka.',
        detailEn: 'Keep 10–12 multi-age stems and dust the root zone with potassium-rich wood ash.',
        taskCategory: 'feed'
      }
    ]
  },
  {
    plantId: 'punanesorstar',
    group: 'berry_bush',
    nameEt: 'Punane sõstar',
    nameEn: 'Redcurrant',
    scientificName: 'Ribes rubrum',
    hardinessZone: '2–7',
    targetPh: '6.0–7.0',
    soilTypeHintEt: 'Parasniiske viljakas aiamuld päikeselisel kohal',
    soilTypeHintEn: 'Evenly moist fertile garden soil in full sun',
    pruningWindowEt: 'Märts — hoia alles viljakad 3–6-aastased oksad, eemalda lamanduvad',
    pruningWindowEn: 'March — retain productive 3–6 year wood, remove sprawling canes',
    pollinationNoteEt: 'Isetolmlev, õitseb varakult kimalaste abil.',
    pollinationNoteEn: 'Self-fertile; early spring flowers rely heavily on bumblebees.',
    winterGuardEt: 'Väga talvekindel; sügisel seo laiali vajuvad oksad kergelt kokku.',
    winterGuardEn: 'Very cold-hardy; tie wide branches loosely so wet snow does not split them.',
    estonianVarieties: ['Jonkheer van Tets', 'Viksnes', 'Hollandi punane', 'Hele (valge)'],
    seasons: [
      {
        season: 'dormant_winter',
        targetMonth: 3,
        targetDay: 15,
        windowEt: 'Märts',
        windowEn: 'Mar',
        titleEt: 'Punase sõstra harvenduslõikus',
        titleEn: 'Prune dormant redcurrant bush',
        detailEt: 'Eemalda maad ligi vajunud ja üle 7 aasta vanad oksad; lühenda liigseid vesivõsusid.',
        detailEn: 'Remove ground-hugging and 7+ year stems while keeping fruitful fruiting spurs.',
        taskCategory: 'general'
      },
      {
        season: 'spring_bloom',
        targetMonth: 5,
        targetDay: 1,
        windowEt: 'Mai',
        windowEn: 'May',
        titleEt: 'Punase sõstra kompost ja lehetäide kontroll',
        titleEn: 'Compost mulch redcurrants & check red leaf-blister aphids',
        detailEt: 'Punased kublad lehtedel viitavad sõstra-kublatäile; pritsi vajadusel rohelise seebiga.',
        detailEn: 'Watch for red blistered leaves caused by aphids; treat undersides with insecticidal soap.',
        taskCategory: 'feed'
      },
      {
        season: 'summer_harvest',
        targetMonth: 7,
        targetDay: 18,
        windowEt: 'Juuli',
        windowEn: 'Jul',
        titleEt: 'Punaste sõstarde kobarate korje',
        titleEn: 'Harvest full redcurrant strigs',
        detailEt: 'Korja terved kobarad ja toesta vajadusel põõsavõru abil.',
        detailEn: 'Pick whole clusters cleanly and support heavy stems with a bush ring.',
        taskCategory: 'harvest'
      },
      {
        season: 'autumn_prep',
        targetMonth: 10,
        targetDay: 10,
        windowEt: 'Okt',
        windowEn: 'Oct',
        titleEt: 'Punase sõstra sügispuhastus ja multš',
        titleEn: 'Clear fallen leaves & mulch redcurrant crown',
        detailEt: 'Riisu põõsa alt vanad lehed ja lisa õhuke kiht komposti.',
        detailEn: 'Rake old foliage under the bush and spread a light autumn compost blanket.',
        taskCategory: 'general'
      }
    ]
  },
  {
    plantId: 'karusmari',
    group: 'berry_bush',
    nameEt: 'Karusmari',
    nameEn: 'Gooseberry',
    scientificName: 'Ribes uva-crispa',
    hardinessZone: '3–7',
    targetPh: '6.0–6.8',
    soilTypeHintEt: 'Õhurikas, päikeseline ja tuult läbi laskev kasvukoht',
    soilTypeHintEn: 'Airy, sunny spot with good wind flow to prevent mildew',
    pruningWindowEt: 'Märts — hoia põõsas keskelt hõre jahukaste ennetamiseks',
    pruningWindowEn: 'March — keep bush center open for airflow against mildew',
    pollinationNoteEt: 'Isetolmlev, õitseb väga vara kevadel.',
    pollinationNoteEn: 'Self-fertile; one of the earliest spring berry blossoms.',
    winterGuardEt: 'Vastupidav Eesti talvedele; eemalda haiged võrsetipud sügisel.',
    winterGuardEn: 'Hardy in Estonia; snip off any mildew-tipped shoots before winter.',
    estonianVarieties: ['Polli esmik', 'Hinnonmäen keltainen', 'Invicta', 'Mucurines'],
    seasons: [
      {
        season: 'dormant_winter',
        targetMonth: 3,
        targetDay: 12,
        windowEt: 'Märts',
        windowEn: 'Mar',
        titleEt: 'Karusmarja õhustav lõikus jahukaste ennetamiseks',
        titleEn: 'Open gooseberry center to prevent powdery mildew',
        detailEt: 'Lõika välja ristuvad ja maad puudutavad oksad, jättes 8–10 valgustatud põhioksa.',
        detailEn: 'Cut out crossing and low-drooping branches, leaving 8–10 well-spaced stems.',
        taskCategory: 'general'
      },
      {
        season: 'spring_bloom',
        targetMonth: 5,
        targetDay: 12,
        windowEt: 'Mai',
        windowEn: 'May',
        titleEt: 'Karusmarja lehevaablase kontroll ja kaaliumirikas multš',
        titleEn: 'Inspect gooseberry sawfly larvae & mulch with compost',
        detailEt: 'Kontrolli alumisi lehti väikeste roheliste röövikute suhtes ja lisa puutuhka.',
        detailEn: 'Check lower inner leaves for sawfly caterpillars early and feed lightly with wood ash.',
        taskCategory: 'feed'
      },
      {
        season: 'summer_harvest',
        targetMonth: 7,
        targetDay: 25,
        windowEt: 'Juuli',
        windowEn: 'Jul',
        titleEt: 'Karusmarjade korje ja vesivõsude harvendus',
        titleEn: 'Harvest gooseberries & thin congested summer shoots',
        detailEt: 'Korja marjad kinnastega ja eemalda liigsed sisemised juurevõsud.',
        detailEn: 'Harvest ripe berries and snip crowded inner soft shoots to keep airflow open.',
        taskCategory: 'harvest'
      },
      {
        season: 'autumn_prep',
        targetMonth: 10,
        targetDay: 12,
        windowEt: 'Okt',
        windowEn: 'Oct',
        titleEt: 'Karusmarja võrsetippude ja lehevarise puhastus',
        titleEn: 'Remove mildewed tips & rake gooseberry leaf litter',
        detailEt: 'Lõika ära jahukastega võrsetipud ja riisu põõsa alune puhtaks.',
        detailEn: 'Snip off powdery-mildew tips and rake beneath the bush to lower spring spores.',
        taskCategory: 'general'
      }
    ]
  },
  {
    plantId: 'vaarikas',
    group: 'berry_bush',
    nameEt: 'Vaarikas',
    nameEn: 'Raspberry',
    scientificName: 'Rubus idaeus',
    hardinessZone: '3–7',
    targetPh: '5.8–6.5',
    soilTypeHintEt: 'Huumusrikas kobe muld paksu multšikihiga',
    soilTypeHintEn: 'Humus-rich loose soil under a thick organic mulch',
    pruningWindowEt: 'Suvesordid: kohe pärast saaki; taasviljuvad (Polka): hilissügisel maani',
    pruningWindowEn: 'Summer canes: right after harvest; autumn (Polka): cut flat in late autumn',
    pollinationNoteEt: 'Isetolmlev, kuid mesilased tagavad täidlased, pudenemata marjad.',
    pollinationNoteEn: 'Self-fertile, though bees produce plump, non-crumbly berries.',
    winterGuardEt: 'Painuta või seo suvevaarikate noored varred spaleeri külge lume murdmise vastu.',
    winterGuardEn: 'Tie next-year summer canes neatly to support wires so wet snow does not snap them.',
    estonianVarieties: ['Polka', 'Tomo', 'Helkal', 'Glen Ample', 'Norna'],
    seasons: [
      {
        season: 'dormant_winter',
        targetMonth: 3,
        targetDay: 25,
        windowEt: 'Märts',
        windowEn: 'Mar',
        titleEt: 'Vaarika tugitraatide kontroll ja talvekülmunud tippude lõikus',
        titleEn: 'Check raspberry trellis wires & trim winter-killed tips',
        detailEt: 'Kärbi külmakahjustusega ladvad esimese elusa pungani ja pinguta tugitraadid.',
        detailEn: 'Tip-prune frost-damaged cane tops back to a live bud and tighten trellis wires.',
        taskCategory: 'general'
      },
      {
        season: 'spring_bloom',
        targetMonth: 5,
        targetDay: 15,
        windowEt: 'Mai',
        windowEn: 'May',
        titleEt: 'Vaarikarea multšimine ja ülearuste võsude harvendus',
        titleEn: 'Mulch raspberry row & thin crowded new suckers',
        detailEt: 'Jäta jooksva meetri kohta 8–10 tugevat noort vart ja kata rida 6 cm kompostiga.',
        detailEn: 'Thin to 8–10 strong canes per linear meter and lay 6 cm of compost/straw mulch.',
        taskCategory: 'feed'
      },
      {
        season: 'summer_harvest',
        targetMonth: 8,
        targetDay: 5,
        windowEt: 'Aug',
        windowEn: 'Aug',
        titleEt: 'Saaki kandnud suvevaarikavarte väljalõikus maapinnalt',
        titleEn: 'Cut fruited summer raspberry canes down to soil level',
        detailEt: 'Eemalda kohe pärast korjet vanad pruunid varred, et haigused ei kanduks uutele.',
        detailEn: 'Remove spent brown floricanes right after harvest to protect young primocanes.',
        taskCategory: 'harvest'
      },
      {
        season: 'autumn_prep',
        targetMonth: 10,
        targetDay: 25,
        windowEt: 'Okt',
        windowEn: 'Oct',
        titleEt: 'Taasviljuva vaarika (Polka) mahaniitmine ja talvemultš',
        titleEn: 'Cut autumn-fruiting canes (Polka) to ground & mulch row',
        detailEt: 'Lõika sügisvaarikad pärast öökülmi 5 cm kõrguselt maha ja värskenda multšikihti.',
        detailEn: 'Cut autumn-fruiting varieties flat after hard frost and refresh the row mulch.',
        taskCategory: 'general'
      }
    ]
  },
  {
    plantId: 'mustikas',
    group: 'berry_bush',
    nameEt: 'Kultuurmustikas',
    nameEn: 'Northern Highbush Blueberry',
    scientificName: 'Vaccinium corymbosum × angustifolium',
    hardinessZone: '3–6',
    targetPh: '4.2–4.8',
    soilTypeHintEt: 'Ainult hapu väetamata rabaturvas + männikoor + liiv (mitte puutuhka!)',
    soilTypeHintEn: 'Strictly unlimed acid peat + pine bark + coarse sand (never wood ash)',
    pruningWindowEt: 'Märts — eemalda vanemad üle 5-aastased ja lamanduvad oksad',
    pruningWindowEn: 'March — remove 5+ year old woody canes and low twigs',
    pollinationNoteEt: 'Istuta vähemalt 2 erinevat sorti (nt Northblue + Patriot) suuremate marjade jaoks.',
    pollinationNoteEn: 'Plant at least 2 cultivars (e.g. Northblue + Patriot) for larger berries.',
    winterGuardEt: 'Lumi on parim talvekate; tuulisel kohal kasuta varjutuskangast veebruaripäikese vastu.',
    winterGuardEn: 'Snow insulates well; shield exposed bushes from bright February sun and wind.',
    estonianVarieties: ['Northblue', 'Northcountry', 'Patriot', 'Are', 'Polaris'],
    seasons: [
      {
        season: 'dormant_winter',
        targetMonth: 3,
        targetDay: 18,
        windowEt: 'Märts',
        windowEn: 'Mar',
        titleEt: 'Mustikapõõsa mulla pH kontroll ja kerge hoolduslõikus',
        titleEn: 'Check blueberry soil pH (4.2–4.8) & prune dead twigs',
        detailEt: 'Mõõda mulla happesus; eemalda kuivanud ja väga peenikesed alumised oksad.',
        detailEn: 'Verify acid soil pH (4.2–4.8) and remove winter-damaged or wispy low twigs.',
        taskCategory: 'general'
      },
      {
        season: 'spring_bloom',
        targetMonth: 4,
        targetDay: 28,
        windowEt: 'Apr–Mai',
        windowEn: 'Apr–May',
        titleEt: 'Mustika hapu turbamultš ja männikoor',
        titleEn: 'Refresh acid peat & pine-bark mulch on blueberries',
        detailEt: 'Lisa 5 cm haput turvast või männikoort ning kasta vihmaveega (väldi karedat kaevuvett).',
        detailEn: 'Top up 5 cm of acid peat or pine bark and water with rainwater rather than hard tap water.',
        taskCategory: 'feed'
      },
      {
        season: 'summer_harvest',
        targetMonth: 8,
        targetDay: 1,
        windowEt: 'Aug',
        windowEn: 'Aug',
        titleEt: 'Kultuurmustikate korje, linnuvõrk ja ühtlane niiskus',
        titleEn: 'Harvest blueberries, fit bird net & keep peat evenly moist',
        detailEt: 'Lase marjadel pärast siniseks värvumist 3–4 päeva magusust koguda; kasta kuumal nädalal.',
        detailEn: 'Wait 3–4 days after berries turn blue for peak sweetness; never let peat dry completely.',
        taskCategory: 'harvest'
      },
      {
        season: 'autumn_prep',
        targetMonth: 10,
        targetDay: 18,
        windowEt: 'Okt',
        windowEn: 'Oct',
        titleEt: 'Mustika sügisene okkamultš ja talvekaitse ettevalmistus',
        titleEn: 'Add pine-needle winter mulch around blueberry roots',
        detailEt: 'Kata juurepiirkond männiokaste või kooremultšiga; ära lisa sügisel lupja ega tuhka.',
        detailEn: 'Insulate shallow roots with pine needles or bark; never apply lime or ash.',
        taskCategory: 'general'
      }
    ]
  },
  {
    plantId: 'maasikas',
    group: 'berry_bush',
    nameEt: 'Aedmaasikas',
    nameEn: 'Garden Strawberry',
    scientificName: 'Fragaria × ananassa',
    hardinessZone: '3–7',
    targetPh: '5.5–6.5',
    soilTypeHintEt: 'Kobe huumusrikas liivsavi, uueneb iga 3–4 aasta järel',
    soilTypeHintEn: 'Loose humus sandy loam; renew beds every 3–4 years',
    pruningWindowEt: 'Juuli lõpp — eemalda vanad haiged lehed ja liigsed võsundid',
    pruningWindowEn: 'Late July — trim old spotted leaves and excess runners',
    pollinationNoteEt: 'Isetolmlev; katteloor eemalda õitsemise ajaks päeval tolmeldajate ligipääsuks.',
    pollinationNoteEn: 'Self-fertile; uncover frost fleece during sunny days so bees reach flowers.',
    winterGuardEt: 'Lumeta külmal kata kuuseokste või põhuga (−10 °C kahjustab katmata õiepungi).',
    winterGuardEn: 'Cover with spruce boughs or clean straw during snowless freezes below −10°C.',
    estonianVarieties: ['Polka', 'Sonata', 'Asia', 'Rumba', 'Malwina'],
    seasons: [
      {
        season: 'dormant_winter',
        targetMonth: 3,
        targetDay: 28,
        windowEt: 'Märts–Apr',
        windowEn: 'Mar–Apr',
        titleEt: 'Maasikapeenra varakevadine puhastus vanadest lehtedest',
        titleEn: 'Clean wintered dead foliage from strawberry crowns',
        detailEt: 'Eemalda kuivanud lehed ja kontrolli, et külm ei oleks juuri mullast kergitanud.',
        detailEn: 'Snip off dead winter leaves and firm any frost-heaved crowns back into soil.',
        taskCategory: 'general'
      },
      {
        season: 'spring_bloom',
        targetMonth: 5,
        targetDay: 18,
        windowEt: 'Mai',
        windowEn: 'May',
        titleEt: 'Maasikate põhumultš ja öökülmakaitse õitsemisel',
        titleEn: 'Lay clean straw mulch & guard strawberry blossoms from frost',
        detailEt: 'Aseta õite alla põhk marjade puhtuseks; alla +2 °C ööl kata peenar kattelooriga.',
        detailEn: 'Tuck straw beneath trusses and drape fleece overnight whenever frost threatens.',
        taskCategory: 'feed'
      },
      {
        season: 'summer_harvest',
        targetMonth: 7,
        targetDay: 22,
        windowEt: 'Juuli',
        windowEn: 'Jul',
        titleEt: 'Maasikate järelhooldus: võsundite eemaldus ja kastmine',
        titleEn: 'Post-harvest strawberry tidy: remove excess runners & water',
        detailEt: 'Pärast saaki lõika ära liigsed võsundid ja kasta — augustis moodustuvad järgmise aasta õiepungad.',
        detailEn: 'Trim extra runners and water deeply as next year’s flower buds form in August.',
        taskCategory: 'general'
      },
      {
        season: 'autumn_prep',
        targetMonth: 10,
        targetDay: 28,
        windowEt: 'Okt–Nov',
        windowEn: 'Oct–Nov',
        titleEt: 'Maasikapeenra talvekate kuuseokstega',
        titleEn: 'Prepare spruce-bough winter cover for strawberries',
        detailEt: 'Kui maapind hakkab kergelt koorikuks külmuma, laota peale õhulised kuuseoksad.',
        detailEn: 'Once topsoil crusts lightly with frost, lay airy spruce boughs over the rows.',
        taskCategory: 'general'
      }
    ]
  },
  {
    plantId: 'kuslapuu',
    group: 'berry_bush',
    nameEt: 'Söödav kuslapuu',
    nameEn: 'Haskap / Honeyberry',
    scientificName: 'Lonicera caerulea',
    hardinessZone: '2–6',
    targetPh: '5.5–6.8',
    soilTypeHintEt: 'Parasniiske tavaline aiamuld (ei vaja haput turvast)',
    soilTypeHintEn: 'Regular moist garden soil (does not require acid peat)',
    pruningWindowEt: 'Märts — esimestel 4 aastal ei lõigata, hiljem harvenda vanemaid oksi',
    pruningWindowEn: 'March — skip pruning first 4 years, then thin oldest stems lightly',
    pollinationNoteEt: 'Kindlasti vajab kahte erinevat sorti kõrvuti risttolmlemiseks!',
    pollinationNoteEn: 'Strictly requires two different cultivars side by side for cross-pollination.',
    winterGuardEt: 'Ülikülmakindel (kuni −40 °C), õied taluvad kuni −7 °C kevadkülma.',
    winterGuardEn: 'Ultra-hardy to −40°C; spring blossoms withstand −7°C frost effortlessly.',
    estonianVarieties: ['Indigo Gem', 'Boreal Blizzard', 'Boreal Beauty', 'Vostorg', 'Aurora'],
    seasons: [
      {
        season: 'dormant_winter',
        targetMonth: 3,
        targetDay: 10,
        windowEt: 'Märts',
        windowEn: 'Mar',
        titleEt: 'Söödava kuslapuu vanemate põõsaste kerge harvendus',
        titleEn: 'Light dormant thinning of mature haskap bushes',
        detailEt: 'Pungad ärkavad väga vara — lõika murdunud ja vanimad oksad enne aprilli.',
        detailEn: 'Buds wake very early; prune only broken or 5+ year congested stems before April.',
        taskCategory: 'general'
      },
      {
        season: 'spring_bloom',
        targetMonth: 4,
        targetDay: 20,
        windowEt: 'Apr',
        windowEn: 'Apr',
        titleEt: 'Kuslapuu kevadine kompostimultš ja kastmine',
        titleEn: 'Mulch haskap bushes & keep moist through berry sizing',
        detailEt: 'Eesti kõige varasem mari — kasta kuival mail, et marjad kasvaksid mahlased.',
        detailEn: 'Estonia’s earliest berry: keep soil consistently moist in May for plump fruit.',
        taskCategory: 'feed'
      },
      {
        season: 'summer_harvest',
        targetMonth: 6,
        targetDay: 18,
        windowEt: 'Juuni',
        windowEn: 'Jun',
        titleEt: 'Kuslapuu varajane marjakorje ja linnuvõrk',
        titleEn: 'Net & harvest early-summer haskap berries',
        detailEt: 'Lase sinistel marjadel 7–10 päeva järelvalmida, kuni sisu on tumepurpur.',
        detailEn: 'Wait 7–10 days after berries turn blue until flesh inside turns deep purple.',
        taskCategory: 'harvest'
      },
      {
        season: 'autumn_prep',
        targetMonth: 10,
        targetDay: 5,
        windowEt: 'Okt',
        windowEn: 'Oct',
        titleEt: 'Kuslapuu sügisene multšikihi värskendamine',
        titleEn: 'Refresh autumn compost mulch under haskap bushes',
        detailEt: 'Lehed varisevad varakult (see on normaalne); kata juureala küpse kompostiga.',
        detailEn: 'Early leaf drop is normal; top-dress the root zone with ripe compost.',
        taskCategory: 'general'
      }
    ]
  },
  {
    plantId: 'viinapuu',
    group: 'berry_bush',
    nameEt: 'Viinapuu',
    nameEn: 'Hardy Nordic Grapevine',
    scientificName: 'Vitis spp.',
    hardinessZone: '4–7',
    targetPh: '6.0–7.0',
    soilTypeHintEt: 'Soe lõunapoolne maja- või kasvuhooneseina äär hea drenaažiga',
    soilTypeHintEn: 'Warm south-facing wall or greenhouse border with sharp drainage',
    pruningWindowEt: 'November (põhilõikus puhkeajal — kevadel jookseb mahl!)',
    pruningWindowEn: 'November (main dormant pruning — spring cuts bleed heavily)',
    pollinationNoteEt: 'Eesti avamaasordid (Zilga, Hasanski Sladki) on isetolmlevad.',
    pollinationNoteEn: 'Nordic outdoor cultivars (Zilga, Hasanski Sladki) are self-fertile.',
    winterGuardEt: 'Painuta noored oksad novembris maapinnale ja kata kuiva kuuseokste või kattega.',
    winterGuardEn: 'Lay young vines down in November and shelter under dry spruce boughs.',
    estonianVarieties: ['Zilga', 'Hasanski Sladki', 'Somerset Seedless', 'Rondo', 'Jubilei Novgoroda'],
    seasons: [
      {
        season: 'dormant_winter',
        targetMonth: 3,
        targetDay: 25,
        windowEt: 'Märts',
        windowEn: 'Mar',
        titleEt: 'Viinapuu talvekatte tuulutus (väldi kevadlõikust)',
        titleEn: 'Ventilate grapevine winter cover (avoid spring pruning)',
        detailEt: 'Hoia kate kevadpäikeses õhurikas, et pungad liiga vara ei ärkaks.',
        detailEn: 'Ventilate winter covers on warm sunny days so buds stay dormant past frost.',
        taskCategory: 'general'
      },
      {
        season: 'spring_bloom',
        targetMonth: 5,
        targetDay: 22,
        windowEt: 'Mai',
        windowEn: 'May',
        titleEt: 'Viinapuu sidumine tugedele ja ennakvõrsete kärpimine',
        titleEn: 'Tie grapevine shoots to trellis & guard against late frost',
        detailEt: 'Seo noored võrsed ettevaatlikult ja kaitse mai öökülmadel kahekordse kattelooriga.',
        detailEn: 'Tie shoots gently and cover with double fleece on late-May frost alerts.',
        taskCategory: 'general'
      },
      {
        season: 'summer_harvest',
        targetMonth: 8,
        targetDay: 10,
        windowEt: 'Aug',
        windowEn: 'Aug',
        titleEt: 'Viinapuu latvamine ja kobarate valgustamine',
        titleEn: 'Top grapevine shoots & expose ripening clusters to sun',
        detailEt: 'Kärbi ladvad augusti alguses võrsete puitumiseks ja eemalda kobarate ees olevad lehed.',
        detailEn: 'Tip-prune in early August so canes ripen wood before autumn; clear shade leaves.',
        taskCategory: 'harvest'
      },
      {
        season: 'autumn_prep',
        targetMonth: 11,
        targetDay: 5,
        windowEt: 'Nov',
        windowEn: 'Nov',
        titleEt: 'Viinapuu sügisene põhilõikus ja talvekate',
        titleEn: 'Main autumn grapevine pruning & winter protection',
        detailEt: 'Lõika pärast lehtede langemist ja kata noored taimed kuivade kuuseokstega.',
        detailEn: 'Complete structural pruning after leaf fall and shelter young vines for winter.',
        taskCategory: 'general'
      }
    ]
  },
  {
    plantId: 'rabarber',
    group: 'perennial',
    nameEt: 'Rabarber',
    nameEn: 'Rhubarb',
    scientificName: 'Rheum rhabarbarum',
    hardinessZone: '2–7',
    targetPh: '5.5–6.8',
    soilTypeHintEt: 'Sügav väga toitainerikas püsiv kasvukoht',
    soilTypeHintEn: 'Deep, richly manured permanent spot',
    pruningWindowEt: 'Mai–juuni — eemalda õievarred kohe ilmumisel',
    pruningWindowEn: 'May–June — snap off flower stalks as soon as they appear',
    pollinationNoteEt: 'Lehtköögivili, tolmeldamist saagiks ei vaja.',
    pollinationNoteEn: 'Harvested for stalks; removing flower stems keeps crowns vigorous.',
    winterGuardEt: 'Täiesti talvekindel; sügisene kompostikuhi puhma ümber toidab järgmist kevadet.',
    winterGuardEn: 'Completely hardy; ring the dormant crown with aged compost in autumn.',
    estonianVarieties: ['Victoria', 'Holsteiner Blut', 'Ogre 13', 'Raspberry Red'],
    seasons: [
      {
        season: 'dormant_winter',
        targetMonth: 3,
        targetDay: 25,
        windowEt: 'Märts–Apr',
        windowEn: 'Mar–Apr',
        titleEt: 'Rabarberi puhma kevadine kompostiring',
        titleEn: 'Ring waking rhubarb crown with aged compost',
        detailEt: 'Jäta pungatipud vabaks ja laota ümber puhma paks kiht komposti.',
        detailEn: 'Keep emerging red buds clear and spread a generous ring of compost around them.',
        taskCategory: 'feed'
      },
      {
        season: 'spring_bloom',
        targetMonth: 5,
        targetDay: 20,
        windowEt: 'Mai–Juuni',
        windowEn: 'May–Jun',
        titleEt: 'Rabarberi varte korje ja õievarte eemaldamine',
        titleEn: 'Harvest rhubarb stalks (twist, never cut) & snap flower stems',
        detailEt: 'Keera varred aluselt välja ja murra õievarred ära; lõpeta korje jaanipäeva paiku.',
        detailEn: 'Pull stalks cleanly with a twist, remove flower stalks, and pause harvest after midsummer.',
        taskCategory: 'harvest'
      },
      {
        season: 'summer_harvest',
        targetMonth: 7,
        targetDay: 15,
        windowEt: 'Juuli',
        windowEn: 'Jul',
        titleEt: 'Rabarberi puhkeperiood ja kastmine kuumal nädalal',
        titleEn: 'Let rhubarb foliage recharge & water during drought',
        detailEt: 'Jäta suvel lehed puhmale, et juurikas koguks varuaineid uueks hooajaks.',
        detailEn: 'Leave summer leaves intact so the crown stores energy for next spring.',
        taskCategory: 'water'
      },
      {
        season: 'autumn_prep',
        targetMonth: 10,
        targetDay: 15,
        windowEt: 'Okt',
        windowEn: 'Oct',
        titleEt: 'Rabarberi vanade lehtede koristus ja vajadusel jagamine',
        titleEn: 'Clear frosted rhubarb leaves & divide 6+ year crowns',
        detailEt: 'Eemalda kolletunud lehed pärast öökülma; üle 6 aasta vanu puhmaid võib jagada.',
        detailEn: 'Clear collapsed leaves after frost; divide overly dense 6+ year old crowns.',
        taskCategory: 'general'
      }
    ]
  },
  {
    plantId: 'spargel',
    group: 'perennial',
    nameEt: 'Spargel',
    nameEn: 'Asparagus',
    scientificName: 'Asparagus officinalis',
    hardinessZone: '3–7',
    targetPh: '6.5–7.5',
    soilTypeHintEt: 'Sügav liivakas hästi dreenitud päikeseline peenar',
    soilTypeHintEn: 'Deep sandy, well-drained sunny permanent bed',
    pruningWindowEt: 'Oktoober–november — lõika kolletunud varred maapinnalt',
    pruningWindowEn: 'October–November — cut yellowed fern fronds to ground',
    pollinationNoteEt: 'Isastaimed annavad jämedamad võrsed ja ei külva seemneid.',
    pollinationNoteEn: 'All-male hybrids (Backlim, Gijnlim) yield thicker spears with no weed seedlings.',
    winterGuardEt: 'Vastupidav Eesti talvele; 5 cm kompostimultš kaitseb juuri.',
    winterGuardEn: 'Hardy across Estonia; 5 cm autumn compost blanket protects crowns.',
    estonianVarieties: ['Backlim', 'Gijnlim', 'Mary Washington', 'Argenteuil'],
    seasons: [
      {
        season: 'dormant_winter',
        targetMonth: 3,
        targetDay: 28,
        windowEt: 'Märts–Apr',
        windowEn: 'Mar–Apr',
        titleEt: 'Sparglipeenra varakevadine kobestus ja kompost',
        titleEn: 'Top-dress asparagus bed with compost before spears emerge',
        detailEt: 'Rohi talvitunud umbrohud ettevaatlikult enne esimeste võrsete ilmumist.',
        detailEn: 'Weed gently before spears emerge and add a light layer of sifted compost.',
        taskCategory: 'feed'
      },
      {
        season: 'spring_bloom',
        targetMonth: 5,
        targetDay: 15,
        windowEt: 'Mai–Juuni',
        windowEn: 'May–Jun',
        titleEt: 'Sparglivõrsete korje (lõpeta jaanipäeval)',
        titleEn: 'Harvest tender asparagus spears until midsummer',
        detailEt: 'Korja 18–22 cm pikkused võrsed 3+ aasta vanustelt taimedelt kuni 20. juunini.',
        detailEn: 'Cut 18–22 cm spears from 3+ year beds and stop harvesting by June 20.',
        taskCategory: 'harvest'
      },
      {
        season: 'summer_harvest',
        targetMonth: 7,
        targetDay: 10,
        windowEt: 'Juuli',
        windowEn: 'Jul',
        titleEt: 'Spargli lehestiku toestamine ja järelväetamine',
        titleEn: 'Stake tall asparagus ferns & feed after harvest',
        detailEt: 'Toesta kõrged rohelised varred tuule vastu ja lisa kompostivett.',
        detailEn: 'Stake airy summer ferns against wind and feed once to recharge roots.',
        taskCategory: 'feed'
      },
      {
        season: 'autumn_prep',
        targetMonth: 10,
        targetDay: 25,
        windowEt: 'Okt–Nov',
        windowEn: 'Oct–Nov',
        titleEt: 'Spargli kolletunud varte mahalõikus ja talvemultš',
        titleEn: 'Cut yellowed asparagus ferns & mulch bed for winter',
        detailEt: 'Lõika kuivanud varred 5 cm kõrguselt maha ja kata peenar kompostiga.',
        detailEn: 'Cut fully browned ferns 5 cm above soil and blanket bed with compost.',
        taskCategory: 'general'
      }
    ]
  },
  {
    plantId: 'murulauk',
    group: 'perennial',
    nameEt: 'Murulauk',
    nameEn: 'Chives',
    scientificName: 'Allium schoenoprasum',
    hardinessZone: '2–8',
    targetPh: '6.0–7.0',
    soilTypeHintEt: 'Parasniiske viljakas aiamuld päikeses või poolvarjus',
    soilTypeHintEn: 'Moist fertile garden soil in sun or light shade',
    pruningWindowEt: 'Juuni–juuli — lõika pärast õitsemist tagasi uute mahlakate võrsete jaoks',
    pruningWindowEn: 'June–July — shear back after bloom for fresh tender regrowth',
    pollinationNoteEt: 'Lillad õiekerad on söödavad ja kimalaste lemmikud.',
    pollinationNoteEn: 'Edible purple blossoms are an early magnet for Estonian bumblebees.',
    winterGuardEt: 'Ülikülmakindel looduslik püsik kogu Eestis.',
    winterGuardEn: 'Native-level cold hardiness across all Estonian zones.',
    estonianVarieties: ['Star', 'Bohemia', 'Medium Leaf'],
    seasons: [
      {
        season: 'dormant_winter',
        targetMonth: 3,
        targetDay: 28,
        windowEt: 'Märts–Apr',
        windowEn: 'Mar–Apr',
        titleEt: 'Murulaugu kevadine puhastus ja värske kompost',
        titleEn: 'Trim wintered chive stubble & top-dress with compost',
        detailEt: 'Eemalda eelmise aasta kuivanud kõrred — värsked rohelised pealsed tärkavad aprillis.',
        detailEn: 'Clear old dry blades so tender green shoots emerge cleanly in April.',
        taskCategory: 'feed'
      },
      {
        season: 'spring_bloom',
        targetMonth: 5,
        targetDay: 15,
        windowEt: 'Mai–Juuni',
        windowEn: 'May–Jun',
        titleEt: 'Murulaugu korje ja puhma jagamine iga 3–4 aasta järel',
        titleEn: 'Harvest chives & divide crowded 3–4 year clumps',
        detailEt: 'Lõika lehti 3–4 cm kõrguselt ja jäta osa õisi aia tolmeldajatele.',
        detailEn: 'Snip stems 3–4 cm above ground and leave a few blossoms for pollinators.',
        taskCategory: 'harvest'
      },
      {
        season: 'summer_harvest',
        targetMonth: 7,
        targetDay: 5,
        windowEt: 'Juuli',
        windowEn: 'Jul',
        titleEt: 'Murulaugu noorenduslõikus pärast õitsemist',
        titleEn: 'Shear chives back after bloom for a crisp second flush',
        detailEt: 'Lõika puitunud õievarred maha ja kasta — 2 nädalaga kasvab värske saak.',
        detailEn: 'Cut spent flower stalks low and water well for a tender summer flush.',
        taskCategory: 'general'
      },
      {
        season: 'autumn_prep',
        targetMonth: 10,
        targetDay: 10,
        windowEt: 'Okt',
        windowEn: 'Oct',
        titleEt: 'Murulaugu sügisene talvituspuhastus (või potti aknalauale)',
        titleEn: 'Tidy chive clump for winter or pot a division for indoors',
        detailEt: 'Soovi korral kaevake üks väike puhmas potti, laske külmuda ja ajatage talvel toas.',
        detailEn: 'Optional: pot a small clump, let it chill outdoors, then force indoors in winter.',
        taskCategory: 'general'
      }
    ]
  },
  {
    plantId: 'tuumian',
    group: 'perennial',
    nameEt: 'Aed-liivatee (Tüümian)',
    nameEn: 'Thyme',
    scientificName: 'Thymus vulgaris',
    hardinessZone: '4–8',
    targetPh: '6.5–7.8',
    soilTypeHintEt: 'Kuiv liivane lubjarikas muld täispäikeses (ei talu talvist märga)',
    soilTypeHintEn: 'Dry gritty alkaline soil in full sun (dislikes winter wet)',
    pruningWindowEt: 'Aprill ja juuli — kärbi kolmandik rohelistest võrsetest, mitte vanasse puitu',
    pruningWindowEn: 'April & July — trim top third of green growth, never into bare old wood',
    pollinationNoteEt: 'Väga meetaim — tõmbab ligi mesilasi ja sirelasi.',
    pollinationNoteEn: 'Premier pollinator herb attracting bees and hoverflies all summer.',
    winterGuardEt: 'Kata veebruaris kuuseokstega ereda kevadpäikese ja läbikülmumise vastu.',
    winterGuardEn: 'Shield with airy spruce boughs in late winter against sunburn on frozen soil.',
    estonianVarieties: ['Deutscher Winter', 'Compactus', 'Sidruni-liivatee'],
    seasons: [
      {
        season: 'dormant_winter',
        targetMonth: 3,
        targetDay: 20,
        windowEt: 'Märts',
        windowEn: 'Mar',
        titleEt: 'Tüümiani kevadpäikese varjutamine kuuseokstega',
        titleEn: 'Keep thyme shaded from bright March sun until ground thaws',
        detailEt: 'Hoia kuuseoksad peal, kuni muld on sulanud — nii ei kuiva igihaljad lehed ära.',
        detailEn: 'Leave light spruce boughs on until roots thaw so evergreen foliage does not scorch.',
        taskCategory: 'general'
      },
      {
        season: 'spring_bloom',
        targetMonth: 4,
        targetDay: 25,
        windowEt: 'Apr–Mai',
        windowEn: 'Apr–May',
        titleEt: 'Tüümiani kevadine kujunduslõikus',
        titleEn: 'Spring shape-prune thyme above woody stems',
        detailEt: 'Kärbi talvel kuivanud tipud ja lisa ümber taime peenikest kruusa drenaažiks.',
        detailEn: 'Snip back winter-browned tips and refresh grit mulch around the crown.',
        taskCategory: 'general'
      },
      {
        season: 'summer_harvest',
        targetMonth: 7,
        targetDay: 12,
        windowEt: 'Juuli',
        windowEn: 'Jul',
        titleEt: 'Tüümiani põhikorje kuivatamiseks ja suvine kärpimine',
        titleEn: 'Harvest thyme sprigs for drying & trim spent blooms',
        detailEt: 'Korja kuival päikeselisel hommikul parima eeterlike õlide sisalduse ajal.',
        detailEn: 'Cut sprigs on a dry sunny morning at peak essential-oil aroma.',
        taskCategory: 'harvest'
      },
      {
        season: 'autumn_prep',
        targetMonth: 10,
        targetDay: 22,
        windowEt: 'Okt',
        windowEn: 'Oct',
        titleEt: 'Tüümiani talvekaitse ettevalmistus (väldi märga multši)',
        titleEn: 'Prepare airy winter spruce cover for thyme (no wet mulch)',
        detailEt: 'Ära kata raskete lehtedega; kasuta õhulisi kuuseoksi pärast püsivat külma.',
        detailEn: 'Avoid soggy leaf mulch; place airy spruce boughs once frost sets in.',
        taskCategory: 'general'
      }
    ]
  },
  {
    plantId: 'piparmunt',
    group: 'perennial',
    nameEt: 'Piparmünt',
    nameEn: 'Peppermint',
    scientificName: 'Mentha × piperita',
    hardinessZone: '3–8',
    targetPh: '6.0–7.0',
    soilTypeHintEt: 'Niiske huumusrikas muld; soovitav juuretõke või suur pott',
    soilTypeHintEn: 'Moist humus soil; grow with a root barrier or wide planter',
    pruningWindowEt: 'Juuni ja august — lõika tagasi enne õitsemist parima aroomi saamiseks',
    pruningWindowEn: 'June & August — cut back before bloom for peak flavor and fresh shoots',
    pollinationNoteEt: 'Hilisemad õied on kasulikud kimalastele ja röövputukatele.',
    pollinationNoteEn: 'Allow a few late stems to flower for hoverflies and bees.',
    winterGuardEt: 'Avamaal väga talvekindel; potis kasvav münt kaeva talveks peenrasse või kata.',
    winterGuardEn: 'Very hardy in-ground; sink potted mint into soil or insulate container for winter.',
    estonianVarieties: ['Šokolaadimünt', 'Õunmünt', 'Maroko münt', 'Harilik piparmünt'],
    seasons: [
      {
        season: 'dormant_winter',
        targetMonth: 3,
        targetDay: 28,
        windowEt: 'Märts–Apr',
        windowEn: 'Mar–Apr',
        titleEt: 'Piparmündi juuretõkke kontroll ja kevadine kompost',
        titleEn: 'Check mint root barrier & refresh top compost',
        detailEt: 'Eemalda väljapoole piiret tunginud võsundid ja lisa värsket kompostmulda.',
        detailEn: 'Pull escaped runners outside the border and top-dress with fresh compost.',
        taskCategory: 'feed'
      },
      {
        season: 'spring_bloom',
        targetMonth: 6,
        targetDay: 10,
        windowEt: 'Juuni',
        windowEn: 'Jun',
        titleEt: 'Piparmündi esimene lõikus tee kuivatamiseks',
        titleEn: 'First peppermint harvest before flowering',
        detailEt: 'Lõika varred 5–7 cm kõrguselt maha vahetult enne õitsemist ja kuivata varjus.',
        detailEn: 'Cut stems 5–7 cm above ground just before flowering and dry in shade.',
        taskCategory: 'harvest'
      },
      {
        season: 'summer_harvest',
        targetMonth: 8,
        targetDay: 12,
        windowEt: 'Aug',
        windowEn: 'Aug',
        titleEt: 'Piparmündi teine suvine korje ja kastmine',
        titleEn: 'Second summer mint cut & moisture check',
        detailEt: 'Kasta kuival ajal juurelt (mitte lehtedele), et vältida mündiroostet.',
        detailEn: 'Water at soil level rather than foliage to avoid mint rust.',
        taskCategory: 'harvest'
      },
      {
        season: 'autumn_prep',
        targetMonth: 10,
        targetDay: 18,
        windowEt: 'Okt',
        windowEn: 'Oct',
        titleEt: 'Piparmündi varte sügisene lõikus ja potitaime kaitse',
        titleEn: 'Cut back spent mint stems & winter-protect potted mint',
        detailEt: 'Lõika haiged lehed maha; potis kasvav piparmünt tõsta talveks tuulevarju ja kata.',
        detailEn: 'Trim back old stems; insulate container-grown mint against deep freezes.',
        taskCategory: 'general'
      }
    ]
  }
];

const ENTITY_NAME_KEYWORDS: Array<{ plantId: string; pattern: RegExp }> = [
  { plantId: 'ounapuu', pattern: /(õunapuu|ounapuu|apple|valge klaar|kuldrenett)/i },
  { plantId: 'kirsipuu', pattern: /(kirsipuu|kirss|cherry)/i },
  { plantId: 'ploomipuu', pattern: /(ploomipuu|ploom|plum)/i },
  { plantId: 'mustsorstar', pattern: /(must\s*sõstar|mustsorstar|blackcurrant)/i },
  { plantId: 'punanesorstar', pattern: /(punane\s*sõstar|punanesorstar|redcurrant)/i },
  { plantId: 'karusmari', pattern: /(karusmari|tikker|gooseberry)/i },
  { plantId: 'vaarikas', pattern: /(vaarik|raspberry)/i },
  { plantId: 'mustikas', pattern: /(mustik|blueberry)/i },
  { plantId: 'maasikas', pattern: /(maasik|strawberry)/i },
  { plantId: 'kuslapuu', pattern: /(kuslapuu|haskap|honeyberry)/i },
  { plantId: 'viinapuu', pattern: /(viinapuu|viinamari|grape)/i },
  { plantId: 'rabarber', pattern: /(rabarber|rhubarb)/i },
  { plantId: 'spargel', pattern: /(spargel|asparagus)/i },
  { plantId: 'murulauk', pattern: /(murulauk|chive)/i },
  { plantId: 'tuumian', pattern: /(tüümian|tuumian|liivatee|thyme)/i },
  { plantId: 'piparmunt', pattern: /(piparmünt|piparmunt|münt|mint)/i }
];

const KNOWN_PERENNIAL_IDS = new Set(ESTONIAN_PERENNIAL_PROFILES.map((p) => p.plantId));

function recordMatch(
  map: Map<string, OwnedPerennialMatch>,
  plantId: string,
  sourceLabel: string
): void {
  if (!KNOWN_PERENNIAL_IDS.has(plantId)) return;
  const existing = map.get(plantId);
  if (existing) {
    existing.count += 1;
    if (!existing.sources.includes(sourceLabel)) {
      existing.sources.push(sourceLabel);
    }
  } else {
    map.set(plantId, {
      plantId,
      count: 1,
      sources: [sourceLabel]
    });
  }
}

export function detectOwnedPerennialMatches(
  beds: GardenBed[],
  yardEntities: GardenEntity[] = []
): Map<string, OwnedPerennialMatch> {
  const matches = new Map<string, OwnedPerennialMatch>();

  for (const bed of beds) {
    for (const cell of bed.plantings || []) {
      if (KNOWN_PERENNIAL_IDS.has(cell.plantId)) {
        recordMatch(matches, cell.plantId, bed.name);
      }
    }
  }

  for (const entity of yardEntities) {
    if (entity.deletedAt || entity.visible === false) continue;
    if (entity.category !== 'tree' && entity.category !== 'shrub') continue;

    const label = entity.name || entity.subType;
    const explicitId = entity.botanicalData?.plantId;
    if (explicitId && KNOWN_PERENNIAL_IDS.has(explicitId)) {
      recordMatch(matches, explicitId, label);
      continue;
    }

    let matchedByName = false;
    for (const rule of ENTITY_NAME_KEYWORDS) {
      if (rule.pattern.test(entity.name || '')) {
        recordMatch(matches, rule.plantId, label);
        matchedByName = true;
      }
    }
    if (matchedByName) continue;

    switch (entity.subType) {
      case 'apple_tree':
        recordMatch(matches, 'ounapuu', label);
        break;
      case 'plum_tree':
        recordMatch(matches, 'ploomipuu', label);
        break;
      case 'cherry_tree':
        recordMatch(matches, 'kirsipuu', label);
        break;
      case 'berry_bush':
        recordMatch(matches, 'mustsorstar', label);
        break;
      case 'raspberry_row':
        recordMatch(matches, 'vaarikas', label);
        break;
      case 'herb_patch':
        recordMatch(matches, 'tuumian', label);
        break;
      default:
        break;
    }
  }

  return matches;
}

export function buildPerennialMilestoneKey(
  plantId: string,
  season: PerennialCareSeason,
  year: number
): string {
  return `perennial:${plantId}:${season}:${year}`;
}

export function buildPerennialTaskPayload(
  profile: PerennialCareProfile,
  seasonTask: PerennialSeasonTask,
  year: number,
  language: 'et' | 'en'
): PerennialTaskBatchItem {
  const isEn = language === 'en';
  const mm = String(seasonTask.targetMonth).padStart(2, '0');
  const dd = String(seasonTask.targetDay).padStart(2, '0');
  return {
    title: isEn ? seasonTask.titleEn : seasonTask.titleEt,
    dueDate: `${year}-${mm}-${dd}`,
    category: seasonTask.taskCategory,
    plantId: profile.plantId,
    milestoneKey: buildPerennialMilestoneKey(profile.plantId, seasonTask.season, year),
    source: 'milestone'
  };
}

export function buildSeasonalOrchardTaskBatch(params: {
  profiles: PerennialCareProfile[];
  season: PerennialCareSeason;
  year: number;
  language: 'et' | 'en';
  existingMilestoneKeys: Set<string>;
}): PerennialTaskBatchItem[] {
  const items: PerennialTaskBatchItem[] = [];
  for (const profile of params.profiles) {
    const taskDef = profile.seasons.find((s) => s.season === params.season);
    if (!taskDef) continue;
    const payload = buildPerennialTaskPayload(profile, taskDef, params.year, params.language);
    if (!params.existingMilestoneKeys.has(payload.milestoneKey)) {
      items.push(payload);
    }
  }
  return items;
}
