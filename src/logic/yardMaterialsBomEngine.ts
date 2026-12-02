import { BedMaterial, BedStructure, GardenBed, SoilLayerType } from '../types';
import { calculateBedVolumes, resolveComposableBed } from './bedConstructionEngine';
import { sanitizeCsvCell } from './csvExport';

export interface BomSoilLineItem {
  type: SoilLayerType;
  labelEt: string;
  labelEn: string;
  color: string;
  volumeLiters: number;
  volumeM3: number;
  bags50L: number;
  wheelbarrows80L: number;
  bedCount: number;
}

export interface BomWallLineItem {
  material: BedMaterial;
  labelEt: string;
  labelEn: string;
  wallSurfaceAreaM2: number;
  linearRunM: number;
  estimatedBoards2m: number;
  bedCount: number;
}

export interface BomCoverSummary {
  coldFrames: number;
  greenhouses: number;
  fleeceTunnels: number;
}

export interface BomPerBedRow {
  bedId: string;
  bedName: string;
  structure: BedStructure;
  structureLabelEt: string;
  structureLabelEn: string;
  netAreaM2: number;
  cutoutAreaM2: number;
  cutoutCount: number;
  totalVolumeLiters: number;
  totalVolumeM3: number;
  wallSurfaceAreaM2: number;
  wallLinearRunM: number;
  wallMaterial: BedMaterial;
  wallMaterialLabelEt: string;
  wallMaterialLabelEn: string;
  irrigationEnabled: boolean;
  irrigationLengthM: number;
  coverType: GardenBed['coverType'];
}

export interface YardMaterialsBomReport {
  scope: 'bed' | 'yard';
  bedCount: number;
  totalNetAreaM2: number;
  totalCutoutAreaM2: number;
  totalCutoutCount: number;
  totalSoilLiters: number;
  totalSoilM3: number;
  totalBags50L: number;
  totalWheelbarrows80L: number;
  totalWallSurfaceM2: number;
  totalWallLinearM: number;
  irrigatedBedCount: number;
  totalIrrigationLengthM: number;
  covers: BomCoverSummary;
  soilLayers: BomSoilLineItem[];
  wallMaterials: BomWallLineItem[];
  perBed: BomPerBedRow[];
}

const MATERIAL_LABELS: Record<BedMaterial, { et: string; en: string; isPlank: boolean }> = {
  larch: { et: 'Lehis (puitlaudis)', en: 'Larch timber', isPlank: true },
  wood: { et: 'Mänd / kuusk (puitlaudis)', en: 'Softwood timber', isPlank: true },
  stone: { et: 'Paekivi / maakivi', en: 'Stone / masonry', isPlank: false },
  metal: { et: 'Tsinkplekk / Corten teras', en: 'Galvanized / Corten steel', isPlank: false },
  wattle: { et: 'Pajuoksad (punutis)', en: 'Woven willow wattle', isPlank: false },
  soil: { et: 'Raamita muld', en: 'Unframed soil', isPlank: false },
  polycarbonate: { et: 'Polükarbonaat (kihtplastik)', en: 'Polycarbonate glazing', isPlank: false },
  glass: { et: 'Kasvuhooneklaas', en: 'Greenhouse glass', isPlank: false }
};

const STRUCTURE_LABELS: Record<BedStructure, { et: string; en: string }> = {
  ground: { et: 'Maapinnapeenar', en: 'Ground Bed' },
  raised: { et: 'Kõrgpeenar', en: 'Raised Bed' },
  mound: { et: 'Kühmpeenar', en: 'Mounded Bed' },
  tall: { et: 'Jalgadel kõrge', en: 'Tall / Elevated' },
  terraced: { et: 'Terrasspeenar', en: 'Terraced / Contour' },
  perennial: { et: 'Püsipeenar', en: 'Perennial Bed' },
  container: { et: 'Konteiner / pott', en: 'Container' },
  vertical: { et: 'Vertikaalpeenar', en: 'Vertical Bed' }
};

