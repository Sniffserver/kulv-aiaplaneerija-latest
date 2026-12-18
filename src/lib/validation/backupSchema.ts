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

const botanicalFamilyIdSchema = z.enum([
  'Solanaceae',
  'Brassicaceae',
  'Fabaceae',
  'Apiaceae',
  'Cucurbitaceae',
  'Amaranthaceae',
  'Allioideae',
  'Asteraceae',
  'Other'
]);

const agronomicGuildSchema = z.enum(['heavy_feeder', 'light_feeder', 'nitrogen_fixer', 'cover_crop']);

const point2DSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite()
});

const holesSchema = z.array(z.array(point2DSchema).min(3)).optional();

export const bedGeometrySchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('rectangle'),
    width: z.number().finite().positive(),
    length: z.number().finite().positive(),
    cornerRadiusCm: z.number().finite().min(0).optional(),
    holes: holesSchema
  }),
  z.object({
    type: z.literal('circle'),
    radius: z.number().finite().positive(),
    holes: holesSchema
  }),
  z.object({
    type: z.literal('polygon'),
    points: z.array(point2DSchema).min(3),
    cornerRadiusCm: z.number().finite().min(0).optional(),
    holes: holesSchema
  }),
  z.object({
    type: z.literal('freeform'),
    points: z.array(point2DSchema).min(3),
    cornerRadiusCm: z.number().finite().min(0).optional(),
    holes: holesSchema
  })
]);

const bedMaterialSchema = z.enum(['wood', 'larch', 'stone', 'metal', 'wattle', 'soil', 'polycarbonate', 'glass']);
const accessSideSchema = z.enum(['north', 'east', 'south', 'west']);

const soilLayerSpecSchema = z.object({
  id: z.string().min(1),
  type: z.enum(['logs', 'branches', 'organic', 'cardboard', 'compost', 'topsoil', 'mulch', 'drainage']),
  labelEt: z.string(),
  labelEn: z.string(),
  thicknessCm: z.number().finite().min(0),
  color: z.string()
});

const bedDimensionsSchema = z.object({
  wallHeightCm: z.number().finite().min(0),
  soilDepthCm: z.number().finite().min(0),
  legHeightCm: z.number().finite().min(0).optional(),
  slopeDeg: z.number().finite().optional(),
  elevationDeltaCm: z.number().finite().optional(),
  moundSlopeDeg: z.number().finite().optional(),
  moundProfile: z.enum(['trapezoid', 'dome']).optional()
});

const bedFeaturesSchema = z.object({
  material: bedMaterialSchema.optional(),
  accessSides: z.array(accessSideSchema).optional(),
  irrigationEnabled: z.boolean().optional(),
  irrigationType: z.enum(['drip', 'soaker', 'manual']).optional(),
  coverEnabled: z.boolean().optional(),
  coldFrame: z
    .object({
      lidMaterial: z.enum(['polycarbonate', 'glass', 'acrylic']),
      ventilationState: z.enum(['closed', 'vented', 'open']),
      lidOpenAngleDeg: z.number().finite().min(0).max(180),
      rearHeightCm: z.number().finite().min(0),
      frontHeightCm: z.number().finite().min(0)
    })
    .optional(),
  greenhouseTunnel: z
    .object({
      enclosureType: z.enum(['greenhouse', 'polytunnel', 'fleece']),
      roofVentilation: z.boolean(),
      interiorPathCm: z.number().finite().min(0),
      lightTransmissionPct: z.number().finite().min(0).max(100)
    })
    .optional(),
  terraced: z
    .object({
      slopeDeg: z.number().finite().min(0).max(89),
      elevationDeltaCm: z.number().finite().min(0),
      terraceCount: z.number().int().min(1),
      retainingWallMaterial: bedMaterialSchema,
      waterFlowDirection: accessSideSchema
    })
    .optional(),
  perennial: z
    .object({
      plantingYear: z.number().int().min(1900).max(2200),
      rootZoneRadiusCm: z.number().finite().min(0),
      rootDepthCm: z.number().finite().min(0),
      primaryCrops: z.array(z.string()),
      careNotes: z.string().optional()
    })
    .optional(),
  ground: z
    .object({
      furrowCount: z.number().int().min(1),
      furrowOrientation: z.enum(['lengthwise', 'crosswise']),
      rowSpacingCm: z.number().finite().positive()
    })
    .optional()
});

