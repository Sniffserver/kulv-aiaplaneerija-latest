import hardinessZoneImg from '../assets/images/blog_hardiness_zone_1797586553053.webp';
import knowYourSoilImg from '../assets/images/blog_know_your_soil_1797586556508.webp';
import soilLifeImg from '../assets/images/blog_soil_life_1797586554773.webp';
import winterColdFrameImg from '../assets/images/blog_winter_coldframe_1797586555611.webp';
import hotCompostNoDigImg from '../assets/images/blog_hot_compost_nodig_1797586554688.webp';
import carrotSageTrialImg from '../assets/images/blog_carrot_sage_trial_1797586557548.webp';
import type { BlogArticle } from './blogArticles';

/**
 * 8 curated, source-attributed gardening guides & stories spanning USDA, EMÜ, Luke,
 * Sara Bäckmo, NIBIO, Lepse & Zeipiņa (Latvia), Polli / Sordivaramu, and BERTA folklore.
 */
export const CURATED_EVIDENCE_ARTICLES: BlogArticle[] = [
  {
    id: 'usda-hardiness-zone-limits',
    titleEt: 'Mida tähendab talvekindlustsoon — ja mida see ei ütle?',
    titleEn: 'What a Plant Hardiness Zone Tells You — and What It Leaves Out',
    summaryEt:
      'Talvekindlustsoon mõõdab vaid üht arvu: 30 aasta keskmist talvist miinimumtemperatuuri. See ei räägi lumikattest, talvisest liigniiskusest ega sinu hoovi mikrokliimast.',
    summaryEn:
      'A USDA plant hardiness zone captures only one figure: the 30-year average annual extreme minimum winter temperature. It says nothing about snow cover, winter drainage, or yard microclimates.',
    sourceKind: 'science',
    evidenceKind: 'expert_explainer',
    evidenceLabelEt: 'Erialane selgitus',
    evidenceLabelEn: 'Expert Explainer',
    primarySourceName: 'USDA',
    primarySourceDomain: 'planthardiness.ars.usda.gov',
    sourceUrl: 'https://planthardiness.ars.usda.gov',
    sourceCitationEt:
      'USDA Agricultural Research Service (Plant Hardiness Zone Map) — metoodika ja kasutuspiirangute selgitus tsoonide hindamisel.',
    sourceCitationEn:
      'USDA Agricultural Research Service (Plant Hardiness Zone Map) — methodology and stated limitations for evaluating perennial survival.',
    sourceNoteEt:
      'Kasuta talvekindlustsooni esmase sõelana, mitte garantiina. Eesti oludes (tsoonid 4b–6a) otsustavad talvitumise sageli lumikate, tuulevari ja mulladrenaaž.',
    sourceNoteEn:
      'Treat the hardiness zone as a first filter rather than a guarantee. In Estonia (Zones 4b–6a), snow insulation, wind shelter, and soil drainage often decide winter survival.',
    category: 'climate',
    categoryLabelEt: 'Kliima',
    categoryLabelEn: 'Climate',
    seasons: ['winter', 'spring', 'autumn'],
    relatedPlantIds: ['maasikas', 'mustsorstar', 'karusmari', 'spinat'],
    readTimeMinutes: 5,
    publishedDate: '2026-04-12',
    author: 'USDA ARS metoodika',
    authorRole: 'Erialane selgitus',
    institutionalAffiliation: 'USDA Plant Hardiness Zone Map (planthardiness.ars.usda.gov)',
    tags: ['Talvekindlustsoon', 'USDA', 'Mikrokliima', 'Lumikate', 'Drenaaž'],
    illustrationUrl: hardinessZoneImg,
    illustrationAltEt:
      'Botaaniline akvarell lumekirmega kõrgpeenrast, kuuseoksast ja vanaaegsest aiatermomeetrist talvises aias',
    illustrationAltEn:
      'Botanical watercolor of a snow-dusted raised bed beside an evergreen spruce branch and brass garden thermometer',
    illustrationCaptionEt:
      'Kuuseheki tuulevari ja õhuline lumekiht loovad peenras oluliselt pehmema talve kui ilmajaama keskmine näit.',
    illustrationCaptionEn:
      'Wind shelter and an insulating blanket of snow create a far milder winter around roots than regional weather station minimums.',
    keyTakeawaysEt: [
      'USDA talvekindlustsoon põhineb ainult 30 aasta keskmisel aasta madalaimal õhutemperatuuril — üksik karm talv võib olla tsooninumbrist külmem.',
      'Lumikate toimib püsikutele ja marjapõõsastele sooja tekina: lumeta -18 °C kahjustab juuri rohkem kui paksus lumes -25 °C.',
      'Talvine seisev vesi savimullas ja vahelduvad sulad-külmad hävitavad taimi Eestis tihedamini kui pelk pakane.'
    ],
    keyTakeawaysEn: [
      'USDA hardiness zones reflect only the 30-year average annual extreme minimum air temperature—an unusually cold winter can drop lower.',
      'Stable snow cover insulates roots and crowns: a bare -18°C freeze damages more perennials than -25°C under deep snow.',
      'Winter waterlogging in heavy clay and freeze-thaw cycles kill more plants in Estonia than pure cold alone.'
    ],
    sectionsEt: [
      {
        heading: 'Üks number, mida tihti üle tõlgendatakse',
        body: 'USDA talvekindlustsoonide kaart jagab piirkonnad 5 °C (10 °F) sammudeks ja a/b alamtsoonideks ainult talve kõige külmemate ööde pikaajalise keskmise järgi. Eestis jääb rannik ja saarestik tavaliselt tsoonidesse 5b–6a ning sisemaa ja Kagu-Eesti tsoonidesse 4b–5a. Kaart vastab küll küsimusele, kas püsik või viljapuu võiks keskmise talvekülma üle elada, kuid vaikib kõigist muudest kasvutingimustest.'
      },
      {
        heading: 'Lumikate, külmakohad ja hoovi mikrokliima',
        body: 'Kaks naaberaeda samas maakonnas võivad erineda terve tsooni võrra. Külm õhk voolab nõlvast alla lohkudesse ehk külmalõksudesse, samas kui lõunapoolne kivisein, tuulekaitsehekk või linnakeskkond hoiavad soojust. Veelgi olulisem on lumi: kohev lumekiht hoiab mulla juuretasandil nullilähedasena ka käreda pakasega, samas kui must maa külmub sügavalt läbi.'
      },
      {
        heading: 'Mida tsoonikaart veel ei näita',
        body: 'Tsoon ei ütle midagi mulladrenaaži, suvesoojuse summa, tuulekuivatava mõju ega kesktalvise sula kohta. Eesti merelise mõjuga talvedes on suurim oht just juurte läbivettimine savikas mullas ning varajane kevadpäike, mis äratab pungi enne maikuiseid öökülmi. Seetõttu tasub tsooninumbrit lugeda koos oma aia tegelike termomeetrinäitude ja mullatüübiga.'
      }
    ],
    sectionsEn: [
      {
        heading: 'One Metric That Gets Over-Interpreted',
        body: 'The USDA Plant Hardiness Zone Map divides regions solely by the 30-year average of the single coldest winter night. Coastal Estonia and the islands typically fall into Zones 5b–6a while inland and southeastern areas sit in Zones 4b–5a. The number is a helpful cold-survival screen, yet it omits every other factor that determines whether a perennial thrives.'
      },
      {
        heading: 'Snow Cover, Frost Pockets, and Yard Microclimates',
        body: 'Cold air drains downhill into low frost pockets, while south-facing masonry walls, hedges, and urban warmth can shift a corner of your yard by a full zone. Snow cover is equally decisive: a deep snow blanket keeps root crowns near freezing even during deep Arctic cold, whereas bare winter ground freezes hard and heaves shallow roots.'
      },
      {
        heading: 'Drainage, Freeze-Thaw Cycles, and Summer Warmth',
        body: 'Hardiness ratings do not measure winter soil wetness, wind desiccation, chilling hours, or summer heat. In Estonia’s fluctuating winters, standing meltwater in clay soil and mid-winter thaws followed by sharp frosts frequently cause more losses than absolute minimum temperature alone.'
      }
    ],
    tipsAndTricksEt: [
      'Paiguta miinimum-maksimum termomeeter kõige madalamasse aianurka, et tunda oma hoovi külmalõkse.',
      'Tõsta külmakartlikumad püsikud ja maitsetaimed hästi vett läbilaskvasse kõrgpeenrasse, et juured talvel ei mädaneks.',
      'Multši püsikute juurekael hilissügisel pärast maa kergelt külmumist õhulise lehe- või kuuseokste kihiga.'
    ],
    tipsAndTricksEn: [
      'Place a min-max thermometer in the lowest corner of your yard to spot local frost pockets.',
      'Plant borderline perennials and culinary herbs in well-drained raised beds to prevent winter root rot.',
      'Apply airy evergreen boughs or leaf mulch only after the soil lightly freezes in late autumn.'
    ],
    contentEt: [
      'Talvekindlustsoon mõõdab 30 aasta keskmist talvist miinimumi, kuid ei arvesta lumikatet, drenaaži ega hoovi mikrokliimat.',
      'Eesti aias tagab kindlaima talvitumise tsooninumbri ühendamine oma aia mõõtmiste ja hea veeäravooluga.'
    ],
    contentEn: [
      'A hardiness zone only measures the 30-year average winter low and ignores snow cover, drainage, and microclimates.',
      'In Estonian gardens, combining zone ratings with local yard measurements and good drainage ensures reliable overwintering.'
    ]
  },
  {
    id: 'emu-know-your-soil-guide',
    titleEt: 'Õpi oma mulda tundma',
    titleEn: 'Get to Know Your Garden Soil',
    summaryEt:
      'Praktiline väliuurimise teejuht Eesti Maaülikooli mullamaterjalide põhjal: kuidas määrata käelise voolimiskatsega mulla lõimis, hinnata huumushorisonti ja lugeda mulla pH-d.',
    summaryEn:
      'A practical field guide grounded in Estonian University of Life Sciences soil materials: how to identify soil texture by hand rolling, inspect the humus horizon, and interpret soil pH.',
    sourceKind: 'science',
    evidenceKind: 'field_guide',
    evidenceLabelEt: 'Erialajuhend',
    evidenceLabelEn: 'Field Guide',
    primarySourceName: 'EMÜ mullamaterjalid',
    primarySourceDomain: 'dspace.emu.ee',
    sourceUrl: 'https://dspace.emu.ee',
    sourceCitationEt:
      'Eesti Maaülikool (EMU DSpace) — mullateaduse ja muldade väliuurimise õppematerjalid (mulla lõimis, voolimiskatse, pH ja huumushorisont).',
    sourceCitationEn:
      'Estonian University of Life Sciences (EMU DSpace) — soil science and field investigation guides covering texture, hand-rolling tests, humus horizons, and soil pH.',
    sourceNoteEt:
      'Lihtsad välivõtted annavad täpse pildi mulla veepidavusest ja parandamisvajadusest enne väetise või lubja ostmist.',
    sourceNoteEn:
      'Simple field tests reveal soil water retention and amendment needs accurately before you buy lime or fertilizers.',
    category: 'soil_health',
    categoryLabelEt: 'Mullatervis',
    categoryLabelEn: 'Soil Health',
    seasons: ['spring', 'autumn'],
    relatedPlantIds: ['porgand', 'kartul', 'peet', 'kapsas'],
    readTimeMinutes: 6,
    publishedDate: '2026-04-11',
    author: 'EMÜ mullateaduse põhimõtted',
    authorRole: 'Erialajuhend',
    institutionalAffiliation: 'Eesti Maaülikooli digitaalarhiiv (dspace.emu.ee)',
    tags: ['Muld', 'Lõimis', 'Voolimiskatse', 'pH', 'Huumushorisont', 'EMÜ'],
    illustrationUrl: knowYourSoilImg,
    illustrationAltEt:
      'Botaaniline akvarell klaaspurgist kihistunud liiva, tolmu, savi ja huumusega ning aiakühvlist mullakamaka kõrval',
    illustrationAltEn:
      'Botanical watercolor of a glass soil texture jar showing sand, silt, clay, and humus layers beside a trowel and dark loam clod',
    illustrationCaptionEt:
      'Purgitest ja sõrmede vahel voolimine näitavad mõne minutiga, kas muld vajab õhustavat komposti või niiskust hoidvat huumust.',
    illustrationCaptionEn:
      'A jar settling test and simple hand-rolling reveal in minutes whether your bed needs aeration or moisture-holding humus.',
    keyTakeawaysEt: [
      'Mulla lõimis (liiva, tolmu ja savi suhe) määrab, kui kiiresti muld kevadel soojeneb ja kui kaua see vett kinni hoiab.',
      'EMÜ väliuurimise voolimiskatse: niiske liiv ei püsi koos, liivsavi moodustab pragusid täis rõnga ning raske savi paindub pragudeta rõngaks.',
      'Tumeda huumushorisondi (A-horisont) paksus ja pH (enamikule köögiviljadele 6,0–7,0) otsustavad, kas taimed saavad toitained mullast kätte.'
    ],
    keyTakeawaysEn: [
      'Soil texture (the ratio of sand, silt, and clay) governs how fast beds warm in spring and how long they hold water.',
      'EMÜ hand-rolling test: damp sand crumbles, sandy loam forms a cracked ring, and heavy clay bends into a smooth unbroken ring.',
      'The depth of the dark humus horizon (A horizon) and soil pH (6.0–7.0 for most vegetables) govern nutrient uptake.'
    ],
    sectionsEt: [
      {
        heading: 'Mulla lõimis ja viie minuti voolimiskatse',
        body: 'EMÜ mullateaduse väliuurimises hinnatakse alla 2 mm mineraalosakeste vahekorda lihtsa voolimiskatsega. Võta peotäis niisket mulda (mitte tilkuvat), veereta sellest pliiatsijämedune nöör ja proovi keerata see rõngaks. Kui nöör laguneb kohe, on tegu liivmullaga; kui nöör püsib, ent rõngas murdub, on sul viljakas saviliiv või liivsavi; kui rõngas jääb siledaks ja läikivaks, on muld savikas ning vajab struktuuri hoidmiseks komposti ja multši.'
      },
      {
        heading: 'Huumushorisont — aia tõeline sahver',
        body: 'Kaevates peenraserva väikese labidatäie, näed pealmist tumedamat kihti ehk A-horisonti, kuhu on kogunenud lagunenud orgaaniline aine. Sõmer, tumepruun ja meeldiva metsalõhnaga huumuskiht toimib kui käsn: see hoiab liivmullas niiskust ning muudab savimulla õhuliseks. Kui huumuskiht on õhuke ja kahvatu, on parim ravi iga-aastane küps kompost ja haljasväetis.'
      },
      {
        heading: 'Mulla pH Eesti erinevates piirkondades',
        body: 'Põhja- ja Lääne-Eesti paepealsed mullad on sageli neutraalsed või kergelt aluselised (pH 6,8–7,5), samas kui Lõuna-Eesti liivakad ja leetunud mullad kipuvad olema happelisemad (pH 5,0–5,8). Enamik köögivilju omastab fosforit ja lämmastikku kõige paremini pH vahemikus 6,0–7,0, samas kui kartul eelistab kergelt happelist (5,5–6,2) ja kapsas nuutri ennetamiseks neutraalsemat mulda.'
      }
    ],
    sectionsEn: [
      {
        heading: 'Soil Texture and the Five-Minute Hand-Rolling Test',
        body: 'Estonian soil field guides classify mineral texture by rolling a moist pinch of soil into a pencil-thick ribbon and bending it into a ring. Sand crumbles immediately; fertile loamy sand or sandy loam forms a ribbon that cracks when bent; heavy clay bends into a smooth ring and benefits greatly from yearly compost additions rather than digging when wet.'
      },
      {
        heading: 'The Humus Horizon: Your Garden’s Nutrient Pantry',
        body: 'A quick spade slice reveals the dark upper A horizon where decomposed organic matter accumulates. Crumbly, dark, earthy-smelling humus behaves like a sponge—holding water in sandy beds while opening pore spaces in tight clay.'
      },
      {
        heading: 'Soil pH Across Estonia’s Diverse Regions',
        body: 'Limestone soils in northern and western Estonia are often neutral to slightly alkaline (pH 6.8–7.5), while sandy southern Estonian soils tend toward acidity (pH 5.0–5.8). Most vegetables unlock nutrients best at pH 6.0–7.0, whereas potatoes prefer mildly acidic soil and brassicas need near-neutral pH to deter clubroot.'
      }
    ],
    tipsAndTricksEt: [
      'Tee kevadel enne väetamist voolimiskatse ja purgi settimistest 2–3 erinevast aianurgast.',
      'Mõõda mulla pH vähemalt kord kolme aasta jooksul enne puutuha või lubja lisamist — paepealne muld ei vaja lisalupjamist.',
      'Ära kaeva ega talla märga savimulda, sest see rikub mulla sõmera struktuuri kogu hooajaks.'
    ],
    tipsAndTricksEn: [
      'Run a hand-rolling test and settling jar on samples from 2–3 corners of your yard before amending.',
      'Check soil pH every 3 years before adding wood ash or lime—limestone soils rarely need extra lime.',
      'Never dig or walk on wet clay soil, which collapses pore structure for the entire season.'
    ],
    contentEt: [
      'Mulla lõimis, huumuskihi paksus ja pH on kolm alustala, mida iga aednik saab lihtsate välivõtetega määrata.',
      'Tundes oma mulla tüüpi, valid õiged parandusmaterjalid ja väldid tarbetut lupjamist või üleväetamist.'
    ],
    contentEn: [
      'Texture, humus depth, and pH are the three foundations every gardener can assess with simple field tests.',
      'Knowing your exact soil type guides smart amendments and avoids unnecessary liming or over-fertilizing.'
    ]
  },
  {
    id: 'luke-soil-organisms-guide',
    titleEt: 'Kes elavad mullas ja miks see aiapidajale korda läheb?',
    titleEn: 'Who Lives in the Soil — and Why It Matters to Gardeners',
    summaryEt:
      'Soome Loodusvarakeskuse (Luke) mullauuringud näitavad, kuidas bakterid, mükoriisaseened ja ökosüsteemi insenerid vihmaussid toidavad taimi ning suruvad alla taimehaigusi.',
    summaryEn:
      'Research from the Natural Resources Institute Finland (Luke) explains how bacteria, mycorrhizal fungi, and earthworms cycle nutrients, build soil pores, and naturally suppress plant diseases.',
    sourceKind: 'science',
    evidenceKind: 'science_explainer',
    evidenceLabelEt: 'Teaduspõhine selgitus',
    evidenceLabelEn: 'Science-Based Explainer',
    primarySourceName: 'Luke',
    primarySourceDomain: 'luke.fi',
    sourceUrl: 'https://www.luke.fi',
    sourceCitationEt:
      'Luonnonvarakeskus (Luke, Soome Loodusvarakeskus) — põhjamaiste põllu- ja aiamuldade mikrobioomi, mükoriisa ja vihmausside (sh Lumbricus terrestris) uuringud.',
    sourceCitationEn:
      'Natural Resources Institute Finland (Luke) — Nordic agricultural and garden soil microbiome, mycorrhiza, fungistasis, and earthworm (Lumbricus terrestris) research.',
    sourceNoteEt:
      'Põhineb Põhjamaade pikaajalistel mullabioloogia uuringutel. Soome ja Eesti kliima ning mullatüübid on väga sarnased.',
    sourceNoteEn:
      'Grounded in long-term Nordic soil biology research under climate and soil conditions closely matching Estonia.',
    category: 'soil_health',
    categoryLabelEt: 'Mullatervis',
    categoryLabelEn: 'Soil Health',
    seasons: ['spring', 'summer', 'autumn'],
    relatedPlantIds: ['hernes', 'aeduba', 'peet', 'tomat'],
    readTimeMinutes: 6,
    publishedDate: '2026-04-10',
    author: 'Luke mullabioloogia ülevaade',
    authorRole: 'Teaduspõhine selgitus',
    institutionalAffiliation: 'Natural Resources Institute Finland · Luke (luke.fi)',
    tags: ['Mullaelustik', 'Mikrobioom', 'Mükoriisa', 'Vihmaussid', 'Luke'],
    illustrationUrl: soilLifeImg,
    illustrationAltEt:
      'Botaaniline läbilõige elavast mullast taimejuurte, heledate mükoriisaniitide, vihmaussikäigu ja lagunevate tammelehtedega',
    illustrationAltEn:
      'Botanical cross-section of living soil with branching roots, pale mycorrhizal filaments, an earthworm burrow, and decomposing leaves',
    illustrationCaptionEt:
      'Ühes teelusikatäies elavas aiamullas tegutseb rohkem mikroobe, kui Maal elab inimesi.',
    illustrationCaptionEn:
      'A single teaspoon of living garden soil hosts more microorganisms than there are people on Earth.',
    keyTakeawaysEt: [
      'Mulla bakterid ja seened vabastavad orgaanilisest ainest taimedele omastatavaid toitaineid ning konkureerivad haigustekitajatega (looduslik fungistaas).',
      'Mükoriisaseente peened niidid pikendavad taimejuurte ulatust, aidates neil kätte saada fosforit ja vett ka kuivemal perioodil.',
      'Vihmaussid on ökosüsteemi insenerid: nende sügavad käigud juhivad vihmavee mulda ja toovad õhku juurteni.'
    ],
    keyTakeawaysEn: [
      'Soil bacteria and fungi unlock nutrients from organic matter and naturally suppress soilborne fungal diseases (fungistasis).',
      'Fine mycorrhizal fungal networks extend root reach, improving phosphorus and water uptake during dry spells.',
      'Earthworms act as ecosystem engineers whose vertical burrows improve drainage, aeration, and root penetration.'
    ],
    sectionsEt: [
      {
        heading: 'Nähtamatu vägi: bakterid, seened ja fungistaas',
        body: 'Luke DNA-põhised mullauuringud kinnitavad, et liigirikas mulla mikrobioom on viljaka peenra süda. Kui mullas on piisavalt orgaanilist ainet, suudavad kasulikud bakterid ja seened suruda looduslikult alla paljusid mullakaudseid seenhaigusi — seda nähtust nimetatakse fungistaasiks. Lisaks seovad mikroobid süsinikku ja vähendavad lämmastiku väljauhtumist põhjavette.'
      },
      {
        heading: 'Mükoriisaseened ja taimede juurevahetus',
        body: 'Enamik aiataimi (v.a ristõielised ja maltsalised) elab sümbioosis mükoriisaseentega. Taim annab seenele fotosünteesil loodud suhkruid ning seen toob juurteni kaugemalt mullapooridest vett ja raskesti kättesaadavat fosforit. Sage sügav kaevamine ja liigne mineraalväetis lõhuvad seda peent niidistikku, samas kui mitmekesine külvikord ja vahekultuurid hoiavad selle elus.'
      },
      {
        heading: 'Vihmaussid — põhjamaise mulla insenerid',
        body: 'Soome teadlased (sh Luke vanemteadur Visa Nuutinen) on aastakümneid uurinud hariliku vihmaussi (Lumbricus terrestris) rolli põhjamaistes savikates muldades. Vihmaussid veavad pinnalt taimejäänuseid sügavamale, jätavad maha toitainerikkaid ussivalandeid ning loovad püsivaid makropoore, mis päästavad peenra paduvihma ajal läbivettimisest.'
      }
    ],
    sectionsEn: [
      {
        heading: 'The Invisible Workforce: Microbes and Natural Disease Suppression',
        body: 'Molecular soil research at Luke confirms that a diverse microbiome powers healthy beds. Abundant beneficial bacteria and fungi compete with soilborne pathogens—creating natural fungistasis—while cycling carbon and reducing nitrogen leaching.'
      },
      {
        heading: 'Mycorrhizal Networks Extending Plant Roots',
        body: 'Most garden crops (aside from brassicas and beets/spinach) partner with mycorrhizal fungi. Plants trade sugars in exchange for water and phosphorus drawn from microscopic pores beyond root hairs. Reducing deep tillage and keeping living roots in the bed preserves these fragile filaments.'
      },
      {
        heading: 'Earthworms: Ecosystem Engineers in Nordic Clay',
        body: 'Long-term Luke studies highlight how deep-burrowing earthworms (Lumbricus terrestris) pull surface litter underground, enrich beds with castings, and carve stable macropores that keep Nordic clay soils permeable during heavy rain.'
      }
    ],
    tipsAndTricksEt: [
      'Hoia mullapind kasvuperioodil kaetud õhukese rohumultši, põhu või lehekihiga — vihmaussid armastavad varjulist ja niisket pinda.',
      'Jäta peenras pärast saagikoristust võimalusel juured mulda või külva vahekultuur (nt keerispea või sinep), et mikroobid ei jääks nälga.',
      'Väldi sügavat ümberkaevamist ja kasuta pinnase kobestamiseks hoopis aiaharki.'
    ],
    tipsAndTricksEn: [
      'Keep bare soil covered with grass clippings, straw, or leaf mulch to shelter and feed surface-foraging earthworms.',
      'Cut spent crop stems at soil level or sow a quick cover crop so living roots keep feeding soil microbes.',
      'Swap deep spading for gentle broadforking to aerate beds without shredding fungal networks.'
    ],
    contentEt: [
      'Terve muld on elav ökosüsteem, kus mikroobid, mükoriisaseened ja vihmaussid teevad ära suure osa väetamis- ja kobestustööst.',
      'Orgaaniline multš, elusad juured ja väiksem mullasegamine kasvatavad peenra vastupidavust haigustele ja põuale.'
    ],
    contentEn: [
      'Healthy soil is a living ecosystem where microbes, mycorrhizae, and earthworms handle nutrient cycling and aeration.',
      'Organic mulch, living roots, and low disturbance strengthen beds against drought and soilborne disease.'
    ]
  },
  {
    id: 'sara-backmo-winter-sowing-coldframe',
    titleEt: 'Talvine külv külmlavas: Rootsi aedniku kogemus',
    titleEn: 'Winter Sowing in a Cold Frame: A Swedish Gardener’s Experience',
    summaryEt:
      'Rootsi aedniku Sara Bäckmo praktiline kogemus talvekülviga (*vintersådd*): kuidas külvata spinat, redis, salat ja varajane porgand kütmata külmlavasse juba keset talve.',
    summaryEn:
      'Swedish gardener Sara Bäckmo’s practical approach to winter sowing (vintersådd): sowing hardy spinach, radish, lettuce, and early carrots into unheated cold frames during winter.',
    sourceKind: 'science',
    evidenceKind: 'gardener_experience',
    evidenceLabelEt: 'Aedniku kogemus',
    evidenceLabelEn: 'Gardener Experience',
    primarySourceName: 'Sara Bäckmo',
    primarySourceDomain: 'sarabackmo.com',
    sourceUrl: 'https://www.sarabackmo.com',
    sourceCitationEt:
      'Sara Bäckmo (Skillnadens Trädgård, Rootsi) — pikaajaline praktiline kogemus kütmata külmlavade ja talvekülviga Põhjamaade kliimas.',
    sourceCitationEn:
      'Sara Bäckmo (Skillnadens Trädgård, Sweden) — multi-year hands-on experience with unheated cold frames and winter sowing in Nordic gardens.',
    sourceNoteEt:
      'Tegu on kogenud Rootsi aedniku praktikaga, mitte kontrollitud teaduskatsega. Kohanda külviaega ja õhutamist oma kohaliku talve ning päikesepaiste järgi.',
    sourceNoteEn:
      'This reflects an experienced Swedish gardener’s practice rather than a controlled agronomic trial—adapt timing and venting to your local winter.',
    category: 'climate',
    categoryLabelEt: 'Kliima',
    categoryLabelEn: 'Climate',
    seasons: ['winter', 'spring'],
    relatedPlantIds: ['spinat', 'redis', 'lehtsalat', 'porgand', 'rucola'],
    readTimeMinutes: 5,
    publishedDate: '2026-04-09',
    author: 'Sara Bäckmo (Skillnadens Trädgård)',
    authorRole: 'Aedniku kogemus',
    institutionalAffiliation: 'Skillnadens Trädgård · Rootsi (sarabackmo.com)',
    tags: ['Talvekülv', 'Külmlava', 'Sara Bäckmo', 'Spinat', 'Redis'],
    illustrationUrl: winterColdFrameImg,
    illustrationAltEt:
      'Botaaniline akvarell lumes seisvast puidust külmlavast klaaskaanega, mille sees tärkavad rohelised spinati-, redise- ja salativõrsed',
    illustrationAltEn:
      'Botanical watercolor of a wooden cold frame surrounded by snow with tender green spinach, radish, and lettuce seedlings sprouting under glass',
    illustrationCaptionEt:
      'Kütmata külmlava hoiab eemal külma tuule ja liigsademed ning püüab varakevadise madala päikese.',
    illustrationCaptionEn:
      'An unheated cold frame blocks icy wind and sleet while capturing the first warmth of late-winter sunshine.',
    keyTakeawaysEt: [
      'Talvekülvis (*vintersådd*) külvatakse külmakindlad seemned jahedasse või külmunud mulda jaanuaris–märtsis; seemned ootavad ise õige idanemishetke ära.',
      'Kütmata külmlava või kaanega kõrgpeenar ei vaja elektrit — see kaitseb tuule eest ja soojendab päikeselistel päevadel mulla nädalaid varem.',
      'Parimad alustajad on spinat, põldkännak, lehtsalat, rukola, redis, till ja varajane porgand — mitte soojalembesed tomatid ega oad.'
    ],
    keyTakeawaysEn: [
      'In winter sowing (vintersådd), cold-hardy seeds are sown into cold or frozen soil in Jan–Mar and germinate on their own when warmth arrives.',
      'An unheated cold frame or lidded pallet collar needs no electricity—it blocks wind and warms the soil weeks ahead of open beds.',
      'Best choices are spinach, lettuce, arugula, radish, dill, and early carrots—never warmth-loving tomatoes or beans.'
    ],
    sectionsEt: [
      {
        heading: 'Miks külvata keset talve, kui väljas on lumi?',
        body: 'Sara Bäckmo populaarseks saanud talvekülv matkib looduse enda rütmi: paljude köögiviljade seemned ei karda külma, kui nad püsivad ühtlaselt jahedas mullas ega saa liigniiskust. Külvates jaanuaris või veebruaris, jääb ära kevadine kiirustamine, aknalauad jäävad vabaks ning esimesed värsked võileivalehed saab korjata 3–5 nädalat enne tavalist avamaakülvi.'
      },
      {
        heading: 'Külmlava kui taime „talvejope“',
        body: 'Bäckmo kasutab sageli tavalisi puidust peenrakaste (nt kaubaaluse kraesid), millele asetatakse vana aknaraam või polükarbonaatkaas. Kui muld on läbi külmunud, võib seemned puistata ka õhukesele sulamullakihile ning katta kergelt kotist võetud külvimulla ja vähese lumega. Lumi sulab aeglaselt ning niisutab seemneid täpselt siis, kui päevad soojenevad.'
      },
      {
        heading: 'Kevadine õhutamine ja sobivad kultuurid',
        body: 'Kõige sagedasem komistuskivi ei ole pakane, vaid märtsi–aprilli päikeseline keskpäev, mil suletud kaane all võib temperatuur tõusta üle 25 °C. Kui taimed on tärganud, prao kaas päikeselistel päevadel lahti ja sulge uuesti enne õhtujahedust. Alusta kindlate külmakindlate liikidega: spinat, salat, rukola, redis, till, varajane porgand ja lehtkapsas.'
      }
    ],
    sectionsEn: [
      {
        heading: 'Why Sow Seeds While Snow Still Covers the Yard?',
        body: 'Winter sowing mimics nature: cold-hardy seeds sit safely dormant in chilled soil until daylight and soil warmth trigger germination. Sowing in January or February frees windowsill space, spreads out spring workload, and yields crisp greens 3–5 weeks earlier than open beds.'
      },
      {
        heading: 'The Cold Frame as a Winter Coat',
        body: 'Bäckmo relies on simple wooden frames or pallet collars topped with glass or polycarbonate lids. Even if the lower soil is frozen, seeds can be scattered onto a thin layer of bagged potting mix with a light dusting of snow on top—providing gentle moisture as thaw begins.'
      },
      {
        heading: 'Ventilation Matters More Than Frost in March',
        body: 'Once sprouts emerge, bright March sun can overheat a closed lid rapidly. Prop the frame slightly open on sunny midday hours and shut it before evening chill returns. Stick to proven hardy greens and roots: spinach, lettuce, arugula, radish, dill, and baby carrots.'
      }
    ],
    tipsAndTricksEt: [
      'Valmista külmlava peenramuld ette juba sügisel ja pane kaas peale, et talvine sulavesi mulda läbi ei leotaks.',
      'Kirjuta veekindla pliiatsiga sildile külvikuupäev ja sort — talvel ununeb kergesti, mis ritta sai.',
      'Märtsi päikeselistel päevadel kontrolli kaanealust temperatuuri ja tuuluta tärganud võrseid.'
    ],
    tipsAndTricksEn: [
      'Prep and cover your cold frame in late autumn so winter rain does not waterlog the bed.',
      'Label rows with waterproof pencil and sowing date—it is easy to forget winter sowings by spring.',
      'Vent the lid on bright March days once green sprouts appear so seedlings do not overheat.'
    ],
    contentEt: [
      'Talvine külv kütmata külmlavas annab Põhjamaades kevadel mitmenädalase edumaa ilma lisakütte ja taimelampideta.',
      'Edu võti on külmakindlate kultuuride valik, kuivem talvine kate ja õigeaegne tuulutamine varakevadise päikesega.'
    ],
    contentEn: [
      'Winter sowing in an unheated cold frame gives Nordic gardeners a multi-week spring head start without grow lights or heaters.',
      'Success hinges on choosing truly hardy crops, keeping beds sheltered from winter rain, and venting on sunny spring days.'
    ]
  },
  {
    id: 'nibio-hot-compost-no-dig-bed',
    titleEt: 'Kuumkompost ja mullaharimiseta peenar',
    titleEn: 'Hot Composting and the No-Dig Garden Bed',
    summaryEt:
      'Norra biomajanduse instituudi (NIBIO) praktiline käsitlus sellest, kuidas tasakaalustatud kuumkompost muudab köögi- ja aiajäätmed umbrohuvabaks peenramultšiks ilma mulda ümber kaevamata.',
    summaryEn:
      'Practical guidance inspired by the Norwegian Institute of Bioeconomy Research (NIBIO) on pairing balanced hot composting with no-dig beds to build fertile, weed-suppressed soil.',
    sourceKind: 'science',
    evidenceKind: 'practical_guide',
    evidenceLabelEt: 'Praktiline käsitlus',
    evidenceLabelEn: 'Practical Guide',
    primarySourceName: 'NIBIO',
    primarySourceDomain: 'nibio.no',
    sourceUrl: 'https://www.nibio.no',
    sourceCitationEt:
      'NIBIO (Norsk institutt for bioøkonomi) — koduse kuumkompostimise (C:N tasakaal, õhustatus, hügieenitemperatuur) ja mullasõbraliku aianduse praktilised juhised.',
    sourceCitationEn:
      'NIBIO (Norwegian Institute of Bioeconomy Research) — practical home hot-composting principles (C:N ratio, aeration, sanitization heat) and low-disturbance gardening.',
    sourceNoteEt:
      'Praktiline töövõte koduaeda. Toidujäätmete kompostimisel kasuta närilistekindlat suletud kompostrit või tihedat võrku põhja all.',
    sourceNoteEn:
      'Practical home-garden workflow. When composting food scraps, always use a rodent-proof enclosed bin or fine wire mesh underneath.',
    category: 'soil_health',
    categoryLabelEt: 'Mullatervis',
    categoryLabelEn: 'Soil Health',
    seasons: ['spring', 'summer', 'autumn'],
    relatedPlantIds: ['kapsas', 'kurk', 'tomat', 'peet'],
    readTimeMinutes: 6,
    publishedDate: '2026-04-08',
    author: 'NIBIO praktilised põhimõtted',
    authorRole: 'Praktiline käsitlus',
    institutionalAffiliation: 'Norsk institutt for bioøkonomi · NIBIO (nibio.no)',
    tags: ['Kuumkompost', 'Mullaharimiseta peenar', 'No-dig', 'Kompostimine', 'NIBIO'],
    illustrationUrl: hotCompostNoDigImg,
    illustrationAltEt:
      'Botaaniline akvarell kergelt auravast puidust kompostikastist ja kõrval asuvast papi ning tumeda kompostiga kihistatud peenrast',
    illustrationAltEn:
      'Botanical watercolor of a steaming slatted wooden hot compost bin next to a no-dig bed layered with cardboard and dark compost mulch',
    illustrationCaptionEt:
      'Soe, õhurikas kompostikast ja kaevamata peenar moodustavad koduaia suletud toitaineringi.',
    illustrationCaptionEn:
      'An aerated hot compost bin and a no-dig raised bed form a closed-loop fertility cycle in the kitchen garden.',
    keyTakeawaysEt: [
      'Kuumkompost vajab tasakaalu: iga lämmastikurikka „rohelise“ kihi (köögijäätmed, niidetud rohi) kohta lisa mahult vähemalt sama palju „pruuni“ süsinikumaterjali (hake, kuivad lehed, oksaraod).',
      'Õigesti õhustatud kuumkompost tõuseb 55–70 °C-ni, mis lagundab enamiku umbrohuseemneid ja taimehaiguste eoseid.',
      'Mullaharimiseta peenar rajatakse otse murule trükivärvita papi ja 10–15 cm küpse kompostikihi abil — labidatöö teevad ära vihmaussid.'
    ],
    keyTakeawaysEn: [
      'Hot compost thrives on balance: match every volume of nitrogen-rich greens with at least an equal volume of carbon-rich browns (wood chips, dry leaves, twigs).',
      'Well-aerated hot compost reaches 55–70°C, neutralizing most weed seeds and common plant pathogens.',
      'Start a no-dig bed directly over lawn using plain brown cardboard topped with 10–15 cm of finished compost—let earthworms do the digging.'
    ],
    sectionsEt: [
      {
        heading: 'Kuumkomposti kolm tingimust: süsinik, õhk ja niiskus',
        body: 'NIBIO kompostinõuannete keskmes on lihtne reegel: märjad ja lämmastikurikkad köögijäätmed kipuvad üksi muutuma õhuvaeseks ning ebameeldiva lõhnaga massiks. Kui lisad iga ämbritäie jäätmete peale võrdses mahus kuiva puiduhaket, saepuru või kuivanud lehti ning hoiad hunniku niiskuse „väljaväänatud käsna“ tasemel, püsivad õhukanalid lahti ja mikroobid kütavad sisemuse 60 °C kanti.'
      },
      {
        heading: 'Uue mullaharimiseta peenra rajamine murule',
        body: 'Kaevamise asemel niida rohi madalaks, kata ala kleepribadeta pruuni papiga (servad 10–15 cm ülekattega), kasta papp põhjalikult läbi ja laota peale 10–15 cm küpset komposti. Seemned ja istikud lähevad otse kompostikihti. Papp blokeerib murult valguse, pehmeneb mõne kuuga ning mullaelustik seob kihid ühtlaseks sõmeraks peenraks.'
      },
      {
        heading: 'Iga-aastane hooldus ilma labidata',
        body: 'Järgmistel aastatel lisa peenra pinnale vaid 2–4 cm värsket küpset komposti. Kuna alumist mulda ei pöörata ümber, ei tooda sügavuses uinunud umbrohuseemneid valguse kätte, mulla kapillaarid säilivad ning kastmisvajadus väheneb märgatavalt.'
      }
    ],
    sectionsEn: [
      {
        heading: 'Three Pillars of Hot Compost: Carbon, Oxygen, and Moisture',
        body: 'NIBIO composting advice stresses matching wet nitrogen-rich kitchen scraps with at least an equal volume of dry carbon-rich wood chips, twigs, or autumn leaves. Keeping moisture like a wrung-out sponge preserves air pockets so aerobic microbes heat the core to around 60°C without foul odors.'
      },
      {
        heading: 'Building a No-Dig Bed Directly Over Grass',
        body: 'Mow the turf short, lay overlapping sheets of plain tape-free brown cardboard, soak thoroughly, and spread 10–15 cm of finished compost on top. Sow or transplant straight into the compost while the cardboard smothers weeds and breaks down into humus.'
      },
      {
        heading: 'Low-Effort Seasonal Top-Dressing',
        body: 'Each following year, simply top-dress the surface with 2–4 cm of ripe compost. Leaving deeper soil undisturbed keeps buried weed seeds dormant and preserves earthworm channels that buffer drought.'
      }
    ],
    tipsAndTricksEt: [
      'Hoia kompostri kõrval kuiva varuämbrit puiduhakke, kuivade lehtede või peenestatud oksapuruga, et pruun kiht oleks alati käepärast.',
      'Eemalda papilt enne peenrasse panemist alati kleeplint ja plastklambrid.',
      'Kasuta pooltoorest komposti ainult sügisel pindmise multšina, kuid külvipeenrasse pane alati täielikult valminud, mullalõhnaline kompost.'
    ],
    tipsAndTricksEn: [
      'Keep a dry bin of wood chips or shredded autumn leaves beside your compost bin so browns are always within reach.',
      'Strip all plastic tape and staples from cardboard boxes before laying a no-dig bed.',
      'Reserve half-finished compost for autumn mulching and use fully cured, earthy-smelling compost for direct sowing.'
    ],
    contentEt: [
      'Tasakaalustatud kuumkompost toodab koduaia enda jäätmetest puhta ja elava huumuse.',
      'Pinnale laotatud kompost asendab kevadise kaevamise, vähendab rohimist ja kaitseb mullaelustikku.'
    ],
    contentEn: [
      'Balanced hot composting turns household and garden trimmings into clean, living humus.',
      'Surface-applied compost replaces spring digging, cuts weeding time, and protects soil biology.'
    ]
  },
  {
    id: 'lepse-zeipina-carrot-sage-latvia-trial',
    titleEt: 'Kas salvei aitab porgandit? Ühe Läti katse tulemused',
    titleEn: 'Does Sage Help Carrots? Findings from a Latvian Field Trial',
    summaryEt:
      'Läti Aiandusinstituudi teadlaste Līga Lepse ja Solvita Zeipiņa segaviljeluse katsete valguses: miks lõhnav aedsalvei porgandi kõrval toimib ja kus on seltsilistaimede tegelikud piirid.',
    summaryEn:
      'Drawing on intercropping research by Latvian horticulturists Līga Lepse and Solvita Zeipiņa: how aromatic culinary sage interacts with carrots in Baltic field trials and where companion planting has real limits.',
    sourceKind: 'science',
    evidenceKind: 'scientific_study',
    evidenceLabelEt: 'Teadusuuring',
    evidenceLabelEn: 'Scientific Study',
    primarySourceName: 'Lepse ja Zeipiņa',
    primarySourceDomain: 'agronomy.emu.ee',
    sourceUrl: 'https://agronomy.emu.ee',
    sourceCitationEt:
      'Līga Lepse & Solvita Zeipiņa (Läti Aiandusinstituut / Dārzkopības institūts), avaldatud ajakirjas Agronomy Research (EMÜ) — köögiviljade segaviljeluse ja lõhnavate seltsilistaimede katsed Balti kliimas.',
    sourceCitationEn:
      'Līga Lepse & Solvita Zeipiņa (Institute of Horticulture, Latvia), published in Agronomy Research (Estonian University of Life Sciences) — vegetable intercropping trials with aromatic companions in the Baltic climate.',
    sourceNoteEt:
      'Põldkatse tulemused sõltuvad alati aastakäigust, vahekaugusest ja kahjurite arvukusest. Seltsilistaim vähendab riski, kuid ei asenda täielikult külvikorda ega putukavõrku.',
    sourceNoteEn:
      'Field trial outcomes vary with weather, spacing, and pest pressure. Companion herbs reduce risk but do not replace crop rotation or fine insect mesh.',
    category: 'companion',
    categoryLabelEt: 'Seltsilistaimed',
    categoryLabelEn: 'Companion Planting',
    seasons: ['spring', 'summer'],
    relatedPlantIds: ['porgand', 'sibul', 'till', 'kapsas'],
    readTimeMinutes: 5,
    publishedDate: '2026-04-07',
    author: 'L. Lepse & S. Zeipiņa (Läti)',
    authorRole: 'Teadusuuring',
    institutionalAffiliation: 'Läti Aiandusinstituut · Agronomy Research (agronomy.emu.ee)',
    tags: ['Seltsilistaimed', 'Porgand', 'Salvei', 'Läti katse', 'Teadusuuring'],
    illustrationUrl: carrotSageTrialImg,
    illustrationAltEt:
      'Botaaniline akvarell oranžidest sulglehtedega porganditest mullas kõrvuti hõberohelise õitseva aedsalveiga',
    illustrationAltEn:
      'Botanical watercolor of orange carrots with feathery foliage in dark soil growing beside silvery-green flowering culinary sage',
    illustrationCaptionEt:
      'Aedsalvei eeterlikud õlid ja erinev kasvukõrgus rikastavad porgandipeenra mikrokliimat ja elurikkust.',
    illustrationCaptionEn:
      'Culinary sage’s aromatic oils and distinct canopy architecture enrich the carrot bed’s microclimate and biodiversity.',
    keyTakeawaysEt: [
      'Läti segaviljeluse katsed (Lepse & Zeipiņa) kinnitasid, et lõhnavate ürtide — sealhulgas aedsalvei — kasvatamine köögiviljade kõrval toetab mahepeenra elurikkust ja tasakaalu.',
      'Salvei tugev aroom ja lillad õied hajutavad kahjurite lõhnajälgi ning meelitavad peenrasse kasulikke röövputukaid ja tolmeldajaid.',
      'Edu võti on õige ruumijaotus: puituv salvei ei tohi porgandirida varjutada ega vett ära võtta — istuta salvei peenraserva või vahekäigu äärde.'
    ],
    keyTakeawaysEn: [
      'Latvian intercropping studies (Lepse & Zeipiņa) found that pairing vegetables with aromatic herbs like culinary sage strengthens organic bed resilience and biodiversity.',
      'Sage’s volatile oils and blossoms mask host-plant scent cues while attracting beneficial predatory insects and pollinators.',
      'Spatial layout is decisive: woody sage must not shade carrots or compete for moisture—place it along the sunny edge or alternating strip.'
    ],
    sectionsEt: [
      {
        heading: 'Miks Balti põldkatsed on Eesti aednikule väärtuslikud?',
        body: 'Paljud seltsilistaimede tabelid internetis põhinevad aastakümnete tagustel rahvajuttudel või Vahemere kliimal. Läti Aiandusinstituudi teadlaste Līga Lepse ja Solvita Zeipiņa katsed, mida on avaldatud ka Eesti Maaülikooli ajakirjas Agronomy Research, testivad segaviljelust just meie laiuskraadil — sarnase päevapikkuse, jahedama kevade ja kohalike kahjuritega.'
      },
      {
        heading: 'Kuidas salvei ja porgand koos toimivad',
        body: 'Katsetes uuriti köögiviljade (sh porgandi ja kapsa) kasvatamist koos lõhnavate agroökoloogiliste teenustaimedega nagu aedsalvei, peiulill ja lavendel. Salvei ja porgandi kooslus osutus soodsaks: eri sügavusega juurestikud ja erinev lehestiku kuju kasutavad valgust ja ruumi täiendavalt ning tugev ürdilõhn aitab segada kahjurite (nt porgandikärbse) orienteerumist.'
      },
      {
        heading: 'Ausus tulemuste kohta: mida katse lubab ja mida mitte',
        body: 'Teadusuuring näitab süsteemset kasu elurikkusele ja stabiilsemale saagile mahetingimustes, kuid ükski ürt ei paku sajaprotsendilist imekaitset. Kui porgandikärbse lendlus on juunis tugev, tasub salvei ja sibula kõrval kasutada siiski ka tihedat putukavõrku ning hoida porgandipeenar igal aastal uues kohas.'
      }
    ],
    sectionsEn: [
      {
        heading: 'Why Baltic Field Trials Matter for Estonian Gardens',
        body: 'Most companion-planting charts online recycle folklore or warm-climate anecdotes. Trials by Latvian Institute of Horticulture researchers Līga Lepse and Solvita Zeipiņa, published in Estonia’s Agronomy Research journal, test intercropping under Baltic day lengths, cool springs, and local pest species.'
      },
      {
        heading: 'How Carrots and Sage Complement Each Other',
        body: 'Their trials paired main vegetable crops with aromatic service plants such as sage, marigold, and lavender. Sage alongside carrots showed positive agroecological synergy: complementary rooting depths and canopy heights make efficient use of bed space while fragrant oils help disrupt pest host-finding.'
      },
      {
        heading: 'Reading Trial Results Honestly',
        body: 'While intercropping boosts functional biodiversity and organic stability, no aromatic herb guarantees 100% pest exclusion. During heavy carrot-fly pressure, combine sage border strips with 4-year crop rotation and fine insect mesh.'
      }
    ],
    tipsAndTricksEt: [
      'Istuta aedsalvei porgandipeenra päikesepoolsesse serva või nurka vähemalt 30–35 cm kaugusele esimesest porgandireast.',
      'Kärbi salveid pärast õitsemist kergelt tagasi, et see ei varjutaks porgandipealseid.',
      'Ühenda salveiriba 4-aastase külvikorraga ja väldi porgandi harvendamist keskpäevase tuulevaikse ilmaga, mil lõhn meelitab porgandikärbest.'
    ],
    tipsAndTricksEn: [
      'Plant culinary sage along the sunny border at least 30–35 cm from the first carrot row to avoid shading.',
      'Lightly shear sage after bloom so woody stems stay compact beside carrot foliage.',
      'Pair aromatic borders with crop rotation and thin carrots on breezy evenings to minimize scent plumes.'
    ],
    contentEt: [
      'Läti põldkatsed toetavad lõhnavate ürtide, sealhulgas aedsalvei kasutamist mahepeenarde elurikkuse ja vastupidavuse tõstmiseks.',
      'Parima tulemuse annab salvei piisava vahekaugusega peenraservas koos külvikorra ja vajadusel putukavõrguga.'
    ],
    contentEn: [
      'Latvian intercropping trials support pairing aromatic herbs like sage with vegetables to strengthen organic bed biodiversity.',
      'Best results come from spacing sage cleanly on the border alongside crop rotation and mesh when pest pressure peaks.'
    ]
  },
  {
    id: 'polli-estonian-organic-berry-cultivars',
    titleEt: 'Eesti marjasordid maheaeda',
    titleEn: 'Estonian Berry Cultivars for the Organic Garden',
    summaryEt:
      'Polli aiandusuuringute keskuse ja Sordivaramu kohalik sorditeave: millised musta sõstra, vaarika ja aedmaasika sordid peavad Eestis hästi vastu nii talvekülmale kui haigustele.',
    summaryEn:
      'Local cultivar guidance from Estonia’s Polli Horticultural Research Centre and Sordivaramu: winter-hardy, disease-resilient blackcurrant, raspberry, and strawberry cultivars proven for organic beds.',
    sourceKind: 'science',
    evidenceKind: 'local_cultivar_info',
    evidenceLabelEt: 'Kohalik sorditeave',
    evidenceLabelEn: 'Local Cultivar Info',
    primarySourceName: 'Polli ja Sordivaramu',
    primarySourceDomain: 'polli.emu.ee',
    sourceUrl: 'https://polli.emu.ee',
    sourceCitationEt:
      'Eesti Maaülikooli Polli aiandusuuringute keskus ja Sordivaramu — Eesti kliimas ja mahekatsetes hinnatud marjasortide kirjeldused.',
    sourceCitationEn:
      'Estonian University of Life Sciences Polli Horticultural Research Centre & Sordivaramu — cultivar evaluations for Estonian winter hardiness and organic growing.',
    sourceNoteEt:
      'Sordivalik on maheaia kõige tõhusam taimekaitse. Eelista sertifitseeritud ja haigusvaba istutusmaterjali kohalikest puukoolidest.',
    sourceNoteEn:
      'Cultivar selection is the strongest pest and disease defense in an organic garden. Choose certified disease-free stock from reputable local nurseries.',
    category: 'ipm',
    categoryLabelEt: 'Taimekaitse',
    categoryLabelEn: 'Plant Health & Cultivars',
    seasons: ['spring', 'summer', 'autumn'],
    relatedPlantIds: ['mustsorstar', 'karusmari', 'maasikas', 'kurgirohi'],
    readTimeMinutes: 5,
    publishedDate: '2026-04-06',
    author: 'Polli aiandusuuringute keskus',
    authorRole: 'Kohalik sorditeave',
    institutionalAffiliation: 'EMÜ Polli aiandusuuringute keskus & Sordivaramu (polli.emu.ee)',
    tags: ['Marjasordid', 'Polli', 'Sordivaramu', 'Maheaed', 'Must sõstar', 'Vaarikas', 'Maasikas'],
    illustrationUrl: '',
    svgPlateId: 'estonian-berries-polli',
    illustrationAltEt:
      'Botaaniline herbaariumiplaat Eesti musta sõstra kobara, punaste vaarikate ja õitseva aedmaasikaga',
    illustrationAltEn:
      'Botanical herbarium plate illustrating glossy Estonian blackcurrant clusters, red raspberries, and a flowering garden strawberry',
    illustrationCaptionEt:
      'Must sõstar, vaarikas ja aedmaasikas — Eesti maheaia kolm põhilist marjakultuuri.',
    illustrationCaptionEn:
      'Blackcurrant, raspberry, and strawberry — the three cornerstone berry crops of an Estonian organic garden.',
    keyTakeawaysEt: [
      'Musta sõstra maheaeda sobivad Pollis aretatud ja hinnatud sordid „Varmas“, „Mulgi must“, „Karri“ ja „Uus must“ ning vastupidav „Titania“.',
      'Vaarikatest on Eestis kindlad talvekindlad sordid ning sügiseni saaki andvad korduvviljuvad sordid (nt „Polka“) — hea tuulutus ja vanade varte väljalõikamine hoiavad varrepõletiku eemal.',
      'Maasikatest on maitse- ja mahekindluse klassikud „Polka“, varajane „Honeoye“ ja keskvalmiv „Sonata“.'
    ],
    keyTakeawaysEn: [
      'For organic blackcurrants, Polli-bred and tested cultivars such as ‘Varmas’, ‘Mulgi must’, ‘Karri’, and ‘Uus must’ plus resilient ‘Titania’ perform reliably.',
      'Hardy summer raspberries and autumn-fruiting ‘Polka’ thrive when rows stay airy and spent canes are pruned promptly.',
      'Reliable strawberries for Estonian organic beds include aromatic ‘Polka’, early ‘Honeoye’, and mid-season ‘Sonata’.'
    ],
    sectionsEt: [
      {
        heading: 'Must sõstar: Pollis aretatud magusad ja vastupidavad sordid',
        body: 'Polli sordiaretuses on aastakümneid eelistatud head talvekindlust, vastupidavust jahukastele ja pahklestale ning marjade magusat maitset. Klassikaline „Varmas“, Johannes Parksepa aretatud suuremarjaline ja C-vitamiinirikas „Mulgi must“ ning mahekatsetes hästi esinenud „Karri“ ja „Uus must“ on kindlad valikud koduaias, kus keemilisi tõrjevahendeid ei kasutata.'
      },
      {
        heading: 'Vaarikas: talvekindlus ja õhuline istutus',
        body: 'Vaarika suurim proovikivi Eestis on lumevaene pakane ja tihedas põõsastikus leviv varrepõletik. Ajalooliste Polli aretiste kõrval on mahe- ja koduaedades hästi kohanenud saagikas „Glen Ample“ ning korduvviljuv „Polka“, mille varred saab hilissügisel maani tagasi lõigata — nii väheneb talvekahjustuste ja kahjurite talvitumise oht.'
      },
      {
        heading: 'Aedmaasikas: maitse, talvekindlus ja hahkhallituse vältimine',
        body: 'Eesti sordivaramu ja kasvatajate kogemus tõstab esile aroomika „Polka“, väga varajase „Honeoye“ ja suuremarjalise „Sonata“. Maheaias aitab hahkhallitust ennetada põhumultš, hommikune juurekastmine ning istandiku uuendamine iga 3–4 aasta järel uues peenras.'
      }
    ],
    sectionsEn: [
      {
        heading: 'Blackcurrants: Polli’s Flavorful, Resilient Cultivars',
        body: 'Polli breeding programs have prioritized winter hardiness, powdery mildew and gall mite resistance, and rich berry flavor. Traditional ‘Varmas’, large-berried vitamin-C-rich ‘Mulgi must’, and organically evaluated ‘Karri’ and ‘Uus must’ thrive without synthetic sprays.'
      },
      {
        heading: 'Raspberries: Winter Hardiness and Airflow',
        body: 'Airy rows and winter-hardy genetics prevent cane blight and winterkill. Alongside historic Polli lines, ‘Glen Ample’ and autumn-fruiting ‘Polka’ excel in Estonian home gardens—mowing down primocane varieties in late autumn also disrupts overwintering pests.'
      },
      {
        heading: 'Strawberries: Flavor and Grey Mold Prevention',
        body: 'Estonian trials and home growers favor intensely aromatic ‘Polka’, early ‘Honeoye’, and mid-season ‘Sonata’. Straw mulch, morning root watering, and rotating beds every 3–4 years keep grey mold in check naturally.'
      }
    ],
    tipsAndTricksEt: [
      'Istuta marjapõõsaste vahele vähemalt 1,5–2 m ruumi, et tuul kuivataks lehed pärast vihma kiiresti.',
      'Kontrolli varakevadel enne pungade puhkemist musta sõstra ümaraid paisunud pungi (pahklesta tunnus) ja eemalda need kohe.',
      'Laota maasikate alla õitsemise lõpus kuiv põhk, et marjad ei puutuks märja mullaga kokku.'
    ],
    tipsAndTricksEn: [
      'Space berry bushes 1.5–2 m apart so summer breezes dry foliage rapidly after rain.',
      'Inspect blackcurrant twigs in early spring for swollen round buds (big bud mite) and remove affected buds promptly.',
      'Tuck clean dry straw under strawberry trusses after bloom to keep ripening fruit off damp soil.'
    ],
    contentEt: [
      'Polli ja Sordivaramu kohalikud sordid annavad maheaiale tugeva alguse nii talvekindluse kui haiguskindluse poolest.',
      'Hea sordivalik koos õhulise istutuse ja korrapärase lõikusega vähendab taimekaitsemuresid kogu hooaja vältel.'
    ],
    contentEn: [
      'Local cultivars evaluated at Polli and Sordivaramu give organic gardens built-in winter hardiness and disease resilience.',
      'Pairing the right cultivar with airy spacing and tidy pruning keeps berry patches productive with minimal intervention.'
    ]
  },
  {
    id: 'berta-moon-sowing-estonian-folklore',
    titleEt: 'Kuu ja külv Eesti rahvapärimuses',
    titleEn: 'The Moon and Sowing in Estonian Folklore',
    summaryEt:
      'Eesti rahvakalendri andmebaasi BERTA pärimusteated kuufaasidest aia- ja põllutöödes: miks maapealsed viljad külvati noorkuul, juurviljad vanakuul ning miks välditi kuude vaheaega.',
    summaryEn:
      'Traditional Estonian folk-calendar lore from the BERTA archive: why above-ground crops were sown under a waxing moon, root crops under a waning moon, and why the dark-moon transition was respected.',
    sourceKind: 'folk_wisdom',
    evidenceKind: 'estonian_folklore',
    evidenceLabelEt: 'Eesti rahvatarkus',
    evidenceLabelEn: 'Estonian Folk Wisdom',
    primarySourceName: 'BERTA',
    primarySourceDomain: 'folklore.ee',
    sourceUrl: 'https://www.folklore.ee/Berta/',
    sourceCitationEt:
      'BERTA — Eesti rahvakalendri tähtpäevade andmebaas (Eesti Kirjandusmuuseumi folkloristika osakond, folklore.ee).',
    sourceCitationEn:
      'BERTA — Estonian Folk Calendar Database (Department of Folkloristics, Estonian Literary Museum, folklore.ee).',
    sourceNoteEt:
      'Kultuuripärand ja rahvapärimuslik aiatarkus. See kirjeldab ajaloolisi Eesti uskumusi ja kombeid, mitte loodusteaduslikku katsetulemust.',
    sourceNoteEn:
      'Cultural heritage and traditional Estonian lore. This reflects historical beliefs and garden customs rather than controlled scientific evidence.',
    category: 'folk_wisdom',
    categoryLabelEt: 'Rahvatarkus',
    categoryLabelEn: 'Folk Wisdom',
    seasons: ['spring', 'summer'],
    relatedPlantIds: ['hernes', 'porgand', 'kartul', 'peet', 'redis'],
    readTimeMinutes: 4,
    publishedDate: '2026-04-05',
    author: 'Eesti rahvapärimus (BERTA)',
    authorRole: 'Eesti rahvatarkus',
    institutionalAffiliation: 'Eesti Kirjandusmuuseum · BERTA (folklore.ee)',
    tags: ['Rahvatarkus', 'BERTA', 'Noorkuu', 'Vanakuu', 'Külvikalender'],
    illustrationUrl: '',
    svgPlateId: 'berta-moon-sowing',
    illustrationAltEt:
      'Botaaniline herbaariumiplaat noorkuu ja vanakuu kaarega, mille all kasvab ühel pool hernevõrse ülespoole ja teisel pool porgandijuur mulda',
    illustrationAltEn:
      'Botanical herbarium plate showing waxing and waning crescent moons arching over an ascending pea shoot and a deep carrot root in soil',
    illustrationCaptionEt:
      'Noorkuu maapealsetele viljadele, vanakuu juurviljadele — vana Eesti külvirütmi sümbolpilt.',
    illustrationCaptionEn:
      'Waxing moon for above-ground crops, waning moon for roots — the classic symbol of Estonia’s traditional sowing rhythm.',
    keyTakeawaysEt: [
      'Noorkuul (kasvaval kuul) külvati pärimuse järgi taimed, mille saak kasvab maa peal: herned, oad, lehtköögiviljad ja teravili.',
      'Vanakuul (kahaneval kuul) pandi maha juurviljad (porgand, peet, kartul, kaalikas), rohiti umbrohtu ja raiuti tarbepuitu.',
      'Kuude vaheaega (kuu loomise ümbrust, kui kuu oli taevast kadunud) peeti külviks ebasoodsaks puhkeajaks.'
    ],
    keyTakeawaysEn: [
      'Under a waxing moon (noorkuu), Estonian tradition favored sowing crops harvested above ground: peas, beans, leafy greens, and grains.',
      'Under a waning moon (vanakuu), gardeners planted root crops (carrots, beets, potatoes), weeded beds, and cut timber.',
      'The dark transition between moons (kuude vaheaeg) was treated as a quiet pause rather than a sowing day.'
    ],
    sectionsEt: [
      {
        heading: 'Analoogiamaagia vanas Eesti taluaias',
        body: 'Eesti Kirjandusmuuseumi rahvakalendri andmebaas BERTA talletab sadu pärimusteateid selle kohta, kuidas vanasti taevakehade rütmi järgi tööaega valiti. Põhimõte oli lihtne ja kujundlik: mis pidi sirguma ülespoole ja kasvama lopsakaks, tehti kasvava kuuga; mis pidi koonduma maa alla või taanduma (nagu umbrohi), jäeti kahaneva kuu peale.'
      },
      {
        heading: 'Noorkuu, vanakuu ja kuu „pehmed“ ning „kõvad“ ajad',
        body: 'Noorkuul külvati herned, oad, kapsad ja salatid, uskudes, et taimed tärkavad jõudsamalt. Vanakuul pandi maha kartul, porgand, peet ja naeris, et saak läheks tugevalt juurde, mitte pelgalt pealsetesse. Lõuna-Eestis ja saartel eristati lisaks kuu pehmeid ja kõvasid perioode, mida arvestati nii külvamisel, rohimisel kui ka puutöödel.'
      },
      {
        heading: 'Kuude vaheaeg kui hingetõmbepaus',
        body: 'Päevi, mil vana kuusirp kadus ja uus polnud veel taevasse ilmunud, nimetati kuude vaheajaks. Siis püüti suuremaid külve vältida — aega kasutati hoopis tööriistade korrastamiseks, peenarde ettevalmistamiseks ja rahulikuks vaatluseks. Paljude tänapäeva aednike jaoks on kuurütm eelkõige mõnus viis hooajatöid rahulikumalt jagada.'
      }
    ],
    sectionsEn: [
      {
        heading: 'Nature’s Rhythm in the Traditional Estonian Homestead',
        body: 'The Estonian Literary Museum’s BERTA archive preserves rich folk accounts showing how lunar cycles paced farm and garden life. Guided by analogy, tasks meant to flourish upward aligned with the growing moon, while rooting and clearing tasks followed the waning moon.'
      },
      {
        heading: 'Waxing Moon, Waning Moon, and Soft vs. Hard Days',
        body: 'Peas, beans, leafy greens, and grains belonged to noorkuu (waxing moon), while potatoes, carrots, beets, and turnips—along with weeding—belonged to vanakuu (waning moon). Southern Estonian and island traditions also distinguished “soft” and “hard” lunar periods for planting, pruning, and woodwork.'
      },
      {
        heading: 'The Dark Moon as a Welcome Pause',
        body: 'During kuude vaheaeg, when the moon disappeared between cycles, homesteaders refrained from major sowings and used the quiet pause to sharpen tools, mend beds, and observe the weather.'
      }
    ],
    tipsAndTricksEt: [
      'Kui proovid kuukalendri rütmi, pane külviaeg ja tärkamise tulemus KÜLVi aiapäevikusse kirja — nii näed ise, mis sinu aias kõige paremini sobib.',
      'Jälgi alati esmalt mulla soojust ja öökülmaohtu; rahvatarkus on mõnus rütmihoidja, kui ilmastik on külviks juba valmis.',
      'Kasuta kuude vaheaega rahulikuks peenarde korrastamiseks, siltide kirjutamiseks ja kastmisvarustuse kontrolliks.'
    ],
    tipsAndTricksEn: [
      'If you enjoy following lunar phases, jot sowing dates and results in your KÜLV journal to build your own local record.',
      'Always check soil warmth and frost forecasts first—let folklore pace your rhythm once weather permits sowing.',
      'Use the dark-moon pause for calm bed tidying, plant labeling, and checking watering tools.'
    ],
    contentEt: [
      'Eesti rahvapärimuses sidusid noorkuu ja vanakuu taevavaatluse igapäevaste külvi- ja rohimistöödega.',
      'BERTA arhiivi pärimus tuletab meelde rahulikku hooajarütmi, kus igal tööl ja puhkepausil on oma aeg.'
    ],
    contentEn: [
      'In Estonian folklore, waxing and waning moons linked sky observation with everyday sowing and weeding.',
      'The BERTA archive preserves a calm seasonal cadence where both garden work and pauses have their place.'
    ]
  }
];
