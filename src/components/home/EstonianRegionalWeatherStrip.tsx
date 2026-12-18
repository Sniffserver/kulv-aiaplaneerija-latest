import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CalendarPlus,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSun,
  Droplets,
  MapPin,
  Plus,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Snowflake,
  Sun,
  Thermometer,
  Wind
} from 'lucide-react';
import { DailyForecastItem, WeatherInfo } from '../../types';
import {
  ESTONIAN_COUNTY_LIST,
  EstonianCounty,
  EstonianCountyProfile,
  getEstonianCountyProfile
} from '../../logic/estonianRegions';
import { ESTONIAN_REGIONS } from '../../logic/estonianFrostEngine';
import { UpcomingFrostSummary } from '../../services/reminderService';
import { BotanicalVignetteImage } from '../common/BotanicalOrnaments';
import type { MicroclimateProfile } from '../../logic/microclimateEngine';
import { resolveWeatherProvenance } from '../../logic/weatherProvenance';

function renderForecastIcon(iconStr: string | undefined, size: number, animated = false) {
  const token = (iconStr || '').trim();
  if (token.includes('⛈') || token.includes('🌩')) {
    return (
      <CloudLightning
        size={size}
        aria-hidden="true"
        className={`text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[#FBBF24] shrink-0 ${animated ? 'kulv-weather-rain' : ''}`}
      />
    );
  }
  if (token.includes('❄') || token.includes('🌨')) {
    return (
      <Snowflake
        size={size}
        aria-hidden="true"
        className={`text-[var(--kulv-info-text,#0F556D)] dark:text-[#7DD3FC] shrink-0 ${animated ? 'kulv-weather-frost' : ''}`}
      />
    );
  }
  if (token.includes('🌧') || token.includes('🌦') || token.includes('💧')) {
    return (
      <CloudRain
        size={size}
        aria-hidden="true"
        className={`text-[var(--kulv-info-text,#0F556D)] dark:text-[#7DD3FC] shrink-0 ${animated ? 'kulv-weather-rain' : ''}`}
      />
    );
  }
  if (token.includes('🌫')) {
    return (
      <CloudFog
        size={size}
        aria-hidden="true"
        className={`text-[var(--kulv-text-muted,#5F675A)] shrink-0 ${animated ? 'kulv-weather-cloud' : ''}`}
      />
    );
  }
  if (token.includes('⛅') || token.includes('🌤')) {
    return (
      <CloudSun
        size={size}
        aria-hidden="true"
        className={`text-[var(--kulv-accent,#D97A3D)] shrink-0 ${animated ? 'kulv-weather-sun' : ''}`}
      />
    );
  }
  if (token.includes('☀') || token.includes('🌞')) {
    return (
      <Sun
        size={size}
        aria-hidden="true"
        className={`text-[var(--kulv-accent,#D97A3D)] shrink-0 ${animated ? 'kulv-weather-sun' : ''}`}
      />
    );
  }
  if (token.includes('☁')) {
    return (
      <Cloud
        size={size}
        aria-hidden="true"
        className={`text-[var(--kulv-text-muted,#5F675A)] shrink-0 ${animated ? 'kulv-weather-cloud' : ''}`}
      />
    );
  }
  return (
    <CloudSun
      size={size}
      aria-hidden="true"
      className={`text-[var(--kulv-accent,#D97A3D)] shrink-0 ${animated ? 'kulv-weather-sun' : ''}`}
    />
  );
}

function isDayFreezing(day: DailyForecastItem): boolean {
  return day.tempMin <= 0 || day.frostRisk === 'moderate' || day.frostRisk === 'severe';
}

function hasDayFrostWatch(day: DailyForecastItem): boolean {
  return (
    isDayFreezing(day) ||
    day.frostRisk === 'light' ||
    day.tempMin <= 3
  );
}

