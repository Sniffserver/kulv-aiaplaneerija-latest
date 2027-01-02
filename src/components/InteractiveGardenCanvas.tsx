import React, { useState, useMemo, useEffect, Suspense } from 'react';
import {
  BedLayoutMode,
  BedPlantingCell,
  BedPlantingMeta,
  GardenBed,
  HarvestQuality,
  Plant,
  SeasonWave,
  SeasonWaveFilter
} from '../types';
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
import { useCropRotationStore } from '../stores/cropRotationStore';
import { useSeedInventoryStore } from '../stores/seedInventoryStore';
import { getUsableVaultPacketsForPlant } from '../logic/seedToBedLinker';
import { formatLocaleNumber } from '../i18n/localeFormat';
import { MobileCellSheet } from './MobileCellSheet';
import { FreePlacementBedCanvas } from './garden/bed-designer/FreePlacementBedCanvas';
import { CompanionConnectionOverlay } from './garden/CompanionConnectionOverlay';
import {
  buildGridCompanionConnections,
  CompanionConnectionEdge
} from '../logic/companionConnectionEngine';
import { BedCapacitySpacingPanel } from './garden/bed-designer/BedCapacitySpacingPanel';
import { BedAutoArrangePanel } from './garden/bed-designer/BedAutoArrangePanel';
import { BedAgronomyAdvisorPanel } from './garden/bed-designer/BedAgronomyAdvisorPanel';
import { BedHarvestPanel } from './garden/bed-designer/BedHarvestPanel';
import { BedGeometryEditorPanel } from './garden/bed-designer/BedGeometryEditorPanel';
import { BedConstructionPanel } from './garden/bed-designer/BedConstructionPanel';
import { SeasonalWaveSwitcher } from './garden/bed-designer/SeasonalWaveSwitcher';
import { BedPlantPickerDock } from './garden/bed-designer/BedPlantPickerDock';
import { BedCompanionQuickView } from './garden/bed-designer/BedCompanionQuickView';
import { useComfortPreferences } from '../hooks/useComfortPreferences';
import { useIsMobileViewport } from '../hooks/useIsMobileViewport';
import {
  calculateSpecializedBedInsights,
  resolveComposableBed
} from '../logic/bedConstructionEngine';
import {
  computeBedPlantingGuides,
  evaluateBedCmPlacement
} from '../logic/bedPlantingGeometry';
import { filterPlantingsByWave, resolvePlantingWave } from '../logic/bedRowPlantingEngine';
import { getBedGridDimensions } from '../logic/bedGridMetrics';
import { getLocalTodayDateStr } from '../logic/dateTime';
import { useTablistNavigation } from '../hooks/useTablistNavigation';

import { lazyWithRetry } from '../lib/lazyWithRetry';

const PlantGrowthProgressChart = lazyWithRetry(() =>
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
  Scale,
  Layers,
  PenTool,
  Thermometer,
  GitBranch,
  SlidersHorizontal,
  Undo2,
  ArrowLeftRight,
  Play,
  Square
} from 'lucide-react';
import { BotanicalPlantIcon } from './icons/BotanicalPlantIcon';
import { getLocalizedPlantName, resolvePlantDisplayName } from '../logic/plantDisplayName';
import {
  GROWTH_PREVIEW_STEPS,
  GROWTH_STAGE_LEGEND,
  computePlantGrowthStage,
  summarizeGrowthStages,
  type GrowthStageId,
  type PlantGrowthStageInfo
} from '../logic/plantGrowthStage';
import {
  isReducedMotionPreferred,
  useGrowthStageTransitions
} from '../hooks/useGrowthStageTransitions';
import {
  PlantBlossomCorner,
  PlantGrowthBloomBurst,
  PlantGrowthProgressArc
} from './garden/PlantGrowthStageVisual';

type DesignerMode = 'layout' | 'construction' | 'growing';
type DesignerTab = 'layout' | 'geometry' | 'arrange' | 'agronomy' | 'harvest';

interface InteractiveGardenCanvasProps {
  bed: GardenBed;
  allPlants: Plant[];
  onPlantInCell: (
    bedId: string,
    plant: Plant,
    gridX: number,
    gridY: number,
    seasonWave?: SeasonWave,
    meta?: BedPlantingMeta
  ) => void;
  onRemoveFromCell: (bedId: string, gridX: number, gridY: number, seasonWave?: SeasonWave) => void;
  onDuplicateBed?: () => void;
  initialDesignerTab?: 'layout' | 'arrange' | 'agronomy';
  initialPlantId?: string | null;
  initialVarietyName?: string | null;
  initialSeedPacketId?: string | null;
}

