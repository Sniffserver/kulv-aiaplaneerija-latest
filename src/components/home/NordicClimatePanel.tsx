import React, { useMemo, useState } from 'react';
import { Sun, Snowflake, Thermometer, Flame, Plus, Trash2, ChevronDown, ChevronUp } from 'lucide-react';
import { AppSettings, WeatherInfo } from '../../types';
import { EstonianRegionId } from '../../types/rotation';
import { DEFAULT_GARDEN_TIMEZONE, getTodayPartsInTimeZone } from '../../logic/dateTime';
import { SolarEngine, TALLINN_DEFAULT_LAT, TALLINN_DEFAULT_LNG } from '../../logic/solarEngine';
import { EstonianFrostEngine } from '../../logic/estonianFrostEngine';
import { GddEngine } from '../../logic/gddEngine';
import { MicroclimateEngine, MicroclimateProfile } from '../../logic/microclimateEngine';
import { getProvenanceAssumption, getProvenanceLabel } from '../../logic/nordicProvenance';

export interface NordicClimatePanelProps {
  settings?: AppSettings;
  weather?: WeatherInfo;
  microclimateProfile?: MicroclimateProfile;
  onAddMicroclimateSample?: (input: {
    forecastMin: number;
    measuredMin: number;
    environment: 'open_bed' | 'greenhouse' | 'cold_frame';
    date?: string;
  }) => void;
  onRemoveMicroclimateSample?: (sampleId: string) => void;
  language: 'et' | 'en';
  now?: Date;
}

