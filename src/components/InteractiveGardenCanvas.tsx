import React, { useState, useMemo, Suspense, lazy } from 'react';
import { BedLayoutMode, BedPlantingCell, GardenBed, HarvestQuality, Plant } from '../types';
import { CompanionEngine, CompanionConflict } from '../logic/companionEngine';
import { CropRotationEngine } from '../logic/cropRotationEngine';
import {
  calculateBedCapacity,
  convertPlantingsToFree,
  convertPlantingsToGrid,
  evaluateBedSpacing,
  GridConversionCollision
} from '../logic/bedDesignerEngine';
import { useGarden } from '../context/GardenContext';
import { MobileCellSheet } from './MobileCellSheet';
import { FreePlacementBedCanvas } from './garden/bed-designer/FreePlacementBedCanvas';
import { BedCapacitySpacingPanel } from './garden/bed-designer/BedCapacitySpacingPanel';
import { BedAutoArrangePanel } from './garden/bed-designer/BedAutoArrangePanel';
import { BedAgronomyAdvisorPanel } from './garden/bed-designer/BedAgronomyAdvisorPanel';
import { BedHarvestPanel } from './garden/bed-designer/BedHarvestPanel';

const PlantGrowthProgressChart = lazy(() =>
  import('./PlantGrowthProgressChart').then((m) => ({ default: m.PlantGrowthProgressChart }))
);

import {
  Sun,
  AlertTriangle,
  CheckCircle,
  X,
  Trash2,
  Sprout,
  RotateCcw,
  Flame,
  LineChart,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Grid,
  Move,
  Ruler,
  Scale
} from 'lucide-react';
import { BotanicalPlantIcon } from './icons/BotanicalPlantIcon';

type DesignerTab = 'layout' | 'arrange' | 'agronomy' | 'harvest';

interface InteractiveGardenCanvasProps {
  bed: GardenBed;
  allPlants: Plant[];
  onPlantInCell: (bedId: string, plant: Plant, gridX: number, gridY: number) => void;
  onRemoveFromCell: (bedId: string, gridX: number, gridY: number) => void;
}

