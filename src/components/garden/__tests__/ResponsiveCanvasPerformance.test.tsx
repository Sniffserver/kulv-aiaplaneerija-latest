import React, { useState } from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { CompanionConnectionOverlay } from '../CompanionConnectionOverlay';
import { CompanionInspectorPanel } from '../CompanionInspectorPanel';
import { CompanionLegend } from '../CompanionLegend';
import { CanvasMinimap } from '../CanvasMinimap';
import { useYardViewportGestures } from '../../../hooks/garden/useYardViewportGestures';
import {
  buildFreeCompanionConnections,
  buildGridCompanionConnections,
  buildYardCompanionConnections,
  CompanionConnectionEdge,
  updateFreeCompanionConnectionsForMovedNode,
  updateYardCompanionConnectionsForMovedBed
} from '../../../logic/companionConnectionEngine';
import { CompanionEngine } from '../../../logic/companionEngine';
import { SpacingNode } from '../../../logic/bedDesignerEngine';
import { DEFAULT_PLANTS } from '../../../data/defaultPlants';
import { BedPlantingCell, GardenBed, GardenEntity, YardPlan } from '../../../types';

const SAMPLE_PLANTINGS: BedPlantingCell[] = [
  {
    id: 'p_tomat',
    bedId: 'bed_1',
    plantId: 'tomat',
    plantName: 'Tomat',
    plantIcon: '🍅',
    gridX: 0,
    gridY: 0,
    xCm: 30,
    yCm: 30,
    year: 2026,
    dateAdded: '2026-05-01'
  },
  {
    id: 'p_basiilik',
    bedId: 'bed_1',
    plantId: 'basiilik',
    plantName: 'Basiilik',
    plantIcon: '🌿',
    gridX: 1,
    gridY: 0,
    xCm: 70,
    yCm: 30,
    year: 2026,
    dateAdded: '2026-05-01'
  },
  {
    id: 'p_porgand',
    bedId: 'bed_1',
    plantId: 'porgand',
    plantName: 'Porgand',
    plantIcon: '🥕',
    gridX: 2,
    gridY: 0,
    xCm: 140,
    yCm: 30,
    year: 2026,
    dateAdded: '2026-05-01'
  },
  {
    id: 'p_sibul',
    bedId: 'bed_1',
    plantId: 'sibul',
    plantName: 'Sibul',
    plantIcon: '🧅',
    gridX: 3,
    gridY: 0,
    xCm: 175,
    yCm: 30,
    year: 2026,
    dateAdded: '2026-05-01'
  }
];

function createBedAndEntity(id: string, x: number, y: number, plantings: BedPlantingCell[]): { bed: GardenBed; entity: GardenEntity } {
  const bed: GardenBed = {
    id,
    name: `Peenar ${id}`,
    type: 'raisedBed',
    x,
    y,
    length: 2,
    width: 1,
    height: 0.4,
    rotation: 0,
    coverType: 'none',
    calculatedSunHours: 8,
    notes: '',
    plantings: plantings.map((p) => ({ ...p, id: `${id}_${p.id}`, bedId: id }))
  };
  const entity: GardenEntity = {
    id,
    name: `Peenar ${id}`,
    category: 'bed',
    subType: 'raised_bed',
    shapeType: 'rectangle',
    x,
    y,
    width: 1,
    length: 2,
    heightM: 0.4,
    rotation: 0,
    color: '#5C4837',
    icon: '🌱',
    visible: true,
    shadowCasting: false,
    zIndex: 1,
    createdAt: '2026-05-01T00:00:00Z',
    updatedAt: '2026-05-01T00:00:00Z',
    bedData: bed
  };
  return { bed, entity };
}

function setViewportSize(width: number, height: number) {
  Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: width });
  Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: height });
  window.dispatchEvent(new Event('resize'));
}

