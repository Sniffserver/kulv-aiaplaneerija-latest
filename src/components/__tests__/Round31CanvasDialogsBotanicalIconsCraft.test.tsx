import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { FreePlacementBedCanvas } from '../garden/bed-designer/FreePlacementBedCanvas';
import { BedLayoutMiniGrid } from '../garden/bed-designer/BedLayoutMiniGrid';
import { PlantDetailDialog } from '../dialogs/PlantDetailDialog';
import { AddSuccessionDialog } from '../dialogs/AddSuccessionDialog';
import { SeasonalSowingPrintDialog } from '../dialogs/SeasonalSowingPrintDialog';
import { SharedGardenViewer } from '../garden/SharedGardenViewer';
import { evaluateBedSpacing } from '../../logic/bedDesignerEngine';
import type { GardenBed, Plant } from '../../types';
import type { SharedGardenRecord } from '../../services/sharedGardenService';

vi.mock('../../context/GardenContext', () => ({
  useGarden: () => ({
    language: 'et',
    beds: [],
    plants: [TOMATO, BASIL],
    weather: { temperature: 19, precipitation: 0, condition: 'sunny', windSpeed: 3, humidity: 55 },
    addTask: vi.fn(),
    settings: { springFrostDate: '05-20' }
  })
}));

const TOMATO: Plant = {
  id: 'tomat',
  name: 'Tomat',
  nameEn: 'Tomato',
  scientificName: 'Solanum lycopersicum',
  family: 'Maavitsalised (Solanaceae)',
  icon: '🍅',
  varieties: ['Malle'],
  optimalSowDateStart: '03-20',
  optimalPlantOutDate: '05-25',
  optimalHarvestDate: '08-15',
  spacingCm: 50,
  rowSpacingCm: 60,
  depthCm: 1,
  daysToMaturity: 85,
  sunNeed: 'full',
  sunHoursMin: 6,
  waterNeed: 'high',
  weeksBeforeFrostSowIndoors: 8,
  weeksAfterFrostPlantOut: 1,
  greenhouseShiftWeeks: 3,
  companionsGood: ['basiilik'],
  companionsBad: ['kartul'],
  description: 'Eesti koduaia tomat.',
  isNordicSuitable: true
};

const BASIL: Plant = {
  id: 'basiilik',
  name: 'Basiilik',
  nameEn: 'Basil',
  scientificName: 'Ocimum basilicum',
  family: 'Huulõielised (Lamiaceae)',
  icon: '🌿',
  varieties: ['Genovese'],
  optimalSowDateStart: '04-15',
  optimalPlantOutDate: '05-28',
  optimalHarvestDate: '07-20',
  spacingCm: 25,
  rowSpacingCm: 30,
  depthCm: 0.5,
  daysToMaturity: 60,
  sunNeed: 'full',
  sunHoursMin: 6,
  waterNeed: 'medium',
  weeksBeforeFrostSowIndoors: 6,
  weeksAfterFrostPlantOut: 1,
  greenhouseShiftWeeks: 2,
  companionsGood: ['tomat'],
  companionsBad: [],
  description: 'Aromaatne ürt.',
  isNordicSuitable: true
};

const SAMPLE_BED: GardenBed = {
  id: 'bed-1',
  name: 'Kasvuhoone peenar',
  type: 'greenhouse',
  coverType: 'greenhouse',
  x: 0,
  y: 0,
  width: 1.2,
  length: 2.4,
  height: 0.4,
  rotation: 0,
  notes: '',
  calculatedSunHours: 7,
  plantings: [
    {
      id: 'pl-1',
      bedId: 'bed-1',
      plantId: 'tomat',
      plantName: 'Tomat',
      plantIcon: '🍅',
      gridX: 0,
      gridY: 0,
      xCm: 60,
      yCm: 60,
      year: 2026,
      dateAdded: '2026-05-01'
    },
    {
      id: 'pl-2',
      bedId: 'bed-1',
      plantId: 'basiilik',
      plantName: 'Basiilik',
      plantIcon: '🌿',
      gridX: 1,
      gridY: 0,
      xCm: 140,
      yCm: 60,
      year: 2026,
      dateAdded: '2026-05-01'
    }
  ]
};

