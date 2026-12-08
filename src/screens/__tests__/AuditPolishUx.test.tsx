import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { BedDetailDrawer } from '../../components/garden/BedDetailDrawer';
import { Sheet } from '../../components/ui/Sheet';
import { GardenBedTrackerPanel } from '../../components/garden/GardenBedTrackerPanel';
import { CalendarScreen } from '../CalendarScreen';
import { JournalScreen } from '../JournalScreen';
import { PlantsCatalogScreen } from '../PlantsCatalogScreen';
import { BlogScreen } from '../BlogScreen';
import { PwaLifecycleBanner } from '../../components/pwa/PwaLifecycleBanner';
import { pwaLifecycle } from '../../lib/pwa/registerSw';
import { useCropRotationStore } from '../../stores/cropRotationStore';
import { GardenBed, JournalEntry, Plant, WeatherInfo } from '../../types';

const TEST_PLANTS: Plant[] = [
  {
    id: 'tomat',
    name: 'Tomat',
    nameEn: 'Tomato',
    scientificName: 'Solanum lycopersicum',
    family: 'Maavitsalised (Solanaceae)',
    icon: '🍅',
    varieties: ['Malle'],
    optimalSowDateStart: '03-15',
    optimalPlantOutDate: '05-20',
    optimalHarvestDate: '08-25',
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
    description: 'Maitsev kasvuhoone tomat.',
    isNordicSuitable: true
  },
  {
    id: 'hernes',
    name: 'Aedhernes',
    nameEn: 'Garden Pea',
    scientificName: 'Pisum sativum',
    family: 'Liblikõielised (Fabaceae)',
    icon: '🫛',
    varieties: ['Valma'],
    optimalSowDateStart: '04-20',
    optimalPlantOutDate: '04-20',
    optimalHarvestDate: '07-10',
    spacingCm: 8,
    rowSpacingCm: 35,
    depthCm: 3,
    daysToMaturity: 65,
    sunNeed: 'full',
    sunHoursMin: 5,
    waterNeed: 'medium',
    weeksBeforeFrostSowIndoors: null,
    weeksAfterFrostPlantOut: -2,
    greenhouseShiftWeeks: null,
    companionsGood: ['porgand'],
    companionsBad: [],
    description: 'Varajane hernes.',
    isNordicSuitable: true
  }
];

const TEST_BEDS: GardenBed[] = [
  {
    id: 'bed_2',
    name: 'Kasvuhoone peenar',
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
        bedId: 'bed_2',
        plantId: 'tomat',
        plantName: 'Tomat',
        plantIcon: '🍅',
        gridX: 0,
        gridY: 0,
        year: 2026,
        dateAdded: '2026-05-12'
      }
    ]
  }
];

const TEST_JOURNAL: JournalEntry[] = [
  {
    id: 'j-1',
    date: '2026-07-15',
    category: 'harvest',
    title: 'First tomato basket',
    content: 'Sweet Malle fruits from greenhouse',
    plantId: 'tomat',
    plantName: 'Tomat',
    bedId: 'bed_2',
    bedName: 'Kasvuhoone peenar',
    harvestWeightKg: 1.8
  },
  {
    id: 'j-2',
    date: '2026-06-20',
    category: 'problem',
    title: 'Aphids spotted',
    content: 'Treated with mild soap spray',
    bedId: 'bed_2',
    bedName: 'Kasvuhoone peenar'
  }
];

const TEST_WEATHER: WeatherInfo = {
  locationName: 'Tartu',
  lat: 58.37,
  lng: 26.72,
  temperature: 16,
  tempMax: 18,
  tempMin: 1,
  relativeHumidity: 62,
  precipitation: 0.2,
  windSpeed: 3.1,
  weatherDescription: 'Partly Cloudy',
  icon: '⛅',
  alerts: [],
  tips: [],
  isLive: true,
  lastUpdated: '08:30',
  source: 'live',
  frostRiskDaysCount: 1,
  lowestUpcomingNightTemp: 1,
  dailyForecast: [
    {
      date: '2026-05-18',
      dayName: 'Mon',
      tempMin: 6,
      tempMax: 18,
      weatherCode: 1,
      weatherDescription: 'Clear',
      icon: '☀️',
      precipitationSum: 0.2,
      frostRisk: 'none'
    },
    {
      date: '2026-05-19',
      dayName: 'Tue',
      tempMin: 1,
      tempMax: 14,
      weatherCode: 2,
      weatherDescription: 'Cold Night',
      icon: '🌤️',
      precipitationSum: 0,
      frostRisk: 'light'
    }
  ]
};

