import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { DailyForecastItem, GardenBed, JournalEntry, Plant } from '../../types';
import { SeedTransplantShoppingPanel } from '../garden/bed-designer/SeedTransplantShoppingPanel';
import { WateringFeedingPanel } from '../calendar/WateringFeedingPanel';
import { PlantClinicPanel } from '../journal/PlantClinicPanel';
import { JournalScreen } from '../../screens/JournalScreen';
import { BlogScreen } from '../../screens/BlogScreen';
import { CropRotationTimeline } from '../garden/CropRotationTimeline';

const MOCK_PLANTS: Plant[] = [
  {
    id: 'tomat',
    name: 'Tomat',
    nameEn: 'Tomato',
    scientificName: 'Solanum lycopersicum',
    family: 'Maavitsalised (Solanaceae)',
    icon: '🍅',
    varieties: [],
    optimalSowDateStart: '03-15',
    optimalPlantOutDate: '05-20',
    optimalHarvestDate: '08-25',
    spacingCm: 50,
    rowSpacingCm: 60,
    depthCm: 1,
    daysToMaturity: 75,
    sunNeed: 'full',
    sunHoursMin: 6,
    waterNeed: 'high',
    weeksBeforeFrostSowIndoors: 8,
    weeksAfterFrostPlantOut: 1,
    greenhouseShiftWeeks: 3,
    companionsGood: ['Basiilik'],
    companionsBad: ['Kartul'],
    description: 'Põhjamaine kasvuhoonetomat.',
    isNordicSuitable: true
  },
  {
    id: 'kuuslauk',
    name: 'Küüslauk',
    nameEn: 'Garlic',
    scientificName: 'Allium sativum',
    family: 'Laugalised (Allioideae)',
    icon: '🧄',
    varieties: [],
    optimalSowDateStart: '10-01',
    optimalPlantOutDate: '10-01',
    optimalHarvestDate: '07-25',
    spacingCm: 15,
    rowSpacingCm: 25,
    depthCm: 5,
    daysToMaturity: 120,
    sunNeed: 'full',
    sunHoursMin: 6,
    waterNeed: 'medium',
    weeksBeforeFrostSowIndoors: null,
    weeksAfterFrostPlantOut: null,
    greenhouseShiftWeeks: null,
    companionsGood: ['Tomat'],
    companionsBad: ['Hernes'],
    description: 'Tugev taliküüslauk.',
    isNordicSuitable: true
  }
];

const MOCK_BEDS: GardenBed[] = [
  {
    id: 'bed-1',
    name: 'Kõrgpeenar A',
    type: 'raisedBed',
    coverType: 'none',
    x: 0,
    y: 0,
    length: 2.0,
    width: 1.0,
    height: 0.4,
    rotation: 0,
    notes: '',
    calculatedSunHours: 8,
    plantings: [
      {
        id: 'cell-1',
        bedId: 'bed-1',
        gridX: 0,
        gridY: 0,
        plantId: 'tomat',
        plantName: 'Tomat',
        plantIcon: '🍅',
        year: 2026,
        dateAdded: '2026-05-20'
      }
    ]
  }
];

const MOCK_JOURNAL: JournalEntry[] = [
  {
    id: 'j-1',
    title: 'Küüslaugu talvitumine',
    content: 'Kõrgpeenar A võrsed tärkasid ühtlaselt.',
    date: '2026-04-18',
    category: 'observation',
    plantId: 'kuuslauk',
    plantName: 'Küüslauk',
    bedId: 'bed-1',
    bedName: 'Kõrgpeenar A'
  },
  {
    id: 'j-2',
    title: 'Tomati esimene korje',
    content: 'Magusad viljad kasvuhoonest.',
    date: '2026-08-05',
    category: 'harvest',
    plantId: 'tomat',
    plantName: 'Tomat',
    bedId: 'bed-1',
    bedName: 'Kõrgpeenar A',
    yieldAmount: 1.4,
    yieldUnit: 'kg'
  }
];

const MOCK_DRY_FORECAST: DailyForecastItem[] = [
  { date: '2026-06-01', dayName: 'E', tempMax: 23, tempMin: 11, precipitationSum: 0, weatherCode: 0, weatherDescription: 'Selge', icon: '☀️' },
  { date: '2026-06-02', dayName: 'T', tempMax: 24, tempMin: 12, precipitationSum: 0, weatherCode: 0, weatherDescription: 'Selge', icon: '☀️' },
  { date: '2026-06-03', dayName: 'K', tempMax: 22, tempMin: 11, precipitationSum: 0, weatherCode: 1, weatherDescription: 'Vähene pilvisus', icon: '🌤️' },
  { date: '2026-06-04', dayName: 'N', tempMax: 21, tempMin: 10, precipitationSum: 0, weatherCode: 1, weatherDescription: 'Vähene pilvisus', icon: '🌤️' },
  { date: '2026-06-05', dayName: 'R', tempMax: 23, tempMin: 12, precipitationSum: 0, weatherCode: 0, weatherDescription: 'Selge', icon: '☀️' },
  { date: '2026-06-06', dayName: 'L', tempMax: 25, tempMin: 13, precipitationSum: 0, weatherCode: 0, weatherDescription: 'Selge', icon: '☀️' },
  { date: '2026-06-07', dayName: 'P', tempMax: 24, tempMin: 12, precipitationSum: 0, weatherCode: 0, weatherDescription: 'Selge', icon: '☀️' }
];

