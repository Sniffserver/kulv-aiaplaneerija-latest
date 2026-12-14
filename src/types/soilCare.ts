export type EstonianSoilTexture =
  | 'sandy'
  | 'sandy_loam'
  | 'loam'
  | 'clay'
  | 'peat'
  | 'compost';

export type SoilMoistureFeel = 'dry' | 'balanced' | 'waterlogged';

export type SoilOrganicMatterLevel = 'low' | 'medium' | 'rich';

export interface SoilCheckRecord {
  id: string;
  bedId: string;
  date: string; // YYYY-MM-DD
  ph: number; // 3.5 - 8.5
  texture: EstonianSoilTexture;
  moistureFeel: SoilMoistureFeel;
  organicMatter: SoilOrganicMatterLevel;
  notes?: string;
}

export type CompostMethod = 'thermocomposter' | 'open_bin' | 'leaf_mold' | 'bokashi';

export type CompostStage = 'filling' | 'active_heating' | 'curing' | 'ready';

export type CompostMoistureStatus = 'dry' | 'ideal' | 'wet_odorous';

export interface CompostBatch {
  id: string;
  name: string;
  method: CompostMethod;
  stage: CompostStage;
  startedAt: string; // YYYY-MM-DD
  lastTurnedAt?: string | null; // YYYY-MM-DD
  greenParts: number; // 0 - 50
  brownParts: number; // 0 - 50
  moistureStatus: CompostMoistureStatus;
  materials: string[]; // IDs from ESTONIAN_COMPOST_MATERIALS
  notes?: string;
}

export interface OrganicFeedLog {
  id: string;
  bedId: string;
  fertilizerId: string;
  date: string; // YYYY-MM-DD
  amountLabel: string;
  notes?: string;
}

export interface SoilCareSnapshot {
  soilChecks: SoilCheckRecord[];
  compostBatches: CompostBatch[];
  feedLogs: OrganicFeedLog[];
  updatedAt: string;
}
