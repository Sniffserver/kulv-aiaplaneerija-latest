import { RotationCyclePlan } from './rotation';
import type {
  BedGeometry,
  BedStructure,
  GrowingMethod,
  BedDimensions,
  SoilLayerSpec,
  BedFeatures
} from './bedArchitecture';
export * from './rotation';
export * from './bedArchitecture';
export * from './seedInventory';
export * from './soilCare';
export * from './growingCycle';
export * from './automation';

export type ColorPalette = 'meadow' | 'kulv' | 'gruvbox' | 'catppuccin';

export interface Plant {
  id: string;
  name: string;
  scientificName: string;
  family: string;
  icon: string;
  varieties: string[];
  optimalSowDateStart: string; // e.g. "03-15" (MM-DD)
  optimalPlantOutDate: string; // e.g. "05-20"
  optimalHarvestDate: string; // e.g. "08-10"
  spacingCm: number;
  rowSpacingCm: number;
  depthCm: number;
  daysToMaturity: number;
  daysToHarvest?: number;
  sunNeed: 'full' | 'partial' | 'shade';
  sunHoursMin: number;
  waterNeed: 'low' | 'medium' | 'high';
  weeksBeforeFrostSowIndoors: number | null;
  weeksAfterFrostPlantOut: number | null;
  greenhouseShiftWeeks: number | null;
  prickOutDaysAfterSow?: number | null;
  isGreenhouseCrop?: boolean;
  isMedicinalHerb?: boolean;
  companionsGood: string[];
  companionsBad: string[];
  description: string;
  isNordicSuitable: boolean;
  isCustom?: boolean;
  nameEn?: string;
  hardinessZone?: string;
  targetPh?: string;
  soilPreference?: string;
  botanicalFamilyId?: string;
}

export type BedLayoutMode = 'grid' | 'free';
export type HarvestQuality = 'excellent' | 'good' | 'fair' | 'poor';
export type SeasonWave = 'spring' | 'summer' | 'autumn';
export type SeasonWaveFilter = 'all' | SeasonWave;

export interface BedPlantingMeta {
  varietyName?: string;
  seedPacketId?: string;
  growingCycleId?: string;
}

export interface BedPlantingCell {
  id: string;
  bedId: string;
  plantId: string;
  plantName: string;
  plantIcon: string;
  varietyName?: string;
  seedPacketId?: string;
  growingCycleId?: string;
  gridX: number;
  gridY: number;
  year: number;
  dateAdded: string;
  xCm?: number;
  yCm?: number;
  placementMode?: BedLayoutMode;
  seasonWave?: SeasonWave;
  count?: number;
}

export interface Point2D {
  x: number; // in metres
  y: number; // in metres
}

export type EntityCategory =
  | 'bed' // Raised beds, in-ground beds, greenhouse beds, pots
  | 'structure' // Houses, sheds, saunas, greenhouses, pergolas, terraces, compost bins
  | 'tree' // Fruit trees, deciduous trees, conifers
  | 'shrub' // Berry bushes, ornamental shrubs, roses
  | 'hedge' // Hedges, boundary fences, stone walls
  | 'path' // Stone paths, gravel walkways, wooden decking, lawn paths
  | 'water' // Ponds, water basins, rain barrels, drainage swales
  | 'furniture'; // Benches, outdoor dining, swings, fire pits

export interface GardenEntity {
  id: string;
  name: string;
  category: EntityCategory;
  subType: string; // e.g. 'raisedBed', 'greenhouse', 'apple_tree', 'dwelling_house', 'gravel_path', 'pond'
  icon?: string;

  // Spatial location in world coordinates (metres from yard origin)
  x: number;
  y: number;
  elevationM?: number; // Elevation from ground level (for terrace pots, raised platforms)
  rotation: number; // Degrees clockwise (0 - 360°) around centre

  // Dimensions & Shape (metres) - metric 2D geometry contract
  shapeType: 'rectangle' | 'circle' | 'polygon' | 'polyline';
  width: number; // Width in metres
  length: number; // Length in metres
  heightM: number; // Physical height in metres (used for solar shadow & heatmap calculations)

  // Custom boundary vertices for irregular shapes
  customPolygon?: Point2D[];
  pathPoints?: Point2D[]; // For pathways / fences
  pathWidthM?: number; // Width of path or hedge

  // Physics & Optical properties (for solar shadows & sun-exposure heatmap)
  shadowCasting: boolean;
  foliageOpacity?: number; // 0.0 - 1.0 (light attenuation through tree crowns)
  materialType?: string; // 'wood' | 'glass' | 'stone' | 'foliage' | 'metal' | 'water' | 'soil'
  color?: string; // 2D schematic color fallback

