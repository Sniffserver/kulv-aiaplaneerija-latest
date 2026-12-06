import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { useGarden } from '../context/GardenContext';
import { WeatherWidget } from '../components/WeatherWidget';
import { TaskCard } from '../components/TaskCard';
import { TaskBulkActionBar } from '../components/tasks/TaskBulkActionBar';
import { HomeOverview } from '../components/home/HomeOverview';
import { NordicClimatePanel } from '../components/home/NordicClimatePanel';
import { HomeOnboardingChecklist } from '../components/onboarding/HomeOnboardingChecklist';
import { BotanicalImage } from '../components/common/BotanicalImage';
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
import {
  AlertTriangle,
  Sprout,
  BookOpen,
  Calendar as CalendarIcon,
  Droplets,
  Plus,
  FlaskConical,
  Check,
  CheckCircle2,
  CheckSquare,
  Printer,
  FileText,
  ArrowRight,
  RotateCcw,
  ShieldAlert,
  CalendarClock,
  Scale,
  Package,
  ShoppingCart,
  ListChecks
} from 'lucide-react';

const WeatherChart = React.lazy(() =>
  import('../components/WeatherChart').then((m) => ({ default: m.WeatherChart }))
);
const SeasonalSowingPrintDialog = React.lazy(() =>
  import('../components/dialogs/SeasonalSowingPrintDialog').then((m) => ({ default: m.SeasonalSowingPrintDialog }))
);
const GardenBinderPrintDialog = React.lazy(() =>
  import('../components/dialogs/GardenBinderPrintDialog').then((m) => ({ default: m.GardenBinderPrintDialog }))
);

