import type { BedPlantingCell, GardenBed, SeasonWave } from '../types';

export interface BedGridDimensions {
  cols: number;
  rows: number;
  totalSlots: number;
}

/**
 * Canonical 50 cm grid dimensions shared across the Bed Detail Drawer,
 * InteractiveGardenCanvas, YardBedsListPanel, and shared garden imports.
 */
export function getBedGridDimensions(
  bed: Pick<GardenBed, 'length' | 'width'>
): BedGridDimensions {
  const safeLength = Number.isFinite(bed.length) && bed.length > 0 ? bed.length : 1.5;
  const safeWidth = Number.isFinite(bed.width) && bed.width > 0 ? bed.width : 1.0;
  const cols = Math.max(3, Math.round(safeLength / 0.5));
  const rows = Math.max(2, Math.round(safeWidth / 0.5));
  return {
    cols,
    rows,
    totalSlots: cols * rows
  };
}

/**
 * Finds the first unoccupied (gridX, gridY) cell within a bed's 50 cm grid bounds.
 * Returns `null` when every slot in the bed (for the requested season wave) is occupied,
 * preventing accidental overwrites of cell (0, 0).
 */
export function findFirstOpenBedSlot(
  bed: Pick<GardenBed, 'length' | 'width'> & { plantings: Pick<BedPlantingCell, 'gridX' | 'gridY' | 'seasonWave'>[] },
  seasonWave?: SeasonWave
): { gridX: number; gridY: number } | null {
  const { cols, rows } = getBedGridDimensions(bed);
  const occupied = new Set<string>();
  for (const cell of bed.plantings || []) {
    if (seasonWave && (cell.seasonWave || 'summer') !== seasonWave) {
      continue;
    }
    occupied.add(`${cell.gridX},${cell.gridY}`);
  }

  for (let gridY = 0; gridY < rows; gridY += 1) {
    for (let gridX = 0; gridX < cols; gridX += 1) {
      if (!occupied.has(`${gridX},${gridY}`)) {
        return { gridX, gridY };
      }
    }
  }
  return null;
}
