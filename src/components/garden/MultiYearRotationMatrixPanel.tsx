import React, { useMemo, useState } from 'react';
import { CropRotationSnapshot, GardenBed, Plant } from '../../types';
import { BedYearHistoryRecord, BotanicalFamilyId, RotationConflictAlert } from '../../types/rotation';
import { useCropRotationStore } from '../../stores/cropRotationStore';
import { BOTANICAL_FAMILY_DETAILS, CropRotationEngine } from '../../logic/cropRotationEngine';
import {
  BedRotationAudit,
  BedRotationStatus,
  buildSeasonArchivePayloads,
  buildYardRotationAudit,
  filterBedRotationAudits,
  generateYardRotationCSV,
  RotationFilterStatus
} from '../../logic/yardRotationAuditEngine';
import {
  buildTargetYearSuccessionSlots,
  NextYearRotationPlan
} from '../../logic/nextYearRotationSolver';
import { BedHistoryEditorSheet } from '../dialogs/BedHistoryEditorSheet';
import { NextYearRotationWizardDialog } from '../dialogs/NextYearRotationWizardDialog';
import { BotanicalPlantIcon } from '../icons/BotanicalPlantIcon';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Download,
  Grid,
  History,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  Sparkles,
  X
} from 'lucide-react';

export interface MultiYearRotationMatrixPanelProps {
  beds: GardenBed[];
  allPlants: Plant[];
  language: 'et' | 'en';
  focusedBedId?: string | null;
  onClearFocusedBed?: () => void;
  onOpenBedDesigner?: (bedId: string) => void;
  onOpenAddBed?: () => void;
  onAskAdvisor?: (opts: { initialPrompt: string; focusBedId?: string }) => void;
}

const PLANNING_YEARS = [2026, 2027, 2028, 2029];

function familyDisplayName(family: BotanicalFamilyId, isEn: boolean): string {
  const info = BOTANICAL_FAMILY_DETAILS[family];
  if (!info) return family;
  return isEn ? info.nameEn : info.nameEt;
}

const StatusDisplay: React.FC<{ status: BedRotationStatus; isEn: boolean }> = ({ status, isEn }) => {
  if (status === 'conflict') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#F87171] whitespace-nowrap">
        <AlertTriangle size={14} aria-hidden="true" className="shrink-0" />
        <span>{isEn ? 'Conflict' : 'Konflikt'}</span>
      </span>
    );
  }
  if (status === 'caution') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--kulv-warning-text,#92400E)] dark:text-[#FBBF24] whitespace-nowrap">
        <ShieldAlert size={14} aria-hidden="true" className="shrink-0" />
        <span>{isEn ? 'Caution' : 'Ettevaatust'}</span>
      </span>
    );
  }
  if (status === 'synergy') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] whitespace-nowrap">
        <Sparkles size={14} aria-hidden="true" className="shrink-0" />
        <span>{isEn ? 'Nitrogen boost' : 'Lämmastiku tugi'}</span>
      </span>
    );
  }
  if (status === 'no_history') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)] whitespace-nowrap">
        <History size={14} aria-hidden="true" className="shrink-0" />
        <span>{isEn ? 'No history' : 'Ajalugu puudub'}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] whitespace-nowrap">
      <CheckCircle2 size={14} aria-hidden="true" className="shrink-0" />
      <span>{isEn ? 'Safe' : 'Korras'}</span>
    </span>
  );
};

