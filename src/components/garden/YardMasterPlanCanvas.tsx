import React, { useState, useRef, useMemo, useCallback, useEffect } from 'react';
import {
  Sprout,
  RotateCw,
  Copy,
  Trash2,
  Compass,
  Pentagon,
  Pencil,
  Move,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight
} from 'lucide-react';
import { YardPlan, GardenEntity, Point2D } from '../../types';
import { SolarEngine } from '../../logic/solarEngine';
import { useGarden } from '../../context/GardenContext';
import { EntityPreset, YardPlanPreset } from '../../data/gardenEntityPresets';
import { useYardStore, useYardTemporal } from '../../stores/yardStore';
import { CanvasMinimap } from './CanvasMinimap';
import { CompanionConnectionEdge } from '../../logic/companionConnectionEngine';
import { SunHeatmapOverlayLayer, SunHeatmapLegend } from './SunHeatmapOverlayLayer';
import { lazyWithRetry } from '../../lib/lazyWithRetry';

const SoilRecipesDialog = lazyWithRetry(() =>
  import('../dialogs/SoilRecipesDialog').then((m) => ({ default: m.SoilRecipesDialog }))
);
const CadastralPlotSearchDialog = lazyWithRetry(() =>
  import('../dialogs/CadastralPlotSearchDialog').then((m) => ({
    default: m.CadastralPlotSearchDialog
  }))
);
const GardenBinderPrintDialog = lazyWithRetry(() =>
  import('../dialogs/GardenBinderPrintDialog').then((m) => ({
    default: m.GardenBinderPrintDialog
  }))
);

const CompanionOverlayLayer = lazyWithRetry(() =>
  import('./CompanionOverlayLayer').then((m) => ({ default: m.CompanionOverlayLayer }))
);
const CompanionConnectionTooltip = lazyWithRetry(() =>
  import('./CompanionConnectionOverlay').then((m) => ({ default: m.CompanionConnectionTooltip }))
);
const CompanionInspectorPanel = lazyWithRetry(() =>
  import('./CompanionInspectorPanel').then((m) => ({ default: m.CompanionInspectorPanel }))
);
const CompanionLegend = lazyWithRetry(() =>
  import('./CompanionLegend').then((m) => ({ default: m.CompanionLegend }))
);
import { YardPlanToolbar } from './YardPlanToolbar';
import { BedInspector } from './BedInspector';
import { YardShortcutsModal, YardPresetsModal, YardPresetToast } from './YardPlanModals';
import { YardDrawingStatusBanners, YardCanvasOverlayChrome } from './YardCanvasHud';
import { YardSidebarInspector } from './YardSidebarInspector';
import {
  YardSvgDefs,
  YardGridSurfaceLayer,
  YardBoundaryAndChromeLayer
} from './layers/YardGridAndBoundaryLayer';
import { YardShadowsLayer, RenderedShadowItem } from './layers/YardShadowsLayer';
import { YardEntitiesLayer } from './layers/YardEntitiesLayer';
import { YardInteractionOverlayLayer } from './layers/YardInteractionOverlayLayer';
import { useYardCamera } from '../../hooks/garden/useYardCamera';
import { useYardSelection } from '../../hooks/garden/useYardSelection';
import { useYardCanvasDrag } from '../../hooks/garden/useYardCanvasDrag';
import { useYardViewportGestures } from '../../hooks/garden/useYardViewportGestures';
import { useYardKeyboardShortcuts } from '../../hooks/garden/useYardKeyboardShortcuts';
import {
  detectEntityOverlaps,
  validateAndBuildPolygonEntity,
  validateAndBuildPolylineEntity
} from '../../logic/planner/geometryValidation';
import {
  insertPolygonVertexAtEdge,
  movePolygonVertex,
  removePolygonVertex,
  resolveBedGeometry
} from '../../logic/bedGeometryEngine';

interface YardMasterPlanCanvasProps {
  onSelectBedDetail?: (bedId: string) => void;
  onOptimizeBedDetail?: (bedId: string) => void;
  onDropPreset?: (preset: EntityPreset, x: number, y: number) => void;
  onAskAdvisor?: (opts: { initialPrompt: string; focusBedId?: string }) => void;
}

