import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { CalmTodayHeader } from '../home/CalmTodayHeader';
import { OneStepFocusCard } from '../home/OneStepFocusCard';
import { QuickTaskCaptureBar } from '../home/QuickTaskCaptureBar';
import { GardenGlanceRail } from '../home/GardenGlanceRail';
import { EstonianFrostMicroclimateWidget } from '../home/EstonianFrostMicroclimateWidget';
import { EstonianSowingDigestCard } from '../home/EstonianSowingDigestCard';
import { NordicClimatePanel } from '../home/NordicClimatePanel';
import { MicroclimateEngine } from '../../logic/microclimateEngine';
import type { DailyForecastItem, GardenBed, Plant, Task, WeatherInfo } from '../../types';

const SAMPLE_TASK: Task = {
  id: 'task-r24-1',
  title: 'Water tomato seedlings gently',
  category: 'water',
  completed: false,
  dueDate: '2026-05-12',
  bedName: 'South Greenhouse',
  createdAt: '2026-05-10T08:00:00Z'
};

const SAMPLE_BED: GardenBed = {
  id: 'bed-r24-1',
  name: 'South Raised Bed',
  type: 'raisedBed',
  width: 1.2,
  length: 2.4,
  height: 0.4,
  x: 1,
  y: 1,
  rotation: 0,
  coverType: 'none',
  notes: '',
  calculatedSunHours: 8,
  plantings: [
    {
      id: 'cell-r24-1',
      gridX: 0,
      gridY: 0,
      bedId: 'bed-r24-1',
      plantId: 'tomato',
      plantName: 'Tomato',
      plantIcon: '🍅',
      year: 2026,
      dateAdded: '2026-05-01'
    }
  ]
};

const SAMPLE_PLANTS: Plant[] = [
  {
    id: 'tomato',
    name: 'Tomat',
    nameEn: 'Tomato',
    scientificName: 'Solanum lycopersicum',
    family: 'Solanaceae',
    icon: '🍅',
    varieties: ['Malle F1'],
    optimalSowDateStart: '03-15',
    optimalPlantOutDate: '05-20',
    optimalHarvestDate: '08-10',
    spacingCm: 50,
    rowSpacingCm: 60,
    depthCm: 1,
    daysToMaturity: 75,
    sunNeed: 'full',
    sunHoursMin: 6,
    waterNeed: 'high',
    weeksBeforeFrostSowIndoors: 8,
    weeksAfterFrostPlantOut: 1,
    greenhouseShiftWeeks: -2,
    companionsGood: ['basil'],
    companionsBad: ['potato'],
    description: 'Soojalembene vili.',
    isNordicSuitable: true
  }
];

const FROST_DAILY_FORECAST: DailyForecastItem[] = [
  { date: '2026-05-12', dayName: 'Tue', tempMin: -1.5, tempMax: 12, weatherCode: 1, weatherDescription: 'Clear', icon: 'sun', precipitationSum: 0, precipitationProbability: 10 },
  { date: '2026-05-13', dayName: 'Wed', tempMin: 0.5, tempMax: 14, weatherCode: 2, weatherDescription: 'Partly cloudy', icon: 'cloud-sun', precipitationSum: 0, precipitationProbability: 15 },
  { date: '2026-05-14', dayName: 'Thu', tempMin: 3.0, tempMax: 16, weatherCode: 2, weatherDescription: 'Partly cloudy', icon: 'cloud-sun', precipitationSum: 0.2, precipitationProbability: 20 },
  { date: '2026-05-15', dayName: 'Fri', tempMin: 5.5, tempMax: 18, weatherCode: 0, weatherDescription: 'Sunny', icon: 'sun', precipitationSum: 0, precipitationProbability: 5 }
];

const WARM_DAILY_FORECAST: DailyForecastItem[] = [
  { date: '2026-05-12', dayName: 'Tue', tempMin: 9.0, tempMax: 19, weatherCode: 0, weatherDescription: 'Sunny', icon: 'sun', precipitationSum: 0, precipitationProbability: 10 },
  { date: '2026-05-13', dayName: 'Wed', tempMin: 10.5, tempMax: 21, weatherCode: 0, weatherDescription: 'Sunny', icon: 'sun', precipitationSum: 0, precipitationProbability: 5 }
];