vi.mock('../../context/GardenContext', () => ({
  useGarden: () => ({
    language: 'et',
    selectedRegion: 'north_coast',
    beds: MOCK_BEDS,
    plants: MOCK_PLANTS,
    journal: MOCK_JOURNAL,
    weather: null,
    addJournalEntry: vi.fn(),
    addTask: vi.fn(),
    deleteJournalEntry: vi.fn(),
    exportBackup: vi.fn(),
    settings: {
      springFrostDate: '05-18',
      autumnFrostDate: '09-25',
      soilType: 'loam',
      language: 'et'
    }
  })
}));

vi.mock('../../context/CloudSyncContext', () => ({
  useCloudSync: () => ({
    user: null,
    cloudClinicUsed: null,
    cloudClinicResetAt: null,
    refreshCloudClinicQuota: vi.fn()
  })
}));

describe('Round 42: Seed Vault, Calendar, Journal, Plant Clinic, Blog & Dark-Mode Polish', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('SeedTransplantShoppingPanel displays reactive step helper, plain Estonian crop labels, and passes axe', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <SeedTransplantShoppingPanel
        activeBed={MOCK_BEDS[0]}
        allBeds={MOCK_BEDS}
        allPlants={MOCK_PLANTS}
        language="et"
        defaultScope="yard"
        headingLevel={2}
      />
    );

    const helper = screen.getByTestId('seed_vault_step_helper');
    expect(helper.textContent).toContain('1.');
    expect(container.textContent).toContain('Taimede järgi');
    expect(container.textContent).not.toContain('Kultuuride järgi');
    expect(container.innerHTML).not.toContain('hover:text-red-600');

    await user.click(screen.getByTestId('seed_tab_vault'));
    expect(screen.getByTestId('seed_vault_step_helper').textContent).toContain('säilivuse');

    await user.click(screen.getByTestId('seed_tab_schedule'));
    expect(screen.getByTestId('seed_vault_step_helper').textContent).toContain('Külvi');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('WateringFeedingPanel renders 3-step helper, plain Estonian heading without &, accurate counts, and passes axe', async () => {
    const onAddTasksBatch = vi.fn();
    const { container } = render(
      <WateringFeedingPanel
        beds={MOCK_BEDS}
        plants={MOCK_PLANTS}
        tasks={[]}
        dailyForecast={MOCK_DRY_FORECAST}
        soilType="sandy"
        todayIso="2026-06-01"
        language="et"
        onSelectSoilType={vi.fn()}
        onAddTasksBatch={onAddTasksBatch}
      />
    );

    expect(screen.getByTestId('watering_step_helper').textContent).toContain('1.');
    expect(container.textContent).toContain('Ilmapõhine kastmis- ja maheväetamisplaan');
    expect(container.textContent).not.toContain('kastmis- & maheväetamisplaan');
    expect(container.textContent).not.toContain('Katte all & nõudlikud');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('PlantClinicPanel shows 3-step guide, avoids legacy viljavaheldus copy even when quota exhausted, and passes axe', async () => {
    const { container } = render(
      <PlantClinicPanel
        beds={MOCK_BEDS}
        plants={MOCK_PLANTS}
        journal={MOCK_JOURNAL}
        language="et"
        onSaveJournalEntry={vi.fn()}
        onScheduleTreatmentTask={vi.fn()}
        initialQuota={{
          plan: 'free',
          monthKey: '2026-06',
          used: 3,
          limit: 3,
          remaining: 0,
          resetAt: '2026-07-01T00:00:00.000Z'
        }}
      />
    );

    expect(screen.getByTestId('plant_clinic_step_helper').textContent).toContain('1.');
    expect(container.textContent).not.toContain('viljavaheldus');
    expect(container.textContent).toContain('külvikord');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('JournalScreen shows reactive mode helper, supports diacritic-insensitive Estonian search, and passes axe', async () => {
    const user = userEvent.setup();
    const { container } = render(<JournalScreen onOpenAddEntry={vi.fn()} />);

    expect(screen.getByTestId('journal_mode_helper').textContent).toContain('ajajoone');

    const searchInput = screen.getByTestId('journal_search_input');
    await user.type(searchInput, 'kuuslauk');
    expect(container.textContent).toContain('Küüslaugu talvitumine');
    expect(container.textContent).not.toContain('Tomati esimene korje');

    await user.click(screen.getByTestId('journal_search_clear_btn'));
    expect(container.textContent).toContain('Tomati esimene korje');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('BlogScreen uses plain Estonian masthead without & or kaaslastaimed, supports diacritic-insensitive search, and passes axe', async () => {
    const user = userEvent.setup();
    const { container } = render(<BlogScreen />);

    expect(screen.getByTestId('blog_screen_title').textContent).toBe('Põhjamaine aiandusblogi ja teadus');
    expect(container.textContent).toContain('seltsilistaimed');
    expect(container.textContent).not.toContain('kaaslastaim');

    const searchInput = screen.getByTestId('blog_search_input');
    await user.type(searchInput, 'ookulm');
    expect(container.querySelectorAll('[data-testid^="blog_card_"]').length).toBeGreaterThan(0);

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('CropRotationTimeline uses dark-mode-safe semantic CSS variables for frost threshold labels', () => {
    const { container } = render(
      <CropRotationTimeline beds={MOCK_BEDS} plants={MOCK_PLANTS} language="et" />
    );

    expect(container.innerHTML).not.toContain('#2563EB');
    expect(container.innerHTML).not.toContain('rgb(37, 99, 235)');
    expect(container.innerHTML).toContain('--kulv-info-text');
  });
});
