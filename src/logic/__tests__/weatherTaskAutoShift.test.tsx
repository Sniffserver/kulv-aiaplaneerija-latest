import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import {
  formatWeatherAutoShiftSummary,
  loadDismissedWeatherShiftKeys,
  makeWeatherShiftDismissKey,
  planWeatherTaskAutoShifts,
  saveDismissedWeatherShiftKeys
} from '../weatherTaskAutoShiftEngine';
import { WeatherAutoShiftBanner } from '../../components/calendar/WeatherAutoShiftBanner';
import { CalendarFilterBar } from '../../components/calendar/CalendarFilterBar';
import type { DailyForecastItem, GardenBed, Task } from '../../types';

function makeBed(overrides: Partial<GardenBed> = {}): GardenBed {
  return {
    id: 'bed-open-1',
    name: 'Outdoor Raised Bed',
    type: 'raisedBed',
    x: 1,
    y: 1,
    width: 1.2,
    length: 2.4,
    height: 0.4,
    rotation: 0,
    coverType: 'none',
    notes: '',
    plantings: [],
    calculatedSunHours: 7,
    ...overrides
  };
}

function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 't-1',
    title: 'Water carrots',
    completed: false,
    dueDate: '2026-05-12',
    category: 'water',
    bedId: 'bed-open-1',
    bedName: 'Outdoor Raised Bed',
    createdAt: '2026-05-01T08:00:00.000Z',
    ...overrides
  };
}

const FORECAST: DailyForecastItem[] = [
  {
    date: '2026-05-12',
    dayName: 'T',
    tempMax: 11,
    tempMin: -1,
    precipitationSum: 8.4,
    weatherCode: 61,
    weatherDescription: 'Rain',
    icon: '🌧️',
    frostRisk: 'severe'
  },
  {
    date: '2026-05-13',
    dayName: 'K',
    tempMax: 13,
    tempMin: 1,
    precipitationSum: 1.2,
    weatherCode: 2,
    weatherDescription: 'Partly cloudy',
    icon: '⛅',
    frostRisk: 'light'
  },
  {
    date: '2026-05-14',
    dayName: 'N',
    tempMax: 17,
    tempMin: 5,
    precipitationSum: 0,
    weatherCode: 0,
    weatherDescription: 'Clear',
    icon: '☀️',
    frostRisk: 'none'
  }
];

