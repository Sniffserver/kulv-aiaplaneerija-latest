import type { Task } from '../types';

export type EstonianVarietyHabit =
  | 'indeterminate'
  | 'semi-determinate'
  | 'determinate'
  | 'dwarf'
  | 'standard';

export type EstonianVarietyOrigin = 'metk_jogeva' | 'estonian_classic' | 'nordic_proven';

export type GrowingEnvironment = 'greenhouse' | 'openGround';

export interface EstonianVarietyRecord {
  id: string;
  plantId: string;
  name: string;
  origin: EstonianVarietyOrigin;
  breederEt: string;
  breederEn: string;
  habit: EstonianVarietyHabit;
  greenhouseRecommended: boolean;
  openGroundSuitable: boolean;
  balconySuitable: boolean;
  /** Weeks before county spring frost date to sow indoors for greenhouse */
  weeksBeforeFrostSowIndoors: number;
  /** Days after indoor sowing to prick out seedlings into individual pots */
  prickOutDaysAfterSow: number;
  /** Days relative to county spring frost date to plant into an unheated greenhouse (negative = before open frost) */
  greenhousePlantOutOffsetDays: number;
  /** Days relative to county spring frost date to plant into open ground (null = greenhouse-only in Estonia) */
  openGroundPlantOutOffsetDays: number | null;
  /** Days from transplant (or direct sow for fast greens) to first harvest */
  daysToMaturity: number;
  fruitWeightGrams?: string;
  scovilleShu?: string;
  traitsEt: string;
  traitsEn: string;
  prickingNoteEt: string;
  prickingNoteEn: string;
}

export interface ComputedVarietySchedule {
  seasonYear: number;
  environment: GrowingEnvironment;
  sowDateIso: string;
  prickOutDateIso: string;
  plantOutDateIso: string;
  harvestStartIso: string;
}

