import React, { useEffect, useRef, useState } from 'react';
import { WeatherInfo } from '../types';
import {
  AlertTriangle,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSun,
  RefreshCw,
  Droplets,
  Wind,
  Thermometer,
  MapPin,
  Calendar,
  Info,
  Snowflake,
  ShieldCheck,
  Sun
} from 'lucide-react';

function renderWeatherIcon(iconStr: string | undefined, size: number) {
  const token = (iconStr || '').trim();
  if (token.includes('⛈') || token.includes('🌩')) {
    return (
      <CloudLightning
        size={size}
        aria-hidden="true"
        className="text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[#FBBF24] shrink-0"
      />
    );
  }
  if (token.includes('❄') || token.includes('🌨')) {
    return (
      <Snowflake
        size={size}
        aria-hidden="true"
        className="text-[var(--kulv-info-text,#0F556D)] dark:text-[#7DD3FC] shrink-0"
      />
    );
  }
  if (token.includes('🌧') || token.includes('🌦') || token.includes('💧')) {
    return (
      <CloudRain
        size={size}
        aria-hidden="true"
        className="text-[var(--kulv-info-text,#0F556D)] dark:text-[#7DD3FC] shrink-0"
      />
    );
  }
  if (token.includes('🌫')) {
    return (
      <CloudFog
        size={size}
        aria-hidden="true"
        className="text-[var(--kulv-text-muted,#5F675A)] shrink-0"
      />
    );
  }
  if (token.includes('⛅') || token.includes('🌤')) {
    return (
      <CloudSun
        size={size}
        aria-hidden="true"
        className="text-[var(--kulv-accent,#D97A3D)] shrink-0"
      />
    );
  }
  if (token.includes('☀') || token.includes('🌞')) {
    return (
      <Sun
        size={size}
        aria-hidden="true"
        className="text-[var(--kulv-accent,#D97A3D)] shrink-0"
      />
    );
  }
  if (token.includes('☁')) {
    return (
      <Cloud
        size={size}
        aria-hidden="true"
        className="text-[var(--kulv-text-muted,#5F675A)] shrink-0"
      />
    );
  }
  return (
    <CloudSun
      size={size}
      aria-hidden="true"
      className="text-[var(--kulv-accent,#D97A3D)] shrink-0"
    />
  );
}

interface WeatherWidgetProps {
  weather: WeatherInfo;
  isLoading?: boolean;
  onRefresh?: () => void;
  language?: 'et' | 'en';
}

