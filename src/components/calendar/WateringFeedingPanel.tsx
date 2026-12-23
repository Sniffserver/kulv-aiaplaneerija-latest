import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  CloudRain,
  Droplets,
  Home,
  Leaf,
  ListPlus,
  ShieldAlert,
  Sparkles,
  Sprout
} from 'lucide-react';
import { DailyForecastItem, GardenBed, JournalEntry, Plant, Task, WeatherInfo } from '../../types';
import {
  BedCareRecommendation,
  CareTaskBatchItem,
  IrrigationAdvisor,
  SOIL_CHARACTERISTICS,
  SoilType
} from '../../logic/irrigationAdvisor';
import { buildMorningGardenBriefing } from '../../logic/morningBriefingEngine';
import { MorningGardenBriefingCard } from '../home/MorningGardenBriefingCard';
import { EmptyState } from '../common/EmptyState';
import { GardenEmptyIllustration } from '../common/EmptyStateIllustrations';
import { formatEtBedsNeedWater, formatEtCount } from '../../i18n/estonianGrammar';

interface WateringFeedingPanelProps {
  beds: GardenBed[];
  plants: Plant[];
  tasks: Task[];
  journal?: JournalEntry[];
  weather?: WeatherInfo;
  microclimateOffset?: number;
  dailyForecast: DailyForecastItem[];
  soilType: SoilType;
  todayIso: string;
  language: 'et' | 'en';
  onSelectSoilType: (soil: SoilType) => void;
  onAddTasksBatch: (items: CareTaskBatchItem[]) => unknown;
}

type BedCareFilter = 'all' | 'needs_water' | 'shielded' | 'heavy_feeders';

const SOIL_OPTIONS: SoilType[] = ['sandy', 'loam', 'clay'];

