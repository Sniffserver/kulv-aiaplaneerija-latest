import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { useGarden } from '../context/GardenContext';
import { useTablistNavigation } from '../hooks/useTablistNavigation';
import { CalmTodayHeader } from '../components/home/CalmTodayHeader';
import { EstonianRegionalWeatherStrip } from '../components/home/EstonianRegionalWeatherStrip';
import { MorningGardenBriefingCard } from '../components/home/MorningGardenBriefingCard';
import type { HomeDeepDiveTab } from '../components/home/HomeDeepDiveWorkbench';
import { HomeMoreDrawerSection } from '../components/home/HomeMoreDrawerSection';
import { HomeTodayTasksSection } from '../components/home/HomeTodayTasksSection';
import { HomeOnboardingChecklist } from '../components/onboarding/HomeOnboardingChecklist';
import { HomeFirstRunAndSampleCards } from '../components/home/HomeFirstRunAndSampleCards';
import { useWeatherTaskAutoShift } from '../hooks/useWeatherTaskAutoShift';
import { ESTONIAN_REGIONS } from '../logic/estonianFrostEngine';
import {
  resolveEstonianCountyProfile,
  type EstonianCounty,
  type EstonianCountyProfile
} from '../logic/estonianRegions';
import { formatCount } from '../logic/pluralize';
import type { EstonianRegionId } from '../types/rotation';
import type { DailyForecastItem, Plant, Task } from '../types';
import {
  COMFORT_PREFS_EVENT,
  loadComfortPreferences,
  updateComfortPreferences,
  type ComfortPreferences,
  type SprintDurationMinutes
} from '../logic/comfortPreferences';
import {
  getEarlierOpenTasks,
  pickActiveFocusTask
} from '../logic/adhdTaskFlowEngine';
import {
  BulkDeferPresetDays,
  pruneSelectedTaskIds,
  TaskBatchSnapshot
} from '../logic/taskBatchEngine';
import {
  computeOnboardingMilestones,
  dismissOnboardingChecklist,
  loadOnboardingPrefs,
  markOnboardingLocationConfirmed,
  OnboardingMilestone
} from '../logic/onboardingPreferences';
import {
  buildFrostTunedStarterTasks,
  buildStarterPresetPlantings,
  ESTONIAN_STARTER_GARDEN_PRESETS,
  type StarterGardenPresetId
} from '../logic/starterGardenPresets';
import {
  clearBedDraft,
  hasMeaningfulBedDraft,
  loadBedDraft
} from '../logic/firstRunAndDrafts';
import {
  DEFAULT_GARDEN_TIMEZONE,
  daysUntilCalendarMMDD,
  getTodayPartsInTimeZone,
  resolveGardenTimeZone
} from '../logic/dateTime';
import { buildWeeklySchedule } from '../logic/plantingTimelineScheduler';
import { useCropRotationStore } from '../stores/cropRotationStore';
import { useSeedInventoryStore } from '../stores/seedInventoryStore';
import { buildSeedShoppingReport, SeedActionType } from '../logic/seedTransplantShoppingEngine';
import { reconcileSeedShopping } from '../logic/seedInventoryEngine';
import { buildYardRotationAudit } from '../logic/yardRotationAuditEngine';
import { IrrigationAdvisor, SoilType } from '../logic/irrigationAdvisor';
import {
  buildMorningGardenBriefing,
  markWeatherBriefingKeysSynced,
  readSyncedWeatherBriefingKeys
} from '../logic/morningBriefingEngine';
import { buildBedHealthLog } from '../logic/bedHealthLogEngine';
import { lazyWithRetry } from '../lib/lazyWithRetry';
import {
  buildFrostRemindersIcs,
  downloadIcsFile,
  evaluateUpcomingFrost,
  isSnoozedForDate,
  loadFrostReminderPrefs,
  maybeSendCalmFrostNotification,
  saveFrostReminderPrefs,
  type FrostReminderPreferences
} from '../services/reminderService';
import { formatEtMovedEarlier } from '../i18n/estonianGrammar';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Snowflake
} from 'lucide-react';

const SeasonalSowingPrintDialog = lazyWithRetry(() =>
  import('../components/dialogs/SeasonalSowingPrintDialog').then((m) => ({
    default: m.SeasonalSowingPrintDialog
  }))
);
const GardenBinderPrintDialog = lazyWithRetry(() =>
  import('../components/dialogs/GardenBinderPrintDialog').then((m) => ({
    default: m.GardenBinderPrintDialog
  }))
);

