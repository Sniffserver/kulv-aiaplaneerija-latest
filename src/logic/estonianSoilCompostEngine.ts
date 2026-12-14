import type { AppSettings, GardenBed, GardenEntity, Plant } from '../types';
import type {
  CompostBatch,
  CompostMethod,
  CompostMoistureStatus,
  CompostStage,
  EstonianSoilTexture,
  OrganicFeedLog,
  SoilCheckRecord
} from '../types/soilCare';

export type SoilPhStatus = 'optimal' | 'too_acidic' | 'too_alkaline' | 'needs_test';

export type OrganicFertilizerGoal = 'nitrogen' | 'fruiting' | 'soil_mineral';

export interface SoilTaskBatchItem {
  title: string;
  dueDate: string;
  category: 'feed' | 'general';
  bedId?: string | null;
  bedName?: string | null;
  milestoneKey: string;
  source: 'milestone';
}

export interface EstonianSoilTextureInfo {
  id: EstonianSoilTexture;
  labelEt: string;
  labelEn: string;
  hintEt: string;
  hintEn: string;
  limeFactor: number; // Relative dolomite lime buffering factor (clay needs more lime than sand)
}

export const ESTONIAN_SOIL_TEXTURES: Record<EstonianSoilTexture, EstonianSoilTextureInfo> = {
  sandy: {
    id: 'sandy',
    labelEt: 'Liivmuld',
    labelEn: 'Sandy soil',
    hintEt: 'Soojeneb kevadel kiiresti, kuid toitained uhutakse kergesti välja — lisa ohtralt komposti.',
    hintEn: 'Warms early in spring but leaches nutrients fast — replenish with mature compost.',
    limeFactor: 0.75
  },
  sandy_loam: {
    id: 'sandy_loam',
    labelEt: 'Liivsavimuld',
    labelEn: 'Sandy loam',
    hintEt: 'Väga hea õhuline köögiviljamuld Eesti oludes; hoiab hästi nii soojust kui niiskust.',
    hintEn: 'Ideal airy Estonian vegetable loam; balances spring warmth and moisture retention.',
    limeFactor: 0.9
  },
  loam: {
    id: 'loam',
    labelEt: 'Saviliiv / viljakas aiamuld',
    labelEn: 'Balanced garden loam',
    hintEt: 'Tasakaalustatud huumusrikas muld, mis sobib enamikule köögiviljadele ja marjadele.',
    hintEn: 'Balanced humus-rich loam well suited to most kitchen crops and berries.',
    limeFactor: 1.0
  },
  clay: {
    id: 'clay',
    labelEt: 'Savimuld',
    labelEn: 'Heavy clay soil',
    hintEt: 'Toitainerikas, kuid kevadel külm ja tihenev — kobesta lehekomposti ja liivaga, väldi märjana kaevamist.',
    hintEn: 'Nutrient-rich yet cold in spring — loosen with leaf mold and avoid working while wet.',
    limeFactor: 1.35
  },
  peat: {
    id: 'peat',
    labelEt: 'Turbamuld (happeline)',
    labelEn: 'Peat / bog soil (acidic)',
    hintEt: 'Loomulikult happeline (pH 4,5–5,5); suurepärane mustikale, muudele kultuuridele vajab lupjamist.',
    hintEn: 'Naturally acidic (pH 4.5–5.5); ideal for blueberries, requires liming for most vegetables.',
    limeFactor: 1.15
  },
  compost: {
    id: 'compost',
    labelEt: 'Kõrgpeenra kompostimuld',
    labelEn: 'Raised-bed compost blend',
    hintEt: 'Kerge, viljakas ja kõrge mikroobieluga segu; vajab hooaja keskel ühtlast niiskust.',
    hintEn: 'Light, fertile, microbe-rich raised-bed mix; keep evenly moist during midsummer.',
    limeFactor: 0.95
  }
};

export interface RegionalSoilBaseline {
  region: NonNullable<AppSettings['nordicRegion']>;
  typicalPhMin: number;
  typicalPhMax: number;
  estimatedPh: number;
  noteEt: string;
  noteEn: string;
}

export const ESTONIAN_REGIONAL_SOIL_BASELINES: Record<
  NonNullable<AppSettings['nordicRegion']>,
  RegionalSoilBaseline
> = {
  north_coast: {
    region: 'north_coast',
    typicalPhMin: 6.7,
    typicalPhMax: 7.3,
    estimatedPh: 7.0,
    noteEt: 'Põhja-Eesti paepealsed mullad on sageli neutraalsed või kergelt aluselised (pH 6,7–7,3).',
    noteEn: 'Northern Estonian limestone soils tend toward neutral or slightly alkaline (pH 6.7–7.3).'
  },
  islands: {
    region: 'islands',
    typicalPhMin: 6.8,
    typicalPhMax: 7.4,
    estimatedPh: 7.1,
    noteEt: 'Saaremaa ja Hiiumaa lubjarikkad mullad on tihti aluselised (pH 6,8–7,4) — mustikad vajavad eraldi turbapeenart.',
    noteEn: 'Limestone-rich island soils often sit at pH 6.8–7.4 — acid-lovers need an isolated peat bed.'
  },
  central: {
    region: 'central',
    typicalPhMin: 6.3,
    typicalPhMax: 6.9,
    estimatedPh: 6.6,
    noteEt: 'Kesk-Eesti viljakad kamar-karbonaatmullad jäävad tavaliselt vahemikku pH 6,3–6,9.',
    noteEn: 'Central Estonian fertile loams typically range between pH 6.3 and 6.9.'
  },
  southeast: {
    region: 'southeast',
    typicalPhMin: 5.5,
    typicalPhMax: 6.2,
    estimatedPh: 5.9,
    noteEt: 'Lõuna- ja Kagu-Eesti leetmullad on looduslikult kergelt happelised (pH 5,5–6,2) — kapsastele tasub lisada dolomiidijahu.',
    noteEn: 'Southern & South-Eastern Estonian podzolic soils skew slightly acidic (pH 5.5–6.2) — brassicas benefit from dolomite lime.'
  }
};

