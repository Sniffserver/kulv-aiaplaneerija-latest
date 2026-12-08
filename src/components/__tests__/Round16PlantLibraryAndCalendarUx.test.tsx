import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { PlantsCatalogScreen } from '../../screens/PlantsCatalogScreen';
import { CalendarScreen } from '../../screens/CalendarScreen';
import { PlantingCalendar } from '../../logic/plantingCalendar';
import {
  formatShortPlantSowingWindow,
  getMonthlyPlantActivity,
  isEasyNordicCrop,
  summarizeMonthlyCalendarActivity
} from '../../logic/seasonalActivityEngine';
import { GardenBed, Plant, Task, WeatherInfo } from '../../types';

const TEST_PLANTS: Plant[] = [
  {
    id: 'tomat',
    name: 'Tomat',
    nameEn: 'Tomato',
    scientificName: 'Solanum lycopersicum',
    family: 'Maavitsalised (Solanaceae)',
    icon: '🍅',
    varieties: ['Malle', 'Mato'],
    optimalSowDateStart: '03-20',
    optimalPlantOutDate: '05-25',
    optimalHarvestDate: '08-18',
    spacingCm: 50,
    rowSpacingCm: 60,
    depthCm: 1,
    daysToMaturity: 85,
    sunNeed: 'full',
    sunHoursMin: 6,
    waterNeed: 'high',
    weeksBeforeFrostSowIndoors: 8,
    weeksAfterFrostPlantOut: 1,
    greenhouseShiftWeeks: 3,
    companionsGood: ['basiilik'],
    companionsBad: ['kartul'],
    description: 'Eesti kasvuhoonetomat.',
    isNordicSuitable: true
  },
  {
    id: 'korvits',
    name: 'Kõrvits',
    nameEn: 'Pumpkin',
    scientificName: 'Cucurbita pepo',
    family: 'Kõrvitsalised (Cucurbitaceae)',
    icon: '🎃',
    varieties: ['Hokkaido'],
    optimalSowDateStart: '04-20',
    optimalPlantOutDate: '05-27',
    optimalHarvestDate: '09-05',
    spacingCm: 90,
    rowSpacingCm: 100,
    depthCm: 3,
    daysToMaturity: 100,
    sunNeed: 'full',
    sunHoursMin: 6,
    waterNeed: 'high',
    weeksBeforeFrostSowIndoors: 4,
    weeksAfterFrostPlantOut: 1,
    greenhouseShiftWeeks: null,
    companionsGood: ['uba'],
    companionsBad: ['kartul'],
    description: 'Soojanõudlik kõrvits.',
    isNordicSuitable: true
  },
  {
    id: 'kuuslauk',
    name: 'Küüslauk',
    nameEn: 'Garlic',
    scientificName: 'Allium sativum',
    family: 'Lauklised (Amaryllidaceae)',
    icon: '🧄',
    varieties: ['Ziemiai'],
    optimalSowDateStart: '04-15',
    optimalPlantOutDate: '04-20',
    optimalHarvestDate: '07-25',
    spacingCm: 10,
    rowSpacingCm: 25,
    depthCm: 5,
    daysToMaturity: 70,
    sunNeed: 'full',
    sunHoursMin: 5,
    waterNeed: 'low',
    weeksBeforeFrostSowIndoors: null,
    weeksAfterFrostPlantOut: -3,
    greenhouseShiftWeeks: null,
    companionsGood: ['porgand'],
    companionsBad: ['hernes'],
    description: 'Külmakindel küüslauk.',
    isNordicSuitable: true
  },
  {
    id: 'redis',
    name: 'Redis',
    nameEn: 'Radish',
    scientificName: 'Raphanus sativus',
    family: 'Ristõielised (Brassicaceae)',
    icon: '🫜',
    varieties: ['Sora'],
    optimalSowDateStart: '04-20',
    optimalPlantOutDate: '04-25',
    optimalHarvestDate: '05-25',
    spacingCm: 5,
    rowSpacingCm: 15,
    depthCm: 1,
    daysToMaturity: 30,
    sunNeed: 'full',
    sunHoursMin: 4,
    waterNeed: 'medium',
    weeksBeforeFrostSowIndoors: null,
    weeksAfterFrostPlantOut: -3,
    greenhouseShiftWeeks: null,
    companionsGood: ['porgand'],
    companionsBad: [],
    description: 'Kiire kevadine redis.',
    isNordicSuitable: true
  }
];

const TEST_BEDS: GardenBed[] = [
  {
    id: 'bed_greenhouse',
    name: 'Kasvuhoone 1',
    type: 'greenhouse',
    coverType: 'greenhouse',
    x: 0,
    y: 0,
    width: 1.2,
    length: 3,
    height: 0.4,
    rotation: 0,
    notes: '',
    calculatedSunHours: 7.5,
    plantings: [
      {
        id: 'pl-tomat-1',
        bedId: 'bed_greenhouse',
        plantId: 'tomat',
        plantName: 'Tomat',
        plantIcon: '🍅',
        gridX: 0,
        gridY: 0,
        year: 2026,
        dateAdded: '2026-05-02'
      }
    ]
  }
];