const SOIL_LAYER_DEFAULTS: Record<SoilLayerType, { et: string; en: string; color: string }> = {
  topsoil: { et: 'Kasvumuld', en: 'Topsoil', color: '#5A4232' },
  compost: { et: 'Küps kompost', en: 'Mature compost', color: '#3E2D20' },
  mulch: { et: 'Multš', en: 'Mulch', color: '#A38258' },
  organic: { et: 'Lehed ja rohi', en: 'Leaves & greens', color: '#6F7D43' },
  branches: { et: 'Oksad ja hagu', en: 'Branches & twigs', color: '#8A6744' },
  logs: { et: 'Lehtpuupalgid', en: 'Hardwood logs', color: '#6B492C' },
  cardboard: { et: 'Pappkiht', en: 'Cardboard weed barrier', color: '#C2A378' },
  drainage: { et: 'Drenaaž / kruus', en: 'Drainage gravel', color: '#8E8A84' }
};

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

/**
 * Estimates drip / soaker irrigation tubing length (in metres) from net planting area
 * assuming 35 cm lateral row spacing plus a 10% header/manifold allowance.
 */
export function estimateIrrigationTubingM(netAreaM2: number): number {
  if (netAreaM2 <= 0) return 0;
  return round1(Math.max(1.0, (netAreaM2 / 0.35) * 1.1));
}

/**
 * Aggregates soil fill layers, structural wall materials, irrigation tubing, and protective covers
 * across one bed or an entire yard of beds.
 */
