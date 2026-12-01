import { z } from 'zod';
import { GardenBackup } from '../../types';

function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  if (/^data:image\/(png|jpeg|jpg|webp|gif|avif);base64,/i.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const bedPlantingCellSchema = z.object({
  id: z.string(),
  bedId: z.string(),
  plantId: z.string(),
  plantName: z.string(),
  plantIcon: z.string(),
  gridX: z.number().int(),
  gridY: z.number().int(),
  year: z.number().int(),
  dateAdded: z.string(),
  xCm: z.number().finite().min(0).optional(),
  yCm: z.number().finite().min(0).optional(),
  placementMode: z.enum(['grid', 'free']).optional(),
  count: z.number().int().positive().optional()
});

export const gardenBedSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  type: z.enum(['raisedBed', 'inGroundBed', 'greenhouse', 'pot']),
  x: z.number().finite(),
  y: z.number().finite(),
  width: z.number().positive(),
  length: z.number().positive(),
  height: z.number().min(0),
  rotation: z.number().min(0).max(360),
  coverType: z.enum(['none', 'greenhouse', 'fleece', 'coldFrame']),
  notes: z.string(),
  plantings: z.array(bedPlantingCellSchema),
  calculatedSunHours: z.number().min(0).max(24),
  layoutMode: z.enum(['grid', 'free']).optional()
});

export const taskSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  completed: z.boolean(),
  dueDate: z.string(),
  category: z.enum(['sow', 'water', 'plant', 'feed', 'harvest', 'general']),
  plantId: z.string().nullable().optional(),
  createdAt: z.string()
});

export const journalEntrySchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  content: z.string(),
  category: z.enum(['observation', 'harvest', 'problem', 'weather']),
  date: z.string(),
  photoUrl: z
    .string()
    .refine(isSafeImageUrl, 'Pildi URL peab olema turvaline (https://, / või data:image/...)')
    .nullable()
    .optional(),
  plantId: z.string().nullable().optional(),
  plantName: z.string().nullable().optional(),
  yieldAmount: z.number().nullable().optional(),
  yieldUnit: z.enum(['kg', 'g', 'tk']).nullable().optional(),
  growthStage: z.string().nullable().optional(),
  growthProgressPct: z.number().nullable().optional(),
  bedId: z.string().nullable().optional(),
  bedName: z.string().nullable().optional(),
  harvestWeightKg: z.number().finite().min(0).nullable().optional(),
  harvestQuality: z.enum(['excellent', 'good', 'fair', 'poor']).nullable().optional()
});

export const appSettingsSchema = z.object({
  locationName: z.string(),
  lat: z.number().finite(),
  lng: z.number().finite(),
  springFrostDate: z.string(),
  autumnFrostDate: z.string(),
  yardWidthM: z.number().positive(),
  yardLengthM: z.number().positive(),
  northAngle: z.number().min(0).max(360),
  themeMode: z.string(),
  soilType: z.enum(['sandy', 'loam', 'clay']).optional(),
  microclimateOffset: z.number().finite().optional(),
  language: z.enum(['et', 'en']).optional(),
  nordicRegion: z.enum(['north_coast', 'central', 'southeast', 'islands']).optional(),
  advancedMode: z.boolean().optional()
});

export const cropRotationBackupSchema = z.object({
  selectedYear: z.number().int().min(2000).max(2100),
  selectedRegion: z.enum(['north_coast', 'central', 'southeast', 'islands']),
  defaultProtection: z.enum(['none', 'fleece', 'cold_frame', 'greenhouse']),
  successionSlots: z.array(z.any()),
  historyRecords: z.array(z.any())
});

export const microclimateSampleSchema = z.object({
  id: z.string(),
  date: z.string(),
  forecastMin: z.number().finite(),
  measuredMin: z.number().finite(),
  offset: z.number().finite(),
  environment: z.enum(['open_bed', 'greenhouse', 'cold_frame'])
});

export const microclimateBackupSchema = z.object({
  name: z.string(),
  averageNightOffset: z.number().finite(),
  terrainClassification: z.enum(['frost_pocket', 'standard', 'sheltered', 'greenhouse']),
  description: z.string(),
  samplesCount: z.number().int().min(0),
  lastCalibratedDate: z.string().optional(),
  samples: z.array(microclimateSampleSchema).optional(),
  dataProvenance: z.enum(['uncalibrated_default', 'user_measured']).optional(),
  greenhouseSamplesCount: z.number().int().min(0).optional(),
  greenhouseAverageNightOffset: z.number().finite().nullable().optional()
});

export const gardenBackupSchema = z.object({
  version: z.string(),
  exportedAt: z.string(),
  appName: z.string(),
  settings: appSettingsSchema,
  beds: z.array(gardenBedSchema),
  journal: z.array(journalEntrySchema),
  tasks: z.array(taskSchema),
  customPlants: z.array(z.any()).optional(),
  yardPlan: z.unknown().optional(),
  cropRotation: cropRotationBackupSchema.optional(),
  microclimateProfile: microclimateBackupSchema.optional()
});

export function validateGardenBackup(jsonString: string): {
  success: boolean;
  data?: GardenBackup;
  errorMessage?: string;
} {
  // Security guardrail: Enforce 5 MB maximum size limit to prevent memory exhaustion
  if (!jsonString || jsonString.length > 5 * 1024 * 1024) {
    return {
      success: false,
      errorMessage: !jsonString ? 'Tühi fail.' : 'Varukoopia faili suurus ületab lubatud 5 MB limiidi.'
    };
  }

  try {
    const parsed = JSON.parse(jsonString);
    const result = gardenBackupSchema.safeParse(parsed);
    if (result.success) {
      return { success: true, data: result.data as GardenBackup };
    }
    const firstIssue = result.error.issues[0];
    const path = firstIssue.path.join('.');
    return {
      success: false,
      errorMessage: `Varukoopia valideerimistõrge (${path}): ${firstIssue.message}`
    };
  } catch (err) {
    return {
      success: false,
      errorMessage: 'Vigane JSON formaat: faili ei õnnestunud lugeda.'
    };
  }
}
