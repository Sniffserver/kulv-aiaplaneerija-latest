import React, { useState, useEffect, Suspense } from 'react';
import { BedPlantingCell, GardenBed, Plant } from '../types';
import { CompanionEngine, CellSynergyDetails } from '../logic/companionEngine';
import { CropRotationEngine } from '../logic/cropRotationEngine';
import { lazyWithRetry } from '../lib/lazyWithRetry';
import { useGarden } from '../context/GardenContext';
import {
  X,
  Droplets,
  Scissors,
  LineChart,
  BookOpen,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Sparkles,
  ChevronDown,
  ChevronUp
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

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    setActionFeedback(null);
    setShowGrowthChart(false);
  }, [cell, coords]);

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
    setTimeout(() => {
      if (!keep) onClose();
    }, 1100);
  };

  const handleWaterClick = () => {
    if (!cell) return;
    onWater(cell);
    setActionFeedback(
      isEn ? 'Watering logged in your garden journal.' : 'Kastmiskord märgitud aiapäevikusse!'
    );
    setTimeout(() => setActionFeedback(null), 2400);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="mobile-cell-sheet-title"
      data-testid="mobile_cell_sheet"
      className="fixed inset-0 z-[1150] flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[3px] p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-[560px] max-h-[88vh] rounded-t-3xl sm:rounded-2xl border-t border-x sm:border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] shadow-2xl px-4 sm:px-5 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] overflow-y-auto flex flex-col gap-3.5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag Handle */}
        <div className="sm:hidden flex justify-center w-full" aria-hidden="true">
          <div className="w-10 h-1 rounded-full bg-[var(--kulv-border,#C9BFA9)]" />
        </div>

        {/* Header Row */}
        <div className="flex items-start justify-between gap-3">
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
                  ? cell.plantName || plantInfo?.name || (isEn ? 'Planted crop' : 'Istutatud taim')
                  : isEn
                    ? 'Empty planting cell'
                    : 'Tühi istutuslahter'}
              </h2>
              <div className="text-xs text-[var(--kulv-text-muted,#5F675A)] tabular-nums mt-0.5 truncate">
                {bed.name} ·{' '}
                {isEn
                  ? `Col ${coords.x + 1}, Row ${coords.y + 1}`
                  : `Veerg ${coords.x + 1}, Rida ${coords.y + 1}`}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close cell actions' : 'Sulge lahtri toimingud'}
            className="min-w-[44px] min-h-[44px] rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] inline-flex items-center justify-center cursor-pointer shrink-0 transition-colors"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {/* Action Feedback Toast */}
        {actionFeedback && (
          <div
            role="status"
            aria-live="polite"
            className="px-3.5 py-2.5 rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] text-xs font-bold flex items-center gap-2"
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
                  {isEn ? 'Family' : 'Sugukond'}
                </span>
                <span className="text-xs font-bold text-[var(--kulv-text,#2A2E24)] truncate">
                  {plantInfo.family}
                </span>
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                  {isEn ? 'Maturity' : 'Täisküpsuseni'}
                </span>
                <span className="text-xs font-bold font-mono tabular-nums text-[var(--kulv-primary-strong,#243D2B)]">
                  {plantInfo.daysToMaturity} {isEn ? 'd' : 'p'}
                </span>
              </div>
            </div>

            {/* Companion Synergy Live Status */}
            {synergyDetails && (
              <div
                className={`rounded-xl border px-3 py-2.5 flex flex-col gap-1.5 ${
                  synergyDetails.status === 'positive'
                    ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)]/70'
                    : synergyDetails.status === 'negative'
                      ? 'border-[var(--kulv-accent,#D97A3D)] bg-[var(--kulv-accent-soft,#F3D8C2)]/65'
                      : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/45'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                    {synergyDetails.status === 'positive' ? (
                      <CheckCircle2 size={15} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
                    ) : synergyDetails.status === 'negative' ? (
                      <AlertTriangle size={15} className="text-[var(--kulv-accent-strong,#8F3E14)] shrink-0" aria-hidden="true" />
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
                    {synergyDetails.relationships.length} {isEn ? 'nearby' : 'naabrit'}
                  </span>
                </div>

                {synergyDetails.relationships.length > 0 && (
                  <div className="flex flex-col gap-1 pt-0.5">
                    {synergyDetails.relationships.map((rel, idx) => (
                      <div
                        key={idx}
                        className={`text-xs flex items-center gap-1.5 ${
                          rel.type === 'good'
                            ? 'text-[var(--kulv-primary-strong,#243D2B)]'
                            : rel.type === 'bad'
                              ? 'text-[var(--kulv-accent-strong,#8F3E14)]'
                              : 'text-[var(--kulv-text-muted,#5F675A)]'
                        }`}
                      >
                        <span aria-hidden="true">{rel.neighborIcon}</span>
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
                className="text-[var(--kulv-primary,#4F6B45)] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span className="leading-relaxed">
                <strong>
                  {isEn ? `Rotation (${canonicalFamily}):` : `Viljavaheldus (${canonicalFamily}):`}
                </strong>{' '}
                {isEn
                  ? `Avoid planting other ${canonicalFamily.toLowerCase()} crops in this spot next spring.`
                  : `järgmisel kevadel ära istuta sellesse lahtrisse teisi ${canonicalFamily.toLowerCase()} esindajaid.`}
              </span>
            </div>

            {/* Primary Touch-Friendly Actions Grid */}
            <div className="flex flex-col gap-2">
              <div className="text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'Quick actions' : 'Kiirtoimingud taimel'}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleHarvestClick(false)}
                  className="min-h-[48px] px-3.5 py-2.5 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <Scissors size={16} className="shrink-0" aria-hidden="true" />
                  <span className="truncate">{isEn ? 'Log harvest' : 'Korista saak'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleWaterClick}
                  className="min-h-[48px] px-3.5 py-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] hover:border-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-info-text,#0F556D)] text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <Droplets size={16} className="shrink-0" aria-hidden="true" />
                  <span className="truncate">{isEn ? 'Mark watered' : 'Märgi kastetuks'}</span>
                </button>

                <button
                  type="button"
                  aria-expanded={showGrowthChart}
                  onClick={() => setShowGrowthChart((prev) => !prev)}
                  className={`min-h-[48px] px-3.5 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-between gap-1.5 cursor-pointer transition-colors ${
                    showGrowthChart
                      ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                      : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <LineChart size={16} className="shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {showGrowthChart
                        ? isEn
                          ? 'Hide chart'
                          : 'Peida graafik'
                        : isEn
                          ? 'Growth curve'
                          : 'Kasvu graafik'}
                    </span>
                  </span>
                  {showGrowthChart ? (
                    <ChevronUp size={15} className="shrink-0" aria-hidden="true" />
                  ) : (
                    <ChevronDown size={15} className="shrink-0" aria-hidden="true" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onAddJournalNote(plantInfo, bed);
                    onClose();
                  }}
                  className="min-h-[48px] px-3.5 py-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] hover:border-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-text,#2A2E24)] text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <BookOpen size={16} className="shrink-0" aria-hidden="true" />
                  <span className="truncate">{isEn ? 'Add to journal' : 'Lisa päevikusse'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  onRemove(cell);
                  onClose();
                }}
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-transparent hover:border-[var(--kulv-danger,#B85C33)] text-[var(--kulv-danger-text,#8C1D18)] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer mt-1 transition-colors"
              >
                <Trash2 size={15} aria-hidden="true" />
                <span>{isEn ? 'Remove plant from cell' : 'Eemalda taim ruudustikult'}</span>
              </button>
            </div>

            {showGrowthChart && (
              <div className="pt-1">
                <Suspense fallback={null}>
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
              <div className="rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)]/70 p-3 flex items-center justify-between gap-3">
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
                        ? `Plant active crop: ${selectedDockPlant.name}`
                        : `Istuta aktiivne taim: ${selectedDockPlant.name}`}
                    </div>
                    {prospectiveSynergy && prospectiveSynergy.status !== 'neutral' && (
                      <div
                        className={`text-[11px] font-semibold mt-0.5 ${
                          prospectiveSynergy.status === 'good'
                            ? 'text-[var(--kulv-primary-strong,#243D2B)]'
                            : 'text-[var(--kulv-accent-strong,#8F3E14)]'
                        }`}
                      >
                        {prospectiveSynergy.reason}
                      </div>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onPlantCandidate(selectedDockPlant, coords.x, coords.y);
                    setActionFeedback(
                      isEn ? `Planted: ${selectedDockPlant.name}` : `Istutatud: ${selectedDockPlant.name}!`
                    );
                    setTimeout(() => onClose(), 750);
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                >
                  {isEn ? 'Plant here' : 'Istuta siia'}
                </button>
              </div>
            )}

            <div className="flex flex-col gap-2">
              <div className="text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'Or pick a crop directly:' : 'Või vali taim kiiresti nimekirjast:'}
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-[240px] overflow-y-auto p-0.5">
                {allPlants.map((plant) => (
                  <button
                    key={plant.id}
                    type="button"
                    onClick={() => {
                      if (onPlantCandidate) {
                        onPlantCandidate(plant, coords.x, coords.y);
                        setActionFeedback(isEn ? `Planted: ${plant.name}` : `Istutatud: ${plant.name}!`);
                        setTimeout(() => onClose(), 750);
                      }
                    }}
                    className="min-h-[60px] px-2 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/70 hover:border-[var(--kulv-primary,#4F6B45)] flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors"
                  >
                    <BotanicalPlantIcon plantId={plant.id} plantName={plant.name} size={24} ariaHidden />
                    <span className="text-[11px] font-semibold text-[var(--kulv-text,#2A2E24)] truncate max-w-full">
                      {plant.name}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
