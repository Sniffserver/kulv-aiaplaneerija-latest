import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { CalendarScreen } from '../../screens/CalendarScreen';
import { BlogScreen } from '../../screens/BlogScreen';
import { PublicLandingPricingScreen } from '../../screens/PublicLandingPricingScreen';
import {
  DEFAULT_COMFORT_PREFS,
  saveComfortPreferences,
  updateComfortPreferences
} from '../../logic/comfortPreferences';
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
    id: 'porgand',
    name: 'Porgand',
    nameEn: 'Carrot',
    scientificName: 'Daucus carota',
    family: 'Sarikalised (Apiaceae)',
    icon: '🥕',
    varieties: ['Nantes'],
    optimalSowDateStart: '04-20',
    optimalPlantOutDate: '04-25',
    optimalHarvestDate: '07-20',
    spacingCm: 5,
    rowSpacingCm: 25,
    depthCm: 1.5,
    daysToMaturity: 75,
    sunNeed: 'full',
    sunHoursMin: 5,
    waterNeed: 'medium',
    weeksBeforeFrostSowIndoors: null,
    weeksAfterFrostPlantOut: -3,
    greenhouseShiftWeeks: null,
    companionsGood: ['sibul'],
    companionsBad: ['till'],
    description: 'Magus kevadine porgand.',
    isNordicSuitable: true
  }
];

const TEST_BEDS: GardenBed[] = [
  {
    id: 'bed-greenhouse',
    name: 'Kasvuhoone A',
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
        id: 'pl-1',
        bedId: 'bed-greenhouse',
        plantId: 'tomat',
        plantName: 'Tomat',
        plantIcon: '🍅',
        gridX: 0,
        gridY: 0,
        year: 2026,
        dateAdded: '2026-05-01'
      }
    ]
  }
];

const TEST_WEATHER: WeatherInfo = {
  locationName: 'Tallinn',
  lat: 59.437,
  lng: 24.7536,
  timezone: 'Europe/Tallinn',
  temperature: 15,
  tempMax: 18,
  tempMin: 7,
  relativeHumidity: 62,
  precipitation: 0,
  windSpeed: 3.1,
  weatherDescription: 'Clear',
  icon: '☀️',
  alerts: [],
  tips: [],
  isLive: true,
  lastUpdated: '09:00',
  dailyForecast: [
    {
      date: '2026-05-18',
      dayName: 'Mon',
      tempMax: 18,
      tempMin: 7,
      precipitationSum: 0,
      precipitationProbability: 10,
      weatherCode: 0,
      weatherDescription: 'Clear',
      icon: '☀️'
    }
  ]
};

const mockGardenState = {
  plants: TEST_PLANTS,
  beds: TEST_BEDS,
  tasks: [] as Task[],
  settings: {
    locationName: 'Tallinn',
    lat: 59.437,
    lng: 24.7536,
    springFrostDate: '05-20',
    autumnFrostDate: '10-05',
    themeMode: 'light' as const,
    soilType: 'loam' as const
  },
  weather: TEST_WEATHER,
  microclimateProfile: { averageNightOffset: 0 },
  isWeatherLoading: false,
  refreshWeather: vi.fn(),
  updateSettings: vi.fn(),
  language: 'en' as 'et' | 'en',
  addTask: vi.fn(),
  addTasksBatch: vi.fn(),
  toggleTask: vi.fn(),
  deleteTask: vi.fn(),
  rescheduleTask: vi.fn(),
  removeTasksByIds: vi.fn(),
  completeTasksBatch: vi.fn(),
  deferTasksBatch: vi.fn(),
  restoreTasksSnapshot: vi.fn()
};

vi.mock('../../context/GardenContext', () => ({
  useGarden: () => mockGardenState
}));

vi.mock('../../services/billingClient', async () => {
  const actual = await vi.importActual<typeof import('../../services/billingClient')>(
    '../../services/billingClient'
  );
  return {
    ...actual,
    fetchBillingCatalog: vi.fn().mockResolvedValue(actual.DEFAULT_BILLING_CATALOG)
  };
});

