import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Plant,
  GardenBed,
  Task,
  JournalEntry,
  AppSettings,
  WeatherInfo,
  BedPlantingCell,
  GardenBackup,
  YardPlan,
  GardenEntity,
  CropRotationSnapshot,
  convertEntityToBed,
  convertBedToGardenEntity,
  RotationCyclePlan,
  BedLayoutMode,
  HarvestQuality,
  SeasonWave,
  SeedInventorySnapshot,
  SoilCareSnapshot,
  GrowingCycle,
  GrowingCycleMethod,
  GrowingCycleOutcome,
  GrowingCycleStage,
  AutomationResult,
  BedResizeImpactReport,
  GardenEvent,
  ScheduleSource,
  TaskReconciliationSummary
} from '../types';
import {
  applyCycleTaskSync,
  buildNextStageTaskDraft,
  buildResowCycle,
  closeGrowingCycle as closeGrowingCycleRecord,
  copySeasonPlanToNextYear,
  createGrowingCycle,
  isCycleStageTask,
  transitionGrowingCycleStage
} from '../logic/growingCycleEngine';
import {
  appendAutomationLog,
  dispatchGardenEvent
} from '../logic/automationEngine';
import { DEFAULT_PLANTS } from '../data/defaultPlants';
import {
  INITIAL_BEDS,
  INITIAL_TASKS,
  INITIAL_JOURNAL,
  INITIAL_SETTINGS,
  INITIAL_YARD_PLAN
} from '../data/defaultData';
import { fetchLiveWeather, getFallbackWeather, localizeWeatherInfo } from '../logic/weatherService';
import { readStoredEntry, runStorageMigrationAndRecovery } from '../logic/storageDb';
import { formatTimeInTimeZone, getTodayInTimeZone } from '../logic/dateTime';
import {
  applyBatchComplete,
  applyBatchDefer,
  applyTasksSnapshotRestore,
  TaskBatchSnapshot
} from '../logic/taskBatchEngine';
import { MicroclimateEngine, MicroclimateProfile } from '../logic/microclimateEngine';
import { migratePlan } from '../lib/migrations';
import { syncThemeColorMeta } from '../lib/theme';
import {
  useYardStore,
  readLegacyYardStorePlan,
  clearLegacyYardStorePlan
} from '../stores/yardStore';
import {
  useCropRotationStore,
  readLegacyCropRotationSnapshot,
  clearLegacyCropRotationSnapshot,
  createInitialCropRotationSnapshot
} from '../stores/cropRotationStore';
import {
  useSeedInventoryStore,
  createInitialSeedInventorySnapshot
} from '../stores/seedInventoryStore';
import {
  useSoilCareStore,
  createInitialSoilCareSnapshot
} from '../stores/soilCareStore';
import {
  replaceGardenState,
  subscribeGardenReplaced,
  mergeCustomWithDefaultPlants
} from '../services/gardenState';
import {
  persistenceCoordinator,
  SaveStatus,
  SaveStateSnapshot
} from '../services/persistenceCoordinator';
import { Language, getTranslation } from '../i18n/translations';
import { formatLocalizedCount } from '../i18n/localeFormat';

interface GardenContextType {
  plants: Plant[];
  beds: GardenBed[];
  tasks: Task[];
  journal: JournalEntry[];
  growingCycles: GrowingCycle[];
  automationLog: AutomationResult[];
  clearAutomationLog: () => void;
  lastBedResizeImpact: BedResizeImpactReport | null;
  dismissBedResizeImpact: () => void;
  startupReconciliation: TaskReconciliationSummary | null;
  lastUsedBedId: string | null;
  recordLastUsedBed: (bedId: string | null) => void;
  settings: AppSettings;
  yardPlan: YardPlan;
  weather: WeatherInfo;
  isWeatherLoading: boolean;
  saveStatus: SaveStatus;
  saveState: SaveStateSnapshot;
  retrySave: () => Promise<boolean>;
  language: 'et' | 'en';
  setLanguage: (lang: 'et' | 'en') => void;
  t: (key: string) => string;
  refreshWeather: (forceRefresh?: boolean) => Promise<void>;
  exportBackup: () => void;
  importBackup: (jsonString: string) => Promise<{ success: boolean; message: string }>;

  isDarkMode: boolean;
  toggleDarkMode: () => void;
  resetToDefaults: () => void;
  quickWaterAllPlants: () => { wateredCount: number; message: string };
  addBed: (
    name: string,
    type: 'raisedBed' | 'inGroundBed' | 'greenhouse' | 'pot',
    width: number,
    length: number,
    coverType: 'none' | 'greenhouse' | 'fleece' | 'coldFrame',
    notes: string,
    config?: Partial<GardenBed>
  ) => string;
  updateBedConfig: (bedId: string, patch: Partial<GardenBed>) => void;
  duplicateBed: (bedId: string) => string | null;
  deleteBed: (bedId: string) => void;
  updateBedRotationPlan: (bedId: string, plan: RotationCyclePlan) => void;
  plantInBed: (bedId: string, plant: Plant, gridX: number, gridY: number, seasonWave?: SeasonWave) => void;
  removePlantFromBed: (bedId: string, gridX: number, gridY: number, seasonWave?: SeasonWave) => void;
  setBedLayoutMode: (bedId: string, mode: BedLayoutMode, nextPlantings?: BedPlantingCell[]) => void;
  replaceBedPlantings: (bedId: string, plantings: BedPlantingCell[], layoutMode?: BedLayoutMode) => void;
  plantFreeInBed: (bedId: string, plant: Plant, xCm: number, yCm: number, seasonWave?: SeasonWave) => void;
  movePlantInBed: (bedId: string, plantingId: string, xCm: number, yCm: number) => void;
  removePlantById: (bedId: string, plantingId: string) => void;
  addPlant: (
    name: string,
    family: string,
    icon: string,
    daysToMaturity: number,
    spacingCm: number,
    depthCm: number,
    description: string
  ) => void;
  addTask: (
    title: string,
    dueDate: string,
    category: 'sow' | 'water' | 'plant' | 'feed' | 'harvest' | 'general',
    meta?: {
      plantId?: string | null;
      bedId?: string | null;
      bedName?: string | null;
      milestoneKey?: string | null;
      source?: 'manual' | 'milestone';
      scheduleSource?: ScheduleSource;
    }
  ) => string;
  addTasksBatch: (
    items: Array<{
      title: string;
      dueDate: string;
      category: 'sow' | 'water' | 'plant' | 'feed' | 'harvest' | 'general';
      plantId?: string | null;
      bedId?: string | null;
      bedName?: string | null;
      milestoneKey?: string | null;
      source?: 'manual' | 'milestone';
    }>
  ) => string[];
  rescheduleTask: (taskId: string, newDueDate: string) => void;
  updateTaskReminder: (taskId: string, enabled: boolean, time: string | null) => void;
  removeTasksByIds: (taskIds: string[]) => void;
  completeTasksBatch: (taskIds: string[]) => TaskBatchSnapshot[];
  deferTasksBatch: (taskIds: string[], days: number) => TaskBatchSnapshot[];
  restoreTasksSnapshot: (snapshots: TaskBatchSnapshot[]) => void;
  toggleTask: (taskId: string) => void;
  deleteTask: (taskId: string) => void;
  addGrowingCycle: (input: {
    plantId?: string | null;
    plantName: string;
    plantIcon?: string;
    variety?: string;
    seasonYear?: number;
    method: GrowingCycleMethod;
    initialStage?: Exclude<GrowingCycleStage, 'completed'>;
    bedId?: string | null;
    bedName?: string | null;
    locationNote?: string;
    plannedDate: string;
    actualStageDate?: string;
    notes?: string;
  }) => GrowingCycle;
  advanceGrowingCycleStage: (
    cycleId: string,
    targetStage: Exclude<GrowingCycleStage, 'completed'>,
    actualDate: string,
    options?: {
      bedId?: string | null;
      bedName?: string | null;
    }
  ) => void;
  correctGrowingCycleStageDate: (
    cycleId: string,
    stage: Exclude<GrowingCycleStage, 'planned' | 'completed'>,
    newActualDate: string
  ) => void;
  updateGrowingCycle: (
    cycleId: string,
    patch: Partial<
      Pick<
        GrowingCycle,
        'variety' | 'method' | 'bedId' | 'bedName' | 'locationNote' | 'plannedDate' | 'notes' | 'seasonYear'
      >
    >
  ) => void;
  resowGrowingCycle: (
    cycleId: string,
    options?: {
      plannedDate?: string;
      initialStage?: Exclude<GrowingCycleStage, 'completed'>;
      actualStageDate?: string;
      bedId?: string | null;
      bedName?: string | null;
      notes?: string;
    }
  ) => GrowingCycle | null;
  closeGrowingCycle: (
    cycleId: string,
    input: {
      outcome: GrowingCycleOutcome;
      closedDate: string;
      outcomeNote?: string;
    }
  ) => void;
  deleteGrowingCycle: (cycleId: string) => void;
  copyGrowingCyclesToNextYear: (
    sourceYear: number,
    targetYear?: number
  ) => { createdCount: number; skippedCount: number; targetYear: number };
  addJournalEntry: (
    title: string,
    content: string,
    category: 'observation' | 'harvest' | 'problem' | 'weather',
    date: string,
    photoUrl?: string | null,
    plantId?: string | null,
    plantName?: string | null,
    yieldAmount?: number | null,
    yieldUnit?: 'kg' | 'g' | 'tk' | null,
    growthStage?: string | null,
    growthProgressPct?: number | null,
    harvestMeta?: {
      bedId?: string | null;
      bedName?: string | null;
      harvestWeightKg?: number | null;
      harvestQuality?: HarvestQuality | null;
      linkedCycleId?: string | null;
    } | null
  ) => void;
  deleteJournalEntry: (entryId: string) => void;
  scheduleFrostProtectionTask: (dueDate?: string, tempMin?: number) => void;
  soilType: 'sandy' | 'loam' | 'clay';
  setSoilType: (soil: 'sandy' | 'loam' | 'clay') => void;
  microclimateProfile: MicroclimateProfile;
  updateMicroclimateOffset: (offset: number, name?: string) => void;
  addMicroclimateSample: (input: {
    forecastMin: number;
    measuredMin: number;
    environment: 'open_bed' | 'greenhouse' | 'cold_frame';
    date?: string;
  }) => void;
  removeMicroclimateSample: (sampleId: string) => void;
  updateSettings: (
    locationName: string,
    lat: number,
    lng: number,
    springFrostDate: string,
    autumnFrostDate: string,
    themeMode?: string,
    soilType?: 'sandy' | 'loam' | 'clay',
    microclimateOffset?: number,
    advancedMode?: boolean,
    nordicRegion?: AppSettings['nordicRegion']
  ) => void;
  addYardEntity: (preset: any, x?: number, y?: number) => string;
  updateYardEntity: (id: string, updates: Partial<GardenEntity>) => void;
  deleteYardEntity: (id: string) => void;
  toggleLayerVisibility: (layerId: string) => void;
  toggleLayerLock: (layerId: string) => void;
  updateYardDimensions: (widthM: number, lengthM: number, northAngleDeg?: number) => void;
  showWarnings: boolean;
  toggleShowWarnings: () => void;
  isHydrated: boolean;
}

