import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { YardPresetArtwork, resolveYardArtworkVariant } from '../components/garden/YardPresetArtwork';
import { YardDrawingStatusBanners, YardCanvasOverlayChrome } from '../components/garden/YardCanvasHud';
import { YardPlanToolbar } from '../components/garden/YardPlanToolbar';
import { YardObjectDock } from '../components/garden/YardObjectDock';
import { YardSidebarInspector } from '../components/garden/YardSidebarInspector';
import { BedInspector } from '../components/garden/BedInspector';
import { BedDetailDrawer } from '../components/garden/BedDetailDrawer';
import { YardShortcutsModal, YardPresetsModal, YardTrashDrawer } from '../components/garden/YardPlanModals';
import { CanvasMinimap } from '../components/garden/CanvasMinimap';
import type { GardenBed, GardenEntity, YardLayer, YardPlan } from '../types';

const SAMPLE_ENTITY: GardenEntity = {
  id: 'bed-raised-1',
  name: 'Põhjapeenar',
  category: 'bed',
  subType: 'raised_bed',
  icon: '🪵',
  x: 3.5,
  y: 4.0,
  width: 1.2,
  length: 2.4,
  heightM: 0.4,
  rotation: 0,
  shapeType: 'rectangle',
  shadowCasting: false,
  materialType: 'wood',
  color: '#8B5E3C',
  layerId: 'beds',
  zIndex: 1,
  locked: false,
  visible: true,
  createdAt: '2026-04-01T00:00:00Z',
  updatedAt: '2026-04-01T00:00:00Z',
  bedData: {
    type: 'raisedBed',
    coverType: 'none',
    calculatedSunHours: 7.5,
    plantings: []
  }
};

const SAMPLE_BED: GardenBed = {
  id: 'bed-raised-1',
  name: 'Põhjapeenar',
  type: 'raisedBed',
  x: 3.5,
  y: 4.0,
  width: 1.2,
  length: 2.4,
  height: 0.4,
  rotation: 0,
  coverType: 'none',
  notes: '',
  calculatedSunHours: 7.5,
  plantings: [
    {
      id: 'p-1',
      bedId: 'bed-raised-1',
      plantId: 'carrot',
      plantName: 'Porgand',
      plantIcon: '🥕',
      gridX: 0,
      gridY: 1,
      year: 2026,
      dateAdded: '2026-05-01'
    }
  ]
};

const SAMPLE_BED_2: GardenBed = {
  id: 'bed-gh-2',
  name: 'Kasvuhoone',
  type: 'greenhouse',
  x: 7.0,
  y: 4.0,
  width: 2.5,
  length: 4.0,
  height: 2.2,
  rotation: 0,
  coverType: 'greenhouse',
  notes: '',
  calculatedSunHours: 8.5,
  plantings: []
};

const SAMPLE_LAYERS: YardLayer[] = [
  { id: 'beds', name: 'Peenrad', visible: true, locked: false },
  { id: 'plants', name: 'Puud ja põõsad', visible: true, locked: false },
  { id: 'structures', name: 'Hooned', visible: true, locked: false }
];

const SAMPLE_PLAN: YardPlan = {
  id: 'plan-1',
  name: 'Kodu aed',
  schemaVersion: 2,
  units: 'metric',
  widthM: 20,
  lengthM: 25,
  northAngleDeg: 15,
  entities: [SAMPLE_ENTITY],
  trash: [],
  layers: SAMPLE_LAYERS,
  createdAt: '2026-04-01T00:00:00Z',
  updatedAt: '2026-04-01T00:00:00Z'
};