export const WeatherWidget: React.FC<WeatherWidgetProps> = ({
  weather,
  isLoading = false,
  onRefresh,
  language = 'et'
}) => {
  const isEn = language === 'en';
  const [selectedDayIndex, setSelectedDayIndex] = useState<number>(0);
  const dayButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const forecast = weather.dailyForecast || [];

  useEffect(() => {
    if (selectedDayIndex >= forecast.length && forecast.length > 0) {
      setSelectedDayIndex(0);
    }
  }, [forecast.length, selectedDayIndex]);

  const safeIndex = forecast.length > 0 ? Math.min(selectedDayIndex, forecast.length - 1) : 0;
  const selectedDay = forecast[safeIndex] || null;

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

  const selectedDayIsFreezing = selectedDay ? selectedDay.tempMin <= 0 : false;
  const selectedDayHasFrostRisk = selectedDay
    ? selectedDay.frostRisk === 'light' ||
      selectedDay.frostRisk === 'moderate' ||
      selectedDay.frostRisk === 'severe' ||
      selectedDay.tempMin <= 3
    : false;
  const selectedDayGardenTakeaway = selectedDay
    ? selectedDayIsFreezing
      ? isEn
        ? 'Protect tender seedlings with fleece and pause outdoor transplanting.'
        : 'Kata külmaõrnad taimed kattelooriga ja lükka avamaale istutamine edasi.'
      : selectedDayHasFrostRisk
        ? isEn
          ? 'Keep frost fleece ready overnight; stick to cool-hardy crops outdoors.'
          : 'Hoia katteloor ööseks käepärast; avamaale sobivad jahedataluvad taimed.'
        : selectedDay.precipitationSum >= 5 || (selectedDay.precipitationProbability ?? 0) >= 60
          ? isEn
            ? 'Natural rainfall covers outdoor beds — you can skip open-bed watering.'
            : 'Vihm kastab avamaapeenrad — väljas kastmise võid vahele jätta.'
          : isEn
            ? 'Calm window for sowing, transplanting, and routine bed care.'
            : 'Hea päev külviks, istutamiseks ja rahulikuks peenrahoolduseks.'
    : null;

  return (
    <div
      data-testid="weather_widget_card"
      className="rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] shadow-xs overflow-hidden flex flex-col"
    >
      {/* Archival Vellum Header: Location, Coordinates & Refresh */}
      <div className="kulv-herbarium-surface px-3.5 py-2.5 sm:px-4 sm:py-3.5 border-b border-[var(--kulv-border,#C9BFA9)]/70 flex items-start justify-between gap-2.5 sm:gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <MapPin
              size={14}
              aria-hidden="true"
              className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0"
            />
            <h2 className="font-serif-display m-0 text-base font-bold text-[var(--kulv-text,#2A2E24)] truncate">
              {weather.locationName}
            </h2>
            <span aria-hidden="true" className="text-[var(--kulv-border,#C9BFA9)]">
              ·
            </span>
            <span className="font-mono tabular-nums text-[11px] font-medium text-[var(--kulv-text-muted,#5F675A)]">
              {weather.lat.toFixed(2)}°N, {weather.lng.toFixed(2)}°E
            </span>
          </div>

          <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] mt-0.5 font-mono tabular-nums">
            {weather.isLive
              ? isEn
                ? 'Live forecast (Open-Meteo)'
                : 'Reaalajas prognoos (Open-Meteo)'
              : isEn
                ? 'Nordic garden forecast'
                : 'Põhjamaine aiaprognoos'}
            {weather.lastUpdated &&
              (isEn ? ` · Updated ${weather.lastUpdated}` : ` · Uuendatud ${weather.lastUpdated}`)}
          </div>
        </div>

        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            aria-busy={isLoading}
            data-testid="weather_widget_refresh"
            title={isEn ? 'Refresh weather forecast' : 'Värskenda ilmateadet'}
            aria-label={isEn ? 'Refresh weather forecast' : 'Värskenda ilmateadet'}
            className="touch-target kulv-spring-press min-w-[44px] min-h-[44px] rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] hover:border-[var(--kulv-primary,#4F6B45)] inline-flex items-center justify-center shrink-0 cursor-pointer disabled:cursor-wait disabled:opacity-70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
          >
            <RefreshCw
              size={15}
              aria-hidden="true"
              className={isLoading ? 'animate-spin motion-reduce:animate-none' : ''}
            />
          </button>
        )}
      </div>

      {/* Main Content Stack */}
      <div className="p-3 sm:p-4 flex flex-col gap-2.5 sm:gap-3">
        {/* Main Temperature & Weather State */}
        <div className="flex items-center justify-between gap-2.5 sm:gap-3 rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)] px-3 py-2.5 sm:px-3.5 sm:py-3 border border-[var(--kulv-border,#C9BFA9)]/50">
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-1.5 sm:gap-2 font-mono tabular-nums">
              <span className="text-3xl sm:text-4xl font-extrabold text-[var(--kulv-text,#2A2E24)] leading-none">
                {weather.temperature.toFixed(1)}°C
              </span>
              {weather.apparentTemperature !== undefined && (
                <span className="text-xs text-[var(--kulv-text-muted,#5F675A)]">
                  {isEn
                    ? `(feels like ${weather.apparentTemperature.toFixed(1)}°)`
                    : `(tajutav ${weather.apparentTemperature.toFixed(1)}°)`}
                </span>
              )}
            </div>
            <div className="text-xs sm:text-sm font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] mt-1">
              {weather.weatherDescription}
            </div>
          </div>

          <div
            aria-hidden="true"
            className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl border border-[var(--kulv-border,#C9BFA9)]/70 bg-[var(--kulv-surface,#FFFDF8)] inline-flex items-center justify-center shrink-0"
          >
            {renderWeatherIcon(weather.icon, 26)}
          </div>
        </div>

        {/* Weather Metrics Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2 font-mono tabular-nums">
          <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] px-2 py-2 text-center">
            <div className="text-[10px] font-sans text-[var(--kulv-text-muted,#5F675A)] flex items-center justify-center gap-1">
              <Thermometer size={11} aria-hidden="true" />
              <span>{isEn ? 'High / Low' : 'Päev / Öö'}</span>
            </div>
            <div className="text-xs font-bold text-[var(--kulv-text,#2A2E24)] mt-0.5">
              {weather.tempMax}° / {weather.tempMin}°
            </div>
          </div>

          <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] px-2 py-2 text-center">
            <div className="text-[10px] font-sans text-[var(--kulv-text-muted,#5F675A)] flex items-center justify-center gap-1">
              <Droplets size={11} aria-hidden="true" />
              <span>{isEn ? 'Humidity' : 'Õhuniiskus'}</span>
            </div>
            <div className="text-xs font-bold text-[var(--kulv-text,#2A2E24)] mt-0.5">
              {weather.relativeHumidity ?? 65}%
            </div>
          </div>

          <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] px-2 py-2 text-center">
            <div className="text-[10px] font-sans text-[var(--kulv-text-muted,#5F675A)] flex items-center justify-center gap-1">
              <Wind size={11} aria-hidden="true" />
              <span>{isEn ? 'Wind' : 'Tuul'}</span>
            </div>
            <div className="text-xs font-bold text-[var(--kulv-text,#2A2E24)] mt-0.5">
              {weather.windSpeed} m/s
            </div>
          </div>

          <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] px-2 py-2 text-center">
            <div className="text-[10px] font-sans text-[var(--kulv-text-muted,#5F675A)] flex items-center justify-center gap-1">
              <CloudRain size={11} aria-hidden="true" />
              <span>{isEn ? 'Rain' : 'Sademed'}</span>
            </div>
            <div className="text-xs font-bold text-[var(--kulv-text,#2A2E24)] mt-0.5">
              {weather.precipitation} mm
            </div>
          </div>
        </div>

        {/* Multi-Day Weather Forecast Strip */}
        {forecast.length > 0 && (
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="text-[11px] font-bold text-[var(--kulv-text-muted,#5F675A)] inline-flex items-center gap-1.5">
                <Calendar size={12} aria-hidden="true" />
                <span>
                  {isEn
                    ? '7-day forecast (select a day):'
                    : '7-päevane ilmaprognoos (vali päev):'}
                </span>
              </span>
              {selectedDay && (
                <span className="text-[11px] font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                  {selectedDay.dayName}: {selectedDay.weatherDescription}
                </span>
              )}
            </div>

            <div
              role="group"
              aria-label={isEn ? '7-day forecast selector' : '7-päevase ilmaprognoosi päevavalik'}
              className="flex gap-1.5 overflow-x-auto snap-x snap-mandatory pb-1 font-mono tabular-nums"
            >
              {forecast.map((day, idx) => {
                const isSelected = safeIndex === idx;
                const isFreezing = day.tempMin <= 0;
                const hasFrostRisk =
                  day.frostRisk === 'light' ||
                  day.frostRisk === 'moderate' ||
                  day.frostRisk === 'severe' ||
                  day.tempMin <= 3;

                const daySpokenLabel = isEn
                  ? `${day.dayName} ${day.date}: high ${day.tempMax}°C, low ${day.tempMin}°C, ${day.weatherDescription}${isFreezing ? ', freezing frost risk' : hasFrostRisk ? ', frost watch' : ''}`
                  : `${day.dayName} ${day.date}: päeval ${day.tempMax}°C, öösel ${day.tempMin}°C, ${day.weatherDescription}${isFreezing ? ', miinuskraadid' : hasFrostRisk ? ', öökülmaoht' : ''}`;

                return (
                  <button
                    key={day.date}
                    ref={(el) => {
                      dayButtonRefs.current[idx] = el;
                    }}
                    type="button"
                    data-testid={`weather_forecast_day_${idx}`}
                    aria-pressed={isSelected}
                    aria-label={daySpokenLabel}
                    onClick={() => setSelectedDayIndex(idx)}
                    onKeyDown={(e) => handleForecastKeyDown(e, idx)}
                    className={`kulv-spring-press snap-start min-w-[66px] sm:min-w-[74px] min-h-[76px] sm:min-h-[84px] px-1.5 py-1.5 sm:py-2 rounded-xl flex flex-col items-center justify-center gap-0.5 shrink-0 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                      isSelected
                        ? 'border-2 border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-accent-soft,#F3D8C2)]/75 dark:bg-[var(--kulv-primary-soft,#24382A)] shadow-xs'
                        : isFreezing
                          ? 'border border-[var(--kulv-danger,#B85C33)] bg-[var(--kulv-accent-soft,#F3D8C2)]/55 dark:bg-[#3A221B]/70'
                          : hasFrostRisk
                            ? 'border border-[var(--kulv-accent,#D97A3D)] bg-[var(--kulv-surface-muted,#EFE6D4)]'
                            : 'border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] hover:border-[var(--kulv-primary,#4F6B45)]'
                    }`}
                  >
                    <span className="font-sans text-[11px] font-bold text-[var(--kulv-text,#2A2E24)]">
                      {day.dayName}
                    </span>
                    <span aria-hidden="true" className="my-1 inline-flex items-center justify-center">
                      {renderWeatherIcon(day.icon, 19)}
                    </span>
                    <span className="text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                      {day.tempMax}°
                    </span>
                    <span
                      className={`inline-flex items-center gap-0.5 text-[10px] ${
                        isFreezing
                          ? 'text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5] font-bold'
                          : hasFrostRisk
                            ? 'text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)] font-bold'
                            : isSelected
                              ? 'text-[var(--kulv-text,#2A2E24)] font-bold'
                              : 'text-[var(--kulv-text-muted,#5F675A)] font-medium'
                      }`}
                    >
                      <span>
                        {isEn ? 'low' : 'öö'} {day.tempMin}°
                      </span>
                      {isFreezing ? (
                        <Snowflake size={10} aria-hidden="true" className="shrink-0" />
                      ) : hasFrostRisk ? (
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
                    ) : null}
                  </button>
                );
              })}
            </div>

            {/* Interactive Selected-Day Inspector */}
            {selectedDay && (
              <div
                key={selectedDay.date}
                aria-live="polite"
                data-testid="weather_selected_day_summary"
                className="kulv-organic-enter rounded-xl border border-[var(--kulv-border,#C9BFA9)]/80 bg-[var(--kulv-surface-muted,#EFE6D4)]/60 px-3 py-2.5 flex flex-col gap-2 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      aria-hidden="true"
                      className="w-8 h-8 rounded-lg border border-[var(--kulv-border,#C9BFA9)]/70 bg-[var(--kulv-surface,#FFFDF8)] inline-flex items-center justify-center shrink-0"
                    >
                      {renderWeatherIcon(selectedDay.icon, 18)}
                    </span>
                    <div className="min-w-0">
                      <div className="font-bold text-[var(--kulv-text,#2A2E24)] truncate">
                        {selectedDay.dayName}{' '}
                        <span className="font-mono tabular-nums font-medium text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                          ({selectedDay.date})
                        </span>
                      </div>
                      <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] truncate">
                        {selectedDay.weatherDescription}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono tabular-nums text-[11px]">
                    <span className="font-bold text-[var(--kulv-text,#2A2E24)]">
                      {selectedDay.tempMax}° / {selectedDay.tempMin}°C
                    </span>
                    <span className="text-[var(--kulv-info-text,#0F556D)] dark:text-[#7DD3FC] font-semibold">
                      {selectedDay.precipitationSum} mm
                      {selectedDay.precipitationProbability !== undefined
                        ? ` (${selectedDay.precipitationProbability}%)`
                        : ''}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 font-sans font-bold ${
                        selectedDayIsFreezing
                          ? 'text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5]'
                          : selectedDayHasFrostRisk
                            ? 'text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)]'
                            : 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                      }`}
                    >
                      {selectedDayIsFreezing || selectedDayHasFrostRisk ? (
                        <>
                          <Snowflake size={12} aria-hidden="true" />
                          <span>
                            {selectedDayIsFreezing
                              ? isEn
                                ? 'Frost freeze'
                                : 'Miinuskraadid'
                              : isEn
                                ? 'Frost watch'
                                : 'Öökülmaoht'}
                          </span>
                        </>
                      ) : (
                        <>
                          <ShieldCheck size={12} aria-hidden="true" />
                          <span>{isEn ? 'Frost-free' : 'Öökülmavaba'}</span>
                        </>
                      )}
                    </span>
                  </div>
                </div>
                {selectedDayGardenTakeaway && (
                  <p
                    data-testid="weather_selected_day_takeaway"
                    className="m-0 pt-1.5 border-t border-[var(--kulv-border,#C9BFA9)]/60 text-[11px] leading-relaxed text-[var(--kulv-text-muted,#5F675A)]"
                  >
                    {selectedDayGardenTakeaway}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Weather Alerts & Warnings for Crops */}
        {weather.alerts && weather.alerts.length > 0 && (
          <div className="flex flex-col gap-1.5">
            {weather.alerts.map((alert) => (
              <div
                key={alert.id}
                role="alert"
                className="rounded-xl border border-[var(--kulv-accent,#D97A3D)] bg-[var(--kulv-accent-soft,#F3D8C2)]/70 dark:bg-[#3A2518]/70 px-3.5 py-2.5 flex items-start gap-2.5"
              >
                <AlertTriangle
                  size={18}
                  aria-hidden="true"
                  className="text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)] shrink-0 mt-0.5"
                />
                <div className="min-w-0 text-xs text-[var(--kulv-text,#2A2E24)]">
                  <div className="font-bold">{alert.title}</div>
                  <div className="mt-0.5 leading-relaxed">{alert.advice}</div>
                  {alert.affectedCrops && (
                    <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] mt-1">
                      {isEn ? 'Affected:' : 'Mõjutatud:'} {alert.affectedCrops}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Agricultural Advice / Garden Tips */}
        {weather.tips && weather.tips.length > 0 && (
          <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-primary-soft,#E2ECE3)]/70 dark:bg-[var(--kulv-primary-soft,#1E3024)] px-3 py-2.5 flex items-start gap-2">
            <Info
              size={16}
              aria-hidden="true"
              className="text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0 mt-0.5"
            />
            <div className="text-xs text-[var(--kulv-text,#2A2E24)] leading-relaxed">
              {weather.tips[0]}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