describe('Round 31 — Bed Canvases, Dialogs, Rotation & Print Botanical Vector Icon Unification', () => {
  it('renders native nested SVG BotanicalPlantIcon markers on FreePlacementBedCanvas nodes and quick inspector', async () => {
    const spacingAnalysis = evaluateBedSpacing(SAMPLE_BED, SAMPLE_BED.plantings, [TOMATO, BASIL], 'free');
    const { container } = render(
      <FreePlacementBedCanvas
        bed={SAMPLE_BED}
        allPlants={[TOMATO, BASIL]}
        selectedPlant={TOMATO}
        spacingAnalysis={spacingAnalysis}
        showSpacingRings
        heatmapActive={false}
        northAngleDeg={0}
        inspectingPlantingId="pl-1"
        language="et"
        isDarkMode={false}
        onPlaceFree={vi.fn()}
        onMovePlant={vi.fn()}
        onSelectPlanting={vi.fn()}
        onRemovePlanting={vi.fn()}
      />
    );

    const node = screen.getByTestId('free_plant_node_pl-1');
    const nestedSvg = node.querySelector('svg[data-plant-category="tomato"]');
    expect(nestedSvg).not.toBeNull();
    expect(nestedSvg?.getAttribute('x')).not.toBeNull();
    expect(nestedSvg?.getAttribute('y')).not.toBeNull();
    expect(node.textContent).not.toContain('🍅');

    // Quick inspector uses BotanicalPlantIcon instead of raw emoji
    expect(container.textContent).not.toContain('🍅');
    expect(container.querySelectorAll('svg[data-plant-category="tomato"]').length).toBeGreaterThanOrEqual(2);

    const axeResults = await axe(container);
    expect(axeResults.violations).toHaveLength(0);
  });

  it('renders BotanicalPlantIcon in BedLayoutMiniGrid cells without raw emojis', async () => {
    const { container } = render(
      <BedLayoutMiniGrid
        bed={SAMPLE_BED}
        plantings={SAMPLE_BED.plantings}
        allPlants={[TOMATO, BASIL]}
        northEdge="top"
        title="Enne"
        harmonyPercentage={95}
        positivePairs={1}
        negativePairs={0}
        language="et"
        testId="mini_grid_test"
      />
    );

    const grid = screen.getByTestId('mini_grid_test');
    expect(grid.querySelector('svg[data-plant-category="tomato"]')).not.toBeNull();
    expect(grid.querySelector('svg[data-plant-category="basil"]')).not.toBeNull();
    expect(grid.textContent).not.toContain('🍅');
    expect(grid.textContent).not.toContain('🌿');

    const axeResults = await axe(container);
    expect(axeResults.violations).toHaveLength(0);
  });

  it('replaces tab and companion emojis in PlantDetailDialog with Lucide line icons and BotanicalPlantIcon', async () => {
    const { container } = render(<PlantDetailDialog plant={TOMATO} onDismiss={vi.fn()} />);

    const tablist = screen.getByRole('tablist');
    expect(tablist.querySelectorAll('svg').length).toBe(10);
    expect(tablist.textContent).not.toMatch(/🌱|🌤|📅|🍃|🐝|🪴|🐛|⚠|🧬|📚/);

    // Open Companions tab and verify BotanicalPlantIcon renders cleanly
    fireEvent.click(screen.getByRole('tab', { name: 'Kooslused' }));
    const dialog = screen.getByTestId('plant_detail_dialog');
    expect(dialog.textContent).not.toContain('🌱');
    expect(dialog.querySelectorAll('svg[data-plant-category]').length).toBeGreaterThanOrEqual(2);

    const axeResults = await axe(container);
    expect(axeResults.violations).toHaveLength(0);
  });

  it('uses BotanicalPlantIcon and clean plain-text options in AddSuccessionDialog', () => {
    const { container } = render(
      <AddSuccessionDialog
        isOpen
        onClose={vi.fn()}
        beds={[SAMPLE_BED]}
        plants={[TOMATO, BASIL]}
        initialBedId="bed-1"
        targetYear={2026}
        language="et"
      />
    );

    expect(container.querySelector('svg[data-plant-category="tomato"]')).not.toBeNull();
    expect(container.textContent).not.toMatch(/🌱|🍅|🌿|📅|⏱|⏳|💡|🛡/);

    const options = Array.from(container.querySelectorAll('option')).map((o) => o.textContent || '');
    expect(options.some((o) => o.includes('Tomat'))).toBe(true);
    expect(options.every((o) => !/🍅|🌱|🌿/.test(o))).toBe(true);
  });

  it('replaces filter and crop table emojis in SeasonalSowingPrintDialog and SharedGardenViewer', async () => {
    const sharedRecord: SharedGardenRecord = {
      shareId: 'share-1234567890abcdef',
      title: 'Kevadine aed',
      regionLabel: 'Kesk-Eesti',
      seasonYear: 2026,
      bedCount: 1,
      plantCount: 4,
      updatedAtIso: '2026-05-01T10:00:00Z',
      snapshot: {
        yardWidthM: 12,
        yardLengthM: 10,
        beds: [
          {
            id: 'bed-1',
            name: 'Kasvuhoone peenar',
            type: 'greenhouse',
            coverType: 'greenhouse',
            width: 1.2,
            length: 2.4,
            x: 1,
            y: 1,
            rotation: 0,
            crops: [{ plantId: 'tomat', plantName: 'Tomat', plantIcon: '🍅', count: 4 }]
          }
        ]
      }
    };

    const { container } = render(
      <div>
        <SeasonalSowingPrintDialog
          isOpen
          onClose={vi.fn()}
          plants={[TOMATO, BASIL]}
          beds={[SAMPLE_BED]}
          language="et"
        />
        <SharedGardenViewer
          shareId="share-1"
          language="et"
          onExitShare={vi.fn()}
          initialRecord={sharedRecord}
        />
      </div>
    );

    expect(container.querySelectorAll('svg[data-plant-category="tomato"]').length).toBeGreaterThanOrEqual(2);
    expect(container.querySelector('svg[data-plant-category="basil"]')).not.toBeNull();
    expect(container.textContent).not.toMatch(/🍅|🏠|🌱|🌿/);

    const axeResults = await axe(container);
    expect(axeResults.violations).toHaveLength(0);
  });
});
