import React, { useState, useMemo, useEffect } from 'react';
import { useGarden } from '../context/GardenContext';
import { PlantingCalendar, PlantTimeline } from '../logic/plantingCalendar';
import { PlantDetailDialog } from '../components/dialogs/PlantDetailDialog';
import { SeasonalSowingPrintDialog } from '../components/dialogs/SeasonalSowingPrintDialog';
import { SeedPlannerTab, SeedTransplantShoppingPanel } from '../components/garden/bed-designer/SeedTransplantShoppingPanel';
import { WeeklyTaskScheduler } from '../components/calendar/WeeklyTaskScheduler';
import { WateringFeedingPanel } from '../components/calendar/WateringFeedingPanel';
import { SoilType } from '../logic/irrigationAdvisor';
import { GardenBed, Plant } from '../types';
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
  Thermometer,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Printer
} from 'lucide-react';
import { GddEngine } from '../logic/gddEngine';
import { EmptyState } from '../components/common/EmptyState';
import { CalendarEmptyIllustration } from '../components/common/EmptyStateIllustrations';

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

export interface CalendarCareFocusRequest {
  nonce: number;
}

interface CalendarScreenProps {
  seedFocusRequest?: CalendarSeedFocusRequest | null;
  weeklyFocusRequest?: CalendarWeeklyFocusRequest | null;
  careFocusRequest?: CalendarCareFocusRequest | null;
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
  careFocusRequest
}) => {
  const {
    plants = [],
    beds = [],
    tasks = [],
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
    removeTasksByIds,
    completeTasksBatch,
    deferTasksBatch,
    restoreTasksSnapshot
  } = useGarden();

  const isEn = language === 'en';
  const monthNames = isEn ? MONTH_NAMES_EN : MONTH_NAMES_ET;

  const [viewMode, setViewMode] = useState<'gantt' | 'weekly' | 'care' | 'cards' | 'seeds'>(() =>
    careFocusRequest ? 'care' : weeklyFocusRequest ? 'weekly' : seedFocusRequest ? 'seeds' : 'gantt'
  );
  const [ganttScope, setGanttScope] = useState<'all' | 'beds'>('all');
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
    }
  }, [careFocusRequest]);
  const [selectedForecastDayIndex, setSelectedForecastDayIndex] = useState<number | null>(null);
  const [showForecastDetails, setShowForecastDetails] = useState(false);
  const [inspectingPlant, setInspectingPlant] = useState<Plant | null>(null);
  const [showPrintDialog, setShowPrintDialog] = useState<boolean>(false);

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

  // Current month (0-indexed in garden timezone)
  const currentMonthIdx = tallinnToday.month - 1;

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

  // Filtered timelines
  const filteredTimelines = useMemo(() => {
    return allTimelineRows.filter(({ timeline: { plant }, bedName }) => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        plant.name.toLowerCase().includes(q) ||
        (plant.nameEn || '').toLowerCase().includes(q) ||
        plant.family.toLowerCase().includes(q) ||
        (bedName || '').toLowerCase().includes(q);

      if (!matchesSearch) return false;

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
  }, [allTimelineRows, searchQuery, selectedCategory, selectedFrostFilter]);

  return (
    <div className="flex flex-col gap-5 p-4 sm:p-6 max-w-7xl mx-auto w-full">
      {/* Calm Header & Mode Switcher */}
      <header className="flex flex-col gap-4">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
          <div className="min-w-0">
            <h1
              data-testid="calendar_screen_title"
              className="font-serif-display text-balance text-2xl sm:text-[26px] font-bold tracking-tight text-[var(--kulv-text,#2A2E24)] m-0"
            >
              {language === 'en'
                ? 'Nordic Sowing Calendar & 7-Day Forecast'
                : 'Põhjamaine külvikalender & 7p ilmaprognoos'}
            </h1>
            <p className="text-xs sm:text-[13px] text-[var(--kulv-text-muted,#5F675A)] mt-1 mb-0">
              {language === 'en'
                ? `Frost-adjusted sowing schedule (last spring frost ${settings.springFrostDate}) with live 7-day frost radar.`
                : `Külvikalender koos kevadise öökülmapiiri (${settings.springFrostDate}) ja reaalajas 7-päevase öökülmaradariga.`}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowPrintDialog(true)}
            data-testid="open_sowing_print_dialog_btn"
            className="min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)] transition-colors"
          >
            <Printer size={15} aria-hidden="true" />
            <span>{language === 'en' ? 'Print Schedule & CSV' : 'Külvikava print & CSV'}</span>
          </button>
        </div>

        {/* Calm Segmented View Mode Switcher */}
        <div
          role="tablist"
          aria-label={language === 'en' ? 'Sowing calendar view' : 'Külvikalendri vaade'}
          className="kulv-segmented-control self-start max-w-full overflow-x-auto"
        >
          <button
            type="button"
            role="tab"
            data-testid="calendar_tab_gantt"
            aria-selected={viewMode === 'gantt'}
            onClick={() => setViewMode('gantt')}
            className={`kulv-segmented-control__item whitespace-nowrap ${
              viewMode === 'gantt' ? 'kulv-segmented-control__item--active' : ''
            }`}
          >
            <CalendarRange size={15} aria-hidden="true" />
            <span>{language === 'en' ? 'Gantt Timeline' : 'Gantt ajatelg'}</span>
          </button>
          <button
            type="button"
            role="tab"
            data-testid="calendar_tab_weekly"
            aria-selected={viewMode === 'weekly'}
            onClick={() => setViewMode('weekly')}
            className={`kulv-segmented-control__item whitespace-nowrap ${
              viewMode === 'weekly' ? 'kulv-segmented-control__item--active' : ''
            }`}
          >
            <ListChecks size={15} aria-hidden="true" />
            <span>{language === 'en' ? 'Weekly Tasks' : 'Nädala tööd'}</span>
          </button>
          <button
            type="button"
            role="tab"
            data-testid="calendar_tab_care"
            aria-selected={viewMode === 'care'}
            onClick={() => setViewMode('care')}
            className={`kulv-segmented-control__item whitespace-nowrap ${
              viewMode === 'care' ? 'kulv-segmented-control__item--active' : ''
            }`}
          >
            <Droplets size={15} aria-hidden="true" />
            <span>{language === 'en' ? 'Water & Feed' : 'Kastmine & väetamine'}</span>
          </button>
          <button
            type="button"
            role="tab"
            data-testid="calendar_tab_cards"
            aria-selected={viewMode === 'cards'}
            onClick={() => setViewMode('cards')}
            className={`kulv-segmented-control__item whitespace-nowrap ${
              viewMode === 'cards' ? 'kulv-segmented-control__item--active' : ''
            }`}
          >
            <LayoutGrid size={15} aria-hidden="true" />
            <span>{language === 'en' ? 'Cards' : 'Kaardid'}</span>
          </button>
          <button
            type="button"
            role="tab"
            data-testid="calendar_tab_seeds"
            aria-selected={viewMode === 'seeds'}
            onClick={() => setViewMode('seeds')}
            className={`kulv-segmented-control__item whitespace-nowrap ${
              viewMode === 'seeds' ? 'kulv-segmented-control__item--active' : ''
            }`}
          >
            <Sprout size={15} aria-hidden="true" />
            <span>{language === 'en' ? 'Seed Vault & Shopping' : 'Seemnevaru & ost'}</span>
          </button>
        </div>
      </header>

      {/* CALM WEATHER & FROST RADAR SUMMARY + EXPANDABLE 7-DAY DRAWER */}
      <section
        data-testid="weather_calendar_section"
        className="rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] p-4 flex flex-col gap-3.5"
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
                    : '7-päevane ilmaprognoos & öökülma radar'}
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
                    {weather.locationName} · {totalRain7Days.toFixed(1)} mm / 7d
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
              className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)] disabled:opacity-60 transition-colors"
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
              className="min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)] transition-colors"
            >
              <span>
                {showForecastDetails
                  ? isEn
                    ? 'Hide 7-day forecast'
                    : 'Peida 7p prognoos'
                  : isEn
                    ? '7-day forecast & GDD'
                    : '7p prognoos & soojussumma'}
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
                      : `Maapinna lähedal võib tekkida kerge halla (${lightFrostDays.map((d) => `${d.dayName} ${d.tempMin}°C`).join(', ')}). Külmakindlad kultuurid saavad hakkama; õrnemad istikud vajavad katteloori.`
                    : isEn
                      ? 'The next 7 nights stay mild. Great window for hardening off seedlings outdoors and direct-sowing cool-season crops.'
                      : 'Järgmised 7 ööd püsivad soodsalt soojad. Hea aeg taimede karastamiseks õues ja jahedamate kultuuride avamaale viimiseks.'}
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
                      {(lowestNightTemp + (microclimateProfile?.averageNightOffset ?? 0)).toFixed(1)}°C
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

      {/* Calm Filter & Search Bar (Gantt & Cards views) */}
      {viewMode !== 'seeds' && viewMode !== 'weekly' && (
        <>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] p-3">
            {/* Scope Switcher: All Catalog vs My Planted Beds */}
            <div
              role="group"
              aria-label={isEn ? 'Timeline crop scope' : 'Ajatelje kultuuride ulatus'}
              className="inline-flex items-center p-0.5 rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)] border border-[var(--kulv-border,#C9BFA9)] self-start"
            >
              <button
                type="button"
                data-testid="gantt_scope_all_btn"
                aria-pressed={ganttScope === 'all'}
                onClick={() => setGanttScope('all')}
                className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer border-0 transition-colors ${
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
                className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer border-0 transition-colors ${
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
                  type="search"
                  aria-label={isEn ? 'Search crop or family' : 'Otsi taime või sugukonda'}
                  placeholder={isEn ? 'Search crop or family...' : 'Otsi taime või sugukonda...'}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full min-h-[44px] pl-9 pr-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] text-xs sm:text-[13px]"
                />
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
                  className="bg-transparent border-0 outline-none text-xs font-semibold text-[var(--kulv-text,#2A2E24)] cursor-pointer py-2"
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
                className="min-h-[38px] px-3 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold cursor-pointer whitespace-nowrap hover:border-[var(--kulv-primary,#4F6B45)] transition-colors"
              >
                {isEn ? 'Open Weekly Tasks' : 'Ava nädala tööd'}
              </button>
            </div>
          )}

          {/* Quiet Unboxed Legend & Frost Markers */}
          <div className="flex flex-wrap justify-between items-center gap-3 px-1 text-xs text-[var(--kulv-text-muted,#5F675A)]">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <span className="inline-flex items-center gap-1.5 font-medium text-[var(--kulv-text,#2A2E24)]">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#2E5A36]" aria-hidden="true" />
                <span>{isEn ? 'Indoor start' : 'Külv toas'}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-[var(--kulv-text,#2A2E24)]">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#70856A]" aria-hidden="true" />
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
                <Snowflake size={12} className="text-[#2A6F97]" aria-hidden="true" />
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

      {/* VIEW 0: WEEKLY TASK SCHEDULER */}
      {viewMode === 'weekly' ? (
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
      ) : viewMode === 'care' ? (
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
      ) : viewMode === 'seeds' ? (
        <div data-testid="calendar_seed_shopping_view">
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
        </div>
      ) : filteredTimelines.length === 0 ? (
        <EmptyState
          illustration={<CalendarEmptyIllustration />}
          title={
            ganttScope === 'beds' && plantedBedRows.length === 0
              ? language === 'en'
                ? 'No planted bed crops yet'
                : 'Peenardesse pole veel kultuure paigutatud'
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
          style={{
            backgroundColor: 'var(--kulv-surface, #FFFDF8)',
            border: '1px solid var(--kulv-border, #C9BFA9)',
            borderRadius: '14px',
            overflow: 'hidden',
            boxShadow: 'var(--kulv-shadow-card, 0 1px 3px rgba(0,0,0,0.06))'
          }}
        >
          {/* Scrollable Container */}
          <div style={{ overflowX: 'auto', width: '100%' }}>
            <div style={{ minWidth: '860px' }}>
              {/* Timeline Month Header */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '210px repeat(12, 1fr) 116px',
                  backgroundColor: 'var(--kulv-surface-muted, #EFE6D4)',
                  borderBottom: '2px solid var(--kulv-border, #C9BFA9)',
                  fontSize: '11px',
                  fontWeight: 700,
                  color: 'var(--kulv-text, #2A2E24)',
                  textAlign: 'center',
                  padding: '8px 0'
                }}
              >
                <div style={{ textAlign: 'left', paddingLeft: '14px' }}>
                  {language === 'en' ? 'Crop & bed' : 'Taim & peenar'}
                </div>
                {monthNames.map((mName, i) => (
                  <div
                    key={mName}
                    style={{
                      backgroundColor: i === currentMonthIdx ? 'rgba(79, 107, 69, 0.2)' : 'transparent',
                      borderRadius: '4px',
                      padding: '2px 0'
                    }}
                  >
                    {mName}
                  </div>
                ))}
                <div style={{ textAlign: 'center', paddingRight: '8px' }}>
                  {isEn ? 'Tasks' : 'Tööd'}
                </div>
              </div>

              {/* Plant Rows */}
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {filteredTimelines.map((entry, idx) => {
                  const { timeline, rowKey, bedName, coverType } = entry;
                  const { plant, indoorSowStart, greenhousePlantStart, outdoorPlantStart, harvestStart } = timeline;

                  // Calculate pixel/percentage zones along 365-day year
                  const indoorDay = indoorSowStart ? dateToDayOfYear(indoorSowStart) : null;
                  const ghDay = greenhousePlantStart ? dateToDayOfYear(greenhousePlantStart) : null;
                  const outdoorDay = dateToDayOfYear(outdoorPlantStart);
                  const harvestDay = dateToDayOfYear(harvestStart);
                  const harvestEndDay = Math.min(365, harvestDay + 28); // 4-week harvest window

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
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '210px 1fr 116px',
                        borderBottom: '1px solid var(--kulv-border, #C9BFA9)',
                        backgroundColor: idx % 2 === 0 ? 'var(--kulv-surface, #FFFDF8)' : 'rgba(239, 230, 212, 0.25)',
                        alignItems: 'center',
                        minHeight: '48px',
                        position: 'relative'
                      }}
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
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          padding: '6px 14px',
                          cursor: 'pointer',
                          userSelect: 'none',
                          background: 'transparent',
                          border: 'none',
                          textAlign: 'left',
                          width: '100%'
                        }}
                      >
                        <span style={{ fontSize: '20px' }} aria-hidden="true">{plant.icon}</span>
                        <div style={{ overflow: 'hidden' }}>
                          <div
                            style={{
                              fontSize: '12px',
                              fontWeight: 700,
                              color: 'var(--kulv-text, #2A2E24)',
                              whiteSpace: 'nowrap',
                              textOverflow: 'ellipsis',
                              overflow: 'hidden'
                            }}
                          >
                            {isEn ? plant.nameEn || plant.name : plant.name}
                          </div>
                          <div
                            style={{
                              fontSize: '10px',
                              color: 'var(--kulv-text-muted, #5F675A)',
                              whiteSpace: 'nowrap',
                              textOverflow: 'ellipsis',
                              overflow: 'hidden'
                            }}
                          >
                            {bedName
                              ? `${bedName} · ${getCoverLabel(coverType, language)}`
                              : `${plant.family} · ~${plant.daysToMaturity}${isEn ? 'd' : 'p'}`}
                          </div>
                        </div>
                      </button>

                      {/* Right: Gantt Track Bar Container */}
                      <div
                        style={{
                          position: 'relative',
                          height: '24px',
                          margin: '0 10px',
                          borderRadius: '6px',
                          backgroundColor: 'rgba(201, 191, 169, 0.15)',
                          display: 'flex',
                          alignItems: 'center'
                        }}
                      >
                        {/* Month grid column markers */}
                        {monthNames.map((_, i) => (
                          <div
                            key={i}
                            style={{
                              position: 'absolute',
                              left: `${(i / 12) * 100}%`,
                              top: 0,
                              bottom: 0,
                              width: '1px',
                              backgroundColor: 'rgba(201, 191, 169, 0.35)',
                              pointerEvents: 'none'
                            }}
                          />
                        ))}

                        {/* Spring Frost Guideline */}
                        <div
                          title={
                            isEn
                              ? `Spring last frost threshold (${settings.springFrostDate})`
                              : `Kevadine öökülmavaba piir (${settings.springFrostDate})`
                          }
                          style={{
                            position: 'absolute',
                            left: `${springFrostPct}%`,
                            top: '-4px',
                            bottom: '-4px',
                            width: '2px',
                            backgroundColor: '#2A6F97',
                            borderLeft: '1px dashed #2A6F97',
                            zIndex: 10,
                            pointerEvents: 'none'
                          }}
                        />

                        {/* Autumn Frost Guideline */}
                        <div
                          title={
                            isEn
                              ? `Autumn first frost (${settings.autumnFrostDate})`
                              : `Sügisene öökülm (${settings.autumnFrostDate})`
                          }
                          style={{
                            position: 'absolute',
                            left: `${autumnFrostPct}%`,
                            top: '-4px',
                            bottom: '-4px',
                            width: '2px',
                            backgroundColor: '#D97A3D',
                            borderLeft: '1px dashed #D97A3D',
                            zIndex: 10,
                            pointerEvents: 'none'
                          }}
                        />

                        {/* Live 7-day Forecast Window on Gantt */}
                        <div
                          title={
                            isEn
                              ? `Current 7-day forecast window (night low ${lowestNightTemp}°C)`
                              : `Praegune 7-päevane ilmaprognoosi aken (min öösel ${lowestNightTemp}°C)`
                          }
                          style={{
                            position: 'absolute',
                            left: `${todayPct}%`,
                            width: `${Math.max(1.8, forecast7DaysPct - todayPct)}%`,
                            top: '-2px',
                            bottom: '-2px',
                            backgroundColor: hasSevereFrost
                              ? 'rgba(184, 92, 51, 0.22)'
                              : hasLightFrost
                                ? 'rgba(217, 122, 61, 0.2)'
                                : 'rgba(79, 107, 69, 0.18)',
                            borderLeft: `2px solid ${
                              hasSevereFrost
                                ? 'var(--kulv-danger, #B85C33)'
                                : hasLightFrost
                                  ? 'var(--kulv-accent, #D97A3D)'
                                  : 'var(--kulv-primary, #4F6B45)'
                            }`,
                            zIndex: 8,
                            pointerEvents: 'none'
                          }}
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
                              position: 'absolute',
                              left: `${indoorStartPct}%`,
                              width: `${Math.max(1.5, (ghDay ? ghStartPct : outdoorStartPct) - indoorStartPct)}%`,
                              height: '16px',
                              backgroundColor: '#2E5A36',
                              borderRadius: '4px 0 0 4px',
                              cursor: 'pointer',
                              zIndex: 2,
                              transition: 'opacity 0.15s ease'
                            }}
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
                              position: 'absolute',
                              left: `${ghStartPct}%`,
                              width: `${Math.max(1.5, outdoorStartPct - ghStartPct)}%`,
                              height: '16px',
                              backgroundColor: '#70856A',
                              cursor: 'pointer',
                              zIndex: 3
                            }}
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
                            position: 'absolute',
                            left: `${outdoorStartPct}%`,
                            width: `${Math.max(2, harvestStartPct - outdoorStartPct)}%`,
                            height: '16px',
                            backgroundColor: 'var(--kulv-primary, #4F6B45)',
                            borderRadius: !indoorDay && !ghDay ? '4px 0 0 4px' : '0',
                            cursor: 'pointer',
                            zIndex: 4
                          }}
                        />

                        {/* Phase 4: Harvest Period Bar */}
                        <div
                          title={
                            isEn
                              ? `Harvest window: from ${formatDateDisplay(harvestStart)} (~${plant.daysToMaturity}d from sowing)`
                              : `Saagikoristuse periood: alates ${formatDateDisplay(harvestStart)} (~${plant.daysToMaturity}p külvist)`
                          }
                          style={{
                            position: 'absolute',
                            left: `${harvestStartPct}%`,
                            width: `${Math.max(2.5, harvestEndPct - harvestStartPct)}%`,
                            height: '16px',
                            backgroundColor: 'var(--kulv-accent, #D97A3D)',
                            borderRadius: '0 4px 4px 0',
                            cursor: 'pointer',
                            zIndex: 5
                          }}
                        />
                      </div>

                      {/* Far Right: 1-Tap Schedule Action */}
                      <div style={{ display: 'flex', justifyContent: 'center', padding: '0 8px' }}>
                        <button
                          type="button"
                          data-testid={`gantt_schedule_btn_${rowKey}`}
                          disabled={!nextMilestone || isRowScheduled}
                          onClick={() => handleScheduleGanttRow(entry)}
                          style={{
                            minHeight: '34px',
                            padding: '4px 10px',
                            borderRadius: '8px',
                            border: isRowScheduled
                              ? '1px solid var(--kulv-primary, #4F6B45)'
                              : '1px solid var(--kulv-border, #C9BFA9)',
                            backgroundColor: isRowScheduled
                              ? 'var(--kulv-primary-soft, #E2ECE3)'
                              : 'var(--kulv-surface-muted, #EFE6D4)',
                            color: isRowScheduled
                              ? 'var(--kulv-primary-strong, #243D2B)'
                              : 'var(--kulv-text, #2A2E24)',
                            fontSize: '11px',
                            fontWeight: 700,
                            cursor: isRowScheduled ? 'default' : 'pointer',
                            whiteSpace: 'nowrap',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px'
                          }}
                        >
                          {isRowScheduled ? (
                            <>
                              <CheckCircle2 size={12} aria-hidden="true" />
                              <span>{language === 'en' ? 'Added' : 'Lisatud'}</span>
                            </>
                          ) : (
                            <>
                              <Plus size={12} aria-hidden="true" />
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

      {/* VIEW 2: CARDS LIST */}
      {viewMode === 'cards' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {filteredTimelines.map(({ rowKey, timeline }) => (
            <button
              key={rowKey}
              type="button"
              onClick={() => setInspectingPlant(timeline.plant)}
              style={{
                backgroundColor: 'var(--kulv-surface, #FFFDF8)',
                border: '1px solid var(--kulv-border, #C9BFA9)',
                borderRadius: '12px',
                padding: '14px',
                boxShadow: 'var(--kulv-shadow-card, 0 1px 2px rgba(0,0,0,0.05))',
                cursor: 'pointer',
                textAlign: 'left',
                width: '100%'
              }}
            >
              <div
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '24px' }} aria-hidden="true">{timeline.plant.icon}</span>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ fontSize: '15px', fontWeight: 700, color: 'var(--kulv-text, #2A2E24)' }}>
                        {isEn ? timeline.plant.nameEn || timeline.plant.name : timeline.plant.name}
                      </span>
                      <span style={{ fontSize: '11px', color: 'var(--kulv-text-muted, #5F675A)' }}>
                        ({timeline.plant.family})
                      </span>
                    </div>
                    <div style={{ marginTop: '2px' }}>
                      {isPlantColdHardy(timeline.plant) ? (
                        <span
                          style={{
                            fontSize: '10px',
                            padding: '2px 6px',
                            borderRadius: '4px',
                            backgroundColor: 'var(--kulv-primary-soft, #E2ECE3)',
                            color: 'var(--kulv-primary-strong, #243D2B)',
                            fontWeight: 600
                          }}
                        >
                          {isEn ? '🟢 Cold-hardy (safe in cool weather)' : '🟢 Külmakindel (ohutu jahedaga)'}
                        </span>
                      ) : isPlantWarmDemanding(timeline.plant) ? (
                        <span
                          style={{
                            fontSize: '10px',
                            padding: '2px 6px',
                            borderRadius: '4px',
                            backgroundColor: 'var(--kulv-accent-soft, #F3D8C2)',
                            color: hasSevereFrost ? 'var(--kulv-danger-text, #8C1D18)' : 'var(--kulv-accent-strong, #8F3E14)',
                            fontWeight: 600
                          }}
                        >
                          {hasSevereFrost
                            ? isEn
                              ? '❄️ Frost danger! Keep indoors / greenhouse'
                              : '❄️ Öökülmaoht! Hoia toas/kasvuhoones'
                            : isEn
                              ? '⚠️ Warm-season crop'
                              : '⚠️ Soojanõudlik kultuur'}
                        </span>
                      ) : (
                        <span
                          style={{
                            fontSize: '10px',
                            padding: '2px 6px',
                            borderRadius: '4px',
                            backgroundColor: 'var(--kulv-surface-muted, #EFE6D4)',
                            color: 'var(--kulv-text-muted, #5F675A)',
                            fontWeight: 600
                          }}
                        >
                          {isEn ? 'Moderate cold tolerance' : 'Mõõdukas külmataluvus'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <span style={{ fontSize: '12px', color: 'var(--kulv-text-muted, #5F675A)', fontWeight: 600 }}>
                  ~{timeline.plant.daysToMaturity}
                  {isEn ? 'd' : 'p'}
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px' }}>
                {timeline.indoorSowStart && (
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--kulv-text-muted, #5F675A)' }}>
                      {isEn ? 'Indoor start:' : 'Ettekülv toas:'}
                    </span>
                    <span style={{ fontWeight: 600, color: 'var(--kulv-primary-strong, #243D2B)' }}>{timeline.indoorSowStart}</span>
                  </div>
                )}
                {timeline.greenhousePlantStart && (
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--kulv-text-muted, #5F675A)' }}>
                      {isEn ? 'Greenhouse:' : 'Kasvuhoonesse:'}
                    </span>
                    <span style={{ fontWeight: 600, color: 'var(--kulv-primary, #4F6B45)' }}>{timeline.greenhousePlantStart}</span>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--kulv-text-muted, #5F675A)' }}>
                    {isEn ? 'Outdoor planting:' : 'Avamaale istutus:'}
                  </span>
                  <span style={{ fontWeight: 600, color: 'var(--kulv-primary, #4F6B45)' }}>
                    {timeline.outdoorPlantStart}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--kulv-text-muted, #5F675A)' }}>
                    {isEn ? 'Expected harvest:' : 'Oodatav saak:'}
                  </span>
                  <span style={{ fontWeight: 600, color: 'var(--kulv-accent-strong, #8F3E14)' }}>{timeline.harvestStart}</span>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
      </>
    )}

      {/* Plant Details Dialog */}
      <PlantDetailDialog plant={inspectingPlant} onDismiss={() => setInspectingPlant(null)} />

      {/* Seasonal Sowing Print & Export Dialog */}
      <SeasonalSowingPrintDialog
        isOpen={showPrintDialog}
        onClose={() => setShowPrintDialog(false)}
        plants={plants}
        beds={beds}
        language={language}
      />
    </div>
  );
};
