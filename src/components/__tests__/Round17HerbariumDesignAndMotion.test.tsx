import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { HerbariumPlateFrame } from '../common/HerbariumPlateFrame';
import { CalmTodayHeader } from '../home/CalmTodayHeader';
import { TaskCard } from '../TaskCard';
import { PlantsCatalogScreen } from '../../screens/PlantsCatalogScreen';
import { JournalScreen } from '../../screens/JournalScreen';
import { DEFAULT_COMFORT_PREFS, saveComfortPreferences, updateComfortPreferences } from '../../logic/comfortPreferences';
import { GardenBed, JournalEntry, Plant, Task } from '../../types';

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
    id: 'till',
    name: 'Till',
    nameEn: 'Dill',
    scientificName: 'Anethum graveolens',
    family: 'Sarikalised (Apiaceae)',
    icon: '🌿',
    varieties: ['Mammut'],
    optimalSowDateStart: '04-20',
    optimalPlantOutDate: '04-25',
    optimalHarvestDate: '06-15',
    spacingCm: 10,
    rowSpacingCm: 20,
    depthCm: 1,
    daysToMaturity: 45,
    sunNeed: 'full',
    sunHoursMin: 5,
    waterNeed: 'medium',
    weeksBeforeFrostSowIndoors: null,
    weeksAfterFrostPlantOut: -2,
    greenhouseShiftWeeks: null,
    companionsGood: ['kurk'],
    companionsBad: ['porgand'],
    description: 'Aromaatne aiatill.',
    isNordicSuitable: true
  }
];

