import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { GardenProvider } from '../../context/GardenContext';
import { GardenCanvasScreen } from '../../screens/GardenCanvasScreen';
import { YardPlanToolbar } from '../garden/YardPlanToolbar';
import { YardObjectDock } from '../garden/YardObjectDock';
import { BedDetailDrawer } from '../garden/BedDetailDrawer';
import { BedPlantPickerDock } from '../garden/bed-designer/BedPlantPickerDock';
import { GardenBedTrackerPanel } from '../garden/GardenBedTrackerPanel';
import { useCropRotationStore } from '../../stores/cropRotationStore';
import { GardenBed, Plant } from '../../types';

const samplePlants: Plant[] = [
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

const sampleBed: GardenBed = {
  id: 'bed-herbarium-1',
  name: 'Lõunapeenar',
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
      bedId: 'bed-herbarium-1',
      plantId: 'tomato',
      plantName: 'Tomat',
      plantIcon: '🍅',
      gridX: 0,
      gridY: 0,
      year: 2026,
      dateAdded: '2026-05-20'
    }
  ]
};

const toolbarProps = {
  language: 'et' as const,
  t: (key: string) => key,
  canUndo: true,
  canRedo: true,
  onUndo: vi.fn(),
  onRedo: vi.fn(),
  showShortcutsModal: false,
  onOpenShortcuts: vi.fn(),
  showPresetsModal: false,
  onOpenPresets: vi.fn(),
  onOpenCadastral: vi.fn(),
  onOpenBinder: vi.fn(),
  onZoomIn: vi.fn(),
  onZoomOut: vi.fn(),
  onFitView: vi.fn(),
  snapToGrid: true,
  onToggleSnap: vi.fn(),
  toolMode: 'select' as const,
  onSelectTool: vi.fn(),
  deletedCount: 1,
  showTrashDrawer: false,
  onToggleTrash: vi.fn(),
  showSunHeatmap: false,
  onToggleSunHeatmap: vi.fn(),
  showCompanionOverlay: false,
  onToggleCompanionOverlay: vi.fn(),
  solarHour: 14,
  onChangeSolarHour: vi.fn(),
  solarAltitude: 45,
  solarAzimuth: 180,
  solarSeasonId: 'midsummer' as const,
  onChangeSolarSeason: vi.fn(),
  advancedMode: true
};

