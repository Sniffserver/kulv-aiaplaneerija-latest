import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { NordicClimatePanel } from '../home/NordicClimatePanel';
import { AppSettings, WeatherInfo } from '../../types';
import { MicroclimateEngine } from '../../logic/microclimateEngine';

const BASE_SETTINGS: AppSettings = {
  locationName: 'Tallinn',
  lat: 59.437,
  lng: 24.754,
  springFrostDate: '05-15',
  autumnFrostDate: '10-05',
  yardWidthM: 20,
  yardLengthM: 30,
  northAngle: 0,
  themeMode: 'light',
  nordicRegion: 'north_coast',
  language: 'en'
};

const BASE_WEATHER: WeatherInfo = {
  locationName: 'Tallinn',
  lat: 59.437,
  lng: 24.754,
  temperature: 18,
  tempMax: 22,
  tempMin: 3,
  precipitation: 0,
  windSpeed: 3.5,
  weatherCode: 0,
  weatherDescription: 'Clear sky',
  icon: '☀️',
  alerts: [],
  tips: [],
  timezone: 'Europe/Tallinn',
  source: 'live',
  dailyForecast: [
    {
      date: '2026-06-21',
      dayName: 'Sun',
      tempMax: 23,
      tempMin: 3,
      weatherCode: 0,
      weatherDescription: 'Clear',
      icon: '☀️',
      precipitationSum: 0
    },
    {
      date: '2026-06-22',
      dayName: 'Mon',
      tempMax: 21,
      tempMin: 6,
      weatherCode: 1,
      weatherDescription: 'Mostly clear',
      icon: '☀️',
      precipitationSum: 0
    }
  ]
};

describe('NordicClimatePanel (Phase 5 UI & Provenance Verification)', () => {
  it('renders Tallinn Midsummer civil-time solar noon, White Nights, and explicit source provenance labels', () => {
    const midsummerNow = new Date('2026-06-21T10:00:00Z');
    const uncalibrated = MicroclimateEngine.calculateProfile([]);

    render(
      <NordicClimatePanel
        settings={BASE_SETTINGS}
        weather={BASE_WEATHER}
        microclimateProfile={uncalibrated}
        onAddMicroclimateSample={vi.fn()}
        onRemoveMicroclimateSample={vi.fn()}
        language="en"
        now={midsummerNow}
      />
    );

    // True Tallinn Midsummer solar noon is ~13:21-13:22 EEST (not 12:00)
    expect(screen.getByTestId('nordic_solar_noon').textContent).toMatch(/^13:2[0-4]$/);
    expect(screen.getByTestId('nordic_solar_card').textContent).toContain('White Nights');
    expect(screen.getByTestId('nordic_solar_card').textContent).toContain('Astronomical calculation');
    expect(screen.getByTestId('nordic_solar_card').textContent).toContain('EEST');

    // Greenhouse must be explicitly marked as a Modelled estimate, never a live sensor
    expect(screen.getByTestId('nordic_greenhouse_card').textContent).toContain('Modelled estimate');
    // 7-day GDD must be explicitly marked as Forecast thermal sum
    expect(screen.getByTestId('nordic_gdd_card').textContent).toContain('Forecast thermal sum');
    // Uncalibrated microclimate must clearly say Uncalibrated default
    expect(screen.getByTestId('microclimate_status_text').textContent).toContain('Uncalibrated default');
  });

  it('logs a local thermometer reading and updates to measured calibration display', () => {
    const midsummerNow = new Date('2026-06-21T10:00:00Z');
    const onAdd = vi.fn();
    const onRemove = vi.fn();
    const uncalibrated = MicroclimateEngine.calculateProfile([]);

    const { rerender } = render(
      <NordicClimatePanel
        settings={BASE_SETTINGS}
        weather={BASE_WEATHER}
        microclimateProfile={uncalibrated}
        onAddMicroclimateSample={onAdd}
        onRemoveMicroclimateSample={onRemove}
        language="en"
        now={midsummerNow}
      />
    );

    fireEvent.click(screen.getByTestId('toggle_microclimate_calibration_btn'));
    fireEvent.change(screen.getByTestId('calibration_env_select'), { target: { value: 'open_bed' } });
    fireEvent.change(screen.getByTestId('calibration_forecast_input'), { target: { value: '3' } });
    fireEvent.change(screen.getByTestId('calibration_measured_input'), { target: { value: '0.5' } });
    fireEvent.click(screen.getByTestId('calibration_save_btn'));

    expect(onAdd).toHaveBeenCalledWith({
      forecastMin: 3,
      measuredMin: 0.5,
      environment: 'open_bed',
      date: '2026-06-21'
    });

    // Re-render with the newly calibrated profile
    const calibrated = MicroclimateEngine.addCalibrationSample(uncalibrated, {
      id: 'mc_1',
      date: '2026-06-21',
      forecastMin: 3,
      measuredMin: 0.5,
      environment: 'open_bed'
    });

    rerender(
      <NordicClimatePanel
        settings={BASE_SETTINGS}
        weather={BASE_WEATHER}
        microclimateProfile={calibrated}
        onAddMicroclimateSample={onAdd}
        onRemoveMicroclimateSample={onRemove}
        language="en"
        now={midsummerNow}
      />
    );

    expect(screen.getByTestId('microclimate_status_text').textContent).toContain('-2.5°C');
    expect(screen.getByTestId('microclimate_status_text').textContent).toContain('1 measured');
    expect(screen.getByTestId('nordic_local_adjusted_min').textContent).toBe('+0.5°C');
    expect(screen.getByTestId('nordic_frost_card').textContent).toContain('Measured calibration');
  });
});