  // Association with garden bed & planting data (when category === 'bed')
  bedData?: {
    type: 'raisedBed' | 'inGroundBed' | 'greenhouse' | 'pot';
    coverType: 'none' | 'greenhouse' | 'fleece' | 'coldFrame';
    plantings: BedPlantingCell[];
    calculatedSunHours: number;
    notes?: string;
    rotationPlan?: RotationCyclePlan;
    layoutMode?: BedLayoutMode;
    geometry?: BedGeometry;
    structure?: BedStructure;
    growingMethod?: GrowingMethod;
    dimensions?: BedDimensions;
    soilLayers?: SoilLayerSpec[];
    features?: BedFeatures;
  };

  // Botanical parameters (when category === 'tree' | 'shrub')
  botanicalData?: {
    plantId?: string; // Linked plant catalog ID
    canopyRadiusM: number; // Mature canopy radius (metres)
    trunkHeightM: number; // Height to first branch (metres)
    rootSpreadM?: number; // Root spread radius (metres)
    isDeciduous?: boolean; // Winter leaf loss affects winter shadows
  };

  notes?: string;

  // Layering, lock and metadata
  zIndex: number; // Visual stacking order
  layerId?: string; // Grouping: 'structures' | 'beds' | 'plants' | 'infrastructure' | 'furniture'
  locked?: boolean; // Lock to prevent accidental dragging
  visible?: boolean; // Visibility toggle
  tags?: string[]; // Search & filtering tags
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null; // Soft-delete timestamp: enables undo, redo, and recovery from trash
  metadata?: Record<string, unknown>; // Extensible future fields
}

export interface YardLayer {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
}

export const DEFAULT_YARD_LAYERS: YardLayer[] = [
  { id: 'structures', name: 'Ehitised', visible: true, locked: false },
  { id: 'beds', name: 'Peenrad', visible: true, locked: false },
  { id: 'plants', name: 'Taimed (puud ja põõsad)', visible: true, locked: false },
  { id: 'infrastructure', name: 'Taristu ja vesi', visible: true, locked: false },
  { id: 'furniture', name: 'Mööbel ja aiakujundus', visible: true, locked: false }
];

export interface YardPlan {
  id: string;
  name: string;
  schemaVersion: number; // Schema version (e.g. 2)
  units: 'metric'; // Metric units strictly
  widthM: number;
  lengthM: number;
  northAngleDeg: number; // North azimuth angle (0° = top/north)
  boundaryPolygon?: Point2D[];
  cadastralCode?: string; // Official Estonian cadastral code (e.g. "79501:027:0011")
  cadastralAreaM2?: number; // Official area in m²
  address?: string; // Official address (e.g. "Männiku tee 14, Kohila vald")
  entities: GardenEntity[];
  trash?: GardenEntity[]; // Soft-deleted entities (trash bin) for atomic undo/recovery
  layers: YardLayer[];
  createdAt?: string;
  updatedAt?: string;
}

export interface GardenBed {
  id: string;
  name: string;
  type: 'raisedBed' | 'inGroundBed' | 'greenhouse' | 'pot';
  x: number; // metres
  y: number; // metres
  width: number; // metres
  length: number; // metres
  height: number; // metres
  rotation: number;
  coverType: 'none' | 'greenhouse' | 'fleece' | 'coldFrame';
  notes: string;
  plantings: BedPlantingCell[];
  calculatedSunHours: number;
  rotationPlan?: RotationCyclePlan;
  layoutMode?: BedLayoutMode;
  geometry?: BedGeometry;
  structure?: BedStructure;
  growingMethod?: GrowingMethod;
  dimensions?: BedDimensions;
  soilLayers?: SoilLayerSpec[];
  features?: BedFeatures;
}