const TEST_WEATHER: WeatherInfo = {
  locationName: 'Tallinn',
  lat: 59.43,
  lng: 24.75,
  timezone: 'Europe/Tallinn',
  temperature: 15,
  tempMax: 18,
  tempMin: 6,
  relativeHumidity: 60,
  precipitation: 0,
  windSpeed: 3.2,
  weatherDescription: 'Clear',
  icon: '☀️',
  alerts: [],
  tips: [],
  isLive: true,
  lastUpdated: '09:00',
  source: 'live',
  frostRiskDaysCount: 0,
  lowestUpcomingNightTemp: 6,
  dailyForecast: [
    {
      date: '2026-05-15',
      dayName: 'Fri',
      tempMin: 6,
      tempMax: 18,
      weatherCode: 1,
      weatherDescription: 'Clear',
      icon: '☀️',
      precipitationSum: 0,
      frostRisk: 'none'
    }
  ]
};

let mockTasks: Task[] = [];

const mockGardenContext = {
  beds: TEST_BEDS,
  plants: TEST_PLANTS,
  tasks: mockTasks,
  journal: [],
  weather: TEST_WEATHER,
  microclimateProfile: { samplesCount: 0, averageNightOffset: 0 },
  isWeatherLoading: false,
  refreshWeather: vi.fn(),
  language: 'et' as 'et' | 'en',
  settings: {
    locationName: 'Tallinn',
    lat: 59.43,
    lng: 24.75,
    springFrostDate: '05-20',
    autumnFrostDate: '09-30',
    yardWidthM: 20,
    yardLengthM: 30,
    northAngle: 0,
    themeMode: 'light' as const,
    soilType: 'loam',
    advancedMode: false
  },
  updateSettings: vi.fn(),
  addTask: vi.fn((title: string, dueDate: string, category: Task['category'], meta?: Partial<Task>) => {
    const nextTask: Task = {
      id: `task-${mockTasks.length + 1}`,
      title,
      dueDate,
      category,
      completed: false,
      createdAt: '2026-05-15T09:00:00Z',
      ...meta
    };
    mockTasks = [...mockTasks, nextTask];
    mockGardenContext.tasks = mockTasks;
  }),
  addTasksBatch: vi.fn(),
  toggleTask: vi.fn(),
  deleteTask: vi.fn(),
  rescheduleTask: vi.fn(),
  removeTasksByIds: vi.fn(),
  completeTasksBatch: vi.fn(),
  deferTasksBatch: vi.fn(),
  restoreTasksSnapshot: vi.fn(),
  t: (key: string) => key
};

vi.mock('../../context/GardenContext', () => ({
  useGarden: () => mockGardenContext
}));

