import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { GardenBed, Plant } from '../../types';
import { MobileCellSheet } from '../MobileCellSheet';
import { BedHistoryEditorSheet } from '../dialogs/BedHistoryEditorSheet';
import { QuickHarvestSheet } from '../dialogs/QuickHarvestSheet';
import { MultiYearRotationMatrixPanel } from '../garden/MultiYearRotationMatrixPanel';
import { BedAutoArrangePanel } from '../garden/bed-designer/BedAutoArrangePanel';

vi.mock('../../context/GardenContext', () => ({
  useGarden: () => ({
    language: 'et',
    selectedRegion: 'north_coast'
  })
}));

const MOCK_PLANTS: Plant[] = [
  {
    id: 'tomat',
    name: 'Tomat',
    nameEn: 'Tomato',
    scientificName: 'Solanum lycopersicum',
    family: 'Maavitsalised (Solanaceae)',
    icon: '🍅',
    varieties: [],
    optimalSowDateStart: '03-15',
    optimalPlantOutDate: '05-20',
    optimalHarvestDate: '08-25',
    spacingCm: 50,
    rowSpacingCm: 60,
    depthCm: 1,
    daysToMaturity: 75,
    sunNeed: 'full',
    sunHoursMin: 6,
    waterNeed: 'high',
    weeksBeforeFrostSowIndoors: 8,
    weeksAfterFrostPlantOut: 1,
    greenhouseShiftWeeks: 3,
    companionsGood: ['Basiilik'],
    companionsBad: ['Kartul'],
    description: 'Põhjamaine kasvuhoonetomat.',
    isNordicSuitable: true
  },
  {
    id: 'kuuslauk',
    name: 'Küüslauk',
    nameEn: 'Garlic',
    scientificName: 'Allium sativum',
    family: 'Laugalised (Allioideae)',
    icon: '🧄',
    varieties: [],
    optimalSowDateStart: '10-01',
    optimalPlantOutDate: '10-01',
    optimalHarvestDate: '07-25',
    spacingCm: 15,
    rowSpacingCm: 25,
    depthCm: 5,
    daysToMaturity: 120,
    sunNeed: 'full',
    sunHoursMin: 6,
    waterNeed: 'medium',
    weeksBeforeFrostSowIndoors: null,
    weeksAfterFrostPlantOut: null,
    greenhouseShiftWeeks: null,
    companionsGood: ['Tomat', 'Porgand'],
    companionsBad: ['Hernes'],
    description: 'Tugev taliküüslauk.',
    isNordicSuitable: true
  },
  {
    id: 'hernes',
    name: 'Hernes',
    nameEn: 'Pea',
    scientificName: 'Pisum sativum',
    family: 'Liblikõielised (Fabaceae)',
    icon: '🫛',
    varieties: [],
    optimalSowDateStart: '04-20',
    optimalPlantOutDate: '04-20',
    optimalHarvestDate: '07-10',
    spacingCm: 10,
    rowSpacingCm: 40,
    depthCm: 3,
    daysToMaturity: 65,
    sunNeed: 'full',
    sunHoursMin: 5,
    waterNeed: 'medium',
    weeksBeforeFrostSowIndoors: null,
    weeksAfterFrostPlantOut: -2,
    greenhouseShiftWeeks: null,
    companionsGood: ['Porgand'],
    companionsBad: ['Küüslauk'],
    description: 'Magus suhkruhernes.',
    isNordicSuitable: true
  }
];

const MOCK_BED: GardenBed = {
  id: 'bed-1',
  name: 'Päikesepeenar',
  type: 'raisedBed',
  coverType: 'none',
  x: 0,
  y: 0,
  length: 2.0,
  width: 1.0,
  height: 0.4,
  rotation: 0,
  notes: '',
  calculatedSunHours: 8,
  plantings: [
    {
      id: 'cell-1',
      bedId: 'bed-1',
      gridX: 0,
      gridY: 0,
      plantId: 'tomat',
      plantName: 'Tomat',
      plantIcon: '🍅',
      year: 2026,
      dateAdded: '2026-05-15'
    }
  ]
};

