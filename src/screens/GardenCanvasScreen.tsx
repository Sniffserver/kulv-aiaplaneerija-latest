import React, { useState, useMemo, useEffect, Suspense } from 'react';
import { useGarden } from '../context/GardenContext';
import { useYardStore } from '../stores/yardStore';
import { YardObjectDock } from '../components/garden/YardObjectDock';
import { YardMasterPlanCanvas } from '../components/garden/YardMasterPlanCanvas';
import { ConfirmDeleteDialog } from '../components/dialogs/ConfirmDeleteDialog';
import { GardenBed } from '../types';
import { EntityPreset } from '../data/gardenEntityPresets';
import { PrintableGardenReport } from '../components/garden/PrintableGardenReport';
import { GardenBedTrackerPanel } from '../components/garden/GardenBedTrackerPanel';
import { MultiYearRotationMatrixPanel } from '../components/garden/MultiYearRotationMatrixPanel';
import { lazyWithRetry } from '../lib/lazyWithRetry';
import { Map, Grid, ArrowLeft, Calendar, Printer, ClipboardList } from 'lucide-react';

const BedDetailDrawer = lazyWithRetry(() =>
  import('../components/garden/BedDetailDrawer').then((m) => ({ default: m.BedDetailDrawer }))
);
const CropRotationTimeline = lazyWithRetry(() =>
  import('../components/garden/CropRotationTimeline').then((m) => ({ default: m.CropRotationTimeline }))
);

interface GardenCanvasScreenProps {
  onOpenAddBed: () => void;
  onOpenQuickHarvest?: (bedId?: string) => void;
  rotationFocusRequest?: { bedId?: string; nonce: number } | null;
  onAskAdvisor?: (opts: { initialPrompt: string; focusBedId?: string }) => void;
}

