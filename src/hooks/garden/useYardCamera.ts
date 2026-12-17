import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Point2D } from '../../types';
import { useYardStore } from '../../stores/yardStore';
import {
  DEFAULT_ZOOM,
  DEFAULT_PAN_OFFSET,
  PanOffset,
  clampZoom,
  zoomInValue,
  zoomOutValue,
  cycleZoomValue,
  getFitViewState,
  getZoomPercentage,
  clientPointToWorld,
  computeCanvasDimensions
} from '../../logic/planner/yardCamera';
import { quantizePoint } from '../../logic/planner/gridSnapping';

export interface UseYardCameraParams {
  svgRef: React.RefObject<SVGSVGElement | null>;
  yardWidth: number;
  yardLength: number;
  snapToGrid: boolean;
}

export interface YardCameraController {
  zoom: number;
  panOffset: PanOffset;
  zoomPercentage: number;
  canvasDimensions: { width: number; height: number };
  setZoom: React.Dispatch<React.SetStateAction<number>>;
  setPanOffset: React.Dispatch<React.SetStateAction<PanOffset>>;
  zoomIn: () => void;
  zoomOut: () => void;
  cycleZoom: () => void;
  fitView: () => void;
  getWorldPoint: (clientX: number, clientY: number) => Point2D | null;
  getSnappedWorldPoint: (clientX: number, clientY: number) => Point2D;
}

export function useYardCamera({
  svgRef,
  yardWidth,
  yardLength,
  snapToGrid
}: UseYardCameraParams): YardCameraController {
  const [zoom, setZoomState] = useState<number>(DEFAULT_ZOOM);
  const [panOffset, setPanOffset] = useState<PanOffset>(DEFAULT_PAN_OFFSET);

  // Sync external store camera requests (e.g. CadastralPlotSearchDialog) into active canvas camera
  useEffect(() => {
    return useYardStore.subscribe((state, prev) => {
      if (state.zoom !== prev.zoom) {
        setZoomState(clampZoom(state.zoom));
      }
      if (state.panOffset.x !== prev.panOffset.x || state.panOffset.y !== prev.panOffset.y) {
        setPanOffset(state.panOffset);
      }
    });
  }, []);

  const setZoom: React.Dispatch<React.SetStateAction<number>> = useCallback((next) => {
    setZoomState((prev) => clampZoom(typeof next === 'function' ? next(prev) : next));
  }, []);

  const zoomIn = useCallback(() => {
    setZoomState((prev) => zoomInValue(prev));
  }, []);

  const zoomOut = useCallback(() => {
    setZoomState((prev) => zoomOutValue(prev));
  }, []);

  const cycleZoom = useCallback(() => {
    setZoomState((prev) => cycleZoomValue(prev));
  }, []);

  const fitView = useCallback(() => {
    const next = getFitViewState();
    setZoomState(next.zoom);
    setPanOffset(next.panOffset);
  }, []);

  const getWorldPoint = useCallback(
    (clientX: number, clientY: number): Point2D | null => {
      if (!svgRef.current) return null;
      const rect = svgRef.current.getBoundingClientRect();
      return clientPointToWorld(clientX, clientY, rect, panOffset, zoom);
    },
    [svgRef, panOffset, zoom]
  );

  const getSnappedWorldPoint = useCallback(
    (clientX: number, clientY: number): Point2D => {
      const worldPt = getWorldPoint(clientX, clientY);
      if (!worldPt) return { x: 0, y: 0 };
      return quantizePoint(worldPt, snapToGrid);
    },
    [getWorldPoint, snapToGrid]
  );

  const canvasDimensions = useMemo(
    () => computeCanvasDimensions(yardWidth, yardLength, zoom, panOffset),
    [yardWidth, yardLength, zoom, panOffset]
  );

  const zoomPercentage = useMemo(() => getZoomPercentage(zoom), [zoom]);

  return {
    zoom,
    panOffset,
    zoomPercentage,
    canvasDimensions,
    setZoom,
    setPanOffset,
    zoomIn,
    zoomOut,
    cycleZoom,
    fitView,
    getWorldPoint,
    getSnappedWorldPoint
  };
}