describe('Round 25 — Yard Planner HUD, Toolbar, Dock, Inspectors & Transparent Botanical Artwork', () => {
  it('resolves botanical artwork variants and falls back cleanly on image error', () => {
    expect(resolveYardArtworkVariant({ bedType: 'greenhouse' })).toBe('greenhouse');
    expect(resolveYardArtworkVariant({ category: 'tree', subType: 'apple_tree' })).toBe('apple-tree');
    expect(resolveYardArtworkVariant({ category: 'shrub', presetId: 'preset_red_currant' })).toBe('berry-bush');
    expect(resolveYardArtworkVariant({ subGroup: 'herbs_flowers' })).toBe('herb-cluster');
    expect(resolveYardArtworkVariant({ category: 'bed', subType: 'raised_bed' })).toBe('raised-bed');
    expect(resolveYardArtworkVariant({ category: 'structure', subType: 'compost' })).toBe('garden-plot');
    // Dedicated botanical icons for every specialized bed type
    expect(resolveYardArtworkVariant({ coverType: 'coldFrame' })).toBe('cold-frame');
    expect(resolveYardArtworkVariant({ structure: 'mound', growingMethod: 'hugelkultur' })).toBe('hugelkultur-bed');
    expect(resolveYardArtworkVariant({ enclosureType: 'polytunnel' })).toBe('polytunnel');
    expect(resolveYardArtworkVariant({ structure: 'terraced' })).toBe('terraced-bed');
    expect(resolveYardArtworkVariant({ shapePreset: 'keyhole' })).toBe('keyhole-bed');
    expect(resolveYardArtworkVariant({ structure: 'vertical' })).toBe('vertical-tower');
    expect(resolveYardArtworkVariant({ structure: 'tall' })).toBe('tall-raised-bed');
    expect(resolveYardArtworkVariant({ structure: 'perennial', growingMethod: 'no-dig' })).toBe('perennial-bed');
    expect(resolveYardArtworkVariant({ structure: 'ground', growingMethod: 'no-dig' })).toBe('nodig-bed');
    expect(resolveYardArtworkVariant({ structure: 'raised', growingMethod: 'square-foot' })).toBe('square-foot-bed');
    expect(resolveYardArtworkVariant({ bedType: 'pot' })).toBe('planter-pot');
    expect(resolveYardArtworkVariant({ bedType: 'inGroundBed', structure: 'ground' })).toBe('inground-bed');

    render(
      <YardPresetArtwork
        variant="apple-tree"
        fallbackEmoji="🍎"
        data-testid="test_apple_art"
      />
    );
    const img = screen.getByTestId('test_apple_art') as HTMLImageElement;
    expect(img.tagName).toBe('IMG');
    expect(img.getAttribute('src')).toBe('/assets/yard-botanical/apple-tree.png');
    expect(img.getAttribute('referrerpolicy')).toBe('no-referrer');
    expect(img.className).toContain('bg-transparent');

    fireEvent.error(img);
    const fallback = screen.getByTestId('test_apple_art');
    expect(fallback.tagName).toBe('SPAN');
    const fallbackSvg = fallback.querySelector('svg');
    expect(fallbackSvg).not.toBeNull();
    expect(fallbackSvg?.getAttribute('viewBox')).toBe('0 0 48 36');
  });

  it('renders YardCanvasHud with transparent empty-yard artwork, 44px cadastral badge, and zero axe violations', async () => {
    const { container } = render(
      <div>
        <YardDrawingStatusBanners
          toolMode="polygon"
          drawPointCount={2}
          drawError={null}
          activeOverlapWarning={{ entityId: 'bed-raised-1', overlappingIds: ['x'], overlappingNames: ['Õunapuu'] }}
          language="en"
          onFinishDrawing={vi.fn()}
          onCancelDrawing={vi.fn()}
        />
        <div className="relative h-[400px]">
          <YardCanvasOverlayChrome
            zoom={20}
            zoomPercentage={100}
            cadastralCode="78401:101:1234"
            address="Nõmme aed"
            cadastralAreaM2={1250}
            activeEntityCount={0}
            selectedEntity={SAMPLE_ENTITY}
            language="en"
            onOpenCadastral={vi.fn()}
            onAddFirstBed={vi.fn()}
            onZoomIn={vi.fn()}
            onZoomOut={vi.fn()}
            onCycleZoom={vi.fn()}
            onFitView={vi.fn()}
            onOpenShortcuts={vi.fn()}
            onRotateSelected={vi.fn()}
            onDeleteSelected={vi.fn()}
          />
        </div>
      </div>
    );

    const art = screen.getByTestId('empty_yard_plan_artwork');
    expect(art.getAttribute('src')).toBe('/assets/yard-botanical/garden-plot.png');
    expect(screen.getByTestId('canvas_cadastral_badge').className).toContain('min-h-[44px]');
    expect(screen.getByTestId('yard_drawing_helper_bar').className).toContain('kulv-organic-enter');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('supports roving arrow-key navigation across YardPlanToolbar tool modes and passes axe', async () => {
    const onSelectTool = vi.fn();
    const { container } = render(
      <YardPlanToolbar
        language="en"
        t={(k) => k}
        advancedMode
        canUndo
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
        snapToGrid
        onToggleSnap={vi.fn()}
        toolMode="select"
        onSelectTool={onSelectTool}
        deletedCount={1}
        showTrashDrawer={false}
        onToggleTrash={vi.fn()}
        showSunHeatmap={false}
        onToggleSunHeatmap={vi.fn()}
        showCompanionOverlay={false}
        onToggleCompanionOverlay={vi.fn()}
        solarHour={12}
        onChangeSolarHour={vi.fn()}
        solarAltitude={52}
        solarSeasonId="midsummer"
        onChangeSolarSeason={vi.fn()}
      />
    );

    const selectBtn = screen.getByTestId('tool_select_btn');
    selectBtn.focus();
    fireEvent.keyDown(selectBtn, { key: 'ArrowRight' });
    expect(onSelectTool).toHaveBeenCalledWith('polygon');

    const polyBtn = screen.getByTestId('tool_polygon_btn');
    fireEvent.keyDown(polyBtn, { key: 'End' });
    expect(onSelectTool).toHaveBeenCalledWith('polyline');

    fireEvent.click(screen.getByTestId('yard_tools_drawer_toggle'));
    expect(screen.getByTestId('solar_season_select').className).toContain('min-h-[44px]');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('renders transparent botanical artwork in YardObjectDock, supports arrow-key filters & Escape search clear', async () => {
    const { container } = render(
      <YardObjectDock
        onAddPreset={vi.fn()}
        advancedMode
        language="en"
      />
    );

    // Compact 1-row quick-add strip renders all 14 bed types with 14 distinct transparent botanical artworks
    const compactStrip = screen.getByTestId('dock_compact_strip');
    expect(compactStrip.className).toContain('overflow-x-auto');
    const compactImages = compactStrip.querySelectorAll('img[data-artwork-variant]');
    expect(compactImages.length).toBe(14);
    const uniqueVariants = new Set(
      Array.from(compactImages).map((img) => img.getAttribute('data-artwork-variant'))
    );
    expect(uniqueVariants.size).toBe(14);

    // Expand full catalog
    fireEvent.click(screen.getByTestId('dock_expand_catalog_btn'));

    // Escape clears search input
    const searchInput = screen.getByTestId('dock_search_input') as HTMLInputElement;
    fireEvent.change(searchInput, { target: { value: 'apple' } });
    expect(searchInput.value).toBe('apple');
    fireEvent.keyDown(searchInput, { key: 'Escape' });
    expect(searchInput.value).toBe('');

    // ArrowRight on growing subfilter moves selection
    const allFilter = screen.getByTestId('dock_subfilter_all');
    fireEvent.keyDown(allFilter, { key: 'ArrowRight' });
    expect(screen.getByTestId('dock_subfilter_beds').getAttribute('aria-pressed')).toBe('true');

    // ArrowRight on category tab switches tab
    const growingTab = screen.getByTestId('dock_tab_growing');
    fireEvent.keyDown(growingTab, { key: 'ArrowRight' });
    expect(screen.getByTestId('dock_tab_structures').getAttribute('aria-selected')).toBe('true');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('renders bilingual YardSidebarInspector with transparent specimen artwork and zero axe violations', async () => {
    const { container, rerender } = render(
      <YardSidebarInspector
        showTrashDrawer={false}
        deletedEntities={[]}
        selectedEntity={SAMPLE_ENTITY}
        selectedOverlapWarning={{ entityId: 'bed-raised-1', overlappingIds: ['t1'], overlappingNames: ['Apple Tree'] }}
        beds={[SAMPLE_BED]}
        plants={[]}
        layers={SAMPLE_LAYERS}
        advancedMode
        language="en"
        onEmptyTrash={vi.fn()}
        onCloseTrash={vi.fn()}
        onRestoreEntity={vi.fn()}
        onPermanentlyDeleteEntity={vi.fn()}
        onToggleLayerLock={vi.fn()}
        onToggleLayerVisibility={vi.fn()}
        onRotateSelected={vi.fn()}
        onDeleteSelected={vi.fn()}
        onOpenSoilRecipes={vi.fn()}
        onSelectBedDetail={vi.fn()}
      />
    );

    expect(screen.getByTestId('inspector_selected_artwork').getAttribute('src')).toBe(
      '/assets/yard-botanical/raised-bed.png'
    );
    expect(screen.getByText(/Position X:/)).toBeTruthy();
    expect(screen.getByText(/Rotate 45°/)).toBeTruthy();
    expect(screen.getByText('Yard layers')).toBeTruthy();

    const resultsSelected = await axe(container);
    expect(resultsSelected.violations).toHaveLength(0);

    rerender(
      <YardSidebarInspector
        showTrashDrawer={false}
        deletedEntities={[]}
        selectedEntity={null}
        selectedOverlapWarning={null}
        beds={[SAMPLE_BED]}
        plants={[]}
        layers={SAMPLE_LAYERS}
        advancedMode
        language="en"
        onEmptyTrash={vi.fn()}
        onCloseTrash={vi.fn()}
        onRestoreEntity={vi.fn()}
        onPermanentlyDeleteEntity={vi.fn()}
        onToggleLayerLock={vi.fn()}
        onToggleLayerVisibility={vi.fn()}
        onRotateSelected={vi.fn()}
        onDeleteSelected={vi.fn()}
        onOpenSoilRecipes={vi.fn()}
        onSelectBedDetail={vi.fn()}
      />
    );

    expect(screen.getByTestId('inspector_empty_artwork').getAttribute('src')).toBe(
      '/assets/yard-botanical/garden-plot.png'
    );
    expect(screen.getByText('No object selected')).toBeTruthy();
  });

  it('renders BedInspector with transparent artwork, zero-pill tabular count, and localized Cell coordinate', async () => {
    const { container } = render(
      <BedInspector
        isOpen
        onClose={vi.fn()}
        entity={SAMPLE_ENTITY}
        bed={SAMPLE_BED}
        plants={[]}
        language="en"
        onOpenBedDetail={vi.fn()}
        onOpenSoilRecipes={vi.fn()}
        onRotate={vi.fn()}
        onToggleLock={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    expect(screen.getByTestId('bed_inspector_artwork').getAttribute('src')).toBe(
      '/assets/yard-botanical/raised-bed.png'
    );
    expect(screen.getByTestId('bed_inspector_planting_count').textContent).toContain('1 plants');
    expect(screen.getByText('Cell (1, 2)')).toBeTruthy();

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('supports arrow-key bed switching in BedDetailDrawer and transparent empty artwork', async () => {
    const onSelectBed = vi.fn();
    const { container } = render(
      <BedDetailDrawer
        isOpen
        onClose={vi.fn()}
        beds={[SAMPLE_BED, SAMPLE_BED_2]}
        currentBed={null}
        onSelectBed={onSelectBed}
        onOpenAddBed={vi.fn()}
        onDuplicateBed={vi.fn()}
        onRequestDeleteBed={vi.fn()}
        allPlants={[]}
        onPlantInCell={vi.fn()}
        onRemoveFromCell={vi.fn()}
        language="en"
      />
    );

    expect(screen.getByTestId('bed_drawer_header_artwork').getAttribute('src')).toBe(
      '/assets/yard-botanical/raised-bed.png'
    );
    expect(screen.getByTestId('bed_drawer_empty_artwork').getAttribute('src')).toBe(
      '/assets/yard-botanical/garden-plot.png'
    );

    const firstChip = screen.getByTestId(`bed_chip_${SAMPLE_BED.id}`);
    fireEvent.keyDown(firstChip, { key: 'ArrowRight' });
    expect(onSelectBed).toHaveBeenCalledWith(SAMPLE_BED_2.id);

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('dismisses YardShortcutsModal & YardPresetsModal on Escape, renders transparent preset art, and passes axe', async () => {
    const onCloseShortcuts = vi.fn();
    const onClosePresets = vi.fn();

    const { container } = render(
      <div>
        <YardTrashDrawer
          deletedEntities={[SAMPLE_ENTITY]}
          language="en"
          onEmptyTrash={vi.fn()}
          onClose={vi.fn()}
          onRestoreEntity={vi.fn()}
          onPermanentlyDeleteEntity={vi.fn()}
        />
        <YardShortcutsModal isOpen language="en" onClose={onCloseShortcuts} />
        <YardPresetsModal
          isOpen
          plan={SAMPLE_PLAN}
          language="en"
          t={(k) => k}
          presetToConfirm={null}
          onSetPresetToConfirm={vi.fn()}
          onApplyPreset={vi.fn()}
          onClose={onClosePresets}
        />
        <CanvasMinimap
          plan={SAMPLE_PLAN}
          entities={[SAMPLE_ENTITY]}
          zoom={20}
          panOffset={{ x: 0, y: 0 }}
          canvasWidth={600}
          canvasHeight={400}
          onPanChange={vi.fn()}
          language="en"
        />
      </div>
    );

    expect(screen.getByText('Keyboard shortcuts')).toBeTruthy();
    expect(screen.getByText('Select tool')).toBeTruthy();
    expect(screen.getByText('Deleted objects')).toBeTruthy();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onCloseShortcuts).toHaveBeenCalledTimes(1);
    expect(onClosePresets).toHaveBeenCalledTimes(1);

    const presetArt = container.querySelectorAll('img[data-testid^="yard_preset_artwork_"]');
    expect(presetArt.length).toBeGreaterThan(0);

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });
});