export function getRegionalSoilBaseline(
  region?: AppSettings['nordicRegion']
): RegionalSoilBaseline {
  return ESTONIAN_REGIONAL_SOIL_BASELINES[region || 'central'];
}

export function parseTargetPhRange(targetPh?: string): { min: number; max: number } | null {
  if (!targetPh) return null;
  const matches = targetPh.replace(/,/g, '.').match(/\d+(?:\.\d+)?/g);
  if (!matches || matches.length === 0) return null;
  const first = Number(matches[0]);
  const second = matches.length > 1 ? Number(matches[1]) : first;
  if (!Number.isFinite(first) || !Number.isFinite(second)) return null;
  return { min: Math.min(first, second), max: Math.max(first, second) };
}

const ACID_LOVING_PLANT_IDS = new Set(['mustikas', 'maasikas', 'vaarikas', 'kartul', 'rabarber']);
const ROOT_FORKING_SENSITIVE_IDS = new Set([
  'porgand',
  'peet',
  'redis',
  'pastinaak',
  'naeris',
  'kaalikas',
  'sibul',
  'kuuslauk'
]);
const WOOD_ASH_AVOID_IDS = new Set(['mustikas', 'kartul', 'maasikas']);
const PERENNIAL_HARDENING_IDS = new Set([
  'ounapuu',
  'ploomipuu',
  'kirsipuu',
  'mustsorstar',
  'punanesorstar',
  'karusmari',
  'vaarikas',
  'mustikas',
  'maasikas',
  'kuslapuu',
  'viinapuu',
  'rabarber',
  'spargel'
]);

export interface BedSoilHealthReport {
  bedId: string;
  bedName: string;
  areaM2: number;
  plantedIds: string[];
  plantedNamesEt: string[];
  plantedNamesEn: string[];
  idealPhMin: number;
  idealPhMax: number;
  latestCheck: SoilCheckRecord | null;
  latestFeed: OrganicFeedLog | null;
  effectivePh: number;
  isEstimatedPh: boolean;
  status: SoilPhStatus;
  hasAcidLovers: boolean;
  hasPotatoes: boolean;
  amendmentTitleEt: string | null;
  amendmentTitleEn: string | null;
  amendmentDetailEt: string;
  amendmentDetailEn: string;
  estimatedDoseLabel: string | null;
}

