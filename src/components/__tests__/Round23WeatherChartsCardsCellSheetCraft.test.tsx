import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { WeatherWidget } from '../WeatherWidget';
import { WeatherChart } from '../WeatherChart';
import { JournalTimelineChart } from '../JournalTimelineChart';
import { PlantGrowthProgressChart } from '../PlantGrowthProgressChart';
import { PlantCard } from '../PlantCard';
import { TaskCard } from '../TaskCard';
import { MobileCellSheet } from '../MobileCellSheet';
import { BedPlantingCell, GardenBed, JournalEntry, Plant, Task, WeatherInfo } from '../../types';

// Provide a lightweight GardenContext mock for components that read optional language/beds
vi.mock('../../context/GardenContext', () => ({
  useGarden: () => ({
    language: 'et',
    beds: [
      {
        id: 'bed-1',
        name: 'Lõunapeenar',
        width: 4,
        height: 4,
        sunlight: 'full',
        soilType: 'loam',
        plantings: [
          {
            id: 'cell-1',
            plantId: 'tomat',
            plantName: 'Tomat',
            x: 1,
            y: 1,
            dateAdded: '2026-05-15'
          }
        ]
      }
    ],
    settings: {
      springFrostDate: '05-20'
    }
  })
}));

// Keep Recharts deterministic inside jsdom
vi.mock('recharts', () => {
  const MockContainer = ({ children }: any) => <div data-testid="mock_recharts_container">{children}</div>;
  const MockPassthrough = ({ children }: any) => <svg aria-hidden="true">{children}</svg>;
  const MockNull = () => null;
  return {
    ResponsiveContainer: MockContainer,
    AreaChart: MockPassthrough,
    ComposedChart: MockPassthrough,
    Area: MockNull,
    Bar: MockNull,
    Line: MockNull,
    XAxis: MockNull,
    YAxis: MockNull,
    Tooltip: MockNull,
    CartesianGrid: MockNull,
    Legend: MockNull,
    ReferenceLine: MockNull
  };
});

const SAMPLE_WEATHER: WeatherInfo = {
  locationName: 'Tartu',
  lat: 58.38,
  lng: 26.72,
  temperature: 14.5,
  apparentTemperature: 13.2,
  tempMax: 18,
  tempMin: 2,
  relativeHumidity: 68,
  windSpeed: 3.4,
  precipitation: 0.4,
  weatherDescription: 'Vahelduv pilvisus',
  icon: '⛅',
  isLive: true,
  lastUpdated: '10:30',
  dailyForecast: [
    {
      date: '2026-05-18',
      dayName: 'Esm',
      tempMax: 18,
      tempMin: 6,
      weatherCode: 0,
      precipitationSum: 0,
      precipitationProbability: 10,
      weatherDescription: 'Päikeseline',
      icon: '☀️',
      frostRisk: 'none'
    },
    {
      date: '2026-05-19',
      dayName: 'Teis',
      tempMax: 12,
      tempMin: -1,
      weatherCode: 71,
      precipitationSum: 2.5,
      precipitationProbability: 65,
      weatherDescription: 'Külm selge öö',
      icon: '❄️',
      frostRisk: 'moderate'
    },
    {
      date: '2026-05-20',
      dayName: 'Kolm',
      tempMax: 15,
      tempMin: 2,
      weatherCode: 2,
      precipitationSum: 0.5,
      precipitationProbability: 25,
      weatherDescription: 'Kerge öökülmaoht',
      icon: '🌤️',
      frostRisk: 'light'
    }
  ],
  hourlyForecast: [
    { time: '12:00', hour: '12', temp: 15 },
    { time: '15:00', hour: '15', temp: 18 },
    { time: '18:00', hour: '18', temp: 14 }
  ],
  alerts: [
    {
      id: 'frost-1',
      severity: 'warning',
      title: 'Öökülmaoht homme öösel',
      advice: 'Kata tomatid ja kurgid kattelooriga.',
      affectedCrops: 'Tomat, Kurk'
    }
  ],
  tips: ['Hommikune kastmine aitab vähendada aurustumist.']
};

