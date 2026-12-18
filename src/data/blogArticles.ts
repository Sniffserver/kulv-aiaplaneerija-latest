import { KULV_ILLUSTRATIONS } from './kulvIllustrations';
import { CURATED_EVIDENCE_ARTICLES } from './curatedEvidenceArticles';

export type BlogCategory =
  | 'crop_rotation'
  | 'soil_health'
  | 'climate'
  | 'ipm'
  | 'companion'
  | 'folk_wisdom';

export type BlogSourceKind = 'science' | 'folk_wisdom';

export type BlogEvidenceKind =
  | 'scientific_study'
  | 'science_explainer'
  | 'expert_explainer'
  | 'field_guide'
  | 'local_cultivar_info'
  | 'practical_guide'
  | 'gardener_experience'
  | 'estonian_folklore';

export type BlogSvgPlateId = 'estonian-berries-polli' | 'berta-moon-sowing';

export interface BlogSection {
  heading: string;
  body: string;
}

export type BlogSeason = 'spring' | 'summer' | 'autumn' | 'winter';

export interface BlogArticle {
  id: string;
  titleEt: string;
  titleEn: string;
  summaryEt: string;
  summaryEn: string;
  contentEt: string[];
  contentEn: string[];
  sourceKind: BlogSourceKind;
  evidenceKind?: BlogEvidenceKind;
  evidenceLabelEt?: string;
  evidenceLabelEn?: string;
  primarySourceName?: string;
  primarySourceDomain?: string;
  sourceUrl?: string;
  sourceCitationEt?: string;
  sourceCitationEn?: string;
  sourceNoteEt?: string;
  sourceNoteEn?: string;
  svgPlateId?: BlogSvgPlateId;
  category: BlogCategory;
  categoryLabelEt: string;
  categoryLabelEn: string;
  seasons?: BlogSeason[];
  relatedPlantIds?: string[];
  readTimeMinutes: number;
  publishedDate: string;
  author: string;
  authorRole: string;
  institutionalAffiliation: string;
  tags: string[];
  illustrationUrl: string;
  illustrationAltEt: string;
  illustrationAltEn: string;
  illustrationCaptionEt: string;
  illustrationCaptionEn: string;
  keyTakeawaysEt: string[];
  keyTakeawaysEn: string[];
  sectionsEt: BlogSection[];
  sectionsEn: BlogSection[];
  tipsAndTricksEt: string[];
  tipsAndTricksEn: string[];
}

const DEFAULT_SEASONS_BY_ARTICLE_ID: Record<string, BlogSeason[]> = {
  'folk-nettle-horsetail-brews': ['spring', 'summer'],
  'folk-moon-wind-bird-cherry-lore': ['spring'],
  'companion-planting-nordic-handbook': ['spring', 'summer'],
  'folk-estonian-companion-homestead-tricks': ['spring', 'summer'],
  'nordic-tips-tricks-microclimate-beds': ['spring', 'summer', 'autumn'],
  'crop-rotation-science-clubroot': ['winter', 'spring', 'autumn'],
  'nordic-soil-health-rhizobium': ['spring', 'autumn'],
  'spring-frost-gdd-science': ['spring'],
  'integrated-pest-management-nordic': ['summer'],
  'nordic-berry-pollinator-guilds': ['spring', 'summer']
};

const DEFAULT_RELATED_PLANTS_BY_ARTICLE_ID: Record<string, string[]> = {
  'folk-nettle-horsetail-brews': ['tomat', 'kurk', 'mustsorstar', 'kapsas'],
  'folk-moon-wind-bird-cherry-lore': ['kartul', 'hernes', 'porgand', 'redis'],
  'companion-planting-nordic-handbook': ['tomat', 'basiilik', 'porgand', 'sibul', 'tagetes'],
  'folk-estonian-companion-homestead-tricks': ['redis', 'porgand', 'kapsas', 'kummel'],
  'nordic-tips-tricks-microclimate-beds': ['lehtsalat', 'spinat', 'redis', 'rucola'],
  'crop-rotation-science-clubroot': ['kapsas', 'brokoli', 'hernes', 'kartul'],
  'nordic-soil-health-rhizobium': ['hernes', 'aeduba', 'polduba', 'peet'],
  'spring-frost-gdd-science': ['porgand', 'hernes', 'spinat', 'kartul'],
  'integrated-pest-management-nordic': ['porgand', 'sibul', 'kapsas', 'till'],
  'nordic-berry-pollinator-guilds': ['mustsorstar', 'karusmari', 'maasikas', 'kurgirohi', 'murulauk']
};

export function getArticleSeasons(article: BlogArticle): BlogSeason[] {
  if (article.seasons && article.seasons.length > 0) {
    return article.seasons;
  }
  return DEFAULT_SEASONS_BY_ARTICLE_ID[article.id] || ['spring', 'summer'];
}

export function getArticleRelatedPlantIds(article: BlogArticle): string[] {
  if (article.relatedPlantIds && article.relatedPlantIds.length > 0) {
    return article.relatedPlantIds;
  }
  return DEFAULT_RELATED_PLANTS_BY_ARTICLE_ID[article.id] || [];
}

export type EvidenceTone = 'science' | 'guide' | 'practice' | 'folk';

export interface ArticleEvidenceMeta {
  kind: BlogEvidenceKind;
  label: string;
  tone: EvidenceTone;
  primarySource: string;
  domain?: string;
  citation: string;
  note?: string;
  sourceUrl?: string;
}

export function getArticleEvidenceMeta(
  article: BlogArticle,
  language: 'et' | 'en'
): ArticleEvidenceMeta {
  const isEn = language === 'en';
  const isFolk = article.sourceKind === 'folk_wisdom';
  const kind: BlogEvidenceKind =
    article.evidenceKind || (isFolk ? 'estonian_folklore' : 'science_explainer');

  const label = isEn
    ? article.evidenceLabelEn || (isFolk ? 'Folk Wisdom' : article.categoryLabelEn)
    : article.evidenceLabelEt || (isFolk ? 'Rahvatarkus' : article.categoryLabelEt);

  let tone: EvidenceTone = 'science';
  if (kind === 'estonian_folklore') {
    tone = 'folk';
  } else if (kind === 'gardener_experience' || kind === 'practical_guide') {
    tone = 'practice';
  } else if (
    kind === 'expert_explainer' ||
    kind === 'field_guide' ||
    kind === 'local_cultivar_info'
  ) {
    tone = 'guide';
  }

  const primarySource =
    article.primarySourceName ||
    (isFolk ? (isEn ? 'Estonian Folk Lore' : 'Eesti rahvapärimus') : article.author);

  const citation = isEn
    ? article.sourceCitationEn || article.institutionalAffiliation
    : article.sourceCitationEt || article.institutionalAffiliation;

  const note = isEn ? article.sourceNoteEn : article.sourceNoteEt;

  return {
    kind,
    label,
    tone,
    primarySource,
    domain: article.primarySourceDomain,
    citation,
    note,
    sourceUrl: article.sourceUrl
  };
}

