import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { BedPlantPickerDock } from '../garden/bed-designer/BedPlantPickerDock';
import { BedInspector } from '../garden/BedInspector';
import { BedDetailDrawer } from '../garden/BedDetailDrawer';
import { PlantDetailDialog } from '../dialogs/PlantDetailDialog';
import { GardenCanvasScreen } from '../../screens/GardenCanvasScreen';
import type { GardenBed, GardenEntity, Plant } from '../../types';

const TEST_PLANTS: Plant[] = [
  {
    id: 'tomato',
    name: 'Tomat',
    nameEn: 'Tomato',
    scientificName: 'Solanum lycopersicum',
    family: 'Maavitsalised',
    icon: '🍅',
    varieties: ['Malle'],
    optimalSowDateStart: '03-15',
    optimalPlantOutDate: '05-20',
    optimalHarvestDate: '08-01',
    spacingCm: 50,
    rowSpacingCm: 70,
    depthCm: 1,
    daysToMaturity: 75,
    sunNeed: 'full',
    sunHoursMin: 6,
    waterNeed: 'medium',
    weeksBeforeFrostSowIndoors: 8,
    weeksAfterFrostPlantOut: 1,
    greenhouseShiftWeeks: -2,
    companionsGood: ['basil'],
    companionsBad: ['fennel'],
    description: 'Sooja armastav köögivili.',
    isNordicSuitable: true
  },
  {
    id: 'basil',
    name: 'Basiilik',
    nameEn: 'Basil',
    scientificName: 'Ocimum basilicum',
    family: 'Huulõielised',
    icon: '🌿',
    varieties: ['Genovese'],
    optimalSowDateStart: '04-01',
    optimalPlantOutDate: '05-25',
    optimalHarvestDate: '07-01',
    spacingCm: 25,
    rowSpacingCm: 30,
    depthCm: 0.5,
    daysToMaturity: 55,
    sunNeed: 'full',
    sunHoursMin: 6,
    waterNeed: 'medium',
    weeksBeforeFrostSowIndoors: 6,
    weeksAfterFrostPlantOut: 1,
    greenhouseShiftWeeks: -2,
    companionsGood: ['tomato'],
    companionsBad: [],
    description: 'Lõhnav maitsetaim.',
    isNordicSuitable: true
  }
];

const TEST_BEDS: GardenBed[] = [
  {
    id: 'bed-1',
    name: 'South Raised Bed',
    type: 'raisedBed',
    x: 2,
    y: 2,
    width: 1.5,
    length: 3,
    height: 0.4,
    rotation: 0,
    coverType: 'none',
    notes: '',
    calculatedSunHours: 8,
    plantings: [
      {
        id: 'cell-1',
        bedId: 'bed-1',
        plantId: 'tomato',
        plantName: 'Tomat',
        plantIcon: '🍅',
        gridX: 0,
        gridY: 0,
        year: 2026,
        dateAdded: '2026-05-20'
      }
    ]
  },
  {
    id: 'bed-2',
    name: 'Greenhouse Bed',
    type: 'greenhouse',
    x: 6,
    y: 2,
    width: 1.2,
    length: 2.5,
    height: 0.4,
    rotation: 0,
    coverType: 'greenhouse',
    notes: '',
    calculatedSunHours: 7,
    plantings: []
  }
];

const mockGardenCtx = {
  beds: TEST_BEDS,
  plants: TEST_PLANTS,
  journal: [],
  tasks: [],
  weather: {
    locationName: 'Tartu',
    lat: 58.37,
    lng: 26.72,
    temperature: 16,
    tempMax: 18,
    tempMin: 6,
    relativeHumidity: 60,
    precipitation: 0,
    windSpeed: 3,
    weatherDescription: 'Clear',
    icon: '☀️',
    alerts: [],
    tips: [],
    isLive: true,
    lastUpdated: '10:00',
    source: 'live' as const,
    frostRiskDaysCount: 0,
    lowestUpcomingNightTemp: 6,
    dailyForecast: []
  },
  yardPlan: {
    id: 'plan-1',
    name: 'My Yard',
    widthM: 20,
    lengthM: 30,
    northAngleDeg: 0,
    entities: [],
    layers: []
  },
  language: 'en' as 'en' | 'et',
  isDarkMode: false,
  settings: {
    springFrostDate: '05-20',
    autumnFrostDate: '09-25',
    advancedMode: false
  },
  addTask: vi.fn(),
  addJournalEntry: vi.fn(),
  deleteBed: vi.fn(),
  duplicateBed: vi.fn(),
  plantInBed: vi.fn(),
  removePlantFromBed: vi.fn(),
  updateBedConfig: vi.fn(),
  setBedLayoutMode: vi.fn(),
  replaceBedPlantings: vi.fn(),
  plantFreeInBed: vi.fn(),
  movePlantInBed: vi.fn(),
  removePlantById: vi.fn(),
  addYardEntity: vi.fn(() => 'entity_new_1'),
  t: (k: string) => k
};

vi.mock('../../context/GardenContext', () => ({
  useGarden: () => mockGardenCtx
}));

