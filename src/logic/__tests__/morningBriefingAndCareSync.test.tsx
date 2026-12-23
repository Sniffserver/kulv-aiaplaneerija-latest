import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { DEFAULT_PLANTS } from '../../data/defaultPlants';
import {
  buildMorningGardenBriefing,
  markWeatherBriefingKeysSynced,
  readSyncedWeatherBriefingKeys
} from '../morningBriefingEngine';
import { MorningGardenBriefingCard } from '../../components/home/MorningGardenBriefingCard';
import { WateringFeedingPanel } from '../../components/calendar/WateringFeedingPanel';
import type { GardenBed, JournalEntry, Task, WeatherInfo } from '../../types';

const tomatoPlant = DEFAULT_PLANTS.find((p) => p.id === 'tomat')!;

const greenhouseBed: GardenBed = {
  id: 'bed-gh',
  name: 'Kasvuhoone',
  type: 'greenhouse',
  width: 120,
  length: 240,
  x: 0,
  y: 0,
  height: 30,
  rotation: 0,
  calculatedSunHours: 8,
  coverType: 'greenhouse',
  notes: '',
  plantings: [
    {
      id: 'c1',
      plantId: 'tomat',
      plantName: 'Tomat',
      plantIcon: '🍅',
      gridX: 0,
      gridY: 0,
      bedId: 'bed-gh',
      year: 2026,
      dateAdded: '2026-05-15'
    }
  ]
};

const openBed: GardenBed = {
  id: 'bed-open',
  name: 'Avamaa peenar',
  type: 'raisedBed',
  width: 120,
  length: 240,
  x: 3,
  y: 0,
  height: 30,
  rotation: 0,
  calculatedSunHours: 8,
  coverType: 'none',
  notes: '',
  plantings: [
    {
      id: 'c2',
      plantId: 'porgand',
      plantName: 'Porgand',
      plantIcon: '🥕',
      gridX: 0,
      gridY: 0,
      bedId: 'bed-open',
      year: 2026,
      dateAdded: '2026-05-01'
    }
  ]
};

const dryHotWeather: WeatherInfo = {
  locationName: 'Tartu, Eesti',
  lat: 58.3776,
  lng: 26.729,
  temperature: 24,
  tempMax: 25,
  tempMin: 11,
  precipitation: 0,
  windSpeed: 8,
  weatherDescription: 'Päikeseline',
  icon: '☀️',
  alerts: [],
  tips: [],
  dailyForecast: [
    { date: '2026-07-02', dayName: 'N', tempMax: 25, tempMin: 11, precipitationSum: 0, weatherCode: 0, weatherDescription: 'Selge', icon: '☀️', frostRisk: 'none' },
    { date: '2026-07-03', dayName: 'R', tempMax: 24, tempMin: 10, precipitationSum: 0, weatherCode: 0, weatherDescription: 'Selge', icon: '☀️', frostRisk: 'none' },
    { date: '2026-07-04', dayName: 'L', tempMax: 23, tempMin: 9, precipitationSum: 0, weatherCode: 0, weatherDescription: 'Selge', icon: '☀️', frostRisk: 'none' }
  ]
};

const frostWeather: WeatherInfo = {
  ...dryHotWeather,
  temperature: 7,
  tempMax: 10,
  tempMin: -1,
  precipitation: 8,
  dailyForecast: [
    { date: '2026-05-12', dayName: 'T', tempMax: 10, tempMin: -1, precipitationSum: 8, weatherCode: 61, weatherDescription: 'Vihm', icon: '🌧️', frostRisk: 'severe' },
    { date: '2026-05-13', dayName: 'K', tempMax: 12, tempMin: 1, precipitationSum: 4, weatherCode: 61, weatherDescription: 'Vihm', icon: '🌧️', frostRisk: 'light' }
  ]
};