export function buildYardMaterialsBom(
  beds: GardenBed[],
  scope: 'bed' | 'yard' = 'yard'
): YardMaterialsBomReport {
  const soilAgg = new Map<
    SoilLayerType,
    {
      type: SoilLayerType;
      labelEt: string;
      labelEn: string;
      color: string;
      volumeLiters: number;
      bedIds: Set<string>;
    }
  >();

  const wallAgg = new Map<
    BedMaterial,
    {
      material: BedMaterial;
      wallSurfaceAreaM2: number;
      linearRunM: number;
      bedIds: Set<string>;
    }
  >();

  const covers: BomCoverSummary = {
    coldFrames: 0,
    greenhouses: 0,
    fleeceTunnels: 0
  };

  let totalNetAreaM2 = 0;
  let totalCutoutAreaM2 = 0;
  let totalCutoutCount = 0;
  let totalSoilLiters = 0;
  let totalWallSurfaceM2 = 0;
  let totalWallLinearM = 0;
  let irrigatedBedCount = 0;
  let totalIrrigationLengthM = 0;

  const perBed: BomPerBedRow[] = [];

  for (const bed of beds) {
    const spec = resolveComposableBed(bed);
    const vol = calculateBedVolumes(spec);
    const cutoutCount = (spec.geometry.holes || []).filter((h) => h.length >= 3).length;

    const effectiveWallMaterial: BedMaterial =
      spec.structure === 'terraced' && spec.features.terraced?.retainingWallMaterial
        ? spec.features.terraced.retainingWallMaterial
        : spec.features.material || 'larch';

    const hasBuiltWalls = spec.dimensions.wallHeightCm > 0 && effectiveWallMaterial !== 'soil';
    const bedWallAreaM2 = hasBuiltWalls ? vol.wallSurfaceAreaM2 : 0;
    const bedWallLinearM = hasBuiltWalls ? round2(spec.metrics.totalPerimeterM) : 0;

    const irrigationEnabled = Boolean(spec.features.irrigationEnabled);
    const irrigationLengthM = irrigationEnabled ? estimateIrrigationTubingM(spec.metrics.netAreaM2) : 0;

    totalNetAreaM2 += spec.metrics.netAreaM2;
    totalCutoutAreaM2 += spec.metrics.holesAreaM2;
    totalCutoutCount += cutoutCount;
    totalSoilLiters += vol.totalVolumeLiters;
    totalWallSurfaceM2 += bedWallAreaM2;
    totalWallLinearM += bedWallLinearM;
    if (irrigationEnabled) {
      irrigatedBedCount += 1;
      totalIrrigationLengthM += irrigationLengthM;
    }

    if (spec.coverType === 'coldFrame') covers.coldFrames += 1;
    else if (spec.coverType === 'greenhouse') covers.greenhouses += 1;
    else if (spec.coverType === 'fleece') covers.fleeceTunnels += 1;

    for (const entry of vol.layerBreakdown) {
      if (entry.volumeLiters <= 0) continue;
      const specLayer = entry.layer;
      const fallback = SOIL_LAYER_DEFAULTS[specLayer.type];
      const existing = soilAgg.get(specLayer.type);
      if (existing) {
        existing.volumeLiters += entry.volumeLiters;
        existing.bedIds.add(bed.id);
      } else {
        soilAgg.set(specLayer.type, {
          type: specLayer.type,
          labelEt: fallback?.et || specLayer.labelEt,
          labelEn: fallback?.en || specLayer.labelEn,
          color: specLayer.color || fallback?.color || '#5A4232',
          volumeLiters: entry.volumeLiters,
          bedIds: new Set([bed.id])
        });
      }
    }

    if (bedWallAreaM2 > 0) {
      const existingWall = wallAgg.get(effectiveWallMaterial);
      if (existingWall) {
        existingWall.wallSurfaceAreaM2 += bedWallAreaM2;
        existingWall.linearRunM += bedWallLinearM;
        existingWall.bedIds.add(bed.id);
      } else {
        wallAgg.set(effectiveWallMaterial, {
          material: effectiveWallMaterial,
          wallSurfaceAreaM2: bedWallAreaM2,
          linearRunM: bedWallLinearM,
          bedIds: new Set([bed.id])
        });
      }
    }

    const structureMeta = STRUCTURE_LABELS[spec.structure] || STRUCTURE_LABELS.raised;
    const materialMeta = MATERIAL_LABELS[effectiveWallMaterial] || MATERIAL_LABELS.larch;

    perBed.push({
      bedId: bed.id,
      bedName: bed.name || (spec.structure === 'raised' ? 'Peenar' : structureMeta.et),
      structure: spec.structure,
      structureLabelEt: structureMeta.et,
      structureLabelEn: structureMeta.en,
      netAreaM2: round2(spec.metrics.netAreaM2),
      cutoutAreaM2: round2(spec.metrics.holesAreaM2),
      cutoutCount,
      totalVolumeLiters: Math.round(vol.totalVolumeLiters),
      totalVolumeM3: round2(vol.totalVolumeM3),
      wallSurfaceAreaM2: round2(bedWallAreaM2),
      wallLinearRunM: round2(bedWallLinearM),
      wallMaterial: effectiveWallMaterial,
      wallMaterialLabelEt: materialMeta.et,
      wallMaterialLabelEn: materialMeta.en,
      irrigationEnabled,
      irrigationLengthM,
      coverType: spec.coverType
    });
  }

  const soilLayers: BomSoilLineItem[] = Array.from(soilAgg.values())
    .map((entry) => {
      const liters = Math.round(entry.volumeLiters);
      return {
        type: entry.type,
        labelEt: entry.labelEt,
        labelEn: entry.labelEn,
        color: entry.color,
        volumeLiters: liters,
        volumeM3: round2(liters / 1000),
        bags50L: Math.ceil(liters / 50),
        wheelbarrows80L: Math.ceil(liters / 80),
        bedCount: entry.bedIds.size
      };
    })
    .sort((a, b) => b.volumeLiters - a.volumeLiters);

  const wallMaterials: BomWallLineItem[] = Array.from(wallAgg.values())
    .map((entry) => {
      const meta = MATERIAL_LABELS[entry.material] || MATERIAL_LABELS.larch;
      const surfaceM2 = round2(entry.wallSurfaceAreaM2);
      // Standard 20 cm × 200 cm raised-bed timber board = 0.40 m²
      const estimatedBoards2m = meta.isPlank ? Math.ceil(surfaceM2 / 0.4) : 0;
      return {
        material: entry.material,
        labelEt: meta.et,
        labelEn: meta.en,
        wallSurfaceAreaM2: surfaceM2,
        linearRunM: round2(entry.linearRunM),
        estimatedBoards2m,
        bedCount: entry.bedIds.size
      };
    })
    .sort((a, b) => b.wallSurfaceAreaM2 - a.wallSurfaceAreaM2);

  const roundedTotalLiters = Math.round(totalSoilLiters);

  return {
    scope,
    bedCount: beds.length,
    totalNetAreaM2: round2(totalNetAreaM2),
    totalCutoutAreaM2: round2(totalCutoutAreaM2),
    totalCutoutCount,
    totalSoilLiters: roundedTotalLiters,
    totalSoilM3: round2(roundedTotalLiters / 1000),
    totalBags50L: Math.ceil(roundedTotalLiters / 50),
    totalWheelbarrows80L: Math.ceil(roundedTotalLiters / 80),
    totalWallSurfaceM2: round2(totalWallSurfaceM2),
    totalWallLinearM: round2(totalWallLinearM),
    irrigatedBedCount,
    totalIrrigationLengthM: round1(totalIrrigationLengthM),
    covers,
    soilLayers,
    wallMaterials,
    perBed
  };
}