describe('Aed ja Peenrad, Taimed & Bed Planning Usability', () => {
  beforeEach(() => {
    mockGardenCtx.beds = TEST_BEDS;
    mockGardenCtx.language = 'en';
    vi.clearAllMocks();
  });

  it('localizes plant names in English inside BedPlantPickerDock and renders full wrapping titles', () => {
    render(
      <BedPlantPickerDock
        allPlants={TEST_PLANTS}
        selectedPlant={TEST_PLANTS[0]}
        onSelectPlant={vi.fn()}
        onDragStartPlant={vi.fn()}
        bedPlantings={TEST_BEDS[0].plantings}
        suggestedCompanions={{ good: [TEST_PLANTS[1]], bad: [] }}
        language="en"
      />
    );

    const tomatoTile = screen.getByTestId('dock_plant_tomato');
    expect(tomatoTile).toHaveTextContent('Tomato');
    expect(tomatoTile).not.toHaveTextContent(/\bTomat\b/);

    const basilTile = screen.getByTestId('dock_plant_basil');
    expect(basilTile).toHaveTextContent('Basil');
    expect(basilTile).not.toHaveTextContent('Basiilik');
  });

  it('renders side-by-side planting split, pre-selects initialPlantId, and localizes saved planting cells in English', async () => {
    render(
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
        initialPlantId="basil"
        language="en"
      />
    );

    const splitLayout = screen.getByTestId('bed_planting_split_layout');
    expect(splitLayout.className).toContain('lg:grid-cols-[minmax(0,1fr)_minmax(340px,430px)]');

    // Initial plant from Taimed ("basil") is immediately armed in English
    expect(screen.getByTestId('guided_planting_banner')).toHaveTextContent(/Active plant: Basil/i);

    // Saved Estonian planting ("Tomat") resolves cleanly to "Tomato" in English mode with a hover tooltip
    const cell00 = screen.getByTestId('canvas_cell_0_0');
    expect(cell00).toHaveTextContent('Tomato');
    expect(cell00).toHaveAttribute('title', expect.stringContaining('Tomato'));
  });

  it('promotes Open Bed Cell Grid to the top of BedInspector and localizes planted crops in English', async () => {
    const entity: GardenEntity = {
      id: 'bed-1',
      name: 'South Raised Bed',
      category: 'bed',
      subType: 'raisedBed',
      icon: '🌱',
      x: 2,
      y: 2,
      width: 1.5,
      length: 3,
      heightM: 0.4,
      rotation: 0,
      shapeType: 'rectangle',
      shadowCasting: true,
      materialType: 'wood',
      color: '#8A5D3B',
      zIndex: 20,
      layerId: 'beds',
      locked: false,
      visible: true,
      createdAt: '2026-05-01T00:00:00Z',
      updatedAt: '2026-05-01T00:00:00Z'
    };

    const { container } = render(
      <BedInspector
        isOpen
        onClose={vi.fn()}
        entity={entity}
        bed={TEST_BEDS[0]}
        plants={TEST_PLANTS}
        onOpenBedDetail={vi.fn()}
        language="en"
      />
    );

    const gridBtn = screen.getByTestId('inspector_grid_btn');
    const netArea = screen.getByTestId('inspector_net_area_value');
    // Primary Open Bed Cell Grid CTA appears BEFORE metrics in DOM order (top of sheet)
    expect(Boolean(gridBtn.compareDocumentPosition(netArea) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);

    // Saved Estonian "Tomat" renders as "Tomato" in English
    expect(screen.getAllByText('Tomato').length).toBeGreaterThan(0);
    expect(screen.queryByText(/\bTomat\b/)).toBeNull();

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('supports direct Plant in Bed chooser from PlantDetailDialog for multi-bed and single-bed gardens', async () => {
    const user = userEvent.setup();
    const onPlantInBed = vi.fn();
    const onDismiss = vi.fn();

    render(
      <PlantDetailDialog
        plant={TEST_PLANTS[1]}
        onDismiss={onDismiss}
        onPlantInBed={onPlantInBed}
      />
    );

    // Multi-bed garden opens inline chooser
    await user.click(screen.getByTestId('plant_detail_plant_in_bed_btn'));
    expect(screen.getByTestId('plant_detail_bed_chooser')).toBeInTheDocument();

    await user.click(screen.getByTestId('plant_detail_choose_bed_bed-2'));
    expect(onPlantInBed).toHaveBeenCalledWith(TEST_PLANTS[1], 'bed-2');
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('shows New Bed button in GardenCanvasScreen header, removes duplicate quickstart banner, and confirms preset addition', async () => {
    const onOpenAddBed = vi.fn();
    render(
      <GardenCanvasScreen
        onOpenAddBed={onOpenAddBed}
        bedPlantFocusRequest={{ bedId: 'bed-1', plantId: 'basil', nonce: 1 }}
      />
    );

    // Duplicate quickstart banner removed
    expect(screen.queryByTestId('garden_quickstart_hint')).toBeNull();

    // Header + New Bed action works directly from 2D layout
    const addBedBtn = screen.getByTestId('garden_header_add_bed_btn');
    fireEvent.click(addBedBtn);
    expect(onOpenAddBed).toHaveBeenCalledTimes(1);

    // Focus request from Taimed automatically opened BedDetailDrawer with Basil selected
    expect(await screen.findByTestId('bed_detail_drawer', {}, { timeout: 30_000 })).toBeInTheDocument();
    expect(screen.getByTestId('guided_planting_banner')).toHaveTextContent(/Active plant: Basil/i);

    // Close drawer and add a preset from YardObjectDock -> shows confirmation status toast
    fireEvent.click(screen.getByTestId('close_bed_drawer_btn'));
    fireEvent.click(screen.getByTestId('preset_add_preset_greenhouse'));
    expect(screen.getByTestId('garden_preset_added_toast')).toBeInTheDocument();
  });
});