const rotationCyclePlanSchema = z.object({
  bedId: z.string().min(1),
  cycleLengthYears: z.union([z.literal(3), z.literal(4), z.literal(5)]),
  templateId: z.enum([
    'standard_nordic_4y',
    'solanaceae_break_4y',
    'intensive_greenmanure_3y',
    'permaculture_guild_5y',
    'custom'
  ]),
  templateNameEt: z.string(),
  templateNameEn: z.string(),
  startYear: z.number().int().min(2000).max(2100),
  years: z.array(
    z.object({
      yearOffset: z.number().int().min(0),
      cycleStep: z.number().int().min(1),
      nameEt: z.string(),
      nameEn: z.string(),
      targetFamilies: z.array(botanicalFamilyIdSchema),
      targetGuild: agronomicGuildSchema,
      recommendedCrops: z.array(z.string()),
      soilTreatmentEt: z.string(),
      soilTreatmentEn: z.string(),
      notes: z.string().optional()
    })
  ),
  soilHealthRating: z.number().finite().min(0).max(100).optional()
});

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
  seasonWave: z.enum(['spring', 'summer', 'autumn']).optional(),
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
  rotationPlan: rotationCyclePlanSchema.optional(),
  layoutMode: z.enum(['grid', 'free']).optional(),
  geometry: bedGeometrySchema.optional(),
  structure: z
    .enum(['ground', 'raised', 'tall', 'container', 'mound', 'vertical', 'terraced', 'perennial'])
    .optional(),
  growingMethod: z.enum(['standard', 'no-dig', 'hugelkultur', 'square-foot']).optional(),
  dimensions: bedDimensionsSchema.optional(),
  soilLayers: z.array(soilLayerSpecSchema).optional(),
  features: bedFeaturesSchema.optional()
});

export const taskSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  completed: z.boolean(),
  dueDate: z.string(),
  category: z.enum(['sow', 'water', 'plant', 'feed', 'harvest', 'general']),
  plantId: z.string().nullable().optional(),
  bedId: z.string().nullable().optional(),
  bedName: z.string().nullable().optional(),
  milestoneKey: z.string().nullable().optional(),
  source: z.enum(['manual', 'milestone']).optional(),
  scheduleSource: z.enum(['relative_to_event', 'weather_based', 'user_fixed']).optional(),
  automationRuleId: z.string().nullable().optional(),
  automationRuleVersion: z.string().nullable().optional(),
  automationReason: z.string().nullable().optional(),
  linkedCycleId: z.string().nullable().optional(),
  userEdited: z.boolean().optional(),
  reminderEnabled: z.boolean().optional(),
  reminderTime: z.string().nullable().optional(),
  createdAt: z.string()
});

export const journalEntrySchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  content: z.string(),
  category: z.enum(['observation', 'harvest', 'problem', 'weather']),
  date: z.string(),
  entryType: z.enum(['user_note', 'activity_event']).optional(),
  sourceEventKey: z.string().nullable().optional(),
  sourceActionType: z.string().nullable().optional(),
  linkedCycleId: z.string().nullable().optional(),
  userEdited: z.boolean().optional(),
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

export const customPlantSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  scientificName: z.string().optional(),
  family: z.string().min(1),
  icon: z.string(),
  varieties: z.array(z.string()).optional(),
  optimalSowDateStart: z.string().optional(),
  optimalPlantOutDate: z.string().optional(),
  optimalHarvestDate: z.string().optional(),
  spacingCm: z.number().finite().positive().optional(),
  rowSpacingCm: z.number().finite().positive().optional(),
  depthCm: z.number().finite().min(0).optional(),
  seedDepthCm: z.number().finite().min(0).optional(),
  daysToMaturity: z.number().finite().min(0).optional(),
  daysToHarvest: z.number().finite().min(0).optional(),
  sunNeed: z.enum(['full', 'partial', 'shade']).optional(),
  sunHoursMin: z.number().finite().min(0).max(24).optional(),
  waterNeed: z.enum(['low', 'medium', 'high']).optional(),
  weeksBeforeFrostSowIndoors: z.number().finite().nullable().optional(),
  weeksAfterFrostPlantOut: z.number().finite().nullable().optional(),
  greenhouseShiftWeeks: z.number().finite().nullable().optional(),
  sowIndoorsWeeks: z.number().finite().nullable().optional(),
  transplantWeeks: z.number().finite().nullable().optional(),
  directSowWeeks: z.number().finite().nullable().optional(),
  frostTolerant: z.boolean().optional(),
  category: z.string().optional(),
  companionsGood: z.array(z.string()).optional(),
  companionsBad: z.array(z.string()).optional(),
  companions: z.array(z.string()).optional(),
  enemies: z.array(z.string()).optional(),
  description: z.string().optional(),
  isNordicSuitable: z.boolean().optional(),
  isCustom: z.boolean().optional(),
  nameEn: z.string().optional(),
  hardinessZone: z.string().optional(),
  targetPh: z.string().optional(),
  soilPreference: z.string().optional(),
  botanicalFamilyId: z.string().optional()
});

