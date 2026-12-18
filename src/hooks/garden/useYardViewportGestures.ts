import React, { useRef, useCallback } from 'react';
import {
  DEFAULT_ZOOM,
  DEFAULT_PAN_OFFSET,
  PanOffset,
  computePinchTransform,
  computePanTransform
} from '../../logic/planner/yardCamera';

export interface UseYardViewportGesturesParams {
  zoom: number;
  panOffset: PanOffset;
  setZoom: React.Dispatch<React.SetStateAction<number>>;
  setPanOffset: React.Dispatch<React.SetStateAction<PanOffset>>;
  isDraggingEntity: boolean;
  onCancelEntityDrag: () => void;
  onEntityTouchDragMove: (clientX: number, clientY: number) => void;
  onEntityTouchDragEnd: () => void;
}

interface TouchGestureState {
  isPinching: boolean;
  initialPinchDist: number;
  initialZoom: number;
  initialPan: PanOffset;
  initialMidpoint: { x: number; y: number };
  touchStartPos: { x: number; y: number };
  isPanningCanvas: boolean;
}

const INTERACTIVE_CONTROL_SELECTOR = [
  '[data-canvas-control="true"]',
  'button',
  'input',
  'select',
  'textarea',
  'a',
  '[role="dialog"]',
  '[role="region"]',
  '[role="toolbar"]',
  '.companion-inspector-panel',
  '.companion-legend-widget',
  '.bed-companion-floating-badge'
].join(',');

export function isInteractiveControlTarget(target: EventTarget | null): boolean {
  if (!target || typeof (target as Element).closest !== 'function') {
    return false;
  }
  return Boolean((target as Element).closest(INTERACTIVE_CONTROL_SELECTOR));
}

export function useYardViewportGestures({
  zoom,
  panOffset,
  setZoom,
  setPanOffset,
  isDraggingEntity,
  onCancelEntityDrag,
  onEntityTouchDragMove,
  onEntityTouchDragEnd
}: UseYardViewportGesturesParams) {
  const touchStateRef = useRef<TouchGestureState>({
    isPinching: false,
    initialPinchDist: 0,
    initialZoom: DEFAULT_ZOOM,
    initialPan: { ...DEFAULT_PAN_OFFSET },
    initialMidpoint: { x: 0, y: 0 },
    touchStartPos: { x: 0, y: 0 },
    isPanningCanvas: false
  });

  const handleCanvasTouchStart = useCallback(
    (e: React.TouchEvent) => {
      // Never hijack touches originating inside HUD buttons, panels, legends, or inspectors
      if (isInteractiveControlTarget(e.target)) {
        touchStateRef.current.isPanningCanvas = false;
        touchStateRef.current.isPinching = false;
        return;
      }

      if (e.touches.length === 2) {
        const t0 = e.touches[0];
        const t1 = e.touches[1];
        const dist = Math.hypot(t0.clientX - t1.clientX, t0.clientY - t1.clientY);
        const midX = (t0.clientX + t1.clientX) / 2;
        const midY = (t0.clientY + t1.clientY) / 2;

        if (isDraggingEntity) {
          onCancelEntityDrag();
        }

        touchStateRef.current = {
          isPinching: true,
          initialPinchDist: Math.max(10, dist),
          initialZoom: zoom,
          initialPan: { ...panOffset },
          initialMidpoint: { x: midX, y: midY },
          touchStartPos: { x: midX, y: midY },
          isPanningCanvas: false
        };
      } else if (e.touches.length === 1 && !isDraggingEntity) {
        const touch = e.touches[0];
        touchStateRef.current.isPanningCanvas = true;
        touchStateRef.current.touchStartPos = { x: touch.clientX, y: touch.clientY };
        touchStateRef.current.initialPan = { ...panOffset };
      }
    },
    [isDraggingEntity, onCancelEntityDrag, zoom, panOffset]
  );

  const handleCanvasTouchMove = useCallback(
    (e: React.TouchEvent) => {
      if (e.touches.length === 2 && touchStateRef.current.isPinching) {
        if (e.cancelable) e.preventDefault();
        const t0 = e.touches[0];
        const t1 = e.touches[1];
        const currentDist = Math.hypot(t0.clientX - t1.clientX, t0.clientY - t1.clientY);
        const currentMidpoint = {
          x: (t0.clientX + t1.clientX) / 2,
          y: (t0.clientY + t1.clientY) / 2
        };

        const nextViewport = computePinchTransform(
          {
            initialPinchDist: touchStateRef.current.initialPinchDist,
            initialZoom: touchStateRef.current.initialZoom,
            initialPan: touchStateRef.current.initialPan,
            initialMidpoint: touchStateRef.current.initialMidpoint
          },
          currentDist,
          currentMidpoint
        );

        setZoom(nextViewport.zoom);
        setPanOffset(nextViewport.panOffset);
      } else if (e.touches.length === 1) {
        const touch = e.touches[0];
        if (isDraggingEntity) {
          if (e.cancelable) e.preventDefault();
          onEntityTouchDragMove(touch.clientX, touch.clientY);
        } else if (touchStateRef.current.isPanningCanvas) {
          if (e.cancelable) e.preventDefault();
          const nextPan = computePanTransform(
            touchStateRef.current.initialPan,
            touchStateRef.current.touchStartPos,
            { x: touch.clientX, y: touch.clientY }
          );
          setPanOffset(nextPan);
        }
      }
    },
    [isDraggingEntity, onEntityTouchDragMove, setPanOffset, setZoom]
  );

  const handleCanvasTouchEnd = useCallback(
    (e: React.TouchEvent) => {
      if (e.touches.length === 0) {
        touchStateRef.current.isPinching = false;
        touchStateRef.current.isPanningCanvas = false;
        if (isDraggingEntity) {
          onEntityTouchDragEnd();
        }
      } else if (e.touches.length === 1 && touchStateRef.current.isPinching) {
        touchStateRef.current.isPinching = false;
      }
    },
    [isDraggingEntity, onEntityTouchDragEnd]
  );

  const handleCanvasTouchCancel = useCallback(() => {
    touchStateRef.current.isPinching = false;
    touchStateRef.current.isPanningCanvas = false;
    if (isDraggingEntity) {
      onCancelEntityDrag();
    }
  }, [isDraggingEntity, onCancelEntityDrag]);

  return {
    handleCanvasTouchStart,
    handleCanvasTouchMove,
    handleCanvasTouchEnd,
    handleCanvasTouchCancel
  };
}
