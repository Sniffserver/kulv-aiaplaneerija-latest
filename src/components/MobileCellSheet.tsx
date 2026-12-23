import React, { useState, useEffect, useMemo, useRef, Suspense } from 'react';
import { BedPlantingCell, GardenBed, Plant } from '../types';
import { CompanionEngine, CellSynergyDetails } from '../logic/companionEngine';
import { BOTANICAL_FAMILY_DETAILS, CropRotationEngine } from '../logic/cropRotationEngine';
import { normalizeEstonianSearch } from '../logic/quickJumpEngine';
import { resolvePlantDisplayName } from '../logic/plantDisplayName';
import { formatEtCount } from '../i18n/estonianGrammar';
import { lazyWithRetry } from '../lib/lazyWithRetry';
import { useGarden } from '../context/GardenContext';
import { useDialogFocusTrap } from '../hooks/useDialogFocusTrap';
import {
  X,
  Droplets,
  Scissors,
  Sprout,
  LineChart,
  BookOpen,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Search
} from 'lucide-react';
import { BotanicalPlantIcon } from './icons/BotanicalPlantIcon';

const PlantGrowthProgressChart = lazyWithRetry(() =>
  import('./PlantGrowthProgressChart').then((m) => ({ default: m.PlantGrowthProgressChart }))
);

export interface MobileCellSheetProps {
  isOpen: boolean;
  cell: BedPlantingCell | null;
  coords: { x: number; y: number } | null;
  bed: GardenBed;
  allPlants: Plant[];
  selectedDockPlant?: Plant | null;
  language?: 'et' | 'en';
  onClose: () => void;
  onHarvest: (cell: BedPlantingCell, keepPlant: boolean) => void;
  onWater: (cell: BedPlantingCell) => void;
  onAddJournalNote: (plant: Plant, bed: GardenBed) => void;
  onRemove: (cell: BedPlantingCell) => void;
  onPlantCandidate?: (plant: Plant, x: number, y: number) => void;
}