const TEST_BEDS: GardenBed[] = [
  {
    id: 'bed-1',
    name: 'Kasvuhoone A',
    type: 'greenhouse',
    coverType: 'greenhouse',
    x: 10,
    y: 10,
    width: 1.2,
    length: 2.4,
    height: 0.4,
    rotation: 0,
    notes: '',
    calculatedSunHours: 7.5,
    plantings: [
      {
        id: 'p-1',
        bedId: 'bed-1',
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

const TEST_JOURNAL: JournalEntry[] = [
  {
    id: 'j-1',
    title: 'First tomato seedlings',
    content: 'Strong stems and vibrant cotyledons.',
    category: 'observation',
    date: '2026-04-12',
    plantId: 'tomat',
    plantName: 'Tomat'
  }
];

const mockGardenState = {
  plants: TEST_PLANTS,
  beds: TEST_BEDS,
  journal: TEST_JOURNAL,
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
  language: 'en' as 'et' | 'en',
  addJournalEntry: vi.fn(),
  deleteJournalEntry: vi.fn(),
  exportBackup: vi.fn(),
  exportHarvestCSV: vi.fn(),
  addTask: vi.fn(),
  addTasksBatch: vi.fn(),
  toggleTask: vi.fn(),
  deleteTask: vi.fn()
};

vi.mock('../../context/GardenContext', () => ({
  useGarden: () => mockGardenState
}));

describe('Round 17: 2026 Modern Botanical Herbarium Plates & Organic Spring Motion', () => {
  beforeEach(() => {
    window.localStorage.clear();
    saveComfortPreferences({ ...DEFAULT_COMFORT_PREFS });
    mockGardenState.language = 'en';
    vi.clearAllMocks();
  });

  it('HerbariumPlateFrame renders bilingual archival captions, settles on load, falls back cleanly on error, and passes axe', async () => {
    const { container, rerender } = render(
      <HerbariumPlateFrame plateId="homeHero" language="en" priority="high" />
    );

    const figure = screen.getByTestId('herbarium_plate_homeHero');
    expect(figure.className).toContain('kulv-organic-enter');
    expect(screen.getByText('Plate I')).toBeInTheDocument();

    const img = figure.querySelector('img') as HTMLImageElement;
    expect(img).toBeTruthy();
    expect(img.className).toContain('kulv-plate-settle--pending');

    fireEvent.load(img);
    expect(img.className).toContain('kulv-plate-settle--loaded');

    // Verify Estonian caption & plate number
    rerender(<HerbariumPlateFrame plateId="homeHero" language="et" priority="high" />);
    expect(screen.getByText('Tahvel I')).toBeInTheDocument();

    // Verify resilient botanical SVG fallback on broken image
    const imgEt = screen.getByTestId('herbarium_plate_homeHero').querySelector('img') as HTMLImageElement;
    fireEvent.error(imgEt);
    expect(screen.getByTestId('herbarium_plate_fallback_homeHero')).toBeInTheDocument();

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('CalmTodayHeader renders Plate I by default, hides it in Calm Focus mode, and passes axe', async () => {
    const { container, rerender } = render(
      <CalmTodayHeader
        formattedDate="Mon, 18 May"
        locationName="Tallinn"
        temperature={16}
        weatherDescription="Partly cloudy"
        activeTaskCount={2}
        completedTaskCount={1}
        language="en"
        calmFocusMode={false}
        onToggleCalmFocus={vi.fn()}
        onOpenAddTask={vi.fn()}
        onOpenQuickHarvest={vi.fn()}
        onOpenClimateDrawer={vi.fn()}
      />
    );

    const header = screen.getByTestId('home_calm_header');
    expect(header.className).toContain('kulv-herbarium-surface');
    expect(header.className).toContain('kulv-organic-enter');
    expect(screen.getByTestId('home_herbarium_hero_plate')).toBeInTheDocument();
    expect(screen.getByTestId('home_quick_harvest_btn').className).toContain('kulv-spring-press');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);

    // Calm Focus hides decorative herbarium hero plate cleanly
    rerender(
      <CalmTodayHeader
        formattedDate="Mon, 18 May"
        locationName="Tallinn"
        temperature={16}
        weatherDescription="Partly cloudy"
        activeTaskCount={2}
        completedTaskCount={1}
        language="en"
        calmFocusMode={true}
        onToggleCalmFocus={vi.fn()}
        onOpenAddTask={vi.fn()}
        onOpenQuickHarvest={vi.fn()}
        onOpenClimateDrawer={vi.fn()}
      />
    );

    expect(screen.queryByTestId('home_herbarium_hero_plate')).not.toBeInTheDocument();
  });

  it('PlantsCatalogScreen shows Plate II masthead, applies kulv-spring-card to PlantCard, hides plate in Calm Focus, and passes axe', async () => {
    const { container } = render(
      <PlantsCatalogScreen onSelectPlant={vi.fn()} onOpenAddCustomPlant={vi.fn()} />
    );

    expect(screen.getByTestId('plants_herbarium_banner_plate')).toBeInTheDocument();
    expect(screen.getByText('Plate II')).toBeInTheDocument();
    expect(screen.getByTestId('fab_add_plant').className).toContain('kulv-spring-press');
    expect(screen.getByTestId('plant_card_tomat').className).toContain('kulv-spring-card');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);

    // Enable Calm Focus via comfort preferences -> plate auto-hides
    act(() => {
      updateComfortPreferences({ calmFocusMode: true });
    });
    expect(screen.queryByTestId('plants_herbarium_banner_plate')).not.toBeInTheDocument();
  });

  it('JournalScreen displays Plate III on Feed, swaps to Plate IV on Plant Clinic tab, hides in Calm Focus, and passes axe', async () => {
    const user = userEvent.setup();
    const { container } = render(<JournalScreen onOpenAddEntry={vi.fn()} />);

    expect(screen.getByTestId('journal_herbarium_banner_plate')).toBeInTheDocument();
    expect(screen.getByText('Plate III')).toBeInTheDocument();

    const resultsFeed = await axe(container);
    expect(resultsFeed.violations).toHaveLength(0);

    // Switch to Plant Clinic tab -> Plate IV replaces Plate III
    await user.click(screen.getByTestId('journal_tab_clinic'));
    expect(screen.queryByTestId('journal_herbarium_banner_plate')).not.toBeInTheDocument();
    expect(screen.getByTestId('journal_clinic_banner_plate')).toBeInTheDocument();
    expect(screen.getByText('Plate IV')).toBeInTheDocument();
    const clinicCameraBtn = await screen.findByTestId('plant_clinic_camera_btn', {}, { timeout: 5000 });
    expect(clinicCameraBtn.className).toContain('kulv-spring-press');

    // Calm Focus hides clinic banner plate cleanly
    act(() => {
      updateComfortPreferences({ calmFocusMode: true });
    });
    expect(screen.queryByTestId('journal_clinic_banner_plate')).not.toBeInTheDocument();
  });

  it('TaskCard applies tactile spring press and organic check-bloom when completed, and passes axe', async () => {
    const baseTask: Task = {
      id: 't-1',
      title: 'Water tomato seedlings',
      category: 'water',
      dueDate: '2026-05-18',
      completed: false,
      createdAt: '2026-05-18T08:00:00Z'
    };

    const { container, rerender } = render(
      <TaskCard
        task={baseTask}
        onToggle={vi.fn()}
        onDelete={vi.fn()}
        onDeferTomorrow={vi.fn()}
        language="en"
      />
    );

    const checkboxBtn = screen.getByTestId('task_checkbox_t-1');
    expect(checkboxBtn.className).toContain('kulv-spring-press');
    expect(checkboxBtn.querySelector('svg')?.getAttribute('class') || '').not.toContain('kulv-check-bloom');

    rerender(
      <TaskCard
        task={{ ...baseTask, completed: true }}
        onToggle={vi.fn()}
        onDelete={vi.fn()}
        onDeferTomorrow={vi.fn()}
        language="en"
      />
    );

    const completedCheckbox = screen.getByTestId('task_checkbox_t-1');
    expect(completedCheckbox.querySelector('svg')?.getAttribute('class') || '').toContain('kulv-check-bloom');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });
});
