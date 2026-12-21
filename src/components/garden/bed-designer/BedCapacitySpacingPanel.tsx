import React, { useMemo, useState } from 'react';
import { BedPlantingCell, GardenBed, Plant, SeasonWave, SeasonWaveFilter } from '../../../types';
import {
  BedCapacityEstimate,
  BedSpacingAnalysis,
  calculateBedCapacity,
  resolveCropCanopyProfile
} from '../../../logic/bedDesignerEngine';
import {
  generateSmartRowPlantings,
  SmartRowFillMode,
  SmartRowPattern
} from '../../../logic/bedRowPlantingEngine';
import { Ruler, AlertTriangle, CheckCircle2, Info, Rows3, RotateCcw } from 'lucide-react';
import { getLocalizedPlantName } from '../../../logic/plantDisplayName';

interface BedCapacitySpacingPanelProps {
  bed: GardenBed;
  allPlants?: Plant[];
  selectedPlant: Plant | null;
  spacingAnalysis: BedSpacingAnalysis;
  activeWave?: SeasonWaveFilter;
  onApplySmartRowFill?: (
    plantings: BedPlantingCell[],
    summaryText: string,
    targetWave: SeasonWave
  ) => void;
  canUndo?: boolean;
  onUndo?: () => void;
  language: 'et' | 'en';
}

