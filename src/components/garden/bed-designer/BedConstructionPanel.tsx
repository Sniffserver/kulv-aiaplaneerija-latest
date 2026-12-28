import React, { useMemo } from 'react';
import {
  AccessSide,
  BedMaterial,
  BedStructure,
  GardenBed,
  GrowingMethod,
  SoilLayerSpec,
  SoilLayerType
} from '../../../types';
import {
  calculateBedVolumes,
  calculateSpecializedBedInsights,
  getDefaultSoilLayers,
  resolveComposableBed
} from '../../../logic/bedConstructionEngine';
import { BedConstructionVisualizer } from './BedConstructionVisualizer';
import { YardMaterialsBomPanel } from './YardMaterialsBomPanel';
import {
  Droplets,
  Layers,
  Mountain,
  Plus,
  ShieldCheck,
  Sprout,
  Thermometer,
  Trash2,
  Wind
} from 'lucide-react';

interface BedConstructionPanelProps {
  bed: GardenBed;
  allBeds?: GardenBed[];
  language: 'et' | 'en';
  onUpdateBed: (patch: Partial<GardenBed>) => void;
}

const STRUCTURE_OPTIONS: Array<{ id: BedStructure; labelEt: string; labelEn: string }> = [
  { id: 'ground', labelEt: 'Maapinnapeenar', labelEn: 'Ground Bed' },
  { id: 'raised', labelEt: 'Kõrgpeenar', labelEn: 'Raised Bed' },
  { id: 'mound', labelEt: 'Kühm- / vallpeenar', labelEn: 'Mounded Bed' },
  { id: 'tall', labelEt: 'Jalgadel kõrge', labelEn: 'Tall / Elevated' },
  { id: 'terraced', labelEt: 'Terrass / kontuur', labelEn: 'Terraced / Contour' },
  { id: 'perennial', labelEt: 'Püsipeenar', labelEn: 'Perennial Bed' },
  { id: 'container', labelEt: 'Konteiner / pott', labelEn: 'Container' },
  { id: 'vertical', labelEt: 'Vertikaalpeenar', labelEn: 'Vertical' }
];

const METHOD_OPTIONS: Array<{ id: GrowingMethod; labelEt: string; labelEn: string }> = [
  { id: 'standard', labelEt: 'Tavaline', labelEn: 'Standard' },
  { id: 'no-dig', labelEt: 'No-Dig (kaevamisvaba)', labelEn: 'No-Dig' },
  { id: 'hugelkultur', labelEt: 'Hügelkultur (puitkihid)', labelEn: 'Hügelkultur' },
  { id: 'square-foot', labelEt: 'Ruutjalapeenar', labelEn: 'Square-Foot' }
];

const MATERIAL_OPTIONS: Array<{ id: BedMaterial; labelEt: string; labelEn: string }> = [
  { id: 'larch', labelEt: 'Lehis', labelEn: 'Larch' },
  { id: 'wood', labelEt: 'Mänd / kuusk', labelEn: 'Timber' },
  { id: 'stone', labelEt: 'Paekivi / maakivi', labelEn: 'Stone' },
  { id: 'metal', labelEt: 'Tsinkplekk / Corten', labelEn: 'Metal' },
  { id: 'wattle', labelEt: 'Pajuoksad', labelEn: 'Wattle' },
  { id: 'soil', labelEt: 'Raamita muld', labelEn: 'Unframed Soil' },
  { id: 'polycarbonate', labelEt: 'Polükarbonaat', labelEn: 'Polycarbonate' },
  { id: 'glass', labelEt: 'Klaas', labelEn: 'Glass' }
];

const ADDABLE_LAYERS: Array<{ type: SoilLayerType; labelEt: string; labelEn: string; color: string }> = [
  { type: 'topsoil', labelEt: 'Kasvumuld', labelEn: 'Topsoil', color: '#5A4232' },
  { type: 'compost', labelEt: 'Küps kompost', labelEn: 'Mature compost', color: '#3E2D20' },
  { type: 'mulch', labelEt: 'Multš', labelEn: 'Mulch', color: '#A38258' },
  { type: 'organic', labelEt: 'Lehed / rohi', labelEn: 'Leaves / greens', color: '#6F7D43' },
  { type: 'branches', labelEt: 'Oksad ja hagu', labelEn: 'Branches & twigs', color: '#8A6744' },
  { type: 'logs', labelEt: 'Puidupalgid', labelEn: 'Hardwood logs', color: '#6B492C' },
  { type: 'cardboard', labelEt: 'Papp', labelEn: 'Cardboard', color: '#C2A378' },
  { type: 'drainage', labelEt: 'Drenaaž / kruus', labelEn: 'Drainage gravel', color: '#8E8A84' }
];