export function evaluateBedSoilHealth(params: {
  bed: GardenBed;
  plants: Plant[];
  soilChecks: SoilCheckRecord[];
  feedLogs: OrganicFeedLog[];
  region?: AppSettings['nordicRegion'];
}): BedSoilHealthReport {
  const { bed, plants, soilChecks, feedLogs, region } = params;
  const areaM2 = Math.max(0.2, Number((bed.width * bed.length).toFixed(2)));
  const plantById = new Map(plants.map((p) => [p.id, p]));

  const uniquePlantIds = Array.from(new Set((bed.plantings || []).map((c) => c.plantId)));
  const plantedPlants = uniquePlantIds
    .map((id) => plantById.get(id))
    .filter((p): p is Plant => Boolean(p));

  const phRanges = plantedPlants
    .map((p) => parseTargetPhRange(p.targetPh))
    .filter((r): r is { min: number; max: number } => Boolean(r));

  let idealPhMin = 6.0;
  let idealPhMax = 7.0;
  if (phRanges.length > 0) {
    // Use averaged preference band so mixed beds get a realistic shared target
    const avgMin = phRanges.reduce((sum, r) => sum + r.min, 0) / phRanges.length;
    const avgMax = phRanges.reduce((sum, r) => sum + r.max, 0) / phRanges.length;
    idealPhMin = Number(avgMin.toFixed(1));
    idealPhMax = Number(avgMax.toFixed(1));
  }

  const bedChecks = soilChecks
    .filter((c) => c.bedId === bed.id)
    .sort((a, b) => b.date.localeCompare(a.date));
  const latestCheck = bedChecks[0] ?? null;

  const bedFeeds = feedLogs
    .filter((f) => f.bedId === bed.id)
    .sort((a, b) => b.date.localeCompare(a.date));
  const latestFeed = bedFeeds[0] ?? null;

  const baseline = getRegionalSoilBaseline(region);
  const effectivePh = latestCheck ? latestCheck.ph : baseline.estimatedPh;
  const isEstimatedPh = !latestCheck;

  const hasAcidLovers = uniquePlantIds.some((id) => ACID_LOVING_PLANT_IDS.has(id));
  const hasBlueberry = uniquePlantIds.includes('mustikas');
  const hasPotatoes = uniquePlantIds.includes('kartul');

  let status: SoilPhStatus = 'needs_test';
  if (latestCheck) {
    if (latestCheck.ph < idealPhMin - 0.15) {
      status = 'too_acidic';
    } else if (latestCheck.ph > idealPhMax + 0.15) {
      status = 'too_alkaline';
    } else {
      status = 'optimal';
    }
  }

  let amendmentTitleEt: string | null = null;
  let amendmentTitleEn: string | null = null;
  let amendmentDetailEt = '';
  let amendmentDetailEn = '';
  let estimatedDoseLabel: string | null = null;

  const textureInfo = latestCheck
    ? ESTONIAN_SOIL_TEXTURES[latestCheck.texture]
    : ESTONIAN_SOIL_TEXTURES.loam;

  if (status === 'too_acidic' && latestCheck) {
    const phGap = Math.max(0.2, idealPhMin - latestCheck.ph);
    const gramsPerM2 = Math.round(Math.min(400, Math.max(100, phGap * 220 * textureInfo.limeFactor)));
    const totalGrams = Math.round(gramsPerM2 * areaM2);
    estimatedDoseLabel =
      totalGrams >= 1000
        ? `${(totalGrams / 1000).toFixed(1)} kg (${gramsPerM2} g/m²)`
        : `${totalGrams} g (${gramsPerM2} g/m²)`;

    if (hasPotatoes || hasBlueberry) {
      amendmentTitleEt = 'Väldi tugevat lupjamist (kartul / mustikas peenras)';
      amendmentTitleEn = 'Avoid heavy liming (potatoes / blueberries present)';
      amendmentDetailEt =
        'Kartul ja mustikas eelistavad kergelt happelist mulda; liigne lubi või puutuhk suurendab kartuli kärntõve ohtu. Piirdu vaid vähese kompostiga.';
      amendmentDetailEn =
        'Potatoes and blueberries prefer acidic soil; excess lime or wood ash triggers potato scab and iron chlorosis. Top-dress lightly with compost only.';
      estimatedDoseLabel = null;
    } else {
      amendmentTitleEt = 'Dolomiidijahu lupjamine';
      amendmentTitleEn = 'Dolomite lime top-dressing';
      amendmentDetailEt = `Muld on pH ${latestCheck.ph.toFixed(1)} (soovitav ${idealPhMin.toFixed(1)}–${idealPhMax.toFixed(1)}). Sega sügisel või varakevadel mulda ${estimatedDoseLabel} dolomiidijahu; väldi värske sõnnikuga samaaegset andmist.`;
      amendmentDetailEn = `Soil reads pH ${latestCheck.ph.toFixed(1)} (target ${idealPhMin.toFixed(1)}–${idealPhMax.toFixed(1)}). Work ${estimatedDoseLabel} dolomite lime into the topsoil in autumn or early spring, separate from fresh manure.`;
    }
  } else if (status === 'too_alkaline' && latestCheck) {
    const peatLiters = Math.round(areaM2 * 35); // ~3.5 cm top layer
    estimatedDoseLabel = `${peatLiters} L (~3–4 cm)`;
    amendmentTitleEt = hasBlueberry
      ? 'Happeline kõrgsooturvas ja männiokkamultš'
      : 'Komposti ja happelise turba lisamine';
    amendmentTitleEn = hasBlueberry
      ? 'Acid bog peat & pine needle mulch'
      : 'Acidic peat & leaf mold incorporation';
    amendmentDetailEt = `Muld on pH ${latestCheck.ph.toFixed(1)} (soovitav ${idealPhMin.toFixed(1)}–${idealPhMax.toFixed(1)}). Lisa ~${estimatedDoseLabel} väetamata kõrgsooturvast, lehekomposti või männiokkaid ning väldi puutuha kasutamist.`;
    amendmentDetailEn = `Soil reads pH ${latestCheck.ph.toFixed(1)} (target ${idealPhMin.toFixed(1)}–${idealPhMax.toFixed(1)}). Top-dress with ~${estimatedDoseLabel} unlimed bog peat, pine needles, or leaf mold and skip wood ash.`;
  } else if (status === 'optimal' && latestCheck) {
    amendmentDetailEt = `pH ${latestCheck.ph.toFixed(1)} sobib hästi peenra taimedele (${idealPhMin.toFixed(1)}–${idealPhMax.toFixed(1)}). Hoia mulla elustikku 2–3 cm küpse kompostikihiga kevadel või sügisel.`;
    amendmentDetailEn = `pH ${latestCheck.ph.toFixed(1)} sits right in the crop target range (${idealPhMin.toFixed(1)}–${idealPhMax.toFixed(1)}). Maintain soil biology with 2–3 cm of finished compost each spring or autumn.`;
  } else {
    amendmentDetailEt = `${baseline.noteEt} Mõõda peenra tegelik pH testribaga, et saada täpne dolomiidijahu või turba kogus.`;
    amendmentDetailEn = `${baseline.noteEn} Log a quick pH strip reading for this bed to unlock exact dolomite lime or peat dosing.`;
  }

  return {
    bedId: bed.id,
    bedName: bed.name,
    areaM2,
    plantedIds: uniquePlantIds,
    plantedNamesEt: plantedPlants.map((p) => p.name),
    plantedNamesEn: plantedPlants.map((p) => p.nameEn || p.name),
    idealPhMin,
    idealPhMax,
    latestCheck,
    latestFeed,
    effectivePh,
    isEstimatedPh,
    status,
    hasAcidLovers,
    hasPotatoes,
    amendmentTitleEt,
    amendmentTitleEn,
    amendmentDetailEt,
    amendmentDetailEn,
    estimatedDoseLabel
  };
}

