import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { GardenProvider, useGarden } from '../../context/GardenContext';
import { YardPlanToolbar } from '../garden/YardPlanToolbar';
import { YardObjectDock } from '../garden/YardObjectDock';
import { BedDetailDrawer } from '../garden/BedDetailDrawer';
import { BedPlantPickerDock } from '../garden/bed-designer/BedPlantPickerDock';
import { InteractiveGardenCanvas } from '../InteractiveGardenCanvas';
import { useCropRotationStore } from '../../stores/cropRotationStore';

const toolbarProps = {
  language: 'et' as const,
  t: (key: string) => key,
  canUndo: true,
  canRedo: false,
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
  deletedCount: 0,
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
  advancedMode: false
};

const BedPlantingHarness: React.FC = () => {
  const { beds, plants, plantInBed, removePlantFromBed } = useGarden();
  const bed = beds[0];
  if (!bed) return null;
  return (
    <div>
      <div data-testid="harness_planted_count">{bed.plantings.length}</div>
      <InteractiveGardenCanvas
        bed={bed}
        allPlants={plants}
        onPlantInCell={plantInBed}
        onRemoveFromCell={removePlantFromBed}
      />
    </div>
  );
};

describe('Round 15 — Guided, Clutter-Free Garden Map & Bed Planting Studio', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useCropRotationStore.getState().resetToDemoHistory();
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: 1280
    });
  });

  it('keeps secondary YardPlanToolbar overlays collapsed by default and tracks active overlay counts', async () => {
    const { container, rerender } = render(<YardPlanToolbar {...toolbarProps} />);

    const toggleBtn = screen.getByTestId('yard_tools_drawer_toggle');
    const secondaryTray = screen.getByTestId('yard_tools_secondary_tray');

    expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');
    expect(secondaryTray).toHaveAttribute('aria-hidden', 'true');

    fireEvent.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');
    expect(secondaryTray).toHaveAttribute('aria-hidden', 'false');

    rerender(<YardPlanToolbar {...toolbarProps} showSunHeatmap={true} showCompanionOverlay={true} />);
    expect(toggleBtn.textContent).toContain('· 2');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('starts YardObjectDock in a compact quick-add strip and expands Estonian diacritic-insensitive search on demand', async () => {
    const onAddPreset = vi.fn();
    const { container } = render(
      <YardObjectDock onAddPreset={onAddPreset} language="et" />
    );

    // Compact quick-add strip is shown by default above the fold
    expect(screen.getByTestId('dock_compact_strip')).toBeInTheDocument();
    expect(screen.queryByTestId('dock_search_input')).toBeNull();

    // Expand full catalog and search without Estonian diacritics ("korgpeenar" -> Kõrgpeenar)
    fireEvent.click(screen.getByTestId('dock_expand_catalog_btn'));
    const searchInput = screen.getByTestId('dock_search_input');
    expect(searchInput).toBeInTheDocument();

    fireEvent.change(searchInput, { target: { value: 'korgpeenar' } });
    expect(screen.queryByTestId('dock_empty_state')).toBeNull();

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('renders plain-language tabular summary in BedDetailDrawer without technical jargon', () => {
    render(
      <GardenProvider>
        <BedDetailDrawer
          isOpen={true}
          onClose={vi.fn()}
          beds={[
            {
              id: 'bed-demo',
              name: 'Tomatipeenar',
              type: 'raisedBed',
              x: 2,
              y: 2,
              width: 1.5,
              length: 3,
              height: 0.4,
              rotation: 0,
              coverType: 'none',
              notes: '',
              calculatedSunHours: 7,
              plantings: []
            }
          ]}
          currentBed={{
            id: 'bed-demo',
            name: 'Tomatipeenar',
            type: 'raisedBed',
            x: 2,
            y: 2,
            width: 1.5,
            length: 3,
            height: 0.4,
            rotation: 0,
            coverType: 'none',
            notes: '',
            calculatedSunHours: 7,
            plantings: []
          }}
          onSelectBed={vi.fn()}
          onOpenAddBed={vi.fn()}
          onRequestDeleteBed={vi.fn()}
          allPlants={[]}
          onPlantInCell={vi.fn()}
          onRemoveFromCell={vi.fn()}
          language="en"
        />
      </GardenProvider>
    );

    const summary = screen.getByTestId('bed_drawer_plain_summary');
    expect(summary.textContent).toContain('3 × 1.5 m');
    expect(summary.textContent).toContain('0/18 slots');
    expect(summary.textContent).toContain('7h sun');
    expect(summary.textContent).not.toContain('2.5D');
  });

  it('supports guided 2-step planting, companion-smart diacritic search, touch-safe cell actions, and 1-tap Undo', () => {
    render(
      <GardenProvider>
        <BedPlantingHarness />
      </GardenProvider>
    );

    // 1. View options tray starts collapsed while Guided Planting Banner is visible
    expect(screen.getByTestId('guided_planting_banner')).toBeInTheDocument();
    expect(screen.getByTestId('bed_view_options_toggle')).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByTestId('bed_view_options_tray')).toHaveAttribute('aria-hidden', 'true');

    // Toggle View Options open
    fireEvent.click(screen.getByTestId('bed_view_options_toggle'));
    expect(screen.getByTestId('bed_view_options_toggle')).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByTestId('bed_view_options_tray')).toHaveAttribute('aria-hidden', 'false');

    // 2. Use Estonian diacritic-insensitive search in BedPlantPickerDock ("tomat")
    const plantSearch = screen.getByTestId('bed_plant_search_input');
    fireEvent.change(plantSearch, { target: { value: 'tomat' } });
    const tomatoBtn = screen.getByRole('button', { name: /tomat(?!illo)/i });
    fireEvent.click(tomatoBtn);
    expect(tomatoBtn).toHaveAttribute('aria-pressed', 'true');

    // Clear search and test Easy & Good here filter buttons
    fireEvent.change(plantSearch, { target: { value: '' } });
    fireEvent.click(screen.getByTestId('plant_filter_easy'));
    expect(screen.getByTestId('plant_filter_easy')).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByTestId('plant_filter_good_here'));
    expect(screen.getByTestId('plant_filter_good_here')).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByTestId('plant_filter_all'));

    // 3. Find an empty cell, tap to plant, then verify 1-tap Undo restores previous count
    const initialCount = Number(screen.getByTestId('harness_planted_count').textContent);
    const usableCells = Array.from(
      document.querySelectorAll<HTMLButtonElement>('[data-cell-usable="true"]')
    );
    const emptyCell = usableCells.find((btn) => (btn.getAttribute('aria-label') || '').includes('Tühi muld'));
    expect(emptyCell).toBeDefined();

    fireEvent.click(emptyCell!);
    expect(Number(screen.getByTestId('harness_planted_count').textContent)).toBe(initialCount + 1);

    // Guided 1-tap Undo button appears immediately
    const undoBtn = screen.getByTestId('guided_planting_undo_btn');
    expect(undoBtn).toBeInTheDocument();

    // Tapping the newly occupied cell opens touch-safe inline action bar (not tiny 16px X button)
    fireEvent.click(emptyCell!);
    expect(screen.getByTestId('occupied_cell_action_bar')).toBeInTheDocument();

    // Remove via touch-safe Remove button, then Undo restores the plant cleanly
    fireEvent.click(screen.getByTestId('inspected_cell_remove_btn'));
    expect(Number(screen.getByTestId('harness_planted_count').textContent)).toBe(initialCount);

    fireEvent.click(screen.getByTestId('guided_planting_undo_btn'));
    expect(Number(screen.getByTestId('harness_planted_count').textContent)).toBe(initialCount + 1);
  });

  it('passes WCAG axe accessibility audit on BedPlantPickerDock with active filters', async () => {
    const samplePlants = [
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
        sunNeed: 'full' as const,
        sunHoursMin: 6,
        waterNeed: 'medium' as const,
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
        sunNeed: 'full' as const,
        sunHoursMin: 6,
        waterNeed: 'medium' as const,
        weeksBeforeFrostSowIndoors: 6,
        weeksAfterFrostPlantOut: 1,
        greenhouseShiftWeeks: -2,
        companionsGood: ['tomato'],
        companionsBad: [],
        description: 'Lõhnav maitsetaim.',
        isNordicSuitable: true
      }
    ];

    const { container } = render(
      <BedPlantPickerDock
        allPlants={samplePlants}
        selectedPlant={samplePlants[0]}
        onSelectPlant={vi.fn()}
        onDragStartPlant={vi.fn()}
        bedPlantings={[
          {
            id: 'p1',
            bedId: 'b1',
            plantId: 'tomato',
            plantName: 'Tomat',
            plantIcon: '🍅',
            gridX: 0,
            gridY: 0,
            year: 2026,
            dateAdded: '2026-05-20'
          }
        ]}
        suggestedCompanions={{ good: [samplePlants[1]], bad: [] }}
        language="et"
      />
    );

    expect(screen.getByTestId('plant_compat_good_basil')).toBeInTheDocument();
    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });
});
