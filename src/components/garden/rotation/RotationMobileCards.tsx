import React from 'react';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  Grid,
  History,
  Plus
} from 'lucide-react';
import type { Plant } from '../../../types';
import type { BedRotationAudit } from '../../../logic/yardRotationAuditEngine';
import { AlertDetailList, StatusDisplay, familyDisplayName } from './RotationAuditPrimitives';

export interface RotationMobileCardsProps {
  visibleBeds: BedRotationAudit[];
  nextYear: number;
  isEn: boolean;
  expandedBedIds: Record<string, boolean>;
  waveCountByBed: Map<string, number>;
  onToggleBedAlerts: (bedId: string) => void;
  onOpenHistoryEditor: (bedId: string, year?: number) => void;
  onPlanNextSeasonCrop: (bedAudit: BedRotationAudit, plant: Plant) => void;
  onOpenBedDesigner?: (bedId: string) => void;
  onAskAdvisor?: (bedAudit: BedRotationAudit) => void;
}

export const RotationMobileCards: React.FC<RotationMobileCardsProps> = ({
  visibleBeds,
  nextYear,
  isEn,
  expandedBedIds,
  waveCountByBed,
  onToggleBedAlerts,
  onOpenHistoryEditor,
  onPlanNextSeasonCrop,
  onOpenBedDesigner,
  onAskAdvisor
}) => {
  return (
    <div className="lg:hidden rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] divide-y divide-[var(--kulv-border,#C9BFA9)]">
      {visibleBeds.map((bedAudit) => {
        const isExpanded = Boolean(expandedBedIds[bedAudit.bedId]);
        const topRec = bedAudit.recommendations[0];
        const alertCount = bedAudit.alerts.length;
        const waveCount = waveCountByBed.get(bedAudit.bedId) || 0;

        return (
          <article
            key={bedAudit.bedId}
            data-testid={`rotation_mobile_card_${bedAudit.bedId}`}
            className="p-4 space-y-3"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="m-0 text-base font-bold font-serif-display text-[var(--kulv-text,#2A2E24)] truncate">
                  {bedAudit.bedName}
                </h3>
                <div className="text-xs text-[var(--kulv-text-muted,#5F675A)] mt-0.5">
                  {bedAudit.isGreenhouse
                    ? isEn
                      ? 'Greenhouse'
                      : 'Kasvuhoone'
                    : isEn
                      ? 'Open ground'
                      : 'Avamaa'}
                  {' · '}
                  <span className="font-mono tabular-nums">
                    {bedAudit.historyYearsCount} {isEn ? 'prior yr(s)' : 'varasemat a'}
                  </span>
                  {waveCount > 0 && (
                    <>
                      {' · '}
                      <span className="font-mono tabular-nums">
                        {waveCount}{' '}
                        {isEn
                          ? waveCount === 1
                            ? 'wave'
                            : 'waves'
                          : waveCount === 1
                            ? 'laine'
                            : 'lainet'}
                      </span>
                    </>
                  )}
                </div>
              </div>
              <StatusDisplay status={bedAudit.status} isEn={isEn} />
            </div>

            {/* Compact 5-year chronological grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {bedAudit.yearTimeline.map((cell) => {
                const isPast = cell.kind === 'past';
                const isActive = cell.kind === 'active';
                const primaryText =
                  cell.crops.length > 0
                    ? cell.crops
                        .map((c) => (isEn ? c.plantNameEn || c.plantName : c.plantName))
                        .slice(0, 2)
                        .join(', ')
                    : isPast
                      ? isEn
                        ? '+ Log past'
                        : '+ Lisa ajalugu'
                      : isActive
                        ? isEn
                          ? 'Unplanted'
                          : 'Istutamata'
                        : isEn
                          ? 'Open slot'
                          : 'Planeerimata';

                const inner = (
                  <>
                    <div className="flex items-center justify-between gap-1 text-[11px] font-mono tabular-nums">
                      <span
                        className={
                          isActive
                            ? 'font-bold text-[var(--kulv-primary,#4F6B45)]'
                            : 'font-semibold text-[var(--kulv-text-muted,#5F675A)]'
                        }
                      >
                        {cell.year}
                      </span>
                      {isActive && (
                        <span className="font-sans text-[10px] font-semibold text-[var(--kulv-primary,#4F6B45)]">
                          {isEn ? 'Now' : 'Praegu'}
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-xs font-semibold text-[var(--kulv-text,#2A2E24)] truncate">
                      {primaryText}
                    </div>
                    {cell.families.length > 0 && (
                      <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] truncate">
                        {familyDisplayName(cell.families[0], isEn)}
                      </div>
                    )}
                  </>
                );

                if (isPast) {
                  return (
                    <button
                      key={cell.year}
                      type="button"
                      onClick={() => onOpenHistoryEditor(bedAudit.bedId, cell.year)}
                      className="min-h-[56px] p-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-left cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                    >
                      {inner}
                    </button>
                  );
                }

                return (
                  <div
                    key={cell.year}
                    data-testid={
                      cell.kind === 'next' ? `rotation_mobile_next_${bedAudit.bedId}` : undefined
                    }
                    className={`min-h-[56px] p-2.5 rounded-xl border ${
                      isActive
                        ? 'border-[var(--kulv-primary,#4F6B45)]/50 bg-[var(--kulv-primary,#4F6B45)]/8'
                        : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)]'
                    }`}
                  >
                    {inner}
                  </div>
                );
              })}
            </div>

            {/* Next Season Suggestion & 1-Tap Schedule */}
            {topRec && (
              <div className="pt-2 border-t border-[var(--kulv-border,#C9BFA9)]/60 space-y-2">
                <div className="text-xs text-[var(--kulv-text,#2A2E24)]">
                  <span className="text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? `Best for ${nextYear}: ` : `Parim ${nextYear}. aastaks: `}
                  </span>
                  <strong>{isEn ? topRec.familyNameEn : topRec.familyNameEt}</strong>
                </div>
                <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
                  {isEn ? topRec.reasonEn : topRec.reasonEt}
                </p>
                <div className="flex flex-wrap gap-2">
                  {topRec.plants.slice(0, 2).map((plant) => {
                    const label = isEn ? plant.nameEn || plant.name : plant.name;
                    return (
                      <button
                        key={plant.id}
                        type="button"
                        data-testid={`rotation_mobile_plan_${bedAudit.bedId}_${plant.id}`}
                        onClick={() => onPlanNextSeasonCrop(bedAudit, plant)}
                        className="min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                      >
                        <Plus size={14} aria-hidden="true" />
                        <span>
                          {isEn ? `Plan ${label}` : `Planeeri ${label}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Expandable Alerts */}
            {alertCount > 0 && (
              <div className="pt-1">
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  data-testid={`rotation_mobile_alerts_${bedAudit.bedId}`}
                  onClick={() => onToggleBedAlerts(bedAudit.bedId)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] flex items-center justify-between cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                >
                  <span>
                    {isEn
                      ? `Agronomic alerts & evidence (${alertCount})`
                      : `Agronoomilised hoiatused ja selgitus (${alertCount})`}
                  </span>
                  {isExpanded ? (
                    <ChevronUp size={16} aria-hidden="true" />
                  ) : (
                    <ChevronDown size={16} aria-hidden="true" />
                  )}
                </button>
                {isExpanded && (
                  <div className="mt-2.5 p-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)]">
                    <AlertDetailList alerts={bedAudit.alerts} isEn={isEn} />
                  </div>
                )}
              </div>
            )}

            {/* Touch Action Row */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                data-testid={`rotation_mobile_edit_history_${bedAudit.bedId}`}
                onClick={() => onOpenHistoryEditor(bedAudit.bedId)}
                className="flex-1 min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              >
                <History size={14} aria-hidden="true" />
                <span>{isEn ? 'Edit History' : 'Muuda ajalugu'}</span>
              </button>
              {onOpenBedDesigner && (
                <button
                  type="button"
                  onClick={() => onOpenBedDesigner(bedAudit.bedId)}
                  className="flex-1 min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                >
                  <Grid size={14} aria-hidden="true" />
                  <span>{isEn ? 'Design Bed' : 'Kujunda peenar'}</span>
                </button>
              )}
              {onAskAdvisor && (
                <button
                  type="button"
                  data-testid={`rotation_mobile_ask_advisor_${bedAudit.bedId}`}
                  onClick={() => onAskAdvisor(bedAudit)}
                  className="flex-1 min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-primary,#4F6B45)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                >
                  <Compass size={14} aria-hidden="true" />
                  <span>{isEn ? 'Ask Advisor' : 'Küsi nõustajalt'}</span>
                </button>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
};