describe('Round 19 — Garden Map & Bed Studio Herbarium Craft Polish', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useCropRotationStore.getState().resetToDemoHistory();
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: 1280
    });
  });

  it('renders GardenCanvasScreen with compact archival herbarium masthead, tactile controls, and organic mode containers', async () => {
    const { container } = render(
      <GardenProvider>
        <GardenCanvasScreen onOpenAddBed={vi.fn()} />
      </GardenProvider>
    );

    const header = container.querySelector('header');
    expect(header).not.toBeNull();
    expect(header?.className).toContain('kulv-herbarium-surface');
    expect(header?.className).toContain('kulv-organic-enter');
    // Compact masthead preserves canvas above the fold (no tall 16:9 image plate banner)
    expect(header?.querySelector('img')).toBeNull();

    const bedBtn = screen.getByTestId('planner_mode_bed_btn');
    expect(bedBtn.className).toContain('kulv-spring-press');
    expect(screen.getByTestId('planner_mode_yard_btn').className).toContain('kulv-spring-press');
    expect(screen.getByTestId('planner_mode_tracker_btn').className).toContain('kulv-spring-press');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  }, 30_000);

  it('applies 2026 spring drawer entry, archival vellum header, tactile soil cells, and sprout bloom inside BedDetailDrawer', async () => {
    const { container } = render(
      <GardenProvider>
        <BedDetailDrawer
          isOpen={true}
          onClose={vi.fn()}
          beds={[sampleBed]}
          currentBed={sampleBed}
          onSelectBed={vi.fn()}
          onOpenAddBed={vi.fn()}
          onDuplicateBed={vi.fn()}
          onRequestDeleteBed={vi.fn()}
          allPlants={samplePlants}
          onPlantInCell={vi.fn()}
          onRemoveFromCell={vi.fn()}
          language="et"
        />
      </GardenProvider>
    );

    const backdrop = screen.getByTestId('bed_detail_drawer_backdrop');
    expect(backdrop.className).toContain('z-[1120]');
    expect(backdrop.className).toContain('kulv-backdrop-enter');

    const drawer = screen.getByTestId('bed_detail_drawer');
    expect(drawer.className).toContain('kulv-drawer-enter');
    expect(drawer.querySelector('.kulv-herbarium-surface')).not.toBeNull();

    expect(screen.getByTestId('close_bed_drawer_btn').className).toContain('kulv-spring-press');
    expect(screen.getByTestId(`bed_chip_${sampleBed.id}`).className).toContain('kulv-spring-press');
    expect(screen.getByTestId('fab_add_bed').className).toContain('kulv-spring-press');

    // 50 cm soil grid cells carry .kulv-soil-cell and planted cells carry .kulv-check-bloom
    const plantedCell = screen.getByTestId('canvas_cell_0_0');
    expect(plantedCell.className).toContain('kulv-soil-cell');
    expect(plantedCell.querySelector('.kulv-check-bloom')).not.toBeNull();

    // Opening View Options reveals tray with .kulv-organic-enter
    fireEvent.click(screen.getByTestId('bed_view_options_toggle'));
    expect(screen.getByTestId('bed_view_options_tray').className).toContain('kulv-organic-enter');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('applies tactile spring press and organic reveal to YardPlanToolbar and YardObjectDock', async () => {
    const { container: toolbarContainer } = render(<YardPlanToolbar {...toolbarProps} />);

    expect(screen.getByTestId('yard_undo_btn').className).toContain('kulv-spring-press');
    expect(screen.getByTestId('tool_select_btn').className).toContain('kulv-spring-press');
    expect(screen.getByTestId('yard_tools_drawer_toggle').className).toContain('kulv-spring-press');

    fireEvent.click(screen.getByTestId('yard_tools_drawer_toggle'));
    expect(screen.getByTestId('yard_tools_secondary_tray').className).toContain('kulv-organic-enter');
    expect(screen.getByTestId('sun_heatmap_toggle_btn').className).toContain('kulv-spring-press');

    const toolbarAxe = await axe(toolbarContainer);
    expect(toolbarAxe.violations).toHaveLength(0);

    const { container: dockContainer } = render(
      <YardObjectDock onAddPreset={vi.fn()} beds={[sampleBed]} plants={samplePlants} language="et" />
    );

    const expandBtn = screen.getByTestId('dock_expand_catalog_btn');
    expect(expandBtn.className).toContain('kulv-spring-press');
    fireEvent.click(expandBtn);

    const firstPresetCard = dockContainer.querySelector('[data-testid^="preset_card_"]');
    expect(firstPresetCard?.className).toContain('kulv-spring-card');

    const dockAxe = await axe(dockContainer);
    expect(dockAxe.violations).toHaveLength(0);
  });

  it('applies herbarium KPI ledger, tactile spring cards, and spring press picker tiles to Tracker and PlantPickerDock', async () => {
    const { container: trackerContainer } = render(
      <GardenBedTrackerPanel
        beds={[sampleBed]}
        allPlants={samplePlants}
        journal={[]}
        language="et"
        onOpenBedDesigner={vi.fn()}
        onLocateBedOnMap={vi.fn()}
        onOpenAddBed={vi.fn()}
        onOpenQuickHarvest={vi.fn()}
        onOpenRotationForBed={vi.fn()}
      />
    );

    const panel = screen.getByTestId('garden_bed_tracker_panel');
    expect(panel.className).toContain('kulv-organic-enter');
    expect(panel.querySelector('.kulv-herbarium-surface')).not.toBeNull();
    expect(screen.getByTestId(`tracker_bed_card_${sampleBed.id}`).className).toContain('kulv-spring-card');
    expect(screen.getByTestId(`tracker_open_designer_${sampleBed.id}`).className).toContain('kulv-spring-press');

    const trackerAxe = await axe(trackerContainer);
    expect(trackerAxe.violations).toHaveLength(0);

    const { container: pickerContainer } = render(
      <BedPlantPickerDock
        allPlants={samplePlants}
        selectedPlant={samplePlants[0]}
        onSelectPlant={vi.fn()}
        onDragStartPlant={vi.fn()}
        bedPlantings={sampleBed.plantings}
        suggestedCompanions={{ good: [samplePlants[1]], bad: [] }}
        language="et"
      />
    );

    const tomatoTile = screen.getByTestId('dock_plant_tomato');
    expect(tomatoTile.className).toContain('kulv-spring-press');
    const pickerGrid = screen.getByTestId('plant_picker_grid');
    expect(pickerGrid.className).toContain('minmax(122px,1fr)');
    expect(pickerGrid.className).toContain('max-h-80');
    const tomatoNameEl = Array.from(tomatoTile.querySelectorAll('span')).find((el) =>
      el.textContent?.includes('Tomat')
    );
    expect(tomatoNameEl?.className).toContain('whitespace-normal');
    expect(tomatoNameEl?.className).toContain('break-words');
    expect(tomatoNameEl?.className).not.toContain('truncate');
    expect(tomatoNameEl?.className).not.toContain('max-w-[78px]');

    expect(screen.getByTestId('plant_filter_all').className).toContain('kulv-spring-press');
    expect(screen.getByTestId('plant_compat_good_basil').className).toContain('text-[var(--kulv-primary-strong,#243D2B)]');

    const pickerAxe = await axe(pickerContainer);
    expect(pickerAxe.violations).toHaveLength(0);
  });
});
