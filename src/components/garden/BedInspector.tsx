import React from 'react';
import { Sheet } from '../ui/Sheet';
import { Button, PrimaryButton } from '../ui/Button';
import { GardenEntity, GardenBed, Plant } from '../../types';
import {
  RotateCw,
  Lock,
  Unlock,
  Trash2,
  Sprout,
  FlaskConical,
  Grid,
  Sun,
  Compass
} from 'lucide-react';
import { BotanicalPlantIcon } from '../icons/BotanicalPlantIcon';
import { YardPresetArtwork } from './YardPresetArtwork';
import {
  SolarEngine,
  SunExposureHeatmap,
  SolarSeasonPresetId
} from '../../logic/solarEngine';
import { getProvenanceLabel } from '../../logic/nordicProvenance';
import { calculateBedVolumes, resolveComposableBed } from '../../logic/bedConstructionEngine';
import { resolvePlantingWave } from '../../logic/bedRowPlantingEngine';
import { resolvePlantDisplayName } from '../../logic/plantDisplayName';
import { formatDimensionsM, formatLocaleNumber } from '../../i18n/localeFormat';

export interface BedInspectorProps {
  isOpen: boolean;
  onClose: () => void;
  entity: GardenEntity | null;
  bed?: GardenBed | null;
  plants?: Plant[];
  sunHeatmap?: SunExposureHeatmap | null;
  solarSeasonId?: SolarSeasonPresetId;
  solarZoneAbbr?: string;
  onOpenBedDetail?: (bedId: string) => void;
  onOpenSoilRecipes?: (dims: { widthM: number; lengthM: number; heightM: number; label?: string }) => void;
  onAskAdvisor?: (opts: { initialPrompt: string; focusBedId?: string }) => void;
  onRotate?: (id: string, deg: number) => void;
  onToggleLock?: (id: string) => void;
  onDelete?: (id: string) => void;
  language: 'et' | 'en';
}