export const InteractiveGardenCanvas: React.FC<InteractiveGardenCanvasProps> = ({
  bed,
  allPlants,
  onPlantInCell,
  onRemoveFromCell
}) => {
  const {
    beds,
    journal,
    yardPlan,
    weather,
    addJournalEntry,
    setBedLayoutMode,
    replaceBedPlantings,
    plantFreeInBed,
    movePlantInBed,
    removePlantById,
    language,
    isDarkMode
  } = useGarden();

  const activeMode: BedLayoutMode = bed.layoutMode === 'free' ? 'free' : 'grid';
  const cols = Math.max(3, Math.round(bed.length / 0.5));
  const rows = Math.max(2, Math.round(bed.width / 0.5));

  const [activeTab, setActiveTab] = useState<DesignerTab>('layout');
  const [selectedPlant, setSelectedPlant] = useState<Plant | null>(allPlants[0] || null);
  const [hoveredCell, setHoveredCell] = useState<{ x: number; y: number } | null>(null);
  const [inspectingCell, setInspectingCell] = useState<{ x: number; y: number; planting: BedPlantingCell } | null>(
    null
  );
  const [inspectingFreeId, setInspectingFreeId] = useState<string | null>(null);
  const [activeCellCoords, setActiveCellCoords] = useState<{ x: number; y: number } | null>(null);
  const [isMobileSheetOpen, setIsMobileSheetOpen] = useState(false);
  const [heatmapActive, setHeatmapActive] = useState(false);
  const [showSpacingRings, setShowSpacingRings] = useState(true);
  const [showDesktopGrowthChart, setShowDesktopGrowthChart] = useState(false);
  const [showHarmonyDrawer, setShowHarmonyDrawer] = useState(false);
  const [pendingGridSwitch, setPendingGridSwitch] = useState<{
    plantings: BedPlantingCell[];
    collisions: GridConversionCollision[];
  } | null>(null);

  const bedHarmony = useMemo(
    () => CompanionEngine.calculateBedHarmony(bed.plantings, allPlants, language),
    [bed.plantings, allPlants, language]
  );

  const spacingAnalysis = useMemo(
    () => evaluateBedSpacing(bed, bed.plantings, allPlants, activeMode),
    [bed, allPlants, activeMode]
  );

  const suggestedCompanions = useMemo(() => {
    if (!selectedPlant) return { good: [], bad: [] };
    return CompanionEngine.getSuggestedCompanions(selectedPlant.id, allPlants);
  }, [selectedPlant, allPlants]);

  const companionConflicts: CompanionConflict[] = useMemo(
    () => CompanionEngine.evaluateBedCompanions(bed.plantings, allPlants, language),
    [bed.plantings, allPlants, language]
  );

  const handleModeSwitch = (targetMode: BedLayoutMode) => {
    if (targetMode === activeMode) return;
    setPendingGridSwitch(null);
    setInspectingCell(null);
    setInspectingFreeId(null);

    if (targetMode === 'free') {
      const converted = convertPlantingsToFree(bed);
      setBedLayoutMode(bed.id, 'free', converted);
      return;
    }

    // Free -> Grid conversion checks for cell collisions first
    const { plantings, collisions } = convertPlantingsToGrid(bed);
    if (collisions.length > 0) {
      setPendingGridSwitch({ plantings, collisions });
    } else {
      setBedLayoutMode(bed.id, 'grid', plantings);
    }
  };

  const handleConfirmGridSwitch = () => {
    if (!pendingGridSwitch) return;
    setBedLayoutMode(bed.id, 'grid', pendingGridSwitch.plantings);
    setPendingGridSwitch(null);
  };

  const handleDragStart = (e: React.DragEvent, plant: Plant) => {
    e.dataTransfer.setData('text/plain', plant.id);
    setSelectedPlant(plant);
  };

  const handleDragOver = (e: React.DragEvent, x: number, y: number) => {
    e.preventDefault();
    setHoveredCell({ x, y });
  };

  const handleDragLeave = () => {
    setHoveredCell(null);
  };

  const handleDrop = (e: React.DragEvent, x: number, y: number) => {
    e.preventDefault();
    setHoveredCell(null);
    const plantId = e.dataTransfer.getData('text/plain');
    const plant = allPlants.find((p) => p.id === plantId) || selectedPlant;
    if (plant) {
      onPlantInCell(bed.id, plant, x, y);
      setInspectingCell(null);
    }
  };

  const handleCellClick = (x: number, y: number) => {
    setActiveCellCoords({ x, y });
    const planted = bed.plantings.find((p) => p.gridX === x && p.gridY === y);
    if (planted) {
      setInspectingCell({ x, y, planting: planted });
      setIsMobileSheetOpen(true);
    } else if (selectedPlant) {
      onPlantInCell(bed.id, selectedPlant, x, y);
    } else {
      setInspectingCell(null);
      setIsMobileSheetOpen(true);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent, x: number, y: number) => {
    let nextX = x;
    let nextY = y;

    if (e.key === 'ArrowRight') {
      nextX = Math.min(cols - 1, x + 1);
    } else if (e.key === 'ArrowLeft') {
      nextX = Math.max(0, x - 1);
    } else if (e.key === 'ArrowDown') {
      nextY = Math.min(rows - 1, y + 1);
    } else if (e.key === 'ArrowUp') {
      nextY = Math.max(0, y - 1);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleCellClick(x, y);
      return;
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      const planted = bed.plantings.find((p) => p.gridX === x && p.gridY === y);
      if (planted) {
        onRemoveFromCell(bed.id, x, y);
        if (inspectingCell?.x === x && inspectingCell?.y === y) {
          setInspectingCell(null);
          setIsMobileSheetOpen(false);
        }
      }
      return;
    } else {
      return;
    }

    e.preventDefault();
    const nextElem = document.querySelector(`[data-cell-coord="${nextX}-${nextY}"]`) as HTMLElement;
    if (nextElem) {
      nextElem.focus();
    }
  };

  const handleHarvest = (planting: BedPlantingCell, keepPlant: boolean) => {
    const todayStr = new Date().toISOString().split('T')[0];
    addJournalEntry(
      `Saagikoristus: ${planting.plantName}`,
      `Koristatud värske saak peenrast "${bed.name}" (lahter: rida ${planting.gridY + 1}, veerg ${planting.gridX + 1}).`,
      'harvest',
      todayStr,
      null,
      planting.plantId,
      planting.plantName,
      0.5,
      'kg',
      'harvest',
      100,
      {
        bedId: bed.id,
        bedName: bed.name,
        harvestWeightKg: 0.5,
        harvestQuality: 'good'
      }
    );
    if (!keepPlant) {
      onRemoveFromCell(bed.id, planting.gridX, planting.gridY);
      setInspectingCell(null);
    }
  };

  const handleStructuredHarvest = (payload: {
    plantId: string;
    plantName: string;
    quantity: number;
    unit: 'kg' | 'g' | 'tk';
    weightKg: number | null;
    quality: HarvestQuality;
    date: string;
    notes: string;
  }) => {
    const title =
      language === 'en'
        ? `Harvest: ${payload.plantName}`
        : `Saagikoristus: ${payload.plantName}`;
    const defaultBody =
      language === 'en'
        ? `Harvested ${payload.quantity} ${payload.unit} from "${bed.name}".`
        : `Koristatud ${payload.quantity} ${payload.unit} peenrast "${bed.name}".`;

    addJournalEntry(
      title,
      payload.notes ? `${defaultBody} ${payload.notes}` : defaultBody,
      'harvest',
      payload.date,
      null,
      payload.plantId,
      payload.plantName,
      payload.quantity,
      payload.unit,
      'harvest',
      100,
      {
        bedId: bed.id,
        bedName: bed.name,
        harvestWeightKg: payload.weightKg,
        harvestQuality: payload.quality
      }
    );
  };

  const handleWater = (planting: BedPlantingCell) => {
    const todayStr = new Date().toISOString().split('T')[0];
    addJournalEntry(
      `Kastetud: ${planting.plantName}`,
      `Taime "${planting.plantName}" kastetud peenras "${bed.name}". Muld niisutatud.`,
      'observation',
      todayStr,
      null,
      planting.plantId,
      planting.plantName
    );
  };

  const handleAddJournalNote = (plant: Plant, currentBed: GardenBed) => {
    const todayStr = new Date().toISOString().split('T')[0];
    addJournalEntry(
      `Tähelepanek: ${plant.name}`,
      `Märkus peenra "${currentBed.name}" taime "${plant.name}" kohta.`,
      'observation',
      todayStr,
      null,
      plant.id,
      plant.name
    );
  };

  const activeSynergy =
    activeMode === 'grid' && hoveredCell && selectedPlant
      ? CompanionEngine.getCellSynergy(hoveredCell.x, hoveredCell.y, selectedPlant, bed.plantings, allPlants)
      : null;

  const spacingByPlantingId = useMemo(
    () => new Map(spacingAnalysis.nodes.map((node) => [node.planting.id, node])),
    [spacingAnalysis.nodes]
  );

  const tabs: Array<{ id: DesignerTab; labelEt: string; labelEn: string; icon: React.ReactNode }> = [
    {
      id: 'layout',
      labelEt: 'Paigutus & Mahutavus',
      labelEn: 'Layout & Capacity',
      icon: <Ruler size={14} aria-hidden="true" />
    },
    {
      id: 'arrange',
      labelEt: 'Automaatpaigutus',
      labelEn: 'Auto-Arrange',
      icon: <Sparkles size={14} aria-hidden="true" />
    },
    {
      id: 'agronomy',
      labelEt: 'Kaaslased · Külvikord',
      labelEn: 'Companions · Rotation',
      icon: <RotateCcw size={14} aria-hidden="true" />
    },
    {
      id: 'harvest',
      labelEt: 'Saak & Saagikus',
      labelEn: 'Harvest & Yield',
      icon: <Scale size={14} aria-hidden="true" />
    }
  ];

  return (
    <div
      data-testid="interactive_garden_canvas"
      className="flex flex-col gap-3 h-full"
    >
      {/* Bed Designer Controls Header */}
      <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-3 flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <div className="font-serif-display text-lg font-bold text-[var(--kulv-text,#2A2E24)]">
              {bed.name}
            </div>
            <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] mt-0.5">
              {bed.length} m × {bed.width} m ({spacingAnalysis.dimensions.areaSqm} m²) ·{' '}
              {activeMode === 'grid'
                ? language === 'en'
                  ? `Grid ${cols}×${rows} (50 cm)`
                  : `Ruudustik ${cols}×${rows} (50 cm)`
                : language === 'en'
                  ? `Free placement (${spacingAnalysis.dimensions.lengthCm}×${spacingAnalysis.dimensions.widthCm} cm)`
                  : `Vabapaigutus (${spacingAnalysis.dimensions.lengthCm}×${spacingAnalysis.dimensions.widthCm} cm)`}{' '}
              · <Sun size={11} className="inline -mt-0.5 text-[var(--kulv-accent-strong,#8F3E14)]" aria-hidden="true" />{' '}
              {bed.calculatedSunHours}h
            </div>
          </div>

          {/* Primary interactive controls */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Switchable Grid / Free Mode Segmented Control */}
            <div
              role="group"
              aria-label={language === 'en' ? 'Bed placement mode' : 'Peenra paigutusrežiim'}
              className="inline-flex rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] p-0.5"
            >
              <button
                type="button"
                aria-pressed={activeMode === 'grid'}
                data-testid="bed_mode_grid_btn"
                onClick={() => handleModeSwitch('grid')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] rounded-md text-[11px] font-bold cursor-pointer border-none transition-colors ${
                  activeMode === 'grid'
                    ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                    : 'bg-transparent text-[var(--kulv-text,#2A2E24)]'
                }`}
              >
                <Grid size={13} aria-hidden="true" />
                <span>{language === 'en' ? 'Grid 50cm' : 'Ruudustik'}</span>
              </button>
              <button
                type="button"
                aria-pressed={activeMode === 'free'}
                data-testid="bed_mode_free_btn"
                onClick={() => handleModeSwitch('free')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] rounded-md text-[11px] font-bold cursor-pointer border-none transition-colors ${
                  activeMode === 'free'
                    ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                    : 'bg-transparent text-[var(--kulv-text,#2A2E24)]'
                }`}
              >
                <Move size={13} aria-hidden="true" />
                <span>{language === 'en' ? 'Free (cm)' : 'Vabapaigutus'}</span>
              </button>
            </div>

            {/* Spacing Rings Overlay Toggle */}
            <button
              type="button"
              aria-pressed={showSpacingRings}
              data-testid="toggle_spacing_rings_btn"
              onClick={() => setShowSpacingRings((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[40px] rounded-lg text-[11px] font-bold cursor-pointer border transition-colors ${
                showSpacingRings
                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)]'
              }`}
            >
              <Ruler size={13} aria-hidden="true" />
              <span>{language === 'en' ? 'Spacing Rings' : 'Vahekaugused'}</span>
            </button>

            {/* Companion Harmony Breakdown Toggle */}
            <button
              type="button"
              aria-expanded={showHarmonyDrawer}
              onClick={() => setShowHarmonyDrawer((prev) => !prev)}
              data-testid="toggle_companion_harmony_drawer_btn"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[40px] rounded-lg text-[11px] font-bold cursor-pointer border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)]"
            >
              <Sprout size={13} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
              <span className="font-mono tabular-nums">
                {bedHarmony.harmonyPercentage}% {language === 'en' ? 'Harmony' : 'Koosmõju'}
              </span>
              {showHarmonyDrawer ? <ChevronUp size={12} aria-hidden="true" /> : <ChevronDown size={12} aria-hidden="true" />}
            </button>

            {/* Companion Heatmap Toggle */}
            <button
              type="button"
              aria-pressed={heatmapActive}
              onClick={() => setHeatmapActive((prev) => !prev)}
              data-testid="toggle_companion_heatmap_btn"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[40px] rounded-lg text-[11px] font-bold cursor-pointer border transition-colors ${
                heatmapActive
                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)]'
              }`}
            >
              <Flame size={13} aria-hidden="true" />
              <span>{language === 'en' ? 'Synergy Map' : 'Sünergia kaart'}</span>
            </button>
          </div>
        </div>

        {/* Collision warning banner when switching Free -> Grid if plants share cells */}
        {pendingGridSwitch && (
          <div
            data-testid="grid_switch_collision_notice"
            className="rounded-lg border border-[var(--kulv-danger,#B85C33)]/40 bg-[var(--kulv-accent-soft,#F3D8C2)]/70 p-2.5 flex items-center justify-between gap-2 flex-wrap text-xs text-[var(--kulv-danger-text,#8C1D18)]"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle size={15} className="shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                {language === 'en'
                  ? `${pendingGridSwitch.collisions.length} grid cell(s) have overlapping free-placed plants. Switching to 50 cm Grid will keep one plant per cell.`
                  : `${pendingGridSwitch.collisions.length} ruudustiku lahtris kattuvad vabapaigutuse taimed. 50 cm ruudustikule lülitamine säilitab ühe taime lahtri kohta.`}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPendingGridSwitch(null)}
                className="px-2.5 py-1.5 min-h-[34px] rounded-md border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] font-semibold cursor-pointer"
              >
                {language === 'en' ? 'Stay in Free Mode' : 'Jää vabapaigutusse'}
              </button>
              <button
                type="button"
                data-testid="confirm_grid_switch_btn"
                onClick={handleConfirmGridSwitch}
                className="px-2.5 py-1.5 min-h-[34px] rounded-md border-none bg-[var(--kulv-danger-text,#8C1D18)] text-[var(--kulv-button-text,#FFFFFF)] font-semibold cursor-pointer"
              >
                {language === 'en' ? 'Switch & Merge' : 'Lülita ruudustikule'}
              </button>
            </div>
          </div>
        )}

        {/* Expandable Companion Harmony Breakdown */}
        {showHarmonyDrawer && (
          <div className="rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 p-3 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                {language === 'en' ? 'Companion Planting Harmony Breakdown' : 'Kaaslastaimede harmoonia analüüs'} (
                {bedHarmony.harmonyPercentage}%)
              </span>
              <button
                type="button"
                aria-label={language === 'en' ? 'Close harmony breakdown' : 'Sulge harmoonia analüüs'}
                onClick={() => setShowHarmonyDrawer(false)}
                className="border-none bg-transparent cursor-pointer text-[var(--kulv-text-muted,#5F675A)]"
              >
                <X size={14} aria-hidden="true" />
              </button>
            </div>
            <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">{bedHarmony.summary}</div>
            {companionConflicts.length > 0 && (
              <div className="flex flex-col gap-1">
                {companionConflicts.map((c, idx) => (
                  <div
                    key={idx}
                    className={`text-[11px] px-2 py-1 rounded ${
                      c.isHarmful
                        ? 'bg-[var(--kulv-accent-soft,#F3D8C2)]/70 text-[var(--kulv-danger-text,#8C1D18)]'
                        : 'bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-primary-strong,#243D2B)]'
                    }`}
                  >
                    <strong>
                      {c.plantA} &amp; {c.plantB}:
                    </strong>{' '}
                    {c.message}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Workspace Tab Strip */}
        <div
          role="tablist"
          aria-label={language === 'en' ? 'Bed Designer tools' : 'Peenra kujundaja tööriistad'}
          className="flex items-center gap-1.5 flex-wrap pt-1 border-t border-[var(--kulv-border,#C9BFA9)]/60"
        >
          {tabs.map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                data-testid={`bed_designer_tab_${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-lg text-xs font-semibold cursor-pointer border transition-colors ${
                  selected
                    ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                    : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 text-[var(--kulv-text,#2A2E24)]'
                }`}
              >
                {tab.icon}
                <span>{language === 'en' ? tab.labelEn : tab.labelEt}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Bed Canvas Area (Always Visible above/beside tools) */}
      <div className="rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/70 p-3.5 flex flex-col items-center gap-2.5">
        {activeMode === 'free' ? (
          <FreePlacementBedCanvas
            bed={bed}
            allPlants={allPlants}
            selectedPlant={selectedPlant}
            spacingAnalysis={spacingAnalysis}
            showSpacingRings={showSpacingRings}
            heatmapActive={heatmapActive}
            northAngleDeg={yardPlan.northAngleDeg || 0}
            inspectingPlantingId={inspectingFreeId}
            language={language}
            isDarkMode={isDarkMode}
            onPlaceFree={(xCm, yCm) => {
              if (selectedPlant) {
                plantFreeInBed(bed.id, selectedPlant, xCm, yCm);
              }
            }}
            onMovePlant={(plantingId, xCm, yCm) => movePlantInBed(bed.id, plantingId, xCm, yCm)}
            onSelectPlanting={(planting) => setInspectingFreeId(planting.id)}
            onRemovePlanting={(plantingId) => {
              removePlantById(bed.id, plantingId);
              if (inspectingFreeId === plantingId) setInspectingFreeId(null);
            }}
          />
        ) : (
          <>
            <div className="flex items-center justify-between w-full max-w-[480px] text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
              <span>↔ {language === 'en' ? 'Length' : 'Pikkus'}: {bed.length} m</span>
              {activeSynergy && activeSynergy.status !== 'neutral' && (
                <span
                  className={`inline-flex items-center gap-1 font-bold ${
                    activeSynergy.status === 'good'
                      ? 'text-[var(--kulv-primary,#4F6B45)]'
                      : 'text-[var(--kulv-accent-strong,#8F3E14)]'
                  }`}
                >
                  {activeSynergy.status === 'good' ? (
                    <CheckCircle size={13} aria-hidden="true" />
                  ) : (
                    <AlertTriangle size={13} aria-hidden="true" />
                  )}
                  <span>{activeSynergy.reason}</span>
                </span>
              )}
            </div>

            <div className="flex items-center w-full max-w-[480px] gap-2">
              <div
                className="text-[10px] font-bold text-[var(--kulv-text-muted,#5F675A)]"
                style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
              >
                ↕ {bed.width} m
              </div>

              <div
                role="grid"
                aria-label={`${bed.name} istutusruudustik`}
                style={{
                  flex: 1,
                  backgroundColor: isDarkMode ? '#2B211A' : '#5A4638',
                  border: '4px solid #79634F',
                  boxShadow: 'inset 0 0 0 2px #433226, inset 0 2px 8px rgba(0,0,0,0.25)',
                  borderRadius: '12px',
                  padding: '10px',
                  display: 'grid',
                  gridTemplateColumns: `repeat(${cols}, 1fr)`,
                  gap: '8px',
                  minHeight: '150px'
                }}
              >
                {Array.from({ length: rows }).map((_, r) => (
                  <div key={`row_${r}`} role="row" style={{ display: 'contents' }}>
                    {Array.from({ length: cols }).map((_, c) => {
                      const planted = bed.plantings.find((p) => p.gridX === c && p.gridY === r);
                      const isHovered = hoveredCell?.x === c && hoveredCell?.y === r;
                      const isInspected = inspectingCell?.x === c && inspectingCell?.y === r;
                      const nodeSpacing = planted ? spacingByPlantingId.get(planted.id) : undefined;
                      const plantedSpec = planted ? allPlants.find((p) => p.id === planted.plantId) : undefined;
                      const perCellCount = plantedSpec ? calculateBedCapacity(bed, plantedSpec).gridBlock.plantsPerCell : 1;

                      const cellSynergy = planted
                        ? CompanionEngine.getPlantedCellSynergy(planted, bed.plantings, allPlants)
                        : null;

                      let cellBg = isInspected
                        ? isDarkMode
                          ? '#5E381C'
                          : '#8A542E'
                        : isHovered
                          ? isDarkMode
                            ? '#31442D'
                            : '#455E3C'
                          : planted
                            ? isDarkMode
                              ? '#2C221A'
                              : '#634E3E'
                            : isDarkMode
                              ? '#1E1712'
                              : '#4C3B2F';

                      let cellBorderWidth = isInspected || isHovered ? '2px' : planted ? '1.5px' : '1px';
                      const cellBorderStyle: 'solid' | 'dashed' =
                        planted || isInspected || isHovered ? 'solid' : 'dashed';

                      let cellBorderColor = isInspected
                        ? '#E08A3C'
                        : isHovered
                          ? 'var(--kulv-primary, #4F6B45)'
                          : planted
                            ? isDarkMode
                              ? '#4D3B2C'
                              : '#7D6553'
                            : isDarkMode
                              ? '#3A2E24'
                              : '#6A5343';

                      let cellBoxShadow: string | undefined = isInspected
                        ? '0 0 0 2px rgba(224, 138, 60, 0.45)'
                        : undefined;

                      if (!planted && isHovered && selectedPlant) {
                        const syn = CompanionEngine.getCellSynergy(c, r, selectedPlant, bed.plantings, allPlants);
                        if (syn.status === 'good') {
                          cellBorderColor = isDarkMode ? '#A7C080' : 'var(--kulv-primary, #4F6B45)';
                          cellBorderWidth = '2px';
                          cellBoxShadow = '0 0 0 3px rgba(79, 107, 69, 0.35)';
                        } else if (syn.status === 'bad') {
                          cellBorderColor = isDarkMode ? '#F2A6A6' : 'var(--kulv-accent, #D97A3D)';
                          cellBorderWidth = '2px';
                          cellBoxShadow = '0 0 0 3px rgba(217, 122, 61, 0.35)';
                        }
                      }

                      if (heatmapActive && planted && cellSynergy) {
                        if (cellSynergy.status === 'positive') {
                          cellBg = 'rgba(79, 107, 69, 0.48)';
                          cellBorderColor = 'var(--kulv-primary, #4F6B45)';
                          cellBorderWidth = '2px';
                        } else if (cellSynergy.status === 'negative') {
                          cellBg = 'rgba(217, 122, 61, 0.48)';
                          cellBorderColor = 'var(--kulv-accent, #D97A3D)';
                          cellBorderWidth = '2px';
                        } else if (cellSynergy.status === 'mixed') {
                          cellBg = 'rgba(217, 180, 61, 0.35)';
                          cellBorderColor = '#D9A03D';
                          cellBorderWidth = '2px';
                        }
                      }

                      // Proportional spacing ring diameter relative to a 50cm cell (clamped 40%..94%)
                      const ringDiameterPct = nodeSpacing
                        ? Math.max(40, Math.min(94, Math.round((nodeSpacing.spacingCm / 50) * 100)))
                        : 70;

                      return (
                        <div
                          key={`cell_${c}_${r}`}
                          role="gridcell"
                          onMouseEnter={() => setHoveredCell({ x: c, y: r })}
                          onMouseLeave={handleDragLeave}
                          onDragOver={(e) => handleDragOver(e, c, r)}
                          onDrop={(e) => handleDrop(e, c, r)}
                          style={{ aspectRatio: '1', position: 'relative' }}
                        >
                          <button
                            type="button"
                            data-cell-coord={`${c}-${r}`}
                            data-testid={`canvas_cell_${c}_${r}`}
                            aria-label={`Rida ${r + 1}, veerg ${c + 1}: ${planted ? planted.plantName : 'Tühi muld, valmis istutamiseks'}`}
                            onClick={() => handleCellClick(c, r)}
                            onKeyDown={(e) => handleKeyDown(e, c, r)}
                            style={{
                              width: '100%',
                              height: '100%',
                              borderRadius: '8px',
                              backgroundColor: cellBg,
                              borderWidth: cellBorderWidth,
                              borderStyle: cellBorderStyle,
                              borderColor: cellBorderColor,
                              boxShadow: cellBoxShadow,
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              justifyContent: 'center',
                              position: 'relative',
                              cursor: 'pointer',
                              userSelect: 'none',
                              transition: 'all 0.15s ease',
                              padding: 0,
                              overflow: 'hidden'
                            }}
                          >
                            {planted ? (
                              <>
                                {/* Inline Grid Spacing Ring visualization */}
                                {showSpacingRings && nodeSpacing && (
                                  <span
                                    aria-hidden="true"
                                    data-testid={`grid_spacing_ring_${c}_${r}`}
                                    style={{
                                      position: 'absolute',
                                      width: `${ringDiameterPct}%`,
                                      height: `${ringDiameterPct}%`,
                                      borderRadius: '50%',
                                      border: `1.5px dashed ${nodeSpacing.isCrowded ? '#FCA5A5' : 'rgba(167, 192, 128, 0.85)'}`,
                                      backgroundColor: nodeSpacing.isCrowded
                                        ? 'rgba(239, 68, 68, 0.16)'
                                        : 'rgba(167, 192, 128, 0.12)',
                                      pointerEvents: 'none'
                                    }}
                                  />
                                )}

                                <BotanicalPlantIcon
                                  plantId={planted.plantId}
                                  plantName={planted.plantName}
                                  size={26}
                                  ariaHidden
                                />
                                <span
                                  style={{
                                    fontSize: '10px',
                                    fontWeight: 700,
                                    color: '#FFFDF8',
                                    marginTop: '2px',
                                    maxWidth: '92%',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap',
                                    position: 'relative',
                                    zIndex: 1
                                  }}
                                >
                                  {planted.plantName}
                                </span>

                                {showSpacingRings && (
                                  <span
                                    className="kulv-tabular"
                                    style={{
                                      fontSize: '9px',
                                      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                                      fontWeight: 600,
                                      color: '#F5EFE6',
                                      position: 'relative',
                                      zIndex: 1
                                    }}
                                  >
                                    {perCellCount > 1 ? `×${perCellCount}` : `${nodeSpacing?.spacingCm || 30}cm`}
                                  </span>
                                )}

                                {heatmapActive && cellSynergy && cellSynergy.status !== 'neutral' && (
                                  <span
                                    style={{
                                      position: 'absolute',
                                      top: '2px',
                                      left: '2px',
                                      fontSize: '9px',
                                      fontWeight: 800,
                                      color: '#FFFFFF',
                                      backgroundColor:
                                        cellSynergy.status === 'positive'
                                          ? 'var(--kulv-primary, #4F6B45)'
                                          : 'var(--kulv-accent-strong, #8F3E14)',
                                      borderRadius: '5px',
                                      padding: '1px 4px',
                                      lineHeight: 1.2
                                    }}
                                  >
                                    {cellSynergy.status === 'positive' ? `+${cellSynergy.goodCount}` : '!'}
                                  </span>
                                )}
                              </>
                            ) : (
                              <>
                                <span
                                  style={{
                                    color: '#FFFDF8',
                                    fontSize: '13px',
                                    fontWeight: 700,
                                    lineHeight: 1.1
                                  }}
                                >
                                  {isHovered ? (language === 'en' ? 'Plant' : 'Istuta') : '+'}
                                </span>
                                <span
                                  style={{
                                    fontSize: '9px',
                                    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                                    fontWeight: 600,
                                    color: '#F5EFE6'
                                  }}
                                >
                                  50cm
                                </span>
                              </>
                            )}
                          </button>

                          {planted && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onRemoveFromCell(bed.id, c, r);
                                if (inspectingCell?.x === c && inspectingCell?.y === r) {
                                  setInspectingCell(null);
                                  setIsMobileSheetOpen(false);
                                }
                              }}
                              title={language === 'en' ? 'Remove plant' : 'Eemalda taim'}
                              aria-label={`${language === 'en' ? 'Remove' : 'Eemalda'} ${planted.plantName}`}
                              style={{
                                position: 'absolute',
                                top: '2px',
                                right: '2px',
                                background: 'var(--kulv-surface, #FFFDF8)',
                                color: 'var(--kulv-danger-text, #8C1D18)',
                                border: '1px solid var(--kulv-border, #C9BFA9)',
                                borderRadius: '50%',
                                width: '16px',
                                height: '16px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: 'pointer',
                                padding: 0,
                                zIndex: 5
                              }}
                            >
                              <X size={10} aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>

            {/* Occupied Grid Cell Inspector Card */}
            {inspectingCell && (
              <div className="w-full max-w-[480px] rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-3 flex flex-col gap-2">
                {(() => {
                  const plantInfo = allPlants.find((p) => p.id === inspectingCell.planting.plantId);
                  const familyName = plantInfo?.family || 'Taim';
                  const canonicalFam = CropRotationEngine.normalizeFamily(familyName);
                  return (
                    <>
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2">
                          <BotanicalPlantIcon
                            plantId={inspectingCell.planting.plantId}
                            plantName={inspectingCell.planting.plantName}
                            size={28}
                            ariaHidden
                          />
                          <div>
                            <div className="text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
                              {inspectingCell.planting.plantName}
                            </div>
                            <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                              {canonicalFam} · ({inspectingCell.x + 1}, {inspectingCell.y + 1})
                              {plantInfo ? ` · ${plantInfo.spacingCm}cm` : ''}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setActiveTab('harvest')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded-md border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)]/10 text-[var(--kulv-primary-strong,#243D2B)] text-[11px] font-bold cursor-pointer"
                          >
                            <Scale size={12} aria-hidden="true" />
                            <span>{language === 'en' ? 'Log harvest' : 'Logi saak'}</span>
                          </button>

                          <button
                            type="button"
                            aria-pressed={showDesktopGrowthChart}
                            onClick={() => setShowDesktopGrowthChart((prev) => !prev)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded-md border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] text-[11px] font-bold cursor-pointer"
                          >
                            <LineChart size={12} aria-hidden="true" />
                            <span>{language === 'en' ? 'Growth' : 'Kasv'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              onRemoveFromCell(bed.id, inspectingCell.x, inspectingCell.y);
                              setInspectingCell(null);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded-md border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-accent-soft,#F3D8C2)] text-[var(--kulv-danger-text,#8C1D18)] text-[11px] font-bold cursor-pointer"
                          >
                            <Trash2 size={12} aria-hidden="true" />
                          </button>

                          <button
                            type="button"
                            aria-label={language === 'en' ? 'Close cell inspector' : 'Sulge lahtri vaade'}
                            onClick={() => setInspectingCell(null)}
                            className="bg-transparent border-none text-[var(--kulv-text-muted,#5F675A)] cursor-pointer p-1"
                          >
                            <X size={15} aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      {showDesktopGrowthChart && plantInfo && (
                        <Suspense fallback={null}>
                          <PlantGrowthProgressChart planting={inspectingCell.planting} plant={plantInfo} />
                        </Suspense>
                      )}
                    </>
                  );
                })()}
              </div>
            )}
          </>
        )}
      </div>

      {/* Active Workspace Tab Content */}
      {activeTab === 'layout' && (
        <div className="flex flex-col gap-3">
          {/* Draggable & Tap-to-Select Plant Dock */}
          <div
            data-testid="plant_tray_dock"
            className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-3 flex flex-col gap-2"
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                {language === 'en'
                  ? 'Plant Dock (Tap to select or drag onto grid)'
                  : 'Taimede dokk (Puuduta valimiseks või lohista ruudustikule)'}
              </div>
              {selectedPlant && (
                <div className="text-[11px] font-bold font-mono tabular-nums text-[var(--kulv-primary,#4F6B45)]">
                  {selectedPlant.name} ({selectedPlant.spacingCm} cm · {selectedPlant.rowSpacingCm} cm)
                </div>
              )}
            </div>

            <div className="grid grid-cols-[repeat(auto-fill,minmax(74px,1fr))] gap-2 max-h-56 overflow-y-auto p-0.5">
              {allPlants.map((plant) => {
                const isSelected = selectedPlant?.id === plant.id;
                return (
                  <button
                    key={plant.id}
                    type="button"
                    aria-pressed={isSelected}
                    data-testid={`dock_plant_${plant.id}`}
                    draggable
                    onDragStart={(e) => handleDragStart(e, plant)}
                    onClick={() => setSelectedPlant(plant)}
                    className={`rounded-lg p-2 flex flex-col items-center cursor-pointer select-none transition-colors ${
                      isSelected
                        ? 'bg-[var(--kulv-accent-soft,#F3D8C2)] border-2 border-[var(--kulv-accent-strong,#8F3E14)]'
                        : 'bg-[var(--kulv-surface-muted,#EFE6D4)] border border-[var(--kulv-border,#C9BFA9)]'
                    }`}
                  >
                    <BotanicalPlantIcon plantId={plant.id} plantName={plant.name} size={26} ariaHidden />
                    <span className="text-[10px] font-bold mt-1 text-center max-w-[66px] truncate text-[var(--kulv-text,#2A2E24)]">
                      {plant.name}
                    </span>
                    <span
                      className={`text-[9px] font-mono tabular-nums ${
                        isSelected
                          ? 'text-[var(--kulv-text,#2A2E24)]'
                          : 'text-[var(--kulv-text-muted,#5F675A)]'
                      }`}
                    >
                      {plant.spacingCm}cm
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Companion Quick-Pick Helpers */}
            {selectedPlant && (suggestedCompanions.good.length > 0 || suggestedCompanions.bad.length > 0) && (
              <div className="pt-2 border-t border-[var(--kulv-surface-muted,#EFE6D4)] flex flex-col gap-1.5 text-[11px]">
                {suggestedCompanions.good.length > 0 && (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-bold text-[var(--kulv-primary-strong,#243D2B)]">
                      ✓ {language === 'en' ? 'Synergies:' : 'Toetavad:'}
                    </span>
                    {suggestedCompanions.good.slice(0, 4).map((gp) => (
                      <button
                        key={gp.id}
                        type="button"
                        onClick={() => setSelectedPlant(gp)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)]/10 text-[var(--kulv-primary-strong,#243D2B)] text-[11px] font-semibold cursor-pointer"
                      >
                        <BotanicalPlantIcon plantId={gp.id} plantName={gp.name} size={13} ariaHidden />
                        <span>{gp.name}</span>
                      </button>
                    ))}
                  </div>
                )}
                {suggestedCompanions.bad.length > 0 && (
                  <div className="flex items-center gap-1.5 flex-wrap text-[var(--kulv-danger-text,#8C1D18)]">
                    <span className="font-bold">✕ {language === 'en' ? 'Avoid:' : 'Väldi kõrval:'}</span>
                    <span>{suggestedCompanions.bad.slice(0, 4).map((bp) => bp.name).join(' · ')}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Transparent Bed Capacity & Live Spacing Diagnostics */}
          <BedCapacitySpacingPanel
            bed={bed}
            selectedPlant={selectedPlant}
            spacingAnalysis={spacingAnalysis}
            language={language}
          />
        </div>
      )}

      {activeTab === 'arrange' && (
        <BedAutoArrangePanel
          bed={bed}
          allPlants={allPlants}
          mode={activeMode}
          northAngleDeg={yardPlan.northAngleDeg || 0}
          language={language}
          onApplyArrangement={(nextPlantings, mode) => {
            replaceBedPlantings(bed.id, nextPlantings, mode);
            setInspectingCell(null);
            setInspectingFreeId(null);
          }}
        />
      )}

      {activeTab === 'agronomy' && (
        <BedAgronomyAdvisorPanel
          bed={bed}
          allBeds={beds}
          allPlants={allPlants}
          selectedPlant={selectedPlant}
          bedHarmony={bedHarmony}
          language={language}
        />
      )}

      {activeTab === 'harvest' && (
        <BedHarvestPanel
          bed={bed}
          allPlants={allPlants}
          journal={journal}
          defaultPlantId={inspectingCell?.planting.plantId || selectedPlant?.id || null}
          timezone={weather.timezone}
          language={language}
          onLogHarvest={handleStructuredHarvest}
        />
      )}

      {/* Mobile quick-action sheet for Grid mode */}
      <MobileCellSheet
        isOpen={isMobileSheetOpen}
        cell={inspectingCell?.planting || null}
        coords={activeCellCoords}
        bed={bed}
        allPlants={allPlants}
        selectedDockPlant={selectedPlant}
        onClose={() => setIsMobileSheetOpen(false)}
        onHarvest={handleHarvest}
        onWater={handleWater}
        onAddJournalNote={handleAddJournalNote}
        onRemove={(cellToRemove) => {
          onRemoveFromCell(bed.id, cellToRemove.gridX, cellToRemove.gridY);
          setInspectingCell(null);
        }}
        onPlantCandidate={(plant, x, y) => {
          onPlantInCell(bed.id, plant, x, y);
        }}
      />
    </div>
  );
};
