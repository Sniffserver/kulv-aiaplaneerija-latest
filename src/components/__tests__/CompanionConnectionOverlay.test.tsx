import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { axe } from 'vitest-axe';
import {
  CompanionConnectionOverlay,
  CompanionConnectionTooltip
} from '../garden/CompanionConnectionOverlay';
import { CompanionOverlayLayer } from '../garden/CompanionOverlayLayer';
import {
  buildGridCompanionConnections,
  CompanionConnectionEdge
} from '../../logic/companionConnectionEngine';
import { DEFAULT_PLANTS } from '../../data/defaultPlants';
import { BedPlantingCell, GardenBed, GardenEntity } from '../../types';

const SAMPLE_PLANTINGS: BedPlantingCell[] = [
  {
    id: 'p_tomat',
    bedId: 'bed_yard_1',
    plantId: 'tomat',
    plantName: 'Tomat',
    plantIcon: '🍅',
    gridX: 0,
    gridY: 0,
    year: 2026,
    dateAdded: '2026-05-01'
  },
  {
    id: 'p_basiilik',
    bedId: 'bed_yard_1',
    plantId: 'basiilik',
    plantName: 'Basiilik',
    plantIcon: '🌿',
    gridX: 1,
    gridY: 0,
    year: 2026,
    dateAdded: '2026-05-01'
  },
  {
    id: 'p_kartul',
    bedId: 'bed_yard_1',
    plantId: 'kartul',
    plantName: 'Kartul',
    plantIcon: '🥔',
    gridX: 0,
    gridY: 1,
    year: 2026,
    dateAdded: '2026-05-01'
  }
];

