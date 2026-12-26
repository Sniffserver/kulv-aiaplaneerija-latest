import React, { useState, useCallback, useRef } from 'react';
import { GardenEntity, Point2D } from '../../types';
import { EntityPreset } from '../../data/gardenEntityPresets';
import { GardenSpatialIndex } from '../../logic/spatialIndex';
import { BoundarySegmentSnapResult } from '../../logic/cadastralSnapping';
import {
  SnapGuideState,
  EMPTY_SNAP_GUIDE,
  quantizeCoordinate,
  resolveEntitySnap
} from '../../logic/planner/gridSnapping';
import {
  OverlapWarning,
  validateEntityPlacement,
  validateDropPresetPosition
} from '../../logic/planner/geometryValidation';

export type { SnapGuideState };

const MOUSE_DRAG_THRESHOLD_PX = 6;
const TOUCH_DRAG_THRESHOLD_PX = 8;

export interface UseYardCanvasDragParams {
  activeEntities: GardenEntity[];
  spatialIndex: GardenSpatialIndex;
  boundaryPolygon?: Point2D[];
  yardWidth: number;
  yardLength: number;
  zoom: number;
  snapToGrid: boolean;
  bedsLocked?: boolean;
  isLayerVisible: (layerId?: string) => boolean;
  getWorldPoint: (clientX: number, clientY: number) => Point2D | null;
  setSelectedEntityId: (id: string | null) => void;
  moveEntity: (id: string, x: number, y: number) => void;
  onDropPreset?: (preset: EntityPreset, x: number, y: number) => void;
}