export function buildSoilAmendmentTaskPayload(
  report: BedSoilHealthReport,
  dueDate: string,
  year: number,
  language: 'et' | 'en'
): SoilTaskBatchItem {
  const isEn = language === 'en';
  const action =
    report.status === 'too_acidic'
      ? isEn
        ? `Lime bed "${report.bedName}" (${report.estimatedDoseLabel || 'dolomite lime'})`
        : `Lupja peenar „${report.bedName}“ (${report.estimatedDoseLabel || 'dolomiidijahu'})`
      : report.status === 'too_alkaline'
        ? isEn
          ? `Acidify bed "${report.bedName}" with peat/leaf mulch (${report.estimatedDoseLabel || '3 cm'})`
          : `Lisa peenrale „${report.bedName}“ happelist turvast/multši (${report.estimatedDoseLabel || '3 cm'})`
        : isEn
          ? `Test soil pH & texture in "${report.bedName}"`
          : `Mõõda peenra „${report.bedName}“ mulla pH ja struktuur`;

  return {
    title: action,
    dueDate,
    category: 'general',
    bedId: report.bedId,
    bedName: report.bedName,
    milestoneKey: `soil-check:${report.bedId}:${report.status}:${year}`,
    source: 'milestone'
  };
}

// ============================================================================
// COMPOST BATCHING & ESTONIAN C:N ENGINE
// ============================================================================

export interface EstonianCompostMaterial {
  id: string;
  role: 'green' | 'brown';
  cnRatio: number;
  labelEt: string;
  labelEn: string;
}

export const ESTONIAN_COMPOST_MATERIALS: EstonianCompostMaterial[] = [
  { id: 'grass_clippings', role: 'green', cnRatio: 18, labelEt: 'Niidetud muru', labelEn: 'Fresh grass clippings' },
  { id: 'kitchen_scraps', role: 'green', cnRatio: 15, labelEt: 'Köögiviljajäätmed', labelEn: 'Kitchen vegetable scraps' },
  { id: 'coffee_grounds', role: 'green', cnRatio: 20, labelEt: 'Kohvipaks', labelEn: 'Coffee grounds' },
  { id: 'nettles_weeds', role: 'green', cnRatio: 14, labelEt: 'Nõges ja seemneta umbrohi', labelEn: 'Nettles & seed-free weeds' },
  { id: 'rotted_manure', role: 'green', cnRatio: 16, labelEt: 'Kõdusõnnik (kiirendaja)', labelEn: 'Rotted manure (activator)' },
  { id: 'autumn_leaves', role: 'brown', cnRatio: 55, labelEt: 'Kuivad sügislehed', labelEn: 'Dry autumn leaves' },
  { id: 'cardboard_paper', role: 'brown', cnRatio: 90, labelEt: 'Rebitud pruun papp', labelEn: 'Shredded brown cardboard' },
  { id: 'woodchips_twigs', role: 'brown', cnRatio: 140, labelEt: 'Peen oksahake', labelEn: 'Fine wood chips & twigs' },
  { id: 'straw_hay', role: 'brown', cnRatio: 75, labelEt: 'Põhk ja kuiv hein', labelEn: 'Straw & dry hay' },
  { id: 'peat_sawdust', role: 'brown', cnRatio: 120, labelEt: 'Saepuru või turvas', labelEn: 'Untreated sawdust or peat' }
];

export interface CompostMethodMeta {
  id: CompostMethod;
  labelEt: string;
  labelEn: string;
  warmSeasonWeeks: number;
  turnIntervalDays: number;
  winterNoteEt: string;
  winterNoteEn: string;
}

export const COMPOST_METHOD_META: Record<CompostMethod, CompostMethodMeta> = {
  thermocomposter: {
    id: 'thermocomposter',
    labelEt: 'Kuumkomposter (soojustatud)',
    labelEn: 'Insulated thermocomposter',
    warmSeasonWeeks: 10,
    turnIntervalDays: 10,
    winterNoteEt: 'Soojustatud seinad hoiavad Eesti talvel lagunemise töös, kui lisad regulaarselt köögijäätmeid ja sidusainet.',
    winterNoteEn: 'Insulated walls keep active decomposition going through Estonian winter when fed weekly with browns.'
  },
  open_bin: {
    id: 'open_bin',
    labelEt: 'Lahtine 2–3 osaline kompostikast',
    labelEn: 'Open 2–3 bay compost bin',
    warmSeasonWeeks: 22,
    turnIntervalDays: 18,
    winterNoteEt: 'Külmub novembrist märtsini puhkeolekusse; kevadine läbikaevamine aprillis käivitab protsessi uuesti.',
    winterNoteEn: 'Pauses during Nov–Mar freezes; a thorough April turn restarts microbial heating quickly.'
  },
  leaf_mold: {
    id: 'leaf_mold',
    labelEt: 'Lehekompost (seente lagundus)',
    labelEn: 'Leaf mold (fungal)',
    warmSeasonWeeks: 48,
    turnIntervalDays: 45,
    winterNoteEt: 'Sobib ideaalselt õunapuude ja kaselehtede kogumiseks sügisel — annab parima külvimulla ja savimulla kobestaja.',
    winterNoteEn: 'Ideal for autumn birch and apple leaves — yields rich fungal humus for seed mixes and clay beds.'
  },
  bokashi: {
    id: 'bokashi',
    labelEt: 'Bokashi ämber (kääritamine)',
    labelEn: 'Bokashi bucket (fermentation)',
    warmSeasonWeeks: 4,
    turnIntervalDays: 14,
    winterNoteEt: 'Töötab toatemperatuuril aastaringselt; talvel säilita kääritatud mass kaanega ämbris kuni muld kevadel sulab.',
    winterNoteEn: 'Ferments indoors year-round; store sealed fermented buckets over winter until Estonian soil thaws.'
  }
};

