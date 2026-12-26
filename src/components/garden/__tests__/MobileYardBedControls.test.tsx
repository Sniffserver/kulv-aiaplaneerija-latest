import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { YardMasterPlanCanvas } from '../YardMasterPlanCanvas';
import { YardCanvasSelectionBar } from '../YardCanvasSelectionBar';
import { YardPlanToolbar } from '../YardPlanToolbar';
import { useYardStore } from '../../../stores/yardStore';
import type { GardenBed, GardenEntity, YardPlan } from '../../../types';

vi.mock('../../../context/GardenContext', () => ({
  useGarden: () => ({
    settings: {
      lat: 59.437,
      lng: 24.754,
      advancedMode: true
    },
    language: 'en',
    t: (key: string) => key,
    beds: [],
    plants: []
  })
}));

function createTestPlan(entities: GardenEntity[] = []): YardPlan {
  const now = '2026-05-01T10:00:00.000Z';
  return {
    id: 'test-plan-mobile',
    schemaVersion: 2,
    units: 'metric',
    name: 'Mobile Yard',
    widthM: 20,
    lengthM: 20,
    northAngleDeg: 0,
    layers: [
      { id: 'beds', name: 'Beds', visible: true, locked: false },
      { id: 'trees', name: 'Trees', visible: true, locked: false },
      { id: 'structures', name: 'Structures', visible: true, locked: false },
      { id: 'infrastructure', name: 'Paths & Water', visible: true, locked: false }
    ],
    entities,
    trash: [],
    createdAt: now,
    updatedAt: now
  };
}

function makeEntity(overrides: Partial<GardenEntity> = {}): GardenEntity {
  const now = '2026-05-01T10:00:00.000Z';
  return {
    id: 'bed-mobile-1',
    name: 'North Raised Bed',
    category: 'bed',
    subType: 'raisedBed',
    icon: '🌱',
    x: 4,
    y: 4,
    rotation: 0,
    shapeType: 'rectangle',
    width: 1.2,
    length: 2.4,
    heightM: 0.4,
    shadowCasting: true,
    materialType: 'wood',
    color: '#8A5D3B',
    zIndex: 20,
    layerId: 'beds',
    locked: false,
    visible: true,
    createdAt: now,
    updatedAt: now,
    ...overrides
  };
}

function makeMatchedBed(id = 'bed-mobile-1'): GardenBed {
  return {
    id,
    name: 'North Raised Bed',
    type: 'raisedBed',
    x: 4,
    y: 4,
    width: 1.2,
    length: 2.4,
    height: 0.4,
    rotation: 0,
    coverType: 'none',
    notes: '',
    plantings: [],
    calculatedSunHours: 7.5
  };
}

