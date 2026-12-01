import { Point2D } from '../../types';

export interface PanOffset {
  x: number;
  y: number;
}

export interface CameraViewportState {
  zoom: number;
  panOffset: PanOffset;
}

export interface PinchGestureSnapshot {
  initialPinchDist: number;
  initialZoom: number;
  initialPan: PanOffset;
  initialMidpoint: Point2D;
}

export const MIN_ZOOM = 12;
export const MAX_ZOOM = 56;
export const DEFAULT_ZOOM = 24;
export const ZOOM_STEP = 4;

export const DEFAULT_PAN_OFFSET: PanOffset = { x: 40, y: 40 };
export const FIT_VIEW_ZOOM = 22;
export const FIT_VIEW_PAN: PanOffset = { x: 30, y: 30 };

export const MIN_CANVAS_WIDTH_PX = 800;
export const MIN_CANVAS_HEIGHT_PX = 600;

/**
 * Clamps zoom pixels-per-metre into the unified planner range [MIN_ZOOM, MAX_ZOOM].
 */
export function clampZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return DEFAULT_ZOOM;
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom));
}

export function zoomInValue(zoom: number, step: number = ZOOM_STEP): number {
  return clampZoom(zoom + step);
}

export function zoomOutValue(zoom: number, step: number = ZOOM_STEP): number {
  return clampZoom(zoom - step);
}

/**
 * Cycles through quick zoom presets: 100% (24) -> 150% (36) -> 200% (48) -> 75% (18).
 */
export function cycleZoomValue(zoom: number): number {
  if (zoom <= 20) return 24;
  if (zoom <= 28) return 36;
  if (zoom <= 40) return 48;
  return 18;
}

export function getFitViewState(): CameraViewportState {
  return {
    zoom: FIT_VIEW_ZOOM,
    panOffset: { ...FIT_VIEW_PAN }
  };
}

export function getZoomPercentage(zoom: number): number {
  return Math.round((zoom / DEFAULT_ZOOM) * 100);
}

/**
 * Converts browser client coordinates into continuous world metres relative to the SVG origin.
 */
export function clientPointToWorld(
  clientX: number,
  clientY: number,
  rect: Pick<DOMRect, 'left' | 'top'>,
  panOffset: PanOffset,
  zoom: number
): Point2D {
  const safeZoom = zoom > 0 ? zoom : DEFAULT_ZOOM;
  return {
    x: (clientX - rect.left - panOffset.x) / safeZoom,
    y: (clientY - rect.top - panOffset.y) / safeZoom
  };
}

/**
 * Converts world metres to SVG-local screen pixels (including pan offset).
 */
export function worldPointToScreen(
  worldX: number,
  worldY: number,
  panOffset: PanOffset,
  zoom: number
): Point2D {
  return {
    x: worldX * zoom + panOffset.x,
    y: worldY * zoom + panOffset.y
  };
}

/**
 * Computes minimum SVG viewport width and height in pixels for the yard at the current camera state.
 */
export function computeCanvasDimensions(
  yardWidth: number,
  yardLength: number,
  zoom: number,
  panOffset: PanOffset
): { width: number; height: number } {
  return {
    width: Math.max(MIN_CANVAS_WIDTH_PX, yardWidth * zoom + panOffset.x * 2),
    height: Math.max(MIN_CANVAS_HEIGHT_PX, yardLength * zoom + panOffset.y * 2)
  };
}

/**
 * Computes the next zoom and panOffset during a two-finger pinch gesture.
 */
export function computePinchTransform(
  snapshot: PinchGestureSnapshot,
  currentDist: number,
  currentMidpoint: Point2D
): CameraViewportState {
  const safeInitialDist = Math.max(10, snapshot.initialPinchDist);
  const scale = currentDist / safeInitialDist;
  const nextZoom = clampZoom(Math.round(snapshot.initialZoom * scale));
  const dMidX = currentMidpoint.x - snapshot.initialMidpoint.x;
  const dMidY = currentMidpoint.y - snapshot.initialMidpoint.y;

  return {
    zoom: nextZoom,
    panOffset: {
      x: Math.round(snapshot.initialPan.x + dMidX),
      y: Math.round(snapshot.initialPan.y + dMidY)
    }
  };
}

/**
 * Computes the next panOffset during a single-finger canvas pan gesture.
 */
export function computePanTransform(
  initialPan: PanOffset,
  startClient: Point2D,
  currentClient: Point2D
): PanOffset {
  return {
    x: Math.round(initialPan.x + (currentClient.x - startClient.x)),
    y: Math.round(initialPan.y + (currentClient.y - startClient.y))
  };
}
