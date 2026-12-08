import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { axe } from 'vitest-axe';
import {
  formatSprintClock,
  getEarlierOpenTasks,
  inferTaskCategoryFromText,
  pickActiveFocusTask
} from '../../logic/adhdTaskFlowEngine';
import {
  filterAndRankQuickJumpItems,
  normalizeEstonianSearch,
  type QuickJumpItem
} from '../../logic/quickJumpEngine';
import {
  loadComfortPreferences,
  updateComfortPreferences
} from '../../logic/comfortPreferences';
import { QuickTaskCaptureBar } from '../home/QuickTaskCaptureBar';
import { OneStepFocusCard } from '../home/OneStepFocusCard';
import { QuickJumpPalette } from '../layout/QuickJumpPalette';
import type { GardenBed, Plant, Task } from '../../types';

const sampleTasks: Task[] = [
  {
    id: 'task-1',
    title: 'Kasta kasvuhoone tomatid',
    completed: false,
    dueDate: '2026-05-08',
    category: 'water',
    bedName: 'Kasvuhoone',
    createdAt: '2026-05-01'
  },
  {
    id: 'task-2',
    title: 'Külva basiiliku seemned',
    completed: false,
    dueDate: '2026-05-10',
    category: 'sow',
    createdAt: '2026-05-01'
  },
  {
    id: 'task-3',
    title: 'Korista redised',
    completed: true,
    dueDate: '2026-05-07',
    category: 'harvest',
    createdAt: '2026-05-01'
  }
];

const sampleBeds: GardenBed[] = [
  {
    id: 'bed-1',
    name: 'Lõunapeenar',
    type: 'raisedBed',
    width: 1.2,
    length: 2.4,
    height: 0.4,
    rotation: 0,
    coverType: 'none',
    notes: '',
    calculatedSunHours: 8,
    x: 0,
    y: 0,
    plantings: []
  }
];

const samplePlants: Plant[] = [
  {
    id: 'tomato',
    name: 'Tomat',
    nameEn: 'Tomato',
    scientificName: 'Solanum lycopersicum',
    family: 'Solanaceae',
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
    waterNeed: 'medium',
    weeksBeforeFrostSowIndoors: 8,
    weeksAfterFrostPlantOut: 1,
    greenhouseShiftWeeks: 2,
    companionsGood: ['Basiilik'],
    companionsBad: ['Kartul'],
    description: 'Päikesearmastaja',
    isNordicSuitable: true
  }
];