interface HomeScreenProps {
  onNavigateToGarden: () => void;
  onNavigateToPlants: () => void;
  onNavigateToJournal: () => void;
  onNavigateToCalendar: () => void;
  onOpenPlantInBed?: (plant: Plant) => void;
  onOpenAddTask: () => void;
  onOpenAddJournal: () => void;
  onOpenQuickHarvest?: (bedId?: string) => void;
  onOpenFieldMode?: () => void;
  onOpenRotation?: (bedId?: string) => void;
  onOpenSeedPlanner?: (tab?: 'ledger' | 'vault' | 'schedule') => void;
  onOpenWeeklyScheduler?: () => void;
  onOpenWateringPlanner?: () => void;
  onOpenHealthReport?: () => void;
  onOpenPlantClinic?: () => void;
  onAskAdvisor?: (opts: { initialPrompt: string; focusBedId?: string }) => void;
  onOpenSoilRecipes: () => void;
  onOpenSettings?: () => void;
  onStartTour?: () => void;
  onOpenAddBed?: () => void;
  onboardingDismissed?: boolean;
  onboardingLocationConfirmed?: boolean;
  onConfirmOnboardingLocation?: (county: EstonianCounty) => void;
  tourCompleted?: boolean;
  onDismissOnboarding?: () => void;
  sampleGardenMode?: boolean;
  onEnterSampleGarden?: () => void;
  onExitSampleGarden?: () => void;
  bedDraftRevision?: number;
  onBedDraftChanged?: () => void;
  hideHeaderAddTaskButton?: boolean;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  onNavigateToGarden,
  onNavigateToPlants,
  onNavigateToJournal,
  onNavigateToCalendar,
  onOpenPlantInBed,
  onOpenAddBed,
  onOpenAddTask,
  onOpenAddJournal,
  onOpenQuickHarvest,
  onOpenFieldMode,
  onOpenRotation,
  onOpenSeedPlanner,
  onOpenWeeklyScheduler,
  onOpenWateringPlanner,
  onOpenHealthReport,
  onOpenPlantClinic,
  onAskAdvisor,
  onOpenSoilRecipes,
  onOpenSettings,
  onStartTour,
  onboardingDismissed,
  onboardingLocationConfirmed,
  onConfirmOnboardingLocation,
  tourCompleted = false,
  onDismissOnboarding,
  sampleGardenMode = false,
  onEnterSampleGarden,
  onExitSampleGarden,
  bedDraftRevision = 0,
  onBedDraftChanged,
  hideHeaderAddTaskButton = false
}) => {
  const {
    weather,
    tasks,
    beds,
    plants,
    journal,
    language,
    settings,
    microclimateProfile,
    addMicroclimateSample,
    removeMicroclimateSample,
    addTask,
    addTasksBatch,
    addBed,
    replaceBedPlantings,
    rescheduleTask,
    updateSettings,
    toggleTask,
    deleteTask,
    completeTasksBatch,
    deferTasksBatch,
    restoreTasksSnapshot,
    isWeatherLoading,
    refreshWeather,
    quickWaterAllPlants,
    automationLog,
    clearAutomationLog,
    startupReconciliation
  } = useGarden();

  const homeDailyForecast = useMemo(() => weather?.dailyForecast || [], [weather?.dailyForecast]);
  const { weatherShiftBanner, undoWeatherShift, dismissWeatherShiftBanner } = useWeatherTaskAutoShift({
    tasks,
    beds,
    dailyForecast: homeDailyForecast,
    localNightOffsetC: microclimateProfile?.averageNightOffset ?? 0,
    completeTasksBatch,
    rescheduleTask,
    restoreTasksSnapshot,
    enabled: !sampleGardenMode
  });

  const [feedbackToast, setFeedbackToast] = useState<{ title: string; subtitle: string } | null>(
    null
  );
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [showPrintDialog, setShowPrintDialog] = useState<boolean>(false);
  const [showBinderDialog, setShowBinderDialog] = useState<boolean>(false);
  const [binderInitialMode, setBinderInitialMode] = useState<'binder' | 'labels' | 'health'>('binder');
  const [isBulkMode, setIsBulkMode] = useState<boolean>(false);
  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(() => new Set());
  const [bulkUndoState, setBulkUndoState] = useState<{
    snapshots: TaskBatchSnapshot[];
    deletedTask?: Task;
    message: string;
  } | null>(null);
  const [showCompletedList, setShowCompletedList] = useState<boolean>(false);
  const [showAllRemainingTasks, setShowAllRemainingTasks] = useState<boolean>(false);
  const [showFocusRemainingList, setShowFocusRemainingList] = useState<boolean>(false);
  const [skippedFocusIds, setSkippedFocusIds] = useState<Set<string>>(() => new Set());
  const [localSampleMode, setLocalSampleMode] = useState<boolean>(false);
  const [localDraftTick, setLocalDraftTick] = useState<number>(0);
  const [autoSyncedWeatherTaskCount, setAutoSyncedWeatherTaskCount] = useState<number>(0);

  const isSampleActive = sampleGardenMode || localSampleMode;
  const savedBedDraft = useMemo(() => {
    void bedDraftRevision;
    void localDraftTick;
    return loadBedDraft();
  }, [bedDraftRevision, localDraftTick]);
  const hasBedDraft = hasMeaningfulBedDraft(savedBedDraft);

  const handleTriggerCreateFirstBed = useCallback(() => {
    setLocalSampleMode(false);
    onExitSampleGarden?.();
    if (onOpenAddBed) {
      onOpenAddBed();
    } else {
      onNavigateToGarden();
    }
  }, [onExitSampleGarden, onOpenAddBed, onNavigateToGarden]);

  const handleTriggerSampleGarden = useCallback(() => {
    if (onEnterSampleGarden) {
      onEnterSampleGarden();
    } else {
      setLocalSampleMode(true);
    }
  }, [onEnterSampleGarden]);

  const handleDiscardBedDraft = useCallback(() => {
    clearBedDraft();
    setLocalDraftTick((n) => n + 1);
    onBedDraftChanged?.();
  }, [onBedDraftChanged]);

  // Quiet bottom "More" drawer consolidating secondary panels (collapsed by default for ADHD calm)
  const [isMoreDrawerOpen, setIsMoreDrawerOpen] = useState<boolean>(false);
  const [activeMoreTab, setActiveMoreTab] = useState<'overview' | 'season' | 'tools' | 'automation'>('overview');

  // Deep-Dive Workbench state (auto-opened inside the Tools tab)
  const [isDeepDiveExpanded, setIsDeepDiveExpanded] = useState<boolean>(true);
  const handleSelectMoreTab = useCallback((tab: 'overview' | 'season' | 'tools' | 'automation') => {
    setActiveMoreTab(tab);
    if (tab === 'tools') {
      setIsDeepDiveExpanded(true);
    }
  }, []);
  const handleMoreTabKeyDown = useTablistNavigation(
    ['overview', 'season', 'tools', 'automation'] as const,
    activeMoreTab,
    handleSelectMoreTab
  );
  const [activeDeepDiveTab, setActiveDeepDiveTab] = useState<HomeDeepDiveTab>('climate');
  const [isSeasonOverviewOpen, setIsSeasonOverviewOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    try {
      const stored = window.localStorage.getItem('kulv_home_season_overview_open');
      if (stored === 'false') return false;
    } catch {
      // ignore storage failures
    }
    return true;
  });
  const [comfortPrefs, setComfortPrefs] = useState<ComfortPreferences>(() =>
    loadComfortPreferences()
  );
  const calmFocusMode = comfortPrefs.calmFocusMode;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleComfortChange = () => setComfortPrefs(loadComfortPreferences());
    window.addEventListener(COMFORT_PREFS_EVENT, handleComfortChange);
    return () => window.removeEventListener(COMFORT_PREFS_EVENT, handleComfortChange);
  }, []);

  const handleToggleCalmFocus = useCallback(() => {
    const current = loadComfortPreferences();
    const next = updateComfortPreferences({ calmFocusMode: !current.calmFocusMode });
    setComfortPrefs(next);
  }, []);

  const handleLaunchTaskFocus = useCallback((taskId: string) => {
    setSkippedFocusIds((prev) => {
      if (!prev.has(taskId)) return prev;
      const next = new Set(prev);
      next.delete(taskId);
      return next;
    });
    const next = updateComfortPreferences({ calmFocusMode: true });
    setComfortPrefs(next);
  }, []);

  const handleToggleSeasonOverview = useCallback(() => {
    setIsSeasonOverviewOpen((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('kulv_home_season_overview_open', String(next));
      } catch {
        // ignore storage failures
      }
      return next;
    });
  }, []);

  const handleSprintMinutesChange = useCallback((minutes: SprintDurationMinutes) => {
    setComfortPrefs(updateComfortPreferences({ defaultSprintMinutes: minutes }));
  }, []);

  const [localOnboardingDismissed, setLocalOnboardingDismissed] = useState<boolean>(
    () => loadOnboardingPrefs().checklistDismissed
  );
  const [localLocationConfirmed, setLocalLocationConfirmed] = useState<boolean>(
    () => Boolean(loadOnboardingPrefs().locationConfirmed)
  );
  const [reminderPrefs, setReminderPrefs] = useState<FrostReminderPreferences>(() =>
    loadFrostReminderPrefs()
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePrefsChange = () => setReminderPrefs(loadFrostReminderPrefs());
    window.addEventListener('kulv:reminder-prefs-changed', handlePrefsChange);
    return () => window.removeEventListener('kulv:reminder-prefs-changed', handlePrefsChange);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showCalmToast = useCallback((title: string, subtitle: string) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setFeedbackToast({ title, subtitle });
    toastTimerRef.current = setTimeout(() => {
      setFeedbackToast(null);
      toastTimerRef.current = null;
    }, 4200);
  }, []);

  const isChecklistDismissed =
    typeof onboardingDismissed === 'boolean' ? onboardingDismissed : localOnboardingDismissed;
  const isLocationConfirmed =
    typeof onboardingLocationConfirmed === 'boolean'
      ? onboardingLocationConfirmed
      : localLocationConfirmed;

  const [appliedPresetNotice, setAppliedPresetNotice] = useState<string | null>(null);

  const handleApplyStarterPreset = useCallback(
    (presetId: StarterGardenPresetId) => {
      const preset = ESTONIAN_STARTER_GARDEN_PRESETS.find((p) => p.id === presetId);
      if (!preset || typeof addBed !== 'function') return;
      const today = getTodayPartsInTimeZone(
        resolveGardenTimeZone(weather?.timezone || DEFAULT_GARDEN_TIMEZONE)
      );
      const isEnglish = language === 'en';
      const springFrostDate = settings?.springFrostDate || '05-20';
      const generatedTasks: Array<{
        title: string;
        dueDate: string;
        category: Task['category'];
        plantId: string;
        bedId: string;
        bedName: string;
        source: 'milestone';
      }> = [];

      for (const blueprint of preset.beds) {
        const bedName = isEnglish ? blueprint.nameEn : blueprint.nameEt;
        const bedNotes = isEnglish ? blueprint.notesEn : blueprint.notesEt;
        const newBedId = addBed(
          bedName,
          blueprint.type,
          blueprint.width,
          blueprint.length,
          blueprint.coverType,
          bedNotes
        );
        if (newBedId && typeof replaceBedPlantings === 'function') {
          const cells = buildStarterPresetPlantings({
            bedId: newBedId,
            plantIds: blueprint.plantIds,
            catalogPlants: plants || [],
            year: today.year,
            todayIso: today.isoDate
          });
          if (cells.length > 0) {
            replaceBedPlantings(newBedId, cells, 'grid');
          }
        }
        if (newBedId) {
          const drafts = buildFrostTunedStarterTasks({
            bedId: newBedId,
            bedName,
            coverType: blueprint.coverType,
            plantIds: blueprint.plantIds,
            catalogPlants: plants || [],
            springFrostDate,
            todayIso: today.isoDate,
            language: isEnglish ? 'en' : 'et',
            existingTasks: tasks || []
          });
          for (const draft of drafts) {
            generatedTasks.push({
              title: draft.title,
              dueDate: draft.dueDate,
              category: draft.category,
              plantId: draft.plantId,
              bedId: draft.bedId,
              bedName: draft.bedName,
              source: 'milestone'
            });
          }
        }
      }

      if (generatedTasks.length > 0) {
        if (typeof addTasksBatch === 'function') {
          addTasksBatch(generatedTasks);
        } else if (typeof addTask === 'function') {
          generatedTasks.forEach((item) => {
            addTask(item.title, item.dueDate, item.category, {
              plantId: item.plantId,
              bedId: item.bedId,
              bedName: item.bedName,
              source: item.source
            });
          });
        }
      }

      let confirmedCountyName: string | null = null;
      if (!isLocationConfirmed) {
        const cropStore = useCropRotationStore.getState();
        const fallbackRegionId: EstonianRegionId =
          settings?.nordicRegion || cropStore.selectedRegion || 'north_coast';
        const countyProfile = resolveEstonianCountyProfile({
          locationName: settings?.locationName || weather?.locationName,
          lat: settings?.lat ?? weather?.lat,
          lng: settings?.lng ?? weather?.lng,
          fallbackRegionId
        });
        const nextRegion = countyProfile.regionId;
        const regionalFrost = ESTONIAN_REGIONS[nextRegion];
        cropStore.setSelectedRegion?.(nextRegion);
        if (regionalFrost && updateSettings) {
          updateSettings(
            isEnglish ? countyProfile.locationLabelEn : countyProfile.locationLabelEt,
            countyProfile.lat,
            countyProfile.lng,
            regionalFrost.avgLastSpringFrost,
            regionalFrost.avgFirstAutumnFrost,
            settings?.themeMode,
            settings?.soilType,
            settings?.microclimateOffset,
            settings?.advancedMode,
            nextRegion
          );
        }
        markOnboardingLocationConfirmed(countyProfile.county);
        setLocalLocationConfirmed(true);
        onConfirmOnboardingLocation?.(countyProfile.county);
        confirmedCountyName = countyProfile.county;
      }

      const presetTitle = isEnglish ? preset.titleEn : preset.titleEt;
      const bedCountText = formatCount(
        preset.beds.length,
        isEnglish
          ? { one: '{count} bed', other: '{count} beds' }
          : { one: '{count} peenar', other: '{count} peenart' },
        isEnglish ? 'en' : 'et'
      );
      const taskCountText = formatCount(
        generatedTasks.length,
        isEnglish
          ? { one: '{count} frost-tuned sowing task', other: '{count} frost-tuned sowing tasks' }
          : { one: '{count} öökülmaga sobitatud külvitöö', other: '{count} öökülmaga sobitatud külvitööd' },
        isEnglish ? 'en' : 'et'
      );
      const countySuffix = confirmedCountyName
        ? isEnglish
          ? ` (${confirmedCountyName})`
          : ` (${confirmedCountyName})`
        : '';
      const notice =
        generatedTasks.length > 0
          ? isEnglish
            ? `Added "${presetTitle}" (${bedCountText}) and ${taskCountText}${countySuffix} to your plan.`
            : `Lisatud „${presetTitle}“ (${bedCountText}) ja ${taskCountText}${countySuffix} sinu plaani.`
          : isEnglish
            ? `Added "${presetTitle}" (${bedCountText})${countySuffix} to your garden without changing existing beds.`
            : `Lisatud näidis „${presetTitle}“ (${bedCountText})${countySuffix} sinu aiaplaanile.`;
      setAppliedPresetNotice(notice);
      showCalmToast(
        isEnglish ? 'Starter garden ready' : 'Stardiaed on valmis',
        notice
      );
    },
    [
      addBed,
      replaceBedPlantings,
      addTasksBatch,
      addTask,
      plants,
      tasks,
      settings,
      updateSettings,
      isLocationConfirmed,
      onConfirmOnboardingLocation,
      language,
      weather?.timezone,
      weather?.locationName,
      weather?.lat,
      weather?.lng,
      showCalmToast
    ]
  );

  const onboardingProgress = useMemo(
    () =>
      computeOnboardingMilestones({
        settings,
        beds,
        tasks,
        journal,
        locationConfirmed: isLocationConfirmed
      }),
    [settings, beds, tasks, journal, isLocationConfirmed]
  );

  const weeklyStripModel = useMemo(() => {
    const safeBeds = beds || [];
    const safePlants = plants || [];
    const safeTasks = tasks || [];
    const springFrostDate = settings?.springFrostDate || '05-20';
    const autumnFrostDate = settings?.autumnFrostDate || '09-25';
    const today = getTodayPartsInTimeZone(
      resolveGardenTimeZone(weather?.timezone || DEFAULT_GARDEN_TIMEZONE)
    );
    const hasBedsPlanted = safeBeds.some(
      (b) => Array.isArray(b.plantings) && b.plantings.length > 0
    );
    const model = buildWeeklySchedule({
      beds: safeBeds,
      allPlants: safePlants,
      tasks: safeTasks,
      springFrostDate,
      autumnFrostDate,
      todayIso: today.isoDate,
      scope: hasBedsPlanted ? 'beds' : 'catalog',
      dailyForecast: weather?.dailyForecast || [],
      localNightOffsetC: microclimateProfile?.averageNightOffset ?? 0
    });
    const currentBucket =
      model.weeks.find((w) => w.weekKey === model.currentWeekKey) || model.weeks[0];
    return { model, currentBucket };
  }, [
    beds,
    plants,
    tasks,
    settings?.springFrostDate,
    settings?.autumnFrostDate,
    weather?.timezone,
    weather?.dailyForecast,
    microclimateProfile?.averageNightOffset
  ]);

  const handleDismissChecklist = () => {
    if (onDismissOnboarding) {
      onDismissOnboarding();
    } else {
      dismissOnboardingChecklist();
      setLocalOnboardingDismissed(true);
    }
  };

  const handleMilestoneAction = (milestoneId: OnboardingMilestone['id']) => {
    if (milestoneId === 'location') {
      if (onOpenSettings) {
        onOpenSettings();
      } else {
        onNavigateToCalendar();
      }
      return;
    }
    if (milestoneId === 'bed') {
      onNavigateToGarden();
      return;
    }
    onOpenAddTask();
  };

  const isEn = language === 'en';
  const langCode: 'et' | 'en' = isEn ? 'en' : 'et';
  const totalPlantings = beds.reduce((sum, b) => sum + b.plantings.length, 0);

  const activeTasks = useMemo(
    () =>
      tasks
        .filter((t) => !t.completed)
        .sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || '')),
    [tasks]
  );
  const completedTasks = useMemo(() => tasks.filter((t) => t.completed), [tasks]);

  useEffect(() => {
    setSelectedTaskIds((prev) => pruneSelectedTaskIds(prev, activeTasks.map((t) => t.id)));
    if (activeTasks.length === 0) {
      setIsBulkMode(false);
    }
  }, [activeTasks]);

  const handleToggleTaskWithFeedback = useCallback(
    (taskId: string) => {
      const target = tasks.find((t) => t.id === taskId);
      toggleTask(taskId);
      if (target && !target.completed) {
        const remaining = Math.max(0, activeTasks.length - 1);
        if (remaining === 0) {
          showCalmToast(
            isEn ? 'All daily tasks complete' : 'Kõik tänased tööd on tehtud',
            isEn
              ? 'Wonderful rhythm — take a quiet moment in the garden.'
              : 'Suurepärane rütm — võta hetk ja naudi aiarahu.'
          );
        } else {
          showCalmToast(
            isEn ? `Done: ${target.title}` : `Tehtud: ${target.title}`,
            isEn
              ? formatCount(
                  remaining,
                  {
                    one: 'Nice step forward — {count} task left at your pace.',
                    other: 'Nice step forward — {count} tasks left at your pace.'
                  },
                  'en'
                )
              : formatCount(
                  remaining,
                  {
                    one: 'Hea samm edasi — veel {count} töö omas tempos.',
                    other: 'Hea samm edasi — veel {count} tööd omas tempos.'
                  },
                  'et'
                )
          );
        }
      }
    },
    [tasks, toggleTask, activeTasks.length, showCalmToast, isEn]
  );

  const handleToggleBulkMode = useCallback(() => {
    if (isBulkMode) {
      setIsBulkMode(false);
      setSelectedTaskIds(new Set());
    } else {
      setIsBulkMode(true);
    }
  }, [isBulkMode]);

  const handleCancelBulkMode = useCallback(() => {
    setIsBulkMode(false);
    setSelectedTaskIds(new Set());
  }, []);

  const handleToggleSelectTask = useCallback((taskId: string) => {
    setSelectedTaskIds((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) {
        next.delete(taskId);
      } else {
        next.add(taskId);
      }
      return next;
    });
  }, []);

  const allPendingSelected =
    activeTasks.length > 0 && activeTasks.every((t) => selectedTaskIds.has(t.id));

  const handleToggleSelectAllPending = useCallback(() => {
    setSelectedTaskIds((prev) => {
      const everySelected = activeTasks.length > 0 && activeTasks.every((t) => prev.has(t.id));
      if (everySelected) {
        return new Set();
      }
      return new Set(activeTasks.map((t) => t.id));
    });
  }, [activeTasks]);

  const handleBulkComplete = useCallback(() => {
    const ids = Array.from(selectedTaskIds);
    if (ids.length === 0) return;
    const snapshots = completeTasksBatch ? completeTasksBatch(ids) : [];
    if (snapshots.length > 0) {
      setBulkUndoState({
        snapshots,
        message: isEn
          ? formatCount(
              snapshots.length,
              { one: 'Marked {count} task complete.', other: 'Marked {count} tasks complete.' },
              'en'
            )
          : formatCount(
              snapshots.length,
              { one: 'Märgiti {count} ülesanne tehtuks.', other: 'Märgiti {count} ülesannet tehtuks.' },
              'et'
            )
      });
    }
    setSelectedTaskIds(new Set());
    setIsBulkMode(false);
  }, [selectedTaskIds, completeTasksBatch, isEn]);

  const handleBulkDefer = useCallback(
    (days: BulkDeferPresetDays) => {
      const ids = Array.from(selectedTaskIds);
      if (ids.length === 0) return;
      const snapshots = deferTasksBatch ? deferTasksBatch(ids, days) : [];
      if (snapshots.length > 0) {
        setBulkUndoState({
          snapshots,
          message: isEn
            ? formatCount(
                snapshots.length,
                {
                  one: `Deferred {count} task by +${days}d.`,
                  other: `Deferred {count} tasks by +${days}d.`
                },
                'en'
              )
            : formatCount(
                snapshots.length,
                {
                  one: `Lükati {count} ülesanne edasi +${days}p.`,
                  other: `Lükati {count} ülesannet edasi +${days}p.`
                },
                'et'
              )
        });
      }
      setSelectedTaskIds(new Set());
      setIsBulkMode(false);
    },
    [selectedTaskIds, deferTasksBatch, isEn]
  );

  const handleBulkUndo = useCallback(() => {
    if (!bulkUndoState) return;
    if (bulkUndoState.deletedTask) {
      const restored = bulkUndoState.deletedTask;
      addTask(restored.title, restored.dueDate, restored.category, {
        plantId: restored.plantId ?? null,
        bedId: restored.bedId ?? null,
        bedName: restored.bedName ?? null,
        milestoneKey: restored.milestoneKey ?? null,
        source: restored.source ?? 'manual'
      });
    } else if (restoreTasksSnapshot && bulkUndoState.snapshots.length > 0) {
      restoreTasksSnapshot(bulkUndoState.snapshots);
    }
    setBulkUndoState(null);
  }, [bulkUndoState, restoreTasksSnapshot, addTask]);

  const handleDeleteTaskWithUndo = useCallback(
    (taskId: string) => {
      const target = tasks.find((t) => t.id === taskId);
      deleteTask(taskId);
      if (target) {
        setBulkUndoState({
          snapshots: [],
          deletedTask: target,
          message: isEn ? `Removed "${target.title}".` : `Eemaldati "${target.title}".`
        });
      }
    },
    [tasks, deleteTask, isEn]
  );

  const handleDeferSingleTaskTomorrow = useCallback(
    (taskId: string) => {
      const target = tasks.find((t) => t.id === taskId);
      const snapshots = deferTasksBatch ? deferTasksBatch([taskId], 1) : [];
      if (snapshots.length > 0 && target) {
        setBulkUndoState({
          snapshots,
          message: isEn
            ? `Moved "${target.title}" to tomorrow (+1d).`
            : `Tõsteti "${target.title}" homseks (+1p).`
        });
      }
    },
    [tasks, deferTasksBatch, isEn]
  );

  const handleSkipFocusTask = useCallback((taskId: string) => {
    setSkippedFocusIds((prev) => {
      const next = new Set(prev);
      next.add(taskId);
      if (next.size >= activeTasks.length) {
        return new Set();
      }
      return next;
    });
  }, [activeTasks.length]);

  const gardenTimeZone = resolveGardenTimeZone(weather.timezone || DEFAULT_GARDEN_TIMEZONE);

  const formattedDate = useMemo(() => {
    const now = new Date();
    if (isEn) {
      return now.toLocaleDateString('en-GB', {
        timeZone: gardenTimeZone,
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });
    }
    return now.toLocaleDateString('et-EE', {
      timeZone: gardenTimeZone,
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  }, [isEn, gardenTimeZone]);

  const frostDays = useMemo(() => {
    if (!settings?.autumnFrostDate) return null;
    const diff = daysUntilCalendarMMDD(settings.autumnFrostDate, gardenTimeZone);
    return diff >= 0 ? diff : diff + 365;
  }, [settings?.autumnFrostDate, gardenTimeZone]);

  const todayDateIso = useMemo(() => {
    const parts = getTodayPartsInTimeZone(gardenTimeZone);
    return `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`;
  }, [gardenTimeZone]);

  const upcomingFrostAlert = useMemo(() => {
    if (!reminderPrefs.enabled || isSnoozedForDate(reminderPrefs, todayDateIso)) return null;
    return evaluateUpcomingFrost(weather, reminderPrefs.frostThresholdC, 3);
  }, [weather, reminderPrefs, todayDateIso]);

  useEffect(() => {
    if (!upcomingFrostAlert) return;
    maybeSendCalmFrostNotification(weather, reminderPrefs, todayDateIso, isEn ? 'en' : 'et');
  }, [upcomingFrostAlert, weather, reminderPrefs, todayDateIso, isEn]);

  const handleSnoozeFrostToday = useCallback(() => {
    const next = saveFrostReminderPrefs({ ...reminderPrefs, snoozedDate: todayDateIso });
    setReminderPrefs(next);
  }, [reminderPrefs, todayDateIso]);

  const handleAddFrostProtectionTaskForDay = useCallback(
    (targetDay: DailyForecastItem) => {
      const title = isEn
        ? `Cover tender plants & close greenhouse (${targetDay.tempMin}°C expected)`
        : `Kata tundlikud taimed kattelooriga ja sulge kasvuhoone (ootel ${targetDay.tempMin}°C)`;
      addTask(title, targetDay.date, 'general');
      if (upcomingFrostAlert) {
        handleSnoozeFrostToday();
      }
      showCalmToast(
        isEn ? 'Frost protection task added' : 'Öökülma kaitse ülesanne lisatud',
        isEn
          ? `Scheduled for ${targetDay.dayName} (${targetDay.date}).`
          : `Planeeritud päevaks ${targetDay.dayName} (${targetDay.date}).`
      );
    },
    [isEn, addTask, upcomingFrostAlert, handleSnoozeFrostToday, showCalmToast]
  );

  const handleAddFrostTaskFromBanner = useCallback(() => {
    if (!upcomingFrostAlert) return;
    handleAddFrostProtectionTaskForDay(upcomingFrostAlert.nextFrostDay);
  }, [upcomingFrostAlert, handleAddFrostProtectionTaskForDay]);

  const handleExportFrostAlertIcs = useCallback(() => {
    if (!upcomingFrostAlert) return;
    const ics = buildFrostRemindersIcs({
      locationName: settings?.locationName || weather.locationName || 'Tallinn',
      springFrostDate: settings?.springFrostDate || '05-20',
      autumnFrostDate: settings?.autumnFrostDate || '09-25',
      upcomingFrostDays: upcomingFrostAlert.days,
      language: isEn ? 'en' : 'et'
    });
    downloadIcsFile(`kulv_frost_alert_${todayDateIso}.ics`, ics);
  }, [upcomingFrostAlert, settings, weather.locationName, isEn, todayDateIso]);

  const selectedRegion = useCropRotationStore((s) => s.selectedRegion);
  const setSelectedRegion = useCropRotationStore((s) => s.setSelectedRegion);
  const selectedYear = useCropRotationStore((s) => s.selectedYear);
  const successionSlots = useCropRotationStore((s) => s.successionSlots);
  const historyRecords = useCropRotationStore((s) => s.historyRecords);

  const activeEstonianRegion: EstonianRegionId =
    settings?.nordicRegion || selectedRegion || 'north_coast';

  const activeEstonianCountyProfile = useMemo(
    () =>
      resolveEstonianCountyProfile({
        locationName: settings?.locationName || weather.locationName,
        lat: settings?.lat ?? weather.lat,
        lng: settings?.lng ?? weather.lng,
        fallbackRegionId: activeEstonianRegion
      }),
    [
      settings?.locationName,
      settings?.lat,
      settings?.lng,
      weather.locationName,
      weather.lat,
      weather.lng,
      activeEstonianRegion
    ]
  );

  const handleSelectEstonianCounty = useCallback(
    (countyProfile: EstonianCountyProfile) => {
      const nextRegion = countyProfile.regionId;
      setSelectedRegion?.(nextRegion);
      const regionalFrost = ESTONIAN_REGIONS[nextRegion];
      if (regionalFrost && updateSettings) {
        updateSettings(
          isEn ? countyProfile.locationLabelEn : countyProfile.locationLabelEt,
          countyProfile.lat,
          countyProfile.lng,
          regionalFrost.avgLastSpringFrost,
          regionalFrost.avgFirstAutumnFrost,
          settings?.themeMode,
          settings?.soilType,
          settings?.microclimateOffset,
          settings?.advancedMode,
          nextRegion
        );
      }
      markOnboardingLocationConfirmed(countyProfile.county);
      setLocalLocationConfirmed(true);
      onConfirmOnboardingLocation?.(countyProfile.county);
      showCalmToast(
        isEn
          ? `Garden county set to ${countyProfile.county}`
          : `Aia maakond kinnitatud: ${countyProfile.county}`,
        isEn
          ? `Frost window calibrated for ${countyProfile.center} (Zone ${countyProfile.hardinessZone}).`
          : `Öökülmaaken seadistatud: ${countyProfile.center} (tsoon ${countyProfile.hardinessZone}).`
      );
    },
    [
      setSelectedRegion,
      updateSettings,
      isEn,
      settings?.themeMode,
      settings?.soilType,
      settings?.microclimateOffset,
      settings?.advancedMode,
      onConfirmOnboardingLocation,
      showCalmToast
    ]
  );

  const handleChangeEstonianRegion = useCallback(
    (nextRegion: EstonianRegionId) => {
      setSelectedRegion?.(nextRegion);
      const profile = ESTONIAN_REGIONS[nextRegion];
      if (profile && updateSettings) {
        updateSettings(
          settings?.locationName || weather.locationName || 'Tallinn, Eesti',
          settings?.lat ?? weather.lat ?? 59.437,
          settings?.lng ?? weather.lng ?? 24.7536,
          profile.avgLastSpringFrost,
          profile.avgFirstAutumnFrost,
          settings?.themeMode,
          settings?.soilType,
          settings?.microclimateOffset,
          settings?.advancedMode,
          nextRegion
        );
      }
    },
    [
      setSelectedRegion,
      updateSettings,
      settings?.locationName,
      settings?.lat,
      settings?.lng,
      settings?.themeMode,
      settings?.soilType,
      settings?.microclimateOffset,
      settings?.advancedMode,
      weather.locationName,
      weather.lat,
      weather.lng
    ]
  );

  const handleCreateFrostTask = useCallback(
    (draft: {
      title: string;
      dueDate: string;
      milestoneKey: string;
      bedId: string | null;
      bedName: string | null;
    }): string => {
      if (!addTask) return '';
      return addTask(draft.title, draft.dueDate, 'general', {
        bedId: draft.bedId,
        bedName: draft.bedName,
        milestoneKey: draft.milestoneKey,
        source: 'milestone'
      });
    },
    [addTask]
  );

  const handleUndoFrostTask = useCallback(
    (taskId: string) => {
      deleteTask?.(taskId);
    },
    [deleteTask]
  );

  const handleAddMicroclimateSampleSafe = useCallback(
    (input: {
      forecastMin: number;
      measuredMin: number;
      environment: 'open_bed' | 'greenhouse' | 'cold_frame';
      date?: string;
    }) => {
      addMicroclimateSample?.(input);
    },
    [addMicroclimateSample]
  );

  const handleRemoveMicroclimateSampleSafe = useCallback(
    (sampleId: string) => {
      removeMicroclimateSample?.(sampleId);
    },
    [removeMicroclimateSample]
  );

  const openDeepDiveTab = useCallback((tab: HomeDeepDiveTab, shouldScroll = true) => {
    setComfortPrefs(updateComfortPreferences({ calmFocusMode: false }));
    setIsMoreDrawerOpen(true);
    setActiveMoreTab('tools');
    setActiveDeepDiveTab(tab);
    setIsDeepDiveExpanded(true);
    if (shouldScroll) {
      setTimeout(() => {
        const el =
          document.getElementById('home-deep-dive-workbench') ||
          document.getElementById('home-more-drawer');
        if (el) {
          const prefersReduced =
            (typeof window !== 'undefined' &&
              typeof window.matchMedia === 'function' &&
              window.matchMedia('(prefers-reduced-motion: reduce)').matches) ||
            document.documentElement.dataset.reducedMotion === 'true';
          el.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'start' });
        }
      }, 40);
    }
  }, []);

  const handleSelectDeepDiveTab = useCallback((tab: HomeDeepDiveTab) => {
    setActiveDeepDiveTab(tab);
    setIsDeepDiveExpanded(true);
  }, []);

  const seedPackets = useSeedInventoryStore((s) => s.packets);
  const shoppingChecks = useSeedInventoryStore((s) => s.shoppingChecks);
  const customShoppingItems = useSeedInventoryStore((s) => s.customItems);

  const rotationAudit = useMemo(
    () =>
      buildYardRotationAudit({
        beds,
        allPlants: plants,
        successionSlots,
        historyRecords,
        selectedYear
      }),
    [beds, plants, successionSlots, historyRecords, selectedYear]
  );

  const conflictBeds = useMemo(
    () => rotationAudit.beds.filter((b) => b.status === 'conflict'),
    [rotationAudit.beds]
  );

  const recentNotes = journal || [];

  const yardSeedReport = useMemo(
    () =>
      buildSeedShoppingReport({
        beds,
        allPlants: plants,
        regionId: selectedRegion,
        year: selectedYear,
        scope: 'yard'
      }),
    [beds, plants, selectedRegion, selectedYear]
  );

  const seedReadiness = useMemo(
    () =>
      reconcileSeedShopping({
        report: yardSeedReport,
        packets: seedPackets,
        shoppingChecks,
        customItems: customShoppingItems,
        referenceYear: selectedYear
      }),
    [yardSeedReport, seedPackets, shoppingChecks, customShoppingItems, selectedYear]
  );

  const careScheduleSummary = useMemo(
    () =>
      IrrigationAdvisor.buildGardenCareSchedule({
        dailyForecast: weather?.dailyForecast || [],
        soilType: (settings?.soilType as SoilType) || 'loam',
        beds,
        plants,
        language: isEn ? 'en' : 'et'
      }),
    [weather?.dailyForecast, settings?.soilType, beds, plants, isEn]
  );

  const morningBriefing = useMemo(
    () =>
      buildMorningGardenBriefing({
        weather,
        microclimateOffset: microclimateProfile?.averageNightOffset ?? 0,
        soilType: (settings?.soilType as SoilType) || 'loam',
        beds: beds || [],
        plants: plants || [],
        tasks: tasks || [],
        journal: journal || [],
        todayDateIso,
        language: langCode,
        careSchedule: careScheduleSummary
      }),
    [
      weather,
      microclimateProfile?.averageNightOffset,
      settings?.soilType,
      beds,
      plants,
      tasks,
      journal,
      todayDateIso,
      langCode,
      careScheduleSummary
    ]
  );

  // Auto-create today's weather-driven care tasks automatically once per day without duplicating or resurrecting deleted tasks
  useEffect(() => {
    if (isSampleActive || (beds || []).length === 0 || typeof addTasksBatch !== 'function') {
      return;
    }
    if (morningBriefing.recommendedWeatherTasks.length === 0) {
      return;
    }

    const existingKeys = new Set(
      (tasks || []).map((t) => t.milestoneKey).filter((k): k is string => Boolean(k))
    );
    const alreadySyncedToday = readSyncedWeatherBriefingKeys(todayDateIso);

    const missingDrafts = morningBriefing.recommendedWeatherTasks.filter(
      (draft) => !existingKeys.has(draft.milestoneKey) && !alreadySyncedToday.has(draft.milestoneKey)
    );

    if (missingDrafts.length === 0) return;

    markWeatherBriefingKeysSynced(
      todayDateIso,
      missingDrafts.map((d) => d.milestoneKey)
    );
    addTasksBatch(
      missingDrafts.map((draft) => ({
        title: draft.title,
        dueDate: draft.dueDate,
        category: draft.category,
        bedId: draft.bedId,
        bedName: draft.bedName,
        milestoneKey: draft.milestoneKey,
        source: draft.source
      }))
    );
    setAutoSyncedWeatherTaskCount((prev) => prev + missingDrafts.length);
  }, [isSampleActive, beds, tasks, todayDateIso, morningBriefing.recommendedWeatherTasks, addTasksBatch]);

  const { upcomingSowings, hasLiveSchedule } = useMemo(() => {
    const formatActionLabel = (type: SeedActionType): string => {
      if (type === 'indoor_sow') return isEn ? 'Indoor start' : 'Ettekülv';
      if (type === 'transplant_out') return isEn ? 'Transplant' : 'Istutus';
      if (type === 'plant_sets') return isEn ? 'Plant sets' : 'Tippsibul';
      return isEn ? 'Direct sow' : 'Otsekülv';
    };

    if (yardSeedReport.schedule.length > 0) {
      const now = new Date();
      const startOfYear = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
      const todayDoy = Math.floor((now.getTime() - startOfYear.getTime()) / 86400000) + 1;
      const futureItems = yardSeedReport.schedule.filter(
        (item) => item.actionDate.doy >= todayDoy - 7
      );
      const chosen = (futureItems.length >= 3 ? futureItems : yardSeedReport.schedule).slice(0, 3);

      return {
        hasLiveSchedule: true,
        upcomingSowings: chosen.map((item) => ({
          id: item.id,
          plantId: item.plantId,
          name: isEn ? item.plantNameEn : item.plantName,
          icon: item.plantIcon || 'logo:sprout',
          date: isEn ? item.actionDate.labelEn : item.actionDate.labelEt,
          detail: `${formatActionLabel(item.actionType)} · ${item.bedName}`
        }))
      };
    }

    return {
      hasLiveSchedule: false,
      upcomingSowings: plants.slice(0, 3).map((p) => ({
        id: p.id,
        plantId: p.id,
        name: isEn && p.nameEn ? p.nameEn : p.name,
        icon: p.icon || 'logo:sprout',
        date: p.optimalSowDateStart || '04-15',
        detail: p.family
      }))
    };
  }, [yardSeedReport, plants, isEn]);

  const bedHealthSummary = useMemo(
    () =>
      buildBedHealthLog({
        journal: journal || [],
        tasks: tasks || [],
        beds: beds || [],
        plants: plants || [],
        language: langCode
      }),
    [journal, tasks, beds, plants, langCode]
  );

  const handleQuickPlantPick = useCallback(
    (plantId: string) => {
      const targetPlant = (plants || []).find((p) => p.id === plantId);
      if (targetPlant && onOpenPlantInBed) {
        onOpenPlantInBed(targetPlant);
      } else {
        onNavigateToPlants();
      }
    },
    [plants, onOpenPlantInBed, onNavigateToPlants]
  );

  const handleQuickWater = () => {
    const res = quickWaterAllPlants();
    showCalmToast(
      isEn ? 'Plants marked as watered' : 'Taimed märgitud kastetuks',
      res.message
    );
  };

  const handleQuickCaptureAdd = useCallback(
    (title: string, category: Task['category']) => {
      addTask(title, todayDateIso, category, { source: 'manual' });
      showCalmToast(
        isEn ? `Added for today: ${title}` : `Lisatud tänaseks: ${title}`,
        isEn
          ? 'Captured right into Today’s Focus.'
          : 'Salvestatud otse tänasesse fookusesse.'
      );
    },
    [addTask, todayDateIso, showCalmToast, isEn]
  );

  const earlierOpenTasks = useMemo(
    () => getEarlierOpenTasks(tasks, todayDateIso),
    [tasks, todayDateIso]
  );

  const handleMoveEarlierTasksToToday = useCallback(() => {
    if (earlierOpenTasks.length === 0 || !rescheduleTask) return;
    const snapshots: TaskBatchSnapshot[] = earlierOpenTasks.map((t) => ({
      id: t.id,
      completed: t.completed,
      dueDate: t.dueDate
    }));
    earlierOpenTasks.forEach((t) => {
      rescheduleTask(t.id, todayDateIso);
    });
    setBulkUndoState({
      snapshots,
      message: isEn
        ? formatCount(
            snapshots.length,
            {
              one: 'Fresh start: moved {count} earlier task to today.',
              other: 'Fresh start: moved {count} earlier tasks to today.'
            },
            'en'
          )
        : formatEtMovedEarlier(snapshots.length)
    });
  }, [earlierOpenTasks, rescheduleTask, todayDateIso, isEn]);

  const focusQueue = useMemo(
    () => pickActiveFocusTask(activeTasks, skippedFocusIds),
    [activeTasks, skippedFocusIds]
  );

  const nextFocusTask = activeTasks[0] ?? null;
  const remainingActiveTasks = activeTasks.slice(1);
  const calmRemainingPreviewLimit = 3;
  const visibleRemainingTasks =
    isBulkMode || showAllRemainingTasks
      ? remainingActiveTasks
      : remainingActiveTasks.slice(0, calmRemainingPreviewLimit);
  const hiddenRemainingCount = Math.max(0, remainingActiveTasks.length - visibleRemainingTasks.length);
  const shouldCollapseCompleted = completedTasks.length > 0 && !showCompletedList && !isBulkMode;

  return (
    <div className="flex flex-col gap-3.5 sm:gap-5 p-3 sm:p-6 max-w-4xl mx-auto">
      {/* Calm Polite Status Toast: the live region stays mounted (empty) so text updates are announced */}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className={feedbackToast ? undefined : 'sr-only'}
      >
        {feedbackToast && (
        <div
          data-testid="home_calm_feedback_toast"
          className="p-3 sm:p-3.5 sm:px-4 rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-surface,#FFFDF8)] flex items-center justify-between gap-2.5 sm:gap-3 transition-opacity duration-200"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-full bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] flex items-center justify-center shrink-0">
              <Check size={16} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-[var(--kulv-text,#2A2E24)] break-words">
                {feedbackToast.title}
              </div>
              <div className="text-xs text-[var(--kulv-text-muted,#5F675A)] mt-0.5">
                {feedbackToast.subtitle}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackToast(null)}
            className="min-h-[44px] px-3 rounded-lg text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] bg-transparent border-0 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)]"
          >
            {isEn ? 'Dismiss' : 'Sulge'}
          </button>
        </div>
        )}
      </div>

      {/* Streamlined Calm Welcome Header + Slim Daily Progress Bar */}
      <CalmTodayHeader
        formattedDate={formattedDate}
        locationName={weather.locationName || settings?.locationName || 'Tallinn, Eesti'}
        activeTaskCount={activeTasks.length}
        completedTaskCount={completedTasks.length}
        language={langCode}
        calmFocusMode={calmFocusMode}
        onToggleCalmFocus={handleToggleCalmFocus}
        onOpenAddTask={onOpenAddTask}
        onOpenClimateDrawer={() => openDeepDiveTab('climate')}
        showHeroPlate={false}
        hideLocation={true}
        hideAddTaskButton={hideHeaderAddTaskButton}
      />

      {/* BLOCK 1: Unified 15-Second Morning Garden Briefing & Scan Strip */}
      {!calmFocusMode && (beds || []).length > 0 && (
        <MorningGardenBriefingCard
          briefing={morningBriefing}
          language={langCode}
          variant="home"
          autoSyncedCount={autoSyncedWeatherTaskCount}
          locationLabel={activeEstonianCountyProfile.county}
          temperatureC={weather?.temperature}
          onQuickWater={handleQuickWater}
          onOpenWateringPlanner={() =>
            onOpenWateringPlanner ? onOpenWateringPlanner() : onNavigateToCalendar()
          }
          onOpenClimateDetails={() => openDeepDiveTab('climate')}
          sowingPicks={upcomingSowings.slice(0, 2).map((item) => ({
            id: item.id,
            plantId: item.plantId,
            name: item.name,
            date: item.date,
            detail: item.detail
          }))}
          onQuickPlantPick={handleQuickPlantPick}
          onOpenCatalog={onNavigateToPlants}
          rotationConflictCount={conflictBeds.length}
          rotationConflictBedNames={conflictBeds.map((b) => b.bedName)}
          onOpenRotation={() =>
            onOpenRotation ? onOpenRotation(conflictBeds[0]?.bedId) : onNavigateToGarden()
          }
          unresolvedHealthCount={bedHealthSummary.unresolvedWithoutTaskCount}
          onOpenHealthReport={() =>
            onOpenHealthReport ? onOpenHealthReport() : onNavigateToJournal()
          }
        />
      )}

      {/* Compact Expandable Estonian Regional Weather Bar (inline frost strip hidden while collapsed if Morning Briefing is live) */}
      {!calmFocusMode ? (
        <EstonianRegionalWeatherStrip
          weather={weather}
          microclimateProfile={microclimateProfile}
          activeCounty={activeEstonianCountyProfile.county}
          onSelectCounty={handleSelectEstonianCounty}
          isWeatherLoading={isWeatherLoading}
          onRefreshWeather={() => {
            void refreshWeather(true);
          }}
          upcomingFrostAlert={upcomingFrostAlert}
          onAddFrostProtectionTask={handleAddFrostProtectionTaskForDay}
          onExportFrostIcs={handleExportFrostAlertIcs}
          onSnoozeFrostToday={handleSnoozeFrostToday}
          onOpenClimateDetails={() => openDeepDiveTab('climate')}
          defaultExpanded={false}
          hideInlineFrostBanner={(beds || []).length > 0}
          language={langCode}
        />
      ) : (
        upcomingFrostAlert && (
          <aside
            role="region"
            data-testid="home_frost_reminder_banner"
            aria-label={isEn ? 'Upcoming frost reminder' : 'Öökülma meelespea'}
            className="p-3 sm:p-3.5 sm:px-4 rounded-xl border border-[var(--kulv-info,#2B6CB0)]/45 bg-[var(--kulv-info-bg,#E0F2FE)]/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 text-xs"
          >
            <div className="flex items-start sm:items-center gap-2.5 min-w-0">
              <Snowflake
                size={16}
                className="text-[var(--kulv-info-text,#1E3A8A)] shrink-0 mt-0.5 sm:mt-0"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <span className="font-bold text-[var(--kulv-info-text,#1E3A8A)]">
                  {isEn
                    ? `Frost caution: ${upcomingFrostAlert.lowestTempC}°C forecast`
                    : `Öökülma hoiatus: prognoosis kuni ${upcomingFrostAlert.lowestTempC}°C`}
                </span>
                <span className="text-[var(--kulv-text-muted,#5F675A)] font-mono tabular-nums">
                  {' · '}
                  {upcomingFrostAlert.nextFrostDay.dayName} ({upcomingFrostAlert.nextFrostDay.date})
                </span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                data-testid="home_frost_add_task_btn"
                onClick={handleAddFrostTaskFromBanner}
                className="min-h-[44px] px-3.5 rounded-lg border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] font-bold cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)]"
              >
                {isEn ? 'Add protection task' : 'Lisa kaitseülesanne'}
              </button>
              <button
                type="button"
                data-testid="home_frost_ics_btn"
                onClick={handleExportFrostAlertIcs}
                className="min-h-[44px] px-3.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] font-semibold hover:border-[var(--kulv-primary,#4F6B45)] cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)]"
              >
                {isEn ? 'Calendar (.ics)' : 'Kalender (.ics)'}
              </button>
              <button
                type="button"
                data-testid="home_frost_snooze_btn"
                onClick={handleSnoozeFrostToday}
                className="min-h-[44px] px-3 rounded-lg border-none bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] font-semibold cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)]"
              >
                {isEn ? 'Snooze today' : 'Lükka edasi'}
              </button>
            </div>
          </aside>
        )
      )}

      {/* Alert-Only Banner: Crop Rotation Conflict (shown outside Morning Briefing when calmFocusMode or empty beds) */}
      {conflictBeds.length > 0 && (calmFocusMode || (beds || []).length === 0) && (
        <aside
          role="note"
          data-testid="home_rotation_conflict_banner"
          aria-label={isEn ? 'Crop rotation conflict alert' : 'Külvikorra konflikti hoiatus'}
          className="p-3 sm:p-3.5 sm:px-4 rounded-xl border border-[var(--kulv-danger,#B85C33)]/45 bg-[var(--kulv-surface,#FFFDF8)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-2.5 text-xs"
        >
          <div className="flex items-start sm:items-center gap-2.5 min-w-0">
            <AlertTriangle
              size={16}
              className="text-[var(--kulv-danger-text,#8C1D18)] shrink-0 mt-0.5 sm:mt-0"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <span className="font-bold text-[var(--kulv-danger-text,#8C1D18)]">
                {isEn
                  ? formatCount(
                      conflictBeds.length,
                      {
                        one: '{count} bed with crop rotation conflict',
                        other: '{count} beds with crop rotation conflict'
                      },
                      'en'
                    )
                  : `${conflictBeds.length} peenral on külvikorra konflikt`}
              </span>
              <span className="text-[var(--kulv-text-muted,#5F675A)]">
                {' · '}
                {conflictBeds
                  .map((b) => b.bedName)
                  .slice(0, 3)
                  .join(', ')}
                {conflictBeds.length > 3 ? ` +${conflictBeds.length - 3}` : ''}
              </span>
            </div>
          </div>
          <button
            type="button"
            data-testid="home_rotation_conflict_btn"
            onClick={() =>
              onOpenRotation ? onOpenRotation(conflictBeds[0]?.bedId) : onNavigateToGarden()
            }
            className="min-h-[44px] px-3.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] font-semibold hover:border-[var(--kulv-primary,#4F6B45)] shrink-0 inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)]"
          >
            <span>{isEn ? 'Review rotation' : 'Ava külvikord'}</span>
            <ArrowRight size={13} aria-hidden="true" />
          </button>
        </aside>
      )}

      <HomeFirstRunAndSampleCards
        langCode={langCode}
        todayDateIso={todayDateIso}
        bedsCount={(beds || []).length}
        isSampleActive={isSampleActive}
        hasBedDraft={hasBedDraft}
        savedBedDraft={savedBedDraft}
        activeCounty={activeEstonianCountyProfile}
        locationConfirmed={isLocationConfirmed}
        onConfirmCounty={handleSelectEstonianCounty}
        onApplyStarterPreset={handleApplyStarterPreset}
        onTriggerCreateFirstBed={handleTriggerCreateFirstBed}
        onDiscardBedDraft={handleDiscardBedDraft}
        onTriggerSampleGarden={handleTriggerSampleGarden}
        onNavigateToGarden={onNavigateToGarden}
      />

      {/* Dismissible Getting Started Checklist (shown once user has started their garden) */}
      {!isChecklistDismissed && (beds || []).length > 0 && !isSampleActive && (
        <HomeOnboardingChecklist
          progress={onboardingProgress}
          language={langCode}
          tourCompleted={tourCompleted}
          onAction={handleMilestoneAction}
          onStartTour={() => {
            if (onStartTour) {
              onStartTour();
            } else {
              onNavigateToGarden();
            }
          }}
          onDismiss={handleDismissChecklist}
          onApplyStarterPreset={handleApplyStarterPreset}
          existingBedCount={(beds || []).length}
          appliedPresetNotice={appliedPresetNotice}
          onOpenGardenAfterPreset={onNavigateToGarden}
          defaultCollapsed={onboardingProgress.completedCount >= 1}
        />
      )}

      {/* BLOCK 2: Calm Single-Column Today's Focus Workspace */}
      <HomeTodayTasksSection
        isEn={isEn}
        langCode={langCode}
        tasks={tasks}
        activeTasks={activeTasks}
        completedTasks={completedTasks}
        earlierOpenTasks={earlierOpenTasks}
        canRescheduleTask={typeof rescheduleTask === 'function'}
        startupReconciliation={startupReconciliation}
        isBulkMode={isBulkMode}
        selectedTaskIds={selectedTaskIds}
        allPendingSelected={allPendingSelected}
        bulkUndoState={bulkUndoState}
        weatherShiftBanner={weatherShiftBanner}
        onUndoWeatherShift={undoWeatherShift}
        onDismissWeatherShift={dismissWeatherShiftBanner}
        calmFocusMode={calmFocusMode}
        defaultSprintMinutes={comfortPrefs.defaultSprintMinutes}
        focusQueue={focusQueue}
        nextFocusTask={nextFocusTask}
        remainingActiveTasks={remainingActiveTasks}
        visibleRemainingTasks={visibleRemainingTasks}
        calmRemainingPreviewLimit={calmRemainingPreviewLimit}
        hiddenRemainingCount={hiddenRemainingCount}
        showAllRemainingTasks={showAllRemainingTasks}
        showFocusRemainingList={showFocusRemainingList}
        showCompletedList={showCompletedList}
        shouldCollapseCompleted={shouldCollapseCompleted}
        onToggleBulkMode={handleToggleBulkMode}
        onBulkUndo={handleBulkUndo}
        onDismissBulkUndo={() => setBulkUndoState(null)}
        onQuickCaptureAdd={handleQuickCaptureAdd}
        onReviewEarlierTasks={() => setShowAllRemainingTasks(true)}
        onMoveEarlierTasksToToday={handleMoveEarlierTasksToToday}
        onToggleSelectAllPending={handleToggleSelectAllPending}
        onBulkComplete={handleBulkComplete}
        onBulkDefer={handleBulkDefer}
        onCancelBulkMode={handleCancelBulkMode}
        onOpenAddTask={onOpenAddTask}
        onSprintMinutesChange={handleSprintMinutesChange}
        onToggleTaskWithFeedback={handleToggleTaskWithFeedback}
        onDeleteTaskWithUndo={handleDeleteTaskWithUndo}
        onDeferSingleTaskTomorrow={handleDeferSingleTaskTomorrow}
        onSkipFocusTask={handleSkipFocusTask}
        onToggleFocusRemainingList={() => setShowFocusRemainingList((prev) => !prev)}
        onLaunchTaskFocus={handleLaunchTaskFocus}
        onToggleSelectTask={handleToggleSelectTask}
        onToggleShowAllRemainingTasks={() => setShowAllRemainingTasks((prev) => !prev)}
        onToggleShowCompletedList={() => setShowCompletedList((prev) => !prev)}
      />

      {/* Quiet Bottom "More" Menu (or Calm Focus exit bar) */}
      {calmFocusMode ? (
        <div
          data-testid="home_calm_focus_exit_strip"
          className="px-4 py-3 rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--kulv-text-muted,#5F675A)]"
        >
          <span>
            {isEn
              ? 'Weather bar, garden overview, and tools are tucked away while Calm Focus is active.'
              : 'Ilmariba, aia ülevaade ja tööriistad on rahuliku fookuse ajaks peidetud.'}
          </span>
          <button
            type="button"
            onClick={handleToggleCalmFocus}
            className="min-h-[44px] px-3.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] font-semibold hover:border-[var(--kulv-primary,#4F6B45)] cursor-pointer whitespace-nowrap transition-colors"
          >
            {isEn ? 'Exit Calm Focus' : 'Välju fookusest'}
          </button>
        </div>
      ) : (
        <HomeMoreDrawerSection
          isEn={isEn}
          langCode={langCode}
          isMoreDrawerOpen={isMoreDrawerOpen}
          onToggleMoreDrawer={() => setIsMoreDrawerOpen((prev) => !prev)}
          activeMoreTab={activeMoreTab}
          onSelectMoreTab={handleSelectMoreTab}
          onMoreTabKeyDown={handleMoreTabKeyDown}
          beds={beds}
          plants={plants}
          tasks={tasks}
          settings={settings}
          weather={weather}
          isWeatherLoading={isWeatherLoading}
          onRefreshWeather={refreshWeather}
          microclimateProfile={microclimateProfile}
          totalPlantings={totalPlantings}
          frostDays={frostDays}
          activeEstonianRegion={activeEstonianRegion}
          onChangeEstonianRegion={handleChangeEstonianRegion}
          upcomingSowings={upcomingSowings}
          hasLiveSchedule={hasLiveSchedule}
          isSeasonOverviewOpen={isSeasonOverviewOpen}
          onToggleSeasonOverview={handleToggleSeasonOverview}
          seedReadiness={seedReadiness}
          weeklyStripModel={weeklyStripModel}
          careScheduleSummary={careScheduleSummary}
          conflictBedsCount={conflictBeds.length}
          isDeepDiveExpanded={isDeepDiveExpanded}
          activeDeepDiveTab={activeDeepDiveTab}
          onToggleDeepDiveExpanded={() => setIsDeepDiveExpanded((prev) => !prev)}
          onSelectDeepDiveTab={handleSelectDeepDiveTab}
          onOpenDeepDiveTab={openDeepDiveTab}
          recentNotes={recentNotes}
          automationLog={automationLog || []}
          startupReconciliation={startupReconciliation}
          onClearAutomationLog={clearAutomationLog}
          onNavigateToGarden={onNavigateToGarden}
          onNavigateToCalendar={onNavigateToCalendar}
          onNavigateToJournal={onNavigateToJournal}
          onQuickWater={handleQuickWater}
          onOpenAddJournal={onOpenAddJournal}
          onOpenQuickHarvest={onOpenQuickHarvest}
          onOpenFieldMode={onOpenFieldMode}
          onOpenSeedPlanner={onOpenSeedPlanner}
          onOpenWeeklyScheduler={onOpenWeeklyScheduler}
          onOpenWateringPlanner={onOpenWateringPlanner}
          onOpenPlantClinic={onOpenPlantClinic}
          onOpenHealthReport={onOpenHealthReport}
          onOpenSoilRecipes={onOpenSoilRecipes}
          onOpenBinderDialog={(mode) => {
            setBinderInitialMode(mode);
            setShowBinderDialog(true);
          }}
          onOpenPrintDialog={() => setShowPrintDialog(true)}
          onAskAdvisor={onAskAdvisor}
          onAddMicroclimateSample={handleAddMicroclimateSampleSafe}
          onRemoveMicroclimateSample={handleRemoveMicroclimateSampleSafe}
          onCreateFrostTask={handleCreateFrostTask}
          onUndoFrostTask={handleUndoFrostTask}
        />
      )}

      {/* Lazy Printable Dialogs */}
      <React.Suspense fallback={null}>
        {showPrintDialog && (
          <SeasonalSowingPrintDialog
            isOpen={showPrintDialog}
            onClose={() => setShowPrintDialog(false)}
            plants={plants}
            beds={beds}
            language={language}
          />
        )}

        {showBinderDialog && (
          <GardenBinderPrintDialog
            isOpen={showBinderDialog}
            onClose={() => setShowBinderDialog(false)}
            language={language}
            initialMode={binderInitialMode}
            onJumpToRotation={onOpenRotation ? () => onOpenRotation() : undefined}
            onJumpToSeeds={onOpenSeedPlanner ? () => onOpenSeedPlanner('ledger') : undefined}
            onJumpToWatering={onOpenWateringPlanner}
            onJumpToGarden={onNavigateToGarden}
          />
        )}
      </React.Suspense>
    </div>
  );
};
