import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { renderHook } from '@testing-library/react';
import { GardenProvider, useGarden } from '../../context/GardenContext';
import { InteractiveGardenCanvas } from '../InteractiveGardenCanvas';
import {
  GROWTH_TRANSITION_SETTLE_MS,
  useGrowthStageTransitions,
  type CompactGrowthEntry
} from '../../hooks/useGrowthStageTransitions';
import { useCropRotationStore } from '../../stores/cropRotationStore';

const GrowthCanvasHarness: React.FC = () => {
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

describe('useGrowthStageTransitions', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('tracks per-planting cleanup timers independently so overlapping transitions never strand bursts', () => {
    const initial = new Map<string, CompactGrowthEntry>();
    const { result, rerender } = renderHook(
      ({ snapshot, enabled, resetKey }) => useGrowthStageTransitions(snapshot, enabled, resetKey),
      { initialProps: { snapshot: initial, enabled: true, resetKey: 'bed-1' } }
    );

    // Plant A at t=0
    const withA = new Map<string, CompactGrowthEntry>([
      ['a', { plantId: 'tomato', stage: 'germinating' }]
    ]);
    rerender({ snapshot: withA, enabled: true, resetKey: 'bed-1' });
    expect(result.current.get('a')?.kind).toBe('sprout');

    // Advance 400ms and plant B — A's cleanup timer MUST NOT be cancelled
    act(() => {
      vi.advanceTimersByTime(400);
    });
    const withAB = new Map<string, CompactGrowthEntry>([
      ['a', { plantId: 'tomato', stage: 'germinating' }],
      ['b', { plantId: 'carrot', stage: 'germinating' }]
    ]);
    rerender({ snapshot: withAB, enabled: true, resetKey: 'bed-1' });
    expect(result.current.get('a')?.kind).toBe('sprout');
    expect(result.current.get('b')?.kind).toBe('sprout');

    // Advance 520ms (total 920ms for A, 520ms for B): A settled, B still bursting
    act(() => {
      vi.advanceTimersByTime(520);
    });
    expect(result.current.has('a')).toBe(false);
    expect(result.current.get('b')?.kind).toBe('sprout');

    // Advance remaining 400ms: B settled cleanly
    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(result.current.size).toBe(0);
  });

  it('clears pending bursts immediately when disabled or resetKey changes', () => {
    const initial = new Map<string, CompactGrowthEntry>([
      ['a', { plantId: 'tomato', stage: 'vegetative' }]
    ]);
    const { result, rerender } = renderHook(
      ({ snapshot, enabled, resetKey }) => useGrowthStageTransitions(snapshot, enabled, resetKey),
      { initialProps: { snapshot: initial, enabled: true, resetKey: 'bed-1' } }
    );

    const bloomed = new Map<string, CompactGrowthEntry>([
      ['a', { plantId: 'tomato', stage: 'flowering' }]
    ]);
    rerender({ snapshot: bloomed, enabled: true, resetKey: 'bed-1' });
    expect(result.current.get('a')?.kind).toBe('bloom');

    rerender({ snapshot: bloomed, enabled: false, resetKey: 'bed-1' });
    expect(result.current.size).toBe(0);

    // Re-enabling without further stage change does not replay old burst
    rerender({ snapshot: bloomed, enabled: true, resetKey: 'bed-1' });
    expect(result.current.size).toBe(0);
  });
});

