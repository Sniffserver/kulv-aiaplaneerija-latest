import React, { useState, useMemo, useEffect } from 'react';
import { GardenBed, Plant } from '../../types';
import { useGarden } from '../../context/GardenContext';
import { BedSuccessionSlot, EstonianRegionId, CropProtectionType, BotanicalFamilyId } from '../../types/rotation';
import { useCropRotationStore } from '../../stores/cropRotationStore';
import { CropRotationEngine, BOTANICAL_FAMILY_DETAILS } from '../../logic/cropRotationEngine';
import {
  EstonianFrostEngine,
  ESTONIAN_REGIONS,
  PROTECTION_OFFSETS,
  getDayOfYear
} from '../../logic/estonianFrostEngine';
import { AddSuccessionDialog } from '../dialogs/AddSuccessionDialog';
import { BedRotationCycleEditor } from './BedRotationCycleEditor';
import { SeasonalSowingPrintDialog } from '../dialogs/SeasonalSowingPrintDialog';
import { BotanicalPlantIcon } from '../icons/BotanicalPlantIcon';
import {
  Calendar,
  AlertTriangle,
  Plus,
  Trash2,
  Edit2,
  Shield,
  Sprout,
  Clock,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Info,
  CheckCircle2,
  Leaf,
  RotateCw,
  Printer,
  Snowflake,
  Sun,
  Wind,
  Home,
  Flower2,
  LayoutGrid,
  Lightbulb,
  Microscope,
  BookOpen,
  ScrollText
} from 'lucide-react';

interface CropRotationTimelineProps {
  beds: GardenBed[];
  plants: Plant[];
  language?: 'et' | 'en';
}

const TIMELINE_START_DOY = 60; // March 1st approx
const TIMELINE_END_DOY = 334; // November 30th approx
const TOTAL_TIMELINE_DAYS = TIMELINE_END_DOY - TIMELINE_START_DOY;

const MONTHS_CONFIG = [
  { nameEt: 'Märts', nameEn: 'March', startDoy: 60, days: 31 },
  { nameEt: 'Aprill', nameEn: 'April', startDoy: 91, days: 30 },
  { nameEt: 'Mai', nameEn: 'May', startDoy: 121, days: 31 },
  { nameEt: 'Juuni', nameEn: 'June', startDoy: 152, days: 30 },
  { nameEt: 'Juuli', nameEn: 'July', startDoy: 182, days: 31 },
  { nameEt: 'August', nameEn: 'August', startDoy: 213, days: 31 },
  { nameEt: 'September', nameEn: 'September', startDoy: 244, days: 30 },
  { nameEt: 'Oktoober', nameEn: 'October', startDoy: 274, days: 31 },
  { nameEt: 'November', nameEn: 'November', startDoy: 305, days: 30 }
];