export const BedConstructionPanel: React.FC<BedConstructionPanelProps> = ({
  bed,
  allBeds,
  language,
  onUpdateBed
}) => {
  const isEn = language === 'en';
  const yardBeds = allBeds && allBeds.length > 0 ? allBeds : [bed];
  const spec = useMemo(() => resolveComposableBed(bed), [bed]);
  const volumes = useMemo(() => calculateBedVolumes(spec), [spec]);
  const insights = useMemo(() => calculateSpecializedBedInsights(spec), [spec]);

  const handleStructureChange = (nextStructure: BedStructure) => {
    const nextWallHeight =
      nextStructure === 'ground'
        ? 0
        : nextStructure === 'mound'
          ? 40
          : nextStructure === 'terraced'
            ? 55
            : Math.max(25, spec.dimensions.wallHeightCm || 35);
    const nextSoilDepth =
      nextStructure === 'perennial'
        ? Math.max(45, spec.dimensions.soilDepthCm)
        : nextStructure === 'mound'
          ? Math.max(40, spec.dimensions.soilDepthCm)
          : Math.max(25, nextWallHeight || 30);

    const nextLegacyType: GardenBed['type'] =
      bed.coverType === 'greenhouse'
        ? 'greenhouse'
        : nextStructure === 'ground' || nextStructure === 'mound' || nextStructure === 'perennial'
          ? 'inGroundBed'
          : nextStructure === 'container'
            ? 'pot'
            : 'raisedBed';

    onUpdateBed({
      type: nextLegacyType,
      structure: nextStructure,
      dimensions: {
        ...spec.dimensions,
        wallHeightCm: nextWallHeight,
        soilDepthCm: nextSoilDepth,
        legHeightCm: nextStructure === 'tall' ? spec.dimensions.legHeightCm || 50 : 0,
        moundSlopeDeg: nextStructure === 'mound' ? spec.dimensions.moundSlopeDeg || 35 : spec.dimensions.moundSlopeDeg,
        moundProfile: nextStructure === 'mound' ? spec.dimensions.moundProfile || 'trapezoid' : spec.dimensions.moundProfile
      },
      soilLayers: getDefaultSoilLayers(nextStructure, spec.growingMethod, nextSoilDepth),
      features: {
        ...spec.features,
        material:
          nextStructure === 'ground' || nextStructure === 'mound'
            ? 'soil'
            : nextStructure === 'terraced'
              ? 'stone'
              : spec.features.material === 'soil'
                ? 'larch'
                : spec.features.material,
        terraced:
          nextStructure === 'terraced'
            ? spec.features.terraced || {
                slopeDeg: 14,
                elevationDeltaCm: 60,
                terraceCount: 3,
                retainingWallMaterial: 'stone',
                waterFlowDirection: 'south'
              }
            : spec.features.terraced,
        perennial:
          nextStructure === 'perennial'
            ? spec.features.perennial || {
                plantingYear: new Date().getFullYear(),
                rootZoneRadiusCm: 50,
                rootDepthCm: 60,
                primaryCrops: ['Rabarber', 'Spargel', 'Mustsõstar']
              }
            : spec.features.perennial,
        ground:
          nextStructure === 'ground'
            ? spec.features.ground || {
                furrowCount: 4,
                furrowOrientation: 'lengthwise',
                rowSpacingCm: 35
              }
            : spec.features.ground
      }
    });
  };

  const handleMethodChange = (nextMethod: GrowingMethod) => {
    const nextDepth = nextMethod === 'hugelkultur' ? Math.max(60, spec.dimensions.soilDepthCm) : spec.dimensions.soilDepthCm;
    onUpdateBed({
      growingMethod: nextMethod,
      dimensions: {
        ...spec.dimensions,
        soilDepthCm: nextDepth,
        wallHeightCm: nextMethod === 'hugelkultur' ? Math.max(55, spec.dimensions.wallHeightCm) : spec.dimensions.wallHeightCm
      },
      soilLayers: getDefaultSoilLayers(spec.structure, nextMethod, nextDepth)
    });
  };

  const handleCoverTypeChange = (nextCover: GardenBed['coverType']) => {
    onUpdateBed({
      coverType: nextCover,
      type: nextCover === 'greenhouse' ? 'greenhouse' : bed.type === 'greenhouse' ? 'raisedBed' : bed.type,
      features: {
        ...spec.features,
        coverEnabled: nextCover !== 'none',
        coldFrame:
          nextCover === 'coldFrame'
            ? spec.features.coldFrame || {
                lidMaterial: 'polycarbonate',
                ventilationState: 'vented',
                lidOpenAngleDeg: 24,
                rearHeightCm: 48,
                frontHeightCm: 32
              }
            : undefined,
        greenhouseTunnel:
          nextCover === 'greenhouse' || nextCover === 'fleece'
            ? spec.features.greenhouseTunnel || {
                enclosureType: nextCover === 'fleece' ? 'fleece' : 'greenhouse',
                roofVentilation: true,
                interiorPathCm: 60,
                lightTransmissionPct: nextCover === 'fleece' ? 78 : 86
              }
            : undefined
      }
    });
  };

  const updateLayerThickness = (layerId: string, nextCm: number) => {
    const clamped = Math.max(2, Math.min(120, Math.round(nextCm)));
    const nextLayers = spec.soilLayers.map((l) => (l.id === layerId ? { ...l, thicknessCm: clamped } : l));
    const totalCm = nextLayers.reduce((s, l) => s + l.thicknessCm, 0);
    onUpdateBed({
      soilLayers: nextLayers,
      dimensions: {
        ...spec.dimensions,
        soilDepthCm: totalCm
      }
    });
  };

  const removeLayer = (layerId: string) => {
    if (spec.soilLayers.length <= 1) return;
    const nextLayers = spec.soilLayers.filter((l) => l.id !== layerId);
    const totalCm = nextLayers.reduce((s, l) => s + l.thicknessCm, 0);
    onUpdateBed({
      soilLayers: nextLayers,
      dimensions: { ...spec.dimensions, soilDepthCm: totalCm }
    });
  };

  const addLayer = (template: (typeof ADDABLE_LAYERS)[number]) => {
    const newLayer: SoilLayerSpec = {
      id: `layer_${template.type}_${Date.now().toString(36)}`,
      type: template.type,
      labelEt: template.labelEt,
      labelEn: template.labelEn,
      thicknessCm: 10,
      color: template.color
    };
    const nextLayers = [...spec.soilLayers, newLayer];
    onUpdateBed({
      soilLayers: nextLayers,
      dimensions: {
        ...spec.dimensions,
        soilDepthCm: nextLayers.reduce((s, l) => s + l.thicknessCm, 0)
      }
    });
  };

  return (
    <div data-testid="bed_construction_panel" className="flex flex-col gap-3">
      {/* 2.5D Isometric + Layered Cross-Section Visualizer */}
      <BedConstructionVisualizer spec={spec} language={language} />

      {/* Volume & Material Bill of Materials (BOM) Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div className="rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] px-3 py-2.5">
          <div className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
            {isEn ? 'Total Soil & Fill' : 'Täitemaht kokku'}
          </div>
          <div
            data-testid="construction_total_volume_liters"
            className="text-base font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] mt-0.5"
          >
            {volumes.totalVolumeLiters} L
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
            {volumes.totalVolumeM3} m³ · ~{volumes.totalBags50L} × 50L
          </div>
        </div>

        <div className="rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] px-3 py-2.5">
          <div className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
            {isEn ? 'Wall Surface' : 'Seina pindala'}
          </div>
          <div className="text-base font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] mt-0.5">
            {volumes.wallSurfaceAreaM2.toFixed(2)} m²
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
            {spec.metrics.totalPerimeterM.toFixed(1)} m × {spec.dimensions.wallHeightCm} cm
          </div>
        </div>

        <div className="rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] px-3 py-2.5">
          <div className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
            {isEn ? 'Thermal Boost' : 'Soojuskaitse'}
          </div>
          <div className="text-base font-bold font-mono tabular-nums text-[var(--kulv-primary,#385A40)] mt-0.5">
            +{insights.thermalBoostC.toFixed(1)} °C
          </div>
          <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
            {insights.seasonExtensionWeeks > 0
              ? isEn
                ? `+${insights.seasonExtensionWeeks} wks season`
                : `+${insights.seasonExtensionWeeks} näd. hooaega`
              : isEn
                ? 'Open-air baseline'
                : 'Avamaa tase'}
          </div>
        </div>

        <div className="rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] px-3 py-2.5">
          <div className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
            {isEn ? 'Drainage' : 'Kuivendus'}
          </div>
          <div className="text-xs font-bold text-[var(--kulv-text,#2A2E24)] mt-1">
            {isEn ? insights.drainageLabelEn : insights.drainageLabelEt}
          </div>
        </div>
      </div>

      {/* Composable Architecture Selectors: Structure + Growing Method + Material + Cover */}
      <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-3.5 flex flex-col gap-3.5">
        <div>
          <div className="text-xs font-bold text-[var(--kulv-text,#2A2E24)] mb-1.5">
            {isEn ? 'Bed Structure' : 'Peenra konstruktsioon'}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {STRUCTURE_OPTIONS.map((opt) => {
              const active = spec.structure === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`structure_opt_${opt.id}`}
                  onClick={() => handleStructureChange(opt.id)}
                  className={`px-2.5 py-2 min-h-[44px] rounded-lg text-xs font-semibold border cursor-pointer text-left transition-colors truncate ${
                    active
                      ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                      : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)]'
                  }`}
                >
                  {isEn ? opt.labelEn : opt.labelEt}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2.5 border-t border-[var(--kulv-border,#C9BFA9)]/50">
          <div>
            <div className="text-xs font-bold text-[var(--kulv-text,#2A2E24)] mb-1.5">
              {isEn ? 'Growing Method' : 'Kasvatusmeetod'}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {METHOD_OPTIONS.map((opt) => {
                const active = spec.growingMethod === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`method_opt_${opt.id}`}
                    onClick={() => handleMethodChange(opt.id)}
                    className={`px-2.5 py-2 min-h-[44px] rounded-lg text-xs font-semibold border cursor-pointer transition-colors truncate ${
                      active
                        ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                        : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)]'
                    }`}
                  >
                    {isEn ? opt.labelEn : opt.labelEt}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <div>
              <label className="block text-xs font-bold text-[var(--kulv-text,#2A2E24)] mb-1">
                {isEn ? 'Wall Material & Protective Cover' : 'Seinamaterjal ja kaitsekate'}
              </label>
              <div className="grid grid-cols-2 gap-2">
                <select
                  aria-label={isEn ? 'Wall material' : 'Seinamaterjal'}
                  value={spec.features.material || 'larch'}
                  onChange={(e) =>
                    onUpdateBed({
                      features: { ...spec.features, material: e.target.value as BedMaterial }
                    })
                  }
                  className="px-2.5 py-2 min-h-[44px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)]"
                >
                  {MATERIAL_OPTIONS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {isEn ? m.labelEn : m.labelEt}
                    </option>
                  ))}
                </select>

                <select
                  aria-label={isEn ? 'Protective cover' : 'Kaitsekate'}
                  data-testid="construction_cover_select"
                  value={spec.coverType}
                  onChange={(e) => handleCoverTypeChange(e.target.value as GardenBed['coverType'])}
                  className="px-2.5 py-2 min-h-[44px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)]"
                >
                  <option value="none">{isEn ? 'No cover (Open)' : 'Katteta (avamaa)'}</option>
                  <option value="coldFrame">{isEn ? 'Cold Frame lid' : 'Külmraam (kaanega)'}</option>
                  <option value="greenhouse">{isEn ? 'Greenhouse / Tunnel' : 'Kasvuhoone / tunnel'}</option>
                  <option value="fleece">{isEn ? 'Frost fleece' : 'Katteloor'}</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-3 flex-wrap pt-0.5">
              <label className="inline-flex items-center gap-2 min-h-[44px] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(spec.features.irrigationEnabled)}
                  onChange={(e) =>
                    onUpdateBed({
                      features: { ...spec.features, irrigationEnabled: e.target.checked }
                    })
                  }
                  className="w-4 h-4 accent-[var(--kulv-primary,#4F6B45)]"
                />
                <Droplets size={14} className="text-[#2B7A9E]" aria-hidden="true" />
                <span>{isEn ? 'Drip / Soaker Irrigation' : 'Tilk- / imbkastmine'}</span>
              </label>

              <div className="flex items-center gap-1.5 text-xs">
                <span className="font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                  {isEn ? 'Wall H:' : 'Sein:'}
                </span>
                <input
                  type="number"
                  min="0"
                  max="150"
                  step="5"
                  value={spec.dimensions.wallHeightCm}
                  onChange={(e) =>
                    onUpdateBed({
                      dimensions: {
                        ...spec.dimensions,
                        wallHeightCm: Math.max(0, parseInt(e.target.value, 10) || 0)
                      }
                    })
                  }
                  className="w-16 px-2 py-1.5 min-h-[44px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] font-mono tabular-nums text-xs text-[var(--kulv-text,#2A2E24)]"
                />
                <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">cm</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Specialized Bed Profile Controls (Cold Frame, Greenhouse, Mound, Ground, Terraced, Perennial) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {/* Soil & Hügelkultur Layer Stack Editor */}
        <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-3 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
              <Layers size={14} aria-hidden="true" />
              {isEn ? 'Soil & Organic Layer Stack' : 'Mulla- ja täitekihtide arvutus'}
            </span>
            <button
              type="button"
              onClick={() =>
                onUpdateBed({
                  soilLayers: getDefaultSoilLayers(spec.structure, spec.growingMethod, spec.dimensions.soilDepthCm)
                })
              }
              className="text-[11px] font-semibold text-[var(--kulv-primary,#385A40)] bg-transparent border-none cursor-pointer"
            >
              {isEn ? 'Reset layers' : 'Taasta vaikekihid'}
            </button>
          </div>

          <div className="flex flex-col divide-y divide-[var(--kulv-border,#C9BFA9)]/50">
            {volumes.layerBreakdown.map(({ layer, volumeLiters, volumeM3 }) => (
              <div
                key={layer.id}
                className="flex items-center justify-between gap-2 py-2 first:pt-0.5 last:pb-0.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-3.5 h-3.5 rounded-sm shrink-0 border border-black/15"
                    style={{ backgroundColor: layer.color }}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)] truncate">
                      {isEn ? layer.labelEn : layer.labelEt}
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                      {volumeLiters} L · {volumeM3} m³
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <input
                    type="number"
                    min="2"
                    max="100"
                    step="1"
                    aria-label={`${isEn ? layer.labelEn : layer.labelEt} cm`}
                    value={layer.thicknessCm}
                    onChange={(e) => updateLayerThickness(layer.id, parseInt(e.target.value, 10) || 2)}
                    className="w-16 px-2 py-1.5 min-h-[44px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] font-mono tabular-nums text-xs text-right text-[var(--kulv-text,#2A2E24)]"
                  />
                  <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">cm</span>
                  {spec.soilLayers.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeLayer(layer.id)}
                      aria-label={isEn ? 'Remove layer' : 'Eemalda kiht'}
                      className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-[var(--kulv-danger-text,#8C1D18)] bg-transparent border-none cursor-pointer"
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-[var(--kulv-border,#C9BFA9)]/50">
            <span className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
              {isEn ? 'Add layer:' : 'Lisa kiht:'}
            </span>
            {ADDABLE_LAYERS.slice(0, 6).map((tpl) => (
              <button
                key={tpl.type}
                type="button"
                onClick={() => addLayer(tpl)}
                className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[44px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[11px] font-semibold text-[var(--kulv-text,#2A2E24)] whitespace-nowrap shrink-0 cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              >
                <Plus size={11} aria-hidden="true" />
                <span>{isEn ? tpl.labelEn : tpl.labelEt}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Specialized Profile Parameters + Agronomic Notes */}
        <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-3 flex flex-col gap-3">
          {/* Ground Bed Furrow Controls */}
          {spec.structure === 'ground' && spec.features.ground && (
            <div className="flex flex-col gap-2">
              <div className="text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                {isEn ? 'Ground Bed Furrows & Rows' : 'Maapinnapeenra vaod ja istutusread'}
              </div>
              <div className="grid grid-cols-3 gap-2">
                <label className="text-[11px] flex flex-col gap-1">
                  <span className="text-[var(--kulv-text-muted,#5F675A)]">{isEn ? 'Furrows' : 'Vagude arv'}</span>
                  <input
                    type="number"
                    min="1"
                    max="20"
                    value={spec.features.ground.furrowCount}
                    onChange={(e) =>
                      onUpdateBed({
                        features: {
                          ...spec.features,
                          ground: { ...spec.features.ground!, furrowCount: Math.max(1, parseInt(e.target.value, 10) || 1) }
                        }
                      })
                    }
                    className="px-2 py-1.5 rounded border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] font-mono tabular-nums text-xs min-h-[44px]"
                  />
                </label>
                <label className="text-[11px] flex flex-col gap-1">
                  <span className="text-[var(--kulv-text-muted,#5F675A)]">{isEn ? 'Row step (cm)' : 'Reavahe (cm)'}</span>
                  <input
                    type="number"
                    min="15"
                    max="120"
                    step="5"
                    value={spec.features.ground.rowSpacingCm}
                    onChange={(e) =>
                      onUpdateBed({
                        features: {
                          ...spec.features,
                          ground: { ...spec.features.ground!, rowSpacingCm: Math.max(15, parseInt(e.target.value, 10) || 35) }
                        }
                      })
                    }
                    className="px-2 py-1.5 rounded border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] font-mono tabular-nums text-xs min-h-[44px]"
                  />
                </label>
                <label className="text-[11px] flex flex-col gap-1">
                  <span className="text-[var(--kulv-text-muted,#5F675A)]">{isEn ? 'Direction' : 'Suund'}</span>
                  <select
                    value={spec.features.ground.furrowOrientation}
                    onChange={(e) =>
                      onUpdateBed({
                        features: {
                          ...spec.features,
                          ground: {
                            ...spec.features.ground!,
                            furrowOrientation: e.target.value as 'lengthwise' | 'crosswise'
                          }
                        }
                      })
                    }
                    className="px-2 py-1.5 rounded border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-xs min-h-[44px]"
                  >
                    <option value="lengthwise">{isEn ? 'Lengthwise' : 'Pikisuunas'}</option>
                    <option value="crosswise">{isEn ? 'Crosswise' : 'Ristisuunas'}</option>
                  </select>
                </label>
              </div>
            </div>
          )}

          {/* Mounded Bed Profile Controls */}
          {spec.structure === 'mound' && (
            <div className="flex flex-col gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                <Mountain size={14} aria-hidden="true" />
                {isEn ? 'Mound Slope & Cross-Section Profile' : 'Kühm- / vallpeenra profiil ja nõlv'}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[11px] flex flex-col gap-1">
                  <span className="text-[var(--kulv-text-muted,#5F675A)]">{isEn ? 'Profile shape' : 'Profiili kuju'}</span>
                  <select
                    value={spec.dimensions.moundProfile || 'trapezoid'}
                    onChange={(e) =>
                      onUpdateBed({
                        dimensions: { ...spec.dimensions, moundProfile: e.target.value as 'trapezoid' | 'dome' }
                      })
                    }
                    className="px-2 py-1.5 rounded border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-xs min-h-[44px]"
                  >
                    <option value="trapezoid">{isEn ? 'Trapezoid (flat crown)' : 'Trapets (tasane hari)'}</option>
                    <option value="dome">{isEn ? 'Rounded dome' : 'Kaarjas kühm'}</option>
                  </select>
                </label>
                <label className="text-[11px] flex flex-col gap-1">
                  <span className="text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? `Side slope (${spec.dimensions.moundSlopeDeg ?? 35}°)` : `Nõlva nurk (${spec.dimensions.moundSlopeDeg ?? 35}°)`}
                  </span>
                  <input
                    type="range"
                    min="20"
                    max="55"
                    step="5"
                    value={spec.dimensions.moundSlopeDeg ?? 35}
                    onChange={(e) =>
                      onUpdateBed({
                        dimensions: { ...spec.dimensions, moundSlopeDeg: parseInt(e.target.value, 10) }
                      })
                    }
                    className="accent-[var(--kulv-primary,#4F6B45)]"
                  />
                </label>
              </div>
            </div>
          )}

          {/* Cold Frame Spec Controls */}
          {(spec.features.coldFrame || spec.coverType === 'coldFrame') && (
            <div className="flex flex-col gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                <Thermometer size={14} aria-hidden="true" />
                {isEn ? 'Cold Frame Lid & Ventilation' : 'Külmraami kaas ja ventilatsioon'}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[11px] flex flex-col gap-1">
                  <span className="text-[var(--kulv-text-muted,#5F675A)]">{isEn ? 'Lid glazing' : 'Kaane materjal'}</span>
                  <select
                    value={spec.features.coldFrame?.lidMaterial || 'polycarbonate'}
                    onChange={(e) =>
                      onUpdateBed({
                        features: {
                          ...spec.features,
                          coldFrame: {
                            ...(spec.features.coldFrame || {
                              ventilationState: 'vented',
                              lidOpenAngleDeg: 22,
                              rearHeightCm: 48,
                              frontHeightCm: 32
                            }),
                            lidMaterial: e.target.value as 'polycarbonate' | 'glass' | 'acrylic'
                          }
                        }
                      })
                    }
                    className="px-2 py-1.5 rounded border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-xs min-h-[44px]"
                  >
                    <option value="polycarbonate">{isEn ? 'Twin-wall polycarbonate' : 'Kihtplastik (polükarbonaat)'}</option>
                    <option value="glass">{isEn ? 'Tempered glass' : 'Klaas'}</option>
                    <option value="acrylic">{isEn ? 'Acrylic sheet' : 'Akrüülklaas'}</option>
                  </select>
                </label>

                <label className="text-[11px] flex flex-col gap-1">
                  <span className="text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn
                      ? `Lid opening (${spec.features.coldFrame?.lidOpenAngleDeg ?? 22}°)`
                      : `Kaane avatus (${spec.features.coldFrame?.lidOpenAngleDeg ?? 22}°)`}
                  </span>
                  <input
                    type="range"
                    min="0"
                    max="75"
                    step="5"
                    value={spec.features.coldFrame?.lidOpenAngleDeg ?? 22}
                    onChange={(e) => {
                      const angle = parseInt(e.target.value, 10);
                      const ventState = angle === 0 ? 'closed' : angle < 40 ? 'vented' : 'open';
                      onUpdateBed({
                        features: {
                          ...spec.features,
                          coldFrame: {
                            ...(spec.features.coldFrame || {
                              lidMaterial: 'polycarbonate',
                              rearHeightCm: 48,
                              frontHeightCm: 32
                            }),
                            lidOpenAngleDeg: angle,
                            ventilationState: ventState
                          }
                        }
                      });
                    }}
                    className="accent-[var(--kulv-primary,#4F6B45)]"
                  />
                </label>
              </div>
            </div>
          )}

          {/* Greenhouse / Tunnel Spec Controls */}
          {(spec.features.greenhouseTunnel || spec.coverType === 'greenhouse' || spec.coverType === 'fleece') && (
            <div className="flex flex-col gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                <Wind size={14} aria-hidden="true" />
                {isEn ? 'Greenhouse / Tunnel Specs' : 'Kasvuhoone / tunnelpeenra parameetrid'}
              </div>
              <div className="grid grid-cols-3 gap-2">
                <label className="text-[11px] flex flex-col gap-1">
                  <span className="text-[var(--kulv-text-muted,#5F675A)]">{isEn ? 'Enclosure' : 'Katte tüüp'}</span>
                  <select
                    value={spec.features.greenhouseTunnel?.enclosureType || 'greenhouse'}
                    onChange={(e) =>
                      onUpdateBed({
                        features: {
                          ...spec.features,
                          greenhouseTunnel: {
                            ...(spec.features.greenhouseTunnel || {
                              roofVentilation: true,
                              interiorPathCm: 60,
                              lightTransmissionPct: 86
                            }),
                            enclosureType: e.target.value as 'greenhouse' | 'polytunnel' | 'fleece'
                          }
                        }
                      })
                    }
                    className="px-2 py-1.5 rounded border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-xs min-h-[44px]"
                  >
                    <option value="greenhouse">{isEn ? 'Greenhouse' : 'Kasvuhoone'}</option>
                    <option value="polytunnel">{isEn ? 'Polytunnel' : 'Polütunnel'}</option>
                    <option value="fleece">{isEn ? 'Frost fleece' : 'Katteloor'}</option>
                  </select>
                </label>
                <label className="text-[11px] flex flex-col gap-1">
                  <span className="text-[var(--kulv-text-muted,#5F675A)]">{isEn ? 'Light (%)' : 'Valgus (%)'}</span>
                  <input
                    type="number"
                    min="50"
                    max="98"
                    value={spec.features.greenhouseTunnel?.lightTransmissionPct ?? 86}
                    onChange={(e) =>
                      onUpdateBed({
                        features: {
                          ...spec.features,
                          greenhouseTunnel: {
                            ...(spec.features.greenhouseTunnel || {
                              enclosureType: 'greenhouse',
                              roofVentilation: true,
                              interiorPathCm: 60
                            }),
                            lightTransmissionPct: Math.max(50, Math.min(98, parseInt(e.target.value, 10) || 86))
                          }
                        }
                      })
                    }
                    className="px-2 py-1.5 rounded border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] font-mono tabular-nums text-xs min-h-[44px]"
                  />
                </label>
                <label className="text-[11px] flex flex-col gap-1">
                  <span className="text-[var(--kulv-text-muted,#5F675A)]">{isEn ? 'Path (cm)' : 'Käigutee (cm)'}</span>
                  <input
                    type="number"
                    min="0"
                    max="150"
                    step="5"
                    value={spec.features.greenhouseTunnel?.interiorPathCm ?? 60}
                    onChange={(e) =>
                      onUpdateBed({
                        features: {
                          ...spec.features,
                          greenhouseTunnel: {
                            ...(spec.features.greenhouseTunnel || {
                              enclosureType: 'greenhouse',
                              roofVentilation: true,
                              lightTransmissionPct: 86
                            }),
                            interiorPathCm: Math.max(0, parseInt(e.target.value, 10) || 60)
                          }
                        }
                      })
                    }
                    className="px-2 py-1.5 rounded border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] font-mono tabular-nums text-xs min-h-[44px]"
                  />
                </label>
              </div>
            </div>
          )}

          {/* Terraced / Contour Controls */}
          {spec.structure === 'terraced' && spec.features.terraced && (
            <div className="flex flex-col gap-2">
              <div className="text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                {isEn ? 'Terraced Slope & Retaining Walls' : 'Terrassi kalle, tugiseinad ja veevool'}
              </div>
              <div className="grid grid-cols-3 gap-2">
                <label className="text-[11px] flex flex-col gap-1">
                  <span className="text-[var(--kulv-text-muted,#5F675A)]">{isEn ? 'Slope (°)' : 'Kalle (°)'}</span>
                  <input
                    type="number"
                    min="2"
                    max="40"
                    value={spec.features.terraced.slopeDeg}
                    onChange={(e) =>
                      onUpdateBed({
                        features: {
                          ...spec.features,
                          terraced: { ...spec.features.terraced!, slopeDeg: Math.max(2, parseInt(e.target.value, 10) || 14) }
                        }
                      })
                    }
                    className="px-2 py-1.5 rounded border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] font-mono tabular-nums text-xs min-h-[44px]"
                  />
                </label>
                <label className="text-[11px] flex flex-col gap-1">
                  <span className="text-[var(--kulv-text-muted,#5F675A)]">{isEn ? 'Rise (cm)' : 'Kõrgusvahe (cm)'}</span>
                  <input
                    type="number"
                    min="15"
                    max="250"
                    step="5"
                    value={spec.features.terraced.elevationDeltaCm}
                    onChange={(e) =>
                      onUpdateBed({
                        features: {
                          ...spec.features,
                          terraced: {
                            ...spec.features.terraced!,
                            elevationDeltaCm: Math.max(15, parseInt(e.target.value, 10) || 60)
                          }
                        }
                      })
                    }
                    className="px-2 py-1.5 rounded border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] font-mono tabular-nums text-xs min-h-[44px]"
                  />
                </label>
                <label className="text-[11px] flex flex-col gap-1">
                  <span className="text-[var(--kulv-text-muted,#5F675A)]">{isEn ? 'Water flow' : 'Veevool'}</span>
                  <select
                    value={spec.features.terraced.waterFlowDirection}
                    onChange={(e) =>
                      onUpdateBed({
                        features: {
                          ...spec.features,
                          terraced: {
                            ...spec.features.terraced!,
                            waterFlowDirection: e.target.value as AccessSide
                          }
                        }
                      })
                    }
                    className="px-2 py-1.5 rounded border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-xs min-h-[44px]"
                  >
                    <option value="south">{isEn ? 'South' : 'Lõuna'}</option>
                    <option value="north">{isEn ? 'North' : 'Põhi'}</option>
                    <option value="east">{isEn ? 'East' : 'Ida'}</option>
                    <option value="west">{isEn ? 'West' : 'Lääs'}</option>
                  </select>
                </label>
              </div>
            </div>
          )}

          {/* Perennial Bed Controls */}
          {spec.structure === 'perennial' && spec.features.perennial && (
            <div className="flex flex-col gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                <Sprout size={14} aria-hidden="true" />
                {isEn
                  ? `Perennial Bed · Plant Age: ${insights.perennialAgeYears ?? 0} yrs`
                  : `Püsipeenar · Taimede vanus: ${insights.perennialAgeYears ?? 0} a`}
              </div>
              <div className="grid grid-cols-3 gap-2">
                <label className="text-[11px] flex flex-col gap-1">
                  <span className="text-[var(--kulv-text-muted,#5F675A)]">{isEn ? 'Planted year' : 'Istutusaasta'}</span>
                  <input
                    type="number"
                    min="1995"
                    max="2040"
                    value={spec.features.perennial.plantingYear}
                    onChange={(e) =>
                      onUpdateBed({
                        features: {
                          ...spec.features,
                          perennial: {
                            ...spec.features.perennial!,
                            plantingYear: parseInt(e.target.value, 10) || new Date().getFullYear()
                          }
                        }
                      })
                    }
                    className="px-2 py-1.5 rounded border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] font-mono tabular-nums text-xs min-h-[44px]"
                  />
                </label>
                <label className="text-[11px] flex flex-col gap-1">
                  <span className="text-[var(--kulv-text-muted,#5F675A)]">{isEn ? 'Root R (cm)' : 'Juureala R (cm)'}</span>
                  <input
                    type="number"
                    min="15"
                    max="150"
                    step="5"
                    value={spec.features.perennial.rootZoneRadiusCm}
                    onChange={(e) =>
                      onUpdateBed({
                        features: {
                          ...spec.features,
                          perennial: {
                            ...spec.features.perennial!,
                            rootZoneRadiusCm: Math.max(15, parseInt(e.target.value, 10) || 45)
                          }
                        }
                      })
                    }
                    className="px-2 py-1.5 rounded border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] font-mono tabular-nums text-xs min-h-[44px]"
                  />
                </label>
                <label className="text-[11px] flex flex-col gap-1">
                  <span className="text-[var(--kulv-text-muted,#5F675A)]">{isEn ? 'Root depth' : 'Juuresügavus'}</span>
                  <input
                    type="number"
                    min="20"
                    max="150"
                    step="5"
                    value={spec.features.perennial.rootDepthCm}
                    onChange={(e) =>
                      onUpdateBed({
                        features: {
                          ...spec.features,
                          perennial: {
                            ...spec.features.perennial!,
                            rootDepthCm: Math.max(20, parseInt(e.target.value, 10) || 55)
                          }
                        }
                      })
                    }
                    className="px-2 py-1.5 rounded border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] font-mono tabular-nums text-xs min-h-[44px]"
                  />
                </label>
              </div>
            </div>
          )}

          {/* Structure-Aware Agronomic Guidance */}
          <div className="pt-2.5 border-t border-[var(--kulv-border,#C9BFA9)]/50 flex flex-col gap-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--kulv-primary,#385A40)]">
              <ShieldCheck size={14} aria-hidden="true" />
              <span>{isEn ? 'Construction & Agronomy Notes' : 'Konstruktsiooni ja agronoomia soovitused'}</span>
            </div>
            {(isEn ? insights.agronomicNotesEn : insights.agronomicNotesEt).length > 0 ? (
              <ul className="m-0 pl-4 text-xs text-[var(--kulv-text,#2A2E24)] space-y-1.5 leading-relaxed">
                {(isEn ? insights.agronomicNotesEn : insights.agronomicNotesEt).map((note, idx) => (
                  <li key={idx}>{note}</li>
                ))}
              </ul>
            ) : (
              <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
                {isEn
                  ? 'Standard timber raised bed with balanced drainage. Add compost top-dressing each spring.'
                  : 'Klassikaline kõrgpeenar tasakaalus kuivendusega. Lisa igal kevadel pealmine kompostikiht.'}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Unified Current-Bed & Yard-Wide Materials & Soil Shopping List (BOM) */}
      <YardMaterialsBomPanel activeBed={bed} allBeds={yardBeds} language={language} />
    </div>
  );
};