export const BLOG_ARTICLES: BlogArticle[] = [
  {
    id: 'folk-nettle-horsetail-brews',
    titleEt: 'Eesti rahvatarkus: nõgeseleotis, põldosi ja kodused taimeteed',
    titleEn: 'Estonian Folk Wisdom: Nettle Liquid Feed, Horsetail & Garden Brews',
    summaryEt:
      'Kuidas valmistada kevadisest kõrvenõgesest väekas kastmisleotis ja põldosjast tugevdav taimekeedus kurkidele, tomatitele ja marjapõõsastele.',
    summaryEn:
      'How to prepare a traditional spring stinging-nettle liquid feed and field horsetail decoction for cucumbers, tomatoes, and berry bushes.',
    sourceKind: 'folk_wisdom',
    category: 'folk_wisdom',
    categoryLabelEt: 'Rahvatarkus',
    categoryLabelEn: 'Folk Wisdom',
    readTimeMinutes: 4,
    publishedDate: '2026-04-04',
    author: 'Eesti rahvapärimus',
    authorRole: 'Rahvatarkus',
    institutionalAffiliation: 'Eesti taluaia pärimus ja taimetarkus',
    tags: ['Rahvatarkus', 'Nõgeseleotis', 'Põldosi', 'Taimeteed', 'Looduslik väetis'],
    illustrationUrl: KULV_ILLUSTRATIONS.editorialHerbalBrews.src,
    illustrationAltEt:
      'Botaaniline akvarell värsketest kõrvenõgestest tammetünnis ja põldosjast vanaaegses kastekannus',
    illustrationAltEn:
      'Botanical watercolor of fresh stinging nettle steeping in an oak bucket beside field horsetail and a vintage watering can',
    illustrationCaptionEt: 'Kõrvenõgese tünnileotis ja põldosja tõmmis — vana Eesti taluaia kuldne paar.',
    illustrationCaptionEn: 'Stinging nettle barrel brew and horsetail infusion — a classic Estonian homestead pair.',
    keyTakeawaysEt: [
      'Korja kõrvenõgesed enne õitsemist ja leota plast- või puitanumas 7–14 päeva, kuni vaht kaob.',
      'Lahjenda valmis nõgeseleotist kastmisel alati 1:10 ning lehepritsimisel 1:20 veega.',
      'Põldosja keedus sobib eriti hästi maasikatele, kurkidele, tomatitele ja karusmarjadele.'
    ],
    keyTakeawaysEn: [
      'Gather young stinging nettles before flowering and steep in wood or plastic for 7–14 days until foaming stops.',
      'Always dilute finished nettle brew 1:10 for soil watering and 1:20 for gentle foliar misting.',
      'Field horsetail decoction is a favorite traditional tonic for strawberries, cucumbers, tomatoes, and gooseberries.'
    ],
    sectionsEt: [
      {
        heading: 'Nõgeseleotise valmistamine',
        body: 'Täida puust või plastist ämber pooleldi hakitud noorte kõrvenõgestega enne seemnete valmimist ning vala peale vihmavett, jättes üles käärimisruumi. Sega korra päevas ja hoia anumat poolvarjus — sooja ilmaga valmib tume, selginenud leotis umbes kümne päevaga.'
      },
      {
        heading: 'Kellele nõgeseleotis sobib ja kellele mitte',
        body: 'Vanarahvas kastis nõgeseleotisega (1 osa leotist, 10 osa vett) kapsaid, tomateid, kurke, kõrvitsaid ja viljapuid kevadest jaanipäevani. Sibulatele, küüslaugule, hernestele ja ubadele nõgesevett ei antud, sest neile meeldib tagasihoidlikum muld.'
      },
      {
        heading: 'Põldosja keedus ja varemerohu vesi',
        body: 'Põldosjast tehti keedust: 100 g kuivatatud või 1 kg värsket põldosja leotati ööpäev 10 liitris vees, keedeti tasasel tulel 20 minutit ja jahutati. Lahjendatult 1:5 pritsiti sellega päikeselisel hommikul kurke, marjapõõsaid ja roose.'
      },
      {
        heading: 'Kuidas vähendada lõhna taluõues',
        body: 'Kui tünn asub maja lähedal, visati kääriva nõgesevee sisse peotäis kummeliõisi, palderjani või paar labidatäit head aiamulda. Nii jäi õueõhk värskemaks ja leotis valmis rahulikumalt.'
      }
    ],
    sectionsEn: [
      {
        heading: 'Brewing Stinging Nettle Feed',
        body: 'Half-fill a wooden or plastic bucket with chopped young nettles gathered before seeding, cover with rainwater, and leave headspace for bubbling. Stir once daily in light shade; in warm weather the brew clears and finishes in about ten days.'
      },
      {
        heading: 'Where to Pour Nettle Water',
        body: 'Estonian homesteaders watered cabbages, tomatoes, cucumbers, squash, and young berry shrubs with 1:10 diluted nettle brew from spring until Midsummer. Onions, garlic, peas, and beans were left unfertilized with nettle water.'
      },
      {
        heading: 'Field Horsetail Decoction',
        body: 'Soak 1 kg fresh (or 100 g dried) field horsetail in 10 liters of rainwater for 24 hours, simmer gently for 20 minutes, cool, and strain. Dilute 1:5 and mist cucumbers, strawberries, and gooseberries on a calm, sunny morning.'
      },
      {
        heading: 'Keeping the Barrel Fresh',
        body: 'Drop a handful of chamomile blossoms, valerian leaves, or a scoop of dark garden soil into the steeping barrel to soften the sharp aroma near the house.'
      }
    ],
    tipsAndTricksEt: [
      'Ära kasuta nõgeseleotise jaoks metallämbrit — puit, keraamika või plast on parimad.',
      'Kasta leotisega alati niisket mulda pärast vihma või õhtust kastmist.',
      'Lõpeta nõgesega väetamine juuli keskpaigas, et viljad ja püsikud jõuaksid sügiseks küpseda.',
      'Kurnatud nõgesevarred pane komposti või kõrvitsapeenra multšiks.'
    ],
    tipsAndTricksEn: [
      'Avoid metal buckets for steeping; use wood, stoneware, or food-grade plastic.',
      'Always apply diluted liquid feed onto already damp soil after rain or evening watering.',
      'Stop nettle feeding by mid-July so fruiting crops and perennials ripen properly before autumn.',
      'Toss strained nettle stems straight onto the compost heap or under squash mulch.'
    ],
    contentEt: [
      'Täida puust või plastist ämber pooleldi hakitud noorte kõrvenõgestega enne seemnete valmimist ning vala peale vihmavett, jättes üles käärimisruumi. Sega korra päevas ja hoia anumat poolvarjus — sooja ilmaga valmib tume, selginenud leotis umbes kümne päevaga.',
      'Vanarahvas kastis nõgeseleotisega (1 osa leotist, 10 osa vett) kapsaid, tomateid, kurke, kõrvitsaid ja viljapuid kevadest jaanipäevani. Sibulatele, küüslaugule, hernestele ja ubadele nõgesevett ei antud, sest neile meeldib tagasihoidlikum muld.',
      'Põldosjast tehti keedust: 100 g kuivatatud või 1 kg värsket põldosja leotati ööpäev 10 liitris vees, keedeti tasasel tulel 20 minutit ja jahutati. Lahjendatult 1:5 pritsiti sellega päikeselisel hommikul kurke, marjapõõsaid ja roose.'
    ],
    contentEn: [
      'Half-fill a wooden or plastic bucket with chopped young nettles gathered before seeding, cover with rainwater, and leave headspace for bubbling.',
      'Water cabbages, tomatoes, cucumbers, and squash with 1:10 diluted nettle brew from spring until Midsummer, skipping onions, garlic, peas, and beans.',
      'Soak field horsetail in rainwater for 24 hours, simmer 20 minutes, cool, strain, and mist diluted 1:5 on calm sunny mornings.'
    ]
  },
  {
    id: 'folk-moon-wind-bird-cherry-lore',
    titleEt: 'Kuufaasid, tuuled ja toominga õitsemine Eesti aiatöödes',
    titleEn: 'Moon Phases, Winds & Bird Cherry Bloom in Estonian Garden Lore',
    summaryEt:
      'Kuidas vanad Eesti aednikud lugesid noorkuud ja vanakuud, kase hiirekõrvu, toomingatalve ning kevadtuulte suunda külviaja valimisel.',
    summaryEn:
      'How traditional Estonian gardeners read waxing and waning moons, birch leaf-out, bird cherry frosts, and spring wind directions.',
    sourceKind: 'folk_wisdom',
    category: 'folk_wisdom',
    categoryLabelEt: 'Rahvatarkus',
    categoryLabelEn: 'Folk Wisdom',
    readTimeMinutes: 5,
    publishedDate: '2026-04-01',
    author: 'Eesti rahvapärimus',
    authorRole: 'Rahvatarkus',
    institutionalAffiliation: 'Eesti rahvakalender ja loodusvaatlus',
    tags: ['Rahvatarkus', 'Kuufaasid', 'Toominga õitsemine', 'Ilmatarkus', 'Külviaeg'],
    illustrationUrl: KULV_ILLUSTRATIONS.editorialMoonWeather.src,
    illustrationAltEt:
      'Õitsvad valged toomingaoksad ja kuufaasid Eesti palkmaja aia kohal varakevadises hämarikus',
    illustrationAltEn:
      'Blooming white bird cherry branches and lunar phases rising over a traditional Estonian log cottage garden',
    illustrationCaptionEt: 'Toominga õitsemine ja kevadine kuukaar — looduse oma külvikalender Eesti aias.',
    illustrationCaptionEn: 'Bird cherry bloom and spring lunar phases — nature’s own sowing calendar in Estonia.',
    keyTakeawaysEt: [
      'Noorkuuga (kasvav kuu) külvati kõik, mis kasvab maa peal: salat, hernes, uba, tomat ja kurk.',
      'Vanakuuga (kahanev kuu) pandi mulda juurviljad (porgand, peet, kartul), rohiti ja lõigati oksi.',
      'Toominga õitsemine tõi kaasa „toomingatalve“ — õrnad taimed jäeti välja istutamisega pärast seda.'
    ],
    keyTakeawaysEn: [
      'Waxing moon (growing light) favored above-ground crops: lettuce, peas, beans, tomatoes, and cucumbers.',
      'Waning moon favored root crops (carrots, beets, potatoes), weeding, pruning, and winter preserves.',
      'Bird cherry blossom signaled "toomingatalv" cold snaps — tender plants waited until bloom passed.'
    ],
    sectionsEt: [
      {
        heading: 'Noorkuu ja vanakuu lihtne reegel',
        body: 'Eesti rahvatarkus jagas aiatööd selgelt kaheks. Kasvava kuu ajal liikus mahl ülespoole, mistõttu külvati lehtköögivilju, maitsetaimi, herneid ja viljakandvaid taimi. Kahaneva kuu ajal koondus jõud juurtesse — see oli parim aeg kartuli, porgandi, kaalika ja sibula mulda panemiseks ning umbrohu kitkumiseks.'
      },
      {
        heading: 'Kase hiirekõrvad ja toominga õitsemine',
        body: 'Kui kaselehed olid „hiirekõrva“ suurused, oli muld soojenenud herne, porgandi ja kaera külviks. Kui aga valge toomingas lõi õide, teati oodata külma tuult ja öökülma („toomingatalv“) — kurgid, kõrvitsad ja oad ootasid oma järge, kuni toomingaõied langema hakkasid.'
      },
      {
        heading: 'Tuulte suund ja hommikune kaste',
        body: 'Põhja- ja idatuulega hoiduti õrnade seemnete külvamisest, sest kuiv tuul võttis mullast elujõu; lõuna- ja läänetuult peeti kasvutuuletuseks. Rikkalik hommikune kaste rohul tähendas selget ja sooja päeva, kaste puudumine aga lähenevat vihma.'
      },
      {
        heading: 'Rahvakalendri tähised aias',
        body: 'Jüripäevast (23. aprill) algas kevadtööde hooaeg ja peenarde ettevalmistus. Jaanipäev (24. juuni) oli piiriks: enne jaani lõpetati viimased suured külvid, pärast jaani koguti ravimtaimi ning tehti sügiseste kiirkultuuride (redis, till, spinat) korduskülve.'
      }
    ],
    sectionsEn: [
      {
        heading: 'The Simple Waxing & Waning Moon Rule',
        body: 'Estonian lore split garden work cleanly in two. During the waxing moon, sap rose upward for leafy greens, herbs, peas, and fruiting crops. During the waning moon, vigor settled into the roots — the favored window for potatoes, carrots, beets, onions, and weeding.'
      },
      {
        heading: 'Birch Mouse-Ears & Bird Cherry Frost',
        body: 'When birch buds opened to the size of mouse ears ("hiirekõrvad"), soil was warm enough for peas and carrots. When white bird cherry burst into bloom, gardeners braced for the chilly "toomingatalv" snap and held tender beans, cucumbers, and squash until petals fell.'
      },
      {
        heading: 'Reading Spring Winds & Morning Dew',
        body: 'Dry north and east winds were avoided on sowing days, while soft south and west breezes were welcomed as growing winds. Heavy morning dew promised a fair warm day; dry grass at dawn hinted at approaching rain.'
      },
      {
        heading: 'Seasonal Markers: St. George’s Day to Midsummer',
        body: 'St. George’s Day (April 23) opened the spring bed-prep season. Midsummer (June 24) marked the turn: main plantings finished before Midsummer, while medicinal herbs and fast autumn resowings followed afterward.'
      }
    ],
    tipsAndTricksEt: [
      'Jälgi oma kodukoha puid: kase lehtimine ja sireli õitsemine peegeldavad täpselt just sinu aia mikrokliimat.',
      'Külva juurviljad ja tee rohimistööd rahuliku tuulevaikse õhtupoolikuga kahaneval kuul.',
      'Pane tähele, millal õitsevad võililled — täisõites võililleaasal on maa juba kartuli panekuks paras.'
    ],
    tipsAndTricksEn: [
      'Watch trees in your own yard: birch leaf-out and lilac bloom mirror your exact local microclimate.',
      'Sow roots and tackle deep weeding on calm waning-moon afternoons.',
      'Notice when dandelions hit full bloom — traditionally a sign that soil is ready for planting potatoes.'
    ],
    contentEt: [
      'Eesti rahvatarkus jagas aiatööd selgelt kaheks. Kasvava kuu ajal liikus mahl ülespoole, mistõttu külvati lehtköögivilju, maitsetaimi, herneid ja viljakandvaid taimi.',
      'Kui kaselehed olid hiirekõrva suurused, oli muld soojenenud herne ja porgandi külviks. Toominga õitsemine tõi kaasa toomingatalve.',
      'Põhja- ja idatuulega hoiduti õrnade seemnete külvamisest; lõuna- ja läänetuult peeti kasvutuuleks.'
    ],
    contentEn: [
      'Estonian lore split garden work into waxing moon (above-ground greens and fruiting crops) and waning moon (roots and weeding).',
      'Birch mouse-ear leaves signaled pea and carrot sowing; bird cherry bloom warned of late cold snaps.',
      'Soft south and west winds were favored for sowing days, while heavy morning dew promised warm weather.'
    ]
  },
  {
    id: 'companion-planting-nordic-handbook',
    titleEt: 'Kaaslastaimede praktiline käsiraamat: kuidas peenar ise kahjureid peletab',
    titleEn: 'Nordic Companion Planting Handbook: Designing Self-Defending Beds',
    summaryEt:
      'Kolm lihtsat põhimõtet, kuidas laduda ühte peenrasse kõrged põhjataimed, lõhnakilbid ja madalad pinnakatjad — nii avamaal kui kasvuhoones.',
    summaryEn:
      'Three simple principles for layering north-edge tall crops, aromatic pest shields, and living groundcovers in raised beds and greenhouses.',
    sourceKind: 'science',
    category: 'companion',
    categoryLabelEt: 'Seltsilistaimed ja nipid',
    categoryLabelEn: 'Companions & Tips',
    readTimeMinutes: 5,
    publishedDate: '2026-03-26',
    author: 'KÜLV agronoomia toimetus',
    authorRole: 'Segaviljeluse ja aiaökoloogia spetsialist',
    institutionalAffiliation: 'METK & RHS Companion Research',
    tags: ['Kaaslastaimed', 'Segupeenrad', 'Peiulill', 'Basiilik', 'Nippe'],
    illustrationUrl: KULV_ILLUSTRATIONS.editorialCompanionGuild.src,
    illustrationAltEt:
      'Botaaniline illustratsioon kõrgpeenrast tomatite, peiulillede, basiiliku, aedtilli ja murulauguga',
    illustrationAltEn:
      'Botanical illustration of a Nordic raised bed layered with tomatoes, marigolds, basil, dill, and chives',
    illustrationCaptionEt: 'Kihiline põhjamaine peenar: kõrged taimed põhjas, lõhnavad kaitsjad keskel ja lõunaservas.',
    illustrationCaptionEn: 'Layered Nordic bed: tall crops to the north, aromatic defenders across the center and south rim.',
    keyTakeawaysEt: [
      'Paiguta kõrged taimed (tomat, mais, hernes, päevalill) alati peenra põhjaserva, et lõunapäike jääks vabaks.',
      'Sega eri botaanilisi sugukondi (nt porgand + sibul, kapsas + peet + till), et kahjurid ei leiaks peremeestaime.',
      'Jäta peenra igasse nurka vähemalt üks õitsev nektari- või püünistaim (peiulill, saialill, mungalill).'
    ],
    keyTakeawaysEn: [
      'Place tall crops (tomatoes, corn, peas, sunflowers) along the north edge so southern sun reaches low plants.',
      'Mix unrelated botanical families (carrot + onion, cabbage + beet + dill) to disrupt pest host-finding.',
      'Anchor bed corners with flowering nectar or trap plants such as marigolds, calendula, or nasturtiums.'
    ],
    sectionsEt: [
      {
        heading: 'Päikesereegel: kõrge põhja, madal lõunasse',
        body: 'Põhjamaade madalama päikesekaare all võib üks valesti paigutatud tomatirida varjutada poole peenrast. Kui sead ronitaimed ja kõrged kultuurid põhjaserva, saavad keskmise kihi köögiviljad ja lõunaserva ürdid maksimaalse valguse.'
      },
      {
        heading: 'Lõhnakilbid ja juurekihtide jagamine',
        body: 'Sibula ja küüslaugu väävliühendid peidavad porgandi lõhna porgandikärbse eest, samal ajal kui sügava juurega peet ja pinnapealse juurega kapsas toituvad mulla eri kihtidest ilma omavahel võistlemata.'
      },
      {
        heading: 'Püünistaimed ja röövputukate nektaribaar',
        body: 'Mungalill meelitab lehetäid põhikultuurilt endale, peiulille juureeritised pärsivad nematoode ning õitsev aedtill ja kurgirohi toovad peenrasse sirelased, lepatriinud ja kimalased.'
      },
      {
        heading: 'Naabrid, keda hoida lahus',
        body: 'Ära istuta kõrvuti tomatit ja kartulit (ühine lehemädanik Phytophthora infestans) ega kaunvilju ja laugulisi (sibula juureeritised pidurdavad herne ja oa mügarbaktereid).'
      }
    ],
    sectionsEn: [
      {
        heading: 'The Sun Rule: Tall North, Low South',
        body: 'Under lower Nordic sun angles, one misplaced row of tall tomatoes can shade half a bed. Anchoring tall or trellised crops on the north edge keeps mid-canopy roots and south-rim herbs bathed in sun.'
      },
      {
        heading: 'Aromatic Masks & Root-Depth Sharing',
        body: 'Allium sulfur volatiles obscure carrot scent from carrot rust fly, while deep-rooted beets and shallow-rooted cabbages draw water and nutrients from distinct soil layers without colliding.'
      },
      {
        heading: 'Trap Crops & Beneficial Nectar Bars',
        body: 'Nasturtiums pull aphids away from prized vegetables, marigolds suppress soil nematodes, and flowering dill or borage keeps hoverflies, ladybugs, and bumblebees working all season.'
      },
      {
        heading: 'Pairs to Separate',
        body: 'Keep tomatoes and potatoes in separate beds to reduce shared late blight pressure, and separate peas or beans from onions and garlic so allium exudates do not suppress nitrogen-fixing bacteria.'
      }
    ],
    tipsAndTricksEt: [
      'Kasuta KÜLV koosluste tööriista „Eelvaade & rakenda“, et paigutada taimed automaatselt põhjasuuna järgi.',
      'Külva aedtilli igasse peenrasse vaid paar näpuotsatäit — lase 2–3 taimel kindlasti õide minna.',
      'Istuta peiulill kasvuhoone ukseava äärde ja tomatiridade otstesse.'
    ],
    tipsAndTricksEn: [
      'Use KULV’s Guild Preview & Apply tool to align tall crops automatically to your yard’s exact north angle.',
      'Scatter just a pinch of dill in each bed and let 2–3 plants flower for parasitic wasps.',
      'Tuck French marigolds beside greenhouse doorways and at the ends of tomato rows.'
    ],
    contentEt: [
      'Põhjamaade madalama päikesekaare all sead ronitaimed ja kõrged kultuurid põhjaserva, et keskmine ja lõunapoolne kiht saaksid maksimaalselt valgust.',
      'Sibula väävliühendid peidavad porgandi lõhna porgandikärbse eest, sügava juurega peet ja pinnapealse juurega kapsas ei võistle.',
      'Mungalill meelitab lehetäid põhikultuurilt endale, peiulill pärsib nematoode ja õitsev till toob peenrasse röövputukad.'
    ],
    contentEn: [
      'Anchor tall crops along the north edge under Nordic sun angles so low herbs and greens stay sunlit.',
      'Pair aromatic alliums with carrots and combine deep-rooted beets with shallow cabbages.',
      'Use nasturtiums as aphid trap crops, marigolds for nematodes, and flowering dill for hoverflies.'
    ]
  },
  {
    id: 'folk-estonian-companion-homestead-tricks',
    titleEt: 'Vanaema peenranipid ja rahvapärased taimenaabrid',
    titleEn: "Grandmother's Bed Tricks & Traditional Estonian Plant Neighbors",
    summaryEt:
      'Ajaproovile vastu pidanud Eesti taluaia nipid: redise-porgandi segakülv, kummel kui „taimede arst“, lehtpuutuhk kapsapeenras ja munakoored.',
    summaryEn:
      'Time-tested Estonian homestead tricks: carrot-and-radish mixed rows, chamomile as the plant healer, hardwood ash around brassicas, and crushed eggshells.',
    sourceKind: 'folk_wisdom',
    category: 'folk_wisdom',
    categoryLabelEt: 'Rahvatarkus',
    categoryLabelEn: 'Folk Wisdom',
    readTimeMinutes: 4,
    publishedDate: '2026-03-22',
    author: 'Eesti rahvapärimus',
    authorRole: 'Rahvatarkus',
    institutionalAffiliation: 'Eesti taluaedade suuline pärimus',
    tags: ['Rahvatarkus', 'Peenranipid', 'Puutuhk', 'Kummel', 'Kaaslastaimed'],
    illustrationUrl: KULV_ILLUSTRATIONS.guideFruitTree.src,
    illustrationAltEt: 'Botaaniline illustratsioon õunapuust ja Eesti taluaia viljapuuaiast',
    illustrationAltEn: 'Botanical illustration of an apple tree and traditional Estonian orchard garden',
    illustrationCaptionEt: 'Taluaia viljapuude alusrinne ja peenranipid on antud edasi põlvest põlve.',
    illustrationCaptionEn: 'Homestead orchard rings and bed tricks passed down across generations.',
    keyTakeawaysEt: [
      'Sega aeglase porgandiseemne hulka rediseseemneid — redis tärkab nädalaga ja näitab rohimiseks read kätte.',
      'Puhas lehtpuutuhk kapsa- ja sibulapeenra ümber oli taluaia lemmikvõte mulla rikastamiseks.',
      'Kummelit külvati peenraservadesse ja õunapuude alla kui leebet „taimede arsti“.'
    ],
    keyTakeawaysEn: [
      'Mix radish seeds into slow carrot rows — radishes sprout in a week and mark rows clearly for weeding.',
      'Clean hardwood ash dusted around cabbage and onion beds was a staple Estonian homestead practice.',
      'Chamomile was sown along bed borders and under apple trees as the garden’s gentle caretaker.'
    ],
    sectionsEt: [
      {
        heading: 'Redis märgib porgandiread',
        body: 'Porgand tärkab jahedas kevadises mullas alles kahe kuni kolme nädalaga, mil umbrohi kipub peenra üle võtma. Kui segad külviritta iga 10 cm järel ühe rediseseemne, näed rida juba 5–7 päevaga ja korjad redised ära enne, kui porgand laieneb.'
      },
      {
        heading: 'Lehtpuutuhk ja munakoored',
        body: 'Ahjust tulnud puhas kase- või lepatuhk (mitte värvitud puidu ega söe tuhk) puistati varakevadel kapsapeenrale, marjapõõsaste alla ja küüslaugu ridade vahele. Kuivatatud ja peenestatud munakoored pandi kapsaistiku auku ja maasikapeenra äärde.'
      },
      {
        heading: 'Rabarberilehed multšiks ja kummel naabriks',
        body: 'Suured rabarberilehed laotati pärast varte korjamist marjapõõsaste ja kapsaste alla mullaniiskust hoidma. Kummelil lasti rahulikult isekülviga peenra otstes kasvada — tema mahe lõhn ja valged õied hoidsid aia rõõmsa ning tõid sumisejad kohale.'
      },
      {
        heading: 'Kohvipaks ja kooritud sibulakoored',
        body: 'Talvel kogutud sibulakoored pandi kevadel istutusauku või leotati kastmisveeks toataimedele ja noortele kurgiistikutele. Kuivatatud kohvipaksu segati õhukese kihina rooside ja hortensiate alusmulda.'
      }
    ],
    sectionsEn: [
      {
        heading: 'Radishes Mark Slow Carrot Rows',
        body: 'Carrots take two to three weeks to sprout in cool spring soil while weeds rush ahead. Dropping one radish seed every 10 cm along the furrow marks the row within a week, and the radishes are eaten long before carrots need the space.'
      },
      {
        heading: 'Hardwood Ash & Crushed Eggshells',
        body: 'Clean birch or alder wood ash from the hearth was sprinkled lightly over cabbage beds, berry bushes, and garlic rows in early spring. Dried, crushed eggshells went into cabbage planting holes and along strawberry edges.'
      },
      {
        heading: 'Rhubarb Leaf Mulch & Chamomile Borders',
        body: 'After harvesting stalks, broad rhubarb leaves were laid flat beneath berry bushes to shade roots and hold moisture. Chamomile was allowed to self-seed at bed ends for fragrant blooms and lively pollinators.'
      },
      {
        heading: 'Saved Onion Skins & Coffee Grounds',
        body: 'Winter onion skins were steeped in warm water to make a gentle amber soak for young seedlings, while dried coffee grounds were stirred lightly into the soil beneath roses and hydrangeas.'
      }
    ],
    tipsAndTricksEt: [
      'Kasuta alati ainult puhta, töötlemata lehtpuu (kask, lepp, õunapuu) tuhka.',
      'Säilita talvised sibulakoored paberkotis kuivas sahvris kevadiseks istutuseks.',
      'Jäta paar saialille ja kummelitaimed igal sügisel seemnesse — kevadel tärkavad need ise kõige tugevamatena.'
    ],
    tipsAndTricksEn: [
      'Use only clean, untreated hardwood ash (birch, alder, or apple wood).',
      'Save dry winter onion skins in a paper bag for spring planting beds.',
      'Let a few calendula and chamomile stems go to seed each autumn so vigorous volunteers return in spring.'
    ],
    contentEt: [
      'Sega porgandikülvi hulka rediseseemneid: redis tärkab nädalaga ja näitab rohimiseks read kätte enne, kui porgand jõuab laieneda.',
      'Puhas kase- või lepatuhk puistati varakevadel kapsapeenrale ja marjapõõsaste alla ning munakoored pandi istutusauku.',
      'Rabarberilehed laotati marjapõõsaste alla niiskust hoidma ja kummelil lasti peenraotstes vabalt õitseda.'
    ],
    contentEn: [
      'Mix quick radish seeds into slow carrot rows so rows are visible for weeding within a week.',
      'Dust clean birch or alder wood ash lightly around cabbages and berries in spring.',
      'Lay broad rhubarb leaves under berry bushes as moisture-holding mulch and let chamomile self-seed at bed ends.'
    ]
  },
  {
    id: 'nordic-tips-tricks-microclimate-beds',
    titleEt: 'Nutikad peenranipid: katteloor, multš ja järgnevuskülv lühikeses suves',
    titleEn: 'Smart Nordic Bed Tricks: Fleece, Mulch & Succession Sowing',
    summaryEt:
      'Kuidas võtta Eesti lühikesest vegetatsiooniperioodist kaks või kolm saaki ühelt peenralt nutika ajastuse, musta komposti ja murumultšiga.',
    summaryEn:
      'How to harvest two or three waves from one Nordic raised bed using smart succession timing, dark compost warm-ups, and grass-clipping mulch.',
    sourceKind: 'science',
    category: 'companion',
    categoryLabelEt: 'Seltsilistaimed ja nipid',
    categoryLabelEn: 'Companions & Tips',
    readTimeMinutes: 4,
    publishedDate: '2026-03-18',
    author: 'KÜLV agronoomia toimetus',
    authorRole: 'Köögiviljanduse nõustaja',
    institutionalAffiliation: 'Eesti Maaülikool & METK',
    tags: ['Nippe', 'Järgnevuskülv', 'Multš', 'Kõrgpeenar', 'Saagikus'],
    illustrationUrl: KULV_ILLUSTRATIONS.guideHarvest.src,
    illustrationAltEt: 'Botaaniline illustratsioon sügisestest köögiviljadest ja saagikoristusest',
    illustrationAltEn: 'Botanical illustration of abundant Nordic garden harvest vegetables',
    illustrationCaptionEt: 'Kolme lainega peenar: kevadine redis ja spinat, suvine põhikultuur ning sügisene rukola.',
    illustrationCaptionEn: 'Three-wave raised bed: spring radish and spinach, summer main crop, and autumn arugula.',
    keyTakeawaysEt: [
      'Külva kevadised kiirkultuurid (redis, spinat, rukola) aprillis peenrasse, kuhu mai lõpus tulevad kurgid või oad.',
      'Kata paljas muld 3–5 cm õhukese kuivanud muruniite kihiga alles siis, kui muld on mai lõpus soojenenud.',
      'Juuli lõpus ja augusti alguses külvatud spinat, till ja nuikapsas kasvavad jahedas sügises ilma putkumiseta.'
    ],
    keyTakeawaysEn: [
      'Sow fast spring greens (radish, spinach, arugula) in April in beds reserved for late-May cucumbers or beans.',
      'Apply a 3–5 cm mulch of dried grass clippings only after soil has fully warmed in late May.',
      'Late-July and early-August sowings of spinach, dill, and kohlrabi thrive in cool autumn days without bolting.'
    ],
    sectionsEt: [
      {
        heading: 'Soojenda peenar aprillis tumeda kompostiga',
        body: 'Tume, sõelutud kompostikiht peenra pinnal neelab kevadpäikest kiiremini kui hele kuiv muld. Tõmmates selle peale katteloori 7–10 päeva enne külvi, tõuseb pinnase temperatuur märgatavalt ja idanemine kiireneb.'
      },
      {
        heading: 'Kaks lainet ühelt ruutmeetrilt',
        body: 'Ära jäta suvikõrvitsa või aedoa peenart mais tühjaks. Külva aprillis sinna redis ja lehtsalat — nende saak valmib täpselt ajaks, mil soojanõudlikud taimed pärast öökülmaohu möödumist peenrasse kolivad.'
      },
      {
        heading: 'Multšimise kuldreegel põhjamaises kliimas',
        body: 'Liiga varane paks multš hoiab kevadise mulla külmana. Oota multšimisega mai lõpuni või juuni alguseni; seejärel hoiab õhuke 3–5 cm kuiva muruniite kiht mulla niiske, toidab vihmausse ja vähendab kastmisvajadust poole võrra.'
      },
      {
        heading: 'Augusti teine hingamine',
        body: 'Kui varajane kartul, hernes või küüslauk on juuli lõpus koristatud, külva tühjale pinnale kohe spinat, rukola, lehtsalat või sügisredis. Lühenev päev hoiab need krõmpsuvad ja magusad kuni esimeste külmadeni.'
      }
    ],
    sectionsEn: [
      {
        heading: 'Pre-Warm Beds with Dark Compost in April',
        body: 'A thin top-dressing of dark sifted compost absorbs spring solar heat faster than pale crusted soil. Draping fleece over the bed 7–10 days before sowing gives seedlings a noticeable head start.'
      },
      {
        heading: 'Harvest Two Waves per Square Meter',
        body: 'Never leave future bean or zucchini beds empty through April and May. Sow radishes and baby lettuce early; you will harvest them right as warm-season crops move outdoors after frost risk passes.'
      },
      {
        heading: 'The Nordic Mulch Timing Rule',
        body: 'Thick mulch applied too early insulates cold spring soil and slows growth. Wait until late May or early June, then spread 3–5 cm of wilted grass clippings to lock in moisture and feed earthworms.'
      },
      {
        heading: 'August’s Second Harvest Wave',
        body: 'Once early potatoes, peas, or garlic come out in late July, immediately resow spinach, arugula, lettuce, or autumn radishes. Shorter days prevent bolting and deliver crisp greens into October.'
      }
    ],
    tipsAndTricksEt: [
      'Kasta külvivagu enne seemnete panekut — nii ei uhu pealt kastmine peeneid seemneid paigast.',
      'Kasuta muruniidet alati õhukeste kihtidena (max 4–5 cm), et see ei läheks hallitama ega kuumenema.',
      'Hoia katteloori kaared valmis ka augusti lõpus — nii pikeneb salati- ja spinatihooaeg novembrini.'
    ],
    tipsAndTricksEn: [
      'Water the open seed furrow before dropping seeds so top-watering never washes fine seeds away.',
      'Apply grass clippings in thin 3–5 cm layers so the mulch stays airy and never mats.',
      'Keep low fleece hoops handy again in late August to stretch leafy greens into November.'
    ],
    contentEt: [
      'Tume kompostikiht ja 7–10 päeva varem peale pandud katteloor soojendavad kevadise kõrgpeenra kiiresti külvikõlblikuks.',
      'Külva aprillis redis ja salat peenrasse, kuhu mai lõpus kolivad aedoad või suvikõrvits.',
      'Multši mulda alles pärast mai lõpu soojenemist ning tee augusti alguses korduskülv spinati, rukola ja tilliga.'
    ],
    contentEn: [
      'Pre-warm April raised beds with dark compost and fleece 7–10 days before sowing.',
      'Grow spring radish and lettuce ahead of late-May beans or zucchini.',
      'Wait until soil warms to mulch, then sow a second crisp wave of spinach and arugula in early August.'
    ]
  },
  {
    id: 'crop-rotation-science-clubroot',
    titleEt: 'Viljavahelduse teaduslik alus: miks 4-aastane paus päästab kapsasaagi',
    titleEn: 'The Science of Crop Rotation: Why a 4-Year Break Saves Your Brassicas',
    summaryEt:
      'Uurime Plasmodiophora brassicae (kapsanuutri) puhkespooride elutsüklit mullas ja seda, miks lühem külvikorravahe viib paratamatult saagikuse kollapsini.',
    summaryEn:
      'Exploring the soil lifecycle of Plasmodiophora brassicae (clubroot) resting spores and why inadequate rotation breaks lead to crop collapse.',
    sourceKind: 'science',
    category: 'crop_rotation',
    categoryLabelEt: 'Külvikord',
    categoryLabelEn: 'Crop Rotation',
    readTimeMinutes: 6,
    publishedDate: '2026-03-12',
    author: 'Agronoomia töörühm',
    authorRole: 'Taimekaitse ja mullaökoloogia teadur',
    institutionalAffiliation: 'Eesti Maaülikool & METK',
    tags: ['Viljavaheldus', 'Brassicaceae', 'Kapsanuuter', 'Mullamikroobid'],
    illustrationUrl: KULV_ILLUSTRATIONS.editorialSoilRoots.src,
    illustrationAltEt:
      'Botaaniline läbilõige põhjamaisest mullast porgandite, peetide, sibulate, herne juuremügarate ja vihmaussidega',
    illustrationAltEn:
      'Botanical soil cross-section showing carrots, beetroot, white onions, pea nitrogen root nodules, and earthworms',
    illustrationCaptionEt: 'Elav mullaprofiil: vahelduvad juuresügavused ja sugukonnad hoiavad mulla haigustevabana.',
    illustrationCaptionEn: 'Living soil profile: alternating root depths and plant families keep soilborne pathogens low.',
    keyTakeawaysEt: [
      'Ära istuta ristõielisi (kapsas, kaalikas, redis, lehtkapsas) samasse peenrasse sagedamini kui iga 4 aasta järel.',
      'Kapsanuutri puhkespoorid püsivad mullas elujõulisena 8–10 aastat, eriti happelises mullas.',
      'Hoia kapsapeenra mulla pH üle 6,8, lisades vajadusel lubiväetist või puhast puutuhka.'
    ],
    keyTakeawaysEn: [
      'Avoid planting brassicas (cabbage, kale, rutabaga, radish) in the same bed more often than once every 4 years.',
      'Clubroot resting spores persist in soil for 8–10 years, multiplying rapidly in acidic ground.',
      'Keep brassica soil pH above 6.8 with agricultural lime or clean wood ash to suppress spore germination.'
    ],
    sectionsEt: [
      {
        heading: 'Miks ristõielised vajavad pikka puhkust',
        body: 'Põhjamaades on ristõielised (Brassicaceae: peakapsas, kaalikas, naeris, redis, lehtkapsas) aedniku toidulaual asendamatud. Ometi teevad paljud hobiaednikud vea, istutades neid igal teisel või kolmandal aastal samasse peenrasse.'
      },
      {
        heading: 'Kuidas kapsanuuter juuri kahjustab',
        body: 'Kapsanuutri tekitaja Plasmodiophora brassicae on algloomalaadne limakseen. Nakatunud juurtele moodustuvad ebakorrapärased pahad, mis blokeerivad ksüleemi ja floeemi ning takistavad vee ja toitainete transporti.'
      },
      {
        heading: '4-aastase vahe teaduslik põhjendus',
        body: 'Taimekaitselaborite uuringud näitavad, et Plasmodiophora puhkespoorid säilivad mullas eluvõimelisena 8–10 aastat. Esimese kolme aasta jooksul on inokulaadi tase peenras piisav massiliseks nakatumiseks, 4. aastast langeb surve järsult.'
      },
      {
        heading: 'Mulla pH on parim kaitsevall',
        body: 'Happelises mullas (pH < 6,0) idanevad kapsanuutri zoospoorid eksponentsiaalselt kiiremini. Hoides mulla pH väärtuse üle 6,8 kevadise lubiväetise või puutuhaga, vähendad nakatumisriski mitmekordselt.'
      }
    ],
    sectionsEn: [
      {
        heading: 'Why Brassicas Need a Long Rest',
        body: 'In Nordic gardens, brassicas (cabbage, kale, rutabaga, radish) are indispensable cold-hardy staples. Yet planting them back in the same plot every two or three years invites rapid soil disease buildup.'
      },
      {
        heading: 'How Clubroot Blocks Plant Roots',
        body: 'Clubroot (Plasmodiophora brassicae) is a soilborne protist pathogen that infects root hairs, forming swollen galls that choke vascular water and nutrient transport.'
      },
      {
        heading: 'Why 4 Years Is the Minimum Gap',
        body: 'Pathology trials confirm resting spores can survive up to 10 years in soil. Inoculum density stays high enough for severe outbreaks throughout the first 3 years without non-host rotation crops.'
      },
      {
        heading: 'Soil pH as Preventive Defense',
        body: 'In acidic soils (pH < 6.0), clubroot zoospores germinate explosively. Keeping bed pH above 6.8 through liming pairs powerfully with a 4-year crop rotation.'
      }
    ],
    tipsAndTricksEt: [
      'Järgi klassikalist 4-aastast ringi: 1. Ristõielised -> 2. Kaunviljad -> 3. Juurviljad/Laugulised -> 4. Maavitsalised/Kõrvitsalised.',
      'Puhasta kühvel ja kõblas mullast pärast haige peenra harimist, et spoore mitte edasi kanda.',
      'Kahtlase juurepahaga taim viska olmejäätmetesse, mitte kodukomposti.'
    ],
    tipsAndTricksEn: [
      'Follow a 4-bed loop: 1. Brassicas -> 2. Legumes -> 3. Roots/Alliums -> 4. Solanaceae/Squash.',
      'Brush soil off trowels and hoes between beds so resting spores do not hitchhike.',
      'Dispose of clubroot-infected roots in municipal waste rather than home compost.'
    ],
    contentEt: [
      'Põhjamaades on ristõielised (Brassicaceae: peakapsas, kaalikas, naeris, redis, lehtkapsas) aedniku toidulaual asendamatud. Ometi teevad paljud hobiaednikud vea, istutades neid igal teisel või kolmandal aastal samasse peenrasse.',
      'Kapsanuutri tekitaja Plasmodiophora brassicae ei ole tavaline seen, vaid algloomalaadne limakseen (Plasmodiophorida). Nakatunud juurtele moodustuvad ebakorrapärased pahad, mis blokeerivad ksüleemi ja floeemi, takistades vee ja toitainete transporti.',
      'Miks on 4-aastane vahe kohustuslik miinimum? Taimekaitselaborite uuringud näitavad, et Plasmodiophora puhkespoorid suudavad mullas eluvõimelistena säilida 8–10 aastat. Esimese kolme aasta jooksul on inokulaadi tase peenras piisav massiliseks nakatumiseks.',
      'Lisaks viljavaheldusele on kriitiline hoida mulla pH väärtus üle 6.8. Happelises mullas (pH < 6.0) idanevad kapsanuutri zoospoorid eksponentsiaalselt kiiremini. Kevadine puutuhk või lubiväetis peenras enne ristõielisi on hädavajalik profülaktiline samm.'
    ],
    contentEn: [
      'In Nordic gardens, brassicas are staple cold-hardy crops. Yet gardeners frequently err by planting them every two or three years in the same plot.',
      'Clubroot (Plasmodiophora brassicae) is a protist pathogen that infects root hairs, causing massive root malformations that obstruct hydraulic flow.',
      'Why is a 4-year gap mandatory? Research confirms resting spores survive up to 10 years in the soil matrix. Inoculum density remains pathogenic for the first 3-4 years without non-host crops.',
      'Maintaining soil pH above 6.8 inhibits spore germination significantly, pairing agronomic liming with rotation intervals.'
    ]
  },
  {
    id: 'nordic-soil-health-rhizobium',
    titleEt: 'Põhjamaa mullatervis: orgaaniline aine, pH ja mügarbakterid',
    titleEn: 'Nordic Soil Biology: Organic Matter, pH, and Rhizobial Symbiosis',
    summaryEt:
      'Kuidas liblikõielised (hernes, põlduba) seovad atmosfäärilämmastikku ja loovad järgmiseks hooajaks elava bioväetise varu ilma kunstväetisteta.',
    summaryEn:
      'How legumes fix atmospheric nitrogen via Rhizobium root nodules, leaving slow-release biological nutrients for next season.',
    sourceKind: 'science',
    category: 'soil_health',
    categoryLabelEt: 'Mullatervis',
    categoryLabelEn: 'Soil Health',
    readTimeMinutes: 5,
    publishedDate: '2026-02-28',
    author: 'Dr. Kristiina Vaher',
    authorRole: 'Mullamikrobioloogia lektor',
    institutionalAffiliation: 'Eesti Maaülikooli Mullateaduse õppetool',
    tags: ['Mullatervis', 'Rhizobium', 'Hernes', 'Kompost'],
    illustrationUrl: KULV_ILLUSTRATIONS.guideSoilRecipes.src,
    illustrationAltEt: 'Botaaniline illustratsioon kompostmullast, aiakühvlist ja orgaanilisest väetisest',
    illustrationAltEn: 'Botanical illustration of rich Nordic compost soil and organic amendments',
    illustrationCaptionEt: 'Elav huumusmuld ja mügarbakterid loovad aeglaselt vabaneva lämmastikuvaru.',
    illustrationCaptionEn: 'Living humus and rhizobial nodules build slow-release soil nitrogen reserves.',
    keyTakeawaysEt: [
      'Liblikõielised (hernes, aeduba, põlduba) seovad mügarbakterite abil õhulämmastiku taimedele kättesaadavaks.',
      'Ära tõmba sügisel herne- ja oajuuri välja — lõika varred maapinna lähedalt maha, et mügarad mulda jääksid.',
      'Hoia kaunviljad sibulast ja küüslaugust eraldi, sest lauguliste juureeritised pidurdavad mügarbaktereid.'
    ],
    keyTakeawaysEn: [
      'Legumes (peas, bush beans, broad beans) fix atmospheric nitrogen via symbiotic Rhizobium root nodules.',
      'Never pull legume roots out in autumn — snip stems at soil level so nitrogen-rich nodules decompose underground.',
      'Keep legumes separate from onions and garlic whose root exudates inhibit rhizobial colonization.'
    ],
    sectionsEt: [
      {
        heading: 'Miks kevadine põhjamaa muld on aeglane',
        body: 'Jahedates Põhjamaa muldades algab orgaanilise aine mineraliseerumine kevadel aeglaselt. Seetõttu vajavad rasketoitelised kultuurid nagu tomat, kõrvits ja kapsas stabiilset bioloogilist lämmastikuvaru.'
      },
      {
        heading: 'Kuidas Rhizobium bakterid töötavad',
        body: 'Liblikõielised (Fabaceae) elavad sümbioosis Rhizobium leguminosarum bakteritega. Mikroobid saavad taimelt fotosünteesi suhkruid ja muudavad vastutasuks õhulämmastiku (N2) taimedele omastatavaks ammooniumiks (NH4+).'
      },
      {
        heading: 'Sügisene kuldreegel: lõika, ära kisu',
        body: 'Hooaja lõppedes lõika herne- ja oavarred kääridega maapinna kõrguselt maha. Mullas lagunevad roosakad mügarad jätavad peenrasse kuni 80–120 kg N/ha ekvivalendi, valmistades peenra ette järgmise aasta rasketoitelistele.'
      },
      {
        heading: 'Väldi laugulisi kaunviljade kõrval',
        body: 'Küüslaugu ja sibula allitsiinilised juureeritised toimivad loodusliku antibiootikumina, pärssides mügarbakterite kinnitumist herne ja oa juurtele.'
      }
    ],
    sectionsEn: [
      {
        heading: 'Why Cool Nordic Soils Start Slowly',
        body: 'Organic matter mineralizes slowly in cold spring soils. Heavy feeders such as tomatoes, squash, and cabbages thrive best when biologically bound nitrogen is already waiting in the soil matrix.'
      },
      {
        heading: 'Inside Rhizobial Symbiosis',
        body: 'Legumes trade photosynthetic sugars to Rhizobium bacteria inside root nodules; in return, the bacteria convert inert atmospheric nitrogen into bioavailable ammonium.'
      },
      {
        heading: 'Autumn Rule: Snip, Don’t Pull',
        body: 'At season end, cut pea and broad bean stems flush with the soil surface instead of yanking roots. Decomposing nodules release slow, steady fertility for next spring’s heavy feeders.'
      },
      {
        heading: 'Separate Legumes from Alliums',
        body: 'Antimicrobial sulfur compounds from onion and garlic roots suppress rhizobial attachment, so give peas and beans their own neighbors.'
      }
    ],
    tipsAndTricksEt: [
      'Kui lõikad terve hernejuure mügara pooleks ja see on seest roosakas-punane, töötab lämmastikusidumine täisvõimsusel.',
      'Planeeri kapsad, kõrvitsad või tomatid järgmisel kevadel täpselt eelmise aasta herne- ja oapeenrasse.',
      'Lisa külvipeenrasse küpset komposti, kuid väldi kaunviljadel värsket lämmastikurikast sõnnikut.'
    ],
    tipsAndTricksEn: [
      'Slice a legume root nodule open: a rosy-pink interior confirms active nitrogen fixation.',
      'Follow last year’s pea and broad bean beds with heavy feeders like cabbage, squash, or tomatoes.',
      'Top-dress with mature compost rather than fresh high-nitrogen manure before sowing legumes.'
    ],
    contentEt: [
      'Põhjamaa jahedates muldades on orgaanilise aine mineraliseerumine kevadel aeglane. Seetõttu vajavad rasketoitelised kultuurid (tomat, kõrvits, kapsas) stabiilset ja kättesaadavat lämmastikuallikat.',
      'Liblikõielised (Fabaceae) elavad sümbioosis Rhizobium leguminosarum bakteritega. Need mikroobid tarbivad taime fotosünteesi toodetud suhkruid ning vastutasuks redutseerivad atmosfääri gaasilise lämmastiku (N2) ammooniumiks (NH4+).',
      'Hooaja lõppedes ära kunagi tõmba herne ega põldoa juuri maast välja! Lõika varred maapinna kõrguselt maha. Mullas lagunevad mügarad vabastavad kuni 80–120 kg N/ha otse mulla huumusesse, muutes selle peenra ideaalseks stardikohaks järgmise aasta rasketoitelistele viljadele.',
      'Oluline hoiatus: Lauguliste (küüslauk, sibul) allitsiinilised juureeritised pärsivad Rhizobium bakterite kinnitumist. Hoia kaunviljad laugulistest eraldi!'
    ],
    contentEn: [
      'In cool Nordic climates, soil mineralisation is delayed in early spring. Heavy feeders demand biologically active, slow-release nitrogen reserves.',
      'Legumes partner with symbiotic Rhizobium bacteria to convert atmospheric nitrogen into bioavailable ammonium.',
      'Never yank pea or broad bean roots out at season end: cut stems at ground level so decomposing nodules enrich the soil horizons organically.',
      'Note: Allium antimicrobial root exudates inhibit rhizobial attachment; separate legumes and alliums.'
    ]
  },
  {
    id: 'spring-frost-gdd-science',
    titleEt: 'Varakevadised külvid ja öökülmade teadus: GDD ja katteloorid',
    titleEn: 'Early Spring Sowings and Frost Dynamics: GDD & Thermal Covers',
    summaryEt:
      'Kasvupäevade soojussumma (GDD) ja mikrokliima füüsika: kuidas 17g/m² ja 30g/m² katteloor nihutab saagi algust 2–3 nädalat varasemaks.',
    summaryEn:
      'Growing Degree Days (GDD) and microclimate physics: how agricultural fleece shifts the Nordic season forward by 2-3 weeks.',
    sourceKind: 'science',
    category: 'climate',
    categoryLabelEt: 'Kliima ja öökülm',
    categoryLabelEn: 'Climate & Frost',
    readTimeMinutes: 5,
    publishedDate: '2026-02-15',
    author: 'Agrometeoroloogia keskus',
    authorRole: 'Kliima ja agrometeoroloogia analüütik',
    institutionalAffiliation: 'Maaelu Teadmuskeskus (METK)',
    tags: ['Öökülm', 'GDD', 'Katteloor', 'Kevadkülvid'],
    illustrationUrl: KULV_ILLUSTRATIONS.editorialSpringFrost.src,
    illustrationAltEt:
      'Varakevadine puidust kõrgpeenar poolläbipaistva katteloori all spinati, salati ja redistega kaskede taustal',
    illustrationAltEn:
      'Early spring wooden raised bed beneath translucent frost fleece growing spinach, lettuce, and radishes near silver birches',
    illustrationCaptionEt: 'Katteloor peegeldab maapinna soojuskiirgust tagasi ja võidab kevadel 2–3 nädalat.',
    illustrationCaptionEn: 'Frost fleece reflects ground warmth back onto seedlings, advancing harvest by 2–3 weeks.',
    keyTakeawaysEt: [
      'Viimane öökülm kõigub Eestis mai keskpaigast rannikul kuni juuni alguseni sisemaal ja Kagu-Eestis.',
      'Taimi juhib soojussumma (GDD), mitte kalendrikuupäev — jahe kevad pikendab tärkamist.',
      '17–30 g/m² katteloor tõstab öist miinimumtemperatuuri 2–4 °C, kui servad on tuulekindlalt kinnitatud.'
    ],
    keyTakeawaysEn: [
      'Final spring frosts range from mid-May along Estonia’s coast to early June in inland hollows.',
      'Growing Degree Days (GDD) drive germination and flowering more reliably than calendar dates.',
      '17–30 g/m² fleece lifts nocturnal canopy minimums by 2–4°C when edges are sealed snugly against wind.'
    ],
    sectionsEt: [
      {
        heading: 'Eesti öökülmade piirkondlik vahe',
        body: 'Eesti agrokliimas kõigub viimane kevadine öökülm mai keskpaigast saartel ja põhjarannikul kuni juuni esimese nädalani Kagu-Eestis ja Pandivere kõrgustikul. Sama külvikuupäev annab eri maakondades täiesti erineva tulemuse.'
      },
      {
        heading: 'Mis on kasvupäevade soojussumma (GDD)',
        body: 'Taimede arengut ei juhi kalendripäevad, vaid akumuleeritud soojussumma ehk Growing Degree Days (GDD). Baastemperatuurist kõrgemate päevakeskmiste temperatuuride summa määrab täpselt idanemise ja õitsemise tempo.'
      },
      {
        heading: 'Kuidas katteloor tegelikult sooja hoiab',
        body: 'Katteloor (17–30 g/m²) peegeldab öösel maapinnast kiirgava infrapunasoojuse taimedele tagasi, tõstes öist miinimumtemperatuuri 2–4 °C võrra. See loob peenrasse mikrokliima, mis vastab kuni 150 km lõunapoolsemale piirkonnale.'
      },
      {
        heading: 'Tuulekindel servakinnitus loeb enim',
        body: 'Lahtise servaga loor laseb külmal põhjatuulel soojuse kohe minema puhuda. Kinnita looriservad laudade, liivakottide või maapinnale surutud kividega ning tõsta loor õitsevate putuktolmlejate puhul päevaks lahti.'
      }
    ],
    sectionsEn: [
      {
        heading: 'Coastal vs. Inland Frost Gaps',
        body: 'Last spring frosts vary widely across Estonia from mid-May on islands and northern coasts to early June in southeastern frost hollows. Local microclimate always outranks generic sowing dates.'
      },
      {
        heading: 'Growing Degree Days (GDD)',
        body: 'Plant phenology responds to cumulative heat above a crop’s base temperature (GDD) rather than wall-calendar weeks, explaining why cool Aprils slow emergence.'
      },
      {
        heading: 'Microclimate Physics Under Fleece',
        body: 'Porous 17–30 g/m² fleece traps longwave infrared heat radiating upward from soil, raising nighttime temperatures by 2–4°C — equivalent to moving your bed roughly 150 km south.'
      },
      {
        heading: 'Seal the Edges Against Wind Chill',
        body: 'Weight fleece edges firmly with boards, stones, or pins to block advective wind chill, and vent covers on sunny afternoons once insect-pollinated flowers open.'
      }
    ],
    tipsAndTricksEt: [
      'Kerge 17 g/m² loor sobib kevadiseks kasvukiirenduseks; paksem 30 g/m² loor kaitseb tugevama öökülma eest.',
      'Kasta peenart õhtupoolikul enne oodatavat öökülma — niiske muld salvestab ja kiirgab öösel rohkem soojust.',
      'Lase looril jääda taimede kohale lõdvalt või kaartele, et tärkavad võrsed saaksid vabalt kasvada.'
    ],
    tipsAndTricksEn: [
      'Use light 17 g/m² fleece for daytime spring warmth and heavier 30 g/m² fleece for sharper frost nights.',
      'Water soil in late afternoon ahead of a clear frost night — damp soil stores and radiates more heat.',
      'Drape fleece loosely or over low hoops so emerging seedlings never get crushed.'
    ],
    contentEt: [
      'Eesti agrokliimas kõigub viimane kevadine öökülm mai keskpaigast (saartel ja põhjarannikul) kuni juuni esimese nädalani (Kagu-Eestis ja Pandiverel).',
      'Taimede arengut ei juhi kalendripäevad, vaid akumuleeritud soojussumma ehk Growing Degree Days (GDD). Baastemperatuurist kõrgemate päevakeskmiste temperatuuride summa määrab idanemise ja õitsemise täpsuse.',
      'Katteloor (17–30 g/m²) ei toimi pelgalt tuuletõkkena: maapinnast kiirgav infrapunasoojus peegeldub loori poorse struktuuri all tagasi, tõstes öist miinimumtemperatuuri 2–4 °C võrra. See loob mikrokliima, mis vastab kuni 150 km lõunapoolsemale asukohale.',
      'Oluline on loor tihedalt muldservaga kinni katta, et vältida konvektiivset jahtumist külmade põhjatuulte korral.'
    ],
    contentEn: [
      'Last spring frosts vary widely across Estonia from mid-May along coastal zones to early June in southeastern hollows.',
      'Plant phenology is dictated by Growing Degree Days (GDD) rather than calendar dates.',
      'Agricultural fleeces trap longwave infrared radiation reradiated by soil, raising minimum nocturnal canopy temperatures by 2-4°C.',
      'Secure fleece edges firmly to seal against advective wind chills.'
    ]
  },
  {
    id: 'integrated-pest-management-nordic',
    titleEt: 'Integreeritud taimekaitse (IPM) koduaias: looduslikud vaenlased ja repellendid',
    titleEn: 'Integrated Pest Management (IPM): Natural Predators & Repellents',
    summaryEt:
      'Kuidas porgandi- ja sibulapeenarde kombineerimine ning sarikõielised meelitavad parasiitherilasi ja vähendavad kahjurikahjustusi üle 70%.',
    summaryEn:
      'How intercropping carrots with alliums and planting umbellifers attracts parasitoid wasps, reducing pest damage by over 70%.',
    sourceKind: 'science',
    category: 'ipm',
    categoryLabelEt: 'Taimekaitse ja haigused',
    categoryLabelEn: 'Plant Health & IPM',
    readTimeMinutes: 5,
    publishedDate: '2026-01-20',
    author: 'Entomoloogia uurimisrühm',
    authorRole: 'Rakendusentomoloog',
    institutionalAffiliation: 'Eesti Maaülikool & RHS',
    tags: ['IPM', 'Porgandikärbes', 'Bioloogiline tõrje', 'Segupeenrad'],
    illustrationUrl: KULV_ILLUSTRATIONS.guideGreenhouse.src,
    illustrationAltEt: 'Botaaniline illustratsioon kasvuhoonest ja tervetest köögiviljataimedest',
    illustrationAltEn: 'Botanical illustration of a Nordic greenhouse with healthy vegetables and beneficial plants',
    illustrationCaptionEt: 'Tasakaalustatud aiaökosüsteem hoiab kahjurid kontrolli all ilma sünteetiliste mürkideta.',
    illustrationCaptionEn: 'A balanced garden ecosystem suppresses pests naturally without synthetic sprays.',
    keyTakeawaysEt: [
      'IPM alustab alati ennetusest: segaviljelus, katteloor ja kasulike putukate elupaigad.',
      'Sibula ja porru lõhn maskeerib porgandi lenduvad terpenoidid porgandikärbse eest.',
      'Õitsev aedtill ja koriander toidavad pisikesi parasiitherilasi, kes piiravad kapsaröövikuid.'
    ],
    keyTakeawaysEn: [
      'IPM always leads with prevention: intercropping, physical barriers, and beneficial insect habitat.',
      'Onion and leek sulfur volatiles mask carrot foliage scents from carrot rust flies.',
      'Flowering dill and coriander feed tiny parasitoid wasps that suppress cabbage caterpillars.'
    ],
    sectionsEt: [
      {
        heading: 'Ennetus enne sekkumist',
        body: 'Integreeritud taimekaitse (IPM) põhiprintsiip on ennetada kahjurite massilist paljunemist ökosüsteemi tasakaalustamise kaudu, mitte laia toimespektriga keemiaga, mis hävitab ka röövputukad.'
      },
      {
        heading: 'Porgandikärbse eksitamine lõhnakilbiga',
        body: 'Porgandikärbes (Psila rosae) leiab peremeestaime lenduvate terpenoidide järgi. Kõrvuti istutatud sibul või porrulauk maskeerib porgandi lõhna allüülpropüüldisulfiidiga ja vähendab munemist märgatavalt.'
      },
      {
        heading: 'Sarikõielised kui röövputukate nektaribaar',
        body: 'Õitsev till, petersell ja koriander pakuvad madalaid õisi pisikestele parasiitherilastele (nt Cotesia glomerata) ja sirelastele, kelle vastsed hävitavad kapsaliblika röövikuid ja lehetäisid.'
      },
      {
        heading: 'Tolerantsuspiir hoiab abilised aias',
        body: 'IPM reegel nr 1: jälgi lehtede alakülgi kord nädalas enne sekkumist. Väike arv lehetäisid aia nurgas hoiab elus lepatriinude ja kiilassilmade põlvkonna, kes hoiavad ülejäänud aia puhtana.'
      }
    ],
    sectionsEn: [
      {
        heading: 'Prevention Before Intervention',
        body: 'IPM prioritizes ecological balance and physical exclusion over broad-spectrum sprays that wipe out beneficial predators alongside pests.'
      },
      {
        heading: 'Confusing Carrot Rust Fly',
        body: 'Carrot rust flies home in on volatile host terpenes. Intercropping carrots with onions or leeks masks those chemical cues with sulfur volatiles.'
      },
      {
        heading: 'Umbellifers as Predator Nectar Bars',
        body: 'Open umbels of flowering dill, parsley, and coriander feed tiny braconid wasps and hoverflies whose larvae prey on cabbage caterpillars and aphids.'
      },
      {
        heading: 'Why a Small Pest Threshold Helps',
        body: 'Inspect undersides of leaves weekly before acting: tolerating a minor pocket of aphids sustains ladybugs and lacewings across the whole season.'
      }
    ],
    tipsAndTricksEt: [
      'Harvenda porgandeid tuulevaiksel õhtupoolikul ja kasta kohe peale — nii ei levi porgandilõhn kärbesteni.',
      'Jäta aia serva väike niitmata õiteriba ristikust, raudrohust ja kummelist röövputukate varjupaigaks.',
      'Tugev veejuga aiavoolikust uhub noored lehetäikolooniad maha ilma ühtki pritsimisvahendit kasutamata.'
    ],
    tipsAndTricksEn: [
      'Thin carrots on calm evenings and water immediately afterward so crushed foliage scent does not lure flies.',
      'Leave a narrow unmown flowering strip of clover, yarrow, and chamomile as predator shelter.',
      'A crisp jet of plain water knocks early aphid clusters off sturdy stems without any spray.'
    ],
    contentEt: [
      'Integreeritud taimekaitse (IPM) põhiprintsiip on ennetada kahjurite massilist paljunemist ökosüsteemi tasakaalustamise kaudu, mitte mürgise keemiaga.',
      'Porgandikärbes (Psila rosae) leiab oma peremeestaime spetsiifiliste lenduvate terpenoidide järgi. Kui kõrvuti istutada sarikalised (porgand) ja laugulised (sibul, porrulauk), maskeerib sibula allüülpropüüldisulfiid porgandi lõhna, viies kärbse munemise eksiteele.',
      'Teine võimas tööriist on sarikõieliste (till, koriander) õitsemine aias. Nende nektar on kergesti kättesaadav pisikestele parasiitherilastele (nt Cotesia glomerata), kes munevad kapsaliblika röövikutesse, hoides kahjurite populatsiooni looduslikult madalal.',
      'IPM reegel nr 1: kontrolli ja jälgi enne sekkumist. Väike arv kahjureid hoiab elus kasulike putukate populatsiooni!'
    ],
    contentEn: [
      'IPM emphasizes ecological prevention over chemical intervention.',
      'Carrot rust flies orient via volatile host terpenes. Intercropping with alliums masks these chemical cues through sulfur volatiles.',
      'Flowering umbellifers provide shallow nectar for parasitic braconid wasps that prey on cabbage caterpillar larvae.',
      'Tolerate threshold baseline pest numbers to sustain predatory insect communities.'
    ]
  },
  {
    id: 'nordic-berry-pollinator-guilds',
    titleEt: 'Marjapõõsad ja püsikud: kuidas tolmeldajad kahekordistavad marjasaagi',
    titleEn: 'Nordic Berries & Pollinators: Boosting Yield Through Understory Guilds',
    summaryEt:
      'Mustsõstra, maasika ja viljapuude õitsemise ajal on kevadilm Eestis sageli jahe — õiged alusrinde meetaimed toovad kimalased õigel nädalal aeda.',
    summaryEn:
      'Cool Estonian spring weather often limits honeybee flight during berry bloom — understory nectar guilds draw cold-tolerant bumblebees right when blossoms open.',
    sourceKind: 'science',
    category: 'companion',
    categoryLabelEt: 'Seltsilistaimed ja nipid',
    categoryLabelEn: 'Companions & Tips',
    readTimeMinutes: 4,
    publishedDate: '2026-01-12',
    author: 'Polli aiandusuuringute toimetus',
    authorRole: 'Marjakultuuride ja tolmeldamisökoloogia spetsialist',
    institutionalAffiliation: 'Eesti Maaülikool & RHS',
    tags: ['Marjapõõsad', 'Tolmeldajad', 'Kurgirohi', 'Püsipeenrad', 'Kaaslastaimed'],
    illustrationUrl: KULV_ILLUSTRATIONS.guideBerryBush.src,
    illustrationAltEt: 'Botaaniline illustratsioon marjapõõsast ja küpsetest põhjamaistest marjadest',
    illustrationAltEn: 'Botanical illustration of a Nordic berry bush laden with ripe fruit',
    illustrationCaptionEt: 'Kimalastele mõeldud alusrinne tõstab sõstarde, tikrite ja maasikate viljumist.',
    illustrationCaptionEn: 'A bumblebee-friendly understory raises fruit set on currants, gooseberries, and strawberries.',
    keyTakeawaysEt: [
      'Kimalased lendavad juba 6–8 °C jahedas kevadilmas, kui kodumesilased püsivad veel tarus.',
      'Kurgirohi, murulauk, tüümian ja metsmaasikas loovad marjapõõsa alla elava multši ja nektariahela.',
      'Küüslauk maasikate vahel vähendab hahkhallituse survet niisketel juunikuu öödel.'
    ],
    keyTakeawaysEn: [
      'Bumblebees forage at 6–8°C in chilly Nordic springs when honeybees remain inside the hive.',
      'Borage, chives, thyme, and alpine strawberries create living mulch and continuous nectar beneath shrubs.',
      'Interplanting garlic among strawberries lowers gray mold pressure during damp June nights.'
    ],
    sectionsEt: [
      {
        heading: 'Miks kimalased on Põhjamaa marjaaia kangelased',
        body: 'Mustsõstar ja karusmari õitsevad mai alguses, mil temperatuur püsib sageli alla 12 °C. Tiheda karvkattega kimalased lendavad ka jaheda ja tuulise ilmaga, kindlustades täidlaste kobarate viljumise.'
      },
      {
        heading: 'Kurgirohi ja murulauk põõsa servas',
        body: 'Kurgirohu tähekujulised sinised õied taastavad nektari iga paari minuti järel ning murulaugu varased lillad õisikud toidavad kimalasi kohe mai lõpus. Mõlemad külvavad end järgmisel kevadel kerge vaevaga uuesti.'
      },
      {
        heading: 'Elav multš hoiab juured jahedad',
        body: 'Marjapõõsaste juurestik paikneb maapinna lähedal ja kardab suvist läbikuivamist. Metsmaasikas või valge ristik põõsa all hoiab mulla niiskena ja tõrjub välja tüütu orasheina.'
      }
    ],
    sectionsEn: [
      {
        heading: 'Why Bumblebees Rescue Nordic Berry Crops',
        body: 'Blackcurrants and gooseberries bloom in early May when temperatures often linger below 12°C. Cold-hardy bumblebees keep pollinating through chilly breezes, preventing sparse fruit drop.'
      },
      {
        heading: 'Borage & Chives Along the Shrub Rim',
        body: 'Starry blue borage blossoms refill nectar rapidly all day, while early purple chive globes feed emerging queens in late May. Both return reliably with almost zero maintenance.'
      },
      {
        heading: 'Living Mulch Protects Shallow Roots',
        body: 'Berry shrubs carry shallow feeder roots sensitive to summer drought. Alpine strawberries under the canopy shade soil, conserve moisture, and crowd out couch grass.'
      }
    ],
    tipsAndTricksEt: [
      'Jäta aia päikeselisse nurka väike lahtine puuriit või lehehunnik kimalaste talvitumiseks.',
      'Pane mustsõstrapõõsaste vahele paar küüslauguküünt sügisel — need tärkavad kevadel iseseisvalt.',
      'Väldi marjapõõsaste pritsimist õitsemise ajal, et kaitsta tolmeldajaid.'
    ],
    tipsAndTricksEn: [
      'Leave a quiet sunny leaf pile or dry grass tuft along the fence for overwintering bumblebee queens.',
      'Tuck a few garlic cloves around currant and strawberry edges in autumn for effortless spring return.',
      'Never spray flowering berry bushes during daytime pollinator activity.'
    ],
    contentEt: [
      'Mustsõstar ja karusmari õitsevad jahedal kevadel, mil just kimalased tagavad rikkaliku viljumise.',
      'Kurgirohi ja murulauk põõsaste ääres pakuvad pidevat nektarit ning metsmaasikas loob elava multši.',
      'Küüslauk maasikapeenras aitab vähendada hahkhallituse survet niiskel suvel.'
    ],
    contentEn: [
      'Bumblebees forage in chilly May springs when currants and gooseberries bloom.',
      'Borage and chives supply continuous nectar while alpine strawberries act as living mulch.',
      'Garlic interplanted with strawberries helps deter gray mold in damp weather.'
    ]
  },
  {
    id: 'estonian-greenhouse-microclimate-ventilation',
    titleEt: 'Kasvuhoone mikrokliima Eestis: tuulutus, niiskus ja õite varisemine',
    titleEn: 'Estonian Greenhouse Microclimate: Ventilation, Humidity & Blossom Set',
    summaryEt:
      'Kuidas hoida polükarbonaat- või klaaskasvuhoones tomatite, kurkide ja paprikate temperatuur tasakaalus maist septembrini ning vältida kondensvee tekitatud hallitust.',
    summaryEn:
      'How to balance heat, airflow, and humidity in Estonian polycarbonate and glass greenhouses from May to September while preventing condensation blight and tomato blossom drop.',
    sourceKind: 'science',
    category: 'climate',
    categoryLabelEt: 'Kliima ja öökülm',
    categoryLabelEn: 'Climate & Frost',
    seasons: ['spring', 'summer'],
    relatedPlantIds: ['tomat', 'kurk', 'paprika', 'basiilik'],
    readTimeMinutes: 5,
    publishedDate: '2026-05-08',
    author: 'Põhjamaa kasvuhoonekatsete toimetus',
    authorRole: 'Katmikala agrometeoroloogia spetsialist',
    institutionalAffiliation: 'Eesti Maaülikool ja METK',
    tags: ['Kasvuhoone', 'Tomat', 'Kurk', 'Tuulutus', 'Mikrokliima', 'Õhuniiskus'],
    illustrationUrl: KULV_ILLUSTRATIONS.guideGreenhouse.src,
    illustrationAltEt: KULV_ILLUSTRATIONS.guideGreenhouse.altEt,
    illustrationAltEn: KULV_ILLUSTRATIONS.guideGreenhouse.altEn,
    illustrationCaptionEt:
      'Risttuulutus ja varahommikune juurekaste hoiavad kasvuhoone lehestiku kuivana ka niisketel augustiöödel.',
    illustrationCaptionEn:
      'Cross-ventilation and early-morning root watering keep greenhouse foliage dry even through humid August nights.',
    keyTakeawaysEt: [
      'Üle 30 °C päevase temperatuuri juures muutub tomati õietolm steriilseks ja kobarad jäävad hõredaks.',
      'Kasta kasvuhoonet alati hommikul enne kella 10 mulla pinnale, et ööseks ei tekiks lehtedele kondensvett.',
      'Hoia kurgid niiskemas tagaosas ja tomatid tuulutatava uksepoolse otsa juures.'
    ],
    keyTakeawaysEn: [
      'Above 30°C daytime heat, tomato pollen loses viability and flowers drop before setting fruit.',
      'Always water at soil level before 10:00 AM so foliage dries completely before cool Estonian nights.',
      'Zone cucumbers in the warmer, more humid rear while keeping tomatoes near the cross-ventilated doorway.'
    ],
    sectionsEt: [
      {
        heading: 'Kevadised öö- ja päevakõikumised polükarbonaadis',
        body: 'Maikuus võib selge päevaga tõusta kasvuhoone õhutemperatuur üle 32 °C, ent öösel langeda vaid +2 °C lähedale. Tumedad veetünnid või kivitee peenarde vahel salvestavad päevasoojust ja pehmendavad öist jahtumist 1,5–2 °C võrra.'
      },
      {
        heading: 'Miks õhuliikumine päästab tomatisaagi juulis ja augustis',
        body: 'Suve teisel poolel langevad öötemperatuurid kastepunktini ning seisvas õhus tekib lehtedele kiiresti helehallitus või lehemädanik. Automaatsed katuseluugi avajad koos kahepoolse uksetuulutusega hoiavad õhuniiskuse alla 75%.'
      },
      {
        heading: 'Tomati ja kurgi kooseksisteerimine ühes hoones',
        body: 'Kuigi tomat armastab kuivemat õhku ja kurk niiskemat soojust, õnnestub mõlema kasvatamine väikeses kodukasvuhoones tsoonimisega: istuta kurgid kaugemasse nurka multši peale ning tomatid koos basiilikuga õhurikkamasse eesossa.'
      }
    ],
    sectionsEn: [
      {
        heading: 'Managing Spring Day-to-Night Swings',
        body: 'On bright May days a polycarbonate tunnel easily climbs past 32°C before plunging near +2°C overnight. Dark water barrels or paving stones along the center aisle act as thermal mass, buffering night lows by 1.5–2°C.'
      },
      {
        heading: 'Why Airflow Protects August Tomatoes',
        body: 'Once late-summer nights cool toward dew point, stagnant moisture fuels leaf mold and late blight. Wax-cylinder roof vents paired with cross-ventilation keep relative humidity below 75%.'
      },
      {
        heading: 'Zoning Tomatoes and Cucumbers Together',
        body: 'Small home greenhouses often host both crops. Place cucumbers in the calmer, mulched rear corner and keep tomatoes with basil near the breezy front entrance for dry foliage.'
      }
    ],
    tipsAndTricksEt: [
      'Eemalda tomatite alumised lehed kuni esimese valmiva kobarani, et õhk liiguks mulla pinnal vabalt.',
      'Raputa õitsevaid tomativarsi keskpäeval kergelt, et soodustada tolmlemist tuulevaiksel päeval.',
      'Pane kuumal juulipäeval lõunaküljele hele varjutuskangas, mis alandab tipptemperatuuri 4–6 °C võrra.'
    ],
    tipsAndTricksEn: [
      'Prune lower tomato leaves up to the first ripening truss to open airflow above the soil.',
      'Gently tap flowering tomato stems around midday on still days to help pollen release.',
      'Drape light shade cloth over the south wall during July heatwaves to cut peak heat by 4–6°C.'
    ],
    contentEt: [
      'Kasvuhoone temperatuuri ja niiskuse tasakaal määrab tomati, kurgi ja paprika viljumise kogu suve vältel.',
      'Hommikune juurekaste, risttuulutus ja soojust salvestavad veetünnid ennetavad nii õite varisemist kui hallitust.'
    ],
    contentEn: [
      'Balancing greenhouse heat and humidity determines tomato, cucumber, and pepper yield all summer.',
      'Morning soil-level watering, cross-ventilation, and thermal water barrels prevent blossom drop and leaf mold.'
    ]
  },
  {
    id: 'autumn-harvest-garlic-winter-soil-cover',
    titleEt: 'Sügisene saagisäilitus, taliküüslauk ja peenarde talvekate',
    titleEn: 'Autumn Harvest Storage, Winter Garlic & Overwinter Soil Cover',
    summaryEt:
      'Eesti sügistööde selge järjekord: millal panna maha taliküüslauk, kuidas säilitada juurvilju keldris ning miks haljasväetis ja lehemultš hoiavad mulla kevadeni elus.',
    summaryEn:
      'A clear Estonian autumn sequence: exact October timing for winter garlic, curing and cellar storage for root crops and squash, and winter cover mulches that protect soil biology until spring.',
    sourceKind: 'science',
    category: 'soil_health',
    categoryLabelEt: 'Mullatervis',
    categoryLabelEn: 'Soil Health',
    seasons: ['autumn'],
    relatedPlantIds: ['kuuslauk', 'korvits', 'porgand', 'lehtkapsas'],
    readTimeMinutes: 5,
    publishedDate: '2026-09-14',
    author: 'Põhjamaa mullaviljakuse töörühm',
    authorRole: 'Sügisagronoomia ja säilituse nõustaja',
    institutionalAffiliation: 'METK ja Eesti Aiandusliit',
    tags: ['Sügis', 'Taliküüslauk', 'Haljasväetis', 'Multš', 'Saagisäilitus', 'Mullatervis'],
    illustrationUrl: KULV_ILLUSTRATIONS.guideHarvest.src,
    illustrationAltEt: KULV_ILLUSTRATIONS.guideHarvest.altEt,
    illustrationAltEn: KULV_ILLUSTRATIONS.guideHarvest.altEn,
    illustrationCaptionEt:
      'Õigel ajal järelvalminud kõrvitsad ja mulda kaitsvad sügiskatted kindlustavad hea stardi järgmiseks kevadeks.',
    illustrationCaptionEn:
      'Properly cured squash and protective autumn soil covers set up healthier beds for next spring.',
    keyTakeawaysEt: [
      'Pane taliküüslauk Eestis mulda oktoobri esimesel poolel, kui mullatemperatuur langeb 8–10 °C juurde.',
      'Ära jäta peenraid talveks paljaks: 5–8 cm purustatud lehti, põhku või valget sinepit kaitseb huumuskihti vihmauhtumise eest.',
      'Lehtkapsas ja pastinaak muutuvad pärast esimesi öökülmi tärklise lagunemise tõttu magusamaks.'
    ],
    keyTakeawaysEn: [
      'Plant winter garlic in Estonia in early to mid-October when soil cools to 8–10°C so roots anchor without sprouting shoots.',
      'Never leave beds bare over winter: 5–8 cm of shredded leaves, straw, or winter-killed mustard shields topsoil from erosion.',
      'Kale and parsnips turn sweeter after the first light frosts as starches convert into sugars.'
    ],
    sectionsEt: [
      {
        heading: 'Taliküüslaugu täpne aken oktoobris',
        body: 'Liiga vara septembris istutatud küüslauk ajab enne lund rohelised pealsed välja ja võib talvel kahjustuda. Oktoobri esimene või teine nädal annab küüntele 3–4 nädalat tugeva juurestiku loomiseks enne püsivat külmumist. Istuta terved välisküüned 5–6 cm sügavusele ja kata peenar kerge lehe- või põhukihiga.'
      },
      {
        heading: 'Haljasväetis ja sügismultš vihmaste kuude vastu',
        body: 'Eesti sügisvihmad uhuvad tühjast mustast mullast lämmastiku ja murendavad mullastruktuuri. Augusti lõpus külvatud valge sinep või keerispea külmub talvel ise maha, jättes kevadeks koheva ja kergesti haritava pealispinna. Hilisemad peenrad kata 5–8 cm poolkõdunenud komposti ja peenestatud puulehtedega.'
      },
      {
        heading: 'Kõrvitsa järelvalmimine ja juurviljade keldrisäilitus',
        body: 'Lõika kõrvitsad koos 4–5 cm varrejupiga enne tugevat öökülma ja hoia neid 10–14 päeva toasoojas (20–24 °C), kuni koor muutub kõvaks. Porgand ja peet säilivad kõige paremini jahedas (1–3 °C) niiskes keldris pesemata kujul liiva või kergelt niiske turba sees.'
      }
    ],
    sectionsEn: [
      {
        heading: 'Hitting the October Winter Garlic Window',
        body: 'Garlic planted too early in September pushes tender top growth before snow arrives. Early to mid-October gives cloves 3–4 weeks to establish deep roots before freeze-up. Set large outer cloves 5–6 cm deep and top with airy leaf or straw mulch.'
      },
      {
        heading: 'Cover Crops and Mulch Against Autumn Rains',
        body: 'Heavy Baltic autumn rains leach nitrogen and compact bare beds. Late-August white mustard or phacelia winter-kills cleanly, leaving a friable seedbed by April. For beds cleared later, lay 5–8 cm of finished compost topped with shredded autumn leaves.'
      },
      {
        heading: 'Curing Squash and Storing Root Crops',
        body: 'Harvest winter squash with a 4–5 cm stem before hard frost and cure indoors at 20–24°C for 10–14 days to toughen the rind. Store unwashed carrots and beets at 1–3°C in damp sand or breathable crates.'
      }
    ],
    tipsAndTricksEt: [
      'Jäta haigustunnustega tomati- ja kartulipealsed kompostist välja, et vältida lehemädaniku talvitumist.',
      'Märgi taliküüslaugu rida puutikkudega, et kevadisel kobestamisel tärkavaid võrseid mitte vigastada.',
      'Puhasta ja õlita aiatööriistad enne talvekorterisse panekut linaseemneõliga.'
    ],
    tipsAndTricksEn: [
      'Keep blighted tomato and potato haulms out of home compost so spores do not overwinter.',
      'Mark winter garlic rows with wooden stakes so spring raking never snaps emerging tips.',
      'Scrub and rub hand tools with linseed oil before winter storage to prevent rust.'
    ],
    contentEt: [
      'Oktoobri alguse taliküüslauk, haljasväetis ja lehemultš hoiavad peenrad viljakana läbi Põhjamaa talve.',
      'Õigesti järelvalminud kõrvitsad ja jahedas hoitud juurviljad pikendavad koduaia saaki kevadeni.'
    ],
    contentEn: [
      'Early-October winter garlic, cover crops, and leaf mulch preserve soil life through Nordic winters.',
      'Properly cured squash and cool-stored roots stretch homegrown harvests well into spring.'
    ]
  },
  {
    id: 'midwinter-seed-planning-nordic-grow-lights',
    titleEt: 'Talvine seemneplaan ja ettekasvatus: taimelamp ja tugevad istikud',
    titleEn: 'Midwinter Seed Planning & Grow Lights: Sturdy Nordic Seedlings',
    summaryEt:
      'Kuidas vältida veebruari–märtsi väheses päevavalguses taimede väljavenimist, millal külvata paprika, porrulauk ja tomat ning kuidas istikuid mais edukalt karastada.',
    summaryEn:
      'How to prevent leggy seedlings during low February–March Estonian daylight, when to start peppers, leeks, and tomatoes indoors, and how to harden plants off cleanly in May.',
    sourceKind: 'science',
    category: 'climate',
    categoryLabelEt: 'Kliima ja öökülm',
    categoryLabelEn: 'Climate & Frost',
    seasons: ['winter', 'spring'],
    relatedPlantIds: ['paprika', 'tomat', 'porrulauk', 'seller_juur'],
    readTimeMinutes: 5,
    publishedDate: '2026-02-06',
    author: 'KÜLV seemne- ja istikutoimetus',
    authorRole: 'Katmikala ja istikukasvatuse spetsialist',
    institutionalAffiliation: 'Eesti Maaülikool ja Põhjamaade aiandusnõustamine',
    tags: ['Talv', 'Ettekasvatus', 'Taimelamp', 'Seemnevaru', 'Paprika', 'Tomat', 'Karastamine'],
    illustrationUrl: KULV_ILLUSTRATIONS.guideSeeds.src,
    illustrationAltEt: KULV_ILLUSTRATIONS.guideSeeds.altEt,
    illustrationAltEn: KULV_ILLUSTRATIONS.guideSeeds.altEn,
    illustrationCaptionEt:
      'Õigesti ajastatud külv ja täisspektriga taimelamp annavad jämeda varrega istikud ka lühikese Eesti talvepäevaga.',
    illustrationCaptionEn:
      'Well-timed sowing and full-spectrum grow lights produce stocky seedlings even in short Estonian late-winter days.',
    keyTakeawaysEt: [
      'Veebruaris külva vaid aeglase algusega taimed (tšilli, paprika, juurseller, porrulauk) — tomat jäta märtsi keskpaika.',
      'Aseta täisspektriga LED-taimelamp 15–25 cm kõrgusele tärganud võrsetest ja hoia valgust 14–16 tundi päevas.',
      'Pärast tärkamist alanda öist temperatuuri 16–18 °C juurde, et varred püsiksid tugevad ja kompaktsed.'
    ],
    keyTakeawaysEn: [
      'Reserve February sowing for slow starters (chili, sweet pepper, celeriac, leeks) and hold tomatoes until mid-March.',
      'Keep full-spectrum LED grow lights 15–25 cm above emerging leaves for 14–16 hours daily.',
      'Drop night temperatures to 16–18°C once seeds sprout to keep stems thick and compact.'
    ],
    sectionsEt: [
      {
        heading: 'Miks liiga varajane külv annab nõrgema saagi',
        body: 'Eestis ei saa tomatit ega paprikat kütteta kasvuhoonesse enne mai keskpaika. Jaanuaris külvatud tomat venib väheses valguses välja, puitub potis ja jääb juurestikult kängu. Märtsi keskel külvatud istik jõuab kasvuhoonesse 7–8 nädala vanusena täpselt õigel hetkel ning hakkab kiiremini viljuma.'
      },
      {
        heading: 'Valgus ja jahedam öö: venimise kaks peamist pidurit',
        body: 'Tärkamise hetkel lülita küttematt välja ja vii kastid jahedamasse, valgusküllasesse ruumi (päeval 19–21 °C, öösel 16–18 °C). Tavaline aknalaud annab veebruaris alla 9 tunni nõrka valgust, mistõttu neutraalvalge (4000–6500 K) taimelamp on asendamatu abimees.'
      },
      {
        heading: '7–10 päeva karastamist enne peenrasse istutamist',
        body: 'Tõsta istikud mai alguses esmalt kaheks tunniks tuulevarjulisse poolvarju, pikendades õuesolekut iga päev kahe tunni võrra. Nii pakseneb lehe vahakiht ning taim talub päikesepõletuseta nii tuult kui jahedaid kevadhommikuid.'
      }
    ],
    sectionsEn: [
      {
        heading: 'Why Sowing Too Early Backfires',
        body: 'Unheated Estonian greenhouses rarely accept tomatoes or peppers before mid-May. Seedlings started in January become root-bound and leggy under weak winter light. Mid-March tomatoes arrive at transplant age (7–8 weeks) right on cue and overtake older stressed plants.'
      },
      {
        heading: 'Light Plus Cool Nights Prevent Legginess',
        body: 'Turn off heat mats the moment green loops appear and shift trays to cooler air (19–21°C day, 16–18°C night). Estonian February windowsills receive under 9 hours of low-angle light, making a neutral-white (4000–6500 K) LED bar essential.'
      },
      {
        heading: 'A 7–10 Day Hardening Schedule in May',
        body: 'Begin with two hours outdoors in sheltered dappled shade, adding two hours each mild day. Gradual UV and breeze exposure thickens leaf cuticles and prevents white sunscald after transplanting.'
      }
    ],
    tipsAndTricksEt: [
      'Tee jaanuaris seemnevarule idanevustest niiskes majapidamispaberis, et vanad pakid ei jätaks peenart tühjaks.',
      'Paita noori tomatiistikuid korra päevas kergelt käega — õrn liikumine tugevdab varre rakuseinu.',
      'Kasuta külviks kerget, vähese väetisesisaldusega külviturvast ja väeta alles esimeste pärislehtede ilmumisel.'
    ],
    tipsAndTricksEn: [
      'Run a damp paper-towel germination test on older seed packets in January so gaps never surprise you.',
      'Lightly brush tomato seedling tops once a day to trigger wind-stress hormones that thicken stems.',
      'Start seeds in fine, low-nutrient seed-starting mix and hold liquid feed until the first true leaves expand.'
    ],
    contentEt: [
      'Tugevad istikud sünnivad täpsest külviajast, 14–16 tunnisest lisavalgusest ja jahedamast öötemperatuurist.',
      'Järkjärguline karastamine mai alguses kaitseb noori taimi päikesepõletuse ja tuulešoki eest.'
    ],
    contentEn: [
      'Stocky seedlings come from disciplined sowing dates, 14–16 hours of bright light, and cooler nights.',
      'Gradual hardening off in early May protects tender foliage from sunscald and wind shock.'
    ]
  },
  ...CURATED_EVIDENCE_ARTICLES
];
