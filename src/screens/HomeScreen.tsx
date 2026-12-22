import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { useGarden } from '../context/GardenContext';
import { useTablistNavigation } from '../hooks/useTablistNavigation';
import { TaskCard } from '../components/TaskCard';
import { TaskBulkActionBar } from '../components/tasks/TaskBulkActionBar';
import { CalmTodayHeader } from '../components/home/CalmTodayHeader';
import { EstonianRegionalWeatherStrip } from '../components/home/EstonianRegionalWeatherStrip';
import { GardenGlanceRail } from '../components/home/GardenGlanceRail';
import {
  HomeDeepDiveTab,
  HomeDeepDiveWorkbench
} from '../components/home/HomeDeepDiveWorkbench';
import { QuickTaskCaptureBar } from '../components/home/QuickTaskCaptureBar';
import { AutomationActivityLogPanel } from '../components/home/AutomationActivityLogPanel';
import { HomeOnboardingChecklist } from '../components/onboarding/HomeOnboardingChecklist';
import { BotanicalPlantIcon } from '../components/icons/BotanicalPlantIcon';
import {
  BotanicalBloomBurst,
  BotanicalDivider,
  BotanicalSprigAccent,
  BotanicalVignetteImage
} from '../components/common/BotanicalOrnaments';
import { ESTONIAN_REGIONS } from '../logic/estonianFrostEngine';
import {
  resolveEstonianCountyProfile,
  type EstonianCountyProfile
} from '../logic/estonianRegions';
import { formatCount } from '../logic/pluralize';
import type { EstonianRegionId } from '../types/rotation';
import type { DailyForecastItem, Task } from '../types';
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
  OnboardingMilestone
} from '../logic/onboardingPreferences';
import {
  buildStarterPresetPlantings,
  ESTONIAN_STARTER_GARDEN_PRESETS,
  type StarterGardenPresetId
} from '../logic/starterGardenPresets';
import {
  buildIsolatedSampleGarden,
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
import {
  buildWeeklySchedule,
  formatShortWeekRange
} from '../logic/plantingTimelineScheduler';
import { useCropRotationStore } from '../stores/cropRotationStore';
import { useSeedInventoryStore } from '../stores/seedInventoryStore';
import { buildSeedShoppingReport, SeedActionType } from '../logic/seedTransplantShoppingEngine';
import { reconcileSeedShopping } from '../logic/seedInventoryEngine';
import { buildYardRotationAudit } from '../logic/yardRotationAuditEngine';
import { IrrigationAdvisor, SoilType } from '../logic/irrigationAdvisor';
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
import {
  formatEtBedsNeedWater,
  formatEtCount,
  formatEtDecimal,
  formatEtMovedEarlier
} from '../i18n/estonianGrammar';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Droplets,
  Focus,
  History,
  Snowflake,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Compass,
  ListChecks,
  Package,
  Plus,
  RotateCcw,
  ShoppingCart,
  SlidersHorizontal,
  Sprout,
  Stethoscope
} from 'lucide-react';