describe('Mobile Yard Bed Controls', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useYardStore.getState().setPlan(createTestPlan([makeEntity()]));
    useYardStore.temporal.getState().clear();
  });

  it('toggles Lock Beds in YardPlanToolbar with proper aria-pressed and zero axe violations', async () => {
    const user = userEvent.setup();
    const onToggleBedsLocked = vi.fn();

    const { container, rerender } = render(
      <YardPlanToolbar
        language="en"
        t={(k) => k}
        canUndo={false}
        canRedo={false}
        onUndo={vi.fn()}
        onRedo={vi.fn()}
        showShortcutsModal={false}
        onOpenShortcuts={vi.fn()}
        showPresetsModal={false}
        onOpenPresets={vi.fn()}
        onOpenCadastral={vi.fn()}
        onOpenBinder={vi.fn()}
        onZoomIn={vi.fn()}
        onZoomOut={vi.fn()}
        onFitView={vi.fn()}
        snapToGrid={true}
        onToggleSnap={vi.fn()}
        bedsLocked={false}
        onToggleBedsLocked={onToggleBedsLocked}
        toolMode="select"
        onSelectTool={vi.fn()}
        deletedCount={0}
        showTrashDrawer={false}
        onToggleTrash={vi.fn()}
        showSunHeatmap={false}
        onToggleSunHeatmap={vi.fn()}
        showCompanionOverlay={false}
        onToggleCompanionOverlay={vi.fn()}
        solarHour={14}
        onChangeSolarHour={vi.fn()}
        solarAltitude={42}
        solarSeasonId="midsummer"
        onChangeSolarSeason={vi.fn()}
      />
    );

    const toggle = screen.getByTestId('yard_lock_beds_toggle');
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    expect(toggle).toHaveTextContent('Lock beds');

    await user.click(toggle);
    expect(onToggleBedsLocked).toHaveBeenCalledTimes(1);

    rerender(
      <YardPlanToolbar
        language="et"
        t={(k) => k}
        canUndo={false}
        canRedo={false}
        onUndo={vi.fn()}
        onRedo={vi.fn()}
        showShortcutsModal={false}
        onOpenShortcuts={vi.fn()}
        showPresetsModal={false}
        onOpenPresets={vi.fn()}
        onOpenCadastral={vi.fn()}
        onOpenBinder={vi.fn()}
        onZoomIn={vi.fn()}
        onZoomOut={vi.fn()}
        onFitView={vi.fn()}
        snapToGrid={true}
        onToggleSnap={vi.fn()}
        bedsLocked={true}
        onToggleBedsLocked={onToggleBedsLocked}
        toolMode="select"
        onSelectTool={vi.fn()}
        deletedCount={0}
        showTrashDrawer={false}
        onToggleTrash={vi.fn()}
        showSunHeatmap={false}
        onToggleSunHeatmap={vi.fn()}
        showCompanionOverlay={false}
        onToggleCompanionOverlay={vi.fn()}
        solarHour={14}
        onChangeSolarHour={vi.fn()}
        solarAltitude={42}
        solarSeasonId="midsummer"
        onChangeSolarSeason={vi.fn()}
      />
    );

    expect(screen.getByTestId('yard_lock_beds_toggle')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('yard_lock_beds_toggle')).toHaveTextContent('Lukus');

    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('supports step-size nudge, 90° rotate, undo, and sticky mobile bar with zero axe violations', async () => {
    const user = userEvent.setup();
    const onNudgeSelected = vi.fn();
    const onRotate90Selected = vi.fn();
    const onUndo = vi.fn();
    const onDeselect = vi.fn();
    const onSelectBedDetail = vi.fn();

    const { container } = render(
      <YardCanvasSelectionBar
        language="en"
        selectedEntity={makeEntity()}
        selectedMatchedBed={makeMatchedBed()}
        selectedBedSlotCount={12}
        beds={[makeMatchedBed()]}
        showMoveNudgePad={true}
        canEditSelectedShape={true}
        isEditingShape={false}
        canUndo={true}
        onUndo={onUndo}
        bedsLocked={true}
        onToggleBedsLocked={vi.fn()}
        onSelectBedDetail={onSelectBedDetail}
        onEditSelected={vi.fn()}
        onToggleMoveNudgePad={vi.fn()}
        onToggleEditShape={vi.fn()}
        onRotateSelected={vi.fn()}
        onRotate90Selected={onRotate90Selected}
        onDuplicateSelected={vi.fn()}
        onDeleteSelected={vi.fn()}
        onNudgeSelected={onNudgeSelected}
        onDeselect={onDeselect}
      />
    );

    // Desktop nudge pad step selection
    await user.click(screen.getByTestId('canvas_nudge_step_0.5'));
    await user.click(screen.getByTestId('canvas_nudge_right_btn'));
    expect(onNudgeSelected).toHaveBeenLastCalledWith(0.5, 0);

    // Desktop 90° rotate and undo
    await user.click(screen.getByTestId('canvas_rotate_90_btn'));
    expect(onRotate90Selected).toHaveBeenCalledTimes(1);

    await user.click(screen.getByTestId('canvas_selection_undo_btn'));
    expect(onUndo).toHaveBeenCalledTimes(1);

    // Sticky mobile bottom edit bar controls share step size state
    expect(screen.getByTestId('yard_mobile_edit_bar')).toBeInTheDocument();
    await user.click(screen.getByTestId('mobile_bar_step_1'));
    await user.click(screen.getByTestId('mobile_bar_nudge_down'));
    expect(onNudgeSelected).toHaveBeenLastCalledWith(0, 1);

    await user.click(screen.getByTestId('mobile_bar_nudge_left'));
    expect(onNudgeSelected).toHaveBeenLastCalledWith(-1, 0);

    await user.click(screen.getByTestId('mobile_bar_nudge_up'));
    expect(onNudgeSelected).toHaveBeenLastCalledWith(0, -1);

    await user.click(screen.getByTestId('mobile_bar_rotate_90'));
    expect(onRotate90Selected).toHaveBeenCalledTimes(2);

    await user.click(screen.getByTestId('mobile_bar_undo_btn'));
    expect(onUndo).toHaveBeenCalledTimes(2);

    await user.click(screen.getByTestId('mobile_bar_plant_btn'));
    expect(onSelectBedDetail).toHaveBeenCalledWith('bed-mobile-1');

    await user.click(screen.getByTestId('mobile_bar_close_btn'));
    expect(onDeselect).toHaveBeenCalledTimes(1);

    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('prevents accidental dragging when beds are locked while keeping tap-to-select and mobile controls active', async () => {
    const user = userEvent.setup();
    render(<YardMasterPlanCanvas />);

    const lockBtn = screen.getByTestId('yard_lock_beds_toggle');
    await user.click(lockBtn);
    expect(lockBtn).toHaveAttribute('aria-pressed', 'true');
    expect(window.localStorage.getItem('kulv_yard_beds_locked_v1')).toBe('true');

    const svg = screen.getByRole('group', { name: /Interactive 2D yard master plan/i });
    const entity = screen.getByTestId('yard_entity_bed-mobile-1');

    // Attempt to drag while locked -> bed should select, NOT move
    fireEvent.mouseDown(entity, { clientX: 100, clientY: 100 });
    fireEvent.mouseMove(svg, { clientX: 220, clientY: 100 });
    fireEvent.mouseUp(svg);

    expect(useYardStore.getState().plan.entities[0].x).toBe(4);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByTestId('yard_mobile_edit_bar')).toBeInTheDocument();

    // Precision nudge via mobile bar still moves the selected bed
    await user.click(screen.getByTestId('mobile_bar_step_0.5'));
    await user.click(screen.getByTestId('mobile_bar_nudge_right'));
    expect(useYardStore.getState().plan.entities[0].x).toBe(4.5);

    // 90-degree rotate works
    await user.click(screen.getByTestId('mobile_bar_rotate_90'));
    expect(useYardStore.getState().plan.entities[0].rotation).toBe(90);

    // Quick undo reverts the rotation, then reverts the nudge
    await user.click(screen.getByTestId('mobile_bar_undo_btn'));
    expect(useYardStore.getState().plan.entities[0].rotation).toBe(0);

    await user.click(screen.getByTestId('mobile_bar_undo_btn'));
    expect(useYardStore.getState().plan.entities[0].x).toBe(4);

    // Tapping Edit explicitly opens the BedInspector sheet
    await user.click(screen.getByTestId('canvas_selected_edit_btn'));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});