describe('weatherTaskAutoShiftEngine', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it('skips outdoor watering on heavy rain and shifts outdoor sowing/planting past frost while protecting greenhouse/indoor tasks', () => {
    const beds = [
      makeBed({ id: 'bed-open-1', name: 'Outdoor Raised Bed', type: 'raisedBed', coverType: 'none' }),
      makeBed({ id: 'bed-gh-1', name: 'Tomato Greenhouse', type: 'greenhouse', coverType: 'greenhouse' })
    ];

    const tasks = [
      makeTask({ id: 'water-out', title: 'Water outdoor bed', category: 'water', dueDate: '2026-05-12', bedId: 'bed-open-1' }),
      makeTask({ id: 'water-gh', title: 'Water greenhouse tomatoes', category: 'water', dueDate: '2026-05-12', bedId: 'bed-gh-1', bedName: 'Tomato Greenhouse' }),
      makeTask({ id: 'sow-out', title: 'Sow bush beans', category: 'sow', dueDate: '2026-05-12', bedId: 'bed-open-1' }),
      makeTask({ id: 'plant-out', title: 'Plant zucchini seedlings', category: 'plant', dueDate: '2026-05-13', bedId: 'bed-open-1' }),
      makeTask({ id: 'sow-indoor', title: 'Indoor basil start', category: 'sow', dueDate: '2026-05-12', bedId: null, bedName: null }),
      makeTask({ id: 'done-water', title: 'Already watered', category: 'water', completed: true, dueDate: '2026-05-12' })
    ];

    const plan = planWeatherTaskAutoShifts({
      tasks,
      beds,
      dailyForecast: FORECAST,
      localNightOffsetC: 0
    });

    expect(plan.rainSkippedIds).toEqual(['water-out']);
    expect(plan.frostShifts).toEqual([
      { taskId: 'sow-out', newDueDate: '2026-05-14' },
      { taskId: 'plant-out', newDueDate: '2026-05-14' }
    ]);
    expect(plan.rainSkippedCount).toBe(1);
    expect(plan.frostShiftedCount).toBe(2);
    expect(plan.snapshots).toHaveLength(3);
  });

  it('respects undone/dismissed keys and calibrated localNightOffsetC', () => {
    const dismissed = new Set([makeWeatherShiftDismissKey('water-out', '2026-05-12')]);
    saveDismissedWeatherShiftKeys(dismissed);
    const loaded = loadDismissedWeatherShiftKeys();

    const tasks = [
      makeTask({ id: 'water-out', title: 'Water outdoor bed', category: 'water', dueDate: '2026-05-12' }),
      makeTask({ id: 'sow-offset', title: 'Sow peas', category: 'sow', dueDate: '2026-05-14' })
    ];

    // With -4°C microclimate cold pocket offset, 2026-05-14 (5°C forecast -> 1°C calibrated) triggers frost shift to 2026-05-15
    const plan = planWeatherTaskAutoShifts({
      tasks,
      beds: [makeBed()],
      dailyForecast: FORECAST,
      localNightOffsetC: -4,
      dismissedKeys: loaded
    });

    expect(plan.rainSkippedIds).toEqual([]);
    expect(plan.frostShifts).toEqual([{ taskId: 'sow-offset', newDueDate: '2026-05-15' }]);
  });

  it('renders WeatherAutoShiftBanner with expandable details, Undo/Dismiss, and zero axe violations', async () => {
    const user = userEvent.setup();
    const onUndo = vi.fn();
    const onDismiss = vi.fn();

    const { container } = render(
      <WeatherAutoShiftBanner
        language="en"
        banner={{
          id: 'b-1',
          rainSkippedCount: 1,
          frostShiftedCount: 1,
          snapshots: [
            { id: 'water-out', completed: false, dueDate: '2026-05-12' },
            { id: 'sow-out', completed: false, dueDate: '2026-05-12' }
          ],
          actions: [
            {
              taskId: 'water-out',
              taskTitle: 'Water outdoor bed',
              category: 'water',
              reason: 'skip_rain',
              fromDate: '2026-05-12',
              toDate: null,
              precipitationMm: 8.4
            },
            {
              taskId: 'sow-out',
              taskTitle: 'Sow bush beans',
              category: 'sow',
              reason: 'shift_frost',
              fromDate: '2026-05-12',
              toDate: '2026-05-14',
              nightMinC: -1
            }
          ],
          createdAt: '2026-05-12T07:00:00.000Z'
        }}
        onUndo={onUndo}
        onDismiss={onDismiss}
      />
    );

    expect(screen.getByTestId('weather_autoshift_banner')).toHaveTextContent(
      formatWeatherAutoShiftSummary(1, 1, 'en')
    );
    expect(screen.queryByTestId('weather_autoshift_details_list')).not.toBeInTheDocument();

    await user.click(screen.getByTestId('weather_autoshift_details_btn'));
    expect(screen.getByTestId('weather_autoshift_details_list')).toHaveTextContent('Water outdoor bed');
    expect(screen.getByTestId('weather_autoshift_details_list')).toHaveTextContent('Sow bush beans');

    await user.click(screen.getByTestId('weather_autoshift_undo_btn'));
    expect(onUndo).toHaveBeenCalledTimes(1);

    await user.click(screen.getByTestId('weather_autoshift_dismiss_btn'));
    expect(onDismiss).toHaveBeenCalledTimes(1);

    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('collapses secondary legend and frost dates by default in CalendarFilterBar', async () => {
    const user = userEvent.setup();

    render(
      <CalendarFilterBar
        isEn={true}
        activeFocusMonthFull="May"
        thisMonthShort="May"
        nextMonthShort="Jun"
        monthlySummary={{ totalActiveCount: 6, indoorCount: 2, outdoorCount: 3, harvestCount: 1 }}
        monthWindow="all"
        onMonthWindowChange={vi.fn()}
        ganttScope="all"
        onGanttScopeChange={vi.fn()}
        plantedBedRowsCount={2}
        searchQuery=""
        onSearchQueryChange={vi.fn()}
        selectedFrostFilter="all"
        onSelectedFrostFilterChange={vi.fn()}
        ganttScheduleNotice={null}
        onOpenWeeklyTasks={vi.fn()}
        springFrostDate="05-20"
        autumnFrostDate="10-05"
      />
    );

    expect(screen.queryByTestId('calendar_legend_panel')).not.toBeInTheDocument();
    expect(screen.getByTestId('calendar_search_input')).toBeInTheDocument();

    await user.click(screen.getByTestId('calendar_legend_toggle'));
    expect(screen.getByTestId('calendar_legend_panel')).toHaveTextContent('05-20');
  });
});
