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
import { BotanicalPlantIcon } from '../../icons/BotanicalPlantIcon';
import { AlertDetailList, StatusDisplay, familyDisplayName } from './RotationAuditPrimitives';

export interface RotationDesktopTableProps {
  visibleBeds: BedRotationAudit[];
  pastYears: number[];
  selectedYear: number;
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

export const RotationDesktopTable: React.FC<RotationDesktopTableProps> = ({
  visibleBeds,
  pastYears,
  selectedYear,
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
    <div className="hidden lg:block rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-xs text-[var(--kulv-text-muted,#5F675A)]">
              <th scope="col" className="py-3 px-4 font-semibold w-[220px]">
                {isEn ? 'Bed & Status' : 'Peenar ja olek'}
              </th>
              {pastYears.map((yr) => (
                <th scope="col" key={yr} className="py-3 px-3 font-mono tabular-nums font-semibold">
                  {yr}
                </th>
              ))}
              <th
                scope="col"
                className="py-3 px-3 font-mono tabular-nums font-bold text-[var(--kulv-text,#2A2E24)]"
              >
                {selectedYear} · {isEn ? 'Active' : 'Aktiivne'}
              </th>
              <th
                scope="col"
                className="py-3 px-3 font-mono tabular-nums font-bold text-[var(--kulv-primary,#4F6B45)] min-w-[230px]"
              >
                {nextYear} · {isEn ? 'Next Season' : 'Järgmine hooaeg'}
              </th>
              <th scope="col" className="py-3 px-4 text-right font-semibold w-[160px]">
                {isEn ? 'Actions' : 'Tegevused'}
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-[var(--kulv-border,#C9BFA9)]">
            {visibleBeds.map((bedAudit) => {
              const isExpanded = Boolean(expandedBedIds[bedAudit.bedId]);
              const topRec = bedAudit.recommendations[0];
              const alertCount = bedAudit.alerts.length;
              const waveCount = waveCountByBed.get(bedAudit.bedId) || 0;

              return (
                <React.Fragment key={bedAudit.bedId}>
                  <tr
                    data-testid={`rotation_row_${bedAudit.bedId}`}
                    className="align-top hover:bg-[var(--kulv-bg,#FAF6ED)]/60 transition-colors"
                  >
                    {/* Bed & Status */}
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-sm text-[var(--kulv-text,#2A2E24)]">
                        {bedAudit.bedName}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                        {bedAudit.isGreenhouse
                          ? isEn
                            ? 'Greenhouse'
                            : 'Kasvuhoone'
                          : isEn
                            ? 'Open ground'
                            : 'Avamaa'}
                        {' · '}
                        <span className="font-mono tabular-nums">
                          {bedAudit.historyYearsCount} {isEn ? 'yr hist' : 'a ajalugu'}
                        </span>
                        {waveCount > 0 && (
                          <>
                            {' · '}
                            <span
                              data-testid={`rotation_waves_${bedAudit.bedId}`}
                              className="font-mono tabular-nums"
                            >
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
                      <div className="mt-1.5">
                        <StatusDisplay status={bedAudit.status} isEn={isEn} />
                      </div>
                      {alertCount > 0 && (
                        <button
                          type="button"
                          data-testid={`rotation_toggle_alerts_${bedAudit.bedId}`}
                          aria-expanded={isExpanded}
                          onClick={() => onToggleBedAlerts(bedAudit.bedId)}
                          className="mt-2 min-h-[44px] px-2 -ml-2 rounded-lg bg-transparent border-none text-xs font-semibold text-[var(--kulv-primary,#4F6B45)] inline-flex items-center gap-1 cursor-pointer hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                        >
                          {isExpanded ? (
                            <ChevronUp size={14} aria-hidden="true" />
                          ) : (
                            <ChevronDown size={14} aria-hidden="true" />
                          )}
                          <span>
                            {isEn
                              ? `Details (${alertCount})`
                              : `Selgitus (${alertCount})`}
                          </span>
                        </button>
                      )}
                    </td>

                    {/* Past 3 Years */}
                    {pastYears.map((yr) => {
                      const cell = bedAudit.yearTimeline.find((c) => c.year === yr);
                      const hasCrops = Boolean(cell && cell.crops.length > 0);
                      return (
                        <td key={yr} className="py-3.5 px-3">
                          <button
                            type="button"
                            data-testid={`rotation_past_cell_${bedAudit.bedId}_${yr}`}
                            onClick={() => onOpenHistoryEditor(bedAudit.bedId, yr)}
                            className="w-full min-h-[44px] text-left px-2.5 py-2 -mx-1 rounded-lg bg-transparent border border-transparent hover:border-[var(--kulv-border,#C9BFA9)] hover:bg-[var(--kulv-surface,#FFFDF8)] inline-flex items-center cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                          >
                            {hasCrops && cell ? (
                              <div className="space-y-0.5">
                                <div className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                                  {cell.crops
                                    .map((c) => (isEn ? c.plantNameEn || c.plantName : c.plantName))
                                    .slice(0, 2)
                                    .join(', ')}
                                  {cell.crops.length > 2 ? ` +${cell.crops.length - 2}` : ''}
                                </div>
                                <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                                  {cell.families.map((f) => familyDisplayName(f, isEn)).join(' · ')}
                                </div>
                              </div>
                            ) : (
                              <span className="text-xs font-medium text-[var(--kulv-text-muted,#5F675A)] whitespace-nowrap">
                                + {isEn ? 'Log' : 'Lisa'}
                              </span>
                            )}
                          </button>
                        </td>
                      );
                    })}

                    {/* Active Season */}
                    <td className="py-3.5 px-3 bg-[var(--kulv-bg,#FAF6ED)]/40">
                      {bedAudit.activeCrops.length > 0 ? (
                        <div className="space-y-0.5">
                          <div className="text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                            {bedAudit.activeCrops
                              .map((c) => (isEn ? c.plantNameEn || c.plantName : c.plantName))
                              .slice(0, 3)
                              .join(', ')}
                            {bedAudit.activeCrops.length > 3
                              ? ` +${bedAudit.activeCrops.length - 3}`
                              : ''}
                          </div>
                          <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                            {bedAudit.activeFamilies
                              .map((f) => familyDisplayName(f, isEn))
                              .join(' · ')}
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs text-[var(--kulv-text-muted,#5F675A)]">
                          {isEn ? 'Unplanted' : 'Istutamata'}
                        </span>
                      )}
                    </td>

                    {/* Next Season Planned or Top Suggestion */}
                    <td className="py-3.5 px-3">
                      {bedAudit.nextPlannedCrops.length > 0 && (
                        <div className="mb-2 pb-2 border-b border-[var(--kulv-border,#C9BFA9)]/60">
                          <div className="text-[11px] font-semibold text-[var(--kulv-primary,#4F6B45)]">
                            {isEn ? `Planned (${nextYear})` : `Planeeritud (${nextYear})`}
                          </div>
                          <div
                            data-testid={`rotation_planned_next_${bedAudit.bedId}`}
                            className="text-xs font-bold text-[var(--kulv-text,#2A2E24)] mt-0.5"
                          >
                            {bedAudit.nextPlannedCrops
                              .map((c) => (isEn ? c.plantNameEn || c.plantName : c.plantName))
                              .join(', ')}
                          </div>
                        </div>
                      )}

                      {topRec && (
                        <div className="space-y-1.5">
                          <div className="text-xs">
                            <span className="text-[var(--kulv-text-muted,#5F675A)]">
                              {isEn ? 'Best next: ' : 'Parim järgmine: '}
                            </span>
                            <strong className="text-[var(--kulv-text,#2A2E24)]">
                              {isEn ? topRec.familyNameEn : topRec.familyNameEt}
                            </strong>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {topRec.plants.slice(0, 2).map((plant) => {
                              const label = isEn ? plant.nameEn || plant.name : plant.name;
                              return (
                                <button
                                  key={plant.id}
                                  type="button"
                                  data-testid={`rotation_plan_next_${bedAudit.bedId}_${plant.id}`}
                                  onClick={() => onPlanNextSeasonCrop(bedAudit, plant)}
                                  className="min-h-[44px] px-2.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)] hover:text-[var(--kulv-primary,#4F6B45)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                                >
                                  <BotanicalPlantIcon
                                    plantId={plant.id}
                                    plantName={plant.name}
                                    plantIcon={plant.icon}
                                    size={16}
                                  />
                                  <span>{label}</span>
                                  <Plus size={12} aria-hidden="true" />
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex flex-col items-end gap-1.5">
                        <button
                          type="button"
                          data-testid={`rotation_edit_history_${bedAudit.bedId}`}
                          onClick={() => onOpenHistoryEditor(bedAudit.bedId)}
                          className="min-h-[44px] px-3 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                        >
                          <History size={13} aria-hidden="true" />
                          <span>{isEn ? 'Edit History' : 'Muuda ajalugu'}</span>
                        </button>
                        {onOpenBedDesigner && (
                          <button
                            type="button"
                            onClick={() => onOpenBedDesigner(bedAudit.bedId)}
                            className="min-h-[44px] px-3 rounded-lg border-none bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-primary,#4F6B45)] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                          >
                            <Grid size={13} aria-hidden="true" />
                            <span>{isEn ? 'Design Bed' : 'Kujunda peenar'}</span>
                          </button>
                        )}
                        {onAskAdvisor && (
                          <button
                            type="button"
                            data-testid={`rotation_ask_advisor_${bedAudit.bedId}`}
                            onClick={() => onAskAdvisor(bedAudit)}
                            className="min-h-[44px] px-3 rounded-lg border-none bg-transparent text-[var(--kulv-primary,#4F6B45)] hover:underline text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                          >
                            <Compass size={13} aria-hidden="true" />
                            <span>{isEn ? 'Ask Advisor' : 'Küsi nõustajalt'}</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>

                  {isExpanded && (
                    <tr className="bg-[var(--kulv-bg,#FAF6ED)]">
                      <td colSpan={7} className="px-5 py-4">
                        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                          <div>
                            <h3 className="m-0 mb-2 text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                              {isEn
                                ? `Agronomic Audit (${selectedYear})`
                                : `Agronoomiline kontroll (${selectedYear})`}
                            </h3>
                            <AlertDetailList alerts={bedAudit.alerts} isEn={isEn} />
                          </div>

                          <div className="border-t xl:border-t-0 xl:border-l border-[var(--kulv-border,#C9BFA9)] pt-4 xl:pt-0 xl:pl-5">
                            <h3 className="m-0 mb-2 text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                              {isEn
                                ? `Ranked ${nextYear} Rotation Options`
                                : `${nextYear}. a parimad külvikorra valikud`}
                            </h3>
                            <ul className="m-0 p-0 list-none divide-y divide-[var(--kulv-border,#C9BFA9)]/60">
                              {bedAudit.recommendations.map((rec) => (
                                <li key={rec.family} className="py-2 first:pt-0 last:pb-0 space-y-1">
                                  <div className="text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                                    {isEn ? rec.familyNameEn : rec.familyNameEt}
                                    <span className="font-normal text-[var(--kulv-text-muted,#5F675A)]">
                                      {' · '}
                                      {rec.safeBreakClear
                                        ? isEn
                                          ? 'Break clear'
                                          : 'Puhkeaeg täis'
                                        : isEn
                                          ? 'Break short'
                                          : 'Paus liiga lühike'}
                                    </span>
                                  </div>
                                  <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)]">
                                    {isEn ? rec.reasonEn : rec.reasonEt}
                                  </p>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