describe('Round 16: Plant Library & Sowing Calendar Calm Usability Polish', () => {
  beforeEach(() => {
    mockTasks = [];
    mockGardenContext.tasks = mockTasks;
    mockGardenContext.language = 'et';
    mockGardenContext.addTask.mockClear();
  });

  it('calculates deterministic monthly sowing, planting, and harvest summaries in seasonalActivityEngine', () => {
    const timelines = TEST_PLANTS.map((p) => PlantingCalendar.calculateTimeline(p, '05-20', 2026, 'none'));

    // Tomato indoor start is 8 weeks before May 20 -> March 25
    const tomatoMarch = getMonthlyPlantActivity(timelines[0], 3);
    expect(tomatoMarch.isIndoorSow).toBe(true);
    expect(tomatoMarch.isSowOrPlantNow).toBe(true);

    // Radish outdoor start is 3 weeks before May 20 -> April 29, harvest ~30d later (May 29)
    const radishMay = getMonthlyPlantActivity(timelines[3], 5);
    expect(radishMay.isHarvest).toBe(true);
    expect(radishMay.isActiveAny).toBe(true);

    // Summary in May includes outdoor/greenhouse planting & early radish harvest
    const maySummary = summarizeMonthlyCalendarActivity(timelines, 5);
    expect(maySummary.targetMonth).toBe(5);
    expect(maySummary.outdoorCount).toBeGreaterThanOrEqual(2);
    expect(maySummary.totalActiveCount).toBeGreaterThanOrEqual(2);

    // Easy Nordic crop helper
    expect(isEasyNordicCrop(TEST_PLANTS[2])).toBe(true); // Garlic
    expect(isEasyNordicCrop(TEST_PLANTS[3])).toBe(true); // Radish
    expect(isEasyNordicCrop(TEST_PLANTS[0])).toBe(false); // Tomato (high water)

    // Bilingual short sowing window formatting
    expect(formatShortPlantSowingWindow(timelines[0], 'et')).toContain('Ettekülv');
    expect(formatShortPlantSowingWindow(timelines[0], 'en')).toContain('Indoor');
  });

  it('supports Estonian diacritic-insensitive search, 1-tap intent filters, and bed-presence PlantCards with zero axe violations', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <PlantsCatalogScreen onSelectPlant={vi.fn()} onOpenAddCustomPlant={vi.fn()} />
    );

    // PlantCard shows bed presence for Tomat and sowing window for Kõrvits
    expect(screen.getByTestId('plant_card_context_tomat')).toHaveTextContent('Peenras: Kasvuhoone 1 · 1');
    expect(screen.getByTestId('plant_card_context_korvits')).toHaveTextContent(/Ettekülv/i);

    // Diacritic-insensitive search ("korvits" matches "Kõrvits", "kuuslauk" matches "Küüslauk")
    const searchInput = screen.getByTestId('plant_search_field');
    await user.type(searchInput, 'korvits');
    expect(screen.getByTestId('plant_card_korvits')).toBeInTheDocument();
    expect(screen.queryByTestId('plant_card_tomat')).toBeNull();

    // Clear button has >=44px touch target and clears query
    const clearBtn = screen.getByTestId('plant_search_clear_btn');
    expect(clearBtn.className).toContain('min-h-[44px]');
    expect(clearBtn.className).toContain('min-w-[44px]');
    await user.click(clearBtn);
    expect(screen.getByTestId('plant_card_tomat')).toBeInTheDocument();

    // 1-tap "In my garden" intent filter narrows to planted crops
    await user.click(screen.getByTestId('plant_intent_in_garden'));
    expect(screen.getByTestId('plant_card_tomat')).toBeInTheDocument();
    expect(screen.queryByTestId('plant_card_korvits')).toBeNull();

    // 1-tap "Easy to grow" intent filter narrows to low/medium water fast crops
    await user.click(screen.getByTestId('plant_intent_easy'));
    expect(screen.getByTestId('plant_card_kuuslauk')).toBeInTheDocument();
    expect(screen.getByTestId('plant_card_redis')).toBeInTheDocument();
    expect(screen.queryByTestId('plant_card_tomat')).toBeNull();

    await user.click(screen.getByTestId('plant_intent_all'));

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('renders Active This Month focus strip, touch-safe Gantt Schedule button, and 1-tap scheduling from zero-pill Cards view', async () => {
    const user = userEvent.setup();
    mockGardenContext.language = 'en';

    const { container, rerender } = render(<CalendarScreen />);

    // Active This Month strip renders tabular counts and window filter buttons
    const focusStrip = screen.getByTestId('calendar_monthly_focus_strip');
    expect(focusStrip).toHaveTextContent(/Active in/i);
    expect(focusStrip).toHaveTextContent(/Indoor start/i);

    const thisMonthBtn = screen.getByTestId('calendar_window_this_month');
    expect(thisMonthBtn.className).toContain('min-h-[44px]');
    await user.click(thisMonthBtn);
    expect(thisMonthBtn).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByTestId('calendar_window_all'));
    expect(screen.getByTestId('calendar_window_all')).toHaveAttribute('aria-pressed', 'true');

    // Gantt Schedule button meets 44px touch ergonomics
    const ganttScheduleBtn = screen.getByTestId('gantt_schedule_btn_tomat');
    expect(ganttScheduleBtn.className).toContain('min-h-[44px]');

    // Diacritic-insensitive search in Calendar ("kuuslauk" matches "Küüslauk" / "Garlic")
    const calSearch = screen.getByTestId('calendar_search_input');
    await user.type(calSearch, 'kuuslauk');
    expect(screen.getByTestId('gantt_schedule_btn_kuuslauk')).toBeInTheDocument();
    expect(screen.queryByTestId('gantt_schedule_btn_tomat')).toBeNull();

    await user.click(screen.getByTestId('calendar_search_clear_btn'));
    expect(screen.getByTestId('gantt_schedule_btn_tomat')).toBeInTheDocument();

    const ganttAxe = await axe(container);
    expect(ganttAxe.violations).toHaveLength(0);

    // Switch to Cards view and schedule directly from a card
    await user.click(screen.getByTestId('calendar_tab_cards'));
    const cardsView = screen.getByTestId('calendar_cards_view');
    expect(cardsView).toBeInTheDocument();
    expect(cardsView.textContent).not.toContain('🟢');
    expect(cardsView.textContent).not.toContain('⚠️');

    const cardScheduleBtn = screen.getByTestId('card_schedule_btn_redis');
    expect(cardScheduleBtn.className).toContain('min-h-[44px]');
    await user.click(cardScheduleBtn);
    expect(mockGardenContext.addTask).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('gantt_schedule_notice')).toBeInTheDocument();

    // Schedule remaining milestones for radish and verify button transitions to Added & disabled
    rerender(<CalendarScreen />);
    let safety = 0;
    while (!screen.getByTestId('card_schedule_btn_redis').hasAttribute('disabled') && safety < 5) {
      await user.click(screen.getByTestId('card_schedule_btn_redis'));
      rerender(<CalendarScreen />);
      safety += 1;
    }
    expect(screen.getByTestId('card_schedule_btn_redis')).toHaveTextContent('Added');
    expect(screen.getByTestId('card_schedule_btn_redis')).toBeDisabled();

    const cardsAxe = await axe(container);
    expect(cardsAxe.violations).toHaveLength(0);
  });
});