// Seamless bidirectional compatibility adapters
export function convertBedToGardenEntity(bed: GardenBed): GardenEntity {
  const now = new Date().toISOString();
  const geom = bed.geometry;
  let shapeType: GardenEntity['shapeType'] = 'rectangle';
  let customPolygon: Point2D[] | undefined;

  if (geom) {
    if (geom.type === 'circle') {
      shapeType = 'circle';
    } else if (geom.type === 'polygon' || geom.type === 'freeform') {
      shapeType = 'polygon';
      customPolygon = geom.points;
    }
  }

  const heightM =
    bed.dimensions && Number.isFinite(bed.dimensions.wallHeightCm)
      ? Math.max(0.05, (bed.dimensions.wallHeightCm + (bed.dimensions.legHeightCm || 0)) / 100)
      : bed.height || 0.4;

  const materialType =
    bed.features?.material ||
    (bed.type === 'greenhouse' ? 'glass' : bed.structure === 'mound' || bed.structure === 'ground' ? 'soil' : 'wood');

  const icon =
    bed.type === 'greenhouse'
      ? '🏡'
      : bed.type === 'pot' || bed.structure === 'container'
        ? '🪴'
        : bed.structure === 'mound' || bed.growingMethod === 'hugelkultur'
          ? '⛰️'
          : bed.structure === 'terraced'
            ? '🪜'
            : bed.structure === 'perennial'
              ? '🌿'
              : '🪵';

  return {
    id: bed.id,
    name: bed.name,
    category: 'bed',
    subType: bed.structure || bed.type,
    icon,
    x: bed.x,
    y: bed.y,
    elevationM: 0,
    rotation: bed.rotation || 0,
    shapeType,
    width: bed.width,
    length: bed.length,
    heightM,
    customPolygon,
    shadowCasting: bed.type === 'greenhouse' || heightM > 0.8,
    materialType,
    color: '#4F6B45',
    zIndex: 10,
    layerId: 'beds',
    locked: false,
    visible: true,
    tags: ['peenar', bed.type, ...(bed.structure ? [bed.structure] : [])],
    createdAt: now,
    updatedAt: now,
    bedData: {
      type: bed.type,
      coverType: bed.coverType,
      plantings: bed.plantings,
      calculatedSunHours: bed.calculatedSunHours,
      notes: bed.notes,
      rotationPlan: bed.rotationPlan,
      layoutMode: bed.layoutMode,
      geometry: bed.geometry,
      structure: bed.structure,
      growingMethod: bed.growingMethod,
      dimensions: bed.dimensions,
      soilLayers: bed.soilLayers,
      features: bed.features
    },
    notes: bed.notes
  };
}

export function convertEntityToBed(entity: GardenEntity): GardenBed | null {
  if (entity.category !== 'bed' || !entity.bedData) return null;

  let resolvedGeometry: BedGeometry | undefined = entity.bedData.geometry;
  if (!resolvedGeometry) {
    if (entity.shapeType === 'polygon' && entity.customPolygon && entity.customPolygon.length >= 3) {
      resolvedGeometry = {
        type: 'polygon',
        points: entity.customPolygon
      };
    } else if (entity.shapeType === 'circle') {
      resolvedGeometry = {
        type: 'circle',
        radius: Math.max(0.2, Math.min(entity.width, entity.length) / 2)
      };
    }
  } else if (
    (resolvedGeometry.type === 'polygon' || resolvedGeometry.type === 'freeform') &&
    entity.customPolygon &&
    entity.customPolygon.length >= 3
  ) {
    resolvedGeometry = {
      ...resolvedGeometry,
      points: entity.customPolygon
    };
  }

  return {
    id: entity.id,
    name: entity.name,
    type: entity.bedData.type,
    x: entity.x,
    y: entity.y,
    width: entity.width,
    length: entity.length,
    height: entity.heightM,
    rotation: entity.rotation,
    coverType: entity.bedData.coverType,
    notes: entity.notes || entity.bedData.notes || '',
    plantings: entity.bedData.plantings || [],
    calculatedSunHours: entity.bedData.calculatedSunHours || 7.5,
    rotationPlan: entity.bedData.rotationPlan,
    layoutMode: entity.bedData.layoutMode,
    geometry: resolvedGeometry,
    structure: entity.bedData.structure,
    growingMethod: entity.bedData.growingMethod,
    dimensions: entity.bedData.dimensions,
    soilLayers: entity.bedData.soilLayers,
    features: entity.bedData.features
  };
}

export interface Task {
  id: string;
  title: string;
  completed: boolean;
  dueDate: string; // YYYY-MM-DD
  category: 'sow' | 'water' | 'plant' | 'feed' | 'harvest' | 'general';
  plantId?: string | null;
  bedId?: string | null;
  bedName?: string | null;
  milestoneKey?: string | null;
  source?: 'manual' | 'milestone';
  scheduleSource?: import('./automation').ScheduleSource;
  automationRuleId?: string | null;
  automationRuleVersion?: string | null;
  automationReason?: string | null;
  linkedCycleId?: string | null;
  userEdited?: boolean;
  reminderEnabled?: boolean;
  reminderTime?: string | null; // HH:MM (e.g. '08:00', '19:00', or custom)
  createdAt: string;
}

export type GrowAgainVerdict = 'yes' | 'maybe' | 'no';

