import React, { useMemo, useRef, useState } from 'react';
import {
  Snowflake,
  ShieldCheck,
  ShieldAlert,
  Thermometer,
  RefreshCw,
  CheckCircle2,
  Undo2,
  Plus,
  Trash2,
  ChevronDown,
  ChevronUp,
  MapPin,
  ArrowDown,
  Compass,
  CalendarPlus,
  X
} from 'lucide-react';
import { AppSettings, GardenBed, Plant, Task, WeatherInfo } from '../../types';
import { CropProtectionType, EstonianRegionId } from '../../types/rotation';
import { PROTECTION_OFFSETS } from '../../logic/estonianFrostEngine';
import { MicroclimateProfile } from '../../logic/microclimateEngine';
import {
  buildFrostWatchIcs,
  buildHomeFrostMicroclimateAdvisory,
  FrostSeverityLevel
} from '../../logic/homeFrostMicroclimateEngine';
import { DEFAULT_GARDEN_TIMEZONE, getTodayPartsInTimeZone } from '../../logic/dateTime';
import { resolveWeatherProvenance } from '../../logic/weatherProvenance';

export interface EstonianFrostMicroclimateWidgetProps {
  regionId: EstonianRegionId;
  onChangeRegion: (regionId: EstonianRegionId) => void;
  weather?: WeatherInfo;
  isWeatherLoading?: boolean;
  onRefreshWeather?: () => void;
  beds: GardenBed[];
  plants: Plant[];
  tasks: Task[];
  settings?: AppSettings;
  microclimateProfile?: MicroclimateProfile;
  onAddMicroclimateSample: (input: {
    forecastMin: number;
    measuredMin: number;
    environment: 'open_bed' | 'greenhouse' | 'cold_frame';
    date?: string;
  }) => void;
  onRemoveMicroclimateSample: (sampleId: string) => void;
  onCreateFrostTask: (draft: {
    title: string;
    dueDate: string;
    milestoneKey: string;
    bedId: string | null;
    bedName: string | null;
  }) => string;
  onUndoFrostTask: (taskId: string) => void;
  onScrollToClimateDetails?: () => void;
  onAskAdvisor?: (opts: { initialPrompt: string; focusBedId?: string }) => void;
  language: 'et' | 'en';
  now?: Date;
}

const REGION_ORDER: EstonianRegionId[] = ['north_coast', 'central', 'southeast', 'islands'];
const PROTECTION_ORDER: CropProtectionType[] = ['none', 'fleece', 'cold_frame', 'greenhouse'];