/**
 * Generates an RFC 4180 compliant CSV string with UTF-8 BOM and formula-injection sanitization
 * on every cell via sanitizeCsvCell.
 */
export function generateYardBomCSV(
  report: YardMaterialsBomReport,
  language: 'et' | 'en'
): string {
  const isEn = language === 'en';
  const headers = isEn
    ? ['Category', 'Item', 'Quantity', 'Unit', 'Secondary Estimate', 'Beds / Notes']
    : ['Kategooria', 'Materjal / Nimetus', 'Kogus', 'Ühik', 'Lisaarvestus', 'Peenrad / Märkmed'];

  const rows: string[][] = [headers];

  // 1. Soil & Organic Fill
  for (const layer of report.soilLayers) {
    rows.push([
      isEn ? 'Soil & Fill' : 'Muld ja täide',
      isEn ? layer.labelEn : layer.labelEt,
      String(layer.volumeLiters),
      'L',
      `${layer.volumeM3.toFixed(2)} m³ · ${layer.bags50L} × 50L · ${layer.wheelbarrows80L} × 80L`,
      isEn ? `${layer.bedCount} bed(s)` : `${layer.bedCount} peenart`
    ]);
  }

  // 2. Wall & Structural Materials
  for (const wall of report.wallMaterials) {
    const secondary =
      wall.estimatedBoards2m > 0
        ? isEn
          ? `${wall.linearRunM.toFixed(2)} m perimeter · ~${wall.estimatedBoards2m} boards (2m×20cm)`
          : `${wall.linearRunM.toFixed(2)} m ümbermõõt · ~${wall.estimatedBoards2m} lauda (2m×20cm)`
        : isEn
          ? `${wall.linearRunM.toFixed(2)} m perimeter`
          : `${wall.linearRunM.toFixed(2)} m ümbermõõt`;

    rows.push([
      isEn ? 'Walls & Structure' : 'Seinad ja konstruktsioon',
      isEn ? wall.labelEn : wall.labelEt,
      wall.wallSurfaceAreaM2.toFixed(2),
      'm²',
      secondary,
      isEn ? `${wall.bedCount} bed(s)` : `${wall.bedCount} peenart`
    ]);
  }

  // 3. Irrigation & Protective Covers
  if (report.totalIrrigationLengthM > 0) {
    rows.push([
      isEn ? 'Irrigation' : 'Kastmine',
      isEn ? 'Drip / Soaker Tubing (35 cm spacing + 10%)' : 'Tilk- / imbvoolik (35 cm vahe + 10%)',
      report.totalIrrigationLengthM.toFixed(1),
      'm',
      isEn ? `${report.irrigatedBedCount} irrigated bed(s)` : `${report.irrigatedBedCount} kastetavat peenart`,
      isEn ? 'Includes header allowance' : 'Sisaldab magistraali varu'
    ]);
  }

  if (report.covers.coldFrames > 0) {
    rows.push([
      isEn ? 'Covers' : 'Katted',
      isEn ? 'Cold Frame Lid' : 'Külmraami kaas',
      String(report.covers.coldFrames),
      isEn ? 'pcs' : 'tk',
      '',
      ''
    ]);
  }
  if (report.covers.greenhouses > 0) {
    rows.push([
      isEn ? 'Covers' : 'Katted',
      isEn ? 'Greenhouse / Tunnel Enclosure' : 'Kasvuhoone / tunnel',
      String(report.covers.greenhouses),
      isEn ? 'pcs' : 'tk',
      '',
      ''
    ]);
  }
  if (report.covers.fleeceTunnels > 0) {
    rows.push([
      isEn ? 'Covers' : 'Katted',
      isEn ? 'Frost Fleece Cover' : 'Katteloor',
      String(report.covers.fleeceTunnels),
      isEn ? 'pcs' : 'tk',
      '',
      ''
    ]);
  }

  // 4. Per-Bed Breakdown
  for (const row of report.perBed) {
    const cutoutNote =
      row.cutoutCount > 0
        ? isEn
          ? `${row.cutoutCount} cutout(s) (-${row.cutoutAreaM2.toFixed(2)} m²)`
          : `${row.cutoutCount} siseava (-${row.cutoutAreaM2.toFixed(2)} m²)`
        : isEn
          ? 'No cutouts'
          : 'Siseavadeta';

    rows.push([
      isEn ? 'Per-Bed Summary' : 'Peenra jaotus',
      row.bedName,
      String(row.totalVolumeLiters),
      'L',
      isEn
        ? `${row.netAreaM2.toFixed(2)} m² net · ${row.wallSurfaceAreaM2.toFixed(2)} m² wall (${row.wallMaterialLabelEn})`
        : `${row.netAreaM2.toFixed(2)} m² neto · ${row.wallSurfaceAreaM2.toFixed(2)} m² sein (${row.wallMaterialLabelEt})`,
      `${isEn ? row.structureLabelEn : row.structureLabelEt} · ${cutoutNote}`
    ]);
  }

  return '\uFEFF' + rows.map((row) => row.map((cell) => `"${sanitizeCsvCell(cell)}"`).join(',')).join('\n');
}

