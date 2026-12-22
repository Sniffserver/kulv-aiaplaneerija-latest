import React, { Suspense, useState, useMemo, useEffect } from 'react';
import { useGarden } from '../context/GardenContext';
import { PlantingCalendar, PlantTimeline } from '../logic/plantingCalendar';
import { lazyWithRetry } from '../lib/lazyWithRetry';
import type { SeedPlannerTab } from '../components/garden/bed-designer/SeedTransplantShoppingPanel';
import { SoilType } from '../logic/irrigationAdvisor';
import { GardenBed, Plant } from '../types';
import { formatEtDecimal } from '../i18n/estonianGrammar';
import { CalendarUpcomingTasksPanel } from '../components/calendar/CalendarUpcomingTasksPanel';
import { GrowingCyclesPanel } from '../components/calendar/GrowingCyclesPanel';
import { useTablistNavigation } from '../hooks/useTablistNavigation';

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
  getCoverLabel,
  milestoneToTaskPayload
} from '../logic/plantingTimelineScheduler';
import { getProvenanceAssumption, getProvenanceLabel, NORDIC_PROVENANCE } from '../logic/nordicProvenance';
import {
  CalendarRange,
  LayoutGrid,
  ListChecks,
  Plus,
  Search,
  Filter,
  Info,
  Calendar as CalendarIcon,
  Snowflake,
  Sun,
  Sprout,
  CheckCircle2,
  RefreshCw,
  AlertTriangle,
  ShieldAlert,
  ShieldCheck,
  CloudSun,
  Droplets,
  FlaskConical,
  Thermometer,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Printer,
  Repeat,
  X
} from 'lucide-react';
import { GddEngine } from '../logic/gddEngine';
import { BotanicalPlantIcon } from '../components/icons/BotanicalPlantIcon';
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

const MONTH_NAMES_ET = ['Jaan', 'Veebr', 'Märts', 'Apr', 'Mai', 'Juuni', 'Juuli', 'Aug', 'Sept', 'Okt', 'Nov', 'Dets'];
const MONTH_NAMES_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const DAYS_IN_MONTHS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

function dateToDayOfYear(dateStr: string): number {
  if (!dateStr) return 0;
  const parts = dateStr.split('-').map(Number);
  const m = parts.length === 3 ? parts[1] : parts[0] || 1;
  const d = parts.length === 3 ? parts[2] : parts[1] || 1;

  let total = 0;
  for (let i = 0; i < m - 1; i++) {
    total += DAYS_IN_MONTHS[i] || 30;
  }
  return total + d;
}

function dayToPercent(day: number): number {
  return Math.min(100, Math.max(0, (day / 365) * 100));
}

function formatDateDisplay(dateStr: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    return `${parts[2]}.${parts[1]}`;
  }
  return `${parts[1]}.${parts[0]}`;
}

const isPlantColdHardy = (plant: Plant): boolean => {
  const hardyIds = [
    'porgand',
    'hernes',
    'redis',
    'spinat',
    'lehtpeet',
    'lehtkapsas',
    'sibul',
    'till',
    'küüslauk',
    'pastinaak',
    'naeris'
  ];
  if (hardyIds.some((id) => plant.id.toLowerCase().includes(id))) return true;
  if (
    plant.family.includes('Sarikalised') ||
    plant.family.includes('Rebasheinalised') ||
    plant.family.includes('Lauklised') ||
    plant.family.includes('Ristõielised')
  ) {
    return true;
  }
  return plant.weeksAfterFrostPlantOut == null || plant.weeksAfterFrostPlantOut <= 0;
};

const isPlantWarmDemanding = (plant: Plant): boolean => {
  const tenderIds = [
    'tomat',
    'kurk',
    'basiilik',
    'suvikõrvits',
    'kõrvits',
    'paprika',
    'melon',
    'arbuus',
    'baklažaan',
    'uba'
  ];
  if (tenderIds.some((id) => plant.id.toLowerCase().includes(id))) return true;
  if (plant.family.includes('Maavitsalised') || plant.family.includes('Kõrvitsalised')) return true;
  return plant.weeksAfterFrostPlantOut != null && plant.weeksAfterFrostPlantOut > 0;
};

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
}

interface TimelineRowEntry {
  rowKey: string;
  timeline: PlantTimeline;
  bedId: string | null;
  bedName: string | null;
  coverType: GardenBed['coverType'];
}