export interface CompostEvaluation {
  estimatedCnRatio: number;
  balanceStatus: 'balanced' | 'nitrogen_heavy' | 'carbon_heavy';
  balanceAdviceEt: string;
  balanceAdviceEn: string;
  moistureAdviceEt: string;
  moistureAdviceEn: string;
  daysSinceTurn: number | null;
  turnDue: boolean;
  estimatedReadyLabelEt: string;
  estimatedReadyLabelEn: string;
}

function diffDaysIso(fromIso: string, toIso: string): number {
  const fromMs = Date.parse(`${fromIso}T00:00:00Z`);
  const toMs = Date.parse(`${toIso}T00:00:00Z`);
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs)) return 0;
  return Math.max(0, Math.round((toMs - fromMs) / 86400000));
}

export function evaluateCompostBatch(
  batch: CompostBatch,
  todayIso: string,
  currentMonth: number
): CompostEvaluation {
  const methodMeta = COMPOST_METHOD_META[batch.method];
  const greens = Math.max(0, batch.greenParts);
  const browns = Math.max(0, batch.brownParts);
  const totalParts = Math.max(1, greens + browns);

  // Use average material C:N when specific materials are selected
  const selectedMats = ESTONIAN_COMPOST_MATERIALS.filter((m) => batch.materials.includes(m.id));
  const selectedGreens = selectedMats.filter((m) => m.role === 'green');
  const selectedBrowns = selectedMats.filter((m) => m.role === 'brown');
  const avgGreenCn =
    selectedGreens.length > 0
      ? selectedGreens.reduce((s, m) => s + m.cnRatio, 0) / selectedGreens.length
      : 17;
  const avgBrownCn =
    selectedBrowns.length > 0
      ? selectedBrowns.reduce((s, m) => s + m.cnRatio, 0) / selectedBrowns.length
      : 72;

  // Physical C:N ratio = total Carbon / total Nitrogen.
  // Dense moist greens carry ~2.0 relative N units per volume part; fluffy dry browns carry ~0.6 N units per part.
  const totalNitrogenUnits = greens * 2.0 + browns * 0.6;
  const totalCarbonUnits = greens * 2.0 * avgGreenCn + browns * 0.6 * avgBrownCn;
  const estimatedCnRatio =
    totalNitrogenUnits > 0
      ? Math.round(totalCarbonUnits / totalNitrogenUnits)
      : Math.round((greens * avgGreenCn + browns * avgBrownCn) / totalParts);

  let balanceStatus: CompostEvaluation['balanceStatus'] = 'balanced';
  let balanceAdviceEt = `Hea süsiniku-lämmastiku suhe (~${estimatedCnRatio}:1) — ideaalne kiireks kuumenemiseks.`;
  let balanceAdviceEn = `Balanced Carbon:Nitrogen ratio (~${estimatedCnRatio}:1) — ideal for steady decomposition.`;

  if (estimatedCnRatio < 24) {
    balanceStatus = 'nitrogen_heavy';
    balanceAdviceEt = `Liiga lämmastikurikas (~${estimatedCnRatio}:1) — lisa 1–2 osa rebitud pruuni pappi, põhku või kuivi lehti, et vältida lõhna.`;
    balanceAdviceEn = `Nitrogen-heavy (~${estimatedCnRatio}:1) — mix in 1–2 parts shredded cardboard, straw, or dry leaves to prevent odor.`;
  } else if (estimatedCnRatio > 40 && batch.method !== 'leaf_mold') {
    balanceStatus = 'carbon_heavy';
    balanceAdviceEt = `Süsinikurikas (~${estimatedCnRatio}:1) — laguneb aeglaselt. Lisa niidetud muru, nõgesevirtsa või kohvipaksu protsessi elavdamiseks.`;
    balanceAdviceEn = `Carbon-heavy (~${estimatedCnRatio}:1) — decomposes slowly. Add fresh grass clippings, nettles, or coffee grounds to heat it up.`;
  }

  let moistureAdviceEt = 'Niiskus paras (nagu väljaväänatud käsn).';
  let moistureAdviceEn = 'Moisture ideal (like a wrung-out sponge).';
  if (batch.moistureStatus === 'dry') {
    moistureAdviceEt = 'Liiga kuiv — kasta vihmaveega või nõgeseveega ja keera hunnik läbi.';
    moistureAdviceEn = 'Too dry — sprinkle rainwater or diluted nettle tea while turning.';
  } else if (batch.moistureStatus === 'wet_odorous') {
    moistureAdviceEt = 'Liiga märg / hapnikuvaene — sega sisse jämedat oksahaket või kuiva pappi ja õhuta kohe.';
    moistureAdviceEn = 'Too wet / anaerobic — fold in coarse wood chips or dry cardboard and aerate immediately.';
  }

  const referenceTurnDate = batch.lastTurnedAt || batch.startedAt;
  const daysSinceTurn = referenceTurnDate ? diffDaysIso(referenceTurnDate, todayIso) : null;
  const isEstonianWinterPause =
    (currentMonth <= 3 || currentMonth >= 11) &&
    (batch.method === 'open_bin' || batch.method === 'leaf_mold');

  const turnDue =
    batch.stage !== 'ready' &&
    !isEstonianWinterPause &&
    daysSinceTurn !== null &&
    daysSinceTurn >= methodMeta.turnIntervalDays;

  let estimatedReadyLabelEt = 'Valmis sõelumiseks ja peenrale panekuks';
  let estimatedReadyLabelEn = 'Ready to sift & top-dress beds';
  if (batch.stage !== 'ready') {
    const elapsedWeeks = Math.floor(diffDaysIso(batch.startedAt, todayIso) / 7);
    const seasonalMultiplier = isEstonianWinterPause ? 1.35 : 1.0;
    const totalTargetWeeks = Math.round(methodMeta.warmSeasonWeeks * seasonalMultiplier);
    const remainingWeeks = Math.max(2, totalTargetWeeks - elapsedWeeks);
    estimatedReadyLabelEt = `Hinnanguliselt ~${remainingWeeks} nädala pärast`;
    estimatedReadyLabelEn = `Est. ready in ~${remainingWeeks} weeks`;
  }

  return {
    estimatedCnRatio,
    balanceStatus,
    balanceAdviceEt,
    balanceAdviceEn,
    moistureAdviceEt,
    moistureAdviceEn,
    daysSinceTurn,
    turnDue,
    estimatedReadyLabelEt,
    estimatedReadyLabelEn
  };
}