const FROST_WEATHER: WeatherInfo = {
  locationName: 'Tartu',
  lat: 58.38,
  lng: 26.72,
  temperature: 11,
  tempMin: -1.5,
  tempMax: 12,
  weatherDescription: 'Clear',
  icon: 'sun',
  relativeHumidity: 62,
  windSpeed: 3.5,
  precipitation: 0,
  alerts: [],
  tips: [],
  timezone: 'Europe/Tallinn',
  source: 'live',
  dailyForecast: FROST_DAILY_FORECAST
};

describe('Round 24 — Home Climate, Frost & Daily Focus Craft', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('CalmTodayHeader renders herbarium styling, dual-theme weather/frost glance, and passes axe', async () => {
    const onOpenClimateDrawer = vi.fn();
    const { container } = render(
      <CalmTodayHeader
        formattedDate="Tue, May 12"
        locationName="Tartu"
        temperature={11}
        weatherDescription="Clear"
        frostAlertCount={2}
        activeTaskCount={2}
        completedTaskCount={1}
        language="en"
        calmFocusMode={false}
        onToggleCalmFocus={vi.fn()}
        onOpenAddTask={vi.fn()}
        onOpenQuickHarvest={vi.fn()}
        onOpenClimateDrawer={onOpenClimateDrawer}
      />
    );

    const weatherBtn = screen.getByTestId('home_header_weather_glance');
    expect(weatherBtn.className).toContain('dark:hover:text-[var(--kulv-primary,#A7C080)]');
    expect(weatherBtn.className).toContain('focus-visible:ring-2');
    fireEvent.click(weatherBtn);
    expect(onOpenClimateDrawer).toHaveBeenCalledTimes(1);

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('OneStepFocusCard supports keyboard arrow navigation across sprint durations and passes axe', async () => {
    const onSprintMinutesChange = vi.fn();
    const { container } = render(
      <OneStepFocusCard
        task={SAMPLE_TASK}
        remainingCount={3}
        language="en"
        defaultSprintMinutes={10}
        onSprintMinutesChange={onSprintMinutesChange}
        onComplete={vi.fn()}
        onDeferTomorrow={vi.fn()}
        onSkipNext={vi.fn()}
      />
    );

    const btn10 = screen.getByTestId('sprint_duration_10');
    const btn15 = screen.getByTestId('sprint_duration_15');
    expect(btn10.className).toContain('min-h-[44px]');
    expect(btn10.className).toContain('kulv-spring-press');

    btn10.focus();
    fireEvent.keyDown(btn10, { key: 'ArrowRight' });
    expect(onSprintMinutesChange).toHaveBeenCalledWith(15);
    expect(btn15).toHaveAttribute('aria-pressed', 'true');

    fireEvent.keyDown(btn15, { key: 'Home' });
    expect(onSprintMinutesChange).toHaveBeenCalledWith(5);

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('QuickTaskCaptureBar clears via button and Escape, announces status feedback, and passes axe', async () => {
    const onQuickAdd = vi.fn();
    const { container } = render(
      <QuickTaskCaptureBar
        language="en"
        showStarterPrompts={true}
        onQuickAdd={onQuickAdd}
      />
    );

    const input = screen.getByTestId('home_quick_capture_input') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'Water basil' } });

    const clearBtn = screen.getByTestId('home_quick_capture_clear');
    expect(clearBtn.className).toContain('min-h-[44px]');
    fireEvent.click(clearBtn);
    expect(input.value).toBe('');

    fireEvent.change(input, { target: { value: 'Check radish rows' } });
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(input.value).toBe('');

    fireEvent.change(input, { target: { value: 'Harvest early lettuce' } });
    fireEvent.submit(input.closest('form')!);
    expect(onQuickAdd).toHaveBeenCalledWith('Harvest early lettuce', 'harvest');

    const feedback = screen.getByTestId('home_quick_capture_feedback');
    expect(feedback).toHaveAttribute('role', 'status');
    expect(feedback.textContent).toContain('Added: Harvest early lettuce');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('GardenGlanceRail frames herbarium headers, 44px spring-press shortcuts, and passes axe', async () => {
    const onOpenGarden = vi.fn();
    const onQuickWater = vi.fn();
    const { container } = render(
      <GardenGlanceRail
        beds={[SAMPLE_BED]}
        plantCount={6}
        temperature={14}
        weatherSummary="Partly cloudy"
        rainRiskPct={20}
        frostRiskDays={1}
        language="en"
        onOpenGarden={onOpenGarden}
        onQuickWater={onQuickWater}
        onNavigateToCalendar={vi.fn()}
        onOpenFrostDrawer={vi.fn()}
        onOpenAddJournal={vi.fn()}
        onOpenToolsDrawer={vi.fn()}
      />
    );

    const glanceCard = screen.getByTestId('home_garden_glance_card');
    const careCard = screen.getByTestId('home_quick_care_card');
    expect(glanceCard.querySelector('.kulv-herbarium-surface')).not.toBeNull();
    expect(careCard.querySelector('.kulv-herbarium-surface')).not.toBeNull();

    const waterBtn = screen.getByTestId('quick_action_water_plants');
    expect(waterBtn.className).toContain('min-h-[44px]');
    expect(waterBtn.className).toContain('kulv-spring-press');
    fireEvent.click(waterBtn);
    expect(onQuickWater).toHaveBeenCalledTimes(1);

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('EstonianFrostMicroclimateWidget supports interactive 7-night inspector, keyboard navigation, and passes axe', async () => {
    const profile = MicroclimateEngine.calculateProfile([
      {
        id: 's-1',
        date: '2026-05-11',
        forecastMin: 2.0,
        measuredMin: 0.5,
        offset: -1.5,
        environment: 'open_bed'
      }
    ]);

    const { container } = render(
      <EstonianFrostMicroclimateWidget
        regionId="southeast"
        onChangeRegion={vi.fn()}
        weather={FROST_WEATHER}
        isWeatherLoading={true}
        onRefreshWeather={vi.fn()}
        beds={[SAMPLE_BED]}
        plants={SAMPLE_PLANTS}
        tasks={[]}
        microclimateProfile={profile}
        onAddMicroclimateSample={vi.fn()}
        onRemoveMicroclimateSample={vi.fn()}
        onCreateFrostTask={vi.fn(() => 'created-frost-task')}
        onUndoFrostTask={vi.fn()}
        onScrollToClimateDetails={vi.fn()}
        language="en"
        now={new Date('2026-05-12T08:00:00Z')}
      />
    );

    // Herbarium framing & reduced-motion spinner guard
    const widget = screen.getByTestId('estonian_frost_microclimate_widget');
    expect(widget.querySelector('.kulv-herbarium-surface')).not.toBeNull();
    const refreshBtn = screen.getByTestId('frost_refresh_weather_btn');
    expect(refreshBtn.innerHTML).toContain('motion-reduce:animate-none');

    // Cover simulator keyboard navigation
    const coverNone = screen.getByTestId('frost_cover_sim_none');
    const coverFleece = screen.getByTestId('frost_cover_sim_fleece');
    coverNone.focus();
    fireEvent.keyDown(coverNone, { key: 'ArrowRight' });
    expect(coverFleece).toHaveAttribute('aria-pressed', 'true');

    // Interactive 7-night inspector click + ArrowRight switching
    const firstNight = screen.getByTestId('frost_night_cell_2026-05-12');
    const secondNight = screen.getByTestId('frost_night_cell_2026-05-13');
    fireEvent.click(firstNight);
    expect(firstNight).toHaveAttribute('aria-pressed', 'true');

    const detail = screen.getByTestId('frost_selected_night_detail');
    expect(detail.textContent).toContain('2026-05-12');
    expect(detail.textContent).toContain('-1.5°C');
    expect(detail.textContent).toContain('+2.0°C');

    firstNight.focus();
    fireEvent.keyDown(firstNight, { key: 'ArrowRight' });
    expect(secondNight).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('frost_selected_night_detail').textContent).toContain('2026-05-13');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('EstonianSowingDigestCard supports keyboard filter switching, empty-filter Show All recovery, and passes axe', async () => {
    const { container } = render(
      <EstonianSowingDigestCard
        regionId="north_coast"
        dailyForecast={WARM_DAILY_FORECAST}
        weatherSource="live"
        beds={[SAMPLE_BED]}
        plants={SAMPLE_PLANTS}
        tasks={[]}
        language="en"
        onAddDigestTask={vi.fn()}
        onOpenShoppingList={vi.fn()}
        onOpenCalendar={vi.fn()}
        now={new Date('2026-05-12T08:00:00Z')}
      />
    );

    const card = screen.getByTestId('estonian_sowing_digest_card');
    expect(card.querySelector('.kulv-herbarium-surface')).not.toBeNull();

    // Keyboard arrow switches from All -> Frost, hitting empty frost state on warm forecast
    const allFilter = screen.getByTestId('digest_filter_all');
    const frostFilter = screen.getByTestId('digest_filter_frost');
    expect(allFilter.className).toContain('min-h-[44px]');
    allFilter.focus();
    fireEvent.keyDown(allFilter, { key: 'ArrowRight' });
    expect(frostFilter).toHaveAttribute('aria-pressed', 'true');

    expect(screen.getByTestId('digest_empty_state')).toBeInTheDocument();
    const clearFilterBtn = screen.getByTestId('digest_empty_clear_filter');
    expect(clearFilterBtn.className).toContain('min-h-[44px]');
    fireEvent.click(clearFilterBtn);
    expect(allFilter).toHaveAttribute('aria-pressed', 'true');

    // Open reminder panel and verify keyboard switching on frost threshold
    fireEvent.click(screen.getByTestId('digest_reminders_panel_toggle'));
    const t2 = screen.getByTestId('digest_frost_threshold_2');
    const t0 = screen.getByTestId('digest_frost_threshold_0');
    t2.focus();
    fireEvent.keyDown(t2, { key: 'ArrowRight' });
    expect(t0).toHaveAttribute('aria-pressed', 'true');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('NordicClimatePanel supports keyboard glazing toggle, live thermometer calibration delta preview, and passes axe', async () => {
    const { container } = render(
      <NordicClimatePanel
        weather={FROST_WEATHER}
        language="en"
        now={new Date('2026-05-12T08:00:00Z')}
      />
    );

    const panel = screen.getByTestId('nordic_climate_panel');
    expect(panel.querySelector('.kulv-herbarium-surface')).not.toBeNull();

    // Keyboard toggle between Polycarbonate and Glass
    const polyBtn = screen.getByTestId('nordic_glazing_polycarbonate');
    const glassBtn = screen.getByTestId('nordic_glazing_glass');
    expect(polyBtn.className).toContain('min-h-[44px]');
    polyBtn.focus();
    fireEvent.keyDown(polyBtn, { key: 'ArrowRight' });
    expect(glassBtn).toHaveAttribute('aria-pressed', 'true');

    // Open calibration panel and verify live delta preview updates for frost pocket and warm slope
    fireEvent.click(screen.getByTestId('toggle_microclimate_calibration_btn'));
    const forecastInput = screen.getByTestId('calibration_forecast_input');
    const measuredInput = screen.getByTestId('calibration_measured_input');

    fireEvent.change(forecastInput, { target: { value: '2' } });
    fireEvent.change(measuredInput, { target: { value: '-0.5' } });
    expect(screen.getByTestId('nordic_calibration_delta_preview').textContent).toContain('-2.5°C');
    expect(screen.getByTestId('nordic_calibration_delta_preview').textContent).toContain('Colder frost pocket');

    fireEvent.change(measuredInput, { target: { value: '3.5' } });
    expect(screen.getByTestId('nordic_calibration_delta_preview').textContent).toContain('+1.5°C');
    expect(screen.getByTestId('nordic_calibration_delta_preview').textContent).toContain('Warmer microclimate');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });
});
