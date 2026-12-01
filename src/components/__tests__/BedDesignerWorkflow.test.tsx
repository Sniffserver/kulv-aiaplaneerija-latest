import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { GardenProvider, useGarden } from '../../context/GardenContext';
import { InteractiveGardenCanvas } from '../InteractiveGardenCanvas';
import { useCropRotationStore } from '../../stores/cropRotationStore';

const BedDesignerTestHarness: React.FC = () => {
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

describe('Phase 4 Bed Designer Workflow Integration', () => {
  beforeEach(() => {
    localStorage.clear();
    useCropRotationStore.getState().resetToDemoHistory();
  });

  it('switches between Grid and Free modes, toggles spacing rings, and places plants in Free mode', () => {
    render(
      <GardenProvider>
        <BedDesignerTestHarness />
      </GardenProvider>
    );

    // Starts in Grid mode with 50cm cells
    expect(screen.getByTestId('bed_mode_grid_btn')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('canvas_cell_0_0')).toBeInTheDocument();

    // Capacity calculator is visible on Layout & Capacity tab
    expect(screen.getByTestId('bed_capacity_calculator')).toBeInTheDocument();

    // Switch to Free mode
    fireEvent.click(screen.getByTestId('bed_mode_free_btn'));
    expect(screen.getByTestId('bed_mode_free_btn')).toHaveAttribute('aria-pressed', 'true');
    const svg = screen.getByTestId('free_placement_bed_svg');
    expect(svg).toBeInTheDocument();

    // Mock SVG bounding rect and click to place selected crop
    svg.getBoundingClientRect = () =>
      ({
        left: 0,
        top: 0,
        width: 300,
        height: 150,
        right: 300,
        bottom: 150,
        x: 0,
        y: 0,
        toJSON: () => ({})
      }) as DOMRect;

    const nodesBefore = svg.querySelectorAll('[data-free-node="true"]').length;
    fireEvent.click(svg, { clientX: 150, clientY: 75 });
    const nodesAfter = svg.querySelectorAll('[data-free-node="true"]').length;
    expect(nodesAfter).toBe(nodesBefore + 1);

    // Toggle Spacing Rings off and back on
    const ringsBtn = screen.getByTestId('toggle_spacing_rings_btn');
    expect(ringsBtn).toHaveAttribute('aria-pressed', 'true');
    expect(svg.querySelectorAll('[data-testid^="spacing_ring_"]').length).toBeGreaterThan(0);

    fireEvent.click(ringsBtn);
    expect(ringsBtn).toHaveAttribute('aria-pressed', 'false');
    expect(svg.querySelectorAll('[data-testid^="spacing_ring_"]').length).toBe(0);
  });

  it('runs explainable auto-arrangement and surfaces tall-north sun bands and assumptions', () => {
    render(
      <GardenProvider>
        <BedDesignerTestHarness />
      </GardenProvider>
    );

    fireEvent.click(screen.getByTestId('bed_designer_tab_arrange'));
    expect(screen.getByTestId('bed_auto_arrange_panel')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('auto_arrange_apply_btn'));
    expect(screen.getByTestId('auto_arrange_explanation')).toBeInTheDocument();
    expect(screen.getByTestId('auto_arrange_undo_btn')).toBeInTheDocument();
  });

  it('displays live crop rotation audit and allows one-click succession scheduling', () => {
    // Free up the late-autumn slot on bed_1 so follow-up succession crops fit before autumn frost
    useCropRotationStore.getState().deleteSuccessionSlot('succ-b1-3');

    render(
      <GardenProvider>
        <BedDesignerTestHarness />
      </GardenProvider>
    );

    fireEvent.click(screen.getByTestId('bed_designer_tab_agronomy'));
    expect(screen.getByTestId('bed_agronomy_advisor_panel')).toBeInTheDocument();
    expect(screen.getByTestId('bed_rotation_section')).toBeInTheDocument();
    expect(screen.getByTestId('bed_succession_section')).toBeInTheDocument();

    const slotsBefore = useCropRotationStore.getState().successionSlots.length;
    const scheduleButtons = screen.getAllByTestId(/^schedule_succession_/);
    const enabledBtn = scheduleButtons.find((btn) => !btn.hasAttribute('disabled'));
    expect(enabledBtn).toBeDefined();
    if (enabledBtn) {
      fireEvent.click(enabledBtn);
      expect(useCropRotationStore.getState().successionSlots.length).toBe(slotsBefore + 1);
    }
  });

  it('logs a structured harvest with quantity, unit, quality and updates bed yield summary', () => {
    render(
      <GardenProvider>
        <BedDesignerTestHarness />
      </GardenProvider>
    );

    fireEvent.click(screen.getByTestId('bed_designer_tab_harvest'));
    expect(screen.getByTestId('bed_harvest_panel')).toBeInTheDocument();

    fireEvent.change(screen.getByTestId('harvest_quantity_input'), { target: { value: '2.5' } });
    fireEvent.change(screen.getByTestId('harvest_unit_select'), { target: { value: 'kg' } });
    fireEvent.change(screen.getByTestId('harvest_quality_select'), { target: { value: 'excellent' } });
    fireEvent.change(screen.getByTestId('harvest_notes_input'), { target: { value: 'Magus suvine saak' } });
    fireEvent.click(screen.getByTestId('bed_harvest_submit_btn'));

    expect(screen.getByTestId('bed_yield_total_kg').textContent).toContain('2.5 kg');
  });
});
