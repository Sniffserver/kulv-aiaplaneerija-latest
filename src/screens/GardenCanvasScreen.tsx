import React, { useState, useMemo, useEffect, useRef, Suspense } from 'react';
import { useGarden } from '../context/GardenContext';
import { useTablistNavigation } from '../hooks/useTablistNavigation';
import { useYardStore } from '../stores/yardStore';
import { YardObjectDock } from '../components/garden/YardObjectDock';
import { YardMasterPlanCanvas } from '../components/garden/YardMasterPlanCanvas';
import { YardBedsListPanel } from '../components/garden/YardBedsListPanel';
import { ConfirmDeleteDialog } from '../components/dialogs/ConfirmDeleteDialog';
import { GardenBed, Plant } from '../types';
import { EntityPreset } from '../data/gardenEntityPresets';
import { PrintableGardenReport } from '../components/garden/PrintableGardenReport';
import { GardenBedTrackerPanel } from '../components/garden/GardenBedTrackerPanel';
import { lazyWithRetry } from '../lib/lazyWithRetry';
import {
  Map,
  Grid,
  ArrowLeft,
  Calendar,
  Printer,
  ClipboardList,
  Plus,
  CheckCircle2,
  AlertTriangle,
  Ruler,
  X
} from 'lucide-react';
import { formatEtCount } from '../i18n/estonianGrammar';
import { BotanicalSprigAccent } from '../components/common/BotanicalOrnaments';
import { buildIsolatedSampleGarden } from '../logic/firstRunAndDrafts';
import { findFirstOpenBedSlot } from '../logic/bedGridMetrics';
import { getLocalTodayDateStr } from '../logic/dateTime';

const BedDetailDrawer = lazyWithRetry(() =>
  import('../components/garden/BedDetailDrawer').then((m) => ({ default: m.BedDetailDrawer }))
);
const CropRotationTimeline = lazyWithRetry(() =>
  import('../components/garden/CropRotationTimeline').then((m) => ({ default: m.CropRotationTimeline }))
);
const MultiYearRotationMatrixPanel = lazyWithRetry(() =>
  import('../components/garden/MultiYearRotationMatrixPanel').then((m) => ({
    default: m.MultiYearRotationMatrixPanel
  }))
);

interface GardenCanvasScreenProps {
  onOpenAddBed: () => void;
  onOpenQuickHarvest?: (bedId?: string) => void;
  onOpenFieldMode?: (bedId?: string) => void;
  onOpenBinder?: () => void;
  bedFocusRequest?: { bedId: string; nonce: number } | null;
  rotationFocusRequest?: { bedId?: string; nonce: number } | null;
  bedPlantFocusRequest?: {
    bedId?: string;
    plantId: string;
    varietyName?: string;
    seedPacketId?: string;
    nonce: number;
  } | null;
  onAskAdvisor?: (opts: { initialPrompt: string; focusBedId?: string }) => void;
  sampleGardenMode?: boolean;
  onExitSampleGarden?: () => void;
  /** Hides the local header Add Bed button when a parent top bar already provides it. */
  hideHeaderAddBed?: boolean;
}