describe('morningBriefingEngine & Care synchronization', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('produces watering + greenhouse venting weather tasks on a hot dry day', () => {
    const briefing = buildMorningGardenBriefing({
      weather: dryHotWeather,
      microclimateOffset: 0,
      soilType: 'sandy',
      beds: [greenhouseBed, openBed],
      plants: [tomatoPlant],
      tasks: [],
      journal: [],
      todayDateIso: '2026-07-02',
      language: 'et'
    });

    expect(briefing.watering.status).toBe('action');
    expect(briefing.frostAndGreenhouse.hasGreenhouseHeatRisk).toBe(true);
    expect(briefing.frostAndGreenhouse.status).toBe('action');
    expect(briefing.recommendedWeatherTasks.map((t) => t.signalKind)).toEqual(
      expect.arrayContaining(['watering', 'greenhouse'])
    );
    expect(briefing.recommendedWeatherTasks[0].milestoneKey).toBe('weather-briefing:2026-07-02:water');
  });

  it('produces frost cover task with microclimate adjustment and respects already-watered journal state', () => {
    const wateredJournal: JournalEntry[] = [
      {
        id: 'j-w1',
        title: 'Kastetud: kõik peenrad',
        content: 'Täna kastetud hommikul',
        category: 'observation',
        date: '2026-05-12'
      }
    ];

    const briefing = buildMorningGardenBriefing({
      weather: frostWeather,
      microclimateOffset: -1,
      soilType: 'loam',
      beds: [greenhouseBed, openBed],
      plants: [tomatoPlant],
      tasks: [],
      journal: wateredJournal,
      todayDateIso: '2026-05-12',
      language: 'et'
    });

    expect(briefing.watering.alreadyWateredToday).toBe(true);
    expect(briefing.watering.status).toBe('calm');
    expect(briefing.frostAndGreenhouse.hasFrostRisk).toBe(true);
    expect(briefing.frostAndGreenhouse.lowestAdjustedTempC).toBe(-2);
    expect(briefing.recommendedWeatherTasks.map((t) => t.signalKind)).toEqual(['frost']);
  });

  it('persists synced weather briefing keys per date so deleted tasks are never recreated the same day', () => {
    markWeatherBriefingKeysSynced('2026-07-02', ['weather-briefing:2026-07-02:water']);
    expect(readSyncedWeatherBriefingKeys('2026-07-02').has('weather-briefing:2026-07-02:water')).toBe(true);
    // Different day resets cleanly
    expect(readSyncedWeatherBriefingKeys('2026-07-03').size).toBe(0);
  });

  it('renders 3-signal MorningGardenBriefingCard with auto-synced confirmation and quick actions', () => {
    const onQuickWater = vi.fn();
    const onOpenCare = vi.fn();
    const briefing = buildMorningGardenBriefing({
      weather: dryHotWeather,
      soilType: 'sandy',
      beds: [greenhouseBed],
      plants: [tomatoPlant],
      tasks: [],
      journal: [],
      todayDateIso: '2026-07-02',
      language: 'et'
    });

    render(
      <MorningGardenBriefingCard
        briefing={briefing}
        language="et"
        variant="home"
        autoSyncedCount={2}
        locationLabel="Tartumaa"
        temperatureC={24}
        onQuickWater={onQuickWater}
        onOpenWateringPlanner={onOpenCare}
      />
    );

    expect(screen.getByTestId('home_morning_briefing_card')).toBeTruthy();
    expect(screen.getByTestId('briefing_signal_watering')).toBeTruthy();
    expect(screen.getByTestId('briefing_signal_frost')).toBeTruthy();
    expect(screen.getByTestId('briefing_signal_care')).toBeTruthy();
    expect(screen.getByTestId('morning_briefing_auto_synced_notice')).toBeTruthy();

    fireEvent.click(screen.getByTestId('briefing_quick_water_btn'));
    expect(onQuickWater).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId('briefing_open_care_btn'));
    expect(onOpenCare).toHaveBeenCalledTimes(1);
  });

  it('displays identical live 3-signal briefing inside Calendar Care WateringFeedingPanel', () => {
    const tasks: Task[] = [];
    render(
      <WateringFeedingPanel
        beds={[greenhouseBed, openBed]}
        plants={[tomatoPlant]}
        tasks={tasks}
        journal={[]}
        weather={dryHotWeather}
        microclimateOffset={0}
        dailyForecast={dryHotWeather.dailyForecast!}
        soilType="sandy"
        todayIso="2026-07-02"
        language="et"
        onSelectSoilType={vi.fn()}
        onAddTasksBatch={vi.fn()}
      />
    );

    expect(screen.getByTestId('care_morning_briefing_card')).toBeTruthy();
    expect(screen.getByTestId('briefing_signal_watering').textContent).toContain('Kasta täna');
    expect(screen.getByTestId('briefing_signal_frost').textContent).toContain('Tuuluta kasvuhoonet');
  });
});