describe('Plant growth stage animations on InteractiveGardenCanvas', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-reduced-motion');
    useCropRotationStore.getState().resetToDemoHistory();
    vi.useFakeTimers();
  });

  afterEach(() => {
    document.documentElement.removeAttribute('data-reduced-motion');
    vi.useRealTimers();
  });

  it('triggers spring sprout burst on planting and bloom burst on season preview, then cleans up cleanly', () => {
    const { container } = render(
      <GardenProvider>
        <GrowthCanvasHarness />
      </GardenProvider>
    );

    // Plant on an empty cell in bed_1
    const allCells = screen.getAllByTestId(/^canvas_cell_\d+_\d+$/);
    const emptyCell = allCells.find(
      (el) => el.getAttribute('data-cell-usable') === 'true' && !el.querySelector('.kulv-plant-stage-icon')
    );
    expect(emptyCell).toBeDefined();
    fireEvent.click(emptyCell!);

    // Newly planted crop shows sprout animation & single-shot petal burst
    expect(emptyCell!.querySelector('.kulv-spring-sprout')).not.toBeNull();
    expect(emptyCell!.querySelector('.kulv-growth-petal-burst')).not.toBeNull();

    act(() => {
      vi.advanceTimersByTime(GROWTH_TRANSITION_SETTLE_MS + 20);
    });
    expect(emptyCell!.querySelector('.kulv-growth-petal-burst')).toBeNull();

    // Open View Options and step growth preview forward to +7 weeks (49 days)
    fireEvent.click(screen.getByTestId('bed_view_options_toggle'));
    expect(screen.getByTestId('toggle_growth_stages_btn')).toHaveAttribute('aria-pressed', 'true');
    expect(container.querySelectorAll('[data-testid^="canvas_growth_arc_"]').length).toBeGreaterThan(0);
    expect(screen.getByTestId('growth_stage_legend')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('growth_preview_step_49'));
    expect(container.querySelectorAll('.kulv-stage-bloom-unfold').length).toBeGreaterThan(0);
    expect(container.querySelectorAll('.kulv-growth-petal-burst').length).toBeGreaterThan(0);
    expect(container.querySelectorAll('.kulv-stage-blossom-cluster').length).toBeGreaterThan(0);

    // Legend reflects live counts matching the planted cells
    const legendHarvest = screen.getByTestId('growth_legend_harvest_ready');
    const legendFlower = screen.getByTestId('growth_legend_flowering');
    expect(legendHarvest.textContent).toMatch(/\d+/);
    expect(legendFlower.textContent).toMatch(/\d+/);

    act(() => {
      vi.advanceTimersByTime(GROWTH_TRANSITION_SETTLE_MS + 20);
    });
    expect(container.querySelectorAll('.kulv-growth-petal-burst').length).toBe(0);

    // Toggle growth stages off hides arcs and blossom corners
    fireEvent.click(screen.getByTestId('toggle_growth_stages_btn'));
    expect(screen.getByTestId('toggle_growth_stages_btn')).toHaveAttribute('aria-pressed', 'false');
    expect(container.querySelectorAll('[data-testid^="canvas_growth_arc_"]').length).toBe(0);
    expect(container.querySelectorAll('.kulv-stage-blossom-cluster').length).toBe(0);
  });

  it('keeps SVG blossom corner translation isolated from CSS unfurl animation in Free mode', () => {
    const { container } = render(
      <GardenProvider>
        <GrowthCanvasHarness />
      </GardenProvider>
    );

    fireEvent.click(screen.getByTestId('bed_view_options_toggle'));
    fireEvent.click(screen.getByTestId('bed_mode_free_btn'));
    fireEvent.click(screen.getByTestId('growth_preview_step_77'));

    const svg = screen.getByTestId('free_placement_bed_svg');
    const blossomGroups = svg.querySelectorAll('.kulv-stage-blossom-cluster');
    expect(blossomGroups.length).toBeGreaterThan(0);

    // Outer positioning <g> holds transform="translate(...) scale(...)", inner <g> holds animation class
    blossomGroups.forEach((group) => {
      expect(group.getAttribute('transform')).toBeNull();
      expect(group.parentElement?.getAttribute('transform')).toMatch(/^translate\(/);
    });
    expect(container.querySelectorAll('[data-growth-stage]').length).toBeGreaterThan(0);

    // Selecting a free-placed node shows the parity growth status hairline bar
    const firstNode = svg.querySelector('[data-free-node="true"]');
    expect(firstNode).not.toBeNull();
    fireEvent.click(firstNode!);
    expect(screen.getByTestId('free_inspected_growth_status')).toBeInTheDocument();
  });

  it('jumps directly to final bloom snapshot instead of auto-playing when Still Mode is enabled', () => {
    document.documentElement.setAttribute('data-reduced-motion', 'true');

    render(
      <GardenProvider>
        <GrowthCanvasHarness />
      </GardenProvider>
    );

    fireEvent.click(screen.getByTestId('bed_view_options_toggle'));
    fireEvent.click(screen.getByTestId('growth_preview_play_btn'));

    expect(screen.getByTestId('growth_preview_step_77')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('growth_preview_play_btn')).toHaveAttribute('aria-pressed', 'false');
  });
});
