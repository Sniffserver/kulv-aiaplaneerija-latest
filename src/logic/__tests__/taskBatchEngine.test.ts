import { describe, it, expect } from 'vitest';
import {
  applyBatchComplete,
  applyBatchDefer,
  applyTasksSnapshotRestore,
  BULK_DEFER_PRESETS,
  pruneSelectedTaskIds
} from '../taskBatchEngine';
import { Task } from '../../types';

const SAMPLE_TASKS: Task[] = [
  {
    id: 't1',
    title: 'Külva tomatiseemned',
    completed: false,
    dueDate: '2026-05-29',
    category: 'sow',
    createdAt: '2026-05-01T08:00:00Z'
  },
  {
    id: 't2',
    title: 'Kasta kasvuhoonet',
    completed: false,
    dueDate: '2026-05-30',
    category: 'water',
    createdAt: '2026-05-01T09:00:00Z'
  },
  {
    id: 't3',
    title: 'Valmista kompost',
    completed: true,
    dueDate: '2026-05-25',
    category: 'general',
    createdAt: '2026-05-01T10:00:00Z'
  }
];

describe('taskBatchEngine', () => {
  it('exposes quick defer presets +1d, +3d, +7d', () => {
    expect(BULK_DEFER_PRESETS).toEqual([1, 3, 7]);
  });

  it('atomically completes matching pending tasks, skips already completed tasks, and captures snapshots', () => {
    const result = applyBatchComplete(SAMPLE_TASKS, ['t1', 't2', 't3']);

    expect(result.snapshots).toEqual([
      { id: 't1', completed: false, dueDate: '2026-05-29' },
      { id: 't2', completed: false, dueDate: '2026-05-30' }
    ]);
    expect(result.nextTasks.find((t) => t.id === 't1')?.completed).toBe(true);
    expect(result.nextTasks.find((t) => t.id === 't2')?.completed).toBe(true);
    expect(result.nextTasks.find((t) => t.id === 't3')?.completed).toBe(true);

    // Rollback restores exact pre-mutation completion states
    const restored = applyTasksSnapshotRestore(result.nextTasks, result.snapshots);
    expect(restored.find((t) => t.id === 't1')?.completed).toBe(false);
    expect(restored.find((t) => t.id === 't2')?.completed).toBe(false);
    expect(restored.find((t) => t.id === 't3')?.completed).toBe(true);
  });

  it('defers matching pending tasks by +1d, +3d, and +7d across month boundaries in pure UTC', () => {
    const res1 = applyBatchDefer(SAMPLE_TASKS, ['t1', 't2', 't3'], 1);
    expect(res1.nextTasks.find((t) => t.id === 't1')?.dueDate).toBe('2026-05-30');
    expect(res1.nextTasks.find((t) => t.id === 't2')?.dueDate).toBe('2026-05-31');
    // Completed task is untouched
    expect(res1.nextTasks.find((t) => t.id === 't3')?.dueDate).toBe('2026-05-25');
    expect(res1.snapshots).toHaveLength(2);

    const res3 = applyBatchDefer(SAMPLE_TASKS, ['t1', 't2'], 3);
    expect(res3.nextTasks.find((t) => t.id === 't1')?.dueDate).toBe('2026-06-01');
    expect(res3.nextTasks.find((t) => t.id === 't2')?.dueDate).toBe('2026-06-02');

    const res7 = applyBatchDefer(SAMPLE_TASKS, ['t1'], 7);
    expect(res7.nextTasks.find((t) => t.id === 't1')?.dueDate).toBe('2026-06-05');

    // Exact Undo rollback restores prior due dates
    const restored = applyTasksSnapshotRestore(res3.nextTasks, res3.snapshots);
    expect(restored.find((t) => t.id === 't1')?.dueDate).toBe('2026-05-29');
    expect(restored.find((t) => t.id === 't2')?.dueDate).toBe('2026-05-30');
  });

  it('returns the original array reference when no pending tasks match', () => {
    const completeNoop = applyBatchComplete(SAMPLE_TASKS, ['t3', 'missing']);
    expect(completeNoop.nextTasks).toBe(SAMPLE_TASKS);
    expect(completeNoop.snapshots).toEqual([]);

    const deferNoop = applyBatchDefer(SAMPLE_TASKS, ['t3'], 3);
    expect(deferNoop.nextTasks).toBe(SAMPLE_TASKS);
    expect(deferNoop.snapshots).toEqual([]);

    const restoreNoop = applyTasksSnapshotRestore(SAMPLE_TASKS, []);
    expect(restoreNoop).toBe(SAMPLE_TASKS);
  });

  it('prunes stale selected task IDs and preserves reference equality when unchanged', () => {
    const initial = new Set(['t1', 't2']);
    const unchanged = pruneSelectedTaskIds(initial, ['t1', 't2', 't4']);
    expect(unchanged).toBe(initial);

    const pruned = pruneSelectedTaskIds(initial, ['t2']);
    expect(pruned).not.toBe(initial);
    expect(Array.from(pruned)).toEqual(['t2']);
  });
});