export interface JournalEntry {
  id: string;
  title: string;
  content: string;
  category: 'observation' | 'harvest' | 'problem' | 'weather';
  date: string;
  entryType?: import('./automation').JournalEntryType;
  sourceEventKey?: string | null;
  sourceActionType?: string | null;
  linkedCycleId?: string | null;
  userEdited?: boolean;
  photoUrl?: string | null;
  plantId?: string | null;
  plantName?: string | null;
  varietyName?: string | null;
  seedPacketId?: string | null;
  yieldAmount?: number | null;
  yieldUnit?: 'kg' | 'g' | 'tk' | null;
  growthStage?: 'germination' | 'vegetative' | 'flowering' | 'ripening' | 'harvest' | string | null;
  growthProgressPct?: number | null;
  bedId?: string | null;
  bedName?: string | null;
  harvestWeightKg?: number | null;
  harvestQuality?: HarvestQuality | null;
  growAgain?: GrowAgainVerdict | null;
}

export interface AppSettings {
  locationName: string;
  lat: number;
  lng: number;
  springFrostDate: string; // MM-DD
  autumnFrostDate: string; // MM-DD
  yardWidthM: number;
  yardLengthM: number;
  northAngle: number;
  themeMode: string;
  soilType?: 'sandy' | 'loam' | 'clay';
  microclimateOffset?: number; // e.g. -2.0 for frost pockets, +1.5 for warm slope
  language?: 'et' | 'en';
  nordicRegion?: 'north_coast' | 'central' | 'southeast' | 'islands';
  advancedMode?: boolean;
}

export interface WeatherAlert {
  id: string;
  title: string;
  severity: string;
  advice: string;
  affectedCrops: string;
}

export interface DailyForecastItem {
  date: string;
  dayName: string;
  tempMax: number;
  tempMin: number;
  weatherCode: number;
  weatherDescription: string;
  icon: string;
  precipitationSum: number;
  precipitationProbability?: number;
  apparentTempMin?: number;
  frostRisk?: 'none' | 'light' | 'moderate' | 'severe';
}

export interface HourlyForecastPoint {
  time: string;
  hour: string;
  temp: number;
}

export interface WeatherInfo {
  locationName: string;
  lat: number;
  lng: number;
  temperature: number;
  apparentTemperature?: number;
  tempMax: number;
  tempMin: number;
  relativeHumidity?: number;
  precipitation: number;
  windSpeed: number;
  weatherCode?: number;
  weatherDescription: string;
  icon: string;
  alerts: WeatherAlert[];
  tips: string[];
  dailyForecast?: DailyForecastItem[];
  hourlyForecast?: HourlyForecastPoint[];
  frostRiskDaysCount?: number;
  lowestUpcomingNightTemp?: number;
  isLive?: boolean;
  lastUpdated?: string;
  fetchedAtIso?: string;
  timezone?: string;
  utcOffsetSeconds?: number;
  source?: 'live' | 'cached' | 'fallback';
}

export interface CropRotationSnapshot {
  selectedYear: number;
  selectedRegion: import('./rotation').EstonianRegionId;
  defaultProtection: import('./rotation').CropProtectionType;
  successionSlots: import('./rotation').BedSuccessionSlot[];
  historyRecords: import('./rotation').BedYearHistoryRecord[];
}

export interface MicroclimateSampleSnapshot {
  id: string;
  date: string;
  forecastMin: number;
  measuredMin: number;
  offset: number;
  environment: 'open_bed' | 'greenhouse' | 'cold_frame';
}

export interface MicroclimateProfileSnapshot {
  name: string;
  averageNightOffset: number;
  terrainClassification: 'frost_pocket' | 'standard' | 'sheltered' | 'greenhouse';
  description: string;
  samplesCount: number;
  lastCalibratedDate?: string;
  samples?: MicroclimateSampleSnapshot[];
  dataProvenance?: 'uncalibrated_default' | 'user_measured';
  greenhouseSamplesCount?: number;
  greenhouseAverageNightOffset?: number | null;
}

export interface GardenBackup {
  version: string;
  exportedAt: string;
  appName: string;
  settings: AppSettings;
  beds: GardenBed[];
  journal: JournalEntry[];
  tasks: Task[];
  customPlants?: Plant[];
  yardPlan?: YardPlan;
  cropRotation?: CropRotationSnapshot;
  microclimateProfile?: MicroclimateProfileSnapshot;
  seedInventory?: import('./seedInventory').SeedInventorySnapshot;
  soilCare?: import('./soilCare').SoilCareSnapshot;
  growingCycles?: import('./growingCycle').GrowingCycle[];
}
