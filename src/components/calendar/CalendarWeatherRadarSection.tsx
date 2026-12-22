import React from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  CloudSun,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles
} from 'lucide-react';
import type { WeatherInfo } from '../../types';
import type { MicroclimateProfile } from '../../logic/microclimateEngine';
import type { GddEngine } from '../../logic/gddEngine';
import { formatEtDecimal } from '../../i18n/estonianGrammar';
import { formatDateDisplay } from '../../logic/calendarTimelineHelpers';
import {
  getProvenanceAssumption,
  getProvenanceLabel,
  NORDIC_PROVENANCE
} from '../../logic/nordicProvenance';

type ForecastDay = NonNullable<WeatherInfo['dailyForecast']>[number];
type GddEvaluation = ReturnType<typeof GddEngine.evaluate7DayThermalGrowth>;

export interface CalendarWeatherRadarSectionProps {
  isEn: boolean;
  weather: WeatherInfo;
  dailyForecast: ForecastDay[];
  severeFrostDays: ForecastDay[];
  lightFrostDays: ForecastDay[];
  hasSevereFrost: boolean;
  hasLightFrost: boolean;
  lowestNightTemp: number;
  totalRain7Days: number;
  selectedForecastDayIndex: number | null;
  onSelectForecastDayIndex: (index: number | null) => void;
  showForecastDetails: boolean;
  onToggleForecastDetails: () => void;
  isWeatherLoading: boolean;
  onRefreshWeather: () => void;
  gddEvaluation: GddEvaluation;
  microclimateProfile: MicroclimateProfile | null;
}

export const CalendarWeatherRadarSection: React.FC<CalendarWeatherRadarSectionProps> = ({
  isEn,
  weather,
  dailyForecast,
  severeFrostDays,
  lightFrostDays,
  hasSevereFrost,
  hasLightFrost,
  lowestNightTemp,
  totalRain7Days,
  selectedForecastDayIndex,
  onSelectForecastDayIndex,
  showForecastDetails,
  onToggleForecastDetails,
  isWeatherLoading,
  onRefreshWeather,
  gddEvaluation,
  microclimateProfile
}) => {
  const selectedDay =
    selectedForecastDayIndex !== null ? dailyForecast[selectedForecastDayIndex] ?? null : null;

  return (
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
                      : 'text-[var(--kulv-primary-strong,#243D2B)]'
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
            onClick={onRefreshWeather}
            disabled={isWeatherLoading}
            title={isEn ? 'Refresh 7-day forecast' : 'Värskenda 7-päevast prognoosi'}
            aria-label={isEn ? 'Refresh 7-day forecast' : 'Värskenda 7-päevast prognoosi'}
            className="kulv-spring-press min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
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
            onClick={onToggleForecastDetails}
            className="kulv-spring-press min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-primary-strong,#243D2B)] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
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
                      onClick={() => onSelectForecastDayIndex(isSelected ? null : idx)}
                      className={`flex flex-col items-center gap-1 p-2.5 rounded-xl border text-center cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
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
                              : 'text-[var(--kulv-primary-strong,#243D2B)]'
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
                      <span className="text-[var(--kulv-primary-strong,#243D2B)]">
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
                <span className="font-bold text-[var(--kulv-primary-strong,#243D2B)] inline-flex items-center gap-1">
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
  );
};