export const CalendarScreen: React.FC<CalendarScreenProps> = ({
  seedFocusRequest,
  weeklyFocusRequest,
  careFocusRequest,
  sampleGardenMode = false
}) => {
  const {
    plants = [],
    beds = [],
    tasks = [],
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
    correctGrowingCycleStageDate,
    resowGrowingCycle,
    closeGrowingCycle,
    deleteGrowingCycle,
    copyGrowingCyclesToNextYear,
    lastUsedBedId
  } = useGarden();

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
  const dailyForecast = weather.dailyForecast || [];
  const lowestNightTemp =
    weather.lowestUpcomingNightTemp ??
    (dailyForecast.length > 0 ? Math.min(...dailyForecast.map((d) => d.tempMin)) : weather.tempMin);
  const severeFrostDays = dailyForecast.filter((d) => d.tempMin <= 0);
  const lightFrostDays = dailyForecast.filter((d) => d.tempMin > 0 && d.tempMin <= 3);
  const hasSevereFrost = severeFrostDays.length > 0;
  const hasLightFrost = lightFrostDays.length > 0;
  const totalRain7Days = dailyForecast.reduce((acc, d) => acc + (d.precipitationSum || 0), 0);

  const selectedDay = selectedForecastDayIndex !== null ? dailyForecast[selectedForecastDayIndex] : null;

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
            comfortPrefs.calmFocusMode ? '' : 'lg:grid-cols-12 lg:items-center'
          }`}
        >
          <div
            className={`min-w-0 flex flex-col gap-2.5 sm:gap-3.5 ${
              comfortPrefs.calmFocusMode ? 'w-full' : 'lg:col-span-8'
            }`}
          >
            <div className="min-w-0">
              <h1
                data-testid="calendar_screen_title"
                className="font-serif-display text-balance text-2xl sm:text-[26px] font-bold tracking-tight text-[var(--kulv-text,#2A2E24)] m-0"
              >
                {language === 'en'
                  ? 'Nordic Sowing Calendar & 7-Day Forecast'
                  : 'Põhjamaine külvikalender ja 7 päeva ilm'}
              </h1>
              <p className="text-xs sm:text-[13px] text-[var(--kulv-text-muted,#5F675A)] mt-1 mb-0 max-w-2xl leading-relaxed">
                {language === 'en'
                  ? `Frost-adjusted sowing schedule (last spring frost ${settings.springFrostDate}) with live 7-day frost radar.`
                  : `Külviajad kevadise öökülmapiiri (${settings.springFrostDate}) ja 7 päeva öökülmaradari järgi.`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setShowPrintDialog(true)}
                data-testid="open_sowing_print_dialog_btn"
                className="kulv-spring-press min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)]"
              >
                <Printer size={15} aria-hidden="true" />
                <span>{language === 'en' ? 'Print Schedule & CSV' : 'Prindi külvikava või CSV'}</span>
              </button>
            </div>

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
          </div>

          {!comfortPrefs.calmFocusMode && (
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

      {/* CALM WEATHER & FROST RADAR SUMMARY + EXPANDABLE 7-DAY DRAWER */}
      <section
        data-testid="weather_calendar_section"
        className="kulv-organic-enter rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] p-3 sm:p-4 flex flex-col gap-2.5 sm:gap-3.5"
      >
        {/* Always-Visible Compact Summary Bar */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                hasSevereFrost
                  ? 'bg-[var(--kulv-accent-soft,#F3D8C2)] text-[var(--kulv-danger-text,#8C1D18)]'
                  : hasLightFrost
                    ? 'bg-[var(--kulv-accent-soft,#F3D8C2)] text-[var(--kulv-accent-strong,#8F3E14)]'
                    : 'bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)]'
              }`}
              aria-hidden="true"
            >
              {hasSevereFrost ? (
                <ShieldAlert size={18} />
              ) : hasLightFrost ? (
                <AlertTriangle size={18} />
              ) : (
                <CloudSun size={18} />
              )}
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
                <span>
                  {isEn
                    ? '7-Day Weather Forecast & Frost Radar'
                    : '7 päeva ilmaprognoos ja öökülmaradar'}
                </span>
                <span aria-hidden="true" className="text-[var(--kulv-border,#C9BFA9)] font-normal">
                  ·
                </span>
                <span
                  className={
                    hasSevereFrost
                      ? 'text-[var(--kulv-danger-text,#8C1D18)]'
                      : hasLightFrost
                        ? 'text-[var(--kulv-accent-strong,#8F3E14)]'
                        : 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                  }
                >
                  {hasSevereFrost
                    ? isEn
                      ? `Night frost risk (${severeFrostDays[0]?.dayName} ${severeFrostDays[0]?.tempMin}°C)`
                      : `Öökülmaoht (${severeFrostDays[0]?.dayName} ${severeFrostDays[0]?.tempMin}°C)`
                    : hasLightFrost
                      ? isEn
                        ? `Light ground frost possible (+1..+3°C)`
                        : `Hallaoht maapinnal (+1..+3°C)`
                      : isEn
                        ? `Frost-free week (+${lowestNightTemp}°C min)`
                        : `Öökülmavaba nädal (+${lowestNightTemp}°C min)`}
                </span>
              </div>

              {/* Quiet inline Today & Tomorrow glance */}
              {dailyForecast.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-[var(--kulv-text-muted,#5F675A)] mt-0.5">
                  {dailyForecast.slice(0, 2).map((day, i) => (
                    <React.Fragment key={day.date}>
                      {i > 0 && (
                        <span aria-hidden="true" className="text-[var(--kulv-border,#C9BFA9)]">
                          ·
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <span aria-hidden="true">{day.icon}</span>
                        <span className="font-sans font-semibold text-[var(--kulv-text,#2A2E24)]">
                          {day.dayName}
                        </span>
                        <span>
                          {day.tempMax}°/{day.tempMin}°
                        </span>
                      </span>
                    </React.Fragment>
                  ))}
                  <span aria-hidden="true" className="text-[var(--kulv-border,#C9BFA9)]">
                    ·
                  </span>
                  <span className="font-mono tabular-nums">
                    {weather.locationName} ·{' '}
                    {isEn ? `${totalRain7Days.toFixed(1)} mm / 7d` : `${formatEtDecimal(totalRain7Days, 1)} mm / 7p`}
                  </span>
                  <span aria-hidden="true" className="text-[var(--kulv-border,#C9BFA9)]">
                    ·
                  </span>
                  <span className="text-[11px]">
                    {weather.isLive
                      ? isEn
                        ? 'Live Open-Meteo'
                        : 'Open-Meteo'
                      : isEn
                        ? 'Local fallback'
                        : 'Kohalik prognoos'}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={() => refreshWeather(true)}
              disabled={isWeatherLoading}
              title={isEn ? 'Refresh 7-day forecast' : 'Värskenda 7-päevast prognoosi'}
              aria-label={isEn ? 'Refresh 7-day forecast' : 'Värskenda 7-päevast prognoosi'}
              className="kulv-spring-press min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)] disabled:opacity-60"
            >
              <RefreshCw
                size={13}
                aria-hidden="true"
                className={isWeatherLoading ? 'animate-spin' : ''}
              />
              <span>{isEn ? 'Refresh' : 'Värskenda'}</span>
            </button>

            <button
              type="button"
              data-testid="calendar_weather_drawer_toggle"
              aria-expanded={showForecastDetails}
              aria-label={
                showForecastDetails
                  ? isEn
                    ? 'Hide 7-day forecast details'
                    : 'Peida 7-päevane prognoos'
                  : isEn
                    ? 'Show 7-day forecast and GDD details'
                    : 'Näita 7-päevast prognoosi ja soojussummat'
              }
              onClick={() => setShowForecastDetails((prev) => !prev)}
              className="kulv-spring-press min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)]"
            >
              <span>
                {showForecastDetails
                  ? isEn
                    ? 'Hide 7-day forecast'
                    : 'Peida 7 päeva prognoos'
                  : isEn
                    ? '7-day forecast & GDD'
                    : '7 päeva prognoos ja soojussumma'}
              </span>
              {showForecastDetails ? (
                <ChevronUp size={15} aria-hidden="true" />
              ) : (
                <ChevronDown size={15} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Severe Frost Emergency Banner (always visible when <= 0°C so urgent advice is never hidden) */}
        {hasSevereFrost && (
          <div className="rounded-xl border border-[var(--kulv-danger,#B85C33)]/50 bg-[var(--kulv-accent-soft,#F3D8C2)]/35 p-3 px-3.5 text-xs text-[var(--kulv-text,#2A2E24)] leading-relaxed">
            <strong className="text-[var(--kulv-danger-text,#8C1D18)]">
              {isEn ? 'Frost sowing advice:' : 'Öökülma külvisoovitus:'}
            </strong>{' '}
            {isEn
              ? 'Hold off planting heat-loving crops outdoors (tomato, cucumber, squash, basil, pepper). Close greenhouse vents in the evening and cover emerging beds with double fleece.'
              : 'Ära istuta avamaale soojust armastavaid taimi (tomat, kurk, kõrvits, basiilik, paprika). Sulge kindlasti kasvuhoone uksed ja luugid õhtul ning kata tärkavad varajased peenrad kahekordse kattelooriga.'}
          </div>
        )}

        {/* EXPANDABLE 7-DAY FORECAST, GDD & ACTIONABLE ADVICE DRAWER */}
        {showForecastDetails && (
          <div className="pt-3 border-t border-[var(--kulv-border,#C9BFA9)]/70 flex flex-col gap-3.5">
            {/* Calm Advice Note (Light Frost or Mild Week) */}
            {!hasSevereFrost && (
              <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 p-3 px-3.5 flex items-start gap-2.5 text-xs leading-relaxed text-[var(--kulv-text,#2A2E24)]">
                {hasLightFrost ? (
                  <AlertTriangle
                    size={16}
                    className="text-[var(--kulv-accent-strong,#8F3E14)] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                ) : (
                  <ShieldCheck
                    size={16}
                    className="text-[var(--kulv-primary,#4F6B45)] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                )}
                <div>
                  <strong className="font-semibold">
                    {isEn ? 'Sowing advice:' : 'Külvisoovitus:'}
                  </strong>{' '}
                  {hasLightFrost
                    ? isEn
                      ? `Light ground frost possible (${lightFrostDays.map((d) => `${d.dayName} ${d.tempMin}°C`).join(', ')}). Hardy crops (peas, carrots, radish, chard) tolerate it well; tender seedlings need fleece protection.`
                      : `Maapinna lähedal võib tekkida kerge halla (${lightFrostDays.map((d) => `${d.dayName} ${d.tempMin}°C`).join(', ')}). Külmakindlad taimed saavad hakkama; õrnemad istikud vajavad katteloori.`
                    : isEn
                      ? 'The next 7 nights stay mild. Great window for hardening off seedlings outdoors and direct-sowing cool-season crops.'
                      : 'Järgmised 7 ööd püsivad soodsalt soojad. Hea aeg taimede karastamiseks õues ja jahedamate taimede avamaale viimiseks.'}
                </div>
              </div>
            )}

            {/* 7-DAY HORIZONTAL FORECAST STRIP */}
            {dailyForecast.length > 0 && (
              <div>
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                  {dailyForecast.map((day, idx) => {
                    const isSelected = selectedForecastDayIndex === idx;
                    const isFreezing = day.tempMin <= 0;
                    const isChilly = day.tempMin > 0 && day.tempMin <= 3;

                    return (
                      <button
                        key={day.date}
                        type="button"
                        onClick={() => setSelectedForecastDayIndex(isSelected ? null : idx)}
                        className={`flex flex-col items-center gap-1 p-2.5 rounded-xl border text-center cursor-pointer transition-colors ${
                          isSelected
                            ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-surface-muted,#EFE6D4)] ring-1 ring-[var(--kulv-primary,#4F6B45)]'
                            : isFreezing
                              ? 'border-[var(--kulv-danger,#B85C33)]/55 bg-[var(--kulv-accent-soft,#F3D8C2)]/25 hover:border-[var(--kulv-danger,#B85C33)]'
                              : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)]'
                        }`}
                      >
                        <div className="text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                          {day.dayName}
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                          {formatDateDisplay(day.date)}
                        </div>
                        <div className="text-xl my-0.5" aria-hidden="true">
                          {day.icon}
                        </div>
                        <div className="flex items-center gap-1.5 font-mono tabular-nums">
                          <span className="text-[13px] font-bold text-[var(--kulv-text,#2A2E24)]">
                            {day.tempMax}°
                          </span>
                          <span
                            className={`text-xs font-semibold ${
                              isFreezing
                                ? 'text-[var(--kulv-danger-text,#8C1D18)]'
                                : isChilly
                                  ? 'text-[var(--kulv-accent-strong,#8F3E14)]'
                                  : 'text-[var(--kulv-text-muted,#5F675A)]'
                            }`}
                          >
                            {day.tempMin}°
                          </span>
                        </div>

                        {/* Unboxed night status label (zero-pill discipline) */}
                        <span
                          className={`text-[11px] font-semibold ${
                            isFreezing
                              ? 'text-[var(--kulv-danger-text,#8C1D18)]'
                              : isChilly
                                ? 'text-[var(--kulv-accent-strong,#8F3E14)]'
                                : 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                          }`}
                        >
                          {isFreezing
                            ? isEn
                              ? 'Frost'
                              : 'Öökülm'
                            : isChilly
                              ? isEn
                                ? 'Chilly'
                                : 'Hallaoht'
                              : isEn
                                ? 'Safe'
                                : 'Ohutu'}
                        </span>

                        <span className="text-[10.5px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                          {day.precipitationProbability !== undefined && day.precipitationProbability > 20
                            ? `${day.precipitationProbability}%`
                            : `${day.precipitationSum} mm`}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Selected Day Actionable Advice Drawer */}
                {selectedDay && (
                  <div className="mt-3 rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)] border border-[var(--kulv-border,#C9BFA9)] p-3.5 flex flex-col gap-1.5 text-xs">
                    <div className="flex flex-wrap justify-between items-center gap-2">
                      <span className="font-bold text-[var(--kulv-text,#2A2E24)]">
                        {selectedDay.dayName} ({formatDateDisplay(selectedDay.date)}){' '}
                        {isEn ? 'garden conditions' : 'ilmastikutingimused aias'}
                      </span>
                      <span className="font-semibold text-[var(--kulv-primary,#4F6B45)]">
                        {selectedDay.weatherDescription}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[var(--kulv-text,#2A2E24)] font-mono tabular-nums">
                      <span>
                        <strong className="font-sans">{isEn ? 'Temp:' : 'Temp:'}</strong>{' '}
                        {selectedDay.tempMax}°C / {selectedDay.tempMin}°C
                        {selectedDay.apparentTempMin != null &&
                          (isEn
                            ? ` (feels ${selectedDay.apparentTempMin}°C)`
                            : ` (tajutav ${selectedDay.apparentTempMin}°C)`)}
                      </span>
                      <span>
                        <strong className="font-sans">{isEn ? 'Rain:' : 'Sademed:'}</strong>{' '}
                        {selectedDay.precipitationSum} mm
                        {selectedDay.precipitationProbability
                          ? ` (${selectedDay.precipitationProbability}%)`
                          : ''}
                      </span>
                    </div>
                    <div className="text-[var(--kulv-text,#2A2E24)] leading-relaxed mt-0.5">
                      <strong>{isEn ? 'Garden advice:' : 'Aiatööde soovitus:'}</strong>{' '}
                      {selectedDay.tempMin <= 0 ? (
                        <span className="text-[var(--kulv-danger-text,#8C1D18)]">
                          {isEn
                            ? 'Frost danger! Hold off on transplanting warm-season crops. Cover early outdoor beds and close greenhouse doors.'
                            : 'Öökülmaoht! Ära istuta välja soojanõudlikke taimi. Kata avamaa varajased saagid ja sulge kasvuhoone uksed.'}
                        </span>
                      ) : selectedDay.tempMin <= 3 ? (
                        <span className="text-[var(--kulv-accent-strong,#8F3E14)]">
                          {isEn
                            ? 'Chilly night with ground-frost risk. Cold-hardy roots and peas are safe to sow; protect tender seedlings with fleece.'
                            : 'Jahe öö ja hallaoht maapinnal. Külmakindlad juurikad ja herned sobivad külvamiseks, õrnad istikud kata kattelooriga.'}
                        </span>
                      ) : selectedDay.precipitationSum > 5 ? (
                        <span className="text-[var(--kulv-info-text,#0F556D)]">
                          {isEn
                            ? 'Notable rainfall expected. Great day for rainwater harvesting and indoor starts; bed soil may be too wet to work.'
                            : 'Märgatav vihmasadu. Hea päev vihmavee kogumiseks ja toas ettekasvatuseks; peenramuld võib olla töötlemiseks liiga märg.'}
                        </span>
                      ) : (
                        <span className="text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                          {isEn
                            ? 'Favorable gardening conditions! Ideal for bed prep, weeding, and hardening off seedlings.'
                            : 'Väga soodsad aiatööde tingimused! Sobib peenarde harimiseks, rohimiseks ja istikute karastamiseks.'}
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* GDD Thermal Energy Sum & Microclimate Provenance Strip */}
            <div
              data-testid="calendar_gdd_strip"
              className="flex flex-col gap-1.5 rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)]/65 border border-[var(--kulv-border,#C9BFA9)] p-3 text-xs"
            >
              <div className="flex flex-wrap justify-between items-center gap-2">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <span className="font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] inline-flex items-center gap-1">
                    <Sparkles size={13} aria-hidden="true" />
                    <span>{isEn ? '7d GDD:' : '7p soojussumma (GDD):'}</span>
                  </span>
                  <span className="font-mono tabular-nums">
                    {isEn ? 'Cool (5°C):' : 'Jahe (5°C):'} <strong>+{gddEvaluation.modifiedGdd5} °d</strong>
                  </span>
                  <span aria-hidden="true" className="text-[var(--kulv-border,#C9BFA9)]">
                    ·
                  </span>
                  <span className="font-mono tabular-nums">
                    {isEn ? 'Warm (10°C):' : 'Soe (10°C):'} <strong>+{gddEvaluation.modifiedGdd10} °d</strong>
                  </span>
                  <span aria-hidden="true" className="text-[var(--kulv-border,#C9BFA9)]">
                    ·
                  </span>
                  <span className="font-mono tabular-nums">
                    {isEn ? 'Local night min:' : 'Kohandatud öömin:'}{' '}
                    <strong>
                      {lowestNightTemp + (microclimateProfile?.averageNightOffset ?? 0) > 0 ? '+' : ''}
                      {isEn
                        ? (lowestNightTemp + (microclimateProfile?.averageNightOffset ?? 0)).toFixed(1)
                        : formatEtDecimal(lowestNightTemp + (microclimateProfile?.averageNightOffset ?? 0), 1)}
                      °C
                    </strong>
                  </span>
                </div>
                <span className="text-[var(--kulv-text-muted,#5F675A)] italic">
                  {isEn ? gddEvaluation.summaryEn : gddEvaluation.summary}
                </span>
              </div>

              <div
                data-testid="calendar_climate_provenance"
                className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] border-t border-[var(--kulv-border,#C9BFA9)]/70 pt-1.5 flex flex-wrap gap-x-2 gap-y-0.5"
              >
                <strong className="text-[var(--kulv-text,#2A2E24)]">
                  {getProvenanceLabel(gddEvaluation.provenance, isEn ? 'en' : 'et')}
                </strong>
                <span aria-hidden="true">·</span>
                <span>
                  {getProvenanceLabel(
                    NORDIC_PROVENANCE.microclimateCalibration(
                      microclimateProfile?.samplesCount ?? 0,
                      microclimateProfile?.averageNightOffset ?? 0
                    ),
                    isEn ? 'en' : 'et'
                  )}
                </span>
                <span aria-hidden="true">·</span>
                <span>{getProvenanceAssumption(gddEvaluation.provenance, isEn ? 'en' : 'et')}</span>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Upcoming Tasks List ("Järgmised tööd") alongside the calendar grid/timeline */}
      {(viewMode === 'gantt' || viewMode === 'weekly') && (
        <CalendarUpcomingTasksPanel
          tasks={tasks}
          beds={beds}
          language={isEn ? 'en' : 'et'}
          onToggleTask={toggleTask}
          onUpdateTaskReminder={updateTaskReminder}
        />
      )}

      {/* Active This Month Focus Strip & Calm Filter Bar (Gantt & Cards views) */}
      {(viewMode === 'gantt' || viewMode === 'cards') && (
        <>
          <section
            data-testid="calendar_monthly_focus_strip"
            aria-label={isEn ? 'Monthly sowing focus' : 'Kuu külvifookus'}
            className="rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
          >
            <div className="min-w-0 flex flex-col gap-0.5">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <h2 className="m-0 text-sm font-bold text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5">
                  <CalendarIcon size={15} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
                  <span>
                    {isEn
                      ? `Active in ${activeFocusMonthFull}`
                      : `Aktiivne: ${activeFocusMonthFull}`}
                  </span>
                </h2>
                <span className="font-mono text-xs font-semibold tabular-nums text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                  · {monthlySummary.totalActiveCount}{' '}
                  {isEn
                    ? monthlySummary.totalActiveCount === 1
                      ? 'crop'
                      : 'crops'
                    : monthlySummary.totalActiveCount === 1
                      ? 'taim'
                      : 'taime'}
                </span>
              </div>
              <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)] tabular-nums">
                <span>
                  {isEn ? 'Indoor start' : 'Ettekülv'}{' '}
                  <strong className="font-mono text-[var(--kulv-text,#2A2E24)]">{monthlySummary.indoorCount}</strong>
                </span>
                <span aria-hidden="true"> · </span>
                <span>
                  {isEn ? 'Outdoor / greenhouse' : 'Istutus / otsekülv'}{' '}
                  <strong className="font-mono text-[var(--kulv-text,#2A2E24)]">{monthlySummary.outdoorCount}</strong>
                </span>
                <span aria-hidden="true"> · </span>
                <span>
                  {isEn ? 'Harvest' : 'Saak'}{' '}
                  <strong className="font-mono text-[var(--kulv-text,#2A2E24)]">{monthlySummary.harvestCount}</strong>
                </span>
              </p>
            </div>

            <div
              role="group"
              aria-label={isEn ? 'Filter calendar by month window' : 'Filtreeri kalendrit kuu järgi'}
              className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)] border border-[var(--kulv-border,#C9BFA9)] self-start lg:self-auto"
            >
              <button
                type="button"
                data-testid="calendar_window_all"
                aria-pressed={monthWindow === 'all'}
                onClick={() => setMonthWindow('all')}
                className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer border-0 transition-colors ${
                  monthWindow === 'all'
                    ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                    : 'bg-transparent text-[var(--kulv-text,#2A2E24)] hover:text-[var(--kulv-primary,#4F6B45)]'
                }`}
              >
                {isEn ? 'Full year' : 'Terve aasta'}
              </button>
              <button
                type="button"
                data-testid="calendar_window_this_month"
                aria-pressed={monthWindow === 'this_month'}
                onClick={() => setMonthWindow('this_month')}
                className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer border-0 transition-colors ${
                  monthWindow === 'this_month'
                    ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                    : 'bg-transparent text-[var(--kulv-text,#2A2E24)] hover:text-[var(--kulv-primary,#4F6B45)]'
                }`}
              >
                {isEn ? `This month (${thisMonthShort})` : `See kuu (${thisMonthShort})`}
              </button>
              <button
                type="button"
                data-testid="calendar_window_next_month"
                aria-pressed={monthWindow === 'next_month'}
                onClick={() => setMonthWindow('next_month')}
                className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer border-0 transition-colors ${
                  monthWindow === 'next_month'
                    ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                    : 'bg-transparent text-[var(--kulv-text,#2A2E24)] hover:text-[var(--kulv-primary,#4F6B45)]'
                }`}
              >
                {isEn ? `Next month (${nextMonthShort})` : `Järgmine kuu (${nextMonthShort})`}
              </button>
            </div>
          </section>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] p-3">
            {/* Scope Switcher: All Catalog vs My Planted Beds */}
            <div
              role="group"
              aria-label={isEn ? 'Timeline crop scope' : 'Ajatelje taimede ulatus'}
              className="inline-flex items-center p-0.5 rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)] border border-[var(--kulv-border,#C9BFA9)] self-start"
            >
              <button
                type="button"
                data-testid="gantt_scope_all_btn"
                aria-pressed={ganttScope === 'all'}
                onClick={() => setGanttScope('all')}
                className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer border-0 transition-colors ${
                  ganttScope === 'all'
                    ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                    : 'bg-transparent text-[var(--kulv-text,#2A2E24)] hover:text-[var(--kulv-primary,#4F6B45)]'
                }`}
              >
                {isEn ? 'All Catalog' : 'Kogu kataloog'}
              </button>
              <button
                type="button"
                data-testid="gantt_scope_beds_btn"
                aria-pressed={ganttScope === 'beds'}
                onClick={() => setGanttScope('beds')}
                className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer border-0 transition-colors ${
                  ganttScope === 'beds'
                    ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                    : 'bg-transparent text-[var(--kulv-text,#2A2E24)] hover:text-[var(--kulv-primary,#4F6B45)]'
                }`}
              >
                {isEn
                  ? `My Planted Beds (${plantedBedRows.length})`
                  : `Minu peenrad (${plantedBedRows.length})`}
              </button>
            </div>

            {/* Search + Quiet Frost Hardiness Select */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1 md:justify-end">
              <div className="relative flex-1 sm:max-w-xs">
                <Search
                  size={15}
                  aria-hidden="true"
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--kulv-text-muted,#5F675A)] pointer-events-none"
                />
                <input
                  type="text"
                  data-testid="calendar_search_input"
                  aria-label={isEn ? 'Search crop or family' : 'Otsi taime või sugukonda'}
                  placeholder={isEn ? 'Search crop or family...' : 'Otsi taime või sugukonda...'}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full min-h-[44px] pl-9 pr-11 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] text-xs sm:text-[13px]"
                />
                {searchQuery.length > 0 && (
                  <button
                    type="button"
                    data-testid="calendar_search_clear_btn"
                    onClick={() => setSearchQuery('')}
                    aria-label={isEn ? 'Clear search' : 'Tühjenda otsing'}
                    className="absolute right-0 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center bg-transparent border-0 text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] cursor-pointer"
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 px-3 min-h-[44px]">
                <Filter
                  size={14}
                  className="text-[var(--kulv-text-muted,#5F675A)] shrink-0"
                  aria-hidden="true"
                />
                <select
                  aria-label={isEn ? 'Filter by frost hardiness' : 'Filtreeri külmakindluse järgi'}
                  value={selectedFrostFilter}
                  onChange={(e) =>
                    setSelectedFrostFilter(
                      e.target.value as 'all' | 'safe_now' | 'fleece_needed' | 'warm_only'
                    )
                  }
                  className="bg-transparent border-0 outline-none text-xs font-semibold text-[var(--kulv-text,#2A2E24)] cursor-pointer min-h-[44px] py-2"
                >
                  <option value="all">{isEn ? 'All hardiness' : 'Kõik taimed'}</option>
                  <option value="safe_now">
                    {isEn ? 'Hardy (safe now)' : 'Külmakindlad (ohutu külvata)'}
                  </option>
                  <option value="fleece_needed">
                    {isEn ? 'Greenhouse / Fleece' : 'Kasvuhoone / katteloor'}
                  </option>
                  <option value="warm_only">
                    {isEn ? 'Frost-tender' : 'Öökülmatundlikud'}
                  </option>
                </select>
              </div>
            </div>
          </div>

          {ganttScheduleNotice && (
            <div
              role="status"
              aria-live="polite"
              data-testid="gantt_schedule_notice"
              className="rounded-xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-primary,#4F6B45)] p-3 px-4 flex flex-wrap justify-between items-center gap-2.5 text-xs font-semibold text-[var(--kulv-text,#2A2E24)]"
            >
              <span className="inline-flex items-center gap-2">
                <CheckCircle2
                  size={16}
                  className="text-[var(--kulv-primary,#4F6B45)] shrink-0"
                  aria-hidden="true"
                />
                <span>{ganttScheduleNotice}</span>
              </span>
              <button
                type="button"
                onClick={() => setViewMode('weekly')}
                className="min-h-[44px] px-3 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold cursor-pointer whitespace-nowrap hover:border-[var(--kulv-primary,#4F6B45)] transition-colors"
              >
                {isEn ? 'Open Weekly Tasks' : 'Ava nädala tööd'}
              </button>
            </div>
          )}

          {/* Quiet Unboxed Legend & Frost Markers */}
          <div className="flex flex-wrap justify-between items-center gap-3 px-1 text-xs text-[var(--kulv-text-muted,#5F675A)]">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <span className="inline-flex items-center gap-1.5 font-medium text-[var(--kulv-text,#2A2E24)]">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#2E5A36] dark:bg-[#6E9C6B]" aria-hidden="true" />
                <span>{isEn ? 'Indoor start' : 'Külv toas'}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-[var(--kulv-text,#2A2E24)]">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#70856A] dark:bg-[#95AE8D]" aria-hidden="true" />
                <span>{isEn ? 'Greenhouse' : 'Kasvuhoone'}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-[var(--kulv-text,#2A2E24)]">
                <span
                  className="w-2.5 h-2.5 rounded-xs bg-[var(--kulv-primary,#4F6B45)]"
                  aria-hidden="true"
                />
                <span>{isEn ? 'Outdoor planting' : 'Avamaale istutus'}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-[var(--kulv-text,#2A2E24)]">
                <span
                  className="w-2.5 h-2.5 rounded-xs bg-[var(--kulv-accent,#D97A3D)]"
                  aria-hidden="true"
                />
                <span>{isEn ? 'Harvest' : 'Saagikoristus'}</span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono tabular-nums text-[11px]">
              <span className="inline-flex items-center gap-1">
                <Snowflake size={12} className="text-[#2A6F97] dark:text-[#7ECAE0]" aria-hidden="true" />
                <span className="font-sans">{isEn ? 'Frost-free:' : 'Öökülmavaba:'}</span>
                <strong className="text-[var(--kulv-text,#2A2E24)]">{settings.springFrostDate}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <Snowflake size={12} className="text-[var(--kulv-accent,#D97A3D)]" aria-hidden="true" />
                <span className="font-sans">{isEn ? 'Autumn frost:' : 'Sügiskülm:'}</span>
                <strong className="text-[var(--kulv-text,#2A2E24)]">{settings.autumnFrostDate}</strong>
              </span>
            </div>
          </div>
        </>
      )}

      {/* VIEW 0: GROWING CYCLES & WEEKLY TASK SCHEDULER */}
      {viewMode === 'cycles' ? (
        <GrowingCyclesPanel
          cycles={growingCycles}
          plants={plants}
          beds={beds}
          tasks={tasks}
          todayIso={tallinnToday.isoDate}
          currentYear={tallinnToday.year}
          language={isEn ? 'en' : 'et'}
          sampleGardenMode={sampleGardenMode}
          lastUsedBedId={lastUsedBedId}
          onAddCycle={addGrowingCycle}
          onAdvanceStage={advanceGrowingCycleStage}
          onCorrectStageDate={correctGrowingCycleStageDate}
          onResowCycle={resowGrowingCycle}
          onCloseCycle={closeGrowingCycle}
          onDeleteCycle={deleteGrowingCycle}
          onCopyPlanToNextYear={copyGrowingCyclesToNextYear}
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
              language={language}
              defaultScope="yard"
              showScopeToggle={false}
              initialTab={seedFocusRequest?.tab || 'ledger'}
              tabRequestNonce={seedFocusRequest?.nonce}
              headingLevel={2}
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
            <div
              data-testid="gantt_calendar_view"
              className="kulv-organic-enter rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] overflow-hidden"
            >
              {/* Scrollable Container */}
              <div className="overflow-x-auto w-full">
                <div className="min-w-[880px]">
                  {/* Timeline Month Header */}
                  <div className="grid grid-cols-[216px_repeat(12,minmax(0,1fr))_128px] bg-[var(--kulv-surface-muted,#EFE6D4)] border-b-2 border-[var(--kulv-border,#C9BFA9)] text-[11px] font-bold text-[var(--kulv-text,#2A2E24)] text-center py-2">
                    <div className="text-left pl-3.5">
                      {language === 'en' ? 'Crop & bed' : 'Taim ja peenar'}
                    </div>
                    {monthNames.map((mName, i) => {
                      const isFocused = monthWindow !== 'all' && i === activeFocusMonthIdx;
                      const isCurrent = i === currentMonthIdx;
                      return (
                        <div
                          key={mName}
                          className={`rounded py-0.5 transition-colors ${
                            isFocused
                              ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                              : isCurrent
                                ? 'bg-[var(--kulv-primary,#4F6B45)]/20 text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-text,#EAE6DC)]'
                                : ''
                          }`}
                        >
                          {mName}
                        </div>
                      );
                    })}
                    <div className="text-center pr-2">
                      {isEn ? 'Tasks' : 'Tööd'}
                    </div>
                  </div>

                  {/* Plant Rows */}
                  <div className="flex flex-col">
                    {filteredTimelines.map((entry, idx) => {
                      const { timeline, rowKey, bedName, coverType } = entry;
                      const { plant, indoorSowStart, greenhousePlantStart, outdoorPlantStart, harvestStart } = timeline;

                      // Calculate percentage zones along 365-day year
                      const indoorDay = indoorSowStart ? dateToDayOfYear(indoorSowStart) : null;
                      const ghDay = greenhousePlantStart ? dateToDayOfYear(greenhousePlantStart) : null;
                      const outdoorDay = dateToDayOfYear(outdoorPlantStart);
                      const harvestDay = dateToDayOfYear(harvestStart);
                      const harvestEndDay = Math.min(365, harvestDay + 28);

                      const indoorStartPct = indoorDay ? dayToPercent(indoorDay) : 0;
                      const ghStartPct = ghDay ? dayToPercent(ghDay) : 0;
                      const outdoorStartPct = dayToPercent(outdoorDay);
                      const harvestStartPct = dayToPercent(harvestDay);
                      const harvestEndPct = dayToPercent(harvestEndDay);

                      const nextMilestone = rowNextMilestoneMap.get(rowKey) ?? null;
                      const isRowScheduled = Boolean(nextMilestone && syncedMilestoneKeys.has(nextMilestone.milestoneKey));

                      return (
                        <div
                          key={rowKey}
                          className={`grid grid-cols-[216px_1fr_128px] border-b border-[var(--kulv-border,#C9BFA9)]/80 items-center min-h-[54px] relative ${
                            idx % 2 === 0
                              ? 'bg-[var(--kulv-surface,#FFFDF8)]'
                              : 'bg-[var(--kulv-bg,#FAF6ED)]'
                          }`}
                        >
                          {/* Left: Plant Name & Metadata (Clickable) */}
                          <button
                            type="button"
                            onClick={() => setInspectingPlant(plant)}
                            title={
                              isEn
                                ? `Open details for ${plant.nameEn || plant.name}`
                                : `Klõpsa ${plant.name} detailide avamiseks`
                            }
                            className="flex items-center gap-2 px-3.5 py-1.5 min-h-[48px] w-full text-left bg-transparent border-0 cursor-pointer hover:bg-[var(--kulv-primary-soft,#E2ECE3)]/35 transition-colors"
                          >
                            <span className="inline-flex items-center justify-center shrink-0" aria-hidden="true">
                              <BotanicalPlantIcon plantId={plant.id} plantName={plant.name} plantIcon={plant.icon} size={24} ariaHidden />
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold text-[var(--kulv-text,#2A2E24)] truncate">
                                {isEn ? plant.nameEn || plant.name : plant.name}
                              </div>
                              <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] tabular-nums truncate">
                                {bedName
                                  ? `${bedName} · ${getCoverLabel(coverType, language)}`
                                  : `${plant.family} · ~${plant.daysToMaturity}${isEn ? 'd' : 'p'}`}
                              </div>
                            </div>
                          </button>

                          {/* Middle: Gantt Track Bar Container */}
                          <div className="relative h-6 mx-2.5 rounded-md bg-[var(--kulv-border,#C9BFA9)]/20 flex items-center">
                            {/* Month grid column markers */}
                            {monthNames.map((_, i) => (
                              <div
                                key={i}
                                style={{ left: `${(i / 12) * 100}%` }}
                                className="absolute top-0 bottom-0 w-px bg-[var(--kulv-border,#C9BFA9)]/40 pointer-events-none"
                              />
                            ))}

                            {/* Spring Frost Guideline */}
                            <div
                              title={
                                isEn
                                  ? `Spring last frost threshold (${settings.springFrostDate})`
                                  : `Kevadine öökülmavaba piir (${settings.springFrostDate})`
                              }
                              style={{ left: `${springFrostPct}%` }}
                              className="absolute -top-1 -bottom-1 w-0.5 bg-[#2A6F97] z-10 pointer-events-none"
                            />

                            {/* Autumn Frost Guideline */}
                            <div
                              title={
                                isEn
                                  ? `Autumn first frost (${settings.autumnFrostDate})`
                                  : `Sügisene öökülm (${settings.autumnFrostDate})`
                              }
                              style={{ left: `${autumnFrostPct}%` }}
                              className="absolute -top-1 -bottom-1 w-0.5 bg-[var(--kulv-accent,#D97A3D)] z-10 pointer-events-none"
                            />

                            {/* Live 7-day Forecast Window on Gantt */}
                            <div
                              title={
                                isEn
                                  ? `Current 7-day forecast window (night low ${lowestNightTemp}°C)`
                                  : `Praegune 7-päevane ilmaprognoosi aken (min öösel ${lowestNightTemp}°C)`
                              }
                              style={{
                                left: `${todayPct}%`,
                                width: `${Math.max(1.8, forecast7DaysPct - todayPct)}%`
                              }}
                              className={`absolute -top-0.5 -bottom-0.5 z-[8] pointer-events-none border-l-2 ${
                                hasSevereFrost
                                  ? 'bg-[#B85C33]/20 border-[var(--kulv-danger,#B85C33)]'
                                  : hasLightFrost
                                    ? 'bg-[#D97A3D]/20 border-[var(--kulv-accent,#D97A3D)]'
                                    : 'bg-[#4F6B45]/20 border-[var(--kulv-primary,#4F6B45)]'
                              }`}
                            />

                            {/* Phase 1: Indoor Sowing Bar */}
                            {indoorDay && (
                              <div
                                title={
                                  isEn
                                    ? `Indoor start: ${formatDateDisplay(indoorSowStart!)} to ${formatDateDisplay(ghDay ? greenhousePlantStart! : outdoorPlantStart)}`
                                    : `Ettekülv toas: ${formatDateDisplay(indoorSowStart!)} kuni ${formatDateDisplay(ghDay ? greenhousePlantStart! : outdoorPlantStart)}`
                                }
                                style={{
                                  left: `${indoorStartPct}%`,
                                  width: `${Math.max(1.5, (ghDay ? ghStartPct : outdoorStartPct) - indoorStartPct)}%`
                                }}
                                className="absolute h-4 bg-[#2E5A36] dark:bg-[#6E9C6B] rounded-l z-[2]"
                              />
                            )}

                            {/* Phase 2: Greenhouse Shift Bar */}
                            {ghDay && (
                              <div
                                title={
                                  isEn
                                    ? `Greenhouse: ${formatDateDisplay(greenhousePlantStart!)} to ${formatDateDisplay(outdoorPlantStart)}`
                                    : `Kasvuhoonesse: ${formatDateDisplay(greenhousePlantStart!)} kuni ${formatDateDisplay(outdoorPlantStart)}`
                                }
                                style={{
                                  left: `${ghStartPct}%`,
                                  width: `${Math.max(1.5, outdoorStartPct - ghStartPct)}%`
                                }}
                                className="absolute h-4 bg-[#70856A] dark:bg-[#95AE8D] z-[3]"
                              />
                            )}

                            {/* Phase 3: Outdoor Vegetative Growth Bar */}
                            <div
                              title={
                                isEn
                                  ? `Outdoor planting: ${formatDateDisplay(outdoorPlantStart)} until harvest ${formatDateDisplay(harvestStart)}`
                                  : `Avamaale istutus: ${formatDateDisplay(outdoorPlantStart)} kuni valmimiseni ${formatDateDisplay(harvestStart)}`
                              }
                              style={{
                                left: `${outdoorStartPct}%`,
                                width: `${Math.max(2, harvestStartPct - outdoorStartPct)}%`
                              }}
                              className={`absolute h-4 bg-[var(--kulv-primary,#4F6B45)] z-[4] ${
                                !indoorDay && !ghDay ? 'rounded-l' : ''
                              }`}
                            />

                            {/* Phase 4: Harvest Period Bar */}
                            <div
                              title={
                                isEn
                                  ? `Harvest window: from ${formatDateDisplay(harvestStart)} (~${plant.daysToMaturity}d from sowing)`
                                  : `Saagikoristuse periood: alates ${formatDateDisplay(harvestStart)} (~${plant.daysToMaturity}p külvist)`
                              }
                              style={{
                                left: `${harvestStartPct}%`,
                                width: `${Math.max(2.5, harvestEndPct - harvestStartPct)}%`
                              }}
                              className="absolute h-4 bg-[var(--kulv-accent,#D97A3D)] rounded-r z-[5]"
                            />
                          </div>

                          {/* Far Right: 1-Tap Touch-Safe Schedule Action */}
                          <div className="flex justify-center px-2 py-1">
                            <button
                              type="button"
                              data-testid={`gantt_schedule_btn_${rowKey}`}
                              disabled={!nextMilestone || isRowScheduled}
                              onClick={() => handleScheduleGanttRow(entry)}
                              className={`kulv-spring-press min-h-[44px] px-3 rounded-xl border text-xs font-semibold whitespace-nowrap inline-flex items-center gap-1.5 ${
                                isRowScheduled
                                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-text,#EAE6DC)] cursor-default'
                                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] cursor-pointer disabled:opacity-50 disabled:cursor-default'
                              }`}
                            >
                              {isRowScheduled ? (
                                <>
                                  <CheckCircle2 size={14} aria-hidden="true" />
                                  <span>{language === 'en' ? 'Added' : 'Lisatud'}</span>
                                </>
                              ) : (
                                <>
                                  <Plus size={14} aria-hidden="true" />
                                  <span>{language === 'en' ? 'Schedule' : 'Planeeri'}</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* VIEW 2: ZERO-PILL, SCHEDULE-READY CARDS LIST */}
          {viewMode === 'cards' && (
            <div data-testid="calendar_cards_view" className="kulv-organic-enter grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3.5">
              {filteredTimelines.map((entry) => {
                const { rowKey, timeline, bedName, coverType } = entry;
                const { plant } = timeline;
                const primaryName = isEn ? plant.nameEn || plant.name : plant.name;
                const nextMilestone = rowNextMilestoneMap.get(rowKey) ?? null;
                const isRowScheduled = Boolean(nextMilestone && syncedMilestoneKeys.has(nextMilestone.milestoneKey));
                const isColdHardy = isPlantColdHardy(plant);
                const isWarmDemanding = isPlantWarmDemanding(plant);

                return (
                  <article
                    key={rowKey}
                    data-testid={`calendar_card_${rowKey}`}
                    className="kulv-spring-card rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] p-3 sm:p-4 flex flex-col gap-2.5 sm:gap-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => setInspectingPlant(plant)}
                        aria-label={
                          isEn
                            ? `Open plant details for ${primaryName}`
                            : `Ava taime ${primaryName} üksikasjad`
                        }
                        className="flex-1 min-w-0 min-h-[44px] flex items-start gap-2.5 text-left bg-transparent border-0 p-0 cursor-pointer group"
                      >
                        <span className="inline-flex items-center justify-center shrink-0 mt-0.5" aria-hidden="true">
                          <BotanicalPlantIcon plantId={plant.id} plantName={plant.name} plantIcon={plant.icon} size={28} ariaHidden />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                            <span className="text-sm font-bold text-[var(--kulv-text,#2A2E24)] group-hover:text-[var(--kulv-primary,#4F6B45)] transition-colors">
                              {primaryName}
                            </span>
                            <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] truncate">
                              {plant.family}
                            </span>
                          </div>

                          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                            {isColdHardy ? (
                              <span className="inline-flex items-center gap-1 font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                                <ShieldCheck size={13} aria-hidden="true" />
                                <span>{isEn ? 'Cold-hardy' : 'Külmakindel'}</span>
                              </span>
                            ) : isWarmDemanding ? (
                              <span
                                className={`inline-flex items-center gap-1 font-semibold ${
                                  hasSevereFrost
                                    ? 'text-[var(--kulv-danger-text,#8C1D18)]'
                                    : 'text-[var(--kulv-accent-strong,#8F3E14)]'
                                }`}
                              >
                                {hasSevereFrost ? (
                                  <Snowflake size={13} aria-hidden="true" />
                                ) : (
                                  <Sun size={13} aria-hidden="true" />
                                )}
                                <span>
                                  {hasSevereFrost
                                    ? isEn
                                      ? 'Frost risk · keep sheltered'
                                      : 'Öökülmaoht · hoia kaetult'
                                    : isEn
                                      ? 'Warm-season crop'
                                      : 'Soojanõudlik taim'}
                                </span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 font-medium text-[var(--kulv-text-muted,#5F675A)]">
                                <Thermometer size={13} aria-hidden="true" />
                                <span>{isEn ? 'Moderate tolerance' : 'Mõõdukas külmataluvus'}</span>
                              </span>
                            )}
                            <span className="text-[var(--kulv-text-muted,#5F675A)]" aria-hidden="true">
                              ·
                            </span>
                            <span className="font-mono tabular-nums text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                              ~{plant.daysToMaturity}
                              {isEn ? 'd' : 'p'}
                            </span>
                            {bedName && (
                              <>
                                <span className="text-[var(--kulv-text-muted,#5F675A)]" aria-hidden="true">
                                  ·
                                </span>
                                <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] truncate">
                                  {bedName} ({getCoverLabel(coverType, language)})
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        data-testid={`card_schedule_btn_${rowKey}`}
                        disabled={!nextMilestone || isRowScheduled}
                        onClick={() => handleScheduleGanttRow(entry)}
                        className={`kulv-spring-press min-h-[44px] px-3 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                          isRowScheduled
                            ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-text,#EAE6DC)] cursor-default'
                            : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] cursor-pointer disabled:opacity-50 disabled:cursor-default'
                        }`}
                      >
                        {isRowScheduled ? (
                          <>
                            <CheckCircle2 size={14} aria-hidden="true" />
                            <span>{isEn ? 'Added' : 'Lisatud'}</span>
                          </>
                        ) : (
                          <>
                            <Plus size={14} aria-hidden="true" />
                            <span>{isEn ? 'Schedule' : 'Planeeri'}</span>
                          </>
                        )}
                      </button>
                    </div>

                    {/* Tabular Sowing & Harvest Dates */}
                    <dl className="m-0 pt-2.5 border-t border-[var(--kulv-border,#C9BFA9)]/60 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                      {timeline.indoorSowStart && (
                        <div className="flex flex-col gap-0.5">
                          <dt className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                            {isEn ? 'Indoor start' : 'Ettekülv toas'}
                          </dt>
                          <dd className="m-0 font-mono tabular-nums font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                            {timeline.indoorSowStart}
                          </dd>
                        </div>
                      )}
                      {timeline.greenhousePlantStart && (
                        <div className="flex flex-col gap-0.5">
                          <dt className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                            {isEn ? 'Greenhouse' : 'Kasvuhoonesse'}
                          </dt>
                          <dd className="m-0 font-mono tabular-nums font-semibold text-[var(--kulv-primary,#4F6B45)]">
                            {timeline.greenhousePlantStart}
                          </dd>
                        </div>
                      )}
                      <div className="flex flex-col gap-0.5">
                        <dt className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                          {isEn ? 'Outdoor planting' : 'Avamaale istutus'}
                        </dt>
                        <dd className="m-0 font-mono tabular-nums font-semibold text-[var(--kulv-primary,#4F6B45)]">
                          {timeline.outdoorPlantStart}
                        </dd>
                      </div>
                      <div className="flex flex-col gap-0.5">
                        <dt className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                          {isEn ? 'Expected harvest' : 'Oodatav saak'}
                        </dt>
                        <dd className="m-0 font-mono tabular-nums font-semibold text-[var(--kulv-accent-strong,#8F3E14)]">
                          {timeline.harvestStart}
                        </dd>
                      </div>
                    </dl>
                  </article>
                );
              })}
            </div>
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