export const NordicClimatePanel: React.FC<NordicClimatePanelProps> = ({
  settings,
  weather,
  microclimateProfile,
  onAddMicroclimateSample,
  onRemoveMicroclimateSample,
  language,
  now
}) => {
  const isEn = language === 'en';
  const safeProfile = useMemo(
    () => microclimateProfile ?? MicroclimateEngine.calculateProfile([]),
    [microclimateProfile]
  );
  const timeZone = weather?.timezone || DEFAULT_GARDEN_TIMEZONE;
  const lat = settings?.lat || TALLINN_DEFAULT_LAT;
  const lng = settings?.lng || TALLINN_DEFAULT_LNG;
  const regionId: EstonianRegionId = settings?.nordicRegion || 'north_coast';
  const dailyForecast = useMemo(() => weather?.dailyForecast || [], [weather?.dailyForecast]);

  const [glazingType, setGlazingType] = useState<'polycarbonate' | 'glass'>('polycarbonate');
  const [showCalibrationForm, setShowCalibrationForm] = useState<boolean>(false);
  const [forecastMinInput, setForecastMinInput] = useState<string>(() =>
    String(dailyForecast[0]?.tempMin ?? weather?.tempMin ?? 4)
  );
  const [measuredMinInput, setMeasuredMinInput] = useState<string>(() =>
    String(dailyForecast[0]?.tempMin ?? weather?.tempMin ?? 4)
  );
  const [sampleEnv, setSampleEnv] = useState<'open_bed' | 'greenhouse' | 'cold_frame'>('open_bed');
  const [formError, setFormError] = useState<string | null>(null);

  const today = useMemo(() => getTodayPartsInTimeZone(timeZone, now), [timeZone, now]);

  const daylightProfile = useMemo(
    () =>
      SolarEngine.calculateDaylightProfile({
        lat,
        lng,
        dayOfYear: today.dayOfYear,
        year: today.year,
        timeZone
      }),
    [lat, lng, today.dayOfYear, today.year, timeZone]
  );

  const frostAssessment = useMemo(
    () =>
      EstonianFrostEngine.evaluateCombinedFrostRisk({
        regionId,
        dailyForecast,
        localNightOffsetC: safeProfile.averageNightOffset,
        microclimateSamplesCount: safeProfile.samplesCount,
        protectionType: 'none',
        weatherSource: weather?.source,
        year: today.year,
        timeZone
      }),
    [
      regionId,
      dailyForecast,
      safeProfile.averageNightOffset,
      safeProfile.samplesCount,
      weather?.source,
      today.year,
      timeZone
    ]
  );

  const greenhouseAnalytics = useMemo(
    () =>
      MicroclimateEngine.evaluateGreenhouseClimate({
        dailyForecast,
        weather,
        lat,
        dayOfYear: today.dayOfYear,
        microclimateProfile: safeProfile,
        glazingType
      }),
    [dailyForecast, weather, lat, today.dayOfYear, safeProfile, glazingType]
  );

  const gddEval = useMemo(() => GddEngine.evaluate7DayThermalGrowth(dailyForecast), [dailyForecast]);

  const samples = safeProfile.samples || [];
  const isCalibrated = safeProfile.samplesCount > 0;

  const handleLogCalibrationSample = (e: React.FormEvent) => {
    e.preventDefault();
    const forecastNum = Number(forecastMinInput.replace(',', '.'));
    const measuredNum = Number(measuredMinInput.replace(',', '.'));
    if (!Number.isFinite(forecastNum) || !Number.isFinite(measuredNum)) {
      setFormError(
        isEn ? 'Enter valid numeric temperatures in °C.' : 'Sisesta kehtivad numbrilised temperatuurid (°C).'
      );
      return;
    }
    if (forecastNum < -45 || forecastNum > 45 || measuredNum < -45 || measuredNum > 55) {
      setFormError(
        isEn ? 'Temperature values look out of realistic range.' : 'Temperatuurid jäävad realistlikust vahemikust välja.'
      );
      return;
    }
    setFormError(null);
    onAddMicroclimateSample?.({
      forecastMin: forecastNum,
      measuredMin: measuredNum,
      environment: sampleEnv,
      date: today.isoDate
    });
  };

  const formatTemp = (val: number | null): string => {
    if (val === null) return '—';
    return `${val > 0 ? '+' : ''}${val.toFixed(1)}°C`;
  };

  const envLabel = (env: 'open_bed' | 'greenhouse' | 'cold_frame'): string => {
    if (env === 'greenhouse') return isEn ? 'Greenhouse' : 'Kasvuhoone';
    if (env === 'cold_frame') return isEn ? 'Cold frame' : 'Kiletunnel';
    return isEn ? 'Open bed' : 'Avamaa';
  };

  return (
    <section
      data-testid="nordic_climate_panel"
      aria-label={isEn ? 'Nordic climate and greenhouse intelligence' : 'Põhjamaine kliima- ja kasvuhooneanalüütika'}
      className="bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] rounded-2xl p-4 sm:p-5 flex flex-col gap-4"
    >
      {/* Header */}
      <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-[var(--kulv-border,#C9BFA9)]">
        <div>
          <h2 className="text-base font-bold text-[var(--kulv-text,#2A2E24)] m-0 tracking-tight">
            {isEn ? 'Nordic Climate & Greenhouse Intelligence' : 'Põhjamaine kliima- ja kasvuhooneanalüütika'}
          </h2>
          <p className="text-xs text-[var(--kulv-text-muted,#5F675A)] m-0 mt-0.5">
            {isEn
              ? `Reference clock: ${today.timeZone} (${today.zoneAbbr}, UTC+${today.utcOffsetHours}) · Estimates and forecasts are explicitly separated from local measurements.`
              : `Ajavöönd: ${today.timeZone} (${today.zoneAbbr}, UTC+${today.utcOffsetHours}) · Mudelhinnangud ja prognoosid on selgelt eristatud kohalikest mõõtmistest.`}
          </p>
        </div>
        <span className="font-mono tabular-nums text-xs text-[var(--kulv-text-muted,#5F675A)]">
          {lat.toFixed(2)}°N, {lng.toFixed(2)}°E · {today.isoDate}
        </span>
      </div>

      {/* 4-Column Analytical Grid (flat 1px bordered cells, no nested card sandwiches) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {/* 1. Solar & High-Latitude Daylight */}
        <div
          data-testid="nordic_solar_card"
          className="border border-[var(--kulv-border,#C9BFA9)] rounded-xl p-3.5 bg-[var(--kulv-surface-muted,#EFE6D4)]/40 flex flex-col gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--kulv-text,#2A2E24)]">
              <Sun size={15} className="text-[var(--kulv-accent-strong,#8F3E14)]" aria-hidden="true" />
              <span>{isEn ? 'Solar Arc & Daylight' : 'Päikesekaare pikkus'}</span>
            </div>
            <span className="font-mono tabular-nums text-xs font-bold text-[var(--kulv-accent-strong,#8F3E14)]">
              {daylightProfile.daylightHours.toFixed(1)} h
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1">
            <div>
              <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'Sunrise' : 'Tõus'}
              </div>
              <div data-testid="nordic_sunrise_time" className="font-mono tabular-nums text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
                {daylightProfile.sunriseFormatted}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'Solar noon' : 'Keskpäev'}
              </div>
              <div data-testid="nordic_solar_noon" className="font-mono tabular-nums text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
                {daylightProfile.solarNoonFormatted}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'Sunset' : 'Loojang'}
              </div>
              <div data-testid="nordic_sunset_time" className="font-mono tabular-nums text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
                {daylightProfile.sunsetFormatted}
              </div>
            </div>
          </div>

          <div className="text-xs text-[var(--kulv-text,#2A2E24)] leading-snug">
            <span className="font-mono tabular-nums font-semibold">
              {isEn ? 'Peak altitude' : 'Maks. kõrgus'}: {daylightProfile.solarNoonAltitudeDeg}°
            </span>
            {' · '}
            {daylightProfile.polarState === 'polar_day'
              ? isEn
                ? 'Polar day (midnight sun)'
                : 'Polaarpäev (keskööpäike)'
              : daylightProfile.polarState === 'polar_night'
                ? isEn
                  ? 'Polar night (sun stays below horizon)'
                  : 'Polaaröö (päike ei tõuse)'
                : daylightProfile.isWhiteNight
                  ? isEn
                    ? `Nordic White Nights active (civil twilight ${daylightProfile.civilTwilightHours.toFixed(1)}h)`
                    : `Valged ööd aktiivsed (tsiviilhämarik ${daylightProfile.civilTwilightHours.toFixed(1)}h)`
                  : isEn
                    ? `Civil twilight window ${daylightProfile.civilTwilightHours.toFixed(1)}h`
                    : `Valge aeg koos hämarikuga ${daylightProfile.civilTwilightHours.toFixed(1)}h`}
          </div>

          <div className="pt-1.5 border-t border-[var(--kulv-border,#C9BFA9)]/60 text-[11px] text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
            <div className="font-semibold text-[var(--kulv-text,#2A2E24)]/80">
              {getProvenanceLabel(daylightProfile.provenance, language)}
            </div>
            <div>{getProvenanceAssumption(daylightProfile.provenance, language)}</div>
          </div>
        </div>

        {/* 2. Layered Frost Prediction (Forecast + Microclimate + Climatology) */}
        <div
          data-testid="nordic_frost_card"
          className="border border-[var(--kulv-border,#C9BFA9)] rounded-xl p-3.5 bg-[var(--kulv-surface-muted,#EFE6D4)]/40 flex flex-col gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--kulv-text,#2A2E24)]">
              <Snowflake size={15} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
              <span>{isEn ? 'Layered Frost Outlook' : 'Öökülma analüüs'}</span>
            </div>
            <span className="font-mono tabular-nums text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
              {frostAssessment.forecast.hasForecast
                ? formatTemp(frostAssessment.forecast.lowestCalibratedMinC)
                : frostAssessment.climatology.springFrostDate}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <div>
              <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? '7d Forecast Min' : '7p prognoosi miinimum'}
              </div>
              <div className="font-mono tabular-nums text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
                {formatTemp(frostAssessment.forecast.lowestOutdoorMinC)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'Local Adjusted Min' : 'Kohandatud öömiinimum'}
              </div>
              <div data-testid="nordic_local_adjusted_min" className="font-mono tabular-nums text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
                {formatTemp(frostAssessment.forecast.lowestCalibratedMinC)}
              </div>
            </div>
          </div>

          <div className="text-xs text-[var(--kulv-text,#2A2E24)] leading-snug">
            {isEn ? frostAssessment.forecast.summaryEn : frostAssessment.forecast.summaryEt}
          </div>

          <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] leading-snug">
            {isEn
              ? `Climatological frost-free window: ${frostAssessment.climatology.springFrostDate} → ${frostAssessment.climatology.autumnFrostDate} (${frostAssessment.climatology.frostFreeDays}d)`
              : `Kliimanormi öökülmavaba aken: ${frostAssessment.climatology.springFrostDate} → ${frostAssessment.climatology.autumnFrostDate} (${frostAssessment.climatology.frostFreeDays} p)`}
          </div>

          <div className="pt-1.5 border-t border-[var(--kulv-border,#C9BFA9)]/60 text-[11px] text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
            <div className="font-semibold text-[var(--kulv-text,#2A2E24)]/80">
              {getProvenanceLabel(frostAssessment.forecast.forecastProvenance, language)}
              {' · '}
              {getProvenanceLabel(frostAssessment.forecast.microclimateProvenance, language)}
            </div>
            <div>{getProvenanceAssumption(frostAssessment.climatology.provenance, language)}</div>
          </div>
        </div>

        {/* 3. Greenhouse Thermal & Ventilation Analytics */}
        <div
          data-testid="nordic_greenhouse_card"
          className="border border-[var(--kulv-border,#C9BFA9)] rounded-xl p-3.5 bg-[var(--kulv-surface-muted,#EFE6D4)]/40 flex flex-col gap-2"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--kulv-text,#2A2E24)]">
              <Thermometer size={15} className="text-[var(--kulv-accent-strong,#8F3E14)]" aria-hidden="true" />
              <span>{isEn ? 'Greenhouse Thermal Model' : 'Kasvuhoone soojusmudel'}</span>
            </div>
            <div className="flex items-center gap-1" role="group" aria-label={isEn ? 'Glazing type' : 'Kattematerjal'}>
              <button
                type="button"
                onClick={() => setGlazingType('polycarbonate')}
                aria-pressed={glazingType === 'polycarbonate'}
                className={`min-h-[32px] px-2.5 rounded-md text-[11px] font-semibold border cursor-pointer ${
                  glazingType === 'polycarbonate'
                    ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] border-[var(--kulv-primary,#4F6B45)]'
                    : 'bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] border-[var(--kulv-border,#C9BFA9)]'
                }`}
              >
                {isEn ? 'Polycarbonate' : 'Polükarbonaat'}
              </button>
              <button
                type="button"
                onClick={() => setGlazingType('glass')}
                aria-pressed={glazingType === 'glass'}
                className={`min-h-[32px] px-2.5 rounded-md text-[11px] font-semibold border cursor-pointer ${
                  glazingType === 'glass'
                    ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] border-[var(--kulv-primary,#4F6B45)]'
                    : 'bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] border-[var(--kulv-border,#C9BFA9)]'
                }`}
              >
                {isEn ? 'Glass' : 'Klaas'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <div>
              <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'Est. Daytime Peak' : 'Hinnanguline päevatipp'}
              </div>
              <div data-testid="greenhouse_est_peak" className="font-mono tabular-nums text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
                ~{formatTemp(greenhouseAnalytics.estimatedPeakDayC)}
                <span className="text-[11px] font-normal text-[var(--kulv-text-muted,#5F675A)] ml-1">
                  (+{greenhouseAnalytics.estimatedSolarGainC}°)
                </span>
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'Est. Night Floor' : 'Hinnanguline ööpõhi'}
              </div>
              <div data-testid="greenhouse_est_night" className="font-mono tabular-nums text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
                ~{formatTemp(greenhouseAnalytics.estimatedNightMinC)}
                <span className="text-[11px] font-normal text-[var(--kulv-text-muted,#5F675A)] ml-1">
                  ({greenhouseAnalytics.nightRetentionOffsetC >= 0 ? '+' : ''}
                  {greenhouseAnalytics.nightRetentionOffsetC}°)
                </span>
              </div>
            </div>
          </div>

          <div className="text-xs text-[var(--kulv-text,#2A2E24)] leading-snug">
            {isEn ? greenhouseAnalytics.adviceEn : greenhouseAnalytics.adviceEt}
          </div>

          <div className="pt-1.5 border-t border-[var(--kulv-border,#C9BFA9)]/60 text-[11px] text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
            <div className="font-semibold text-[var(--kulv-text,#2A2E24)]/80">
              {getProvenanceLabel(greenhouseAnalytics.provenance, language)}
            </div>
            <div>{getProvenanceAssumption(greenhouseAnalytics.provenance, language)}</div>
          </div>
        </div>

        {/* 4. 7-Day Modified GDD Forecast */}
        <div
          data-testid="nordic_gdd_card"
          className="border border-[var(--kulv-border,#C9BFA9)] rounded-xl p-3.5 bg-[var(--kulv-surface-muted,#EFE6D4)]/40 flex flex-col gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--kulv-text,#2A2E24)]">
              <Flame size={15} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
              <span>{isEn ? '7-Day Forecast GDD' : '7p prognoosi soojussumma (GDD)'}</span>
            </div>
            <span className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
              {isEn ? `Cap ${gddEval.upperCutoffC}°C` : `Piir ${gddEval.upperCutoffC}°C`}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <div>
              <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'Cool crops (Base 5°C)' : 'Külmakindlad (baas 5°C)'}
              </div>
              <div data-testid="nordic_gdd5_value" className="font-mono tabular-nums text-sm font-bold text-[var(--kulv-primary,#4F6B45)]">
                +{gddEval.modifiedGdd5} °d
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'Warm crops (Base 10°C)' : 'Soojalembesed (baas 10°C)'}
              </div>
              <div data-testid="nordic_gdd10_value" className="font-mono tabular-nums text-sm font-bold text-[var(--kulv-accent-strong,#8F3E14)]">
                +{gddEval.modifiedGdd10} °d
              </div>
            </div>
          </div>

          <div className="text-xs text-[var(--kulv-text,#2A2E24)] leading-snug">
            <span className="font-semibold">{isEn ? gddEval.summaryEn : gddEval.summary}:</span>{' '}
            {isEn ? gddEval.adviceEn : gddEval.advice}
          </div>

          <div className="pt-1.5 border-t border-[var(--kulv-border,#C9BFA9)]/60 text-[11px] text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
            <div className="font-semibold text-[var(--kulv-text,#2A2E24)]/80">
              {getProvenanceLabel(gddEval.provenance, language)}
            </div>
            <div>{getProvenanceAssumption(gddEval.provenance, language)}</div>
          </div>
        </div>
      </div>

      {/* Microclimate Thermometer Calibration Section */}
      <div className="border-t border-[var(--kulv-border,#C9BFA9)] pt-3 flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs">
            <span className="font-bold text-[var(--kulv-text,#2A2E24)]">
              {isEn ? 'Local Microclimate Calibration' : 'Kohaliku mikrokliima kalibreerimine'}:
            </span>{' '}
            <span data-testid="microclimate_status_text" className="font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
              {isCalibrated
                ? isEn
                  ? `${safeProfile.averageNightOffset >= 0 ? '+' : ''}${safeProfile.averageNightOffset.toFixed(1)}°C (${safeProfile.samplesCount} measured)`
                  : `${safeProfile.averageNightOffset >= 0 ? '+' : ''}${safeProfile.averageNightOffset.toFixed(1)}°C (${safeProfile.samplesCount} mõõdetud lugemit)`
                : isEn
                  ? 'Uncalibrated default (0.0°C) — log a thermometer reading to calibrate'
                  : 'Kalibreerimata (0.0°C) — lisa termomeetri mõõtmine täpsemaks öökülmahinnanguks'}
            </span>
          </div>

          <button
            type="button"
            data-testid="toggle_microclimate_calibration_btn"
            onClick={() => setShowCalibrationForm((prev) => !prev)}
            aria-expanded={showCalibrationForm}
            className="min-h-[40px] px-3 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={14} aria-hidden="true" />
            <span>{isEn ? 'Log Thermometer Reading' : 'Lisa termomeetri lugem'}</span>
            {showCalibrationForm ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
          </button>
        </div>

        {showCalibrationForm && (
          <div
            data-testid="microclimate_calibration_panel"
            className="border border-[var(--kulv-border,#C9BFA9)] rounded-xl p-3 bg-[var(--kulv-surface-muted,#EFE6D4)]/30 flex flex-col gap-3"
          >
            <form onSubmit={handleLogCalibrationSample} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
              <label className="flex flex-col gap-1 text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                <span>{isEn ? 'Location' : 'Asukoht'}</span>
                <select
                  data-testid="calibration_env_select"
                  value={sampleEnv}
                  onChange={(e) => setSampleEnv(e.target.value as 'open_bed' | 'greenhouse' | 'cold_frame')}
                  className="min-h-[40px] px-2.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-xs text-[var(--kulv-text,#2A2E24)]"
                >
                  <option value="open_bed">{isEn ? 'Open bed / Yard' : 'Avamaa peenar'}</option>
                  <option value="greenhouse">{isEn ? 'Greenhouse' : 'Kasvuhoone'}</option>
                  <option value="cold_frame">{isEn ? 'Cold frame' : 'Kiletunnel'}</option>
                </select>
              </label>

              <label className="flex flex-col gap-1 text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                <span>{isEn ? 'Forecast night min (°C)' : 'Prognoosi öömiinimum (°C)'}</span>
                <input
                  data-testid="calibration_forecast_input"
                  type="number"
                  step="any"
                  value={forecastMinInput}
                  onChange={(e) => setForecastMinInput(e.target.value)}
                  className="min-h-[40px] px-2.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] font-mono tabular-nums text-xs text-[var(--kulv-text,#2A2E24)]"
                />
              </label>

              <label className="flex flex-col gap-1 text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                <span>{isEn ? 'Measured thermometer (°C)' : 'Mõõdetud termomeeter (°C)'}</span>
                <input
                  data-testid="calibration_measured_input"
                  type="number"
                  step="any"
                  value={measuredMinInput}
                  onChange={(e) => setMeasuredMinInput(e.target.value)}
                  className="min-h-[40px] px-2.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] font-mono tabular-nums text-xs text-[var(--kulv-text,#2A2E24)]"
                />
              </label>

              <button
                type="submit"
                data-testid="calibration_save_btn"
                className="min-h-[40px] px-3 rounded-lg bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold border-0 cursor-pointer"
              >
                {isEn ? 'Save Reading' : 'Salvesta mõõtmine'}
              </button>
            </form>

            {formError && (
              <div role="alert" className="text-xs font-semibold text-[var(--kulv-danger,#B85C33)]">
                {formError}
              </div>
            )}

            {samples.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--kulv-text-muted,#5F675A)]">
                  {isEn ? `Measured Readings (${samples.length})` : `Salvestatud mõõtmised (${samples.length})`}
                </div>
                <div className="flex flex-col gap-1">
                  {samples.slice(-5).reverse().map((s) => (
                    <div
                      key={s.id}
                      data-testid={`calibration_sample_${s.id}`}
                      className="flex items-center justify-between gap-2 text-xs px-2.5 py-1.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)]"
                    >
                      <span className="font-mono tabular-nums text-[var(--kulv-text,#2A2E24)]">
                        {s.date} · {envLabel(s.environment)} · {isEn ? 'Forecast' : 'Prognoos'} {formatTemp(s.forecastMin)} →{' '}
                        {isEn ? 'Measured' : 'Mõõdetud'} {formatTemp(s.measuredMin)} ({s.offset >= 0 ? '+' : ''}
                        {s.offset.toFixed(1)}°C)
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemoveMicroclimateSample?.(s.id)}
                        aria-label={isEn ? 'Remove calibration reading' : 'Eemalda kalibreerimise lugem'}
                        className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-md border border-[var(--kulv-border,#C9BFA9)] bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-danger,#B85C33)] cursor-pointer"
                      >
                        <Trash2 size={13} aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
