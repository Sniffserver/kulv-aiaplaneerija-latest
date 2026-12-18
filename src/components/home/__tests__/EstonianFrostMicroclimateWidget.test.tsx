import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EstonianFrostMicroclimateWidget } from '../EstonianFrostMicroclimateWidget';
import { MicroclimateEngine } from '../../../logic/microclimateEngine';
import type { GardenBed, Plant, WeatherInfo } from '../../../types';

const frostyWeather: WeatherInfo = {
  locationName: 'Tartu, Eesti',
  lat: 58.37,
  lng: 26.72,
  timezone: 'Europe/Tallinn',
  temperature: 9,
  tempMax: 12,
  tempMin: 1,
  precipitation: 0,
  windSpeed: 3.2,
  weatherDescription: 'Selge',
  icon: '☀️',
  alerts: [],
  tips: [],
  dailyForecast: [
    {
      date: '2026-05-12',
      dayName: 'T',
      tempMax: 12,
      tempMin: 2.5,
      weatherCode: 0,
      weatherDescription: 'Selge',
      icon: '☀️',
      precipitationSum: 0
    },
    {
      date: '2026-05-13',
      dayName: 'K',
      tempMax: 10,
      tempMin: 0.0,
      weatherCode: 0,
      weatherDescription: 'Selge',
      icon: '☀️',
      precipitationSum: 0
    },
    {
      date: '2026-05-14',
      dayName: 'N',
      tempMax: 13,
      tempMin: 3.5,
      weatherCode: 2,
      weatherDescription: 'Vahelduv',
      icon: '⛅',
      precipitationSum: 0
    }
  ]
};

const mockPlants: Plant[] = [
  {
    id: 'tomat',
    name: 'Tomat',
    nameEn: 'Tomato',
    scientificName: 'Solanum lycopersicum',
    family: 'Solanaceae',
    icon: '🍅',
    varieties: ['Malle'],
    optimalSowDateStart: '03-15',
    optimalPlantOutDate: '05-25',
    optimalHarvestDate: '07-25',
    spacingCm: 50,
    rowSpacingCm: 70,
    depthCm: 1,
    daysToMaturity: 75,
    daysToHarvest: 75,
    sunNeed: 'full',
    sunHoursMin: 7,
    waterNeed: 'medium',
    weeksBeforeFrostSowIndoors: 8,
    weeksAfterFrostPlantOut: 2,
    greenhouseShiftWeeks: -3,
    companionsGood: [],
    companionsBad: [],
    description: 'Tomat',
    isNordicSuitable: true
  }
];

const mockBeds: GardenBed[] = [
  {
    id: 'bed-tomato',
    name: 'Lõunapeenar',
    type: 'raisedBed',
    x: 0,
    y: 0,
    width: 1.2,
    length: 2.4,
    height: 0.4,
    rotation: 0,
    coverType: 'none',
    notes: '',
    calculatedSunHours: 7,
    plantings: [
      {
        id: 'p1',
        bedId: 'bed-tomato',
        plantId: 'tomat',
        plantName: 'Tomat',
        plantIcon: '🍅',
        gridX: 0,
        gridY: 0,
        year: 2026,
        dateAdded: '2026-05-10'
      }
    ]
  }
];