export interface EstonianRegionalWeatherStripProps {
  weather: WeatherInfo;
  microclimateProfile?: MicroclimateProfile;
  activeCounty: EstonianCounty;
  onSelectCounty: (profile: EstonianCountyProfile) => void;
  isWeatherLoading?: boolean;
  onRefreshWeather?: () => void;
  upcomingFrostAlert?: UpcomingFrostSummary | null;
  onAddFrostProtectionTask?: (targetDay: DailyForecastItem) => void;
  onExportFrostIcs?: () => void;
  onSnoozeFrostToday?: () => void;
  onOpenClimateDetails?: () => void;
  defaultExpanded?: boolean;
  language: 'et' | 'en';
  now?: Date;
}

export const EstonianRegionalWeatherStrip: React.FC<EstonianRegionalWeatherStripProps> = ({
  weather,
  microclimateProfile,
  activeCounty,
  onSelectCounty,
  isWeatherLoading = false,
  onRefreshWeather,
  upcomingFrostAlert,
  onAddFrostProtectionTask,
  onExportFrostIcs,
  onSnoozeFrostToday,
  onOpenClimateDetails,
  defaultExpanded = false,
  language,
  now
}) => {
  const isEn = language === 'en';
  const [isExpanded, setIsExpanded] = useState<boolean>(defaultExpanded);
  const [selectedDayIndex, setSelectedDayIndex] = useState<number>(0);
  const [taskAddedFeedback, setTaskAddedFeedback] = useState<string | null>(null);
  const dayButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const forecast = useMemo(() => (weather.dailyForecast || []).slice(0, 7), [weather.dailyForecast]);
  const countyProfile = useMemo(() => getEstonianCountyProfile(activeCounty), [activeCounty]);
  const regionalNorm = ESTONIAN_REGIONS[countyProfile.regionId];
  const provenance = useMemo(
    () => resolveWeatherProvenance({ weather, microclimateProfile, now }),
    [weather, microclimateProfile, now]
  );

  useEffect(() => {
    if (selectedDayIndex >= forecast.length && forecast.length > 0) {
      setSelectedDayIndex(0);
    }
  }, [forecast.length, selectedDayIndex]);

  const safeIndex = forecast.length > 0 ? Math.min(selectedDayIndex, forecast.length - 1) : 0;
  const selectedDay = forecast[safeIndex] || null;

  // Derive 7-day frost outlook even if reminder alert is snoozed or threshold differs
  const forecastFrostSummary = useMemo(() => {
    const frostDays = forecast.filter(hasDayFrostWatch);
    if (frostDays.length === 0) {
      return null;
    }
    const coldestDay = frostDays.reduce((lowest, item) =>
      item.tempMin < lowest.tempMin ? item : lowest
    );
    const severe = coldestDay.tempMin <= 0;
    return {
      frostDays,
      coldestDay,
      severe
    };
  }, [forecast]);

  const activeFrostDay = upcomingFrostAlert?.nextFrostDay || forecastFrostSummary?.coldestDay || null;
  const activeFrostLowestC =
    upcomingFrostAlert?.lowestTempC ?? forecastFrostSummary?.coldestDay.tempMin ?? null;
  const isSevereFrost = activeFrostLowestC !== null && activeFrostLowestC <= 0;

  const handleForecastKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (forecast.length <= 1) return;
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight') {
      nextIdx = (idx + 1) % forecast.length;
    } else if (e.key === 'ArrowLeft') {
      nextIdx = (idx - 1 + forecast.length) % forecast.length;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = forecast.length - 1;
    }
    if (nextIdx !== null) {
      e.preventDefault();
      setSelectedDayIndex(nextIdx);
      dayButtonRefs.current[nextIdx]?.focus();
    }
  };

  const handleCountySelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const nextCounty = e.target.value as EstonianCounty;
    const nextProfile = getEstonianCountyProfile(nextCounty);
    if (nextProfile) {
      setTaskAddedFeedback(null);
      onSelectCounty(nextProfile);
    }
  };

  const handleFrostTaskClick = () => {
    if (!activeFrostDay || !onAddFrostProtectionTask) return;
    onAddFrostProtectionTask(activeFrostDay);
    setTaskAddedFeedback(
      isEn
        ? `Added frost cover task for ${activeFrostDay.dayName} (${activeFrostDay.date}).`
        : `Lisati öökülma kaitse ülesanne (${activeFrostDay.dayName}, ${activeFrostDay.date}).`
    );
  };

  const selectedDayIsFreezing = selectedDay ? isDayFreezing(selectedDay) : false;
  const selectedDayHasFrost = selectedDay ? hasDayFrostWatch(selectedDay) : false;

  const selectedDayTakeaway = selectedDay
    ? selectedDayIsFreezing
      ? isEn
        ? 'Freeze risk overnight — drape horticultural fleece over tender beds and close greenhouse vents.'
        : 'Öösel on miinuskraadid — kata õrnad peenrad kattelooriga ja sulge kasvuhoone õhtul.'
      : selectedDayHasFrost
        ? isEn
          ? 'Ground frost watch — keep fleece handy before dusk; cool-hardy greens remain safe outdoors.'
          : 'Maapinnakülma oht — hoia katteloor õhtuks valmis; külmakindlad kultuurid peavad vastu.'
        : selectedDay.precipitationSum >= 5 || (selectedDay.precipitationProbability ?? 0) >= 60
          ? isEn
            ? 'Steady rainfall expected — you can skip outdoor bed watering and focus on greenhouse care.'
            : 'Oodata on vihma — avamaapeenarde kastmise võid vahele jätta.'
          : isEn
            ? 'Calm frost-free window for sowing, transplanting, and routine garden care.'
            : 'Rahulik öökülmavaba päev külviks, istutamiseks ja peenrahoolduseks.'
    : null;

  return (
    <section
      id="home-estonian-weather-strip"
      data-testid="home_regional_weather_strip"
      aria-labelledby="home-regional-weather-heading"
      className="rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] overflow-hidden flex flex-col"
    >
      {/* Compact Top Summary Bar (Calm Default View) */}
      <div
        className={`px-3.5 py-2.5 sm:px-4 sm:py-3 flex flex-col md:flex-row md:items-center justify-between gap-2.5 ${
          isExpanded || (activeFrostDay && activeFrostLowestC !== null)
            ? 'border-b border-[var(--kulv-border,#C9BFA9)]/70'
            : ''
        }`}
      >
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <div
            aria-hidden="true"
            className="w-10 h-10 rounded-xl border border-[var(--kulv-border,#C9BFA9)]/80 bg-[var(--kulv-surface-muted,#EFE6D4)]/50 inline-flex items-center justify-center shrink-0"
          >
            {renderForecastIcon(weather.icon, 22, true)}
          </div>

          <div className="min-w-0 flex flex-col">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <h2
                id="home-regional-weather-heading"
                className="font-serif-display m-0 text-sm sm:text-base font-bold text-[var(--kulv-text,#2A2E24)] truncate"
              >
                {isEn ? countyProfile.locationLabelEn : countyProfile.locationLabelEt}
              </h2>
              <span
                data-testid="home_weather_current_temp"
                className="font-mono tabular-nums text-base sm:text-lg font-extrabold text-[var(--kulv-text,#2A2E24)] leading-none"
              >
                {weather.temperature.toFixed(1)}°C
              </span>
              <span className="font-mono tabular-nums text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                {weather.tempMax}° / {weather.tempMin}°
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[var(--kulv-text-muted,#5F675A)] mt-0.5">
              <span className="font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                {weather.weatherDescription}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {isEn ? `Zone ${countyProfile.hardinessZone}` : `Tsoon ${countyProfile.hardinessZone}`}
              </span>
              {!activeFrostDay && (
                <>
                  <span aria-hidden="true">·</span>
                  {provenance.isDataReliable ? (
                    <span
                      data-testid="home_weather_compact_frost_safe"
                      className="text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] font-medium"
                    >
                      {isEn ? provenance.noAlertLabelEn : provenance.noAlertLabelEt}
                    </span>
                  ) : (
                    <span
                      data-testid="home_weather_data_unavailable"
                      className="text-[var(--kulv-warning-text,#7A4B00)] dark:text-[#FBBF24] font-semibold"
                    >
                      {isEn ? provenance.noAlertLabelEn : provenance.noAlertLabelEt}
                    </span>
                  )}
                </>
              )}
            </div>
            <div
              data-testid="weather_provenance_strip"
              className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[var(--kulv-text-muted,#5F675A)] mt-0.5"
            >
              <span className="font-medium text-[var(--kulv-text,#2A2E24)]">
                {isEn ? provenance.provenanceLabelEn : provenance.provenanceLabelEt}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {isEn ? provenance.timestampLabelEn : provenance.timestampLabelEt}
              </span>
            </div>
          </div>
        </div>

        {/* Compact Controls: 15-County Selector, Refresh & 7-Day Forecast Toggle */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 w-full md:w-auto">
          <label className="relative flex-1 md:flex-initial inline-flex items-center min-w-0">
            <MapPin
              size={14}
              aria-hidden="true"
              className="pointer-events-none absolute left-3 text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0"
            />
            <span className="sr-only">
              {isEn ? 'Select Estonian county' : 'Vali Eesti maakond'}
            </span>
            <select
              data-testid="home_weather_county_select"
              aria-label={isEn ? 'Select Estonian county' : 'Vali Eesti maakond'}
              value={activeCounty}
              onChange={handleCountySelectChange}
              className="w-full md:w-auto min-h-[44px] pl-8 pr-3 py-2 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-base sm:text-xs font-semibold text-[var(--kulv-text,#2A2E24)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] focus-visible:ring-offset-1"
            >
              {ESTONIAN_COUNTY_LIST.map((profile) => (
                <option key={profile.county} value={profile.county}>
                  {profile.county} ({profile.center})
                </option>
              ))}
            </select>
          </label>

          {onRefreshWeather && (
            <button
              type="button"
              data-testid="home_weather_refresh_btn"
              onClick={onRefreshWeather}
              disabled={isWeatherLoading}
              aria-busy={isWeatherLoading}
              aria-label={isEn ? 'Refresh regional weather forecast' : 'Värskenda piirkondlikku ilmateadet'}
              title={isEn ? 'Refresh regional weather forecast' : 'Värskenda piirkondlikku ilmateadet'}
              className="touch-target kulv-spring-press min-h-[44px] min-w-[44px] px-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] inline-flex items-center justify-center text-xs font-semibold cursor-pointer shrink-0 disabled:opacity-60 disabled:cursor-wait transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] focus-visible:ring-offset-1"
            >
              <RefreshCw
                size={15}
                aria-hidden="true"
                className={isWeatherLoading ? 'animate-spin motion-reduce:animate-none' : ''}
              />
            </button>
          )}

          <button
            type="button"
            data-testid="home_weather_expand_toggle"
            aria-expanded={isExpanded}
            aria-controls="home-weather-forecast-panel"
            onClick={() => setIsExpanded((prev) => !prev)}
            className={`kulv-spring-press min-h-[44px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] focus-visible:ring-offset-1 ${
              isExpanded
                ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)]/70 text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-text,#EAE6DC)]'
                : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/70 text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
            }`}
          >
            <span>{isEn ? '7-day' : '7 päeva'}</span>
            {isExpanded ? (
              <ChevronUp size={15} aria-hidden="true" />
            ) : (
              <ChevronDown size={15} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Safety-First Frost Alert Strip (Always Visible When Frost Risk Exists, Even When Collapsed) */}
      {activeFrostDay && activeFrostLowestC !== null && (
        <div
          className={`px-3.5 py-2.5 sm:px-4 ${
            isExpanded ? 'border-b border-[var(--kulv-border,#C9BFA9)]/65' : ''
          }`}
        >
          <aside
            role="note"
            data-testid={upcomingFrostAlert ? 'home_frost_reminder_banner' : 'home_weather_frost_warning'}
            aria-label={isEn ? 'Regional frost warning' : 'Piirkondlik öökülma hoiatus'}
            className={`rounded-xl border px-3 py-2 sm:px-3.5 sm:py-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2 text-xs ${
              isSevereFrost
                ? 'border-[var(--kulv-danger,#B85C33)]/60 bg-[var(--kulv-accent-soft,#F3D8C2)]/65 dark:bg-[#3A221B]/75'
                : 'border-[var(--kulv-info-text,#0F556D)]/40 bg-[var(--kulv-info-soft,#E0F2FE)]/60 dark:bg-[#17253B]/80'
            }`}
          >
            <div className="flex items-start gap-2.5 min-w-0">
              {isSevereFrost ? (
                <Snowflake
                  size={16}
                  aria-hidden="true"
                  className="kulv-weather-frost text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5] shrink-0 mt-0.5"
                />
              ) : (
                <AlertTriangle
                  size={16}
                  aria-hidden="true"
                  className="kulv-weather-frost text-[var(--kulv-info-text,#0F556D)] dark:text-[#7DD3FC] shrink-0 mt-0.5"
                />
              )}
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                  <span
                    className={`font-bold ${
                      isSevereFrost
                        ? 'text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5]'
                        : 'text-[var(--kulv-info-text,#0F556D)] dark:text-[#BFDBFE]'
                    }`}
                  >
                    {isSevereFrost
                      ? isEn
                        ? `Frost warning: ${activeFrostLowestC}°C expected in ${activeCounty}`
                        : `Öökülma hoiatus: ${activeCounty} kuni ${activeFrostLowestC}°C`
                      : isEn
                        ? `Frost caution: ${activeFrostLowestC}°C forecast in ${activeCounty}`
                        : `Öökülmaoht: ${activeCounty} kuni ${activeFrostLowestC}°C`}
                  </span>
                  <span aria-hidden="true" className="text-[var(--kulv-text-muted,#5F675A)]">
                    ·
                  </span>
                  <span className="font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                    {activeFrostDay.dayName} ({activeFrostDay.date})
                  </span>
                </div>
                {taskAddedFeedback && (
                  <p className="m-0 mt-1 text-[11px] font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                    {taskAddedFeedback}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
              {onAddFrostProtectionTask && (
                <button
                  type="button"
                  data-testid="home_frost_add_task_btn"
                  onClick={handleFrostTaskClick}
                  className="kulv-spring-press min-h-[44px] px-3 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                >
                  <Plus size={14} aria-hidden="true" />
                  <span>{isEn ? 'Add protection task' : 'Lisa kaitseülesanne'}</span>
                </button>
              )}

              {onExportFrostIcs && upcomingFrostAlert && (
                <button
                  type="button"
                  data-testid="home_frost_ics_btn"
                  onClick={onExportFrostIcs}
                  className="kulv-spring-press min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                >
                  <CalendarPlus size={14} aria-hidden="true" />
                  <span>{isEn ? 'Calendar (.ics)' : 'Kalender (.ics)'}</span>
                </button>
              )}

              {onSnoozeFrostToday && upcomingFrostAlert && (
                <button
                  type="button"
                  data-testid="home_frost_snooze_btn"
                  onClick={onSnoozeFrostToday}
                  className="kulv-spring-press min-h-[44px] px-3 rounded-xl border border-transparent bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] text-xs font-semibold cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                >
                  {isEn ? 'Snooze today' : 'Lükka edasi'}
                </button>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Expandable 7-Day Forecast & Detailed Telemetry Panel */}
      {isExpanded && (
        <div
          id="home-weather-forecast-panel"
          data-testid="home_weather_expanded_panel"
          className="p-3.5 sm:p-4 flex flex-col gap-2.5 sm:gap-3 kulv-organic-enter"
        >
          {/* Serene Estonian Seasonal Botanical Panorama Vignette */}
          <div className="kulv-botanical-ornament relative rounded-xl overflow-hidden border border-[var(--kulv-border,#C9BFA9)]/65">
            <BotanicalVignetteImage
              artKey="estonianWeather"
              language={language}
              testId="home_weather_seasonal_vignette"
              className="w-full h-24 sm:h-28 border-0 rounded-none"
              imageClassName="object-cover object-center"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-9 bg-gradient-to-t from-[var(--kulv-surface,#FFFDF8)]/90 via-[var(--kulv-surface,#FFFDF8)]/40 to-transparent"
            />
            <div className="absolute inset-x-3 bottom-1.5 flex items-center justify-between gap-2 text-[11px]">
              <span className="font-serif-display italic font-semibold text-[var(--kulv-text,#2A2E24)]">
                {isEn ? `${countyProfile.county} seasonal outlook` : `${countyProfile.county} hooajavaade`}
              </span>
              <span className="font-mono tabular-nums text-[10.5px] text-[var(--kulv-text-muted,#5F675A)]">
                {regionalNorm.avgLastSpringFrost} – {regionalNorm.avgFirstAutumnFrost}
              </span>
            </div>
          </div>

          {/* Real-Time Telemetry Line (High/Low, Wind, Rain, Humidity) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2 font-mono tabular-nums text-xs">
            <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)]/80 bg-[var(--kulv-surface-muted,#EFE6D4)]/45 px-2.5 py-2 flex items-center justify-between gap-1.5">
              <span className="font-sans text-[11px] text-[var(--kulv-text-muted,#5F675A)] inline-flex items-center gap-1">
                <Thermometer size={12} aria-hidden="true" className="shrink-0" />
                <span>{isEn ? 'Hi / Lo' : 'Päev / Öö'}</span>
              </span>
              <span className="font-bold text-[var(--kulv-text,#2A2E24)]">
                {weather.tempMax}° / {weather.tempMin}°
              </span>
            </div>

            <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)]/80 bg-[var(--kulv-surface-muted,#EFE6D4)]/45 px-2.5 py-2 flex items-center justify-between gap-1.5">
              <span className="font-sans text-[11px] text-[var(--kulv-text-muted,#5F675A)] inline-flex items-center gap-1">
                <Wind size={12} aria-hidden="true" className="shrink-0" />
                <span>{isEn ? 'Wind' : 'Tuul'}</span>
              </span>
              <span className="font-bold text-[var(--kulv-text,#2A2E24)]">
                {weather.windSpeed} m/s
              </span>
            </div>

            <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)]/80 bg-[var(--kulv-surface-muted,#EFE6D4)]/45 px-2.5 py-2 flex items-center justify-between gap-1.5">
              <span className="font-sans text-[11px] text-[var(--kulv-text-muted,#5F675A)] inline-flex items-center gap-1">
                <CloudRain size={12} aria-hidden="true" className="shrink-0" />
                <span>{isEn ? 'Rain' : 'Sademed'}</span>
              </span>
              <span className="font-bold text-[var(--kulv-text,#2A2E24)]">
                {weather.precipitation} mm
              </span>
            </div>

            <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)]/80 bg-[var(--kulv-surface-muted,#EFE6D4)]/45 px-2.5 py-2 flex items-center justify-between gap-1.5">
              <span className="font-sans text-[11px] text-[var(--kulv-text-muted,#5F675A)] inline-flex items-center gap-1">
                <Droplets size={12} aria-hidden="true" className="shrink-0" />
                <span>{isEn ? 'Humidity' : 'Niiskus'}</span>
              </span>
              <span className="font-bold text-[var(--kulv-text,#2A2E24)]">
                {weather.relativeHumidity ?? 65}%
              </span>
            </div>
          </div>

          {/* Calm Frost-Free Baseline & Microclimate Link */}
          {!activeFrostDay && (
            <div
              data-testid="home_weather_frost_safe_bar"
              className={`rounded-xl border px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs ${
                provenance.isDataReliable
                  ? 'border-[var(--kulv-border,#C9BFA9)]/75 bg-[var(--kulv-primary-soft,#E2ECE3)]/45 dark:bg-[var(--kulv-primary-soft,#1E3024)]/60'
                  : 'border-[var(--kulv-warning,#B8761B)]/50 bg-[var(--kulv-surface-muted,#EFE6D4)]/70'
              }`}
            >
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
                {provenance.isDataReliable ? (
                  <ShieldCheck
                    size={15}
                    aria-hidden="true"
                    className="text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0"
                  />
                ) : (
                  <AlertTriangle
                    size={15}
                    aria-hidden="true"
                    className="text-[var(--kulv-warning-text,#7A4B00)] dark:text-[#FBBF24] shrink-0"
                  />
                )}
                <span
                  className={`font-semibold ${
                    provenance.isDataReliable
                      ? 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                      : 'text-[var(--kulv-warning-text,#7A4B00)] dark:text-[#FBBF24]'
                  }`}
                >
                  {isEn ? provenance.noAlertLabelEn : provenance.noAlertLabelEt}
                </span>
                <span aria-hidden="true" className="text-[var(--kulv-text-muted,#5F675A)]">
                  ·
                </span>
                <span className="font-mono tabular-nums text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                  {isEn
                    ? `Norm ${regionalNorm.avgLastSpringFrost} – ${regionalNorm.avgFirstAutumnFrost}`
                    : `Kliimanorm ${regionalNorm.avgLastSpringFrost} – ${regionalNorm.avgFirstAutumnFrost}`}
                </span>
              </div>

              {onOpenClimateDetails && (
                <button
                  type="button"
                  data-testid="home_weather_open_climate_btn"
                  onClick={onOpenClimateDetails}
                  className="kulv-spring-press min-h-[44px] px-2.5 -my-1.5 rounded-lg border-0 bg-transparent text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] hover:underline text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                >
                  <SlidersHorizontal size={13} aria-hidden="true" />
                  <span>{isEn ? 'Microclimate & charts' : 'Mikrokliima ja graafik'}</span>
                </button>
              )}
            </div>
          )}

          {/* 7-Day Forecast Cards (Snap Rail on Mobile, 7-Column Grid on Desktop) */}
          {forecast.length > 0 && (
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
                <span className="font-bold text-[var(--kulv-text-muted,#5F675A)] inline-flex items-center gap-1.5">
                  <Calendar size={12} aria-hidden="true" />
                  <span>
                    {isEn ? '7-day forecast' : '7 päeva ilmaprognoos'}
                  </span>
                </span>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                  {selectedDay && (
                    <span>
                      {selectedDay.dayName} · {selectedDay.date} · {selectedDay.weatherDescription}
                    </span>
                  )}
                  {activeFrostDay && onOpenClimateDetails && (
                    <button
                      type="button"
                      data-testid="home_weather_open_climate_btn"
                      onClick={onOpenClimateDetails}
                      className="font-sans min-h-[44px] px-2 -my-2 rounded-lg border-0 bg-transparent text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] hover:underline text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                    >
                      <SlidersHorizontal size={12} aria-hidden="true" />
                      <span>{isEn ? 'Microclimate' : 'Mikrokliima'}</span>
                    </button>
                  )}
                </div>
              </div>

              <div
                role="group"
                data-testid="home_weather_7day_cards"
                aria-label={isEn ? '7-day regional weather forecast' : '7 päeva piirkondlik ilmaprognoos'}
                className="flex gap-1.5 overflow-x-auto snap-x snap-mandatory pb-1 lg:grid lg:grid-cols-7 lg:overflow-visible lg:pb-0 font-mono tabular-nums"
              >
                {forecast.map((day, idx) => {
                  const isSelected = safeIndex === idx;
                  const freezing = isDayFreezing(day);
                  const frostWatch = hasDayFrostWatch(day);

                  const spokenLabel = isEn
                    ? `${day.dayName} ${day.date}: high ${day.tempMax}°C, low ${day.tempMin}°C, ${day.weatherDescription}${freezing ? ', freeze warning' : frostWatch ? ', frost watch' : ''}`
                    : `${day.dayName} ${day.date}: päeval ${day.tempMax}°C, öösel ${day.tempMin}°C, ${day.weatherDescription}${freezing ? ', miinuskraadid' : frostWatch ? ', öökülmaoht' : ''}`;

                  return (
                    <button
                      key={day.date}
                      ref={(el) => {
                        dayButtonRefs.current[idx] = el;
                      }}
                      type="button"
                      data-testid={`home_weather_day_card_${idx}`}
                      aria-pressed={isSelected}
                      aria-label={spokenLabel}
                      onClick={() => setSelectedDayIndex(idx)}
                      onKeyDown={(e) => handleForecastKeyDown(e, idx)}
                      style={{ '--kulv-stagger-index': idx } as React.CSSProperties}
                      className={`kulv-stagger-item kulv-spring-press snap-start min-w-[78px] lg:min-w-0 min-h-[84px] px-2 py-2 rounded-xl flex flex-col items-center justify-center gap-0.5 shrink-0 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                        isSelected
                          ? 'border-2 border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)]/70 dark:bg-[var(--kulv-primary-soft,#24382A)] shadow-xs'
                          : freezing
                            ? 'border border-[var(--kulv-danger,#B85C33)]/70 bg-[var(--kulv-accent-soft,#F3D8C2)]/45 dark:bg-[#3A221B]/65'
                            : frostWatch
                              ? 'border border-[var(--kulv-accent,#D97A3D)]/70 bg-[var(--kulv-surface-muted,#EFE6D4)]/65'
                              : 'border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/45 hover:border-[var(--kulv-primary,#4F6B45)]'
                      }`}
                    >
                      <span className="font-sans text-[11px] font-bold text-[var(--kulv-text,#2A2E24)] truncate max-w-full">
                        {day.dayName}
                      </span>
                      <span aria-hidden="true" className="my-0.5 inline-flex items-center justify-center">
                        {renderForecastIcon(day.icon, 18)}
                      </span>
                      <span className="text-xs font-extrabold text-[var(--kulv-text,#2A2E24)]">
                        {day.tempMax}°
                      </span>
                      <span
                        className={`inline-flex items-center gap-0.5 text-[10px] ${
                          freezing
                            ? 'text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5] font-bold'
                            : frostWatch
                              ? 'text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)] font-bold'
                              : 'text-[var(--kulv-text-muted,#5F675A)] font-medium'
                        }`}
                      >
                        <span>{day.tempMin}°</span>
                        {freezing ? (
                          <Snowflake size={10} aria-hidden="true" className="shrink-0" />
                        ) : frostWatch ? (
                          <AlertTriangle size={10} aria-hidden="true" className="shrink-0" />
                        ) : null}
                      </span>
                      {day.precipitationProbability !== undefined && day.precipitationProbability > 20 ? (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[var(--kulv-info-text,#0F556D)] dark:text-[#7DD3FC]">
                          <CloudRain size={10} aria-hidden="true" className="shrink-0" />
                          <span>{day.precipitationProbability}%</span>
                        </span>
                      ) : day.precipitationSum > 0 ? (
                        <span className="text-[10px] font-semibold text-[var(--kulv-info-text,#0F556D)] dark:text-[#7DD3FC]">
                          {day.precipitationSum}mm
                        </span>
                      ) : (
                        <span className="text-[10px] text-[var(--kulv-text-muted,#5F675A)]/75">
                          0mm
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Selected Day Garden Takeaway */}
              {selectedDay && selectedDayTakeaway && (
                <div
                  key={selectedDay.date}
                  aria-live="polite"
                  data-testid="home_weather_selected_day_detail"
                  className="kulv-organic-enter rounded-xl border border-[var(--kulv-border,#C9BFA9)]/75 bg-[var(--kulv-surface-muted,#EFE6D4)]/45 px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs"
                >
                  <p className="m-0 text-[var(--kulv-text,#2A2E24)] leading-relaxed">
                    <span className="font-bold">{selectedDay.dayName}:</span>{' '}
                    <span className="text-[var(--kulv-text-muted,#5F675A)]">{selectedDayTakeaway}</span>
                  </p>
                  <div className="flex items-center gap-2 font-mono tabular-nums text-[11px] shrink-0 text-[var(--kulv-text-muted,#5F675A)]">
                    <span className="font-bold text-[var(--kulv-text,#2A2E24)]">
                      {selectedDay.tempMax}° / {selectedDay.tempMin}°C
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[var(--kulv-info-text,#0F556D)] dark:text-[#7DD3FC] font-semibold">
                      {selectedDay.precipitationSum} mm
                      {selectedDay.precipitationProbability !== undefined
                        ? ` (${selectedDay.precipitationProbability}%)`
                        : ''}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Subtle Source Caption */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
            <span>
              {weather.isLive
                ? isEn
                  ? 'Live Open-Meteo'
                  : 'Reaalajas Open-Meteo'
                : isEn
                  ? 'Cached forecast'
                  : 'Salvestatud prognoos'}
              {weather.lastUpdated ? ` · ${weather.lastUpdated}` : ''}
            </span>
            {weather.apparentTemperature !== undefined && (
              <span>
                {isEn
                  ? `Feels like ${weather.apparentTemperature.toFixed(1)}°C`
                  : `Tajutav ${weather.apparentTemperature.toFixed(1)}°C`}
              </span>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