describe('Round 14: ADHD-Friendly Focus Flow, Quick Jump & Sensory Comfort', () => {
  beforeEach(() => {
    window.localStorage.clear();
    delete document.documentElement.dataset.easyRead;
    delete document.documentElement.dataset.reducedMotion;
    delete document.documentElement.dataset.calmFocus;
  });

  it('infers Estonian and English task categories, finds earlier open tasks, and rotates focus queue cleanly', () => {
    expect(inferTaskCategoryFromText('Kasta tomatid kasvuhoones')).toBe('water');
    expect(inferTaskCategoryFromText('Külva porgandi seemned')).toBe('sow');
    expect(inferTaskCategoryFromText('Väeta kurgid kompostiga')).toBe('feed');
    expect(inferTaskCategoryFromText('Harvest early radishes')).toBe('harvest');
    expect(inferTaskCategoryFromText('Check fence gate')).toBe('general');

    const earlier = getEarlierOpenTasks(sampleTasks, '2026-05-10');
    expect(earlier.map((t) => t.id)).toEqual(['task-1']);

    const open = sampleTasks.filter((t) => !t.completed);
    const firstPass = pickActiveFocusTask(open, new Set());
    expect(firstPass.focusTask?.id).toBe('task-1');
    expect(firstPass.remainingTasks.map((t) => t.id)).toEqual(['task-2']);

    const skippedPass = pickActiveFocusTask(open, new Set(['task-1']));
    expect(skippedPass.focusTask?.id).toBe('task-2');

    expect(formatSprintClock(305)).toBe('05:05');
    expect(formatSprintClock(0)).toBe('00:00');
  });

  it('matches Estonian diacritics cleanly in Quick Jump ranking and persists DOM comfort attributes', () => {
    expect(normalizeEstonianSearch('Külvikalender & Öökülm')).toBe('kulvikalender & ookulm');

    const items: QuickJumpItem[] = [
      {
        id: 'screen:calendar',
        group: 'screens',
        title: 'Külvikalender',
        subtitle: 'Külviajad ja öökülmad',
        keywords: ['kulv', 'ookulm']
      },
      {
        id: 'screen:journal',
        group: 'screens',
        title: 'Aiapäevik',
        subtitle: 'Vaatlused ja saak',
        keywords: ['paevik']
      }
    ];

    expect(filterAndRankQuickJumpItems(items, 'kulv').map((i) => i.id)).toEqual(['screen:calendar']);
    expect(filterAndRankQuickJumpItems(items, 'paevik').map((i) => i.id)).toEqual(['screen:journal']);

    const updated = updateComfortPreferences({
      calmFocusMode: true,
      easyReadMode: true,
      reducedMotion: true,
      defaultSprintMinutes: 10
    });
    expect(updated.easyReadMode).toBe(true);
    expect(document.documentElement.dataset.easyRead).toBe('true');
    expect(document.documentElement.dataset.reducedMotion).toBe('true');
    expect(document.documentElement.dataset.calmFocus).toBe('true');
    expect(loadComfortPreferences().defaultSprintMinutes).toBe(10);
  });

  it('supports inline zero-modal quick capture, OneStepFocusCard timer & actions, and passes WCAG axe', async () => {
    const onQuickAdd = vi.fn();
    const { container: captureContainer } = render(
      <QuickTaskCaptureBar language="et" showStarterPrompts onQuickAdd={onQuickAdd} />
    );

    const input = screen.getByTestId('home_quick_capture_input');
    fireEvent.change(input, { target: { value: 'Kasta kasvuhoone basiilik' } });
    expect(screen.getByTestId('home_quick_capture_category_hint')).toHaveTextContent('Kastmine');
    fireEvent.submit(input.closest('form')!);
    expect(onQuickAdd).toHaveBeenCalledWith('Kasta kasvuhoone basiilik', 'water');

    fireEvent.click(screen.getByTestId('quick_starter_sow_seeds'));
    expect(onQuickAdd).toHaveBeenCalledWith('Külva järgmised seemned', 'sow');
    expect((await axe(captureContainer)).violations).toHaveLength(0);

    const onComplete = vi.fn();
    const onDefer = vi.fn();
    const onSkip = vi.fn();
    const onSprintChange = vi.fn();

    const { container: focusContainer } = render(
      <OneStepFocusCard
        task={sampleTasks[0]}
        remainingCount={2}
        language="et"
        defaultSprintMinutes={5}
        onSprintMinutesChange={onSprintChange}
        onComplete={onComplete}
        onDeferTomorrow={onDefer}
        onSkipNext={onSkip}
      />
    );

    expect(screen.getByTestId('one_step_timer_clock')).toHaveTextContent('05:00');
    fireEvent.click(screen.getByTestId('sprint_duration_10'));
    expect(onSprintChange).toHaveBeenCalledWith(10);
    expect(screen.getByTestId('one_step_timer_clock')).toHaveTextContent('10:00');

    fireEvent.click(screen.getByTestId('one_step_done_btn'));
    expect(onComplete).toHaveBeenCalledWith('task-1');

    fireEvent.click(screen.getByTestId('one_step_defer_btn'));
    expect(onDefer).toHaveBeenCalledWith('task-1');

    fireEvent.click(screen.getByTestId('one_step_skip_btn'));
    expect(onSkip).toHaveBeenCalledWith('task-1');

    expect((await axe(focusContainer)).violations).toHaveLength(0);
  });

  it('opens QuickJumpPalette, filters Estonian tools & plants with keyboard navigation, and passes WCAG axe', async () => {
    const onClose = vi.fn();
    const onOpenSeedPlanner = vi.fn();
    const onSelectPlant = vi.fn();
    const onToggleEasyRead = vi.fn();

    const { container } = render(
      <QuickJumpPalette
        isOpen
        language="et"
        isDarkMode={false}
        comfortPrefs={{
          calmFocusMode: false,
          easyReadMode: false,
          reducedMotion: false,
          defaultSprintMinutes: 5
        }}
        beds={sampleBeds}
        plants={samplePlants}
        isCloudAvailable
        onClose={onClose}
        onNavigate={vi.fn()}
        onSelectPlant={onSelectPlant}
        onOpenAddTask={vi.fn()}
        onOpenAddBed={vi.fn()}
        onOpenSeedPlanner={onOpenSeedPlanner}
        onOpenPlantClinic={vi.fn()}
        onOpenSoilRecipes={vi.fn()}
        onOpenGrowTent={vi.fn()}
        onOpenBinder={vi.fn()}
        onOpenShareGarden={vi.fn()}
        onOpenSettings={vi.fn()}
        onToggleDarkMode={vi.fn()}
        onToggleCalmFocus={vi.fn()}
        onToggleEasyRead={onToggleEasyRead}
        onToggleReducedMotion={vi.fn()}
      />
    );

    const searchInput = screen.getByTestId('quick_jump_input');
    fireEvent.change(searchInput, { target: { value: 'ostunimekiri' } });
    fireEvent.keyDown(searchInput, { key: 'Enter' });

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onOpenSeedPlanner).toHaveBeenCalledWith('ledger');

    fireEvent.change(searchInput, { target: { value: 'tomat' } });
    fireEvent.click(screen.getByTestId('quick_jump_item_plant_tomato'));
    expect(onSelectPlant).toHaveBeenCalledWith(samplePlants[0]);

    fireEvent.change(searchInput, { target: { value: 'lugemisvaade' } });
    fireEvent.click(screen.getByTestId('quick_jump_item_comfort_easy_read'));
    expect(onToggleEasyRead).toHaveBeenCalledTimes(1);

    fireEvent.change(searchInput, { target: { value: '' } });
    expect((await axe(container)).violations).toHaveLength(0);
  });
});