export const bedSuccessionSlotSchema = z.object({
  id: z.string().min(1),
  bedId: z.string().min(1),
  year: z.number().int().min(2000).max(2100),
  seasonSlot: z.enum(['early_spring', 'main_crop', 'main_summer', 'autumn_late']),
  plantId: z.string().min(1),
  plantName: z.string().min(1),
  plantNameEn: z.string().optional(),
  plantIcon: z.string().optional(),
  variety: z.string().optional(),
  botanicalFamily: botanicalFamilyIdSchema.optional(),
  plantFamily: botanicalFamilyIdSchema.optional(),
  guild: agronomicGuildSchema.optional(),
  sowDate: z.string().optional(),
  transplantDate: z.string().optional(),
  harvestDate: z.string().optional(),
  daysToMaturity: z.number().finite().min(0).optional(),
  startWeek: z.number().int().min(1).max(53).optional(),
  endWeek: z.number().int().min(1).max(53).optional(),
  protectionType: z.enum(['none', 'fleece', 'cold_frame', 'greenhouse']).optional(),
  protection: z.enum(['none', 'fleece', 'cold_frame', 'greenhouse']).optional(),
  notes: z.string().optional()
});

export const bedYearHistoryRecordSchema = z.object({
  bedId: z.string().min(1),
  year: z.number().int().min(2000).max(2100),
  plantings: z.array(
    z.object({
      plantId: z.string().min(1),
      plantName: z.string().min(1),
      plantNameEn: z.string().optional(),
      plantIcon: z.string().optional(),
      family: botanicalFamilyIdSchema.optional(),
      plantFamily: botanicalFamilyIdSchema.optional(),
      guild: agronomicGuildSchema.optional()
    })
  )
});

export const cropRotationBackupSchema = z.object({
  selectedYear: z.number().int().min(2000).max(2100),
  selectedRegion: z.enum(['north_coast', 'central', 'southeast', 'islands']),
  defaultProtection: z.enum(['none', 'fleece', 'cold_frame', 'greenhouse']),
  successionSlots: z.array(bedSuccessionSlotSchema),
  historyRecords: z.array(bedYearHistoryRecordSchema)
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

export const seedPacketSchema = z.object({
  id: z.string().min(1),
  plantId: z.string().optional(),
  cropName: z.string().min(1),
  cropNameEn: z.string().optional(),
  plantIcon: z.string().optional(),
  family: z.string().optional(),
  variety: z.string(),
  brand: z.string().optional(),
  packetsRemaining: z.number().int().min(0),
  seedsPerPacket: z.number().int().min(0),
  purchaseYear: z.number().int().min(1980).max(2100),
  expiryYear: z.number().int().min(1980).max(2120),
  storageLocation: z.string().optional(),
  notes: z.string().optional(),
  updatedAt: z.string()
});

export const shoppingItemCheckStateSchema = z.object({
  checked: z.boolean(),
  quantityOverride: z.number().int().min(0).optional(),
  unitPriceEur: z.number().finite().min(0).optional()
});

export const customShoppingItemSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  category: z.enum(['seeds', 'seedlings', 'soil', 'supplies']),
  quantity: z.number().int().min(1),
  unit: z.string().min(1),
  unitPriceEur: z.number().finite().min(0).optional(),
  checked: z.boolean(),
  notes: z.string().optional()
});

export const seedInventoryBackupSchema = z.object({
  packets: z.array(seedPacketSchema),
  shoppingChecks: z.record(z.string(), shoppingItemCheckStateSchema),
  customItems: z.array(customShoppingItemSchema),
  preferredEstonianStore: z
    .enum(['auto', 'bauhof', 'hortes', 'k-rauta', 'hansaplant', 'bauhaus', 'seemnemaailm'])
    .optional()
});