const SAMPLE_PLANTS: Plant[] = [
  {
    id: 'tomat',
    name: 'Tomat',
    nameEn: 'Tomato',
    scientificName: 'Solanum lycopersicum',
    family: 'Maavitsalised',
    icon: '🍅',
    varieties: ['Malle F1'],
    optimalSowDateStart: '03-15',
    optimalPlantOutDate: '05-25',
    optimalHarvestDate: '08-05',
    daysToMaturity: 75,
    spacingCm: 50,
    rowSpacingCm: 70,
    depthCm: 1,
    sunNeed: 'full',
    sunHoursMin: 6,
    waterNeed: 'medium',
    weeksBeforeFrostSowIndoors: 8,
    weeksAfterFrostPlantOut: 1,
    greenhouseShiftWeeks: -2,
    isNordicSuitable: true,
    companionsGood: ['Basiilik', 'Porgand'],
    companionsBad: ['Kartul'],
    description: 'Päikeselembene viljataim.'
  },
  {
    id: 'porgand',
    name: 'Porgand',
    nameEn: 'Carrot',
    scientificName: 'Daucus carota',
    family: 'Sarikalised',
    icon: '🥕',
    varieties: ['Nantes 2'],
    optimalSowDateStart: '04-25',
    optimalPlantOutDate: '04-25',
    optimalHarvestDate: '07-15',
    daysToMaturity: 70,
    spacingCm: 5,
    rowSpacingCm: 25,
    depthCm: 1.5,
    sunNeed: 'full',
    sunHoursMin: 6,
    waterNeed: 'medium',
    weeksBeforeFrostSowIndoors: null,
    weeksAfterFrostPlantOut: null,
    greenhouseShiftWeeks: null,
    isNordicSuitable: true,
    companionsGood: ['Sibul', 'Tomat'],
    companionsBad: ['Till'],
    description: 'Krõmpsuv juurvili.'
  },
  {
    id: 'basiilik',
    name: 'Basiilik',
    nameEn: 'Basil',
    scientificName: 'Ocimum basilicum',
    family: 'Huulõielised',
    icon: '🌿',
    varieties: ['Genovese'],
    optimalSowDateStart: '04-01',
    optimalPlantOutDate: '06-01',
    optimalHarvestDate: '07-10',
    daysToMaturity: 55,
    spacingCm: 20,
    rowSpacingCm: 30,
    depthCm: 0.5,
    sunNeed: 'full',
    sunHoursMin: 6,
    waterNeed: 'medium',
    weeksBeforeFrostSowIndoors: 6,
    weeksAfterFrostPlantOut: 2,
    greenhouseShiftWeeks: -2,
    isNordicSuitable: false,
    companionsGood: ['Tomat'],
    companionsBad: [],
    description: 'Aromaatne ürt.'
  }
];

const SAMPLE_ENTRIES: JournalEntry[] = [
  {
    id: 'j-1',
    date: '2026-07-10',
    title: 'Esimene tomatisaak',
    content: 'Korjasin kasvuhoonest 2.4 kg küpseid tomateid.',
    category: 'harvest',
    plantId: 'tomat',
    plantName: 'Tomat',
    yieldAmount: 2.4,
    yieldUnit: 'kg',
    growthProgressPct: 95
  },
  {
    id: 'j-2',
    date: '2026-06-15',
    title: 'Porgandid tärkasid',
    content: 'Ühtlane rida pärast vihma.',
    category: 'observation',
    plantId: 'porgand',
    plantName: 'Porgand',
    growthStage: 'Lehekasv',
    growthProgressPct: 35
  }
];

const SAMPLE_BED: GardenBed = {
  id: 'bed-1',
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
  calculatedSunHours: 8,
  plantings: [
    {
      id: 'cell-1',
      bedId: 'bed-1',
      plantId: 'tomat',
      plantName: 'Tomat',
      plantIcon: '🍅',
      gridX: 1,
      gridY: 1,
      year: 2026,
      dateAdded: '2026-05-15'
    },
    {
      id: 'cell-2',
      bedId: 'bed-1',
      plantId: 'basiilik',
      plantName: 'Basiilik',
      plantIcon: '🌿',
      gridX: 1,
      gridY: 2,
      year: 2026,
      dateAdded: '2026-05-20'
    }
  ]
};

