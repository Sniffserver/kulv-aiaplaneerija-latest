import {
  AccessSide,
  BedDimensions,
  BedFeatures,
  BedGeometry,
  BedMaterial,
  BedStructure,
  GardenBed,
  GrowingMethod,
  SoilLayerSpec
} from '../types';
import {
  BedShapePresetId,
  computeGeometryMetrics,
  GeometryMetrics,
  resolveBedGeometry
} from './bedGeometryEngine';

export interface ResolvedBedSpec {
  id: string;
  name: string;
  geometry: BedGeometry;
  metrics: GeometryMetrics;
  structure: BedStructure;
  growingMethod: GrowingMethod;
  dimensions: BedDimensions;
  soilLayers: SoilLayerSpec[];
  features: BedFeatures;
  rotation: number;
  coverType: GardenBed['coverType'];
}

export interface LayerVolumeBreakdown {
  layer: SoilLayerSpec;
  volumeM3: number;
  volumeLiters: number;
  bags50L: number;
  wheelbarrows80L: number;
}

export interface BedVolumeReport {
  totalVolumeM3: number;
  totalVolumeLiters: number;
  totalBags50L: number;
  totalWheelbarrows80L: number;
  wallSurfaceAreaM2: number;
  layerBreakdown: LayerVolumeBreakdown[];
  drainageRating: 'poor' | 'moderate' | 'good' | 'excellent';
  reachComfort: {
    comfortable: boolean;
    maxReachM: number;
    recommendedMaxM: number;
  };
}

export interface SpecializedBedInsights {
  thermalBoostC: number;
  seasonExtensionWeeks: number;
  moistureRetentionRating: 'low' | 'balanced' | 'high';
  drainageLabelEt: string;
  drainageLabelEn: string;
  agronomicNotesEt: string[];
  agronomicNotesEn: string[];
  perennialAgeYears?: number;
  perennialStage?: 'establishing' | 'productive' | 'mature_divide';
  perennialCareCuesEt?: string[];
  perennialCareCuesEn?: string[];
}