export const GardenCanvasScreen: React.FC<GardenCanvasScreenProps> = ({
  onOpenAddBed,
  onOpenQuickHarvest,
  onOpenFieldMode,
  onOpenBinder,
  bedFocusRequest,
  rotationFocusRequest,
  bedPlantFocusRequest,
  onAskAdvisor,
  sampleGardenMode = false,
  hideHeaderAddBed = false
}) => {
  const {
    beds,
    plants,
    journal,
    deleteBed,
    duplicateBed,
    updateBedConfig,
    plantInBed,
    removePlantFromBed,
    addYardEntity,
    yardPlan,
    language,
    settings,
    lastBedResizeImpact,
    dismissBedResizeImpact
  } = useGarden();
  const canvasSelectedEntityId = useYardStore((s) => s.selectedEntityId);
  const setStoreSelectedEntityId = useYardStore((s) => s.setSelectedEntityId);

  // Primary modes: 'yard' (2D master layout) vs 'tracker' (Beds & Season Tracker) vs 'timeline' (crop rotation)
  const [plannerMode, setPlannerMode] = useState<'yard' | 'tracker' | 'timeline'>(() =>
    rotationFocusRequest ? 'timeline' : 'yard'
  );
  const [rotationSubMode, setRotationSubMode] = useState<'matrix' | 'gantt'>('matrix');
  const [focusedRotationBedId, setFocusedRotationBedId] = useState<string | null>(
    rotationFocusRequest?.bedId ?? null
  );
  const [isBedDrawerOpen, setIsBedDrawerOpen] = useState(false);
  const [selectedBedId, setSelectedBedId] = useState<string>(() => beds[0]?.id || '');
  const [drawerInitialTab, setDrawerInitialTab] = useState<'layout' | 'arrange' | 'agronomy'>('layout');
  const [drawerInitialPlantId, setDrawerInitialPlantId] = useState<string | null>(null);
  const [drawerInitialVarietyName, setDrawerInitialVarietyName] = useState<string | null>(null);
  const [drawerInitialSeedPacketId, setDrawerInitialSeedPacketId] = useState<string | null>(null);
  const [bedToDelete, setBedToDelete] = useState<GardenBed | null>(null);
  const [hoveredBedId, setHoveredBedId] = useState<string | null>(null);
  const [focusBedRequest, setFocusBedRequest] = useState<{ bedId: string; nonce: number } | null>(null);
  const [presetAddedNotice, setPresetAddedNotice] = useState<string | null>(null);
  const presetNoticeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (presetNoticeTimerRef.current !== null) {
        window.clearTimeout(presetNoticeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!rotationFocusRequest) return;
    setPlannerMode('timeline');
    setRotationSubMode('matrix');
    setFocusedRotationBedId(rotationFocusRequest.bedId ?? null);
  }, [rotationFocusRequest]);

  useEffect(() => {
    if (!bedPlantFocusRequest) return;
    setPlannerMode('yard');
    if (bedPlantFocusRequest.bedId) {
      setSelectedBedId(bedPlantFocusRequest.bedId);
    }
    setDrawerInitialTab('layout');
    setDrawerInitialPlantId(bedPlantFocusRequest.plantId);
    setDrawerInitialVarietyName(bedPlantFocusRequest.varietyName || null);
    setDrawerInitialSeedPacketId(bedPlantFocusRequest.seedPacketId || null);
    setIsBedDrawerOpen(true);
  }, [bedPlantFocusRequest]);

  useEffect(() => {
    if (!bedFocusRequest) return;
    setPlannerMode('yard');
    setSelectedBedId(bedFocusRequest.bedId);
    setStoreSelectedEntityId(bedFocusRequest.bedId);
    setDrawerInitialTab('layout');
    setDrawerInitialPlantId(null);
    setDrawerInitialVarietyName(null);
    setDrawerInitialSeedPacketId(null);
    setIsBedDrawerOpen(true);
  }, [bedFocusRequest, setStoreSelectedEntityId]);

  const displayedBeds = useMemo(() => {
    if (!sampleGardenMode) return beds;
    const todayIso = getLocalTodayDateStr();
    return buildIsolatedSampleGarden(language === 'en' ? 'en' : 'et', todayIso).beds;
  }, [sampleGardenMode, beds, language]);

  // Keep selected bed valid
  const currentBed = displayedBeds.find((b) => b.id === selectedBedId) || displayedBeds[0] || null;
  const activeCanvasBed = useMemo(
    () => displayedBeds.find((b) => b.id === canvasSelectedEntityId) || null,
    [displayedBeds, canvasSelectedEntityId]
  );

  const handleUpdateBedDimensionsFromList = (
    bedId: string,
    width: number,
    length: number,
    name?: string
  ) => {
    if (sampleGardenMode) return;
    updateBedConfig(bedId, {
      width,
      length,
      ...(name ? { name } : {})
    });
  };

  const handleAddPlantFromList = (bedId: string, plant: Plant): boolean => {
    if (sampleGardenMode) return false;
    const targetBed = beds.find((b) => b.id === bedId);
    if (!targetBed) return false;
    const slot = findFirstOpenBedSlot(targetBed);
    if (!slot) return false;
    plantInBed(bedId, plant, slot.gridX, slot.gridY);
    return true;
  };

  const handleRemovePlantFromList = (bedId: string, cellId: string) => {
    if (sampleGardenMode) return;
    const targetBed = beds.find((b) => b.id === bedId);
    const cell = targetBed?.plantings.find((c) => c.id === cellId);
    if (!cell) return;
    removePlantFromBed(bedId, cell.gridX, cell.gridY, cell.seasonWave);
  };

  const announcePresetAdded = (preset: EntityPreset) => {
    const title = language === 'en' && preset.nameEn ? preset.nameEn : preset.name;
    setPresetAddedNotice(
      language === 'en' ? `Added "${title}" to your 2D yard plan.` : `Lisatud aiaplaanile: „${title}“.`
    );
    if (presetNoticeTimerRef.current !== null) {
      window.clearTimeout(presetNoticeTimerRef.current);
    }
    presetNoticeTimerRef.current = window.setTimeout(() => {
      setPresetAddedNotice(null);
      presetNoticeTimerRef.current = null;
    }, 3200);
  };

  const handleAddPreset = (preset: EntityPreset) => {
    const newId = addYardEntity(preset);
    if (newId) setStoreSelectedEntityId(newId);
    announcePresetAdded(preset);
  };

  const handleDropPreset = (preset: EntityPreset, x: number, y: number) => {
    const newId = addYardEntity(preset, x, y);
    if (newId) setStoreSelectedEntityId(newId);
    announcePresetAdded(preset);
  };

  const handleOpenBedDetail = (bedId: string) => {
    setSelectedBedId(bedId);
    setDrawerInitialTab('layout');
    setDrawerInitialPlantId(null);
    setDrawerInitialVarietyName(null);
    setDrawerInitialSeedPacketId(null);
    setIsBedDrawerOpen(true);
  };

  const handleOptimizeBedDetail = (bedId: string) => {
    setSelectedBedId(bedId);
    setDrawerInitialTab('arrange');
    setDrawerInitialPlantId(null);
    setDrawerInitialVarietyName(null);
    setDrawerInitialSeedPacketId(null);
    setIsBedDrawerOpen(true);
  };

  const handleLocateBedOnMap = (bedId: string) => {
    setSelectedBedId(bedId);
    setStoreSelectedEntityId(bedId);
    setPlannerMode('yard');
  };

  const handleOpenRotationForBed = (bedId?: string) => {
    setFocusedRotationBedId(bedId ?? null);
    setRotationSubMode('matrix');
    setPlannerMode('timeline');
  };

  const totalPlantedCount = useMemo(
    () => displayedBeds.reduce((sum, bed) => sum + (bed.plantings?.length || 0), 0),
    [displayedBeds]
  );

  const isEn = language === 'en';

  const handlePlannerModeTabKeyDown = useTablistNavigation(
    ['yard', 'tracker', 'timeline'] as const,
    plannerMode,
    setPlannerMode
  );

  const handleRotationSubTabKeyDown = useTablistNavigation(
    ['matrix', 'gantt'] as const,
    rotationSubMode,
    setRotationSubMode
  );

  return (
    <div className="flex flex-col h-full p-2.5 sm:p-4 lg:px-6 gap-2.5 sm:gap-3.5 max-w-7xl mx-auto w-full">
      {/* Calm Workspace Header & Planner Mode Switcher */}
      <header className="relative overflow-hidden p-3 sm:p-4 rounded-2xl kulv-herbarium-surface border border-[var(--kulv-border,#C9BFA9)] flex flex-col gap-2 sm:gap-2.5 kulv-organic-enter">
        <BotanicalSprigAccent variant="sprout" position="top-right" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2 sm:gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
              <h1
                data-testid="garden_workspace_title"
                className="font-serif-display text-balance text-2xl sm:text-[26px] font-bold tracking-tight text-[var(--kulv-text,#2A2E24)] m-0"
              >
                {plannerMode === 'tracker'
                  ? isEn
                    ? 'Beds & Season Tracker'
                    : 'Peenrad ja hooaja ülevaade'
                  : plannerMode === 'timeline'
                    ? isEn
                      ? 'Crop Rotation & Bed History'
                      : 'Külvikord ja peenarde ajalugu'
                    : isEn
                      ? '2D Yard Master Plan'
                      : '2D aiaplaan'}
              </h1>
              <span className="font-mono text-xs font-medium tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                · {isEn ? `${displayedBeds.length} ${displayedBeds.length === 1 ? 'bed' : 'beds'}` : formatEtCount(displayedBeds.length, 'peenar', 'peenart')} ·{' '}
                {isEn ? `${totalPlantedCount} ${totalPlantedCount === 1 ? 'planting' : 'plantings'}` : formatEtCount(totalPlantedCount, 'taim', 'taime')}
              </span>
            </div>
            <p className="text-xs sm:text-[13px] text-[var(--kulv-text-muted,#5F675A)] mt-1 mb-0">
              {plannerMode === 'tracker'
                ? isEn
                  ? 'Review active beds, coverage, and seasonal yields at a glance.'
                  : 'Vaata peenraid, täituvust ja hooaja saaki ühes rahulikus vaates.'
                : plannerMode === 'timeline'
                  ? isEn
                    ? 'Keep soil healthy with multi-year crop family rotation and succession planning.'
                    : 'Hoia muld terve mitmeaastase külvikorra ja järelkülvidega.'
                  : isEn
                    ? `Arrange beds, paths, and greenhouse zones on your ${yardPlan.widthM} m × ${yardPlan.lengthM} m plot.`
                    : `Paiguta peenrad, teerajad ja kasvuhoone oma ${yardPlan.widthM} m × ${yardPlan.lengthM} m krundile.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {plannerMode !== 'yard' && (
              <button
                type="button"
                onClick={() => setPlannerMode('yard')}
                className="min-h-[44px] px-3.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)] transition-colors kulv-spring-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              >
                <ArrowLeft size={14} aria-hidden="true" />
                <span>{isEn ? 'Back to Yard Plan' : 'Tagasi aiaplaanile'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (activeCanvasBed) {
                  setSelectedBedId(activeCanvasBed.id);
                }
                setDrawerInitialPlantId(null);
                setIsBedDrawerOpen(true);
              }}
              data-testid="planner_mode_bed_btn"
              aria-expanded={isBedDrawerOpen}
              className="min-h-[44px] px-4 rounded-lg border-none bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer hover:bg-[var(--kulv-primary-hover,#3D5636)] transition-colors kulv-spring-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--kulv-surface,#FFFDF8)]"
            >
              <Grid size={15} className="shrink-0" aria-hidden="true" />
              <span className="truncate max-w-[200px] sm:max-w-[260px]">
                {activeCanvasBed
                  ? isEn
                    ? `Design: ${activeCanvasBed.name}`
                    : `Kujunda: ${activeCanvasBed.name}`
                  : isEn
                    ? 'Bed Designer'
                    : 'Peenra kujundaja'}
              </span>
            </button>

            {!hideHeaderAddBed && (
              <button
                type="button"
                onClick={onOpenAddBed}
                data-testid="garden_header_add_bed_btn"
                className="min-h-[44px] px-3.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)] transition-colors kulv-spring-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              >
                <Plus size={15} aria-hidden="true" />
                <span>{isEn ? 'Add Bed' : 'Lisa peenar'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => (onOpenBinder ? onOpenBinder() : window.print())}
              className="min-h-[44px] px-3 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)]/60 text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)] transition-colors kulv-spring-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              <Printer size={15} aria-hidden="true" />
              <span>{isEn ? 'Print Binder' : 'Prindi aiamapp'}</span>
            </button>
          </div>
        </div>

        {/* Clean Segmented Mode Switcher */}
        <div
          role="tablist"
          aria-label={isEn ? 'Planner view mode' : 'Planeerija vaate režiim'}
          onKeyDown={handlePlannerModeTabKeyDown}
          className="kulv-segmented-control self-start max-w-full overflow-x-auto"
        >
          {/* 2D Plan Button */}
          <button
            type="button"
            role="tab"
            tabIndex={plannerMode === 'yard' ? 0 : -1}
            aria-selected={plannerMode === 'yard'}
            onClick={() => setPlannerMode('yard')}
            data-testid="planner_mode_yard_btn"
            className={`kulv-segmented-control__item whitespace-nowrap tabular-nums kulv-spring-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
              plannerMode === 'yard' ? 'kulv-segmented-control__item--active' : ''
            }`}
          >
            <Map size={15} aria-hidden="true" />
            <span>
              {isEn ? '2D Layout' : '2D plaan'}
              <span className="hidden sm:inline">{` (${yardPlan.widthM} m × ${yardPlan.lengthM} m)`}</span>
            </span>
          </button>

          {/* Beds & Season Tracker Button */}
          <button
            type="button"
            role="tab"
            tabIndex={plannerMode === 'tracker' ? 0 : -1}
            aria-selected={plannerMode === 'tracker'}
            onClick={() => setPlannerMode('tracker')}
            data-testid="planner_mode_tracker_btn"
            className={`kulv-segmented-control__item whitespace-nowrap tabular-nums kulv-spring-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
              plannerMode === 'tracker' ? 'kulv-segmented-control__item--active' : ''
            }`}
          >
            <ClipboardList size={15} aria-hidden="true" />
            <span>
              {isEn ? 'Beds' : 'Peenrad'}
              <span className="hidden sm:inline">{isEn ? ' & Tracker' : ' ja ülevaade'}</span>
              {` (${displayedBeds.length})`}
            </span>
          </button>

          {/* Crop Rotation & Succession Timeline Button */}
          <button
            type="button"
            role="tab"
            tabIndex={plannerMode === 'timeline' ? 0 : -1}
            aria-selected={plannerMode === 'timeline'}
            onClick={() => setPlannerMode('timeline')}
            data-testid="planner_mode_timeline_btn"
            className={`kulv-segmented-control__item whitespace-nowrap kulv-spring-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
              plannerMode === 'timeline' ? 'kulv-segmented-control__item--active' : ''
            }`}
          >
            <Calendar size={15} aria-hidden="true" />
            <span>
              {isEn ? 'Rotation' : 'Külvikord'}
              <span className="hidden sm:inline">{isEn ? ' & Timeline' : ' ja ajajoon'}</span>
            </span>
          </button>
        </div>
      </header>

      {/* Bed Resize Impact Notice (recalculated BOM/volume + non-destructive out-of-bounds review) */}
      {lastBedResizeImpact && (
        <section
          role={lastBedResizeImpact.outOfBoundsPlantings.length > 0 ? 'alert' : 'status'}
          aria-live="polite"
          data-testid="bed_resize_impact_banner"
          className={`kulv-organic-enter rounded-xl border p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            lastBedResizeImpact.outOfBoundsPlantings.length > 0
              ? 'border-[var(--kulv-warning,#B8761B)]/60 bg-[var(--kulv-accent-soft,#F3D8C2)]/65 dark:bg-[var(--kulv-surface-muted,#2E2A22)] text-[var(--kulv-text,#2A2E24)]'
              : 'border-[var(--kulv-primary,#4F6B45)]/45 bg-[var(--kulv-primary-soft,#E2ECE3)]/75 text-[var(--kulv-text,#2A2E24)]'
          }`}
        >
          <div className="flex items-start gap-2.5 min-w-0">
            {lastBedResizeImpact.outOfBoundsPlantings.length > 0 ? (
              <AlertTriangle
                size={18}
                className="shrink-0 mt-0.5 text-[var(--kulv-warning-text,#7A4B00)]"
                aria-hidden="true"
              />
            ) : (
              <Ruler
                size={18}
                className="shrink-0 mt-0.5 text-[var(--kulv-primary,#4F6B45)]"
                aria-hidden="true"
              />
            )}
            <div className="min-w-0">
              <p className="m-0 text-sm font-semibold text-[var(--kulv-text,#2A2E24)] leading-snug">
                {isEn ? lastBedResizeImpact.summaryEn : lastBedResizeImpact.summaryEt}
              </p>
              <p className="m-0 mt-1 text-xs font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                {lastBedResizeImpact.bedName} · {lastBedResizeImpact.nextAreaM2.toFixed(1)} m² ·{' '}
                {lastBedResizeImpact.nextSoilLiters} l{' '}
                {isEn ? 'soil estimate' : 'mullahinnang'}
                {lastBedResizeImpact.outOfBoundsPlantings.length > 0 && (
                  <>
                    {' · '}
                    {isEn ? 'Outside bounds:' : 'Peenrast väljas:'}{' '}
                    {lastBedResizeImpact.outOfBoundsPlantings
                      .map((p) => p.plantName)
                      .slice(0, 4)
                      .join(', ')}
                    {lastBedResizeImpact.outOfBoundsPlantings.length > 4
                      ? ` +${lastBedResizeImpact.outOfBoundsPlantings.length - 4}`
                      : ''}
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            {lastBedResizeImpact.outOfBoundsPlantings.length > 0 && (
              <button
                type="button"
                data-testid="bed_resize_view_layout_btn"
                onClick={() => handleOpenBedDetail(lastBedResizeImpact.bedId)}
                className="min-h-[44px] px-4 rounded-lg border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-xs sm:text-[13px] font-semibold cursor-pointer whitespace-nowrap transition-colors kulv-spring-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--kulv-surface,#FFFDF8)]"
              >
                {isEn ? 'Inspect layout' : 'Vaata paigutust'}
              </button>
            )}
            <button
              type="button"
              data-testid="bed_resize_dismiss_btn"
              onClick={dismissBedResizeImpact}
              aria-label={isEn ? 'Dismiss resize notice' : 'Sulge mõõtude muutmise teade'}
              className="min-h-[44px] min-w-[44px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] inline-flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </section>
      )}

      {/* MODE 1: YARD MASTER PLAN (Authoritative 2D Metric Canvas) */}
      {plannerMode === 'yard' && (
        <div className="flex flex-col gap-3.5 kulv-organic-enter">
          {presetAddedNotice && (
            <div
              role="status"
              aria-live="polite"
              data-testid="garden_preset_added_toast"
              className="kulv-organic-enter flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[var(--kulv-primary,#4F6B45)]/40 bg-[var(--kulv-primary-soft,#E2ECE3)] text-xs font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]"
            >
              <CheckCircle2 size={15} className="shrink-0" aria-hidden="true" />
              <span>{presetAddedNotice}</span>
            </div>
          )}

          <YardObjectDock
            onAddPreset={handleAddPreset}
            onDragStartPreset={(e, preset) => {
              e.dataTransfer.setData('application/json', JSON.stringify(preset));
            }}
            advancedMode={Boolean(settings?.advancedMode)}
            selectedBed={activeCanvasBed}
            selectedEntityId={canvasSelectedEntityId}
            beds={displayedBeds}
            plants={plants}
            language={language}
          />

          <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,330px)_minmax(0,1fr)] gap-3.5 items-start min-w-0">
            <YardBedsListPanel
              beds={displayedBeds}
              plants={plants}
              selectedBedId={canvasSelectedEntityId || selectedBedId || null}
              hoveredBedId={hoveredBedId}
              language={language}
              isSampleMode={sampleGardenMode}
              onSelectBed={(bedId) => {
                setSelectedBedId(bedId);
                setStoreSelectedEntityId(bedId);
                setFocusBedRequest({ bedId, nonce: Date.now() });
              }}
              onHoverBed={setHoveredBedId}
              onOpenBedDetail={handleOpenBedDetail}
              onOpenAddBed={onOpenAddBed}
              onUpdateBedDimensions={handleUpdateBedDimensionsFromList}
              onAddPlantToBed={handleAddPlantFromList}
              onRemovePlantFromBed={handleRemovePlantFromList}
              onRequestDeleteBed={(bed) => setBedToDelete(bed)}
            />

            <div className="min-w-0">
              <YardMasterPlanCanvas
                onSelectBedDetail={handleOpenBedDetail}
                onOptimizeBedDetail={handleOptimizeBedDetail}
                onDropPreset={handleDropPreset}
                onAskAdvisor={onAskAdvisor}
                externalHoveredEntityId={hoveredBedId}
                focusEntityRequest={focusBedRequest}
              />
            </div>
          </div>
        </div>
      )}

      {/* MODE 2: BEDS & SEASON TRACKER (Desktop Ledger + Mobile Cards) */}
      {plannerMode === 'tracker' && (
        <GardenBedTrackerPanel
          beds={displayedBeds}
          allPlants={plants}
          journal={journal}
          language={language}
          onOpenBedDesigner={handleOpenBedDetail}
          onLocateBedOnMap={handleLocateBedOnMap}
          onOpenAddBed={onOpenAddBed}
          onOpenQuickHarvest={onOpenQuickHarvest}
          onOpenFieldModeForBed={onOpenFieldMode ? (bedId) => onOpenFieldMode(bedId) : undefined}
          onOpenRotationForBed={handleOpenRotationForBed}
        />
      )}

      {/* MODE 3: MULTI-YEAR CROP ROTATION & SUCCESSION HUB */}
      {plannerMode === 'timeline' && (
        <div className="flex flex-col gap-3 kulv-organic-enter">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div
              role="tablist"
              aria-label={language === 'en' ? 'Crop rotation workspace view' : 'Külvikorra töövaade'}
              onKeyDown={handleRotationSubTabKeyDown}
              className="inline-flex items-center p-1 rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)] border border-[var(--kulv-border,#C9BFA9)]"
            >
              <button
                type="button"
                role="tab"
                tabIndex={rotationSubMode === 'matrix' ? 0 : -1}
                aria-selected={rotationSubMode === 'matrix'}
                data-testid="rotation_subtab_matrix"
                onClick={() => setRotationSubMode('matrix')}
                className={`min-h-[44px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors kulv-spring-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                  rotationSubMode === 'matrix'
                    ? 'bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] shadow-xs'
                    : 'bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)]'
                }`}
              >
                {language === 'en' ? 'Rotation Matrix & Conflicts' : 'Külvikorra tabel'}
              </button>
              <button
                type="button"
                role="tab"
                tabIndex={rotationSubMode === 'gantt' ? 0 : -1}
                aria-selected={rotationSubMode === 'gantt'}
                data-testid="rotation_subtab_gantt"
                onClick={() => setRotationSubMode('gantt')}
                className={`min-h-[44px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors kulv-spring-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                  rotationSubMode === 'gantt'
                    ? 'bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] shadow-xs'
                    : 'bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)]'
                }`}
              >
                {language === 'en' ? 'Seasonal Succession Gantt' : 'Hooaja järelkülvide ajajoon'}
              </button>
            </div>
          </div>

          {rotationSubMode === 'matrix' ? (
            <Suspense
              fallback={
                <div
                  aria-hidden="true"
                  className="min-h-[320px] rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] animate-pulse motion-reduce:animate-none"
                />
              }
            >
              <MultiYearRotationMatrixPanel
                beds={displayedBeds}
                allPlants={plants}
                language={language}
                focusedBedId={focusedRotationBedId}
                onClearFocusedBed={() => setFocusedRotationBedId(null)}
                onOpenBedDesigner={handleOpenBedDetail}
                onOpenAddBed={onOpenAddBed}
                onAskAdvisor={onAskAdvisor}
              />
            </Suspense>
          ) : (
            <Suspense
              fallback={
                <div
                  aria-hidden="true"
                  className="min-h-[320px] rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] animate-pulse motion-reduce:animate-none"
                />
              }
            >
              <CropRotationTimeline beds={displayedBeds} plants={plants} language={language} />
            </Suspense>
          )}
        </div>
      )}

      {/* Contextual Quick Bed Detail Drawer */}
      {isBedDrawerOpen && (
        <Suspense fallback={null}>
          <BedDetailDrawer
            isOpen={isBedDrawerOpen}
            onClose={() => {
              setIsBedDrawerOpen(false);
              setDrawerInitialTab('layout');
              setDrawerInitialPlantId(null);
            }}
            beds={displayedBeds}
            currentBed={currentBed}
            onSelectBed={(bedId) => setSelectedBedId(bedId)}
            onOpenAddBed={onOpenAddBed}
            onDuplicateBed={
              sampleGardenMode
                ? undefined
                : (bedId) => {
                    const clonedId = duplicateBed(bedId);
                    if (clonedId) setSelectedBedId(clonedId);
                  }
            }
            onRequestDeleteBed={(bed) => {
              if (!sampleGardenMode) setBedToDelete(bed);
            }}
            onAskAdvisor={onAskAdvisor}
            allPlants={plants}
            onPlantInCell={plantInBed}
            onRemoveFromCell={removePlantFromBed}
            initialDesignerTab={drawerInitialTab}
            initialPlantId={drawerInitialPlantId}
            initialVarietyName={drawerInitialVarietyName}
            initialSeedPacketId={drawerInitialSeedPacketId}
            isSampleMode={sampleGardenMode}
            language={language}
          />
        </Suspense>
      )}

      {/* Delete confirmation modal */}
      <ConfirmDeleteDialog
        isOpen={bedToDelete !== null}
        title={language === 'en' ? 'Delete bed' : 'Kustuta peenar'}
        message={
          language === 'en'
            ? `Are you sure you want to delete "${bedToDelete?.name}" and its planted crops? This action cannot be undone.`
            : `Kas soovid kindlasti peenra „${bedToDelete?.name}“ ja sellele istutatud taimed kustutada? Seda tegevust ei saa tagasi võtta.`
        }
        confirmLabel={language === 'en' ? 'Delete bed' : 'Kustuta peenar'}
        cancelLabel={language === 'en' ? 'Cancel' : 'Loobu'}
        onConfirm={() => {
          if (bedToDelete) {
            deleteBed(bedToDelete.id);
            setBedToDelete(null);
          }
        }}
        onCancel={() => setBedToDelete(null)}
      />
      <PrintableGardenReport />
    </div>
  );
};
