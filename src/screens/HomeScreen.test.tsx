import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HomeScreen } from './HomeScreen';
import type { Plant, GardenBed, Task } from '../types';

const mockPlants: Plant[] = [
  {
    id: 'carrot',
    name: 'Porgand',
    nameEn: 'Carrot',
    scientificName: 'Daucus carota',
    family: 'Sarikalised',
    icon: '🥕',
    varieties: ['Nantes'],
    optimalSowDateStart: '04-15',
    optimalPlantOutDate: '05-01',
    optimalHarvestDate: '08-15',
    spacingCm: 5,
    rowSpacingCm: 20,
    depthCm: 2,
    daysToMaturity: 75,
    daysToHarvest: 75,
    sunNeed: 'full',
    sunHoursMin: 6,
    waterNeed: 'medium',
    weeksBeforeFrostSowIndoors: null,
    weeksAfterFrostPlantOut: null,
    greenhouseShiftWeeks: null,
    companionsGood: [],
    companionsBad: [],
    description: 'Porgand',
    isNordicSuitable: true
  }
];

const mockBeds: GardenBed[] = [
  {
    id: 'bed-1',
    name: 'Peenar 1',
    type: 'raisedBed',
    x: 0,
    y: 0,
    width: 1.2,
    length: 2.4,
    height: 0.4,
    rotation: 0,
    coverType: 'none',
    notes: '',
    calculatedSunHours: 6,
    plantings: [
      {
        id: 'p1',
        bedId: 'bed-1',
        plantId: 'carrot',
        plantName: 'Porgand',
        plantIcon: '🥕',
        gridX: 0,
        gridY: 0,
        year: 2026,
        dateAdded: '2026-05-01'
      }
    ]
  }
];

const mockTasks: Task[] = [
  {
    id: 'task-1',
    title: 'Kasta tomateid',
    dueDate: '2026-10-27',
    completed: false,
    category: 'water',
    createdAt: '2026-10-27'
  }
];

vi.mock('../context/GardenContext', () => ({
  useGarden: () => ({
    weather: {
      locationName: 'Tartu',
      lat: 58.37,
      lng: 26.72,
      temperature: 14,
      tempMax: 16,
      tempMin: 8,
      precipitation: 0.2,
      windSpeed: 4.5,
      weatherDescription: 'Mõõdukas vihm',
      icon: '🌧️',
      alerts: [],
      tips: [],
      dailyForecast: [
        {
          date: '2026-10-27',
          dayName: 'Täna',
          tempMax: 16,
          tempMin: 8,
          weatherCode: 61,
          weatherDescription: 'Vihm',
          icon: '🌧️',
          precipitationSum: 1.2
        }
      ]
    },
    tasks: mockTasks,
    beds: mockBeds,
    plants: mockPlants,
    language: 'et',
    toggleTask: vi.fn(),
    deleteTask: vi.fn(),
    isWeatherLoading: false,
    refreshWeather: vi.fn(),
    quickWaterAllPlants: () => ({ message: '1 taim kastetud' })
  })
}));