describe('CompanionConnectionOverlay & Yard CompanionOverlayLayer', () => {
  it('renders curved green positive and dashed red negative arcs with hover spotlight & concise tooltip', async () => {
    const edges = buildGridCompanionConnections(SAMPLE_PLANTINGS, 4, 2, DEFAULT_PLANTS, 'en');

    const Wrapper: React.FC = () => {
      const [hoveredEdge, setHoveredEdge] = React.useState<CompanionConnectionEdge | null>(null);
      return (
        <div style={{ position: 'relative', width: 400, height: 200 }}>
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

    const overlay = screen.getByTestId('companion_connection_overlay');
    expect(overlay).toBeInTheDocument();

    const beneficialGroup = container.querySelector('[data-classification="beneficial"]');
    const conflictGroup = container.querySelector('[data-classification="incompatible"]');
    expect(beneficialGroup).not.toBeNull();
    expect(conflictGroup).not.toBeNull();

    // Verify curved quadratic Bézier paths and solid vs dashed pattern signaling
    const beneficialPaths = beneficialGroup!.querySelectorAll('path');
    expect(beneficialPaths[1].getAttribute('d')).toContain(' Q ');
    expect(beneficialPaths[1].getAttribute('stroke-dasharray')).toBeNull();

    const conflictPaths = conflictGroup!.querySelectorAll('path');
    expect(conflictPaths[1].getAttribute('d')).toContain(' Q ');
    expect(conflictPaths[1].getAttribute('stroke-dasharray')).toBeTruthy();

    // Hover conflict hit-path -> shows concise tooltip and dims non-hovered curves
    const conflictEdge = edges.find((e) => e.classification === 'incompatible')!;
    const hitPath = screen.getByTestId(`companion_edge_hit_${conflictEdge.id}`);
    fireEvent.mouseEnter(hitPath);

    const tooltip = screen.getByTestId('companion_connection_tooltip');
    expect(tooltip).toBeInTheDocument();
    expect(tooltip).toHaveAttribute('data-classification', 'incompatible');
    expect(tooltip.textContent).toContain('Incompatible conflict');
    expect(beneficialGroup!.getAttribute('opacity')).toBe('0.16');
    expect(conflictGroup!.getAttribute('opacity')).toBe('1');

    // Run axe accessibility audit while tooltip is open
    const results = await axe(container);
    expect(results.violations).toEqual([]);

    fireEvent.mouseLeave(hitPath);
    expect(screen.queryByTestId('companion_connection_tooltip')).not.toBeInTheDocument();
  });

  it('spotlights only edges connected to the active selected/hovered plant node', () => {
    const edges = buildGridCompanionConnections(SAMPLE_PLANTINGS, 4, 2, DEFAULT_PLANTS, 'en');
    const { container } = render(
      <div style={{ position: 'relative', width: 400, height: 200 }}>
        <CompanionConnectionOverlay
          edges={edges}
          viewBoxWidth={400}
          viewBoxHeight={200}
          language="en"
          spotlightNodeIds={['p_basiilik']}
          hoveredEdge={null}
          onHoverEdge={vi.fn()}
        />
      </div>
    );

    const basilEdge = edges.find((e) => e.sourceNodeId === 'p_basiilik' || e.targetNodeId === 'p_basiilik')!;
    const potatoEdge = edges.find((e) => e.sourceNodeId === 'p_kartul' || e.targetNodeId === 'p_kartul')!;

    expect(
      container.querySelector(`[data-testid="companion_edge_${basilEdge.id}"]`)?.getAttribute('data-spotlight')
    ).toBe('true');
    expect(
      container.querySelector(`[data-testid="companion_edge_${potatoEdge.id}"]`)?.getAttribute('data-spotlight')
    ).toBe('false');
    expect(
      container.querySelector(`[data-testid="companion_edge_${potatoEdge.id}"]`)?.getAttribute('opacity')
    ).toBe('0.16');
  });

  it('renders CompanionConnectionTooltip with beneficial styling and distance readout', () => {
    const edges = buildGridCompanionConnections(SAMPLE_PLANTINGS, 4, 2, DEFAULT_PLANTS, 'en');
    const goodEdge = edges.find((e) => e.classification === 'beneficial')!;

    render(
      <div style={{ position: 'relative', width: 400, height: 200 }}>
        <CompanionConnectionTooltip
          edge={goodEdge}
          anchorXRatio={0.5}
          anchorYRatio={0.5}
          language="en"
        />
      </div>
    );

    const tooltip = screen.getByTestId('companion_connection_tooltip');
    expect(tooltip).toHaveAttribute('data-classification', 'beneficial');
    expect(tooltip.textContent).toContain('Beneficial pairing');
    expect(tooltip.textContent).toContain('50 cm');
  });

  it('renders curved species-to-species overlay inside Yard CompanionOverlayLayer and filters by type', () => {
    const bedA: GardenBed = {
      id: 'bed_yard_1',
      name: 'Peenar 1',
      type: 'raisedBed',
      x: 1,
      y: 1,
      length: 2,
      width: 1,
      height: 0.4,
      rotation: 0,
      coverType: 'none',
      calculatedSunHours: 8,
      notes: '',
      plantings: SAMPLE_PLANTINGS
    };
    const entities: GardenEntity[] = [
      {
        id: 'bed_yard_1',
        name: 'Peenar 1',
        category: 'bed',
        subType: 'raised_bed',
        shapeType: 'rectangle',
        x: 1,
        y: 1,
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
        bedData: bedA
      }
    ];

    const onHoverSpeciesEdge = vi.fn();
    const { container, rerender } = render(
      <svg width={400} height={400}>
        <CompanionOverlayLayer
          entities={entities}
          beds={[bedA]}
          selectedEntityId="bed_yard_1"
          hoveredEntityId={null}
          zoom={40}
          allPlants={DEFAULT_PLANTS}
          language="en"
          filter="all"
          onHoverSpeciesEdge={onHoverSpeciesEdge}
          onSelectEntity={vi.fn()}
        />
      </svg>
    );

    const layer = screen.getByTestId('yard_species_connection_layer');
    expect(layer).toBeInTheDocument();
    expect(container.querySelectorAll('[data-connection-edge="true"]').length).toBeGreaterThanOrEqual(2);

    // Filter to incompatible only -> beneficial links disappear
    rerender(
      <svg width={400} height={400}>
        <CompanionOverlayLayer
          entities={entities}
          beds={[bedA]}
          selectedEntityId="bed_yard_1"
          hoveredEntityId={null}
          zoom={40}
          allPlants={DEFAULT_PLANTS}
          language="en"
          filter="incompatible"
          onHoverSpeciesEdge={onHoverSpeciesEdge}
          onSelectEntity={vi.fn()}
        />
      </svg>
    );

    const remainingEdges = Array.from(container.querySelectorAll('[data-connection-edge="true"]'));
    expect(remainingEdges.length).toBeGreaterThan(0);
    expect(remainingEdges.every((el) => el.getAttribute('data-classification') === 'incompatible')).toBe(true);
  });
});