export const GardenCanvasScreen: React.FC<GardenCanvasScreenProps> = ({
  onOpenAddBed,
  onOpenQuickHarvest,
  rotationFocusRequest,
  onAskAdvisor
}) => {
  const {
    beds,
    plants,
    journal,
    deleteBed,
    duplicateBed,
    plantInBed,
    removePlantFromBed,
    addYardEntity,
    yardPlan,
    language,
    settings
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
  const [bedToDelete, setBedToDelete] = useState<GardenBed | null>(null);

  useEffect(() => {
    if (!rotationFocusRequest) return;
    setPlannerMode('timeline');
    setRotationSubMode('matrix');
    setFocusedRotationBedId(rotationFocusRequest.bedId ?? null);
  }, [rotationFocusRequest]);

  // Keep selected bed valid
  const currentBed = beds.find((b) => b.id === selectedBedId) || beds[0] || null;
  const activeCanvasBed = useMemo(
    () => beds.find((b) => b.id === canvasSelectedEntityId) || null,
    [beds, canvasSelectedEntityId]
  );

  const handleAddPreset = (preset: EntityPreset) => {
    addYardEntity(preset);
  };

  const handleDropPreset = (preset: EntityPreset, x: number, y: number) => {
    addYardEntity(preset, x, y);
  };

  const [drawerInitialTab, setDrawerInitialTab] = useState<'layout' | 'arrange' | 'agronomy'>('layout');

  const handleOpenBedDetail = (bedId: string) => {
    setSelectedBedId(bedId);
    setDrawerInitialTab('layout');
    setIsBedDrawerOpen(true);
  };

  const handleOptimizeBedDetail = (bedId: string) => {
    setSelectedBedId(bedId);
    setDrawerInitialTab('arrange');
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
    () => beds.reduce((sum, bed) => sum + (bed.plantings?.length || 0), 0),
    [beds]
  );

  const isEn = language === 'en';

  return (
    <div className="flex flex-col h-full p-4 sm:p-6 gap-5 max-w-7xl mx-auto w-full">
      {/* Calm Workspace Header & Planner Mode Switcher */}
      <header className="p-4 sm:p-5 rounded-2xl kulv-herbarium-surface border border-[var(--kulv-border,#C9BFA9)] flex flex-col gap-3.5 kulv-organic-enter">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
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
                      : 'Viljavaheldus ja peenarde ajalugu'
                    : isEn
                      ? '2D Yard Master Plan'
                      : '2D Aiakrundiplaan'}
              </h1>
              <span className="font-mono text-xs font-medium tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                · {beds.length} {isEn ? (beds.length === 1 ? 'bed' : 'beds') : beds.length === 1 ? 'peenar' : 'peenart'} ·{' '}
                {totalPlantedCount} {isEn ? 'plantings' : 'taime'}
              </span>
            </div>
            <p className="text-xs sm:text-[13px] text-[var(--kulv-text-muted,#5F675A)] mt-1 mb-0">
              {plannerMode === 'tracker'
                ? isEn
                  ? 'Review active beds, coverage, and seasonal yields at a glance.'
                  : 'Vaata aktiivseid peenraid, täituvust ja hooaja saagikust ühes rahulikus vaates.'
                : plannerMode === 'timeline'
                  ? isEn
                    ? 'Keep soil healthy with multi-year crop family rotation and succession planning.'
                    : 'Hoia muld elujõuline mitmeaastase viljavahelduse ja järjestikülvidega.'
                  : isEn
                    ? `Arrange beds, paths, and greenhouse zones on your ${yardPlan.widthM}m × ${yardPlan.lengthM}m plot.`
                    : `Paiguta peenrad, teerajad ja kasvuhoone oma ${yardPlan.widthM}m × ${yardPlan.lengthM}m krundil.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {plannerMode !== 'yard' && (
              <button
                type="button"
                onClick={() => setPlannerMode('yard')}
                className="min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)] transition-colors kulv-spring-press"
              >
                <ArrowLeft size={14} aria-hidden="true" />
                <span>{isEn ? 'Back to Yard Plan' : 'Tagasi krundiplaanile'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (activeCanvasBed) {
                  setSelectedBedId(activeCanvasBed.id);
                }
                setIsBedDrawerOpen(true);
              }}
              data-testid="planner_mode_bed_btn"
              aria-expanded={isBedDrawerOpen}
              className="min-h-[44px] px-4 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer hover:bg-[var(--kulv-primary-hover,#3D5636)] transition-colors kulv-spring-press"
            >
              <Grid size={15} aria-hidden="true" />
              <span>
                {activeCanvasBed
                  ? isEn
                    ? `Design: ${activeCanvasBed.name}`
                    : `Kujunda: ${activeCanvasBed.name}`
                  : isEn
                    ? 'Bed Detail Grid'
                    : 'Peenra detailvaade'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)] transition-colors kulv-spring-press"
            >
              <Printer size={15} aria-hidden="true" />
              <span>{isEn ? 'Print Report' : 'Trüki raport'}</span>
            </button>
          </div>
        </div>

        {/* Clean Segmented Mode Switcher */}
        <div
          role="tablist"
          aria-label={isEn ? 'Planner view mode' : 'Planeerija vaate režiim'}
          className="kulv-segmented-control self-start max-w-full overflow-x-auto"
        >
          {/* 2D Plan Button */}
          <button
            type="button"
            role="tab"
            aria-selected={plannerMode === 'yard'}
            onClick={() => setPlannerMode('yard')}
            data-testid="planner_mode_yard_btn"
            className={`kulv-segmented-control__item whitespace-nowrap kulv-spring-press ${
              plannerMode === 'yard' ? 'kulv-segmented-control__item--active' : ''
            }`}
          >
            <Map size={15} aria-hidden="true" />
            <span>
              {isEn
                ? `2D Layout (${yardPlan.widthM}m × ${yardPlan.lengthM}m)`
                : `2D Plaan (${yardPlan.widthM}m × ${yardPlan.lengthM}m)`}
            </span>
          </button>

          {/* Beds & Season Tracker Button */}
          <button
            type="button"
            role="tab"
            aria-selected={plannerMode === 'tracker'}
            onClick={() => setPlannerMode('tracker')}
            data-testid="planner_mode_tracker_btn"
            className={`kulv-segmented-control__item whitespace-nowrap kulv-spring-press ${
              plannerMode === 'tracker' ? 'kulv-segmented-control__item--active' : ''
            }`}
          >
            <ClipboardList size={15} aria-hidden="true" />
            <span>
              {isEn ? `Beds & Tracker (${beds.length})` : `Peenrad & Ülevaade (${beds.length})`}
            </span>
          </button>

          {/* Crop Rotation & Succession Timeline Button */}
          <button
            type="button"
            role="tab"
            aria-selected={plannerMode === 'timeline'}
            onClick={() => setPlannerMode('timeline')}
            data-testid="planner_mode_timeline_btn"
            className={`kulv-segmented-control__item whitespace-nowrap kulv-spring-press ${
              plannerMode === 'timeline' ? 'kulv-segmented-control__item--active' : ''
            }`}
          >
            <Calendar size={15} aria-hidden="true" />
            <span>{isEn ? 'Crop Rotation & Timeline' : 'Külvikord & Ajajoon'}</span>
          </button>
        </div>
      </header>

      {/* MODE 1: YARD MASTER PLAN (Authoritative 2D Metric Canvas) */}
      {plannerMode === 'yard' && (
        <div className="flex flex-col gap-3.5 kulv-organic-enter">
          <YardObjectDock
            onAddPreset={handleAddPreset}
            onDragStartPreset={(e, preset) => {
              e.dataTransfer.setData('application/json', JSON.stringify(preset));
            }}
            advancedMode={Boolean(settings?.advancedMode)}
            selectedBed={activeCanvasBed}
            beds={beds}
            plants={plants}
            language={language}
          />

          <YardMasterPlanCanvas
            onSelectBedDetail={handleOpenBedDetail}
            onOptimizeBedDetail={handleOptimizeBedDetail}
            onDropPreset={handleDropPreset}
            onAskAdvisor={onAskAdvisor}
          />
        </div>
      )}

      {/* MODE 2: BEDS & SEASON TRACKER (Desktop Ledger + Mobile Cards) */}
      {plannerMode === 'tracker' && (
        <GardenBedTrackerPanel
          beds={beds}
          allPlants={plants}
          journal={journal}
          language={language}
          onOpenBedDesigner={handleOpenBedDetail}
          onLocateBedOnMap={handleLocateBedOnMap}
          onOpenAddBed={onOpenAddBed}
          onOpenQuickHarvest={onOpenQuickHarvest}
          onOpenRotationForBed={handleOpenRotationForBed}
        />
      )}

      {/* MODE 3: MULTI-YEAR CROP ROTATION & SUCCESSION HUB */}
      {plannerMode === 'timeline' && (
        <div className="flex flex-col gap-3 kulv-organic-enter">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div
              role="tablist"
              aria-label={language === 'en' ? 'Crop rotation workspace view' : 'Viljavahelduse töövaade'}
              className="inline-flex items-center p-1 rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)] border border-[var(--kulv-border,#C9BFA9)]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={rotationSubMode === 'matrix'}
                data-testid="rotation_subtab_matrix"
                onClick={() => setRotationSubMode('matrix')}
                className={`min-h-[44px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors kulv-spring-press ${
                  rotationSubMode === 'matrix'
                    ? 'bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] shadow-xs'
                    : 'bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)]'
                }`}
              >
                {language === 'en' ? 'Rotation Matrix & Conflicts' : 'Viljavahelduse maatriks'}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={rotationSubMode === 'gantt'}
                data-testid="rotation_subtab_gantt"
                onClick={() => setRotationSubMode('gantt')}
                className={`min-h-[44px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors kulv-spring-press ${
                  rotationSubMode === 'gantt'
                    ? 'bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] shadow-xs'
                    : 'bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)]'
                }`}
              >
                {language === 'en' ? 'Seasonal Succession Gantt' : 'Hooaja järjestikülvi ajajoon'}
              </button>
            </div>
          </div>

          {rotationSubMode === 'matrix' ? (
            <MultiYearRotationMatrixPanel
              beds={beds}
              allPlants={plants}
              language={language}
              focusedBedId={focusedRotationBedId}
              onClearFocusedBed={() => setFocusedRotationBedId(null)}
              onOpenBedDesigner={handleOpenBedDetail}
              onOpenAddBed={onOpenAddBed}
              onAskAdvisor={onAskAdvisor}
            />
          ) : (
            <Suspense
              fallback={
                <div
                  aria-hidden="true"
                  className="min-h-[320px] rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] animate-pulse motion-reduce:animate-none"
                />
              }
            >
              <CropRotationTimeline beds={beds} plants={plants} language={language} />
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
            }}
            beds={beds}
            currentBed={currentBed}
            onSelectBed={(bedId) => setSelectedBedId(bedId)}
            onOpenAddBed={onOpenAddBed}
            onDuplicateBed={(bedId) => {
              const clonedId = duplicateBed(bedId);
              if (clonedId) setSelectedBedId(clonedId);
            }}
            onRequestDeleteBed={(bed) => setBedToDelete(bed)}
            onAskAdvisor={onAskAdvisor}
            allPlants={plants}
            onPlantInCell={plantInBed}
            onRemoveFromCell={removePlantFromBed}
            initialDesignerTab={drawerInitialTab}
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
            : `Kas soovid kindlasti peenra "${bedToDelete?.name}" ja sellele istutatud taimed kustutada? Seda tegevust ei saa tagasi võtta.`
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
