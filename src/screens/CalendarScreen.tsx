import React, { useState, useMemo, useEffect } from 'react';
import { useGarden } from '../context/GardenContext';
import { PlantingCalendar, PlantTimeline } from '../logic/plantingCalendar';
import { PlantDetailDialog } from '../components/dialogs/PlantDetailDialog';
import { SeasonalSowingPrintDialog } from '../components/dialogs/SeasonalSowingPrintDialog';
import { SeedPlannerTab, SeedTransplantShoppingPanel } from '../components/garden/bed-designer/SeedTransplantShoppingPanel';
import { WeeklyTaskScheduler } from '../components/calendar/WeeklyTaskScheduler';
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

interface CalendarScreenProps {
  seedFocusRequest?: CalendarSeedFocusRequest | null;
  weeklyFocusRequest?: CalendarWeeklyFocusRequest | null;
}

interface TimelineRowEntry {
  rowKey: string;
  timeline: PlantTimeline;
  bedId: string | null;
  bedName: string | null;
  coverType: GardenBed['coverType'];
}

export const CalendarScreen: React.FC<CalendarScreenProps> = ({ seedFocusRequest, weeklyFocusRequest }) => {
  const {
    plants = [],
    beds = [],
    tasks = [],
    settings,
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

  const [viewMode, setViewMode] = useState<'gantt' | 'weekly' | 'cards' | 'seeds'>(() =>
    weeklyFocusRequest ? 'weekly' : seedFocusRequest ? 'seeds' : 'gantt'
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
  const [selectedForecastDayIndex, setSelectedForecastDayIndex] = useState<number | null>(null);
  const [showForecastDetails, setShowForecastDetails] = useState(true);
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
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', padding: '16px 20px' }}>
      {/* Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: '12px'
        }}
      >
        <div>
          <h1
            data-testid="calendar_screen_title"
            className="font-serif-display text-balance"
            style={{
              fontSize: '26px',
              fontWeight: 700,
              color: 'var(--kulv-text, #2A2E24)',
              margin: 0,
              letterSpacing: '-0.02em'
            }}
          >
            {language === 'en'
              ? 'Nordic Sowing Calendar & 7-Day Forecast'
              : 'Põhjamaine külvikalender & 7p ilmaprognoos'}
          </h1>
          <p style={{ fontSize: '13px', color: 'var(--kulv-text-muted, #5F675A)', margin: '4px 0 0 0' }}>
            {language === 'en'
              ? `Frost-adjusted sowing schedule (last spring frost ${settings.springFrostDate}) with live 7-day frost radar.`
              : `Külvikalender koos kevadise öökülmapiiri (${settings.springFrostDate}) ja reaalajas 7-päevase öökülmaradariga.`}
          </p>
        </div>

        {/* View Mode Switcher */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setShowPrintDialog(true)}
            data-testid="open_sowing_print_dialog_btn"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 14px',
              minHeight: '44px',
              borderRadius: '10px',
              border: '1px solid var(--kulv-border, #C9BFA9)',
              backgroundColor: 'var(--kulv-surface-muted, #EFE6D4)',
              color: 'var(--kulv-text, #2A2E24)',
              cursor: 'pointer',
              fontSize: '12px',
              fontWeight: 600,
              whiteSpace: 'nowrap',
              transition: 'all 0.15s ease'
            }}
          >
            <Printer size={15} aria-hidden="true" />
            <span>{language === 'en' ? 'Print Schedule & CSV' : 'Külvikava print & CSV'}</span>
          </button>

          <div
            role="tablist"
            aria-label={language === 'en' ? 'Sowing calendar view' : 'Külvikalendri vaade'}
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              backgroundColor: 'var(--kulv-surface-muted, #EFE6D4)',
              borderRadius: '10px',
              padding: '3px',
              border: '1px solid var(--kulv-border, #C9BFA9)'
            }}
          >
            <button
              type="button"
              role="tab"
              data-testid="calendar_tab_gantt"
              aria-selected={viewMode === 'gantt'}
              onClick={() => setViewMode('gantt')}
              className="touch-target"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 14px',
                minHeight: '44px',
                borderRadius: '8px',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
                border: 'none',
                backgroundColor: viewMode === 'gantt' ? 'var(--kulv-primary, #4F6B45)' : 'transparent',
                color: viewMode === 'gantt' ? 'var(--kulv-button-text, #FFFFFF)' : 'var(--kulv-text, #2A2E24)',
                whiteSpace: 'nowrap',
                transition: 'all 0.15s ease'
              }}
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
              className="touch-target"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 14px',
                minHeight: '44px',
                borderRadius: '8px',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
                border: 'none',
                backgroundColor: viewMode === 'weekly' ? 'var(--kulv-primary, #4F6B45)' : 'transparent',
                color: viewMode === 'weekly' ? 'var(--kulv-button-text, #FFFFFF)' : 'var(--kulv-text, #2A2E24)',
                whiteSpace: 'nowrap',
                transition: 'all 0.15s ease'
              }}
            >
              <ListChecks size={15} aria-hidden="true" />
              <span>{language === 'en' ? 'Weekly Tasks' : 'Nädala tööd'}</span>
            </button>
            <button
              type="button"
              role="tab"
              data-testid="calendar_tab_cards"
              aria-selected={viewMode === 'cards'}
              onClick={() => setViewMode('cards')}
              className="touch-target"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 14px',
                minHeight: '44px',
                borderRadius: '8px',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
                border: 'none',
                backgroundColor: viewMode === 'cards' ? 'var(--kulv-primary, #4F6B45)' : 'transparent',
                color: viewMode === 'cards' ? 'var(--kulv-button-text, #FFFFFF)' : 'var(--kulv-text, #2A2E24)',
                whiteSpace: 'nowrap',
                transition: 'all 0.15s ease'
              }}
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
              className="touch-target"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 14px',
                minHeight: '44px',
                borderRadius: '8px',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
                border: 'none',
                backgroundColor: viewMode === 'seeds' ? 'var(--kulv-primary, #4F6B45)' : 'transparent',
                color: viewMode === 'seeds' ? 'var(--kulv-button-text, #FFFFFF)' : 'var(--kulv-text, #2A2E24)',
                transition: 'all 0.15s ease',
                whiteSpace: 'nowrap'
              }}
            >
              <Sprout size={15} aria-hidden="true" />
              <span>{language === 'en' ? 'Seed Vault & Shopping' : 'Seemnevaru & ost'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* 7-DAY WEATHER FORECAST & FROST RADAR CARD */}
      <section
        data-testid="weather_calendar_section"
        style={{
          backgroundColor: 'var(--kulv-surface, #FFFDF8)',
          border: '1px solid var(--kulv-border, #C9BFA9)',
          borderRadius: '14px',
          padding: '16px',
          boxShadow: 'var(--kulv-shadow-card, 0 1px 3px rgba(0,0,0,0.06))',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px'
        }}
      >
        {/* Forecast Header & Meta */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '8px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <CloudSun size={20} color="var(--kulv-primary, #4F6B45)" aria-hidden="true" />
            <span style={{ fontSize: '14px', fontWeight: 700, color: 'var(--kulv-text, #2A2E24)' }}>
              {language === 'en'
                ? '7-Day Weather Forecast & Frost Radar'
                : '7-päevane ilmaprognoos & öökülma radar'}
            </span>
            <span
              style={{
                fontSize: '11px',
                fontWeight: 600,
                color: weather.isLive ? 'var(--kulv-primary, #4F6B45)' : 'var(--kulv-accent-strong, #8F3E14)'
              }}
            >
              ·{' '}
              {weather.isLive
                ? language === 'en'
                  ? 'Live Open-Meteo'
                  : 'Open-Meteo otseallikas'
                : language === 'en'
                  ? 'Local fallback'
                  : 'Kohalik aiaprognoos'}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span className="font-mono tabular-nums" style={{ fontSize: '11px', color: 'var(--kulv-text-muted, #5F675A)' }}>
              {weather.locationName} ({weather.lat.toFixed(1)}°N) ·{' '}
              {language === 'en' ? 'Updated' : 'Uuendatud'}{' '}
              {weather.lastUpdated || (language === 'en' ? 'today' : 'täna')}
            </span>
            <button
              type="button"
              onClick={() => refreshWeather(true)}
              disabled={isWeatherLoading}
              title={language === 'en' ? 'Refresh 7-day forecast' : 'Värskenda 7-päevast prognoosi'}
              aria-label={language === 'en' ? 'Refresh 7-day forecast' : 'Värskenda 7-päevast prognoosi'}
              className="touch-target"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '6px 12px',
                minHeight: '44px',
                borderRadius: '8px',
                border: '1px solid var(--kulv-border, #C9BFA9)',
                backgroundColor: 'var(--kulv-surface-muted, #EFE6D4)',
                color: 'var(--kulv-primary, #4F6B45)',
                fontSize: '11px',
                fontWeight: 600,
                cursor: isWeatherLoading ? 'wait' : 'pointer'
              }}
            >
              <RefreshCw size={12} aria-hidden="true" style={{ animation: isWeatherLoading ? 'spin 1s linear infinite' : 'none' }} />
              <span>{language === 'en' ? 'Refresh' : 'Värskenda'}</span>
            </button>
            <button
              type="button"
              aria-expanded={showForecastDetails}
              aria-label={
                showForecastDetails
                  ? language === 'en'
                    ? 'Hide forecast details'
                    : 'Peida detailne ilmapaneel'
                  : language === 'en'
                    ? 'Show forecast details'
                    : 'Näita detailset ilmapaneeli'
              }
              onClick={() => setShowForecastDetails(!showForecastDetails)}
              title={
                showForecastDetails
                  ? language === 'en'
                    ? 'Hide forecast details'
                    : 'Peida detailne ilmapaneel'
                  : language === 'en'
                    ? 'Show forecast details'
                    : 'Näita detailset ilmapaneeli'
              }
              className="touch-target"
              style={{
                background: 'none',
                border: 'none',
                minWidth: '44px',
                minHeight: '44px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                color: 'var(--kulv-text-muted, #5F675A)'
              }}
            >
              {showForecastDetails ? <ChevronUp size={16} aria-hidden="true" /> : <ChevronDown size={16} aria-hidden="true" />}
            </button>
          </div>
        </div>

        {/* Agricultural Night Frost Alert Banner */}
        {hasSevereFrost ? (
          <div
            style={{
              backgroundColor: 'rgba(184, 92, 51, 0.12)',
              border: '1px solid var(--kulv-danger, #B85C33)',
              borderRadius: '10px',
              padding: '12px 14px',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '10px'
            }}
          >
            <ShieldAlert size={20} color="var(--kulv-danger-text, #8C1D18)" aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--kulv-danger-text, #8C1D18)' }}>
                {language === 'en'
                  ? `Night frost risk detected in the next 7 days (${severeFrostDays.map((d) => `${d.dayName} ${d.tempMin}°C`).join(', ')})`
                  : `Tähelepanu: eelseisva 7 päeva jooksul on tuvastatud öökülmaoht! (${severeFrostDays.map((d) => `${d.dayName} ${d.tempMin}°C`).join(', ')})`}
              </div>
              <div style={{ fontSize: '12px', color: 'var(--kulv-text, #2A2E24)', marginTop: '4px', lineHeight: 1.4 }}>
                <strong>{language === 'en' ? 'Sowing advice:' : 'Külvisoovitus:'}</strong>{' '}
                {language === 'en'
                  ? 'Hold off planting heat-loving crops outdoors (tomato, cucumber, squash, basil, pepper). Close greenhouse vents in the evening and cover emerging beds with double fleece.'
                  : 'Ära istuta avamaale soojust armastavaid taimi (tomat, kurk, kõrvits, basiilik, paprika). Sulge kindlasti kasvuhoone uksed ja luugid õhtul ning kata tärkavad varajased peenrad kahekordse kattelooriga.'}
              </div>
            </div>
          </div>
        ) : hasLightFrost ? (
          <div
            style={{
              backgroundColor: 'rgba(217, 122, 61, 0.12)',
              border: '1px solid var(--kulv-accent, #D97A3D)',
              borderRadius: '10px',
              padding: '12px 14px',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '10px'
            }}
          >
            <AlertTriangle size={20} color="var(--kulv-accent-strong, #8F3E14)" aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--kulv-accent-strong, #8F3E14)' }}>
                {language === 'en'
                  ? `Ground frost risk: night lows drop to +1..+3°C (${lightFrostDays.map((d) => `${d.dayName} ${d.tempMin}°C`).join(', ')})`
                  : `Hallaoht maapinnal: öised miinimumid langevad +1..+3°C juurde (${lightFrostDays.map((d) => `${d.dayName} ${d.tempMin}°C`).join(', ')})`}
              </div>
              <div style={{ fontSize: '12px', color: 'var(--kulv-text, #2A2E24)', marginTop: '4px', lineHeight: 1.4 }}>
                <strong>{language === 'en' ? 'Sowing advice:' : 'Külvisoovitus:'}</strong>{' '}
                {language === 'en'
                  ? 'Light ground frost is possible near soil level. Hardy crops (peas, carrots, radish, chard) tolerate it well; tender seedlings need fleece protection.'
                  : 'Maapinna lähedal võib tekkida kerge halla. Külmakindlad kultuurid (hernes, porgand, redis, lehtpeet) saavad hakkama; õrnemad istikud vajavad katteloori kaitset.'}
              </div>
            </div>
          </div>
        ) : (
          <div
            style={{
              backgroundColor: 'rgba(79, 107, 69, 0.1)',
              border: '1px solid var(--kulv-primary, #4F6B45)',
              borderRadius: '10px',
              padding: '12px 14px',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '10px'
            }}
          >
            <ShieldCheck size={20} color="var(--kulv-primary, #4F6B45)" aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
            <div style={{ flex: 1 }}>
              <div className="font-mono tabular-nums" style={{ fontSize: '13px', fontWeight: 700, color: 'var(--kulv-primary, #4F6B45)' }}>
                {language === 'en'
                  ? `Frost-free week ahead (lowest night +${lowestNightTemp}°C, rainfall ${totalRain7Days.toFixed(1)} mm)`
                  : `Soodne öökülmavaba nädal (madalaim öö +${lowestNightTemp}°C, sademeid ${totalRain7Days.toFixed(1)}mm)`}
              </div>
              <div style={{ fontSize: '12px', color: 'var(--kulv-text, #2A2E24)', marginTop: '4px', lineHeight: 1.4 }}>
                <strong>{language === 'en' ? 'Sowing advice:' : 'Külvisoovitus:'}</strong>{' '}
                {language === 'en'
                  ? 'The next 7 nights stay mild. Great window for hardening off seedlings outdoors and direct-sowing cool-season crops.'
                  : 'Järgmised 7 ööd püsivad soodsalt soojad. Hea aeg taimede karastamiseks õues ja jahedamate kultuuride avamaale viimiseks.'}
              </div>
            </div>
          </div>
        )}

        {/* GDD Thermal Energy Sum & Microclimate Provenance Strip */}
        <div
          data-testid="calendar_gdd_strip"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
            backgroundColor: 'var(--kulv-surface-muted, #EFE6D4)',
            borderRadius: '10px',
            padding: '10px 12px',
            border: '1px solid var(--kulv-border, #C9BFA9)',
            fontSize: '11px'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span
                style={{
                  fontWeight: 700,
                  color: 'var(--kulv-primary, #4F6B45)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px'
                }}
              >
                <Sparkles size={13} />{' '}
                {language === 'en' ? '7d Forecast GDD (Modified):' : '7p prognoosi soojussumma (modif. GDD):'}
              </span>
              <span className="font-mono tabular-nums">
                {language === 'en' ? 'Cool (base 5°C):' : 'Külmakindlad (baas 5°C):'}{' '}
                <strong>+{gddEvaluation.modifiedGdd5} °d</strong>
              </span>
              <span aria-hidden="true" style={{ color: 'var(--kulv-border, #C9BFA9)' }}>
                ·
              </span>
              <span className="font-mono tabular-nums">
                {language === 'en' ? 'Warm (base 10°C):' : 'Soojanõudlikud (baas 10°C):'}{' '}
                <strong>+{gddEvaluation.modifiedGdd10} °d</strong>
              </span>
              <span aria-hidden="true" style={{ color: 'var(--kulv-border, #C9BFA9)' }}>
                ·
              </span>
              <span className="font-mono tabular-nums">
                {language === 'en' ? 'Local night min:' : 'Kohandatud öömiinimum:'}{' '}
                <strong>
                  {lowestNightTemp + (microclimateProfile?.averageNightOffset ?? 0) > 0 ? '+' : ''}
                  {(lowestNightTemp + (microclimateProfile?.averageNightOffset ?? 0)).toFixed(1)}°C
                </strong>
              </span>
            </div>
            <span style={{ color: 'var(--kulv-text-muted, #5F675A)', fontStyle: 'italic' }}>
              {language === 'en' ? gddEvaluation.summaryEn : gddEvaluation.summary}
            </span>
          </div>

          <div
            data-testid="calendar_climate_provenance"
            style={{
              fontSize: '10.5px',
              color: 'var(--kulv-text-muted, #5F675A)',
              borderTop: '1px solid var(--kulv-border, #C9BFA9)',
              paddingTop: '5px',
              display: 'flex',
              flexWrap: 'wrap',
              gap: '6px'
            }}
          >
            <strong style={{ color: 'var(--kulv-text, #2A2E24)' }}>
              {getProvenanceLabel(gddEvaluation.provenance, language === 'en' ? 'en' : 'et')}
            </strong>
            <span aria-hidden="true">·</span>
            <span>
              {getProvenanceLabel(
                NORDIC_PROVENANCE.microclimateCalibration(
                  microclimateProfile?.samplesCount ?? 0,
                  microclimateProfile?.averageNightOffset ?? 0
                ),
                language === 'en' ? 'en' : 'et'
              )}
            </span>
            <span aria-hidden="true">·</span>
            <span>{getProvenanceAssumption(gddEvaluation.provenance, language === 'en' ? 'en' : 'et')}</span>
          </div>
        </div>

        {/* 7-DAY HORIZONTAL FORECAST STRIP */}
        {showForecastDetails && dailyForecast.length > 0 && (
          <div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(95px, 1fr))', gap: '8px' }}>
              {dailyForecast.map((day, idx) => {
                const isSelected = selectedForecastDayIndex === idx;
                const isFreezing = day.tempMin <= 0;
                const isChilly = day.tempMin > 0 && day.tempMin <= 3;

                return (
                  <button
                    key={day.date}
                    type="button"
                    onClick={() => setSelectedForecastDayIndex(isSelected ? null : idx)}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '4px',
                      padding: '10px 6px',
                      borderRadius: '10px',
                      border: isSelected
                        ? '2px solid var(--kulv-primary, #4F6B45)'
                        : isFreezing
                          ? '1px solid var(--kulv-danger, #B85C33)'
                          : isChilly
                            ? '1px solid var(--kulv-accent, #D97A3D)'
                            : '1px solid var(--kulv-border, #C9BFA9)',
                      backgroundColor: isSelected
                        ? 'var(--kulv-surface-muted, #EFE6D4)'
                        : isFreezing
                          ? 'rgba(184, 92, 51, 0.08)'
                          : isChilly
                            ? 'rgba(217, 122, 61, 0.06)'
                            : 'var(--kulv-surface, #FFFDF8)',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                      textAlign: 'center'
                    }}
                  >
                    <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--kulv-text, #2A2E24)' }}>
                      {day.dayName}
                    </div>
                    <div style={{ fontSize: '9px', color: 'var(--kulv-text-muted, #5F675A)' }}>
                      {formatDateDisplay(day.date)}
                    </div>
                    <div style={{ fontSize: '22px', margin: '2px 0' }}>{day.icon}</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <span style={{ fontSize: '13px', fontWeight: 800, color: 'var(--kulv-text, #2A2E24)' }}>
                        {day.tempMax}°
                      </span>
                      <span
                        style={{
                          fontSize: '11px',
                          fontWeight: 700,
                          color: isFreezing
                            ? 'var(--kulv-danger-text, #8C1D18)'
                            : isChilly
                              ? 'var(--kulv-accent-strong, #8F3E14)'
                              : 'var(--kulv-text-muted, #5F675A)'
                        }}
                      >
                        {day.tempMin}°
                      </span>
                    </div>

                    {/* Night status pill */}
                    <span
                      style={{
                        fontSize: '9px',
                        padding: '1px 6px',
                        borderRadius: '4px',
                        fontWeight: 700,
                        backgroundColor: isFreezing || isChilly
                          ? 'var(--kulv-accent-soft, #F3D8C2)'
                          : 'var(--kulv-primary-soft, #E2ECE3)',
                        color: isFreezing
                          ? 'var(--kulv-danger-text, #8C1D18)'
                          : isChilly
                            ? 'var(--kulv-warning-text, #7A4B00)'
                            : 'var(--kulv-primary-strong, #243D2B)'
                      }}
                    >
                      {isFreezing
                        ? isEn
                          ? '❄️ Frost'
                          : '❄️ Öökülm'
                        : isChilly
                          ? isEn
                            ? '⚠️ Chilly'
                            : '⚠️ Hallaoht'
                          : isEn
                            ? '🌙 Safe'
                            : '🌙 Ohutu'}
                    </span>

                    {/* Precipitation info */}
                    {day.precipitationProbability !== undefined && day.precipitationProbability > 20 ? (
                      <span style={{ fontSize: '9px', color: 'var(--kulv-info-text, #0F556D)', fontWeight: 600 }}>
                        🌧️ {day.precipitationProbability}%
                      </span>
                    ) : day.precipitationSum > 0 ? (
                      <span style={{ fontSize: '9px', color: 'var(--kulv-info-text, #0F556D)', fontWeight: 600 }}>
                        {day.precipitationSum} mm
                      </span>
                    ) : (
                      <span style={{ fontSize: '9px', color: 'var(--kulv-text-muted, #5F675A)' }}>0 mm</span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Selected Day Actionable Advice Drawer */}
            {selectedDay && (
              <div
                style={{
                  marginTop: '10px',
                  backgroundColor: 'var(--kulv-surface-muted, #EFE6D4)',
                  border: '1px solid var(--kulv-border, #C9BFA9)',
                  borderRadius: '10px',
                  padding: '12px 14px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--kulv-text, #2A2E24)' }}>
                    📅 {selectedDay.dayName} ({formatDateDisplay(selectedDay.date)}){' '}
                    {isEn ? 'garden conditions:' : 'ilmastikutingimused aias:'}
                  </span>
                  <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--kulv-primary, #4F6B45)' }}>
                    {selectedDay.weatherDescription}
                  </span>
                </div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                    gap: '8px',
                    fontSize: '12px'
                  }}
                >
                  <div>
                    🌡️ <strong>{isEn ? 'Temperature:' : 'Temperatuur:'}</strong>{' '}
                    {isEn
                      ? `Day high ${selectedDay.tempMax}°C · Night low ${selectedDay.tempMin}°C`
                      : `Päeval kuni ${selectedDay.tempMax}°C · Öösel min ${selectedDay.tempMin}°C`}
                    {selectedDay.apparentTempMin != null &&
                      (isEn
                        ? ` (feels like ${selectedDay.apparentTempMin}°C overnight)`
                        : ` (tajutav öösel ${selectedDay.apparentTempMin}°C)`)}
                  </div>
                  <div>
                    💧 <strong>{isEn ? 'Precipitation:' : 'Sademed:'}</strong> {selectedDay.precipitationSum} mm
                    {selectedDay.precipitationProbability
                      ? isEn
                        ? ` (${selectedDay.precipitationProbability}% chance)`
                        : ` (${selectedDay.precipitationProbability}% tõenäosus)`
                      : ''}
                  </div>
                </div>
                <div
                  style={{ fontSize: '12px', color: 'var(--kulv-text, #2A2E24)', marginTop: '2px', lineHeight: 1.4 }}
                >
                  <strong>{isEn ? 'Garden advice:' : 'Aiatööde soovitus:'}</strong>{' '}
                  {selectedDay.tempMin <= 0 ? (
                    <span style={{ color: 'var(--kulv-danger-text, #8C1D18)' }}>
                      {isEn
                        ? 'Frost danger! Hold off on transplanting warm-season crops. Cover early outdoor beds and close greenhouse doors.'
                        : 'Öökülmaoht! Ära istuta välja soojanõudlikke taimi. Kata avamaa varajased saagid ja sulge kasvuhoone uksed.'}
                    </span>
                  ) : selectedDay.tempMin <= 3 ? (
                    <span style={{ color: 'var(--kulv-accent-strong, #8F3E14)' }}>
                      {isEn
                        ? 'Chilly night with ground-frost risk. Cold-hardy roots and peas are safe to sow; protect tender seedlings with fleece.'
                        : 'Jahe öö ja hallaoht maapinnal. Külmakindlad juurikad ja herned sobivad külvamiseks, õrnad istikud kata kattelooriga.'}
                    </span>
                  ) : selectedDay.precipitationSum > 5 ? (
                    <span style={{ color: 'var(--kulv-info-text, #0F556D)' }}>
                      {isEn
                        ? 'Notable rainfall expected. Great day for rainwater harvesting and indoor starts; bed soil may be too wet to work.'
                        : 'Märgatav vihmasadu. Hea päev vihmavee kogumiseks ja toas ettekasvatuseks; peenramuld võib olla töötlemiseks liiga märg.'}
                    </span>
                  ) : (
                    <span style={{ color: 'var(--kulv-primary, #4F6B45)' }}>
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
      </section>

      {/* Filter and Search Bar with Frost Filter (Gantt & Cards views) */}
      {viewMode !== 'seeds' && viewMode !== 'weekly' && (
      <>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '10px',
          backgroundColor: 'var(--kulv-surface, #FFFDF8)',
          border: '1px solid var(--kulv-border, #C9BFA9)',
          borderRadius: '12px',
          padding: '10px 14px'
        }}
      >
        {/* Scope Switcher: All Catalog vs My Planted Beds */}
        <div
          role="group"
          aria-label={language === 'en' ? 'Timeline crop scope' : 'Ajatelje kultuuride ulatus'}
          style={{
            display: 'inline-flex',
            backgroundColor: 'var(--kulv-surface-muted, #EFE6D4)',
            borderRadius: '9px',
            padding: '2px',
            border: '1px solid var(--kulv-border, #C9BFA9)'
          }}
        >
          <button
            type="button"
            data-testid="gantt_scope_all_btn"
            aria-pressed={ganttScope === 'all'}
            onClick={() => setGanttScope('all')}
            className="touch-target"
            style={{
              padding: '6px 10px',
              minHeight: '38px',
              borderRadius: '7px',
              border: 'none',
              fontSize: '11px',
              fontWeight: 700,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              backgroundColor: ganttScope === 'all' ? 'var(--kulv-primary, #4F6B45)' : 'transparent',
              color: ganttScope === 'all' ? 'var(--kulv-button-text, #FFFFFF)' : 'var(--kulv-text, #2A2E24)'
            }}
          >
            {language === 'en' ? 'All Catalog' : 'Kogu kataloog'}
          </button>
          <button
            type="button"
            data-testid="gantt_scope_beds_btn"
            aria-pressed={ganttScope === 'beds'}
            onClick={() => setGanttScope('beds')}
            className="touch-target"
            style={{
              padding: '6px 10px',
              minHeight: '38px',
              borderRadius: '7px',
              border: 'none',
              fontSize: '11px',
              fontWeight: 700,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              backgroundColor: ganttScope === 'beds' ? 'var(--kulv-primary, #4F6B45)' : 'transparent',
              color: ganttScope === 'beds' ? 'var(--kulv-button-text, #FFFFFF)' : 'var(--kulv-text, #2A2E24)'
            }}
          >
            {language === 'en'
              ? `My Planted Beds (${plantedBedRows.length})`
              : `Minu peenrad (${plantedBedRows.length})`}
          </button>
        </div>

        {/* Search */}
        <div style={{ position: 'relative', flex: '1 1 200px', maxWidth: '300px' }}>
          <Search
            size={16}
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: '10px',
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--kulv-text-muted, #5F675A)'
            }}
          />
          <input
            type="text"
            aria-label={language === 'en' ? 'Search crop or family' : 'Otsi taime või sugukonda'}
            placeholder={language === 'en' ? 'Search crop or family...' : 'Otsi taime või sugukonda...'}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: '100%',
              minHeight: '40px',
              padding: '8px 10px 8px 34px',
              borderRadius: '8px',
              border: '1px solid var(--kulv-border, #C9BFA9)',
              backgroundColor: 'var(--kulv-bg, #FAF6ED)',
              color: 'var(--kulv-text, #2A2E24)',
              fontSize: '12px',
              outline: 'none'
            }}
          />
        </div>

        {/* Frost-based Quick Filter */}
        <div style={{ display: 'flex', gap: '6px', overflowX: 'auto', alignItems: 'center' }}>
          {[
            { id: 'all', label: language === 'en' ? 'All crops' : 'Kõik taimed' },
            { id: 'safe_now', label: language === 'en' ? 'Hardy (safe now)' : 'Külmakindlad (ohutu külvata)' },
            { id: 'fleece_needed', label: language === 'en' ? 'Greenhouse / Fleece' : 'Kasvuhoone / katteloor' },
            { id: 'warm_only', label: language === 'en' ? 'Frost-tender' : 'Öökülmatundlikud' }
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={selectedFrostFilter === f.id}
              onClick={() => setSelectedFrostFilter(f.id as 'all' | 'safe_now' | 'fleece_needed' | 'warm_only')}
              className="touch-target"
              style={{
                padding: '6px 10px',
                minHeight: '40px',
                borderRadius: '8px',
                fontSize: '11px',
                fontWeight: 600,
                cursor: 'pointer',
                border:
                  selectedFrostFilter === f.id
                    ? '1px solid var(--kulv-primary, #4F6B45)'
                    : '1px solid var(--kulv-border, #C9BFA9)',
                backgroundColor:
                  selectedFrostFilter === f.id ? 'var(--kulv-primary, #4F6B45)' : 'var(--kulv-surface-muted, #EFE6D4)',
                color: selectedFrostFilter === f.id ? 'var(--kulv-button-text, #FFFFFF)' : 'var(--kulv-text, #2A2E24)',
                whiteSpace: 'nowrap'
              }}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {ganttScheduleNotice && (
        <div
          role="status"
          aria-live="polite"
          data-testid="gantt_schedule_notice"
          style={{
            backgroundColor: 'var(--kulv-surface, #FFFDF8)',
            border: '1px solid var(--kulv-primary, #4F6B45)',
            borderRadius: '10px',
            padding: '10px 14px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '10px',
            fontSize: '12px',
            fontWeight: 600,
            color: 'var(--kulv-text, #2A2E24)'
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <CheckCircle2 size={16} color="var(--kulv-primary, #4F6B45)" aria-hidden="true" />
            {ganttScheduleNotice}
          </span>
          <button
            type="button"
            onClick={() => setViewMode('weekly')}
            style={{
              border: '1px solid var(--kulv-border, #C9BFA9)',
              backgroundColor: 'var(--kulv-surface-muted, #EFE6D4)',
              color: 'var(--kulv-text, #2A2E24)',
              borderRadius: '8px',
              padding: '6px 10px',
              minHeight: '36px',
              fontSize: '11px',
              fontWeight: 700,
              cursor: 'pointer',
              whiteSpace: 'nowrap'
            }}
          >
            {language === 'en' ? 'Open Weekly Tasks' : 'Ava nädala tööd'}
          </button>
        </div>
      )}

      {/* Legend & Frost Markers */}
      <div
        style={{
          backgroundColor: 'var(--kulv-surface-muted, #EFE6D4)',
          borderRadius: '12px',
          padding: '10px 14px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '10px',
          border: '1px solid var(--kulv-border, #C9BFA9)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', fontWeight: 600 }}>
            <div style={{ width: '12px', height: '12px', borderRadius: '3px', backgroundColor: '#2E5A36' }} />
            <span>{isEn ? 'Indoor start' : 'Külv toas'}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', fontWeight: 600 }}>
            <div style={{ width: '12px', height: '12px', borderRadius: '3px', backgroundColor: '#70856A' }} />
            <span>{isEn ? 'Greenhouse' : 'Kasvuhoone'}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', fontWeight: 600 }}>
            <div
              style={{
                width: '12px',
                height: '12px',
                borderRadius: '3px',
                backgroundColor: 'var(--kulv-primary, #4F6B45)'
              }}
            />
            <span>{isEn ? 'Outdoor planting' : 'Avamaale istutus'}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', fontWeight: 600 }}>
            <div
              style={{
                width: '12px',
                height: '12px',
                borderRadius: '3px',
                backgroundColor: 'var(--kulv-accent, #D97A3D)'
              }}
            />
            <span>{isEn ? 'Harvest' : 'Saagikoristus'}</span>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            fontSize: '11px',
            color: 'var(--kulv-text-muted, #5F675A)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <Snowflake size={13} color="#2A6F97" />
            <span>
              {isEn ? 'Frost-free:' : 'Öökülmavaba:'} <strong>{settings.springFrostDate}</strong>
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <Snowflake size={13} color="#D97A3D" />
            <span>
              {isEn ? 'Autumn frost:' : 'Sügiskülm:'} <strong>{settings.autumnFrostDate}</strong>
            </span>
          </div>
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