interface HomeScreenProps {
  onNavigateToGarden: () => void;
  onNavigateToPlants: () => void;
  onNavigateToJournal: () => void;
  onNavigateToCalendar: () => void;
  onOpenAddTask: () => void;
  onOpenAddJournal: () => void;
  onOpenQuickHarvest?: (bedId?: string) => void;
  onOpenRotation?: (bedId?: string) => void;
  onOpenSeedPlanner?: (tab?: 'ledger' | 'vault' | 'schedule') => void;
  onOpenWeeklyScheduler?: () => void;
  onOpenSoilRecipes: () => void;
  onOpenGrowTent: () => void;
  onOpenSettings?: () => void;
  onStartTour?: () => void;
  onboardingDismissed?: boolean;
  tourCompleted?: boolean;
  onDismissOnboarding?: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  onNavigateToGarden,
  onNavigateToPlants,
  onNavigateToJournal,
  onNavigateToCalendar,
  onOpenAddTask,
  onOpenAddJournal,
  onOpenQuickHarvest,
  onOpenRotation,
  onOpenSeedPlanner,
  onOpenWeeklyScheduler,
  onOpenSoilRecipes,
  onOpenGrowTent,
  onOpenSettings,
  onStartTour,
  onboardingDismissed,
  tourCompleted = false,
  onDismissOnboarding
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
    toggleTask,
    deleteTask,
    completeTasksBatch,
    deferTasksBatch,
    restoreTasksSnapshot,
    isWeatherLoading,
    refreshWeather,
    quickWaterAllPlants
  } = useGarden();

  const [feedbackToast, setFeedbackToast] = useState<{ title: string; subtitle: string } | null>(null);
  const [showPrintDialog, setShowPrintDialog] = useState<boolean>(false);
  const [showBinderDialog, setShowBinderDialog] = useState<boolean>(false);
  const [isBulkMode, setIsBulkMode] = useState<boolean>(false);
  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(() => new Set());
  const [bulkUndoState, setBulkUndoState] = useState<{
    snapshots: TaskBatchSnapshot[];
    message: string;
  } | null>(null);
  const [localOnboardingDismissed, setLocalOnboardingDismissed] = useState<boolean>(
    () => loadOnboardingPrefs().checklistDismissed
  );

  const isChecklistDismissed =
    typeof onboardingDismissed === 'boolean' ? onboardingDismissed : localOnboardingDismissed;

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
    const today = getTodayPartsInTimeZone(resolveGardenTimeZone(weather?.timezone || DEFAULT_GARDEN_TIMEZONE));
    const hasBedsPlanted = safeBeds.some((b) => Array.isArray(b.plantings) && b.plantings.length > 0);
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
    const nextBusyBucket =
      model.weeks.find((w) => w.weekKey === model.nextBusyWeekKey) || currentBucket;
    return { model, currentBucket, nextBusyBucket };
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
  const totalPlantings = beds.reduce((sum, b) => sum + b.plantings.length, 0);
  const activeTasks = useMemo(() => tasks.filter((t) => !t.completed), [tasks]);
  const completedTasks = useMemo(() => tasks.filter((t) => t.completed), [tasks]);

  useEffect(() => {
    setSelectedTaskIds((prev) => pruneSelectedTaskIds(prev, activeTasks.map((t) => t.id)));
    if (activeTasks.length === 0) {
      setIsBulkMode(false);
    }
  }, [activeTasks]);

  const handleToggleBulkMode = useCallback(() => {
    setIsBulkMode((prev) => {
      if (prev) {
        setSelectedTaskIds(new Set());
      }
      return !prev;
    });
  }, []);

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
          ? `Marked ${snapshots.length} task${snapshots.length === 1 ? '' : 's'} complete.`
          : `Märgiti ${snapshots.length} ülesanne${snapshots.length === 1 ? '' : 't'} tehtuks.`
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
            ? `Deferred ${snapshots.length} task${snapshots.length === 1 ? '' : 's'} by +${days}d.`
            : `Lükati ${snapshots.length} ülesanne${snapshots.length === 1 ? '' : 't'} edasi +${days}p.`
        });
      }
      setSelectedTaskIds(new Set());
      setIsBulkMode(false);
    },
    [selectedTaskIds, deferTasksBatch, isEn]
  );

  const handleBulkUndo = useCallback(() => {
    if (!bulkUndoState) return;
    if (restoreTasksSnapshot) {
      restoreTasksSnapshot(bulkUndoState.snapshots);
    }
    setBulkUndoState(null);
  }, [bulkUndoState, restoreTasksSnapshot]);

  const gardenTimeZone = resolveGardenTimeZone(weather.timezone || DEFAULT_GARDEN_TIMEZONE);

  // Formatted current date in garden timezone (Europe/Tallinn by default)
  const formattedDate = useMemo(() => {
    const now = new Date();
    if (isEn) {
      return now.toLocaleDateString('en-US', {
        timeZone: gardenTimeZone,
        weekday: 'long',
        month: 'long',
        day: 'numeric',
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

  // Climatological autumn frost countdown in garden timezone (not browser-local)
  const frostDays = useMemo(() => {
    if (!settings?.autumnFrostDate) return null;
    const diff = daysUntilCalendarMMDD(settings.autumnFrostDate, gardenTimeZone);
    return diff >= 0 ? diff : diff + 365;
  }, [settings?.autumnFrostDate, gardenTimeZone]);

  const selectedRegion = useCropRotationStore((s) => s.selectedRegion);
  const selectedYear = useCropRotationStore((s) => s.selectedYear);
  const successionSlots = useCropRotationStore((s) => s.successionSlots);
  const historyRecords = useCropRotationStore((s) => s.historyRecords);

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

  // Shared yard-wide seed demand report (used by both Seed Readiness Strip & Upcoming Sowing Windows)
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

  // Live frost-adjusted sowing schedule preview derived from planted beds (graceful fallback when empty)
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
      const futureItems = yardSeedReport.schedule.filter((item) => item.actionDate.doy >= todayDoy - 7);
      const chosen = (futureItems.length >= 3 ? futureItems : yardSeedReport.schedule).slice(0, 3);

      return {
        hasLiveSchedule: true,
        upcomingSowings: chosen.map((item) => ({
          id: item.id,
          name: isEn ? item.plantNameEn : item.plantName,
          icon: item.plantIcon || '🌱',
          date: isEn ? item.actionDate.labelEn : item.actionDate.labelEt,
          detail: `${formatActionLabel(item.actionType)} · ${item.bedName}`
        }))
      };
    }

    return {
      hasLiveSchedule: false,
      upcomingSowings: plants.slice(0, 3).map((p) => ({
        id: p.id,
        name: isEn && p.nameEn ? p.nameEn : p.name,
        icon: p.icon || '🌱',
        date: p.optimalSowDateStart || '04-15',
        detail: p.family
      }))
    };
  }, [yardSeedReport, plants, isEn]);

  const handleQuickWater = () => {
    const res = quickWaterAllPlants();
    setFeedbackToast({
      title: isEn ? 'Plants marked as watered' : 'Taimed märgitud kastetuks',
      subtitle: res.message
    });
    setTimeout(() => {
      setFeedbackToast(null);
    }, 4000);
  };

  return (
    <div className="flex flex-col gap-6 p-4 sm:p-6 max-w-7xl mx-auto">
      {/* Toast Notification for Quick Actions */}
      {feedbackToast && (
        <div
          role="status"
          aria-live="polite"
          className="p-3.5 px-4 rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-surface,#FFFDF8)] shadow-md flex items-center gap-3 animate-in fade-in duration-200"
        >
          <div className="w-8 h-8 rounded-full bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] flex items-center justify-center shrink-0">
            <Check size={18} />
          </div>
          <div className="flex-1">
            <div className="text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
              {feedbackToast.title}
            </div>
            <div className="text-xs text-[var(--kulv-text-muted,#5F675A)] mt-0.5">
              {feedbackToast.subtitle}
            </div>
          </div>
        </div>
      )}

      {/* Illustrated Welcome Hero Banner */}
      <header className="p-5 sm:p-7 rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-6 overflow-hidden">
        <div className="flex-1">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--kulv-primary,#4F6B45)] mb-2">
            <CalendarIcon size={14} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" />
            <span>{formattedDate}</span>
            <span aria-hidden="true" className="text-[var(--kulv-border,#C9BFA9)]">·</span>
            <span className="text-[var(--kulv-text-muted,#5F675A)] font-normal normal-case">{weather.locationName}</span>
          </div>

          <h1 className="font-serif-display text-2xl sm:text-3xl lg:text-4xl font-bold text-[var(--kulv-text,#2A2E24)] m-0 tracking-tight text-balance">
            {isEn ? 'Welcome to the Garden' : 'Tere tulemast aeda!'}
          </h1>
          <p className="text-sm text-[var(--kulv-text-muted,#5F675A)] mt-2 mb-5 max-w-xl leading-relaxed">
            {isEn
              ? 'Nordic botanical field notebook · Local-first cockpit for raised beds, microclimate tracking, and crop succession.'
              : 'Põhjamaine aiaplaneerija ja märkmik · Kohalik abiline peenarde, mikrokliima ja külvikorra planeerimisel.'}
          </p>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenAddTask}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-sm font-semibold flex items-center gap-2 hover:bg-[var(--kulv-primary-hover,#3D5636)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] transition-colors cursor-pointer shadow-xs whitespace-nowrap"
            >
              <Plus size={16} aria-hidden="true" />
              <span>{isEn ? 'Add Task' : 'Lisa ülesanne'}</span>
            </button>

            {onOpenQuickHarvest && (
              <button
                type="button"
                data-testid="home_quick_harvest_btn"
                onClick={() => onOpenQuickHarvest()}
                className="min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-xs sm:text-sm font-semibold text-[var(--kulv-primary-strong,#243D2B)] hover:bg-[var(--kulv-surface,#FFFDF8)] flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Scale size={16} aria-hidden="true" />
                <span>{isEn ? 'Log Harvest' : 'Lisa saak'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowBinderDialog(true)}
              className="min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-xs sm:text-sm font-semibold text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer size={16} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
              <span>{isEn ? 'Garden Binder Sheet' : 'Prindi aiavihik'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowPrintDialog(true)}
              className="min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-xs sm:text-sm font-semibold text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileText size={16} className="text-[var(--kulv-accent-strong,#8F3E14)]" aria-hidden="true" />
              <span>{isEn ? 'Sowing Sheet' : 'Külvileht'}</span>
            </button>
          </div>
        </div>

        {/* Airy Transparent Botanical Artwork */}
        <div className="flex items-center justify-center shrink-0">
          <div className="relative w-20 h-20 sm:w-28 sm:h-28 lg:w-32 lg:h-32 flex items-center justify-center">
            <BotanicalImage
              src="/assets/aistudio/lisa-p_evik-kanne-m_rkmik-notebook-garden-aiaplaneerija_9c90ce5a.webp"
              alt={isEn ? 'Botanical field notebook' : 'Aiaplaneerija ja märkmik'}
              aspectRatio="1/1"
              width={512}
              height={512}
              objectFit="contain"
              loading="lazy"
              decoding="async"
              className="w-full h-full aspect-square"
              imageClassName="object-contain aspect-square"
            />
          </div>
        </div>
      </header>

      {/* Operational Cockpit Alerts: Frost Warning & Weather Alert Strip */}
      {frostDays !== null && frostDays <= 30 && (
        <aside
          role="note"
          aria-label={isEn ? "Nordic frost warning" : "Põhjamaine öökülma teade"}
          className="p-3.5 px-4 rounded-xl border border-[var(--kulv-accent,#E08A3C)]/40 bg-[var(--kulv-surface-muted,#EFE6D4)] flex items-center justify-between gap-3 text-xs"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <ShieldAlert size={18} className="text-[var(--kulv-accent-strong,#9E4C1F)] shrink-0" />
            <span className="font-semibold text-[var(--kulv-text,#2A2E24)]">
              {isEn
                ? `Nordic frost window alert: First expected frost in ~${frostDays} days.`
                : `Põhjamaine öökülmaoht: Esimene oodatav öökülm umbes ${frostDays} päeva pärast.`}
            </span>
          </div>
          <button
            type="button"
            onClick={onNavigateToCalendar}
            className="text-[var(--kulv-primary,#4F6B45)] font-semibold hover:underline shrink-0 flex items-center gap-1 cursor-pointer"
          >
            <span>{isEn ? 'Review schedule' : 'Vaata graafikut'}</span>
            <ArrowRight size={13} />
          </button>
        </aside>
      )}

      {/* Automatic Crop Rotation Conflict Advisory (rendered only when active conflicts exist) */}
      {conflictBeds.length > 0 && (
        <aside
          role="note"
          data-testid="home_rotation_conflict_banner"
          aria-label={isEn ? 'Crop rotation conflict alert' : 'Viljavahelduse konflikti hoiatus'}
          className="p-3.5 px-4 rounded-xl border border-[var(--kulv-danger,#B85C33)]/45 bg-[var(--kulv-surface,#FFFDF8)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
        >
          <div className="flex items-start sm:items-center gap-2.5 min-w-0">
            <AlertTriangle
              size={17}
              className="text-[var(--kulv-danger-text,#8C1D18)] shrink-0 mt-0.5 sm:mt-0"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <span className="font-bold text-[var(--kulv-danger-text,#8C1D18)]">
                {isEn
                  ? `${conflictBeds.length} bed${conflictBeds.length === 1 ? '' : 's'} with crop rotation conflict`
                  : `${conflictBeds.length} peenral viljavahelduse konflikt`}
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
            onClick={() => (onOpenRotation ? onOpenRotation(conflictBeds[0]?.bedId) : onNavigateToGarden())}
            className="min-h-[38px] px-3 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] font-semibold hover:border-[var(--kulv-primary,#4F6B45)] shrink-0 inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <span>{isEn ? 'Review rotation' : 'Ava viljavaheldus'}</span>
            <ArrowRight size={13} aria-hidden="true" />
          </button>
        </aside>
      )}

      {/* Operational Cockpit Strip Grid: Seed Readiness & Weekly Schedule */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
        {/* Seed Readiness Strip: Live Vault Stock & Shopping Gap Summary */}
        <aside
          role="note"
          data-testid="home_seed_readiness_banner"
          aria-label={isEn ? 'Seed readiness summary' : 'Seemnevaru ja ostuvalmiduse kokkuvõte'}
          className="p-3.5 px-4 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex flex-col sm:flex-row xl:flex-col 2xl:flex-row sm:items-center xl:items-stretch 2xl:items-center justify-between gap-3 text-xs"
        >
          <div className="flex items-start sm:items-center gap-2.5 min-w-0">
            <Package
              size={17}
              className="text-[var(--kulv-primary,#4F6B45)] shrink-0 mt-0.5 sm:mt-0"
              aria-hidden="true"
            />
            <div className="min-w-0 flex flex-wrap items-center gap-x-2 gap-y-0.5 leading-snug">
              <span className="font-bold text-[var(--kulv-text,#2A2E24)]">
                {isEn ? 'Seed Readiness' : 'Seemnevalmidus'}
              </span>
              <span aria-hidden="true" className="text-[var(--kulv-border,#C9BFA9)]">·</span>
              <span className="font-mono tabular-nums font-semibold text-[var(--kulv-primary,#4F6B45)]">
                {seedReadiness.toBuyCropCount}{' '}
                {isEn
                  ? seedReadiness.toBuyCropCount === 1
                    ? 'crop to buy'
                    : 'crops to buy'
                  : 'sorti osta'}
              </span>
              <span aria-hidden="true" className="text-[var(--kulv-border,#C9BFA9)]">·</span>
              <span className="font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                {seedReadiness.vaultUsablePackets}{' '}
                {isEn ? 'packets in vault' : 'pakki varus'}
              </span>
              {(seedReadiness.vaultExpiringSoonCount > 0 || seedReadiness.vaultExpiredCount > 0) && (
                <>
                  <span aria-hidden="true" className="text-[var(--kulv-border,#C9BFA9)]">·</span>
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
                        {seedReadiness.vaultExpiredCount}{' '}
                        {isEn ? 'expired' : 'aegunud'}
                      </>
                    )}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              data-testid="home_open_seed_shopping_btn"
              onClick={() => (onOpenSeedPlanner ? onOpenSeedPlanner('ledger') : onNavigateToCalendar())}
              className="min-h-[44px] px-3 rounded-lg border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] font-semibold hover:bg-[var(--kulv-primary-hover,#3D5636)] inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              <ShoppingCart size={13} aria-hidden="true" />
              <span>{isEn ? 'Shopping List' : 'Ostunimekiri'}</span>
            </button>
            <button
              type="button"
              data-testid="home_open_seed_vault_btn"
              onClick={() => (onOpenSeedPlanner ? onOpenSeedPlanner('vault') : onNavigateToCalendar())}
              className="min-h-[44px] px-3 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] font-semibold hover:border-[var(--kulv-primary,#4F6B45)] inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              <Package size={13} aria-hidden="true" />
              <span>{isEn ? 'Seed Vault' : 'Seemnevaru'}</span>
            </button>
          </div>
        </aside>

        {/* Weekly Planting Schedule Strip */}
        {weeklyStripModel.currentBucket && (
          <aside
            role="note"
            data-testid="home_weekly_schedule_card"
            aria-label={isEn ? 'This week planting schedule summary' : 'Selle nädala külvi- ja töökava kokkuvõte'}
            className="p-3.5 px-4 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex flex-col sm:flex-row xl:flex-col 2xl:flex-row sm:items-center xl:items-stretch 2xl:items-center justify-between gap-3 text-xs"
          >
            <div className="flex items-start sm:items-center gap-2.5 min-w-0">
              <ListChecks
                size={17}
                className="text-[var(--kulv-primary,#4F6B45)] shrink-0 mt-0.5 sm:mt-0"
                aria-hidden="true"
              />
              <div className="min-w-0 flex flex-wrap items-center gap-x-2 gap-y-0.5 leading-snug">
                <span className="font-bold text-[var(--kulv-text,#2A2E24)]">
                  {isEn ? 'Weekly Schedule' : 'Nädala töökava'}
                </span>
                <span aria-hidden="true" className="text-[var(--kulv-border,#C9BFA9)]">·</span>
                <span className="font-mono tabular-nums font-semibold text-[var(--kulv-primary,#4F6B45)]">
                  {isEn ? 'W' : 'N'}
                  {weeklyStripModel.currentBucket.weekNumber} (
                  {formatShortWeekRange(
                    weeklyStripModel.currentBucket.startDate,
                    weeklyStripModel.currentBucket.endDate,
                    isEn ? 'en' : 'et'
                  )}
                  )
                </span>
                <span aria-hidden="true" className="text-[var(--kulv-border,#C9BFA9)]">·</span>
                <span className="font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                  {weeklyStripModel.currentBucket.pendingTaskCount}{' '}
                  {isEn ? 'open tasks' : 'avatud tööd'}
                </span>
                <span aria-hidden="true" className="text-[var(--kulv-border,#C9BFA9)]">·</span>
                <span className="font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                  {weeklyStripModel.currentBucket.unsyncedCount}{' '}
                  {isEn ? 'crop milestones ready' : 'verstaposti ootel'}
                </span>
                {weeklyStripModel.currentBucket.frostAlertCount > 0 && (
                  <>
                    <span aria-hidden="true" className="text-[var(--kulv-border,#C9BFA9)]">·</span>
                    <span className="font-mono tabular-nums font-semibold text-[var(--kulv-accent-strong,#8F3E14)]">
                      {weeklyStripModel.currentBucket.frostAlertCount}{' '}
                      {isEn ? 'frost caution' : 'öökülma hoiatus'}
                    </span>
                  </>
                )}
              </div>
            </div>

            <button
              type="button"
              data-testid="home_open_weekly_scheduler_btn"
              onClick={() => (onOpenWeeklyScheduler ? onOpenWeeklyScheduler() : onNavigateToCalendar())}
              className="min-h-[44px] px-3.5 rounded-lg border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] font-semibold hover:bg-[var(--kulv-primary-hover,#3D5636)] shrink-0 inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              <span>{isEn ? 'Open Weekly Scheduler' : 'Ava nädala planeerija'}</span>
              <ArrowRight size={13} aria-hidden="true" />
            </button>
          </aside>
        )}
      </div>

      {/* Dismissible Getting Started Checklist */}
      {!isChecklistDismissed && (
        <HomeOnboardingChecklist
          progress={onboardingProgress}
          language={isEn ? 'en' : 'et'}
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
        />
      )}

      {/* Hero Visual Anchor: HomeOverview (3 Editorial Cards with Artwork Headers) */}
      <HomeOverview
        bedCount={beds.length}
        plantCount={totalPlantings}
        taskCount={activeTasks.length}
        beds={beds}
        temperature={weather.temperature}
        weatherSummary={weather.weatherDescription}
        rainRiskPct={weather.precipitation > 0 ? 60 : 15}
        frostRiskDays={frostDays}
        onOpenGarden={onNavigateToGarden}
        onOpenTasks={() => {
          const el = document.getElementById('today-tasks-section');
          if (el) {
            el.scrollIntoView({ behavior: 'smooth' });
          } else {
            onOpenAddTask();
          }
        }}
        onOpenForecast={() => {
          const el = document.getElementById('nordic-climate-section');
          if (el) {
            el.scrollIntoView({ behavior: 'smooth' });
          } else {
            onNavigateToCalendar();
          }
        }}
        language={language}
      />

      {/* Nordic Climate, Solar, Frost, GDD, Greenhouse & Microclimate Calibration Cockpit */}
      <div id="nordic-climate-section">
        <NordicClimatePanel
          settings={settings}
          weather={weather}
          microclimateProfile={microclimateProfile}
          onAddMicroclimateSample={addMicroclimateSample}
          onRemoveMicroclimateSample={removeMicroclimateSample}
          language={language === 'en' ? 'en' : 'et'}
        />
      </div>

      {/* High-Productivity Quick Actions Toolstrip */}
      <section
        className="p-4 sm:p-5 rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] shadow-sm"
        aria-labelledby="quick-actions-title"
      >
        <div className="flex items-center justify-between mb-3">
          <h2
            id="quick-actions-title"
            className="text-base font-bold text-[var(--kulv-text,#2A2E24)] m-0 font-serif-display"
          >
            {isEn ? 'Quick Actions' : 'Kiirtegevused'}
          </h2>
          <span className="text-xs text-[var(--kulv-text-muted,#5F675A)]">
            {isEn ? 'Care & field workflows' : 'Hooldus & planeerimine'}
          </span>
        </div>

        <div data-testid="quick_actions_section" className="kulv-toolstrip grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
          <button
            type="button"
            onClick={handleQuickWater}
            data-testid="quick_action_water_plants"
            aria-label={isEn ? 'Water plants' : 'Kasta taimi'}
            className="kulv-toolstrip__button min-h-[44px] flex items-center justify-center gap-2 p-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] transition-colors cursor-pointer"
          >
            <Droplets size={16} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
            <span>{isEn ? 'Water Plants' : 'Kasta taimi'}</span>
          </button>

          <button
            type="button"
            onClick={onNavigateToCalendar}
            data-testid="quick_action_check_calendar"
            aria-label={isEn ? 'View sowing calendar' : 'Vaata külvikalendrit'}
            className="kulv-toolstrip__button min-h-[44px] flex items-center justify-center gap-2 p-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] transition-colors cursor-pointer"
          >
            <CalendarIcon size={16} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
            <span>{isEn ? 'Sowing Calendar' : 'Külvikalender'}</span>
          </button>

          <button
            type="button"
            onClick={onNavigateToGarden}
            data-testid="quick_action_crop_rotation"
            aria-label={isEn ? 'Crop rotation timeline' : 'Külvikorra ajajoon'}
            className="kulv-toolstrip__button min-h-[44px] flex items-center justify-center gap-2 p-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] transition-colors cursor-pointer"
          >
            <Sprout size={16} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
            <span>{isEn ? 'Crop Rotation' : 'Külvikord'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenSoilRecipes}
            data-testid="quick_action_soil_recipes"
            aria-label={isEn ? 'Soil recipes and brews' : 'Mullaretseptid ja leotised'}
            className="kulv-toolstrip__button min-h-[44px] flex items-center justify-center gap-2 p-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] transition-colors cursor-pointer"
          >
            <FlaskConical size={16} className="text-[var(--kulv-accent-strong,#8F3E14)]" aria-hidden="true" />
            <span>{isEn ? 'Soil Recipes' : 'Mullaretseptid'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenAddTask}
            data-testid="quick_action_add_task"
            aria-label={isEn ? 'Add garden task' : 'Lisa aiatöö'}
            className="kulv-toolstrip__button min-h-[44px] flex items-center justify-center gap-2 p-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] transition-colors cursor-pointer"
          >
            <Plus size={16} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
            <span>{isEn ? 'Add Task' : 'Lisa aiatöö'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenAddJournal}
            data-testid="quick_action_add_journal"
            aria-label={isEn ? 'Add journal entry' : 'Lisa päeviku märge'}
            className="kulv-toolstrip__button min-h-[44px] flex items-center justify-center gap-2 p-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] transition-colors cursor-pointer"
          >
            <BookOpen size={16} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
            <span>{isEn ? 'Garden Journal' : 'Aiapäevik'}</span>
          </button>
        </div>
      </section>

      {/* Main Cockpit Grid: Prioritized Tasks on Left, Weather & Planting on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Today's Garden Tasks Section */}
        <section
          id="today-tasks-section"
          className="p-5 rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] shadow-sm flex flex-col gap-4"
          aria-labelledby="tasks-heading"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2
                id="tasks-heading"
                className="text-base font-bold text-[var(--kulv-text,#2A2E24)] m-0 font-serif-display"
              >
                {isEn ? 'Garden Tasks' : 'Aiatööd ja meelespead'}
              </h2>
              <p className="text-xs text-[var(--kulv-text-muted,#5F675A)] m-0 mt-0.5 font-mono tabular-nums">
                {activeTasks.length > 0
                  ? isEn
                    ? `${activeTasks.length} pending · ${completedTasks.length} done`
                    : `${activeTasks.length} tegemisel · ${completedTasks.length} tehtud`
                  : isEn
                  ? 'All tasks completed'
                  : 'Kõik ülesanded tehtud'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {activeTasks.length > 0 && (
                <button
                  type="button"
                  data-testid="home_bulk_toggle_btn"
                  aria-pressed={isBulkMode}
                  onClick={handleToggleBulkMode}
                  className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                    isBulkMode
                      ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                      : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
                  }`}
                >
                  <CheckSquare size={14} aria-hidden="true" />
                  <span>{isEn ? 'Select' : 'Vali'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={onOpenAddTask}
                aria-label={isEn ? 'Add new task' : 'Lisa uus aiatöö'}
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus size={14} aria-hidden="true" />
                <span>{isEn ? 'Add task' : 'Lisa ülesanne'}</span>
              </button>
            </div>
          </div>

          {bulkUndoState && (
            <div
              role="status"
              aria-live="polite"
              data-testid="home_bulk_notice"
              className="rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-surface-muted,#EFE6D4)] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
            >
              <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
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
                  className="min-h-[44px] px-2.5 rounded-lg text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] cursor-pointer"
                >
                  {isEn ? 'Dismiss' : 'Sulge'}
                </button>
              </div>
            </div>
          )}

          {isBulkMode && activeTasks.length > 0 && (
            <TaskBulkActionBar
              selectedCount={selectedTaskIds.size}
              totalPendingCount={activeTasks.length}
              allPendingSelected={allPendingSelected}
              language={isEn ? 'en' : 'et'}
              testIdPrefix="home"
              onToggleSelectAll={handleToggleSelectAllPending}
              onBulkComplete={handleBulkComplete}
              onBulkDefer={handleBulkDefer}
              onCancel={handleCancelBulkMode}
            />
          )}

          {tasks.length === 0 ? (
            <div className="p-6 rounded-2xl bg-[var(--kulv-surface-muted,#EFE6D4)]/60 text-center text-sm text-[var(--kulv-text-muted,#5F675A)] flex flex-col items-center justify-center gap-3">
              <div className="w-28 h-24 flex items-center justify-center">
                <BotanicalImage
                  src="/assets/aistudio/sucess-illustration_364d8287.webp"
                  alt=""
                  aspectRatio="1/1"
                  width={512}
                  height={512}
                  objectFit="contain"
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full aspect-square"
                  imageClassName="object-contain aspect-square"
                />
              </div>
              <p className="font-medium text-sm text-[var(--kulv-text,#2A2E24)] m-0 font-serif">
                {isEn ? 'All tasks complete. Enjoy the calm of the garden.' : 'Kõik tööd on tehtud. Naudi aiarahu.'}
              </p>
              <button
                type="button"
                onClick={onOpenAddTask}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-semibold flex items-center gap-1.5 hover:bg-[var(--kulv-primary-hover,#3D5636)] transition-colors cursor-pointer border-0"
              >
                <Plus size={14} aria-hidden="true" />
                <span>{isEn ? 'Plan next garden task' : 'Lisa järgmine aiatöö'}</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {tasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  onToggle={toggleTask}
                  onDelete={deleteTask}
                  language={isEn ? 'en' : 'et'}
                  isBulkMode={isBulkMode}
                  isSelected={selectedTaskIds.has(task.id)}
                  onToggleSelect={handleToggleSelectTask}
                />
              ))}
            </div>
          )}

          {/* Sowing Calendar Preview */}
          <div className="mt-2 pt-4 border-t border-[var(--kulv-border,#C9BFA9)]">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <CalendarClock size={16} className="text-[var(--kulv-accent-strong,#8F3E14)]" aria-hidden="true" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--kulv-text-muted,#5F675A)] m-0">
                  {isEn ? 'Upcoming Sowing Windows' : 'Eelseisvad külviajad'}
                </h3>
              </div>
              <button
                type="button"
                onClick={onNavigateToCalendar}
                className="text-xs text-[var(--kulv-primary,#4F6B45)] font-semibold hover:underline flex items-center gap-1"
              >
                <span>{isEn ? 'Full Calendar' : 'Kogu kalender'}</span>
                <ArrowRight size={12} aria-hidden="true" />
              </button>
            </div>

            <div
              data-testid="home_upcoming_sowings_list"
              data-live-schedule={hasLiveSchedule ? 'true' : 'false'}
              className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
            >
              {upcomingSowings.map((item) => (
                <div
                  key={item.id}
                  className="p-3 rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)] border border-[var(--kulv-border,#C9BFA9)] flex items-center gap-2.5 hover:border-[var(--kulv-primary,#4F6B45)] transition-colors"
                >
                  <span className="text-xl p-1.5 rounded-lg bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] shrink-0" aria-hidden="true">
                    {item.icon}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-[var(--kulv-text,#2A2E24)] truncate">{item.name}</div>
                    <div className="text-[10px] text-[var(--kulv-text-muted,#5F675A)] font-mono tabular-nums truncate mt-0.5">
                      {item.date} · {item.detail}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Right Column: Weather Forecast & Recent Journal Activity */}
        <section className="flex flex-col gap-6">
          <WeatherWidget weather={weather} isLoading={isWeatherLoading} onRefresh={() => refreshWeather(true)} />
          <React.Suspense
            fallback={
              <div
                aria-hidden="true"
                className="min-h-[300px] rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] p-4 animate-pulse motion-reduce:animate-none"
              />
            }
          >
            <WeatherChart weather={weather} />
          </React.Suspense>

          {/* Recent Journal Activity */}
          <div className="p-5 rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] shadow-sm flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-[var(--kulv-text,#2A2E24)] m-0 font-serif-display truncate">
                    {isEn ? 'Recent Field Notes' : 'Hiljutised aiamärkmed'}
                  </h2>
                  <button
                    type="button"
                    onClick={onNavigateToJournal}
                    className="text-xs text-[var(--kulv-primary,#4F6B45)] font-semibold hover:underline flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <span>{isEn ? 'View Journal' : 'Vaata päevikut'}</span>
                    <ArrowRight size={12} aria-hidden="true" />
                  </button>
                </div>
                <p className="text-xs text-[var(--kulv-text-muted,#5F675A)] m-0 mt-0.5 truncate">
                  {isEn ? 'Garden observations & field log' : 'Aiavaatlused, töövõtted ja märkmed'}
                </p>
              </div>
            </div>

            {recentNotes.length === 0 ? (
              <div className="text-center py-6 text-xs text-[var(--kulv-text-muted,#5F675A)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 rounded-xl p-4 flex flex-col items-center justify-center gap-3">
                <div className="w-28 h-24 flex items-center justify-center">
                  <BotanicalImage
                    src="/assets/aistudio/empty-state-p_evik_600dc83a.webp"
                    alt=""
                    aspectRatio="1/1"
                    width={512}
                    height={512}
                    objectFit="contain"
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full aspect-square"
                    imageClassName="object-contain aspect-square"
                  />
                </div>
                <p className="m-0 font-serif text-xs max-w-xs">
                  {isEn
                    ? 'No journal entries logged yet. Record your first garden observation.'
                    : 'Päevikus pole veel märkmeid. Pane kirja esimene aiavaatlus.'}
                </p>
                <button
                  type="button"
                  onClick={onOpenAddJournal}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-semibold flex items-center gap-1.5 hover:bg-[var(--kulv-primary-hover,#3D5636)] transition-colors cursor-pointer border-0"
                >
                  <Plus size={14} aria-hidden="true" />
                  <span>{isEn ? 'Log first observation' : 'Kirjuta esimene märge'}</span>
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {recentNotes.slice(0, 3).map((entry) => (
                  <div
                    key={entry.id}
                    className="p-3.5 rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)]/65 border border-[var(--kulv-border,#C9BFA9)] flex items-start justify-between gap-3 text-xs transition-colors hover:border-[var(--kulv-primary,#4F6B45)]"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-baseline justify-between gap-2">
                        <div className="font-serif font-bold text-sm text-[var(--kulv-text,#2A2E24)] leading-snug truncate">
                          {entry.title}
                        </div>
                        <span className="shrink-0 text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                          {entry.date}
                        </span>
                      </div>
                      <div className="font-serif text-xs text-[var(--kulv-text-muted,#5F675A)] line-clamp-2 mt-1 leading-relaxed">
                        {entry.content}
                      </div>
                    </div>
                    {entry.photoUrl && (
                      <div className="w-14 h-14 rounded-lg overflow-hidden border border-[var(--kulv-border,#C9BFA9)] shrink-0 aspect-square">
                        <img
                          src={entry.photoUrl}
                          alt=""
                          width={56}
                          height={56}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover aspect-square"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={onOpenAddJournal}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-dashed border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 text-xs font-semibold text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-surface,#FFFDF8)] flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Plus size={14} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
              <span>{isEn ? 'Add Field Note' : 'Lisa uus aiamärge'}</span>
            </button>
          </div>
        </section>
      </div>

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
          />
        )}
      </React.Suspense>
    </div>
  );
};