export const soilCheckRecordSchema = z.object({
  id: z.string().min(1),
  bedId: z.string().min(1),
  date: z.string(),
  ph: z.number().finite().min(3.5).max(8.5),
  texture: z.enum(['sandy', 'sandy_loam', 'loam', 'clay', 'peat', 'compost']),
  moistureFeel: z.enum(['dry', 'balanced', 'waterlogged']),
  organicMatter: z.enum(['low', 'medium', 'rich']),
  notes: z.string().optional()
});

export const compostBatchSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  method: z.enum(['thermocomposter', 'open_bin', 'leaf_mold', 'bokashi']),
  stage: z.enum(['filling', 'active_heating', 'curing', 'ready']),
  startedAt: z.string(),
  lastTurnedAt: z.string().nullable().optional(),
  greenParts: z.number().int().min(0).max(50),
  brownParts: z.number().int().min(0).max(50),
  moistureStatus: z.enum(['dry', 'ideal', 'wet_odorous']),
  materials: z.array(z.string()),
  notes: z.string().optional()
});

export const organicFeedLogSchema = z.object({
  id: z.string().min(1),
  bedId: z.string().min(1),
  fertilizerId: z.string().min(1),
  date: z.string(),
  amountLabel: z.string(),
  notes: z.string().optional()
});

export const soilCareBackupSchema = z.object({
  soilChecks: z.array(soilCheckRecordSchema).max(200),
  compostBatches: z.array(compostBatchSchema).max(30),
  feedLogs: z.array(organicFeedLogSchema).max(300),
  updatedAt: z.string().optional()
});

export const growingCycleStageDatesSchema = z.object({
  sown: z.string().optional(),
  germinated: z.string().optional(),
  transplanted: z.string().optional(),
  harvesting: z.string().optional(),
  completed: z.string().optional()
});

export const growingCycleSchema = z.object({
  id: z.string().min(1),
  plantId: z.string().nullable().optional().default(null),
  plantName: z.string().min(1),
  plantIcon: z.string().default('🌱'),
  variety: z.string().default(''),
  sowingNumber: z.number().int().min(1).max(999),
  seasonYear: z.number().int().min(2000).max(2100),
  method: z.enum(['indoor_start', 'direct_sow', 'purchased_seedling']),
  stage: z.enum(['planned', 'sown', 'germinated', 'transplanted', 'harvesting', 'completed']),
  bedId: z.string().nullable().optional().default(null),
  bedName: z.string().nullable().optional().default(null),
  locationNote: z.string().optional(),
  plannedDate: z.string().min(1),
  actualDates: growingCycleStageDatesSchema.default({}),
  outcome: z.enum(['harvested', 'did_not_germinate', 'weather', 'pests', 'other']).nullable().optional(),
  outcomeNote: z.string().optional(),
  notes: z.string().optional(),
  copiedFromCycleId: z.string().nullable().optional(),
  resownFromCycleId: z.string().nullable().optional(),
  harvestTotalKg: z.number().finite().min(0).optional(),
  harvestEntriesCount: z.number().int().min(0).optional(),
  lastHarvestDate: z.string().nullable().optional(),
  createdAt: z.string(),
  updatedAt: z.string()
});

export const gardenBackupSchema = z.object({
  version: z.string(),
  exportedAt: z.string(),
  appName: z.string(),
  settings: appSettingsSchema,
  beds: z.array(gardenBedSchema),
  journal: z.array(journalEntrySchema),
  tasks: z.array(taskSchema),
  customPlants: z.array(customPlantSchema).optional(),
  yardPlan: z.unknown().optional(),
  cropRotation: cropRotationBackupSchema.optional(),
  microclimateProfile: microclimateBackupSchema.optional(),
  seedInventory: seedInventoryBackupSchema.optional(),
  soilCare: soilCareBackupSchema.optional(),
  growingCycles: z.array(growingCycleSchema).max(500).optional()
});

export function validateGardenBackupObject(parsed: unknown): {
  success: boolean;
  data?: GardenBackup;
  errorMessage?: string;
} {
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
}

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
    return validateGardenBackupObject(parsed);
  } catch {
    return {
      success: false,
      errorMessage: 'Vigane JSON formaat: faili ei õnnestunud lugeda.'
    };
  }
}
