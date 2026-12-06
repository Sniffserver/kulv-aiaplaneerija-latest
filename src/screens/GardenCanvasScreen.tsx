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
}

export const GardenCanvasScreen: React.FC<GardenCanvasScreenProps> = ({
  onOpenAddBed,
  onOpenQuickHarvest,
  rotationFocusRequest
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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', padding: '14px 16px', gap: '12px' }}>
      {/* Top Workspace Header & Planner Mode Switcher */}
      <div
        className="kulv-paper-card"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '10px',
          padding: '10px 14px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
          <h1
            data-testid="garden_workspace_title"
            className="font-serif-display"
            style={{
              fontSize: '20px',
              fontWeight: 700,
              color: 'var(--kulv-text, #2A2E24)',
              margin: 0,
              letterSpacing: '-0.02em'
            }}
          >
            {plannerMode === 'tracker'
              ? language === 'en'
                ? 'Beds & Season Tracker'
                : 'Peenrad ja hooaja ülevaade'
              : plannerMode === 'timeline'
                ? language === 'en'
                  ? 'Crop Rotation & Bed History'
                  : 'Viljavaheldus ja peenarde ajalugu'
                : language === 'en'
                  ? '2D Yard Master Plan'
                  : '2D Aiakrundiplaan'}
          </h1>

          <div
            role="tablist"
            aria-label={language === 'en' ? 'Planner view mode' : 'Planeerija vaate režiim'}
            className="kulv-segmented-control"
          >
            {/* 2D Plan Button */}
            <button
              type="button"
              role="tab"
              aria-selected={plannerMode === 'yard'}
              onClick={() => setPlannerMode('yard')}
              data-testid="planner_mode_yard_btn"
              className={`kulv-segmented-control__item ${
                plannerMode === 'yard' ? 'kulv-segmented-control__item--active' : ''
              }`}
            >
              <Map size={15} aria-hidden="true" />
              <span>
                {language === 'en'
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
              className={`kulv-segmented-control__item ${
                plannerMode === 'tracker' ? 'kulv-segmented-control__item--active' : ''
              }`}
            >
              <ClipboardList size={15} aria-hidden="true" />
              <span>
                {language === 'en' ? `Beds & Tracker (${beds.length})` : `Peenrad & Ülevaade (${beds.length})`}
              </span>
            </button>

            {/* Crop Rotation & Succession Timeline Button */}
            <button
              type="button"
              role="tab"
              aria-selected={plannerMode === 'timeline'}
              onClick={() => setPlannerMode('timeline')}
              data-testid="planner_mode_timeline_btn"
              className={`kulv-segmented-control__item ${
                plannerMode === 'timeline' ? 'kulv-segmented-control__item--active' : ''
              }`}
            >
              <Calendar size={15} aria-hidden="true" />
              <span>{language === 'en' ? 'Crop Rotation & Timeline' : 'Külvikord & Ajajoon'}</span>
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          {plannerMode !== 'yard' && (
            <button
              type="button"
              onClick={() => setPlannerMode('yard')}
              className="kulv-button kulv-button--secondary"
              style={{ minHeight: '44px', padding: '8px 12px', fontSize: '0.85rem' }}
            >
              <ArrowLeft size={14} aria-hidden="true" />
              <span>{language === 'en' ? 'Back to Yard Plan' : 'Tagasi krundiplaanile'}</span>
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
            className="kulv-button kulv-button--secondary"
            style={{ minHeight: '44px', padding: '8px 14px', fontSize: '0.85rem' }}
          >
            <Grid size={15} aria-hidden="true" />
            <span>
              {activeCanvasBed
                ? language === 'en'
                  ? `Design: ${activeCanvasBed.name}`
                  : `Kujunda: ${activeCanvasBed.name}`
                : language === 'en'
                  ? 'Bed Detail Grid'
                  : 'Peenra detailvaade'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="kulv-button kulv-button--secondary"
            style={{ minHeight: '44px', padding: '8px 12px', fontSize: '0.85rem' }}
          >
            <Printer size={15} aria-hidden="true" />
            <span>{language === 'en' ? 'Print Report' : 'Trüki raport'}</span>
          </button>
        </div>
      </div>

      {/* MODE 1: YARD MASTER PLAN (Authoritative 2D Metric Canvas) */}
      {plannerMode === 'yard' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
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
        <div className="flex flex-col gap-3">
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
                className={`min-h-[44px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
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
                className={`min-h-[44px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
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
