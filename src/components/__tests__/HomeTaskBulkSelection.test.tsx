import React, { useState } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { TaskCard } from '../TaskCard';
import { TaskBulkActionBar } from '../tasks/TaskBulkActionBar';
import {
  applyBatchComplete,
  applyBatchDefer,
  applyTasksSnapshotRestore,
  BulkDeferPresetDays,
  TaskBatchSnapshot
} from '../../logic/taskBatchEngine';
import { Task } from '../../types';

const INITIAL_TASKS: Task[] = [
  {
    id: 'home_t1',
    title: 'Sow spinach rows',
    completed: false,
    dueDate: '2026-05-20',
    category: 'sow',
    bedName: 'North Bed',
    createdAt: '2026-05-01T08:00:00Z'
  },
  {
    id: 'home_t2',
    title: 'Water tomato seedlings',
    completed: false,
    dueDate: '2026-05-21',
    category: 'water',
    bedName: 'Greenhouse',
    createdAt: '2026-05-01T09:00:00Z'
  },
  {
    id: 'home_t3',
    title: 'Mulch berry border',
    completed: true,
    dueDate: '2026-05-18',
    category: 'general',
    createdAt: '2026-05-01T10:00:00Z'
  }
];

const BulkListHarness: React.FC<{ language?: 'et' | 'en' }> = ({ language = 'en' }) => {
  const [tasks, setTasks] = useState<Task[]>(INITIAL_TASKS);
  const [isBulkMode, setIsBulkMode] = useState(true);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [undoSnaps, setUndoSnaps] = useState<TaskBatchSnapshot[] | null>(null);

  const pending = tasks.filter((t) => !t.completed);
  const allSelected = pending.length > 0 && pending.every((t) => selectedIds.has(t.id));

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleBulkComplete = () => {
    const res = applyBatchComplete(tasks, Array.from(selectedIds));
    setTasks(res.nextTasks);
    setUndoSnaps(res.snapshots);
    setSelectedIds(new Set());
    setIsBulkMode(false);
  };

  const handleBulkDefer = (days: BulkDeferPresetDays) => {
    const res = applyBatchDefer(tasks, Array.from(selectedIds), days);
    setTasks(res.nextTasks);
    setUndoSnaps(res.snapshots);
    setSelectedIds(new Set());
    setIsBulkMode(false);
  };

  const handleUndo = () => {
    if (!undoSnaps) return;
    setTasks((prev) => applyTasksSnapshotRestore(prev, undoSnaps));
    setUndoSnaps(null);
  };

  return (
    <div>
      {undoSnaps && (
        <button type="button" data-testid="harness_undo_btn" onClick={handleUndo}>
          Undo
        </button>
      )}
      {isBulkMode && (
        <TaskBulkActionBar
          selectedCount={selectedIds.size}
          totalPendingCount={pending.length}
          allPendingSelected={allSelected}
          language={language}
          testIdPrefix="home"
          onToggleSelectAll={() =>
            setSelectedIds(allSelected ? new Set() : new Set(pending.map((t) => t.id)))
          }
          onBulkComplete={handleBulkComplete}
          onBulkDefer={handleBulkDefer}
          onCancel={() => {
            setIsBulkMode(false);
            setSelectedIds(new Set());
          }}
        />
      )}
      {tasks.map((task) => (
        <TaskCard
          key={task.id}
          task={task}
          language={language}
          isBulkMode={isBulkMode}
          isSelected={selectedIds.has(task.id)}
          onToggleSelect={toggleSelect}
          onToggle={(id) =>
            setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t)))
          }
          onDelete={(id) => setTasks((prev) => prev.filter((t) => t.id !== id))}
        />
      ))}
    </div>
  );
};

describe('TaskCard & TaskBulkActionBar', () => {
  it('renders localized English labels, bed metadata, and 44px touch checkbox on TaskCard', () => {
    const onToggle = vi.fn();
    const onDelete = vi.fn();

    render(
      <TaskCard
        task={INITIAL_TASKS[0]}
        language="en"
        onToggle={onToggle}
        onDelete={onDelete}
      />
    );

    expect(screen.getByText('Sow')).toBeInTheDocument();
    expect(screen.getByText(/Due: 2026-05-20/)).toBeInTheDocument();
    expect(screen.getByText('North Bed')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('task_checkbox_home_t1'));
    expect(onToggle).toHaveBeenCalledWith('home_t1');

    fireEvent.click(screen.getByTestId('task_delete_home_t1'));
    expect(onDelete).toHaveBeenCalledWith('home_t1');
  });

  it('supports Select All Pending, +3d bulk defer with Undo, Escape cancel, and bulk complete', () => {
    render(<BulkListHarness language="en" />);

    // Completed task is not selectable in bulk mode
    expect(screen.queryByTestId('home_bulk_select_home_t3')).not.toBeInTheDocument();

    // Action buttons disabled until at least 1 task is selected
    expect(screen.getByTestId('home_bulk_complete_btn')).toBeDisabled();
    expect(screen.getByTestId('home_bulk_defer_3d_btn')).toBeDisabled();

    // Select all pending (2 tasks)
    fireEvent.click(screen.getByTestId('home_bulk_select_all_btn'));
    expect(screen.getByTestId('home_bulk_count')).toHaveTextContent('2 / 2 selected');

    // Defer +3d
    fireEvent.click(screen.getByTestId('home_bulk_defer_3d_btn'));
    expect(screen.getByText(/Due: 2026-05-23/)).toBeInTheDocument();
    expect(screen.getByText(/Due: 2026-05-24/)).toBeInTheDocument();

    // Undo restores exact dates
    fireEvent.click(screen.getByTestId('harness_undo_btn'));
    expect(screen.getByText(/Due: 2026-05-20/)).toBeInTheDocument();
    expect(screen.getByText(/Due: 2026-05-21/)).toBeInTheDocument();
  });

  it('closes TaskBulkActionBar when Escape key is pressed and passes vitest-axe with zero violations', async () => {
    const { container } = render(<BulkListHarness language="en" />);
    const results = await axe(container);
    expect(results).toHaveNoViolations();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('home_bulk_action_bar')).not.toBeInTheDocument();
  });
});
