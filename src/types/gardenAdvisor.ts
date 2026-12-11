export type AdvisorTaskCategory = 'sow' | 'water' | 'feed' | 'plant' | 'harvest' | 'general';

export interface GardenAdvisorBedContext {
  name: string;
  environment?: 'open_bed' | 'greenhouse' | 'raised_bed' | 'container';
  crops: string[];
}

export interface GardenAdvisorRequest {
  question: string;
  language: 'et' | 'en';
  locationName?: string;
  seasonMonth?: string;
  weatherSummary?: string;
  frostWarning?: string;
  beds?: GardenAdvisorBedContext[];
  recentHarvests?: string[];
}

export interface GardenAdvisorAction {
  title: string;
  rationale: string;
  category: AdvisorTaskCategory;
  dueInDays: number;
  bedName?: string;
}

export interface GardenAdvisorResponse {
  summary: string;
  actions: GardenAdvisorAction[];
  cautions: string[];
  followUpSuggestions: string[];
  analyzedAt: string;
}

export type GardenAdvisorErrorCode =
  | 'INVALID_INPUT'
  | 'API_KEY_MISSING'
  | 'API_KEY_INVALID'
  | 'QUOTA_EXCEEDED'
  | 'RATE_LIMITED'
  | 'TIMEOUT'
  | 'UPSTREAM_ERROR'
  | 'NETWORK_ERROR';
