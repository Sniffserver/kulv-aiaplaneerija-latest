import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import {
  buildNextYearRotationPlan,
  buildTargetYearSuccessionSlots
} from '../../logic/nextYearRotationSolver';
import { useCropRotationStore } from '../../stores/cropRotationStore';
import { NextYearRotationWizardDialog } from '../dialogs/NextYearRotationWizardDialog';
import { MultiYearRotationMatrixPanel } from '../garden/MultiYearRotationMatrixPanel';
import type { GardenBed, Plant } from '../../types';
import type { BedYearHistoryRecord } from '../../types/rotation';

const TEST_PLANTS: Plant[] = [
  {
    id: 'tomat',
    name: 'Tomat',
    nameEn: 'Tomato',
    scientificName: 'Solanum lycopersicum',
    family: 'Maavitsalised (Solanaceae)',
    icon: '🍅',
    varieties: ['Malle F1'],
    optimalSowDateStart: '03-15',
    optimalPlantOutDate: '05-20',
    optimalHarvestDate: '08-01',
    spacingCm: 50,
    rowSpacingCm: 70,
    depthCm: 1,
    daysToMaturity: 75,
    sunNeed: 'full',
    sunHoursMin: 6,
    waterNeed: 'high',
    weeksBeforeFrostSowIndoors: 8,
    weeksAfterFrostPlantOut: 1,
    greenhouseShiftWeeks: -3,
    companionsGood: ['basiilik'],
    companionsBad: ['kartul'],
    description: 'Kasvuhoonetomat',
    isNordicSuitable: true
  },
  {
    id: 'kurk',
    name: 'Kurk',
    nameEn: 'Cucumber',
    scientificName: 'Cucumis sativus',
    family: 'Kõrvitsalised (Cucurbitaceae)',
    icon: '🥒',
    varieties: ['Adam F1'],
    optimalSowDateStart: '04-20',
    optimalPlantOutDate: '05-25',
    optimalHarvestDate: '07-20',
    spacingCm: 40,
    rowSpacingCm: 80,
    depthCm: 2,
    daysToMaturity: 60,
    sunNeed: 'full',
    sunHoursMin: 6,
    waterNeed: 'high',
    weeksBeforeFrostSowIndoors: 4,
    weeksAfterFrostPlantOut: 1,
    greenhouseShiftWeeks: -2,
    companionsGood: ['till'],
    companionsBad: ['kartul'],
    description: 'Kasvuhoonekurk',
    isNordicSuitable: true
  },
  {
    id: 'kartul',
    name: 'Kartul',
    nameEn: 'Potato',
    scientificName: 'Solanum tuberosum',
    family: 'Maavitsalised (Solanaceae)',
    icon: '🥔',
    varieties: ['Laura'],
    optimalSowDateStart: '04-25',
    optimalPlantOutDate: '05-05',
    optimalHarvestDate: '08-15',
    spacingCm: 35,
    rowSpacingCm: 65,
    depthCm: 10,
    daysToMaturity: 90,
    sunNeed: 'full',
    sunHoursMin: 6,
    waterNeed: 'medium',
    weeksBeforeFrostSowIndoors: null,
    weeksAfterFrostPlantOut: 0,
    greenhouseShiftWeeks: null,
    companionsGood: ['hernes'],
    companionsBad: ['tomat'],
    description: 'Varajane kartul',
    isNordicSuitable: true
  },
  {
    id: 'hernes',
    name: 'Aedhernes',
    nameEn: 'Garden Pea',
    scientificName: 'Pisum sativum',
    family: 'Liblikõielised (Fabaceae)',
    icon: '🫛',
    varieties: ['Valma'],
    optimalSowDateStart: '04-20',
    optimalPlantOutDate: '04-20',
    optimalHarvestDate: '07-05',
    spacingCm: 10,
    rowSpacingCm: 40,
    depthCm: 4,
    daysToMaturity: 65,
    sunNeed: 'full',
    sunHoursMin: 5,
    waterNeed: 'medium',
    weeksBeforeFrostSowIndoors: null,
    weeksAfterFrostPlantOut: -2,
    greenhouseShiftWeeks: null,
    companionsGood: ['porgand'],
    companionsBad: ['sibul'],
    description: 'Lämmastikku siduv aedhernes',
    isNordicSuitable: true
  },
  {
    id: 'porgand',
    name: 'Porgand',
    nameEn: 'Carrot',
    scientificName: 'Daucus carota',
    family: 'Sarikalised (Apiaceae)',
    icon: '🥕',
    varieties: ['Nantes'],
    optimalSowDateStart: '04-25',
    optimalPlantOutDate: '04-25',
    optimalHarvestDate: '08-20',
    spacingCm: 5,
    rowSpacingCm: 30,
    depthCm: 2,
    daysToMaturity: 95,
    sunNeed: 'full',
    sunHoursMin: 6,
    waterNeed: 'medium',
    weeksBeforeFrostSowIndoors: null,
    weeksAfterFrostPlantOut: -2,
    greenhouseShiftWeeks: null,
    companionsGood: ['sibul'],
    companionsBad: ['till'],
    description: 'Magus porgand',
    isNordicSuitable: true
  },
  {
    id: 'peakapsas',
    name: 'Peakapsas',
    nameEn: 'Cabbage',
    scientificName: 'Brassica oleracea',
    family: 'Ristõielised (Brassicaceae)',
    icon: '🥬',
    varieties: ['Krautman'],
    optimalSowDateStart: '04-05',
    optimalPlantOutDate: '05-15',
    optimalHarvestDate: '09-01',
    spacingCm: 50,
    rowSpacingCm: 60,
    depthCm: 1,
    daysToMaturity: 100,
    sunNeed: 'full',
    sunHoursMin: 6,
    waterNeed: 'high',
    weeksBeforeFrostSowIndoors: 5,
    weeksAfterFrostPlantOut: 0,
    greenhouseShiftWeeks: null,
    companionsGood: ['hernes'],
    companionsBad: ['maasikas'],
    description: 'Rasketoiteline peakapsas',
    isNordicSuitable: true
  },
  {
    id: 'sibul',
    name: 'Harilik sibul',
    nameEn: 'Onion',
    scientificName: 'Allium cepa',
    family: 'Laugalised (Allioideae)',
    icon: '🧅',
    varieties: ['Stuttgarter Riesen'],
    optimalSowDateStart: '04-25',
    optimalPlantOutDate: '04-25',
    optimalHarvestDate: '08-15',
    spacingCm: 10,
    rowSpacingCm: 30,
    depthCm: 2,
    daysToMaturity: 100,
    sunNeed: 'full',
    sunHoursMin: 6,
    waterNeed: 'low',
    weeksBeforeFrostSowIndoors: null,
    weeksAfterFrostPlantOut: -1,
    greenhouseShiftWeeks: null,
    companionsGood: ['porgand'],
    companionsBad: ['hernes'],
    description: 'Tippsibul',
    isNordicSuitable: true
  }
];