export const ESTONIAN_VARIETY_REGISTRY: EstonianVarietyRecord[] = [
  // === 12 METK / Jõgeva Estonian Tomato Cultivars ===
  {
    id: 'tomat-malle-f1',
    plantId: 'tomat',
    name: 'Malle F1',
    origin: 'metk_jogeva',
    breederEt: 'METK / Jõgeva',
    breederEn: 'METK / Jõgeva (Estonia)',
    habit: 'indeterminate',
    greenhouseRecommended: true,
    openGroundSuitable: false,
    balconySuitable: false,
    weeksBeforeFrostSowIndoors: 8,
    prickOutDaysAfterSow: 18,
    greenhousePlantOutOffsetDays: -7,
    openGroundPlantOutOffsetDays: 10,
    daysToMaturity: 68,
    fruitWeightGrams: '80–95 g',
    traitsEt: 'Varajane, väga saagikas, lõhenemis- ja ruugehallituskindel kasvuhoonesort.',
    traitsEn: 'Early, high-yielding Estonian F1 greenhouse hybrid with crack and leaf-mold resistance.',
    prickingNoteEt: 'Pikeeri 18 p pärast külvi 9 cm potti kuni idulehtedeni.',
    prickingNoteEn: 'Prick out 18 days after sowing into 9 cm pots up to the cotyledons.'
  },
  {
    id: 'tomat-valve',
    plantId: 'tomat',
    name: 'Valve',
    origin: 'metk_jogeva',
    breederEt: 'METK / Jõgeva',
    breederEn: 'METK / Jõgeva (Estonia)',
    habit: 'semi-determinate',
    greenhouseRecommended: true,
    openGroundSuitable: true,
    balconySuitable: false,
    weeksBeforeFrostSowIndoors: 8,
    prickOutDaysAfterSow: 18,
    greenhousePlantOutOffsetDays: -7,
    openGroundPlantOutOffsetDays: 10,
    daysToMaturity: 66,
    fruitWeightGrams: '90–105 g',
    traitsEt: 'Varajane poolkõrge Eesti sort kiletunnelisse ja kütteta kasvuhoonesse; säravpunased maitsvad viljad.',
    traitsEn: 'Early semi-determinate Estonian cultivar for tunnels and unheated greenhouses; glossy red fruits.',
    prickingNoteEt: 'Pikeeri 18 p pärast külvi; hoia öösel 16–18 °C, et taim ei veniks.',
    prickingNoteEn: 'Prick out 18 days after sowing; keep nights at 16–18 °C for stocky stems.'
  },
  {
    id: 'tomat-koit',
    plantId: 'tomat',
    name: 'Koit',
    origin: 'metk_jogeva',
    breederEt: 'METK / Jõgeva',
    breederEn: 'METK / Jõgeva (Estonia)',
    habit: 'determinate',
    greenhouseRecommended: true,
    openGroundSuitable: true,
    balconySuitable: true,
    weeksBeforeFrostSowIndoors: 7,
    prickOutDaysAfterSow: 17,
    greenhousePlantOutOffsetDays: -7,
    openGroundPlantOutOffsetDays: 7,
    daysToMaturity: 64,
    fruitWeightGrams: '80–95 g',
    traitsEt: 'Varajane madalakasvuline Jõgeva sort avamaale ja kilekasvuhoonesse; hea lehemädanikutaluvus.',
    traitsEn: 'Early determinate Jõgeva variety for open ground and tunnels with good blight tolerance.',
    prickingNoteEt: 'Pikeeri 17 p pärast külvi 8–9 cm potti; harjuta maikuus jaheda õhuga.',
    prickingNoteEn: 'Prick out 17 days after sowing into 8–9 cm pots; harden off in May.'
  },
  {
    id: 'tomat-evelle',
    plantId: 'tomat',
    name: 'Evelle',
    origin: 'metk_jogeva',
    breederEt: 'METK / Jõgeva',
    breederEn: 'METK / Jõgeva (Estonia)',
    habit: 'indeterminate',
    greenhouseRecommended: true,
    openGroundSuitable: false,
    balconySuitable: false,
    weeksBeforeFrostSowIndoors: 8,
    prickOutDaysAfterSow: 18,
    greenhousePlantOutOffsetDays: -7,
    openGroundPlantOutOffsetDays: 12,
    daysToMaturity: 74,
    fruitWeightGrams: '95–115 g',
    traitsEt: 'Keskvarajane kõrgekasvuline Jõgeva sort; mahlane ja magus klassikaline tomatimaitse.',
    traitsEn: 'Mid-early indeterminate Jõgeva greenhouse cultivar prized for sweet, balanced flavor.',
    prickingNoteEt: 'Pikeeri 18 p pärast külvi 10 cm potti; seo kasvukohal tugitraadile.',
    prickingNoteEn: 'Prick out 18 days after sowing into 10 cm pots; train single-stem on twine.'
  },
  {
    id: 'tomat-visa-f1',
    plantId: 'tomat',
    name: 'Visa F1',
    origin: 'metk_jogeva',
    breederEt: 'METK / Jõgeva',
    breederEn: 'METK / Jõgeva (Estonia)',
    habit: 'indeterminate',
    greenhouseRecommended: true,
    openGroundSuitable: false,
    balconySuitable: false,
    weeksBeforeFrostSowIndoors: 8,
    prickOutDaysAfterSow: 18,
    greenhousePlantOutOffsetDays: -7,
    openGroundPlantOutOffsetDays: 12,
    daysToMaturity: 72,
    fruitWeightGrams: '90–105 g',
    traitsEt: 'Tugevakasvuline ja vastupidav Eesti F1 hübriid; viljub ühtlaselt ka jahedal suvel.',
    traitsEn: 'Vigorous, disease-resilient Estonian F1 hybrid setting uniform trusses even in cool summers.',
    prickingNoteEt: 'Pikeeri 18 p pärast külvi; istuta kasvuhoonesse 50 cm vahedega.',
    prickingNoteEn: 'Prick out 18 days after sowing; space 50 cm apart in the greenhouse.'
  },
  {
    id: 'tomat-varto',
    plantId: 'tomat',
    name: 'Varto',
    origin: 'metk_jogeva',
    breederEt: 'METK / Jõgeva',
    breederEn: 'METK / Jõgeva (Estonia)',
    habit: 'determinate',
    greenhouseRecommended: true,
    openGroundSuitable: true,
    balconySuitable: true,
    weeksBeforeFrostSowIndoors: 7,
    prickOutDaysAfterSow: 16,
    greenhousePlantOutOffsetDays: -8,
    openGroundPlantOutOffsetDays: 7,
    daysToMaturity: 60,
    fruitWeightGrams: '65–80 g',
    traitsEt: 'Väga varajane madal Eesti sort jahedasse kiletunnelisse ja avamaale; viljub kiiresti.',
    traitsEn: 'Very early bush Estonian cultivar for cool tunnels and open-ground beds.',
    prickingNoteEt: 'Pikeeri 16 p pärast külvi; ei vaja tugevat külgvõsude eemaldamist.',
    prickingNoteEn: 'Prick out 16 days after sowing; minimal side-shoot pruning needed.'
  },
  {
    id: 'tomat-maike',
    plantId: 'tomat',
    name: 'Maike',
    origin: 'metk_jogeva',
    breederEt: 'METK / Jõgeva',
    breederEn: 'METK / Jõgeva (Estonia)',
    habit: 'determinate',
    greenhouseRecommended: true,
    openGroundSuitable: true,
    balconySuitable: true,
    weeksBeforeFrostSowIndoors: 7,
    prickOutDaysAfterSow: 17,
    greenhousePlantOutOffsetDays: -7,
    openGroundPlantOutOffsetDays: 7,
    daysToMaturity: 65,
    fruitWeightGrams: '70–85 g',
    traitsEt: 'Kindel varajane Eesti madalsort nii kilekasvuhoonesse kui päikeselisse avamaapeenrasse.',
    traitsEn: 'Reliable early determinate Estonian tomato for both cold tunnels and sunny outdoor beds.',
    prickingNoteEt: 'Pikeeri 17 p pärast külvi 9 cm potti; kasta juurdumisel toasooja veega.',
    prickingNoteEn: 'Prick out 17 days after sowing into 9 cm pots with room-temperature water.'
  },
  {
    id: 'tomat-terma',
    plantId: 'tomat',
    name: 'Terma',
    origin: 'metk_jogeva',
    breederEt: 'METK / Jõgeva',
    breederEn: 'METK / Jõgeva (Estonia)',
    habit: 'determinate',
    greenhouseRecommended: true,
    openGroundSuitable: true,
    balconySuitable: true,
    weeksBeforeFrostSowIndoors: 7,
    prickOutDaysAfterSow: 16,
    greenhousePlantOutOffsetDays: -10,
    openGroundPlantOutOffsetDays: 5,
    daysToMaturity: 58,
    fruitWeightGrams: '50–65 g',
    traitsEt: 'Üks varajasemaid ja külmakindlamaid Eesti avamaa- ja kiletunnelisorte.',
    traitsEn: 'One of the earliest, most cold-tolerant Estonian cultivars for open beds and cold frames.',
    prickingNoteEt: 'Pikeeri 16 p pärast külvi; talub lühiajalist kevadjahedust paremini kui kõrged sordid.',
    prickingNoteEn: 'Prick out 16 days after sowing; handles cool spring nights better than tall types.'
  },
  {
    id: 'tomat-mato',
    plantId: 'tomat',
    name: 'Mato',
    origin: 'metk_jogeva',
    breederEt: 'METK / Jõgeva',
    breederEn: 'METK / Jõgeva (Estonia)',
    habit: 'determinate',
    greenhouseRecommended: true,
    openGroundSuitable: true,
    balconySuitable: true,
    weeksBeforeFrostSowIndoors: 7,
    prickOutDaysAfterSow: 17,
    greenhousePlantOutOffsetDays: -7,
    openGroundPlantOutOffsetDays: 7,
    daysToMaturity: 66,
    fruitWeightGrams: '60–75 g',
    traitsEt: 'Kompaktne madal Jõgeva sort; sobib hästi madalasse kasvuhoonesse ja suurde terrassipotti.',
    traitsEn: 'Compact determinate Jõgeva cultivar ideal for low tunnels and large patio containers.',
    prickingNoteEt: 'Pikeeri 17 p pärast külvi; istuta 10–15 L potti või 40 cm vahega peenrasse.',
    prickingNoteEn: 'Prick out 17 days after sowing; plant into 10–15 L pots or 40 cm bed spacing.'
  },
  {
    id: 'tomat-vilja',
    plantId: 'tomat',
    name: 'Vilja',
    origin: 'metk_jogeva',
    breederEt: 'METK / Jõgeva',
    breederEn: 'METK / Jõgeva (Estonia)',
    habit: 'semi-determinate',
    greenhouseRecommended: true,
    openGroundSuitable: false,
    balconySuitable: false,
    weeksBeforeFrostSowIndoors: 8,
    prickOutDaysAfterSow: 18,
    greenhousePlantOutOffsetDays: -6,
    openGroundPlantOutOffsetDays: 12,
    daysToMaturity: 76,
    fruitWeightGrams: '130–160 g',
    traitsEt: 'Suureviljaline mahlane Jõgeva kasvuhoonesort rikkaliku vanaaegse maitsega.',
    traitsEn: 'Large-fruited juicy Jõgeva greenhouse cultivar with classic heirloom flavor.',
    prickingNoteEt: 'Pikeeri 18 p pärast külvi 10 cm potti; vajab tugevat sidumist ja kaaliumirikast mulda.',
    prickingNoteEn: 'Prick out 18 days after sowing into 10 cm pots; provide sturdy staking and potassium.'
  },
  {
    id: 'tomat-erk',
    plantId: 'tomat',
    name: 'Erk',
    origin: 'metk_jogeva',
    breederEt: 'METK / Jõgeva',
    breederEn: 'METK / Jõgeva (Estonia)',
    habit: 'indeterminate',
    greenhouseRecommended: true,
    openGroundSuitable: false,
    balconySuitable: false,
    weeksBeforeFrostSowIndoors: 8,
    prickOutDaysAfterSow: 18,
    greenhousePlantOutOffsetDays: -6,
    openGroundPlantOutOffsetDays: 12,
    daysToMaturity: 75,
    fruitWeightGrams: '120–150 g',
    traitsEt: 'Keskvarajane kõrgekasvuline Jõgeva lemmik suurte, lihakate ja aromaatsete viljadega.',
    traitsEn: 'Mid-early tall Jõgeva favorite with large, meaty, aromatic red fruits.',
    prickingNoteEt: 'Pikeeri 18 p pärast külvi; eemalda regulaarselt külgvõsud (kasvata 1–2 haruga).',
    prickingNoteEn: 'Prick out 18 days after sowing; pinch side shoots regularly for 1–2 main stems.'
  },
  {
    id: 'tomat-piibe',
    plantId: 'tomat',
    name: 'Piibe',
    origin: 'metk_jogeva',
    breederEt: 'METK / Jõgeva',
    breederEn: 'METK / Jõgeva (Estonia)',
    habit: 'indeterminate',
    greenhouseRecommended: true,
    openGroundSuitable: false,
    balconySuitable: false,
    weeksBeforeFrostSowIndoors: 8,
    prickOutDaysAfterSow: 18,
    greenhousePlantOutOffsetDays: -7,
    openGroundPlantOutOffsetDays: 12,
    daysToMaturity: 73,
    fruitWeightGrams: '95–115 g',
    traitsEt: 'Kõrgekasvuline Eesti kasvuhoonesort; viljub kindlalt pikkades kobarates hilissügiseni.',
    traitsEn: 'Indeterminate Estonian greenhouse tomato setting long, even trusses into late autumn.',
    prickingNoteEt: 'Pikeeri 18 p pärast külvi 9–10 cm potti; jälgi kasvuhoone tuulutust õitsemisel.',
    prickingNoteEn: 'Prick out 18 days after sowing into 9–10 cm pots; ventilate well during bloom.'
  },

  // === 5 Classic Favorite Tomato Cultivars ===
  {
    id: 'tomat-harjasuda',
    plantId: 'tomat',
    name: 'Härjasüda (Oxheart)',
    origin: 'estonian_classic',
    breederEt: 'Pärandsort / Klassika',
    breederEn: 'Heirloom Classic',
    habit: 'indeterminate',
    greenhouseRecommended: true,
    openGroundSuitable: false,
    balconySuitable: false,
    weeksBeforeFrostSowIndoors: 9,
    prickOutDaysAfterSow: 19,
    greenhousePlantOutOffsetDays: -5,
    openGroundPlantOutOffsetDays: 14,
    daysToMaturity: 82,
    fruitWeightGrams: '250–400 g',
    traitsEt: 'Suur südamekujuline lihakas lihatomat väheste seemnetega; Eesti kasvuhoonete aegumatu lemmik.',
    traitsEn: 'Iconic heart-shaped meaty beefsteak heirloom with few seeds and rich sweetness.',
    prickingNoteEt: 'Pikeeri 19 p pärast külvi sügavasse 10–12 cm potti; toesta viljakobarad eraldi.',
    prickingNoteEn: 'Prick out 19 days after sowing into deep 10–12 cm pots; support heavy fruit trusses.'
  },
  {
    id: 'tomat-tolstoi-f1',
    plantId: 'tomat',
    name: 'Tolstoi F1',
    origin: 'estonian_classic',
    breederEt: 'Bejo / Eesti klassika',
    breederEn: 'Bejo / Estonian Staple',
    habit: 'indeterminate',
    greenhouseRecommended: true,
    openGroundSuitable: false,
    balconySuitable: false,
    weeksBeforeFrostSowIndoors: 8,
    prickOutDaysAfterSow: 18,
    greenhousePlantOutOffsetDays: -7,
    openGroundPlantOutOffsetDays: 12,
    daysToMaturity: 72,
    fruitWeightGrams: '90–110 g',
    traitsEt: 'Väga saagikas ja haiguskindel kasvuhoonetomat, mis säilib hästi ka järelvalmimisel.',
    traitsEn: 'Prolific, disease-resistant greenhouse staple with excellent post-harvest keeping quality.',
    prickingNoteEt: 'Pikeeri 18 p pärast külvi 9–10 cm potti; kannatab ka jahedamat hilissügist.',
    prickingNoteEn: 'Prick out 18 days after sowing into 9–10 cm pots; fruits reliably into cool autumn.'
  },
  {
    id: 'tomat-sungold-f1',
    plantId: 'tomat',
    name: 'Sungold F1',
    origin: 'nordic_proven',
    breederEt: 'Tokita / Põhjamaade lemmik',
    breederEn: 'Tokita / Nordic Favorite',
    habit: 'indeterminate',
    greenhouseRecommended: true,
    openGroundSuitable: true,
    balconySuitable: false,
    weeksBeforeFrostSowIndoors: 8,
    prickOutDaysAfterSow: 17,
    greenhousePlantOutOffsetDays: -7,
    openGroundPlantOutOffsetDays: 10,
    daysToMaturity: 62,
    fruitWeightGrams: '15–20 g',
    traitsEt: 'Ülimagus kuldoranž kirsstomat pikkade kobaratega; valmib varakult ja viljub öökülmadeni.',
    traitsEn: 'Ultra-sweet golden-orange cherry tomato in long trusses; early and productive until frost.',
    prickingNoteEt: 'Pikeeri 17 p pärast külvi; kasta ühtlaselt, et küpsed viljad ei lõheneks.',
    prickingNoteEn: 'Prick out 17 days after sowing; water evenly to prevent ripe cherry splitting.'
  },
  {
    id: 'tomat-venus',
    plantId: 'tomat',
    name: 'Venus',
    origin: 'nordic_proven',
    breederEt: 'Rõdu- ja potisort',
    breederEn: 'Dwarf Balcony Cultivar',
    habit: 'dwarf',
    greenhouseRecommended: true,
    openGroundSuitable: true,
    balconySuitable: true,
    weeksBeforeFrostSowIndoors: 7,
    prickOutDaysAfterSow: 16,
    greenhousePlantOutOffsetDays: -7,
    openGroundPlantOutOffsetDays: 7,
    daysToMaturity: 65,
    fruitWeightGrams: '20–25 g',
    traitsEt: 'Kääbuskasvuline (30–40 cm) oranž rõdu- ja aknalauatomat; ei vaja külgvõsude näpistamist.',
    traitsEn: 'Compact 30–40 cm dwarf orange pot tomato; needs no pinching or tall staking.',
    prickingNoteEt: 'Pikeeri 16 p pärast külvi ja istuta hiljem 5–8 L rõdupotti.',
    prickingNoteEn: 'Prick out 16 days after sowing and pot on into 5–8 L balcony containers.'
  },
  {
    id: 'tomat-black-cherry',
    plantId: 'tomat',
    name: 'Black Cherry',
    origin: 'nordic_proven',
    breederEt: 'Pärand-kirsstomat',
    breederEn: 'Heirloom Cherry',
    habit: 'indeterminate',
    greenhouseRecommended: true,
    openGroundSuitable: false,
    balconySuitable: false,
    weeksBeforeFrostSowIndoors: 8,
    prickOutDaysAfterSow: 18,
    greenhousePlantOutOffsetDays: -6,
    openGroundPlantOutOffsetDays: 12,
    daysToMaturity: 70,
    fruitWeightGrams: '20–25 g',
    traitsEt: 'Tume mahagonipunane vürtsikalt magus kirsstomat kasvuhoonesse.',
    traitsEn: 'Deep mahogany-purple cherry tomato with rich, complex sweetness for greenhouses.',
    prickingNoteEt: 'Pikeeri 18 p pärast külvi; hoia kasvuhoone valgusküllases osas.',
    prickingNoteEn: 'Prick out 18 days after sowing; place in the sunniest bay of the greenhouse.'
  },

  // === New Greenhouse Crops Varieties ===
  {
    id: 'baklazaan-epic-f1',
    plantId: 'baklazaan',
    name: 'Epic F1',
    origin: 'nordic_proven',
    breederEt: 'Varajane kasvuhoonesort',
    breederEn: 'Early Greenhouse Hybrid',
    habit: 'standard',
    greenhouseRecommended: true,
    openGroundSuitable: false,
    balconySuitable: true,
    weeksBeforeFrostSowIndoors: 11,
    prickOutDaysAfterSow: 21,
    greenhousePlantOutOffsetDays: 4,
    openGroundPlantOutOffsetDays: null,
    daysToMaturity: 65,
    fruitWeightGrams: '250–350 g',
    traitsEt: 'Varajane ja kindel tumelilla baklažaan Eesti kütteta kasvuhoonesse.',
    traitsEn: 'Early, dependable glossy purple eggplant proven in cool Nordic greenhouses.',
    prickingNoteEt: 'Pikeeri 21 p pärast külvi ettevaatlikult suure mullapalliga 10 cm potti.',
    prickingNoteEn: 'Prick out gently 21 days after sowing with intact root ball into 10 cm pots.'
  },
  {
    id: 'baklazaan-black-beauty',
    plantId: 'baklazaan',
    name: 'Black Beauty',
    origin: 'estonian_classic',
    breederEt: 'Klassikaline pärandsort',
    breederEn: 'Classic Heirloom',
    habit: 'standard',
    greenhouseRecommended: true,
    openGroundSuitable: false,
    balconySuitable: true,
    weeksBeforeFrostSowIndoors: 11,
    prickOutDaysAfterSow: 21,
    greenhousePlantOutOffsetDays: 5,
    openGroundPlantOutOffsetDays: null,
    daysToMaturity: 80,
    fruitWeightGrams: '350–450 g',
    traitsEt: 'Suurte läikivate tumelillade viljadega klassikaline kasvuhoonebaklažaan.',
    traitsEn: 'Classic large glossy dark-purple heirloom eggplant for warm greenhouses.',
    prickingNoteEt: 'Pikeeri 21 p pärast külvi; kasvuhoonesse istuta alles +15 °C mullatemperatuuril.',
    prickingNoteEn: 'Prick out 21 days after sowing; plant out only once greenhouse soil reaches +15 °C.'
  },
  {
    id: 'baklazaan-moneymaker-f1',
    plantId: 'baklazaan',
    name: 'Moneymaker F1',
    origin: 'nordic_proven',
    breederEt: 'Jaheda kliima F1',
    breederEn: 'Cool-Climate F1',
    habit: 'standard',
    greenhouseRecommended: true,
    openGroundSuitable: false,
    balconySuitable: true,
    weeksBeforeFrostSowIndoors: 10,
    prickOutDaysAfterSow: 20,
    greenhousePlantOutOffsetDays: 3,
    openGroundPlantOutOffsetDays: null,
    daysToMaturity: 60,
    fruitWeightGrams: '220–300 g',
    traitsEt: 'Ülivarajane viljakas baklažaan, mis viljub ka jahedamal Eesti suvel.',
    traitsEn: 'Extra-early productive eggplant that sets reliably in shorter Estonian summers.',
    prickingNoteEt: 'Pikeeri 20 p pärast külvi; hoia istikuid +20–22 °C valgusküllasel aknalaual.',
    prickingNoteEn: 'Prick out 20 days after sowing; grow seedlings at +20–22 °C in bright light.'
  },
  {
    id: 'jalapeno-early',
    plantId: 'jalapeno',
    name: 'Early Jalapeño',
    origin: 'nordic_proven',
    breederEt: 'Varajane tšillisort',
    breederEn: 'Early Chili Cultivar',
    habit: 'standard',
    greenhouseRecommended: true,
    openGroundSuitable: false,
    balconySuitable: true,
    weeksBeforeFrostSowIndoors: 11,
    prickOutDaysAfterSow: 21,
    greenhousePlantOutOffsetDays: 3,
    openGroundPlantOutOffsetDays: 14,
    daysToMaturity: 68,
    scovilleShu: '2 500–8 000 SHU',
    traitsEt: 'Varajasem ja jahedust taluvam jalapeño kasvuhoonesse ning päikeselisele rõdule.',
    traitsEn: 'Earlier, cool-tolerant jalapeño tailored for greenhouses and sunny patios.',
    prickingNoteEt: 'Pikeeri 21 p pärast külvi 9 cm potti; ära istuta sügavamale kui idulehed.',
    prickingNoteEn: 'Prick out 21 days after sowing into 9 cm pots without burying the stem too deeply.'
  },
  {
    id: 'jalapeno-m',
    plantId: 'jalapeno',
    name: 'Jalapeño M',
    origin: 'estonian_classic',
    breederEt: 'Klassikaline sissetegemissort',
    breederEn: 'Classic Pickling Jalapeño',
    habit: 'standard',
    greenhouseRecommended: true,
    openGroundSuitable: false,
    balconySuitable: true,
    weeksBeforeFrostSowIndoors: 11,
    prickOutDaysAfterSow: 21,
    greenhousePlantOutOffsetDays: 4,
    openGroundPlantOutOffsetDays: 14,
    daysToMaturity: 75,
    scovilleShu: '3 500–8 000 SHU',
    traitsEt: 'Paksuseinaline mahlane jalapeño marineerimiseks, grillimiseks ja salsadeks.',
    traitsEn: 'Thick-walled juicy jalapeño ideal for pickling, grilling, and salsas.',
    prickingNoteEt: 'Pikeeri 21 p pärast külvi; eemalda esimene krooniõis tugevama saagi nimel.',
    prickingNoteEn: 'Prick out 21 days after sowing; pinch the first crown bud for heavier fruiting.'
  },
  {
    id: 'habanero-orange',
    plantId: 'habanero',
    name: 'Habanero Orange',
    origin: 'estonian_classic',
    breederEt: 'Tuline kasvuhoonetšilli',
    breederEn: 'Hot Greenhouse Chili',
    habit: 'standard',
    greenhouseRecommended: true,
    openGroundSuitable: false,
    balconySuitable: true,
    weeksBeforeFrostSowIndoors: 13,
    prickOutDaysAfterSow: 24,
    greenhousePlantOutOffsetDays: 7,
    openGroundPlantOutOffsetDays: null,
    daysToMaturity: 95,
    scovilleShu: '150 000–350 000 SHU',
    traitsEt: 'Väga terav ja puuviljase aroomiga ereoranž tšilli; nõuab veebruarikülvi ja taimelampi.',
    traitsEn: 'Fruity, fiery bright-orange chili requiring February sowing under grow lights.',
    prickingNoteEt: 'Pikeeri 24 p pärast külvi sooja +24 °C mulda; istuta kasvuhoone soojemasse nurka.',
    prickingNoteEn: 'Prick out 24 days after sowing into warm +24 °C mix; place in the warmest bay.'
  },
  {
    id: 'habanero-numex-suave',
    plantId: 'habanero',
    name: 'NuMex Suave Orange',
    origin: 'nordic_proven',
    breederEt: 'Mahe aromaatne habanero',
    breederEn: 'Mild Aromatic Habanero',
    habit: 'standard',
    greenhouseRecommended: true,
    openGroundSuitable: false,
    balconySuitable: true,
    weeksBeforeFrostSowIndoors: 13,
    prickOutDaysAfterSow: 24,
    greenhousePlantOutOffsetDays: 7,
    openGroundPlantOutOffsetDays: null,
    daysToMaturity: 90,
    scovilleShu: '500–1 000 SHU',
    traitsEt: 'Täielik habanero tsitruseline aroom ilma põletava teravuseta; viljub rikkalikult kasvuhoones.',
    traitsEn: 'Full citrus-floral habanero aroma with gentle warmth; prolific in greenhouses.',
    prickingNoteEt: 'Pikeeri 24 p pärast külvi 9 cm potti; kasta ühtlaselt leige veega.',
    prickingNoteEn: 'Prick out 24 days after sowing into 9 cm pots; water evenly with tepid water.'
  },
  {
    id: 'tomatillo-toma-verde',
    plantId: 'tomatillo',
    name: 'Toma Verde',
    origin: 'nordic_proven',
    breederEt: 'Varajane mehhiko füüsal',
    breederEn: 'Early Green Tomatillo',
    habit: 'standard',
    greenhouseRecommended: true,
    openGroundSuitable: true,
    balconySuitable: false,
    weeksBeforeFrostSowIndoors: 8,
    prickOutDaysAfterSow: 18,
    greenhousePlantOutOffsetDays: -4,
    openGroundPlantOutOffsetDays: 10,
    daysToMaturity: 65,
    fruitWeightGrams: '45–60 g',
    traitsEt: 'Varajane roheline salsa verde tomatillo; istuta tolmlemiseks vähemalt 2 taime kõrvuti.',
    traitsEn: 'Early green salsa verde tomatillo; plant at least 2 plants together for cross-pollination.',
    prickingNoteEt: 'Pikeeri 18 p pärast külvi 9 cm potti; kasvuhoones hoia uksed avatuna tolmeldajatele.',
    prickingNoteEn: 'Prick out 18 days after sowing into 9 cm pots; open greenhouse vents for pollinators.'
  },
  {
    id: 'pakchoi-joi-choi-f1',
    plantId: 'pakchoi',
    name: 'Joi Choi F1',
    origin: 'nordic_proven',
    breederEt: 'Enakõidumiskindel F1',
    breederEn: 'Bolt-Resistant F1',
    habit: 'standard',
    greenhouseRecommended: true,
    openGroundSuitable: true,
    balconySuitable: true,
    weeksBeforeFrostSowIndoors: 6,
    prickOutDaysAfterSow: 14,
    greenhousePlantOutOffsetDays: -24,
    openGroundPlantOutOffsetDays: -14,
    daysToMaturity: 45,
    traitsEt: 'Krõmpsuvate valgete vartega pak-choi kevadiseks ja sügiseseks kasvuhoone-eelkultuuriks enne tomateid.',
    traitsEn: 'Crisp white-stemmed pak choi ideal as an early spring or autumn greenhouse catch crop.',
    prickingNoteEt: 'Pikeeri 14 p pärast külvi väikestesse kassettidesse, et juurestik ei saaks stressi.',
    prickingNoteEn: 'Prick out 14 days after sowing into modules to prevent bolting from root check.'
  },
  {
    id: 'mizuna-kyona',
    plantId: 'mizuna',
    name: 'Kyona (Roheline Mizuna)',
    origin: 'nordic_proven',
    breederEt: 'Külmataluv kasvuhoonesalat',
    breederEn: 'Cold-Hardy Greenhouse Green',
    habit: 'standard',
    greenhouseRecommended: true,
    openGroundSuitable: true,
    balconySuitable: true,
    weeksBeforeFrostSowIndoors: 6,
    prickOutDaysAfterSow: 14,
    greenhousePlantOutOffsetDays: -28,
    openGroundPlantOutOffsetDays: -18,
    daysToMaturity: 35,
    traitsEt: 'Kiirekasvuline sulgjate lehtedega jaapani lehtsinep; talub kasvuhoones kuni –4 °C jahedust.',
    traitsEn: 'Fast feathery Japanese mustard green tolerating down to –4 °C in cold greenhouses.',
    prickingNoteEt: 'Pikeeri 14 p pärast külvi või külva aprillis otse kasvuhoone peenrasse.',
    prickingNoteEn: 'Prick out 14 days after sowing or direct-sow straight into greenhouse soil in April.'
  },
  {
    id: 'paprika-california-wonder',
    plantId: 'paprika',
    name: 'California Wonder',
    origin: 'estonian_classic',
    breederEt: 'Klassikaline kasvuhoonepaprika',
    breederEn: 'Classic Bell Pepper',
    habit: 'standard',
    greenhouseRecommended: true,
    openGroundSuitable: false,
    balconySuitable: true,
    weeksBeforeFrostSowIndoors: 11,
    prickOutDaysAfterSow: 21,
    greenhousePlantOutOffsetDays: 3,
    openGroundPlantOutOffsetDays: 14,
    daysToMaturity: 75,
    fruitWeightGrams: '140–180 g',
    traitsEt: 'Paksuseinaline magus punane kasvuhoonepaprika; vajab pikka ja sooja ettekasvatust.',
    traitsEn: 'Thick-walled sweet red greenhouse bell pepper requiring an early warm indoor start.',
    prickingNoteEt: 'Pikeeri 21 p pärast külvi õrnalt 9–10 cm potti; väldi külma kastmisvett.',
    prickingNoteEn: 'Prick out gently 21 days after sowing into 9–10 cm pots; avoid cold watering.'
  },
  {
    id: 'kurk-dirigent-f1',
    plantId: 'kurk',
    name: 'Dirigent F1',
    origin: 'nordic_proven',
    breederEt: 'Isetolmlev kasvuhoonekurk',
    breederEn: 'Parthenocarpic Greenhouse Cucumber',
    habit: 'indeterminate',
    greenhouseRecommended: true,
    openGroundSuitable: true,
    balconySuitable: false,
    weeksBeforeFrostSowIndoors: 4,
    prickOutDaysAfterSow: 12,
    greenhousePlantOutOffsetDays: -2,
    openGroundPlantOutOffsetDays: 12,
    daysToMaturity: 48,
    traitsEt: 'Väga varajane isetolmlev ja mõruvaba kornišonitüüpi kurk kasvuhoonesse ja kiletunnelisse.',
    traitsEn: 'Very early parthenocarpic bitter-free cucumber suited to Estonian greenhouses and tunnels.',
    prickingNoteEt: 'Külva pigem otse 9 cm potti või tõsta 12 p järel suuremasse potti juuri häirimata.',
    prickingNoteEn: 'Best sown directly in 9 cm pots or potted on at 12 days without disturbing roots.'
  }
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function parseIsoParts(iso: string): { year: number; month: number; day: number } {
  const [y, m, d] = iso.split('-').map(Number);
  return {
    year: Number.isFinite(y) ? y : new Date().getFullYear(),
    month: Number.isFinite(m) ? m : 5,
    day: Number.isFinite(d) ? d : 15
  };
}

export function addDaysToIsoDate(isoDate: string, deltaDays: number): string {
  const { year, month, day } = parseIsoParts(isoDate);
  const dt = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

export function resolveFrostAnchorIso(springFrostDate: string, todayIso?: string): { frostIso: string; seasonYear: number } {
  const refIso = todayIso || new Date().toISOString().split('T')[0];
  const { year: refYear } = parseIsoParts(refIso);
  const cleaned = (springFrostDate || '05-15').trim();
  const match = cleaned.match(/(\d{2})-(\d{2})$/);
  const mmdd = match ? `${match[1]}-${match[2]}` : '05-15';
  return {
    frostIso: `${refYear}-${mmdd}`,
    seasonYear: refYear
  };
}

export function getEstonianVarietiesForPlant(plantId: string): EstonianVarietyRecord[] {
  const normalized = (plantId || '').trim().toLowerCase();
  return ESTONIAN_VARIETY_REGISTRY.filter((item) => item.plantId === normalized);
}

export function getAllVarietiesMatchingQuery(query: string): Set<string> {
  const q = (query || '').trim().toLowerCase();
  const matchedPlantIds = new Set<string>();
  if (!q) return matchedPlantIds;

  for (const v of ESTONIAN_VARIETY_REGISTRY) {
    const haystack = `${v.name} ${v.breederEt} ${v.breederEn} ${v.traitsEt} ${v.traitsEn}`.toLowerCase();
    if (haystack.includes(q)) {
      matchedPlantIds.add(v.plantId);
    }
  }
  return matchedPlantIds;
}

export function computeVarietySchedule(params: {
  variety: EstonianVarietyRecord;
  springFrostDate: string;
  todayIso?: string;
  targetEnvironment?: GrowingEnvironment;
}): ComputedVarietySchedule {
  const { variety, springFrostDate, todayIso } = params;
  const environment: GrowingEnvironment =
    params.targetEnvironment === 'openGround' && variety.openGroundPlantOutOffsetDays !== null
      ? 'openGround'
      : 'greenhouse';

  const { frostIso, seasonYear } = resolveFrostAnchorIso(springFrostDate, todayIso);
  const openShiftDays = environment === 'openGround' ? 10 : 0;

  const sowDateIso = addDaysToIsoDate(frostIso, -variety.weeksBeforeFrostSowIndoors * 7 + openShiftDays);
  const prickOutDateIso = addDaysToIsoDate(sowDateIso, variety.prickOutDaysAfterSow);
  const plantOutOffset =
    environment === 'openGround' && variety.openGroundPlantOutOffsetDays !== null
      ? variety.openGroundPlantOutOffsetDays
      : variety.greenhousePlantOutOffsetDays;
  const plantOutDateIso = addDaysToIsoDate(frostIso, plantOutOffset);
  const harvestStartIso = addDaysToIsoDate(plantOutDateIso, variety.daysToMaturity);

  return {
    seasonYear,
    environment,
    sowDateIso,
    prickOutDateIso,
    plantOutDateIso,
    harvestStartIso
  };
}

export interface VarietyTaskDraft {
  title: string;
  dueDate: string;
  category: Task['category'];
  plantId: string;
}

export function buildVarietyMilestoneTaskDrafts(params: {
  variety: EstonianVarietyRecord;
  plantName: string;
  springFrostDate: string;
  todayIso?: string;
  targetEnvironment?: GrowingEnvironment;
  language?: 'et' | 'en';
  existingTasks?: Task[];
}): VarietyTaskDraft[] {
  const {
    variety,
    plantName,
    springFrostDate,
    todayIso,
    targetEnvironment = 'greenhouse',
    language = 'et',
    existingTasks = []
  } = params;

  const isEn = language === 'en';
  const schedule = computeVarietySchedule({
    variety,
    springFrostDate,
    todayIso,
    targetEnvironment
  });

  const envLabelEt = schedule.environment === 'greenhouse' ? 'kasvuhoonesse' : 'avamaale';
  const envLabelEn = schedule.environment === 'greenhouse' ? 'greenhouse' : 'open ground';

  const existingTitles = new Set(existingTasks.map((t) => t.title.trim().toLowerCase()));

  const candidates: VarietyTaskDraft[] = [
    {
      title: isEn
        ? `Indoor sow: ${variety.name} (${plantName})`
        : `Ettekülv: ${variety.name} (${plantName})`,
      dueDate: schedule.sowDateIso,
      category: 'sow',
      plantId: variety.plantId
    },
    {
      title: isEn
        ? `Prick out: ${variety.name} (${plantName})`
        : `Pikeerimine: ${variety.name} (${plantName})`,
      dueDate: schedule.prickOutDateIso,
      category: 'plant',
      plantId: variety.plantId
    },
    {
      title: isEn
        ? `Plant out (${envLabelEn}): ${variety.name} (${plantName})`
        : `Mahapanek (${envLabelEt}): ${variety.name} (${plantName})`,
      dueDate: schedule.plantOutDateIso,
      category: 'plant',
      plantId: variety.plantId
    }
  ];

  return candidates.filter((draft) => !existingTitles.has(draft.title.trim().toLowerCase()));
}
