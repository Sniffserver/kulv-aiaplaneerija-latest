import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { GardenProvider, useGarden } from '../../../../context/GardenContext';
import { InteractiveGardenCanvas } from '../../../InteractiveGardenCanvas';
import { BedCompanionQuickView } from '../BedCompanionQuickView';
import { CompanionEngine } from '../../../../logic/companionEngine';
import { useCropRotationStore } from '../../../../stores/cropRotationStore';
import type { Plant, BedPlantingCell } from '../../../../types';

const makePlant = (overrides: Partial<Plant> & { id: string; name: string }): Plant => ({
  nameEn: overrides.name,
  scientificName: '',
  family: 'Taim',
  icon: '🌱',
  varieties: [],
  optimalSowDateStart: '04-01',
  optimalPlantOutDate: '05-15',
  optimalHarvestDate: '08-01',
  spacingCm: 30,
  rowSpacingCm: 40,
  depthCm: 1,
  daysToMaturity: 70,
  sunNeed: 'full',
  sunHoursMin: 6,
  waterNeed: 'medium',
  weeksBeforeFrostSowIndoors: null,
  weeksAfterFrostPlantOut: 0,
  greenhouseShiftWeeks: 0,
  companionsGood: [],
  companionsBad: [],
  description: '',
  isNordicSuitable: true,
  ...overrides
});

const TOMATO = makePlant({
  id: 'tomat',
  name: 'Tomat',
  nameEn: 'Tomato',
  family: 'Maavitsalised',
  companionsGood: ['basiilik'],
  companionsBad: ['kartul']
});

const BASIL = makePlant({
  id: 'basiilik',
  name: 'Basiilik',
  nameEn: 'Basil',
  family: 'Huulõielised',
  companionsGood: ['tomat']
});

const POTATO = makePlant({
  id: 'kartul',
  name: 'Kartul',
  nameEn: 'Potato',
  family: 'Maavitsalised',
  companionsBad: ['tomat']
});

const Harness: React.FC = () => {
  const { beds, plants, plantInBed, removePlantFromBed } = useGarden();
  const bed = beds[0];
  if (!bed) return null;
  return (
    <InteractiveGardenCanvas
      bed={bed}
      allPlants={plants}
      onPlantInCell={plantInBed}
      onRemoveFromCell={removePlantFromBed}
    />
  );
};

describe('BedCompanionQuickView & compact bed designer', () => {
  beforeEach(() => {
    localStorage.clear();
    useCropRotationStore.getState().resetToDemoHistory();
  });

  it('keeps quick-view collapsed by default, toggles open cleanly, switches companion links, selects partner plant, and opens full analysis', () => {
    render(
      <GardenProvider>
        <Harness />
      </GardenProvider>
    );

    const toggleBtn = screen.getByTestId('bed_companion_quickview_btn');
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByTestId('bed_companion_quickview')).not.toBeInTheDocument();

    fireEvent.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByTestId('bed_companion_quickview')).toBeInTheDocument();
    expect(screen.getByTestId('quickview_harmony_pct').textContent).toMatch(/%$/);

    const linksBtn = screen.getByTestId('quickview_toggle_links_btn');
    expect(linksBtn).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(linksBtn);
    expect(linksBtn).toHaveAttribute('aria-pressed', 'true');

    const pickButtons = screen.queryAllByTestId(/^quickview_pick_companion_/);
    if (pickButtons.length > 0) {
      fireEvent.click(pickButtons[0]);
      expect(screen.getByTestId('guided_planting_banner')).toBeInTheDocument();
    }

    fireEvent.click(screen.getByTestId('quickview_open_agronomy_btn'));
    expect(screen.getByTestId('bed_agronomy_advisor_panel')).toBeInTheDocument();
    expect(screen.queryByTestId('bed_companion_quickview')).not.toBeInTheDocument();
  });

  it('shows both beneficial and conflict pairs with filtering, 1-tap selection, and passes axe accessibility checks', async () => {
    const plantings: BedPlantingCell[] = [
      { id: 'c1', bedId: 'b1', plantId: 'tomat', plantName: 'Tomat', plantIcon: '🍅', gridX: 0, gridY: 0, year: 2026, dateAdded: '2026-05-01' },
      { id: 'c2', bedId: 'b1', plantId: 'basiilik', plantName: 'Basiilik', plantIcon: '🌿', gridX: 1, gridY: 0, year: 2026, dateAdded: '2026-05-01' },
      { id: 'c3', bedId: 'b1', plantId: 'kartul', plantName: 'Kartul', plantIcon: '🥔', gridX: 0, gridY: 1, year: 2026, dateAdded: '2026-05-01' }
    ];
    const allPlants = [TOMATO, BASIL, POTATO];
    const harmony = CompanionEngine.calculateBedHarmony(plantings, allPlants, 'et');
    const onSelectCompanionPlant = vi.fn();
    const onClose = vi.fn();

    const { container } = render(
      <BedCompanionQuickView
        language="et"
        bedHarmony={harmony}
        plantedCount={plantings.length}
        focusPlant={TOMATO}
        focusCompanions={{ good: [BASIL], bad: [POTATO] }}
        bedPlantIds={new Set(['tomat', 'basiilik', 'kartul'])}
        showCompanionLinks={false}
        onToggleCompanionLinks={vi.fn()}
        onSelectCompanionPlant={onSelectCompanionPlant}
        onOpenFullAgronomy={vi.fn()}
        onClose={onClose}
      />
    );

    expect(screen.getByTestId('quickview_pairs_list')).toBeInTheDocument();
    expect(screen.getByTestId('quickview_filter_conflict')).toBeInTheDocument();
    expect(screen.getByTestId('quickview_filter_good')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('quickview_filter_conflict'));
    expect(screen.getByTestId('quickview_pairs_list').textContent).toMatch(/Kartul/i);
    expect(screen.getByTestId('quickview_pairs_list').textContent).not.toMatch(/Basiilik/i);

    fireEvent.click(screen.getByTestId('quickview_pick_companion_basiilik'));
    expect(onSelectCompanionPlant).toHaveBeenCalledWith(BASIL);

    fireEvent.click(screen.getByTestId('quickview_close_btn'));
    expect(onClose).toHaveBeenCalledTimes(1);

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('renders empty-bed guidance in English when fewer than two plants are planted', () => {
    const emptyHarmony = CompanionEngine.calculateBedHarmony([], [TOMATO, BASIL], 'en');
    render(
      <BedCompanionQuickView
        language="en"
        bedHarmony={emptyHarmony}
        plantedCount={1}
        focusPlant={TOMATO}
        focusCompanions={{ good: [BASIL], bad: [POTATO] }}
        bedPlantIds={new Set(['tomat'])}
        showCompanionLinks={false}
        onToggleCompanionLinks={vi.fn()}
        onSelectCompanionPlant={vi.fn()}
        onOpenFullAgronomy={vi.fn()}
        onClose={vi.fn()}
      />
    );

    expect(screen.getByText('Companion Quick-View')).toBeInTheDocument();
    expect(screen.getByTestId('quickview_empty_bed_msg')).toHaveTextContent(
      /Add at least two plants/i
    );
  });
});