export const EstonianFrostMicroclimateWidget: React.FC<EstonianFrostMicroclimateWidgetProps> = ({
  regionId,
  onChangeRegion,
  weather,
  isWeatherLoading = false,
  onRefreshWeather,
  beds,
  plants,
  tasks,
  microclimateProfile,
  onAddMicroclimateSample,
  onRemoveMicroclimateSample,
  onCreateFrostTask,
  onUndoFrostTask,
  onScrollToClimateDetails,
  onAskAdvisor,
  language,
  now
}) => {
  const isEn = language === 'en';
  const timeZone = weather?.timezone || DEFAULT_GARDEN_TIMEZONE;
  const today = useMemo(() => getTodayPartsInTimeZone(timeZone, now), [timeZone, now]);

  const [simulatedProtection, setSimulatedProtection] = useState<CropProtectionType>('none');
  const [selectedNightDate, setSelectedNightDate] = useState<string | null>(null);
  const [showCalibrator, setShowCalibrator] = useState<boolean>(false);
  const [sampleEnv, setSampleEnv] = useState<'open_bed' | 'greenhouse' | 'cold_frame'>('open_bed');
  const [forecastMinInput, setForecastMinInput] = useState<string>(() =>
    String(weather?.dailyForecast?.[0]?.tempMin ?? weather?.tempMin ?? 2)
  );
  const [measuredMinInput, setMeasuredMinInput] = useState<string>(() =>
    String(weather?.dailyForecast?.[0]?.tempMin ?? weather?.tempMin ?? 1)
  );
  const [calibrationError, setCalibrationError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<{
    message: string;
    undoTaskId?: string;
  } | null>(null);

  const coverButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const nightButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const advisory = useMemo(
    () =>
      buildHomeFrostMicroclimateAdvisory({
        regionId,
        dailyForecast: weather?.dailyForecast || [],
        microclimateProfile,
        simulatedProtection,
        beds,
        allPlants: plants,
        tasks,
        todayIso: today.isoDate,
        language,
        weatherSource: weather?.source,
        year: today.year,
        timeZone
      }),
    [
      regionId,
      weather?.dailyForecast,
      weather?.source,
      microclimateProfile,
      simulatedProtection,
      beds,
      plants,
      tasks,
      today.isoDate,
      today.year,
      language,
      timeZone
    ]
  );

  const formatTemp = (val: number | null): string => {
    if (val === null) return '—';
    return `${val > 0 ? '+' : ''}${val.toFixed(1)}°C`;
  };

  const provenance = useMemo(
    () => resolveWeatherProvenance({ weather, microclimateProfile, now }),
    [weather, microclimateProfile, now]
  );

  const severityMeta = (level: FrostSeverityLevel): { label: string; textClass: string; icon: React.ReactNode } => {
    if (!provenance.isDataReliable && level === 'none') {
      return {
        label: isEn ? provenance.noAlertLabelEn : provenance.noAlertLabelEt,
        textClass: 'text-[var(--kulv-warning-text,#7A4B00)] dark:text-[#FBBF24]',
        icon: <ShieldAlert size={15} className="shrink-0" aria-hidden="true" />
      };
    }
    switch (level) {
      case 'severe':
        return {
          label: isEn ? 'Severe Frost Risk' : 'Tugev öökülmarisk',
          textClass: 'text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#F87171]',
          icon: <ShieldAlert size={15} className="shrink-0" aria-hidden="true" />
        };
      case 'moderate':
        return {
          label: isEn ? 'Moderate Frost Risk' : 'Mõõdukas öökülmaoht',
          textClass: 'text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#F87171]',
          icon: <Snowflake size={15} className="shrink-0" aria-hidden="true" />
        };
      case 'light':
        return {
          label: isEn ? 'Light Ground Frost' : 'Kerge maapinnakülm',
          textClass: 'text-[var(--kulv-warning-text,#7A4B00)] dark:text-[#FBBF24]',
          icon: <Snowflake size={15} className="shrink-0" aria-hidden="true" />
        };
      case 'watch':
        return {
          label: isEn ? 'Chilly Night Watch' : 'Jahe öö · jälgi õrnu',
          textClass: 'text-[var(--kulv-warning-text,#7A4B00)] dark:text-[#FBBF24]',
          icon: <Thermometer size={15} className="shrink-0" aria-hidden="true" />
        };
      default:
        return {
          label: isEn ? provenance.noAlertLabelEn : provenance.noAlertLabelEt,
          textClass: 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]',
          icon: <ShieldCheck size={15} className="shrink-0" aria-hidden="true" />
        };
    }
  };

  const shortRegionName = (id: EstonianRegionId): string => {
    if (id === 'north_coast') return isEn ? 'North Coast (5b)' : 'Põhja-Eesti (5b)';
    if (id === 'central') return isEn ? 'Central (5a)' : 'Kesk-Eesti (5a)';
    if (id === 'southeast') return isEn ? 'South / SE (5a)' : 'Lõuna- ja Kagu-Eesti (5a)';
    return isEn ? 'West & Islands (6a)' : 'Lääne-Eesti ja saared (6a)';
  };

  const shortProtectionLabel = (type: CropProtectionType): string => {
    if (type === 'none') return isEn ? 'Open (0°)' : 'Avamaa (0°)';
    if (type === 'fleece') return isEn ? 'Fleece (+2°)' : 'Katteloor (+2°)';
    if (type === 'cold_frame') return isEn ? 'Tunnel (+3°)' : 'Kiletunnel (+3°)';
    return isEn ? 'Greenhouse (+2.5°)' : 'Kasvuhoone (+2.5°)';
  };

  const handleScheduleFrostTask = () => {
    if (advisory.taskDraft.alreadyScheduled) {
      setStatusNotice({
        message: isEn
          ? 'A frost protection task for this window is already in your task list.'
          : 'Selle perioodi öökülma kaitse ülesanne on juba sinu tööde nimekirjas.'
      });
      return;
    }

    const title = isEn ? advisory.taskDraft.titleEn : advisory.taskDraft.titleEt;
    const createdId = onCreateFrostTask({
      title,
      dueDate: advisory.taskDraft.dueDate,
      milestoneKey: advisory.taskDraft.milestoneKey,
      bedId: advisory.taskDraft.bedId,
      bedName: advisory.taskDraft.bedName
    });

    setStatusNotice({
      message: isEn
        ? `Added frost protection task for ${advisory.taskDraft.dueDate}.`
        : `Lisati öökülma kaitse ülesanne (${advisory.taskDraft.dueDate}).`,
      undoTaskId: createdId
    });
  };

  const handleScheduleAllAtRiskBeds = () => {
    const dueDate = advisory.taskDraft.dueDate;
    let createdCount = 0;
    for (const bed of advisory.atRiskBeds) {
      const key = `frost_cover_${dueDate}_${bed.bedId}`;
      const alreadyExists = tasks.some((t) => !t.completed && t.milestoneKey === key);
      if (alreadyExists) continue;
      const minLabel = formatTemp(bed.projectedMinC);
      const title = isEn
        ? `Frost cover (${minLabel}): protect ${bed.bedName}`
        : `Öökülma kaitse (${minLabel}): kata ${bed.bedName}`;
      onCreateFrostTask({
        title,
        dueDate,
        milestoneKey: key,
        bedId: bed.bedId,
        bedName: bed.bedName
      });
      createdCount += 1;
    }
    setStatusNotice({
      message:
        createdCount > 0
          ? isEn
            ? `Scheduled ${createdCount} bed-specific frost cover ${createdCount === 1 ? 'task' : 'tasks'} for ${dueDate}.`
            : `Lisati ${createdCount} peenrapõhist öökülma kaitse ülesannet (${dueDate}).`
          : isEn
            ? 'All at-risk beds already have frost cover tasks scheduled.'
            : 'Kõigil ohustatud peenardel on öökülma kaitse ülesanded juba lisatud.'
    });
  };

  const handleExportFrostIcs = (targetDate?: string, targetMinC?: number) => {
    const dateIso = targetDate || advisory.coldestNight?.date || today.isoDate;
    const minTempC =
      typeof targetMinC === 'number'
        ? targetMinC
        : advisory.coldestNight?.calibratedMinC ?? 0;
    const ics = buildFrostWatchIcs({
      dateIso,
      minTempC,
      regionName: isEn ? advisory.region.nameEn : advisory.region.nameEt,
      bedNames: advisory.atRiskBeds.map((b) => b.bedName),
      language
    });
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `kulv-frost-watch-${dateIso}.ics`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setStatusNotice({
      message: isEn
        ? `Downloaded calendar frost reminder for ${dateIso}.`
        : `Laaditi alla öökülma kalendrimeeldetuletus (${dateIso}).`
    });
  };

  const handleUndoTask = () => {
    if (!statusNotice?.undoTaskId) return;
    onUndoFrostTask(statusNotice.undoTaskId);
    setStatusNotice({
      message: isEn ? 'Removed frost protection task.' : 'Öökülma kaitse ülesanne eemaldati.'
    });
  };

  const handleSaveThermometer = (e: React.FormEvent) => {
    e.preventDefault();
    const forecastNum = Number(forecastMinInput.replace(',', '.'));
    const measuredNum = Number(measuredMinInput.replace(',', '.'));
    if (!Number.isFinite(forecastNum) || !Number.isFinite(measuredNum)) {
      setCalibrationError(
        isEn ? 'Enter valid numeric temperatures in °C.' : 'Sisesta kehtivad temperatuurid (°C).'
      );
      return;
    }
    if (forecastNum < -45 || forecastNum > 45 || measuredNum < -45 || measuredNum > 55) {
      setCalibrationError(
        isEn
          ? 'Temperatures must be within -45°C to +55°C.'
          : 'Temperatuurid peavad jääma vahemikku -45°C kuni +55°C.'
      );
      return;
    }
    setCalibrationError(null);
    onAddMicroclimateSample({
      forecastMin: forecastNum,
      measuredMin: measuredNum,
      environment: sampleEnv,
      date: today.isoDate
    });
    const delta = Number((measuredNum - forecastNum).toFixed(1));
    setStatusNotice({
      message: isEn
        ? `Saved backyard reading (${delta >= 0 ? '+' : ''}${delta.toFixed(1)}°C offset). All 7 nights recalibrated.`
        : `Termomeetri lugem salvestatud (${delta >= 0 ? '+' : ''}${delta.toFixed(1)}°C nihe). 7 öö prognoos on uuendatud.`
    });
  };

  const activeSeverity = severityMeta(advisory.simulatedRiskLevel);
  const samples = microclimateProfile?.samples || [];
  const selectedNight = useMemo(
    () => (selectedNightDate ? advisory.nights.find((n) => n.date === selectedNightDate) ?? null : null),
    [advisory.nights, selectedNightDate]
  );

  const handleCoverKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    let nextIndex: number | null = null;
    if (e.key === 'ArrowRight') nextIndex = (currentIndex + 1) % PROTECTION_ORDER.length;
    else if (e.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + PROTECTION_ORDER.length) % PROTECTION_ORDER.length;
    else if (e.key === 'Home') nextIndex = 0;
    else if (e.key === 'End') nextIndex = PROTECTION_ORDER.length - 1;

    if (nextIndex !== null) {
      e.preventDefault();
      setSimulatedProtection(PROTECTION_ORDER[nextIndex]);
      coverButtonRefs.current[nextIndex]?.focus();
    }
  };

  const handleNightKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    if (advisory.nights.length === 0) return;
    let nextIndex: number | null = null;
    if (e.key === 'ArrowRight') nextIndex = (currentIndex + 1) % advisory.nights.length;
    else if (e.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + advisory.nights.length) % advisory.nights.length;
    else if (e.key === 'Home') nextIndex = 0;
    else if (e.key === 'End') nextIndex = advisory.nights.length - 1;

    if (nextIndex !== null) {
      e.preventDefault();
      setSelectedNightDate(advisory.nights[nextIndex].date);
      nightButtonRefs.current[nextIndex]?.focus();
    }
  };

  return (
    <section
      id="estonian-frost-microclimate-widget"
      data-testid="estonian_frost_microclimate_widget"
      aria-labelledby="frost-widget-heading"
      className="rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] overflow-hidden flex flex-col"
    >
      {/* Top Row: Herbarium Archival Header with Region Metadata & Live Risk Verdict */}
      <div className="kulv-herbarium-surface px-4 sm:px-5 pt-4 sm:pt-5 pb-3.5 border-b border-[var(--kulv-border,#C9BFA9)]/70 flex flex-col md:flex-row md:items-start justify-between gap-3">
        <div className="min-w-0 flex flex-col gap-1">
          <div className="flex items-center gap-2 text-xs text-[var(--kulv-text-muted,#5F675A)] flex-wrap">
            <span className={`inline-flex items-center gap-1 font-bold ${activeSeverity.textClass}`} data-testid="frost_risk_status_label">
              {activeSeverity.icon}
              <span>{activeSeverity.label}</span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums font-semibold text-[var(--kulv-text,#2A2E24)]">
              {isEn ? `Zone ${advisory.region.hardinessZone}` : `Tsoon ${advisory.region.hardinessZone}`}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {isEn
                ? `Frost-free ${advisory.climatology.springFrostDate}–${advisory.climatology.autumnFrostDate} (${advisory.climatology.frostFreeDays}d)`
                : `Öökülmavaba ${advisory.climatology.springFrostDate}–${advisory.climatology.autumnFrostDate} (${advisory.climatology.frostFreeDays} p)`}
            </span>
          </div>

          <h2
            id="frost-widget-heading"
            className="font-serif-display m-0 text-lg sm:text-xl font-bold text-[var(--kulv-text,#2A2E24)] text-balance"
          >
            {isEn ? 'Estonian Frost Alerts & Microclimate' : 'Eesti öökülma valve ja mikrokliima'}
          </h2>

          <div
            data-testid="frost_provenance_strip"
            className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[var(--kulv-text-muted,#5F675A)]"
          >
            <span className="font-semibold text-[var(--kulv-text,#2A2E24)]">
              {isEn ? provenance.provenanceLabelEn : provenance.provenanceLabelEt}
            </span>
            <span aria-hidden="true">·</span>
            <span
              data-testid="frost_forecast_timestamp"
              className={`font-mono tabular-nums ${
                !provenance.isDataReliable
                  ? 'font-semibold text-[var(--kulv-warning-text,#7A4B00)] dark:text-[#FBBF24]'
                  : ''
              }`}
            >
              {isEn ? provenance.timestampLabelEn : provenance.timestampLabelEt}
            </span>
          </div>
        </div>

        {/* Region Selector & Forecast Refresh */}
        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <label className="inline-flex items-center gap-1.5 text-xs text-[var(--kulv-text-muted,#5F675A)]">
            <MapPin size={14} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
            <span className="sr-only">
              {isEn ? 'Estonian frost region' : 'Eesti öökülmapiirkond'}
            </span>
            <select
              data-testid="frost_region_select"
              aria-label={isEn ? 'Estonian frost region' : 'Eesti öökülmapiirkond'}
              value={regionId}
              onChange={(e) => onChangeRegion(e.target.value as EstonianRegionId)}
              className="min-h-[44px] px-3 py-1.5 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-base sm:text-xs font-semibold text-[var(--kulv-text,#2A2E24)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)] focus-visible:ring-offset-1"
            >
              {REGION_ORDER.map((id) => (
                <option key={id} value={id}>
                  {shortRegionName(id)}
                </option>
              ))}
            </select>
          </label>

          {onRefreshWeather && (
            <button
              type="button"
              data-testid="frost_refresh_weather_btn"
              onClick={onRefreshWeather}
              disabled={isWeatherLoading}
              aria-label={isEn ? 'Refresh frost forecast' : 'Värskenda öökülmaprognoosi'}
              className="kulv-spring-press min-h-[44px] min-w-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] inline-flex items-center justify-center gap-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)] focus-visible:ring-offset-1"
            >
              <RefreshCw
                size={14}
                className={isWeatherLoading ? 'animate-spin motion-reduce:animate-none' : ''}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">{isEn ? 'Refresh' : 'Värskenda'}</span>
            </button>
          )}
        </div>
      </div>

      <div className="p-4 sm:p-5 flex flex-col gap-4">
      {/* Inline Status / Undo Notice */}
      {statusNotice && (
        <div
          role="status"
          aria-live="polite"
          data-testid="frost_widget_notice"
          className="kulv-organic-enter rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)]/55 px-3.5 py-2.5 flex items-center justify-between gap-2 flex-wrap text-xs"
        >
          <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--kulv-text,#2A2E24)]">
            <CheckCircle2 size={15} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
            <span>{statusNotice.message}</span>
          </span>
          <div className="flex items-center gap-1.5">
            {statusNotice.undoTaskId && (
              <button
                type="button"
                data-testid="frost_task_undo_btn"
                onClick={handleUndoTask}
                className="kulv-spring-press min-h-[44px] px-3 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)] focus-visible:ring-offset-1"
              >
                <Undo2 size={13} aria-hidden="true" />
                <span>{isEn ? 'Undo' : 'Võta tagasi'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setStatusNotice(null)}
              className="kulv-spring-press min-h-[44px] px-3 rounded-lg text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] bg-transparent border-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)] focus-visible:ring-offset-1"
            >
              {isEn ? 'Dismiss' : 'Sulge'}
            </button>
          </div>
        </div>
      )}

      {/* Key Metrics Strip: Tonight, 7-Night Low, Ground Chill, Local Offset */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)]/80 bg-[var(--kulv-surface-muted,#EFE6D4)]/35 px-3 py-2.5">
          <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
            {isEn ? 'Tonight (local min)' : 'Täna öösel (kohalik)'}
          </div>
          <div
            data-testid="frost_tonight_min"
            className="font-mono tabular-nums text-base font-bold text-[var(--kulv-text,#2A2E24)] mt-0.5"
          >
            {formatTemp(advisory.tonight?.simulatedMinC ?? null)}
          </div>
          <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] font-mono tabular-nums">
            {advisory.tonight
              ? isEn
                ? `Ground ~${formatTemp(advisory.tonight.groundChillMinC)}`
                : `Maapinnal ~${formatTemp(advisory.tonight.groundChillMinC)}`
              : isEn
                ? 'Awaiting forecast'
                : 'Ootab prognoosi'}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)]/80 bg-[var(--kulv-surface-muted,#EFE6D4)]/35 px-3 py-2.5">
          <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
            {isEn ? 'Coldest in 7 nights' : 'Külmim 7 öö jooksul'}
          </div>
          <div
            data-testid="frost_coldest_7d_min"
            className={`font-mono tabular-nums text-base font-bold mt-0.5 ${activeSeverity.textClass}`}
          >
            {formatTemp(advisory.simulatedColdestMinC)}
          </div>
          <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
            {advisory.coldestNight
              ? `${advisory.coldestNight.dayName} · ${advisory.coldestNight.date.slice(5)}`
              : isEn
                ? 'Climatology fallback'
                : 'Kliimanormi järgi'}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)]/80 bg-[var(--kulv-surface-muted,#EFE6D4)]/35 px-3 py-2.5">
          <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
            {isEn ? 'Yard Microclimate' : 'Aia mikrokliima'}
          </div>
          <div
            data-testid="frost_yard_offset_value"
            className="font-mono tabular-nums text-base font-bold text-[var(--kulv-text,#2A2E24)] mt-0.5"
          >
            {advisory.microclimate.offsetC >= 0 ? '+' : ''}
            {advisory.microclimate.offsetC.toFixed(1)}°C
          </div>
          <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] break-words">
            {isEn ? advisory.microclimate.labelEn : advisory.microclimate.labelEt}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)]/80 bg-[var(--kulv-surface-muted,#EFE6D4)]/35 px-3 py-2.5">
          <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
            {isEn ? 'Planted Beds at Risk' : 'Ohustatud peenrad'}
          </div>
          <div
            data-testid="frost_at_risk_beds_count"
            className={`font-mono tabular-nums text-base font-bold mt-0.5 ${
              advisory.atRiskBeds.length > 0
                ? 'text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#F87171]'
                : 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
            }`}
          >
            {advisory.atRiskBeds.length}/{advisory.totalPlantedBeds}
          </div>
          <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] break-words">
            {!provenance.isDataReliable
              ? isEn
                ? 'Data unavailable'
                : 'Andmed puuduvad'
              : advisory.atRiskBeds.length > 0
                ? isEn
                  ? 'Cover tender crops'
                  : 'Kata õrnad taimed'
                : isEn
                  ? 'No alert threshold exceeded'
                  : 'Hoiatusläve ei ületatud'}
          </div>
        </div>
      </div>

      {/* Interactive Cover Protection Simulator */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
          <span className="font-semibold text-[var(--kulv-text,#2A2E24)]">
            {isEn ? 'Simulate Passive Cover Buffer' : 'Proovi katte mõju öötemperatuurile'}
          </span>
          <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
            {isEn ? advisory.simulatedProtection.descriptionEn : advisory.simulatedProtection.description}
          </span>
        </div>

        <div
          role="group"
          aria-label={isEn ? 'Passive cover protection simulator' : 'Katte kaitse simulaator'}
          className="flex items-center gap-1.5 flex-wrap"
        >
          {PROTECTION_ORDER.map((type, idx) => {
            const active = simulatedProtection === type;
            return (
              <button
                key={type}
                ref={(el) => {
                  coverButtonRefs.current[idx] = el;
                }}
                type="button"
                data-testid={`frost_cover_sim_${type}`}
                aria-pressed={active}
                onClick={() => setSimulatedProtection(type)}
                onKeyDown={(e) => handleCoverKeyDown(e, idx)}
                className={`kulv-spring-press min-h-[44px] px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer border whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)] focus-visible:ring-offset-1 ${
                  active
                    ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                    : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
                }`}
              >
                {shortProtectionLabel(type)}
              </button>
            );
          })}
        </div>
      </div>

      {/* 7-Night Calibrated Frost Timeline Strip (Interactive Night Inspector) */}
      {advisory.nights.length > 0 ? (
        <div className="flex flex-col gap-2.5">
          <div
            data-testid="frost_7night_strip"
            role="group"
            aria-label={isEn ? '7-night calibrated minimum temperature outlook' : '7 öö kalibreeritud miinimumtemperatuurid'}
            className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2"
          >
            {advisory.nights.map((night, idx) => {
              const meta = severityMeta(night.riskLevel);
              const isFreezing = night.simulatedMinC <= 0.5;
              const isSelected = selectedNight?.date === night.date;
              // Normalized bar width from -8°C (12%) to +14°C (100%)
              const barPct = Math.min(100, Math.max(12, Math.round(((night.simulatedMinC + 8) / 22) * 100)));
              return (
                <button
                  key={night.date}
                  ref={(el) => {
                    nightButtonRefs.current[idx] = el;
                  }}
                  type="button"
                  data-testid={`frost_night_cell_${night.date}`}
                  aria-pressed={isSelected}
                  onClick={() =>
                    setSelectedNightDate((prev) => (prev === night.date ? null : night.date))
                  }
                  onKeyDown={(e) => handleNightKeyDown(e, idx)}
                  className={`kulv-spring-press min-h-[44px] text-left rounded-xl border p-2.5 flex flex-col gap-1 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)] focus-visible:ring-offset-1 ${
                    isSelected
                      ? 'border-[var(--kulv-primary,#4F6B45)] ring-1 ring-[var(--kulv-primary,#4F6B45)]/40 bg-[var(--kulv-surface,#FFFDF8)]'
                      : isFreezing
                        ? 'border-[var(--kulv-danger,#B85C33)]/60 bg-[var(--kulv-accent-soft,#F3D8C2)]/35 hover:border-[var(--kulv-danger,#B85C33)]'
                        : 'border-[var(--kulv-border,#C9BFA9)]/80 bg-[var(--kulv-surface-muted,#EFE6D4)]/25 hover:border-[var(--kulv-primary,#4F6B45)]/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[11px] text-[var(--kulv-text-muted,#5F675A)] w-full">
                    <span className="font-semibold text-[var(--kulv-text,#2A2E24)] truncate">
                      {night.isTonight ? (isEn ? 'Tonight' : 'Täna') : night.dayName}
                    </span>
                    <span className="font-mono tabular-nums">{night.date.slice(5)}</span>
                  </div>
                  <div className={`font-mono tabular-nums text-sm font-bold ${meta.textClass}`}>
                    {formatTemp(night.simulatedMinC)}
                  </div>
                  <div
                    aria-hidden="true"
                    className="h-1.5 w-full rounded-full bg-[var(--kulv-border,#C9BFA9)]/40 overflow-hidden"
                  >
                    <div
                      className={`h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none ${
                        isFreezing
                          ? 'bg-[var(--kulv-danger,#B85C33)]'
                          : night.simulatedMinC <= 3.0
                            ? 'bg-[var(--kulv-warning,#B8761B)]'
                            : 'bg-[var(--kulv-primary,#4F6B45)]'
                      }`}
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          {selectedNight && (() => {
            const nightMeta = severityMeta(selectedNight.riskLevel);
            const coverBonusC = Number((selectedNight.simulatedMinC - selectedNight.calibratedMinC).toFixed(1));
            return (
              <div
                key={selectedNight.date}
                data-testid="frost_selected_night_detail"
                className="kulv-organic-enter rounded-xl border border-[var(--kulv-primary,#4F6B45)]/55 bg-[var(--kulv-surface-muted,#EFE6D4)]/40 px-3.5 py-3 flex flex-col gap-2 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap min-w-0">
                    <span className="font-bold text-[var(--kulv-text,#2A2E24)]">
                      {selectedNight.isTonight ? (isEn ? 'Tonight' : 'Täna öösel') : selectedNight.dayName} ·{' '}
                      <span className="font-mono tabular-nums">{selectedNight.date}</span>
                    </span>
                    <span aria-hidden="true" className="text-[var(--kulv-text-muted,#5F675A)]">·</span>
                    <span className={`inline-flex items-center gap-1 font-semibold ${nightMeta.textClass}`}>
                      {nightMeta.icon}
                      <span>{nightMeta.label}</span>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedNightDate(null)}
                    aria-label={isEn ? 'Close night breakdown' : 'Sulge öö detailid'}
                    className="kulv-spring-press min-h-[44px] min-w-[44px] -my-2 -mr-1.5 inline-flex items-center justify-center rounded-lg bg-transparent border-0 text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)] focus-visible:ring-offset-1"
                  >
                    <X size={15} aria-hidden="true" />
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px]">
                  <div className="rounded-lg border border-[var(--kulv-border,#C9BFA9)]/70 bg-[var(--kulv-surface,#FFFDF8)] px-2.5 py-1.5">
                    <div className="text-[var(--kulv-text-muted,#5F675A)]">
                      {isEn ? 'Forecast min' : 'Prognoosi min'}
                    </div>
                    <div className="font-mono tabular-nums font-bold text-[var(--kulv-text,#2A2E24)] mt-0.5">
                      {formatTemp(selectedNight.rawMinC)}
                    </div>
                  </div>
                  <div className="rounded-lg border border-[var(--kulv-border,#C9BFA9)]/70 bg-[var(--kulv-surface,#FFFDF8)] px-2.5 py-1.5">
                    <div className="text-[var(--kulv-text-muted,#5F675A)]">
                      {isEn ? 'Yard offset' : 'Aia nihe'}
                    </div>
                    <div className="font-mono tabular-nums font-bold text-[var(--kulv-text,#2A2E24)] mt-0.5">
                      {advisory.microclimate.offsetC >= 0 ? '+' : ''}
                      {advisory.microclimate.offsetC.toFixed(1)}°C
                    </div>
                  </div>
                  <div className="rounded-lg border border-[var(--kulv-border,#C9BFA9)]/70 bg-[var(--kulv-surface,#FFFDF8)] px-2.5 py-1.5">
                    <div className="text-[var(--kulv-text-muted,#5F675A)]">
                      {isEn ? 'Cover buffer' : 'Katte mõju'}
                    </div>
                    <div className="font-mono tabular-nums font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] mt-0.5">
                      +{coverBonusC.toFixed(1)}°C
                    </div>
                  </div>
                  <div className="rounded-lg border border-[var(--kulv-border,#C9BFA9)]/70 bg-[var(--kulv-surface,#FFFDF8)] px-2.5 py-1.5">
                    <div className="text-[var(--kulv-text-muted,#5F675A)]">
                      {isEn ? 'Under cover' : 'Katte all'}
                    </div>
                    <div className={`font-mono tabular-nums font-bold mt-0.5 ${nightMeta.textClass}`}>
                      {formatTemp(selectedNight.simulatedMinC)}
                    </div>
                  </div>
                  <div className="rounded-lg border border-[var(--kulv-border,#C9BFA9)]/70 bg-[var(--kulv-surface,#FFFDF8)] px-2.5 py-1.5 col-span-2 sm:col-span-1">
                    <div className="text-[var(--kulv-text-muted,#5F675A)]">
                      {isEn ? 'Ground chill' : 'Maapinnakülm'}
                    </div>
                    <div className="font-mono tabular-nums font-bold text-[var(--kulv-text,#2A2E24)] mt-0.5">
                      {formatTemp(selectedNight.groundChillMinC)}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      ) : (
        <div
          data-testid="frost_no_forecast_fallback"
          className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/35 p-3.5 text-xs text-[var(--kulv-text,#2A2E24)] leading-relaxed"
        >
          <strong>{isEn ? 'Forecast offline:' : 'Prognoos pole saadaval:'}</strong>{' '}
          {isEn ? advisory.forecastAssessment.summaryEn : advisory.forecastAssessment.summaryEt}
        </div>
      )}

      {/* Bed-Specific Frost Exposure Breakdown */}
      {advisory.atRiskBeds.length > 0 ? (
        <div
          data-testid="frost_vulnerable_beds_list"
          className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/35 divide-y divide-[var(--kulv-border,#C9BFA9)]/60 overflow-hidden"
        >
          {advisory.atRiskBeds.map((bed) => (
            <div key={bed.bedId} className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-[var(--kulv-text,#2A2E24)]">{bed.bedName}</span>
                  <span aria-hidden="true" className="text-[var(--kulv-text-muted,#5F675A)]">·</span>
                  <span className="font-mono tabular-nums font-bold text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#F87171]">
                    {formatTemp(bed.projectedMinC)}
                  </span>
                  <span aria-hidden="true" className="text-[var(--kulv-text-muted,#5F675A)]">·</span>
                  <span className="text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn
                      ? PROTECTION_OFFSETS[bed.coverType].labelEn
                      : PROTECTION_OFFSETS[bed.coverType].labelEt}
                  </span>
                </div>
                <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] mt-0.5">
                  {bed.tenderPlants.length > 0
                    ? `${isEn ? 'Tender crops' : 'Õrnad taimed'}: ${bed.tenderPlants.join(', ')}`
                    : `${isEn ? 'Crops' : 'Kultuurid'}: ${bed.halfHardyPlants.concat(bed.coldHardyPlants).slice(0, 4).join(', ')}`}
                  {' · '}
                  {isEn ? bed.recommendedActionEn : bed.recommendedActionEt}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
          {isEn ? advisory.forecastAssessment.adviceEn : advisory.forecastAssessment.adviceEt}{' '}
          <span className="font-medium text-[var(--kulv-text,#2A2E24)]">
            {isEn ? advisory.region.descriptionEn : advisory.region.description}
          </span>
        </p>
      )}

      {/* Cold-Frame Specific Frost Warnings & Calibration Status (coverType === 'coldFrame' beds only) */}
      {advisory.coldFrameAlerts.length > 0 && (
        <div
          data-testid="frost_cold_frame_alerts"
          className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/40 divide-y divide-[var(--kulv-border,#C9BFA9)]/60 overflow-hidden"
        >
          {advisory.coldFrameAlerts.map((item) => {
            const isDanger = item.evaluation.status === 'frost_danger';
            const isChilly = item.evaluation.status === 'chilly_tender';
            const statusClass = isDanger
              ? 'text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#F87171]'
              : isChilly
                ? 'text-[var(--kulv-warning-text,#7A4B00)] dark:text-[#FBBF24]'
                : 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]';
            return (
              <div
                key={item.bedId}
                data-testid={`frost_cold_frame_alert_${item.bedId}`}
                className="px-3.5 py-2.5 flex flex-col gap-0.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap min-w-0">
                    <span className="font-bold text-[var(--kulv-text,#2A2E24)]">{item.bedName}</span>
                    <span aria-hidden="true" className="text-[var(--kulv-text-muted,#5F675A)]">·</span>
                    <span className={`font-semibold ${statusClass}`}>
                      {isEn ? item.headlineEn : item.headlineEt}
                    </span>
                  </div>
                  <span className={`font-mono tabular-nums font-bold ${statusClass}`}>
                    {formatTemp(item.evaluation.estimatedMinC)}
                  </span>
                </div>
                <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                  {isEn ? item.basisNoteEn : item.basisNoteEt}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Regional Frost Season Baseline Strip */}
      <div
        data-testid="frost_regional_baseline"
        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)]/70 bg-[var(--kulv-surface-muted,#EFE6D4)]/30 text-[11px] text-[var(--kulv-text-muted,#5F675A)]"
      >
        <span className="font-semibold text-[var(--kulv-text,#2A2E24)]">
          {isEn ? advisory.region.nameEn : advisory.region.nameEt}
        </span>
        <span className="font-mono tabular-nums flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
          <span>
            {isEn ? 'Last spring frost:' : 'Viimane kevadkülm:'}{' '}
            <strong className="text-[var(--kulv-text,#2A2E24)]">{advisory.region.avgLastSpringFrost}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {isEn ? 'First autumn frost:' : 'Esimene sügiskülm:'}{' '}
            <strong className="text-[var(--kulv-text,#2A2E24)]">{advisory.region.avgFirstAutumnFrost}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            ~{Math.max(1, advisory.region.autumnFrostDoy - advisory.region.springFrostDoy)}{' '}
            {isEn ? 'frost-free days' : 'külmavaba päeva'}
          </span>
        </span>
      </div>

      {/* Action Row: 1-Tap Frost Task Shortcut, Batch Beds, .ics Export, & Inline Thermometer Calibrator */}
      <div className="flex items-center justify-between gap-2 flex-wrap pt-2 border-t border-[var(--kulv-border,#C9BFA9)]/70">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            data-testid="frost_schedule_task_btn"
            onClick={handleScheduleFrostTask}
            className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] border-none text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[var(--kulv-primary-hover,#3D5636)] whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)] focus-visible:ring-offset-1"
          >
            <Plus size={14} aria-hidden="true" />
            <span>
              {advisory.taskDraft.alreadyScheduled
                ? isEn
                  ? 'Frost Task Scheduled'
                  : 'Kaitseülesanne lisatud'
                : isEn
                  ? 'Add Frost Cover Task'
                  : 'Lisa öökülma kaitse ülesanne'}
            </span>
          </button>

          {advisory.atRiskBeds.length > 1 && (
            <button
              type="button"
              data-testid="frost_schedule_all_beds_btn"
              onClick={handleScheduleAllAtRiskBeds}
              className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[#E8F2E4] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)] focus-visible:ring-offset-1"
            >
              <CheckCircle2 size={14} aria-hidden="true" />
              <span>
                {isEn
                  ? `Cover all ${advisory.atRiskBeds.length} exposed beds`
                  : `Lisa kaitse kõigile ${advisory.atRiskBeds.length} peenrale`}
              </span>
            </button>
          )}

          <button
            type="button"
            data-testid="frost_export_ics_btn"
            onClick={() => handleExportFrostIcs(selectedNight?.date, selectedNight?.calibratedMinC)}
            className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)] focus-visible:ring-offset-1"
          >
            <CalendarPlus size={14} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
            <span>{isEn ? 'Calendar (.ics)' : 'Kalendrisse (.ics)'}</span>
          </button>

          <button
            type="button"
            data-testid="frost_toggle_calibrator_btn"
            aria-expanded={showCalibrator}
            onClick={() => setShowCalibrator((prev) => !prev)}
            className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)] focus-visible:ring-offset-1"
          >
            <Thermometer size={14} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
            <span>{isEn ? 'Calibrate Thermometer' : 'Kalibreeri termomeeter'}</span>
            {showCalibrator ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
          </button>

          {onAskAdvisor && (
            <button
              type="button"
              data-testid="frost_ask_advisor_btn"
              onClick={() => {
                const regionLabel = isEn ? advisory.region.nameEn : advisory.region.name;
                const coldestVal =
                  typeof advisory.simulatedColdestMinC === 'number'
                    ? advisory.simulatedColdestMinC
                    : typeof advisory.coldestNight?.calibratedMinC === 'number'
                      ? advisory.coldestNight.calibratedMinC
                      : null;
                const minStr =
                  coldestVal !== null
                    ? `${coldestVal.toFixed(1)}°C`
                    : isEn
                      ? 'seasonal lows'
                      : 'hooaja öökülmad';
                const riskBeds = advisory.atRiskBeds.slice(0, 3).map((b) => b.bedName);
                const firstBedId = advisory.atRiskBeds[0]?.bedId;
                const prompt = isEn
                  ? riskBeds.length > 0
                    ? `Frost alert for ${regionLabel} (low ${minStr}): how should I protect ${riskBeds.join(', ')} tonight and tomorrow?`
                    : `Frost outlook for ${regionLabel} (low ${minStr}): what frost-protection and planting precautions should I take this week?`
                  : riskBeds.length > 0
                    ? `Öökülma hoiatus (${regionLabel}, kuni ${minStr}): kuidas peaksin täna öösel ja homme kaitsma peenraid ${riskBeds.join(', ')}?`
                    : `Öökülma väljavaade (${regionLabel}, kuni ${minStr}): milliseid kaitse- ja istutussamme peaksin sel nädalal tegema?`;
                onAskAdvisor({ initialPrompt: prompt, focusBedId: firstBedId });
              }}
              className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)] focus-visible:ring-offset-1"
            >
              <Compass size={14} className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)]" aria-hidden="true" />
              <span>{isEn ? 'Ask Advisor' : 'Küsi nõustajalt'}</span>
            </button>
          )}
        </div>

        {onScrollToClimateDetails && (
          <button
            type="button"
            onClick={onScrollToClimateDetails}
            className="kulv-spring-press min-h-[44px] px-3 py-2 rounded-xl border border-transparent bg-transparent text-xs font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)] focus-visible:ring-offset-1"
          >
            <span>{isEn ? 'Solar, Greenhouse & GDD' : 'Päike, kasvuhoone ja GDD'}</span>
            <ArrowDown size={13} aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Inline Quick Backyard Thermometer Calibration Drawer */}
      {showCalibrator && (
        <div
          data-testid="frost_inline_calibrator"
          className="kulv-organic-enter rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/35 p-3.5 flex flex-col gap-3"
        >
          <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
            {isEn
              ? 'Compare your backyard thermometer morning low against the forecast to measure your local frost pocket or warm slope offset.'
              : 'Võrdle hommikust aia termomeetri näitu ilmaprognoosiga, et arvutada oma aia külmalohu või sooja nõlva nihe.'}
          </p>

          <form onSubmit={handleSaveThermometer} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
            <label className="flex flex-col gap-1 text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
              <span>{isEn ? 'Sensor Spot' : 'Mõõtekoht'}</span>
              <select
                data-testid="frost_cal_env_select"
                value={sampleEnv}
                onChange={(e) => setSampleEnv(e.target.value as 'open_bed' | 'greenhouse' | 'cold_frame')}
                className="min-h-[44px] px-2.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-xs text-[var(--kulv-text,#2A2E24)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)] focus-visible:ring-offset-1"
              >
                <option value="open_bed">{isEn ? 'Open yard / Bed' : 'Avamaa peenar'}</option>
                <option value="greenhouse">{isEn ? 'Greenhouse' : 'Kasvuhoone'}</option>
                <option value="cold_frame">{isEn ? 'Cold frame' : 'Külmlava / lava-peenar'}</option>
              </select>
            </label>

            <label className="flex flex-col gap-1 text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
              <span>{isEn ? 'Forecast min (°C)' : 'Prognoosi min (°C)'}</span>
              <input
                data-testid="frost_cal_forecast_input"
                type="number"
                step="any"
                value={forecastMinInput}
                onChange={(e) => setForecastMinInput(e.target.value)}
                className="min-h-[44px] px-2.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] font-mono tabular-nums text-xs text-[var(--kulv-text,#2A2E24)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)] focus-visible:ring-offset-1"
              />
            </label>

            <label className="flex flex-col gap-1 text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
              <span>{isEn ? 'Your thermometer (°C)' : 'Sinu termomeeter (°C)'}</span>
              <input
                data-testid="frost_cal_measured_input"
                type="number"
                step="any"
                value={measuredMinInput}
                onChange={(e) => setMeasuredMinInput(e.target.value)}
                className="min-h-[44px] px-2.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] font-mono tabular-nums text-xs text-[var(--kulv-text,#2A2E24)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)] focus-visible:ring-offset-1"
              />
            </label>

            <button
              type="submit"
              data-testid="frost_cal_save_btn"
              className="kulv-spring-press min-h-[44px] px-3.5 rounded-lg bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold border-none cursor-pointer hover:bg-[var(--kulv-primary-hover,#3D5636)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)] focus-visible:ring-offset-1"
            >
              {isEn ? 'Save Reading' : 'Salvesta lugem'}
            </button>
          </form>

          {calibrationError && (
            <div role="alert" className="text-xs font-semibold text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#F87171]">
              {calibrationError}
            </div>
          )}

          {samples.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <div className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                {isEn
                  ? `Recent thermometer logs (${samples.length})`
                  : `Viimased termomeetri lugemid (${samples.length})`}
              </div>
              <div className="flex flex-col gap-1">
                {samples.slice(-3).reverse().map((s) => {
                  const envLabel =
                    s.environment === 'greenhouse'
                      ? isEn
                        ? 'Greenhouse'
                        : 'Kasvuhoone'
                      : s.environment === 'cold_frame'
                        ? isEn
                          ? 'Cold frame'
                          : 'Külmlava'
                        : isEn
                          ? 'Open'
                          : 'Avamaa';
                  return (
                    <div
                      key={s.id}
                      className="flex items-center justify-between gap-2 text-xs px-2.5 py-1.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)]"
                    >
                      <span className="font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] truncate">
                        {s.date} · {envLabel} · {formatTemp(s.forecastMin)} → {formatTemp(s.measuredMin)} ({s.offset >= 0 ? '+' : ''}
                        {s.offset.toFixed(1)}°C)
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemoveMicroclimateSample(s.id)}
                        aria-label={isEn ? 'Remove thermometer log' : 'Eemalda termomeetri lugem'}
                        className="kulv-spring-press min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-md border border-[var(--kulv-border,#C9BFA9)] bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-danger-text,#8C1D18)] dark:hover:text-[#F87171] cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)] focus-visible:ring-offset-1"
                      >
                        <Trash2 size={13} aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
      </div>
    </section>
  );
};