const TEST_BEDS: GardenBed[] = [
  {
    id: 'bed-open-1',
    name: 'Kõrgpeenar A',
    type: 'raisedBed',
    x: 1,
    y: 1,
    width: 1.2,
    length: 3,
    height: 0.3,
    rotation: 0,
    coverType: 'none',
    notes: '',
    calculatedSunHours: 7,
    plantings: [
      { id: 'bp-1', bedId: 'bed-open-1', plantId: 'hernes', plantName: 'Aedhernes', plantIcon: '🫛', gridX: 0, gridY: 0, year: 2026, dateAdded: '2026-04-20' }
    ]
  },
  {
    id: 'bed-open-2',
    name: 'Kõrgpeenar B',
    type: 'raisedBed',
    x: 3,
    y: 1,
    width: 1.2,
    length: 3,
    height: 0.3,
    rotation: 0,
    coverType: 'none',
    notes: '',
    calculatedSunHours: 7,
    plantings: [
      { id: 'bp-2', bedId: 'bed-open-2', plantId: 'peakapsas', plantName: 'Peakapsas', plantIcon: '🥬', gridX: 0, gridY: 0, year: 2026, dateAdded: '2026-05-15' }
    ]
  },
  {
    id: 'bed-open-3',
    name: 'Kõrgpeenar C',
    type: 'raisedBed',
    x: 5,
    y: 1,
    width: 1.2,
    length: 3,
    height: 0.3,
    rotation: 0,
    coverType: 'none',
    notes: '',
    calculatedSunHours: 7,
    plantings: [
      { id: 'bp-3', bedId: 'bed-open-3', plantId: 'porgand', plantName: 'Porgand', plantIcon: '🥕', gridX: 0, gridY: 0, year: 2026, dateAdded: '2026-04-25' }
    ]
  },
  {
    id: 'bed-gh-1',
    name: 'Klaaskasvuhoone',
    type: 'greenhouse',
    x: 7,
    y: 1,
    width: 3,
    length: 4,
    height: 2.2,
    rotation: 0,
    coverType: 'greenhouse',
    notes: '',
    calculatedSunHours: 8,
    plantings: [
      { id: 'bp-4', bedId: 'bed-gh-1', plantId: 'tomat', plantName: 'Tomat', plantIcon: '🍅', gridX: 0, gridY: 0, year: 2026, dateAdded: '2026-05-20' }
    ]
  }
];

const INITIAL_HISTORY: BedYearHistoryRecord[] = [
  {
    bedId: 'bed-open-3',
    year: 2025,
    plantings: [
      { plantId: 'sibul', plantName: 'Harilik sibul', family: 'Allioideae', guild: 'light_feeder' }
    ]
  }
];

