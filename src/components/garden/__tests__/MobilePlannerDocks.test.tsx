import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { YardObjectDock } from '../YardObjectDock';
import { CanvasMinimap } from '../CanvasMinimap';
import { YardCanvasOverlayChrome } from '../YardCanvasHud';
import { BedPlantPickerDock } from '../bed-designer/BedPlantPickerDock';
import type { GardenEntity, Plant, SeedPacket, YardPlan } from '../../../types';

function setViewportWidth(width: number) {
  Object.defineProperty(window, 'innerWidth', {
    writable: true,
    configurable: true,
    value: width
  });
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('767px') ? width < 768 : false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn()
    }))
  });
}

const samplePlant: Plant = {
  id: 'tomato',
  name: 'Tomat',
  nameEn: 'Tomato',
  scientificName: 'Solanum lycopersicum',
  family: 'Solanaceae',
  icon: 'tomato',
  varieties: ['Valve', 'Mato'],
  optimalSowDateStart: '03-15',
  optimalPlantOutDate: '05-20',
  optimalHarvestDate: '08-10',
  spacingCm: 50,
  rowSpacingCm: 60,
  depthCm: 1,
  daysToMaturity: 75,
  sunNeed: 'full',
  sunHoursMin: 6,
  waterNeed: 'medium',
  weeksBeforeFrostSowIndoors: 6,
  weeksAfterFrostPlantOut: 2,
  greenhouseShiftWeeks: -2,
  companionsGood: ['basil'],
  companionsBad: ['potato'],
  description: 'Tomat',
  isNordicSuitable: true
};

const sampleBasil: Plant = {
  id: 'basil',
  name: 'Basiilik',
  nameEn: 'Basil',
  scientificName: 'Ocimum basilicum',
  family: 'Lamiaceae',
  icon: 'basil',
  varieties: [],
  optimalSowDateStart: '04-01',
  optimalPlantOutDate: '05-25',
  optimalHarvestDate: '07-15',
  spacingCm: 25,
  rowSpacingCm: 30,
  depthCm: 0.5,
  daysToMaturity: 50,
  sunNeed: 'full',
  sunHoursMin: 6,
  waterNeed: 'medium',
  weeksBeforeFrostSowIndoors: 4,
  weeksAfterFrostPlantOut: 2,
  greenhouseShiftWeeks: -1,
  companionsGood: ['tomato'],
  companionsBad: [],
  description: 'Basiilik',
  isNordicSuitable: true
};

const samplePacket: SeedPacket = {
  id: 'pkt-1',
  plantId: 'tomato',
  cropName: 'Tomat',
  variety: 'Valve',
  brand: 'Jõgeva',
  packetsRemaining: 2,
  seedsPerPacket: 20,
  purchaseYear: 2026,
  expiryYear: 2030,
  updatedAt: '2026-03-01T10:00:00.000Z'
};

const samplePlan: YardPlan = {
  id: 'plan-1',
  schemaVersion: 2,
  name: 'Test Yard',
  widthM: 20,
  lengthM: 20,
  northAngleDeg: 0,
  units: 'metric',
  layers: [],
  entities: []
};

const sampleEntity: GardenEntity = {
  id: 'bed-1',
  name: 'Peenar 1',
  category: 'bed',
  subType: 'raisedBed',
  x: 2,
  y: 3,
  rotation: 0,
  shapeType: 'rectangle',
  width: 1.2,
  length: 2.4,
  heightM: 0.4,
  locked: false,
  visible: true,
  layerId: 'layer-beds',
  shadowCasting: true,
  zIndex: 1,
  createdAt: '2026-03-01T10:00:00.000Z',
  updatedAt: '2026-03-01T10:00:00.000Z'
};

