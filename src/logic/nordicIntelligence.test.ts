import { describe, it, expect } from 'vitest';
import {
  daysUntilCalendarMMDD,
  getDayOfYearForDateParts,
  getTallinnZoneAbbreviation,
  getTimeZoneOffsetHours,
  isEuropeTallinnDstOnDate,
  isLeapYear
} from './dateTime';
import { SolarEngine, TALLINN_DEFAULT_LAT, TALLINN_DEFAULT_LNG } from './solarEngine';
import { EstonianFrostEngine, getDayOfYear, dayOfYearToMMDD } from './estonianFrostEngine';
import { GddEngine } from './gddEngine';
import { MicroclimateEngine } from './microclimateEngine';
import { DailyForecastItem } from '../types';

const SAMPLE_FORECAST: DailyForecastItem[] = [
  {
    date: '2026-05-14',
    dayName: 'N',
    tempMax: 18,
    tempMin: 2,
    weatherCode: 1,
    weatherDescription: 'Selge',
    icon: '☀️',
    precipitationSum: 0
  },
  {
    date: '2026-05-15',
    dayName: 'R',
    tempMax: 16,
    tempMin: 1,
    weatherCode: 2,
    weatherDescription: 'Vahelduv',
    icon: '⛅',
    precipitationSum: 0.4
  },
  {
    date: '2026-05-16',
    dayName: 'L',
    tempMax: 21,
    tempMin: 6,
    weatherCode: 0,
    weatherDescription: 'Päikeseline',
    icon: '☀️',
    precipitationSum: 0
  }
];