export interface YardCompostSource {
  id: string;
  label: string;
  kind: 'yard_bin' | 'bed_core';
}

export function detectYardCompostSources(
  beds: GardenBed[],
  yardEntities: GardenEntity[] = []
): YardCompostSource[] {
  const sources: YardCompostSource[] = [];

  for (const entity of yardEntities) {
    if (entity.deletedAt || entity.visible === false) continue;
    if (
      entity.subType === 'compost_bin' ||
      /kompost|compost/i.test(entity.name || '')
    ) {
      sources.push({
        id: entity.id,
        label: entity.name || 'Kompostikast',
        kind: 'yard_bin'
      });
    }
  }

  for (const bed of beds) {
    const hasInnerHole = Boolean(bed.geometry?.holes && bed.geometry.holes.length > 0);
    const hasCompostName = /keyhole|võtmeaugu|kompost/i.test(bed.name || '');
    if (hasInnerHole || hasCompostName) {
      sources.push({
        id: `bed-core-${bed.id}`,
        label: `${bed.name} (kompostikorv)`,
        kind: 'bed_core'
      });
    }
  }

  return sources;
}

export function buildCompostTaskPayload(
  batch: CompostBatch,
  dueDate: string,
  year: number,
  month: number,
  language: 'et' | 'en'
): SoilTaskBatchItem {
  const isEn = language === 'en';
  const isReady = batch.stage === 'ready';
  const title = isReady
    ? isEn
      ? `Sift & spread mature compost "${batch.name}"`
      : `Sõelu ja laota küps kompost „${batch.name}“`
    : isEn
      ? `Turn & aerate compost batch "${batch.name}"`
      : `Keera ja õhuta kompostipartii „${batch.name}“`
  ;

  return {
    title,
    dueDate,
    category: 'general',
    milestoneKey: isReady
      ? `compost-sift:${batch.id}:${year}`
      : `compost-turn:${batch.id}:${year}-${String(month).padStart(2, '0')}`,
    source: 'milestone'
  };
}

// ============================================================================
// ESTONIAN ORGANIC FERTILIZER CATALOG & AREA-SCALED DOSING
// ============================================================================

export interface EstonianOrganicFertilizer {
  id: string;
  goal: OrganicFertilizerGoal;
  nameEt: string;
  nameEn: string;
  npkHint: string;
  dosePerM2Value: number;
  doseUnit: 'g' | 'kg' | 'L';
  dilutionNoteEt?: string;
  dilutionNoteEn?: string;
  recipeEt: string;
  recipeEn: string;
  bestMonthsLabelEt: string;
  bestMonthsLabelEn: string;
  followUpDays: number;
  avoidAcidLovers?: boolean;
  avoidRootCrops?: boolean;
  stopAfterMidJulyForPerennials?: boolean;
}