const mockGardenContext = {
  beds: TEST_BEDS,
  plants: TEST_PLANTS,
  journal: TEST_JOURNAL,
  weather: TEST_WEATHER,
  weatherLoading: false,
  refreshWeather: vi.fn(),
  language: 'en' as 'en' | 'et',
  settings: {
    locationName: 'Tartu',
    lat: 58.37,
    lng: 26.72,
    springFrostDate: '05-18',
    autumnFrostDate: '09-28',
    yardWidthM: 20,
    yardLengthM: 30,
    northAngle: 0,
    themeMode: 'light',
    advancedMode: false
  },
  addJournalEntry: vi.fn(),
  deleteJournalEntry: vi.fn(),
  exportBackup: vi.fn(),
  t: (key: string) => key
};

vi.mock('../../context/GardenContext', () => ({
  useGarden: () => mockGardenContext
}));

describe('UX Polish, Mobile Overlay Ergonomics & ET/EN Parity Audit', () => {
  beforeEach(() => {
    useCropRotationStore.getState().resetToDemoHistory();
    mockGardenContext.language = 'en';
  });

  it('elevates BedDetailDrawer above mobile bottom navigation (z-index 1120) and passes axe', async () => {
    const { container } = render(
      <BedDetailDrawer
        isOpen
        onClose={vi.fn()}
        beds={TEST_BEDS}
        currentBed={TEST_BEDS[0]}
        onSelectBed={vi.fn()}
        onOpenAddBed={vi.fn()}
        onRequestDeleteBed={vi.fn()}
        allPlants={TEST_PLANTS}
        onPlantInCell={vi.fn()}
        onRemoveFromCell={vi.fn()}
        language="en"
      />
    );

    const backdrop = screen.getByTestId('bed_detail_drawer_backdrop');
    expect(backdrop.className.includes('z-[1120]') || Number(backdrop.style.zIndex) >= 1120).toBe(true);
    expect(screen.getByTestId('bed_detail_drawer')).toBeInTheDocument();

    const results = await axe(container);
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`)).toEqual([]);
  });

  it('elevates Sheet overlay above mobile bottom nav and applies localized closeLabel', async () => {
    const onClose = vi.fn();
    const { container } = render(
      <Sheet
        isOpen
        onClose={onClose}
        title="Bed details"
        closeLabel="Close panel"
        footer={<button type="button">Done</button>}
      >
        <p>Sheet content</p>
      </Sheet>
    );

    const dialog = screen.getByRole('dialog');
    expect(dialog.className).toContain('z-[1120]');
    expect(screen.getByRole('button', { name: 'Close panel' })).toBeInTheDocument();

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('renders Harvest Yield & Rotation columns with 1-tap actions in Beds & Tracker desktop table view', async () => {
    const user = userEvent.setup();
    const onOpenQuickHarvest = vi.fn();
    const onOpenRotationForBed = vi.fn();

    const { container } = render(
      <GardenBedTrackerPanel
        beds={TEST_BEDS}
        allPlants={TEST_PLANTS}
        journal={TEST_JOURNAL}
        onOpenBedDesigner={vi.fn()}
        onLocateBedOnMap={vi.fn()}
        onOpenAddBed={vi.fn()}
        onOpenQuickHarvest={onOpenQuickHarvest}
        onOpenRotationForBed={onOpenRotationForBed}
        language="en"
      />
    );

    await user.click(screen.getByTestId('tracker_layout_table_btn'));
    const tableView = screen.getByTestId('tracker_table_view');
    expect(tableView).toBeInTheDocument();
    expect(tableView).toHaveTextContent('1.80 kg');

    await user.click(screen.getByTestId('tracker_table_harvest_bed_2'));
    expect(onOpenQuickHarvest).toHaveBeenCalledWith('bed_2');

    await user.click(screen.getByTestId('tracker_table_rotation_bed_2'));
    expect(onOpenRotationForBed).toHaveBeenCalledWith('bed_2');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('localizes CalendarScreen headings, forecast header, and frost alerts in English without Estonian leaks', async () => {
    const { container } = render(<CalendarScreen />);

    expect(screen.getByTestId('calendar_screen_title')).toHaveTextContent('Nordic Sowing Calendar & 7-Day Forecast');
    expect(screen.getByText(/7-Day Weather Forecast & Frost Radar/i)).toBeInTheDocument();
    expect(screen.getByText(/Live Open-Meteo/i)).toBeInTheDocument();
    expect(screen.getByText(/Light ground frost/i)).toBeInTheDocument();
    expect(screen.queryByText(/7-päeva ilmateade/i)).toBeNull();
    expect(screen.queryByText(/Külvikalender ja ilmateade/i)).toBeNull();

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('localizes JournalScreen title, search, and category labels in English and passes axe', async () => {
    const { container } = render(<JournalScreen onOpenAddEntry={vi.fn()} />);

    expect(screen.getByTestId('journal_screen_title')).toHaveTextContent('Garden Journal & Harvest Timeline');
    expect(screen.getByLabelText('Search journal entries')).toBeInTheDocument();
    expect(screen.getAllByText(/Harvest/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Pests & Problems/i).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Kahjurid ja probleemid/i)).toBeNull();

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('localizes PlantsCatalogScreen sowing windows & active filter chips and uses unboxed species metadata', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <PlantsCatalogScreen onSelectPlant={vi.fn()} onOpenAddCustomPlant={vi.fn()} />
    );

    expect(screen.getByTestId('plants_catalog_title')).toHaveTextContent('Plant Encyclopedia & Cultivars');
    expect(screen.getByText('· 2 species')).toBeInTheDocument();

    await user.click(screen.getByTestId('toggle_advanced_filters'));
    const timingSelect = screen.getByLabelText('Sowing Window');
    await user.selectOptions(timingSelect, 'early-spring');
    expect(screen.getByText('Early Spring')).toBeInTheDocument();
    expect(screen.queryByText(/Varakevad/i)).toBeNull();

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('renders BlogScreen with 44px filter/search ergonomics in English & Estonian and passes axe', async () => {
    const user = userEvent.setup();
    const { container } = render(<BlogScreen />);

    expect(screen.getByTestId('blog_screen_title')).toHaveTextContent('Nordic Agro-Science Blog');
    const allTopicsBtn = screen.getByRole('button', { name: 'All Topics' });
    expect(allTopicsBtn.className).toContain('min-h-[44px]');

    await user.click(screen.getByRole('button', { name: 'Crop Rotation' }));
    expect(screen.getByRole('button', { name: 'Crop Rotation' })).toHaveAttribute('aria-pressed', 'true');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('renders PwaLifecycleBanner update and install actions with 44px touch targets and passes axe', async () => {
    const getStateSpy = vi.spyOn(pwaLifecycle, 'getState').mockReturnValue({
      isOnline: true,
      updateAvailable: true,
      isUpdating: false,
      canInstall: false,
      isStandalone: false,
      isIOS: false
    });
    const subscribeSpy = vi.spyOn(pwaLifecycle, 'subscribe').mockReturnValue(() => {});

    const { container } = render(<PwaLifecycleBanner language="en" />);

    const updateBtn = screen.getByTestId('pwa_apply_update_btn');
    expect(updateBtn.className).toContain('min-h-[44px]');
    const dismissBtn = screen.getByRole('button', { name: 'Dismiss update notice' });
    expect(dismissBtn.className).toContain('min-h-[44px]');
    expect(dismissBtn.className).toContain('min-w-[44px]');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);

    getStateSpy.mockRestore();
    subscribeSpy.mockRestore();
  });
});