describe('Round 7 — Next-Year Bed Cloning & Auto-Rotation Solver', () => {
  beforeEach(() => {
    useCropRotationStore.getState().hydrateRotationState({
      selectedYear: 2026,
      selectedRegion: 'southeast',
      defaultProtection: 'none',
      successionSlots: [],
      historyRecords: INITIAL_HISTORY
    });
  });

  it('auto-rotates open beds with zero conflicts and captures legume -> heavy-feeder synergy', () => {
    const plan = buildNextYearRotationPlan({
      beds: TEST_BEDS,
      allPlants: TEST_PLANTS,
      successionSlots: [],
      historyRecords: INITIAL_HISTORY,
      sourceYear: 2026,
      strategy: 'auto_rotate',
      currentSeasonYear: 2026
    });

    expect(plan.sourceYear).toBe(2026);
    expect(plan.targetYear).toBe(2027);
    expect(plan.proposals).toHaveLength(4);
    expect(plan.conflictBedsCount).toBe(0);
    expect(plan.synergyBedsCount).toBeGreaterThanOrEqual(1);
    expect(plan.rotatedBedsCount).toBeGreaterThanOrEqual(3);

    // Legume bed (bed-open-1 had peas in 2026) should receive a heavy feeder like cabbage in 2027
    const peaBedNext = plan.proposals.find((p) => p.bedId === 'bed-open-1');
    expect(peaBedNext?.selectedOption.plantId).toBe('peakapsas');
    expect(peaBedNext?.selectedOption.hasNitrogenSynergy).toBe(true);
    expect(peaBedNext?.selectedOption.strategy).toBe('swapped');

    // Single greenhouse should rotate away from Solanaceae (tomato) and include spring compost advice
    const ghNext = plan.proposals.find((p) => p.bedId === 'bed-gh-1');
    expect(ghNext?.isGreenhouse).toBe(true);
    expect(ghNext?.selectedOption.family).not.toBe('Solanaceae');
    expect(ghNext?.greenhouseSoilNoteEn).toMatch(/top 5–10 cm/i);
    expect(ghNext?.greenhouseSoilNoteEt).toMatch(/kompostikihti/i);

    // Archive payloads should capture all 4 beds from 2026
    expect(plan.archivePayloads).toHaveLength(4);
  });

  it('clone_layout strategy preserves existing crops and flags repeat family conflicts', () => {
    const plan = buildNextYearRotationPlan({
      beds: TEST_BEDS,
      allPlants: TEST_PLANTS,
      successionSlots: [],
      historyRecords: INITIAL_HISTORY,
      sourceYear: 2026,
      strategy: 'clone_layout',
      currentSeasonYear: 2026
    });

    const ghProposal = plan.proposals.find((p) => p.bedId === 'bed-gh-1');
    expect(ghProposal?.selectedOption.plantId).toBe('tomat');
    expect(ghProposal?.selectedOption.strategy).toBe('cloned');
    expect(ghProposal?.selectedOption.conflictCount).toBeGreaterThan(0);
    expect(plan.conflictBedsCount).toBeGreaterThanOrEqual(2);
  });

  it('respects manual overrides including switching a bed to fallow / cover crop rest', () => {
    const plan = buildNextYearRotationPlan({
      beds: TEST_BEDS,
      allPlants: TEST_PLANTS,
      successionSlots: [],
      historyRecords: INITIAL_HISTORY,
      sourceYear: 2026,
      strategy: 'auto_rotate',
      currentSeasonYear: 2026,
      overrides: {
        'bed-open-2': 'fallow-bed-open-2'
      }
    });

    const restedBed = plan.proposals.find((p) => p.bedId === 'bed-open-2');
    expect(restedBed?.selectedOption.strategy).toBe('fallow');
    expect(restedBed?.selectedOption.isFallow).toBe(true);
    expect(restedBed?.selectedOption.conflictCount).toBe(0);
    expect(plan.fallowBedsCount).toBe(1);

    // Fallow beds omit planted crop slots, so 3 planted beds produce 3 target-year slots
    const slots = buildTargetYearSuccessionSlots(plan, TEST_PLANTS, 'none');
    expect(slots).toHaveLength(3);
    expect(slots.some((s) => s.bedId === 'bed-open-2')).toBe(false);
    expect(slots.every((s) => s.year === 2027)).toBe(true);
  });

  it('applies next-year plan atomically in store and restores exact prior snapshot on Undo', () => {
    const plan = buildNextYearRotationPlan({
      beds: TEST_BEDS,
      allPlants: TEST_PLANTS,
      successionSlots: [],
      historyRecords: INITIAL_HISTORY,
      sourceYear: 2026,
      strategy: 'auto_rotate',
      currentSeasonYear: 2026
    });
    const slots = buildTargetYearSuccessionSlots(plan, TEST_PLANTS, 'none');

    const prevSnapshot = useCropRotationStore.getState().applyNextYearPlan({
      targetYear: 2027,
      targetSlots: slots,
      archiveRecords: plan.archivePayloads
    });

    const afterApply = useCropRotationStore.getState();
    expect(afterApply.selectedYear).toBe(2027);
    expect(afterApply.successionSlots.filter((s) => s.year === 2027)).toHaveLength(4);
    expect(afterApply.historyRecords.some((r) => r.bedId === 'bed-gh-1' && r.year === 2026)).toBe(true);

    // Undo via hydrateRotationState
    useCropRotationStore.getState().hydrateRotationState(prevSnapshot);

    const afterUndo = useCropRotationStore.getState();
    expect(afterUndo.selectedYear).toBe(2026);
    expect(afterUndo.successionSlots).toHaveLength(0);
    expect(afterUndo.historyRecords).toHaveLength(INITIAL_HISTORY.length);
  });
});

