import React, { Suspense, useState, useMemo, useEffect } from 'react';
import { useGarden } from '../context/GardenContext';
import { PlantingCalendar } from '../logic/plantingCalendar';
import { lazyWithRetry } from '../lib/lazyWithRetry';
import type { SeedPlannerTab } from '../components/garden/bed-designer/SeedTransplantShoppingPanel';
import { SoilType } from '../logic/irrigationAdvisor';
import { Plant } from '../types';
import { CalendarUpcomingTasksPanel } from '../components/calendar/CalendarUpcomingTasksPanel';
import { CalendarWeatherRadarSection } from '../components/calendar/CalendarWeatherRadarSection';
import { CalendarFilterBar } from '../components/calendar/CalendarFilterBar';
import { GrowingCyclesPanel } from '../components/calendar/GrowingCyclesPanel';
import { CalendarGanttView, type TimelineRowEntry } from '../components/calendar/CalendarGanttView';
import { CalendarCardsView } from '../components/calendar/CalendarCardsView';
import { useTablistNavigation } from '../hooks/useTablistNavigation';
import { useSeedInventoryStore } from '../stores/seedInventoryStore';
import { useWeatherTaskAutoShift } from '../hooks/useWeatherTaskAutoShift';
import { WeatherAutoShiftBanner } from '../components/calendar/WeatherAutoShiftBanner';

const PlantDetailDialog = lazyWithRetry(() =>
  import('../components/dialogs/PlantDetailDialog').then((m) => ({ default: m.PlantDetailDialog }))
);
const SeasonalSowingPrintDialog = lazyWithRetry(() =>
  import('../components/dialogs/SeasonalSowingPrintDialog').then((m) => ({ default: m.SeasonalSowingPrintDialog }))
);
const SeedTransplantShoppingPanel = lazyWithRetry(() =>
  import('../components/garden/bed-designer/SeedTransplantShoppingPanel').then((m) => ({
    default: m.SeedTransplantShoppingPanel
  }))
);
const WeeklyTaskScheduler = lazyWithRetry(() =>
  import('../components/calendar/WeeklyTaskScheduler').then((m) => ({ default: m.WeeklyTaskScheduler }))
);
const WateringFeedingPanel = lazyWithRetry(() =>
  import('../components/calendar/WateringFeedingPanel').then((m) => ({ default: m.WateringFeedingPanel }))
);
const OrchardPerennialCarePanel = lazyWithRetry(() =>
  import('../components/calendar/OrchardPerennialCarePanel').then((m) => ({
    default: m.OrchardPerennialCarePanel
  }))
);
const SoilCompostCarePanel = lazyWithRetry(() =>
  import('../components/calendar/SoilCompostCarePanel').then((m) => ({
    default: m.SoilCompostCarePanel
  }))
);

