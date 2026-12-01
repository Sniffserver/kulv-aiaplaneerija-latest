import React from 'react';
import { GardenBed, Plant } from '../../../types';
import {
  BedCapacityEstimate,
  BedSpacingAnalysis,
  calculateBedCapacity,
  resolveCropCanopyProfile
} from '../../../logic/bedDesignerEngine';
import { Ruler, AlertTriangle, CheckCircle2, Info } from 'lucide-react';

interface BedCapacitySpacingPanelProps {
  bed: GardenBed;
  selectedPlant: Plant | null;
  spacingAnalysis: BedSpacingAnalysis;
  language: 'et' | 'en';
}

export const BedCapacitySpacingPanel: React.FC<BedCapacitySpacingPanelProps> = ({
  bed,
  selectedPlant,
  spacingAnalysis,
  language
}) => {
  const capacity: BedCapacityEstimate | null = React.useMemo(() => {
    if (!selectedPlant) return null;
    return calculateBedCapacity(bed, selectedPlant);
  }, [bed, selectedPlant]);

  const canopyProfile = React.useMemo(
    () => (selectedPlant ? resolveCropCanopyProfile(selectedPlant) : null),
    [selectedPlant]
  );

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
          <div className="flex items-center gap-2 text-xs text-[var(--kulv-primary-strong,#243D2B)] bg-[var(--kulv-surface-muted,#EFE6D4)] rounded-lg px-3 py-2">
            <CheckCircle2 size={14} aria-hidden="true" className="shrink-0" />
            <span>
              {spacingAnalysis.nodes.length === 0
                ? language === 'en'
                  ? 'No plants placed yet. Add crops to inspect spacing clearance.'
                  : 'Peenras pole veel taimi. Istuta taimi, et näha vahekauguste analüüsi.'
                : language === 'en'
                  ? `All ${spacingAnalysis.nodes.length} plants respect recommended spacing within ${spacingAnalysis.tolerancePct}% canopy tolerance.`
                  : `Kõik ${spacingAnalysis.nodes.length} taime järgivad soovituslikku vahekaugust (${spacingAnalysis.tolerancePct}% võrakontakti varuga).`}
            </span>
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            {spacingAnalysis.overlaps.map((ov) => (
              <div
                key={`${ov.idA}_${ov.idB}`}
                className="flex items-start gap-2 rounded-lg border border-[var(--kulv-danger,#B85C33)]/35 bg-[var(--kulv-accent-soft,#F3D8C2)]/60 px-2.5 py-2 text-xs text-[var(--kulv-danger-text,#8C1D18)]"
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

      {/* Transparent Capacity Calculator for Selected Crop */}
      {capacity && selectedPlant && (
        <div
          data-testid="bed_capacity_calculator"
          className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-3.5 flex flex-col gap-3"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h4 className="m-0 text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                {language === 'en'
                  ? `Bed Capacity Calculator: ${selectedPlant.name}`
                  : `Peenra mahutavuse kalkulaator: ${selectedPlant.name}`}
              </h4>
              <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] font-mono tabular-nums mt-0.5">
                {language === 'en' ? 'In-row' : 'Taimede vahe'}: {capacity.spacingCm} cm ·{' '}
                {language === 'en' ? 'Row spacing' : 'Reavahe'}: {capacity.rowSpacingCm} cm ·{' '}
                {language === 'en' ? 'Edge margin' : 'Servavaru'}: {capacity.edgeMarginCm} cm
              </div>
            </div>
            {canopyProfile && (
              <span className="text-[11px] font-semibold text-[var(--kulv-primary-strong,#243D2B)]">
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

          {/* 3-column transparent formula strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div className="rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 p-2.5">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-[var(--kulv-text-muted,#5F675A)]">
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

            <div className="rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 p-2.5">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-[var(--kulv-text-muted,#5F675A)]">
                {language === 'en' ? 'Intensive Staggered' : 'Intensiivne kolmnurk'}
              </div>
              <div className="text-lg font-bold font-mono tabular-nums text-[var(--kulv-primary-strong,#243D2B)] mt-0.5">
                {capacity.staggered.totalPlants}{' '}
                <span className="text-xs font-normal text-[var(--kulv-text-muted,#5F675A)]">
                  {language === 'en' ? 'plants' : 'taime'}
                </span>
              </div>
              <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                {capacity.staggered.rowCount} {language === 'en' ? 'rows' : 'rida'} · {capacity.staggered.densityPerSqm}/m²
              </div>
            </div>

            <div className="rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 p-2.5">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-[var(--kulv-text-muted,#5F675A)]">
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

          {/* Explicit horticultural assumptions */}
          <div className="rounded-lg bg-[var(--kulv-surface-muted,#EFE6D4)]/50 p-2.5 flex flex-col gap-1">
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
