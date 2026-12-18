import { describe, it, expect, beforeEach } from 'vitest';
import {
  evaluateColdFrameFrost,
  MicroclimateEngine,
  MicroclimateSample
} from './microclimateEngine';

describe('MicroclimateEngine (Local Sensor Calibration)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('identifies a frost pocket when measured open-bed temperatures are consistently lower than forecast', () => {
    const samples: MicroclimateSample[] = [
      { id: '1', date: '2026-05-10', forecastMin: 4, measuredMin: 1.5, offset: -2.5, environment: 'open_bed' },
      { id: '2', date: '2026-05-11', forecastMin: 5, measuredMin: 3.0, offset: -2.0, environment: 'open_bed' },
      { id: '3', date: '2026-05-12', forecastMin: 2, measuredMin: -0.5, offset: -2.5, environment: 'open_bed' }
    ];

    const profile = MicroclimateEngine.calculateProfile(samples);
    expect(profile.terrainClassification).toBe('frost_pocket');
    expect(profile.averageNightOffset).toBeLessThanOrEqual(-2.0);
    expect(profile.dataProvenance).toBe('user_measured');
    expect(profile.name).toContain('Külmalohk');
  });

  it('adjusts night temperature accurately using the learned offset', () => {
    // When Open-Meteo predicts +3°C, but local frost pocket has -2.3°C offset:
    const adjusted = MicroclimateEngine.adjustNightTemperature(3.0, -2.3);
    expect(adjusted).toBe(0.7); // Dangerous frost territory!
  });

  it('keeps greenhouse measurements isolated from open-bed and cold-frame offsets', () => {
    const samples: MicroclimateSample[] = [
      { id: '1', date: '2026-05-10', forecastMin: 3, measuredMin: 7, offset: 4.0, environment: 'greenhouse' },
      { id: '2', date: '2026-05-11', forecastMin: 2, measuredMin: 6, offset: 4.0, environment: 'greenhouse' }
    ];

    const profile = MicroclimateEngine.calculateProfile(samples);
    expect(profile.greenhouseSamplesCount).toBe(2);
    expect(profile.greenhouseAverageNightOffset).toBe(4.0);
    expect(profile.averageNightOffset).toBe(0);
    expect(profile.coldFrameSamplesCount).toBe(0);
    expect(profile.coldFrameAverageNightOffset).toBeNull();
    expect(profile.dataProvenance).toBe('uncalibrated_default');
    expect(profile.description).toContain('Avamaa kalibreerimata');
  });

  it('does not let greenhouse readings change open-bed or cold-frame averages when mixed', () => {
    const base = MicroclimateEngine.calculateProfile([
      { id: 'open-1', date: '2026-05-10', forecastMin: 2, measuredMin: 0.5, offset: -1.5, environment: 'open_bed' },
      { id: 'cf-1', date: '2026-05-10', forecastMin: 2, measuredMin: 3.5, offset: 1.5, environment: 'cold_frame' }
    ]);

    const withGreenhouse = MicroclimateEngine.addCalibrationSample(base, {
      id: 'gh-1',
      date: '2026-05-11',
      forecastMin: 1,
      measuredMin: 6,
      environment: 'greenhouse'
    });

    expect(withGreenhouse.averageNightOffset).toBe(-1.5);
    expect(withGreenhouse.coldFrameAverageNightOffset).toBe(1.5);
    expect(withGreenhouse.coldFrameSamplesCount).toBe(1);
    expect(withGreenhouse.greenhouseAverageNightOffset).toBe(5.0);
    expect(withGreenhouse.greenhouseSamplesCount).toBe(1);
    expect(withGreenhouse.dataProvenance).toBe('user_measured');
  });

  it('handles empty or missing samples by returning the baseline regional standard profile', () => {
    const emptyProfile = MicroclimateEngine.calculateProfile([]);
    expect(emptyProfile.terrainClassification).toBe('standard');
    expect(emptyProfile.averageNightOffset).toBe(0.0);
    expect(emptyProfile.samplesCount).toBe(0);
    expect(emptyProfile.coldFrameSamplesCount).toBe(0);
    expect(emptyProfile.coldFrameAverageNightOffset).toBeNull();
    expect(emptyProfile.name).toContain('Kalibreerimata');

    const nullProfile = MicroclimateEngine.calculateProfile(null as any);
    expect(nullProfile.terrainClassification).toBe('standard');
    expect(nullProfile.coldFrameSamplesCount).toBe(0);
    expect(nullProfile.coldFrameAverageNightOffset).toBeNull();
  });

  it('identifies sheltered slope terrain when open-bed offset is moderate positive (+1.2°C to +2.9°C)', () => {
    const samples: MicroclimateSample[] = [
      { id: '1', date: '2026-05-15', forecastMin: 2, measuredMin: 3.8, offset: 1.8, environment: 'open_bed' },
      { id: '2', date: '2026-05-16', forecastMin: 3, measuredMin: 4.6, offset: 1.6, environment: 'open_bed' }
    ];

    const profile = MicroclimateEngine.calculateProfile(samples);
    expect(profile.terrainClassification).toBe('sheltered');
    expect(profile.averageNightOffset).toBe(1.7);
    expect(profile.name).toContain('Tuulevarjuline');
    expect(profile.lastCalibratedDate).toBe('2026-05-16');
  });

  it('identifies standard terrain when local open-bed readings closely match forecast (-1.7°C to +1.1°C)', () => {
    const samples: MicroclimateSample[] = [
      { id: '1', date: '2026-05-18', forecastMin: 5, measuredMin: 5.2, offset: 0.2, environment: 'open_bed' },
      { id: '2', date: '2026-05-19', forecastMin: 6, measuredMin: 5.6, offset: -0.4, environment: 'open_bed' }
    ];

    const profile = MicroclimateEngine.calculateProfile(samples);
    expect(profile.terrainClassification).toBe('standard');
    expect(profile.averageNightOffset).toBe(-0.1);
    expect(profile.name).toContain('Tavapärane');
  });

  it('recomputes legacy saved profiles from samples on load so old greenhouse-skewed offsets are repaired', () => {
    const legacyProfile = {
      name: 'Soojapuhver / Kasvuhoone',
      averageNightOffset: 3.5, // old mixed average bug
      terrainClassification: 'greenhouse',
      description: 'Legacy stored profile',
      samplesCount: 2,
      samples: [
        { id: '1', date: '2026-05-20', forecastMin: 4, measuredMin: 7.5, offset: 3.5, environment: 'greenhouse' },
        { id: '2', date: '2026-05-21', forecastMin: 2, measuredMin: 3.5, offset: 1.5, environment: 'cold_frame' }
      ]
    };

    localStorage.setItem('kulv_microclimate_profile', JSON.stringify(legacyProfile));
    const loaded = MicroclimateEngine.loadProfile();

    expect(loaded.averageNightOffset).toBe(0);
    expect(loaded.dataProvenance).toBe('uncalibrated_default');
    expect(loaded.description).toContain('Avamaa kalibreerimata');
    expect(loaded.greenhouseSamplesCount).toBe(1);
    expect(loaded.greenhouseAverageNightOffset).toBe(3.5);
    expect(loaded.coldFrameSamplesCount).toBe(1);
    expect(loaded.coldFrameAverageNightOffset).toBe(1.5);
  });

  it('evaluates cold-frame frost danger at +0.5°C when outdoor forecast is -1°C and calibrated offset is +1.5°C', () => {
    const profile = MicroclimateEngine.calculateProfile([
      { id: 'cf-1', date: '2026-05-10', forecastMin: 1.0, measuredMin: 2.5, offset: 1.5, environment: 'cold_frame' }
    ]);

    const result = evaluateColdFrameFrost(-1.0, profile);
    expect(result.estimatedMinC).toBe(0.5);
    expect(result.status).toBe('frost_danger');
    expect(result.calibrationCount).toBe(1);
    expect(result.basis).toBe('calibrated_cold_frame');
  });

  it('uses outdoor forecast fallback with 0°C boost when cold frame is uncalibrated', () => {
    const emptyProfile = MicroclimateEngine.calculateProfile([]);

    const freezing = evaluateColdFrameFrost(0.5, emptyProfile);
    expect(freezing.status).toBe('frost_danger');
    expect(freezing.estimatedMinC).toBe(0.5);
    expect(freezing.basis).toBe('outdoor_forecast_fallback');

    const chilly = evaluateColdFrameFrost(3.5, emptyProfile);
    expect(chilly.status).toBe('chilly_tender');
    expect(chilly.estimatedMinC).toBe(3.5);
    expect(chilly.basis).toBe('outdoor_forecast_fallback');

    const mild = evaluateColdFrameFrost(6.0, emptyProfile);
    expect(mild.status).toBe('no_alert');
    expect(mild.estimatedMinC).toBe(6.0);
    expect(mild.basis).toBe('outdoor_forecast_fallback');
  });

  it('returns no_forecast instead of a safe status when outdoor forecast is missing or invalid', () => {
    const profile = MicroclimateEngine.calculateProfile([
      { id: 'cf-1', date: '2026-05-10', forecastMin: 1.0, measuredMin: 2.5, offset: 1.5, environment: 'cold_frame' }
    ]);

    for (const missing of [null, undefined, Number.NaN, Number.POSITIVE_INFINITY]) {
      const result = evaluateColdFrameFrost(missing, profile);
      expect(result.status).toBe('no_forecast');
      expect(result.estimatedMinC).toBeNull();
      expect(result.basis).toBe('unavailable');
      expect(result.calibrationCount).toBe(1);
    }
  });
});