const EstonianSowingDigestCard = lazyWithRetry(() =>
  import('../components/home/EstonianSowingDigestCard').then((m) => ({
    default: m.EstonianSowingDigestCard
  }))
);
const OneStepFocusCard = lazyWithRetry(() =>
  import('../components/home/OneStepFocusCard').then((m) => ({
    default: m.OneStepFocusCard
  }))
);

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
  tourCompleted?: boolean;
  onDismissOnboarding?: () => void;
  sampleGardenMode?: boolean;
  onEnterSampleGarden?: () => void;
  onExitSampleGarden?: () => void;
  bedDraftRevision?: number;
  onBedDraftChanged?: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  onNavigateToGarden,
  onNavigateToJournal,
  onNavigateToCalendar,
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
  tourCompleted = false,
  onDismissOnboarding,
  sampleGardenMode = false,
  onEnterSampleGarden,
  onExitSampleGarden,
  bedDraftRevision = 0,
  onBedDraftChanged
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

  const [appliedPresetNotice, setAppliedPresetNotice] = useState<string | null>(null);

  const handleApplyStarterPreset = useCallback(
    (presetId: StarterGardenPresetId) => {
      const preset = ESTONIAN_STARTER_GARDEN_PRESETS.find((p) => p.id === presetId);
      if (!preset || typeof addBed !== 'function') return;
      const today = getTodayPartsInTimeZone(
        resolveGardenTimeZone(weather?.timezone || DEFAULT_GARDEN_TIMEZONE)
      );
      const isEnglish = language === 'en';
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
      }
      const presetTitle = isEnglish ? preset.titleEn : preset.titleEt;
      const bedCountText = formatCount(
        preset.beds.length,
        isEnglish
          ? { one: '{count} bed', other: '{count} beds' }
          : { one: '{count} peenar', other: '{count} peenart' },
        isEnglish ? 'en' : 'et'
      );
      const notice = isEnglish
        ? `Added "${presetTitle}" (${bedCountText}) to your garden without changing existing beds.`
        : `Lisatud näidis "${presetTitle}" (${bedCountText}) sinu aiaplaanile.`;
      setAppliedPresetNotice(notice);
      showCalmToast(
        isEnglish ? 'Starter template added' : 'Näidispeenrad lisatud',
        notice
      );
    },
    [addBed, replaceBedPlantings, plants, language, weather?.timezone, showCalmToast]
  );

  const onboardingProgress = useMemo(
    () => computeOnboardingMilestones({ settings, beds, tasks, journal }),
    [settings, beds, tasks, journal]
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
      showCalmToast(
        isEn
          ? `Switched weather to ${countyProfile.county}`
          : `Ilmavaade lülitati: ${countyProfile.county}`,
        isEn
          ? `Fetching live Open-Meteo forecast for ${countyProfile.center} (Zone ${countyProfile.hardinessZone}).`
          : `Laadin reaalajas Open-Meteo prognoosi (${countyProfile.center}, tsoon ${countyProfile.hardinessZone}).`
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
      />

      {/* BLOCK 1: Compact Expandable Estonian Regional Weather Bar */}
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
          language={langCode}
        />
      ) : (
        upcomingFrostAlert && (
          <aside
            role="region"
            data-testid="home_frost_reminder_banner"
            aria-label={isEn ? 'Upcoming frost reminder' : 'Öökülma meelespea'}
            className="p-3 sm:p-3.5 sm:px-4 rounded-xl border border-[var(--kulv-info,#2B6CB0)]/45 bg-[var(--kulv-info-bg,#E0F2FE)]/70 dark:bg-[#17283A]/75 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 text-xs"
          >
            <div className="flex items-start sm:items-center gap-2.5 min-w-0">
              <Snowflake
                size={16}
                className="text-[var(--kulv-info-text,#1E3A8A)] dark:text-[#93C5FD] shrink-0 mt-0.5 sm:mt-0"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <span className="font-bold text-[var(--kulv-info-text,#1E3A8A)] dark:text-[#BFDBFE]">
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

      {/* Alert-Only Banner: Crop Rotation Conflict (shown strictly when active conflicts exist) */}
      {conflictBeds.length > 0 && (
        <aside
          role="note"
          data-testid="home_rotation_conflict_banner"
          aria-label={isEn ? 'Crop rotation conflict alert' : 'Külvikorra konflikti hoiatus'}
          className="p-3 sm:p-3.5 sm:px-4 rounded-xl border border-[var(--kulv-danger,#B85C33)]/45 bg-[var(--kulv-surface,#FFFDF8)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-2.5 text-xs"
        >
          <div className="flex items-start sm:items-center gap-2.5 min-w-0">
            <AlertTriangle
              size={16}
              className="text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5] shrink-0 mt-0.5 sm:mt-0"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <span className="font-bold text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5]">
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

      {/* In-Progress Bed Creation Resume Card */}
      {hasBedDraft && !isSampleActive && (
        <section
          data-testid="home_resume_bed_draft_card"
          aria-labelledby="home-resume-bed-draft-heading"
          className="p-4 sm:p-5 rounded-2xl border-2 border-[var(--kulv-primary,#4F6B45)]/60 bg-[var(--kulv-surface,#FFFDF8)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="min-w-0">
            <h2
              id="home-resume-bed-draft-heading"
              className="font-serif-display m-0 text-lg font-bold text-[var(--kulv-text,#2A2E24)]"
            >
              {isEn ? 'Continue creating your bed' : 'Pooleliolev peenar ootab'}
            </h2>
            <p className="m-0 mt-1 text-xs sm:text-sm text-[var(--kulv-text-muted,#5F675A)]">
              {savedBedDraft?.name?.trim()
                ? isEn
                  ? `Draft "${savedBedDraft.name.trim()}" (${savedBedDraft.widthStr} × ${savedBedDraft.lengthStr} m) is saved on this device.`
                  : `Mustand „${savedBedDraft.name.trim()}“ (${savedBedDraft.widthStr} × ${savedBedDraft.lengthStr} m) on seadmes alles.`
                : isEn
                  ? 'Your bed draft is saved on this device.'
                  : 'Sinu peenra mustand on seadmes alles.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="home_resume_bed_draft_btn"
              onClick={handleTriggerCreateFirstBed}
              className="kulv-spring-press min-h-[44px] px-4 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              <span>{isEn ? 'Continue creating bed' : 'Jätka peenra loomist'}</span>
              <ArrowRight size={15} aria-hidden="true" />
            </button>
            <button
              type="button"
              data-testid="home_discard_bed_draft_btn"
              onClick={handleDiscardBedDraft}
              className="min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] text-xs font-semibold cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              {isEn ? 'Discard draft' : 'Loobu mustandist'}
            </button>
          </div>
        </section>
      )}

      {/* Calm First-Run Focus Card (Empty Real Garden — 1 Primary CTA + Low-Emphasis Sample Garden) */}
      {(beds || []).length === 0 && !isSampleActive && !hasBedDraft && (
        <section
          data-testid="home_first_run_card"
          aria-labelledby="home-first-run-heading"
          className="p-4 sm:p-6 rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex flex-col gap-3.5"
        >
          <div className="max-w-xl">
            <h2
              id="home-first-run-heading"
              className="font-serif-display m-0 text-xl sm:text-2xl font-bold text-[var(--kulv-text,#2A2E24)]"
            >
              {isEn ? 'Start your garden with one bed' : 'Alusta oma aiaplaani esimesest peenrast'}
            </h2>
            <p className="m-0 mt-1.5 text-sm text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
              {isEn
                ? 'No account or setup wizard required. Add your first bed right away, or explore a separate sample garden without touching your own data.'
                : 'Kontot ega pikka seadistust pole vaja. Loo oma esimene peenar kohe või tutvu eraldi näidisaiaga — sinu päris aed jääb sellest puutumata.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              data-testid="home_create_first_bed_btn"
              onClick={handleTriggerCreateFirstBed}
              className="kulv-spring-press min-h-[48px] px-5 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              <Plus size={17} aria-hidden="true" />
              <span>{isEn ? 'Create your first bed' : 'Loo esimene peenar'}</span>
            </button>
            <button
              type="button"
              data-testid="home_view_sample_garden_btn"
              onClick={handleTriggerSampleGarden}
              className="min-h-[48px] px-4 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-transparent text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              <Sprout size={16} aria-hidden="true" />
              <span>{isEn ? 'View sample garden' : 'Vaata näidisaeda'}</span>
            </button>
          </div>
        </section>
      )}

      {/* Isolated Sample Garden Preview (Read-Only, Strictly Separate From Real Garden) */}
      {isSampleActive && (() => {
        const sample = buildIsolatedSampleGarden(langCode, todayDateIso);
        return (
          <section
            data-testid="home_sample_garden_preview"
            aria-labelledby="home-sample-garden-heading"
            className="p-4 sm:p-5 rounded-2xl border-2 border-dashed border-[var(--kulv-primary,#4F6B45)]/60 bg-[var(--kulv-surface,#FFFDF8)] flex flex-col gap-3.5"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2
                  id="home-sample-garden-heading"
                  className="font-serif-display m-0 text-lg font-bold text-[var(--kulv-text,#2A2E24)]"
                >
                  {isEn ? 'Sample garden preview (read-only)' : 'Näidisaed (vaaterežiim)'}
                </h2>
                <p className="m-0 mt-0.5 text-xs text-[var(--kulv-text-muted,#5F675A)]">
                  {isEn
                    ? 'These sample beds and tasks are isolated and never modify your real garden.'
                    : 'Need näidispeenrad ja tööd on eraldi ning ei muuda sinu päris aeda.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="sample_preview_open_map_btn"
                  onClick={onNavigateToGarden}
                  className="min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                >
                  {isEn ? 'Open sample yard plan' : 'Ava näidis-aiaplaan'}
                </button>
                <button
                  type="button"
                  onClick={handleTriggerCreateFirstBed}
                  className="min-h-[44px] px-3.5 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                >
                  {isEn ? 'Create your first bed' : 'Loo esimene peenar'}
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {sample.beds.map((bed) => (
                <div
                  key={bed.id}
                  className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/45 p-3 flex flex-col gap-1"
                >
                  <div className="font-semibold text-sm text-[var(--kulv-text,#2A2E24)]">
                    {bed.name}
                  </div>
                  <div className="text-xs font-mono text-[var(--kulv-text-muted,#5F675A)]">
                    {bed.width.toFixed(1).replace('.', isEn ? '.' : ',')} m ×{' '}
                    {bed.length.toFixed(1).replace('.', isEn ? '.' : ',')} m ·{' '}
                    {bed.plantings.map((p) => p.plantName).join(', ')}
                  </div>
                </div>
              ))}
            </div>
          </section>
        );
      })()}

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
        />
      )}

      {/* BLOCK 2: Calm Single-Column Today's Focus Workspace */}
      <section
        id="today-tasks-section"
        className="p-3.5 sm:p-5 rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] flex flex-col gap-3.5 sm:gap-4"
        aria-labelledby="tasks-heading"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2
              id="tasks-heading"
              className="text-lg font-bold text-[var(--kulv-text,#2A2E24)] m-0 font-serif-display"
            >
              {isEn ? "Today's Focus" : 'Tänane fookus'}
            </h2>
            <p className="text-xs text-[var(--kulv-text-muted,#5F675A)] m-0 mt-0.5 font-mono tabular-nums">
              {activeTasks.length > 0
                ? isEn
                  ? `${activeTasks.length} open · ${completedTasks.length} done`
                  : `${activeTasks.length} tegemisel · ${completedTasks.length} tehtud`
                : isEn
                  ? 'All tasks completed'
                  : 'Kõik ülesanded tehtud'}
            </p>
          </div>

          {(activeTasks.length > 1 || isBulkMode) && (
            <button
              type="button"
              data-testid="home_bulk_toggle_btn"
              aria-pressed={isBulkMode}
              onClick={handleToggleBulkMode}
              className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                isBulkMode
                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/70 text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
              }`}
            >
              <CheckSquare size={14} aria-hidden="true" />
              <span>{isEn ? 'Select multiple' : 'Vali mitu'}</span>
            </button>
          )}
        </div>

        {bulkUndoState && (
          <div
            role="status"
            aria-live="polite"
            data-testid="home_bulk_notice"
            className="rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-surface-muted,#EFE6D4)] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
          >
            <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5">
              <CheckCircle2
                className="w-4 h-4 text-[var(--kulv-primary,#4F6B45)] shrink-0"
                aria-hidden="true"
              />
              <span>{bulkUndoState.message}</span>
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="home_bulk_undo_btn"
                onClick={handleBulkUndo}
                className="min-h-[44px] px-3 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-bold text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isEn ? 'Undo' : 'Võta tagasi'}</span>
              </button>
              <button
                type="button"
                onClick={() => setBulkUndoState(null)}
                className="min-h-[44px] px-2.5 rounded-lg text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] bg-transparent border-0 cursor-pointer"
              >
                {isEn ? 'Dismiss' : 'Sulge'}
              </button>
            </div>
          </div>
        )}

        {!isBulkMode && (
          <QuickTaskCaptureBar
            language={langCode}
            showStarterPrompts={activeTasks.length === 0}
            onQuickAdd={handleQuickCaptureAdd}
          />
        )}

        {!isBulkMode && earlierOpenTasks.length > 0 && typeof rescheduleTask === 'function' && (
          <div
            data-testid="home_overdue_fresh_start_bar"
            className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
          >
            <div className="min-w-0 flex flex-col gap-0.5">
              <span className="text-[var(--kulv-text,#2A2E24)] font-semibold">
                {isEn
                  ? `${formatCount(
                      earlierOpenTasks.length,
                      {
                        one: 'You have {count} task left from earlier. Review it.',
                        other: 'You have {count} tasks left from earlier. Review them.'
                      },
                      'en'
                    )}`
                  : `Sul on ${formatEtCount(
                      earlierOpenTasks.length,
                      'varasemast jäänud töö',
                      'varasemast jäänud tööd'
                    )}. Vaata üle.`}
              </span>
              {startupReconciliation &&
                startupReconciliation.retiredExpiredWeatherCount +
                  startupReconciliation.retiredClosedCycleCount +
                  startupReconciliation.mergedDuplicatesCount >
                  0 && (
                  <span className="text-[var(--kulv-text-muted,#5F675A)] font-mono tabular-nums">
                    {isEn
                      ? `${
                          startupReconciliation.retiredExpiredWeatherCount +
                          startupReconciliation.retiredClosedCycleCount +
                          startupReconciliation.mergedDuplicatesCount
                        } expired or duplicate auto alerts cleared`
                      : `${
                          startupReconciliation.retiredExpiredWeatherCount +
                          startupReconciliation.retiredClosedCycleCount +
                          startupReconciliation.mergedDuplicatesCount
                        } aegunud või korduvat soovitust korrastatud`}
                  </span>
                )}
            </div>
            <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
              {!showAllRemainingTasks && (
                <button
                  type="button"
                  data-testid="home_review_earlier_tasks_btn"
                  onClick={() => setShowAllRemainingTasks(true)}
                  className="min-h-[44px] px-3 py-2 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)]"
                >
                  {isEn ? 'Review' : 'Vaata üle'}
                </button>
              )}
              <button
                type="button"
                data-testid="home_move_earlier_today_btn"
                onClick={handleMoveEarlierTasksToToday}
                className="min-h-[44px] px-3.5 py-2 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)]"
              >
                {isEn ? 'Move all to today' : 'Tõsta kõik tänaseks'}
              </button>
            </div>
          </div>
        )}

        {isBulkMode && activeTasks.length > 0 && (
          <TaskBulkActionBar
            selectedCount={selectedTaskIds.size}
            totalPendingCount={activeTasks.length}
            allPendingSelected={allPendingSelected}
            language={langCode}
            testIdPrefix="home"
            onToggleSelectAll={handleToggleSelectAllPending}
            onBulkComplete={handleBulkComplete}
            onBulkDefer={handleBulkDefer}
            onCancel={handleCancelBulkMode}
          />
        )}

        {tasks.length === 0 ? (
          <div className="relative overflow-hidden p-5 sm:p-6 rounded-2xl border border-[var(--kulv-border,#C9BFA9)]/70 bg-[var(--kulv-surface-muted,#EFE6D4)]/45 text-center text-sm text-[var(--kulv-text-muted,#5F675A)] flex flex-col items-center justify-center gap-3 kulv-organic-enter">
            <BotanicalSprigAccent variant="sprout" position="top-right" className="opacity-[0.1]" />
            <div className="relative w-40 sm:w-48 aspect-[4/3] flex items-center justify-center">
              <BotanicalVignetteImage
                artKey="dailyWreath"
                language={langCode}
                sway={true}
                testId="home_all_done_artwork"
                className="w-full h-full aspect-[4/3] shadow-xs"
                imageClassName="object-contain p-1"
              />
            </div>
            <p className="font-medium text-sm text-[var(--kulv-text,#2A2E24)] m-0 font-serif-display">
              {isEn
                ? 'All tasks complete. Enjoy the calm of the garden.'
                : 'Kõik tööd on tehtud. Naudi aiarahu.'}
            </p>
            <button
              type="button"
              onClick={onOpenAddTask}
              className="kulv-spring-press min-h-[44px] px-4 py-2 rounded-xl bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-semibold flex items-center gap-1.5 hover:bg-[var(--kulv-primary-hover,#3D5636)] transition-colors cursor-pointer border-0"
            >
              <Plus size={14} aria-hidden="true" />
              <span>{isEn ? 'Plan next garden task' : 'Lisa järgmine aiatöö'}</span>
            </button>
          </div>
        ) : calmFocusMode && !isBulkMode && focusQueue.focusTask ? (
          <div className="flex flex-col gap-3.5">
            <React.Suspense
              fallback={
                <div className="rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-5 animate-pulse motion-reduce:animate-none min-h-[140px]" />
              }
            >
              <OneStepFocusCard
                task={focusQueue.focusTask}
                remainingCount={focusQueue.remainingTasks.length}
                language={langCode}
                defaultSprintMinutes={comfortPrefs.defaultSprintMinutes}
                onSprintMinutesChange={handleSprintMinutesChange}
                onComplete={handleToggleTaskWithFeedback}
                onDeferTomorrow={handleDeferSingleTaskTomorrow}
                onSkipNext={handleSkipFocusTask}
              />
            </React.Suspense>

            {focusQueue.remainingTasks.length > 0 && (
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  data-testid="home_focus_toggle_remaining_btn"
                  aria-expanded={showFocusRemainingList}
                  onClick={() => setShowFocusRemainingList((prev) => !prev)}
                  className="min-h-[44px] px-2 self-start text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5 bg-transparent border-0 cursor-pointer"
                >
                  <span>
                    {showFocusRemainingList
                      ? isEn
                        ? 'Hide other open tasks'
                        : 'Peida ülejäänud ülesanded'
                      : isEn
                        ? formatCount(
                            focusQueue.remainingTasks.length,
                            {
                              one: 'Peek at {count} other open task',
                              other: 'Peek at {count} other open tasks'
                            },
                            'en'
                          )
                        : `Vaata veel ${formatEtCount(focusQueue.remainingTasks.length, 'avatud tööd', 'avatud tööd')}`}
                  </span>
                  {showFocusRemainingList ? (
                    <ChevronUp size={14} aria-hidden="true" />
                  ) : (
                    <ChevronDown size={14} aria-hidden="true" />
                  )}
                </button>

                {showFocusRemainingList && (
                  <div className="flex flex-col gap-2">
                    {focusQueue.remainingTasks.map((task) => (
                      <TaskCard
                        key={task.id}
                        task={task}
                        onToggle={handleToggleTaskWithFeedback}
                        onDelete={handleDeleteTaskWithUndo}
                        onDeferTomorrow={handleDeferSingleTaskTomorrow}
                        language={langCode}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-3.5">
            {/* Gentle "Up Next" Highlight to reduce ADHD starting friction */}
            {nextFocusTask && (
              <div className="flex flex-col gap-2">
                {!isBulkMode && (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                      {isEn ? 'Up next · Start here' : 'Järgmine samm · Alusta siit'}
                    </div>
                    <button
                      type="button"
                      data-testid="home_up_next_focus_btn"
                      onClick={() => handleLaunchTaskFocus(nextFocusTask.id)}
                      className="kulv-spring-press min-h-[44px] px-3 py-1.5 rounded-lg border border-[var(--kulv-primary,#4F6B45)]/50 bg-[var(--kulv-primary-soft,#E2ECE3)]/75 hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                    >
                      <Focus size={13} aria-hidden="true" />
                      <span>
                        {isEn
                          ? `Focus ${comfortPrefs.defaultSprintMinutes} min`
                          : `Fookus ${comfortPrefs.defaultSprintMinutes} min`}
                      </span>
                    </button>
                  </div>
                )}
                <div
                  className={
                    !isBulkMode
                      ? 'rounded-xl p-1 bg-[var(--kulv-primary-soft,#E2ECE3)]/55'
                      : undefined
                  }
                >
                  <TaskCard
                    task={nextFocusTask}
                    onToggle={handleToggleTaskWithFeedback}
                    onDelete={handleDeleteTaskWithUndo}
                    onDeferTomorrow={handleDeferSingleTaskTomorrow}
                    language={langCode}
                    isBulkMode={isBulkMode}
                    isSelected={selectedTaskIds.has(nextFocusTask.id)}
                    onToggleSelect={handleToggleSelectTask}
                  />
                </div>
              </div>
            )}

            {/* Calmly Paced Remaining Open Tasks */}
            {visibleRemainingTasks.length > 0 && (
              <div className="flex flex-col gap-2">
                {!isBulkMode && (
                  <div className="text-xs font-medium text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn
                      ? `Also on your list (${remainingActiveTasks.length})`
                      : `Veel täna (${remainingActiveTasks.length})`}
                  </div>
                )}
                {visibleRemainingTasks.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    onToggle={handleToggleTaskWithFeedback}
                    onDelete={handleDeleteTaskWithUndo}
                    onDeferTomorrow={handleDeferSingleTaskTomorrow}
                    language={langCode}
                    isBulkMode={isBulkMode}
                    isSelected={selectedTaskIds.has(task.id)}
                    onToggleSelect={handleToggleSelectTask}
                  />
                ))}

                {!isBulkMode && remainingActiveTasks.length > calmRemainingPreviewLimit && (
                  <button
                    type="button"
                    data-testid="home_show_more_tasks_btn"
                    aria-expanded={showAllRemainingTasks}
                    onClick={() => setShowAllRemainingTasks((prev) => !prev)}
                    className="min-h-[44px] px-3 self-start rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/55 hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                  >
                    <span>
                      {showAllRemainingTasks
                        ? isEn
                          ? 'Show fewer tasks'
                          : 'Näita vähem ülesandeid'
                        : isEn
                          ? formatCount(
                              hiddenRemainingCount,
                              {
                                one: 'Show {count} more task',
                                other: 'Show {count} more tasks'
                              },
                              'en'
                            )
                          : `Näita veel ${formatEtCount(hiddenRemainingCount, 'ülesannet', 'ülesannet')}`}
                    </span>
                    {showAllRemainingTasks ? (
                      <ChevronUp size={14} aria-hidden="true" />
                    ) : (
                      <ChevronDown size={14} aria-hidden="true" />
                    )}
                  </button>
                )}
              </div>
            )}

            {/* Calm Daily Completion Celebration Vignette (when every active task is finished) */}
            {activeTasks.length === 0 && completedTasks.length > 0 && (
              <div
                data-testid="home_daily_celebration_card"
                className="relative overflow-hidden p-4 sm:p-5 rounded-2xl border border-[var(--kulv-primary,#4F6B45)]/35 bg-[var(--kulv-primary-soft,#E2ECE3)]/35 dark:bg-[var(--kulv-primary-soft,#1E3024)]/45 text-center flex flex-col items-center justify-center gap-2.5 kulv-organic-enter"
              >
                <div className="relative w-36 sm:w-44 aspect-[4/3] flex items-center justify-center">
                  <BotanicalVignetteImage
                    artKey="dailyWreath"
                    language={langCode}
                    sway={true}
                    testId="home_daily_celebration_wreath"
                    className="w-full h-full aspect-[4/3] shadow-xs"
                    imageClassName="object-contain p-1"
                  />
                  <BotanicalBloomBurst active={true} size="md" />
                </div>
                <p className="font-serif-display font-bold text-base text-[var(--kulv-text,#2A2E24)] m-0">
                  {isEn ? 'Today’s garden care is complete' : 'Tänased aiatööd on kõik tehtud'}
                </p>
                <p className="text-xs text-[var(--kulv-text-muted,#5F675A)] m-0 max-w-md leading-relaxed">
                  {isEn
                    ? 'Take a quiet breath and enjoy what is growing. Your completed steps are safely tucked below.'
                    : 'Hinga rahulikult ja naudi aia kasvamist. Tehtud sammud on vaikselt allpool tallel.'}
                </p>
              </div>
            )}

            {/* Completed Tasks (collapsed quietly by default so finished wins never add clutter) */}
            {completedTasks.length > 0 && (
              <div className="pt-2 border-t border-[var(--kulv-border,#C9BFA9)]/60 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[var(--kulv-text-muted,#5F675A)] font-mono tabular-nums">
                    {isEn
                      ? `Completed (${completedTasks.length})`
                      : `Tehtud (${completedTasks.length})`}
                  </span>
                  {!isBulkMode && (
                    <button
                      type="button"
                      data-testid="home_toggle_completed_btn"
                      aria-expanded={showCompletedList}
                      onClick={() => setShowCompletedList((prev) => !prev)}
                      className="min-h-[44px] px-2 text-xs font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] hover:underline inline-flex items-center gap-1 bg-transparent border-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] rounded-lg"
                    >
                      <span>
                        {showCompletedList
                          ? isEn
                            ? 'Hide'
                            : 'Peida'
                          : isEn
                            ? 'Show'
                            : 'Näita'}
                      </span>
                      {showCompletedList ? (
                        <ChevronUp size={13} aria-hidden="true" />
                      ) : (
                        <ChevronDown size={13} aria-hidden="true" />
                      )}
                    </button>
                  )}
                </div>

                {!shouldCollapseCompleted &&
                  completedTasks.map((task) => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      onToggle={handleToggleTaskWithFeedback}
                      onDelete={handleDeleteTaskWithUndo}
                      language={langCode}
                      isBulkMode={isBulkMode}
                      isSelected={selectedTaskIds.has(task.id)}
                      onToggleSelect={handleToggleSelectTask}
                    />
                  ))}
              </div>
            )}
          </div>
        )}
      </section>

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
        <section
          id="home-more-drawer"
          data-testid="home_more_drawer"
          aria-labelledby="home-more-drawer-heading"
          className="rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] overflow-hidden"
        >
          <div className="relative overflow-hidden px-3.5 sm:px-5 py-2.5 sm:py-3 flex flex-wrap items-center justify-between gap-2.5 bg-[var(--kulv-surface-muted,#EFE6D4)]/35">
            <BotanicalSprigAccent variant="oat" position="bottom-right" className="opacity-[0.1]" />
            <div className="relative z-10 min-w-0">
              <h2
                id="home-more-drawer-heading"
                className="font-serif-display text-sm sm:text-base font-bold text-[var(--kulv-text,#2A2E24)] m-0"
              >
                {isEn ? 'More garden overview & tools' : 'Veel aiast ja tööriistad'}
              </h2>
              <p className="text-xs text-[var(--kulv-text-muted,#5F675A)] m-0 mt-0.5 font-mono tabular-nums">
                {isEn
                  ? `${beds.length} ${beds.length === 1 ? 'bed' : 'beds'} · ${totalPlantings} ${totalPlantings === 1 ? 'plant' : 'plants'} · Quick care, season & tools`
                  : `${formatEtCount(beds.length, 'peenar', 'peenart')} · ${formatEtCount(totalPlantings, 'taim', 'taime')} · Kiirtegevused, hooaeg ja tööriistad`}
              </p>
            </div>

            <button
              type="button"
              data-testid="home_more_drawer_toggle"
              aria-expanded={isMoreDrawerOpen}
              aria-controls="home-more-drawer-body"
              onClick={() => setIsMoreDrawerOpen((prev) => !prev)}
              className={`kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                isMoreDrawerOpen
                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)]/70 text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-text,#EAE6DC)]'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
              }`}
            >
              <span>
                {isMoreDrawerOpen
                  ? isEn
                    ? 'Hide more'
                    : 'Peida'
                  : isEn
                    ? 'Open more'
                    : 'Ava menüü'}
              </span>
              {isMoreDrawerOpen ? (
                <ChevronUp size={15} aria-hidden="true" />
              ) : (
                <ChevronDown size={15} aria-hidden="true" />
              )}
            </button>
          </div>

          {isMoreDrawerOpen && (
            <div
              id="home-more-drawer-body"
              data-testid="home_more_drawer_body"
              className="border-t border-[var(--kulv-border,#C9BFA9)]/70 p-3.5 sm:p-5 flex flex-col gap-4 kulv-organic-enter"
            >
              {/* Clean 3-Section Tab Bar Inside More Menu (One Secondary View at a Time) */}
              <div
                role="tablist"
                aria-label={isEn ? 'Garden overview and tool sections' : 'Aia ülevaate ja tööriistade jaotised'}
                onKeyDown={handleMoreTabKeyDown}
                className="flex flex-wrap items-center gap-1.5 border-b border-[var(--kulv-border,#C9BFA9)]/65 pb-3"
              >
                <button
                  type="button"
                  role="tab"
                  data-testid="home_more_tab_overview"
                  aria-selected={activeMoreTab === 'overview'}
                  tabIndex={activeMoreTab === 'overview' ? 0 : -1}
                  onClick={() => handleSelectMoreTab('overview')}
                  className={`kulv-spring-press min-h-[44px] px-3 sm:px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                    activeMoreTab === 'overview'
                      ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                      : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
                  }`}
                >
                  <Compass size={14} aria-hidden="true" />
                  <span>{isEn ? 'Overview & Quick Care' : 'Ülevaade ja kiirtegevused'}</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  data-testid="home_more_tab_season"
                  aria-selected={activeMoreTab === 'season'}
                  tabIndex={activeMoreTab === 'season' ? 0 : -1}
                  onClick={() => handleSelectMoreTab('season')}
                  className={`kulv-spring-press min-h-[44px] px-3 sm:px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                    activeMoreTab === 'season'
                      ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                      : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
                  }`}
                >
                  <Sprout size={14} aria-hidden="true" />
                  <span>{isEn ? 'Sowing & Season' : 'Külvid ja hooaeg'}</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  data-testid="home_more_tab_tools"
                  aria-selected={activeMoreTab === 'tools'}
                  tabIndex={activeMoreTab === 'tools' ? 0 : -1}
                  onClick={() => handleSelectMoreTab('tools')}
                  className={`kulv-spring-press min-h-[44px] px-3 sm:px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                    activeMoreTab === 'tools'
                      ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                      : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
                  }`}
                >
                  <SlidersHorizontal size={14} aria-hidden="true" />
                  <span>{isEn ? 'Climate, Notes & Tools' : 'Kliima, märkmed ja tööriistad'}</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  data-testid="home_more_tab_automation"
                  aria-selected={activeMoreTab === 'automation'}
                  tabIndex={activeMoreTab === 'automation' ? 0 : -1}
                  onClick={() => handleSelectMoreTab('automation')}
                  className={`kulv-spring-press min-h-[44px] px-3 sm:px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                    activeMoreTab === 'automation'
                      ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                      : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
                  }`}
                >
                  <History size={14} aria-hidden="true" />
                  <span>
                    {isEn ? 'Smart Suggestions' : 'Nutikate soovituste ajalugu'}
                    {Array.isArray(automationLog) && automationLog.length > 0 && (
                      <span className="ml-1 font-mono tabular-nums opacity-85">
                        ({automationLog.length})
                      </span>
                    )}
                  </span>
                </button>
              </div>

              {/* TAB 1: Garden at a Glance + Quick Field Care */}
              {activeMoreTab === 'overview' && (
                <div role="tabpanel" className="flex flex-col gap-3 kulv-organic-enter">
                  <BotanicalDivider
                    label={isEn ? 'Garden notebook overview' : 'Aiamärkmiku ülevaade'}
                  />
                  <div className="kulv-botanical-ornament grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)]/65 bg-[var(--kulv-surface-muted,#EFE6D4)]/35 p-2 flex items-center gap-3">
                      <BotanicalVignetteImage
                        artKey="gardenSprouts"
                        language={langCode}
                        testId="home_more_garden_sprouts_vignette"
                        className="w-20 h-16 shrink-0"
                        imageClassName="object-cover"
                      />
                      <div className="min-w-0">
                        <p className="m-0 font-serif-display text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                          {isEn ? 'Raised beds & sprouts' : 'Peenrad ja võrsed'}
                        </p>
                        <p className="m-0 mt-0.5 text-[11px] text-[var(--kulv-text-muted,#5F675A)] leading-snug">
                          {isEn
                            ? 'Inspect layout, spacing, and seasonal bed health.'
                            : 'Vaata aiaplaani, istutusi ja peenarde tervist.'}
                        </p>
                      </div>
                    </div>
                    <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)]/65 bg-[var(--kulv-surface-muted,#EFE6D4)]/35 p-2 flex items-center gap-3">
                      <BotanicalVignetteImage
                        artKey="fieldNotebook"
                        language={langCode}
                        testId="home_more_field_notebook_vignette"
                        className="w-20 h-16 shrink-0"
                        imageClassName="object-cover"
                      />
                      <div className="min-w-0">
                        <p className="m-0 font-serif-display text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                          {isEn ? 'Field notebook & harvest' : 'Aiapäevik ja saak'}
                        </p>
                        <p className="m-0 mt-0.5 text-[11px] text-[var(--kulv-text-muted,#5F675A)] leading-snug">
                          {isEn
                            ? 'Capture harvest weights, herbs, and quiet notes.'
                            : 'Pane kirja saak, ürdid ja hooaja tähelepanekud.'}
                        </p>
                      </div>
                    </div>
                  </div>
                  <GardenGlanceRail
                    beds={beds}
                    plantCount={totalPlantings}
                    temperature={weather.temperature}
                    weatherSummary={weather.weatherDescription}
                    rainRiskPct={weather.precipitation > 0 ? 60 : 15}
                    frostRiskDays={frostDays}
                    language={langCode}
                    onOpenGarden={onNavigateToGarden}
                    onQuickWater={handleQuickWater}
                    onNavigateToCalendar={onNavigateToCalendar}
                    onOpenFrostDrawer={() => openDeepDiveTab('climate', false)}
                    onOpenAddJournal={onOpenAddJournal}
                    onOpenToolsDrawer={() => openDeepDiveTab('tools', false)}
                    onOpenQuickHarvest={onOpenQuickHarvest ? () => onOpenQuickHarvest() : undefined}
                    onOpenFieldMode={onOpenFieldMode}
                    horizontalLayout={true}
                  />
                </div>
              )}

              {/* TAB 2: Upcoming Sowing Windows + Estonian Sowing Digest + Season Overview */}
              {activeMoreTab === 'season' && (
                <div role="tabpanel" className="flex flex-col gap-4 kulv-organic-enter">
                  <BotanicalDivider
                    label={isEn ? 'Estonian growing season' : 'Eesti kasvuperiood'}
                  />
                  {/* Upcoming Sowing Windows */}
                  <div className="rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-3.5 sm:p-4">
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <div className="flex items-center gap-2">
                        <CalendarClock
                          size={15}
                          className="text-[var(--kulv-accent-strong,#8F3E14)]"
                          aria-hidden="true"
                        />
                        <h3 className="text-sm font-bold text-[var(--kulv-text,#2A2E24)] m-0 font-serif-display">
                          {isEn ? 'Upcoming Sowing Windows' : 'Eelseisvad külviajad'}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={onNavigateToCalendar}
                        className="min-h-[44px] px-2 text-xs text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] font-semibold hover:underline inline-flex items-center gap-1 bg-transparent border-0 cursor-pointer whitespace-nowrap"
                      >
                        <span>{isEn ? 'Full calendar' : 'Kogu kalender'}</span>
                        <ArrowRight size={12} aria-hidden="true" />
                      </button>
                    </div>

                    <div
                      data-testid="home_upcoming_sowings_list"
                      data-live-schedule={hasLiveSchedule ? 'true' : 'false'}
                      className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-2.5"
                    >
                      {upcomingSowings.map((item) => (
                        <div
                          key={item.id}
                          className="p-2.5 sm:p-3 rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)]/65 border border-[var(--kulv-border,#C9BFA9)] flex items-center gap-2.5"
                        >
                          <span
                            className="w-8 h-8 flex items-center justify-center shrink-0"
                            aria-hidden="true"
                          >
                            <BotanicalPlantIcon
                              plantId={item.plantId}
                              plantName={item.name}
                              plantIcon={item.icon}
                              size={28}
                              ariaHidden
                            />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold text-[var(--kulv-text,#2A2E24)] break-words">
                              {item.name}
                            </div>
                            <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] font-mono tabular-nums break-words mt-0.5">
                              {item.date} · {item.detail}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Estonian Seasonal Sowing Digest */}
                  <React.Suspense
                    fallback={
                      <div
                        aria-hidden="true"
                        className="h-32 rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/45 animate-pulse motion-reduce:animate-none"
                      />
                    }
                  >
                    <EstonianSowingDigestCard
                      regionId={activeEstonianRegion}
                      dailyForecast={weather.dailyForecast || []}
                      weatherSource={weather.source}
                      timeZone={weather.timezone}
                      microclimateProfile={microclimateProfile}
                      beds={beds}
                      plants={plants}
                      tasks={tasks}
                      language={langCode}
                      onAddDigestTask={handleCreateFrostTask}
                      onOpenShoppingList={() =>
                        onOpenSeedPlanner ? onOpenSeedPlanner('ledger') : onNavigateToCalendar()
                      }
                      onOpenCalendar={onNavigateToCalendar}
                    />
                  </React.Suspense>

                  {/* Collapsible Season Overview Shelf */}
                  <section
                    data-testid="home_season_overview_card"
                    aria-labelledby="home-season-overview-heading"
                    className="rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] overflow-hidden"
                  >
                    <div className="px-3.5 sm:px-5 py-2.5 sm:py-3.5 flex flex-wrap items-center justify-between gap-2 sm:gap-2.5 bg-[var(--kulv-surface,#FFFDF8)]">
                      <div className="min-w-0">
                        <h3
                          id="home-season-overview-heading"
                          className="font-serif-display text-base font-bold text-[var(--kulv-text,#2A2E24)] m-0"
                        >
                          {isEn ? 'Season Overview' : 'Hooaja ülevaade'}
                        </h3>
                        <p className="text-xs text-[var(--kulv-text-muted,#5F675A)] m-0 mt-0.5 font-mono tabular-nums">
                          {isEn
                            ? `${seedReadiness.toBuyCropCount} seeds to buy · ~${careScheduleSummary.totalLitersNeeded} L watering`
                            : `${formatEtCount(seedReadiness.toBuyCropCount, 'sort osta', 'sorti osta')} · ~${careScheduleSummary.totalLitersNeeded} L kastmist`}
                        </p>
                      </div>
                      <button
                        type="button"
                        data-testid="home_season_overview_toggle"
                        aria-expanded={isSeasonOverviewOpen}
                        aria-controls="home-season-overview-body"
                        onClick={handleToggleSeasonOverview}
                        className="min-h-[44px] px-3 py-1.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                      >
                        <span>
                          {isSeasonOverviewOpen
                            ? isEn
                              ? 'Collapse'
                              : 'Peida'
                            : isEn
                              ? 'Show overview'
                              : 'Näita ülevaadet'}
                        </span>
                        {isSeasonOverviewOpen ? (
                          <ChevronUp size={15} aria-hidden="true" />
                        ) : (
                          <ChevronDown size={15} aria-hidden="true" />
                        )}
                      </button>
                    </div>

                    {isSeasonOverviewOpen && (
                      <div
                        id="home-season-overview-body"
                        className="divide-y divide-[var(--kulv-border,#C9BFA9)]/70 border-t border-[var(--kulv-border,#C9BFA9)]/70"
                      >
                        {/* Row 1: Seed Readiness Summary */}
                        <aside
                          role="note"
                          data-testid="home_seed_readiness_banner"
                          aria-label={isEn ? 'Seed readiness summary' : 'Seemnevaru ja ostuvalmiduse kokkuvõte'}
                          className="p-3.5 sm:p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 text-xs"
                        >
                          <div className="flex items-start sm:items-center gap-3 min-w-0">
                            <Package
                              size={17}
                              className="text-[var(--kulv-primary,#4F6B45)] shrink-0 mt-0.5 sm:mt-0"
                              aria-hidden="true"
                            />
                            <div className="min-w-0">
                              <div className="font-bold text-[var(--kulv-text,#2A2E24)]">
                                {isEn ? 'Seed Readiness' : 'Seemnevaru ja ostud'}
                              </div>
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5 text-[var(--kulv-text-muted,#5F675A)]">
                                <span className="font-mono tabular-nums font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                                  {isEn
                                    ? formatCount(
                                        seedReadiness.toBuyCropCount,
                                        { one: '{count} crop to buy', other: '{count} crops to buy' },
                                        'en'
                                      )
                                    : formatEtCount(seedReadiness.toBuyCropCount, 'sort osta', 'sorti osta')}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">
                                  {isEn
                                    ? `${seedReadiness.vaultUsablePackets} packets in vault`
                                    : formatEtCount(seedReadiness.vaultUsablePackets, 'pakk varus', 'pakki varus')}
                                </span>
                                {(seedReadiness.vaultExpiringSoonCount > 0 ||
                                  seedReadiness.vaultExpiredCount > 0) && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-mono tabular-nums font-semibold text-[var(--kulv-accent-strong,#8F3E14)]">
                                      {seedReadiness.vaultExpiringSoonCount > 0 && (
                                        <>
                                          {seedReadiness.vaultExpiringSoonCount}{' '}
                                          {isEn ? 'expiring soon' : 'aegub peagi'}
                                        </>
                                      )}
                                      {seedReadiness.vaultExpiringSoonCount > 0 &&
                                        seedReadiness.vaultExpiredCount > 0 &&
                                        ' / '}
                                      {seedReadiness.vaultExpiredCount > 0 && (
                                        <>
                                          {seedReadiness.vaultExpiredCount} {isEn ? 'expired' : 'aegunud'}
                                        </>
                                      )}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 flex-wrap">
                            <button
                              type="button"
                              data-testid="home_open_seed_shopping_btn"
                              onClick={() =>
                                onOpenSeedPlanner ? onOpenSeedPlanner('ledger') : onNavigateToCalendar()
                              }
                              className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] font-semibold hover:bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                            >
                              <ShoppingCart size={13} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                              <span>{isEn ? 'Shopping List' : 'Ostunimekiri'}</span>
                            </button>
                            <button
                              type="button"
                              data-testid="home_open_seed_vault_btn"
                              onClick={() =>
                                onOpenSeedPlanner ? onOpenSeedPlanner('vault') : onNavigateToCalendar()
                              }
                              className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] font-semibold hover:border-[var(--kulv-primary,#4F6B45)] inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                            >
                              <Package size={13} className="text-[var(--kulv-text-muted,#5F675A)]" aria-hidden="true" />
                              <span>{isEn ? 'Seed Vault' : 'Seemnevaru'}</span>
                            </button>
                          </div>
                        </aside>

                        {/* Row 2: Weekly Planting Schedule Summary */}
                        {weeklyStripModel.currentBucket && (
                          <aside
                            role="note"
                            data-testid="home_weekly_schedule_card"
                            aria-label={
                              isEn
                                ? 'This week planting schedule summary'
                                : 'Selle nädala külvi- ja töökava kokkuvõte'
                            }
                            className="p-3.5 sm:p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 text-xs"
                          >
                            <div className="flex items-start sm:items-center gap-3 min-w-0">
                              <ListChecks
                                size={17}
                                className="text-[var(--kulv-primary,#4F6B45)] shrink-0 mt-0.5 sm:mt-0"
                                aria-hidden="true"
                              />
                              <div className="min-w-0">
                                <div className="font-bold text-[var(--kulv-text,#2A2E24)]">
                                  {isEn ? 'Weekly Schedule' : 'Nädalakava'}{' '}
                                  <span className="font-mono tabular-nums font-normal text-[var(--kulv-text-muted,#5F675A)]">
                                    · {isEn ? 'W' : 'N'}
                                    {weeklyStripModel.currentBucket.weekNumber} (
                                    {formatShortWeekRange(
                                      weeklyStripModel.currentBucket.startDate,
                                      weeklyStripModel.currentBucket.endDate,
                                      langCode
                                    )}
                                    )
                                  </span>
                                </div>
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5 text-[var(--kulv-text-muted,#5F675A)]">
                                  <span className="font-mono tabular-nums">
                                    {isEn
                                      ? `${weeklyStripModel.currentBucket.pendingTaskCount} open tasks`
                                      : formatEtCount(weeklyStripModel.currentBucket.pendingTaskCount, 'avatud töö', 'avatud tööd')}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono tabular-nums">
                                    {isEn
                                      ? `${weeklyStripModel.currentBucket.unsyncedCount} planting steps ready`
                                      : formatEtCount(weeklyStripModel.currentBucket.unsyncedCount, 'külvisamm ootel', 'külvisammu ootel')}
                                  </span>
                                  {weeklyStripModel.currentBucket.frostAlertCount > 0 && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="font-mono tabular-nums font-semibold text-[var(--kulv-accent-strong,#8F3E14)]">
                                        {isEn
                                          ? `${weeklyStripModel.currentBucket.frostAlertCount} frost caution`
                                          : formatEtCount(weeklyStripModel.currentBucket.frostAlertCount, 'öökülma hoiatus', 'öökülma hoiatust')}
                                      </span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>

                            <button
                              type="button"
                              data-testid="home_open_weekly_scheduler_btn"
                              onClick={() =>
                                onOpenWeeklyScheduler ? onOpenWeeklyScheduler() : onNavigateToCalendar()
                              }
                              className="min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] font-semibold hover:bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] shrink-0 inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                            >
                              <span>{isEn ? 'Weekly Planner' : 'Ava nädalakava'}</span>
                              <ArrowRight size={13} aria-hidden="true" />
                            </button>
                          </aside>
                        )}

                        {/* Row 3: Rainfall Watering & Seasonal Health Report Summary */}
                        <aside
                          role="note"
                          data-testid="home_care_health_card"
                          aria-label={
                            isEn ? 'Watering balance and seasonal health report' : 'Kastmisplaan ja hooaja terviseraport'
                          }
                          className="p-3.5 sm:p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 text-xs"
                        >
                          <div className="flex items-start sm:items-center gap-3 min-w-0">
                            <Droplets
                              size={17}
                              className="text-[var(--kulv-primary,#4F6B45)] shrink-0 mt-0.5 sm:mt-0"
                              aria-hidden="true"
                            />
                            <div className="min-w-0">
                              <div className="font-bold text-[var(--kulv-text,#2A2E24)]">
                                {isEn ? 'Watering & Garden Health' : 'Kastmine ja aia tervis'}
                              </div>
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5 text-[var(--kulv-text-muted,#5F675A)]">
                                <span className="font-mono tabular-nums">
                                  {isEn
                                    ? `${careScheduleSummary.advice.totalRain7Days.toFixed(1)} mm rain (7d)`
                                    : `${formatEtDecimal(careScheduleSummary.advice.totalRain7Days, 1)} mm vihma (7 päeva)`}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">
                                  ~{careScheduleSummary.totalLitersNeeded} L (
                                  {isEn
                                    ? `${careScheduleSummary.bedsNeedingWaterCount} beds due`
                                    : formatEtBedsNeedWater(careScheduleSummary.bedsNeedingWaterCount)}
                                  )
                                </span>
                                {conflictBeds.length > 0 && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-mono tabular-nums font-semibold text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5]">
                                      {isEn
                                        ? `${conflictBeds.length} rotation alerts`
                                        : formatEtCount(conflictBeds.length, 'külvikorra konflikt', 'külvikorra konflikti')}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 flex-wrap">
                            <button
                              type="button"
                              data-testid="home_open_watering_planner_btn"
                              onClick={() =>
                                onOpenWateringPlanner ? onOpenWateringPlanner() : onNavigateToCalendar()
                              }
                              className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] font-semibold hover:bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                            >
                              <Droplets size={13} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                              <span>{isEn ? 'Water & Feed' : 'Kastmine ja väetamine'}</span>
                            </button>
                            <button
                              type="button"
                              data-testid="home_open_plant_clinic_btn"
                              onClick={() => (onOpenPlantClinic ? onOpenPlantClinic() : onNavigateToJournal())}
                              className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] font-semibold hover:border-[var(--kulv-primary,#4F6B45)] inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                            >
                              <Stethoscope size={13} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                              <span>{isEn ? 'Plant Clinic' : 'Taimekliinik'}</span>
                            </button>
                            <button
                              type="button"
                              data-testid="home_open_health_report_btn"
                              onClick={() => {
                                if (onOpenHealthReport) {
                                  onOpenHealthReport();
                                } else {
                                  setBinderInitialMode('health');
                                  setShowBinderDialog(true);
                                }
                              }}
                              className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] font-semibold hover:border-[var(--kulv-primary,#4F6B45)] inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                            >
                              <ClipboardCheck size={13} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                              <span>{isEn ? 'Health Report (PDF)' : 'Terviseraport (PDF)'}</span>
                            </button>
                          </div>
                        </aside>
                      </div>
                    )}
                  </section>
                </div>
              )}

              {/* TAB 3: Climate, Field Notes & Deep-Dive Tools */}
              {activeMoreTab === 'tools' && (
                <div role="tabpanel" className="kulv-organic-enter">
                  <HomeDeepDiveWorkbench
                    isExpanded={isDeepDiveExpanded}
                    activeTab={activeDeepDiveTab}
                    onToggleExpanded={() => setIsDeepDiveExpanded((prev) => !prev)}
                    onSelectTab={handleSelectDeepDiveTab}
                    language={langCode}
                    regionId={activeEstonianRegion}
                    onChangeRegion={handleChangeEstonianRegion}
                    weather={weather}
                    isWeatherLoading={isWeatherLoading}
                    onRefreshWeather={refreshWeather}
                    beds={beds}
                    plants={plants}
                    tasks={tasks}
                    settings={settings}
                    microclimateProfile={microclimateProfile}
                    onAddMicroclimateSample={handleAddMicroclimateSampleSafe}
                    onRemoveMicroclimateSample={handleRemoveMicroclimateSampleSafe}
                    onCreateFrostTask={handleCreateFrostTask}
                    onUndoFrostTask={handleUndoFrostTask}
                    recentNotes={recentNotes}
                    onNavigateToJournal={onNavigateToJournal}
                    onOpenAddJournal={onOpenAddJournal}
                    onOpenBinderDialog={() => {
                      setBinderInitialMode('binder');
                      setShowBinderDialog(true);
                    }}
                    onOpenPrintDialog={() => setShowPrintDialog(true)}
                    onOpenSoilRecipes={onOpenSoilRecipes}
                    onNavigateToGarden={onNavigateToGarden}
                    onAskAdvisor={onAskAdvisor}
                  />
                </div>
              )}

              {/* TAB 4: Shared Automation Activity Log ("Miks see tekkis?") */}
              {activeMoreTab === 'automation' && (
                <div role="tabpanel" className="kulv-organic-enter">
                  <AutomationActivityLogPanel
                    entries={automationLog || []}
                    language={langCode}
                    startupReconciliation={startupReconciliation}
                    onClearLog={clearAutomationLog}
                  />
                </div>
              )}
            </div>
          )}
        </section>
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
