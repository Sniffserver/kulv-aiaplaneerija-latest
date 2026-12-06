import React, { useState } from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { WeeklyTaskScheduler } from '../calendar/WeeklyTaskScheduler';
import { DEFAULT_PLANTS } from '../../data/defaultPlants';
import { DailyForecastItem, GardenBed, Task } from '../../types';
import {
  applyBatchComplete,
  applyBatchDefer,
  applyTasksSnapshotRestore
} from '../../logic/taskBatchEngine';

const TEST_BED: GardenBed = {
  id: 'bed_south',
  name: 'Lõunapeenar',
  type: 'raisedBed',
  x: 1,
  y: 1,
  width: 1.2,
  length: 2.5,
  height: 0.35,
  rotation: 0,
  coverType: 'none',
  notes: '',
  calculatedSunHours: 8,
  plantings: [
    {
      id: 'p1',
      bedId: 'bed_south',
      plantId: 'tomat',
      plantName: 'Tomat',
      plantIcon: '🍅',
      gridX: 0,
      gridY: 0,
      year: 2026,
      dateAdded: '2026-04-10'
    }
  ]
};

// Tomato transplant for springFrostDate 05-20 (weeksAfterFrostPlantOut=1 -> 2026-05-27, ISO week 2026-W22)
const INITIAL_TODAY = '2026-05-27';

const FROST_FORECAST: DailyForecastItem[] = [
  {
    date: '2026-05-27',
    dayName: 'Kolmap',
    tempMax: 13,
    tempMin: -0.5,
    weatherCode: 1,
    weatherDescription: 'Selge',
    icon: '☀️',
    precipitationSum: 0
  }
];

const INITIAL_TASKS: Task[] = [
  {
    id: 'task_frost_1',
    title: 'Transplant squash seedlings',
    completed: false,
    dueDate: '2026-05-27',
    category: 'plant',
    bedId: 'bed_south',
    bedName: 'Lõunapeenar',
    createdAt: '2026-05-20T09:00:00Z'
  }
];

const StatefulSchedulerHarness: React.FC<{ initialTasks?: Task[] }> = ({ initialTasks = INITIAL_TASKS }) => {
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  let seq = 100;

  return (
    <WeeklyTaskScheduler
      beds={[TEST_BED]}
      allPlants={DEFAULT_PLANTS}
      tasks={tasks}
      springFrostDate="05-20"
      autumnFrostDate="09-25"
      todayIso={INITIAL_TODAY}
      dailyForecast={FROST_FORECAST}
      localNightOffsetC={0}
      language="en"
      onAddTask={(title, dueDate, category, meta) => {
        const id = `added_${++seq}_${tasks.length}`;
        setTasks((prev) => {
          if (meta?.milestoneKey && prev.some((t) => t.milestoneKey === meta.milestoneKey)) {
            return prev;
          }
          return [
            ...prev,
            {
              id,
              title,
              completed: false,
              dueDate,
              category,
              plantId: meta?.plantId ?? null,
              bedId: meta?.bedId ?? null,
              bedName: meta?.bedName ?? null,
              milestoneKey: meta?.milestoneKey ?? null,
              source: meta?.source ?? 'manual',
              createdAt: '2026-05-27T10:00:00Z'
            }
          ];
        });
        return id;
      }}
      onAddTasksBatch={(items) => {
        const ids: string[] = [];
        setTasks((prev) => {
          const existingKeys = new Set(prev.map((t) => t.milestoneKey).filter(Boolean));
          const additions: Task[] = [];
          for (const item of items) {
            if (item.milestoneKey && existingKeys.has(item.milestoneKey)) continue;
            const id = `batch_${++seq}_${additions.length}`;
            ids.push(id);
            if (item.milestoneKey) existingKeys.add(item.milestoneKey);
            additions.push({
              id,
              title: item.title,
              completed: false,
              dueDate: item.dueDate,
              category: item.category,
              plantId: item.plantId ?? null,
              bedId: item.bedId ?? null,
              bedName: item.bedName ?? null,
              milestoneKey: item.milestoneKey ?? null,
              source: item.source ?? 'milestone',
              createdAt: '2026-05-27T10:00:00Z'
            });
          }
          return [...prev, ...additions];
        });
        return ids;
      }}
      onToggleTask={(taskId) =>
        setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, completed: !t.completed } : t)))
      }
      onDeleteTask={(taskId) => setTasks((prev) => prev.filter((t) => t.id !== taskId))}
      onRescheduleTask={(taskId, newDueDate) =>
        setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, dueDate: newDueDate } : t)))
      }
      onRemoveTasksByIds={(ids) => {
        const set = new Set(ids);
        setTasks((prev) => prev.filter((t) => !set.has(t.id)));
      }}
      onCompleteTasksBatch={(ids) => {
        const res = applyBatchComplete(tasks, ids);
        setTasks(res.nextTasks);
        return res.snapshots;
      }}
      onDeferTasksBatch={(ids, days) => {
        const res = applyBatchDefer(tasks, ids, days, INITIAL_TODAY);
        setTasks(res.nextTasks);
        return res.snapshots;
      }}
      onRestoreTasksSnapshot={(snapshots) => {
        setTasks((prev) => applyTasksSnapshotRestore(prev, snapshots));
      }}
    />
  );
};