const CalendarPanelFallback: React.FC = () => (
  <div
    role="status"
    aria-busy="true"
    className="rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-6 space-y-3 animate-pulse motion-reduce:animate-none"
  >
    <div className="h-5 w-52 rounded-lg bg-[var(--kulv-surface-muted,#EFE6D4)]" />
    <div className="h-28 w-full rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)]/70" />
  </div>
);
import { DEFAULT_GARDEN_TIMEZONE, getTodayPartsInTimeZone } from '../logic/dateTime';
import {
  buildCropMilestones,
  CropMilestone,
  milestoneToTaskPayload
} from '../logic/plantingTimelineScheduler';
import {
  CalendarRange,
  LayoutGrid,
  ListChecks,
  Sprout,
  Droplets,
  FlaskConical,
  Printer,
  Repeat,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { GddEngine } from '../logic/gddEngine';
import { EmptyState } from '../components/common/EmptyState';
import { CalendarEmptyIllustration } from '../components/common/EmptyStateIllustrations';
import { normalizeEstonianSearch } from '../logic/quickJumpEngine';
import {
  getMonthLabel,
  getMonthlyPlantActivity,
  getNextMonthNumber,
  summarizeMonthlyCalendarActivity
} from '../logic/seasonalActivityEngine';
import { useComfortPreferences } from '../hooks/useComfortPreferences';
import { HerbariumPlateFrame } from '../components/common/HerbariumPlateFrame';
import { BotanicalSprigAccent } from '../components/common/BotanicalOrnaments';

import {
  MONTH_NAMES_ET,
  MONTH_NAMES_EN,
  dateToDayOfYear,
  dayToPercent,
  isPlantColdHardy,
  isPlantWarmDemanding
} from '../logic/calendarTimelineHelpers';

export interface CalendarSeedFocusRequest {
  tab: SeedPlannerTab;
  nonce: number;
}

export interface CalendarWeeklyFocusRequest {
  nonce: number;
}

export type CareWorkspaceSubTab = 'watering' | 'orchard' | 'soil';

export interface CalendarCareFocusRequest {
  subTab?: CareWorkspaceSubTab;
  nonce: number;
}

interface CalendarScreenProps {
  seedFocusRequest?: CalendarSeedFocusRequest | null;
  weeklyFocusRequest?: CalendarWeeklyFocusRequest | null;
  careFocusRequest?: CalendarCareFocusRequest | null;
  sampleGardenMode?: boolean;
  onPlantInBed?: (
    plant: Plant,
    bedId?: string,
    varietyMeta?: { varietyName?: string; seedPacketId?: string }
  ) => void;
  onOpenBed?: (bedId: string) => void;
}

export const CalendarScreen: React.FC<CalendarScreenProps> = ({
  seedFocusRequest,
  weeklyFocusRequest,
  careFocusRequest,
  sampleGardenMode = false,
  onPlantInBed,
  onOpenBed
}) => {
  const {
    plants = [],
    beds = [],
    tasks = [],
    journal = [],
    growingCycles = [],
    yardPlan,
    settings,
    updateSettings,
    weather,
    microclimateProfile,
    isWeatherLoading,
    refreshWeather,
    language,
    addTask,
    addTasksBatch,
    toggleTask,
    deleteTask,
    rescheduleTask,
    updateTaskReminder,
    removeTasksByIds,
    completeTasksBatch,
    deferTasksBatch,
    restoreTasksSnapshot,
    addGrowingCycle,
    advanceGrowingCycleStage,
    transplantCycleToBed,
    correctGrowingCycleStageDate,
    resowGrowingCycle,
    closeGrowingCycle,
    deleteGrowingCycle,
    copyGrowingCyclesToNextYear,
    lastUsedBedId
  } = useGarden();
  const seedPackets = useSeedInventoryStore((s) => s.packets);

  const isEn = language === 'en';
  const monthNames = isEn ? MONTH_NAMES_EN : MONTH_NAMES_ET;
  const comfortPrefs = useComfortPreferences();

  const [viewMode, setViewMode] = useState<'gantt' | 'cycles' | 'weekly' | 'care' | 'cards' | 'seeds'>(() =>
    careFocusRequest ? 'care' : weeklyFocusRequest ? 'weekly' : seedFocusRequest ? 'seeds' : 'gantt'
  );
  const handleViewModeTabKeyDown = useTablistNavigation(
    ['gantt', 'cycles', 'weekly', 'care', 'cards', 'seeds'] as const,
    viewMode,
    setViewMode
  );
  const [careSubMode, setCareSubMode] = useState<CareWorkspaceSubTab>(
    () => careFocusRequest?.subTab ?? 'watering'
  );
  const [ganttScope, setGanttScope] = useState<'all' | 'beds'>('all');
  const [monthWindow, setMonthWindow] = useState<'all' | 'this_month' | 'next_month'>('all');
  const [ganttScheduleNotice, setGanttScheduleNotice] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedFrostFilter, setSelectedFrostFilter] = useState<'all' | 'safe_now' | 'fleece_needed' | 'warm_only'>(
    'all'
  );

  useEffect(() => {
    if (seedFocusRequest) {
      setViewMode('seeds');
    }
  }, [seedFocusRequest]);

  useEffect(() => {
    if (weeklyFocusRequest) {
      setViewMode('weekly');
    }
  }, [weeklyFocusRequest]);

  useEffect(() => {
    if (careFocusRequest) {
      setViewMode('care');
      if (careFocusRequest.subTab) {
        setCareSubMode(careFocusRequest.subTab);
      }
    }
  }, [careFocusRequest]);
  const [selectedForecastDayIndex, setSelectedForecastDayIndex] = useState<number | null>(null);
  const [showForecastDetails, setShowForecastDetails] = useState(false);
  const [inspectingPlant, setInspectingPlant] = useState<Plant | null>(null);
  const [showPrintDialog, setShowPrintDialog] = useState<boolean>(false);
  const [showSecondaryTools, setShowSecondaryTools] = useState<boolean>(false);

  useEffect(() => {
    if (comfortPrefs.calmFocusMode) {
      setShowForecastDetails(false);
    }
  }, [comfortPrefs.calmFocusMode]);

  // Frost day calculations
  const springFrostDay = useMemo(() => dateToDayOfYear(settings.springFrostDate), [settings.springFrostDate]);
  const autumnFrostDay = useMemo(() => dateToDayOfYear(settings.autumnFrostDate), [settings.autumnFrostDate]);
  const springFrostPct = dayToPercent(springFrostDay);
  const autumnFrostPct = dayToPercent(autumnFrostDay);

  // Current date calculations in garden timezone (Europe/Tallinn by default)
  const tallinnToday = useMemo(
    () => getTodayPartsInTimeZone(weather.timezone || DEFAULT_GARDEN_TIMEZONE),
    [weather.timezone]
  );
  const todayDayOfYear = tallinnToday.dayOfYear;
  const todayPct = dayToPercent(todayDayOfYear);
  const forecast7DaysPct = dayToPercent(todayDayOfYear + 7);

  // Current & next month helpers (1-12)
  const currentMonthIdx = tallinnToday.month - 1;
  const nextMonthNumber = getNextMonthNumber(tallinnToday.month);
  const activeFocusMonth = monthWindow === 'next_month' ? nextMonthNumber : tallinnToday.month;
  const activeFocusMonthIdx = activeFocusMonth - 1;
  const activeFocusMonthFull = getMonthLabel(activeFocusMonth, language, 'full');
  const thisMonthShort = getMonthLabel(tallinnToday.month, language, 'short');
  const nextMonthShort = getMonthLabel(nextMonthNumber, language, 'short');

  // Forecast metrics
  const dailyForecast = useMemo(() => weather.dailyForecast || [], [weather.dailyForecast]);
  const lowestNightTemp =
    weather.lowestUpcomingNightTemp ??
    (dailyForecast.length > 0 ? Math.min(...dailyForecast.map((d) => d.tempMin)) : weather.tempMin);

  const localNightOffsetC = microclimateProfile?.averageNightOffset ?? 0;

  // Automatic weather-smart task adjustments with Undo banner (rain skips watering, frost shifts sowing/planting)
  const { weatherShiftBanner, undoWeatherShift, dismissWeatherShiftBanner } = useWeatherTaskAutoShift({
    tasks,
    beds,
    dailyForecast,
    localNightOffsetC,
    completeTasksBatch,
    rescheduleTask,
    restoreTasksSnapshot,
    enabled: !sampleGardenMode
  });

  const openTasksCount = useMemo(() => tasks.filter((t) => !t.completed).length, [tasks]);
  const openTodayTasksCount = useMemo(
    () => tasks.filter((t) => !t.completed && t.dueDate <= tallinnToday.isoDate).length,
    [tasks, tallinnToday.isoDate]
  );
  const severeFrostDays = dailyForecast.filter((d) => d.tempMin <= 0);
  const lightFrostDays = dailyForecast.filter((d) => d.tempMin > 0 && d.tempMin <= 3);
  const hasSevereFrost = severeFrostDays.length > 0;
  const hasLightFrost = lightFrostDays.length > 0;
  const totalRain7Days = dailyForecast.reduce((acc, d) => acc + (d.precipitationSum || 0), 0);

  // Growing Degree Days (GDD) thermal evaluation
  const gddEvaluation = useMemo(() => {
    return GddEngine.evaluate7DayThermalGrowth(dailyForecast);
  }, [dailyForecast]);

  // Build planted bed crop lookup for bed-aware Gantt timelines
  const plantedBedRows: TimelineRowEntry[] = useMemo(() => {
    const plantById = new Map(plants.map((p) => [p.id, p]));
    const seen = new Set<string>();
    const rows: TimelineRowEntry[] = [];
    for (const bed of beds) {
      for (const cell of bed.plantings || []) {
        const key = `${bed.id}::${cell.plantId}`;
        if (seen.has(key)) continue;
        const plant = plantById.get(cell.plantId);
        if (!plant) continue;
        seen.add(key);
        const cover = bed.coverType || 'none';
        rows.push({
          rowKey: key,
          bedId: bed.id,
          bedName: bed.name,
          coverType: cover,
          timeline: PlantingCalendar.calculateTimeline(plant, settings.springFrostDate, tallinnToday.year, cover)
        });
      }
    }
    return rows;
  }, [beds, plants, settings.springFrostDate, tallinnToday.year]);

  // Calculate timelines based on Gantt scope (all catalog vs planted beds)
  const allTimelineRows: TimelineRowEntry[] = useMemo(() => {
    if (ganttScope === 'beds') {
      return plantedBedRows;
    }
    return plants.map((plant) => ({
      rowKey: plant.id,
      bedId: null,
      bedName: null,
      coverType: 'none' as const,
      timeline: PlantingCalendar.calculateTimeline(plant, settings.springFrostDate, tallinnToday.year, 'none')
    }));
  }, [ganttScope, plantedBedRows, plants, settings.springFrostDate, tallinnToday.year]);

  const syncedMilestoneKeys = useMemo(() => {
    const keys = new Set<string>();
    for (const t of tasks) {
      if (t.milestoneKey) keys.add(t.milestoneKey);
    }
    return keys;
  }, [tasks]);

  const rowNextMilestoneMap = useMemo(() => {
    const { milestones } = buildCropMilestones({
      beds,
      allPlants: plants,
      springFrostDate: settings.springFrostDate,
      autumnFrostDate: settings.autumnFrostDate,
      year: tallinnToday.year,
      scope: ganttScope === 'beds' ? 'beds' : 'catalog',
      dailyForecast,
      localNightOffsetC: microclimateProfile?.averageNightOffset ?? 0,
      syncedMilestoneKeys
    });

    const grouped = new Map<string, CropMilestone[]>();
    for (const m of milestones) {
      const key = ganttScope === 'beds' && m.bedId ? `${m.bedId}::${m.plantId}` : m.plantId;
      const list = grouped.get(key);
      if (list) {
        list.push(m);
      } else {
        grouped.set(key, [m]);
      }
    }

    const nextByRow = new Map<string, CropMilestone | null>();
    grouped.forEach((rowMilestones, key) => {
      const upcoming = rowMilestones.find((m) => m.date >= tallinnToday.isoDate && !m.isSynced);
      const anyUnsynced = rowMilestones.find((m) => !m.isSynced);
      const fallback =
        rowMilestones.find((m) => m.stage === 'transplant' || m.stage === 'direct_sow') ||
        rowMilestones[0] ||
        null;
      nextByRow.set(key, upcoming || anyUnsynced || fallback);
    });

    return nextByRow;
  }, [
    beds,
    plants,
    settings.springFrostDate,
    settings.autumnFrostDate,
    tallinnToday.year,
    tallinnToday.isoDate,
    ganttScope,
    dailyForecast,
    microclimateProfile?.averageNightOffset,
    syncedMilestoneKeys
  ]);

  const handleScheduleGanttRow = (entry: TimelineRowEntry) => {
    const milestone = rowNextMilestoneMap.get(entry.rowKey) ?? null;
    if (!milestone) return;
    const payload = milestoneToTaskPayload(milestone, language);
    addTask(payload.title, payload.dueDate, payload.category, {
      plantId: payload.plantId,
      bedId: payload.bedId,
      bedName: payload.bedName,
      milestoneKey: payload.milestoneKey,
      source: 'milestone'
    });
    const label = isEn ? milestone.titleEn : milestone.titleEt;
    setGanttScheduleNotice(
      isEn
        ? `Scheduled "${label}" for ${milestone.date}.`
        : `Lisatud töödesse: "${label}" (${milestone.date}).`
    );
  };

  const monthlySummary = useMemo(
    () =>
      summarizeMonthlyCalendarActivity(
        allTimelineRows.map((entry) => entry.timeline),
        activeFocusMonth
      ),
    [allTimelineRows, activeFocusMonth]
  );

  // Filtered timelines
  const filteredTimelines = useMemo(() => {
    const q = normalizeEstonianSearch(searchQuery);
    return allTimelineRows.filter(({ timeline, bedName }) => {
      const { plant } = timeline;
      const matchesSearch =
        !q ||
        normalizeEstonianSearch(plant.name).includes(q) ||
        normalizeEstonianSearch(plant.nameEn || '').includes(q) ||
        normalizeEstonianSearch(plant.family).includes(q) ||
        normalizeEstonianSearch(bedName || '').includes(q);

      if (!matchesSearch) return false;

      // Active month window filter
      if (monthWindow !== 'all') {
        const activity = getMonthlyPlantActivity(timeline, activeFocusMonth);
        if (!activity.isActiveAny) return false;
      }

      // Category filter
      if (selectedCategory === 'greenhouse' && plant.greenhouseShiftWeeks == null) return false;
      if (
        selectedCategory === 'root' &&
        !(
          plant.family.includes('Sarikalised') ||
          plant.family.includes('Rebasheinalised') ||
          plant.family.includes('Lauklised')
        )
      )
        return false;
      if (
        selectedCategory === 'herbs' &&
        !(plant.family.includes('Huulõielised') || plant.id === 'basiilik' || plant.id === 'till')
      )
        return false;

      // Frost readiness filter
      if (selectedFrostFilter === 'safe_now') {
        return isPlantColdHardy(plant);
      }
      if (selectedFrostFilter === 'fleece_needed') {
        return plant.greenhouseShiftWeeks != null || !isPlantWarmDemanding(plant);
      }
      if (selectedFrostFilter === 'warm_only') {
        return isPlantWarmDemanding(plant);
      }

      return true;
    });
  }, [allTimelineRows, searchQuery, monthWindow, activeFocusMonth, selectedCategory, selectedFrostFilter]);

  return (
    <div className="flex flex-col gap-3.5 sm:gap-5 p-3 sm:p-6 max-w-7xl mx-auto w-full">
      {/* Modern Botanical Herbarium Sowing Almanac Masthead */}
      <header className="relative overflow-hidden p-3.5 sm:p-5 rounded-2xl kulv-herbarium-surface border border-[var(--kulv-border,#C9BFA9)] flex flex-col gap-3 sm:gap-4 kulv-organic-enter">
        <BotanicalSprigAccent variant="oat" position="top-right" />
        <div
          className={`relative z-10 grid grid-cols-1 gap-3.5 sm:gap-5 ${
            comfortPrefs.calmFocusMode || !showSecondaryTools ? '' : 'lg:grid-cols-12 lg:items-center'
          }`}
        >
          <div
            className={`min-w-0 flex flex-col gap-2.5 sm:gap-3.5 ${
              comfortPrefs.calmFocusMode || !showSecondaryTools ? 'w-full' : 'lg:col-span-8'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-2.5">
              <div className="min-w-0">
                <h1
                  data-testid="calendar_screen_title"
                  className="font-serif-display text-balance text-2xl sm:text-[26px] font-bold tracking-tight text-[var(--kulv-text,#2A2E24)] m-0"
                >
                  {language === 'en'
                    ? 'Nordic Sowing Calendar & 7-Day Forecast'
                    : 'Põhjamaine külvikalender ja 7 päeva ilm'}
                </h1>

                {/* Clear daily summary shown first before secondary tools */}
                <p
                  data-testid="calendar_daily_summary"
                  className="text-xs sm:text-[13px] text-[var(--kulv-text-muted,#5F675A)] mt-1 mb-0 max-w-2xl leading-relaxed font-mono tabular-nums"
                >
                  {isEn
                    ? `${openTodayTasksCount} due today · ${openTasksCount} open · ${
                        hasSevereFrost
                          ? `Night frost ${lowestNightTemp}°C ahead`
                          : hasLightFrost
                            ? `Cool nights (${lowestNightTemp}°C)`
                            : `Frost-free (${Math.round(totalRain7Days)} mm rain / 7d)`
                      }`
                    : `${openTodayTasksCount} täna · ${openTasksCount} avatud · ${
                        hasSevereFrost
                          ? `Öökülm ${lowestNightTemp}°C tulekul`
                          : hasLightFrost
                            ? `Jahedad ööd (${lowestNightTemp}°C)`
                            : `Öökülmavaba (${Math.round(totalRain7Days)} mm vihma / 7 p)`
                      }`}
                </p>
              </div>

              <button
                type="button"
                data-testid="calendar_secondary_tools_toggle"
                aria-expanded={showSecondaryTools}
                onClick={() => setShowSecondaryTools((prev) => !prev)}
                className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <SlidersHorizontal size={14} aria-hidden="true" />
                <span>{isEn ? 'Tools & print' : 'Tööriistad ja print'}</span>
                {showSecondaryTools ? (
                  <ChevronUp size={14} aria-hidden="true" />
                ) : (
                  <ChevronDown size={14} aria-hidden="true" />
                )}
              </button>
            </div>

            {showSecondaryTools && (
              <div
                data-testid="calendar_secondary_tools_panel"
                className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)]/80 bg-[var(--kulv-surface-muted,#EFE6D4)]/45 p-2.5"
              >
                <span className="text-xs text-[var(--kulv-text-muted,#5F675A)]">
                  {language === 'en'
                    ? `Spring frost threshold: ${settings.springFrostDate} · Autumn: ${settings.autumnFrostDate}`
                    : `Kevadine öökülmapiir: ${settings.springFrostDate} · Sügis: ${settings.autumnFrostDate}`}
                </span>
                <button
                  type="button"
                  onClick={() => setShowPrintDialog(true)}
                  data-testid="open_sowing_print_dialog_btn"
                  className="kulv-spring-press min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)]"
                >
                  <Printer size={15} aria-hidden="true" />
                  <span>{language === 'en' ? 'Print Schedule & CSV' : 'Prindi külvikava või CSV'}</span>
                </button>
              </div>
            )}

            {/* Calm Segmented View Mode Switcher */}
            <div
              role="tablist"
              aria-label={language === 'en' ? 'Sowing calendar view' : 'Külvikalendri vaade'}
              onKeyDown={handleViewModeTabKeyDown}
              className="kulv-segmented-control self-start max-w-full overflow-x-auto"
            >
              <button
                type="button"
                role="tab"
                tabIndex={viewMode === 'gantt' ? 0 : -1}
                data-testid="calendar_tab_gantt"
                aria-selected={viewMode === 'gantt'}
                onClick={() => setViewMode('gantt')}
                className={`kulv-segmented-control__item whitespace-nowrap ${
                  viewMode === 'gantt' ? 'kulv-segmented-control__item--active' : ''
                }`}
              >
                <CalendarRange size={15} aria-hidden="true" />
                <span>{language === 'en' ? 'Year Timeline' : 'Aastaplaan'}</span>
              </button>
              <button
                type="button"
                role="tab"
                tabIndex={viewMode === 'cycles' ? 0 : -1}
                data-testid="calendar_tab_cycles"
                aria-selected={viewMode === 'cycles'}
                onClick={() => setViewMode('cycles')}
                className={`kulv-segmented-control__item whitespace-nowrap ${
                  viewMode === 'cycles' ? 'kulv-segmented-control__item--active' : ''
                }`}
              >
                <Repeat size={15} aria-hidden="true" />
                <span>{language === 'en' ? 'Growing Cycles' : 'Kasvatustsüklid'}</span>
              </button>
              <button
                type="button"
                role="tab"
                tabIndex={viewMode === 'weekly' ? 0 : -1}
                data-testid="calendar_tab_weekly"
                aria-selected={viewMode === 'weekly'}
                onClick={() => setViewMode('weekly')}
                className={`kulv-segmented-control__item whitespace-nowrap ${
                  viewMode === 'weekly' ? 'kulv-segmented-control__item--active' : ''
                }`}
              >
                <ListChecks size={15} aria-hidden="true" />
                <span>{language === 'en' ? 'Weekly Tasks' : 'Nädalakava'}</span>
              </button>
              <button
                type="button"
                role="tab"
                tabIndex={viewMode === 'care' ? 0 : -1}
                data-testid="calendar_tab_care"
                aria-selected={viewMode === 'care'}
                onClick={() => setViewMode('care')}
                className={`kulv-segmented-control__item whitespace-nowrap ${
                  viewMode === 'care' ? 'kulv-segmented-control__item--active' : ''
                }`}
              >
                <Droplets size={15} aria-hidden="true" />
                <span>{language === 'en' ? 'Care' : 'Hooldus'}</span>
              </button>
              <button
                type="button"
                role="tab"
                tabIndex={viewMode === 'cards' ? 0 : -1}
                data-testid="calendar_tab_cards"
                aria-selected={viewMode === 'cards'}
                onClick={() => setViewMode('cards')}
                className={`kulv-segmented-control__item whitespace-nowrap ${
                  viewMode === 'cards' ? 'kulv-segmented-control__item--active' : ''
                }`}
              >
                <LayoutGrid size={15} aria-hidden="true" />
                <span>{language === 'en' ? 'Plant Cards' : 'Taimed'}</span>
              </button>
              <button
                type="button"
                role="tab"
                tabIndex={viewMode === 'seeds' ? 0 : -1}
                data-testid="calendar_tab_seeds"
                aria-selected={viewMode === 'seeds'}
                onClick={() => setViewMode('seeds')}
                className={`kulv-segmented-control__item whitespace-nowrap ${
                  viewMode === 'seeds' ? 'kulv-segmented-control__item--active' : ''
                }`}
              >
                <Sprout size={15} aria-hidden="true" />
                <span>{language === 'en' ? 'Seed Vault & Shopping' : 'Seemned ja ostud'}</span>
              </button>
            </div>

            {showSecondaryTools && (
              <p
                data-testid="calendar_mode_helper"
                className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed"
              >
                {viewMode === 'gantt'
                  ? isEn
                    ? 'See every crop’s indoor start, outdoor sowing, and harvest windows across the whole year.'
                    : 'Näed ühe pilguga kogu aasta ettekülvi-, istutus- ja saagiaegu.'
                  : viewMode === 'cycles'
                    ? isEn
                      ? 'Track each individual sowing or planting from planned date to outcome, re-sow separately, and copy plans into next year.'
                      : 'Jälgi iga konkreetset külvi või istutust plaanist tulemuseni, tee korduskülve eraldi kirjetena ja kopeeri plaan järgmisse aastasse.'
                    : viewMode === 'weekly'
                      ? isEn
                        ? 'Focus on one week at a time and turn sowing steps into doable tasks.'
                        : 'Keskendu ühele nädalale korraga ja lisa külvisammud oma tööde hulka.'
                      : viewMode === 'care'
                        ? isEn
                          ? 'Manage rain-aware bed watering, four-season Estonian orchard & berry care, and soil pH, compost batches, and organic fertilizers.'
                          : 'Halda vihmapõhist peenarde kastmist, Eesti viljapuude ja marjapõõsaste aastaringset hooldust ning mulla pH-d, komposti ja maheväetisi.'
                        : viewMode === 'cards'
                          ? isEn
                            ? 'Browse calm crop cards with exact sowing and transplant dates.'
                            : 'Sirvi taimekaarte koos täpsete külvi- ja istutuskuupäevadega.'
                          : isEn
                            ? 'Check your seed packets and build a simple shopping list for missing varieties.'
                            : 'Kontrolli oma seemnevaru ja kogu puuduvad sordid ostunimekirja.'}
              </p>
            )}
          </div>

          {!comfortPrefs.calmFocusMode && showSecondaryTools && (
            <div className="lg:col-span-4 w-full">
              <HerbariumPlateFrame
                plateId="sowingAlmanac"
                language={language}
                priority="high"
                testId="calendar_herbarium_banner_plate"
                className="w-full"
              />
            </div>
          )}
        </div>
      </header>

      {/* Weather-Smart Auto-Reschedule Undo Banner */}
      {weatherShiftBanner && (
        <WeatherAutoShiftBanner
          banner={weatherShiftBanner}
          language={isEn ? 'en' : 'et'}
          testIdPrefix="calendar_weather_autoshift"
          onUndo={undoWeatherShift}
          onDismiss={dismissWeatherShiftBanner}
        />
      )}

      {/* CALM WEATHER & FROST RADAR SUMMARY + EXPANDABLE 7-DAY DRAWER */}
      <CalendarWeatherRadarSection
        isEn={isEn}
        weather={weather}
        dailyForecast={dailyForecast}
        severeFrostDays={severeFrostDays}
        lightFrostDays={lightFrostDays}
        hasSevereFrost={hasSevereFrost}
        hasLightFrost={hasLightFrost}
        lowestNightTemp={lowestNightTemp}
        totalRain7Days={totalRain7Days}
        selectedForecastDayIndex={selectedForecastDayIndex}
        onSelectForecastDayIndex={setSelectedForecastDayIndex}
        showForecastDetails={showForecastDetails}
        onToggleForecastDetails={() => setShowForecastDetails((prev) => !prev)}
        isWeatherLoading={isWeatherLoading}
        onRefreshWeather={() => refreshWeather(true)}
        gddEvaluation={gddEvaluation}
        microclimateProfile={microclimateProfile}
      />

      {/* Upcoming Tasks List ("Järgmised tööd") alongside the calendar grid/timeline */}
      {(viewMode === 'gantt' || viewMode === 'weekly') && (
        <CalendarUpcomingTasksPanel
          tasks={tasks}
          beds={beds}
          dailyForecast={dailyForecast}
          localNightOffsetC={localNightOffsetC}
          language={isEn ? 'en' : 'et'}
          onToggleTask={toggleTask}
          onUpdateTaskReminder={updateTaskReminder}
        />
      )}

      {/* Active This Month Focus Strip & Calm Filter Bar (Gantt & Cards views) */}
      {(viewMode === 'gantt' || viewMode === 'cards') && (
        <CalendarFilterBar
          isEn={isEn}
          activeFocusMonthFull={activeFocusMonthFull}
          thisMonthShort={thisMonthShort}
          nextMonthShort={nextMonthShort}
          monthlySummary={monthlySummary}
          monthWindow={monthWindow}
          onMonthWindowChange={setMonthWindow}
          ganttScope={ganttScope}
          onGanttScopeChange={setGanttScope}
          plantedBedRowsCount={plantedBedRows.length}
          searchQuery={searchQuery}
          onSearchQueryChange={setSearchQuery}
          selectedFrostFilter={selectedFrostFilter}
          onSelectedFrostFilterChange={setSelectedFrostFilter}
          ganttScheduleNotice={ganttScheduleNotice}
          onOpenWeeklyTasks={() => setViewMode('weekly')}
          springFrostDate={settings.springFrostDate}
          autumnFrostDate={settings.autumnFrostDate}
        />
      )}

      {/* VIEW 0: GROWING CYCLES & WEEKLY TASK SCHEDULER */}
      {viewMode === 'cycles' ? (
        <GrowingCyclesPanel
          cycles={growingCycles}
          plants={plants}
          beds={beds}
          tasks={tasks}
          seedPackets={seedPackets}
          todayIso={tallinnToday.isoDate}
          currentYear={tallinnToday.year}
          language={isEn ? 'en' : 'et'}
          sampleGardenMode={sampleGardenMode}
          lastUsedBedId={lastUsedBedId}
          onAddCycle={addGrowingCycle}
          onAdvanceStage={advanceGrowingCycleStage}
          onTransplantToBed={transplantCycleToBed}
          onCorrectStageDate={correctGrowingCycleStageDate}
          onResowCycle={resowGrowingCycle}
          onCloseCycle={closeGrowingCycle}
          onDeleteCycle={deleteGrowingCycle}
          onCopyPlanToNextYear={copyGrowingCyclesToNextYear}
          onOpenBed={onOpenBed}
        />
      ) : viewMode === 'weekly' ? (
        <Suspense fallback={<CalendarPanelFallback />}>
          <WeeklyTaskScheduler
            beds={beds}
            allPlants={plants}
            tasks={tasks}
            springFrostDate={settings.springFrostDate}
            autumnFrostDate={settings.autumnFrostDate}
            todayIso={tallinnToday.isoDate}
            dailyForecast={dailyForecast}
            localNightOffsetC={microclimateProfile?.averageNightOffset ?? 0}
            language={language}
            onAddTask={addTask}
            onAddTasksBatch={addTasksBatch}
            onToggleTask={toggleTask}
            onDeleteTask={deleteTask}
            onRescheduleTask={rescheduleTask}
            onRemoveTasksByIds={removeTasksByIds}
            onCompleteTasksBatch={completeTasksBatch}
            onDeferTasksBatch={deferTasksBatch}
            onRestoreTasksSnapshot={restoreTasksSnapshot}
          />
        </Suspense>
      ) : viewMode === 'care' ? (
        <div className="flex flex-col gap-4" data-testid="calendar_care_workspace">
          <div
            role="tablist"
            aria-label={isEn ? 'Care workspace mode' : 'Hooldusvaate valik'}
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)] border border-[var(--kulv-border,#C9BFA9)] self-start max-w-full overflow-x-auto"
          >
            <button
              type="button"
              role="tab"
              data-testid="care_subtab_watering"
              aria-selected={careSubMode === 'watering'}
              onClick={() => setCareSubMode('watering')}
              className={`min-h-[44px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border-0 transition-colors ${
                careSubMode === 'watering'
                  ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                  : 'bg-transparent text-[var(--kulv-text,#2A2E24)] hover:text-[var(--kulv-primary,#4F6B45)]'
              }`}
            >
              <Droplets size={14} aria-hidden="true" />
              <span>{isEn ? 'Watering & Beds' : 'Kastmine ja peenrad'}</span>
            </button>
            <button
              type="button"
              role="tab"
              data-testid="care_subtab_orchard"
              aria-selected={careSubMode === 'orchard'}
              onClick={() => setCareSubMode('orchard')}
              className={`min-h-[44px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border-0 transition-colors ${
                careSubMode === 'orchard'
                  ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                  : 'bg-transparent text-[var(--kulv-text,#2A2E24)] hover:text-[var(--kulv-primary,#4F6B45)]'
              }`}
            >
              <Sprout size={14} aria-hidden="true" />
              <span>{isEn ? 'Orchard & Berries' : 'Viljapuud ja marjad'}</span>
            </button>
            <button
              type="button"
              role="tab"
              data-testid="care_subtab_soil"
              aria-selected={careSubMode === 'soil'}
              onClick={() => setCareSubMode('soil')}
              className={`min-h-[44px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border-0 transition-colors ${
                careSubMode === 'soil'
                  ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                  : 'bg-transparent text-[var(--kulv-text,#2A2E24)] hover:text-[var(--kulv-primary,#4F6B45)]'
              }`}
            >
              <FlaskConical size={14} aria-hidden="true" />
              <span>{isEn ? 'Soil & Compost' : 'Muld ja kompost'}</span>
            </button>
          </div>

          <Suspense fallback={<CalendarPanelFallback />}>
            {careSubMode === 'watering' ? (
              <WateringFeedingPanel
                beds={beds}
                plants={plants}
                tasks={tasks}
                journal={journal}
                weather={weather}
                microclimateOffset={microclimateProfile?.averageNightOffset ?? 0}
                dailyForecast={dailyForecast}
                soilType={(settings.soilType as SoilType) || 'loam'}
                todayIso={tallinnToday.isoDate}
                language={language}
                onSelectSoilType={(nextSoil) =>
                  updateSettings(
                    settings.locationName,
                    settings.lat,
                    settings.lng,
                    settings.springFrostDate,
                    settings.autumnFrostDate,
                    settings.themeMode,
                    nextSoil
                  )
                }
                onAddTasksBatch={addTasksBatch}
              />
            ) : careSubMode === 'orchard' ? (
              <OrchardPerennialCarePanel
                beds={beds}
                yardEntities={yardPlan?.entities || []}
                tasks={tasks}
                currentMonth={tallinnToday.month}
                currentYear={tallinnToday.year}
                language={language}
                onAddTasksBatch={addTasksBatch}
              />
            ) : (
              <SoilCompostCarePanel
                beds={beds}
                plants={plants}
                yardEntities={yardPlan?.entities || []}
                tasks={tasks}
                region={settings.nordicRegion}
                todayIso={tallinnToday.isoDate}
                currentMonth={tallinnToday.month}
                currentYear={tallinnToday.year}
                language={language}
                onAddTasksBatch={addTasksBatch}
              />
            )}
          </Suspense>
        </div>
      ) : viewMode === 'seeds' ? (
        <div data-testid="calendar_seed_shopping_view">
          <Suspense fallback={<CalendarPanelFallback />}>
            <SeedTransplantShoppingPanel
              allBeds={beds}
              allPlants={plants}
              growingCycles={growingCycles}
              language={language}
              defaultScope="yard"
              showScopeToggle={false}
              initialTab={seedFocusRequest?.tab || 'ledger'}
              tabRequestNonce={seedFocusRequest?.nonce}
              headingLevel={2}
              onPlantInBed={onPlantInBed}
              onOpenGrowingCycles={() => setViewMode('cycles')}
            />
          </Suspense>
        </div>
      ) : filteredTimelines.length === 0 ? (
        <EmptyState
          illustration={<CalendarEmptyIllustration />}
          title={
            ganttScope === 'beds' && plantedBedRows.length === 0
              ? language === 'en'
                ? 'No planted bed crops yet'
                : 'Peenardesse pole veel taimi paigutatud'
              : language === 'en'
                ? 'No calendar timelines match'
                : 'Külvikalendri tulemusi ei leitud'
          }
          description={
            ganttScope === 'beds' && plantedBedRows.length === 0
              ? language === 'en'
                ? 'Switch to All Catalog or place crops in your garden beds to view bed-adjusted timelines.'
                : 'Lülitu kogu kataloogile või lisa taimi oma peenardesse, et näha kattega kohandatud ajatelge.'
              : language === 'en'
                ? 'Try adjusting your search query or seasonal filter.'
                : 'Ükski taim ei vasta valitud otsingule või filtritele.'
          }
          actionLabel={
            ganttScope === 'beds' && plantedBedRows.length === 0
              ? language === 'en'
                ? 'Show all catalog'
                : 'Näita kogu kataloogi'
              : language === 'en'
                ? 'Reset search'
                : 'Tühjenda otsing'
          }
          onAction={() => {
            if (ganttScope === 'beds' && plantedBedRows.length === 0) {
              setGanttScope('all');
            } else {
              setSearchQuery('');
              setSelectedCategory('all');
              setSelectedFrostFilter('all');
              setMonthWindow('all');
            }
          }}
          testId="calendar-empty-state"
        />
      ) : (
        <>
          {/* VIEW 1: GANTT VISUAL TIMELINE */}
          {viewMode === 'gantt' && (
            <CalendarGanttView
              filteredTimelines={filteredTimelines}
              monthNames={monthNames}
              monthWindow={monthWindow}
              activeFocusMonthIdx={activeFocusMonthIdx}
              currentMonthIdx={currentMonthIdx}
              language={language}
              springFrostDate={settings.springFrostDate}
              autumnFrostDate={settings.autumnFrostDate}
              springFrostPct={springFrostPct}
              autumnFrostPct={autumnFrostPct}
              todayPct={todayPct}
              forecast7DaysPct={forecast7DaysPct}
              lowestNightTemp={lowestNightTemp}
              hasSevereFrost={hasSevereFrost}
              hasLightFrost={hasLightFrost}
              rowNextMilestoneMap={rowNextMilestoneMap}
              syncedMilestoneKeys={syncedMilestoneKeys}
              onInspectPlant={setInspectingPlant}
              onScheduleRow={handleScheduleGanttRow}
            />
          )}

          {/* VIEW 2: ZERO-PILL, SCHEDULE-READY CARDS LIST */}
          {viewMode === 'cards' && (
            <CalendarCardsView
              filteredTimelines={filteredTimelines}
              language={language}
              hasSevereFrost={hasSevereFrost}
              rowNextMilestoneMap={rowNextMilestoneMap}
              syncedMilestoneKeys={syncedMilestoneKeys}
              onInspectPlant={setInspectingPlant}
              onScheduleRow={handleScheduleGanttRow}
            />
          )}
        </>
      )}

      {/* Plant Details Dialog */}
      {inspectingPlant && (
        <Suspense fallback={null}>
          <PlantDetailDialog plant={inspectingPlant} onDismiss={() => setInspectingPlant(null)} />
        </Suspense>
      )}

      {/* Seasonal Sowing Print & Export Dialog */}
      {showPrintDialog && (
        <Suspense fallback={null}>
          <SeasonalSowingPrintDialog
            isOpen={showPrintDialog}
            onClose={() => setShowPrintDialog(false)}
            plants={plants}
            beds={beds}
            language={language}
          />
        </Suspense>
      )}
    </div>
  );
};
