import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { YardObjectDock } from '../YardObjectDock';
import { GardenBed } from '../../../types';

const mockTomatoBed: GardenBed = {
  id: 'bed-tomat',
  name: 'Kasvuhoone 1',
  type: 'greenhouse',
  x: 2,
  y: 2,
  width: 2.5,
  length: 4.5,
  height: 2.4,
  rotation: 0,
  coverType: 'greenhouse',
  notes: '',
  calculatedSunHours: 8.5,
  plantings: [
    {
      id: 'cell-1',
      bedId: 'bed-tomat',
      plantId: 'tomat',
      plantName: 'Tomat',
      plantIcon: '🍅',
      gridX: 0,
      gridY: 0,
      year: 2026,
      dateAdded: '2026-05-15'
    }
  ]
};

describe('YardObjectDock', () => {
  it('hides Ehitised and Taristu & Vesi in standard mode and shows unified Taimestik & Peenrad with Kasvuhoone', async () => {
    const user = userEvent.setup();
    render(<YardObjectDock onAddPreset={vi.fn()} advancedMode={false} />);

    await user.click(screen.getByTestId('dock_expand_catalog_btn'));

    expect(screen.queryByTestId('dock_tab_structures')).toBeNull();
    expect(screen.queryByTestId('dock_tab_infrastructure')).toBeNull();
    expect(screen.getByTestId('dock_advanced_mode_hint')).toBeInTheDocument();

    expect(screen.getByTestId('preset_card_preset_greenhouse')).toBeInTheDocument();
    expect(screen.getByTestId('preset_card_preset_raised_bed')).toBeInTheDocument();
    expect(screen.getByTestId('preset_card_preset_cold_frame')).toBeInTheDocument();
    expect(screen.getByTestId('preset_card_preset_apple_tree')).toBeInTheDocument();
    expect(screen.getByTestId('preset_card_preset_herb_patch')).toBeInTheDocument();
  });

  it('unlocks Ehitised and Taristu & Vesi when advancedMode is enabled and resets on disable', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<YardObjectDock onAddPreset={vi.fn()} advancedMode={true} />);

    await user.click(screen.getByTestId('dock_expand_catalog_btn'));

    const structuresTab = screen.getByTestId('dock_tab_structures');
    const infraTab = screen.getByTestId('dock_tab_infrastructure');
    expect(structuresTab).toBeInTheDocument();
    expect(infraTab).toBeInTheDocument();
    expect(screen.queryByTestId('dock_advanced_mode_hint')).toBeNull();

    await user.click(structuresTab);
    expect(screen.getByTestId('preset_card_preset_house')).toBeInTheDocument();
    expect(screen.queryByTestId('preset_card_preset_raised_bed')).toBeNull();

    await user.click(infraTab);
    expect(screen.getByTestId('preset_card_preset_pond')).toBeInTheDocument();

    // Turning off advanced mode should return smoothly to unified Taimestik & Peenrad
    rerender(<YardObjectDock onAddPreset={vi.fn()} advancedMode={false} />);
    expect(screen.queryByTestId('dock_tab_structures')).toBeNull();
    expect(screen.getByTestId('preset_card_preset_greenhouse')).toBeInTheDocument();
  });

  it('filters unified presets by search query and segmented sub-filters with empty-state reset', async () => {
    const user = userEvent.setup();
    render(<YardObjectDock onAddPreset={vi.fn()} advancedMode={false} />);

    await user.click(screen.getByTestId('dock_expand_catalog_btn'));

    const searchInput = screen.getByTestId('dock_search_input');
    await user.type(searchInput, 'Kasvuhoone');
    expect(screen.getByTestId('preset_card_preset_greenhouse')).toBeInTheDocument();
    expect(screen.queryByTestId('preset_card_preset_apple_tree')).toBeNull();

    await user.clear(searchInput);
    await user.click(screen.getByTestId('dock_subfilter_herbs_flowers'));
    expect(screen.getByTestId('preset_card_preset_herb_patch')).toBeInTheDocument();
    expect(screen.getByTestId('preset_card_preset_companion_border')).toBeInTheDocument();
    expect(screen.queryByTestId('preset_card_preset_raised_bed')).toBeNull();

    await user.type(searchInput, 'xyznonexistent');
    expect(screen.getByTestId('dock_empty_state')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Lähtesta filtrid/i }));
    expect(screen.getByTestId('preset_card_preset_greenhouse')).toBeInTheDocument();
  });

  it('surfaces live companion planting synergy hints and supports adding Kasvuhoone from Peenrad', async () => {
    const user = userEvent.setup();
    const onAddPreset = vi.fn();
    render(
      <YardObjectDock
        onAddPreset={onAddPreset}
        advancedMode={false}
        selectedBed={mockTomatoBed}
        beds={[mockTomatoBed]}
        plants={[]}
      />
    );

    await user.click(screen.getByTestId('dock_expand_catalog_btn'));

    const herbHint = screen.getByTestId('preset_companion_hint_preset_herb_patch');
    expect(herbHint).toHaveTextContent(/Soodne kaaslane/i);

    await user.click(screen.getByTestId('preset_info_toggle_preset_greenhouse'));
    expect(screen.getByTestId('preset_details_preset_greenhouse')).toBeInTheDocument();

    await user.click(screen.getByTestId('preset_add_preset_greenhouse'));
    expect(onAddPreset).toHaveBeenCalledTimes(1);
    expect(onAddPreset.mock.calls[0][0].id).toBe('preset_greenhouse');
    expect(onAddPreset.mock.calls[0][0].category).toBe('bed');
  });
});