const AlertDetailList: React.FC<{ alerts: RotationConflictAlert[]; isEn: boolean }> = ({ alerts, isEn }) => {
  if (alerts.length === 0) {
    return (
      <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)]">
        {isEn
          ? 'No botanical rotation conflicts detected for this season.'
          : 'Sellel hooajal külvikorra konflikte ei ole.'}
      </p>
    );
  }

  return (
    <ul className="m-0 p-0 list-none divide-y divide-[var(--kulv-border,#C9BFA9)]/70">
      {alerts.map((alert) => {
        const isDanger = alert.severity === 'danger';
        const isWarn = alert.severity === 'warning';
        const isGood = alert.severity === 'good';
        const headingClass = isDanger
          ? 'text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#F87171]'
          : isWarn
            ? 'text-[var(--kulv-warning-text,#92400E)] dark:text-[#FBBF24]'
            : isGood
              ? 'text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)]'
              : 'text-[var(--kulv-text,#2A2E24)]';

        return (
          <li key={alert.id} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
            <div className={`text-xs font-bold flex items-center gap-1.5 ${headingClass}`}>
              {isDanger && <AlertTriangle size={13} aria-hidden="true" className="shrink-0" />}
              {isWarn && <ShieldAlert size={13} aria-hidden="true" className="shrink-0" />}
              {isGood && <Sparkles size={13} aria-hidden="true" className="shrink-0" />}
              <span>{isEn ? alert.titleEn : alert.titleEt}</span>
            </div>
            <p className="m-0 text-xs text-[var(--kulv-text,#2A2E24)] leading-relaxed">
              {isEn ? alert.messageEn : alert.messageEt}
            </p>
            <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
              <strong className="font-semibold text-[var(--kulv-text,#2A2E24)]">
                {isEn ? 'Action: ' : 'Soovitus: '}
              </strong>
              {isEn ? alert.recommendationEn : alert.recommendationEt}
            </p>
            <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
              {alert.evidence.source}
              {alert.breakYearsRequired > 0 && (
                <>
                  {' · '}
                  <span className="font-mono tabular-nums">
                    {isEn
                      ? `Min break: ${alert.breakYearsRequired} yrs`
                      : `Min paus: ${alert.breakYearsRequired} a`}
                  </span>
                </>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
};

export const MultiYearRotationMatrixPanel: React.FC<MultiYearRotationMatrixPanelProps> = ({
  beds,
  allPlants,
  language,
  focusedBedId,
  onClearFocusedBed,
  onOpenBedDesigner,
  onOpenAddBed,
  onAskAdvisor
}) => {
  const isEn = language === 'en';
  const {
    selectedYear,
    setSelectedYear,
    defaultProtection,
    successionSlots,
    historyRecords,
    setBedYearHistory,
    addSuccessionSlot,
    applyNextYearPlan,
    hydrateRotationState
  } = useCropRotationStore();

  const [statusFilter, setStatusFilter] = useState<RotationFilterStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedBedIds, setExpandedBedIds] = useState<Record<string, boolean>>({});
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [showNextYearWizard, setShowNextYearWizard] = useState(false);
  const [undoSnapshot, setUndoSnapshot] = useState<CropRotationSnapshot | null>(null);

  // History editor modal state
  const [historyEditorBedId, setHistoryEditorBedId] = useState<string | null>(null);
  const [historyEditorYear, setHistoryEditorYear] = useState<number | undefined>(undefined);

  const summary = useMemo(
    () =>
      buildYardRotationAudit({
        beds,
        allPlants,
        successionSlots,
        historyRecords,
        selectedYear
      }),
    [beds, allPlants, successionSlots, historyRecords, selectedYear]
  );

  const visibleBeds = useMemo(() => {
    const filtered = filterBedRotationAudits(summary.beds, {
      filter: statusFilter,
      query: searchQuery
    });
    if (focusedBedId) {
      const exact = filtered.filter((b) => b.bedId === focusedBedId);
      if (exact.length > 0) return exact;
    }
    return filtered;
  }, [summary.beds, statusFilter, searchQuery, focusedBedId]);

  const editorBed = useMemo(
    () => (historyEditorBedId ? beds.find((b) => b.id === historyEditorBedId) || null : null),
    [beds, historyEditorBedId]
  );

  const focusedBedName = useMemo(
    () => (focusedBedId ? beds.find((b) => b.id === focusedBedId)?.name || null : null),
    [beds, focusedBedId]
  );

  const waveCountByBed = useMemo(() => {
    const counts = new Map<string, number>();
    for (const bed of beds) {
      const waves = new Set<string>();
      for (const cell of bed.plantings || []) {
        if (cell.seasonWave) waves.add(cell.seasonWave);
      }
      for (const slot of successionSlots) {
        if (slot.bedId === bed.id && slot.year === selectedYear) {
          waves.add(slot.seasonSlot);
        }
      }
      counts.set(bed.id, waves.size);
    }
    return counts;
  }, [beds, successionSlots, selectedYear]);

  const handleAskAdvisorAboutBed = (bedAudit: BedRotationAudit) => {
    if (!onAskAdvisor) return;
    const activeNames = bedAudit.activeCrops
      .map((c) => (isEn ? c.plantNameEn || c.plantName : c.plantName))
      .slice(0, 4);
    const conflictSummary = bedAudit.alerts
      .filter((a) => a.severity === 'danger' || a.severity === 'warning')
      .map((a) => (isEn ? a.titleEn : a.titleEt))
      .slice(0, 2);
    const prompt = isEn
      ? conflictSummary.length > 0
        ? `Bed "${bedAudit.bedName}" has rotation alerts (${conflictSummary.join('; ')}) with ${activeNames.join(', ') || 'current crops'} in ${selectedYear}. What should I plant in ${summary.nextYear} and how can I rebuild soil health?`
        : `Suggest a safe ${summary.nextYear} crop rotation and succession sequence for bed "${bedAudit.bedName}" after ${activeNames.join(', ') || 'this season'} in ${selectedYear}.`
      : conflictSummary.length > 0
        ? `Peenral "${bedAudit.bedName}" on külvikorra hoiatused (${conflictSummary.join('; ')}) ${selectedYear}. a taimedega (${activeNames.join(', ') || 'praegused taimed'}). Mida istutada ${summary.nextYear}. aastal ja kuidas mulda turgutada?`
        : `Soovita ohutut ${summary.nextYear}. a külvikorda ja järelkülvi peenrale "${bedAudit.bedName}" pärast ${selectedYear}. a taimi (${activeNames.join(', ') || 'selle hooaja taimed'}).`;
    onAskAdvisor({ initialPrompt: prompt, focusBedId: bedAudit.bedId });
  };

  const toggleBedAlerts = (bedId: string) => {
    setExpandedBedIds((prev) => ({ ...prev, [bedId]: !prev[bedId] }));
  };

  const handleApplyNextYearPlan = (plan: NextYearRotationPlan, archiveSourceYear: boolean) => {
    const targetSlots = buildTargetYearSuccessionSlots(plan, allPlants, defaultProtection);
    const previousSnapshot = applyNextYearPlan({
      targetYear: plan.targetYear,
      targetSlots,
      archiveRecords: archiveSourceYear ? plan.archivePayloads : []
    });
    setUndoSnapshot(previousSnapshot);
    setShowNextYearWizard(false);
    setStatusNotice(
      isEn
        ? `Applied ${plan.targetYear} plan across ${plan.proposals.length} beds (${plan.conflictBedsCount} conflicts${archiveSourceYear && plan.archivePayloads.length > 0 ? `, archived ${plan.sourceYear}` : ''}).`
        : `Rakendati ${plan.targetYear}. aasta plaan ${plan.proposals.length} peenrale (${plan.conflictBedsCount} konflikti${archiveSourceYear && plan.archivePayloads.length > 0 ? `, ${plan.sourceYear} arhiveeritud` : ''}).`
    );
  };

  const handleUndoNextYearPlan = () => {
    if (!undoSnapshot) return;
    hydrateRotationState(undoSnapshot);
    setUndoSnapshot(null);
    setStatusNotice(
      isEn
        ? 'Restored previous rotation plan and year selection.'
        : 'Eelmine külvikorra plaan ja aasta valik taastati.'
    );
  };

  const handleOpenHistoryEditor = (bedId: string, year?: number) => {
    setHistoryEditorBedId(bedId);
    setHistoryEditorYear(year ?? selectedYear - 1);
  };

  const handleSaveYearHistory = (
    bedId: string,
    year: number,
    plantings: BedYearHistoryRecord['plantings']
  ) => {
    setBedYearHistory(bedId, year, plantings);
    const bedName = beds.find((b) => b.id === bedId)?.name || bedId;
    setStatusNotice(
      isEn
        ? `Saved ${year} history for ${bedName} (${plantings.length} crop${plantings.length === 1 ? '' : 's'}).`
        : `Salvestati ${bedName} ${year}. a ajalugu (${plantings.length} kultuur${plantings.length === 1 ? '' : 'i'}).`
    );
  };

  const handlePlanNextSeasonCrop = (bedAudit: BedRotationAudit, plant: Plant) => {
    const targetYear = summary.nextYear;
    const alreadyPlanned = bedAudit.nextPlannedCrops.some((c) => c.plantId === plant.id);
    if (alreadyPlanned) {
      const displayName = isEn ? plant.nameEn || plant.name : plant.name;
      setStatusNotice(
        isEn
          ? `${displayName} is already planned for ${bedAudit.bedName} in ${targetYear}.`
          : `${displayName} on peenrasse "${bedAudit.bedName}" ${targetYear}. aastaks juba planeeritud.`
      );
      return;
    }

    addSuccessionSlot({
      bedId: bedAudit.bedId,
      year: targetYear,
      seasonSlot: 'main_crop',
      plantId: plant.id,
      plantName: plant.name,
      plantNameEn: plant.nameEn || plant.name,
      plantIcon: plant.icon || '🌱',
      botanicalFamily: CropRotationEngine.resolveFamilyId(plant),
      guild: CropRotationEngine.resolveGuild(plant),
      sowDate: plant.optimalPlantOutDate || plant.optimalSowDateStart || '05-15',
      harvestDate: plant.optimalHarvestDate || '08-25',
      daysToMaturity: plant.daysToMaturity || 75,
      protectionType: bedAudit.isGreenhouse ? 'greenhouse' : 'none',
      notes: isEn ? 'Scheduled from Rotation Matrix suggestion' : 'Lisatud külvikorra soovitusest'
    });

    const displayName = isEn ? plant.nameEn || plant.name : plant.name;
    setStatusNotice(
      isEn
        ? `Scheduled ${displayName} for ${bedAudit.bedName} (${targetYear}).`
        : `Planeeriti ${displayName} peenrasse "${bedAudit.bedName}" (${targetYear}).`
    );
  };

  const handleArchiveActiveSeason = () => {
    const payloads = buildSeasonArchivePayloads({
      beds,
      year: selectedYear,
      successionSlots,
      allPlants
    });

    if (payloads.length === 0) {
      setStatusNotice(
        isEn
          ? `No active crops found in ${selectedYear} to archive.`
          : `${selectedYear}. aastal pole arhiveerimiseks aktiivseid kultuure.`
      );
      return;
    }

    for (const payload of payloads) {
      setBedYearHistory(payload.bedId, payload.year, payload.plantings);
    }

    setStatusNotice(
      isEn
        ? `Archived ${selectedYear} plantings into bed history for ${payloads.length} bed${payloads.length === 1 ? '' : 's'}. Ready to plan ${selectedYear + 1}.`
        : `Arhiveeriti ${selectedYear}. a istutused ${payloads.length} peenra ajalukku. Valmis planeerima ${selectedYear + 1}. hooaega.`
    );
  };

  const handlePlanAllConflictsSafeNextYear = () => {
    const targetYear = summary.nextYear;
    const conflictAudits = summary.beds.filter(
      (bedAudit) =>
        (bedAudit.status === 'conflict' || bedAudit.status === 'caution') &&
        bedAudit.recommendations.length > 0 &&
        bedAudit.recommendations[0].plants.length > 0
    );

    let scheduledCount = 0;
    for (const bedAudit of conflictAudits) {
      const topPlant = bedAudit.recommendations[0].plants[0];
      if (!topPlant) continue;
      if (bedAudit.nextPlannedCrops.some((c) => c.plantId === topPlant.id)) continue;
      addSuccessionSlot({
        bedId: bedAudit.bedId,
        year: targetYear,
        seasonSlot: 'main_crop',
        plantId: topPlant.id,
        plantName: topPlant.name,
        plantNameEn: topPlant.nameEn || topPlant.name,
        plantIcon: topPlant.icon || '',
        botanicalFamily: CropRotationEngine.resolveFamilyId(topPlant),
        guild: CropRotationEngine.resolveGuild(topPlant),
        sowDate: topPlant.optimalPlantOutDate || topPlant.optimalSowDateStart || '05-15',
        harvestDate: topPlant.optimalHarvestDate || '08-25',
        daysToMaturity: topPlant.daysToMaturity || 75,
        protectionType: bedAudit.isGreenhouse ? 'greenhouse' : 'none',
        notes: isEn ? 'Auto-planned safe break crop for conflict bed' : 'Lisatud ohutu vahekultuur konfliktsesse peenrasse'
      });
      scheduledCount += 1;
    }

    setStatusNotice(
      scheduledCount > 0
        ? isEn
          ? `Planned safe ${targetYear} break crops for ${scheduledCount} flagged ${scheduledCount === 1 ? 'bed' : 'beds'}.`
          : `Planeeriti ohutud ${targetYear}. a kultuurid ${scheduledCount} hoiatusega peenrale.`
        : isEn
          ? `Safe ${targetYear} break crops are already scheduled for flagged beds.`
          : `Hoiatusega peenardel on ${targetYear}. a ohutud kultuurid juba planeeritud.`
    );
  };

  const handleExportCsv = () => {
    const csv = generateYardRotationCSV(summary, language);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `kulv-crop-rotation-${selectedYear}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const resetFilters = () => {
    setStatusFilter('all');
    setSearchQuery('');
    onClearFocusedBed?.();
  };

  const filterButtons: { id: RotationFilterStatus; labelEt: string; labelEn: string; count: number }[] = [
    { id: 'all', labelEt: 'Kõik', labelEn: 'All', count: summary.totalBeds },
    { id: 'conflict', labelEt: 'Konfliktid', labelEn: 'Conflicts', count: summary.conflictBeds },
    { id: 'caution', labelEt: 'Ettevaatust', labelEn: 'Caution', count: summary.cautionBeds },
    {
      id: 'safe',
      labelEt: 'Korras',
      labelEn: 'Safe',
      count: summary.safeBeds + summary.synergyBeds
    },
    { id: 'no_history', labelEt: 'Ajalugu puudub', labelEn: 'No history', count: summary.noHistoryBeds }
  ];

  const pastYears = [selectedYear - 3, selectedYear - 2, selectedYear - 1];

  return (
    <section
      aria-label={isEn ? 'Multi-year crop rotation matrix' : 'Mitmeaastane külvikorra maatriks'}
      data-testid="rotation_matrix_panel"
      className="flex flex-col gap-4"
    >
      {/* Header & Controls Bar */}
      <div className="rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-4 sm:p-5 flex flex-col gap-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="min-w-0">
            <h2 className="m-0 text-xl sm:text-2xl font-bold font-serif-display text-[var(--kulv-text,#2A2E24)]">
              {isEn ? 'Multi-Year Crop Rotation & Bed History' : 'Mitmeaastane külvikord ja peenarde ajalugu'}
            </h2>
            <p className="m-0 mt-1 text-xs sm:text-sm text-[var(--kulv-text-muted,#5F675A)]">
              {isEn
                ? 'Automatically audits live yard-plan plantings against multi-year bed history and recommends safe next-season families.'
                : 'Võrdleb automaatselt krundiplaani taimi varasemate aastatega ja soovitab järgmiseks hooajaks ohutud taimerühmad.'}
            </p>
            <p
              data-testid="rotation_matrix_step_helper"
              className="m-0 mt-1.5 text-[11px] font-medium text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]"
            >
              {isEn
                ? '1. Pick a year · 2. Check alerts or edit bed history · 3. Plan next season in one click.'
                : '1. Vali aasta · 2. Kontrolli hoiatusi ja muuda ajalugu · 3. Planeeri järgmine hooaeg ühe klõpsuga.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Year Selector */}
            <div
              role="group"
              aria-label={isEn ? 'Active planning year' : 'Planeerimise aasta'}
              className="inline-flex items-center p-1 rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)] border border-[var(--kulv-border,#C9BFA9)]"
            >
              {PLANNING_YEARS.map((yr) => {
                const active = selectedYear === yr;
                return (
                  <button
                    key={yr}
                    type="button"
                    data-testid={`rotation_year_btn_${yr}`}
                    aria-pressed={active}
                    onClick={() => setSelectedYear(yr)}
                    className={`min-h-[44px] px-3 rounded-lg text-xs font-mono tabular-nums font-bold whitespace-nowrap cursor-pointer transition-colors ${
                      active
                        ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                        : 'bg-transparent text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface,#FFFDF8)]'
                    }`}
                  >
                    {yr}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              data-testid="rotation_open_next_year_wizard_btn"
              disabled={beds.length === 0}
              onClick={() => setShowNextYearWizard(true)}
              className="min-h-[44px] px-3.5 rounded-xl bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer hover:opacity-95 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
            >
              <RefreshCw size={14} aria-hidden="true" />
              <span>{isEn ? `Plan ${selectedYear + 1}` : `Planeeri ${selectedYear + 1}`}</span>
            </button>

            {summary.conflictBeds > 0 && (
              <button
                type="button"
                data-testid="rotation_plan_all_conflicts_btn"
                onClick={handlePlanAllConflictsSafeNextYear}
                className="min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[#E8F2E4] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer hover:opacity-95 transition-opacity"
              >
                <Sparkles size={14} aria-hidden="true" />
                <span>
                  {isEn
                    ? `Auto-plan ${summary.conflictBeds} conflict ${summary.conflictBeds === 1 ? 'bed' : 'beds'}`
                    : `Paku ohutu järglane (${summary.conflictBeds})`}
                </span>
              </button>
            )}

            <button
              type="button"
              data-testid="rotation_archive_season_btn"
              onClick={handleArchiveActiveSeason}
              className="min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)]"
            >
              <Archive size={14} aria-hidden="true" />
              <span>{isEn ? `Archive ${selectedYear}` : `Arhiveeri ${selectedYear}`}</span>
            </button>

            <button
              type="button"
              data-testid="rotation_export_csv_btn"
              onClick={handleExportCsv}
              className="min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)]"
            >
              <Download size={14} aria-hidden="true" />
              <span>{isEn ? 'Export CSV' : 'Ekspordi CSV'}</span>
            </button>
          </div>
        </div>

        {/* 4-Cell Rotation Health KPI Strip */}
        <div
          data-testid="rotation_kpi_strip"
          className="grid grid-cols-2 lg:grid-cols-4 border border-[var(--kulv-border,#C9BFA9)] rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)]"
        >
          <div className="p-3.5">
            <div className="text-xs font-medium text-[var(--kulv-text-muted,#5F675A)]">
              {isEn ? 'Active conflicts' : 'Aktiivsed konfliktid'}
            </div>
            <div
              data-testid="rotation_kpi_conflicts"
              className={`mt-1 text-2xl font-bold font-mono tabular-nums ${
                summary.conflictBeds > 0
                  ? 'text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#F87171]'
                  : 'text-[var(--kulv-text,#2A2E24)]'
              }`}
            >
              {summary.conflictBeds}
            </div>
            <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] font-mono tabular-nums">
              {summary.totalDangerAlerts}{' '}
              {isEn ? 'high-risk repeat(s)' : 'kõrge riskiga kordust'}
            </div>
          </div>

          <div className="p-3.5">
            <div className="text-xs font-medium text-[var(--kulv-text-muted,#5F675A)]">
              {isEn ? 'Safe & boosted beds' : 'Korras peenrad'}
            </div>
            <div
              data-testid="rotation_kpi_safe"
              className="mt-1 text-2xl font-bold font-mono tabular-nums text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)]"
            >
              {summary.safeBeds + summary.synergyBeds}
            </div>
            <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] font-mono tabular-nums">
              {summary.synergyBeds} {isEn ? 'with legume boost' : 'lämmastiku toega'}
            </div>
          </div>

          <div className="p-3.5">
            <div className="text-xs font-medium text-[var(--kulv-text-muted,#5F675A)]">
              {isEn ? 'Caution / depletion' : 'Ettevaatust / kurnatus'}
            </div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)]">
              {summary.cautionBeds}
            </div>
            <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] font-mono tabular-nums">
              {summary.totalWarningAlerts} {isEn ? 'advisory note(s)' : 'soovituslikku märkust'}
            </div>
          </div>

          <div className="p-3.5">
            <div className="text-xs font-medium text-[var(--kulv-text-muted,#5F675A)]">
              {isEn ? 'Bed history coverage' : 'Ajaloo kaetus'}
            </div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)]">
              {summary.historyCoveragePct}%
            </div>
            <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] font-mono tabular-nums">
              {summary.bedsWithHistory} / {summary.totalBeds}{' '}
              {isEn ? 'beds tracked' : 'peenral ajalugu'}
            </div>
          </div>
        </div>

        {/* Filter Bar + Search */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2.5">
          <div
            role="group"
            aria-label={isEn ? 'Filter beds by rotation status' : 'Filtreeri peenraid külvikorra oleku järgi'}
            className="flex items-center gap-1.5 flex-wrap"
          >
            {filterButtons.map((btn) => {
              const active = statusFilter === btn.id;
              return (
                <button
                  key={btn.id}
                  type="button"
                  data-testid={`rotation_filter_${btn.id}`}
                  aria-pressed={active}
                  onClick={() => setStatusFilter(btn.id)}
                  className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors border ${
                    active
                      ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] border-[var(--kulv-primary,#4F6B45)]'
                      : 'bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] border-[var(--kulv-border,#C9BFA9)] hover:border-[var(--kulv-primary,#4F6B45)]'
                  }`}
                >
                  {isEn ? btn.labelEn : btn.labelEt}{' '}
                  <span className="font-mono tabular-nums opacity-80">({btn.count})</span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-64">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--kulv-text-muted,#5F675A)] pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              data-testid="rotation_search_input"
              aria-label={isEn ? 'Search beds or crops' : 'Otsi peenraid või taimi'}
              placeholder={isEn ? 'Search bed, crop, family...' : 'Otsi peenart, taime või rühma...'}
              className="w-full min-h-[44px] pl-9 pr-11 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-xs text-[var(--kulv-text,#2A2E24)]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label={isEn ? 'Clear search' : 'Tühjenda otsing'}
                className="absolute right-0.5 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center bg-transparent border-none text-[var(--kulv-text-muted,#5F675A)] cursor-pointer"
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Focused bed banner (when deep-linked from Home or Beds & Tracker) */}
        {focusedBedName && (
          <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-xs">
            <span className="text-[var(--kulv-text,#2A2E24)]">
              {isEn ? 'Focused on bed: ' : 'Fookuses peenar: '}
              <strong>{focusedBedName}</strong>
            </span>
            <button
              type="button"
              onClick={onClearFocusedBed}
              className="min-h-[36px] px-2.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              {isEn ? 'Show all beds' : 'Näita kõiki peenraid'}
            </button>
          </div>
        )}

        {/* Non-blocking status confirmation notice */}
        {statusNotice && (
          <div
            role="status"
            aria-live="polite"
            data-testid="rotation_status_notice"
            className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border border-[var(--kulv-primary,#4F6B45)]/40 bg-[var(--kulv-primary,#4F6B45)]/10 text-xs text-[var(--kulv-text,#2A2E24)]"
          >
            <span className="font-medium flex-1 min-w-[200px]">{statusNotice}</span>
            <div className="flex items-center gap-1.5 shrink-0">
              {undoSnapshot && (
                <button
                  type="button"
                  data-testid="rotation_wizard_undo_btn"
                  onClick={handleUndoNextYearPlan}
                  className="min-h-[44px] px-3 rounded-lg border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-primary-strong,#3E5A35)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw size={13} aria-hidden="true" />
                  <span>{isEn ? 'Undo' : 'Võta tagasi'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setStatusNotice(null);
                  setUndoSnapshot(null);
                }}
                aria-label={isEn ? 'Dismiss notice' : 'Sulge teade'}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center bg-transparent border-none text-[var(--kulv-text-muted,#5F675A)] cursor-pointer shrink-0"
              >
                <X size={14} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Empty States */}
      {beds.length === 0 ? (
        <div className="rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-8 text-center space-y-3">
          <p className="m-0 text-sm font-semibold text-[var(--kulv-text,#2A2E24)]">
            {isEn
              ? 'No garden beds yet to track rotation history.'
              : 'Viljavahelduse jälgimiseks lisa esmalt esimene peenar.'}
          </p>
          {onOpenAddBed && (
            <button
              type="button"
              onClick={onOpenAddBed}
              className="min-h-[44px] px-4 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={15} aria-hidden="true" />
              <span>{isEn ? 'Add First Bed' : 'Lisa esimene peenar'}</span>
            </button>
          )}
        </div>
      ) : visibleBeds.length === 0 ? (
        <div className="rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-8 text-center space-y-3">
          <p className="m-0 text-sm text-[var(--kulv-text-muted,#5F675A)]">
            {isEn
              ? 'No beds match your current rotation filter or search.'
              : 'Praeguse filtri või otsinguga ei leitud ühtegi peenart.'}
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="min-h-[44px] px-4 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw size={14} aria-hidden="true" />
            <span>{isEn ? 'Reset filters' : 'Lähtesta filtrid'}</span>
          </button>
        </div>
      ) : (
        <>
          {/* DESKTOP MULTI-YEAR LEDGER TABLE */}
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
                      {summary.nextYear} · {isEn ? 'Next Season' : 'Järgmine hooaeg'}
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
                                onClick={() => toggleBedAlerts(bedAudit.bedId)}
                                className="mt-2 min-h-[34px] px-2 -ml-2 rounded-lg bg-transparent border-none text-xs font-semibold text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] inline-flex items-center gap-1 cursor-pointer hover:underline"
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
                                  onClick={() => handleOpenHistoryEditor(bedAudit.bedId, yr)}
                                  className="w-full text-left p-2 -m-2 rounded-lg bg-transparent border border-transparent hover:border-[var(--kulv-border,#C9BFA9)] hover:bg-[var(--kulv-surface,#FFFDF8)] cursor-pointer transition-colors"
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
                                    <span className="text-xs text-[var(--kulv-text-muted,#5F675A)]">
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
                                  {isEn ? `Planned (${summary.nextYear})` : `Planeeritud (${summary.nextYear})`}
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
                                        onClick={() => handlePlanNextSeasonCrop(bedAudit, plant)}
                                        className="min-h-[36px] px-2.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)] hover:text-[var(--kulv-primary,#4F6B45)] transition-colors"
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
                                onClick={() => handleOpenHistoryEditor(bedAudit.bedId)}
                                className="min-h-[38px] px-3 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)]"
                              >
                                <History size={13} aria-hidden="true" />
                                <span>{isEn ? 'Edit History' : 'Muuda ajalugu'}</span>
                              </button>
                              {onOpenBedDesigner && (
                                <button
                                  type="button"
                                  onClick={() => onOpenBedDesigner(bedAudit.bedId)}
                                  className="min-h-[36px] px-3 rounded-lg border-none bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-primary,#4F6B45)] dark:hover:text-[var(--kulv-primary,#A7C080)] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                                >
                                  <Grid size={13} aria-hidden="true" />
                                  <span>{isEn ? 'Design Bed' : 'Kujunda peenar'}</span>
                                </button>
                              )}
                              {onAskAdvisor && (
                                <button
                                  type="button"
                                  data-testid={`rotation_ask_advisor_${bedAudit.bedId}`}
                                  onClick={() => handleAskAdvisorAboutBed(bedAudit)}
                                  className="min-h-[36px] px-3 rounded-lg border-none bg-transparent text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] hover:underline text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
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
                                      ? `Ranked ${summary.nextYear} Rotation Options`
                                      : `${summary.nextYear}. a parimad külvikorra valikud`}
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

          {/* MOBILE STACKED BED ROTATION CARDS (zero horizontal overflow, >= 44px touch targets) */}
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
                            onClick={() => handleOpenHistoryEditor(bedAudit.bedId, cell.year)}
                            className="min-h-[56px] p-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-left cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)]"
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
                          {isEn ? `Best for ${summary.nextYear}: ` : `Parim ${summary.nextYear}. aastaks: `}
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
                              onClick={() => handlePlanNextSeasonCrop(bedAudit, plant)}
                              className="min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)]"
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
                        onClick={() => toggleBedAlerts(bedAudit.bedId)}
                        className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] flex items-center justify-between cursor-pointer"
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
                      onClick={() => handleOpenHistoryEditor(bedAudit.bedId)}
                      className="flex-1 min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <History size={14} aria-hidden="true" />
                      <span>{isEn ? 'Edit History' : 'Muuda ajalugu'}</span>
                    </button>
                    {onOpenBedDesigner && (
                      <button
                        type="button"
                        onClick={() => onOpenBedDesigner(bedAudit.bedId)}
                        className="flex-1 min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                      >
                        <Grid size={14} aria-hidden="true" />
                        <span>{isEn ? 'Design Bed' : 'Kujunda peenar'}</span>
                      </button>
                    )}
                    {onAskAdvisor && (
                      <button
                        type="button"
                        data-testid={`rotation_mobile_ask_advisor_${bedAudit.bedId}`}
                        onClick={() => handleAskAdvisorAboutBed(bedAudit)}
                        className="flex-1 min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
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
        </>
      )}

      {/* Editable Past History Sheet */}
      <BedHistoryEditorSheet
        isOpen={historyEditorBedId !== null}
        onClose={() => setHistoryEditorBedId(null)}
        bed={editorBed}
        selectedYear={selectedYear}
        initialEditYear={historyEditorYear}
        historyRecords={historyRecords}
        allPlants={allPlants}
        language={language}
        onSaveYearHistory={handleSaveYearHistory}
      />

      {/* Next-Year Bed Cloning & Auto-Rotation Wizard */}
      <NextYearRotationWizardDialog
        isOpen={showNextYearWizard}
        onClose={() => setShowNextYearWizard(false)}
        beds={beds}
        allPlants={allPlants}
        successionSlots={successionSlots}
        historyRecords={historyRecords}
        sourceYear={selectedYear}
        language={language}
        onApplyPlan={handleApplyNextYearPlan}
      />
    </section>
  );
};
