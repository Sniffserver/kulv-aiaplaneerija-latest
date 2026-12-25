export type GrowingCycleStage =
  | 'planned'
  | 'sown'
  | 'germinated'
  | 'transplanted'
  | 'harvesting'
  | 'completed';

export type GrowingCycleMethod =
  | 'indoor_start'
  | 'direct_sow'
  | 'purchased_seedling';

export type GrowingCycleOutcome =
  | 'harvested'
  | 'did_not_germinate'
  | 'weather'
  | 'pests'
  | 'other';

export interface GrowingCycleStageDates {
  sown?: string;
  germinated?: string;
  transplanted?: string;
  harvesting?: string;
  completed?: string;
}

export interface GrowingCycle {
  id: string;
  plantId: string | null;
  plantName: string;
  plantIcon: string;
  variety: string;
  sowingNumber: number;
  seasonYear: number;
  method: GrowingCycleMethod;
  stage: GrowingCycleStage;
  bedId: string | null;
  bedName: string | null;
  locationNote?: string;
  plannedDate: string; // YYYY-MM-DD (kept distinct from actualDates)
  actualDates: GrowingCycleStageDates;
  outcome?: GrowingCycleOutcome | null;
  outcomeNote?: string;
  notes?: string;
  copiedFromCycleId?: string | null;
  resownFromCycleId?: string | null;
  harvestTotalKg?: number;
  harvestEntriesCount?: number;
  lastHarvestDate?: string | null;
  seedPacketId?: string | null;
  seedlingCount?: number;
  placedSlotIds?: string[];
  createdAt: string;
  updatedAt: string;
}
