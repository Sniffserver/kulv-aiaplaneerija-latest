import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { axe } from 'vitest-axe';
import {
  applyCycleTaskSync,
  buildNextStageTaskDraft,
  buildResowCycle,
  closeGrowingCycle,
  copySeasonPlanToNextYear,
  createGrowingCycle,
  getApplicableStages,
  transitionGrowingCycleStage
} from '../growingCycleEngine';
import { buildCloudPayloadBundle, reconstructBackupFromCloudDocs } from '../../services/cloudSyncService';
import { validateGardenBackupObject } from '../../lib/validation/backupSchema';
import { GardenProvider } from '../../context/GardenContext';
import { CalendarScreen } from '../../screens/CalendarScreen';
import { INITIAL_SETTINGS } from '../../data/defaultData';
import type { GrowingCycle, Task } from '../../types';

describe('Growing Cycle Lifecycle Engine', () => {
  it('enforces method-specific optional stages for direct_sow and purchased_seedling', () => {
    expect(getApplicableStages('indoor_start')).toEqual([
      'planned',
      'sown',
      'germinated',
      'transplanted',
      'harvesting',
      'completed'
    ]);
    expect(getApplicableStages('direct_sow')).toEqual([
      'planned',
      'sown',
      'germinated',
      'harvesting',
      'completed'
    ]);
    expect(getApplicableStages('purchased_seedling')).toEqual([
      'planned',
      'transplanted',
      'harvesting',
      'completed'
    ]);
  });

  it('tracks two consecutive sowings of the same cultivar separately from start to finish without mixing planned vs actual dates', () => {
    const cycles: GrowingCycle[] = [];
    const sowing1 = createGrowingCycle(cycles, {
      id: 'cycle_tom_1',
      plantId: 'tomat',
      plantName: 'Tomat',
      plantIcon: '🍅',
      variety: 'Malle',
      seasonYear: 2026,
      method: 'indoor_start',
      bedId: 'bed_gh',
      bedName: 'Kasvuhoone',
      plannedDate: '2026-03-10'
    });
    cycles.push(sowing1);

    // Resow creates a brand new independent cycle (#2) without altering #1
    const sowing2 = buildResowCycle(cycles, sowing1, {
      id: 'cycle_tom_2',
      plannedDate: '2026-04-02'
    });
    cycles.push(sowing2);

    expect(sowing1.sowingNumber).toBe(1);
    expect(sowing2.sowingNumber).toBe(2);
    expect(sowing2.id).not.toBe(sowing1.id);
    expect(sowing2.resownFromCycleId).toBe(sowing1.id);

    // Advance sowing #1 through full lifecycle to Harvested
    let c1 = transitionGrowingCycleStage(sowing1, 'sown', '2026-03-14');
    c1 = transitionGrowingCycleStage(c1, 'germinated', '2026-03-22');
    c1 = transitionGrowingCycleStage(c1, 'transplanted', '2026-05-18');
    c1 = transitionGrowingCycleStage(c1, 'harvesting', '2026-07-20');
    c1 = closeGrowingCycle(c1, {
      outcome: 'harvested',
      closedDate: '2026-09-25',
      outcomeNote: 'Väga magus saak'
    });

    // Planned date stayed strictly untouched!
    expect(c1.plannedDate).toBe('2026-03-10');
    expect(c1.actualDates.sown).toBe('2026-03-14');
    expect(c1.actualDates.completed).toBe('2026-09-25');
    expect(c1.outcome).toBe('harvested');

    // Advance sowing #2 and close it as "Ei tärganud" without deleting
    let c2 = transitionGrowingCycleStage(sowing2, 'sown', '2026-04-05');
    c2 = closeGrowingCycle(c2, {
      outcome: 'did_not_germinate',
      closedDate: '2026-04-22',
      outcomeNote: 'Seeme oli vana'
    });

    expect(c2.plannedDate).toBe('2026-04-02');
    expect(c2.actualDates.sown).toBe('2026-04-05');
    expect(c2.actualDates.completed).toBe('2026-04-22');
    expect(c2.outcome).toBe('did_not_germinate');
    expect(c2.stage).toBe('completed');

    // Verify sowing #1 remained completely unaffected
    expect(c1.outcome).toBe('harvested');
    expect(c1.actualDates.sown).toBe('2026-03-14');
  });

  it('copies a season plan to the next year as clean Planned cycles while preserving old observations in history', () => {
    const oldCycle = closeGrowingCycle(
      transitionGrowingCycleStage(
        createGrowingCycle([], {
          id: 'cycle_2024_leap',
          plantId: 'porgand',
          plantName: 'Porgand',
          variety: 'Nantes 2',
          seasonYear: 2024,
          method: 'direct_sow',
          bedId: 'bed_1',
          bedName: 'Peenar 1',
          plannedDate: '2024-02-29',
          notes: '2024. aasta tähelepanekud: vajab kobedamat mulda'
        }),
        'sown',
        '2024-03-04'
      ),
      {
        outcome: 'harvested',
        closedDate: '2024-08-15',
        outcomeNote: 'Hea saak'
      }
    );

    let seq = 0;
    const firstCopy = copySeasonPlanToNextYear([oldCycle], 2024, 2025, () => `copy_${++seq}`);
    expect(firstCopy.created).toHaveLength(1);
    expect(firstCopy.skippedCount).toBe(0);

    const copied = firstCopy.created[0];
    expect(copied.seasonYear).toBe(2025);
    expect(copied.stage).toBe('planned');
    expect(copied.plannedDate).toBe('2025-02-28'); // Safe leap day shift
    expect(copied.actualDates).toEqual({});
    expect(copied.outcome).toBeNull();
    expect(copied.outcomeNote).toBeUndefined();
    expect(copied.notes).toBeUndefined(); // Old observations stay strictly in 2024 history
    expect(copied.copiedFromCycleId).toBe(oldCycle.id);

    // Original record untouched
    expect(oldCycle.notes).toContain('2024. aasta tähelepanekud');
    expect(oldCycle.outcome).toBe('harvested');

    // Idempotent repeat copy creates zero duplicates
    const secondCopy = copySeasonPlanToNextYear(
      [oldCycle, ...firstCopy.created],
      2024,
      2025,
      () => `copy_${++seq}`
    );
    expect(secondCopy.created).toHaveLength(0);
    expect(secondCopy.skippedCount).toBe(1);
  });

  it('automatically creates deduplicated next-stage tasks and completes earlier stage tasks on advance/close', () => {
    const cycle = createGrowingCycle([], {
      id: 'cycle_auto_1',
      plantId: 'tomat',
      plantName: 'Tomat',
      variety: 'Malle',
      seasonYear: 2026,
      method: 'purchased_seedling',
      bedId: 'bed_gh',
      bedName: 'Kasvuhoone',
      plannedDate: '2026-05-20'
    });

    let taskSeq = 0;
    let tasks: Task[] = [];

    // Planned purchased_seedling -> next stage is transplanted
    const draft1 = buildNextStageTaskDraft(cycle, { language: 'et' });
    expect(draft1?.title).toContain('Istuta ümber');
    expect(draft1?.dueDate).toBe('2026-05-20');
    tasks = applyCycleTaskSync(tasks, cycle, draft1, () => `t_${++taskSeq}`, '2026-05-01');
    // Calling sync twice creates no duplicate
    tasks = applyCycleTaskSync(tasks, cycle, draft1, () => `t_${++taskSeq}`, '2026-05-01');
    expect(tasks).toHaveLength(1);
    expect(tasks[0].completed).toBe(false);

    // Advance to transplanted -> marks transplant task done & creates harvesting task
    const transplanted = transitionGrowingCycleStage(cycle, 'transplanted', '2026-05-22');
    const draft2 = buildNextStageTaskDraft(transplanted, { language: 'et' });
    expect(draft2?.title).toContain('Alusta saagikoristust');
    tasks = applyCycleTaskSync(tasks, transplanted, draft2, () => `t_${++taskSeq}`, '2026-05-22');
    expect(tasks).toHaveLength(2);
    expect(tasks.find((t) => t.milestoneKey === draft1?.milestoneKey)?.completed).toBe(true);
    expect(tasks.find((t) => t.milestoneKey === draft2?.milestoneKey)?.completed).toBe(false);

    // Close cycle -> marks open task done and creates no new task
    const closed = closeGrowingCycle(transplanted, {
      outcome: 'weather',
      closedDate: '2026-06-01'
    });
    const draftClosed = buildNextStageTaskDraft(closed, { language: 'et' });
    expect(draftClosed).toBeNull();
    tasks = applyCycleTaskSync(tasks, closed, draftClosed, () => `t_${++taskSeq}`, '2026-06-01');
    expect(tasks.every((t) => t.completed)).toBe(true);
  });

  it('validates growingCycles in GardenBackup schema and round-trips through CloudSync bundle', () => {
    const cycle = createGrowingCycle([], {
      id: 'cycle_sync_1',
      plantId: 'tomat',
      plantName: 'Tomat',
      variety: 'Malle',
      seasonYear: 2026,
      method: 'indoor_start',
      plannedDate: '2026-03-15'
    });

    const backupObj = {
      version: '2.0.0',
      exportedAt: '2026-03-01T10:00:00.000Z',
      appName: 'KÜLV',
      settings: INITIAL_SETTINGS,
      beds: [],
      journal: [],
      tasks: [],
      growingCycles: [cycle]
    };

    const validated = validateGardenBackupObject(backupObj);
    expect(validated.success).toBe(true);
    expect(validated.data?.growingCycles).toHaveLength(1);

    const bundle = buildCloudPayloadBundle('user_123', validated.data!);
    expect(bundle.growingCycles).toHaveLength(1);
    expect(bundle.growingCycles[0].data.plantName).toBe('Tomat');
    expect(bundle.growingCycles[0].data.stage).toBe('planned');

    const reconstructed = reconstructBackupFromCloudDocs(
      bundle.core,
      [],
      [],
      [],
      [],
      [],
      [],
      bundle.growingCycles.map((c) => c.data)
    );
    expect(reconstructed.growingCycles).toHaveLength(1);
    expect(reconstructed.growingCycles?.[0].variety).toBe('Malle');
  });
});

