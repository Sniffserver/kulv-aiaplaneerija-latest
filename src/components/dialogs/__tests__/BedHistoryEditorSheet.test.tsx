import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { BedHistoryEditorSheet } from '../BedHistoryEditorSheet';
import { GardenBed, Plant } from '../../../types';
import { BedYearHistoryRecord } from '../../../types/rotation';

const MOCK_BED: GardenBed = {
  id: 'bed_1',
  name: 'Kasvuhoone peenar',
  type: 'greenhouse',
  coverType: 'greenhouse',
  x: 0,
  y: 0,
  width: 1.2,
  length: 3,
  height: 0.4,
  rotation: 0,
  notes: '',
  plantings: [],
  calculatedSunHours: 7
};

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
    daysToMaturity: 85,
    sunNeed: 'full',
    sunHoursMin: 6,
    waterNeed: 'high',
    weeksBeforeFrostSowIndoors: 8,
    weeksAfterFrostPlantOut: 1,
    greenhouseShiftWeeks: 3,
    companionsGood: [],
    companionsBad: [],
    description: '',
    isNordicSuitable: true
  },
  {
    id: 'hernes',
    name: 'Aedhernes',
    nameEn: 'Garden Pea',
    scientificName: 'Pisum sativum',
    family: 'Liblikõielised (Fabaceae)',
    icon: '🫛',
    varieties: [],
    optimalSowDateStart: '04-20',
    optimalPlantOutDate: '04-20',
    optimalHarvestDate: '07-10',
    spacingCm: 8,
    rowSpacingCm: 35,
    depthCm: 3,
    daysToMaturity: 65,
    sunNeed: 'full',
    sunHoursMin: 5,
    waterNeed: 'medium',
    weeksBeforeFrostSowIndoors: null,
    weeksAfterFrostPlantOut: -2,
    greenhouseShiftWeeks: null,
    companionsGood: [],
    companionsBad: [],
    description: '',
    isNordicSuitable: true
  }
];

const INITIAL_HISTORY: BedYearHistoryRecord[] = [
  {
    bedId: 'bed_1',
    year: 2025,
    plantings: [
      {
        plantId: 'tomat',
        plantName: 'Tomat',
        plantNameEn: 'Tomato',
        family: 'Solanaceae',
        guild: 'heavy_feeder'
      }
    ]
  }
];

describe('BedHistoryEditorSheet', () => {
  it('switches past seasons, toggles crops, saves updated history, and passes axe accessibility audit', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    const onClose = vi.fn();

    const { container } = render(
      <BedHistoryEditorSheet
        isOpen
        onClose={onClose}
        bed={MOCK_BED}
        selectedYear={2026}
        historyRecords={INITIAL_HISTORY}
        allPlants={MOCK_PLANTS}
        language="en"
        onSaveYearHistory={onSave}
      />
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(/Bed History: Kasvuhoone peenar/i)).toBeInTheDocument();

    // Switch to 2024 and select Garden Pea
    await user.click(screen.getByTestId('bed_history_year_2024'));
    await user.click(screen.getByTestId('bed_history_plant_toggle_hernes'));
    await user.click(screen.getByTestId('bed_history_save_btn'));

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith(
      'bed_1',
      2024,
      expect.arrayContaining([
        expect.objectContaining({
          plantId: 'hernes',
          family: 'Fabaceae',
          guild: 'nitrogen_fixer'
        })
      ])
    );
    expect(onClose).toHaveBeenCalledTimes(1);

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('supports Estonian locale and clearing a recorded year', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();

    render(
      <BedHistoryEditorSheet
        isOpen
        onClose={vi.fn()}
        bed={MOCK_BED}
        selectedYear={2026}
        historyRecords={INITIAL_HISTORY}
        allPlants={MOCK_PLANTS}
        language="et"
        onSaveYearHistory={onSave}
      />
    );

    expect(screen.getByText(/Peenra ajalugu: Kasvuhoone peenar/i)).toBeInTheDocument();
    await user.click(screen.getByTestId('bed_history_clear_year_btn'));
    await user.click(screen.getByTestId('bed_history_save_btn'));

    expect(onSave).toHaveBeenCalledWith('bed_1', 2025, []);
  });
});
