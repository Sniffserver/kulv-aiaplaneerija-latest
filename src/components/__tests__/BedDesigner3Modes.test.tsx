import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { GardenProvider, useGarden } from '../../context/GardenContext';
import { InteractiveGardenCanvas } from '../InteractiveGardenCanvas';
import { useCropRotationStore } from '../../stores/cropRotationStore';

const ThreeModeHarness: React.FC = () => {
  const { beds, plants, plantInBed, removePlantFromBed, duplicateBed } = useGarden();
  const bed = beds[0];
  if (!bed) return null;
  return (
    <div>
      <div data-testid="total_beds_count">{beds.length}</div>
      <InteractiveGardenCanvas
        bed={bed}
        allPlants={plants}
        onPlantInCell={plantInBed}
        onRemoveFromCell={removePlantFromBed}
        onDuplicateBed={() => duplicateBed(bed.id)}
      />
    </div>
  );
};

describe('Bed Designer 3-Mode Architecture (Layout, Construction 2.5D, Growing)', () => {
  beforeEach(() => {
    localStorage.clear();
    useCropRotationStore.getState().resetToDemoHistory();
  });

  it('switches across Layout (Shape/Geometry), Construction (2.5D SVG + Soil Layers), and Growing modes', () => {
    render(
      <GardenProvider>
        <ThreeModeHarness />
      </GardenProvider>
    );

    // 1. Layout Mode is active initially
    expect(screen.getByTestId('bed_designer_mode_layout')).toHaveAttribute('aria-selected', 'true');

    // Open Shape & Geometry tab inside Layout Mode
    fireEvent.click(screen.getByTestId('bed_designer_tab_geometry'));
    expect(screen.getByTestId('bed_geometry_editor_panel')).toBeInTheDocument();
    expect(screen.getByTestId('geometry_net_area_readout')).toBeInTheDocument();
    expect(screen.getByTestId('geometry_perimeter_readout')).toBeInTheDocument();

    // Apply Keyhole preset and verify net area updates cleanly
    fireEvent.click(screen.getByTestId('shape_preset_keyhole'));
    expect(screen.getByTestId('geometry_net_area_readout').textContent).toMatch(/m²/);

    // Adjust exact rotation and duplicate bed
    const countBefore = Number(screen.getByTestId('total_beds_count').textContent);
    fireEvent.change(screen.getByTestId('bed_exact_rotation_input'), { target: { value: '45' } });
    fireEvent.click(screen.getByTestId('geometry_duplicate_bed_btn'));
    expect(Number(screen.getByTestId('total_beds_count').textContent)).toBe(countBefore + 1);

    // 2. Switch to Construction Mode (2.5D Isometric + Cross-Section SVG)
    fireEvent.click(screen.getByTestId('bed_designer_mode_construction'));
    expect(screen.getByTestId('bed_designer_mode_construction')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('bed_construction_panel')).toBeInTheDocument();
    expect(screen.getByTestId('bed_construction_visualizer')).toBeInTheDocument();
    expect(screen.getByTestId('construction_total_volume_liters').textContent).toMatch(/L/);

    // Toggle 2.5D Cutaway and Rotate camera view
    fireEvent.click(screen.getByTestId('iso_cutaway_toggle_btn'));
    fireEvent.click(screen.getByTestId('iso_rotate_view_btn'));

    // Select Hügelkultur growing method and Cold Frame cover
    fireEvent.click(screen.getByTestId('method_opt_hugelkultur'));
    fireEvent.change(screen.getByTestId('construction_cover_select'), { target: { value: 'coldFrame' } });

    // Switch to Terraced and Perennial structures
    fireEvent.click(screen.getByTestId('structure_opt_terraced'));
    fireEvent.click(screen.getByTestId('structure_opt_perennial'));

    // 3. Switch to Growing Mode and verify structure-aware guidance banner renders
    fireEvent.click(screen.getByTestId('bed_designer_mode_growing'));
    expect(screen.getByTestId('bed_designer_mode_growing')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('growing_mode_structure_banner')).toBeInTheDocument();
    expect(screen.getByTestId('bed_agronomy_advisor_panel')).toBeInTheDocument();
  });

  it('enforces keyhole cutout boundaries in Grid and Free modes and toggles Ground furrow guides', () => {
    render(
      <GardenProvider>
        <ThreeModeHarness />
      </GardenProvider>
    );

    // 1. Apply Keyhole preset in Shape & Geometry tab
    fireEvent.click(screen.getByTestId('bed_designer_tab_geometry'));
    fireEvent.click(screen.getByTestId('shape_preset_keyhole'));

    // 2. Return to Planting Layout tab in Grid Mode and verify non-usable cells are masked & disabled
    fireEvent.click(screen.getByTestId('bed_designer_tab_layout'));
    fireEvent.click(screen.getByTestId('bed_mode_grid_btn'));
    const maskedCells = document.querySelectorAll('[data-cell-usable="false"]');
    expect(maskedCells.length).toBeGreaterThan(0);
    expect(maskedCells[0]).toBeDisabled();
    expect(maskedCells[0]).toHaveAttribute('aria-disabled', 'true');

    // 3. Switch to Free Placement Mode and verify cutout zone renders
    fireEvent.click(screen.getByTestId('bed_mode_free_btn'));
    expect(screen.getByTestId('planting_cutout_zone_0')).toBeInTheDocument();
    const svg = screen.getByTestId('free_placement_bed_svg');
    expect(svg).toHaveAttribute('data-shape-masked', 'true');

    // Mock SVG bounding rect so click coordinates map deterministically to bed cm
    svg.getBoundingClientRect = () =>
      ({
        left: 0,
        top: 0,
        width: 200,
        height: 200,
        right: 200,
        bottom: 200,
        x: 0,
        y: 0,
        toJSON: () => ({})
      }) as DOMRect;

    const nodesBefore = document.querySelectorAll('[data-free-node="true"]').length;
    // Click exact center (compost cutout hole) -> must block and display boundary feedback
    fireEvent.click(svg, { clientX: 100, clientY: 100 });
    expect(screen.getByTestId('planting_boundary_feedback')).toBeInTheDocument();
    expect(document.querySelectorAll('[data-free-node="true"]').length).toBe(nodesBefore);

    // Click inside northern usable soil ring -> must place a new plant node
    fireEvent.click(svg, { clientX: 100, clientY: 32 });
    expect(document.querySelectorAll('[data-free-node="true"]').length).toBe(nodesBefore + 1);

    // 4. Switch to Ground structure in Construction mode, then verify furrow guides appear and toggle in Free mode
    fireEvent.click(screen.getByTestId('bed_designer_mode_construction'));
    fireEvent.click(screen.getByTestId('structure_opt_ground'));
    fireEvent.click(screen.getByTestId('bed_designer_mode_layout'));
    fireEvent.click(screen.getByTestId('bed_designer_tab_layout'));
    fireEvent.click(screen.getByTestId('bed_mode_free_btn'));

    expect(screen.getByTestId('planting_structure_guides')).toBeInTheDocument();
    const toggleBtn = screen.getByTestId('toggle_structure_guides_btn');
    expect(toggleBtn).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByTestId('planting_structure_guides')).not.toBeInTheDocument();
  });

  it('supports Spring/Summer/Autumn wave isolation, Smart Row Fill with Undo, and 3-Wave Succession Presets', () => {
    render(
      <GardenProvider>
        <ThreeModeHarness />
      </GardenProvider>
    );

    // 1. Switch to Spring wave and verify wave switcher renders
    expect(screen.getByTestId('seasonal_wave_switcher')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('wave_tab_spring'));
    expect(screen.getByTestId('wave_tab_spring')).toHaveAttribute('aria-selected', 'true');

    // Fill Spring wave via Smart Row Fill and verify undo restores empty spring wave
    const springCountBefore = screen.getByTestId('wave_tab_spring').textContent;
    fireEvent.click(screen.getByTestId('smart_row_fill_apply_btn'));
    expect(screen.getByTestId('wave_action_notice')).toBeInTheDocument();
    expect(screen.getByTestId('wave_tab_spring').textContent).not.toBe(springCountBefore);

    fireEvent.click(screen.getByTestId('smart_row_undo_btn'));
    expect(screen.getByTestId('wave_tab_spring').textContent).toBe(springCountBefore);

    // 2. Open Growing Mode -> 3-Wave Seasonal Succession Timeline & apply Nordic Quick Greens preset
    fireEvent.click(screen.getByTestId('bed_designer_mode_growing'));
    expect(screen.getByTestId('succession_wave_timeline')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('apply_3wave_preset_quick_greens_roots'));

    // Verify all three seasonal waves now have planted crops (> 0)
    expect(screen.getByTestId('wave_tab_spring').textContent).toMatch(/[1-9]\d*/);
    expect(screen.getByTestId('wave_tab_summer').textContent).toMatch(/[1-9]\d*/);
    expect(screen.getByTestId('wave_tab_autumn').textContent).toMatch(/[1-9]\d*/);

    // 3. Click Autumn wave row in timeline -> jumps back to Layout Mode with Autumn wave active
    fireEvent.click(screen.getByTestId('timeline_wave_row_autumn'));
    expect(screen.getByTestId('bed_designer_mode_layout')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('wave_tab_autumn')).toHaveAttribute('aria-selected', 'true');
  });

  it('creates, resizes, undoes inner cutouts in Geometry tab and aggregates Yard-Wide Materials BOM with exports', async () => {
    render(
      <GardenProvider>
        <ThreeModeHarness />
      </GardenProvider>
    );

    // 1. Open Shape & Geometry tab and add a circular Compost Core cutout
    fireEvent.click(screen.getByTestId('bed_designer_tab_geometry'));
    expect(screen.getByTestId('bed_cutout_editor_section')).toBeInTheDocument();
    const initialArea = screen.getByTestId('geometry_net_area_readout').textContent;

    fireEvent.click(screen.getByTestId('add_compost_core_btn'));
    expect(screen.getByTestId('cutout_list_item_0')).toBeInTheDocument();
    expect(screen.getByTestId('cutout_drag_handle_0')).toBeInTheDocument();
    expect(screen.getByTestId('geometry_net_area_readout').textContent).not.toBe(initialArea);

    // Resize the compost core via diameter input, then add a Walkway Hole
    fireEvent.change(screen.getByTestId('cutout_diameter_input_0'), { target: { value: '35' } });
    fireEvent.click(screen.getByTestId('add_walkway_cutout_btn'));
    expect(screen.getByTestId('cutout_list_item_1')).toBeInTheDocument();

    // Undo removes the walkway hole cleanly
    fireEvent.click(screen.getByTestId('undo_cutout_btn'));
    expect(screen.queryByTestId('cutout_list_item_1')).not.toBeInTheDocument();
    expect(screen.getByTestId('cutout_list_item_0')).toBeInTheDocument();

    // 2. Switch to Construction Mode and verify Yard-Wide Materials BOM scope switching
    fireEvent.click(screen.getByTestId('bed_designer_mode_construction'));
    expect(screen.getByTestId('yard_materials_bom_panel')).toBeInTheDocument();
    expect(screen.getByTestId('bom_scope_bed_btn')).toHaveAttribute('aria-pressed', 'true');
    const singleBedSoil = screen.getByTestId('bom_total_soil_liters').textContent;

    fireEvent.click(screen.getByTestId('bom_scope_yard_btn'));
    expect(screen.getByTestId('bom_scope_yard_btn')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('bom_toggle_per_bed_btn')).toBeInTheDocument();

    const totalBeds = Number(screen.getByTestId('total_beds_count').textContent);
    if (totalBeds > 1) {
      expect(screen.getByTestId('bom_total_soil_liters').textContent).not.toBe(singleBedSoil);
    }

    // 3. Verify Copy List and Download CSV controls are wired cleanly without crashing
    const writeTextMock = async () => {};
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextMock },
      configurable: true
    });
    fireEvent.click(screen.getByTestId('bom_copy_list_btn'));
    expect(await screen.findByText(/Kopeeritud|Copied/)).toBeInTheDocument();
  });

  it('calculates yard-wide seed packets, seedling plugs, and start-date schedule in Growing Mode with exports', async () => {
    render(
      <GardenProvider>
        <ThreeModeHarness />
      </GardenProvider>
    );

    // 1. Switch to Growing Mode and apply a 3-Wave preset so multiple crops/waves are populated
    fireEvent.click(screen.getByTestId('bed_designer_mode_growing'));
    expect(screen.getByTestId('seed_transplant_shopping_panel')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('apply_3wave_preset_quick_greens_roots'));

    // 2. Verify KPIs populate and switching buffer (+10% -> +35%) + Yard scope works cleanly
    expect(Number(screen.getByTestId('seed_kpi_total_plants').textContent)).toBeGreaterThan(0);
    expect(screen.getByTestId('seed_kpi_total_packets').textContent).toMatch(/[1-9]\d*/);

    fireEvent.click(screen.getByTestId('seed_scope_yard_btn'));
    expect(screen.getByTestId('seed_scope_yard_btn')).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(screen.getByTestId('seed_buffer_35'));
    expect(screen.getByTestId('seed_buffer_35')).toHaveAttribute('aria-pressed', 'true');

    // 3. Switch to Chronological Start Dates Schedule tab
    fireEvent.click(screen.getByTestId('seed_tab_schedule'));
    expect(screen.getByTestId('seed_schedule_table')).toBeInTheDocument();

    // 4. Copy shopping list to clipboard and verify inline confirmation
    const writeTextMock = async () => {};
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextMock },
      configurable: true
    });
    fireEvent.click(screen.getByTestId('seed_copy_list_btn'));
    expect(await screen.findByText(/Kopeeritud|Copied/)).toBeInTheDocument();
  });
});