describe('Phase 5 — Nordic Intelligence Core', () => {
  describe('Tallinn Timezone, EU DST & Leap-Year Calendar Math', () => {
    it('resolves EET (UTC+2) in winter and EEST (UTC+3) in summer for Europe/Tallinn', () => {
      expect(isEuropeTallinnDstOnDate(2026, 1, 15)).toBe(false);
      expect(isEuropeTallinnDstOnDate(2026, 6, 21)).toBe(true);
      expect(isEuropeTallinnDstOnDate(2026, 12, 21)).toBe(false);

      expect(getTimeZoneOffsetHours({ year: 2026, month: 6, day: 21 }, 'Europe/Tallinn')).toBe(3);
      expect(getTimeZoneOffsetHours({ year: 2026, month: 12, day: 21 }, 'Europe/Tallinn')).toBe(2);
      expect(getTallinnZoneAbbreviation(2026, 6, 21, 'Europe/Tallinn')).toBe('EEST');
      expect(getTallinnZoneAbbreviation(2026, 12, 21, 'Europe/Tallinn')).toBe('EET');
    });

    it('handles leap years accurately for calendar and frost day-of-year conversions', () => {
      expect(isLeapYear(2024)).toBe(true);
      expect(isLeapYear(2026)).toBe(false);
      expect(getDayOfYearForDateParts(2024, 3, 1)).toBe(61);
      expect(getDayOfYearForDateParts(2026, 3, 1)).toBe(60);
      expect(getDayOfYear('03-01', 2024)).toBe(61);
      expect(dayOfYearToMMDD(61, 2024)).toBe('03-01');
    });

    it('computes deterministic Tallinn-date countdowns independent of host timezone', () => {
      const may10Utc = new Date('2026-05-10T22:30:00Z'); // In Tallinn EEST (+3), this is already 2026-05-11 01:30!
      expect(daysUntilCalendarMMDD('05-20', 'Europe/Tallinn', may10Utc)).toBe(9);
    });
  });

  describe('True Tallinn Civil-Time Solar Calculations & High-Latitude Daylight', () => {
    it('places Tallinn Midsummer solar noon near 13:22 EEST with ~18.6h daylight and White Nights active', () => {
      const profile = SolarEngine.calculateDaylightProfile({
        lat: TALLINN_DEFAULT_LAT,
        lng: TALLINN_DEFAULT_LNG,
        dayOfYear: 172,
        year: 2026,
        timeZone: 'Europe/Tallinn'
      });

      expect(profile.zoneAbbr).toBe('EEST');
      expect(profile.utcOffsetHours).toBe(3);
      expect(profile.solarNoonCivilHour).toBeGreaterThan(13.25);
      expect(profile.solarNoonCivilHour).toBeLessThan(13.5);
      expect(profile.daylightHours).toBeGreaterThan(18.5);
      expect(profile.daylightHours).toBeLessThan(18.9);
      expect(profile.sunriseCivilHour).not.toBeNull();
      expect(profile.sunriseCivilHour!).toBeGreaterThan(3.9);
      expect(profile.sunriseCivilHour!).toBeLessThan(4.2);
      expect(profile.sunsetCivilHour!).toBeGreaterThan(22.5);
      expect(profile.sunsetCivilHour!).toBeLessThan(22.9);
      expect(profile.polarState).toBe('normal');
      expect(profile.isWhiteNight).toBe(true);
      expect(profile.provenance.kind).toBe('astronomical');

      // At 13:22 EEST (true solar noon), sun should be nearly due South (azimuth ~180°)
      const trueNoonPos = SolarEngine.calculateCivilSunPosition({
        lat: TALLINN_DEFAULT_LAT,
        lng: TALLINN_DEFAULT_LNG,
        dayOfYear: 172,
        civilHour: profile.solarNoonCivilHour,
        timeZone: 'Europe/Tallinn'
      });
      expect(Math.abs(trueNoonPos.azimuthDeg - 180)).toBeLessThan(1.5);
      expect(trueNoonPos.altitudeDeg).toBeGreaterThan(53.5);

      // At 12:00 EEST, sun is still clearly East of South (< 160°), proving DST/longitude correction works
      const clockNoonPos = SolarEngine.calculateCivilSunPosition({
        lat: TALLINN_DEFAULT_LAT,
        lng: TALLINN_DEFAULT_LNG,
        dayOfYear: 172,
        civilHour: 12.0,
        timeZone: 'Europe/Tallinn'
      });
      expect(clockNoonPos.azimuthDeg).toBeLessThan(160);
    });

    it('places Tallinn Winter Solstice solar noon near 12:19 EET with ~6.0h daylight', () => {
      const profile = SolarEngine.calculateDaylightProfile({
        lat: TALLINN_DEFAULT_LAT,
        lng: TALLINN_DEFAULT_LNG,
        dayOfYear: 355,
        year: 2026,
        timeZone: 'Europe/Tallinn'
      });

      expect(profile.zoneAbbr).toBe('EET');
      expect(profile.utcOffsetHours).toBe(2);
      expect(profile.solarNoonCivilHour).toBeGreaterThan(12.2);
      expect(profile.solarNoonCivilHour).toBeLessThan(12.45);
      expect(profile.daylightHours).toBeGreaterThan(5.8);
      expect(profile.daylightHours).toBeLessThan(6.3);
      expect(profile.isWhiteNight).toBe(false);
    });

    it('handles Arctic polar day (midnight sun) and polar night without NaN', () => {
      const arcticSummer = SolarEngine.calculateDaylightProfile({
        lat: 68.5,
        lng: 25.0,
        dayOfYear: 172,
        timeZone: 'Europe/Helsinki'
      });
      expect(arcticSummer.polarState).toBe('polar_day');
      expect(arcticSummer.daylightHours).toBe(24);
      expect(arcticSummer.sunriseCivilHour).toBeNull();
      expect(Number.isNaN(arcticSummer.solarNoonAltitudeDeg)).toBe(false);

      const arcticWinter = SolarEngine.calculateDaylightProfile({
        lat: 68.5,
        lng: 25.0,
        dayOfYear: 355,
        timeZone: 'Europe/Helsinki'
      });
      expect(arcticWinter.polarState).toBe('polar_night');
      expect(arcticWinter.daylightHours).toBe(0);
      expect(arcticWinter.sunriseFormatted).toBe('—');
    });

    it('integrates Midsummer heatmap across the full 24h day without truncating evening sun after 20:30', () => {
      const heatmap = SolarEngine.calculateSunExposureHeatmap({
        yardWidthM: 10,
        yardLengthM: 10,
        lat: TALLINN_DEFAULT_LAT,
        lng: TALLINN_DEFAULT_LNG,
        seasonId: 'midsummer',
        entities: [],
        resolutionM: 1
      });

      // Previously capped at 16.5h due to 03:30–20:30 loop; true Tallinn Midsummer (>2° altitude) is ~17.5–18h
      expect(heatmap.maxPossibleHours).toBeGreaterThanOrEqual(17.0);
      expect(heatmap.zoneAbbr).toBe('EEST');
      expect(heatmap.provenance.kind).toBe('modelled_estimate');
    });

    it('evaluates plant light suitability with explicit clear-sky modelled provenance', () => {
      const tomato = { id: 'tomat', name: 'Tomat', nameEn: 'Tomato', sunNeed: 'full' as const, sunHoursMin: 7 };
      const shadedResult = SolarEngine.evaluatePlantLightSuitability({
        plant: tomato,
        estimatedSunHours: 3.5,
        seasonId: 'midsummer',
        language: 'en'
      });
      expect(shadedResult.status).toBe('insufficient');
      expect(shadedResult.provenance.kind).toBe('modelled_estimate');
      expect(shadedResult.assumption.toLowerCase()).toContain('clear-sky');

      const spinach = { id: 'spinat', name: 'Spinat', nameEn: 'Spinach', sunNeed: 'shade' as const, sunHoursMin: 3 };
      const exposedResult = SolarEngine.evaluatePlantLightSuitability({
        plant: spinach,
        estimatedSunHours: 11.5,
        seasonId: 'midsummer',
        language: 'en'
      });
      expect(exposedResult.status).toBe('too_exposed');
    });
  });

  describe('Layered Frost Prediction, Modified GDD & Greenhouse Thermal Analytics', () => {
    it('separates climatological normals from 7-day forecast and local microclimate calibration', () => {
      const uncalibrated = EstonianFrostEngine.evaluateCombinedFrostRisk({
        regionId: 'central',
        dailyForecast: SAMPLE_FORECAST,
        localNightOffsetC: 0,
        microclimateSamplesCount: 0,
        protectionType: 'fleece'
      });
      expect(uncalibrated.climatology.provenance.kind).toBe('climatological_normal');
      expect(uncalibrated.forecast.forecastProvenance.kind).toBe('forecast');
      expect(uncalibrated.forecast.microclimateProvenance.kind).toBe('modelled_estimate');
      expect(uncalibrated.forecast.lowestOutdoorMinC).toBe(1.0);
      expect(uncalibrated.forecast.lowestCalibratedMinC).toBe(1.0);
      expect(uncalibrated.forecast.lowestProtectedMinC).toBe(3.0);

      const calibratedFrostPocket = EstonianFrostEngine.evaluateCombinedFrostRisk({
        regionId: 'central',
        dailyForecast: SAMPLE_FORECAST,
        localNightOffsetC: -2.2,
        microclimateSamplesCount: 4,
        protectionType: 'none'
      });
      expect(calibratedFrostPocket.forecast.microclimateProvenance.kind).toBe('measured');
      expect(calibratedFrostPocket.forecast.lowestCalibratedMinC).toBe(-1.2);
      expect(calibratedFrostPocket.forecast.riskLevel).toBe('moderate');
    });

    it('calculates modified [Tbase, 30°C] GDD preventing cold-night erasure and heat-stress overestimation', () => {
      // Cold Nordic spring day: Tmax 18°C, Tmin 0°C, base 5°C
      // Standard: ((18+0)/2)-5 = 4.0; Modified: ((18+5)/2)-5 = 6.5
      expect(GddEngine.calculateDailyGDD(18, 0, 5)).toBe(4);
      expect(GddEngine.calculateModifiedDailyGDD(18, 0, 5, 30)).toBe(6.5);

      // Hot summer day: Tmax 36°C, Tmin 20°C, base 10°C, cap 30°C
      // Modified: ((30+20)/2)-10 = 15.0 (not 18.0)
      expect(GddEngine.calculateModifiedDailyGDD(36, 20, 10, 30)).toBe(15);

      const eval7d = GddEngine.evaluate7DayThermalGrowth(SAMPLE_FORECAST);
      expect(eval7d.modifiedGdd5).toBeGreaterThan(eval7d.gdd5);
      expect(eval7d.provenance.kind).toBe('forecast');
    });

    it('models greenhouse overheating risk and upgrades night retention once calibrated with user readings', () => {
      const hotClearForecast: DailyForecastItem[] = [
        {
          date: '2026-06-21',
          dayName: 'P',
          tempMax: 24,
          tempMin: 8,
          weatherCode: 0,
          weatherDescription: 'Selge',
          icon: '☀️',
          precipitationSum: 0
        }
      ];

      const uncalibratedProfile = MicroclimateEngine.calculateProfile([]);
      const uncalibratedGh = MicroclimateEngine.evaluateGreenhouseClimate({
        dailyForecast: hotClearForecast,
        lat: TALLINN_DEFAULT_LAT,
        dayOfYear: 172,
        microclimateProfile: uncalibratedProfile,
        glazingType: 'polycarbonate'
      });

      expect(uncalibratedGh.estimatedPeakDayC).toBeGreaterThanOrEqual(30);
      expect(uncalibratedGh.ventilationStatus).toBe('critical_overheat');
      expect(uncalibratedGh.isNightCalibrated).toBe(false);
      expect(uncalibratedGh.provenance.kind).toBe('modelled_estimate');
      expect(uncalibratedGh.estimatedNightMinC).toBe(10.5); // 8 + 2.5 default polycarbonate retention

      const calibratedProfile = MicroclimateEngine.addCalibrationSample(uncalibratedProfile, {
        id: 'gh-1',
        date: '2026-06-20',
        forecastMin: 5,
        measuredMin: 9.2,
        environment: 'greenhouse'
      });

      const calibratedGh = MicroclimateEngine.evaluateGreenhouseClimate({
        dailyForecast: hotClearForecast,
        lat: TALLINN_DEFAULT_LAT,
        dayOfYear: 172,
        microclimateProfile: calibratedProfile,
        glazingType: 'polycarbonate'
      });

      expect(calibratedGh.isNightCalibrated).toBe(true);
      expect(calibratedGh.greenhouseSamplesCount).toBe(1);
      expect(calibratedGh.nightRetentionOffsetC).toBe(4.2);
      expect(calibratedGh.estimatedNightMinC).toBe(12.2);
    });
  });
});