export function generateSafeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 8)}`;
}

const GardenContext = createContext<GardenContextType | null>(null);

function loadFromStorage<T>(key: string, defaultValue: T): T {
  try {
    if (typeof localStorage !== 'undefined') {
      const item = localStorage.getItem(`kulv_${key}`);
      if (item !== null) {
        return JSON.parse(item) as T;
      }
    }
    return defaultValue;
  } catch {
    return defaultValue;
  }
}

function fingerprintState(value: unknown): string {
  try {
    return JSON.stringify(value);
  } catch {
    return '';
  }
}

function syncBedsFromPlan(nextPlan: YardPlan, prevBeds: GardenBed[]): GardenBed[] {
  const activeBedEntities = nextPlan.entities.filter((e) => e.category === 'bed' && !e.deletedAt);
  const prevById = new Map(prevBeds.map((b) => [b.id, b]));
  const nextBeds: GardenBed[] = [];

  for (const ent of activeBedEntities) {
    const existing = prevById.get(ent.id);
    const entPlantings = ent.bedData?.plantings;
    if (existing) {
      let nextGeometry = ent.bedData?.geometry ?? existing.geometry;
      if (
        ent.shapeType === 'polygon' &&
        ent.customPolygon &&
        ent.customPolygon.length >= 3 &&
        (!nextGeometry || nextGeometry.type === 'polygon' || nextGeometry.type === 'freeform')
      ) {
        nextGeometry = {
          ...(nextGeometry && (nextGeometry.type === 'polygon' || nextGeometry.type === 'freeform')
            ? nextGeometry
            : { type: 'polygon' as const }),
          points: ent.customPolygon
        };
      }
      nextBeds.push({
        ...existing,
        name: ent.name,
        type: ent.bedData?.type || existing.type,
        x: ent.x,
        y: ent.y,
        width: ent.width,
        length: ent.length,
        height: ent.heightM,
        rotation: ent.rotation,
        coverType: ent.bedData?.coverType || existing.coverType,
        notes: ent.notes ?? ent.bedData?.notes ?? existing.notes,
        plantings: entPlantings !== undefined ? entPlantings : existing.plantings,
        calculatedSunHours: ent.bedData?.calculatedSunHours ?? existing.calculatedSunHours,
        rotationPlan: ent.bedData?.rotationPlan ?? existing.rotationPlan,
        layoutMode: ent.bedData?.layoutMode ?? existing.layoutMode,
        geometry: nextGeometry,
        structure: ent.bedData?.structure ?? existing.structure,
        growingMethod: ent.bedData?.growingMethod ?? existing.growingMethod,
        dimensions: ent.bedData?.dimensions ?? existing.dimensions,
        soilLayers: ent.bedData?.soilLayers ?? existing.soilLayers,
        features: ent.bedData?.features ?? existing.features
      });
    } else {
      const converted = convertEntityToBed(ent);
      if (converted) {
        nextBeds.push(converted);
      } else {
        nextBeds.push({
          id: ent.id,
          name: ent.name,
          type: 'raisedBed',
          x: ent.x,
          y: ent.y,
          width: ent.width,
          length: ent.length,
          height: ent.heightM || 0.35,
          rotation: ent.rotation || 0,
          coverType: 'none',
          notes: ent.notes || '',
          plantings: entPlantings || [],
          calculatedSunHours: 7.5,
          geometry:
            ent.shapeType === 'polygon' && ent.customPolygon && ent.customPolygon.length >= 3
              ? { type: 'polygon', points: ent.customPolygon }
              : ent.shapeType === 'circle'
                ? { type: 'circle', radius: Math.max(0.2, Math.min(ent.width, ent.length) / 2) }
                : undefined
        });
      }
    }
  }

  if (
    nextBeds.length === prevBeds.length &&
    nextBeds.every((b, i) => {
      const p = prevBeds[i];
      return (
        p &&
        b.id === p.id &&
        b.name === p.name &&
        b.type === p.type &&
        b.x === p.x &&
        b.y === p.y &&
        b.width === p.width &&
        b.length === p.length &&
        b.height === p.height &&
        b.rotation === p.rotation &&
        b.coverType === p.coverType &&
        b.notes === p.notes &&
        b.plantings === p.plantings &&
        b.calculatedSunHours === p.calculatedSunHours &&
        b.rotationPlan === p.rotationPlan &&
        b.layoutMode === p.layoutMode &&
        b.geometry === p.geometry &&
        b.structure === p.structure &&
        b.growingMethod === p.growingMethod &&
        b.dimensions === p.dimensions &&
        b.soilLayers === p.soilLayers &&
        b.features === p.features
      );
    })
  ) {
    return prevBeds;
  }

  return nextBeds;
}

export const GardenProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [plants, setPlants] = useState<Plant[]>(() => loadFromStorage('plants', DEFAULT_PLANTS));
  const [beds, setBeds] = useState<GardenBed[]>(() => loadFromStorage('beds', INITIAL_BEDS));
  const [tasks, setTasks] = useState<Task[]>(() => loadFromStorage('tasks', INITIAL_TASKS));
  const [journal, setJournal] = useState<JournalEntry[]>(() => loadFromStorage('journal', INITIAL_JOURNAL));
  const [growingCycles, setGrowingCycles] = useState<GrowingCycle[]>(() =>
    loadFromStorage<GrowingCycle[]>('growing_cycles', [])
  );
  const [automationLog, setAutomationLog] = useState<AutomationResult[]>(() =>
    loadFromStorage<AutomationResult[]>('automation_log', [])
  );
  const [lastBedResizeImpact, setLastBedResizeImpact] = useState<BedResizeImpactReport | null>(null);
  const [startupReconciliation, setStartupReconciliation] = useState<TaskReconciliationSummary | null>(null);
  const [lastUsedBedId, setLastUsedBedId] = useState<string | null>(() => {
    try {
      if (typeof localStorage !== 'undefined') {
        return localStorage.getItem('kulv_last_used_bed_id');
      }
    } catch {
      // ignore
    }
    return null;
  });
  const [settings, setSettings] = useState<AppSettings>(() => loadFromStorage('settings', INITIAL_SETTINGS));
  const [yardPlan, setYardPlan] = useState<YardPlan>(() => loadFromStorage('yard_plan', INITIAL_YARD_PLAN));
  const [weather, setWeather] = useState<WeatherInfo>(() =>
    getFallbackWeather(settings.lat || 59.437, settings.lng || 24.754, settings.locationName || 'Tallinn')
  );
  const [isWeatherLoading, setIsWeatherLoading] = useState(false);
  const [saveState, setSaveState] = useState<SaveStateSnapshot>(() => persistenceCoordinator.getSnapshot());
  const saveStatus = saveState.status;

  // Hydration gate & committed-state fingerprints prevent initial defaults, hydrated slices,
  // backup restores, and cross-tab syncs from triggering spurious write-back loops.
  const isHydratedRef = useRef(false);
  const [isHydrated, setIsHydrated] = useState(false);
  const lastCommittedFingerprintRef = useRef<Record<string, string>>({});

  useEffect(() => {
    persistenceCoordinator.bindLifecycle();
    return persistenceCoordinator.subscribeSnapshot(setSaveState);
  }, []);

  const retrySave = useCallback(async (): Promise<boolean> => {
    return persistenceCoordinator.retryFailed();
  }, []);

  const [language, setLanguageState] = useState<Language>(() => {
    try {
      if (typeof localStorage !== 'undefined') {
        const cached = localStorage.getItem('kulv-lang') as Language;
        if (cached === 'et' || cached === 'en') return cached;
      }
    } catch {
      // ignore
    }
    return settings.language || 'et';
  });

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    setSettings((prev) => ({ ...prev, language: lang }));
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('kulv-lang', lang);
      }
    } catch {
      // ignore
    }
  }, []);

  const t = useCallback(
    (key: string): string => {
      return getTranslation(key, language);
    },
    [language]
  );

  const [soilType, setSoilTypeState] = useState<'sandy' | 'loam' | 'clay'>(() => settings.soilType || 'loam');
  const [showWarnings, setShowWarnings] = useState<boolean>(false);
  const [microclimateProfile, setMicroclimateProfile] = useState<MicroclimateProfile>(() =>
    MicroclimateEngine.loadProfile()
  );

  // Hydrate all garden slices from IndexedDB (running idempotent migration & quarantine first)
  const hydrateSlicesFromStorage = useCallback(async (keysFilter?: Set<string>, isInitialBoot = false) => {
    const shouldRead = (key: string) => !keysFilter || keysFilter.has(key);
    const readIfNeeded = <T,>(key: string): Promise<{ found: boolean; value?: T }> =>
      shouldRead(key) ? readStoredEntry<T>(key) : Promise.resolve({ found: false });

    if (isInitialBoot) {
      await runStorageMigrationAndRecovery();
    }

    const [
      plantsEntry,
      bedsEntry,
      tasksEntry,
      journalEntry,
      settingsEntry,
      yardPlanEntry,
      cropRotationEntry,
      microclimateEntry,
      seedInventoryEntry,
      soilCareEntry,
      growingCyclesEntry,
      automationLogEntry
    ] = await Promise.all([
      readIfNeeded<Plant[]>('plants'),
      readIfNeeded<GardenBed[]>('beds'),
      readIfNeeded<Task[]>('tasks'),
      readIfNeeded<JournalEntry[]>('journal'),
      readIfNeeded<AppSettings>('settings'),
      readIfNeeded<YardPlan>('yard_plan'),
      readIfNeeded<CropRotationSnapshot>('crop_rotation'),
      readIfNeeded<MicroclimateProfile>('microclimate_profile'),
      readIfNeeded<SeedInventorySnapshot>('seed_inventory'),
      readIfNeeded<SoilCareSnapshot>('soil_care'),
      readIfNeeded<GrowingCycle[]>('growing_cycles'),
      readIfNeeded<AutomationResult[]>('automation_log')
    ]);

    const markCommitted = (key: string, val: unknown) => {
      lastCommittedFingerprintRef.current[key] = fingerprintState(val);
    };

    if (plantsEntry.found && Array.isArray(plantsEntry.value)) {
      const customOnly = plantsEntry.value.filter((p) => p?.isCustom);
      const nextPlants =
        plantsEntry.value.length < DEFAULT_PLANTS.length
          ? mergeCustomWithDefaultPlants(customOnly)
          : plantsEntry.value;
      markCommitted('plants', nextPlants);
      setPlants(nextPlants);
    } else if (isInitialBoot) {
      markCommitted('plants', plants);
    }

    if (bedsEntry.found && Array.isArray(bedsEntry.value)) {
      markCommitted('beds', bedsEntry.value);
      setBeds(bedsEntry.value);
    } else if (isInitialBoot) {
      markCommitted('beds', beds);
    }

    if (tasksEntry.found && Array.isArray(tasksEntry.value)) {
      markCommitted('tasks', tasksEntry.value);
      setTasks(tasksEntry.value);
    } else if (isInitialBoot) {
      markCommitted('tasks', tasks);
    }

    if (journalEntry.found && Array.isArray(journalEntry.value)) {
      markCommitted('journal', journalEntry.value);
      setJournal(journalEntry.value);
    } else if (isInitialBoot) {
      markCommitted('journal', journal);
    }

    if (settingsEntry.found && settingsEntry.value) {
      markCommitted('settings', settingsEntry.value);
      setSettings(settingsEntry.value);
      if (settingsEntry.value.soilType) {
        setSoilTypeState(settingsEntry.value.soilType);
      }
    } else if (isInitialBoot) {
      markCommitted('settings', settings);
    }

    if (shouldRead('yard_plan')) {
      let resolvedPlan: YardPlan | null = null;
      if (yardPlanEntry.found && yardPlanEntry.value && Array.isArray(yardPlanEntry.value.entities)) {
        resolvedPlan = migratePlan(yardPlanEntry.value);
      } else if (isInitialBoot) {
        const legacyYardStorePlan = readLegacyYardStorePlan();
        if (legacyYardStorePlan) {
          resolvedPlan = migratePlan(legacyYardStorePlan);
          clearLegacyYardStorePlan();
        } else if (bedsEntry.found && Array.isArray(bedsEntry.value)) {
          resolvedPlan = migratePlan(bedsEntry.value);
        } else {
          resolvedPlan = migratePlan(INITIAL_YARD_PLAN);
        }
      }

      if (resolvedPlan) {
        markCommitted('yard_plan', resolvedPlan);
        setYardPlan(resolvedPlan);
        useYardStore.temporal.getState().pause();
        useYardStore.getState().setPlan(resolvedPlan);
        useYardStore.temporal.getState().clear();
        useYardStore.temporal.getState().resume();
      }
    }

    if (shouldRead('crop_rotation')) {
      if (cropRotationEntry.found && cropRotationEntry.value) {
        markCommitted('crop_rotation', cropRotationEntry.value);
        useCropRotationStore.getState().hydrateRotationState(cropRotationEntry.value);
      } else if (isInitialBoot) {
        const legacyRotation = readLegacyCropRotationSnapshot();
        if (legacyRotation) {
          markCommitted('crop_rotation', legacyRotation);
          useCropRotationStore.getState().hydrateRotationState(legacyRotation);
          clearLegacyCropRotationSnapshot();
        } else {
          markCommitted('crop_rotation', useCropRotationStore.getState().getRotationSnapshot());
        }
      }
    }

    if (microclimateEntry.found && microclimateEntry.value) {
      markCommitted('microclimate_profile', microclimateEntry.value);
      setMicroclimateProfile(microclimateEntry.value);
    } else if (isInitialBoot) {
      markCommitted('microclimate_profile', microclimateProfile);
    }

    if (shouldRead('seed_inventory')) {
      if (seedInventoryEntry.found && seedInventoryEntry.value) {
        markCommitted('seed_inventory', seedInventoryEntry.value);
        useSeedInventoryStore.getState().hydrateSeedInventoryState(seedInventoryEntry.value);
      } else if (isInitialBoot) {
        markCommitted('seed_inventory', useSeedInventoryStore.getState().getSeedInventorySnapshot());
      }
    }

    if (shouldRead('soil_care')) {
      if (soilCareEntry.found && soilCareEntry.value) {
        markCommitted('soil_care', soilCareEntry.value);
        useSoilCareStore.getState().hydrateSoilCareState(soilCareEntry.value);
      } else if (isInitialBoot) {
        markCommitted('soil_care', useSoilCareStore.getState().getSoilCareSnapshot());
      }
    }

    if (shouldRead('growing_cycles')) {
      if (growingCyclesEntry.found && Array.isArray(growingCyclesEntry.value)) {
        markCommitted('growing_cycles', growingCyclesEntry.value);
        setGrowingCycles(growingCyclesEntry.value);
      } else if (isInitialBoot) {
        markCommitted('growing_cycles', growingCycles);
      }
    }

    if (shouldRead('automation_log')) {
      if (automationLogEntry.found && Array.isArray(automationLogEntry.value)) {
        markCommitted('automation_log', automationLogEntry.value);
        setAutomationLog(automationLogEntry.value);
      } else if (isInitialBoot) {
        markCommitted('automation_log', automationLog);
      }
    }
  }, []);

  // Initial asynchronous hydration from IndexedDB
  useEffect(() => {
    let isMounted = true;

    async function initFromDatabase() {
      try {
        await hydrateSlicesFromStorage(undefined, true);
      } catch {
        // Fall back to current in-memory state
      } finally {
        if (isMounted) {
          isHydratedRef.current = true;
          setIsHydrated(true);
        }
      }
    }

    void initFromDatabase();
    return () => {
      isMounted = false;
    };
  }, [hydrateSlicesFromStorage]);

  // Cross-tab synchronization: when a sibling tab commits to IndexedDB, refresh affected slices
  useEffect(() => {
    return persistenceCoordinator.subscribeExternalCommit((msg) => {
      if (!isHydratedRef.current) return;
      const keySet = msg.type === 'garden-replaced' ? undefined : new Set(msg.keys);
      void hydrateSlicesFromStorage(keySet, false);
    });
  }, [hydrateSlicesFromStorage]);

  // Fingerprint-gated durable persistence: only schedules a write when a slice genuinely mutates
  const persistIfChanged = useCallback((key: string, value: unknown) => {
    if (!isHydratedRef.current) return;
    const fp = fingerprintState(value);
    if (fp && lastCommittedFingerprintRef.current[key] === fp) {
      return;
    }
    lastCommittedFingerprintRef.current[key] = fp;
    persistenceCoordinator.schedulePersist(key, value);
  }, []);

  useEffect(() => {
    persistIfChanged('plants', plants);
  }, [plants, persistIfChanged]);

  useEffect(() => {
    persistIfChanged('beds', beds);
  }, [beds, persistIfChanged]);

  useEffect(() => {
    persistIfChanged('tasks', tasks);
  }, [tasks, persistIfChanged]);

  useEffect(() => {
    persistIfChanged('journal', journal);
  }, [journal, persistIfChanged]);

  useEffect(() => {
    persistIfChanged('growing_cycles', growingCycles);
  }, [growingCycles, persistIfChanged]);

  useEffect(() => {
    persistIfChanged('automation_log', automationLog);
  }, [automationLog, persistIfChanged]);

  useEffect(() => {
    persistIfChanged('settings', settings);
  }, [settings, persistIfChanged]);

  useEffect(() => {
    persistIfChanged('yard_plan', yardPlan);
  }, [yardPlan, persistIfChanged]);

  useEffect(() => {
    persistIfChanged('microclimate_profile', microclimateProfile);
  }, [microclimateProfile, persistIfChanged]);

  // Persist cropRotationStore changes through the single debounced coordinator
  useEffect(() => {
    return useCropRotationStore.subscribe((state, prevState) => {
      if (!isHydratedRef.current) return;
      if (
        state.selectedYear === prevState.selectedYear &&
        state.selectedRegion === prevState.selectedRegion &&
        state.defaultProtection === prevState.defaultProtection &&
        state.successionSlots === prevState.successionSlots &&
        state.historyRecords === prevState.historyRecords
      ) {
        return;
      }
      persistIfChanged('crop_rotation', state.getRotationSnapshot());
    });
  }, [persistIfChanged]);

  // Persist seedInventoryStore changes through the single debounced coordinator
  useEffect(() => {
    return useSeedInventoryStore.subscribe((state, prevState) => {
      if (!isHydratedRef.current) return;
      if (
        state.packets === prevState.packets &&
        state.shoppingChecks === prevState.shoppingChecks &&
        state.customItems === prevState.customItems &&
        state.preferredEstonianStore === prevState.preferredEstonianStore
      ) {
        return;
      }
      persistIfChanged('seed_inventory', state.getSeedInventorySnapshot());
    });
  }, [persistIfChanged]);

  // Persist soilCareStore changes through the single debounced coordinator
  useEffect(() => {
    return useSoilCareStore.subscribe((state, prevState) => {
      if (!isHydratedRef.current) return;
      if (
        state.soilChecks === prevState.soilChecks &&
        state.compostBatches === prevState.compostBatches &&
        state.feedLogs === prevState.feedLogs
      ) {
        return;
      }
      persistIfChanged('soil_care', state.getSoilCareSnapshot());
    });
  }, [persistIfChanged]);

  // Keep React yardPlan & beds synchronized with Zustand useYardStore (single source of truth)
  useEffect(() => {
    if (useYardStore.getState().plan.entities.length === 0 && yardPlan.entities.length > 0) {
      useYardStore.temporal.getState().pause();
      useYardStore.getState().setPlan(yardPlan);
      useYardStore.temporal.getState().clear();
      useYardStore.temporal.getState().resume();
    }
    return useYardStore.subscribe((state, prevState) => {
      if (state.plan === prevState.plan) return;
      const nextPlan = state.plan;
      setYardPlan(nextPlan);
      setBeds((prevBeds) => syncBedsFromPlan(nextPlan, prevBeds));
    });
  }, []);

  const locationNameRef = useRef(settings.locationName);
  locationNameRef.current = settings.locationName;
  const weatherReqIdRef = useRef(0);

  // Load live weather when settings latitude or longitude change (supports forceRefresh)
  const refreshWeather = useCallback(
    async (forceRefresh = false) => {
      const reqId = ++weatherReqIdRef.current;
      const currentName = locationNameRef.current;
      setIsWeatherLoading(true);
      try {
        const data = await fetchLiveWeather(settings.lat, settings.lng, currentName, forceRefresh);
        if (reqId === weatherReqIdRef.current) {
          setWeather(data);
        }
      } catch {
        if (reqId === weatherReqIdRef.current) {
          setWeather(getFallbackWeather(settings.lat, settings.lng, currentName));
        }
      } finally {
        if (reqId === weatherReqIdRef.current) {
          setIsWeatherLoading(false);
        }
      }
    },
    [settings.lat, settings.lng]
  );

  useEffect(() => {
    setWeather((prev) =>
      prev.locationName === settings.locationName ? prev : { ...prev, locationName: settings.locationName }
    );
  }, [settings.locationName]);

  useEffect(() => {
    void refreshWeather();
  }, [refreshWeather]);

  const toggleShowWarnings = useCallback(() => {
    setShowWarnings((prev) => !prev);
  }, []);

  const setSoilType = (type: 'sandy' | 'loam' | 'clay') => {
    setSoilTypeState(type);
    setSettings((prev) => ({ ...prev, soilType: type }));
  };

  const updateMicroclimateOffset = (offset: number, name?: string) => {
    const newProfile = MicroclimateEngine.calculateProfile([
      {
        id: generateSafeId('sample'),
        date: getTodayInTimeZone(weather.timezone),
        forecastMin: 0,
        measuredMin: offset,
        offset,
        environment: 'open_bed'
      }
    ]);
    if (name) newProfile.name = name;
    setMicroclimateProfile(newProfile);
    setSettings((prev) => ({ ...prev, microclimateOffset: offset }));
  };

  const addMicroclimateSample = useCallback(
    (input: {
      forecastMin: number;
      measuredMin: number;
      environment: 'open_bed' | 'greenhouse' | 'cold_frame';
      date?: string;
    }) => {
      setMicroclimateProfile((prev) => {
        const next = MicroclimateEngine.addCalibrationSample(prev, {
          id: generateSafeId('mc'),
          date: input.date || getTodayInTimeZone(weather.timezone),
          forecastMin: input.forecastMin,
          measuredMin: input.measuredMin,
          environment: input.environment
        });
        setSettings((prevSettings) => ({ ...prevSettings, microclimateOffset: next.averageNightOffset }));
        return next;
      });
    },
    [weather.timezone]
  );

  const removeMicroclimateSample = useCallback((sampleId: string) => {
    setMicroclimateProfile((prev) => {
      const next = MicroclimateEngine.removeCalibrationSample(prev, sampleId);
      setSettings((prevSettings) => ({ ...prevSettings, microclimateOffset: next.averageNightOffset }));
      return next;
    });
  }, []);

  const tasksRef = useRef(tasks);
  tasksRef.current = tasks;
  const journalRef = useRef(journal);
  journalRef.current = journal;
  const bedsRef = useRef(beds);
  bedsRef.current = beds;
  const plantsRef = useRef(plants);
  plantsRef.current = plants;
  const growingCyclesRef = useRef(growingCycles);
  growingCyclesRef.current = growingCycles;

  const recordLastUsedBed = useCallback((bedId: string | null) => {
    setLastUsedBedId(bedId);
    try {
      if (typeof localStorage !== 'undefined') {
        if (bedId) {
          localStorage.setItem('kulv_last_used_bed_id', bedId);
        } else {
          localStorage.removeItem('kulv_last_used_bed_id');
        }
      }
    } catch {
      // ignore
    }
  }, []);

  const dismissBedResizeImpact = useCallback(() => {
    setLastBedResizeImpact(null);
  }, []);

  const clearAutomationLog = useCallback(() => {
    setAutomationLog([]);
  }, []);

  const dispatchDomainEvent = useCallback(
    (
      event: GardenEvent,
      overrides?: {
        beds?: GardenBed[];
        tasks?: Task[];
        journal?: JournalEntry[];
        growingCycles?: GrowingCycle[];
      }
    ) => {
      const currentTasks = overrides?.tasks ?? tasksRef.current;
      const currentJournal = overrides?.journal ?? journalRef.current;
      const currentCycles = overrides?.growingCycles ?? growingCyclesRef.current;
      const currentBeds = overrides?.beds ?? bedsRef.current;

      const output = dispatchGardenEvent(
        {
          beds: currentBeds,
          tasks: currentTasks,
          journal: currentJournal,
          growingCycles: currentCycles,
          plants: plantsRef.current,
          language,
          createId: generateSafeId
        },
        event
      );

      if (output.tasks !== currentTasks || overrides?.tasks) {
        tasksRef.current = output.tasks;
        setTasks(output.tasks);
      }
      if (output.journal !== currentJournal || overrides?.journal) {
        journalRef.current = output.journal;
        setJournal(output.journal);
      }
      if (output.growingCycles !== currentCycles || overrides?.growingCycles) {
        growingCyclesRef.current = output.growingCycles;
        setGrowingCycles(output.growingCycles);
      }
      if (output.results.length > 0) {
        setAutomationLog((prev) => appendAutomationLog(prev, output.results));
      }
      if (output.bedResizeImpact) {
        setLastBedResizeImpact(output.bedResizeImpact);
      }
      if (output.reconciliation) {
        setStartupReconciliation(output.reconciliation);
      }
      return output;
    },
    [language]
  );

  // Startup task reconciliation: runs ONCE after hydration to clean up expired weather alerts,
  // merge duplicate recommendations, and retire closed-cycle reminders without touching user tasks.
  const startupReconciledRef = useRef(false);
  useEffect(() => {
    if (!isHydrated || startupReconciledRef.current) return;
    startupReconciledRef.current = true;
    const todayIso = getTodayInTimeZone(weather.timezone);
    dispatchDomainEvent({
      id: generateSafeId('evt_open'),
      type: 'app.opened',
      occurredAt: new Date().toISOString(),
      todayIso,
      weather
    });
  }, [isHydrated, dispatchDomainEvent, weather]);

  // Deduplicated frost risk evaluation per forecast update (updates existing night card instead of spamming)
  const lastFrostWeatherSigRef = useRef<string>('');
  useEffect(() => {
    if (!isHydrated) return;
    if (!weather.dailyForecast || weather.dailyForecast.length === 0) return;
    const todayIso = getTodayInTimeZone(weather.timezone);
    const sig = `${todayIso}|${weather.source || 'live'}|${weather.fetchedAtIso || ''}|${weather.dailyForecast
      .slice(0, 3)
      .map((d) => `${d.date}:${d.tempMin}:${d.frostRisk || ''}`)
      .join(',')}`;
    if (lastFrostWeatherSigRef.current === sig) return;
    lastFrostWeatherSigRef.current = sig;

    dispatchDomainEvent({
      id: generateSafeId('evt_weather'),
      type: 'weather.updated',
      occurredAt: new Date().toISOString(),
      weather,
      todayIso
    });
  }, [weather, isHydrated, dispatchDomainEvent]);

  const scheduleFrostProtectionTask = useCallback(
    (dueDate?: string, tempMin?: number) => {
      const targetDate = dueDate || weather.dailyForecast?.[0]?.date || getTodayInTimeZone(weather.timezone);
      const nightKey = `weather:frost:${targetDate}`;
      const tempStr = tempMin !== undefined ? `${tempMin > 0 ? '+' : ''}${tempMin}°C` : 'öökülm';
      const taskTitle = `Kata tundlikud taimed kattelooriga / Sule kasvuhoone! (${tempStr})`;

      setTasks((prev) => {
        const exists = prev.find(
          (t) =>
            t.milestoneKey === nightKey ||
            (t.dueDate === targetDate && t.title.includes('Kata tundlikud taimed kattelooriga / Sule kasvuhoone'))
        );
        if (exists) return prev;

        const newTask: Task = {
          id: generateSafeId('task_frost'),
          title: taskTitle,
          completed: false,
          dueDate: targetDate,
          category: 'general',
          milestoneKey: nightKey,
          source: 'milestone',
          scheduleSource: 'weather_based',
          automationRuleId: 'weather_frost_risk_eval',
          automationRuleVersion: '1.0.0',
          automationReason: `Öökülma kaitsetöö kuupäevaks ${targetDate} (${tempStr}).`,
          createdAt: getTodayInTimeZone(weather.timezone)
        };
        return [newTask, ...prev];
      });
    },
    [weather]
  );

  // JSON Export for complete garden configuration, yard plan, crop rotation, microclimate & journal
  const exportBackup = useCallback(() => {
    const currentYardPlan = useYardStore.getState().plan;
    const cropRotation = useCropRotationStore.getState().getRotationSnapshot();
    const seedInventory = useSeedInventoryStore.getState().getSeedInventorySnapshot();
    const soilCare = useSoilCareStore.getState().getSoilCareSnapshot();
    const backupData: GardenBackup = {
      version: '2.0.0',
      exportedAt: new Date().toISOString(),
      appName: 'KÜLV – Aia- ja taimekasvatuse planeerija',
      settings,
      beds,
      journal,
      tasks,
      customPlants: plants.filter((p) => p.isCustom),
      yardPlan: currentYardPlan,
      cropRotation,
      microclimateProfile,
      seedInventory,
      soilCare,
      growingCycles
    };

    const jsonString = JSON.stringify(backupData, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStamp = getTodayInTimeZone(weather.timezone);
    link.href = url;
    link.download = `kulv_varukoopia_${(settings.locationName || 'aed').toLowerCase()}_${dateStamp}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [settings, beds, journal, tasks, plants, microclimateProfile, growingCycles, weather.timezone]);

  // Subscribe to atomic garden replacements (from import, sync-pull, or restore)
  useEffect(() => {
    return subscribeGardenReplaced(({ snapshot, source }) => {
      const mergedPlants = mergeCustomWithDefaultPlants(snapshot.customPlants || []);
      const syncedBeds = syncBedsFromPlan(snapshot.yardPlan, snapshot.beds);

      // Record exact fingerprints BEFORE mutating React/Zustand state so effects never trigger a write-back
      lastCommittedFingerprintRef.current.beds = fingerprintState(syncedBeds);
      lastCommittedFingerprintRef.current.tasks = fingerprintState(snapshot.tasks);
      lastCommittedFingerprintRef.current.journal = fingerprintState(snapshot.journal);
      lastCommittedFingerprintRef.current.settings = fingerprintState(snapshot.settings);
      lastCommittedFingerprintRef.current.plants = fingerprintState(mergedPlants);
      lastCommittedFingerprintRef.current.yard_plan = fingerprintState(snapshot.yardPlan);

      setBeds(syncedBeds);
      setTasks(snapshot.tasks);
      setJournal(snapshot.journal);
      setSettings(snapshot.settings);
      if (snapshot.settings.soilType) {
        setSoilTypeState(snapshot.settings.soilType);
      }
      setPlants(mergedPlants);
      setYardPlan(snapshot.yardPlan);

      useYardStore.temporal.getState().pause();
      useYardStore.getState().setPlan(snapshot.yardPlan);
      useYardStore.temporal.getState().clear();
      useYardStore.temporal.getState().resume();

      if (snapshot.cropRotation) {
        lastCommittedFingerprintRef.current.crop_rotation = fingerprintState(snapshot.cropRotation);
        useCropRotationStore.getState().hydrateRotationState(snapshot.cropRotation);
      } else if (source === 'restore') {
        const defaultRotation = createInitialCropRotationSnapshot();
        lastCommittedFingerprintRef.current.crop_rotation = fingerprintState(defaultRotation);
        useCropRotationStore.getState().resetToDemoHistory();
      }

      if (snapshot.microclimateProfile) {
        lastCommittedFingerprintRef.current.microclimate_profile = fingerprintState(snapshot.microclimateProfile);
        setMicroclimateProfile(snapshot.microclimateProfile);
      } else if (source === 'restore') {
        const freshProfile = MicroclimateEngine.calculateProfile([]);
        lastCommittedFingerprintRef.current.microclimate_profile = fingerprintState(freshProfile);
        setMicroclimateProfile(freshProfile);
      }

      if (snapshot.seedInventory) {
        lastCommittedFingerprintRef.current.seed_inventory = fingerprintState(snapshot.seedInventory);
        useSeedInventoryStore.getState().hydrateSeedInventoryState(snapshot.seedInventory);
      } else if (source === 'restore') {
        const defaultInventory = createInitialSeedInventorySnapshot();
        lastCommittedFingerprintRef.current.seed_inventory = fingerprintState(defaultInventory);
        useSeedInventoryStore.getState().resetToDemoInventory();
      }

      if (snapshot.soilCare) {
        lastCommittedFingerprintRef.current.soil_care = fingerprintState(snapshot.soilCare);
        useSoilCareStore.getState().hydrateSoilCareState(snapshot.soilCare);
      } else if (source === 'restore') {
        const defaultSoilCare = createInitialSoilCareSnapshot();
        lastCommittedFingerprintRef.current.soil_care = fingerprintState(defaultSoilCare);
        useSoilCareStore.getState().resetSoilCareState();
      }

      if (Array.isArray(snapshot.growingCycles)) {
        lastCommittedFingerprintRef.current.growing_cycles = fingerprintState(snapshot.growingCycles);
        setGrowingCycles(snapshot.growingCycles);
      } else if (source === 'restore') {
        lastCommittedFingerprintRef.current.growing_cycles = fingerprintState([]);
        setGrowingCycles([]);
      }
    });
  }, []);

  // Atomic JSON Import using replaceGardenState
  const importBackup = useCallback(async (jsonString: string): Promise<{ success: boolean; message: string }> => {
    const lang: Language = settings.language === 'en' ? 'en' : 'et';
    const result = await replaceGardenState(jsonString, { source: 'import', language: lang });
    if (result.ok) {
      const bedsLabel = formatLocalizedCount(result.snapshot.beds.length, lang, {
        etSingular: 'peenar',
        etPartitive: 'peenart',
        enSingular: 'bed',
        enPlural: 'beds'
      });
      const tasksLabel = formatLocalizedCount(result.snapshot.tasks.length, lang, {
        etSingular: 'aiatöö',
        etPartitive: 'aiatööd',
        enSingular: 'task',
        enPlural: 'tasks'
      });
      const journalLabel = formatLocalizedCount(result.snapshot.journal.length, lang, {
        etSingular: 'päevikukirje',
        etPartitive: 'päevikukirjet',
        enSingular: 'journal entry',
        enPlural: 'journal entries'
      });
      return {
        success: true,
        message:
          lang === 'en'
            ? `Backup restored (${bedsLabel}, ${tasksLabel}, ${journalLabel}).`
            : `Varukoopia taastatud (${bedsLabel}, ${tasksLabel}, ${journalLabel}).`
      };
    }
    return {
      success: false,
      message: result.error.message
    };
  }, [settings.language]);

  const addBed = (
    name: string,
    type: 'raisedBed' | 'inGroundBed' | 'greenhouse' | 'pot',
    width: number,
    length: number,
    coverType: 'none' | 'greenhouse' | 'fleece' | 'coldFrame',
    notes: string,
    config?: Partial<GardenBed>
  ): string => {
    const bedId = generateSafeId('bed');
    const newBed: GardenBed = {
      id: bedId,
      name,
      type,
      x: config?.x ?? Math.floor(Math.random() * 8) + 1,
      y: config?.y ?? Math.floor(Math.random() * 8) + 1,
      width,
      length,
      height:
        config?.dimensions?.wallHeightCm !== undefined
          ? Math.max(0.05, (config.dimensions.wallHeightCm + (config.dimensions.legHeightCm || 0)) / 100)
          : config?.height ?? 0.35,
      rotation: config?.rotation ?? 0,
      coverType,
      notes,
      plantings: config?.plantings ?? [],
      calculatedSunHours: config?.calculatedSunHours ?? 7.5,
      geometry: config?.geometry,
      structure: config?.structure,
      growingMethod: config?.growingMethod,
      dimensions: config?.dimensions,
      soilLayers: config?.soilLayers,
      features: config?.features
    };
    const entity = convertBedToGardenEntity(newBed);
    useYardStore.getState().addEntity(entity);
    return bedId;
  };

  const updateBedConfig = useCallback(
    (bedId: string, patch: Partial<GardenBed>) => {
      const prevBed = bedsRef.current.find((b) => b.id === bedId) || null;
      const storeEnt = useYardStore.getState().plan.entities.find((e) => e.id === bedId);

      if (storeEnt) {
        const prevBedData = storeEnt.bedData || {
          type: 'raisedBed' as const,
          coverType: 'none' as const,
          plantings: [],
          calculatedSunHours: 7.5
        };

        const nextGeom = patch.geometry !== undefined ? patch.geometry : prevBedData.geometry;
        let nextShapeType = storeEnt.shapeType;
        let nextCustomPolygon = storeEnt.customPolygon;

        if (patch.geometry !== undefined) {
          if (patch.geometry.type === 'circle') {
            nextShapeType = 'circle';
            nextCustomPolygon = undefined;
          } else if (patch.geometry.type === 'polygon' || patch.geometry.type === 'freeform') {
            nextShapeType = 'polygon';
            nextCustomPolygon = patch.geometry.points;
          } else {
            nextShapeType = 'rectangle';
            nextCustomPolygon = undefined;
          }
        }

        const nextDimensions = patch.dimensions !== undefined ? patch.dimensions : prevBedData.dimensions;
        const nextHeightM =
          patch.height !== undefined
            ? patch.height
            : nextDimensions
              ? Math.max(0.05, (nextDimensions.wallHeightCm + (nextDimensions.legHeightCm || 0)) / 100)
              : storeEnt.heightM;

        const nextFeatures = patch.features !== undefined ? patch.features : prevBedData.features;
        const nextStructure = patch.structure !== undefined ? patch.structure : prevBedData.structure;

        useYardStore.getState().updateEntity(bedId, {
          ...(patch.name !== undefined ? { name: patch.name } : {}),
          ...(patch.x !== undefined ? { x: patch.x } : {}),
          ...(patch.y !== undefined ? { y: patch.y } : {}),
          ...(patch.width !== undefined ? { width: patch.width } : {}),
          ...(patch.length !== undefined ? { length: patch.length } : {}),
          ...(patch.rotation !== undefined ? { rotation: ((patch.rotation % 360) + 360) % 360 } : {}),
          ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
          ...(nextStructure ? { subType: nextStructure } : {}),
          ...(nextFeatures?.material ? { materialType: nextFeatures.material } : {}),
          shapeType: nextShapeType,
          customPolygon: nextCustomPolygon,
          heightM: nextHeightM,
          bedData: {
            ...prevBedData,
            ...(patch.type !== undefined ? { type: patch.type } : {}),
            ...(patch.coverType !== undefined ? { coverType: patch.coverType } : {}),
            ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
            ...(patch.plantings !== undefined ? { plantings: patch.plantings } : {}),
            ...(patch.layoutMode !== undefined ? { layoutMode: patch.layoutMode } : {}),
            ...(patch.geometry !== undefined ? { geometry: nextGeom } : {}),
            ...(patch.structure !== undefined ? { structure: patch.structure } : {}),
            ...(patch.growingMethod !== undefined ? { growingMethod: patch.growingMethod } : {}),
            ...(patch.dimensions !== undefined ? { dimensions: patch.dimensions } : {}),
            ...(patch.soilLayers !== undefined ? { soilLayers: patch.soilLayers } : {}),
            ...(patch.features !== undefined ? { features: patch.features } : {})
          }
        });
      } else {
        setBeds((prev) => prev.map((b) => (b.id === bedId ? { ...b, ...patch } : b)));
      }

      // Trigger dimension/geometry impact automation without ever silently moving/deleting plantings
      const dimensionChanged =
        prevBed &&
        ((patch.width !== undefined && patch.width !== prevBed.width) ||
          (patch.length !== undefined && patch.length !== prevBed.length) ||
          (patch.height !== undefined && patch.height !== prevBed.height) ||
          patch.dimensions !== undefined ||
          patch.geometry !== undefined);

      if (dimensionChanged && prevBed) {
        const nextBed: GardenBed = {
          ...prevBed,
          ...patch,
          width: patch.width ?? prevBed.width,
          length: patch.length ?? prevBed.length,
          height:
            patch.height ??
            (patch.dimensions
              ? Math.max(0.05, (patch.dimensions.wallHeightCm + (patch.dimensions.legHeightCm || 0)) / 100)
              : prevBed.height),
          plantings: patch.plantings ?? prevBed.plantings
        };
        dispatchDomainEvent({
          id: generateSafeId('evt_bed_resize'),
          type: 'bed.dimensions.changed',
          occurredAt: new Date().toISOString(),
          prevBed,
          nextBed
        });
      }
    },
    [dispatchDomainEvent]
  );

  const duplicateBed = useCallback(
    (bedId: string): string | null => {
      const storePlan = useYardStore.getState().plan;
      const sourceEnt = storePlan.entities.find((e) => e.id === bedId);
      const sourceBed = beds.find((b) => b.id === bedId);
      if (!sourceEnt && !sourceBed) return null;

      const cloneId = generateSafeId('bed');
      const now = new Date().toISOString();

      if (sourceEnt) {
        const nextX = Math.max(0, Math.min(storePlan.widthM - sourceEnt.width, Math.round((sourceEnt.x + 0.6) * 100) / 100));
        const nextY = Math.max(0, Math.min(storePlan.lengthM - sourceEnt.length, Math.round((sourceEnt.y + 0.6) * 100) / 100));
        const clonedEntity: GardenEntity = {
          ...sourceEnt,
          id: cloneId,
          name: `${sourceEnt.name} (${language === 'en' ? 'copy' : 'koopia'})`,
          x: nextX,
          y: nextY,
          customPolygon: sourceEnt.customPolygon ? sourceEnt.customPolygon.map((p) => ({ ...p })) : undefined,
          bedData: sourceEnt.bedData
            ? {
                ...sourceEnt.bedData,
                plantings: []
              }
            : undefined,
          createdAt: now,
          updatedAt: now
        };
        useYardStore.getState().addEntity(clonedEntity);
        return cloneId;
      }

      if (sourceBed) {
        const clonedBed: GardenBed = {
          ...sourceBed,
          id: cloneId,
          name: `${sourceBed.name} (${language === 'en' ? 'copy' : 'koopia'})`,
          x: Math.round((sourceBed.x + 0.6) * 100) / 100,
          y: Math.round((sourceBed.y + 0.6) * 100) / 100,
          plantings: []
        };
        if (storePlan.entities.length > 0) {
          useYardStore.getState().addEntity(convertBedToGardenEntity(clonedBed));
        } else {
          setBeds((prev) => [...prev, clonedBed]);
        }
        return cloneId;
      }
      return null;
    },
    [beds, language]
  );

  const deleteBed = (bedId: string) => {
    const existsInStore = useYardStore.getState().plan.entities.some((e) => e.id === bedId);
    if (existsInStore) {
      useYardStore.getState().deleteEntity(bedId, false);
    } else {
      setBeds((prev) => prev.filter((b) => b.id !== bedId));
    }
  };

  const updateBedRotationPlan = useCallback((bedId: string, plan: RotationCyclePlan) => {
    const storeEnt = useYardStore.getState().plan.entities.find((e) => e.id === bedId);
    if (storeEnt) {
      useYardStore.getState().updateEntity(bedId, {
        bedData: {
          ...storeEnt.bedData,
          type: storeEnt.bedData?.type || 'raisedBed',
          coverType: storeEnt.bedData?.coverType || 'none',
          plantings: storeEnt.bedData?.plantings || [],
          calculatedSunHours: storeEnt.bedData?.calculatedSunHours || 7.5,
          notes: storeEnt.bedData?.notes,
          rotationPlan: plan,
          layoutMode: storeEnt.bedData?.layoutMode
        }
      });
    } else {
      setBeds((prev) => prev.map((b) => (b.id === bedId ? { ...b, rotationPlan: plan } : b)));
    }
  }, []);

  const addYardEntity = (preset: any, x?: number, y?: number): string => {
    const newId = generateSafeId('entity');
    const now = new Date().toISOString();
    const rawX = x !== undefined ? x : Math.floor(Math.random() * 8) + 2;
    const rawY = y !== undefined ? y : Math.floor(Math.random() * 8) + 2;
    const posX = Math.round(rawX * 2) / 2;
    const posY = Math.round(rawY * 2) / 2;

    const layerMapping: Record<string, string> = {
      structure: 'structures',
      bed: 'beds',
      tree: 'plants',
      shrub: 'plants',
      hedge: 'plants',
      path: 'infrastructure',
      water: 'infrastructure',
      furniture: 'furniture'
    };

    const newEntity: GardenEntity = {
      id: newId,
      name: preset.name,
      category: preset.category,
      subType: preset.subType,
      icon: preset.icon,
      x: posX,
      y: posY,
      elevationM: 0,
      rotation: 0,
      shapeType: preset.shapeType || 'rectangle',
      width: preset.defaultWidth,
      length: preset.defaultLength,
      heightM: preset.defaultHeight,
      shadowCasting: preset.shadowCasting ?? true,
      foliageOpacity: preset.foliageOpacity,
      materialType: preset.materialType || 'wood',
      color: preset.color || '#4F6B45',
      zIndex:
        preset.category === 'structure' ? 20 : preset.category === 'tree' ? 15 : preset.category === 'bed' ? 10 : 5,
      layerId: layerMapping[preset.category] || 'structures',
      locked: false,
      visible: true,
      tags: [preset.category, preset.subType],
      createdAt: now,
      updatedAt: now,
      bedData:
        preset.category === 'bed'
          ? {
              type:
                preset.bedData?.type ||
                (preset.subType === 'greenhouse'
                  ? 'greenhouse'
                  : preset.subType === 'pot' || preset.subType === 'vertical'
                    ? 'pot'
                    : preset.subType === 'inGroundBed' || preset.subType === 'polytunnel'
                      ? 'inGroundBed'
                      : 'raisedBed'),
              coverType:
                preset.bedData?.coverType || (preset.subType === 'greenhouse' ? 'greenhouse' : 'none'),
              plantings: [],
              calculatedSunHours: preset.bedData?.calculatedSunHours ?? 8.0,
              notes: preset.description,
              geometry: preset.bedData?.geometry ? { ...preset.bedData.geometry } : undefined,
              structure: preset.bedData?.structure,
              growingMethod: preset.bedData?.growingMethod,
              dimensions: preset.bedData?.dimensions ? { ...preset.bedData.dimensions } : undefined,
              soilLayers: preset.bedData?.soilLayers
                ? preset.bedData.soilLayers.map(
                    (layer: NonNullable<GardenBed['soilLayers']>[number]) => ({ ...layer })
                  )
                : undefined,
              features: preset.bedData?.features
                ? {
                    ...preset.bedData.features,
                    accessSides: preset.bedData.features.accessSides
                      ? [...preset.bedData.features.accessSides]
                      : undefined,
                    coldFrame: preset.bedData.features.coldFrame
                      ? { ...preset.bedData.features.coldFrame }
                      : undefined,
                    greenhouseTunnel: preset.bedData.features.greenhouseTunnel
                      ? { ...preset.bedData.features.greenhouseTunnel }
                      : undefined,
                    terraced: preset.bedData.features.terraced
                      ? { ...preset.bedData.features.terraced }
                      : undefined,
                    perennial: preset.bedData.features.perennial
                      ? {
                          ...preset.bedData.features.perennial,
                          primaryCrops: [...preset.bedData.features.perennial.primaryCrops]
                        }
                      : undefined,
                    ground: preset.bedData.features.ground
                      ? { ...preset.bedData.features.ground }
                      : undefined
                  }
                : undefined
            }
          : undefined,
      botanicalData: preset.botanicalData
    };

    useYardStore.getState().addEntity(newEntity);
    return newId;
  };

  const updateYardEntity = (id: string, updates: Partial<GardenEntity>) => {
    useYardStore.getState().updateEntity(id, updates);
  };

  const deleteYardEntity = (id: string) => {
    useYardStore.getState().deleteEntity(id, false);
  };

  const toggleLayerVisibility = (layerId: string) => {
    useYardStore.getState().toggleLayerVisibility(layerId);
  };

  const toggleLayerLock = (layerId: string) => {
    useYardStore.getState().toggleLayerLock(layerId);
  };

  const updateYardDimensions = (widthM: number, lengthM: number, northAngleDeg?: number) => {
    useYardStore.getState().updateYardDimensions(widthM, lengthM);
    if (northAngleDeg !== undefined) {
      useYardStore.getState().updateNorthAngle(northAngleDeg);
    }
    setSettings((prev) => ({
      ...prev,
      yardWidthM: widthM,
      yardLengthM: lengthM,
      northAngle: northAngleDeg !== undefined ? northAngleDeg : prev.northAngle
    }));
  };

  const commitBedDataUpdate = useCallback(
    (
      bedId: string,
      updater: (
        existingPlantings: BedPlantingCell[],
        existingMode: BedLayoutMode | undefined,
        bedDims: { length: number; width: number }
      ) => { plantings: BedPlantingCell[]; layoutMode?: BedLayoutMode }
    ) => {
      const storeEnt = useYardStore.getState().plan.entities.find((e) => e.id === bedId);
      if (storeEnt) {
        const fallbackBed = beds.find((b) => b.id === bedId);
        const existingPlantings = storeEnt.bedData?.plantings || fallbackBed?.plantings || [];
        const existingMode = storeEnt.bedData?.layoutMode || fallbackBed?.layoutMode;
        const result = updater(existingPlantings, existingMode, {
          length: storeEnt.length,
          width: storeEnt.width
        });
        useYardStore.getState().updateEntity(bedId, {
          bedData: {
            ...storeEnt.bedData,
            type: storeEnt.bedData?.type || 'raisedBed',
            coverType: storeEnt.bedData?.coverType || 'none',
            plantings: result.plantings,
            calculatedSunHours: storeEnt.bedData?.calculatedSunHours || 7.5,
            notes: storeEnt.bedData?.notes,
            rotationPlan: storeEnt.bedData?.rotationPlan,
            layoutMode: result.layoutMode !== undefined ? result.layoutMode : existingMode
          }
        });
      } else {
        setBeds((prev) =>
          prev.map((bed) => {
            if (bed.id !== bedId) return bed;
            const result = updater(bed.plantings, bed.layoutMode, {
              length: bed.length,
              width: bed.width
            });
            return {
              ...bed,
              plantings: result.plantings,
              layoutMode: result.layoutMode !== undefined ? result.layoutMode : bed.layoutMode
            };
          })
        );
      }
    },
    [beds]
  );

  const plantInBed = (bedId: string, plant: Plant, gridX: number, gridY: number, seasonWave?: SeasonWave) => {
    recordLastUsedBed(bedId);
    const newCell: BedPlantingCell = {
      id: generateSafeId(`cell_${gridX}_${gridY}`),
      bedId,
      plantId: plant.id,
      plantName: plant.name,
      plantIcon: plant.icon,
      gridX,
      gridY,
      year: new Date().getFullYear(),
      dateAdded: new Date().toISOString().split('T')[0],
      placementMode: 'grid',
      ...(seasonWave ? { seasonWave } : {})
    };

    commitBedDataUpdate(bedId, (existingPlantings, existingMode) => ({
      plantings: [
        ...existingPlantings.filter((c) => {
          if (c.gridX !== gridX || c.gridY !== gridY) return true;
          if (!seasonWave) return false;
          const existingWave: SeasonWave = c.seasonWave || 'summer';
          return existingWave !== seasonWave;
        }),
        newCell
      ],
      layoutMode: existingMode
    }));
  };

  const removePlantFromBed = (bedId: string, gridX: number, gridY: number, seasonWave?: SeasonWave) => {
    commitBedDataUpdate(bedId, (existingPlantings, existingMode) => ({
      plantings: existingPlantings.filter((c) => {
        if (c.gridX !== gridX || c.gridY !== gridY) return true;
        if (!seasonWave) return false;
        const existingWave: SeasonWave = c.seasonWave || 'summer';
        return existingWave !== seasonWave;
      }),
      layoutMode: existingMode
    }));
  };

  const setBedLayoutMode = useCallback(
    (bedId: string, mode: BedLayoutMode, nextPlantings?: BedPlantingCell[]) => {
      commitBedDataUpdate(bedId, (existingPlantings) => ({
        plantings: nextPlantings !== undefined ? nextPlantings : existingPlantings,
        layoutMode: mode
      }));
    },
    [commitBedDataUpdate]
  );

  const replaceBedPlantings = useCallback(
    (bedId: string, plantings: BedPlantingCell[], layoutMode?: BedLayoutMode) => {
      commitBedDataUpdate(bedId, (_existingPlantings, existingMode) => ({
        plantings,
        layoutMode: layoutMode !== undefined ? layoutMode : existingMode
      }));
    },
    [commitBedDataUpdate]
  );

  const plantFreeInBed = useCallback(
    (bedId: string, plant: Plant, xCm: number, yCm: number, seasonWave?: SeasonWave) => {
      recordLastUsedBed(bedId);
      commitBedDataUpdate(bedId, (existingPlantings, _existingMode, dims) => {
        const lengthCm = Math.max(50, Math.round(dims.length * 100));
        const widthCm = Math.max(50, Math.round(dims.width * 100));
        const clampedX = Math.round(Math.max(5, Math.min(lengthCm - 5, xCm)));
        const clampedY = Math.round(Math.max(5, Math.min(widthCm - 5, yCm)));
        const cols = Math.max(3, Math.round(dims.length / 0.5));
        const rows = Math.max(2, Math.round(dims.width / 0.5));
        const gridX = Math.max(0, Math.min(cols - 1, Math.floor((clampedX / lengthCm) * cols)));
        const gridY = Math.max(0, Math.min(rows - 1, Math.floor((clampedY / widthCm) * rows)));
        const newPlanting: BedPlantingCell = {
          id: generateSafeId(`free_${clampedX}_${clampedY}`),
          bedId,
          plantId: plant.id,
          plantName: plant.name,
          plantIcon: plant.icon,
          gridX,
          gridY,
          xCm: clampedX,
          yCm: clampedY,
          placementMode: 'free',
          ...(seasonWave ? { seasonWave } : {}),
          year: new Date().getFullYear(),
          dateAdded: new Date().toISOString().split('T')[0]
        };
        return {
          plantings: [...existingPlantings, newPlanting],
          layoutMode: 'free'
        };
      });
    },
    [commitBedDataUpdate, recordLastUsedBed]
  );

  const movePlantInBed = useCallback(
    (bedId: string, plantingId: string, xCm: number, yCm: number) => {
      commitBedDataUpdate(bedId, (existingPlantings, existingMode, dims) => {
        const lengthCm = Math.max(50, Math.round(dims.length * 100));
        const widthCm = Math.max(50, Math.round(dims.width * 100));
        const clampedX = Math.round(Math.max(5, Math.min(lengthCm - 5, xCm)));
        const clampedY = Math.round(Math.max(5, Math.min(widthCm - 5, yCm)));
        const cols = Math.max(3, Math.round(dims.length / 0.5));
        const rows = Math.max(2, Math.round(dims.width / 0.5));
        const gridX = Math.max(0, Math.min(cols - 1, Math.floor((clampedX / lengthCm) * cols)));
        const gridY = Math.max(0, Math.min(rows - 1, Math.floor((clampedY / widthCm) * rows)));
        return {
          plantings: existingPlantings.map((item) =>
            item.id === plantingId
              ? { ...item, xCm: clampedX, yCm: clampedY, gridX, gridY, placementMode: 'free' }
              : item
          ),
          layoutMode: existingMode || 'free'
        };
      });
    },
    [commitBedDataUpdate]
  );

  const removePlantById = useCallback(
    (bedId: string, plantingId: string) => {
      commitBedDataUpdate(bedId, (existingPlantings, existingMode) => ({
        plantings: existingPlantings.filter((c) => c.id !== plantingId),
        layoutMode: existingMode
      }));
    },
    [commitBedDataUpdate]
  );

  const addPlant = (
    name: string,
    family: string,
    icon: string,
    daysToMaturity: number,
    spacingCm: number,
    depthCm: number,
    description: string
  ) => {
    const newPlant: Plant = {
      id: generateSafeId('custom_plant'),
      name,
      scientificName: '',
      family,
      icon: icon.trim() || '🌱',
      varieties: [],
      optimalSowDateStart: '04-15',
      optimalPlantOutDate: '05-20',
      optimalHarvestDate: '08-10',
      sunNeed: 'full',
      sunHoursMin: 6,
      waterNeed: 'medium',
      spacingCm,
      rowSpacingCm: spacingCm + 15,
      depthCm,
      daysToMaturity,
      weeksBeforeFrostSowIndoors: null,
      weeksAfterFrostPlantOut: null,
      greenhouseShiftWeeks: null,
      companionsGood: [],
      companionsBad: [],
      description,
      isNordicSuitable: true,
      isCustom: true
    };
    setPlants((prev) => [newPlant, ...prev]);
  };

  const addTask = (
    title: string,
    dueDate: string,
    category: 'sow' | 'water' | 'plant' | 'feed' | 'harvest' | 'general',
    meta?: {
      plantId?: string | null;
      bedId?: string | null;
      bedName?: string | null;
      milestoneKey?: string | null;
      source?: 'manual' | 'milestone';
      scheduleSource?: ScheduleSource;
    }
  ): string => {
    const existingByKey = meta?.milestoneKey
      ? tasks.find((t) => t.milestoneKey === meta.milestoneKey)
      : undefined;
    if (existingByKey) {
      return existingByKey.id;
    }

    const id = generateSafeId('task');
    const resolvedSource = meta?.source ?? 'manual';
    const newTask: Task = {
      id,
      title,
      completed: false,
      dueDate,
      category,
      plantId: meta?.plantId ?? null,
      bedId: meta?.bedId ?? null,
      bedName: meta?.bedName ?? null,
      milestoneKey: meta?.milestoneKey ?? null,
      source: resolvedSource,
      scheduleSource: meta?.scheduleSource ?? (resolvedSource === 'milestone' ? 'relative_to_event' : 'user_fixed'),
      createdAt: new Date().toISOString().split('T')[0]
    };
    setTasks((prev) => [newTask, ...prev]);
    return id;
  };

  const addTasksBatch = (
    items: Array<{
      title: string;
      dueDate: string;
      category: 'sow' | 'water' | 'plant' | 'feed' | 'harvest' | 'general';
      plantId?: string | null;
      bedId?: string | null;
      bedName?: string | null;
      milestoneKey?: string | null;
      source?: 'manual' | 'milestone';
    }>
  ): string[] => {
    if (items.length === 0) return [];
    const createdAt = new Date().toISOString().split('T')[0];
    const existingKeys = new Set(tasks.map((t) => t.milestoneKey).filter(Boolean) as string[]);
    const newTasks: Task[] = [];

    for (const item of items) {
      if (item.milestoneKey && existingKeys.has(item.milestoneKey)) continue;
      if (item.milestoneKey) existingKeys.add(item.milestoneKey);
      const resolvedSource = item.source ?? 'milestone';
      newTasks.push({
        id: generateSafeId('task'),
        title: item.title,
        completed: false,
        dueDate: item.dueDate,
        category: item.category,
        plantId: item.plantId ?? null,
        bedId: item.bedId ?? null,
        bedName: item.bedName ?? null,
        milestoneKey: item.milestoneKey ?? null,
        source: resolvedSource,
        scheduleSource: resolvedSource === 'milestone' ? 'relative_to_event' : 'user_fixed',
        createdAt
      });
    }

    if (newTasks.length > 0) {
      setTasks((prev) => [...newTasks, ...prev]);
    }
    return newTasks.map((t) => t.id);
  };

  const rescheduleTask = (taskId: string, newDueDate: string) => {
    // User explicitly chose a date -> lock as user_fixed so automation never overrides it
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId ? { ...t, dueDate: newDueDate, scheduleSource: 'user_fixed', userEdited: true } : t
      )
    );
  };

  const updateTaskReminder = useCallback(
    (taskId: string, enabled: boolean, time: string | null) => {
      setTasks((prev) =>
        prev.map((t) =>
          t.id === taskId
            ? {
                ...t,
                reminderEnabled: enabled,
                reminderTime: enabled ? time : null
              }
            : t
        )
      );
    },
    []
  );

  const removeTasksByIds = useCallback((taskIds: string[]) => {
    if (taskIds.length === 0) return;
    const idSet = new Set(taskIds);
    setTasks((prev) => prev.filter((t) => !idSet.has(t.id)));
  }, []);

  const completeTasksBatch = useCallback(
    (taskIds: string[]): TaskBatchSnapshot[] => {
      const { nextTasks, snapshots } = applyBatchComplete(tasks, taskIds);
      if (snapshots.length > 0) {
        setTasks(nextTasks);
      }
      return snapshots;
    },
    [tasks]
  );

  const deferTasksBatch = useCallback(
    (taskIds: string[], days: number): TaskBatchSnapshot[] => {
      const fallbackDate = getTodayInTimeZone(weather.timezone);
      const { nextTasks, snapshots } = applyBatchDefer(tasks, taskIds, days, fallbackDate);
      if (snapshots.length > 0) {
        setTasks(nextTasks);
      }
      return snapshots;
    },
    [tasks, weather.timezone]
  );

  const restoreTasksSnapshot = useCallback((snapshots: TaskBatchSnapshot[]) => {
    if (snapshots.length === 0) return;
    setTasks((prev) => applyTasksSnapshotRestore(prev, snapshots));
  }, []);

  const toggleTask = useCallback((taskId: string) => {
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, completed: !t.completed } : t)));
  }, []);

  const deleteTask = useCallback((taskId: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
  }, []);

  const syncNextStageTaskForCycle = useCallback(
    (cycle: GrowingCycle) => {
      const todayIso = getTodayInTimeZone(weather.timezone);
      const matchedPlant = cycle.plantId ? plants.find((p) => p.id === cycle.plantId) ?? null : null;
      const draft = buildNextStageTaskDraft(cycle, {
        language,
        plant: matchedPlant
      });
      setTasks((prev) =>
        applyCycleTaskSync(prev, cycle, draft, () => generateSafeId('task'), todayIso)
      );
    },
    [language, plants, weather.timezone]
  );

  const addGrowingCycle = useCallback(
    (input: {
      plantId?: string | null;
      plantName: string;
      plantIcon?: string;
      variety?: string;
      seasonYear?: number;
      method: GrowingCycleMethod;
      initialStage?: Exclude<GrowingCycleStage, 'completed'>;
      bedId?: string | null;
      bedName?: string | null;
      locationNote?: string;
      plannedDate: string;
      actualStageDate?: string;
      notes?: string;
    }): GrowingCycle => {
      const created = createGrowingCycle(growingCyclesRef.current, {
        ...input,
        id: generateSafeId('cycle')
      });
      if (created.bedId) {
        recordLastUsedBed(created.bedId);
      }
      const nextCycles = [created, ...growingCyclesRef.current];
      growingCyclesRef.current = nextCycles;
      setGrowingCycles(nextCycles);

      const nowIso = new Date().toISOString();
      if (created.stage === 'sown' && created.actualDates.sown) {
        dispatchDomainEvent(
          {
            id: generateSafeId('evt_sow'),
            type: 'sowing.recorded',
            occurredAt: nowIso,
            cycleId: created.id,
            actualDate: created.actualDates.sown
          },
          { growingCycles: nextCycles }
        );
      } else if (created.stage === 'germinated' && created.actualDates.germinated) {
        dispatchDomainEvent(
          {
            id: generateSafeId('evt_germ'),
            type: 'germination.recorded',
            occurredAt: nowIso,
            cycleId: created.id,
            actualDate: created.actualDates.germinated
          },
          { growingCycles: nextCycles }
        );
      } else if (created.stage === 'transplanted' && created.actualDates.transplanted) {
        dispatchDomainEvent(
          {
            id: generateSafeId('evt_trans'),
            type: 'transplant.recorded',
            occurredAt: nowIso,
            cycleId: created.id,
            actualDate: created.actualDates.transplanted,
            bedId: created.bedId,
            bedName: created.bedName
          },
          { growingCycles: nextCycles }
        );
      } else {
        syncNextStageTaskForCycle(created);
      }
      return created;
    },
    [dispatchDomainEvent, recordLastUsedBed, syncNextStageTaskForCycle]
  );

  const advanceGrowingCycleStage = useCallback(
    (
      cycleId: string,
      targetStage: Exclude<GrowingCycleStage, 'completed'>,
      actualDate: string,
      options?: {
        bedId?: string | null;
        bedName?: string | null;
      }
    ) => {
      const current = growingCyclesRef.current.find((c) => c.id === cycleId);
      if (!current) return;
      const wasDateAlreadyRecorded =
        targetStage !== 'planned' && Boolean(current.actualDates[targetStage]);
      const baseUpdated = transitionGrowingCycleStage(current, targetStage, actualDate);
      const updated: GrowingCycle = {
        ...baseUpdated,
        ...(options?.bedId !== undefined ? { bedId: options.bedId } : {}),
        ...(options?.bedName !== undefined ? { bedName: options.bedName } : {})
      };
      if (updated.bedId) {
        recordLastUsedBed(updated.bedId);
      }
      const nextCycles = growingCyclesRef.current.map((c) => (c.id === cycleId ? updated : c));
      growingCyclesRef.current = nextCycles;
      setGrowingCycles(nextCycles);

      const nowIso = new Date().toISOString();
      if (targetStage === 'sown') {
        dispatchDomainEvent(
          {
            id: generateSafeId('evt_sow'),
            type: 'sowing.recorded',
            occurredAt: nowIso,
            cycleId,
            actualDate: updated.actualDates.sown || actualDate,
            isDateCorrection: wasDateAlreadyRecorded
          },
          { growingCycles: nextCycles }
        );
      } else if (targetStage === 'germinated') {
        dispatchDomainEvent(
          {
            id: generateSafeId('evt_germ'),
            type: 'germination.recorded',
            occurredAt: nowIso,
            cycleId,
            actualDate: updated.actualDates.germinated || actualDate,
            isDateCorrection: wasDateAlreadyRecorded
          },
          { growingCycles: nextCycles }
        );
      } else if (targetStage === 'transplanted') {
        dispatchDomainEvent(
          {
            id: generateSafeId('evt_trans'),
            type: 'transplant.recorded',
            occurredAt: nowIso,
            cycleId,
            actualDate: updated.actualDates.transplanted || actualDate,
            bedId: updated.bedId,
            bedName: updated.bedName,
            isDateCorrection: wasDateAlreadyRecorded
          },
          { growingCycles: nextCycles }
        );
      } else {
        syncNextStageTaskForCycle(updated);
      }
    },
    [dispatchDomainEvent, recordLastUsedBed, syncNextStageTaskForCycle]
  );

  const correctGrowingCycleStageDate = useCallback(
    (
      cycleId: string,
      stage: Exclude<GrowingCycleStage, 'planned' | 'completed'>,
      newActualDate: string
    ) => {
      const current = growingCyclesRef.current.find((c) => c.id === cycleId);
      if (!current) return;
      const nowIso = new Date().toISOString();
      const updated: GrowingCycle = {
        ...current,
        actualDates: {
          ...current.actualDates,
          [stage]: newActualDate
        },
        updatedAt: nowIso
      };
      const nextCycles = growingCyclesRef.current.map((c) => (c.id === cycleId ? updated : c));
      growingCyclesRef.current = nextCycles;
      setGrowingCycles(nextCycles);

      if (stage === 'sown') {
        dispatchDomainEvent(
          {
            id: generateSafeId('evt_sow_fix'),
            type: 'sowing.recorded',
            occurredAt: nowIso,
            cycleId,
            actualDate: newActualDate,
            isDateCorrection: true
          },
          { growingCycles: nextCycles }
        );
      } else if (stage === 'germinated') {
        dispatchDomainEvent(
          {
            id: generateSafeId('evt_germ_fix'),
            type: 'germination.recorded',
            occurredAt: nowIso,
            cycleId,
            actualDate: newActualDate,
            isDateCorrection: true
          },
          { growingCycles: nextCycles }
        );
      } else if (stage === 'transplanted') {
        dispatchDomainEvent(
          {
            id: generateSafeId('evt_trans_fix'),
            type: 'transplant.recorded',
            occurredAt: nowIso,
            cycleId,
            actualDate: newActualDate,
            bedId: updated.bedId,
            bedName: updated.bedName,
            isDateCorrection: true
          },
          { growingCycles: nextCycles }
        );
      } else {
        syncNextStageTaskForCycle(updated);
      }
    },
    [dispatchDomainEvent, syncNextStageTaskForCycle]
  );

  const updateGrowingCycle = useCallback(
    (
      cycleId: string,
      patch: Partial<
        Pick<
          GrowingCycle,
          'variety' | 'method' | 'bedId' | 'bedName' | 'locationNote' | 'plannedDate' | 'notes' | 'seasonYear'
        >
      >
    ) => {
      const nowIso = new Date().toISOString();
      if (patch.bedId) {
        recordLastUsedBed(patch.bedId);
      }
      setGrowingCycles((prev) =>
        prev.map((c) =>
          c.id === cycleId
            ? {
                ...c,
                ...patch,
                updatedAt: nowIso
              }
            : c
        )
      );
    },
    [recordLastUsedBed]
  );

  const resowGrowingCycle = useCallback(
    (
      cycleId: string,
      options?: {
        plannedDate?: string;
        initialStage?: Exclude<GrowingCycleStage, 'completed'>;
        actualStageDate?: string;
        bedId?: string | null;
        bedName?: string | null;
        notes?: string;
      }
    ): GrowingCycle | null => {
      const source = growingCyclesRef.current.find((c) => c.id === cycleId);
      if (!source) return null;
      const todayIso = getTodayInTimeZone(weather.timezone);
      const created = buildResowCycle(growingCyclesRef.current, source, {
        id: generateSafeId('cycle'),
        plannedDate: options?.plannedDate || todayIso,
        initialStage: options?.initialStage ?? 'planned',
        actualStageDate: options?.actualStageDate,
        bedId: options?.bedId,
        bedName: options?.bedName,
        notes: options?.notes
      });
      const nextCycles = [created, ...growingCyclesRef.current];
      growingCyclesRef.current = nextCycles;
      setGrowingCycles(nextCycles);

      if (created.stage === 'sown' && created.actualDates.sown) {
        dispatchDomainEvent(
          {
            id: generateSafeId('evt_resow'),
            type: 'sowing.recorded',
            occurredAt: new Date().toISOString(),
            cycleId: created.id,
            actualDate: created.actualDates.sown
          },
          { growingCycles: nextCycles }
        );
      } else {
        syncNextStageTaskForCycle(created);
      }
      return created;
    },
    [dispatchDomainEvent, syncNextStageTaskForCycle, weather.timezone]
  );

  const closeGrowingCycle = useCallback(
    (
      cycleId: string,
      input: {
        outcome: GrowingCycleOutcome;
        closedDate: string;
        outcomeNote?: string;
      }
    ) => {
      const current = growingCyclesRef.current.find((c) => c.id === cycleId);
      if (!current) return;
      const closed = closeGrowingCycleRecord(current, input);
      const nextCycles = growingCyclesRef.current.map((c) => (c.id === cycleId ? closed : c));
      growingCyclesRef.current = nextCycles;
      setGrowingCycles(nextCycles);

      dispatchDomainEvent(
        {
          id: generateSafeId('evt_close'),
          type: 'cycle.closed',
          occurredAt: new Date().toISOString(),
          cycleId,
          outcome: input.outcome,
          closedDate: closed.actualDates.completed || input.closedDate,
          outcomeNote: input.outcomeNote
        },
        { growingCycles: nextCycles }
      );
    },
    [dispatchDomainEvent]
  );

  const deleteGrowingCycle = useCallback((cycleId: string) => {
    setGrowingCycles((prev) => prev.filter((c) => c.id !== cycleId));
    setTasks((prev) => prev.filter((t) => !(isCycleStageTask(t, cycleId) && !t.completed)));
  }, []);

  const copyGrowingCyclesToNextYear = useCallback(
    (sourceYear: number, targetYear?: number) => {
      const resolvedTargetYear = targetYear ?? sourceYear + 1;
      const { created, skippedCount } = copySeasonPlanToNextYear(
        growingCyclesRef.current,
        sourceYear,
        resolvedTargetYear,
        () => generateSafeId('cycle')
      );
      if (created.length > 0) {
        setGrowingCycles((prev) => [...created, ...prev]);
        const todayIso = getTodayInTimeZone(weather.timezone);
        setTasks((prevTasks) => {
          let nextTasks = prevTasks;
          for (const cycle of created) {
            const matchedPlant = cycle.plantId ? plants.find((p) => p.id === cycle.plantId) ?? null : null;
            const draft = buildNextStageTaskDraft(cycle, { language, plant: matchedPlant });
            nextTasks = applyCycleTaskSync(
              nextTasks,
              cycle,
              draft,
              () => generateSafeId('task'),
              todayIso
            );
          }
          return nextTasks;
        });
      }
      return {
        createdCount: created.length,
        skippedCount,
        targetYear: resolvedTargetYear
      };
    },
    [language, plants, weather.timezone]
  );

  // Synchronize <html lang> with live user language preference
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.lang = language;
  }, [language]);

  const addJournalEntry = (
    title: string,
    content: string,
    category: 'observation' | 'harvest' | 'problem' | 'weather',
    date: string,
    photoUrl?: string | null,
    plantId?: string | null,
    plantName?: string | null,
    yieldAmount?: number | null,
    yieldUnit?: 'kg' | 'g' | 'tk' | null,
    growthStage?: string | null,
    growthProgressPct?: number | null,
    harvestMeta?: {
      bedId?: string | null;
      bedName?: string | null;
      harvestWeightKg?: number | null;
      harvestQuality?: HarvestQuality | null;
      linkedCycleId?: string | null;
    } | null
  ) => {
    const newEntry: JournalEntry = {
      id: generateSafeId('journal'),
      title,
      content,
      category,
      date,
      entryType: 'user_note',
      photoUrl: photoUrl || null,
      plantId: plantId || null,
      plantName: plantName || null,
      yieldAmount: yieldAmount !== undefined ? yieldAmount : null,
      yieldUnit: yieldUnit || null,
      growthStage: growthStage || null,
      growthProgressPct: growthProgressPct !== undefined ? growthProgressPct : null,
      ...(harvestMeta?.bedId !== undefined ? { bedId: harvestMeta.bedId } : {}),
      ...(harvestMeta?.bedName !== undefined ? { bedName: harvestMeta.bedName } : {}),
      ...(harvestMeta?.harvestWeightKg !== undefined ? { harvestWeightKg: harvestMeta.harvestWeightKg } : {}),
      ...(harvestMeta?.harvestQuality !== undefined ? { harvestQuality: harvestMeta.harvestQuality } : {}),
      ...(harvestMeta?.linkedCycleId !== undefined ? { linkedCycleId: harvestMeta.linkedCycleId } : {})
    };

    if (harvestMeta?.bedId) {
      recordLastUsedBed(harvestMeta.bedId);
    }

    const nextJournal = [newEntry, ...journalRef.current];
    journalRef.current = nextJournal;
    setJournal(nextJournal);

    if (category === 'harvest') {
      const computedWeightKg =
        typeof harvestMeta?.harvestWeightKg === 'number' && Number.isFinite(harvestMeta.harvestWeightKg)
          ? harvestMeta.harvestWeightKg
          : typeof yieldAmount === 'number' && Number.isFinite(yieldAmount)
            ? yieldUnit === 'g'
              ? yieldAmount / 1000
              : yieldUnit === 'kg'
                ? yieldAmount
                : 0
            : 0;

      dispatchDomainEvent(
        {
          id: generateSafeId('evt_harvest'),
          type: 'harvest.recorded',
          occurredAt: new Date().toISOString(),
          entryId: newEntry.id,
          date,
          plantId: plantId || null,
          plantName: plantName || null,
          bedId: harvestMeta?.bedId ?? null,
          bedName: harvestMeta?.bedName ?? null,
          linkedCycleId: harvestMeta?.linkedCycleId ?? null,
          weightKg: computedWeightKg
        },
        { journal: nextJournal }
      );
    }
  };

  const quickWaterAllPlants = useCallback(() => {
    const today = getTodayInTimeZone(weather.timezone);
    const timeNow = formatTimeInTimeZone(new Date(), weather.timezone);
    const totalPlantings = beds.reduce((sum, b) => sum + b.plantings.length, 0);

    dispatchDomainEvent({
      id: generateSafeId('evt_water'),
      type: 'watering.recorded',
      occurredAt: new Date().toISOString(),
      date: today,
      timeLabel: timeNow,
      bedsCount: beds.length,
      plantingsCount: totalPlantings,
      soilType,
      weather
    });

    return {
      wateredCount: beds.length,
      message: `Kastmine märgitud (${beds.length} peenart, ${totalPlantings} taime). Päevikusündmus ja järgmine kastmiskontroll uuendatud.`
    };
  }, [beds, dispatchDomainEvent, soilType, weather]);

  const updateSettings = (
    locationName: string,
    lat: number,
    lng: number,
    springFrostDate: string,
    autumnFrostDate: string,
    themeMode?: string,
    newSoilType?: 'sandy' | 'loam' | 'clay',
    newMicroclimateOffset?: number,
    newAdvancedMode?: boolean,
    newNordicRegion?: AppSettings['nordicRegion']
  ) => {
    if (newSoilType) setSoilTypeState(newSoilType);
    setSettings((prev) => ({
      ...prev,
      locationName,
      lat,
      lng,
      springFrostDate,
      autumnFrostDate,
      themeMode: themeMode || prev.themeMode,
      soilType: newSoilType || prev.soilType,
      microclimateOffset: newMicroclimateOffset !== undefined ? newMicroclimateOffset : prev.microclimateOffset,
      advancedMode: newAdvancedMode !== undefined ? newAdvancedMode : prev.advancedMode,
      nordicRegion: newNordicRegion || prev.nordicRegion
    }));
  };

  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    if (typeof document !== 'undefined') {
      return document.documentElement.classList.contains('dark');
    }
    return false;
  });

  useEffect(() => {
    syncThemeColorMeta(undefined, isDarkMode);
  }, [isDarkMode]);

  const toggleDarkMode = () => {
    setIsDarkMode((prev) => {
      const next = !prev;
      if (typeof document !== 'undefined') {
        document.documentElement.classList.toggle('dark', next);
        try {
          localStorage.setItem('kulv-theme', next ? 'dark' : 'light');
        } catch {
          // ignore
        }
        syncThemeColorMeta(undefined, next);
      }
      return next;
    });
  };

  const deleteJournalEntry = (entryId: string) => {
    setJournal((prev) => prev.filter((j) => j.id !== entryId));
  };

  const resetToDefaults = () => {
    const defaultBackup: GardenBackup = {
      version: '2.0.0',
      exportedAt: new Date().toISOString(),
      appName: 'KÜLV – Aia- ja taimekasvatuse planeerija',
      settings: INITIAL_SETTINGS,
      beds: INITIAL_BEDS,
      journal: INITIAL_JOURNAL,
      tasks: INITIAL_TASKS,
      customPlants: [],
      yardPlan: INITIAL_YARD_PLAN,
      cropRotation: createInitialCropRotationSnapshot(),
      microclimateProfile: MicroclimateEngine.calculateProfile([]),
      seedInventory: createInitialSeedInventorySnapshot(),
      soilCare: createInitialSoilCareSnapshot(),
      growingCycles: []
    };
    replaceGardenState(defaultBackup, { source: 'restore' }).catch((err) => {
      console.error('[KÜLV] Reset to defaults persistence failed:', err);
    });
  };

  const localizedWeather = useMemo(
    () => localizeWeatherInfo(weather, language),
    [weather, language]
  );

  const contextValue = useMemo<GardenContextType>(
    () => ({
      plants,
      beds,
      tasks,
      journal,
      growingCycles,
      automationLog,
      clearAutomationLog,
      lastBedResizeImpact,
      dismissBedResizeImpact,
      startupReconciliation,
      lastUsedBedId,
      recordLastUsedBed,
      settings,
      yardPlan,
      weather: localizedWeather,
      isWeatherLoading,
      saveStatus,
      saveState,
      retrySave,
      language,
      setLanguage,
      t,
      refreshWeather,
      exportBackup,
      importBackup,
      isDarkMode,
      toggleDarkMode,
      resetToDefaults,
      quickWaterAllPlants,
      scheduleFrostProtectionTask,
      soilType,
      setSoilType,
      microclimateProfile,
      updateMicroclimateOffset,
      addMicroclimateSample,
      removeMicroclimateSample,
      addBed,
      updateBedConfig,
      duplicateBed,
      deleteBed,
      updateBedRotationPlan,
      plantInBed,
      removePlantFromBed,
      setBedLayoutMode,
      replaceBedPlantings,
      plantFreeInBed,
      movePlantInBed,
      removePlantById,
      addPlant,
      addTask,
      addTasksBatch,
      rescheduleTask,
      updateTaskReminder,
      removeTasksByIds,
      completeTasksBatch,
      deferTasksBatch,
      restoreTasksSnapshot,
      toggleTask,
      deleteTask,
      addGrowingCycle,
      advanceGrowingCycleStage,
      correctGrowingCycleStageDate,
      updateGrowingCycle,
      resowGrowingCycle,
      closeGrowingCycle,
      deleteGrowingCycle,
      copyGrowingCyclesToNextYear,
      addJournalEntry,
      deleteJournalEntry,
      updateSettings,
      addYardEntity,
      updateYardEntity,
      deleteYardEntity,
      toggleLayerVisibility,
      toggleLayerLock,
      updateYardDimensions,
      showWarnings,
      toggleShowWarnings,
      isHydrated
    }),
    [
      plants,
      beds,
      tasks,
      journal,
      growingCycles,
      automationLog,
      clearAutomationLog,
      lastBedResizeImpact,
      dismissBedResizeImpact,
      startupReconciliation,
      lastUsedBedId,
      recordLastUsedBed,
      settings,
      yardPlan,
      localizedWeather,
      isWeatherLoading,
      saveStatus,
      saveState,
      retrySave,
      language,
      setLanguage,
      t,
      refreshWeather,
      exportBackup,
      importBackup,
      isDarkMode,
      toggleDarkMode,
      resetToDefaults,
      quickWaterAllPlants,
      scheduleFrostProtectionTask,
      soilType,
      setSoilType,
      microclimateProfile,
      updateMicroclimateOffset,
      addMicroclimateSample,
      removeMicroclimateSample,
      addBed,
      updateBedConfig,
      duplicateBed,
      deleteBed,
      updateBedRotationPlan,
      plantInBed,
      removePlantFromBed,
      setBedLayoutMode,
      replaceBedPlantings,
      plantFreeInBed,
      movePlantInBed,
      removePlantById,
      addPlant,
      addTask,
      addTasksBatch,
      rescheduleTask,
      updateTaskReminder,
      removeTasksByIds,
      completeTasksBatch,
      deferTasksBatch,
      restoreTasksSnapshot,
      toggleTask,
      deleteTask,
      addGrowingCycle,
      advanceGrowingCycleStage,
      correctGrowingCycleStageDate,
      updateGrowingCycle,
      resowGrowingCycle,
      closeGrowingCycle,
      deleteGrowingCycle,
      copyGrowingCyclesToNextYear,
      addJournalEntry,
      deleteJournalEntry,
      updateSettings,
      addYardEntity,
      updateYardEntity,
      deleteYardEntity,
      toggleLayerVisibility,
      toggleLayerLock,
      updateYardDimensions,
      showWarnings,
      toggleShowWarnings,
      isHydrated
    ]
  );

  return <GardenContext.Provider value={contextValue}>{children}</GardenContext.Provider>;
};

export const useGarden = () => {
  const context = useContext(GardenContext);
  if (!context) {
    throw new Error('useGarden must be used within a GardenProvider');
  }
  return context;
};
