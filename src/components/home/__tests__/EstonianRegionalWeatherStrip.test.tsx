/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { describe, expect, it, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { EstonianRegionalWeatherStrip } from '../EstonianRegionalWeatherStrip';
import {
  ESTONIAN_COUNTIES,
  ESTONIAN_COUNTY_LIST,
  ESTONIAN_COUNTY_PROFILES,
  resolveEstonianCountyProfile
} from '../../../logic/estonianRegions';
import type { DailyForecastItem, WeatherInfo } from '../../../types';

afterEach(() => {
  cleanup();
});

function buildForecast(minTemps: number[]): DailyForecastItem[] {
  const days = ['Täna', 'Homme', 'K', 'N', 'R', 'L', 'P'];
  return minTemps.map((tempMin, idx) => ({
    date: `2026-05-${String(10 + idx).padStart(2, '0')}`,
    dayName: days[idx] || `D${idx + 1}`,
    tempMax: tempMin + 9,
    tempMin,
    weatherCode: 2,
    weatherDescription: 'Vahelduv pilvisus',
    icon: '⛅',
    precipitationSum: idx === 2 ? 6.4 : 0,
    precipitationProbability: idx === 2 ? 75 : 10,
    frostRisk:
      tempMin <= -2
        ? 'severe'
        : tempMin <= 0
          ? 'moderate'
          : tempMin <= 3
            ? 'light'
            : 'none'
  }));
}

function buildWeather(minTemps: number[]): WeatherInfo {
  const dailyForecast = buildForecast(minTemps);
  return {
    temperature: 11.4,
    apparentTemperature: 9.8,
    tempMin: dailyForecast[0]?.tempMin ?? 4,
    tempMax: dailyForecast[0]?.tempMax ?? 13,
    precipitation: 0.2,
    windSpeed: 4.1,
    relativeHumidity: 68,
    weatherCode: 2,
    weatherDescription: 'Vahelduv pilvisus',
    icon: '⛅',
    locationName: 'Tallinn, Harjumaa',
    lat: 59.437,
    lng: 24.7536,
    timezone: 'Europe/Tallinn',
    isLive: true,
    source: 'live',
    lastUpdated: '09:30',
    dailyForecast,
    alerts: [],
    tips: []
  };
}

describe('estonianRegions 15-county registry', () => {
  it('provides geographic coordinates and climate profiles for all 15 Estonian counties', () => {
    expect(ESTONIAN_COUNTIES).toHaveLength(15);
    expect(ESTONIAN_COUNTY_LIST).toHaveLength(15);

    for (const county of ESTONIAN_COUNTIES) {
      const profile = ESTONIAN_COUNTY_PROFILES[county];
      expect(profile).toBeDefined();
      expect(profile.county).toBe(county);
      expect(profile.lat).toBeGreaterThan(57.5);
      expect(profile.lat).toBeLessThan(59.8);
      expect(profile.lng).toBeGreaterThan(22.0);
      expect(profile.lng).toBeLessThan(28.0);
      expect(['north_coast', 'central', 'southeast', 'islands']).toContain(profile.regionId);
    }
  });

  it('resolves county profiles from city names, coordinates, and region fallbacks', () => {
    expect(resolveEstonianCountyProfile({ locationName: 'Kuressaare, Eesti' }).county).toBe('Saaremaa');
    expect(resolveEstonianCountyProfile({ locationName: 'Rakvere' }).county).toBe('Lääne-Virumaa');
    expect(resolveEstonianCountyProfile({ lat: 58.38, lng: 26.72 }).county).toBe('Tartumaa');
    expect(resolveEstonianCountyProfile({ fallbackRegionId: 'islands' }).county).toBe('Saaremaa');
  });
});

describe('EstonianRegionalWeatherStrip', () => {
  it('renders all 15 counties in selector and emits county profile on switch', () => {
    const onSelectCounty = vi.fn();
    const onRefreshWeather = vi.fn();
    const weather = buildWeather([5, 6, 7, 8, 9, 8, 7]);

    render(
      <EstonianRegionalWeatherStrip
        weather={weather}
        activeCounty="Harjumaa"
        onSelectCounty={onSelectCounty}
        onRefreshWeather={onRefreshWeather}
        language="et"
      />
    );

    const select = screen.getByTestId('home_weather_county_select') as HTMLSelectElement;
    expect(select.options).toHaveLength(15);
    expect(select.value).toBe('Harjumaa');

    fireEvent.change(select, { target: { value: 'Saaremaa' } });
    expect(onSelectCounty).toHaveBeenCalledTimes(1);
    expect(onSelectCounty).toHaveBeenCalledWith(
      expect.objectContaining({
        county: 'Saaremaa',
        center: 'Kuressaare',
        regionId: 'islands',
        hardinessZone: '6a'
      })
    );

    fireEvent.click(screen.getByTestId('home_weather_refresh_btn'));
    expect(onRefreshWeather).toHaveBeenCalledTimes(1);
  });

  it('displays frost warning banner even while collapsed and creates frost protection task on click', () => {
    const onAddFrostProtectionTask = vi.fn();
    const weather = buildWeather([4, -1, 5, 6, 7, 8, 9]);

    render(
      <EstonianRegionalWeatherStrip
        weather={weather}
        activeCounty="Tartumaa"
        onSelectCounty={vi.fn()}
        onAddFrostProtectionTask={onAddFrostProtectionTask}
        language="en"
      />
    );

    const toggleBtn = screen.getByTestId('home_weather_expand_toggle');
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByTestId('home_weather_7day_cards')).toBeNull();

    const warning = screen.getByTestId('home_weather_frost_warning');
    expect(warning.textContent).toContain('Frost warning');
    expect(warning.textContent).toContain('-1°C');
    expect(warning.textContent).toContain('Tartumaa');

    fireEvent.click(screen.getByTestId('home_frost_add_task_btn'));
    expect(onAddFrostProtectionTask).toHaveBeenCalledTimes(1);
    expect(onAddFrostProtectionTask).toHaveBeenCalledWith(
      expect.objectContaining({ tempMin: -1, date: '2026-05-11' })
    );
  });

  it('shows compact frost-free cue while collapsed and full frost-free status bar when expanded', () => {
    const weather = buildWeather([6, 7, 8, 9, 10, 9, 8]);

    render(
      <EstonianRegionalWeatherStrip
        weather={weather}
        activeCounty="Hiiumaa"
        onSelectCounty={vi.fn()}
        language="en"
      />
    );

    expect(screen.getByTestId('home_weather_compact_frost_safe')).toBeTruthy();
    expect(screen.queryByTestId('home_weather_frost_warning')).toBeNull();
    expect(screen.queryByTestId('home_weather_frost_safe_bar')).toBeNull();

    fireEvent.click(screen.getByTestId('home_weather_expand_toggle'));
    expect(screen.getByTestId('home_weather_frost_safe_bar')).toBeTruthy();
  });

  it('expands on toggle to render 7 interactive forecast cards with keyboard and click day selection', () => {
    const weather = buildWeather([6, -1, 7, 8, 9, 8, 7]);

    render(
      <EstonianRegionalWeatherStrip
        weather={weather}
        activeCounty="Harjumaa"
        onSelectCounty={vi.fn()}
        language="en"
      />
    );

    const toggleBtn = screen.getByTestId('home_weather_expand_toggle');
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByTestId('home_weather_7day_cards')).toBeNull();

    fireEvent.click(toggleBtn);
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('true');

    for (let i = 0; i < 7; i += 1) {
      expect(screen.getByTestId(`home_weather_day_card_${i}`)).toBeTruthy();
    }

    const day0 = screen.getByTestId('home_weather_day_card_0');
    const day1 = screen.getByTestId('home_weather_day_card_1');
    const day2 = screen.getByTestId('home_weather_day_card_2');

    expect(day0.getAttribute('aria-pressed')).toBe('true');

    // Keyboard arrow moves to freezing day (index 1)
    fireEvent.keyDown(day0, { key: 'ArrowRight' });
    expect(day1.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('home_weather_selected_day_detail').textContent).toContain(
      'Freeze risk overnight'
    );

    // Click moves to rainy day (index 2)
    fireEvent.click(day2);
    expect(day2.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('home_weather_selected_day_detail').textContent).toContain(
      'Steady rainfall expected'
    );
  });
});