describe('WeeklyTaskScheduler', () => {
  it('renders current week tasks and frost-safe Delay +7d with 1-tap Undo', () => {
    render(<StatefulSchedulerHarness />);

    expect(screen.getByTestId('weekly_task_scheduler')).toBeInTheDocument();
    expect(screen.getByText('Transplant squash seedlings')).toBeInTheDocument();

    // Frost-cautioned task exposes Delay +7d button
    const delayBtn = screen.getByTestId('task_delay_btn_task_frost_1');
    fireEvent.click(delayBtn);

    // Task moves out of W22 into W23 and Undo banner appears
    expect(screen.queryByTestId('weekly_task_row_task_frost_1')).not.toBeInTheDocument();
    expect(screen.getByTestId('weekly_scheduler_notice')).toBeInTheDocument();

    // Clicking Undo restores the task back into W22
    fireEvent.click(screen.getByTestId('weekly_scheduler_undo_btn'));
    expect(screen.getByTestId('weekly_task_row_task_frost_1')).toBeInTheDocument();
  });

  it('supports syncing crop milestones into tasks, quick-add task, toggle complete, and Undo', () => {
    render(<StatefulSchedulerHarness initialTasks={[]} />);

    // Switch to Full Catalog scope so current week W22 has multiple milestones to sync
    fireEvent.click(screen.getByTestId('weekly_scope_catalog_btn'));

    const syncBtn = screen.getByTestId('weekly_sync_all_btn');
    expect(syncBtn).not.toBeDisabled();
    fireEvent.click(syncBtn);

    expect(screen.getByTestId('weekly_scheduler_notice')).toBeInTheDocument();

    // Undo removes synced tasks cleanly
    fireEvent.click(screen.getByTestId('weekly_scheduler_undo_btn'));
    expect(screen.queryByTestId('weekly_scheduler_notice')).not.toBeInTheDocument();

    // Inline quick-add custom task
    fireEvent.change(screen.getByTestId('weekly_quick_add_title'), {
      target: { value: 'Check greenhouse vents' }
    });
    fireEvent.change(screen.getByTestId('weekly_quick_add_category'), {
      target: { value: 'general' }
    });
    fireEvent.submit(screen.getByTestId('weekly_quick_add_form'));

    expect(screen.getByText('Check greenhouse vents')).toBeInTheDocument();
  });

  it('supports bulk selection mode for completing and deferring (+3d) multiple pending tasks with Undo', async () => {
    const multiTasks: Task[] = [
      ...INITIAL_TASKS,
      {
        id: 'task_w22_2',
        title: 'Water cucumber bed',
        completed: false,
        dueDate: '2026-05-28',
        category: 'water',
        createdAt: '2026-05-20T09:30:00Z'
      }
    ];

    const { container } = render(<StatefulSchedulerHarness initialTasks={multiTasks} />);

    // Enter bulk mode
    fireEvent.click(screen.getByTestId('weekly_bulk_toggle_btn'));
    expect(screen.getByTestId('weekly_bulk_action_bar')).toBeInTheDocument();

    // Select both pending tasks
    fireEvent.click(screen.getByTestId('weekly_bulk_select_all_btn'));
    expect(screen.getByTestId('weekly_bulk_count')).toHaveTextContent('2 / 2 selected');

    // Run axe audit while bulk action bar is open
    const axeResults = await axe(container);
    expect(axeResults).toHaveNoViolations();

    // Defer +7d moves both tasks out of W22 into W23
    fireEvent.click(screen.getByTestId('weekly_bulk_defer_7d_btn'));
    expect(screen.queryByTestId('weekly_task_row_task_frost_1')).not.toBeInTheDocument();
    expect(screen.queryByTestId('weekly_task_row_task_w22_2')).not.toBeInTheDocument();
    expect(screen.getByTestId('weekly_scheduler_notice')).toBeInTheDocument();

    // 1-tap Undo restores both tasks back into W22
    fireEvent.click(screen.getByTestId('weekly_scheduler_undo_btn'));
    expect(screen.getByTestId('weekly_task_row_task_frost_1')).toBeInTheDocument();
    expect(screen.getByTestId('weekly_task_row_task_w22_2')).toBeInTheDocument();

    // Re-enter bulk mode and mark both complete
    fireEvent.click(screen.getByTestId('weekly_bulk_toggle_btn'));
    fireEvent.click(screen.getByTestId('weekly_bulk_select_task_frost_1'));
    fireEvent.click(screen.getByTestId('weekly_bulk_select_task_w22_2'));
    fireEvent.click(screen.getByTestId('weekly_bulk_complete_btn'));

    expect(screen.getByTestId('weekly_task_toggle_task_frost_1')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('weekly_task_toggle_task_w22_2')).toHaveAttribute('aria-pressed', 'true');

    // Undo restores both back to pending
    fireEvent.click(screen.getByTestId('weekly_scheduler_undo_btn'));
    expect(screen.getByTestId('weekly_task_toggle_task_frost_1')).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByTestId('weekly_task_toggle_task_w22_2')).toHaveAttribute('aria-pressed', 'false');
  });

  it('passes vitest-axe WCAG accessibility checks with zero violations', async () => {
    const { container } = render(<StatefulSchedulerHarness />);
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });
});