export const BedCapacitySpacingPanel: React.FC<BedCapacitySpacingPanelProps> = ({
  bed,
  allPlants = [],
  selectedPlant,
  spacingAnalysis,
  activeWave = 'all',
  onApplySmartRowFill,
  canUndo = false,
  onUndo,
  language
}) => {
  const [rowPattern, setRowPattern] = useState<SmartRowPattern>('orthogonal');
  const [fillMode, setFillMode] = useState<SmartRowFillMode>('open-soil');

  const targetWave: SeasonWave = activeWave === 'all' ? 'summer' : activeWave;

  const capacity: BedCapacityEstimate | null = useMemo(() => {
    if (!selectedPlant) return null;
    return calculateBedCapacity(bed, selectedPlant);
  }, [bed, selectedPlant]);

  const canopyProfile = useMemo(
    () => (selectedPlant ? resolveCropCanopyProfile(selectedPlant) : null),
    [selectedPlant]
  );

  const rowPreview = useMemo(() => {
    if (!selectedPlant) return null;
    return generateSmartRowPlantings({
      bed,
      plant: selectedPlant,
      pattern: rowPattern,
      targetWave,
      fillMode,
      existingPlantings: bed.plantings,
      allPlants
    });
  }, [bed, selectedPlant, rowPattern, targetWave, fillMode, allPlants]);

  const waveName =
    targetWave === 'spring'
      ? language === 'en'
        ? 'Spring'
        : 'Kevad'
      : targetWave === 'autumn'
        ? language === 'en'
          ? 'Autumn'
          : 'Sügis'
        : language === 'en'
          ? 'Summer'
          : 'Suvi';

  const selectedPlantLabel = getLocalizedPlantName(selectedPlant, language);

  const handleApplyRowFill = () => {
    if (!rowPreview || !selectedPlant || !onApplySmartRowFill || rowPreview.addedCount === 0) return;
    const summary =
      language === 'en'
        ? `Added ${rowPreview.addedCount} ${selectedPlantLabel} in ${rowPreview.rowCount} row(s) (${waveName} wave)`
        : `Lisati ${rowPreview.addedCount} × ${selectedPlantLabel} (${rowPreview.rowCount} rida, ${waveName.toLowerCase()}e laine)`;
    onApplySmartRowFill(rowPreview.allPlantings, summary, targetWave);
  };

  return (
    <div data-testid="bed_capacity_spacing_panel" className="flex flex-col gap-3">
      {/* Live Bed Spacing & Crowding Diagnostics */}
      <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-3.5 flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
            <Ruler size={15} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
            <span>
              {language === 'en' ? 'Live Spacing & Canopy Utilization' : 'Taimede vahekaugus ja pinna täituvus'}
            </span>
          </div>
          <span className="text-xs font-mono tabular-nums font-semibold text-[var(--kulv-text-muted,#5F675A)]">
            {spacingAnalysis.nodes.length} {language === 'en' ? 'placed' : 'taime'} · {spacingAnalysis.utilizationPct}%{' '}
            {language === 'en' ? 'canopy fill' : 'võratäituvus'} ({spacingAnalysis.footprintAreaSqm} /{' '}
            {spacingAnalysis.dimensions.areaSqm} m²)
          </span>
        </div>

        {spacingAnalysis.overlaps.length === 0 ? (
          <div className="flex items-center gap-2 text-xs text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] bg-[var(--kulv-surface-muted,#EFE6D4)] rounded-lg px-3 py-2">
            <CheckCircle2 size={14} aria-hidden="true" className="shrink-0" />
            <span>
              {spacingAnalysis.nodes.length === 0
                ? language === 'en'
                  ? 'No plants placed yet. Add crops to inspect spacing clearance.'
                  : 'Peenras pole veel taimi. Istuta taimi, et näha vahekauguste analüüsi.'
                : language === 'en'
                  ? spacingAnalysis.nodes.length === 1
                    ? `1 plant respects recommended spacing within ${spacingAnalysis.tolerancePct}% canopy tolerance.`
                    : `All ${spacingAnalysis.nodes.length} plants respect recommended spacing within ${spacingAnalysis.tolerancePct}% canopy tolerance.`
                  : spacingAnalysis.nodes.length === 1
                    ? `1 taim järgib soovituslikku vahekaugust (${spacingAnalysis.tolerancePct}% võrakontakti varuga).`
                    : `Kõik ${spacingAnalysis.nodes.length} taime järgivad soovituslikku vahekaugust (${spacingAnalysis.tolerancePct}% võrakontakti varuga).`}
            </span>
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            {spacingAnalysis.overlaps.map((ov) => (
              <div
                key={`${ov.idA}_${ov.idB}`}
                className="flex items-start gap-2 rounded-lg border border-[var(--kulv-danger,#B85C33)]/35 bg-[var(--kulv-accent-soft,#F3D8C2)]/60 px-2.5 py-2 text-xs text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5]"
              >
                <AlertTriangle size={14} aria-hidden="true" className="shrink-0 mt-0.5" />
                <span className="tabular-nums">
                  {language === 'en' ? ov.explanationEn : ov.explanationEt}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Explicit spacing assumptions */}
        <ul className="m-0 pl-4 text-[11px] text-[var(--kulv-text-muted,#5F675A)] flex flex-col gap-1">
          {(language === 'en' ? spacingAnalysis.assumptionsEn : spacingAnalysis.assumptionsEt).map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
      </div>

      {/* Transparent Capacity Calculator & Smart Row Fill for Selected Crop */}
      {capacity && selectedPlant && (
        <div
          data-testid="bed_capacity_calculator"
          className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-3.5 flex flex-col gap-3"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h3 className="m-0 text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                {language === 'en'
                  ? `Bed Capacity & Smart Row Fill: ${selectedPlantLabel}`
                  : `Peenra mahutavus ja nutikas ridaistutus: ${selectedPlantLabel}`}
              </h3>
              <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] font-mono tabular-nums mt-0.5">
                {language === 'en' ? 'In-row' : 'Taimede vahe'}: {capacity.spacingCm} cm ·{' '}
                {language === 'en' ? 'Row spacing' : 'Reavahe'}: {capacity.rowSpacingCm} cm ·{' '}
                {language === 'en' ? 'Edge margin' : 'Servavaru'}: {capacity.edgeMarginCm} cm
              </div>
            </div>
            {canopyProfile && (
              <span className="text-[11px] font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                {canopyProfile.tier === 'tall'
                  ? language === 'en'
                    ? `Tall (~${canopyProfile.estimatedHeightCm} cm)`
                    : `Kõrge (~${canopyProfile.estimatedHeightCm} cm)`
                  : canopyProfile.tier === 'medium'
                    ? language === 'en'
                      ? `Medium (~${canopyProfile.estimatedHeightCm} cm)`
                      : `Keskmine (~${canopyProfile.estimatedHeightCm} cm)`
                    : language === 'en'
                      ? `Low (~${canopyProfile.estimatedHeightCm} cm)`
                      : `Madal (~${canopyProfile.estimatedHeightCm} cm)`}
              </span>
            )}
          </div>

          {/* 3-column transparent formula strip (clean single-elevation hairline dividers) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div className="rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/50 p-2.5">
              <div className="text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                {language === 'en' ? 'Orthogonal Rows' : 'Klassikaline ridaistutus'}
              </div>
              <div className="text-lg font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] mt-0.5">
                {capacity.orthogonal.totalPlants}{' '}
                <span className="text-xs font-normal text-[var(--kulv-text-muted,#5F675A)]">
                  {language === 'en' ? 'plants' : 'taime'}
                </span>
              </div>
              <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                {capacity.orthogonal.formula} · {capacity.orthogonal.densityPerSqm}/m²
              </div>
            </div>

            <div className="rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/50 p-2.5">
              <div className="text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                {language === 'en' ? 'Intensive Staggered' : 'Intensiivne kolmnurk'}
              </div>
              <div className="text-lg font-bold font-mono tabular-nums text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] mt-0.5">
                {capacity.staggered.totalPlants}{' '}
                <span className="text-xs font-normal text-[var(--kulv-text-muted,#5F675A)]">
                  {language === 'en' ? 'plants' : 'taime'}
                </span>
              </div>
              <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                {capacity.staggered.rowCount} {language === 'en' ? 'rows' : 'rida'} · {capacity.staggered.densityPerSqm}/m²
              </div>
            </div>

            <div className="rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/50 p-2.5">
              <div className="text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                {language === 'en' ? '50 cm Grid Blocks' : '50 cm ruudustik'}
              </div>
              <div className="text-lg font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] mt-0.5">
                {capacity.gridBlock.plantsPerCell}
                <span className="text-xs font-normal text-[var(--kulv-text-muted,#5F675A)]">
                  /{language === 'en' ? 'cell' : 'lahter'}
                </span>
              </div>
              <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                {capacity.gridBlock.totalCells} {language === 'en' ? 'cells' : 'lahtrit'} → {capacity.gridBlock.totalPlants}
              </div>
            </div>
          </div>

          {/* Interactive Shape-Aware Smart Row Fill Action Bar */}
          {onApplySmartRowFill && rowPreview && (
            <div
              data-testid="smart_row_fill_bar"
              className="pt-3 border-t border-[var(--kulv-border,#C9BFA9)]/70 flex flex-col gap-2.5"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 flex-wrap">
                  <div
                    role="group"
                    aria-label={language === 'en' ? 'Row planting pattern' : 'Ridaistutuse muster'}
                    className="inline-flex rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] p-0.5"
                  >
                    <button
                      type="button"
                      data-testid="smart_row_pattern_orthogonal"
                      aria-pressed={rowPattern === 'orthogonal'}
                      onClick={() => setRowPattern('orthogonal')}
                      className={`px-2.5 py-1.5 min-h-[44px] sm:min-h-[36px] rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border-none ${
                        rowPattern === 'orthogonal'
                          ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                          : 'bg-transparent text-[var(--kulv-text,#2A2E24)]'
                      }`}
                    >
                      {language === 'en' ? 'Orthogonal Rows' : 'Sirged read'}
                    </button>
                    <button
                      type="button"
                      data-testid="smart_row_pattern_staggered"
                      aria-pressed={rowPattern === 'staggered'}
                      onClick={() => setRowPattern('staggered')}
                      className={`px-2.5 py-1.5 min-h-[44px] sm:min-h-[36px] rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border-none ${
                        rowPattern === 'staggered'
                          ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                          : 'bg-transparent text-[var(--kulv-text,#2A2E24)]'
                      }`}
                    >
                      {language === 'en' ? 'Staggered' : 'Kolmnurk'}
                    </button>
                  </div>

                  <div
                    role="group"
                    aria-label={language === 'en' ? 'Fill behavior' : 'Täitmise viis'}
                    className="inline-flex rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] p-0.5"
                  >
                    <button
                      type="button"
                      data-testid="smart_row_mode_open"
                      aria-pressed={fillMode === 'open-soil'}
                      onClick={() => setFillMode('open-soil')}
                      className={`px-2.5 py-1.5 min-h-[44px] sm:min-h-[36px] rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border-none ${
                        fillMode === 'open-soil'
                          ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                          : 'bg-transparent text-[var(--kulv-text,#2A2E24)]'
                      }`}
                    >
                      {language === 'en' ? 'Open Soil' : 'Vaba pind'}
                    </button>
                    <button
                      type="button"
                      data-testid="smart_row_mode_replace"
                      aria-pressed={fillMode === 'replace-wave'}
                      onClick={() => setFillMode('replace-wave')}
                      className={`px-2.5 py-1.5 min-h-[44px] sm:min-h-[36px] rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border-none ${
                        fillMode === 'replace-wave'
                          ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                          : 'bg-transparent text-[var(--kulv-text,#2A2E24)]'
                      }`}
                    >
                      {language === 'en' ? 'Replace Wave' : 'Asenda laine'}
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {canUndo && onUndo && (
                    <button
                      type="button"
                      data-testid="smart_row_undo_btn"
                      onClick={onUndo}
                      className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] sm:min-h-[38px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <RotateCcw size={13} aria-hidden="true" />
                      <span>{language === 'en' ? 'Undo' : 'Võta tagasi'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    data-testid="smart_row_fill_apply_btn"
                    disabled={rowPreview.addedCount === 0}
                    onClick={handleApplyRowFill}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] sm:min-h-[38px] rounded-lg border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    <Rows3 size={14} aria-hidden="true" />
                    <span>
                      {language === 'en'
                        ? `Fill ${waveName} (${rowPreview.addedCount})`
                        : `Täida ${waveName} (${rowPreview.addedCount})`}
                    </span>
                  </button>
                </div>
              </div>

              <div
                data-testid="smart_row_preview_summary"
                className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]"
              >
                {rowPreview.addedCount > 0
                  ? language === 'en'
                    ? `${rowPreview.rowCount} rows · ${rowPreview.addedCount} plants inside usable soil (${rowPreview.densityPerSqm}/m²)${
                        rowPreview.alignedToFurrows ? ' · aligned to ground furrows' : ''
                      }${
                        rowPreview.skippedOutsideShape > 0
                          ? ` · ${rowPreview.skippedOutsideShape} outside shape/cutout skipped`
                          : ''
                      }`
                    : `${rowPreview.rowCount} rida · ${rowPreview.addedCount} taime peenra sisealal (${rowPreview.densityPerSqm}/m²)${
                        rowPreview.alignedToFurrows ? ' · joondatud maapinnapeenra vagudega' : ''
                      }${
                        rowPreview.skippedOutsideShape > 0
                          ? ` · ${rowPreview.skippedOutsideShape} väljaspool kuju/ava välistatud`
                          : ''
                      }`
                  : language === 'en'
                    ? 'Active wave soil is already filled — switch to Replace Wave or select another wave.'
                    : 'Aktiivse laine vaba pind on juba täidetud — vali „Asenda laine“ või teine hooajalaine.'}
              </div>
            </div>
          )}

          {/* Explicit horticultural assumptions */}
          <div className="pt-2.5 border-t border-[var(--kulv-border,#C9BFA9)]/60 flex flex-col gap-1">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--kulv-text,#2A2E24)]">
              <Info size={13} aria-hidden="true" className="text-[var(--kulv-primary,#4F6B45)]" />
              <span>{language === 'en' ? 'Horticultural Assumptions' : 'Aianduslikud eeldused'}</span>
            </div>
            <ul className="m-0 pl-4 text-[11px] text-[var(--kulv-text-muted,#5F675A)] flex flex-col gap-0.5">
              {(language === 'en' ? capacity.assumptionsEn : capacity.assumptionsEt).map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};
