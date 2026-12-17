/**
 * Shared TypeScript contracts for KÜLV's AI Pest & Plant Disease Photo Diagnosis (Plant Clinic).
 * Strictly free of server-only SDK imports so both Express and the React client can share types safely.
 */

export type DiagnosisImageMimeType = 'image/jpeg' | 'image/png' | 'image/webp';

export type DiagnosisStatus = 'diagnosed' | 'healthy' | 'unclear_photo';

export type DiagnosisCategory =
  | 'fungal'
  | 'pest'
  | 'bacterial'
  | 'viral'
  | 'nutrient_deficiency'
  | 'abiotic_stress'
  | 'healthy'
  | 'unclear';

export type DiagnosisSeverity = 'low' | 'moderate' | 'high' | 'urgent';

export type DiagnosisConfidence = 'high' | 'medium' | 'low';

export type BedEnvironmentContext = 'open_bed' | 'greenhouse' | 'indoor_seedling' | 'unknown';

export interface PlantDiagnosisRequest {
  imageBase64: string;
  mimeType: DiagnosisImageMimeType;
  language: 'et' | 'en';
  plantName?: string;
  bedName?: string;
  bedEnvironment?: BedEnvironmentContext;
  symptomsNote?: string;
  seasonMonth?: string;
}

export interface OrganicTreatmentStep {
  title: string;
  instructions: string;
  timing: string;
}

export interface DiagnosisRecommendedTask {
  title: string;
  category: 'general' | 'water' | 'feed';
  dueInDays: number;
}

export interface PlantDiagnosisResult {
  status: DiagnosisStatus;
  conditionName: string;
  scientificName?: string;
  category: DiagnosisCategory;
  severity: DiagnosisSeverity;
  confidence: DiagnosisConfidence;
  summary: string;
  observedSigns: string[];
  differentialCauses: string[];
  organicTreatments: OrganicTreatmentStep[];
  preventionAndRotationNote: string;
  safetyNote?: string;
  recommendedTask?: DiagnosisRecommendedTask;
  analyzedAt: string;
}

export interface PlantClinicQuotaSnapshot {
  plan: 'free' | 'pro';
  used: number;
  limit: number;
  remaining: number;
  monthKey: string;
  resetAt: string;
}

export interface PlantDiagnosisApiError {
  error: string;
  code?:
    | 'INVALID_INPUT'
    | 'AUTH_REQUIRED'
    | 'INVALID_AUTH_TOKEN'
    | 'API_KEY_MISSING'
    | 'API_KEY_INVALID'
    | 'QUOTA_EXCEEDED'
    | 'CLINIC_QUOTA_EXCEEDED'
    | 'UPSTREAM_ERROR'
    | 'TIMEOUT'
    | 'RATE_LIMITED';
  retryAfterSeconds?: number;
  quota?: PlantClinicQuotaSnapshot;
}