describe('Round 18: Herbarium Extension across Sowing Calendar, Blog, and Public Landing', () => {
  beforeEach(() => {
    window.localStorage.clear();
    saveComfortPreferences({ ...DEFAULT_COMFORT_PREFS });
    mockGardenState.language = 'en';
    vi.clearAllMocks();
  });

  it('CalendarScreen renders Plate V herbarium masthead, spring forecast controls, hides Plate V in Calm Focus, and passes axe', async () => {
    const user = userEvent.setup();
    const { container } = render(<CalendarScreen />);

    await user.click(screen.getByTestId('calendar_secondary_tools_toggle'));
    expect(screen.getByTestId('calendar_herbarium_banner_plate')).toBeInTheDocument();
    expect(screen.getByText('Plate V')).toBeInTheDocument();
    expect(screen.getByTestId('open_sowing_print_dialog_btn').className).toContain('kulv-spring-press');
    expect(screen.getByTestId('calendar_weather_drawer_toggle').className).toContain('kulv-spring-press');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);

    // Calm Focus hides decorative Plate V cleanly
    act(() => {
      updateComfortPreferences({ calmFocusMode: true });
    });
    expect(screen.queryByTestId('calendar_herbarium_banner_plate')).not.toBeInTheDocument();
  });

  it('BlogScreen renders Plate VI almanac masthead, spring cards, hides Plate VI in Calm Focus, and renders reader cleanly with zero axe violations', async () => {
    const user = userEvent.setup();
    const { container } = render(<BlogScreen />);

    expect(screen.getByTestId('blog_herbarium_banner_plate')).toBeInTheDocument();
    expect(screen.getByText('Plate VI')).toBeInTheDocument();
    expect(screen.getByTestId('blog_filter_all').className).toContain('kulv-spring-press');

    const resultsList = await axe(container);
    expect(resultsList.violations).toHaveLength(0);

    // Calm Focus hides Plate VI cleanly
    act(() => {
      updateComfortPreferences({ calmFocusMode: true });
    });
    expect(screen.queryByTestId('blog_herbarium_banner_plate')).not.toBeInTheDocument();

    // Open first article and verify reader surface & tactile controls
    const firstCard = container.querySelector('[data-testid^="blog_card_"]') as HTMLButtonElement;
    expect(firstCard).toBeTruthy();
    expect(firstCard.className).toContain('kulv-spring-card');

    await user.click(firstCard);
    expect(screen.getByTestId('blog_back_btn').className).toContain('kulv-spring-press');
    expect(screen.getByTestId('blog_mode_full').className).toContain('kulv-spring-press');
    expect(screen.getByTestId('blog_full_sections')).toBeInTheDocument();

    const resultsReader = await axe(container);
    expect(resultsReader.violations).toHaveLength(0);
  });

  it('PublicLandingPricingScreen renders Plate VII panorama with fallback, bilingual caption, spring CTAs, and passes axe', async () => {
    const { container, rerender } = render(
      <PublicLandingPricingScreen
        language="en"
        isDarkMode={false}
        onEnterApp={vi.fn()}
        onOpenLegal={vi.fn()}
        onToggleLanguage={vi.fn()}
        onToggleDarkMode={vi.fn()}
      />
    );

    const heroPlate = screen.getByTestId('landing_herbarium_hero_plate');
    expect(heroPlate).toBeInTheDocument();
    expect(screen.getByText('Plate VII')).toBeInTheDocument();
    expect(screen.getByTestId('landing_header_open_app_btn').className).toContain('kulv-spring-press');
    expect(screen.getByTestId('landing_hero_start_free_btn').className).toContain('kulv-spring-press');
    expect(screen.getByTestId('pricing_pro_cta_btn').className).toContain('kulv-spring-press');

    const resultsEn = await axe(container);
    expect(resultsEn.violations).toHaveLength(0);

    // Switch to Estonian and test resilient fallback if hero plate fails to load
    rerender(
      <PublicLandingPricingScreen
        language="et"
        isDarkMode={false}
        onEnterApp={vi.fn()}
        onOpenLegal={vi.fn()}
        onToggleLanguage={vi.fn()}
        onToggleDarkMode={vi.fn()}
      />
    );
    expect(screen.getByText('Tahvel VII')).toBeInTheDocument();

    const img = screen.getByTestId('landing_herbarium_hero_plate').querySelector('img') as HTMLImageElement;
    expect(img).toBeTruthy();
    fireEvent.error(img);
    expect(screen.getByTestId('herbarium_plate_fallback_landingShowcase')).toBeInTheDocument();
  });
});
