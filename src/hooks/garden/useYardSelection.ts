import { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { GardenEntity, Point2D } from '../../types';
import { GardenSpatialIndex } from '../../logic/spatialIndex';
import { SunExposureHeatmap } from '../../logic/solarEngine';

export interface HoveredHeatmapCell {
  x: number;
  y: number;
  sunHours: number;
}

export interface UseYardSelectionParams {
  activeEntities: GardenEntity[];
  spatialIndex: GardenSpatialIndex;
  yardWidth: number;
  yardLength: number;
  isLayerVisible: (layerId?: string) => boolean;
  showSunHeatmap: boolean;
  sunHeatmap: SunExposureHeatmap | null;
  onSyncStoreSelectedId: (id: string | null) => void;
}

export function useYardSelection({
  activeEntities,
  spatialIndex,
  yardWidth,
  yardLength,
  isLayerVisible,
  showSunHeatmap,
  sunHeatmap,
  onSyncStoreSelectedId
}: UseYardSelectionParams) {
  const [selectedEntityId, setSelectedEntityId] = useState<string | null>(null);
  const [hoveredEntityId, setHoveredEntityId] = useState<string | null>(null);
  const [hoveredHeatmapCell, setHoveredHeatmapCell] = useState<HoveredHeatmapCell | null>(null);

  useEffect(() => {
    onSyncStoreSelectedId(selectedEntityId);
  }, [selectedEntityId, onSyncStoreSelectedId]);

  const selectedEntity = useMemo(
    () => activeEntities.find((e) => e.id === selectedEntityId) || null,
    [activeEntities, selectedEntityId]
  );

  const lastHoveredCellKeyRef = useRef<string | null>(null);

  const updateHoverFromWorldPoint = useCallback(
    (worldPt: Point2D | null) => {
      if (!worldPt) return;

      const hits = spatialIndex.searchPoint(worldPt.x, worldPt.y, 0.35);
      const topHit = hits.find((h) => isLayerVisible(h.layerId));
      setHoveredEntityId(topHit ? topHit.id : null);

      if (
        showSunHeatmap &&
        sunHeatmap &&
        worldPt.x >= 0 &&
        worldPt.x <= yardWidth &&
        worldPt.y >= 0 &&
        worldPt.y <= yardLength
      ) {
        const col = Math.min(sunHeatmap.cols - 1, Math.max(0, Math.floor(worldPt.x / sunHeatmap.cellSizeM)));
        const row = Math.min(sunHeatmap.rows - 1, Math.max(0, Math.floor(worldPt.y / sunHeatmap.cellSizeM)));
        const cellKey = `${row}:${col}`;
        if (lastHoveredCellKeyRef.current !== cellKey) {
          lastHoveredCellKeyRef.current = cellKey;
          const cell = sunHeatmap.cells[row * sunHeatmap.cols + col];
          setHoveredHeatmapCell(cell ? { x: worldPt.x, y: worldPt.y, sunHours: cell.sunHours } : null);
        }
      } else if (lastHoveredCellKeyRef.current !== null) {
        lastHoveredCellKeyRef.current = null;
        setHoveredHeatmapCell(null);
      }
    },
    [spatialIndex, isLayerVisible, showSunHeatmap, sunHeatmap, yardWidth, yardLength]
  );

  const clearHover = useCallback(() => {
    setHoveredEntityId(null);
    if (lastHoveredCellKeyRef.current !== null) {
      lastHoveredCellKeyRef.current = null;
      setHoveredHeatmapCell(null);
    }
  }, []);

  return {
    selectedEntityId,
    setSelectedEntityId,
    selectedEntity,
    hoveredEntityId,
    setHoveredEntityId,
    hoveredHeatmapCell,
    setHoveredHeatmapCell,
    updateHoverFromWorldPoint,
    clearHover
  };
}