export const CropRotationTimeline: React.FC<CropRotationTimelineProps> = ({ beds, plants, language = 'et' }) => {
  const {
    selectedYear,
    setSelectedYear,
    selectedRegion,
    setSelectedRegion,
    successionSlots,
    historyRecords,
    deleteSuccessionSlot,
    addSuccessionSlot,
    resetToDemoHistory
  } = useCropRotationStore();
  const { showWarnings, toggleShowWarnings } = useGarden();

  const [filterBedId, setFilterBedId] = useState<string>('all');
  const [activeSlotToEdit, setActiveSlotToEdit] = useState<BedSuccessionSlot | null>(null);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState<boolean>(false);
  const [dialogBedId, setDialogBedId] = useState<string>(beds[0]?.id || 'bed_1');
  const [expandedHistoryBedId, setExpandedHistoryBedId] = useState<string | null>(null);
  const [expandedRotationCycleBedId, setExpandedRotationCycleBedId] = useState<string | null>(null);
  const [hoveredSlotId, setHoveredSlotId] = useState<string | null>(null);
  const [showPrintDialog, setShowPrintDialog] = useState<boolean>(false);

  // Region and frost dates
  const regionProfile = ESTONIAN_REGIONS[selectedRegion] || ESTONIAN_REGIONS.central;
  const frostData = useMemo(() => EstonianFrostEngine.getAdjustedFrostDates(selectedRegion, 'none'), [selectedRegion]);

  // Display beds
  const visibleBeds = useMemo(() => {
    if (filterBedId === 'all') return beds;
    return beds.filter((b) => b.id === filterBedId);
  }, [beds, filterBedId]);

  // Agronomic successor recommendations for the active/filtered bed
  const targetBedForRec = useMemo(() => {
    return filterBedId !== 'all' ? beds.find((b) => b.id === filterBedId) : beds[0];
  }, [beds, filterBedId]);

  const priorFamilyForRec = useMemo(() => {
    if (!targetBedForRec) return 'Fabaceae';
    const bedSlots = successionSlots.filter((s) => s.bedId === targetBedForRec.id);
    if (bedSlots.length > 0) {
      return bedSlots[bedSlots.length - 1].botanicalFamily;
    }
    const hist = historyRecords.filter((h) => h.bedId === targetBedForRec.id).sort((a, b) => b.year - a.year);
    return hist[0]?.plantings[0]?.family || 'Fabaceae';
  }, [targetBedForRec, successionSlots, historyRecords]);

  const timelineSuccessorRecs = useMemo(() => {
    return CropRotationEngine.getSuccessorRecommendations(priorFamilyForRec, plants, 4);
  }, [priorFamilyForRec, plants]);

  // Dynamic Year Choices starting strictly from current season (2026+), no past years
  const [availableYears, setAvailableYears] = useState<number[]>([2026, 2027, 2028, 2029]);

  // Ensure selectedYear is never in the past
  useEffect(() => {
    if (selectedYear < 2026) {
      setSelectedYear(2026);
    }
  }, [selectedYear, setSelectedYear]);

  const handleAddNextYear = () => {
    const nextYear = Math.max(...availableYears) + 1;
    setAvailableYears([...availableYears, nextYear]);
    setSelectedYear(nextYear);
  };

  // Calculate pixel percentages on timeline
  const getTimelinePct = (doy: number): number => {
    const clamped = Math.max(TIMELINE_START_DOY, Math.min(TIMELINE_END_DOY, doy));
    return ((clamped - TIMELINE_START_DOY) / TOTAL_TIMELINE_DAYS) * 100;
  };

  const springFrostPct = getTimelinePct(frostData.springFrostDoy);
  const autumnFrostPct = getTimelinePct(frostData.autumnFrostDoy);

  const handleOpenAddForBed = (bedId: string, preselectedPlantId?: string) => {
    setDialogBedId(bedId);
    if (preselectedPlantId) {
      const pl = plants.find((p) => p.id === preselectedPlantId);
      if (pl) {
        setActiveSlotToEdit({
          id: '',
          bedId,
          year: selectedYear,
          seasonSlot: 'main_crop',
          plantId: preselectedPlantId,
          plantName: pl.name,
          plantNameEn: pl.nameEn,
          plantIcon: pl.icon || '🌱',
          botanicalFamily: CropRotationEngine.resolveFamilyId(pl),
          guild: CropRotationEngine.resolveGuild(pl),
          sowDate: pl.optimalPlantOutDate || '05-20',
          harvestDate: pl.optimalHarvestDate || '08-25',
          daysToMaturity: pl.daysToMaturity || 80,
          protectionType: 'none',
          notes: ''
        });
      } else {
        setActiveSlotToEdit(null);
      }
    } else {
      setActiveSlotToEdit(null);
    }
    setIsAddDialogOpen(true);
  };

  const handleEditSlot = (slot: BedSuccessionSlot) => {
    setActiveSlotToEdit(slot);
    setDialogBedId(slot.bedId);
    setIsAddDialogOpen(true);
  };

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-4 sm:p-5">
      {/* Top Controls Header */}
      <div className="flex flex-wrap items-center justify-between gap-3.5 border-b border-[var(--kulv-border,#C9BFA9)] pb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <RotateCw size={20} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
            <h2 className="font-serif-display m-0 text-xl sm:text-[22px] font-bold text-[var(--kulv-text,#252A22)]">
              {language === 'en'
                ? 'Multi-Year Crop Rotation & Succession Planner'
                : 'Mitmeaastane külvikord ja järelkülvi ajajoon'}
            </h2>
          </div>
          <p className="mt-1 mb-0 text-[13px] text-[var(--kulv-text-muted,#5F675A)]">
            {language === 'en'
              ? 'Plan continuous spring, main, and autumn succession slots while preventing botanical family disease buildup.'
              : 'Planeeri tihedat kevad-, põhi- ja sügissaaki ning väldi sugukondade haigustekitajate kogunemist mulda.'}
          </p>
        </div>

        {/* Year Carousel */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap items-center gap-0.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] p-1">
            {availableYears.map((yr) => {
              const isSelected = selectedYear === yr;
              const isCurrent = yr === 2026;
              return (
                <button
                  key={yr}
                  type="button"
                  onClick={() => setSelectedYear(yr)}
                  data-testid={`timeline_year_btn_${yr}`}
                  className={`kulv-spring-press px-3 py-1.5 rounded-lg border-0 text-xs font-mono tabular-nums cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                    isSelected
                      ? 'bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-primary,#4F6B45)] font-bold shadow-xs'
                      : 'bg-transparent text-[var(--kulv-text,#252A22)] font-medium hover:bg-[var(--kulv-surface,#FFFDF8)]/60'
                  }`}
                >
                  {yr} {isCurrent && (language === 'en' ? '· Current' : '· Aktiivne')}
                </button>
              );
            })}

            <button
              type="button"
              onClick={handleAddNextYear}
              data-testid="timeline_add_year_btn"
              title={language === 'en' ? 'Add upcoming year to timeline' : 'Lisa järgmine aasta ajajoonele'}
              aria-label={language === 'en' ? 'Add upcoming year' : 'Lisa järgmine aasta'}
              className="kulv-spring-press inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-dashed border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)]/55 text-xs font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              <span>+ {language === 'en' ? 'Year' : 'Aasta'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowPrintDialog(true)}
            data-testid="open_timeline_print_dialog_btn"
            className="kulv-spring-press inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
          >
            <Printer size={15} aria-hidden="true" />
            <span>{language === 'en' ? 'Print Schedule & CSV' : 'Külvikava eksport ja print'}</span>
          </button>
          <button
            type="button"
            onClick={resetToDemoHistory}
            title={language === 'en' ? 'Restore authentic multi-year demo history' : 'Taasta näidisajalugu'}
            className="kulv-spring-press px-3 py-2 min-h-[38px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-medium text-[var(--kulv-text,#2A2E24)] cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
          >
            {language === 'en' ? 'Reset Demo' : 'Algseadista näidis'}
          </button>
          <button
            type="button"
            onClick={toggleShowWarnings}
            className={`kulv-spring-press px-3.5 py-2 min-h-[38px] rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
              showWarnings
                ? 'border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                : 'border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#252A22)] hover:border-[var(--kulv-primary,#4F6B45)]'
            }`}
          >
            {showWarnings
              ? language === 'en'
                ? 'Hide Alerts'
                : 'Peida hoiatused'
              : language === 'en'
                ? 'Show Alerts'
                : 'Näita hoiatusi'}
          </button>
        </div>
      </div>

      {/* Climate Zone & Microclimate Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/75 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--kulv-text,#252A22)]">
            <Shield size={16} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
            <span>{language === 'en' ? 'Estonian Climate Zone:' : 'Eesti agrokliima vöönd:'}</span>
          </div>

          <select
            value={selectedRegion}
            onChange={(e) => setSelectedRegion(e.target.value as EstonianRegionId)}
            aria-label={language === 'en' ? 'Estonian Climate Zone' : 'Eesti agrokliima vöönd'}
            className="px-2.5 py-1.5 min-h-[36px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
          >
            {Object.values(ESTONIAN_REGIONS).map((reg) => (
              <option key={reg.id} value={reg.id}>
                {language === 'en' ? reg.nameEn : reg.nameEt} — {reg.hardinessZone}
              </option>
            ))}
          </select>
        </div>

        {/* Frost Threshold Metrics */}
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div className="inline-flex items-center gap-1">
            <span className="inline-flex items-center gap-1 font-semibold text-[var(--kulv-info-text,#0F556D)]">
              <Snowflake size={13} aria-hidden="true" className="shrink-0" />
              <span>{language === 'en' ? 'Spring Frost:' : 'Kevadine öökülm:'}</span>
            </span>
            <span className="font-mono tabular-nums font-bold text-[var(--kulv-text,#252A22)]">
              {frostData.springFrostMMDD}
            </span>
          </div>

          <div className="inline-flex items-center gap-1">
            <span className="inline-flex items-center gap-1 font-semibold text-[var(--kulv-warning-text,#8A5400)]">
              <Sun size={13} aria-hidden="true" className="shrink-0" />
              <span>{language === 'en' ? 'Frost-Free Days:' : 'Öökülmavaba periood:'}</span>
            </span>
            <span className="font-mono tabular-nums font-bold text-[var(--kulv-primary,#4F6B45)]">
              {frostData.frostFreeDays} {language === 'en' ? 'days' : 'päeva'}
            </span>
          </div>

          <div className="inline-flex items-center gap-1">
            <span className="inline-flex items-center gap-1 font-semibold text-[var(--kulv-danger-text,#8C1D18)]">
              <Wind size={13} aria-hidden="true" className="shrink-0" />
              <span>{language === 'en' ? 'Autumn Frost:' : 'Sügisene öökülm:'}</span>
            </span>
            <span className="font-mono tabular-nums font-bold text-[var(--kulv-text,#252A22)]">
              {frostData.autumnFrostMMDD}
            </span>
          </div>
        </div>
      </div>

      {/* Agronomic Next-Crop Recommendations Drawer */}
      {targetBedForRec && timelineSuccessorRecs.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--kulv-primary,#4F6B45)]/35 bg-[var(--kulv-surface,#FFFDF8)] px-4 py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[var(--kulv-primary-soft,#E2ECE3)] flex items-center justify-center text-[var(--kulv-primary,#4F6B45)] shrink-0">
              <Sparkles size={18} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="text-[13px] font-bold text-[var(--kulv-text,#2A2E24)]">
                {language === 'en'
                  ? `Agronomic Next-Crop Recommendations for "${targetBedForRec.name}":`
                  : `Järelkülvi soovitused peenrale "${targetBedForRec.name}":`}
              </div>
              <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                {language === 'en'
                  ? `Optimized for preceding family ${priorFamilyForRec} & soil regeneration cycle`
                  : `Optimeeritud eelvilja (${priorFamilyForRec}) ja mulla toitaineringluse põhjal`}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {timelineSuccessorRecs.map((rec) => (
              <button
                key={rec.plant.id}
                type="button"
                onClick={() => handleOpenAddForBed(targetBedForRec.id, rec.plant.id)}
                className="kulv-spring-press inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] hover:border-[var(--kulv-primary,#4F6B45)] text-[11px] font-semibold text-[var(--kulv-text,#2A2E24)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                title={language === 'en' ? rec.reasonEn : rec.reasonEt}
              >
                <BotanicalPlantIcon plantId={rec.plant.id} plantName={rec.plant.name} size={16} ariaHidden />
                <span>{rec.plant.name}</span>
                <span className="text-[10px] font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                  · {rec.synergyBadge}
                </span>
                <Plus size={12} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Botanical Family Color Legend */}
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] px-3 py-2 text-[11px]">
        <span className="font-bold text-[var(--kulv-text-muted,#5F675A)] mr-1">
          {language === 'en' ? 'Botanical Families:' : 'Sugukonnad:'}
        </span>
        {Object.entries(BOTANICAL_FAMILY_DETAILS)
          .filter(([k]) => k !== 'Other')
          .map(([famKey, fam]) => (
            <div
              key={famKey}
              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md font-semibold"
              style={{
                backgroundColor: fam.bgTint,
                border: `1px solid ${fam.borderColor}`,
                color: fam.borderColor
              }}
            >
              <span
                className="w-[7px] h-[7px] rounded-full shrink-0"
                style={{ backgroundColor: fam.color }}
                aria-hidden="true"
              />
              <span>{language === 'en' ? fam.nameEn : fam.nameEt}</span>
            </div>
          ))}
      </div>

      {/* Main Interactive Timeline Area */}
      <div className="overflow-x-auto rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-workspace,#FAF6ED)]">
        <div className="min-w-[940px] p-4">
          {/* Timeline Months Header */}
          <div className="grid grid-cols-[180px_1fr] items-center rounded-lg border-b-2 border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] px-3 py-2 mb-3">
            <div
              data-testid="timeline_bed_header_label"
              className="text-[11px] font-bold uppercase tracking-wider text-[var(--kulv-text,#252A22)]"
            >
              {language === 'en' ? 'GARDEN BED & ROTATION' : 'PEENAR JA SEISUND'}
            </div>

            {/* Months Strip with Frost Bands */}
            <div className="relative w-full h-8">
              {/* Spring Frost Risk Band */}
              <div
                className="pointer-events-none absolute left-0 top-0 bottom-0 z-[1] bg-blue-500/8 border-r-2 border-dashed border-blue-500"
                style={{ width: `${springFrostPct}%` }}
                title={
                  language === 'en'
                    ? `Spring frost zone (until ${frostData.springFrostMMDD})`
                    : `Kevadine öökülmavöönd (kuni ${frostData.springFrostMMDD})`
                }
              />

              {/* Autumn Frost Risk Band */}
              <div
                className="pointer-events-none absolute right-0 top-0 bottom-0 z-[1] bg-red-500/8 border-l-2 border-dashed border-red-500"
                style={{ left: `${autumnFrostPct}%` }}
                title={
                  language === 'en'
                    ? `Autumn frost zone (after ${frostData.autumnFrostMMDD})`
                    : `Sügisene öökülmavöönd (alates ${frostData.autumnFrostMMDD})`
                }
              />

              {/* Safe Outdoor Window Label */}
              <div
                className="absolute -top-1 inline-flex items-center justify-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[var(--kulv-primary,#4F6B45)]"
                style={{
                  left: `${springFrostPct}%`,
                  width: `${autumnFrostPct - springFrostPct}%`
                }}
              >
                <Leaf size={11} aria-hidden="true" className="shrink-0" />
                <span>{language === 'en' ? 'Safe Outdoor Season' : 'Ohutu avamaahooaeg'}</span>
              </div>

              {/* Month Columns */}
              <div className="flex w-full h-full">
                {MONTHS_CONFIG.map((m) => {
                  const widthPct = (m.days / TOTAL_TIMELINE_DAYS) * 100;
                  return (
                    <div
                      key={m.nameEt}
                      className="text-center border-l border-[var(--kulv-border,#C9BFA9)]/50 pt-2.5 text-[11px] font-semibold text-[var(--kulv-text,#252A22)]"
                      style={{ width: `${widthPct}%` }}
                    >
                      {language === 'en' ? m.nameEn : m.nameEt}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Bed Rows */}
          <div className="flex flex-col gap-4">
            {visibleBeds.map((bed) => {
              const bedSlots = successionSlots.filter((s) => s.bedId === bed.id && s.year === selectedYear);

              // Audit bed history for rotation alerts
              const alerts = CropRotationEngine.auditBedHistory(bed.id, bedSlots, historyRecords, selectedYear);

              const isHistoryOpen = expandedHistoryBedId === bed.id;

              return (
                <div
                  key={bed.id}
                  className="flex flex-col gap-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] px-3.5 py-3"
                >
                  {/* Bed Row Grid: Left Info | Right Timeline */}
                  <div className="grid grid-cols-[180px_1fr] items-center gap-3.5">
                    {/* Left Column: Bed Info */}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="inline-flex items-center text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true">
                          {bed.type === 'greenhouse' ? (
                            <Home size={15} />
                          ) : bed.type === 'pot' ? (
                            <Flower2 size={15} />
                          ) : (
                            <LayoutGrid size={15} />
                          )}
                        </span>
                        <div className="font-bold text-[13px] text-[var(--kulv-text,#252A22)] truncate">
                          {bed.name}
                        </div>
                      </div>

                      <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] mt-0.5">
                        {bed.width}m × {bed.length}m · {bed.coverType === 'greenhouse' ? 'Kasvuhoone' : 'Avamaa peenar'}
                      </div>

                      {/* History & Suggestion Controls */}
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        <button
                          type="button"
                          onClick={() => setExpandedHistoryBedId(isHistoryOpen ? null : bed.id)}
                          className={`kulv-spring-press px-2 py-1 rounded-md border border-[var(--kulv-border,#C9BFA9)] text-[11px] font-semibold text-[var(--kulv-primary,#4F6B45)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                            isHistoryOpen ? 'bg-[var(--kulv-surface-muted,#EFE6D4)]' : 'bg-transparent hover:bg-[var(--kulv-surface-muted,#EFE6D4)]/60'
                          }`}
                        >
                          {isHistoryOpen
                            ? language === 'en'
                              ? 'Hide History'
                              : 'Peida ajalugu'
                            : language === 'en'
                              ? '4-Yr History'
                              : '4-a ajalugu'}
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setExpandedRotationCycleBedId(expandedRotationCycleBedId === bed.id ? null : bed.id)
                          }
                          title={
                            language === 'en'
                              ? 'Configure 3-5 year rotation cycle'
                              : 'Seadista 3–5 aastane külvikorrakava'
                          }
                          className={`kulv-spring-press inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--kulv-border,#C9BFA9)] text-[11px] font-semibold text-[var(--kulv-primary,#4F6B45)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                            expandedRotationCycleBedId === bed.id
                              ? 'bg-[var(--kulv-surface-muted,#EFE6D4)]'
                              : 'bg-transparent hover:bg-[var(--kulv-surface-muted,#EFE6D4)]/60'
                          }`}
                        >
                          <RotateCw size={12} aria-hidden="true" />
                          <span>
                            {expandedRotationCycleBedId === bed.id
                              ? language === 'en'
                                ? 'Close Plan'
                                : 'Sulge kava'
                              : language === 'en'
                                ? '3–5 Yr Cycle'
                                : '3–5 a ring'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOpenAddForBed(bed.id)}
                          className="kulv-spring-press inline-flex items-center gap-1 px-2 py-1 rounded-md border-0 bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-[11px] font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                        >
                          <Plus size={12} aria-hidden="true" />
                          <span>{language === 'en' ? 'Add Slot' : 'Külv'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Right Column: Timeline Track */}
                    <div className="relative w-full h-[72px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#F7F1E8)] overflow-hidden">
                      {/* Spring Frost Risk Overlay */}
                      <div
                        className="pointer-events-none absolute left-0 top-0 bottom-0 bg-blue-500/5 border-r border-dashed border-blue-500/40"
                        style={{ width: `${springFrostPct}%` }}
                      />

                      {/* Autumn Frost Risk Overlay */}
                      <div
                        className="pointer-events-none absolute right-0 top-0 bottom-0 bg-red-500/5 border-l border-dashed border-red-500/40"
                        style={{ left: `${autumnFrostPct}%` }}
                      />

                      {/* Render Succession Crop Bars */}
                      {bedSlots.length === 0 ? (
                        <div className="flex items-center justify-center h-full text-xs italic text-[var(--kulv-text-muted,#5F675A)] px-3 text-center">
                          {language === 'en'
                            ? 'No crops scheduled for this bed in ' + selectedYear + '. Click "+ Add Slot" to begin.'
                            : 'Sellele peenrale pole ' + selectedYear + '. aastal külve lisatud. Klõpsa "+ Külv".'}
                        </div>
                      ) : (
                        bedSlots.map((slot) => {
                          const sowDoy = getDayOfYear(slot.sowDate);
                          const harvestDoy = getDayOfYear(slot.harvestDate);

                          const leftPct = getTimelinePct(sowDoy);
                          const rightPct = getTimelinePct(harvestDoy);
                          const widthPct = Math.max(8, rightPct - leftPct);

                          const famInfo =
                            BOTANICAL_FAMILY_DETAILS[slot.botanicalFamily] || BOTANICAL_FAMILY_DETAILS.Other;
                          const frostHazard = EstonianFrostEngine.evaluateSlotFrostRisk(slot, selectedRegion);

                          return (
                            <div
                              key={slot.id}
                              className="absolute top-2 h-[54px] rounded-[7px] px-2 py-1 text-white shadow-sm flex flex-col justify-between cursor-pointer transition-transform duration-150 ease-out hover:-translate-y-0.5"
                              style={{
                                left: `${leftPct}%`,
                                width: `${widthPct}%`,
                                backgroundColor: famInfo.color,
                                zIndex: hoveredSlotId === slot.id ? 10 : 3,
                                border: frostHazard ? '2px solid #EF4444' : `1px solid ${famInfo.borderColor}`
                              }}
                              onMouseEnter={() => setHoveredSlotId(slot.id)}
                              onMouseLeave={() => setHoveredSlotId(null)}
                              onClick={() => handleEditSlot(slot)}
                            >
                              {/* Top Bar: Icon + Plant Name + Family */}
                              <div className="flex items-center justify-between gap-1">
                                <div className="flex items-center gap-1.5 overflow-hidden">
                                  <span
                                    className="w-4 h-4 rounded-full bg-[#FFFDF8] inline-flex items-center justify-center shrink-0"
                                    aria-hidden="true"
                                  >
                                    <BotanicalPlantIcon
                                      plantId={slot.plantId}
                                      plantName={slot.plantName}
                                      size={13}
                                      className="dark:brightness-100"
                                    />
                                  </span>
                                  <span className="text-[11px] font-bold whitespace-nowrap overflow-hidden text-ellipsis">
                                    {language === 'en' ? slot.plantNameEn || slot.plantName : slot.plantName}
                                  </span>
                                </div>

                                {frostHazard && (
                                  <span
                                    title={language === 'en' ? frostHazard.titleEn : frostHazard.titleEt}
                                    className="inline-flex items-center gap-0.5 shrink-0 rounded bg-red-600 text-white px-1 py-0.5 text-[10px] font-extrabold"
                                  >
                                    <Snowflake size={10} aria-hidden="true" />
                                    <span>OHT</span>
                                  </span>
                                )}
                              </div>

                              {/* Bottom Details: Dates + DTM */}
                              <div className="flex items-center justify-between text-[10px] opacity-95">
                                <span className="font-mono tabular-nums">
                                  {slot.sowDate} → {slot.harvestDate}
                                </span>
                                <span className="font-mono tabular-nums font-bold">
                                  {slot.daysToMaturity}d
                                </span>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>

                  {/* Rotational Pathogen & Nutrient Depletion Alerts for this bed */}
                  {showWarnings && alerts.length > 0 && (
                    <div className="flex flex-col gap-1.5 mt-1">
                      {alerts.map((alert) => (
                        <div
                          key={alert.id}
                          className={`flex items-start gap-2 rounded-lg px-3 py-2 text-xs border ${
                            alert.severity === 'danger'
                              ? 'bg-[var(--kulv-accent-soft)] border-[var(--kulv-danger)] text-[var(--kulv-danger-text)]'
                              : alert.severity === 'good'
                                ? 'bg-[var(--kulv-primary-soft)] border-[var(--kulv-primary)] text-[var(--kulv-primary-strong)]'
                                : 'bg-[var(--kulv-warning-bg)] border-[var(--kulv-warning)] text-[var(--kulv-warning-text)]'
                          }`}
                        >
                          <AlertTriangle size={15} className="shrink-0 mt-0.5" aria-hidden="true" />
                          <div className="min-w-0">
                            <div className="font-bold">{language === 'en' ? alert.titleEn : alert.titleEt}</div>
                            <div className="mt-0.5">
                              {language === 'en' ? alert.messageEn : alert.messageEt}
                            </div>
                            <div className="mt-1 italic opacity-90 flex items-start gap-1.5">
                              <Lightbulb size={13} aria-hidden="true" className="shrink-0 mt-0.5" />
                              <span>{language === 'en' ? alert.recommendationEn : alert.recommendationEt}</span>
                            </div>
                            {alert.biologicalMechanism && (
                              <div className="mt-1 text-[11px] opacity-95 flex items-start gap-1.5">
                                <Microscope size={12} aria-hidden="true" className="shrink-0 mt-0.5" />
                                <span>
                                  <strong>
                                    {language === 'en' ? 'Biological Mechanism:' : 'Bioloogiline mehhanism:'}
                                  </strong>{' '}
                                  {alert.biologicalMechanism}
                                </span>
                              </div>
                            )}
                            {alert.evidence && (
                              <div className="mt-1 text-[10px] italic opacity-85 flex items-start gap-1.5">
                                <BookOpen size={11} aria-hidden="true" className="shrink-0 mt-0.5" />
                                <span>
                                  {language === 'en' ? 'Evidence:' : 'Teaduslik alus:'} {alert.evidence.source} (
                                  {alert.evidence.verifiedYear}) · {alert.evidence.tier}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Multi-Year Rotation Cycle Editor Drawer */}
                  {expandedRotationCycleBedId === bed.id && (
                    <div className="mt-2.5">
                      <BedRotationCycleEditor bed={bed} onClose={() => setExpandedRotationCycleBedId(null)} />
                    </div>
                  )}

                  {/* Expanded 4-Year Bed History Drawer */}
                  {isHistoryOpen && (
                    <div className="mt-2.5 p-3 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex flex-col gap-2">
                      <div className="text-xs font-bold text-[var(--kulv-text,#252A22)] flex items-center gap-1.5">
                        <ScrollText size={13} aria-hidden="true" className="text-[var(--kulv-primary,#4F6B45)] shrink-0" />
                        <span>
                          {language === 'en' ? '4-Year Bed Crop History' : 'Peenra 4 aasta külvikorra logi'}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {[selectedYear - 3, selectedYear - 2, selectedYear - 1, selectedYear].map((yr) => {
                          const yearRecord = historyRecords.find((r) => r.bedId === bed.id && r.year === yr);
                          const isTargetYear = yr === selectedYear;

                          return (
                            <div
                              key={yr}
                              className={`px-2.5 py-2 rounded-md text-[var(--kulv-text,#252A22)] ${
                                isTargetYear
                                  ? 'border-2 border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-surface-muted,#EFE6D4)]'
                                  : 'border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#F7F1E8)]'
                              }`}
                            >
                              <div
                                className={`text-[11px] font-bold font-mono tabular-nums ${
                                  isTargetYear
                                    ? 'text-[var(--kulv-primary,#4F6B45)]'
                                    : 'text-[var(--kulv-text-muted,#5F675A)]'
                                }`}
                              >
                                {yr} {isTargetYear && '★'}
                              </div>

                              <div className="mt-1 text-[11px]">
                                {isTargetYear ? (
                                  bedSlots.length > 0 ? (
                                    bedSlots.map((s) => (
                                      <div key={s.id} className="font-semibold">
                                        <span className="inline-flex items-center gap-1">
                                          <BotanicalPlantIcon
                                            plantId={s.plantId}
                                            plantName={s.plantName}
                                            size={15}
                                            ariaHidden
                                          />
                                          <span>{s.plantName}</span>
                                        </span>
                                      </div>
                                    ))
                                  ) : (
                                    <span className="text-[var(--kulv-text-muted,#5F675A)]">—</span>
                                  )
                                ) : yearRecord && yearRecord.plantings.length > 0 ? (
                                  yearRecord.plantings.map((p, idx) => (
                                    <div key={idx} className="font-semibold">
                                      <span className="inline-flex items-center gap-1">
                                        <BotanicalPlantIcon plantId={p.plantId} plantName={p.plantName} size={15} ariaHidden />
                                        <span>{p.plantName}</span>
                                      </span>
                                      <div className="text-[10px] text-[var(--kulv-text-muted,#5F675A)]">{p.family}</div>
                                    </div>
                                  ))
                                ) : (
                                  <span className="text-[var(--kulv-text-muted,#5F675A)] italic">
                                    {language === 'en' ? 'No records' : 'Andmed puuduvad'}
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Succession Dialog */}
      <AddSuccessionDialog
        isOpen={isAddDialogOpen}
        onClose={() => setIsAddDialogOpen(false)}
        beds={beds}
        plants={plants}
        initialBedId={dialogBedId}
        initialSlot={activeSlotToEdit}
        targetYear={selectedYear}
        language={language}
      />

      {/* Seasonal Sowing Print & Export Dialog */}
      <SeasonalSowingPrintDialog
        isOpen={showPrintDialog}
        onClose={() => setShowPrintDialog(false)}
        plants={plants}
        beds={beds}
        language={language}
      />
    </div>
  );
};