describe('Mobile Planner Docks & 44px Touch Targets', () => {
  beforeEach(() => {
    setViewportWidth(390);
  });

  it('auto-collapses YardObjectDock and its catalog tray on mobile when an entity is selected, and allows manual reopen', async () => {
    const { rerender, container } = render(
      <YardObjectDock
        onAddPreset={vi.fn()}
        selectedEntityId={null}
        beds={[]}
        plants={[samplePlant]}
        language="en"
      />
    );

    // On mobile it starts collapsed; user manually expands dock and catalog tray
    fireEvent.click(screen.getByTestId('dock_collapse_toggle'));
    fireEvent.click(screen.getByTestId('dock_expand_catalog_btn'));
    expect(screen.getByTestId('dock_collapse_toggle')).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByTestId('dock_expand_catalog_btn')).toHaveAttribute('aria-expanded', 'true');

    // Selecting a bed/entity on mobile auto-collapses the dock
    rerender(
      <YardObjectDock
        onAddPreset={vi.fn()}
        selectedEntityId="bed-1"
        beds={[]}
        plants={[samplePlant]}
        language="en"
      />
    );
    expect(screen.getByTestId('dock_collapse_toggle')).toHaveAttribute('aria-expanded', 'false');

    // Manual reopen while same entity remains selected stays open
    fireEvent.click(screen.getByTestId('dock_collapse_toggle'));
    expect(screen.getByTestId('dock_collapse_toggle')).toHaveAttribute('aria-expanded', 'true');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('auto-collapses CanvasMinimap on mobile when an entity is selected and positions clear of scale bar', async () => {
    const { rerender, container } = render(
      <CanvasMinimap
        plan={samplePlan}
        entities={[sampleEntity]}
        zoom={30}
        panOffset={{ x: 0, y: 0 }}
        canvasWidth={390}
        canvasHeight={420}
        onPanChange={vi.fn()}
        selectedEntityId={null}
        language="en"
      />
    );

    const toggle = screen.getByRole('button', { name: /toggle plot minimap/i });
    expect(screen.getByTestId('canvas_minimap').className).toContain('bottom-[112px]');
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');

    rerender(
      <CanvasMinimap
        plan={samplePlan}
        entities={[sampleEntity]}
        zoom={30}
        panOffset={{ x: 0, y: 0 }}
        canvasWidth={390}
        canvasHeight={420}
        onPanChange={vi.fn()}
        selectedEntityId="bed-1"
        language="en"
      />
    );
    expect(toggle).toHaveAttribute('aria-expanded', 'false');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('hides duplicate Rotate/Duplicate/Delete buttons below md in YardCanvasOverlayChrome', async () => {
    const { container } = render(
      <YardCanvasOverlayChrome
        zoom={30}
        zoomPercentage={100}
        activeEntityCount={1}
        selectedEntity={sampleEntity}
        language="en"
        onOpenCadastral={vi.fn()}
        onAddFirstBed={vi.fn()}
        onZoomIn={vi.fn()}
        onZoomOut={vi.fn()}
        onCycleZoom={vi.fn()}
        onFitView={vi.fn()}
        onOpenShortcuts={vi.fn()}
        onRotateSelected={vi.fn()}
        onDuplicateSelected={vi.fn()}
        onDeleteSelected={vi.fn()}
      />
    );

    expect(screen.getByTestId('canvas_touch_duplicate_btn').className).toContain('hidden md:inline-flex');
    expect(screen.getByRole('button', { name: 'Rotate selected' }).className).toContain('hidden md:inline-flex');
    expect(screen.getByRole('button', { name: 'Delete selected' }).className).toContain('hidden md:inline-flex');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('auto-collapses BedPlantPickerDock on mobile on selection and enforces 44px controls', async () => {
    const { rerender, container } = render(
      <BedPlantPickerDock
        allPlants={[samplePlant, sampleBasil]}
        selectedPlant={samplePlant}
        onSelectPlant={vi.fn()}
        onDragStartPlant={vi.fn()}
        bedPlantings={[]}
        suggestedCompanions={{ good: [sampleBasil], bad: [] }}
        language="en"
        seedPackets={[samplePacket]}
        referenceYear={2026}
        selectedVarietyName="Valve"
        selectedSeedPacketId="pkt-1"
        onSelectVariety={vi.fn()}
        autoCollapseTrigger={null}
      />
    );

    expect(screen.getByTestId('bed_dock_variety_clear_btn').className).toContain('min-h-[44px]');
    expect(screen.getByTestId('dock_variety_option_valve').className).toContain('min-h-[44px]');
    expect(screen.getByRole('button', { name: 'Basil' }).className).toContain('min-h-[44px]');

    // Selecting a planted cell auto-collapses the dock on mobile
    rerender(
      <BedPlantPickerDock
        allPlants={[samplePlant, sampleBasil]}
        selectedPlant={samplePlant}
        onSelectPlant={vi.fn()}
        onDragStartPlant={vi.fn()}
        bedPlantings={[]}
        suggestedCompanions={{ good: [sampleBasil], bad: [] }}
        language="en"
        seedPackets={[samplePacket]}
        referenceYear={2026}
        selectedVarietyName="Valve"
        selectedSeedPacketId="pkt-1"
        onSelectVariety={vi.fn()}
        autoCollapseTrigger="cell:0:0:planting-1"
      />
    );

    const toggle = screen.getByTestId('bed_plant_picker_toggle');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByTestId('plant_picker_grid')).not.toBeInTheDocument();

    // User can manually reopen while inspection stays active
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByTestId('plant_picker_grid')).toBeInTheDocument();

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('keeps YardObjectDock open on desktop when an entity is selected', () => {
    setViewportWidth(1280);
    const { rerender } = render(
      <YardObjectDock
        onAddPreset={vi.fn()}
        selectedEntityId={null}
        beds={[]}
        plants={[samplePlant]}
        language="en"
      />
    );

    expect(screen.getByTestId('dock_collapse_toggle')).toHaveAttribute('aria-expanded', 'true');

    rerender(
      <YardObjectDock
        onAddPreset={vi.fn()}
        selectedEntityId="bed-1"
        beds={[]}
        plants={[samplePlant]}
        language="en"
      />
    );

    expect(screen.getByTestId('dock_collapse_toggle')).toHaveAttribute('aria-expanded', 'true');
  });
});