export const InteractiveGardenCanvas: React.FC<InteractiveGardenCanvasProps> = ({
  bed,
  allPlants,
  onPlantInCell,
  onRemoveFromCell,
  onDuplicateBed,
  initialDesignerTab,
  initialPlantId,
  initialVarietyName = null,
  initialSeedPacketId = null
}) => {
  const {
    beds,
    journal,
    yardPlan,
    weather,
    addJournalEntry,
    updateBedConfig,
    setBedLayoutMode,
    replaceBedPlantings,
    plantFreeInBed,
    movePlantInBed,
    removePlantById,
    language,
    isDarkMode
  } = useGarden();

  const activeMode: BedLayoutMode = bed.layoutMode === 'free' ? 'free' : 'grid';
  const { cols, rows } = getBedGridDimensions(bed);

  const selectedRegion = useCropRotationStore((s) => s.selectedRegion);
  const selectedYear = useCropRotationStore((s) => s.selectedYear);
  const seedPackets = useSeedInventoryStore((s) => s.packets);
  const [designerMode, setDesignerMode] = useState<DesignerMode>(
    initialDesignerTab === 'arrange' || initialDesignerTab === 'agronomy' ? 'growing' : 'layout'
  );
  const [activeTab, setActiveTab] = useState<DesignerTab>(initialDesignerTab || 'layout');

  useEffect(() => {
    if (initialDesignerTab === 'arrange' || initialDesignerTab === 'agronomy') {
      setDesignerMode('growing');
      setActiveTab(initialDesignerTab);
    } else if (initialDesignerTab === 'layout') {
      setDesignerMode('layout');
      setActiveTab('layout');
    }
  }, [initialDesignerTab]);
  const { calmFocusMode } = useComfortPreferences();
  const isMobile = useIsMobileViewport();
  const [activeWave, setActiveWave] = useState<SeasonWaveFilter>('all');
  const [undoHistory, setUndoHistory] = useState<
    Array<{
      plantings: BedPlantingCell[];
      layoutMode?: BedLayoutMode;
    }>
  >([]);
  const [waveActionNotice, setWaveActionNotice] = useState<string | null>(null);
  const [showViewOptions, setShowViewOptions] = useState<boolean>(false);

  // Reset per-bed undo history and cell inspection when switching beds
  useEffect(() => {
    setUndoHistory([]);
    setInspectingCell(null);
    setInspectingFreeId(null);
    setWaveActionNotice(null);
    setGrowthPreviewDays(0);
    setIsPreviewingGrowth(false);
  }, [bed.id]);

  // Collapse secondary view options whenever Calm Focus Mode turns on
  useEffect(() => {
    if (calmFocusMode) {
      setShowViewOptions(false);
    }
  }, [calmFocusMode]);

  const resolvedSpec = useMemo(() => resolveComposableBed(bed), [bed]);
  const bedInsights = useMemo(() => calculateSpecializedBedInsights(resolvedSpec), [resolvedSpec]);
  const plantingGuides = useMemo(() => computeBedPlantingGuides(bed), [bed]);
  const hasStructureGuideOverlays =
    plantingGuides.furrowLines.length > 0 ||
    plantingGuides.terraceLines.length > 0 ||
    Boolean(plantingGuides.moundCrownPath) ||
    plantingGuides.perennialRootRadiusCm !== null ||
    plantingGuides.hasNonRectangularShape;
  const [selectedPlant, setSelectedPlant] = useState<Plant | null>(() => {
    if (initialPlantId) {
      const matched = allPlants.find((p) => p.id === initialPlantId);
      if (matched) return matched;
    }
    return allPlants[0] || null;
  });
  const [selectedVarietyName, setSelectedVarietyName] = useState<string | null>(initialVarietyName || null);
  const [selectedSeedPacketId, setSelectedSeedPacketId] = useState<string | null>(initialSeedPacketId || null);

  useEffect(() => {
    if (!initialPlantId) return;
    const matched = allPlants.find((p) => p.id === initialPlantId);
    if (matched) {
      setSelectedPlant(matched);
      setSelectedVarietyName(initialVarietyName || null);
      setSelectedSeedPacketId(initialSeedPacketId || null);
      setDesignerMode('layout');
      setActiveTab('layout');
    }
  }, [initialPlantId, initialVarietyName, initialSeedPacketId, allPlants]);

  const handleSelectDockPlant = (plant: Plant) => {
    setSelectedPlant(plant);
    const usable = getUsableVaultPacketsForPlant(plant, seedPackets, selectedYear).filter(
      ({ packet }) => packet.variety.trim().length > 0
    );
    if (usable.length === 1) {
      setSelectedVarietyName(usable[0].packet.variety.trim());
      setSelectedSeedPacketId(usable[0].packet.id);
    } else {
      setSelectedVarietyName(null);
      setSelectedSeedPacketId(null);
    }
  };

  const activePlantingMeta: BedPlantingMeta | undefined = useMemo(() => {
    if (!selectedVarietyName && !selectedSeedPacketId) return undefined;
    return {
      ...(selectedVarietyName ? { varietyName: selectedVarietyName } : {}),
      ...(selectedSeedPacketId ? { seedPacketId: selectedSeedPacketId } : {})
    };
  }, [selectedVarietyName, selectedSeedPacketId]);
  const [hoveredCell, setHoveredCell] = useState<{ x: number; y: number } | null>(null);
  const [inspectingCell, setInspectingCell] = useState<{ x: number; y: number; planting: BedPlantingCell } | null>(
    null
  );
  const [inspectingFreeId, setInspectingFreeId] = useState<string | null>(null);
  const [activeCellCoords, setActiveCellCoords] = useState<{ x: number; y: number } | null>(null);
  const [isMobileSheetOpen, setIsMobileSheetOpen] = useState(false);
  const [heatmapActive, setHeatmapActive] = useState(false);
  const [showCompanionLinks, setShowCompanionLinks] = useState(false);
  const [hoveredGridEdge, setHoveredGridEdge] = useState<CompanionConnectionEdge | null>(null);
  const [showSpacingRings, setShowSpacingRings] = useState(true);
  const [showStructureGuides, setShowStructureGuides] = useState(true);
  const [showGrowthStages, setShowGrowthStages] = useState(true);
  const [growthPreviewDays, setGrowthPreviewDays] = useState(0);
  const [isPreviewingGrowth, setIsPreviewingGrowth] = useState(false);
  const [showDesktopGrowthChart, setShowDesktopGrowthChart] = useState(false);
  const [showHarmonyDrawer, setShowHarmonyDrawer] = useState(false);
  const [showCompanionQuickView, setShowCompanionQuickView] = useState(false);
  const [pendingGridSwitch, setPendingGridSwitch] = useState<{
    plantings: BedPlantingCell[];
    collisions: GridConversionCollision[];
  } | null>(null);

  const activeInspectionKey = inspectingFreeId
    ? `free:${inspectingFreeId}`
    : inspectingCell
      ? `cell:${inspectingCell.x}:${inspectingCell.y}:${inspectingCell.planting.id}`
      : null;

  // Auto-collapse secondary designer drawers on mobile when inspecting a planted cell or free-placed plant
  useEffect(() => {
    if (isMobile && activeInspectionKey) {
      setShowViewOptions(false);
      setShowHarmonyDrawer(false);
    }
  }, [isMobile, activeInspectionKey]);

  const writeWave: SeasonWave | undefined = activeWave === 'all' ? undefined : activeWave;
  const visiblePlantings = useMemo(
    () => filterPlantingsByWave(bed.plantings, activeWave),
    [bed.plantings, activeWave]
  );

  const bedHarmony = useMemo(
    () => CompanionEngine.calculateBedHarmony(visiblePlantings, allPlants, language),
    [visiblePlantings, allPlants, language]
  );

  const spacingAnalysis = useMemo(
    () => evaluateBedSpacing(bed, visiblePlantings, allPlants, activeMode),
    [bed, visiblePlantings, allPlants, activeMode]
  );

  const suggestedCompanions = useMemo(() => {
    if (!selectedPlant) return { good: [], bad: [] };
    return CompanionEngine.getSuggestedCompanions(selectedPlant.id, allPlants);
  }, [selectedPlant, allPlants]);

  const bedPlantIds = useMemo(
    () => new Set(visiblePlantings.map((p) => p.plantId)),
    [visiblePlantings]
  );

  const inspectedFocusPlant = useMemo(() => {
    if (inspectingCell) {
      return allPlants.find((p) => p.id === inspectingCell.planting.plantId) || null;
    }
    if (inspectingFreeId) {
      const node = visiblePlantings.find((p) => p.id === inspectingFreeId);
      if (node) return allPlants.find((p) => p.id === node.plantId) || null;
    }
    return null;
  }, [inspectingCell, inspectingFreeId, visiblePlantings, allPlants]);

  const quickViewFocusPlant = inspectedFocusPlant || selectedPlant;
  const quickViewFocusCompanions = useMemo(() => {
    if (!quickViewFocusPlant) return { good: [], bad: [] };
    if (quickViewFocusPlant.id === selectedPlant?.id) return suggestedCompanions;
    return CompanionEngine.getSuggestedCompanions(quickViewFocusPlant.id, allPlants);
  }, [quickViewFocusPlant, selectedPlant, suggestedCompanions, allPlants]);

  const companionConflicts: CompanionConflict[] = useMemo(
    () => CompanionEngine.evaluateBedCompanions(visiblePlantings, allPlants, language),
    [visiblePlantings, allPlants, language]
  );

  const linksOverlayActive = showCompanionLinks || heatmapActive;
  const gridCompanionEdges = useMemo(() => {
    if (!linksOverlayActive || activeMode !== 'grid' || visiblePlantings.length < 2) return [];
    return buildGridCompanionConnections(visiblePlantings, cols, rows, allPlants, language);
  }, [linksOverlayActive, activeMode, visiblePlantings, cols, rows, allPlants, language]);

  const gridSpotlightNodeIds = useMemo(() => {
    if (hoveredCell) {
      const hoveredPlanting = visiblePlantings.find(
        (p) => p.gridX === hoveredCell.x && p.gridY === hoveredCell.y
      );
      if (hoveredPlanting) return [hoveredPlanting.id];
    }
    if (inspectingCell) {
      return [inspectingCell.planting.id];
    }
    return [];
  }, [hoveredCell, inspectingCell, visiblePlantings]);

  const activeHoveredGridEdge = useMemo(() => {
    if (!linksOverlayActive || !hoveredGridEdge) return null;
    return gridCompanionEdges.find((e) => e.id === hoveredGridEdge.id) ?? null;
  }, [linksOverlayActive, hoveredGridEdge, gridCompanionEdges]);

  const gridBeneficialLinkCount = useMemo(
    () => gridCompanionEdges.filter((e) => e.classification === 'beneficial').length,
    [gridCompanionEdges]
  );
  const gridConflictLinkCount = useMemo(
    () => gridCompanionEdges.filter((e) => e.classification === 'incompatible').length,
    [gridCompanionEdges]
  );

  const captureUndoSnapshot = () => {
    setUndoHistory((prev) => [
      ...prev.slice(-19),
      {
        plantings: bed.plantings.map((p) => ({ ...p })),
        layoutMode: bed.layoutMode
      }
    ]);
  };

  const canUndoPlantings = undoHistory.length > 0;

  const handleUndoPlantings = () => {
    if (undoHistory.length === 0) return;
    const latest = undoHistory[undoHistory.length - 1];
    replaceBedPlantings(bed.id, latest.plantings, latest.layoutMode);
    setUndoHistory((prev) => prev.slice(0, -1));
    setWaveActionNotice(null);
    setInspectingCell(null);
    setInspectingFreeId(null);
  };

  const handleClearWave = (wave: SeasonWave) => {
    captureUndoSnapshot();
    const remaining = bed.plantings.filter((p) => resolvePlantingWave(p) !== wave);
    replaceBedPlantings(bed.id, remaining, bed.layoutMode);
    setInspectingCell(null);
    setInspectingFreeId(null);
    const waveLabelEt: Record<SeasonWave, string> = {
      spring: 'kevade',
      summer: 'suve',
      autumn: 'sügise'
    };
    setWaveActionNotice(
      language === 'en'
        ? `Cleared ${wave} wave plantings.`
        : `Eemaldatud ${waveLabelEt[wave]} laine taimed.`
    );
  };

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
    if (selectedPlant?.id !== plant.id) {
      handleSelectDockPlant(plant);
    }
  };

  const evaluateGridCell = (c: number, r: number) => {
    const cx = (c + 0.5) * spacingAnalysis.dimensions.cellWidthCm;
    const cy = (r + 0.5) * spacingAnalysis.dimensions.cellHeightCm;
    return evaluateBedCmPlacement(bed, cx, cy);
  };

  const handleDragOver = (e: React.DragEvent, x: number, y: number) => {
    if (!evaluateGridCell(x, y).inside) return;
    e.preventDefault();
    setHoveredCell({ x, y });
  };

  const handleDragLeave = () => {
    setHoveredCell(null);
  };

  const handleDrop = (e: React.DragEvent, x: number, y: number) => {
    e.preventDefault();
    setHoveredCell(null);
    if (!evaluateGridCell(x, y).inside) return;
    const plantId = e.dataTransfer.getData('text/plain');
    const plant = allPlants.find((p) => p.id === plantId) || selectedPlant;
    if (plant) {
      captureUndoSnapshot();
      const meta = selectedPlant?.id === plant.id ? activePlantingMeta : undefined;
      onPlantInCell(bed.id, plant, x, y, writeWave, meta);
      setInspectingCell(null);
    }
  };

  const handleCellClick = (x: number, y: number) => {
    if (!evaluateGridCell(x, y).inside) return;
    setActiveCellCoords({ x, y });
    const planted = visiblePlantings.find((p) => p.gridX === x && p.gridY === y);
    const isNarrowViewport = typeof window !== 'undefined' && window.innerWidth < 768;
    if (planted) {
      setInspectingCell({ x, y, planting: planted });
      if (isNarrowViewport) {
        setIsMobileSheetOpen(true);
      }
    } else if (selectedPlant) {
      captureUndoSnapshot();
      onPlantInCell(bed.id, selectedPlant, x, y, writeWave, activePlantingMeta);
      setInspectingCell(null);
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
      const planted = visiblePlantings.find((p) => p.gridX === x && p.gridY === y);
      if (planted) {
        captureUndoSnapshot();
        onRemoveFromCell(bed.id, x, y, writeWave);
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
    const todayStr = getLocalTodayDateStr(weather?.timezone);
    const plantLabel = resolvePlantDisplayName(planting.plantId, planting.plantName, allPlants, language);
    const varietySuffix = planting.varietyName ? ` · ${planting.varietyName}` : '';
    addJournalEntry(
      language === 'en' ? `Harvest: ${plantLabel}${varietySuffix}` : `Saagikoristus: ${plantLabel}${varietySuffix}`,
      language === 'en'
        ? `Harvested fresh produce from "${bed.name}" (slot: row ${planting.gridY + 1}, col ${planting.gridX + 1}).`
        : `Koristatud värske saak peenrast „${bed.name}“ (pesa: rida ${planting.gridY + 1}, veerg ${planting.gridX + 1}).`,
      'harvest',
      todayStr,
      null,
      planting.plantId,
      plantLabel,
      0.5,
      'kg',
      'harvest',
      100,
      {
        bedId: bed.id,
        bedName: bed.name,
        harvestWeightKg: 0.5,
        harvestQuality: 'good',
        varietyName: planting.varietyName || null,
        seedPacketId: planting.seedPacketId || null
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
    varietyName?: string | null;
    seedPacketId?: string | null;
    quantity: number;
    unit: 'kg' | 'g' | 'tk';
    weightKg: number | null;
    quality: HarvestQuality;
    growAgain?: 'yes' | 'maybe' | 'no' | null;
    date: string;
    notes: string;
  }) => {
    const varietySuffix = payload.varietyName ? ` · ${payload.varietyName}` : '';
    const title =
      language === 'en'
        ? `Harvest: ${payload.plantName}${varietySuffix}`
        : `Saagikoristus: ${payload.plantName}${varietySuffix}`;
    const defaultBody =
      language === 'en'
        ? `Harvested ${payload.quantity} ${payload.unit} from "${bed.name}".`
        : `Koristatud ${payload.quantity} ${payload.unit} peenrast „${bed.name}“.`;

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
        harvestQuality: payload.quality,
        varietyName: payload.varietyName ?? null,
        seedPacketId: payload.seedPacketId ?? null,
        growAgain: payload.growAgain ?? null
      }
    );
  };

  const handleWater = (planting: BedPlantingCell) => {
    const todayStr = getLocalTodayDateStr(weather?.timezone);
    const plantLabel = resolvePlantDisplayName(planting.plantId, planting.plantName, allPlants, language);
    addJournalEntry(
      language === 'en' ? `Watered: ${plantLabel}` : `Kastetud: ${plantLabel}`,
      language === 'en'
        ? `Watered "${plantLabel}" in bed "${bed.name}". Soil moistened.`
        : `Taime „${plantLabel}“ kastetud peenras „${bed.name}“. Muld niisutatud.`,
      'observation',
      todayStr,
      null,
      planting.plantId,
      plantLabel
    );
  };

  const handleAddJournalNote = (plant: Plant, currentBed: GardenBed) => {
    const todayStr = getLocalTodayDateStr(weather?.timezone);
    const plantLabel = getLocalizedPlantName(plant, language);
    addJournalEntry(
      language === 'en' ? `Observation: ${plantLabel}` : `Tähelepanek: ${plantLabel}`,
      language === 'en'
        ? `Note about "${plantLabel}" in bed "${currentBed.name}".`
        : `Märkus peenra „${currentBed.name}“ taime „${plantLabel}“ kohta.`,
      'observation',
      todayStr,
      null,
      plant.id,
      plantLabel
    );
  };

  const activeSynergy =
    activeMode === 'grid' && hoveredCell && selectedPlant
      ? CompanionEngine.getCellSynergy(hoveredCell.x, hoveredCell.y, selectedPlant, visiblePlantings, allPlants)
      : null;

  const spacingByPlantingId = useMemo(
    () => new Map(spacingAnalysis.nodes.map((node) => [node.planting.id, node])),
    [spacingAnalysis.nodes]
  );

  const tabs: Array<{ id: DesignerTab; mode: DesignerMode; labelEt: string; labelEn: string; icon: React.ReactNode }> = [
    {
      id: 'layout',
      mode: 'layout',
      labelEt: 'Istutus & Mahutavus',
      labelEn: 'Planting & Capacity',
      icon: <Ruler size={14} aria-hidden="true" />
    },
    {
      id: 'geometry',
      mode: 'layout',
      labelEt: 'Kuju & Geomeetria',
      labelEn: 'Shape & Geometry',
      icon: <PenTool size={14} aria-hidden="true" />
    },
    {
      id: 'arrange',
      mode: 'growing',
      labelEt: 'Automaatpaigutus',
      labelEn: 'Auto-Arrange',
      icon: <Sparkles size={14} aria-hidden="true" />
    },
    {
      id: 'agronomy',
      mode: 'growing',
      labelEt: 'Kaaslased · Külvikord',
      labelEn: 'Companions · Rotation',
      icon: <RotateCcw size={14} aria-hidden="true" />
    },
    {
      id: 'harvest',
      mode: 'growing',
      labelEt: 'Saak & Saagikus',
      labelEn: 'Harvest & Yield',
      icon: <Scale size={14} aria-hidden="true" />
    }
  ];

  const handleSelectDesignerMode = (nextMode: DesignerMode) => {
    setDesignerMode(nextMode);
    if (nextMode === 'layout' && activeTab !== 'layout' && activeTab !== 'geometry') {
      setActiveTab('layout');
    } else if (nextMode === 'growing' && activeTab !== 'arrange' && activeTab !== 'agronomy' && activeTab !== 'harvest') {
      setActiveTab('agronomy');
    }
  };

  const handleSelectToolTab = (tabId: DesignerTab) => {
    setActiveTab(tabId);
    if (tabId === 'layout' || tabId === 'geometry') {
      setDesignerMode('layout');
    } else {
      setDesignerMode('growing');
    }
  };

  const handleDesignerModeTabKeyDown = useTablistNavigation(
    ['layout', 'construction', 'growing'] as const,
    designerMode,
    handleSelectDesignerMode
  );

  const handleToolTabKeyDown = useTablistNavigation(
    ['layout', 'geometry', 'arrange', 'agronomy', 'harvest'] as const,
    activeTab,
    handleSelectToolTab
  );

  const allPlantsById = useMemo(() => {
    const map = new Map<string, Plant>();
    for (const p of allPlants) {
      map.set(p.id, p);
    }
    return map;
  }, [allPlants]);

  const growthSnapshot = useMemo(() => {
    const nowMs = Date.now();
    const infoById = new Map<string, PlantGrowthStageInfo>();
    const compactById = new Map<string, { plantId: string; stage: GrowthStageId }>();

    for (const planting of visiblePlantings) {
      const plantMeta = allPlantsById.get(planting.plantId);
      const info = computePlantGrowthStage({
        dateAdded: planting.dateAdded,
        daysToMaturity: plantMeta?.daysToMaturity,
        nowMs,
        dayOffset: growthPreviewDays,
        language
      });
      infoById.set(planting.id, info);
      compactById.set(planting.id, { plantId: planting.plantId, stage: info.stage });
    }

    return { infoById, compactById, counts: summarizeGrowthStages(infoById.values()) };
  }, [visiblePlantings, allPlantsById, growthPreviewDays, language]);

  // Detect newly planted sprouts & forward stage bloom transitions with per-planting timeout tracking
  const activeGrowthTransitions = useGrowthStageTransitions(
    growthSnapshot.compactById,
    showGrowthStages,
    bed.id
  );

  // Play-once gentle season growth preview stepper inside View Options
  useEffect(() => {
    if (!isPreviewingGrowth) return;

    if (isReducedMotionPreferred()) {
      setGrowthPreviewDays(GROWTH_PREVIEW_STEPS[GROWTH_PREVIEW_STEPS.length - 1].dayOffset);
      setIsPreviewingGrowth(false);
      return;
    }

    const currentIdx = GROWTH_PREVIEW_STEPS.findIndex((s) => s.dayOffset === growthPreviewDays);
    if (currentIdx >= GROWTH_PREVIEW_STEPS.length - 1) {
      const settleTimer = window.setTimeout(() => {
        setIsPreviewingGrowth(false);
      }, 950);
      return () => window.clearTimeout(settleTimer);
    }

    const stepTimer = window.setTimeout(() => {
      const nextStep = GROWTH_PREVIEW_STEPS[Math.max(0, currentIdx + 1)];
      setGrowthPreviewDays(nextStep.dayOffset);
    }, 950);

    return () => window.clearTimeout(stepTimer);
  }, [isPreviewingGrowth, growthPreviewDays]);

  const handleToggleGrowthPreview = () => {
    if (isPreviewingGrowth) {
      setIsPreviewingGrowth(false);
      return;
    }
    setShowGrowthStages(true);
    if (isReducedMotionPreferred()) {
      setGrowthPreviewDays(GROWTH_PREVIEW_STEPS[GROWTH_PREVIEW_STEPS.length - 1].dayOffset);
      setIsPreviewingGrowth(false);
      return;
    }
    setGrowthPreviewDays(0);
    setIsPreviewingGrowth(true);
  };

  const activeViewOverlayCount =
    (activeMode === 'free' ? 1 : 0) +
    (showCompanionLinks ? 1 : 0) +
    (heatmapActive ? 1 : 0) +
    (showHarmonyDrawer ? 1 : 0) +
    (growthPreviewDays > 0 ? 1 : 0);

  return (
    <div
      data-testid="interactive_garden_canvas"
      className="flex flex-col gap-2 h-full"
    >
      {/* Calm 3-Mode Primary Bar */}
      <div
        role="tablist"
        aria-label={language === 'en' ? 'Bed Designer modes' : 'Peenrakujundaja režiimid'}
        onKeyDown={handleDesignerModeTabKeyDown}
        className="shrink-0 flex items-center gap-1 overflow-x-auto [scrollbar-width:none] rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] p-0.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={designerMode === 'layout'}
          tabIndex={designerMode === 'layout' ? 0 : -1}
          data-testid="bed_designer_mode_layout"
          onClick={() => handleSelectDesignerMode('layout')}
          className={`flex-1 min-w-fit flex items-center justify-center gap-1.5 px-3 py-2 min-h-[44px] rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer border-none transition-colors kulv-spring-press ${
            designerMode === 'layout'
              ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] shadow-xs'
              : 'bg-transparent text-[var(--kulv-text,#2A2E24)]'
          }`}
        >
          <Grid size={14} className="shrink-0" aria-hidden="true" />
          <span>{language === 'en' ? '1. Planting' : '1. Istutamine'}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={designerMode === 'construction'}
          tabIndex={designerMode === 'construction' ? 0 : -1}
          data-testid="bed_designer_mode_construction"
          onClick={() => handleSelectDesignerMode('construction')}
          className={`flex-1 min-w-fit flex items-center justify-center gap-1.5 px-3 py-2 min-h-[44px] rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer border-none transition-colors kulv-spring-press ${
            designerMode === 'construction'
              ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] shadow-xs'
              : 'bg-transparent text-[var(--kulv-text,#2A2E24)]'
          }`}
        >
          <Layers size={14} className="shrink-0" aria-hidden="true" />
          <span>{language === 'en' ? '2. Bed Build' : '2. Peenra ehitus'}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={designerMode === 'growing'}
          tabIndex={designerMode === 'growing' ? 0 : -1}
          data-testid="bed_designer_mode_growing"
          onClick={() => handleSelectDesignerMode('growing')}
          className={`flex-1 min-w-fit flex items-center justify-center gap-1.5 px-3 py-2 min-h-[44px] rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer border-none transition-colors kulv-spring-press ${
            designerMode === 'growing'
              ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] shadow-xs'
              : 'bg-transparent text-[var(--kulv-text,#2A2E24)]'
          }`}
        >
          <Sprout size={14} className="shrink-0" aria-hidden="true" />
          <span className="sm:hidden">{language === 'en' ? '3. Season' : '3. Hooaeg'}</span>
          <span className="hidden sm:inline">{language === 'en' ? '3. Season & Advice' : '3. Hooaeg ja nõu'}</span>
        </button>
      </div>

      {/* Compact Guided Planting Banner + Companion Quick-View & View Options Toggles */}
      <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] kulv-herbarium-surface px-2.5 py-2 flex flex-col gap-1.5">
        <div
          data-testid="guided_planting_banner"
          className="flex items-center justify-between gap-2 flex-wrap"
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {selectedPlant && designerMode !== 'construction' && activeTab !== 'geometry' ? (
              <div className="w-9 h-9 rounded-lg bg-[var(--kulv-accent-soft,#F3D8C2)]/80 border border-[var(--kulv-accent-strong,#8F3E14)]/30 flex items-center justify-center shrink-0">
                <BotanicalPlantIcon
                  plantId={selectedPlant.id}
                  plantName={selectedPlant.name}
                  size={22}
                  ariaHidden
                />
              </div>
            ) : (
              <div className="w-9 h-9 rounded-lg bg-[var(--kulv-primary-soft,#E2ECE3)] flex items-center justify-center text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0">
                <Sprout size={17} aria-hidden="true" />
              </div>
            )}

            <div className="min-w-0 flex-1">
              {designerMode === 'layout' && activeTab === 'layout' ? (
                <>
                  <div className="text-xs font-bold text-[var(--kulv-text,#2A2E24)] truncate">
                    {selectedPlant
                      ? language === 'en'
                        ? `Active plant: ${getLocalizedPlantName(selectedPlant, language)} — tap any open soil slot to plant`
                        : `Valitud taim: ${getLocalizedPlantName(selectedPlant, language)} — puuduta vaba mullapesa istutamiseks`
                      : language === 'en'
                        ? 'Choose a plant, then tap any open soil slot'
                        : 'Vali taim ja puuduta seejärel mullapesa'}
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] mt-0.5 truncate">
                    {visiblePlantings.length}/{cols * rows} {language === 'en' ? 'slots' : 'pesa'} ·{' '}
                    {bedHarmony.harmonyPercentage}% {language === 'en' ? 'harmony' : 'koosmõju'} ·{' '}
                    <Sun size={11} className="inline -mt-0.5 text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)]" aria-hidden="true" />{' '}
                    {bed.calculatedSunHours}h
                    {bedInsights.thermalBoostC > 0 && (
                      <>
                        {' '}· <Thermometer size={11} className="inline -mt-0.5 text-[var(--kulv-primary,#385A40)] dark:text-[var(--kulv-primary,#A7C080)]" aria-hidden="true" /> +{bedInsights.thermalBoostC}°C
                      </>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div className="font-serif-display text-base font-bold text-[var(--kulv-text,#2A2E24)] truncate">
                    {bed.name}
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] mt-0.5 truncate">
                    {resolvedSpec.metrics.boundingWidthM} × {resolvedSpec.metrics.boundingLengthM} m · {resolvedSpec.metrics.netAreaM2} m² ·{' '}
                    {bed.calculatedSunHours}h {language === 'en' ? 'sun' : 'päikest'}
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap shrink-0">
            {/* Always-ready 1-tap Undo safety net */}
            {canUndoPlantings && (
              <button
                type="button"
                data-testid="guided_planting_undo_btn"
                onClick={handleUndoPlantings}
                className="inline-flex items-center gap-1.5 px-3 min-h-[44px] rounded-lg border border-[var(--kulv-accent-strong,#8F3E14)]/50 bg-[var(--kulv-accent-soft,#F3D8C2)]/70 text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)] text-xs font-bold whitespace-nowrap cursor-pointer transition-colors kulv-spring-press"
              >
                <Undo2 size={14} aria-hidden="true" />
                <span>{language === 'en' ? 'Undo' : 'Võta tagasi'}</span>
                <span className="font-mono tabular-nums text-[11px]">({undoHistory.length})</span>
              </button>
            )}

            {/* 1-Tap Companion Plants Quick-View Toggle */}
            {designerMode !== 'construction' && activeTab !== 'geometry' && (
              <button
                type="button"
                data-testid="bed_companion_quickview_btn"
                aria-expanded={showCompanionQuickView}
                aria-controls="bed-companion-quickview"
                onClick={() => setShowCompanionQuickView((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-2.5 min-h-[44px] rounded-lg border text-xs font-bold whitespace-nowrap cursor-pointer transition-colors kulv-spring-press ${
                  showCompanionQuickView
                    ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                    : bedHarmony.negativePairs > 0
                      ? 'border-[var(--kulv-danger,#B85C33)]/55 bg-[var(--kulv-accent-soft,#F3D8C2)]/70 text-[var(--kulv-danger-text,#8C1D18)]'
                      : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)]'
                }`}
              >
                {bedHarmony.negativePairs > 0 ? (
                  <AlertTriangle size={13} aria-hidden="true" />
                ) : (
                  <Sprout size={13} className={showCompanionQuickView ? '' : 'text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)]'} aria-hidden="true" />
                )}
                <span>{language === 'en' ? 'Companions' : 'Kaastaimed'}</span>
                <span className="font-mono tabular-nums text-[11px] opacity-90">
                  {bedHarmony.harmonyPercentage}%
                </span>
              </button>
            )}

            {/* Single Progressive-Disclosure "View options" toggle */}
            <button
              type="button"
              data-testid="bed_view_options_toggle"
              aria-expanded={showViewOptions}
              aria-controls="bed-view-options-tray"
              onClick={() => setShowViewOptions((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-2.5 min-h-[44px] rounded-lg border text-xs font-bold whitespace-nowrap cursor-pointer transition-colors kulv-spring-press ${
                showViewOptions || activeViewOverlayCount > 0
                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)]'
              }`}
            >
              <SlidersHorizontal size={14} aria-hidden="true" />
              <span>{language === 'en' ? 'View options' : 'Vaate valikud'}</span>
              {activeViewOverlayCount > 0 && (
                <span className="font-mono tabular-nums text-[11px]">· {activeViewOverlayCount}</span>
              )}
              {showViewOptions ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
            </button>
          </div>
        </div>

        {/* Collapsible View Options Tray (Grid/Free, Spacing Rings, Guides, Harmony, Companion Links, Synergy Map) */}
        <div
          id="bed-view-options-tray"
          data-testid="bed_view_options_tray"
          aria-hidden={!showViewOptions}
          className={`${
            showViewOptions ? 'flex kulv-organic-enter' : 'hidden'
          } flex-col gap-1.5 pt-2 border-t border-[var(--kulv-border,#C9BFA9)]/65`}
        >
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
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[44px] rounded-md text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer border-none transition-colors kulv-spring-press ${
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
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[44px] rounded-md text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer border-none transition-colors kulv-spring-press ${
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
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[44px] rounded-lg text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer border transition-colors kulv-spring-press ${
                showSpacingRings
                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)]'
              }`}
            >
              <Ruler size={13} aria-hidden="true" />
              <span>{language === 'en' ? 'Spacing Rings' : 'Vahekaugused'}</span>
            </button>

            {/* Structure / Furrow Guides Overlay Toggle */}
            {hasStructureGuideOverlays && (
              <button
                type="button"
                aria-pressed={showStructureGuides}
                data-testid="toggle_structure_guides_btn"
                onClick={() => setShowStructureGuides((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[44px] rounded-lg text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer border transition-colors kulv-spring-press ${
                  showStructureGuides
                    ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                    : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)]'
                }`}
              >
                <Layers size={13} aria-hidden="true" />
                <span>{language === 'en' ? 'Guides' : 'Abijooned'}</span>
              </button>
            )}

            {/* Companion Harmony Breakdown Toggle */}
            <button
              type="button"
              aria-expanded={showHarmonyDrawer}
              onClick={() => setShowHarmonyDrawer((prev) => !prev)}
              data-testid="toggle_companion_harmony_drawer_btn"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[44px] rounded-lg text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] kulv-spring-press"
            >
              <Sprout size={13} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
              <span className="font-mono tabular-nums">
                {bedHarmony.harmonyPercentage}% {language === 'en' ? 'Harmony' : 'Koosmõju'}
              </span>
              {showHarmonyDrawer ? <ChevronUp size={12} aria-hidden="true" /> : <ChevronDown size={12} aria-hidden="true" />}
            </button>

            {/* Companion Curved Connection Links Toggle */}
            <button
              type="button"
              aria-pressed={showCompanionLinks}
              onClick={() => {
                setShowCompanionLinks((prev) => !prev);
                setHoveredGridEdge(null);
              }}
              data-testid="toggle_companion_links_btn"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[44px] rounded-lg text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer border transition-colors kulv-spring-press ${
                showCompanionLinks
                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)]'
              }`}
            >
              <GitBranch size={13} aria-hidden="true" />
              <span>{language === 'en' ? 'Companion Links' : 'Naabrijooned'}</span>
            </button>

            {/* Companion Heatmap Toggle */}
            <button
              type="button"
              aria-pressed={heatmapActive}
              onClick={() => setHeatmapActive((prev) => !prev)}
              data-testid="toggle_companion_heatmap_btn"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[44px] rounded-lg text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer border transition-colors kulv-spring-press ${
                heatmapActive
                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)]'
              }`}
            >
              <Flame size={13} aria-hidden="true" />
              <span>{language === 'en' ? 'Synergy Map' : 'Sünergia kaart'}</span>
            </button>

            {/* Botanical Growth Stages Overlay Toggle */}
            <button
              type="button"
              aria-pressed={showGrowthStages}
              onClick={() => {
                setShowGrowthStages((prev) => {
                  const next = !prev;
                  if (!next) {
                    setIsPreviewingGrowth(false);
                    setGrowthPreviewDays(0);
                  }
                  return next;
                });
              }}
              data-testid="toggle_growth_stages_btn"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[44px] rounded-lg text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer border transition-colors kulv-spring-press ${
                showGrowthStages
                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)]'
              }`}
            >
              <Sprout size={13} aria-hidden="true" />
              <span>{language === 'en' ? 'Growth Stages' : 'Kasvufaasid'}</span>
            </button>
          </div>

          {/* Progressive-disclosure Season Growth Preview Scrubber + Quiet Stage Legend */}
          {showGrowthStages && visiblePlantings.length > 0 && (
            <div
              data-testid="growth_stage_preview_controls"
              className="flex flex-col gap-1.5 pt-1.5 border-t border-[var(--kulv-border,#C9BFA9)]/45"
            >
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)] whitespace-nowrap">
                  {language === 'en' ? 'Growth preview:' : 'Kasvu eelvaade:'}
                </span>
                <div
                  role="group"
                  aria-label={language === 'en' ? 'Season growth stage preview' : 'Hooaja kasvufaasi eelvaade'}
                  className="inline-flex items-center rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] p-0.5"
                >
                  {GROWTH_PREVIEW_STEPS.map((step) => {
                    const active = growthPreviewDays === step.dayOffset;
                    return (
                      <button
                        key={step.dayOffset}
                        type="button"
                        aria-pressed={active}
                        data-testid={`growth_preview_step_${step.dayOffset}`}
                        onClick={() => {
                          setIsPreviewingGrowth(false);
                          setGrowthPreviewDays(step.dayOffset);
                        }}
                        className={`px-2.5 min-h-[36px] rounded-md text-[11px] font-bold font-mono tabular-nums whitespace-nowrap border-none cursor-pointer transition-colors kulv-spring-press ${
                          active
                            ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                            : 'bg-transparent text-[var(--kulv-text,#2A2E24)]'
                        }`}
                      >
                        {language === 'en' ? step.labelEn : step.labelEt}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  data-testid="growth_preview_play_btn"
                  aria-pressed={isPreviewingGrowth}
                  onClick={handleToggleGrowthPreview}
                  className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-[11px] font-bold text-[var(--kulv-text,#2A2E24)] whitespace-nowrap cursor-pointer transition-colors kulv-spring-press"
                >
                  {isPreviewingGrowth ? (
                    <Square size={11} aria-hidden="true" />
                  ) : (
                    <Play size={11} aria-hidden="true" />
                  )}
                  <span>
                    {isPreviewingGrowth
                      ? language === 'en'
                        ? 'Stop'
                        : 'Peata'
                      : language === 'en'
                        ? 'Watch bloom'
                        : 'Vaata õitsemist'}
                  </span>
                </button>
              </div>

              <div
                data-testid="growth_stage_legend"
                className="flex items-center gap-x-3 gap-y-1 flex-wrap text-[11px] text-[var(--kulv-text-muted,#5F675A)]"
              >
                {GROWTH_STAGE_LEGEND.map((item) => {
                  const count = growthSnapshot.counts[item.stage];
                  const active = count > 0;
                  return (
                    <span
                      key={item.stage}
                      data-testid={`growth_legend_${item.stage}`}
                      className={`inline-flex items-center gap-1.5 whitespace-nowrap ${
                        active ? 'text-[var(--kulv-text,#2A2E24)] font-medium' : 'opacity-55'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="inline-block w-2 h-2 rounded-full shrink-0"
                        style={{
                          backgroundColor: item.hasBloom ? item.petalColor : item.ringColor,
                          boxShadow: `0 0 0 1.5px ${item.ringColor}`
                        }}
                      />
                      <span>{language === 'en' ? item.labelEn : item.labelEt}</span>
                      <span className="font-mono tabular-nums text-[10px] opacity-80">{count}</span>
                    </span>
                  );
                })}
              </div>

              <span role="status" aria-live="polite" className="sr-only">
                {(() => {
                  const activeStep = GROWTH_PREVIEW_STEPS.find((s) => s.dayOffset === growthPreviewDays);
                  const stepLabel = activeStep
                    ? language === 'en'
                      ? activeStep.labelEn
                      : activeStep.labelEt
                    : `+${growthPreviewDays}d`;
                  const parts = GROWTH_STAGE_LEGEND
                    .filter((item) => growthSnapshot.counts[item.stage] > 0)
                    .map(
                      (item) =>
                        `${language === 'en' ? item.labelEn : item.labelEt}: ${growthSnapshot.counts[item.stage]}`
                    );
                  return parts.length > 0 ? `${stepLabel} — ${parts.join(', ')}` : '';
                })()}
              </span>
            </div>
          )}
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
                className="px-3 min-h-[44px] rounded-md border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] font-semibold cursor-pointer"
              >
                {language === 'en' ? 'Stay in Free Mode' : 'Jää vabapaigutusse'}
              </button>
              <button
                type="button"
                data-testid="confirm_grid_switch_btn"
                onClick={handleConfirmGridSwitch}
                className="px-3 min-h-[44px] rounded-md border-none bg-[var(--kulv-danger-text,#8C1D18)] text-[var(--kulv-button-text,#FFFFFF)] font-semibold cursor-pointer"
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
                {language === 'en' ? 'Companion Planting Harmony Breakdown' : 'Seltsilistaimede koosmõju'} (
                {bedHarmony.harmonyPercentage}%)
              </span>
              <button
                type="button"
                aria-label={language === 'en' ? 'Close harmony breakdown' : 'Sulge koosmõju vaade'}
                onClick={() => setShowHarmonyDrawer(false)}
                className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-lg flex items-center justify-center border-none bg-transparent cursor-pointer text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              >
                <X size={15} aria-hidden="true" />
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
                      {c.plantA} + {c.plantB}:
                    </strong>{' '}
                    {c.message}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Workspace Tool Sub-Tab Strip: visible when View Options is open, or in Growing / Geometry workspace */}
        <div
          role="tablist"
          aria-label={language === 'en' ? 'Bed Designer tools' : 'Peenra kujundaja tööriistad'}
          onKeyDown={handleToolTabKeyDown}
          className={`${
            showViewOptions || designerMode === 'growing' || activeTab === 'geometry' ? 'flex' : 'hidden'
          } items-center gap-1.5 flex-wrap pt-2 border-t border-[var(--kulv-border,#C9BFA9)]/60`}
        >
          {tabs.map((tab) => {
            const selected = designerMode !== 'construction' && activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                tabIndex={selected || (designerMode === 'construction' && tab.id === 'layout') ? 0 : -1}
                data-testid={`bed_designer_tab_${tab.id}`}
                onClick={() => handleSelectToolTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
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

        {/* Calm 1-Line Orientation Strip for Active Mode / Tool */}
        <div
          data-testid="bed_designer_step_helper"
          className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] pt-1 border-t border-[var(--kulv-border,#C9BFA9)]/45 leading-snug"
        >
          {designerMode === 'construction'
            ? language === 'en'
              ? 'Adjust bed height, soil layers, and season-extension profile.'
              : 'Kohanda peenra kõrgust, mullakihte ja kattevalikuid.'
            : activeTab === 'geometry'
              ? language === 'en'
                ? 'Choose a bed shape, set dimensions, or mark inner walkways.'
                : 'Vali peenra kuju, määra mõõdud või märgi sisemised käigurajad.'
              : activeTab === 'arrange'
                ? language === 'en'
                  ? 'Pick a companion mix, compare the Before/After preview, then apply in one tap.'
                  : 'Vali sobiv kooslus, võrdle eelvaadet ja rakenda ühe klõpsuga.'
                : activeTab === 'agronomy'
                  ? language === 'en'
                    ? 'Review companion pairs, crop rotation alerts, and next succession ideas.'
                    : 'Vaata seltsilistaimede sobivust, külvikorra hoiatusi ja järelkülvi ideid.'
                  : activeTab === 'harvest'
                    ? language === 'en'
                      ? 'Log harvested yields from this bed and track seasonal totals.'
                      : 'Märgi siit peenrast korjatud saak ja jälgi hooaja koguseid.'
                    : language === 'en'
                      ? '1. Pick a plant below · 2. Tap an open soil slot · 3. Tap a planted slot to care or harvest.'
                      : '1. Vali alt taim · 2. Puuduta vaba mullapesa · 3. Istutatud pesa avab kastmise ja saagi.'}
        </div>
      </div>

      {/* Expandable Companion Plants Quick-View Panel */}
      {showCompanionQuickView && designerMode !== 'construction' && activeTab !== 'geometry' && (
        <BedCompanionQuickView
          id="bed-companion-quickview"
          language={language}
          bedHarmony={bedHarmony}
          plantedCount={visiblePlantings.length}
          focusPlant={quickViewFocusPlant}
          focusIsInspected={Boolean(inspectedFocusPlant)}
          focusCompanions={quickViewFocusCompanions}
          bedPlantIds={bedPlantIds}
          showCompanionLinks={showCompanionLinks}
          onToggleCompanionLinks={() => {
            setShowCompanionLinks((prev) => !prev);
            setHoveredGridEdge(null);
          }}
          onSelectCompanionPlant={(plant) => {
            handleSelectDockPlant(plant);
            setDesignerMode('layout');
            setActiveTab('layout');
          }}
          onOpenFullAgronomy={() => {
            setShowCompanionQuickView(false);
            setDesignerMode('growing');
            setActiveTab('agronomy');
          }}
          onClose={() => setShowCompanionQuickView(false)}
        />
      )}

      {/* MODE 2: CONSTRUCTION MODE (2.5D Isometric + Layered Cross-Section + Specialized Profiles) */}
      {designerMode === 'construction' && (
        <BedConstructionPanel
          bed={bed}
          allBeds={beds}
          language={language}
          onUpdateBed={(patch) => updateBedConfig(bed.id, patch)}
        />
      )}

      {/* MODE 1B: SHAPE & GEOMETRY EDITOR */}
      {designerMode === 'layout' && activeTab === 'geometry' && (
        <BedGeometryEditorPanel
          bed={bed}
          language={language}
          onUpdateBed={(patch) => updateBedConfig(bed.id, patch)}
          onDuplicateBed={onDuplicateBed}
        />
      )}

      {/* MODE 3: STRUCTURE-AWARE GROWING INTELLIGENCE BANNER */}
      {designerMode === 'growing' && (bedInsights.thermalBoostC > 0 || bedInsights.perennialAgeYears !== undefined || resolvedSpec.growingMethod === 'hugelkultur') && (
        <div
          data-testid="growing_mode_structure_banner"
          className="rounded-xl border border-[var(--kulv-primary,#4F6B45)]/35 bg-[var(--kulv-surface,#FFFDF8)] px-3 py-2.5 flex items-center justify-between gap-2 flex-wrap text-xs"
        >
          <div className="flex items-center gap-2 text-[var(--kulv-text,#2A2E24)]">
            <Thermometer size={15} className="text-[var(--kulv-primary,#385A40)] shrink-0" aria-hidden="true" />
            <span>
              <strong>
                {language === 'en' ? 'Bed Microclimate & Profile:' : 'Peenra mikrokliima ja profiil:'}
              </strong>{' '}
              {bedInsights.thermalBoostC > 0 && `+${bedInsights.thermalBoostC} °C`}
              {bedInsights.seasonExtensionWeeks > 0 &&
                (language === 'en'
                  ? ` (+${bedInsights.seasonExtensionWeeks} wks)`
                  : ` (+${bedInsights.seasonExtensionWeeks} näd.)`)}
              {' · '}
              {language === 'en' ? bedInsights.drainageLabelEn : bedInsights.drainageLabelEt}
              {bedInsights.perennialAgeYears !== undefined &&
                (language === 'en'
                  ? ` · Perennial age ${bedInsights.perennialAgeYears} yrs`
                  : ` · Püsikute vanus ${bedInsights.perennialAgeYears} a`)}
            </span>
          </div>
        </div>
      )}

      {/* Seasonal Succession Wave Switcher (Visible in Planting Layout & Growing Modes) */}
      {designerMode !== 'construction' && activeTab !== 'geometry' && (
        <SeasonalWaveSwitcher
          bed={bed}
          activeWave={activeWave}
          onSelectWave={(wave) => {
            setActiveWave(wave);
            setInspectingCell(null);
            setInspectingFreeId(null);
          }}
          onClearWave={handleClearWave}
          canUndo={canUndoPlantings}
          onUndo={handleUndoPlantings}
          regionId={selectedRegion}
          language={language}
        />
      )}

      {/* Brief Inline Action Feedback Banner (Smart Row Fill / 3-Wave Preset / Clear) */}
      {waveActionNotice && (
        <div
          role="status"
          data-testid="wave_action_notice"
          className="rounded-xl border border-[var(--kulv-primary,#4F6B45)]/35 bg-[var(--kulv-surface,#FFFDF8)] px-3 py-2 flex items-center justify-between gap-2 text-xs text-[var(--kulv-primary-strong,#243D2B)]"
        >
          <span className="font-medium">{waveActionNotice}</span>
          <button
            type="button"
            aria-label={language === 'en' ? 'Dismiss notice' : 'Sulge teade'}
            onClick={() => setWaveActionNotice(null)}
            className="bg-transparent border-none text-[var(--kulv-text-muted,#5F675A)] cursor-pointer p-1"
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Main Bed Planting Canvas Area (Side-by-Side with Plant Picker in Planting Mode on Desktop) */}
      {designerMode !== 'construction' && activeTab !== 'geometry' && (
      <div
        data-testid={
          designerMode === 'layout' && activeTab === 'layout' ? 'bed_planting_split_layout' : undefined
        }
        className={
          designerMode === 'layout' && activeTab === 'layout'
            ? 'grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(340px,430px)] gap-2.5 items-start'
            : 'flex flex-col gap-2'
        }
      >
      <div
        className={`rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/70 p-2.5 flex flex-col items-center gap-2 ${
          designerMode === 'layout' && activeTab === 'layout' ? 'lg:sticky lg:top-0' : ''
        }`}
      >
        {activeMode === 'free' ? (
          <FreePlacementBedCanvas
            bed={bed}
            allPlants={allPlants}
            selectedPlant={selectedPlant}
            spacingAnalysis={spacingAnalysis}
            showSpacingRings={showSpacingRings}
            showStructureGuides={showStructureGuides}
            showGrowthStages={showGrowthStages}
            growthDayOffset={growthPreviewDays}
            heatmapActive={heatmapActive}
            showCompanionLinks={linksOverlayActive}
            northAngleDeg={yardPlan.northAngleDeg || 0}
            inspectingPlantingId={inspectingFreeId}
            language={language}
            isDarkMode={isDarkMode}
            onPlaceFree={(xCm, yCm) => {
              if (selectedPlant) {
                captureUndoSnapshot();
                plantFreeInBed(bed.id, selectedPlant, xCm, yCm, writeWave, activePlantingMeta);
              }
            }}
            onMovePlant={(plantingId, xCm, yCm) => movePlantInBed(bed.id, plantingId, xCm, yCm)}
            onSelectPlanting={(planting) => setInspectingFreeId(planting.id)}
            onRemovePlanting={(plantingId) => {
              captureUndoSnapshot();
              removePlantById(bed.id, plantingId);
              if (inspectingFreeId === plantingId) setInspectingFreeId(null);
            }}
          />
        ) : (
          <>
            <div className="flex items-center justify-between gap-2 min-h-[20px] w-full max-w-[480px] text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
              <span className="shrink-0 whitespace-nowrap">
                ↔ {language === 'en' ? 'Length' : 'Pikkus'}: {bed.length} m
              </span>
              {activeSynergy && activeSynergy.status !== 'neutral' && (
                <span
                  className={`inline-flex items-center gap-1 min-w-0 font-bold ${
                    activeSynergy.status === 'good'
                      ? 'text-[var(--kulv-primary,#4F6B45)]'
                      : 'text-[var(--kulv-accent-strong,#8F3E14)]'
                  }`}
                >
                  {activeSynergy.status === 'good' ? (
                    <CheckCircle size={13} className="shrink-0" aria-hidden="true" />
                  ) : (
                    <AlertTriangle size={13} className="shrink-0" aria-hidden="true" />
                  )}
                  <span className="truncate">{activeSynergy.reason}</span>
                </span>
              )}
            </div>

            <div className="flex items-center w-full max-w-[480px] gap-2">
              <div
                className="text-[11px] font-bold text-[var(--kulv-text-muted,#5F675A)]"
                style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
              >
                ↕ {formatLocaleNumber(bed.width, language)} m
              </div>

              <div className="relative flex-1 min-w-0 overflow-x-auto pb-1">
                <div
                  role="grid"
                  aria-label={language === 'en' ? `${bed.name} planting grid` : `${bed.name} istutusruudustik`}
                  style={{
                    width: '100%',
                    minWidth: 'fit-content',
                    backgroundColor: isDarkMode ? '#2B211A' : '#5A4638',
                    border: '4px solid #79634F',
                    boxShadow: 'inset 0 0 0 2px #433226, inset 0 2px 8px rgba(0,0,0,0.25)',
                    borderRadius: '12px',
                    padding: '8px',
                    display: 'grid',
                    gridTemplateColumns: `repeat(${cols}, minmax(44px, 1fr))`,
                    gap: '6px',
                    minHeight: '132px'
                  }}
                >
                {Array.from({ length: rows }).map((_, r) => (
                  <div key={`row_${r}`} role="row" style={{ display: 'contents' }}>
                    {Array.from({ length: cols }).map((_, c) => {
                      const cellEval = evaluateGridCell(c, r);
                      const isUsableCell = cellEval.inside;
                      const planted = isUsableCell
                        ? visiblePlantings.find((p) => p.gridX === c && p.gridY === r)
                        : undefined;
                      const isHovered = isUsableCell && hoveredCell?.x === c && hoveredCell?.y === r;
                      const isInspected = isUsableCell && inspectingCell?.x === c && inspectingCell?.y === r;
                      const nodeSpacing = planted ? spacingByPlantingId.get(planted.id) : undefined;
                      const plantedSpec = planted ? allPlants.find((p) => p.id === planted.plantId) : undefined;
                      const perCellCount = plantedSpec ? calculateBedCapacity(bed, plantedSpec).gridBlock.plantsPerCell : 1;

                      const cellSynergy = planted
                        ? CompanionEngine.getPlantedCellSynergy(planted, visiblePlantings, allPlants)
                        : null;

                      if (!isUsableCell) {
                        const isHole = cellEval.reason === 'hole';
                        const voidLabel = isHole
                          ? plantingGuides.isKeyholeLike
                            ? language === 'en'
                              ? 'Compost'
                              : 'Kompost'
                            : language === 'en'
                              ? 'Cutout'
                              : 'Ava'
                          : '×';
                        return (
                          <div
                            key={`cell_${c}_${r}`}
                            role="gridcell"
                            style={{ aspectRatio: '1', position: 'relative' }}
                          >
                            <button
                              type="button"
                              disabled
                              aria-disabled="true"
                              data-cell-coord={`${c}-${r}`}
                              data-cell-usable="false"
                              data-cell-void-reason={cellEval.reason}
                              data-testid={`canvas_cell_${c}_${r}`}
                              aria-label={
                                isHole
                                  ? language === 'en'
                                    ? `Row ${r + 1}, col ${c + 1}: Inner cutout zone (not plantable)`
                                    : `Rida ${r + 1}, veerg ${c + 1}: Sisemine ava (ei istutata)`
                                  : language === 'en'
                                    ? `Row ${r + 1}, col ${c + 1}: Outside bed shape`
                                    : `Rida ${r + 1}, veerg ${c + 1}: Väljaspool peenra kuju`
                              }
                              style={{
                                width: '100%',
                                height: '100%',
                                borderRadius: '8px',
                                backgroundImage: isHole
                                  ? 'repeating-linear-gradient(-45deg, rgba(212,163,115,0.22), rgba(212,163,115,0.22) 5px, rgba(42,35,27,0.28) 5px, rgba(42,35,27,0.28) 10px)'
                                  : 'repeating-linear-gradient(45deg, rgba(255,253,248,0.06), rgba(255,253,248,0.06) 5px, transparent 5px, transparent 10px)',
                                backgroundColor: isHole
                                  ? isDarkMode
                                    ? '#2E251C'
                                    : '#433528'
                                  : isDarkMode
                                    ? '#181410'
                                    : '#3A2E25',
                                borderWidth: '1px',
                                borderStyle: 'dashed',
                                borderColor: isHole ? '#C89B6E' : 'rgba(255,253,248,0.16)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: 'not-allowed',
                                opacity: isHole ? 0.92 : 0.45,
                                padding: 0
                              }}
                            >
                              <span
                                style={{
                                  fontSize: isHole ? '9.5px' : '11px',
                                  fontWeight: 700,
                                  color: isHole ? '#F3DEC0' : 'rgba(255,253,248,0.45)'
                                }}
                              >
                                {voidLabel}
                              </span>
                            </button>
                          </div>
                        );
                      }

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

                      if (
                        showStructureGuides &&
                        resolvedSpec.structure === 'ground' &&
                        !isInspected &&
                        !isHovered &&
                        !heatmapActive
                      ) {
                        const furrowRowHighlight =
                          resolvedSpec.features.ground?.furrowOrientation === 'crosswise'
                            ? c % 2 === 1
                            : r % 2 === 1;
                        if (furrowRowHighlight && !planted) {
                          cellBg = isDarkMode ? '#241C16' : '#564336';
                        }
                      }

                      if (!planted && isHovered && selectedPlant) {
                        const syn = CompanionEngine.getCellSynergy(c, r, selectedPlant, visiblePlantings, allPlants);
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

                      const plantedDisplayName = planted
                        ? resolvePlantDisplayName(planted.plantId, planted.plantName, allPlants, language)
                        : '';
                      const plantedGrowth = planted ? growthSnapshot.infoById.get(planted.id) : undefined;
                      const plantedTransition = planted
                        ? activeGrowthTransitions.get(planted.id)
                        : undefined;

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
                            data-cell-usable="true"
                            data-testid={`canvas_cell_${c}_${r}`}
                            title={
                              planted
                                ? `${plantedDisplayName}${planted.varietyName ? ` · ${planted.varietyName}` : ''}${nodeSpacing?.spacingCm ? ` · ${nodeSpacing.spacingCm} cm` : ''}`
                                : selectedPlant
                                  ? language === 'en'
                                    ? `Plant ${getLocalizedPlantName(selectedPlant, language)}${selectedVarietyName ? ` (${selectedVarietyName})` : ''} here`
                                    : `Istuta siia: ${getLocalizedPlantName(selectedPlant, language)}${selectedVarietyName ? ` (${selectedVarietyName})` : ''}`
                                  : language === 'en'
                                    ? 'Empty soil slot'
                                    : 'Tühi mullapesa'
                            }
                            aria-label={
                              language === 'en'
                                ? `Row ${r + 1}, column ${c + 1}: ${planted ? `${plantedDisplayName}${planted.varietyName ? ` (${planted.varietyName})` : ''}${plantedGrowth ? `, ${plantedGrowth.badgeLabel}` : ''}` : 'Empty soil, ready for planting'}`
                                : `Rida ${r + 1}, veerg ${c + 1}: ${planted ? `${plantedDisplayName}${planted.varietyName ? ` (${planted.varietyName})` : ''}${plantedGrowth ? `, ${plantedGrowth.badgeLabel}` : ''}` : 'Tühi muld, valmis istutamiseks'}`
                            }
                            onClick={() => handleCellClick(c, r)}
                            onKeyDown={(e) => handleKeyDown(e, c, r)}
                            className="kulv-soil-cell"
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

                                {/* Subtle radial growth progress ring & blossom corner */}
                                {showGrowthStages && plantedGrowth && (
                                  <>
                                    <span
                                      aria-hidden="true"
                                      data-testid={`canvas_growth_arc_${c}_${r}`}
                                      data-growth-stage={plantedGrowth.stage}
                                      className="pointer-events-none absolute inset-0 flex items-center justify-center z-0"
                                      style={{ transform: 'translateY(-6px)' }}
                                    >
                                      <PlantGrowthProgressArc
                                        pct={plantedGrowth.pct}
                                        color={plantedGrowth.ringColor}
                                        trackColor={plantedGrowth.ringTrackColor}
                                        size={38}
                                        strokeWidth={2}
                                      />
                                    </span>
                                    <PlantBlossomCorner
                                      stage={plantedGrowth.stage}
                                      petalColor={plantedGrowth.petalColor}
                                      accentColor={plantedGrowth.ringColor}
                                    />
                                  </>
                                )}

                                {/* Single-shot botanical bloom burst on plant / stage advance */}
                                {showGrowthStages && plantedGrowth && plantedTransition && (
                                  <PlantGrowthBloomBurst
                                    key={`${planted.id}-${plantedTransition.seq}`}
                                    variant={plantedTransition.kind}
                                    ringColor={plantedGrowth.ringColor}
                                    petalColor={plantedGrowth.petalColor}
                                    size={44}
                                  />
                                )}

                                <span
                                  key={`${planted.id}-${planted.plantId}`}
                                  data-growth-stage={showGrowthStages && plantedGrowth ? plantedGrowth.stage : undefined}
                                  className={`inline-flex items-center justify-center relative z-[1] ${
                                    showGrowthStages && plantedGrowth
                                      ? `kulv-plant-stage-icon ${
                                          plantedTransition?.kind === 'sprout'
                                            ? 'kulv-spring-sprout'
                                            : plantedTransition
                                              ? 'kulv-stage-bloom-unfold'
                                              : ''
                                        }`
                                      : 'kulv-check-bloom'
                                  }`}
                                  style={
                                    showGrowthStages && plantedGrowth
                                      ? ({ '--kulv-growth-scale': String(plantedGrowth.scale) } as React.CSSProperties)
                                      : undefined
                                  }
                                >
                                  <BotanicalPlantIcon
                                    plantId={planted.plantId}
                                    plantName={plantedDisplayName}
                                    size={26}
                                    ariaHidden
                                  />
                                </span>
                                <span
                                  style={{
                                    fontSize: '11px',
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
                                  {plantedDisplayName}
                                </span>

                                {planted.varietyName ? (
                                  <span
                                    data-testid={`canvas_cell_variety_${c}_${r}`}
                                    style={{
                                      fontSize: '10px',
                                      fontWeight: 600,
                                      color: '#F5EFE6',
                                      maxWidth: '92%',
                                      overflow: 'hidden',
                                      textOverflow: 'ellipsis',
                                      whiteSpace: 'nowrap',
                                      position: 'relative',
                                      zIndex: 1
                                    }}
                                  >
                                    {planted.varietyName}
                                  </span>
                                ) : (
                                  showSpacingRings && (
                                    <span
                                      className="kulv-tabular"
                                      style={{
                                        fontSize: '10px',
                                        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                                        fontWeight: 600,
                                        color: '#F5EFE6',
                                        position: 'relative',
                                        zIndex: 1
                                      }}
                                    >
                                      {perCellCount > 1 ? `×${perCellCount}` : `${nodeSpacing?.spacingCm || 30}cm`}
                                    </span>
                                  )
                                )}

                                {heatmapActive && cellSynergy && cellSynergy.status !== 'neutral' && (
                                  <span
                                    style={{
                                      position: 'absolute',
                                      top: '2px',
                                      left: '2px',
                                      fontSize: '10px',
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
                              <span
                                style={{
                                  color: '#F5EFE6',
                                  fontSize: isHovered ? '11px' : '15px',
                                  fontWeight: 700,
                                  lineHeight: 1.1,
                                  opacity: isHovered ? 1 : 0.72
                                }}
                              >
                                {isHovered ? (language === 'en' ? 'Plant' : 'Istuta') : '+'}
                              </span>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ))}
                </div>

                {/* Curved Companion Species Connection Overlay (Grid 50 cm Mode) */}
                {linksOverlayActive && gridCompanionEdges.length > 0 && (
                  <CompanionConnectionOverlay
                    edges={gridCompanionEdges}
                    viewBoxWidth={cols * 100}
                    viewBoxHeight={rows * 100}
                    strokeUnit={3.4}
                    surface="soil"
                    isDarkMode={isDarkMode}
                    language={language}
                    spotlightNodeIds={gridSpotlightNodeIds}
                    hoveredEdge={activeHoveredGridEdge}
                    onHoverEdge={setHoveredGridEdge}
                    insetPx={14}
                    testId="grid_companion_connection_overlay"
                  />
                )}
              </div>
            </div>

            {/* Quiet unboxed legend bar when curved companion links are active */}
            {linksOverlayActive && (
              <div
                data-testid="grid_companion_links_legend"
                className="flex items-center justify-between gap-3 flex-wrap w-full max-w-[480px] text-[11px] text-[var(--kulv-text-muted,#5F675A)]"
              >
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <span
                      aria-hidden="true"
                      className="inline-block w-4 h-0.5 rounded-full bg-emerald-600 dark:bg-emerald-400"
                    />
                    <span className="font-mono tabular-nums text-[var(--kulv-text,#2A2E24)]">
                      {gridBeneficialLinkCount}
                    </span>{' '}
                    {language === 'en' ? 'beneficial' : 'soodne'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <span
                      aria-hidden="true"
                      className="inline-block w-4 border-t-2 border-dashed border-red-600 dark:border-red-400"
                    />
                    <span className="font-mono tabular-nums text-[var(--kulv-text,#2A2E24)]">
                      {gridConflictLinkCount}
                    </span>{' '}
                    {language === 'en' ? 'conflict' : 'konflikt'}
                  </span>
                </div>
                <span className="text-[11px]">
                  {language === 'en'
                    ? 'Tap or hover curve or plant to inspect'
                    : 'Puuduta või osuta joonele või taimele'}
                </span>
              </div>
            )}

            {/* Touch-Safe Occupied Grid Cell Action Bar */}
            {inspectingCell && (
              <div
                data-testid="occupied_cell_action_bar"
                className="w-full max-w-[480px] rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-3 flex flex-col gap-2.5"
              >
                {(() => {
                  const plantInfo = allPlants.find((p) => p.id === inspectingCell.planting.plantId);
                  const inspectedPlantLabel = resolvePlantDisplayName(
                    inspectingCell.planting.plantId,
                    inspectingCell.planting.plantName,
                    allPlants,
                    language
                  );
                  const familyName = plantInfo?.family || 'Taim';
                  const canonicalFam = CropRotationEngine.normalizeFamily(familyName);
                  const canSwapWithSelected =
                    Boolean(selectedPlant) &&
                    (selectedPlant!.id !== inspectingCell.planting.plantId ||
                      (selectedVarietyName || '') !== (inspectingCell.planting.varietyName || ''));
                  return (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <BotanicalPlantIcon
                            plantId={inspectingCell.planting.plantId}
                            plantName={inspectedPlantLabel}
                            size={28}
                            ariaHidden
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-[var(--kulv-text,#2A2E24)] truncate">
                              {inspectedPlantLabel}
                              {inspectingCell.planting.varietyName
                                ? ` · ${inspectingCell.planting.varietyName}`
                                : ''}
                            </div>
                            <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] truncate">
                              {canonicalFam} · ({inspectingCell.x + 1}, {inspectingCell.y + 1})
                              {plantInfo ? ` · ${plantInfo.spacingCm} cm` : ''}
                              {inspectingCell.planting.seedPacketId
                                ? ` · ${language === 'en' ? 'Seed Vault' : 'Seemnevarust'}`
                                : ''}
                            </div>
                            {(() => {
                              const inspectedGrowth = growthSnapshot.infoById.get(inspectingCell.planting.id);
                              if (!inspectedGrowth) return null;
                              return (
                                <div
                                  data-testid="inspected_cell_growth_status"
                                  className="mt-1 flex items-center gap-2 text-[11px] text-[var(--kulv-text-muted,#5F675A)]"
                                >
                                  <span className="font-semibold text-[var(--kulv-text,#2A2E24)]">
                                    {inspectedGrowth.stageName}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono tabular-nums">{inspectedGrowth.pct}%</span>
                                  <span
                                    aria-hidden="true"
                                    className="inline-block w-14 h-1 rounded-full bg-[var(--kulv-border,#C9BFA9)]/55 overflow-hidden"
                                  >
                                    <span
                                      className="block w-full h-full rounded-full origin-left transition-transform duration-300 motion-reduce:transition-none"
                                      style={{
                                        transform: `scaleX(${Math.max(0, Math.min(1, inspectedGrowth.pct / 100))})`,
                                        backgroundColor: inspectedGrowth.ringColor
                                      }}
                                    />
                                  </span>
                                </div>
                              );
                            })()}
                          </div>
                        </div>

                        <button
                          type="button"
                          aria-label={language === 'en' ? 'Close cell inspector' : 'Sulge lahtri vaade'}
                          onClick={() => setInspectingCell(null)}
                          className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-lg bg-transparent border-none text-[var(--kulv-text-muted,#5F675A)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] flex items-center justify-center cursor-pointer shrink-0"
                        >
                          <X size={16} aria-hidden="true" />
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        {canSwapWithSelected && selectedPlant && (
                          <button
                            type="button"
                            data-testid="inspected_cell_swap_btn"
                            onClick={() => {
                              captureUndoSnapshot();
                              onPlantInCell(
                                bed.id,
                                selectedPlant,
                                inspectingCell.x,
                                inspectingCell.y,
                                writeWave,
                                activePlantingMeta
                              );
                              setInspectingCell(null);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 min-h-[44px] rounded-lg border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] text-xs font-bold cursor-pointer whitespace-nowrap"
                          >
                            <ArrowLeftRight size={13} aria-hidden="true" />
                            <span>
                              {language === 'en'
                                ? `Replace with ${getLocalizedPlantName(selectedPlant, language)}${selectedVarietyName ? ` (${selectedVarietyName})` : ''}`
                                : `Asenda: ${getLocalizedPlantName(selectedPlant, language)}${selectedVarietyName ? ` (${selectedVarietyName})` : ''}`}
                            </span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            setDesignerMode('growing');
                            setActiveTab('harvest');
                          }}
                          className="inline-flex items-center gap-1.5 px-3 min-h-[44px] rounded-lg border border-[var(--kulv-primary,#4F6B45)]/60 bg-[var(--kulv-surface-muted,#EFE6D4)]/60 text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] text-xs font-bold cursor-pointer whitespace-nowrap"
                        >
                          <Scale size={13} aria-hidden="true" />
                          <span>{language === 'en' ? 'Log harvest' : 'Logi saak'}</span>
                        </button>

                        <button
                          type="button"
                          aria-pressed={showDesktopGrowthChart}
                          onClick={() => setShowDesktopGrowthChart((prev) => !prev)}
                          className="inline-flex items-center gap-1.5 px-3 min-h-[44px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] text-xs font-bold cursor-pointer whitespace-nowrap"
                        >
                          <LineChart size={13} aria-hidden="true" />
                          <span>{language === 'en' ? 'Growth' : 'Kasv'}</span>
                        </button>

                        <button
                          type="button"
                          data-testid="inspected_cell_remove_btn"
                          onClick={() => {
                            captureUndoSnapshot();
                            onRemoveFromCell(bed.id, inspectingCell.x, inspectingCell.y, writeWave);
                            setInspectingCell(null);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 min-h-[44px] rounded-lg border border-[var(--kulv-danger,#B85C33)]/50 bg-[var(--kulv-accent-soft,#F3D8C2)]/70 text-[var(--kulv-danger-text,#8C1D18)] text-xs font-bold cursor-pointer whitespace-nowrap"
                        >
                          <Trash2 size={13} aria-hidden="true" />
                          <span>{language === 'en' ? 'Remove' : 'Eemalda'}</span>
                        </button>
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

      {/* Right Column in Planting Mode: Companion-Smart Plant Picker right next to the Soil Canvas */}
      {designerMode === 'layout' && activeTab === 'layout' && (
        <BedPlantPickerDock
          allPlants={allPlants}
          selectedPlant={selectedPlant}
          onSelectPlant={handleSelectDockPlant}
          onDragStartPlant={handleDragStart}
          bedPlantings={visiblePlantings}
          suggestedCompanions={suggestedCompanions}
          language={language}
          seedPackets={seedPackets}
          referenceYear={selectedYear}
          selectedVarietyName={selectedVarietyName}
          selectedSeedPacketId={selectedSeedPacketId}
          onSelectVariety={(varietyName, seedPacketId) => {
            setSelectedVarietyName(varietyName);
            setSelectedSeedPacketId(seedPacketId || null);
          }}
          autoCollapseTrigger={activeInspectionKey}
        />
      )}
      </div>
      )}

      {/* Active Workspace Tab Content: Full-Width Capacity & Smart Row Fill below the Split */}
      {designerMode === 'layout' && activeTab === 'layout' && (
        <BedCapacitySpacingPanel
          bed={bed}
          allPlants={allPlants}
          selectedPlant={selectedPlant}
          spacingAnalysis={spacingAnalysis}
          activeWave={activeWave}
          canUndo={canUndoPlantings}
          onUndo={handleUndoPlantings}
          onApplySmartRowFill={(nextPlantings, summaryText, targetWave) => {
            captureUndoSnapshot();
            replaceBedPlantings(bed.id, nextPlantings, 'free');
            setActiveWave(targetWave);
            setWaveActionNotice(summaryText);
            setInspectingCell(null);
            setInspectingFreeId(null);
          }}
          language={language}
        />
      )}

      {designerMode === 'growing' && activeTab === 'arrange' && (
        <BedAutoArrangePanel
          bed={bed}
          allPlants={allPlants}
          mode={activeMode}
          northAngleDeg={yardPlan.northAngleDeg || 0}
          language={language}
          activeWave={activeWave}
          onApplyArrangement={(nextPlantings, nextMode) => {
            captureUndoSnapshot();
            replaceBedPlantings(bed.id, nextPlantings, nextMode);
            setInspectingCell(null);
            setInspectingFreeId(null);
          }}
        />
      )}

      {designerMode === 'growing' && activeTab === 'agronomy' && (
        <BedAgronomyAdvisorPanel
          bed={bed}
          allBeds={beds}
          allPlants={allPlants}
          selectedPlant={selectedPlant}
          bedHarmony={bedHarmony}
          language={language}
          canUndo={canUndoPlantings}
          onUndo={handleUndoPlantings}
          onOpenOptimizer={() => {
            setDesignerMode('growing');
            setActiveTab('arrange');
          }}
          onJumpToWave={(wave) => {
            setActiveWave(wave);
            setDesignerMode('layout');
            setActiveTab('layout');
          }}
          onApplyThreeWavePlan={(nextPlantings, _slots, presetTitle) => {
            captureUndoSnapshot();
            replaceBedPlantings(bed.id, nextPlantings, 'free');
            setWaveActionNotice(
              language === 'en'
                ? `Applied 3-wave plan "${presetTitle}" (${nextPlantings.length} ${nextPlantings.length === 1 ? 'plant' : 'plants'} across Spring, Summer & Autumn).`
                : `Rakendati 3-laineline kava „${presetTitle}“ (${nextPlantings.length} ${nextPlantings.length === 1 ? 'taim' : 'taime'} kevadel, suvel ja sügisel).`
            );
            setInspectingCell(null);
            setInspectingFreeId(null);
          }}
        />
      )}

      {designerMode === 'growing' && activeTab === 'harvest' && (
        <BedHarvestPanel
          bed={bed}
          allPlants={allPlants}
          journal={journal}
          defaultPlantId={inspectingCell?.planting.plantId || selectedPlant?.id || null}
          defaultVarietyName={inspectingCell?.planting.varietyName || selectedVarietyName || null}
          defaultSeedPacketId={inspectingCell?.planting.seedPacketId || selectedSeedPacketId || null}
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
          captureUndoSnapshot();
          onRemoveFromCell(bed.id, cellToRemove.gridX, cellToRemove.gridY, writeWave);
          setInspectingCell(null);
        }}
        onPlantCandidate={(plant, x, y) => {
          captureUndoSnapshot();
          const meta = selectedPlant?.id === plant.id ? activePlantingMeta : undefined;
          onPlantInCell(bed.id, plant, x, y, writeWave, meta);
        }}
      />
    </div>
  );
};