describe('CalendarScreen Growing Cycles Tab UI & Accessibility', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('lets a user create two separate sowings of the same cultivar, close one as Ei tärganud, copy plan to next year, and passes axe accessibility', async () => {
    const { container } = render(
      <GardenProvider>
        <CalendarScreen />
      </GardenProvider>
    );

    // Open Growing Cycles tab
    const cyclesTab = await screen.findByTestId('calendar_tab_cycles');
    fireEvent.click(cyclesTab);

    expect(screen.getByTestId('growing_cycles_panel')).toBeInTheDocument();

    // Create Sowing #1: Tomat (Malle)
    fireEvent.click(screen.getByTestId('add_growing_cycle_btn'));
    fireEvent.change(screen.getByTestId('cycle_variety_input'), { target: { value: 'Malle' } });
    fireEvent.change(screen.getByTestId('cycle_planned_date_input'), {
      target: { value: '2026-03-10' }
    });
    fireEvent.click(screen.getByTestId('save_growing_cycle_btn'));

    // Find created card #1
    const cardsAfterFirst = await screen.findAllByTestId(/^growing_cycle_card_/);
    expect(cardsAfterFirst).toHaveLength(1);
    const firstCardId = cardsAfterFirst[0]
      .getAttribute('data-testid')!
      .replace('growing_cycle_card_', '');

    expect(cardsAfterFirst[0].textContent).toContain('Malle');
    expect(cardsAfterFirst[0].textContent).toContain('#1');

    // Advance #1 to Sown with actual date 2026-03-14 (planned 10.03.2026 stays intact)
    fireEvent.click(screen.getByTestId(`cycle_advance_btn_${firstCardId}`));
    fireEvent.change(screen.getByTestId(`cycle_stage_date_input_${firstCardId}`), {
      target: { value: '2026-03-14' }
    });
    fireEvent.click(screen.getByTestId(`cycle_confirm_stage_btn_${firstCardId}`));

    expect(screen.getByTestId(`cycle_planned_date_${firstCardId}`).textContent).toBe('10.03.2026');
    expect(screen.getByTestId(`cycle_actual_sown_${firstCardId}`).textContent).toBe('14.03.2026');

    // Click "Külva uuesti" to create independent Sowing #2
    fireEvent.click(screen.getByTestId(`cycle_resow_btn_${firstCardId}`));
    fireEvent.change(screen.getByTestId(`cycle_resow_date_input_${firstCardId}`), {
      target: { value: '2026-04-02' }
    });
    fireEvent.click(screen.getByTestId(`cycle_confirm_resow_btn_${firstCardId}`));

    const cardsAfterResow = await screen.findAllByTestId(/^growing_cycle_card_/);
    expect(cardsAfterResow).toHaveLength(2);
    const secondCard = cardsAfterResow.find(
      (el) => el.getAttribute('data-testid') !== `growing_cycle_card_${firstCardId}`
    )!;
    const secondCardId = secondCard
      .getAttribute('data-testid')!
      .replace('growing_cycle_card_', '');

    expect(secondCard.textContent).toContain('Malle');
    expect(secondCard.textContent).toContain('#2');

    // Close Sowing #2 with "Ei tärganud" without deleting it
    fireEvent.click(screen.getByTestId(`cycle_close_btn_${secondCardId}`));
    fireEvent.change(screen.getByTestId(`cycle_close_outcome_select_${secondCardId}`), {
      target: { value: 'did_not_germinate' }
    });
    fireEvent.change(screen.getByTestId(`cycle_close_note_input_${secondCardId}`), {
      target: { value: 'Külm aknalaud' }
    });
    fireEvent.click(screen.getByTestId(`cycle_confirm_close_btn_${secondCardId}`));

    expect(screen.getByTestId(`cycle_stage_label_${secondCardId}`).textContent).toContain(
      'Ei tärganud'
    );
    // Both sowings remain in the list!
    expect(screen.getAllByTestId(/^growing_cycle_card_/)).toHaveLength(2);

    // Copy 2026 plan to 2027
    fireEvent.click(screen.getByTestId('copy_season_plan_btn'));
    const jumpBtn = await screen.findByTestId('cycles_jump_copied_year_btn');
    fireEvent.click(jumpBtn);

    await waitFor(() => {
      const nextYearCards = screen.getAllByTestId(/^growing_cycle_card_/);
      expect(nextYearCards).toHaveLength(2);
      for (const card of nextYearCards) {
        expect(card.textContent).toContain('Planeeritud');
        expect(card.textContent).not.toContain('Külm aknalaud');
      }
    });

    // Zero axe accessibility violations
    const axeResults = await axe(container);
    expect(axeResults.violations).toEqual([]);
  });
});