export const ESTONIAN_ORGANIC_FERTILIZERS: EstonianOrganicFertilizer[] = [
  {
    id: 'nogesevirts',
    goal: 'nitrogen',
    nameEt: 'Nõgesevirts (kääritatud leotis)',
    nameEn: 'Stinging nettle liquid tea',
    npkHint: 'Kõrge N · mikroelemendid',
    dosePerM2Value: 1.5,
    doseUnit: 'L',
    dilutionNoteEt: 'Lahjenda 1:10 veega (1 L virtsa + 10 L vett)',
    dilutionNoteEn: 'Dilute 1:10 with water (1 L concentrate + 10 L water)',
    recipeEt:
      'Täida ämber pooleni värskete seemneta kõrvenõgestega, vala peale vihmavesi ja käärita 7–14 päeva varjus segades. Kasta niiskele mullale kevadel ja varasuvel.',
    recipeEn:
      'Half-fill a bucket with fresh seed-free stinging nettles, top with rainwater, and ferment 7–14 days in shade, stirring daily. Water onto moist soil in spring/early summer.',
    bestMonthsLabelEt: 'Mai – 15. juuli',
    bestMonthsLabelEn: 'May – Jul 15',
    followUpDays: 14,
    stopAfterMidJulyForPerennials: true
  },
  {
    id: 'varemerohuleotis',
    goal: 'fruiting',
    nameEt: 'Varemerohuleotis (kaaliumirikas)',
    nameEn: 'Comfrey liquid tea (potassium-rich)',
    npkHint: 'Kõrge K · B12 & Ca',
    dosePerM2Value: 1.5,
    doseUnit: 'L',
    dilutionNoteEt: 'Lahjenda 1:10 veega kastmiseks',
    dilutionNoteEn: 'Dilute 1:10 with water for soil drench',
    recipeEt:
      'Käärita varemerohu lehti 2–3 nädalat vees. Suurepärane tomatite, kurkide, paprikate, suvikõrvitsa ja maasikate õitsemise ja viljumise ajal.',
    recipeEn:
      'Steep comfrey leaves 2–3 weeks in rainwater. Ideal potassium booster for flowering and fruiting tomatoes, cucumbers, squash, peppers, and strawberries.',
    bestMonthsLabelEt: 'Juuni – August',
    bestMonthsLabelEn: 'Jun – Aug',
    followUpDays: 14
  },
  {
    id: 'kanasonnikugraanulid',
    goal: 'nitrogen',
    nameEt: 'Kanasõnnikugraanulid',
    nameEn: 'Pelleted chicken manure',
    npkHint: 'NPK ~4-3-2',
    dosePerM2Value: 120,
    doseUnit: 'g',
    recipeEt:
      'Sega 100–150 g/m² graanuleid kergelt niiske mulda enne istutust või külvi (rasketele sööjatele nagu kapsas, kõrvits ja kurk kuni 200 g/m²). Kasta peale.',
    recipeEn:
      'Scratch 100–150 g/m² into moist topsoil before planting or as a mid-spring side-dress (up to 200 g/m² for heavy feeders like brassicas and squash). Water in well.',
    bestMonthsLabelEt: 'Aprill – Juuni',
    bestMonthsLabelEn: 'Apr – Jun',
    followUpDays: 28,
    stopAfterMidJulyForPerennials: true
  },
  {
    id: 'kodusonnik',
    goal: 'soil_mineral',
    nameEt: 'Kõdusõnnik / hobusesõnnik',
    nameEn: 'Well-rotted horse or cattle manure',
    npkHint: 'Huumus · aeglane NPK',
    dosePerM2Value: 3.0,
    doseUnit: 'kg',
    recipeEt:
      'Kasuta vähemalt 1–2 aastat laagerdunud sõnnikut (2–4 kg/m²) sügisel või varakevadel kõrvitsa-, kapsa- ja kurgipeenardel. Värske sõnnik põletab juuri.',
    recipeEn:
      'Apply 1–2 year well-rotted manure (2–4 kg/m²) in autumn or early spring on heavy-feeder beds (squash, brassicas, cucumbers). Never apply fresh manure before root crops.',
    bestMonthsLabelEt: 'Aprill või Okt–Nov',
    bestMonthsLabelEn: 'Apr or Oct–Nov',
    followUpDays: 60,
    avoidRootCrops: true
  },
  {
    id: 'puutuhk',
    goal: 'fruiting',
    nameEt: 'Lehtpuutuhk (kask / lepp)',
    nameEn: 'Birch & alder wood ash',
    npkHint: 'K + Ca + P · aluseline',
    dosePerM2Value: 120,
    doseUnit: 'g',
    recipeEt:
      'Kasuta vaid puhast, värvimata kase- või lepapuu tuhka (~1 klaas = 100–150 g/m²). Tugevdab sügisest talvekindlust ja magusust; ära sega värske sõnnikuga.',
    recipeEn:
      'Use clean, untreated birch or alder wood ash (~1 cup = 100–150 g/m²). Boosts potassium and autumn winter-hardiness; keep separate from fresh manure or ammonium nitrogen.',
    bestMonthsLabelEt: 'Mai – September',
    bestMonthsLabelEn: 'May – Sep',
    followUpDays: 45,
    avoidAcidLovers: true
  },
  {
    id: 'mereadru',
    goal: 'soil_mineral',
    nameEt: 'Mereadru / adrumultš',
    nameEn: 'Estonian coastal seaweed mulch',
    npkHint: 'Mikroelemendid · K · alginaadid',
    dosePerM2Value: 0.6,
    doseUnit: 'kg',
    recipeEt:
      'Loputa liigne sool vihmaveega (või jäta talveks vihma kätte) ja laota 2–3 cm multšina peenrale. Parandab liivmuldade niiskust ja taimede stressitaluvust.',
    recipeEn:
      'Rinse excess salt with rainwater and spread as a 2–3 cm mulch layer. Builds soil structure on sandy coastal gardens and improves drought & frost resilience.',
    bestMonthsLabelEt: 'Aprill – Oktoober',
    bestMonthsLabelEn: 'Apr – Oct',
    followUpDays: 45
  },
  {
    id: 'biohuumus',
    goal: 'soil_mineral',
    nameEt: 'Biohuumus (vermikompost)',
    nameEn: 'Biohumus (worm castings)',
    npkHint: 'Õrn huumus · kasulikud mikroobid',
    dosePerM2Value: 0.5,
    doseUnit: 'L',
    recipeEt:
      'Sega 0,5 L/m² istutusaukudesse või külvivagudesse. Ei põleta kunagi noori taimi ja sobib igale kultuurile sh maitsetaimedele ja külvikastidele.',
    recipeEn:
      'Blend 0.5 L/m² into seed furrows or transplant holes. Non-burning and rich in beneficial soil microbes; safe for seedlings, herbs, and acid-lovers alike.',
    bestMonthsLabelEt: 'Märts – September',
    bestMonthsLabelEn: 'Mar – Sep',
    followUpDays: 30
  },
  {
    id: 'kondijahu',
    goal: 'fruiting',
    nameEt: 'Kondijahu (aeglane fosfor)',
    nameEn: 'Organic bone meal',
    npkHint: 'Kõrge P + Ca',
    dosePerM2Value: 70,
    doseUnit: 'g',
    recipeEt:
      'Sega 60–80 g/m² istutuseelselt mulda sibulate, küüslaugu, herneste, püsikute ja viljapuude juurdumise toetamiseks (töötab parimalt mullas pH < 7,0).',
    recipeEn:
      'Work 60–80 g/m² into soil before planting onions, garlic, peas, perennials, and fruit trees to support strong root development (most bioavailable below pH 7.0).',
    bestMonthsLabelEt: 'Aprill – Mai või Sept',
    bestMonthsLabelEn: 'Apr – May or Sep',
    followUpDays: 60
  }
];