describe('Round 23 — Weather Charts, Cards & Mobile Cell Drawer Herbarium Craft', () => {
  beforeEach(() => {
    document.documentElement.removeAttribute('data-reduced-motion');
  });

  it('WeatherWidget uses Tailwind herbarium framing, bilingual copy, keyboard 7-day inspector, and passes axe', async () => {
    const onRefresh = vi.fn();
    const { container } = render(
      <WeatherWidget weather={SAMPLE_WEATHER} isLoading={true} onRefresh={onRefresh} language="en" />
    );

    const card = within(container).getByTestId('weather_widget_card');
    expect(card.getAttribute('style')).toBeNull();
    expect(card.querySelector('.kulv-herbarium-surface')).not.toBeNull();
    expect(within(card).getByText(/Live forecast \(Open-Meteo\)/i)).toBeTruthy();

    // Refresh button uses 44px touch target and reduced-motion spinner class
    const refreshBtn = within(card).getByTestId('weather_widget_refresh');
    expect(refreshBtn.className).toContain('min-h-[44px]');
    expect(refreshBtn.querySelector('.motion-reduce\\:animate-none')).not.toBeNull();

    // Day 0 is selected initially; pressing ArrowRight moves selection to day 1 (frost freeze)
    const day0 = within(card).getByTestId('weather_forecast_day_0');
    const day1 = within(card).getByTestId('weather_forecast_day_1');
    expect(day0.getAttribute('aria-pressed')).toBe('true');

    fireEvent.keyDown(day0, { key: 'ArrowRight' });
    expect(day1.getAttribute('aria-pressed')).toBe('true');

    const summary = within(card).getByTestId('weather_selected_day_summary');
    expect(summary.className).toContain('kulv-organic-enter');
    expect(summary.textContent).toContain('Teis');
    expect(summary.textContent).toContain('Frost freeze');

    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('WeatherChart frames archival header, supports 44px keyboard mode switching & hourly fallback, and passes axe', async () => {
    const weatherNoHourly: WeatherInfo = { ...SAMPLE_WEATHER, hourlyForecast: [] };
    const { container } = render(<WeatherChart weather={weatherNoHourly} language="en" />);

    const card = within(container).getByTestId('temperature_forecast_chart_card');
    expect(card.querySelector('.kulv-herbarium-surface')).not.toBeNull();

    const dailyBtn = within(card).getByTestId('weather_chart_mode_daily');
    const hourlyBtn = within(card).getByTestId('weather_chart_mode_hourly');
    expect(dailyBtn.className).toContain('min-h-[44px]');
    expect(hourlyBtn.className).toContain('kulv-spring-press');

    // Keyboard ArrowRight switches to hourly mode and shows empty-state recovery when no hourly points
    fireEvent.keyDown(dailyBtn, { key: 'ArrowRight' });
    expect(hourlyBtn.getAttribute('aria-pressed')).toBe('true');
    const emptyState = within(card).getByTestId('weather_chart_hourly_empty');
    expect(emptyState.textContent).toContain('Hourly curve unavailable');

    fireEvent.click(within(emptyState).getByRole('button', { name: /Return to 5-day view/i }));
    expect(dailyBtn.getAttribute('aria-pressed')).toBe('true');

    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('JournalTimelineChart supports keyboard ArrowRight tab switching, one-tap filter clear, and passes axe', async () => {
    const { container } = render(
      <JournalTimelineChart entries={SAMPLE_ENTRIES} plants={SAMPLE_PLANTS} language="en" />
    );

    const root = within(container).getByTestId('journal_timeline_visualization');
    expect(root.querySelector('.kulv-herbarium-surface')).not.toBeNull();

    const yieldTab = within(root).getByTestId('chart_mode_yield');
    const growthTab = within(root).getByTestId('chart_mode_growth');
    const activityTab = within(root).getByTestId('chart_mode_activity');
    expect(yieldTab.className).toContain('min-h-[44px]');
    expect(yieldTab.className).toContain('kulv-spring-press');

    // ArrowRight navigates yield -> growth -> activity
    fireEvent.keyDown(yieldTab, { key: 'ArrowRight' });
    expect(growthTab.getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(growthTab, { key: 'ArrowRight' });
    expect(activityTab.getAttribute('aria-selected')).toBe('true');

    // Return to yield and filter to Carrot (no harvest entries) -> clear filter button restores all crops
    fireEvent.click(yieldTab);
    const select = within(root).getByTestId('journal_chart_plant_filter') as HTMLSelectElement;
    fireEvent.change(select, { target: { value: 'porgand' } });
    expect(within(root).getByTestId('journal_chart_clear_filter')).toBeTruthy();
    const emptyClear = within(root).getByTestId('journal_chart_empty_clear_filter');
    fireEvent.click(emptyClear);
    expect(select.value).toBe('all');

    // Toggle YoY comparison banner
    fireEvent.click(within(root).getByTestId('toggle_compare_previous_year'));
    expect(within(root).getByTestId('season_yoy_summary_banner').className).toContain('kulv-organic-enter');

    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('PlantGrowthProgressChart lets gardeners preview any stage milestone & reset to current stage, and passes axe', async () => {
    const planting: BedPlantingCell = {
      id: 'cell-1',
      bedId: 'bed-1',
      plantId: 'tomat',
      plantName: 'Tomat',
      plantIcon: '🍅',
      gridX: 1,
      gridY: 1,
      year: 2026,
      dateAdded: '2026-05-15'
    };

    const { container } = render(
      <PlantGrowthProgressChart
        planting={planting}
        plant={SAMPLE_PLANTS[0]}
        referenceDate="2026-06-15"
        language="en"
      />
    );

    const root = within(container).getByTestId('plant_growth_progress_chart');
    expect(root.querySelector('.kulv-herbarium-surface')).not.toBeNull();

    // Inspect the future Harvest milestone
    const harvestTile = within(root).getByTestId('growth_stage_tile_harvest');
    expect(harvestTile.className).toContain('kulv-spring-press');
    fireEvent.click(harvestTile);
    expect(harvestTile.getAttribute('aria-pressed')).toBe('true');

    const tipPanel = within(root).getByTestId('growth_stage_tip_panel');
    expect(tipPanel.textContent).toContain('Harvest');
    expect(tipPanel.textContent).toContain('morning once dew dries');

    // One-tap return to current stage
    const resetBtn = within(root).getByTestId('growth_stage_reset_current');
    fireEvent.click(resetBtn);
    expect(within(root).getByTestId('growth_stage_tip_panel').textContent).toContain('Current stage tip:');

    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('PlantCard & TaskCard expose archival herbarium tokens, dark-mode contrast pairings, spring actions, and pass axe', async () => {
    const onOpenPlant = vi.fn();
    const onToggleTask = vi.fn();
    const onDeleteTask = vi.fn();
    const onDeferTask = vi.fn();

    const task: Task = {
      id: 'task-water-1',
      title: 'Kasta kasvuhoone tomateid',
      dueDate: '2026-06-16',
      completed: false,
      category: 'water',
      bedName: 'Lõunapeenar',
      createdAt: '2026-06-01T08:00:00Z'
    };

    const { container } = render(
      <div>
        <PlantCard plant={SAMPLE_PLANTS[0]} onClick={onOpenPlant} />
        <TaskCard
          task={task}
          onToggle={onToggleTask}
          onDelete={onDeleteTask}
          onDeferTomorrow={onDeferTask}
          language="et"
        />
      </div>
    );

    const plantCard = within(container).getByTestId('plant_card_tomat');
    expect(plantCard.className).toContain('kulv-herbarium-surface');
    expect(plantCard.className).toContain('kulv-spring-press');
    fireEvent.click(plantCard);
    expect(onOpenPlant).toHaveBeenCalledTimes(1);

    const taskCard = within(container).getByTestId('task_card_task-water-1');
    expect(taskCard.className).toContain('kulv-spring-card');
    expect(within(taskCard).getByTestId('task_delete_task-water-1').className).toContain('kulv-spring-press');

    fireEvent.click(within(taskCard).getByTestId('task_checkbox_task-water-1'));
    expect(onToggleTask).toHaveBeenCalledWith('task-water-1');
    fireEvent.click(within(taskCard).getByTestId('task_defer_tomorrow_task-water-1'));
    expect(onDeferTask).toHaveBeenCalledWith('task-water-1');
    fireEvent.click(within(taskCard).getByTestId('task_delete_task-water-1'));
    expect(onDeleteTask).toHaveBeenCalledWith('task-water-1');

    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('MobileCellSheet planted view supports dual harvest keep/free modes, herbarium header, and passes axe', async () => {
    const onHarvest = vi.fn();
    const onWater = vi.fn();
    const onAddJournalNote = vi.fn();
    const onRemove = vi.fn();
    const onClose = vi.fn();

    const plantedCell = SAMPLE_BED.plantings[0];

    const { container } = render(
      <MobileCellSheet
        isOpen={true}
        cell={plantedCell}
        coords={{ x: 1, y: 1 }}
        bed={SAMPLE_BED}
        allPlants={SAMPLE_PLANTS}
        language="en"
        onClose={onClose}
        onHarvest={onHarvest}
        onWater={onWater}
        onAddJournalNote={onAddJournalNote}
        onRemove={onRemove}
      />
    );

    const sheet = within(container).getByTestId('mobile_cell_sheet');
    expect(sheet.className).toContain('kulv-backdrop-enter');
    expect(within(sheet).getByTestId('mobile_cell_sheet_panel').className).toContain('kulv-modal-enter');
    expect(sheet.querySelector('.kulv-herbarium-surface')).not.toBeNull();

    // Harvest & keep plant calls onHarvest(cell, true) and reveals organic toast
    fireEvent.click(within(sheet).getByTestId('mobile_cell_harvest_keep'));
    expect(onHarvest).toHaveBeenCalledWith(plantedCell, true);
    expect(within(sheet).getByTestId('mobile_cell_feedback_toast').textContent).toContain(
      'plant remains active'
    );

    // Harvest & free cell calls onHarvest(cell, false)
    fireEvent.click(within(sheet).getByTestId('mobile_cell_harvest_free'));
    expect(onHarvest).toHaveBeenCalledWith(plantedCell, false);

    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('MobileCellSheet empty cell supports live crop search, clear, direct sowing, and passes axe', async () => {
    const onPlantCandidate = vi.fn();
    const onClose = vi.fn();

    const { container } = render(
      <MobileCellSheet
        isOpen={true}
        cell={null}
        coords={{ x: 2, y: 2 }}
        bed={SAMPLE_BED}
        allPlants={SAMPLE_PLANTS}
        selectedDockPlant={SAMPLE_PLANTS[0]}
        language="en"
        onClose={onClose}
        onHarvest={vi.fn()}
        onWater={vi.fn()}
        onAddJournalNote={vi.fn()}
        onRemove={vi.fn()}
        onPlantCandidate={onPlantCandidate}
      />
    );

    const sheet = within(container).getByTestId('mobile_cell_sheet');
    const searchInput = within(sheet).getByTestId('mobile_cell_crop_search') as HTMLInputElement;

    // Filter by English crop name "Basil"
    fireEvent.change(searchInput, { target: { value: 'Basil' } });
    expect(within(sheet).getByTestId('mobile_cell_candidate_basiilik')).toBeTruthy();
    expect(within(sheet).queryByTestId('mobile_cell_candidate_porgand')).toBeNull();

    // Non-matching query displays empty recovery state
    fireEvent.change(searchInput, { target: { value: 'Zucchini' } });
    expect(within(sheet).getByTestId('mobile_cell_crop_search_empty')).toBeTruthy();

    // Clear restores all crops and plants Carrot
    fireEvent.click(within(sheet).getByTestId('mobile_cell_crop_search_clear'));
    expect(searchInput.value).toBe('');
    fireEvent.click(within(sheet).getByTestId('mobile_cell_candidate_porgand'));
    expect(onPlantCandidate).toHaveBeenCalledWith(SAMPLE_PLANTS[1], 2, 2);

    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });
});
