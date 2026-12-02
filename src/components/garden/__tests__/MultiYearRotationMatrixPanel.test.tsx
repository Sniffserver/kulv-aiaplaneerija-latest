import React from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { MultiYearRotationMatrixPanel } from '../MultiYearRotationMatrixPanel';
import { useCropRotationStore } from '../../../stores/cropRotationStore';
import { GardenBed, Plant } from '../../../types';

const MOCK_BEDS: GardenBed[] = [
  {
    id: 'bed_2',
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
    plantings: [
      {
        id: 'p-1',
        bedId: 'bed_2',
        plantId: 'tomat',
        plantName: 'Tomat',
        plantIcon: '🍅',
        gridX: 0,
        gridY: 0,
        year: 2026,
        dateAdded: '2026-05-12'
      }
    ],
    calculatedSunHours: 7
  },
  {
    id: 'bed_1',
    name: 'Kõrgpeenar 1',
    type: 'raisedBed',
    coverType: 'none',
    x: 3,
    y: 0,
    width: 1.2,
    length: 2.4,
    height: 0.4,
    rotation: 0,
    notes: '',
    plantings: [
      {
        id: 'p-2',
        bedId: 'bed_1',
        plantId: 'porgand',
        plantName: 'Porgand',
        plantIcon: '🥕',
        gridX: 0,
        gridY: 0,
        year: 2026,
        dateAdded: '2026-05-05'
      }
    ],
    calculatedSunHours: 6
  }
];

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
  },
  {
    id: 'porgand',
    name: 'Porgand',
    nameEn: 'Carrot',
    scientificName: 'Daucus carota',
    family: 'Sarikalised (Apiaceae)',
    icon: '🥕',
    varieties: [],
    optimalSowDateStart: '05-01',
    optimalPlantOutDate: '05-01',
    optimalHarvestDate: '08-25',
    spacingCm: 5,
    rowSpacingCm: 30,
    depthCm: 1.5,
    daysToMaturity: 90,
    sunNeed: 'full',
    sunHoursMin: 6,
    waterNeed: 'medium',
    weeksBeforeFrostSowIndoors: null,
    weeksAfterFrostPlantOut: -1,
    greenhouseShiftWeeks: null,
    companionsGood: [],
    companionsBad: [],
    description: '',
    isNordicSuitable: true
  },
  {
    id: 'kurk',
    name: 'Kurk',
    nameEn: 'Cucumber',
    scientificName: 'Cucumis sativus',
    family: 'Kõrvitsalised (Cucurbitaceae)',
    icon: '🥒',
    varieties: [],
    optimalSowDateStart: '04-25',
    optimalPlantOutDate: '05-25',
    optimalHarvestDate: '08-15',
    spacingCm: 45,
    rowSpacingCm: 70,
    depthCm: 2,
    daysToMaturity: 60,
    sunNeed: 'full',
    sunHoursMin: 6,
    waterNeed: 'high',
    weeksBeforeFrostSowIndoors: 4,
    weeksAfterFrostPlantOut: 1,
    greenhouseShiftWeeks: 3,
    companionsGood: [],
    companionsBad: [],
    description: '',
    isNordicSuitable: true
  }
];

describe('MultiYearRotationMatrixPanel', () => {
  beforeEach(() => {
    useCropRotationStore.getState().resetToDemoHistory();
  });

  it('audits conflicts, schedules next-season crop with 1 tap, archives season, and passes axe audit', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <MultiYearRotationMatrixPanel beds={MOCK_BEDS} allPlants={MOCK_PLANTS} language="en" />
    );

    expect(screen.getByTestId('rotation_matrix_panel')).toBeInTheDocument();
    expect(screen.getByTestId('rotation_kpi_conflicts')).toHaveTextContent('1');

    // Filter to Conflicts only
    await user.click(screen.getByTestId('rotation_filter_conflict'));
    expect(screen.getByTestId('rotation_row_bed_2')).toBeInTheDocument();
    expect(screen.queryByTestId('rotation_row_bed_1')).not.toBeInTheDocument();

    // Expand agronomic conflict details
    await user.click(screen.getByTestId('rotation_toggle_alerts_bed_2'));
    expect(screen.getByText(/Agronomic Audit \(2026\)/i)).toBeInTheDocument();

    // Schedule top recommended crop for 2027 (bed_2)
    const planButtons = screen.getAllByTestId(/^rotation_plan_next_bed_2_/);
    expect(planButtons.length).toBeGreaterThan(0);
    await user.click(planButtons[0]);
    expect(screen.getByTestId('rotation_status_notice')).toBeInTheDocument();
    expect(screen.getByTestId('rotation_planned_next_bed_2')).toBeInTheDocument();

    // Archive 2026 season into bed history
    await user.click(screen.getByTestId('rotation_archive_season_btn'));
    expect(screen.getByTestId('rotation_status_notice')).toHaveTextContent(/Archived 2026/i);

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('opens editable history sheet in Estonian and updates bed history', async () => {
    const user = userEvent.setup();
    render(<MultiYearRotationMatrixPanel beds={MOCK_BEDS} allPlants={MOCK_PLANTS} language="et" />);

    expect(screen.getByText(/Mitmeaastane viljavaheldus ja peenarde ajalugu/i)).toBeInTheDocument();
    await user.click(screen.getByTestId('rotation_edit_history_bed_1'));
    expect(screen.getByTestId('bed_history_editor_sheet')).toBeInTheDocument();

    await user.click(screen.getByTestId('bed_history_year_2023'));
    await user.click(screen.getByTestId('bed_history_plant_toggle_kurk'));
    await user.click(screen.getByTestId('bed_history_save_btn'));

    expect(screen.queryByTestId('bed_history_editor_sheet')).not.toBeInTheDocument();
    expect(screen.getByTestId('rotation_status_notice')).toHaveTextContent(/Salvestati/i);
  });
});
