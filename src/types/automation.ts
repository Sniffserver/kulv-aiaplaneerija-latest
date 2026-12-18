import type { GardenBed, GrowingCycle, GrowingCycleOutcome, JournalEntry, Plant, Task, WeatherInfo } from './index';

export type ScheduleSource = 'relative_to_event' | 'weather_based' | 'user_fixed';

export type JournalEntryType = 'user_note' | 'activity_event';

export type SensorQualityStatus = 'fresh' | 'stale' | 'missing' | 'invalid';

export interface SensorReading {
  id: string;
  metric: 'soil_moisture' | 'soil_temp' | 'air_temp' | 'rainfall';
  value: number | null;
  unit: string;
  measuredAt: string | null; // ISO timestamp
  source: string;
  locationId: string | null;
  locationName?: string | null;
  qualityStatus?: SensorQualityStatus;
  maxAgeMinutes?: number;
}

export interface EvaluatedSensorReading extends SensorReading {
  qualityStatus: SensorQualityStatus;
  ageMinutes: number | null;
  isUsableForAutomation: boolean;
  statusLabelEt: string;
  statusLabelEn: string;
}

export interface OutOfBoundsPlantingInfo {
  plantingId: string;
  plantId: string;
  plantName: string;
  plantIcon: string;
  reasonEt: string;
  reasonEn: string;
}

export interface BedResizeImpactReport {
  bedId: string;
  bedName: string;
  prevWidthM: number;
  prevLengthM: number;
  nextWidthM: number;
  nextLengthM: number;
  prevAreaM2: number;
  nextAreaM2: number;
  prevSoilLiters: number;
  nextSoilLiters: number;
  outOfBoundsPlantings: OutOfBoundsPlantingInfo[];
  summaryEt: string;
  summaryEn: string;
  occurredAt: string;
}

export type AutomationStatus = 'applied' | 'suggested' | 'skipped' | 'failed';

export type GardenEventType =
  | 'sowing.recorded'
  | 'germination.recorded'
  | 'transplant.recorded'
  | 'harvest.recorded'
  | 'cycle.closed'
  | 'bed.dimensions.changed'
  | 'weather.updated'
  | 'watering.recorded'
  | 'app.opened';

export interface AutomationResult {
  id: string;
  ruleId: string;
  ruleVersion: string;
  sourceEventId: string;
  sourceEventType: GardenEventType;
  entityId: string;
  entityLabel?: string;
  explanation: string;
  explanationEn?: string;
  status: AutomationStatus;
  occurredAt: string;
}

export type GardenEvent =
  | {
      id: string;
      type: 'sowing.recorded';
      occurredAt: string;
      cycleId: string;
      actualDate: string;
      isDateCorrection?: boolean;
    }
  | {
      id: string;
      type: 'germination.recorded';
      occurredAt: string;
      cycleId: string;
      actualDate: string;
      isDateCorrection?: boolean;
    }
  | {
      id: string;
      type: 'transplant.recorded';
      occurredAt: string;
      cycleId: string;
      actualDate: string;
      bedId?: string | null;
      bedName?: string | null;
      isDateCorrection?: boolean;
    }
  | {
      id: string;
      type: 'harvest.recorded';
      occurredAt: string;
      entryId: string;
      date: string;
      plantId?: string | null;
      plantName?: string | null;
      bedId?: string | null;
      bedName?: string | null;
      linkedCycleId?: string | null;
      weightKg: number;
    }
  | {
      id: string;
      type: 'cycle.closed';
      occurredAt: string;
      cycleId: string;
      outcome: GrowingCycleOutcome;
      closedDate: string;
      outcomeNote?: string;
    }
  | {
      id: string;
      type: 'bed.dimensions.changed';
      occurredAt: string;
      prevBed: GardenBed;
      nextBed: GardenBed;
    }
  | {
      id: string;
      type: 'weather.updated';
      occurredAt: string;
      weather: WeatherInfo;
      todayIso: string;
    }
  | {
      id: string;
      type: 'watering.recorded';
      occurredAt: string;
      date: string;
      timeLabel?: string;
      bedId?: string | null;
      bedName?: string | null;
      bedsCount: number;
      plantingsCount: number;
      soilType?: 'sandy' | 'loam' | 'clay';
      weather?: WeatherInfo | null;
      sensorReading?: SensorReading | null;
    }
  | {
      id: string;
      type: 'app.opened';
      occurredAt: string;
      todayIso: string;
      weather?: WeatherInfo | null;
    };

export interface AutomationDomainState {
  beds: GardenBed[];
  tasks: Task[];
  journal: JournalEntry[];
  growingCycles: GrowingCycle[];
  plants: Plant[];
  language?: 'et' | 'en';
  createId?: (prefix: string) => string;
}

export interface TaskReconciliationSummary {
  overdueUserTasksCount: number;
  retiredExpiredWeatherCount: number;
  mergedDuplicatesCount: number;
  retiredClosedCycleCount: number;
}

export interface AutomationDispatchOutput {
  tasks: Task[];
  journal: JournalEntry[];
  growingCycles: GrowingCycle[];
  results: AutomationResult[];
  bedResizeImpact?: BedResizeImpactReport | null;
  reconciliation?: TaskReconciliationSummary | null;
}