describe('HomeScreen Component', () => {
  it('renders calm 2-block default layout with compact weather bar, Today focus tasks, and quiet collapsed More drawer', async () => {
    const user = userEvent.setup();
    render(
      <HomeScreen
        onNavigateToGarden={() => {}}
        onNavigateToPlants={() => {}}
        onNavigateToJournal={() => {}}
        onNavigateToCalendar={() => {}}
        onOpenAddTask={() => {}}
        onOpenAddJournal={() => {}}
        onOpenSoilRecipes={() => {}}
      />
    );

    expect(screen.getByText('Tere tulemast aeda!')).toBeInTheDocument();
    expect(screen.getByTestId('home_regional_weather_strip')).toBeInTheDocument();
    expect(screen.getByTestId('home_weather_expand_toggle')).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByText('Tänane fookus')).toBeInTheDocument();
    expect(screen.getByText('Kasta tomateid')).toBeInTheDocument();

    // Secondary garden panels stay tucked inside the quiet bottom More drawer by default
    const moreToggle = screen.getByTestId('home_more_drawer_toggle');
    expect(moreToggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByTestId('quick_actions_section')).not.toBeInTheDocument();

    // Opening More reveals Overview & Quick Care and Sowing & Season tabs
    await user.click(moreToggle);
    expect(moreToggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByTestId('quick_actions_section')).toBeInTheDocument();
    expect(screen.getByTestId('quick_action_water_plants')).toBeInTheDocument();
    expect(screen.getByTestId('quick_action_check_calendar')).toBeInTheDocument();
    expect(screen.getByTestId('home_live_yard_minimap')).toBeInTheDocument();

    await user.click(screen.getByTestId('home_more_tab_season'));
    const sowingsList = screen.getByTestId('home_upcoming_sowings_list');
    expect(sowingsList).toHaveAttribute('data-live-schedule', 'true');
    expect(sowingsList).toHaveTextContent('Peenar 1');
  });

  it('triggers quick water toast and action correctly inside the bottom More drawer', async () => {
    const user = userEvent.setup();
    render(
      <HomeScreen
        onNavigateToGarden={() => {}}
        onNavigateToPlants={() => {}}
        onNavigateToJournal={() => {}}
        onNavigateToCalendar={() => {}}
        onOpenAddTask={() => {}}
        onOpenAddJournal={() => {}}
        onOpenSoilRecipes={() => {}}
      />
    );

    await user.click(screen.getByTestId('home_more_drawer_toggle'));
    const waterBtn = screen.getByTestId('quick_action_water_plants');
    await user.click(waterBtn);

    expect(screen.getByText('Taimed märgitud kastetuks')).toBeInTheDocument();
    expect(screen.getByText('1 taim kastetud')).toBeInTheDocument();
  });

  it('shows gentle daily progress bar and calm completion feedback when checking off a task', async () => {
    const user = userEvent.setup();
    render(
      <HomeScreen
        onNavigateToGarden={() => {}}
        onNavigateToPlants={() => {}}
        onNavigateToJournal={() => {}}
        onNavigateToCalendar={() => {}}
        onOpenAddTask={() => {}}
        onOpenAddJournal={() => {}}
        onOpenSoilRecipes={() => {}}
      />
    );

    const progressBar = screen.getByTestId('home_daily_progress_bar');
    expect(progressBar).toHaveAttribute('aria-valuenow', '0');
    expect(progressBar).toHaveAttribute('aria-valuemax', '1');
    expect(screen.getByTestId('home_daily_progress_ratio')).toHaveTextContent('0 / 1 tehtud');

    await user.click(screen.getByTestId('task_checkbox_task-1'));
    expect(screen.getByTestId('home_calm_feedback_toast')).toBeInTheDocument();
    expect(screen.getByText('Kõik tänased tööd on tehtud')).toBeInTheDocument();
  });

  it('keeps deep-dive climate, notes, and tools inside the quiet bottom More drawer and opens on tab selection', async () => {
    const user = userEvent.setup();
    render(
      <HomeScreen
        onNavigateToGarden={() => {}}
        onNavigateToPlants={() => {}}
        onNavigateToJournal={() => {}}
        onNavigateToCalendar={() => {}}
        onOpenAddTask={() => {}}
        onOpenAddJournal={() => {}}
        onOpenSoilRecipes={() => {}}
      />
    );

    const moreToggle = screen.getByTestId('home_more_drawer_toggle');
    expect(moreToggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByTestId('quick_action_soil_recipes')).not.toBeInTheDocument();

    await user.click(moreToggle);
    await user.click(screen.getByTestId('home_more_tab_tools'));

    const toggleBtn = await screen.findByTestId('home_deep_dive_toggle_btn', undefined, {
      timeout: 5000
    });
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');

    await user.click(screen.getByTestId('home_deep_dive_tab_tools'));
    expect(screen.getByTestId('quick_action_soil_recipes')).toBeInTheDocument();

    await user.click(screen.getByTestId('home_deep_dive_tab_journal'));
    expect(screen.getByText('Hiljutised aiamärkmed')).toBeInTheDocument();

    await user.click(moreToggle);
    expect(moreToggle).toHaveAttribute('aria-expanded', 'false');
  });

  it('passes axe accessibility checks without violations', async () => {
    const { axe } = await import('vitest-axe');
    const { container } = render(
      <HomeScreen
        onNavigateToGarden={() => {}}
        onNavigateToPlants={() => {}}
        onNavigateToJournal={() => {}}
        onNavigateToCalendar={() => {}}
        onOpenAddTask={() => {}}
        onOpenAddJournal={() => {}}
        onOpenSoilRecipes={() => {}}
      />
    );

    expect(await axe(container)).toHaveNoViolations();
  });
});