export const BedInspector: React.FC<BedInspectorProps> = ({
  isOpen,
  onClose,
  entity,
  bed,
  plants = [],
  sunHeatmap = null,
  solarSeasonId = 'midsummer',
  solarZoneAbbr = 'EEST',
  onOpenBedDetail,
  onOpenSoilRecipes,
  onAskAdvisor,
  onRotate,
  onToggleLock,
  onDelete,
  language
}) => {
  if (!entity) return null;

  const isEn = language === 'en';
  const resolvedSpec = entity.category === 'bed' && bed ? resolveComposableBed(bed) : null;
  const bedVolumes = resolvedSpec ? calculateBedVolumes(resolvedSpec) : null;

  const areaM2Value = resolvedSpec ? resolvedSpec.metrics.netAreaM2 : entity.width * entity.length;
  const areaM2 = formatLocaleNumber(areaM2Value, language, 2);
  const cutoutAreaM2 = resolvedSpec ? resolvedSpec.metrics.holesAreaM2 : 0;
  const cutoutCount = resolvedSpec ? (resolvedSpec.geometry.holes || []).filter((h) => h.length >= 3).length : 0;
  const volumeM3Value = bedVolumes
    ? bedVolumes.totalVolumeM3
    : entity.width * entity.length * (entity.heightM || 0.4);
  const volumeM3 = formatLocaleNumber(volumeM3Value, language, 2);
  const volumeLiters = bedVolumes
    ? Math.round(bedVolumes.totalVolumeLiters)
    : Math.round(volumeM3Value * 1000);

  const categoryLabel = {
    bed: isEn ? 'Garden Bed' : 'Peenar',
    structure: isEn ? 'Structure' : 'Ehitis',
    tree: isEn ? 'Tree' : 'Puu',
    shrub: isEn ? 'Shrub' : 'Põõsas',
    hedge: isEn ? 'Hedge' : 'Hekk',
    path: isEn ? 'Path / Paving' : 'Tee / Sillutis',
    water: isEn ? 'Water Feature' : 'Veesilm',
    furniture: isEn ? 'Outdoor Furniture' : 'Aiamööbel'
  }[entity.category] || entity.category;

  const plantings = bed?.plantings || [];
  const exposureSummary = sunHeatmap ? SolarEngine.getEntitySunExposure(entity, sunHeatmap) : null;
  const estimatedSunHours =
    exposureSummary?.averageHours ?? bed?.calculatedSunHours ?? entity.bedData?.calculatedSunHours ?? null;

  const uniquePlantedCrops = Array.from(
    new Map(
      plantings
        .map((p) => {
          const catalogPlant = plants.find((item) => item.id === p.plantId);
          return catalogPlant ? ([catalogPlant.id, catalogPlant] as const) : null;
        })
        .filter((entry): entry is readonly [string, Plant] => entry !== null)
    ).values()
  );

  const lightEvaluations =
    entity.category === 'bed' && estimatedSunHours !== null
      ? uniquePlantedCrops.map((crop) =>
          SolarEngine.evaluatePlantLightSuitability({
            plant: crop,
            estimatedSunHours,
            seasonId: solarSeasonId,
            language,
            provenance: exposureSummary?.provenance
          })
        )
      : [];

  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      title={entity.name || (isEn ? 'Bed Inspector' : 'Peenra inspektor')}
      description={`${categoryLabel} · ${formatDimensionsM(entity.width, entity.length, language)} (${areaM2} m²)`}
      footer={
        <div className="flex items-center justify-between gap-2 w-full">
          <Button
            data-testid="inspector_delete_btn"
            variant="danger"
            size="sm"
            icon={<Trash2 size={16} />}
            onClick={() => {
              if (onDelete) onDelete(entity.id);
              onClose();
            }}
          >
            {isEn ? 'Delete' : 'Kustuta'}
          </Button>

          <Button data-testid="inspector_close_btn" variant="secondary" size="sm" onClick={onClose}>
            {isEn ? 'Close' : 'Sulge'}
          </Button>
        </div>
      }
    >
      {/* Primary Bed Action — immediately reachable without scrolling */}
      {onOpenBedDetail && (
        <PrimaryButton
          data-testid="inspector_grid_btn"
          icon={<Grid size={16} />}
          fullWidth
          onClick={() => {
            onOpenBedDetail(entity.id);
            onClose();
          }}
        >
          {language === 'en' ? 'Open Bed Cell Grid' : 'Ava peenra ruudustik'}
        </PrimaryButton>
      )}

      {/* Specimen Preview & Metrics Section */}
      <div className="kulv-herbarium-surface bg-[var(--kulv-surface-muted,#EFE6D4)]/75 p-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] flex flex-col gap-2.5">
        <div className="flex items-center gap-3 pb-2 border-b border-[var(--kulv-border,#C9BFA9)]/70">
          <YardPresetArtwork
            presetId={entity.id}
            category={entity.category}
            subType={entity.subType}
            bedType={bed?.type || entity.bedData?.type}
            structure={bed?.structure || entity.bedData?.structure}
            growingMethod={bed?.growingMethod || entity.bedData?.growingMethod}
            coverType={bed?.coverType || entity.bedData?.coverType}
            enclosureType={
              bed?.features?.greenhouseTunnel?.enclosureType ||
              entity.bedData?.features?.greenhouseTunnel?.enclosureType
            }
            shapePreset={
              (bed?.geometry?.type === 'polygon' && (bed.geometry.holes?.length || 0) > 0) ||
              (entity.bedData?.geometry?.type === 'polygon' &&
                (entity.bedData.geometry.holes?.length || 0) > 0)
                ? 'keyhole'
                : undefined
            }
            fallbackEmoji={entity.icon || '🌱'}
            size="md"
            data-testid="bed_inspector_artwork"
          />
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--kulv-text-muted,#5F675A)]">
              {isEn ? 'Specimen profile' : 'Objekti profiil'}
            </div>
            <div className="font-serif-display text-sm font-bold text-[var(--kulv-text,#2A2E24)] truncate">
              {categoryLabel}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-[var(--kulv-text-muted,#5F675A)]">
          <span>{isEn ? 'Dimensions (W × L × H)' : 'Mõõtmed (L × P × K)'}</span>
          <span className="font-mono tabular-nums font-bold text-[var(--kulv-text,#2A2E24)]">
            {formatLocaleNumber(entity.width, language)} m × {formatLocaleNumber(entity.length, language)} m ×{' '}
            {formatLocaleNumber(entity.heightM || 0.4, language)} m
          </span>
        </div>

        <div className="flex items-center justify-between text-xs text-[var(--kulv-text-muted,#5F675A)]">
          <span>
            {cutoutCount > 0
              ? isEn
                ? 'Net soil area'
                : 'Kasvupind (neto)'
              : isEn
                ? 'Area footprint'
                : 'Pindala'}
          </span>
          <span
            data-testid="inspector_net_area_value"
            className="font-mono tabular-nums font-bold text-[var(--kulv-text,#2A2E24)]"
          >
            {areaM2} m²
            {cutoutCount > 0 && ` (-${formatLocaleNumber(cutoutAreaM2, language, 2)} m²)`}
          </span>
        </div>

        <div className="flex items-center justify-between text-xs text-[var(--kulv-text-muted,#5F675A)]">
          <span>{isEn ? 'Soil volume capacity' : 'Mullamaht'}</span>
          <span
            data-testid="inspector_soil_volume_value"
            className="font-mono tabular-nums font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]"
          >
            {volumeM3} m³ ({volumeLiters.toLocaleString(isEn ? 'en-GB' : 'et-EE')} {isEn ? 'L' : 'l'})
          </span>
        </div>

        {entity.category === 'bed' && (
          <div className="flex items-center justify-between text-xs text-[var(--kulv-text-muted,#5F675A)]">
            <span>{isEn ? 'Waves (Sp · Su · Au)' : 'Lained (Ke · Su · Sü)'}</span>
            <span className="font-mono tabular-nums font-bold text-[var(--kulv-text,#2A2E24)]">
              {plantings.filter((p) => resolvePlantingWave(p) === 'spring').length} ·{' '}
              {plantings.filter((p) => resolvePlantingWave(p) === 'summer').length} ·{' '}
              {plantings.filter((p) => resolvePlantingWave(p) === 'autumn').length}
            </span>
          </div>
        )}

        <div className="flex items-center justify-between text-xs text-[var(--kulv-text-muted,#5F675A)]">
          <span>{isEn ? 'Rotation angle' : 'Pöördenurk'}</span>
          <span className="font-mono tabular-nums font-bold text-[var(--kulv-text,#2A2E24)]">{entity.rotation}°</span>
        </div>
      </div>

      {/* Seasonal Clear-Sky Light Suitability (Explicitly Modelled Estimate) */}
      {entity.category === 'bed' && estimatedSunHours !== null && (
        <div
          data-testid="inspector_light_suitability"
          className="p-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex flex-col gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
              <Sun
                size={14}
                className="text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)]"
                aria-hidden="true"
              />
              <span>{isEn ? 'Bed Light Estimate' : 'Peenra valgushinnang'}</span>
            </div>
            <span className="font-mono tabular-nums text-xs font-bold text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)]">
              ~{estimatedSunHours.toFixed(1)} h
            </span>
          </div>

          <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] leading-snug">
            <span className="font-semibold text-[var(--kulv-text,#2A2E24)]/80">
              {exposureSummary
                ? getProvenanceLabel(exposureSummary.provenance, language)
                : isEn
                  ? `Modelled estimate · Clear-sky (${solarZoneAbbr})`
                  : `Mudeldatud hinnang · Selge taevas (${solarZoneAbbr})`}
            </span>
            {' · '}
            {isEn
              ? 'Excludes cloud cover; enable Sun Heatmap to recompute with surrounding obstacles.'
              : 'Pilvisuseta geomeetriline hinnang; täpseks varjuarvutuseks lülita sisse päikesekaart.'}
          </div>

          {lightEvaluations.length > 0 && (
            <div className="flex flex-col gap-1 pt-1 border-t border-[var(--kulv-border,#C9BFA9)]/60">
              {lightEvaluations.map((ev) => (
                <div key={ev.plantId} className="flex flex-col gap-0.5 text-[11px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--kulv-text,#2A2E24)]">{ev.plantName}</span>
                    <span className="font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                      {isEn ? `Need ${ev.requiredHours}h+` : `Vajadus ${ev.requiredHours}h+`} ·{' '}
                      {ev.status === 'optimal'
                        ? isEn
                          ? 'Match'
                          : 'Sobiv'
                        : ev.status === 'borderline'
                          ? isEn
                            ? 'Borderline'
                            : 'Piiripealne'
                          : ev.status === 'too_exposed'
                            ? isEn
                              ? 'High sun'
                              : 'Väga päikseline'
                            : isEn
                              ? 'Too shaded'
                              : 'Liiga varjuline'}
                    </span>
                  </div>
                  <div className="text-[var(--kulv-text-muted,#5F675A)]">{ev.summary}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Bed Planting Inventory */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[var(--kulv-text,#2A2E24)] m-0 flex items-center gap-1.5">
            <Sprout size={16} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
            <span>{isEn ? 'Planted Crops' : 'Istutatud taimed'}</span>
          </h3>
          <span
            data-testid="bed_inspector_planting_count"
            className="font-mono tabular-nums text-xs font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]"
          >
            {plantings.length} {isEn ? 'plants' : 'taime'}
          </span>
        </div>

        {plantings.length === 0 ? (
          <div className="p-4 rounded-xl border border-dashed border-[var(--kulv-border,#C9BFA9)] text-center text-xs text-[var(--kulv-text-muted,#5F675A)] bg-[var(--kulv-surface,#FFFDF8)] flex flex-col items-center gap-2">
            <YardPresetArtwork
              variant="herb-cluster"
              size="md"
              data-testid="bed_inspector_empty_artwork"
              fallbackEmoji="🌿"
            />
            <span>
              {isEn
                ? 'This bed has no plantings yet. Open detail grid to place seeds.'
                : 'Selles peenras pole veel taimi. Ava ruudustik seemnete paigutamiseks.'}
            </span>
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            {plantings.map((p) => {
              const displayPlantName = resolvePlantDisplayName(p.plantId, p.plantName, plants, language);
              return (
                <div
                  key={p.id}
                  className="flex items-center justify-between p-2 rounded-lg bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <BotanicalPlantIcon plantId={p.plantId} plantName={displayPlantName} size={20} ariaHidden />
                    <span className="font-semibold text-[var(--kulv-text,#2A2E24)] truncate">{displayPlantName}</span>
                  </div>
                  <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] font-mono tabular-nums shrink-0">
                    {isEn ? 'Cell' : 'Ruut'} ({p.gridX + 1}, {p.gridY + 1})
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Quick Actions */}
      <div className="flex flex-col gap-2 pt-2">
        <h3 className="text-xs uppercase font-bold tracking-wider text-[var(--kulv-text-muted,#5F675A)] m-0">
          {isEn ? 'Actions' : 'Toimingud'}
        </h3>

        {onOpenSoilRecipes && (
          <Button
            data-testid="inspector_soil_btn"
            variant="secondary"
            icon={<FlaskConical size={16} />}
            fullWidth
            onClick={() => {
              onOpenSoilRecipes({
                widthM: entity.width,
                lengthM: entity.length,
                heightM: entity.heightM || 0.4,
                label: entity.name
              });
              onClose();
            }}
          >
            {language === 'en' ? 'Calculate Soil Recipe' : 'Arvuta mullasegu & retsept'}
          </Button>
        )}

        {onAskAdvisor && entity.category === 'bed' && (
          <Button
            data-testid="inspector_ask_advisor_btn"
            variant="secondary"
            icon={<Compass size={16} />}
            fullWidth
            onClick={() => {
              const cropNames = Array.from(
                new Set(plantings.map((p) => resolvePlantDisplayName(p.plantId, p.plantName, plants, language)))
              ).slice(0, 5);
              const prompt = isEn
                ? cropNames.length > 0
                  ? `Give practical Nordic care, companion, and watering tips for bed "${entity.name}" (${cropNames.join(', ')}).`
                  : `What crops and companion layout work best in my "${entity.name}" (${entity.length}×${entity.width} m) bed this season?`
                : cropNames.length > 0
                  ? `Anna praktilisi hooldus-, seltsilistaimede ja kastmissoovitusi peenrale "${entity.name}" (${cropNames.join(', ')}).`
                  : `Millised kultuurid ja seltsilistaimed sobivad sel hooajal kõige paremini peenrasse "${entity.name}" (${entity.length}×${entity.width} m)?`;
              onAskAdvisor({ initialPrompt: prompt, focusBedId: entity.id });
              onClose();
            }}
          >
            {isEn ? 'Ask Garden Advisor' : 'Küsi aianõustajalt'}
          </Button>
        )}

        <div className="grid grid-cols-2 gap-2">
          {onRotate && (
            <Button
              data-testid="inspector_rotate_btn"
              variant="secondary"
              icon={<RotateCw size={15} />}
              onClick={() => onRotate(entity.id, 90)}
            >
              {language === 'en' ? 'Rotate 90°' : 'Pööra 90°'}
            </Button>
          )}

          {onToggleLock && (
            <Button
              data-testid="inspector_lock_btn"
              variant="secondary"
              icon={entity.locked ? <Unlock size={15} /> : <Lock size={15} />}
              onClick={() => onToggleLock(entity.id)}
            >
              {entity.locked
                ? language === 'en'
                  ? 'Unlock'
                  : 'Vabasta'
                : language === 'en'
                ? 'Lock'
                : 'Lukusta'}
            </Button>
          )}
        </div>
      </div>
    </Sheet>
  );
};