export const YardMasterPlanCanvas: React.FC<YardMasterPlanCanvasProps> = ({
  onSelectBedDetail,
  onOptimizeBedDetail,
  onDropPreset,
  onAskAdvisor
}) => {
  const { settings, weather, language, t, beds, plants } = useGarden();

  // Dialog & drawer visibility state
  const [showSoilDialog, setShowSoilDialog] = useState<boolean>(false);
  const [soilDialogDims, setSoilDialogDims] = useState<
    { widthM: number; lengthM: number; heightM: number; label?: string } | undefined
  >(undefined);
  const [presetToConfirm, setPresetToConfirm] = useState<YardPlanPreset | null>(null);
  const [showCadastralDialog, setShowCadastralDialog] = useState<boolean>(false);
  const [showBinderDialog, setShowBinderDialog] = useState<boolean>(false);
  const [showTrashDrawer, setShowTrashDrawer] = useState<boolean>(false);
  const [showShortcutsModal, setShowShortcutsModal] = useState<boolean>(false);
  const [showPresetsModal, setShowPresetsModal] = useState<boolean>(false);
  const [presetToast, setPresetToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showActionToast = useCallback((message: string, durationMs = 2400) => {
    setPresetToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setPresetToast(null);
      toastTimerRef.current = null;
    }, durationMs);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Zustand yard store & temporal undo/redo
  const plan = useYardStore((state) => state.plan);
  const setPlan = useYardStore((state) => state.setPlan);
  const addEntity = useYardStore((state) => state.addEntity);
  const updateEntity = useYardStore((state) => state.updateEntity);
  const moveEntity = useYardStore((state) => state.moveEntity);
  const rotateEntity = useYardStore((state) => state.rotateEntity);
  const deleteEntity = useYardStore((state) => state.deleteEntity);
  const restoreEntity = useYardStore((state) => state.restoreEntity);
  const permanentlyDeleteEntity = useYardStore((state) => state.permanentlyDeleteEntity);
  const emptyTrash = useYardStore((state) => state.emptyTrash);
  const toggleLayerVisibility = useYardStore((state) => state.toggleLayerVisibility);
  const toggleLayerLock = useYardStore((state) => state.toggleLayerLock);
  const setStoreSelectedEntityId = useYardStore((state) => state.setSelectedEntityId);
  const spatialIndex = useYardStore((state) => state.spatialIndex);
  const solarSeasonId = useYardStore((state) => state.solarSeasonId);
  const setSolarSeasonId = useYardStore((state) => state.setSolarSeasonId);
  const { undo, redo, canUndo, canRedo } = useYardTemporal();

  // Tool, snapping & overlay controls
  const [snapToGrid, setSnapToGrid] = useState<boolean>(true);
  const [toolMode, setToolMode] = useState<'select' | 'polygon' | 'polyline'>('select');
  const [drawPoints, setDrawPoints] = useState<Point2D[]>([]);
  const [drawError, setDrawError] = useState<string | null>(null);
  const [isEditingShape, setIsEditingShape] = useState<boolean>(false);
  const [draggingVertexIdx, setDraggingVertexIdx] = useState<number | null>(null);
  const [vertexDragPreview, setVertexDragPreview] = useState<{
    id: string;
    x: number;
    y: number;
    width: number;
    length: number;
    customPolygon: Point2D[];
    geometry: NonNullable<GardenEntity['bedData']>['geometry'];
  } | null>(null);
  const vertexDragPreviewRef = useRef(vertexDragPreview);
  vertexDragPreviewRef.current = vertexDragPreview;
  const [solarHour, setSolarHour] = useState<number>(14.0);
  const [isSimulatingSun] = useState<boolean>(true);
  const [showSunHeatmap, setShowSunHeatmap] = useState<boolean>(false);
  const [showCompanionOverlay, setShowCompanionOverlay] = useState<boolean>(false);
  const [companionFilter, setCompanionFilter] = useState<'all' | 'beneficial' | 'incompatible' | 'uncertain'>('all');
  const [hoveredSpeciesEdge, setHoveredSpeciesEdge] = useState<CompanionConnectionEdge | null>(null);
  const [selectedSpeciesEdge, setSelectedSpeciesEdge] = useState<CompanionConnectionEdge | null>(null);

  useEffect(() => {
    if (!showCompanionOverlay) {
      setHoveredSpeciesEdge(null);
      setSelectedSpeciesEdge(null);
    }
  }, [showCompanionOverlay]);

  const isAdvancedMode = Boolean(settings?.advancedMode);

  // Reset polyline & trash pro modes whenever Simple mode is active (polygon bed drawing stays available)
  useEffect(() => {
    if (!isAdvancedMode) {
      setToolMode((prev) => (prev === 'polyline' ? 'select' : prev));
      setShowTrashDrawer(false);
    }
  }, [isAdvancedMode]);

  const svgRef = useRef<SVGSVGElement>(null);

  const activeEntities = useMemo(() => plan.entities.filter((e) => !e.deletedAt), [plan.entities]);
  const deletedEntities = useMemo(
    () => [...(plan.trash || []), ...plan.entities.filter((e) => Boolean(e.deletedAt))],
    [plan.entities, plan.trash]
  );

  const yardWidth = plan.widthM || 20;
  const yardLength = plan.lengthM || 30;

  const isLayerVisible = useCallback(
    (layerId?: string) => {
      if (!layerId) return true;
      const layer = plan.layers.find((l) => l.id === layerId);
      return layer ? layer.visible : true;
    },
    [plan.layers]
  );

  // 1. Camera & Viewport
  const camera = useYardCamera({
    svgRef,
    yardWidth,
    yardLength,
    snapToGrid
  });

  // True Tallinn civil-time solar ephemeris & daylight profile
  const gardenLat = settings.lat || 59.437;
  const gardenLng = settings.lng || 24.754;
  const gardenTimeZone = weather?.timezone || 'Europe/Tallinn';

  const solarDaylightProfile = useMemo(() => {
    const season = SolarEngine.getSeasonPreset(solarSeasonId);
    return SolarEngine.calculateDaylightProfile({
      lat: gardenLat,
      lng: gardenLng,
      dayOfYear: season.dayOfYear,
      timeZone: gardenTimeZone
    });
  }, [gardenLat, gardenLng, solarSeasonId, gardenTimeZone]);

  const { solarAltitude, solarAzimuth, isSunAboveHorizon } = useMemo(() => {
    const season = SolarEngine.getSeasonPreset(solarSeasonId);
    const pos = SolarEngine.calculateCivilSunPosition({
      lat: gardenLat,
      lng: gardenLng,
      dayOfYear: season.dayOfYear,
      civilHour: solarHour,
      timeZone: gardenTimeZone,
      utcOffsetHours: solarDaylightProfile.utcOffsetHours
    });
    return {
      solarAltitude: pos.altitudeDeg,
      solarAzimuth: pos.azimuthDeg,
      isSunAboveHorizon: pos.isAboveHorizon
    };
  }, [gardenLat, gardenLng, solarHour, solarSeasonId, gardenTimeZone, solarDaylightProfile.utcOffsetHours]);

  const sunHeatmap = useMemo(() => {
    if (!showSunHeatmap) return null;
    return SolarEngine.calculateSunExposureHeatmap({
      yardWidthM: yardWidth,
      yardLengthM: yardLength,
      northAngleDeg: plan.northAngleDeg || 0,
      lat: gardenLat,
      lng: gardenLng,
      timeZone: gardenTimeZone,
      seasonId: solarSeasonId,
      entities: activeEntities.filter((e) => isLayerVisible(e.layerId))
    });
  }, [
    showSunHeatmap,
    yardWidth,
    yardLength,
    plan.northAngleDeg,
    gardenLat,
    gardenLng,
    gardenTimeZone,
    solarSeasonId,
    activeEntities,
    isLayerVisible
  ]);

  // 2. Object Selection & Hover
  const selection = useYardSelection({
    activeEntities,
    spatialIndex,
    yardWidth,
    yardLength,
    isLayerVisible,
    showSunHeatmap,
    sunHeatmap,
    onSyncStoreSelectedId: setStoreSelectedEntityId
  });

  // 3. Entity Drag, Snapping, Validation & Dock Drop
  const drag = useYardCanvasDrag({
    activeEntities,
    spatialIndex,
    boundaryPolygon: plan.boundaryPolygon,
    yardWidth,
    yardLength,
    zoom: camera.zoom,
    snapToGrid,
    isLayerVisible,
    getWorldPoint: camera.getWorldPoint,
    setSelectedEntityId: selection.setSelectedEntityId,
    moveEntity,
    onDropPreset
  });

  // 4. Touch Zoom & Pan Gestures
  const gestures = useYardViewportGestures({
    zoom: camera.zoom,
    panOffset: camera.panOffset,
    setZoom: camera.setZoom,
    setPanOffset: camera.setPanOffset,
    isDraggingEntity: Boolean(drag.draggedEntityId),
    onCancelEntityDrag: drag.cancelDrag,
    onEntityTouchDragMove: drag.processDragMove,
    onEntityTouchDragEnd: drag.commitDragEnd
  });

  const handleUndoWithFeedback = useCallback(() => {
    if (!canUndo) return;
    undo();
    showActionToast(language === 'en' ? 'Undid last yard change' : 'Viimane muudatus võeti tagasi');
  }, [canUndo, undo, showActionToast, language]);

  const handleRedoWithFeedback = useCallback(() => {
    if (!canRedo) return;
    redo();
    showActionToast(language === 'en' ? 'Redid yard change' : 'Muudatus taastati');
  }, [canRedo, redo, showActionToast, language]);

  // 5. Keyboard Controls
  useYardKeyboardShortcuts({
    canUndo,
    canRedo,
    undo: handleUndoWithFeedback,
    redo: handleRedoWithFeedback,
    selectedEntity: selection.selectedEntity,
    yardWidth,
    yardLength,
    addEntity,
    deleteEntity,
    rotateEntity,
    moveEntity,
    setSelectedEntityId: selection.setSelectedEntityId,
    setShowShortcutsModal,
    onZoomIn: camera.zoomIn,
    onZoomOut: camera.zoomOut,
    onFitView: camera.fitView,
    setToolMode,
    setDrawPoints,
    setDrawError
  });

  // Geometry validation: finish custom polygon / polyline drawing
  const finishDrawingShape = useCallback(() => {
    if (toolMode === 'polygon') {
      const result = validateAndBuildPolygonEntity(drawPoints, yardWidth, yardLength);
      if (!result.ok) {
        setDrawError(result.error);
        return;
      }
      addEntity(result.entity);
      selection.setSelectedEntityId(result.entity.id);
      setDrawPoints([]);
      setToolMode('select');
      setDrawError(null);
    } else if (toolMode === 'polyline') {
      const result = validateAndBuildPolylineEntity(drawPoints, yardWidth, yardLength);
      if (!result.ok) {
        setDrawError(result.error);
        return;
      }
      addEntity(result.entity);
      selection.setSelectedEntityId(result.entity.id);
      setDrawPoints([]);
      setToolMode('select');
      setDrawError(null);
    }
  }, [toolMode, drawPoints, yardWidth, yardLength, addEntity, selection]);

  const handleAddFirstBed = useCallback(() => {
    const now = new Date().toISOString();
    const newBedEntity: GardenEntity = {
      id: `bed_${Date.now().toString(36)}`,
      name: language === 'en' ? 'Raised Bed 1' : 'Kõrgepeenar 1',
      category: 'bed',
      subType: 'raisedBed',
      icon: '🌱',
      x: Math.max(1, Math.round(yardWidth / 2 - 1.2)),
      y: Math.max(1, Math.round(yardLength / 2 - 0.6)),
      rotation: 0,
      shapeType: 'rectangle',
      width: 1.2,
      length: 2.4,
      heightM: 0.4,
      shadowCasting: true,
      materialType: 'wood',
      color: '#8A5D3B',
      zIndex: 20,
      layerId: 'beds',
      locked: false,
      visible: true,
      createdAt: now,
      updatedAt: now
    };
    addEntity(newBedEntity);
    selection.setSelectedEntityId(newBedEntity.id);
  }, [language, yardWidth, yardLength, addEntity, selection]);

  const handleRotateSelected = useCallback(() => {
    if (!selection.selectedEntity) return;
    rotateEntity(selection.selectedEntity.id, 45);
  }, [selection.selectedEntity, rotateEntity]);

  const handleDuplicateSelected = useCallback(() => {
    const entity = selection.selectedEntity;
    if (!entity || entity.locked) return;
    const copyId = `ent_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const now = new Date().toISOString();
    const copyEntity: GardenEntity = {
      ...entity,
      id: copyId,
      name: `${entity.name} (${language === 'en' ? 'copy' : 'koopia'})`,
      x: Math.min(Math.max(0, yardWidth - entity.width), Math.round((entity.x + 0.5) * 100) / 100),
      y: Math.min(Math.max(0, yardLength - entity.length), Math.round((entity.y + 0.5) * 100) / 100),
      createdAt: now,
      updatedAt: now
    };
    addEntity(copyEntity);
    selection.setSelectedEntityId(copyId);
    showActionToast(
      language === 'en' ? `Duplicated "${entity.name}"` : `Dubleeritud: „${entity.name}“`
    );
  }, [selection, language, yardWidth, yardLength, addEntity, showActionToast]);

  const handleDeleteSelected = useCallback(() => {
    if (!selection.selectedEntity) return;
    const removedName = selection.selectedEntity.name;
    deleteEntity(selection.selectedEntity.id, true);
    selection.setSelectedEntityId(null);
    showActionToast(
      language === 'en' ? `Moved "${removedName}" to trash` : `"${removedName}" tõsteti prügikasti`
    );
  }, [selection, deleteEntity, showActionToast, language]);

  const canEditSelectedShape = Boolean(
    selection.selectedEntity && selection.selectedEntity.category === 'bed' && !selection.selectedEntity.locked
  );
  const [showMoveNudgePad, setShowMoveNudgePad] = useState(false);

  useEffect(() => {
    setShowMoveNudgePad(false);
    if (!canEditSelectedShape) {
      setIsEditingShape(false);
      setDraggingVertexIdx(null);
    }
  }, [canEditSelectedShape, selection.selectedEntityId]);

  const handleNudgeSelected = useCallback(
    (dx: number, dy: number) => {
      const entity = selection.selectedEntity;
      if (!entity || entity.locked) return;
      const nextX = Math.max(0, Math.min(Math.max(0, yardWidth - entity.width), Number((entity.x + dx).toFixed(2))));
      const nextY = Math.max(0, Math.min(Math.max(0, yardLength - entity.length), Number((entity.y + dy).toFixed(2))));
      moveEntity(entity.id, nextX, nextY);
    },
    [selection.selectedEntity, yardWidth, yardLength, moveEntity]
  );

  const applySelectedBedVertexMutation = useCallback(
    (
      entity: GardenEntity,
      mutator: (geom: ReturnType<typeof resolveBedGeometry>) => ReturnType<typeof movePolygonVertex>
    ) => {
      const currentGeom = resolveBedGeometry({
        width: entity.width,
        length: entity.length,
        geometry:
          entity.bedData?.geometry ||
          (entity.shapeType === 'polygon' && entity.customPolygon && entity.customPolygon.length >= 3
            ? { type: 'polygon', points: entity.customPolygon }
            : undefined)
      });
      const res = mutator(currentGeom);
      if (!res.ok || !res.geometry || (res.geometry.type !== 'polygon' && res.geometry.type !== 'freeform')) {
        if (res.error) setDrawError(res.error);
        return;
      }
      setDrawError(null);
      const nextX = Math.max(0, Math.min(yardWidth - res.width, Math.round((entity.x + res.offsetDx) * 100) / 100));
      const nextY = Math.max(0, Math.min(yardLength - res.length, Math.round((entity.y + res.offsetDy) * 100) / 100));
      updateEntity(entity.id, {
        x: nextX,
        y: nextY,
        width: res.width,
        length: res.length,
        shapeType: 'polygon',
        customPolygon: res.geometry.points,
        bedData: {
          type: entity.bedData?.type || 'raisedBed',
          coverType: entity.bedData?.coverType || 'none',
          plantings: entity.bedData?.plantings || [],
          calculatedSunHours: entity.bedData?.calculatedSunHours || 7.5,
          ...entity.bedData,
          geometry: res.geometry
        }
      });
    },
    [yardWidth, yardLength, updateEntity]
  );

  const commitVertexDrag = useCallback(() => {
    const preview = vertexDragPreviewRef.current;
    setDraggingVertexIdx(null);
    if (!preview) return;
    setVertexDragPreview(null);
    const ent = plan.entities.find((e) => e.id === preview.id);
    if (!ent) return;
    updateEntity(ent.id, {
      x: preview.x,
      y: preview.y,
      width: preview.width,
      length: preview.length,
      shapeType: 'polygon',
      customPolygon: preview.customPolygon,
      bedData: {
        type: ent.bedData?.type || 'raisedBed',
        coverType: ent.bedData?.coverType || 'none',
        plantings: ent.bedData?.plantings || [],
        calculatedSunHours: ent.bedData?.calculatedSunHours || 7.5,
        ...ent.bedData,
        geometry: preview.geometry
      }
    });
  }, [plan.entities, updateEntity]);

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (draggingVertexIdx !== null && isEditingShape && selection.selectedEntity) {
        const worldPt = camera.getSnappedWorldPoint(e.clientX, e.clientY);
        const ent = selection.selectedEntity;
        const preview = vertexDragPreviewRef.current;
        const baseX = preview && preview.id === ent.id ? preview.x : ent.x;
        const baseY = preview && preview.id === ent.id ? preview.y : ent.y;
        const baseWidth = preview && preview.id === ent.id ? preview.width : ent.width;
        const baseLength = preview && preview.id === ent.id ? preview.length : ent.length;
        const baseGeometry =
          preview && preview.id === ent.id
            ? preview.geometry
            : ent.bedData?.geometry ||
              (ent.shapeType === 'polygon' && ent.customPolygon && ent.customPolygon.length >= 3
                ? { type: 'polygon' as const, points: ent.customPolygon }
                : undefined);

        const currentGeom = resolveBedGeometry({
          width: baseWidth,
          length: baseLength,
          geometry: baseGeometry
        });
        const localPt = {
          x: Math.round((worldPt.x - baseX) * 100) / 100,
          y: Math.round((worldPt.y - baseY) * 100) / 100
        };
        const res = movePolygonVertex(currentGeom, draggingVertexIdx, localPt);
        if (!res.ok || !res.geometry || (res.geometry.type !== 'polygon' && res.geometry.type !== 'freeform')) {
          if (res.error) setDrawError(res.error);
          return;
        }
        setDrawError(null);
        const nextX = Math.max(0, Math.min(yardWidth - res.width, Math.round((baseX + res.offsetDx) * 100) / 100));
        const nextY = Math.max(0, Math.min(yardLength - res.length, Math.round((baseY + res.offsetDy) * 100) / 100));
        setVertexDragPreview({
          id: ent.id,
          x: nextX,
          y: nextY,
          width: res.width,
          length: res.length,
          customPolygon: res.geometry.points,
          geometry: res.geometry
        });
        return;
      }
      if (!drag.draggedEntityId) {
        selection.updateHoverFromWorldPoint(camera.getWorldPoint(e.clientX, e.clientY));
        return;
      }
      drag.processDragMove(e.clientX, e.clientY);
    },
    [draggingVertexIdx, isEditingShape, selection, camera, yardWidth, yardLength, drag]
  );

  // Selected entity static overlap warning (non-blocking)
  const selectedOverlapWarning = useMemo(() => {
    if (drag.dragOverlapWarning && drag.dragOverlapWarning.entityId === selection.selectedEntityId) {
      return drag.dragOverlapWarning;
    }
    if (!selection.selectedEntity || !isLayerVisible(selection.selectedEntity.layerId)) {
      return null;
    }
    return detectEntityOverlaps({
      entity: selection.selectedEntity,
      candidateX: selection.selectedEntity.x,
      candidateY: selection.selectedEntity.y,
      spatialIndex,
      isLayerVisible
    });
  }, [
    drag.dragOverlapWarning,
    selection.selectedEntityId,
    selection.selectedEntity,
    spatialIndex,
    isLayerVisible
  ]);

  const overlappingEntityIds = useMemo(() => {
    const ids = new Set<string>();
    const activeWarning = drag.dragOverlapWarning ?? selectedOverlapWarning;
    if (activeWarning) {
      ids.add(activeWarning.entityId);
      activeWarning.overlappingIds.forEach((id) => ids.add(id));
    }
    return ids;
  }, [drag.dragOverlapWarning, selectedOverlapWarning]);

  const effSolarAzimuth = (((solarAzimuth - (plan.northAngleDeg || 0)) % 360) + 360) % 360;

  const renderedShadows = useMemo<RenderedShadowItem[]>(() => {
    if (!isSimulatingSun || !isSunAboveHorizon || solarAltitude <= 1.0) return [];
    const shadowAngleRad = ((effSolarAzimuth + 180) * Math.PI) / 180;
    const tanAlt = Math.tan((Math.max(5, solarAltitude) * Math.PI) / 180);

    return activeEntities
      .filter((entity) => entity.shadowCasting && isLayerVisible(entity.layerId))
      .map((entity) => {
        const shadowLenM = entity.heightM / tanAlt;
        const dxPx = Math.sin(shadowAngleRad) * shadowLenM * camera.zoom;
        const dyPx = -Math.cos(shadowAngleRad) * shadowLenM * camera.zoom;

        const effX = drag.dragPreviewPos && drag.dragPreviewPos.id === entity.id ? drag.dragPreviewPos.x : entity.x;
        const effY = drag.dragPreviewPos && drag.dragPreviewPos.id === entity.id ? drag.dragPreviewPos.y : entity.y;

        return {
          id: entity.id,
          shapeType: entity.shapeType,
          foliageOpacity: entity.foliageOpacity,
          posX: effX * camera.zoom,
          posY: effY * camera.zoom,
          widthPx: entity.width * camera.zoom,
          lengthPx: entity.length * camera.zoom,
          dxPx,
          dyPx,
          shadowLenM,
          effSolarAzimuth
        };
      });
  }, [
    isSimulatingSun,
    isSunAboveHorizon,
    solarAltitude,
    effSolarAzimuth,
    activeEntities,
    drag.dragPreviewPos,
    camera.zoom,
    isLayerVisible
  ]);

  const selectedMatchedBed = useMemo(() => {
    if (!selection.selectedEntity) return null;
    return beds.find((b) => b.id === selection.selectedEntity?.id) || null;
  }, [beds, selection.selectedEntity]);

  const selectedBedSlotCount = useMemo(() => {
    if (!selectedMatchedBed) return 0;
    const cols = Math.max(3, Math.round(selectedMatchedBed.length / 0.5));
    const rows = Math.max(2, Math.round(selectedMatchedBed.width / 0.5));
    return cols * rows;
  }, [selectedMatchedBed]);

  const renderedEntities = useMemo(() => {
    if (!vertexDragPreview) return activeEntities;
    return activeEntities.map((ent) =>
      ent.id === vertexDragPreview.id
        ? {
            ...ent,
            x: vertexDragPreview.x,
            y: vertexDragPreview.y,
            width: vertexDragPreview.width,
            length: vertexDragPreview.length,
            shapeType: 'polygon' as const,
            customPolygon: vertexDragPreview.customPolygon,
            bedData: {
              type: ent.bedData?.type || 'raisedBed',
              coverType: ent.bedData?.coverType || 'none',
              plantings: ent.bedData?.plantings || [],
              calculatedSunHours: ent.bedData?.calculatedSunHours || 7.5,
              ...ent.bedData,
              geometry: vertexDragPreview.geometry
            }
          }
        : ent
    );
  }, [activeEntities, vertexDragPreview]);

  return (
    <div className="flex flex-col gap-2.5 rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-3 relative">
      {/* Top Toolbar */}
      <YardPlanToolbar
        language={language === 'en' ? 'en' : 'et'}
        t={t}
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={handleUndoWithFeedback}
        onRedo={handleRedoWithFeedback}
        showShortcutsModal={showShortcutsModal}
        onOpenShortcuts={() => setShowShortcutsModal(true)}
        showPresetsModal={showPresetsModal}
        onOpenPresets={() => setShowPresetsModal(true)}
        cadastralCode={plan.cadastralCode}
        onOpenCadastral={() => setShowCadastralDialog(true)}
        onOpenBinder={() => setShowBinderDialog(true)}
        onZoomIn={camera.zoomIn}
        onZoomOut={camera.zoomOut}
        onFitView={camera.fitView}
        zoomPercentage={camera.zoomPercentage}
        snapToGrid={snapToGrid}
        onToggleSnap={() => setSnapToGrid((s) => !s)}
        toolMode={toolMode}
        onSelectTool={(mode) => {
          setToolMode(mode);
          setDrawPoints([]);
          setDrawError(null);
          setIsEditingShape(false);
          if (mode !== 'select') {
            selection.setSelectedEntityId(null);
          }
        }}
        deletedCount={deletedEntities.length}
        showTrashDrawer={showTrashDrawer}
        onToggleTrash={() => setShowTrashDrawer((prev) => !prev)}
        showSunHeatmap={showSunHeatmap}
        onToggleSunHeatmap={() => {
          if (showSunHeatmap) {
            selection.setHoveredHeatmapCell(null);
          }
          setShowSunHeatmap(!showSunHeatmap);
        }}
        showCompanionOverlay={showCompanionOverlay}
        onToggleCompanionOverlay={() => setShowCompanionOverlay((prev) => !prev)}
        solarHour={solarHour}
        onChangeSolarHour={setSolarHour}
        solarAltitude={solarAltitude}
        solarAzimuth={solarAzimuth}
        solarZoneAbbr={solarDaylightProfile.zoneAbbr}
        solarNoonFormatted={solarDaylightProfile.solarNoonFormatted}
        solarSeasonId={solarSeasonId}
        onChangeSolarSeason={setSolarSeasonId}
        advancedMode={isAdvancedMode}
        canEditShape={canEditSelectedShape}
        isEditingShape={isEditingShape}
        onToggleEditShape={() => {
          setIsEditingShape((prev) => !prev);
          setDraggingVertexIdx(null);
          setDrawError(null);
        }}
      />

      {/* Contextual 1-Line Guided Action Strip (Idle / Selected Bed CTA) */}
      {toolMode === 'select' && (
        <div
          data-testid="yard_contextual_guide_strip"
          className="flex items-center justify-between gap-2.5 flex-wrap rounded-xl border border-[var(--kulv-border,#C9BFA9)]/80 bg-[var(--kulv-surface-muted,#EFE6D4)]/55 px-3 py-2 text-xs text-[var(--kulv-text,#2A2E24)]"
        >
          {selection.selectedEntity ? (
            <>
              <div className="flex items-center gap-2 min-w-0">
                <Sprout size={15} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
                <span className="truncate">
                  <strong className="font-bold">{selection.selectedEntity.name}</strong>
                  {selectedMatchedBed ? (
                    <span className="text-[var(--kulv-text-muted,#5F675A)] font-mono tabular-nums">
                      {' · '}
                      {selectedMatchedBed.plantings.length}/{selectedBedSlotCount}{' '}
                      {language === 'en' ? 'slots planted' : 'pesa istutatud'}
                    </span>
                  ) : (
                    <span className="text-[var(--kulv-text-muted,#5F675A)]">
                      {' · '}
                      {language === 'en' ? 'Drag to reposition on the map' : 'Lohista kaardil ümber paigutamiseks'}
                    </span>
                  )}
                </span>
              </div>

              <div
                data-testid="canvas_selected_object_actions"
                className="flex items-center gap-1.5 flex-wrap shrink-0"
              >
                {selectedMatchedBed && onSelectBedDetail && (
                  <button
                    type="button"
                    data-testid="contextual_plant_in_bed_btn"
                    onClick={() => onSelectBedDetail(selectedMatchedBed.id)}
                    className="min-h-[44px] px-3.5 rounded-lg border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5436)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                  >
                    <Sprout size={14} aria-hidden="true" />
                    <span>{language === 'en' ? 'Add plant' : 'Lisa taim'}</span>
                  </button>
                )}

                <button
                  type="button"
                  data-testid="canvas_selected_edit_btn"
                  onClick={() => {
                    if (selectedMatchedBed && onSelectBedDetail) {
                      onSelectBedDetail(selectedMatchedBed.id);
                    } else if (canEditSelectedShape) {
                      setIsEditingShape((prev) => !prev);
                      setDraggingVertexIdx(null);
                      setDrawError(null);
                    } else {
                      selection.setSelectedEntityId(selection.selectedEntity!.id);
                    }
                  }}
                  className="min-h-[44px] px-3 rounded-lg border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                >
                  <Pencil size={14} aria-hidden="true" />
                  <span>{language === 'en' ? 'Edit' : 'Muuda'}</span>
                </button>

                {!selection.selectedEntity.locked && (
                  <>
                    <button
                      type="button"
                      data-testid="canvas_selected_move_btn"
                      aria-expanded={showMoveNudgePad}
                      onClick={() => setShowMoveNudgePad((prev) => !prev)}
                      className={`min-h-[44px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                        showMoveNudgePad
                          ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                          : 'border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
                      }`}
                    >
                      <Move size={14} aria-hidden="true" />
                      <span>{language === 'en' ? 'Move' : 'Liiguta'}</span>
                    </button>

                    {canEditSelectedShape && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsEditingShape((prev) => !prev);
                          setDraggingVertexIdx(null);
                          setDrawError(null);
                        }}
                        aria-pressed={isEditingShape}
                        className="min-h-[44px] px-3 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                      >
                        <Pentagon size={14} aria-hidden="true" />
                        <span>{language === 'en' ? 'Reshape' : 'Muuda kuju'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleRotateSelected}
                      aria-label={language === 'en' ? 'Rotate 45 degrees' : 'Pööra 45 kraadi'}
                      className="min-h-[44px] px-3 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                    >
                      <RotateCw size={14} aria-hidden="true" />
                      <span className="hidden sm:inline">{language === 'en' ? 'Rotate' : 'Pööra'}</span>
                    </button>
                    <button
                      type="button"
                      data-testid="contextual_duplicate_entity_btn"
                      onClick={handleDuplicateSelected}
                      aria-label={language === 'en' ? 'Duplicate selected item' : 'Dubleeri valitud objekt'}
                      className="min-h-[44px] px-3 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                    >
                      <Copy size={14} aria-hidden="true" />
                      <span className="hidden sm:inline">{language === 'en' ? 'Duplicate' : 'Dubleeri'}</span>
                    </button>
                    <button
                      type="button"
                      data-testid="canvas_selected_delete_btn"
                      onClick={handleDeleteSelected}
                      aria-label={language === 'en' ? 'Delete selected item' : 'Kustuta valitud objekt'}
                      className="min-h-[44px] px-3 rounded-lg border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#F87171] hover:border-[var(--kulv-danger,#B85C33)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                    >
                      <Trash2 size={14} aria-hidden="true" />
                      <span>{language === 'en' ? 'Delete' : 'Kustuta'}</span>
                    </button>
                  </>
                )}
              </div>

              {showMoveNudgePad && !selection.selectedEntity.locked && (
                <div
                  data-testid="canvas_move_nudge_controls"
                  role="group"
                  aria-label={
                    language === 'en'
                      ? 'Move selected object in 0.25 metre steps'
                      : 'Liiguta valitud objekti 0,25 m sammudega'
                  }
                  className="w-full pt-2 mt-1 border-t border-[var(--kulv-border,#C9BFA9)]/70 flex flex-wrap items-center justify-between gap-2"
                >
                  <span className="text-xs font-mono text-[var(--kulv-text-muted,#5F675A)]">
                    {language === 'en'
                      ? `Position: ${selection.selectedEntity.x.toFixed(2)} m, ${selection.selectedEntity.y.toFixed(2)} m (or use arrow keys)`
                      : `Asukoht: ${selection.selectedEntity.x.toFixed(2).replace('.', ',')} m, ${selection.selectedEntity.y.toFixed(2).replace('.', ',')} m (või kasuta nooleklahve)`}
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="canvas_nudge_left_btn"
                      onClick={() => handleNudgeSelected(-0.25, 0)}
                      aria-label={language === 'en' ? 'Move left 0.25 m' : 'Liiguta vasakule 0,25 m'}
                      className="min-h-[44px] min-w-[44px] px-2.5 rounded-lg border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                    >
                      <ArrowLeft size={14} aria-hidden="true" />
                      <span>{language === 'en' ? 'Left' : 'Vasakule'}</span>
                    </button>
                    <button
                      type="button"
                      data-testid="canvas_nudge_up_btn"
                      onClick={() => handleNudgeSelected(0, -0.25)}
                      aria-label={language === 'en' ? 'Move up 0.25 m' : 'Liiguta üles 0,25 m'}
                      className="min-h-[44px] min-w-[44px] px-2.5 rounded-lg border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                    >
                      <ArrowUp size={14} aria-hidden="true" />
                      <span>{language === 'en' ? 'Up' : 'Üles'}</span>
                    </button>
                    <button
                      type="button"
                      data-testid="canvas_nudge_down_btn"
                      onClick={() => handleNudgeSelected(0, 0.25)}
                      aria-label={language === 'en' ? 'Move down 0.25 m' : 'Liiguta alla 0,25 m'}
                      className="min-h-[44px] min-w-[44px] px-2.5 rounded-lg border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                    >
                      <ArrowDown size={14} aria-hidden="true" />
                      <span>{language === 'en' ? 'Down' : 'Alla'}</span>
                    </button>
                    <button
                      type="button"
                      data-testid="canvas_nudge_right_btn"
                      onClick={() => handleNudgeSelected(0.25, 0)}
                      aria-label={language === 'en' ? 'Move right 0.25 m' : 'Liiguta paremale 0,25 m'}
                      className="min-h-[44px] min-w-[44px] px-2.5 rounded-lg border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                    >
                      <ArrowRight size={14} aria-hidden="true" />
                      <span>{language === 'en' ? 'Right' : 'Paremale'}</span>
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="flex items-center gap-2 min-w-0 text-[var(--kulv-text-muted,#5F675A)]">
                <Compass size={15} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
                <span>
                  {language === 'en'
                    ? 'Tap any bed to move it or plant inside · Drag or tap + above to place new beds.'
                    : 'Puuduta peenart, et seda liigutada või taimi istutada · Lisa uusi peenraid ülemiselt ribalt.'}
                </span>
              </div>
              {beds.length > 0 && onSelectBedDetail && (
                <button
                  type="button"
                  data-testid="contextual_quick_open_bed_btn"
                  onClick={() => onSelectBedDetail(beds[0].id)}
                  className="min-h-[44px] px-3 rounded-lg border border-[var(--kulv-primary,#4F6B45)]/50 bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] hover:bg-[var(--kulv-primary-soft,#E2ECE3)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                >
                  <Sprout size={14} aria-hidden="true" />
                  <span>
                    {language === 'en' ? `Plant in ${beds[0].name}` : `Istuta: ${beds[0].name}`}
                  </span>
                </button>
              )}
            </>
          )}
        </div>
      )}

      {/* Drawing Helper, Error & Non-Blocking Overlap Banners */}
      <YardDrawingStatusBanners
        toolMode={toolMode}
        drawPointCount={drawPoints.length}
        drawError={drawError}
        activeOverlapWarning={drag.dragOverlapWarning}
        language={language}
        onFinishDrawing={finishDrawingShape}
        onCancelDrawing={() => {
          setToolMode('select');
          setDrawPoints([]);
          setDrawError(null);
        }}
      />

      {/* Main Layout: Canvas + Right Inspector */}
      <div className="flex flex-col lg:flex-row gap-3 min-h-[420px] lg:min-h-[520px] relative">
        <div
          data-testid="yard_canvas_touch_wrapper"
          className={`flex-1 h-[420px] sm:h-[500px] lg:h-[560px] max-h-[72dvh] rounded-[10px] border-[1.5px] bg-[var(--kulv-workspace,#F5F2EB)] overflow-auto relative touch-none transition-shadow ${
            drag.isDragOverCanvas
              ? 'border-[var(--kulv-primary,#4F6B45)] ring-2 ring-[var(--kulv-primary,#4F6B45)]/45'
              : 'border-[var(--kulv-border,#C9BFA9)]'
          }`}
          style={{
            cursor: drag.dragPreviewPos ? 'grabbing' : 'default'
          }}
          onDragOver={drag.handleDragOver}
          onDragLeave={drag.handleDragLeave}
          onDrop={drag.handleDrop}
          onTouchStart={gestures.handleCanvasTouchStart}
          onTouchMove={gestures.handleCanvasTouchMove}
          onTouchEnd={gestures.handleCanvasTouchEnd}
          onTouchCancel={gestures.handleCanvasTouchCancel}
        >
          <svg
            ref={svgRef}
            role="group"
            aria-label={language === 'en' ? 'Interactive 2D yard master plan' : 'Interaktiivne 2D aiakrundiplaan'}
            width={camera.canvasDimensions.width}
            height={camera.canvasDimensions.height}
            onMouseMove={handleMouseMove}
            onMouseLeave={() => {
              commitVertexDrag();
              selection.clearHover();
            }}
            onMouseUp={() => {
              commitVertexDrag();
              drag.commitDragEnd();
            }}
            onClick={(e) => {
              if (toolMode !== 'select') {
                const pt = camera.getSnappedWorldPoint(e.clientX, e.clientY);
                // Close polygon cleanly if clicking near first vertex with >= 3 points
                if (toolMode === 'polygon' && drawPoints.length >= 3) {
                  const first = drawPoints[0];
                  if (Math.hypot(pt.x - first.x, pt.y - first.y) <= Math.max(0.35, 14 / camera.zoom)) {
                    finishDrawingShape();
                    return;
                  }
                }
                setDrawPoints((prev) => [...prev, pt]);
                setDrawError(null);
              } else if (!isEditingShape) {
                selection.setSelectedEntityId(null);
                setSelectedSpeciesEdge(null);
              }
            }}
            onDoubleClick={(e) => {
              if (toolMode !== 'select') {
                e.stopPropagation();
                finishDrawingShape();
              }
            }}
            style={{
              userSelect: 'none',
              touchAction: 'none',
              cursor: toolMode !== 'select' ? 'crosshair' : drag.draggedEntityId ? 'grabbing' : 'default'
            }}
          >
            <YardSvgDefs zoom={camera.zoom} />

            <g transform={`translate(${camera.panOffset.x}, ${camera.panOffset.y})`}>
              {/* Layer 1: Yard Ground Surface & 1m/5m Grid */}
              <YardGridSurfaceLayer yardWidth={yardWidth} yardLength={yardLength} zoom={camera.zoom} />

              {/* Layer 2: Cumulative Seasonal Sun-Exposure Heatmap */}
              {showSunHeatmap && sunHeatmap && <SunHeatmapOverlayLayer heatmap={sunHeatmap} zoom={camera.zoom} />}

              {/* Layer 3: Cadastral Boundary, Scale Markers & Compass Rose */}
              <YardBoundaryAndChromeLayer
                yardWidth={yardWidth}
                yardLength={yardLength}
                zoom={camera.zoom}
                northAngleDeg={plan.northAngleDeg || 0}
                isSimulatingSun={isSimulatingSun}
                effSolarAzimuth={effSolarAzimuth}
                boundaryPolygon={plan.boundaryPolygon}
                cadastralCode={plan.cadastralCode}
                cadastralAreaM2={plan.cadastralAreaM2}
              />

              {/* Layer 4: Solar Ground Shadow Projections */}
              <YardShadowsLayer isSimulatingSun={isSimulatingSun} shadows={renderedShadows} zoom={camera.zoom} />

              {/* Layer 5: Active Yard Entities */}
              <YardEntitiesLayer
                entities={renderedEntities}
                beds={beds}
                zoom={camera.zoom}
                selectedEntityId={selection.selectedEntityId}
                hoveredEntityId={selection.hoveredEntityId}
                dragPreviewPos={drag.dragPreviewPos}
                overlappingEntityIds={overlappingEntityIds}
                boundaryPolygon={plan.boundaryPolygon}
                isLayerVisible={isLayerVisible}
                onEntityMouseDown={drag.handleEntityMouseDown}
                onEntityTouchStart={drag.handleEntityTouchStart}
                onSelectEntity={(entity) => selection.setSelectedEntityId(entity.id)}
                onNudgeEntity={(entity, dx, dy) => {
                  if (entity.locked) return;
                  updateEntity(entity.id, {
                    x: Math.max(0, Number((entity.x + dx).toFixed(2))),
                    y: Math.max(0, Number((entity.y + dy).toFixed(2)))
                  });
                }}
              />

              {/* Layer 6: Companion Intelligence Overlay */}
              {showCompanionOverlay && (
                <React.Suspense fallback={null}>
                  <CompanionOverlayLayer
                    entities={activeEntities}
                    beds={beds}
                    selectedEntityId={selection.selectedEntityId}
                    hoveredEntityId={selection.hoveredEntityId}
                    zoom={camera.zoom}
                    allPlants={plants || []}
                    language={language}
                    filter={companionFilter}
                    hoveredSpeciesEdgeId={hoveredSpeciesEdge?.id ?? null}
                    onHoverSpeciesEdge={setHoveredSpeciesEdge}
                    selectedSpeciesEdgeId={selectedSpeciesEdge?.id ?? null}
                    onSelectSpeciesEdge={setSelectedSpeciesEdge}
                    draggedEntityId={drag.draggedEntityId}
                    dragPreviewPos={drag.dragPreviewPos}
                    onSelectEntity={selection.setSelectedEntityId}
                    onOpenBedDetail={onSelectBedDetail}
                  />
                </React.Suspense>
              )}

              {/* Layer 7: Interactive Drawing Preview, Vertex Editing, Snap Guidelines & Cadastral Snap Line */}
              <YardInteractionOverlayLayer
                toolMode={toolMode}
                drawPoints={drawPoints}
                snapGuide={drag.snapGuide}
                activeBoundarySnap={drag.activeBoundarySnap}
                yardWidth={yardWidth}
                yardLength={yardLength}
                zoom={camera.zoom}
                editingEntity={
                  isEditingShape
                    ? (renderedEntities.find((e) => e.id === selection.selectedEntity?.id) ??
                        selection.selectedEntity)
                    : null
                }
                onStartVertexDrag={(idx) => setDraggingVertexIdx(idx)}
                onInsertVertexAtEdge={(edgeIdx) => {
                  if (selection.selectedEntity) {
                    applySelectedBedVertexMutation(selection.selectedEntity, (geom) =>
                      insertPolygonVertexAtEdge(geom, edgeIdx)
                    );
                  }
                }}
                onRemoveVertex={(vertexIdx) => {
                  if (selection.selectedEntity) {
                    applySelectedBedVertexMutation(selection.selectedEntity, (geom) =>
                      removePolygonVertex(geom, vertexIdx)
                    );
                  }
                }}
              />

              {/* Live Dock Preset Drop-Target Reticle */}
              {drag.isDragOverCanvas && drag.dropPreviewWorldPos && (
                <g pointerEvents="none" data-testid="yard_drop_preview_reticle">
                  <circle
                    cx={drag.dropPreviewWorldPos.x * camera.zoom}
                    cy={drag.dropPreviewWorldPos.y * camera.zoom}
                    r={10}
                    fill="var(--kulv-primary-soft, #E2ECE3)"
                    fillOpacity={0.75}
                    stroke="var(--kulv-primary, #4F6B45)"
                    strokeWidth={2}
                    strokeDasharray="4 3"
                  />
                  <line
                    x1={drag.dropPreviewWorldPos.x * camera.zoom - 16}
                    y1={drag.dropPreviewWorldPos.y * camera.zoom}
                    x2={drag.dropPreviewWorldPos.x * camera.zoom + 16}
                    y2={drag.dropPreviewWorldPos.y * camera.zoom}
                    stroke="var(--kulv-primary, #4F6B45)"
                    strokeWidth={1.5}
                  />
                  <line
                    x1={drag.dropPreviewWorldPos.x * camera.zoom}
                    y1={drag.dropPreviewWorldPos.y * camera.zoom - 16}
                    x2={drag.dropPreviewWorldPos.x * camera.zoom}
                    y2={drag.dropPreviewWorldPos.y * camera.zoom + 16}
                    stroke="var(--kulv-primary, #4F6B45)"
                    strokeWidth={1.5}
                  />
                </g>
              )}
            </g>
          </svg>

          {drag.isDragOverCanvas && drag.dropPreviewWorldPos && (
            <div
              role="status"
              aria-live="polite"
              className="pointer-events-none absolute bottom-3 left-3 z-20 px-3 py-1.5 rounded-lg border border-[var(--kulv-primary,#4F6B45)]/50 bg-[var(--kulv-surface,#FFFDF8)]/95 text-[11px] font-mono tabular-nums font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] shadow-sm"
            >
              {language === 'en'
                ? `Drop here · ${drag.dropPreviewWorldPos.x.toFixed(1)} m, ${drag.dropPreviewWorldPos.y.toFixed(1)} m`
                : `Aseta siia · ${drag.dropPreviewWorldPos.x.toFixed(1).replace('.', ',')} m, ${drag.dropPreviewWorldPos.y.toFixed(1).replace('.', ',')} m`}
            </div>
          )}

          {/* Sun-Exposure Heatmap Legend */}
          {showSunHeatmap && sunHeatmap && (
            <SunHeatmapLegend
              heatmap={sunHeatmap}
              seasonId={solarSeasonId}
              onSelectSeason={setSolarSeasonId}
              hoveredInfo={selection.hoveredHeatmapCell}
              language={language === 'en' ? 'en' : 'et'}
              topOffset={plan.cadastralCode ? '48px' : '12px'}
            />
          )}

          {/* Concise floating tooltip or tap-pinned detail card for companion species connection curve */}
          {showCompanionOverlay && (selectedSpeciesEdge || hoveredSpeciesEdge) && (
            <React.Suspense fallback={null}>
              {(() => {
                const activeEdge = selectedSpeciesEdge ?? hoveredSpeciesEdge!;
                const isPinned = Boolean(selectedSpeciesEdge);
                return (
                  <CompanionConnectionTooltip
                    edge={activeEdge}
                    anchorXRatio={
                      (activeEdge.midX + camera.panOffset.x) /
                      Math.max(1, camera.canvasDimensions.width)
                    }
                    anchorYRatio={
                      (activeEdge.midY + camera.panOffset.y) /
                      Math.max(1, camera.canvasDimensions.height)
                    }
                    language={language}
                    pinned={isPinned}
                    onClose={isPinned ? () => setSelectedSpeciesEdge(null) : undefined}
                  />
                );
              })()}
            </React.Suspense>
          )}

          {/* Contextual Companion Intelligence Inspector & Legend */}
          {showCompanionOverlay && (
            <React.Suspense fallback={null}>
              <CompanionInspectorPanel
                selectedEntity={selection.selectedEntity}
                allEntities={activeEntities}
                allPlants={plants || []}
                language={language}
                filter={companionFilter}
                onFilterChange={setCompanionFilter}
                onClose={() => setShowCompanionOverlay(false)}
                onSelectEntity={selection.setSelectedEntityId}
                onOptimizeBed={(bedId) => {
                  setShowCompanionOverlay(false);
                  if (onOptimizeBedDetail) {
                    onOptimizeBedDetail(bedId);
                  } else {
                    onSelectBedDetail?.(bedId);
                  }
                }}
              />
              <CompanionLegend language={language} visible={showCompanionOverlay} />
            </React.Suspense>
          )}

          {/* Scale Bar, Cadastral Badge, Empty Yard Overlay & Mobile Touch Dock */}
          <YardCanvasOverlayChrome
            zoom={camera.zoom}
            zoomPercentage={camera.zoomPercentage}
            cadastralCode={plan.cadastralCode}
            address={plan.address}
            cadastralAreaM2={plan.cadastralAreaM2}
            activeEntityCount={activeEntities.length}
            selectedEntity={selection.selectedEntity}
            language={language}
            onOpenCadastral={() => setShowCadastralDialog(true)}
            onAddFirstBed={handleAddFirstBed}
            onZoomIn={camera.zoomIn}
            onZoomOut={camera.zoomOut}
            onCycleZoom={camera.cycleZoom}
            onFitView={camera.fitView}
            onOpenShortcuts={() => setShowShortcutsModal(true)}
            onRotateSelected={handleRotateSelected}
            onDuplicateSelected={handleDuplicateSelected}
            onDeleteSelected={handleDeleteSelected}
          />

          {/* Interactive Canvas Minimap */}
          <CanvasMinimap
            plan={plan}
            entities={activeEntities}
            zoom={camera.zoom}
            panOffset={camera.panOffset}
            canvasWidth={800}
            canvasHeight={560}
            onPanChange={camera.setPanOffset}
            language={language === 'en' ? 'en' : 'et'}
          />
        </div>

        {/* Right Sidebar Inspector & Layer Controls */}
        <YardSidebarInspector
          showTrashDrawer={showTrashDrawer}
          deletedEntities={deletedEntities}
          selectedEntity={selection.selectedEntity}
          selectedOverlapWarning={selectedOverlapWarning}
          beds={beds}
          plants={plants || []}
          layers={plan.layers}
          advancedMode={Boolean(settings?.advancedMode)}
          language={language}
          onEmptyTrash={emptyTrash}
          onCloseTrash={() => setShowTrashDrawer(false)}
          onRestoreEntity={restoreEntity}
          onPermanentlyDeleteEntity={permanentlyDeleteEntity}
          onToggleLayerLock={toggleLayerLock}
          onToggleLayerVisibility={toggleLayerVisibility}
          onRotateSelected={handleRotateSelected}
          onDeleteSelected={handleDeleteSelected}
          onOpenSoilRecipes={(dims) => {
            setSoilDialogDims(dims);
            setShowSoilDialog(true);
          }}
          onSelectBedDetail={onSelectBedDetail}
        />
      </div>

      {/* Modals & Drawers */}
      <YardShortcutsModal
        isOpen={showShortcutsModal}
        language={language === 'en' ? 'en' : 'et'}
        onClose={() => setShowShortcutsModal(false)}
      />

      <YardPresetsModal
        isOpen={showPresetsModal}
        plan={plan}
        language={language}
        t={t}
        presetToConfirm={presetToConfirm}
        onSetPresetToConfirm={setPresetToConfirm}
        onApplyPreset={(newPlan: YardPlan, title: string) => {
          setPlan(newPlan);
          setPresetToConfirm(null);
          setShowPresetsModal(false);
          showActionToast(
            language === 'en'
              ? `Preset "${title}" loaded successfully!`
              : `Näidismall "${title}" edukalt laaditud!`,
            3500
          );
        }}
        onClose={() => setShowPresetsModal(false)}
      />

      <YardPresetToast message={presetToast} />

      <React.Suspense fallback={null}>
        {showSoilDialog && (
          <SoilRecipesDialog
            isOpen={showSoilDialog}
            onDismiss={() => {
              setShowSoilDialog(false);
              setSoilDialogDims(undefined);
            }}
            initialBedDimensions={soilDialogDims}
          />
        )}

        {showCadastralDialog && (
          <CadastralPlotSearchDialog
            isOpen={showCadastralDialog}
            onClose={() => setShowCadastralDialog(false)}
            language={language}
          />
        )}

        {showBinderDialog && (
          <GardenBinderPrintDialog
            isOpen={showBinderDialog}
            onClose={() => setShowBinderDialog(false)}
            language={language}
          />
        )}
      </React.Suspense>

      <BedInspector
        isOpen={Boolean(selection.selectedEntity)}
        onClose={() => selection.setSelectedEntityId(null)}
        entity={selection.selectedEntity}
        bed={beds.find((b) => b.id === selection.selectedEntity?.id)}
        plants={plants || []}
        sunHeatmap={sunHeatmap}
        solarSeasonId={solarSeasonId}
        solarZoneAbbr={solarDaylightProfile.zoneAbbr}
        onOpenBedDetail={onSelectBedDetail}
        onOpenSoilRecipes={(dims) => {
          setSoilDialogDims(dims);
          setShowSoilDialog(true);
        }}
        onAskAdvisor={onAskAdvisor}
        onRotate={(id, deg) => rotateEntity(id, deg)}
        onToggleLock={(_id) => {
          if (selection.selectedEntity) toggleLayerLock(selection.selectedEntity.layerId || 'structures');
        }}
        onDelete={(id) => {
          deleteEntity(id, true);
          selection.setSelectedEntityId(null);
        }}
        language={language}
      />
    </div>
  );
};