describe('Round 41: Mobile Bottom Sheets, Bed Designer & Rotation Clarity, Plain Estonian', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it('MobileCellSheet pins primary actions in sticky thumb footer and uses plain Estonian', async () => {
    const onWater = vi.fn();
    const onHarvest = vi.fn();
    const { container } = render(
      <MobileCellSheet
        isOpen={true}
        cell={MOCK_BED.plantings[0]}
        coords={{ x: 0, y: 0 }}
        bed={MOCK_BED}
        allPlants={MOCK_PLANTS}
        language="et"
        onClose={vi.fn()}
        onHarvest={onHarvest}
        onWater={onWater}
        onAddJournalNote={vi.fn()}
        onRemove={vi.fn()}
      />
    );

    const stickyFooter = screen.getByTestId('mobile_cell_sticky_footer');
    expect(stickyFooter).toBeInTheDocument();
    expect(stickyFooter).toHaveTextContent(/Kasta/i);
    expect(stickyFooter).toHaveTextContent(/Korja ja jäta taim/i);
    expect(container.textContent).not.toMatch(/viljavaheldus/i);
    expect(container.textContent).not.toMatch(/kaaslastaim/i);

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('MobileCellSheet empty-cell search matches Estonian diacritics (kuuslauk -> Küüslauk)', async () => {
    const user = userEvent.setup();
    render(
      <MobileCellSheet
        isOpen={true}
        cell={null}
        coords={{ x: 1, y: 0 }}
        bed={MOCK_BED}
        allPlants={MOCK_PLANTS}
        language="et"
        onClose={vi.fn()}
        onHarvest={vi.fn()}
        onWater={vi.fn()}
        onAddJournalNote={vi.fn()}
        onRemove={vi.fn()}
        onPlantCandidate={vi.fn()}
      />
    );

    const searchInput = screen.getByTestId('mobile_cell_crop_search');
    await user.type(searchInput, 'kuuslauk');
    expect(screen.getByTestId('mobile_cell_candidate_kuuslauk')).toBeInTheDocument();
  });

  it('BedHistoryEditorSheet supports diacritic-insensitive search with 44px clear button and plain Estonian', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <BedHistoryEditorSheet
        isOpen={true}
        onClose={vi.fn()}
        bed={MOCK_BED}
        selectedYear={2026}
        historyRecords={[]}
        allPlants={MOCK_PLANTS}
        language="et"
        onSaveYearHistory={vi.fn()}
      />
    );

    expect(container.textContent).toMatch(/külvikorra kontrolliks/i);
    expect(container.textContent).not.toMatch(/viljavaheldus/i);

    const input = screen.getByTestId('bed_history_crop_search');
    await user.type(input, 'kuuslauk');
    expect(screen.getByTestId('bed_history_plant_toggle_kuuslauk')).toBeInTheDocument();

    const clearBtn = screen.getByTestId('bed_history_search_clear_btn');
    await user.click(clearBtn);
    expect(input).toHaveValue('');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('QuickHarvestSheet renders plain Estonian labels and accurate singular bed count', async () => {
    const { container } = render(
      <QuickHarvestSheet
        isOpen={true}
        onClose={vi.fn()}
        beds={[MOCK_BED]}
        plants={MOCK_PLANTS}
        language="et"
        onSaveHarvest={vi.fn()}
      />
    );

    expect(container.textContent).toMatch(/2\. Taim/i);
    expect(container.textContent).toMatch(/1 peenar/i);
    expect(container.textContent).not.toMatch(/kultuur/i);

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('MultiYearRotationMatrixPanel renders plain Estonian heading, step helper, and zero viljavaheldus', async () => {
    const { container } = render(
      <MultiYearRotationMatrixPanel beds={[MOCK_BED]} allPlants={MOCK_PLANTS} language="et" />
    );

    expect(screen.getByText(/Mitmeaastane külvikord ja peenarde ajalugu/i)).toBeInTheDocument();
    expect(screen.getByTestId('rotation_matrix_step_helper')).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/viljavaheldus/i);
    expect(container.textContent).not.toMatch(/lämmastikusünergia/i);

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('BedAutoArrangePanel uses seltsilistaimed instead of kaaslastaimed and passes axe', async () => {
    const { container } = render(
      <BedAutoArrangePanel
        bed={MOCK_BED}
        allPlants={MOCK_PLANTS}
        mode="grid"
        northAngleDeg={0}
        language="et"
        onApplyArrangement={vi.fn()}
      />
    );

    expect(screen.getByText(/Seltsilistaimede ja peenraplaani abiline/i)).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/kaaslastaim/i);

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });
});
