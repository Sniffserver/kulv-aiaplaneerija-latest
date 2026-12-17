import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { YardMasterPlanCanvas } from '../YardMasterPlanCanvas';
import { useYardStore } from '../../../stores/yardStore';
import { GardenEntity, YardPlan } from '../../../types';
import { EntityPreset } from '../../../data/gardenEntityPresets';

vi.mock('../../../context/GardenContext', () => ({
  useGarden: () => ({
    settings: {
      lat: 59.437,
      advancedMode: true
    },
    language: 'et',
    t: (key: string) => key,
    beds: [],
    plants: []
  })
}));

function createTestPlan(entities: GardenEntity[] = []): YardPlan {
  const now = '2026-05-01T10:00:00.000Z';
  return {
    id: 'test-plan',
    schemaVersion: 2,
    units: 'metric',
    name: 'Test Krunt',
    widthM: 20,
    lengthM: 20,
    northAngleDeg: 0,
    layers: [
      { id: 'beds', name: 'Peenrad', visible: true, locked: false },
      { id: 'trees', name: 'Puud', visible: true, locked: false },
      { id: 'structures', name: 'Ehitised', visible: true, locked: false },
      { id: 'infrastructure', name: 'Teed ja vesi', visible: true, locked: false }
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
    id: 'bed-alpha',
    name: 'Kõrgpeenar A',
    category: 'bed',
    subType: 'raisedBed',
    icon: '🌱',
    x: 2,
    y: 2,
    rotation: 0,
    shapeType: 'rectangle',
    width: 2,
    length: 3,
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

describe('YardMasterPlanCanvas — Phase 3 Interaction Regressions', () => {
  beforeEach(() => {
    useYardStore.getState().setPlan(createTestPlan());
    useYardStore.temporal.getState().clear();
  });

  it('renders empty state overlay and adds first raised bed on click', async () => {
    const user = userEvent.setup();
    render(<YardMasterPlanCanvas />);

    expect(screen.getByTestId('empty_yard_plan_overlay')).toBeInTheDocument();
    await user.click(screen.getByTestId('empty_plan_add_bed_btn'));

    expect(screen.queryByTestId('empty_yard_plan_overlay')).toBeNull();
    expect(useYardStore.getState().plan.entities).toHaveLength(1);
  });

  it('supports selection, inspector actions, and keyboard shortcuts (nudge, rotate, duplicate, delete, undo)', async () => {
    const user = userEvent.setup();
    useYardStore.getState().setPlan(createTestPlan([makeEntity()]));
    useYardStore.temporal.getState().clear();

    render(<YardMasterPlanCanvas />);

    const entityNode = screen.getByTestId('yard_entity_bed-alpha');
    fireEvent.mouseDown(entityNode, { clientX: 100, clientY: 100 });
    fireEvent.mouseUp(entityNode);

    expect(screen.getByTestId('yard_entity_inspector')).toHaveTextContent('Kõrgpeenar A');

    // Rotate via button (+45°) and keyboard R (+45° -> 90°)
    await user.click(screen.getByTestId('rotate_selected_entity_btn'));
    expect(useYardStore.getState().plan.entities[0].rotation).toBe(45);

    fireEvent.keyDown(window, { key: 'r' });
    expect(useYardStore.getState().plan.entities[0].rotation).toBe(90);

    // Nudge via Shift+ArrowRight (+1.0m)
    fireEvent.keyDown(window, { key: 'ArrowRight', shiftKey: true });
    expect(useYardStore.getState().plan.entities[0].x).toBe(3);

    // Duplicate via Ctrl+D
    fireEvent.keyDown(window, { key: 'd', ctrlKey: true });
    expect(useYardStore.getState().plan.entities).toHaveLength(2);

    // Delete duplicated entity via Delete key, then undo via Ctrl+Z
    fireEvent.keyDown(window, { key: 'Delete' });
    expect(useYardStore.getState().plan.entities.filter((e) => !e.deletedAt)).toHaveLength(1);

    fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
    expect(useYardStore.getState().plan.entities.filter((e) => !e.deletedAt)).toHaveLength(2);
  });

  it('drags entity with snapping and surfaces non-blocking overlap warnings during drag and in inspector', () => {
    const bedA = makeEntity({ id: 'bed-a', name: 'Peenar A', x: 2, y: 2, width: 2, length: 3 });
    const bedB = makeEntity({ id: 'bed-b', name: 'Peenar B', x: 6, y: 2, width: 2, length: 3 });
    useYardStore.getState().setPlan(createTestPlan([bedA, bedB]));

    render(<YardMasterPlanCanvas />);
    const svg = screen.getByRole('group', { name: /Interaktiivne 2D aiakrundiplaan/i });
    const entityA = screen.getByTestId('yard_entity_bed-a');

    // Default zoom is 24 px/m: dragging right by 96px (+4m) places bedA directly onto bedB at x = 6
    fireEvent.mouseDown(entityA, { clientX: 100, clientY: 100 });
    fireEvent.mouseMove(svg, { clientX: 196, clientY: 100 });

    // Non-blocking overlap warning banner and SVG outline should appear during drag
    expect(screen.getByTestId('yard_overlap_warning_banner')).toHaveTextContent('Peenar B');
    expect(screen.getByTestId('yard_entity_overlap_bed-a')).toBeInTheDocument();

    // Commit drop: placement is allowed (non-blocking) and inspector shows overlap notice
    fireEvent.mouseUp(svg);
    const updatedA = useYardStore.getState().plan.entities.find((e) => e.id === 'bed-a');
    expect(updatedA?.x).toBe(6);
    expect(screen.getByTestId('inspector_overlap_warning')).toHaveTextContent('Peenar B');
  });

  it('synchronizes zoom controls across mobile touch dock and keyboard shortcuts', async () => {
    const user = userEvent.setup();
    render(<YardMasterPlanCanvas />);

    const dock = screen.getByTestId('canvas_mobile_touch_dock');
    expect(dock).toHaveTextContent('100%');

    // Keyboard '+' steps zoom from 24 -> 28 (117%)
    fireEvent.keyDown(window, { key: '+' });
    expect(dock).toHaveTextContent('117%');

    // Keyboard '0' fits view -> zoom 22 (92%)
    fireEvent.keyDown(window, { key: '0' });
    expect(dock).toHaveTextContent('92%');

    // Clicking zoom level button cycles 22 -> 36 (150%)
    await user.click(screen.getByRole('button', { name: 'Suumi tase' }));
    expect(dock).toHaveTextContent('150%');
  });

  it('handles HTML5 dock preset drop with grid snapping and yard bounds clamping', () => {
    const onDropPreset = vi.fn();
    render(<YardMasterPlanCanvas onDropPreset={onDropPreset} />);

    const wrapper = screen.getByTestId('yard_canvas_touch_wrapper');
    const svg = screen.getByRole('group', { name: /Interaktiivne 2D aiakrundiplaan/i });
    vi.spyOn(svg, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 800,
      height: 600,
      right: 800,
      bottom: 600,
      x: 0,
      y: 0,
      toJSON: () => ({})
    });

    const preset: EntityPreset = {
      id: 'preset_bed',
      name: 'Kõrgpeenar',
      category: 'bed',
      subType: 'raisedBed',
      icon: '🌱',
      description: 'Test kõrgpeenar',
      defaultWidth: 2,
      defaultLength: 3,
      defaultHeight: 0.4,
      shapeType: 'rectangle',
      shadowCasting: true,
      materialType: 'wood',
      color: '#8A5D3B'
    };

    // Default panOffset = (40, 40), zoom = 24 -> client (160, 112) => world (5.0, 3.0)
    const dropEvent = new MouseEvent('drop', {
      bubbles: true,
      cancelable: true,
      clientX: 160,
      clientY: 112
    });
    Object.defineProperty(dropEvent, 'dataTransfer', {
      value: {
        getData: () => JSON.stringify(preset)
      }
    });
    fireEvent(wrapper, dropEvent);

    expect(onDropPreset).toHaveBeenCalledWith(preset, 5, 3);
  });

  it('supports polygon drawing tool completion and layer visibility toggling', async () => {
    const user = userEvent.setup();
    useYardStore.getState().setPlan(createTestPlan([makeEntity()]));

    render(<YardMasterPlanCanvas />);
    const svg = screen.getByRole('group', { name: /Interaktiivne 2D aiakrundiplaan/i });
    vi.spyOn(svg, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 800,
      height: 600,
      right: 800,
      bottom: 600,
      x: 0,
      y: 0,
      toJSON: () => ({})
    });

    // Toggle beds layer off -> entity disappears from SVG
    await user.click(screen.getByRole('button', { name: /Peida kiht Peenrad/i }));
    expect(screen.queryByTestId('yard_entity_bed-alpha')).toBeNull();

    // Toggle beds layer back on
    await user.click(screen.getByRole('button', { name: /Näita kihti Peenrad/i }));
    expect(screen.getByTestId('yard_entity_bed-alpha')).toBeInTheDocument();

    // Enter polygon drawing mode with 'p', place 3 vertices, finish shape
    fireEvent.keyDown(window, { key: 'p' });
    expect(screen.getByTestId('yard_drawing_helper_bar')).toBeInTheDocument();

    fireEvent.click(svg, { clientX: 88, clientY: 88 });
    fireEvent.click(svg, { clientX: 208, clientY: 88 });
    fireEvent.click(svg, { clientX: 136, clientY: 208 });
    await user.click(screen.getByTestId('finish_drawing_shape_btn'));

    expect(screen.queryByTestId('yard_drawing_helper_bar')).toBeNull();
    const polygonEntity = useYardStore.getState().plan.entities.find((e) => e.shapeType === 'polygon');
    expect(polygonEntity).toBeDefined();
    expect(polygonEntity?.customPolygon).toHaveLength(3);
  });
});