describe('Round 7 — Next-Year Wizard Dialog & Rotation Matrix Integration + Axe QA', () => {
  beforeEach(() => {
    useCropRotationStore.getState().hydrateRotationState({
      selectedYear: 2026,
      selectedRegion: 'southeast',
      defaultProtection: 'none',
      successionSlots: [],
      historyRecords: INITIAL_HISTORY
    });
  });

  it('renders NextYearRotationWizardDialog cleanly, toggles strategy & overrides, and passes vitest-axe', async () => {
    const onApply = vi.fn();
    const onClose = vi.fn();

    const { container } = render(
      <NextYearRotationWizardDialog
        isOpen={true}
        onClose={onClose}
        beds={TEST_BEDS}
        allPlants={TEST_PLANTS}
        successionSlots={[]}
        historyRecords={INITIAL_HISTORY}
        sourceYear={2026}
        language="en"
        onApplyPlan={onApply}
      />
    );

    expect(screen.getByTestId('next_year_rotation_wizard_dialog')).toBeInTheDocument();
    expect(screen.getByTestId('wizard_summary_strip')).toHaveTextContent('0 conflicts');

    // Switch to clone layout -> conflict count rises
    fireEvent.click(screen.getByTestId('wizard_strategy_clone'));
    expect(screen.getByTestId('wizard_strategy_clone')).toHaveAttribute('aria-checked', 'true');

    // Switch back to auto-rotate and override bed-open-2 to fallow
    fireEvent.click(screen.getByTestId('wizard_strategy_auto'));
    fireEvent.change(screen.getByTestId('wizard_bed_select_bed-open-2'), {
      target: { value: 'fallow-bed-open-2' }
    });

    // Apply plan
    fireEvent.click(screen.getByTestId('wizard_apply_btn'));
    expect(onApply).toHaveBeenCalledTimes(1);
    const [submittedPlan, archiveFlag] = onApply.mock.calls[0];
    expect(submittedPlan.targetYear).toBe(2027);
    expect(archiveFlag).toBe(true);
    expect(submittedPlan.fallowBedsCount).toBe(1);

    const axeResults = await axe(container);
    expect(axeResults.violations).toHaveLength(0);
  });

  it('runs end-to-end Plan 2027 -> Apply -> 1-Click Undo inside MultiYearRotationMatrixPanel and passes axe in ET', async () => {
    const { container } = render(
      <MultiYearRotationMatrixPanel
        beds={TEST_BEDS}
        allPlants={TEST_PLANTS}
        language="et"
      />
    );

    const openBtn = screen.getByTestId('rotation_open_next_year_wizard_btn');
    expect(openBtn).toHaveTextContent('Planeeri 2027');

    fireEvent.click(openBtn);
    expect(screen.getByTestId('next_year_rotation_wizard_dialog')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('wizard_apply_btn'));

    // Store switched to 2027 and undo button appeared in status notice
    expect(useCropRotationStore.getState().selectedYear).toBe(2027);
    expect(useCropRotationStore.getState().successionSlots.filter((s) => s.year === 2027)).toHaveLength(4);
    expect(screen.getByTestId('rotation_status_notice')).toBeInTheDocument();

    const undoBtn = screen.getByTestId('rotation_wizard_undo_btn');
    fireEvent.click(undoBtn);

    // Reverted cleanly to 2026
    expect(useCropRotationStore.getState().selectedYear).toBe(2026);
    expect(useCropRotationStore.getState().successionSlots).toHaveLength(0);
    expect(screen.queryByTestId('rotation_wizard_undo_btn')).not.toBeInTheDocument();

    const axeResults = await axe(container);
    expect(axeResults.violations).toHaveLength(0);
  });
});