export interface BedQuickPreset {
  id: string;
  labelEt: string;
  labelEn: string;
  subtitleEt: string;
  subtitleEn: string;
  legacyType: GardenBed['type'];
  coverType: GardenBed['coverType'];
  defaultWidth: number;
  defaultLength: number;
  defaultShapePreset?: BedShapePresetId;
  structure: BedStructure;
  growingMethod: GrowingMethod;
  dimensions: BedDimensions;
  features: BedFeatures;
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

function round3(v: number): number {
  return Math.round(v * 1000) / 1000;
}

/**
 * Generates realistic default soil/organic layers for a given structure & growing method.
 */
export function getDefaultSoilLayers(
  structure: BedStructure,
  growingMethod: GrowingMethod,
  soilDepthCm = 35
): SoilLayerSpec[] {
  const depth = Math.max(15, Math.round(soilDepthCm));

  if (growingMethod === 'hugelkultur') {
    const logs = Math.max(12, Math.round(depth * 0.34));
    const branches = Math.max(8, Math.round(depth * 0.22));
    const organic = Math.max(6, Math.round(depth * 0.14));
    const compost = Math.max(8, Math.round(depth * 0.16));
    const topsoil = Math.max(8, depth - logs - branches - organic - compost);
    return [
      { id: 'layer_topsoil', type: 'topsoil', labelEt: 'Kasvumuld (pealmine)', labelEn: 'Topsoil (planting layer)', thicknessCm: topsoil, color: '#5A4232' },
      { id: 'layer_compost', type: 'compost', labelEt: 'Küps kompost', labelEn: 'Mature compost', thicknessCm: compost, color: '#3E2D20' },
      { id: 'layer_organic', type: 'organic', labelEt: 'Lehed / rohi / mätas', labelEn: 'Leaves, turf & greens', thicknessCm: organic, color: '#6F7D43' },
      { id: 'layer_branches', type: 'branches', labelEt: 'Oksad ja hagu', labelEn: 'Branches & twigs', thicknessCm: branches, color: '#8A6744' },
      { id: 'layer_logs', type: 'logs', labelEt: 'Jämedad puidupalgid (lehtpuu)', labelEn: 'Hardwood logs base', thicknessCm: logs, color: '#6B492C' }
    ];
  }

  if (growingMethod === 'no-dig') {
    const mulch = Math.max(4, Math.round(depth * 0.14));
    const compost = Math.max(10, Math.round(depth * 0.36));
    const cardboard = 2;
    const baseSoil = Math.max(10, depth - mulch - compost - cardboard);
    return [
      { id: 'layer_mulch', type: 'mulch', labelEt: 'Orgaaniline multš', labelEn: 'Organic mulch', thicknessCm: mulch, color: '#A38258' },
      { id: 'layer_compost', type: 'compost', labelEt: 'Kompostikiht (No-Dig)', labelEn: 'Compost layer (No-Dig)', thicknessCm: compost, color: '#3E2D20' },
      { id: 'layer_cardboard', type: 'cardboard', labelEt: 'Papp (umbrohutõke)', labelEn: 'Cardboard weed barrier', thicknessCm: cardboard, color: '#C2A378' },
      { id: 'layer_topsoil', type: 'topsoil', labelEt: 'Olemasolev aluspinnas', labelEn: 'Existing native soil', thicknessCm: baseSoil, color: '#6E5540' }
    ];
  }

  if (structure === 'mound') {
    const mulch = Math.max(4, Math.round(depth * 0.12));
    const topsoil = Math.max(14, Math.round(depth * 0.45));
    const compost = Math.max(10, Math.round(depth * 0.25));
    const drainage = Math.max(6, depth - mulch - topsoil - compost);
    return [
      { id: 'layer_mulch', type: 'mulch', labelEt: 'Kattemultš (põhk/hake)', labelEn: 'Straw/chip mulch', thicknessCm: mulch, color: '#B49464' },
      { id: 'layer_topsoil', type: 'topsoil', labelEt: 'Kobestatud kasvumuld', labelEn: 'Loose loam topsoil', thicknessCm: topsoil, color: '#5A4232' },
      { id: 'layer_compost', type: 'compost', labelEt: 'Kompost ja huumus', labelEn: 'Compost & humus', thicknessCm: compost, color: '#3E2D20' },
      { id: 'layer_drainage', type: 'drainage', labelEt: 'Drenaažialus (oksad/liiv)', labelEn: 'Drainage base (twigs/sand)', thicknessCm: drainage, color: '#8C7A63' }
    ];
  }

  if (structure === 'container' || structure === 'tall' || structure === 'vertical') {
    const topsoil = Math.max(12, Math.round(depth * 0.55));
    const compost = Math.max(6, Math.round(depth * 0.25));
    const drainage = Math.max(5, depth - topsoil - compost);
    return [
      { id: 'layer_topsoil', type: 'topsoil', labelEt: 'Kerge kasvusubstraat', labelEn: 'Light potting mix', thicknessCm: topsoil, color: '#5A4232' },
      { id: 'layer_compost', type: 'compost', labelEt: 'Kompost / biohuumus', labelEn: 'Compost / vermicompost', thicknessCm: compost, color: '#3E2D20' },
      { id: 'layer_drainage', type: 'drainage', labelEt: 'Kergkruus / drenaaž', labelEn: 'Expanded clay drainage', thicknessCm: drainage, color: '#8F8476' }
    ];
  }

  if (structure === 'terraced') {
    const topsoil = Math.max(15, Math.round(depth * 0.45));
    const compost = Math.max(10, Math.round(depth * 0.25));
    const drainage = Math.max(10, depth - topsoil - compost);
    return [
      { id: 'layer_topsoil', type: 'topsoil', labelEt: 'Viljakas kasvumuld', labelEn: 'Fertile topsoil', thicknessCm: topsoil, color: '#5A4232' },
      { id: 'layer_compost', type: 'compost', labelEt: 'Kompostikiht', labelEn: 'Compost layer', thicknessCm: compost, color: '#3E2D20' },
      { id: 'layer_drainage', type: 'drainage', labelEt: 'Killustik / kruusadrenaaž', labelEn: 'Gravel retaining drainage', thicknessCm: drainage, color: '#8E8A84' }
    ];
  }

  // Standard raised / ground / perennial
  const mulch = Math.max(3, Math.round(depth * 0.1));
  const topsoil = Math.max(12, Math.round(depth * 0.55));
  const compost = Math.max(8, depth - mulch - topsoil);
  return [
    { id: 'layer_mulch', type: 'mulch', labelEt: 'Pinnamultš', labelEn: 'Surface mulch', thicknessCm: mulch, color: '#A38258' },
    { id: 'layer_topsoil', type: 'topsoil', labelEt: 'Kasvumuld', labelEn: 'Topsoil', thicknessCm: topsoil, color: '#5A4232' },
    { id: 'layer_compost', type: 'compost', labelEt: 'Kompost', labelEn: 'Compost', thicknessCm: compost, color: '#3E2D20' }
  ];
}

export function inferStructureFromLegacyBed(bed: Pick<GardenBed, 'type' | 'structure' | 'height'>): BedStructure {
  if (bed.structure) return bed.structure;
  if (bed.type === 'inGroundBed') return 'ground';
  if (bed.type === 'pot') return 'container';
  if (bed.height >= 0.7) return 'tall';
  return 'raised';
}

/**
 * Resolves all composable bed properties with clean defaults for any legacy or modern bed.
 */
export function resolveComposableBed(bed: GardenBed): ResolvedBedSpec {
  const geometry = resolveBedGeometry(bed);
  const metrics = computeGeometryMetrics(geometry);
  const structure = inferStructureFromLegacyBed(bed);
  const growingMethod: GrowingMethod = bed.growingMethod || 'standard';

  const defaultWallHeight =
    structure === 'ground'
      ? 0
      : structure === 'mound'
        ? 35
        : structure === 'tall'
          ? 35
          : structure === 'terraced'
            ? 50
            : Math.round((bed.height || 0.35) * 100);

  const defaultSoilDepth =
    structure === 'ground'
      ? 30
      : growingMethod === 'hugelkultur'
        ? 65
        : structure === 'perennial'
          ? 45
          : Math.max(25, defaultWallHeight);

  const dimensions: BedDimensions = {
    wallHeightCm: bed.dimensions?.wallHeightCm ?? defaultWallHeight,
    soilDepthCm: bed.dimensions?.soilDepthCm ?? defaultSoilDepth,
    legHeightCm: bed.dimensions?.legHeightCm ?? (structure === 'tall' ? 50 : 0),
    slopeDeg: bed.dimensions?.slopeDeg ?? (structure === 'terraced' ? 14 : 0),
    elevationDeltaCm: bed.dimensions?.elevationDeltaCm ?? (structure === 'terraced' ? 60 : 0),
    moundSlopeDeg: bed.dimensions?.moundSlopeDeg ?? (structure === 'mound' ? 35 : undefined),
    moundProfile: bed.dimensions?.moundProfile ?? (structure === 'mound' ? 'trapezoid' : undefined)
  };

  const soilLayers =
    bed.soilLayers && bed.soilLayers.length > 0
      ? bed.soilLayers
      : getDefaultSoilLayers(structure, growingMethod, dimensions.soilDepthCm);

  const defaultMaterial: BedMaterial =
    bed.type === 'greenhouse'
      ? 'glass'
      : structure === 'ground' || structure === 'mound'
        ? 'soil'
        : structure === 'terraced'
          ? 'stone'
          : 'larch';

  const defaultAccessSides: AccessSide[] = ['north', 'east', 'south', 'west'];

  const features: BedFeatures = {
    material: bed.features?.material ?? defaultMaterial,
    accessSides:
      bed.features?.accessSides && bed.features.accessSides.length > 0
        ? bed.features.accessSides
        : defaultAccessSides,
    irrigationEnabled: bed.features?.irrigationEnabled ?? false,
    irrigationType: bed.features?.irrigationType ?? 'drip',
    coverEnabled: bed.features?.coverEnabled ?? bed.coverType !== 'none',
    coldFrame:
      bed.features?.coldFrame ??
      (bed.coverType === 'coldFrame'
        ? {
            lidMaterial: 'polycarbonate',
            ventilationState: 'vented',
            lidOpenAngleDeg: 22,
            rearHeightCm: 48,
            frontHeightCm: 32
          }
        : undefined),
    greenhouseTunnel:
      bed.features?.greenhouseTunnel ??
      (bed.type === 'greenhouse' || bed.coverType === 'greenhouse' || bed.coverType === 'fleece'
        ? {
            enclosureType: bed.coverType === 'fleece' ? 'fleece' : 'greenhouse',
            roofVentilation: true,
            interiorPathCm: 60,
            lightTransmissionPct: bed.coverType === 'fleece' ? 78 : 86
          }
        : undefined),
    terraced:
      bed.features?.terraced ??
      (structure === 'terraced'
        ? {
            slopeDeg: dimensions.slopeDeg || 14,
            elevationDeltaCm: dimensions.elevationDeltaCm || 60,
            terraceCount: 3,
            retainingWallMaterial: 'stone',
            waterFlowDirection: 'south'
          }
        : undefined),
    perennial:
      bed.features?.perennial ??
      (structure === 'perennial'
        ? {
            plantingYear: new Date().getFullYear(),
            rootZoneRadiusCm: 45,
            rootDepthCm: 55,
            primaryCrops: ['Rabarber', 'Spargel', 'Mustsõstar']
          }
        : undefined),
    ground:
      bed.features?.ground ??
      (structure === 'ground'
        ? {
            furrowCount: Math.max(2, Math.round((metrics.boundingWidthM * 100) / 35)),
            furrowOrientation: 'lengthwise',
            rowSpacingCm: 35
          }
        : undefined)
  };

  return {
    id: bed.id,
    name: bed.name,
    geometry,
    metrics,
    structure,
    growingMethod,
    dimensions,
    soilLayers,
    features,
    rotation: bed.rotation || 0,
    coverType: bed.coverType
  };
}

/**
 * Calculates exact soil & material volumes accounting for polygon/circle/hole net area,
 * mound trapezoidal/dome cross-section taper, and retaining wall surface area.
 */
export function calculateBedVolumes(spec: ResolvedBedSpec): BedVolumeReport {
  const areaM2 = spec.metrics.netAreaM2;
  const wallHeightM = Math.max(0, spec.dimensions.wallHeightCm / 100);

  // Mound profiles taper toward the crown so their volume factor is < 1.0
  let profileFactor = 1.0;
  if (spec.structure === 'mound') {
    if (spec.dimensions.moundProfile === 'dome') {
      profileFactor = 0.67; // Parabolic dome approximation (2/3 of prism)
    } else {
      const slopeDeg = spec.dimensions.moundSlopeDeg ?? 35;
      const runM = wallHeightM / Math.tan((Math.max(15, Math.min(70, slopeDeg)) * Math.PI) / 180);
      const topWidthRatio = Math.max(0.35, 1 - (2 * runM) / Math.max(0.6, spec.metrics.boundingWidthM));
      profileFactor = (1 + topWidthRatio) / 2;
    }
  }

  const layerBreakdown: LayerVolumeBreakdown[] = spec.soilLayers.map((layer) => {
    const depthM = Math.max(0, layer.thicknessCm / 100);
    const volumeM3 = round3(areaM2 * depthM * profileFactor);
    const volumeLiters = Math.round(volumeM3 * 1000);
    return {
      layer,
      volumeM3,
      volumeLiters,
      bags50L: Math.ceil(volumeLiters / 50),
      wheelbarrows80L: Math.ceil(volumeLiters / 80)
    };
  });

  const totalVolumeM3 = round2(layerBreakdown.reduce((sum, item) => sum + item.volumeM3, 0));
  const totalVolumeLiters = layerBreakdown.reduce((sum, item) => sum + item.volumeLiters, 0);

  const wallSurfaceAreaM2 =
    spec.structure === 'ground' || spec.structure === 'mound'
      ? 0
      : round2(spec.metrics.totalPerimeterM * wallHeightM);

  // Drainage rating
  const hasDrainageOrWood = spec.soilLayers.some((l) => l.type === 'drainage' || l.type === 'logs' || l.type === 'branches');
  let drainageRating: BedVolumeReport['drainageRating'] = 'moderate';
  if (spec.structure === 'mound' || spec.structure === 'terraced' || spec.growingMethod === 'hugelkultur') {
    drainageRating = 'excellent';
  } else if (spec.structure === 'raised' || spec.structure === 'tall' || hasDrainageOrWood) {
    drainageRating = 'good';
  } else if (spec.structure === 'ground' && spec.dimensions.soilDepthCm < 20) {
    drainageRating = 'poor';
  }

  // Ergonomic reach check based on configured accessSides
  const sides = new Set(spec.features.accessSides || ['north', 'east', 'south', 'west']);
  const bothLongSides = (sides.has('north') && sides.has('south')) || (sides.has('east') && sides.has('west'));
  const shortSpan = Math.min(spec.metrics.boundingWidthM, spec.metrics.boundingLengthM);
  const maxReachM = round2(bothLongSides ? shortSpan / 2 : shortSpan);
  const recommendedMaxM = 0.7;

  return {
    totalVolumeM3,
    totalVolumeLiters,
    totalBags50L: Math.ceil(totalVolumeLiters / 50),
    totalWheelbarrows80L: Math.ceil(totalVolumeLiters / 80),
    wallSurfaceAreaM2,
    layerBreakdown,
    drainageRating,
    reachComfort: {
      comfortable: maxReachM <= recommendedMaxM + 0.05 || (spec.geometry.holes && spec.geometry.holes.length > 0) || false,
      maxReachM,
      recommendedMaxM
    }
  };
}

/**
 * Computes structure- and profile-specific agronomic, thermal, drainage, and perennial insights.
 */
export function calculateSpecializedBedInsights(
  spec: ResolvedBedSpec,
  currentYear: number = new Date().getFullYear()
): SpecializedBedInsights {
  let thermalBoostC = 0;
  let seasonExtensionWeeks = 0;
  let moistureRetentionRating: SpecializedBedInsights['moistureRetentionRating'] = 'balanced';
  const notesEt: string[] = [];
  const notesEn: string[] = [];

  if (spec.growingMethod === 'hugelkultur') {
    thermalBoostC += 1.2;
    seasonExtensionWeeks += 1;
    moistureRetentionRating = 'high';
    notesEt.push(
      'Hügelkultur lagunev puitkiht talletab niiskust nagu käsn ja eraldab soojust. Esimesel 1–2 aastal lisa lämmastikurikast komposti.'
    );
    notesEn.push(
      'Decomposing wood core retains moisture like a sponge and generates mild warmth. Supplement nitrogen-rich compost in years 1–2.'
    );
  } else if (spec.growingMethod === 'no-dig') {
    moistureRetentionRating = 'high';
    notesEt.push('No-dig kompostikiht kaitseb mullaelustikku ja vähendab umbrohu idanemist ilma kaevamiseta.');
    notesEn.push('No-dig compost top-dressing protects soil biology and suppresses weeds without tilling.');
  } else if (spec.growingMethod === 'square-foot') {
    notesEt.push('Ruutjalameetod (30×30 cm ruudud) maksimeerib saagikuse väikesel pinnal ja lihtsustab järgnevuskülve.');
    notesEn.push('Square-foot spacing (30×30 cm grid) maximizes yield in compact beds and simplifies succession.');
  }

  if (spec.structure === 'mound') {
    thermalBoostC += 1.0;
    notesEt.push(
      `Kühmpeenar (${spec.dimensions.moundSlopeDeg ?? 35}° nõlv) soojeneb kevadel kiiremini ja juhib liigse sulavee eemale.`
    );
    notesEn.push(
      `Mounded bed (${spec.dimensions.moundSlopeDeg ?? 35}° slope) warms faster in spring and sheds excess meltwater.`
    );
  }

  if (spec.structure === 'ground' && spec.features.ground) {
    notesEt.push(
      `Maapinnapeenar: ${spec.features.ground.furrowCount} vagu (${spec.features.ground.rowSpacingCm} cm reavahe) — sobib kartulile, porgandile, sibulale ja kapsale.`
    );
    notesEn.push(
      `Ground bed: ${spec.features.ground.furrowCount} furrows (${spec.features.ground.rowSpacingCm} cm row spacing) — ideal for potatoes, carrots, onions, and brassicas.`
    );
  }

  if (spec.features.coldFrame || spec.coverType === 'coldFrame') {
    const cf = spec.features.coldFrame;
    const glazingBoost = cf?.lidMaterial === 'polycarbonate' ? 3.5 : cf?.lidMaterial === 'glass' ? 3.0 : 2.5;
    const ventMultiplier = cf?.ventilationState === 'open' ? 0.25 : cf?.ventilationState === 'vented' ? 0.7 : 1.0;
    thermalBoostC += round2(glazingBoost * ventMultiplier);
    seasonExtensionWeeks += 4;
    notesEt.push(
      `Külmraam (${cf?.lidMaterial === 'glass' ? 'klaas' : cf?.lidMaterial === 'acrylic' ? 'akrüül' : 'polükarbonaat'}) pikendab hooaega ~4 nädalat. Päikeselisel päeval tuuluta kaant üle 20 °C juures.`
    );
    notesEn.push(
      `Cold frame (${cf?.lidMaterial || 'polycarbonate'}) extends the growing season by ~4 weeks. Vent the lid on sunny days above 20 °C.`
    );
  }

  if (spec.features.greenhouseTunnel || spec.coverType === 'greenhouse' || spec.coverType === 'fleece') {
    const gt = spec.features.greenhouseTunnel;
    const isFleece = gt?.enclosureType === 'fleece' || spec.coverType === 'fleece';
    thermalBoostC += isFleece ? 2.0 : 4.5;
    seasonExtensionWeeks += isFleece ? 2 : 6;
    notesEt.push(
      isFleece
        ? 'Katteloor kaitseb kevadiste öökülmade ja kahjurite (kapsaliblikas, maakirp) eest.'
        : `Kasvuhoone/tunnel (${gt?.lightTransmissionPct ?? 86}% valgusläbivus): hoia käigutee ${gt?.interiorPathCm ?? 60} cm ja taga katuseventilatsioon.`
    );
    notesEn.push(
      isFleece
        ? 'Horticultural fleece shields seedlings from light spring frosts and flea beetles.'
        : `Greenhouse/tunnel (${gt?.lightTransmissionPct ?? 86}% light transmission): maintain ${gt?.interiorPathCm ?? 60} cm interior path and roof ventilation.`
    );
  }

  if (spec.structure === 'terraced' && spec.features.terraced) {
    const t = spec.features.terraced;
    notesEt.push(
      `Terrasspeenar (${t.slopeDeg}° kalle, ${t.terraceCount} astet, kõrguste vahe ${t.elevationDeltaCm} cm): tugiseinad takistavad erosiooni ja suunavad vee ühtlaselt astmetele.`
    );
    notesEn.push(
      `Terraced contour bed (${t.slopeDeg}° slope, ${t.terraceCount} tiers, ${t.elevationDeltaCm} cm rise): retaining walls curb erosion and slow downhill runoff.`
    );
  }

  let perennialAgeYears: number | undefined;
  let perennialStage: SpecializedBedInsights['perennialStage'];
  let perennialCareCuesEt: string[] | undefined;
  let perennialCareCuesEn: string[] | undefined;

  if (spec.structure === 'perennial' && spec.features.perennial) {
    const p = spec.features.perennial;
    perennialAgeYears = Math.max(0, currentYear - p.plantingYear);
    perennialStage =
      perennialAgeYears < 2 ? 'establishing' : perennialAgeYears <= 6 ? 'productive' : 'mature_divide';
    perennialCareCuesEt = [
      `Juureala raadius ${p.rootZoneRadiusCm} cm, sügavus ${p.rootDepthCm} cm — väldi sügavat kaevamist taimede ümber.`,
      perennialStage === 'establishing'
        ? 'Juurumise faas (1.–2. aasta): kasta ühtlaselt ja lase taimedel koguda juurevarusid enne tugevat saagikoristust.'
        : perennialStage === 'productive'
          ? 'Täiskandeiga (3.–6. aasta): lisa igal kevadel 3–5 cm küpset komposti ja hoia multšikihti.'
          : 'Küps püsipeenar (7+ aastat): jaga tihenenud rabarberi- või püsikupuhmaid varakevadel või sügisel.'
    ];
    perennialCareCuesEn = [
      `Root zone radius ${p.rootZoneRadiusCm} cm, depth ${p.rootDepthCm} cm — avoid deep digging around crowns.`,
      perennialStage === 'establishing'
        ? 'Establishing phase (yrs 1–2): keep moisture even and harvest lightly while roots anchor.'
        : perennialStage === 'productive'
          ? 'Peak productive phase (yrs 3–6): top-dress 3–5 cm compost each spring and refresh mulch.'
          : 'Mature perennial bed (7+ yrs): divide overcrowded rhubarb or perennial clumps in early spring or autumn.'
    ];
    notesEt.push(...perennialCareCuesEt);
    notesEn.push(...perennialCareCuesEn);
  }

  const volReport = calculateBedVolumes(spec);
  const drainageLabels: Record<BedVolumeReport['drainageRating'], { et: string; en: string }> = {
    excellent: { et: 'Suurepärane kuivendus', en: 'Excellent drainage' },
    good: { et: 'Hea kuivendus', en: 'Good drainage' },
    moderate: { et: 'Keskmine kuivendus', en: 'Moderate drainage' },
    poor: { et: 'Nõrk kuivendus — lisa komposti/drenaaži', en: 'Low drainage — add compost/drainage' }
  };

  return {
    thermalBoostC: round2(thermalBoostC),
    seasonExtensionWeeks,
    moistureRetentionRating,
    drainageLabelEt: drainageLabels[volReport.drainageRating].et,
    drainageLabelEn: drainageLabels[volReport.drainageRating].en,
    agronomicNotesEt: notesEt,
    agronomicNotesEn: notesEn,
    perennialAgeYears,
    perennialStage,
    perennialCareCuesEt,
    perennialCareCuesEn
  };
}

export const BED_QUICK_PRESETS: BedQuickPreset[] = [
  {
    id: 'raised',
    labelEt: 'Puidust kõrgpeenar',
    labelEn: 'Wooden Raised Bed',
    subtitleEt: 'Puitraam, 35–40 cm muld',
    subtitleEn: 'Timber frame, 35–40 cm soil',
    legacyType: 'raisedBed',
    coverType: 'none',
    defaultWidth: 1.2,
    defaultLength: 2.4,
    defaultShapePreset: 'rectangle',
    structure: 'raised',
    growingMethod: 'standard',
    dimensions: { wallHeightCm: 35, soilDepthCm: 35 },
    features: { material: 'larch', accessSides: ['north', 'east', 'south', 'west'] }
  },
  {
    id: 'greenhouse',
    labelEt: 'Kasvuhoone',
    labelEn: 'Polycarbonate Greenhouse',
    subtitleEt: 'Sisemine peenar, +3–6 °C soojus',
    subtitleEn: 'Covered warm bed, venting & light',
    legacyType: 'greenhouse',
    coverType: 'greenhouse',
    defaultWidth: 2.4,
    defaultLength: 4.0,
    defaultShapePreset: 'rectangle',
    structure: 'raised',
    growingMethod: 'standard',
    dimensions: { wallHeightCm: 30, soilDepthCm: 35 },
    features: {
      material: 'polycarbonate',
      coverEnabled: true,
      irrigationEnabled: true,
      irrigationType: 'drip',
      accessSides: ['south'],
      greenhouseTunnel: {
        enclosureType: 'greenhouse',
        roofVentilation: true,
        interiorPathCm: 65,
        lightTransmissionPct: 86
      }
    }
  },
  {
    id: 'coldFrame',
    labelEt: 'Külmkasvuhoone / Lava',
    labelEn: 'Cold Frame Bed',
    subtitleEt: 'Avatav kaas, +3,5 °C kevadel',
    subtitleEn: 'Hinged glazed lid, +3.5 °C',
    legacyType: 'raisedBed',
    coverType: 'coldFrame',
    defaultWidth: 1.2,
    defaultLength: 2.0,
    defaultShapePreset: 'rectangle',
    structure: 'raised',
    growingMethod: 'standard',
    dimensions: { wallHeightCm: 40, soilDepthCm: 35 },
    features: {
      material: 'larch',
      coverEnabled: true,
      accessSides: ['south', 'east', 'west'],
      coldFrame: {
        lidMaterial: 'polycarbonate',
        ventilationState: 'vented',
        lidOpenAngleDeg: 24,
        rearHeightCm: 50,
        frontHeightCm: 32
      }
    }
  },
  {
    id: 'polytunnel',
    labelEt: 'Kiletunnel / Kaarkasvuhoone',
    labelEn: 'Polytunnel / Hoop House',
    subtitleEt: 'Kerge kaarkarkass, raamita muld',
    subtitleEn: 'Lightweight hoop tunnel on soil',
    legacyType: 'inGroundBed',
    coverType: 'greenhouse',
    defaultWidth: 2.5,
    defaultLength: 4.0,
    defaultShapePreset: 'rectangle',
    structure: 'ground',
    growingMethod: 'standard',
    dimensions: { wallHeightCm: 0, soilDepthCm: 30 },
    features: {
      material: 'soil',
      coverEnabled: true,
      accessSides: ['south'],
      greenhouseTunnel: {
        enclosureType: 'polytunnel',
        roofVentilation: true,
        interiorPathCm: 60,
        lightTransmissionPct: 82
      }
    }
  },
  {
    id: 'ground',
    labelEt: 'Avamaapeenar',
    labelEn: 'In-Ground Row Bed',
    subtitleEt: 'Vaod ja read otse maapinnal',
    subtitleEn: 'Furrows & rows in native soil',
    legacyType: 'inGroundBed',
    coverType: 'none',
    defaultWidth: 1.4,
    defaultLength: 3.5,
    defaultShapePreset: 'rectangle',
    structure: 'ground',
    growingMethod: 'standard',
    dimensions: { wallHeightCm: 0, soilDepthCm: 30 },
    features: {
      material: 'soil',
      accessSides: ['north', 'east', 'south', 'west'],
      ground: { furrowCount: 4, furrowOrientation: 'lengthwise', rowSpacingCm: 35 }
    }
  },
  {
    id: 'nodig',
    labelEt: 'Kaevamisvaba peenar (No-Dig)',
    labelEn: 'No-Dig Compost Bed',
    subtitleEt: 'Papp, kompost ja multš ilma kaevamata',
    subtitleEn: 'Cardboard, compost & mulch layers',
    legacyType: 'inGroundBed',
    coverType: 'none',
    defaultWidth: 1.2,
    defaultLength: 3.0,
    defaultShapePreset: 'rectangle',
    structure: 'ground',
    growingMethod: 'no-dig',
    dimensions: { wallHeightCm: 0, soilDepthCm: 35 },
    features: { material: 'soil', accessSides: ['north', 'east', 'south', 'west'] }
  },
  {
    id: 'squareFoot',
    labelEt: 'Ruutjalapeenar',
    labelEn: 'Square-Foot Bed',
    subtitleEt: '30×30 cm ruudud väikesel pinnal',
    subtitleEn: '30×30 cm intensive planting grid',
    legacyType: 'raisedBed',
    coverType: 'none',
    defaultWidth: 1.2,
    defaultLength: 1.2,
    defaultShapePreset: 'square',
    structure: 'raised',
    growingMethod: 'square-foot',
    dimensions: { wallHeightCm: 35, soilDepthCm: 35 },
    features: { material: 'larch', accessSides: ['north', 'east', 'south', 'west'] }
  },
  {
    id: 'hugelkultur',
    labelEt: 'Soojapeenar / Hügelkultur',
    labelEn: 'Hügelkultur Mound Bed',
    subtitleEt: 'Puitpalgid, oksad, kompost, muld',
    subtitleEn: 'Logs, branches, compost, topsoil',
    legacyType: 'inGroundBed',
    coverType: 'none',
    defaultWidth: 1.5,
    defaultLength: 3.5,
    defaultShapePreset: 'rectangle',
    structure: 'mound',
    growingMethod: 'hugelkultur',
    dimensions: { wallHeightCm: 65, soilDepthCm: 65, moundSlopeDeg: 40, moundProfile: 'dome' },
    features: { material: 'soil', accessSides: ['north', 'east', 'south', 'west'] }
  },
  {
    id: 'keyhole',
    labelEt: 'Võtmeaugupeenar',
    labelEn: 'Keyhole Compost Bed',
    subtitleEt: 'Ringpeenar keskmise kompostikorviga',
    subtitleEn: 'Circular bed with central compost core',
    legacyType: 'raisedBed',
    coverType: 'none',
    defaultWidth: 2.4,
    defaultLength: 2.4,
    defaultShapePreset: 'keyhole',
    structure: 'raised',
    growingMethod: 'hugelkultur',
    dimensions: { wallHeightCm: 60, soilDepthCm: 55 },
    features: { material: 'stone', accessSides: ['north', 'east', 'south', 'west'] }
  },
  {
    id: 'terraced',
    labelEt: 'Terrass- / kontuurpeenar',
    labelEn: 'Terraced / Contour Bed',
    subtitleEt: 'Kallakule, tugiseintega astangud',
    subtitleEn: 'Sloped terrain retaining tiers',
    legacyType: 'raisedBed',
    coverType: 'none',
    defaultWidth: 1.5,
    defaultLength: 3.6,
    defaultShapePreset: 'rectangle',
    structure: 'terraced',
    growingMethod: 'standard',
    dimensions: { wallHeightCm: 55, soilDepthCm: 45, slopeDeg: 15, elevationDeltaCm: 70 },
    features: {
      material: 'stone',
      accessSides: ['south', 'east', 'west'],
      terraced: {
        slopeDeg: 15,
        elevationDeltaCm: 70,
        terraceCount: 3,
        retainingWallMaterial: 'stone',
        waterFlowDirection: 'south'
      }
    }
  },
  {
    id: 'perennial',
    labelEt: 'Püsipeenar',
    labelEn: 'Perennial Bed',
    subtitleEt: 'Rabarber, spargel, püsikmarjad',
    subtitleEn: 'Rhubarb, asparagus, berry clumps',
    legacyType: 'inGroundBed',
    coverType: 'none',
    defaultWidth: 1.5,
    defaultLength: 3.0,
    defaultShapePreset: 'rectangle',
    structure: 'perennial',
    growingMethod: 'no-dig',
    dimensions: { wallHeightCm: 20, soilDepthCm: 45 },
    features: {
      material: 'wood',
      accessSides: ['north', 'east', 'south', 'west'],
      perennial: {
        plantingYear: new Date().getFullYear(),
        rootZoneRadiusCm: 50,
        rootDepthCm: 60,
        primaryCrops: ['Rabarber', 'Spargel', 'Mustsõstar']
      }
    }
  },
  {
    id: 'tall',
    labelEt: 'Jalgadel kõrgpeenar',
    labelEn: 'Elevated Tall Raised Bed',
    subtitleEt: 'Seljasõbralik laudpeenar terrassile',
    subtitleEn: 'Ergonomic planter on legs for patios',
    legacyType: 'raisedBed',
    coverType: 'none',
    defaultWidth: 0.6,
    defaultLength: 1.2,
    defaultShapePreset: 'rectangle',
    structure: 'tall',
    growingMethod: 'standard',
    dimensions: { wallHeightCm: 25, soilDepthCm: 25, legHeightCm: 60 },
    features: { material: 'larch', accessSides: ['north', 'east', 'south', 'west'] }
  },
  {
    id: 'pot',
    labelEt: 'Terrassikast / Pott',
    labelEn: 'Patio Planter Box',
    subtitleEt: 'Mobiilne kast ürtidele ja tomatile',
    subtitleEn: 'Compact patio box for herbs & tomatoes',
    legacyType: 'pot',
    coverType: 'none',
    defaultWidth: 0.8,
    defaultLength: 1.2,
    defaultShapePreset: 'rectangle',
    structure: 'container',
    growingMethod: 'standard',
    dimensions: { wallHeightCm: 45, soilDepthCm: 40 },
    features: { material: 'wood', accessSides: ['north', 'east', 'south', 'west'] }
  },
  {
    id: 'vertical',
    labelEt: 'Vertikaalpeenar / Maasikatorn',
    labelEn: 'Vertical Bed / Strawberry Tower',
    subtitleEt: 'Korruseline kasvutorn väikeaeda',
    subtitleEn: 'Multi-tier tower for berries & herbs',
    legacyType: 'pot',
    coverType: 'none',
    defaultWidth: 0.6,
    defaultLength: 0.6,
    defaultShapePreset: 'circle',
    structure: 'vertical',
    growingMethod: 'standard',
    dimensions: { wallHeightCm: 120, soilDepthCm: 90 },
    features: { material: 'wood', accessSides: ['north', 'east', 'south', 'west'] }
  }
];