export const WateringFeedingPanel: React.FC<WateringFeedingPanelProps> = ({
  beds,
  plants,
  tasks,
  journal = [],
  weather,
  microclimateOffset = 0,
  dailyForecast,
  soilType,
  todayIso,
  language,
  onSelectSoilType,
  onAddTasksBatch
}) => {
  const isEn = language === 'en';
  const [filter, setFilter] = useState<BedCareFilter>('all');
  const [scheduleFeedback, setScheduleFeedback] = useState<string | null>(null);

  const schedule = useMemo(
    () =>
      IrrigationAdvisor.buildGardenCareSchedule({
        dailyForecast,
        soilType,
        beds,
        plants,
        language
      }),
    [dailyForecast, soilType, beds, plants, language]
  );

  const syncedBriefing = useMemo(() => {
    const fallbackWeather: WeatherInfo = weather || {
      locationName: '',
      lat: 59.437,
      lng: 24.7536,
      temperature: dailyForecast[0]?.tempMax ?? 15,
      tempMax: dailyForecast[0]?.tempMax ?? 15,
      tempMin: dailyForecast[0]?.tempMin ?? 7,
      precipitation: dailyForecast[0]?.precipitationSum ?? 0,
      windSpeed: 10,
      weatherDescription: '',
      icon: '',
      alerts: [],
      tips: [],
      dailyForecast
    };
    return buildMorningGardenBriefing({
      weather: fallbackWeather,
      microclimateOffset,
      soilType,
      beds,
      plants,
      tasks,
      journal,
      todayDateIso: todayIso,
      language,
      careSchedule: schedule
    });
  }, [weather, dailyForecast, microclimateOffset, soilType, beds, plants, tasks, journal, todayIso, language, schedule]);

  const existingMilestoneKeys = useMemo(() => {
    const keys = new Set<string>();
    for (const task of tasks) {
      if (task.milestoneKey) {
        keys.add(task.milestoneKey);
      }
    }
    return keys;
  }, [tasks]);

  const proposedCareTasks = useMemo(
    () => IrrigationAdvisor.buildCareTasksPayload(schedule, todayIso, language),
    [schedule, todayIso, language]
  );

  const pendingCareTasks = useMemo(
    () => proposedCareTasks.filter((item) => !existingMilestoneKeys.has(item.milestoneKey)),
    [proposedCareTasks, existingMilestoneKeys]
  );

  const filteredBeds = useMemo(() => {
    return schedule.beds.filter((bed) => {
      if (filter === 'needs_water') {
        return bed.wateringUrgency === 'urgent' || bed.wateringUrgency === 'moderate';
      }
      if (filter === 'shielded') {
        return bed.isRainShielded;
      }
      if (filter === 'heavy_feeders') {
        return bed.feedingTier === 'heavy';
      }
      return true;
    });
  }, [schedule.beds, filter]);

  const handleScheduleCareTasks = () => {
    if (proposedCareTasks.length === 0) {
      setScheduleFeedback(
        isEn
          ? 'No urgent watering or heavy-feeder tasks needed right now.'
          : 'Hetkel ei ole kiireloomulisi kastmis- ega väetamistöid vaja lisada.'
      );
      return;
    }

    if (pendingCareTasks.length === 0) {
      setScheduleFeedback(
        isEn
          ? 'All weekly watering and feeding tasks are already in your task list.'
          : 'Kõik selle nädala kastmis- ja väetamistööd on juba tööde nimekirjas.'
      );
      return;
    }

    onAddTasksBatch(pendingCareTasks);
    setScheduleFeedback(
      isEn
        ? `Added ${pendingCareTasks.length} care ${pendingCareTasks.length === 1 ? 'task' : 'tasks'} to your weekly plan.`
        : `Lisatud ${formatEtCount(pendingCareTasks.length, 'hooldustöö', 'hooldustööd')} sinu nädala plaani.`
    );
  };

  const handleScheduleSingleBed = (bedId: string, bedName: string) => {
    const bedItems = pendingCareTasks.filter((item) => item.bedId === bedId);
    if (bedItems.length === 0) return;
    onAddTasksBatch(bedItems);
    setScheduleFeedback(
      isEn
        ? `Added ${bedItems.length} care ${bedItems.length === 1 ? 'task' : 'tasks'} for ${bedName}.`
        : `Lisatud ${formatEtCount(bedItems.length, 'hooldustöö', 'hooldustööd')} peenrale ${bedName}.`
    );
  };

  const getUrgencyVisual = (level: BedCareRecommendation['wateringUrgency']) => {
    if (level === 'urgent') {
      return {
        label: isEn ? 'Deep water' : 'Sügav kastmine',
        textClass: 'text-[var(--kulv-danger-text,#8C1D18)] dark:text-red-300',
        surfaceClass: 'bg-[var(--kulv-accent-soft,#F3D8C2)] dark:bg-red-950/45',
        icon: <ShieldAlert size={15} aria-hidden="true" />
      };
    }
    if (level === 'moderate') {
      return {
        label: isEn ? 'Water soon' : 'Kasta lähiajal',
        textClass: 'text-[var(--kulv-accent-strong,#8F3E14)] dark:text-amber-300',
        surfaceClass: 'bg-[var(--kulv-accent-soft,#F3D8C2)] dark:bg-amber-950/45',
        icon: <Droplets size={15} aria-hidden="true" />
      };
    }
    if (level === 'excess') {
      return {
        label: isEn ? 'Rain covers' : 'Vihm kastab',
        textClass: 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]',
        surfaceClass: 'bg-[var(--kulv-primary-soft,#E2ECE3)] dark:bg-emerald-950/45',
        icon: <CloudRain size={15} aria-hidden="true" />
      };
    }
    return {
      label: isEn ? 'Balanced' : 'Tasakaalus',
      textClass: 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]',
      surfaceClass: 'bg-[var(--kulv-primary-soft,#E2ECE3)] dark:bg-emerald-950/45',
      icon: <CheckCircle2 size={15} aria-hidden="true" />
    };
  };

  const getFeedingTierLabel = (tier: BedCareRecommendation['feedingTier']) => {
    if (tier === 'heavy') {
      return isEn ? 'Heavy feeder' : 'Nõudlik toitainetele';
    }
    if (tier === 'moderate') {
      return isEn ? 'Moderate feeder' : 'Mõõdukas toitainevajadus';
    }
    return isEn ? 'Light feeder' : 'Vähenõudlik';
  };

  const adviceVisual = getUrgencyVisual(schedule.advice.level);

  return (
    <section
      data-testid="watering_feeding_panel"
      aria-label={isEn ? 'Watering and organic feeding schedule' : 'Kastmise ja maheväetamise plaan'}
      className="flex flex-col gap-5"
    >
      {/* Synced Live 3-Signal Briefing (identical engine to Home Morning Briefing) */}
      {beds.length > 0 && (
        <MorningGardenBriefingCard
          briefing={syncedBriefing}
          language={language}
          variant="care"
          locationLabel={weather?.locationName}
          temperatureC={weather?.temperature}
        />
      )}

      {/* Top Calm Header & Rainfall Summary Card */}
      <div className="rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] p-4 sm:p-5 flex flex-col gap-4">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-serif-display text-lg sm:text-xl font-bold text-[var(--kulv-text,#2A2E24)] m-0">
              {isEn ? 'Rainfall-Tuned Watering & Organic Feeding' : 'Ilmapõhine kastmis- ja maheväetamisplaan'}
            </h2>
            <p className="text-xs sm:text-[13px] text-[var(--kulv-text-muted,#5F675A)] mt-1 mb-0">
              {isEn
                ? 'Combines your 7-day rain forecast, soil retention profile, greenhouse cover, and crop nutrient demand.'
                : 'Ühendab 7-päevase sademete prognoosi, mullatüübi, kasvuhoonekatte ja taimede toitainevajaduse.'}
            </p>
          </div>

          <button
            type="button"
            data-testid="care_schedule_tasks_btn"
            onClick={handleScheduleCareTasks}
            disabled={beds.length === 0}
            className="min-h-[44px] px-4 rounded-xl bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer hover:opacity-95 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
          >
            <ListPlus size={16} aria-hidden="true" />
            <span>
              {pendingCareTasks.length > 0
                ? isEn
                  ? `Schedule ${pendingCareTasks.length} care ${pendingCareTasks.length === 1 ? 'task' : 'tasks'}`
                  : `Lisa ${formatEtCount(pendingCareTasks.length, 'hooldustöö', 'hooldustööd')}`
                : isEn
                  ? 'Weekly care synced'
                  : 'Hooldustööd lisatud'}
            </span>
          </button>
        </div>

        <p
          data-testid="watering_step_helper"
          className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed"
        >
          {isEn
            ? '1. Check beds needing water soon · 2. Review the 7-day rain outlook · 3. Add care tasks to your week in one tap.'
            : '1. Vaata kiiresti kastmist vajavaid peenraid · 2. Kontrolli vihmaprognoosi · 3. Lisa hooldustööd ühe klõpsuga nädalakavasse.'}
        </p>

        {scheduleFeedback && (
          <div
            role="status"
            data-testid="care_schedule_feedback"
            className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-primary-soft,#E2ECE3)]/50 px-3.5 py-2.5 text-xs sm:text-[13px] text-[var(--kulv-text,#2A2E24)] flex items-center gap-2"
          >
            <CheckCircle2 size={15} className="text-[var(--kulv-primary,#355E3B)] shrink-0" aria-hidden="true" />
            <span>{scheduleFeedback}</span>
          </div>
        )}

        {/* Unboxed 3-Metric Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 border-t border-[var(--kulv-border,#C9BFA9)]/60">
          <div className="pt-2">
            <div className="text-xs font-medium text-[var(--kulv-text-muted,#5F675A)]">
              {isEn ? '7-Day Rain Forecast' : '7 päeva sademed'}
            </div>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span
                data-testid="care_total_rain_value"
                className="text-xl font-bold tabular-nums text-[var(--kulv-text,#2A2E24)]"
              >
                {schedule.advice.totalRain7Days.toFixed(1)} mm
              </span>
              <span className="text-xs text-[var(--kulv-text-muted,#5F675A)] tabular-nums">
                {schedule.advice.consecutiveDryDays > 0
                  ? isEn
                    ? `· ${schedule.advice.consecutiveDryDays} dry ${schedule.advice.consecutiveDryDays === 1 ? 'day' : 'days'}`
                    : `· ${formatEtCount(schedule.advice.consecutiveDryDays, 'kuiv päev', 'kuiva päeva')}`
                  : isEn
                    ? '· Rain arriving'
                    : '· Vihm tulekul'}
              </span>
            </div>
          </div>

          <div className="pt-2">
            <div className="text-xs font-medium text-[var(--kulv-text-muted,#5F675A)]">
              {isEn ? 'Estimated Water Need' : 'Hinnanguline veevajadus'}
            </div>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span
                data-testid="care_total_liters_value"
                className="text-xl font-bold tabular-nums text-[var(--kulv-text,#2A2E24)]"
              >
                ~{schedule.totalLitersNeeded} L
              </span>
              <span className="text-xs text-[var(--kulv-text-muted,#5F675A)] tabular-nums">
                {isEn
                  ? `· ${schedule.bedsNeedingWaterCount} ${schedule.bedsNeedingWaterCount === 1 ? 'bed' : 'beds'} due`
                  : `· ${formatEtBedsNeedWater(schedule.bedsNeedingWaterCount)}`}
              </span>
            </div>
          </div>

          <div className="pt-2">
            <div className="text-xs font-medium text-[var(--kulv-text-muted,#5F675A)]">
              {isEn ? 'Protected & Heavy Feeders' : 'Katte all ja nõudlikud'}
            </div>
            <div className="mt-0.5 flex items-baseline gap-2 text-sm font-semibold tabular-nums text-[var(--kulv-text,#2A2E24)]">
              <span>
                {isEn
                  ? `${schedule.greenhouseBedCount} rain-shielded`
                  : `${schedule.greenhouseBedCount} vihmavarjus`}
              </span>
              <span aria-hidden="true" className="text-[var(--kulv-text-muted,#5F675A)] font-normal">
                ·
              </span>
              <span>
                {isEn
                  ? `${schedule.heavyFeederBedCount} heavy feeders`
                  : `${schedule.heavyFeederBedCount} nõudlikku`}
              </span>
            </div>
          </div>
        </div>

        {/* Rainfall Advisory Hairline Callout */}
        <div
          data-testid="care_irrigation_callout"
          className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#F7F4EC)] p-3.5 flex items-start gap-3"
        >
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${adviceVisual.surfaceClass} ${adviceVisual.textClass}`}
          >
            {adviceVisual.icon}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
              <span>{schedule.advice.headline}</span>
              <span aria-hidden="true" className="text-[var(--kulv-text-muted,#5F675A)] font-normal">
                ·
              </span>
              <span className={`text-xs font-semibold ${adviceVisual.textClass}`}>{adviceVisual.label}</span>
            </div>
            <p className="text-xs sm:text-[13px] text-[var(--kulv-text-muted,#5F675A)] mt-1 mb-0 leading-relaxed">
              {schedule.advice.advice}
            </p>
          </div>
        </div>

        {/* Soil Profile Selector */}
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
              {isEn ? 'Garden Soil Profile' : 'Aia mullatüüp'}
            </span>
            <span className="text-xs text-[var(--kulv-text-muted,#5F675A)]">
              {isEn
                ? SOIL_CHARACTERISTICS[soilType].dryingSpeedEn
                : SOIL_CHARACTERISTICS[soilType].dryingSpeed}
            </span>
          </div>

          <div
            role="radiogroup"
            aria-label={isEn ? 'Select garden soil type' : 'Vali aia mullatüüp'}
            className="grid grid-cols-1 sm:grid-cols-3 gap-2"
          >
            {SOIL_OPTIONS.map((option) => {
              const info = SOIL_CHARACTERISTICS[option];
              const isSelected = soilType === option;
              return (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  data-testid={`care_soil_option_${option}`}
                  onClick={() => onSelectSoilType(option)}
                  className={`min-h-[44px] px-3.5 py-2.5 rounded-xl border text-left transition-colors cursor-pointer flex flex-col justify-center ${
                    isSelected
                      ? 'border-[var(--kulv-primary,#355E3B)] bg-[var(--kulv-primary-soft,#E2ECE3)]/65 text-[var(--kulv-text,#2A2E24)]'
                      : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#355E3B)]/60'
                  }`}
                >
                  <span className="text-xs sm:text-[13px] font-semibold whitespace-nowrap">
                    {isEn ? info.nameEn : info.name}
                  </span>
                  <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] mt-0.5">
                    {isEn ? info.retentionEn : info.retention}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Per-Bed Filter Strip + List */}
      {beds.length === 0 ? (
        <EmptyState
          illustration={<GardenEmptyIllustration />}
          title={isEn ? 'No garden beds yet' : 'Peenraid pole veel loodud'}
          description={
            isEn
              ? 'Add raised beds, open beds, or a greenhouse to receive bed-by-bed watering volumes and organic feeding schedules.'
              : 'Lisa kõrgpeenrad, avamaapeenrad või kasvuhoone, et näha peenrapõhiseid kastmiskoguseid ja maheväetamise rütmi.'
          }
          testId="care-empty-beds-state"
        />
      ) : (
        <div className="flex flex-col gap-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <h3 className="text-sm font-bold text-[var(--kulv-text,#2A2E24)] m-0">
              {isEn ? 'Per-Bed Watering & Organic Feeding Guide' : 'Peenrapõhine kastmine ja maheväetamine'}
            </h3>

            <div
              role="group"
              aria-label={isEn ? 'Filter beds by care need' : 'Filtreeri peenraid hooldusvajaduse järgi'}
              className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0"
            >
              {(
                [
                  { id: 'all', label: isEn ? `All (${schedule.beds.length})` : `Kõik (${schedule.beds.length})` },
                  {
                    id: 'needs_water',
                    label: isEn
                      ? `Needs water (${schedule.bedsNeedingWaterCount})`
                      : `Vajab vett (${schedule.bedsNeedingWaterCount})`
                  },
                  {
                    id: 'shielded',
                    label: isEn
                      ? `Rain-shielded (${schedule.greenhouseBedCount})`
                      : `Vihmavarjus (${schedule.greenhouseBedCount})`
                  },
                  {
                    id: 'heavy_feeders',
                    label: isEn
                      ? `Heavy feeders (${schedule.heavyFeederBedCount})`
                      : `Nõudlikud (${schedule.heavyFeederBedCount})`
                  }
                ] as const
              ).map((tab) => {
                const active = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-testid={`care_filter_${tab.id}`}
                    aria-pressed={active}
                    onClick={() => setFilter(tab.id)}
                    className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap border cursor-pointer transition-colors ${
                      active
                        ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] border-[var(--kulv-primary,#4F6B45)]'
                        : 'bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text-muted,#5F675A)] border-[var(--kulv-border,#C9BFA9)] hover:text-[var(--kulv-text,#2A2E24)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {filteredBeds.length === 0 ? (
            <div className="rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-6 text-center text-sm text-[var(--kulv-text-muted,#5F675A)]">
              {isEn
                ? 'No beds match the selected care filter right now.'
                : 'Ükski peenar ei vasta valitud hooldusfiltrile.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filteredBeds.map((bed) => {
                const visual = getUrgencyVisual(bed.wateringUrgency);
                const bedProposedTasks = proposedCareTasks.filter((item) => item.bedId === bed.bedId);
                const bedPendingTasks = pendingCareTasks.filter((item) => item.bedId === bed.bedId);
                return (
                  <article
                    key={bed.bedId}
                    data-testid={`care_bed_card_${bed.bedId}`}
                    className="rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] p-4 flex flex-col gap-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h4 className="text-sm sm:text-[15px] font-bold text-[var(--kulv-text,#2A2E24)] m-0 truncate">
                          {bed.bedName}
                        </h4>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--kulv-text-muted,#5F675A)]">
                          <span className="inline-flex items-center gap-1">
                            {bed.isRainShielded ? (
                              <Home size={12} aria-hidden="true" />
                            ) : (
                              <Sprout size={12} aria-hidden="true" />
                            )}
                            <span>{bed.coverLabel}</span>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{bed.areaM2.toFixed(1)} m²</span>
                          {bed.plantCount > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">
                                {bed.plantCount} {isEn ? 'plants' : 'taime'}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-base font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)]">
                          {bed.totalLiters > 0 ? `~${bed.totalLiters} L` : '0 L'}
                        </div>
                        <div className={`text-[11px] font-semibold inline-flex items-center gap-1 ${visual.textClass}`}>
                          {visual.icon}
                          <span>{visual.label}</span>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2 pt-2.5 border-t border-[var(--kulv-border,#C9BFA9)]/60 text-xs">
                      <div className="flex items-start gap-2">
                        <Droplets
                          size={14}
                          className="text-[var(--kulv-primary,#355E3B)] dark:text-[var(--kulv-primary,#A7C080)] mt-0.5 shrink-0"
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <span className="font-semibold text-[var(--kulv-text,#2A2E24)]">
                            {bed.wateringCadenceLabel}
                          </span>
                          {bed.litersPerM2 > 0 && (
                            <span className="text-[var(--kulv-text-muted,#5F675A)] font-mono tabular-nums">
                              {' '}
                              · {bed.litersPerM2} L/m²
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-start gap-2">
                        <Leaf
                          size={14}
                          className="text-[var(--kulv-accent,#B85D19)] dark:text-amber-300 mt-0.5 shrink-0"
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <span className="font-semibold text-[var(--kulv-text,#2A2E24)]">
                            {getFeedingTierLabel(bed.feedingTier)}
                          </span>
                          <span className="text-[var(--kulv-text-muted,#5F675A)]">
                            {' '}
                            — {bed.organicFeedRecommendation}
                          </span>
                        </div>
                      </div>

                      {bed.priorityCrops.length > 0 && (
                        <div className="flex items-start gap-2 text-[var(--kulv-text-muted,#5F675A)]">
                          <Sparkles size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
                          <span>
                            {isEn ? 'Key crops: ' : 'Põhikultuurid: '}
                            <strong className="font-medium text-[var(--kulv-text,#2A2E24)]">
                              {bed.priorityCrops.join(', ')}
                            </strong>
                          </span>
                        </div>
                      )}
                    </div>

                    {bedProposedTasks.length > 0 && (
                      <div className="pt-2.5 mt-auto border-t border-[var(--kulv-border,#C9BFA9)]/50 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                          {bedPendingTasks.length > 0
                            ? isEn
                              ? `${bedPendingTasks.length} care ${bedPendingTasks.length === 1 ? 'task' : 'tasks'} ready`
                              : `${bedPendingTasks.length} hooldustööd ootel`
                            : isEn
                              ? 'Care tasks synced'
                              : 'Hooldustööd lisatud'}
                        </span>
                        <button
                          type="button"
                          data-testid={`care_bed_schedule_btn_${bed.bedId}`}
                          disabled={bedPendingTasks.length === 0}
                          onClick={() => handleScheduleSingleBed(bed.bedId, bed.bedName)}
                          className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] hover:border-[var(--kulv-primary,#4F6B45)] disabled:opacity-55 disabled:cursor-default text-xs font-semibold text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
                        >
                          {bedPendingTasks.length > 0 ? (
                            <>
                              <ListPlus size={14} aria-hidden="true" />
                              <span>{isEn ? 'Add to plan' : 'Lisa plaani'}</span>
                            </>
                          ) : (
                            <>
                              <CheckCircle2
                                size={14}
                                className="text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]"
                                aria-hidden="true"
                              />
                              <span>{isEn ? 'Added' : 'Lisatud'}</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