export const MobileCellSheet: React.FC<MobileCellSheetProps> = ({
  isOpen,
  cell,
  coords,
  bed,
  allPlants,
  selectedDockPlant,
  language: languageProp,
  onClose,
  onHarvest,
  onWater,
  onAddJournalNote,
  onRemove,
  onPlantCandidate
}) => {
  const garden = useGarden();
  const isEn = (languageProp ?? garden?.language ?? 'et') === 'en';
  const [showGrowthChart, setShowGrowthChart] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  const [cropSearchQuery, setCropSearchQuery] = useState('');
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const sheetPanelRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<number | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);

  const clearPendingTimers = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }
  };

  useDialogFocusTrap({
    isOpen: isOpen && Boolean(coords),
    containerRef: sheetPanelRef,
    onClose,
    initialFocusRef: closeBtnRef
  });

  useEffect(() => {
    clearPendingTimers();
    setActionFeedback(null);
    setShowGrowthChart(false);
    setCropSearchQuery('');
    return () => {
      clearPendingTimers();
    };
  }, [cell, coords, isOpen]);

  const filteredCandidatePlants = useMemo(() => {
    const q = normalizeEstonianSearch(cropSearchQuery);
    if (!q) return allPlants;
    return allPlants.filter(
      (p) =>
        normalizeEstonianSearch(p.name).includes(q) ||
        (p.nameEn && normalizeEstonianSearch(p.nameEn).includes(q)) ||
        normalizeEstonianSearch(p.family).includes(q)
    );
  }, [allPlants, cropSearchQuery]);

  if (!isOpen || !coords) return null;

  const plantInfo = cell ? allPlants.find((p) => p.id === cell.plantId) : null;
  const synergyDetails: CellSynergyDetails | null = cell
    ? CompanionEngine.getPlantedCellSynergy(cell, bed.plantings, allPlants)
    : null;

  const prospectiveSynergy =
    !cell && selectedDockPlant
      ? CompanionEngine.getCellSynergy(coords.x, coords.y, selectedDockPlant, bed.plantings, allPlants)
      : null;

  const canonicalFamily = plantInfo ? CropRotationEngine.normalizeFamily(plantInfo.family) : '';
  const familyDetail =
    canonicalFamily && Object.prototype.hasOwnProperty.call(BOTANICAL_FAMILY_DETAILS, canonicalFamily)
      ? BOTANICAL_FAMILY_DETAILS[canonicalFamily as keyof typeof BOTANICAL_FAMILY_DETAILS]
      : undefined;
  const localizedFamilyLabel = familyDetail
    ? isEn
      ? familyDetail.nameEn
      : familyDetail.nameEt
    : plantInfo?.family || '';

  const handleHarvestClick = (keep: boolean) => {
    if (!cell) return;
    onHarvest(cell, keep);
    setActionFeedback(
      keep
        ? isEn
          ? 'Harvest logged — plant remains active in the bed.'
          : 'Saak märgitud koristatuks! Taim jätkab kasvamist.'
        : isEn
          ? 'Harvest logged and planting cell freed.'
          : 'Saak märgitud ja peenra lahter vabastatud!'
    );
    clearPendingTimers();
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      if (!keep) onClose();
    }, 1100);
  };

  const handleWaterClick = () => {
    if (!cell) return;
    onWater(cell);
    setActionFeedback(
      isEn ? 'Watering logged in your garden journal.' : 'Kastmiskord märgitud aiapäevikusse!'
    );
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      feedbackTimerRef.current = null;
      setActionFeedback(null);
    }, 2400);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="mobile-cell-sheet-title"
      data-testid="mobile_cell_sheet"
      className="kulv-backdrop-enter fixed inset-0 z-[1150] flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[3px] p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={sheetPanelRef}
        data-testid="mobile_cell_sheet_panel"
        className="kulv-modal-enter w-full max-w-[560px] max-h-[88vh] rounded-t-3xl sm:rounded-2xl border-t border-x sm:border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Archival Herbarium Header Band */}
        <div className="kulv-herbarium-surface px-3.5 sm:px-5 pt-2.5 sm:pt-3 pb-3 sm:pb-3.5 border-b border-[var(--kulv-border,#C9BFA9)]/70 flex flex-col gap-2 sm:gap-2.5 shrink-0">
          {/* Drag Handle */}
          <div className="sm:hidden flex justify-center w-full" aria-hidden="true">
            <div className="w-10 h-1 rounded-full bg-[var(--kulv-border,#C9BFA9)]" />
          </div>

          <div className="flex items-start justify-between gap-2.5 sm:gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-12 h-12 rounded-xl border border-[var(--kulv-border,#C9BFA9)] flex items-center justify-center shrink-0 ${
                  cell
                    ? 'bg-[var(--kulv-accent-soft,#F3D8C2)]'
                    : 'bg-[var(--kulv-surface-muted,#EFE6D4)]'
                }`}
              >
                {cell ? (
                  <BotanicalPlantIcon plantId={cell.plantId} plantName={cell.plantName} size={30} ariaHidden />
                ) : (
                  <BotanicalPlantIcon plantId="sprout" plantName="seedling" size={30} ariaHidden />
                )}
              </div>
              <div className="min-w-0">
                <h2
                  id="mobile-cell-sheet-title"
                  className="font-serif-display m-0 text-lg font-bold text-[var(--kulv-text,#2A2E24)] truncate"
                >
                  {cell
                    ? `${resolvePlantDisplayName(cell.plantId, cell.plantName, allPlants, isEn ? 'en' : 'et') || (isEn ? 'Planted crop' : 'Istutatud taim')}${cell.varietyName ? ` · ${cell.varietyName}` : ''}`
                    : isEn
                      ? 'Empty planting cell'
                      : 'Tühi istutuslahter'}
                </h2>
                <div className="text-xs font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] mt-0.5 truncate">
                  {bed.name} ·{' '}
                  {isEn
                    ? `Col ${coords.x + 1}, Row ${coords.y + 1}`
                    : `Veerg ${coords.x + 1}, Rida ${coords.y + 1}`}
                  {cell?.seedPacketId ? ` · ${isEn ? 'From Seed Vault' : 'Seemnevarust'}` : ''}
                </div>
              </div>
            </div>

            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              aria-label={isEn ? 'Close cell actions' : 'Sulge lahtri toimingud'}
              className="kulv-spring-press min-w-[44px] min-h-[44px] rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] inline-flex items-center justify-center cursor-pointer shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Scrollable Sheet Body */}
        <div className="flex-1 px-3.5 sm:px-5 py-3 sm:py-3.5 overflow-y-auto flex flex-col gap-2.5 sm:gap-3.5">
          {/* Action Feedback Toast */}
          {actionFeedback && (
            <div
              role="status"
              aria-live="polite"
              data-testid="mobile_cell_feedback_toast"
              className="kulv-organic-enter px-3.5 py-2.5 rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] dark:bg-[var(--kulv-primary-soft,#1E3024)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] text-xs font-bold flex items-center gap-2"
            >
              <CheckCircle2 size={16} className="shrink-0" aria-hidden="true" />
              <span>{actionFeedback}</span>
            </div>
          )}

          {/* CASE 1: PLANTED CELL INSPECTOR */}
          {cell && plantInfo && (
            <>
              {/* Quick Stats Strip */}
              <div className="grid grid-cols-3 gap-2 rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)] px-3 py-2.5">
                <div className="flex flex-col min-w-0">
                  <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? 'Planted' : 'Istutatud'}
                  </span>
                  <span className="text-xs font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] truncate">
                    {cell.dateAdded}
                  </span>
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? 'Family' : 'Taimerühm'}
                  </span>
                  <span className="text-xs font-bold text-[var(--kulv-text,#2A2E24)] truncate">
                    {localizedFamilyLabel}
                  </span>
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? 'Maturity' : 'Täisküpsuseni'}
                  </span>
                  <span className="text-xs font-bold font-mono tabular-nums text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                    {plantInfo.daysToMaturity} {isEn ? 'd' : 'p'}
                  </span>
                </div>
              </div>

              {/* Companion Synergy Live Status */}
              {synergyDetails && (
                <div
                  className={`rounded-xl border px-3 py-2.5 flex flex-col gap-1.5 ${
                    synergyDetails.status === 'positive'
                      ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)]/70 dark:bg-[var(--kulv-primary-soft,#1E3024)]'
                      : synergyDetails.status === 'negative'
                        ? 'border-[var(--kulv-accent,#D97A3D)] bg-[var(--kulv-accent-soft,#F3D8C2)]/65'
                        : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/45'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                      {synergyDetails.status === 'positive' ? (
                        <CheckCircle2
                          size={15}
                          className="text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0"
                          aria-hidden="true"
                        />
                      ) : synergyDetails.status === 'negative' ? (
                        <AlertTriangle
                          size={15}
                          className="text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)] shrink-0"
                          aria-hidden="true"
                        />
                      ) : (
                        <Sparkles size={15} className="text-[var(--kulv-text-muted,#5F675A)] shrink-0" aria-hidden="true" />
                      )}
                      <span>
                        {synergyDetails.status === 'positive' &&
                          (isEn ? 'Beneficial companions nearby' : 'Soodsad seltsilistaimed lähedal')}
                        {synergyDetails.status === 'negative' &&
                          (isEn ? 'Warning: competing neighbors' : 'Hoiatus: ebasoodne naabrus')}
                        {synergyDetails.status === 'mixed' &&
                          (isEn ? 'Mixed neighbor synergy' : 'Seganaabrus: soodsad ja konfliktsed naabrid')}
                        {synergyDetails.status === 'neutral' &&
                          (isEn ? 'Neutral neighbors' : 'Neutraalne naabrus')}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] shrink-0">
                      {isEn
                        ? `${synergyDetails.relationships.length} nearby`
                        : formatEtCount(synergyDetails.relationships.length, 'naaber', 'naabrit')}
                    </span>
                  </div>

                  {synergyDetails.relationships.length > 0 && (
                    <div className="flex flex-col gap-1 pt-0.5">
                      {synergyDetails.relationships.map((rel, idx) => (
                        <div
                          key={idx}
                          className={`text-xs flex items-center gap-1.5 ${
                            rel.type === 'good'
                              ? 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                              : rel.type === 'bad'
                                ? 'text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)]'
                                : 'text-[var(--kulv-text-muted,#5F675A)]'
                          }`}
                        >
                          <BotanicalPlantIcon
                            plantId={rel.neighborPlantId}
                            plantName={rel.neighborName}
                            plantIcon={rel.neighborIcon}
                            size={16}
                            ariaHidden
                          />
                          <span>{rel.reason}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Crop Rotation Reminder */}
              <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/50 px-3 py-2 flex items-start gap-2 text-xs text-[var(--kulv-text,#2A2E24)]">
                <RotateCcw
                  size={14}
                  className="text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span className="leading-relaxed">
                  <strong>
                    {isEn ? `Rotation (${localizedFamilyLabel}):` : `Külvikord (${localizedFamilyLabel}):`}
                  </strong>{' '}
                  {isEn
                    ? `Avoid planting other ${localizedFamilyLabel.toLowerCase()} crops in this spot next spring.`
                    : `järgmisel kevadel ära istuta sellesse kohta sama taimerühma (${localizedFamilyLabel.toLowerCase()}) taimi.`}
                </span>
              </div>

              {/* Secondary Care, Growth Curve & Journal Actions */}
              <div className="flex flex-col gap-2">
                <div className="text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                  {isEn ? 'More actions' : 'Lisatoimingud'}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    data-testid="mobile_cell_harvest_free"
                    onClick={() => handleHarvestClick(false)}
                    className="kulv-spring-press min-h-[48px] px-3.5 py-2.5 rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)]/75 dark:bg-[var(--kulv-primary-soft,#1E3024)] hover:bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                  >
                    <Scissors size={16} className="shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {isEn ? 'Harvest & free cell' : 'Korja ja vabasta'}
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="mobile_cell_journal"
                    onClick={() => {
                      onAddJournalNote(plantInfo, bed);
                      onClose();
                    }}
                    className="kulv-spring-press min-h-[48px] px-3.5 py-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] hover:border-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-text,#2A2E24)] text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                  >
                    <BookOpen size={16} className="shrink-0" aria-hidden="true" />
                    <span className="truncate">{isEn ? 'Add to journal' : 'Lisa päevikusse'}</span>
                  </button>

                  <button
                    type="button"
                    data-testid="mobile_cell_toggle_growth"
                    aria-expanded={showGrowthChart}
                    onClick={() => setShowGrowthChart((prev) => !prev)}
                    className={`kulv-spring-press col-span-2 min-h-[48px] px-3.5 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-between gap-1.5 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                      showGrowthChart
                        ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                        : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <LineChart size={16} className="shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        {showGrowthChart
                          ? isEn
                            ? 'Hide growth curve'
                            : 'Peida kasvugraafik'
                          : isEn
                            ? 'Inspect growth curve & stages'
                            : 'Vaata kasvugraafikut ja etappe'}
                      </span>
                    </span>
                    {showGrowthChart ? (
                      <ChevronUp size={15} className="shrink-0" aria-hidden="true" />
                    ) : (
                      <ChevronDown size={15} className="shrink-0" aria-hidden="true" />
                    )}
                  </button>
                </div>

                <button
                  type="button"
                  data-testid="mobile_cell_remove"
                  onClick={() => {
                    onRemove(cell);
                    onClose();
                  }}
                  className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-transparent hover:border-[var(--kulv-danger,#B85C33)] text-[var(--kulv-danger-text,#8C1D18)] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer mt-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                >
                  <Trash2 size={15} aria-hidden="true" />
                  <span>{isEn ? 'Remove plant from cell' : 'Eemalda taim peenrast'}</span>
                </button>
              </div>

              {showGrowthChart && (
                <div className="kulv-organic-enter pt-1">
                  <Suspense
                    fallback={
                      <div
                        role="status"
                        aria-live="polite"
                        className="rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 p-4 space-y-2.5 animate-pulse motion-reduce:animate-none"
                      >
                        <div className="h-4 w-1/2 rounded bg-[var(--kulv-border,#C9BFA9)]/60" />
                        <div className="h-28 w-full rounded-xl bg-[var(--kulv-border,#C9BFA9)]/40" />
                        <span className="sr-only">
                          {isEn ? 'Loading growth curve...' : 'Laen kasvugraafikut...'}
                        </span>
                      </div>
                    }
                  >
                    <PlantGrowthProgressChart
                      planting={cell}
                      plant={plantInfo}
                      language={isEn ? 'en' : 'et'}
                    />
                  </Suspense>
                </div>
              )}
            </>
          )}

          {/* CASE 2: EMPTY CELL QUICK SOWING */}
          {!cell && (
            <div className="flex flex-col gap-3">
              <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
                {isEn
                  ? 'This cell is open and ready for sowing or transplanting.'
                  : 'See lahter on tühi ja valmis uueks külviks või istutamiseks.'}
              </p>

              {selectedDockPlant && onPlantCandidate && (
                <div className="rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)]/70 dark:bg-[var(--kulv-primary-soft,#1E3024)] p-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <BotanicalPlantIcon
                      plantId={selectedDockPlant.id}
                      plantName={selectedDockPlant.name}
                      size={28}
                      ariaHidden
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[var(--kulv-text,#2A2E24)] truncate">
                        {isEn
                          ? `Plant active crop: ${selectedDockPlant.nameEn || selectedDockPlant.name}`
                          : `Istuta aktiivne taim: ${selectedDockPlant.name}`}
                      </div>
                      {prospectiveSynergy && prospectiveSynergy.status !== 'neutral' && (
                        <div
                          className={`text-[11px] font-semibold mt-0.5 ${
                            prospectiveSynergy.status === 'good'
                              ? 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                              : 'text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)]'
                          }`}
                        >
                          {prospectiveSynergy.reason}
                        </div>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    data-testid="mobile_cell_plant_active"
                    onClick={() => {
                      onPlantCandidate(selectedDockPlant, coords.x, coords.y);
                      const dockDisplayName = isEn
                        ? selectedDockPlant.nameEn || selectedDockPlant.name
                        : selectedDockPlant.name;
                      setActionFeedback(
                        isEn ? `Planted: ${dockDisplayName}` : `Istutatud: ${dockDisplayName}!`
                      );
                      clearPendingTimers();
                      closeTimerRef.current = window.setTimeout(() => {
                        closeTimerRef.current = null;
                        onClose();
                      }, 750);
                    }}
                    className="kulv-spring-press min-h-[44px] px-4 py-2 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                  >
                    {isEn ? 'Plant here' : 'Istuta siia'}
                  </button>
                </div>
              )}

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="mobile-cell-crop-search"
                    className="text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)]"
                  >
                    {isEn ? 'Or pick a crop directly:' : 'Või vali taim kiiresti nimekirjast:'}
                  </label>
                  <span className="font-mono tabular-nums text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                    {filteredCandidatePlants.length}/{allPlants.length}
                  </span>
                </div>

                {/* Live Crop Search Filter */}
                <div className="relative flex items-center">
                  <Search
                    size={15}
                    aria-hidden="true"
                    className="absolute left-3 text-[var(--kulv-text-muted,#5F675A)] pointer-events-none"
                  />
                  <input
                    id="mobile-cell-crop-search"
                    type="search"
                    data-testid="mobile_cell_crop_search"
                    value={cropSearchQuery}
                    onChange={(e) => setCropSearchQuery(e.target.value)}
                    placeholder={isEn ? 'Search crop or family...' : 'Otsi taime või taimerühma...'}
                    className="w-full min-h-[44px] pl-9 pr-12 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 text-xs text-[var(--kulv-text,#2A2E24)] placeholder:text-[var(--kulv-text-muted,#5F675A)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                  />
                  {cropSearchQuery && (
                    <button
                      type="button"
                      data-testid="mobile_cell_crop_search_clear"
                      onClick={() => setCropSearchQuery('')}
                      aria-label={isEn ? 'Clear crop search' : 'Tühjenda taimeotsing'}
                      className="kulv-spring-press absolute right-0.5 min-w-[44px] min-h-[44px] rounded-xl border-0 bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] inline-flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                    >
                      <X size={14} aria-hidden="true" />
                    </button>
                  )}
                </div>

                {filteredCandidatePlants.length > 0 ? (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-[240px] overflow-y-auto p-0.5">
                    {filteredCandidatePlants.map((plant) => {
                      const candidateName = isEn && plant.nameEn ? plant.nameEn : plant.name;
                      return (
                        <button
                          key={plant.id}
                          type="button"
                          data-testid={`mobile_cell_candidate_${plant.id}`}
                          onClick={() => {
                            if (onPlantCandidate) {
                              onPlantCandidate(plant, coords.x, coords.y);
                              setActionFeedback(
                                isEn ? `Planted: ${candidateName}` : `Istutatud: ${candidateName}!`
                              );
                              clearPendingTimers();
                              closeTimerRef.current = window.setTimeout(() => {
                                closeTimerRef.current = null;
                                onClose();
                              }, 750);
                            }
                          }}
                          className="kulv-spring-press min-h-[60px] px-2 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/70 hover:border-[var(--kulv-primary,#4F6B45)] flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                        >
                          <BotanicalPlantIcon plantId={plant.id} plantName={candidateName} size={24} ariaHidden />
                          <span className="text-[11px] font-semibold text-[var(--kulv-text,#2A2E24)] truncate max-w-full">
                            {candidateName}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div
                    data-testid="mobile_cell_crop_search_empty"
                    className="kulv-organic-enter rounded-xl border border-dashed border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/45 px-3 py-4 text-center flex flex-col items-center gap-2 text-xs text-[var(--kulv-text-muted,#5F675A)]"
                  >
                    <span>
                      {isEn
                        ? `No crops match "${cropSearchQuery}".`
                        : `Ükski taim ei vasta otsingule „${cropSearchQuery}“.`}
                    </span>
                    <button
                      type="button"
                      onClick={() => setCropSearchQuery('')}
                      className="kulv-spring-press min-h-[44px] px-3.5 py-1.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                    >
                      {isEn ? 'Show all crops' : 'Näita kõiki taimi'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Sticky Thumb-Zone Action Footer */}
        {cell && plantInfo && (
          <div
            data-testid="mobile_cell_sticky_footer"
            className="px-4 sm:px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)]/95 flex items-center gap-2 shrink-0"
          >
            <button
              type="button"
              data-testid="mobile_cell_water"
              onClick={handleWaterClick}
              className="kulv-spring-press min-h-[48px] px-3.5 py-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-info-text,#0F556D)] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              <Droplets size={16} className="shrink-0" aria-hidden="true" />
              <span>{isEn ? 'Mark watered' : 'Kasta'}</span>
            </button>

            <button
              type="button"
              data-testid="mobile_cell_harvest_keep"
              onClick={() => handleHarvestClick(true)}
              className="kulv-spring-press flex-1 min-h-[48px] px-4 py-2.5 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              <Sprout size={16} className="shrink-0" aria-hidden="true" />
              <span className="truncate">
                {isEn ? 'Pick & keep plant' : 'Korja ja jäta taim'}
              </span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