export function useYardCanvasDrag({
  activeEntities,
  spatialIndex,
  boundaryPolygon,
  yardWidth,
  yardLength,
  zoom,
  snapToGrid,
  bedsLocked = false,
  isLayerVisible,
  getWorldPoint,
  setSelectedEntityId,
  moveEntity,
  onDropPreset
}: UseYardCanvasDragParams) {
  const [draggedEntityId, setDraggedEntityId] = useState<string | null>(null);
  const [dragPreviewPos, setDragPreviewPos] = useState<{ id: string; x: number; y: number } | null>(null);
  const [dragStartPos, setDragStartPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [entityOrigPos, setEntityOrigPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [activeBoundarySnap, setActiveBoundarySnap] = useState<BoundarySegmentSnapResult | null>(null);
  const [snapGuide, setSnapGuide] = useState<SnapGuideState>(EMPTY_SNAP_GUIDE);
  const [dragOverlapWarning, setDragOverlapWarning] = useState<OverlapWarning | null>(null);
  const [isDragOverCanvas, setIsDragOverCanvas] = useState<boolean>(false);
  const [dropPreviewWorldPos, setDropPreviewWorldPos] = useState<Point2D | null>(null);

  const dragPointerTypeRef = useRef<'mouse' | 'touch'>('mouse');
  const hasCrossedThresholdRef = useRef<boolean>(false);

  const cancelDrag = useCallback(() => {
    hasCrossedThresholdRef.current = false;
    setDraggedEntityId(null);
    setDragPreviewPos(null);
    setActiveBoundarySnap(null);
    setSnapGuide(EMPTY_SNAP_GUIDE);
    setDragOverlapWarning(null);
  }, []);

  const handleEntityMouseDown = useCallback(
    (e: React.MouseEvent, entity: GardenEntity) => {
      e.stopPropagation();
      setSelectedEntityId(entity.id);
      if (entity.locked || bedsLocked) {
        return;
      }

      dragPointerTypeRef.current = 'mouse';
      hasCrossedThresholdRef.current = false;
      setDraggedEntityId(entity.id);
      setDragStartPos({ x: e.clientX, y: e.clientY });
      setEntityOrigPos({ x: entity.x, y: entity.y });
      setDragOverlapWarning(null);
    },
    [setSelectedEntityId, bedsLocked]
  );

  const handleEntityTouchStart = useCallback(
    (e: React.TouchEvent, entity: GardenEntity) => {
      e.stopPropagation();
      if (e.touches.length > 1) {
        cancelDrag();
        return;
      }
      if (e.touches.length === 1) {
        const touch = e.touches[0];
        setSelectedEntityId(entity.id);
        if (!entity.locked && !bedsLocked) {
          dragPointerTypeRef.current = 'touch';
          hasCrossedThresholdRef.current = false;
          setDraggedEntityId(entity.id);
          setDragStartPos({ x: touch.clientX, y: touch.clientY });
          setEntityOrigPos({ x: entity.x, y: entity.y });
          setDragOverlapWarning(null);
        }
      }
    },
    [setSelectedEntityId, cancelDrag, bedsLocked]
  );

  const processDragMove = useCallback(
    (clientX: number, clientY: number) => {
      if (!draggedEntityId) return;

      if (!hasCrossedThresholdRef.current) {
        const threshold =
          dragPointerTypeRef.current === 'touch' ? TOUCH_DRAG_THRESHOLD_PX : MOUSE_DRAG_THRESHOLD_PX;
        const distPx = Math.hypot(clientX - dragStartPos.x, clientY - dragStartPos.y);
        if (distPx < threshold) {
          return;
        }
        hasCrossedThresholdRef.current = true;
      }

      const currentEntity = activeEntities.find((item) => item.id === draggedEntityId);
      if (!currentEntity) return;

      const dxMetres = (clientX - dragStartPos.x) / zoom;
      const dyMetres = (clientY - dragStartPos.y) / zoom;

      const snapResult = resolveEntitySnap({
        entity: currentEntity,
        rawX: entityOrigPos.x + dxMetres,
        rawY: entityOrigPos.y + dyMetres,
        snapToGrid,
        spatialIndex,
        boundaryPolygon
      });

      setSnapGuide(snapResult.snapGuide);
      setActiveBoundarySnap(snapResult.boundarySnap);

      const validation = validateEntityPlacement({
        entity: currentEntity,
        targetX: snapResult.x,
        targetY: snapResult.y,
        yardWidth,
        yardLength,
        spatialIndex,
        boundaryPolygon,
        isLayerVisible
      });

      setDragOverlapWarning(validation.overlapWarning);
      setDragPreviewPos({ id: draggedEntityId, x: validation.x, y: validation.y });
    },
    [
      draggedEntityId,
      activeEntities,
      dragStartPos,
      zoom,
      entityOrigPos,
      snapToGrid,
      spatialIndex,
      boundaryPolygon,
      yardWidth,
      yardLength,
      isLayerVisible
    ]
  );

  const commitDragEnd = useCallback(() => {
    hasCrossedThresholdRef.current = false;
    setActiveBoundarySnap(null);
    if (dragPreviewPos) {
      const currentEntity = activeEntities.find((item) => item.id === dragPreviewPos.id);
      let finalX = snapToGrid ? quantizeCoordinate(dragPreviewPos.x, true) : dragPreviewPos.x;
      let finalY = snapToGrid ? quantizeCoordinate(dragPreviewPos.y, true) : dragPreviewPos.y;

      if (currentEntity) {
        const finalValidation = validateEntityPlacement({
          entity: currentEntity,
          targetX: finalX,
          targetY: finalY,
          yardWidth,
          yardLength,
          spatialIndex,
          boundaryPolygon,
          isLayerVisible
        });
        finalX = finalValidation.x;
        finalY = finalValidation.y;
      }

      moveEntity(dragPreviewPos.id, finalX, finalY);
      setDragPreviewPos(null);
    }
    setDraggedEntityId(null);
    setSnapGuide(EMPTY_SNAP_GUIDE);
    setDragOverlapWarning(null);
  }, [
    dragPreviewPos,
    activeEntities,
    snapToGrid,
    yardWidth,
    yardLength,
    spatialIndex,
    boundaryPolygon,
    isLayerVisible,
    moveEntity
  ]);

  const handleDragOver = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = 'copy';
      }
      setIsDragOverCanvas(true);
      const worldPt = getWorldPoint(e.clientX, e.clientY);
      if (worldPt) {
        const clampedX = Math.max(0, Math.min(yardWidth, quantizeCoordinate(worldPt.x, snapToGrid)));
        const clampedY = Math.max(0, Math.min(yardLength, quantizeCoordinate(worldPt.y, snapToGrid)));
        setDropPreviewWorldPos({ x: clampedX, y: clampedY });
      }
    },
    [getWorldPoint, yardWidth, yardLength, snapToGrid]
  );

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    const related = e.relatedTarget as Node | null;
    if (related && e.currentTarget.contains(related)) {
      return;
    }
    setIsDragOverCanvas(false);
    setDropPreviewWorldPos(null);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragOverCanvas(false);
      setDropPreviewWorldPos(null);
      if (!onDropPreset) return;
      try {
        const presetDataStr = e.dataTransfer.getData('application/json');
        if (!presetDataStr) return;
        const preset: EntityPreset = JSON.parse(presetDataStr);
        const worldPt = getWorldPoint(e.clientX, e.clientY) ?? { x: 0, y: 0 };
        const clamped = validateDropPresetPosition(
          preset,
          worldPt.x,
          worldPt.y,
          yardWidth,
          yardLength,
          snapToGrid
        );
        onDropPreset(preset, clamped.x, clamped.y);
      } catch {
        // Ignore malformed drag payloads
      }
    },
    [onDropPreset, getWorldPoint, yardWidth, yardLength, snapToGrid]
  );

  return {
    draggedEntityId,
    dragPreviewPos,
    snapGuide,
    activeBoundarySnap,
    dragOverlapWarning,
    isDragOverCanvas,
    dropPreviewWorldPos,
    handleEntityMouseDown,
    handleEntityTouchStart,
    processDragMove,
    commitDragEnd,
    cancelDrag,
    handleDragOver,
    handleDragLeave,
    handleDrop
  };
}
