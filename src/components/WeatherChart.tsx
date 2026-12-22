import React, { useId, useMemo, useRef, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine
} from 'recharts';
import { WeatherInfo } from '../types';
import { TrendingUp, AlertTriangle, ShieldCheck, Clock } from 'lucide-react';
import { useGarden } from '../context/GardenContext';

interface WeatherChartProps {
  weather: WeatherInfo;
  language?: 'et' | 'en';
}

export const WeatherChart: React.FC<WeatherChartProps> = ({ weather, language: languageProp }) => {
  const garden = useGarden();
  const isEn = (languageProp ?? garden?.language ?? 'et') === 'en';
  const [chartMode, setChartMode] = useState<'daily' | 'hourly'>('daily');
  const dailyBtnRef = useRef<HTMLButtonElement | null>(null);
  const hourlyBtnRef = useRef<HTMLButtonElement | null>(null);
  const uid = useId().replace(/:/g, '');
  const maxGradId = `kulvWeatherMax_${uid}`;
  const minGradId = `kulvWeatherMin_${uid}`;
  const hourlyGradId = `kulvWeatherHourly_${uid}`;

  const prefersReducedMotion = useMemo(
    () =>
      typeof window !== 'undefined' &&
      (document.documentElement.getAttribute('data-reduced-motion') === 'true' ||
        Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)),
    []
  );

  const dailyData = (weather.dailyForecast || []).slice(0, 5).map((d) => ({
    name: d.dayName,
    date: d.date,
    maks: d.tempMax,
    min: d.tempMin,
    sademed: d.precipitationSum,
    kirjeldus: d.weatherDescription,
    icon: d.icon,
    onKülmaoht: d.tempMin <= 4
  }));

  const hourlyData = (weather.hourlyForecast || []).slice(0, 16).map((h) => ({
    name: h.time,
    temp: h.temp,
    onKülmaoht: h.temp <= 4
  }));

  const min5DayTemp = dailyData.length > 0 ? Math.min(...dailyData.map((d) => d.min)) : weather.tempMin;
  const max5DayTemp = dailyData.length > 0 ? Math.max(...dailyData.map((d) => d.maks)) : weather.tempMax;
  const hasFrostRisk = min5DayTemp <= 4;

  const handleModeKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const next = chartMode === 'daily' ? 'hourly' : 'daily';
      setChartMode(next);
      (next === 'daily' ? dailyBtnRef.current : hourlyBtnRef.current)?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      setChartMode('daily');
      dailyBtnRef.current?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      setChartMode('hourly');
      hourlyBtnRef.current?.focus();
    }
  };

  const chartAriaSummary = isEn
    ? `${chartMode === 'daily' ? '5-day' : 'Hourly'} temperature forecast for ${weather.locationName}: high ${max5DayTemp}°C, low ${min5DayTemp}°C. ${hasFrostRisk ? 'Frost risk expected.' : 'No frost expected.'}`
    : `${chartMode === 'daily' ? '5 päeva' : 'Tunni'} temperatuuriprognoos (${weather.locationName}): maksimum ${max5DayTemp}°C, miinimum ${min5DayTemp}°C. ${hasFrostRisk ? 'Öökülmaoht.' : 'Öökülma pole oodata.'}`;

  interface DailyChartPoint {
    name: string;
    date: string;
    maks: number;
    min: number;
    sademed: number;
    kirjeldus: string;
    icon: string;
    onKülmaoht: boolean;
  }

  interface HourlyChartPoint {
    name: string;
    temp: number;
    onKülmaoht: boolean;
  }

  interface RechartsTooltipProps<T> {
    active?: boolean;
    payload?: ReadonlyArray<{ payload: T }>;
  }

  const CustomDailyTooltip = ({ active, payload }: RechartsTooltipProps<DailyChartPoint>) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] px-3 py-2.5 shadow-md text-xs text-[var(--kulv-text,#2A2E24)]">
          <div className="flex items-center gap-1.5 font-bold mb-1">
            <span aria-hidden="true">{data.icon}</span>
            <span>
              {data.name} ({data.date})
            </span>
          </div>
          <div className="font-mono tabular-nums font-semibold text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)]">
            {isEn ? 'Day high' : 'Päevane maks'}: {data.maks}°C
          </div>
          <div className="font-mono tabular-nums font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
            {isEn ? 'Night low' : 'Öine miinimum'}: {data.min}°C
          </div>
          {data.sademed > 0 && (
            <div className="font-mono tabular-nums text-[11px] text-[var(--kulv-info-text,#0F556D)] dark:text-[#7DD3FC] mt-0.5">
              {isEn ? 'Precipitation' : 'Sademed'}: {data.sademed} mm
            </div>
          )}
          <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] mt-0.5">{data.kirjeldus}</div>
          {data.onKülmaoht && (
            <div className="mt-1 text-[11px] font-bold text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5] flex items-center gap-1">
              <AlertTriangle size={12} aria-hidden="true" />
              <span>{isEn ? 'Frost risk!' : 'Öökülmaoht!'}</span>
            </div>
          )}
        </div>
      );
    }
    return null;
  };

  const CustomHourlyTooltip = ({ active, payload }: RechartsTooltipProps<HourlyChartPoint>) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] px-3 py-2 shadow-md text-xs text-[var(--kulv-text,#2A2E24)]">
          <div className="font-semibold font-mono tabular-nums">{data.name}</div>
          <div className="font-mono tabular-nums font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] mt-0.5">
            {isEn ? 'Temperature' : 'Temperatuur'}: {data.temp}°C
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div
      data-testid="temperature_forecast_chart_card"
      className="rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] shadow-xs overflow-hidden flex flex-col"
    >
      {/* Archival Herbarium Header & Mode Switcher */}
      <div className="kulv-herbarium-surface px-4 py-3.5 border-b border-[var(--kulv-border,#C9BFA9)]/70 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <TrendingUp
            size={18}
            className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0"
            aria-hidden="true"
          />
          <div className="min-w-0">
            <h2 className="font-serif-display m-0 text-base font-bold text-[var(--kulv-text,#2A2E24)] break-words">
              {isEn ? '5-Day Temperature Forecast' : '5 päeva temperatuurikõver'}
            </h2>
            <div className="font-mono tabular-nums text-[11px] text-[var(--kulv-text-muted,#5F675A)] break-words">
              {isEn ? 'Location' : 'Asukoht'}: {weather.locationName} (
              {(typeof weather.lat === 'number' ? weather.lat : 59.44).toFixed(2)}°N,{' '}
              {(typeof weather.lng === 'number' ? weather.lng : 24.75).toFixed(2)}°E)
            </div>
          </div>
        </div>

        <div
          role="group"
          aria-label={isEn ? 'Temperature chart view' : 'Temperatuurigraafiku vaade'}
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)] border border-[var(--kulv-border,#C9BFA9)]/70"
        >
          <button
            ref={dailyBtnRef}
            type="button"
            data-testid="weather_chart_mode_daily"
            aria-pressed={chartMode === 'daily'}
            onClick={() => setChartMode('daily')}
            onKeyDown={handleModeKeyDown}
            className={`kulv-spring-press min-h-[44px] px-3 py-1.5 rounded-lg border-none text-xs cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
              chartMode === 'daily'
                ? 'bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] font-bold shadow-xs'
                : 'bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] font-semibold'
            }`}
          >
            {isEn ? 'High / Low' : 'Max / Min'}
          </button>
          <button
            ref={hourlyBtnRef}
            type="button"
            data-testid="weather_chart_mode_hourly"
            aria-pressed={chartMode === 'hourly'}
            onClick={() => setChartMode('hourly')}
            onKeyDown={handleModeKeyDown}
            className={`kulv-spring-press min-h-[44px] px-3 py-1.5 rounded-lg border-none text-xs cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
              chartMode === 'hourly'
                ? 'bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] font-bold shadow-xs'
                : 'bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] font-semibold'
            }`}
          >
            {isEn ? '24h–48h curve' : '24h–48h kõver'}
          </button>
        </div>
      </div>

      <div className="p-4 flex flex-col gap-2">
        {/* Recharts Visualization */}
        <div
          key={chartMode}
          role="img"
          aria-label={chartAriaSummary}
          className="kulv-organic-enter w-full h-[196px]"
        >
          {chartMode === 'daily' && dailyData.length === 0 ? (
            <div
              data-testid="weather_chart_daily_empty"
              className="h-full rounded-xl border border-dashed border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/50 flex flex-col items-center justify-center gap-1.5 px-4 text-center text-xs text-[var(--kulv-text-muted,#5F675A)]"
            >
              <TrendingUp size={20} aria-hidden="true" />
              <span className="font-semibold text-[var(--kulv-text,#2A2E24)]">
                {isEn ? '5-day temperature forecast unavailable right now.' : '5 päeva prognoos pole hetkel saadaval.'}
              </span>
            </div>
          ) : chartMode === 'hourly' && hourlyData.length === 0 ? (
            <div
              data-testid="weather_chart_hourly_empty"
              className="h-full rounded-xl border border-dashed border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/50 flex flex-col items-center justify-center gap-1.5 px-4 text-center text-xs text-[var(--kulv-text-muted,#5F675A)]"
            >
              <Clock size={20} aria-hidden="true" />
              <span className="font-semibold text-[var(--kulv-text,#2A2E24)]">
                {isEn ? 'Hourly curve unavailable right now.' : 'Tunniprognoos pole hetkel saadaval.'}
              </span>
              <button
                type="button"
                onClick={() => setChartMode('daily')}
                className="kulv-spring-press mt-1 min-h-[44px] px-3.5 py-1.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              >
                {isEn ? 'Return to 5-day view' : 'Tagasi 5 päeva vaatesse'}
              </button>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              {chartMode === 'daily' ? (
                <AreaChart data={dailyData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id={maxGradId} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--kulv-accent, #D97A3D)" stopOpacity={0.38} />
                      <stop offset="95%" stopColor="var(--kulv-accent, #D97A3D)" stopOpacity={0.0} />
                    </linearGradient>
                    <linearGradient id={minGradId} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--kulv-primary, #4F6B45)" stopOpacity={0.32} />
                      <stop offset="95%" stopColor="var(--kulv-primary, #4F6B45)" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--kulv-chart-grid, rgba(149,139,121,0.28))" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--kulv-text-muted, #5F675A)' }} />
                  <YAxis
                    unit="°"
                    domain={['auto', 'auto']}
                    tick={{ fontSize: 11, fill: 'var(--kulv-text-muted, #5F675A)' }}
                  />
                  <Tooltip content={<CustomDailyTooltip />} />
                  <ReferenceLine
                    y={4}
                    stroke="var(--kulv-chart-frost, #B4233A)"
                    strokeDasharray="4 4"
                    label={{
                      value: isEn ? '+4°C Frost threshold' : '+4°C Öökülmapiir',
                      position: 'insideTopRight',
                      fill: 'var(--kulv-chart-frost, #B4233A)',
                      fontSize: 10,
                      fontWeight: 700
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="maks"
                    name={isEn ? 'Day high' : 'Päevane max'}
                    stroke="var(--kulv-accent, #D97A3D)"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill={`url(#${maxGradId})`}
                    isAnimationActive={!prefersReducedMotion}
                  />
                  <Area
                    type="monotone"
                    dataKey="min"
                    name={isEn ? 'Night low' : 'Öine min'}
                    stroke="var(--kulv-primary, #4F6B45)"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill={`url(#${minGradId})`}
                    isAnimationActive={!prefersReducedMotion}
                  />
                </AreaChart>
              ) : (
                <AreaChart data={hourlyData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id={hourlyGradId} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--kulv-primary, #4F6B45)" stopOpacity={0.38} />
                      <stop offset="95%" stopColor="var(--kulv-primary, #4F6B45)" stopOpacity={0.04} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--kulv-chart-grid, rgba(149,139,121,0.28))" />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 10, fill: 'var(--kulv-text-muted, #5F675A)' }}
                    interval={2}
                  />
                  <YAxis
                    unit="°"
                    domain={['auto', 'auto']}
                    tick={{ fontSize: 11, fill: 'var(--kulv-text-muted, #5F675A)' }}
                  />
                  <Tooltip content={<CustomHourlyTooltip />} />
                  <ReferenceLine
                    y={4}
                    stroke="var(--kulv-chart-frost, #B4233A)"
                    strokeDasharray="4 4"
                    label={{
                      value: isEn ? '+4°C Frost' : '+4°C Külm',
                      position: 'insideTopRight',
                      fill: 'var(--kulv-chart-frost, #B4233A)',
                      fontSize: 10,
                      fontWeight: 700
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="temp"
                    stroke="var(--kulv-primary, #4F6B45)"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill={`url(#${hourlyGradId})`}
                    isAnimationActive={!prefersReducedMotion}
                  />
                </AreaChart>
              )}
            </ResponsiveContainer>
          )}
        </div>

        {/* Legend & Agricultural Summary */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 mt-1 border-t border-[var(--kulv-border,#C9BFA9)]/50 text-xs">
          <div className="flex items-center gap-3.5">
            <div className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="w-2.5 h-0.5 rounded-full bg-[var(--kulv-accent,#D97A3D)] inline-block"
              />
              <span className="font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? `Day high (${max5DayTemp}°C)` : `Päevane tipp (${max5DayTemp}°C)`}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="w-2.5 h-0.5 rounded-full bg-[var(--kulv-primary,#4F6B45)] inline-block"
              />
              <span className="font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? `Night low (${min5DayTemp}°C)` : `Öine miinimum (${min5DayTemp}°C)`}
              </span>
            </div>
          </div>

          <div
            className={`font-mono tabular-nums inline-flex items-center gap-1 font-bold text-xs ${
              hasFrostRisk
                ? 'text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5]'
                : 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
            }`}
          >
            {hasFrostRisk ? (
              <>
                <AlertTriangle size={13} aria-hidden="true" />
                <span>
                  {isEn
                    ? `Frost alert ahead (min ${min5DayTemp}°C)`
                    : `Öökülmaoht lähiajal (min ${min5DayTemp}°C)`}
                </span>
              </>
            ) : (
              <>
                <ShieldCheck size={13} aria-hidden="true" />
                <span>{isEn ? 'No frost expected in 5 days' : 'Öökülma pole oodata'}</span>
              </>
            )}
          </div>
        </div>

        {/* Actionable Nordic Garden Advice */}
        <div className="pt-2.5 border-t border-[var(--kulv-border,#C9BFA9)]/50 flex items-start gap-2 text-xs text-[var(--kulv-text,#2A2E24)]">
          <span className="font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0">
            {isEn ? 'Garden tip:' : 'Aiasoovitus:'}
          </span>
          <span className="leading-relaxed text-[var(--kulv-text-muted,#5F675A)]">
            {hasFrostRisk
              ? isEn
                ? 'Frost risk ahead. Cover tender crops with fleece and hold outdoor sowing until night lows stay above +5°C.'
                : 'Öökülmaoht! Kata soojanõudlikud taimed kattelooriga ja lükka avamaale külvamine edasi kuni öised temperatuurid püsivad üle +5°C.'
              : isEn
                ? 'Conditions are mild for Nordic beds: a good window for transplanting hardened seedlings, mulching, and watering.'
                : 'Põhjamaine ilmastik on soodne: hea aeg karastatud taimede istutamiseks, multšimiseks ja leotistega väetamiseks.'}
          </span>
        </div>
      </div>
    </div>
  );
};