/**
 * Formats a clean plain-text shopping checklist for clipboard copy.
 */
export function formatYardBomShoppingList(
  report: YardMaterialsBomReport,
  language: 'et' | 'en'
): string {
  const isEn = language === 'en';
  const lines: string[] = [];

  const title =
    report.scope === 'yard'
      ? isEn
        ? `KÜLV Yard Materials & Soil Shopping List (${report.bedCount} beds)`
        : `KÜLV Aia materjalide ja mulla ostunimekiri (${report.bedCount} peenart)`
      : isEn
        ? `KÜLV Bed Materials & Soil List (${report.perBed[0]?.bedName || 'Bed'})`
        : `KÜLV Peenra materjalide ja mulla nimekiri (${report.perBed[0]?.bedName || 'Peenar'})`;

  lines.push(title);
  lines.push('─'.repeat(Math.min(60, title.length)));
  lines.push(
    isEn
      ? `Net Soil Area: ${report.totalNetAreaM2.toFixed(2)} m²${
          report.totalCutoutCount > 0
            ? ` (${report.totalCutoutCount} cutouts: -${report.totalCutoutAreaM2.toFixed(2)} m²)`
            : ''
        } · Total Fill: ${report.totalSoilLiters} L (${report.totalSoilM3.toFixed(2)} m³)`
      : `Kasvupind (neto): ${report.totalNetAreaM2.toFixed(2)} m²${
          report.totalCutoutCount > 0
            ? ` (${report.totalCutoutCount} siseava: -${report.totalCutoutAreaM2.toFixed(2)} m²)`
            : ''
        } · Täitemaht kokku: ${report.totalSoilLiters} L (${report.totalSoilM3.toFixed(2)} m³)`
  );
  lines.push('');

  if (report.soilLayers.length > 0) {
    lines.push(isEn ? 'SOIL & ORGANIC FILL' : 'MULD JA TÄITEKIHID');
    for (const layer of report.soilLayers) {
      const name = isEn ? layer.labelEn : layer.labelEt;
      lines.push(
        `[ ] ${name}: ${layer.volumeLiters} L (${layer.volumeM3.toFixed(2)} m³ · ~${layer.bags50L} × 50L ${
          isEn ? 'bags' : 'kotti'
        } · ~${layer.wheelbarrows80L} ${isEn ? 'wheelbarrows' : 'käru'})`
      );
    }
    lines.push('');
  }

  if (report.wallMaterials.length > 0) {
    lines.push(isEn ? 'WALLS, RETAINING & GLAZING' : 'SEINAD, TUGIMÜÜRID JA KLAAS');
    for (const wall of report.wallMaterials) {
      const name = isEn ? wall.labelEn : wall.labelEt;
      const boards =
        wall.estimatedBoards2m > 0
          ? isEn
            ? ` · ~${wall.estimatedBoards2m} boards (2m×20cm)`
            : ` · ~${wall.estimatedBoards2m} lauda (2m×20cm)`
          : '';
      lines.push(
        `[ ] ${name}: ${wall.wallSurfaceAreaM2.toFixed(2)} m² (${wall.linearRunM.toFixed(2)} m ${
          isEn ? 'perimeter' : 'ümbermõõt'
        }${boards})`
      );
    }
    lines.push('');
  }

  const hasExtras =
    report.totalIrrigationLengthM > 0 ||
    report.covers.coldFrames > 0 ||
    report.covers.greenhouses > 0 ||
    report.covers.fleeceTunnels > 0;

  if (hasExtras) {
    lines.push(isEn ? 'IRRIGATION & COVERS' : 'KASTMINE JA KATTED');
    if (report.totalIrrigationLengthM > 0) {
      lines.push(
        `[ ] ${isEn ? 'Drip / soaker tubing' : 'Tilk- / imbvoolik'}: ${report.totalIrrigationLengthM.toFixed(1)} m (${
          report.irrigatedBedCount
        } ${isEn ? 'beds' : 'peenart'})`
      );
    }
    if (report.covers.coldFrames > 0) {
      lines.push(`[ ] ${isEn ? 'Cold frame lids' : 'Külmraami kaaned'}: ${report.covers.coldFrames}`);
    }
    if (report.covers.greenhouses > 0) {
      lines.push(`[ ] ${isEn ? 'Greenhouse / tunnel covers' : 'Kasvuhoone / tunnelkatted'}: ${report.covers.greenhouses}`);
    }
    if (report.covers.fleeceTunnels > 0) {
      lines.push(`[ ] ${isEn ? 'Frost fleece covers' : 'Katteloorid'}: ${report.covers.fleeceTunnels}`);
    }
    lines.push('');
  }

  if (report.scope === 'yard' && report.perBed.length > 1) {
    lines.push(isEn ? 'PER-BED BREAKDOWN' : 'JAOTUS PEENARDE KAUPA');
    for (const row of report.perBed) {
      lines.push(
        `- ${row.bedName} (${isEn ? row.structureLabelEn : row.structureLabelEt}): ${row.netAreaM2.toFixed(
          2
        )} m² · ${row.totalVolumeLiters} L${
          row.wallSurfaceAreaM2 > 0 ? ` · ${row.wallSurfaceAreaM2.toFixed(2)} m² ${isEn ? 'wall' : 'sein'}` : ''
        }`
      );
    }
  }

  return lines.join('\n').trim();
}

/**
 * Triggers an RFC 4180 CSV file download for the materials BOM without using popups.
 */
export function downloadYardBomCsv(
  report: YardMaterialsBomReport,
  language: 'et' | 'en',
  filenamePrefix = 'kulv-materials-bom'
): void {
  const csv = generateYardBomCSV(report, language);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const dateStamp = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `${filenamePrefix}-${report.scope}-${dateStamp}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
