import React, { useMemo } from 'react';
import { BedPlantingCell, GardenBed, Plant } from '../../../types';
import { CompanionEngine } from '../../../logic/companionEngine';
import { getBedDimensionsCm } from '../../../logic/bedDesignerEngine';
import { isBedCmInsideUsableSoil } from '../../../logic/bedPlantingGeometry';
import { Compass } from 'lucide-react';
import { BotanicalPlantIcon } from '../../icons/BotanicalPlantIcon';

interface BedLayoutMiniGridProps {
  bed: GardenBed;
  plantings: BedPlantingCell[];
  allPlants: Plant[];
  northEdge: 'top' | 'bottom';
  title: string;
  harmonyPercentage: number;
  positivePairs: number;
  negativePairs: number;
  language: 'et' | 'en';
  testId?: string;
}

export const BedLayoutMiniGrid: React.FC<BedLayoutMiniGridProps> = ({
  bed,
  plantings,
  allPlants,
  northEdge,
  title,
  harmonyPercentage,
  positivePairs,
  negativePairs,
  language,
  testId
}) => {
  const dims = useMemo(() => getBedDimensionsCm(bed), [bed]);

  const cellMap = useMemo(() => {
    const map = new Map<string, BedPlantingCell>();
    for (const p of plantings) {
      map.set(`${p.gridX}_${p.gridY}`, p);
    }
    return map;
  }, [plantings]);

  const cellStatusMap = useMemo(() => {
    const statusMap = new Map<string, 'positive' | 'negative' | 'mixed' | 'neutral'>();
    for (const cell of plantings) {
      const synergy = CompanionEngine.getPlantedCellSynergy(cell, plantings, allPlants, language);
      statusMap.set(cell.id, synergy.status);
    }
    return statusMap;
  }, [plantings, allPlants, language]);

  const plantNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of allPlants) {
      map.set(p.id, language === 'en' && p.nameEn ? p.nameEn : p.name);
    }
    return map;
  }, [allPlants, language]);

  const harmonyColor =
    harmonyPercentage >= 80
      ? 'text-[var(--kulv-primary-strong,#243D2B)]'
      : harmonyPercentage >= 50
        ? 'text-[var(--kulv-warning-text,#7A4B00)]'
        : 'text-[var(--kulv-danger-text,#8C1D18)]';

  return (
    <div
      data-testid={testId}
      className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/35 p-3 flex flex-col gap-2"
    >
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-bold text-[var(--kulv-text,#2A2E24)]">{title}</span>
        <span className={`font-mono tabular-nums font-bold ${harmonyColor}`}>
          {harmonyPercentage}% · +{positivePairs} / -{negativePairs}
        </span>
      </div>

      {/* North edge indicator (top) */}
      {northEdge === 'top' && (
        <div className="flex items-center justify-center gap-1 text-[10px] font-mono uppercase tracking-wider text-[var(--kulv-text-muted,#5F675A)]">
          <Compass size={11} aria-hidden="true" />
          <span>{language === 'en' ? 'North · Tall canopy edge' : 'Põhi · Kõrgete taimede serv'}</span>
        </div>
      )}

      {/* Grid visualization */}
      <div
        role="img"
        aria-label={`${title}: ${plantings.length} ${language === 'en' ? 'plants' : 'taime'}, ${harmonyPercentage}% ${language === 'en' ? 'harmony' : 'koosmõju'}`}
        className="grid gap-1"
        style={{
          gridTemplateColumns: `repeat(${dims.cols}, minmax(0, 1fr))`
        }}
      >
        {Array.from({ length: dims.rows }).map((_, gridY) =>
          Array.from({ length: dims.cols }).map((__, gridX) => {
            const cx = (gridX + 0.5) * dims.cellWidthCm;
            const cy = (gridY + 0.5) * dims.cellHeightCm;
            const usable = isBedCmInsideUsableSoil(bed, cx, cy);
            const cell = cellMap.get(`${gridX}_${gridY}`);
            const status = cell ? cellStatusMap.get(cell.id) || 'neutral' : 'neutral';

            if (!usable && !cell) {
              return (
                <div
                  key={`${gridX}_${gridY}`}
                  className="aspect-square rounded border border-dashed border-[var(--kulv-border,#C9BFA9)]/40 bg-transparent"
                  aria-hidden="true"
                />
              );
            }

            const borderStyle = !cell
              ? 'border-[var(--kulv-border,#C9BFA9)]/70 bg-[var(--kulv-surface,#FFFDF8)]/60'
              : status === 'negative'
                ? 'border-[var(--kulv-danger,#B85C33)] bg-[var(--kulv-accent-soft,#F3D8C2)]/65'
                : status === 'mixed'
                  ? 'border-[var(--kulv-warning-text,#7A4B00)] bg-[var(--kulv-accent-soft,#F3D8C2)]/35'
                  : status === 'positive'
                    ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)]/70'
                    : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)]';

            const displayName = cell ? plantNameMap.get(cell.plantId) || cell.plantName : '';

            return (
              <div
                key={`${gridX}_${gridY}`}
                title={cell ? displayName : undefined}
                className={`min-h-[34px] rounded-md border flex flex-col items-center justify-center px-0.5 py-1 text-center overflow-hidden ${borderStyle}`}
              >
                {cell ? (
                  <>
                    <BotanicalPlantIcon
                      plantId={cell.plantId}
                      plantName={displayName}
                      size={18}
                    />
                    <span className="text-[9px] font-semibold leading-tight text-[var(--kulv-text,#2A2E24)] truncate w-full mt-0.5">
                      {displayName}
                    </span>
                  </>
                ) : (
                  <span className="text-[9px] text-[var(--kulv-text-muted,#5F675A)]/40">·</span>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* North edge indicator (bottom) */}
      {northEdge === 'bottom' && (
        <div className="flex items-center justify-center gap-1 text-[10px] font-mono uppercase tracking-wider text-[var(--kulv-text-muted,#5F675A)]">
          <Compass size={11} aria-hidden="true" />
          <span>{language === 'en' ? 'North · Tall canopy edge' : 'Põhi · Kõrgete taimede serv'}</span>
        </div>
      )}
    </div>
  );
};