describe('EstonianFrostMicroclimateWidget', () => {
  it('simulates passive covers, switches Estonian region, and schedules + undoes frost task', async () => {
    const user = userEvent.setup();
    const onChangeRegion = vi.fn();
    const onCreateFrostTask = vi.fn(() => 'frost-task-42');
    const onUndoFrostTask = vi.fn();
    const onAddMicroclimateSample = vi.fn();
    const onRemoveMicroclimateSample = vi.fn();

    render(
      <EstonianFrostMicroclimateWidget
        regionId="north_coast"
        onChangeRegion={onChangeRegion}
        weather={frostyWeather}
        beds={mockBeds}
        plants={mockPlants}
        tasks={[]}
        microclimateProfile={MicroclimateEngine.calculateProfile([])}
        onAddMicroclimateSample={onAddMicroclimateSample}
        onRemoveMicroclimateSample={onRemoveMicroclimateSample}
        onCreateFrostTask={onCreateFrostTask}
        onUndoFrostTask={onUndoFrostTask}
        language="et"
      />
    );

    expect(screen.getByTestId('estonian_frost_microclimate_widget')).toBeInTheDocument();
    expect(screen.getByTestId('frost_7night_strip')).toBeInTheDocument();
    expect(screen.getByTestId('frost_vulnerable_beds_list')).toHaveTextContent('Lõunapeenar');
    expect(screen.getByTestId('frost_coldest_7d_min')).toHaveTextContent('0.0°C');

    // Simulate Fleece (+2.0°C)
    await user.click(screen.getByTestId('frost_cover_sim_fleece'));
    expect(screen.getByTestId('frost_cover_sim_fleece')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('frost_coldest_7d_min')).toHaveTextContent('+2.0°C');

    // Simulate Tunnel (+3.0°C)
    await user.click(screen.getByTestId('frost_cover_sim_cold_frame'));
    expect(screen.getByTestId('frost_coldest_7d_min')).toHaveTextContent('+3.0°C');

    // Switch Estonian region
    await user.selectOptions(screen.getByTestId('frost_region_select'), 'central');
    expect(onChangeRegion).toHaveBeenCalledWith('central');

    // 1-tap Schedule Frost Cover Task + Undo
    await user.click(screen.getByTestId('frost_schedule_task_btn'));
    expect(onCreateFrostTask).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('frost_widget_notice')).toBeInTheDocument();

    await user.click(screen.getByTestId('frost_task_undo_btn'));
    expect(onUndoFrostTask).toHaveBeenCalledWith('frost-task-42');
  });

  it('validates and submits inline thermometer calibration samples in English', async () => {
    const user = userEvent.setup();
    const onAddMicroclimateSample = vi.fn();

    render(
      <EstonianFrostMicroclimateWidget
        regionId="central"
        onChangeRegion={vi.fn()}
        weather={frostyWeather}
        beds={mockBeds}
        plants={mockPlants}
        tasks={[]}
        microclimateProfile={MicroclimateEngine.calculateProfile([])}
        onAddMicroclimateSample={onAddMicroclimateSample}
        onRemoveMicroclimateSample={vi.fn()}
        onCreateFrostTask={vi.fn(() => 'task-1')}
        onUndoFrostTask={vi.fn()}
        language="en"
      />
    );

    await user.click(screen.getByTestId('frost_toggle_calibrator_btn'));
    expect(screen.getByTestId('frost_inline_calibrator')).toBeInTheDocument();

    const forecastInput = screen.getByTestId('frost_cal_forecast_input');
    const measuredInput = screen.getByTestId('frost_cal_measured_input');

    // Out-of-range value should trigger inline error instead of calling callback
    await user.clear(forecastInput);
    await user.type(forecastInput, '99');
    await user.clear(measuredInput);
    await user.type(measuredInput, '1');
    await user.click(screen.getByTestId('frost_cal_save_btn'));
    expect(onAddMicroclimateSample).not.toHaveBeenCalled();

    // Valid frost-pocket reading
    await user.clear(forecastInput);
    await user.type(forecastInput, '3');
    await user.clear(measuredInput);
    await user.type(measuredInput, '1');
    await user.click(screen.getByTestId('frost_cal_save_btn'));

    expect(onAddMicroclimateSample).toHaveBeenCalledWith(
      expect.objectContaining({
        forecastMin: 3,
        measuredMin: 1,
        environment: 'open_bed'
      })
    );
  });

  it('passes vitest-axe accessibility audit both collapsed and with inline calibrator open', async () => {
    const user = userEvent.setup();
    const { axe } = await import('vitest-axe');

    const { container } = render(
      <EstonianFrostMicroclimateWidget
        regionId="north_coast"
        onChangeRegion={vi.fn()}
        weather={frostyWeather}
        beds={mockBeds}
        plants={mockPlants}
        tasks={[]}
        microclimateProfile={MicroclimateEngine.calculateProfile([
          {
            id: 's1',
            date: '2026-05-11',
            forecastMin: 3,
            measuredMin: 1,
            offset: -2,
            environment: 'open_bed'
          }
        ])}
        onAddMicroclimateSample={vi.fn()}
        onRemoveMicroclimateSample={vi.fn()}
        onCreateFrostTask={vi.fn(() => 'task-9')}
        onUndoFrostTask={vi.fn()}
        language="et"
      />
    );

    expect(await axe(container)).toHaveNoViolations();

    await user.click(screen.getByTestId('frost_toggle_calibrator_btn'));
    expect(screen.getByTestId('frost_inline_calibrator')).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('displays cold-frame frost danger and outdoor-forecast fallback notice for coldFrame beds', async () => {
    const { axe } = await import('vitest-axe');
    const coldFrameBed: GardenBed = {
      id: 'bed-lava-1',
      name: 'Kevadlava',
      type: 'raisedBed',
      x: 2,
      y: 2,
      width: 1.2,
      length: 2.0,
      height: 0.55,
      rotation: 0,
      coverType: 'coldFrame',
      notes: '',
      calculatedSunHours: 7.5,
      plantings: []
    };

    const { container } = render(
      <EstonianFrostMicroclimateWidget
        regionId="central"
        onChangeRegion={vi.fn()}
        weather={frostyWeather}
        beds={[...mockBeds, coldFrameBed]}
        plants={mockPlants}
        tasks={[]}
        microclimateProfile={MicroclimateEngine.calculateProfile([])}
        onAddMicroclimateSample={vi.fn()}
        onRemoveMicroclimateSample={vi.fn()}
        onCreateFrostTask={vi.fn(() => 'task-cf')}
        onUndoFrostTask={vi.fn()}
        language="et"
      />
    );

    const alertRow = screen.getByTestId('frost_cold_frame_alert_bed-lava-1');
    expect(alertRow).toHaveTextContent('Kevadlava');
    expect(alertRow).toHaveTextContent('Külmlavas on öökülmaoht');
    expect(alertRow).toHaveTextContent('Hinnang põhineb välisprognoosil');
    expect(await axe(container)).toHaveNoViolations();
  });
});