describe('Responsive UX and Performance (Canvas, Companion Overlays & Inspector)', () => {
  afterEach(() => {
    setViewportSize(1280, 800);
  });

  it('supports touch-first tap-to-inspect pairing cards with 44px dismiss button and Escape close (no hover required)', async () => {
    const edges = buildGridCompanionConnections(SAMPLE_PLANTINGS, 4, 2, DEFAULT_PLANTS, 'en');
    expect(edges.length).toBeGreaterThan(0);

    const Wrapper: React.FC = () => {
      const [hoveredEdge, setHoveredEdge] = useState<CompanionConnectionEdge | null>(null);
      return (
        <div style={{ position: 'relative', width: 400, height: 220 }}>
          <CompanionConnectionOverlay
            edges={edges}
            viewBoxWidth={400}
            viewBoxHeight={200}
            language="en"
            hoveredEdge={hoveredEdge}
            onHoverEdge={setHoveredEdge}
          />
        </div>
      );
    };

    const { container } = render(<Wrapper />);
    const targetEdge = edges[0];
    const hitPath = screen.getByTestId(`companion_edge_hit_${targetEdge.id}`);

    // Tap/click without any mouseEnter -> opens pinned interactive detail card
    fireEvent.click(hitPath);
    const card = screen.getByTestId('companion_connection_tooltip');
    expect(card).toHaveAttribute('role', 'dialog');
    expect(card).toHaveAttribute('data-pinned', 'true');

    const closeBtn = screen.getByTestId('companion_connection_tooltip_close');
    expect(closeBtn.className).toContain('min-h-[44px]');
    expect(closeBtn.className).toContain('min-w-[44px]');

    // Accessibility check while pinned detail card is open
    const axeResults = await axe(container);
    expect(axeResults.violations).toEqual([]);

    // Close via button
    fireEvent.click(closeBtn);
    expect(screen.queryByTestId('companion_connection_tooltip')).not.toBeInTheDocument();

    // Open via keyboard Enter & close via Escape
    fireEvent.keyDown(hitPath, { key: 'Enter' });
    expect(screen.getByTestId('companion_connection_tooltip')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('companion_connection_tooltip')).not.toBeInTheDocument();
  });

  it('isolates interactive controls from canvas touch panning while preserving 1-finger pan and 2-finger pinch-to-zoom', () => {
    const onCancelDrag = vi.fn();
    const onDragMove = vi.fn();
    const onDragEnd = vi.fn();

    const GestureHarness: React.FC = () => {
      const [zoom, setZoom] = useState(40);
      const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
      const gestures = useYardViewportGestures({
        zoom,
        panOffset,
        setZoom,
        setPanOffset,
        isDraggingEntity: false,
        onCancelEntityDrag: onCancelDrag,
        onEntityTouchDragMove: onDragMove,
        onEntityTouchDragEnd: onDragEnd
      });

      return (
        <div
          data-testid="canvas_surface"
          onTouchStart={gestures.handleCanvasTouchStart}
          onTouchMove={gestures.handleCanvasTouchMove}
          onTouchEnd={gestures.handleCanvasTouchEnd}
          onTouchCancel={gestures.handleCanvasTouchCancel}
        >
          <div data-testid="pan_readout">{`${panOffset.x},${panOffset.y}`}</div>
          <div data-testid="zoom_readout">{Math.round(zoom)}</div>
          <div data-canvas-control="true">
            <button type="button" data-testid="hud_btn">
              Zoom
            </button>
          </div>
        </div>
      );
    };

    render(<GestureHarness />);
    const surface = screen.getByTestId('canvas_surface');
    const hudBtn = screen.getByTestId('hud_btn');

    // 1. Touch starting on a HUD control must NOT pan the canvas
    fireEvent.touchStart(hudBtn, { touches: [{ clientX: 20, clientY: 20 }] });
    fireEvent.touchMove(surface, { touches: [{ clientX: 120, clientY: 120 }] });
    fireEvent.touchEnd(surface, { touches: [] });
    expect(screen.getByTestId('pan_readout').textContent).toBe('0,0');

    // 2. Single-finger drag on open canvas pans smoothly
    fireEvent.touchStart(surface, { touches: [{ clientX: 50, clientY: 60 }] });
    fireEvent.touchMove(surface, { touches: [{ clientX: 90, clientY: 110 }] });
    fireEvent.touchEnd(surface, { touches: [] });
    expect(screen.getByTestId('pan_readout').textContent).toBe('40,50');

    // 3. Two-finger pinch-to-zoom scales zoom smoothly
    fireEvent.touchStart(surface, {
      touches: [
        { clientX: 100, clientY: 100 },
        { clientX: 200, clientY: 100 }
      ]
    });
    fireEvent.touchMove(surface, {
      touches: [
        { clientX: 50, clientY: 100 },
        { clientX: 250, clientY: 100 }
      ]
    });
    fireEvent.touchEnd(surface, { touches: [] });
    expect(Number(screen.getByTestId('zoom_readout').textContent)).toBeGreaterThan(40);
  });

  it('renders CompanionInspectorPanel as responsive mobile bottom sheet + tablet side rail with backdrop dismiss & zero axe violations', async () => {
    const { entity: bed1 } = createBedAndEntity('bed_1', 1, 1, SAMPLE_PLANTINGS);
    const { entity: bed2 } = createBedAndEntity('bed_2', 2.4, 1, SAMPLE_PLANTINGS);
    const onClose = vi.fn();

    const { container } = render(
      <CompanionInspectorPanel
        selectedEntity={bed1}
        allEntities={[bed1, bed2]}
        allPlants={DEFAULT_PLANTS}
        language="en"
        filter="all"
        onFilterChange={vi.fn()}
        onClose={onClose}
        onSelectEntity={vi.fn()}
      />
    );

    const panel = screen.getByTestId('companion_inspector_panel');
    expect(panel.className).toContain('fixed');
    expect(panel.className).toContain('bottom-0');
    expect(panel.className).toContain('md:absolute');
    expect(panel.className).toContain('md:right-3');

    const backdrop = screen.getByTestId('companion_inspector_mobile_backdrop');
    expect(backdrop).toBeInTheDocument();

    const axeResults = await axe(container);
    expect(axeResults.violations).toEqual([]);

    fireEvent.click(backdrop);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('auto-collapses CompanionLegend and CanvasMinimap on narrow phones and short landscape screens, and cleans up resize listeners on unmount', () => {
    const addSpy = vi.spyOn(window, 'addEventListener');
    const removeSpy = vi.spyOn(window, 'removeEventListener');

    // Short landscape iPhone viewport (844 x 390)
    setViewportSize(844, 390);
    const plan: YardPlan = {
      id: 'plan_1',
      name: 'Aed',
      schemaVersion: 2,
      units: 'metric',
      northAngleDeg: 0,
      widthM: 20,
      lengthM: 25,
      entities: [],
      layers: []
    };

    const { unmount } = render(
      <>
        <CompanionLegend language="en" visible />
        <CanvasMinimap
          plan={plan}
          entities={[]}
          zoom={30}
          panOffset={{ x: 0, y: 0 }}
          canvasWidth={600}
          canvasHeight={360}
          onPanChange={vi.fn()}
          language="en"
        />
      </>
    );

    const legendToggle = screen.getByRole('button', { name: /Expand companion legend/i });
    expect(legendToggle).toHaveAttribute('aria-expanded', 'false');

    const minimapToggle = screen.getByRole('button', { name: /Toggle plot minimap/i });
    expect(minimapToggle).toHaveAttribute('aria-expanded', 'false');

    const resizeAddCount = addSpy.mock.calls.filter(([evt]) => evt === 'resize').length;
    expect(resizeAddCount).toBeGreaterThanOrEqual(2);

    unmount();
    const resizeRemoveCount = removeSpy.mock.calls.filter(([evt]) => evt === 'resize').length;
    expect(resizeRemoveCount).toBeGreaterThanOrEqual(resizeAddCount);

    addSpy.mockRestore();
    removeSpy.mockRestore();
  });

  it('updates ONLY the moved item during drag while preserving unaffected edge references identically', () => {
    // 1. Free-placement incremental single-node drag
    const spacingNodes: SpacingNode[] = SAMPLE_PLANTINGS.map((planting) => ({
      planting,
      plant: DEFAULT_PLANTS.find((p) => p.id === planting.plantId) ?? null,
      xCm: planting.xCm ?? 40,
      yCm: planting.yCm ?? 30,
      spacingCm: 30,
      rowSpacingCm: 30,
      radiusCm: 15,
      canopyTier: 'medium' as const,
      isCrowded: false,
      crowdCount: 0,
      overlapsWith: []
    }));

    const baseFreeEdges = buildFreeCompanionConnections(spacingNodes, DEFAULT_PLANTS, 'en', 'all', null);
    const untouchedBefore = baseFreeEdges.filter(
      (e) => e.sourceNodeId !== 'p_tomat' && e.targetNodeId !== 'p_tomat'
    );
    expect(untouchedBefore.length).toBeGreaterThan(0);

    const movedFreeEdges = updateFreeCompanionConnectionsForMovedNode(
      baseFreeEdges,
      spacingNodes,
      DEFAULT_PLANTS,
      'en',
      'all',
      { plantingId: 'p_tomat', xCm: 45, yCm: 42 }
    );

    for (const orig of untouchedBefore) {
      const after = movedFreeEdges.find((e) => e.id === orig.id);
      // Exact object identity preserved (zero recomputation for unaffected pairs)
      expect(after).toBe(orig);
    }

    const movedTomatEdge = movedFreeEdges.find(
      (e) => e.sourceNodeId === 'p_tomat' || e.targetNodeId === 'p_tomat'
    );
    expect(movedTomatEdge).toBeDefined();
    expect(movedTomatEdge!.x1 === 45 || movedTomatEdge!.x2 === 45).toBe(true);

    // 2. Yard incremental single-bed drag
    const { bed: bedA, entity: entA } = createBedAndEntity('bed_a', 1, 1, SAMPLE_PLANTINGS.slice(0, 2));
    const { bed: bedB, entity: entB } = createBedAndEntity('bed_b', 10, 10, SAMPLE_PLANTINGS.slice(2, 4));
    const baseYardEdges = buildYardCompanionConnections(
      [entA, entB],
      [bedA, bedB],
      40,
      DEFAULT_PLANTS,
      'en',
      'all',
      1.8
    );

    const untouchedYardBefore = baseYardEdges.filter(
      (e) => e.sourceBedId !== 'bed_a' && e.targetBedId !== 'bed_a'
    );
    expect(untouchedYardBefore.length).toBeGreaterThan(0);

    const movedYardEdges = updateYardCompanionConnectionsForMovedBed(
      baseYardEdges,
      [entA, entB],
      [bedA, bedB],
      40,
      DEFAULT_PLANTS,
      'en',
      'all',
      { id: 'bed_a', x: 2.5, y: 1.5 },
      1.8
    );

    for (const orig of untouchedYardBefore) {
      const after = movedYardEdges.find((e) => e.id === orig.id);
      expect(after).toBe(orig);
    }
  });

  it('keeps large-garden companion calculations and pair caching fast across 60 beds (240 plantings)', () => {
    const beds: GardenBed[] = [];
    const entities: GardenEntity[] = [];

    for (let i = 0; i < 60; i++) {
      const col = i % 10;
      const row = Math.floor(i / 10);
      const { bed, entity } = createBedAndEntity(
        `large_bed_${i}`,
        col * 2.2,
        row * 3.2,
        SAMPLE_PLANTINGS
      );
      beds.push(bed);
      entities.push(entity);
    }

    // Verify memoized pair cache returns identical object reference
    const pairFirst = CompanionEngine.evaluatePair('tomat', 'basiilik', DEFAULT_PLANTS, 'en');
    const pairSecond = CompanionEngine.evaluatePair('tomat', 'basiilik', DEFAULT_PLANTS, 'en');
    expect(pairSecond).toBe(pairFirst);

    const startFull = performance.now();
    const baseEdges = buildYardCompanionConnections(entities, beds, 30, DEFAULT_PLANTS, 'en', 'all', 1.8);
    const fullDurationMs = performance.now() - startFull;
    expect(baseEdges.length).toBeGreaterThan(0);
    expect(fullDurationMs).toBeLessThan(800);

    const startIncremental = performance.now();
    const draggedEdges = updateYardCompanionConnectionsForMovedBed(
      baseEdges,
      entities,
      beds,
      30,
      DEFAULT_PLANTS,
      'en',
      'all',
      { id: 'large_bed_0', x: 0.4, y: 0.3 },
      1.8
    );
    const incDurationMs = performance.now() - startIncremental;
    expect(draggedEdges.length).toBeGreaterThan(0);
    expect(incDurationMs).toBeLessThan(150);

    const startCross = performance.now();
    const nearby = CompanionEngine.evaluateCrossBedInteractionsForEntity(
      entities[0],
      entities,
      DEFAULT_PLANTS,
      1.5,
      'en'
    );
    const crossDurationMs = performance.now() - startCross;
    expect(Array.isArray(nearby)).toBe(true);
    expect(crossDurationMs).toBeLessThan(100);
  });
});