export interface OrganicDoseCalculation {
  areaM2: number;
  formattedDose: string;
  warningsEt: string[];
  warningsEn: string[];
}

export function calculateOrganicDoseForBed(params: {
  fertilizer: EstonianOrganicFertilizer;
  bed: GardenBed | null;
  currentMonth: number;
  currentDay?: number;
}): OrganicDoseCalculation {
  const { fertilizer, bed, currentMonth, currentDay = 15 } = params;
  const areaM2 = bed ? Math.max(0.2, Number((bed.width * bed.length).toFixed(2))) : 1.0;
  const rawTotal = fertilizer.dosePerM2Value * areaM2;

  let formattedDose: string;
  if (fertilizer.doseUnit === 'g') {
    const roundedG = Math.round(rawTotal);
    formattedDose =
      roundedG >= 1000
        ? `${(roundedG / 1000).toFixed(2)} kg`
        : `${roundedG} g`;
  } else {
    formattedDose = `${Number(rawTotal.toFixed(1))} ${fertilizer.doseUnit}`;
  }

  const warningsEt: string[] = [];
  const warningsEn: string[] = [];

  const plantedIds = bed ? Array.from(new Set((bed.plantings || []).map((c) => c.plantId))) : [];

  if (fertilizer.avoidAcidLovers && plantedIds.some((id) => WOOD_ASH_AVOID_IDS.has(id))) {
    warningsEt.push(
      'Ettevaatust: sellel peenral kasvab mustikas, maasikas või kartul — puutuhk tõstab pH-d ja võib põhjustada kartuli kärntõbe või mustika kloroosi.'
    );
    warningsEn.push(
      'Caution: this bed has blueberries, strawberries, or potatoes — wood ash raises pH and can trigger potato scab or blueberry chlorosis.'
    );
  }

  if (fertilizer.avoidRootCrops && plantedIds.some((id) => ROOT_FORKING_SENSITIVE_IDS.has(id))) {
    warningsEt.push(
      'Ettevaatust: peenral on juurviljad (porgand, peet, sibul) — anna sõnnikut ainult täielikult kõdunenult ja eelneval sügisel, et vältida juurte hargnemist.'
    );
    warningsEn.push(
      'Caution: root crops (carrot, beet, onion) are in this bed — use only fully aged manure applied the prior autumn to avoid forked roots.'
    );
  }

  const isAfterMidJuly = currentMonth > 7 || (currentMonth === 7 && currentDay > 15);
  if (
    fertilizer.stopAfterMidJulyForPerennials &&
    isAfterMidJuly &&
    (plantedIds.some((id) => PERENNIAL_HARDENING_IDS.has(id)) || currentMonth >= 8)
  ) {
    warningsEt.push(
      'Hooajaline hoiatus: pärast 15. juulit väldi kõrge lämmastikuga väetist püsikutel ja marjadel, et võrsed jõuaksid enne Eesti talve puituda.'
    );
    warningsEn.push(
      'Seasonal caution: avoid high-nitrogen feeds after mid-July on perennials and berries so new shoots harden off before Estonian winter.'
    );
  }

  return {
    areaM2,
    formattedDose,
    warningsEt,
    warningsEn
  };
}

export function addDaysToIso(isoDate: string, days: number): string {
  const ms = Date.parse(`${isoDate}T00:00:00Z`);
  if (!Number.isFinite(ms)) return isoDate;
  const next = new Date(ms + days * 86400000);
  return next.toISOString().slice(0, 10);
}

export function buildOrganicFollowUpTaskPayload(params: {
  fertilizer: EstonianOrganicFertilizer;
  bed: GardenBed;
  todayIso: string;
  language: 'et' | 'en';
}): SoilTaskBatchItem {
  const { fertilizer, bed, todayIso, language } = params;
  const isEn = language === 'en';
  const nextDate = addDaysToIso(todayIso, fertilizer.followUpDays);
  const name = isEn ? fertilizer.nameEn : fertilizer.nameEt;

  return {
    title: isEn
      ? `Follow-up organic feed: ${name} on "${bed.name}"`
      : `Järgmine maheväetamine: ${name} peenrale „${bed.name}“`,
    dueDate: nextDate,
    category: 'feed',
    bedId: bed.id,
    bedName: bed.name,
    milestoneKey: `organic-feed:${bed.id}:${fertilizer.id}:${nextDate.slice(0, 7)}`,
    source: 'milestone'
  };
}
