import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useRef, useState } from 'react';
import type { Task } from '../types';
import { useGardenTasks } from './useGardenTasks';

function setupHook(initialTasks: Task[] = []) {
  let seq = 0;
  return renderHook(() => {
    const [tasks, setTasks] = useState<Task[]>(initialTasks);
    const tasksRef = useRef(tasks);
    tasksRef.current = tasks;

    const actions = useGardenTasks({
      tasksRef,
      setTasks,
      timezone: 'Europe/Tallinn',
      createId: (prefix) => `${prefix}_${++seq}`
    });

    return { tasks, ...actions };
  });
}

describe('useGardenTasks', () => {
  it('adds manual and milestone tasks while deduplicating milestone keys', () => {
    const { result } = setupHook();

    let firstId = '';
    let duplicateId = '';
    act(() => {
      firstId = result.current.addTask('Sow tomatoes', '2026-04-10', 'sow', {
        source: 'milestone',
        milestoneKey: 'tomato-sow-2026'
      });
      duplicateId = result.current.addTask('Sow tomatoes again', '2026-04-12', 'sow', {
        source: 'milestone',
        milestoneKey: 'tomato-sow-2026'
      });
    });

    expect(firstId).toBe('task_1');
    expect(duplicateId).toBe('task_1');
    expect(result.current.tasks).toHaveLength(1);
    expect(result.current.tasks[0].scheduleSource).toBe('relative_to_event');
  });

  it('adds batch tasks and skips duplicate milestone keys across existing and incoming items', () => {
    const { result } = setupHook([
      {
        id: 'existing',
        title: 'Existing',
        completed: false,
        dueDate: '2026-05-01',
        category: 'sow',
        milestoneKey: 'k1',
        createdAt: '2026-04-01'
      }
    ]);

    let addedIds: string[] = [];
    act(() => {
      addedIds = result.current.addTasksBatch([
        { title: 'Dup existing', dueDate: '2026-05-02', category: 'sow', milestoneKey: 'k1' },
        { title: 'New A', dueDate: '2026-05-03', category: 'plant', milestoneKey: 'k2' },
        { title: 'Dup incoming', dueDate: '2026-05-04', category: 'plant', milestoneKey: 'k2' },
        { title: 'Manual B', dueDate: '2026-05-05', category: 'water', source: 'manual' }
      ]);
    });

    expect(addedIds).toHaveLength(2);
    expect(result.current.tasks).toHaveLength(3);
    expect(result.current.tasks.find((t) => t.title === 'Manual B')?.scheduleSource).toBe('user_fixed');
  });

  it('toggles, reschedules, updates reminders, and deletes tasks', () => {
    const { result } = setupHook([
      {
        id: 't1',
        title: 'Water raised bed',
        completed: false,
        dueDate: '2026-05-10',
        category: 'water',
        createdAt: '2026-05-01'
      }
    ]);

    act(() => {
      result.current.toggleTask('t1');
    });
    expect(result.current.tasks[0].completed).toBe(true);

    act(() => {
      result.current.rescheduleTask('t1', '2026-05-15');
    });
    expect(result.current.tasks[0].dueDate).toBe('2026-05-15');
    expect(result.current.tasks[0].scheduleSource).toBe('user_fixed');
    expect(result.current.tasks[0].userEdited).toBe(true);

    act(() => {
      result.current.updateTaskReminder('t1', true, '08:30');
    });
    expect(result.current.tasks[0].reminderEnabled).toBe(true);
    expect(result.current.tasks[0].reminderTime).toBe('08:30');

    act(() => {
      result.current.updateTaskReminder('t1', false, '08:30');
    });
    expect(result.current.tasks[0].reminderEnabled).toBe(false);
    expect(result.current.tasks[0].reminderTime).toBeNull();

    act(() => {
      result.current.deleteTask('t1');
    });
    expect(result.current.tasks).toHaveLength(0);
  });

  it('supports batch complete, batch defer, undo snapshot restore, and bulk removal', () => {
    const { result } = setupHook([
      {
        id: 't1',
        title: 'Thin carrots',
        completed: false,
        dueDate: '2026-05-10',
        category: 'general',
        createdAt: '2026-05-01'
      },
      {
        id: 't2',
        title: 'Mulch peas',
        completed: false,
        dueDate: '2026-05-10',
        category: 'general',
        createdAt: '2026-05-01'
      }
    ]);

    let completeSnapshots: ReturnType<typeof result.current.completeTasksBatch> = [];
    act(() => {
      completeSnapshots = result.current.completeTasksBatch(['t1', 't2']);
    });
    expect(completeSnapshots).toHaveLength(2);
    expect(result.current.tasks.every((t) => t.completed)).toBe(true);

    act(() => {
      result.current.restoreTasksSnapshot(completeSnapshots);
    });
    expect(result.current.tasks.every((t) => !t.completed)).toBe(true);

    let deferSnapshots: ReturnType<typeof result.current.deferTasksBatch> = [];
    act(() => {
      deferSnapshots = result.current.deferTasksBatch(['t1'], 3);
    });
    expect(deferSnapshots).toHaveLength(1);
    expect(result.current.tasks.find((t) => t.id === 't1')?.dueDate).toBe('2026-05-13');

    act(() => {
      result.current.restoreTasksSnapshot(deferSnapshots);
    });
    expect(result.current.tasks.find((t) => t.id === 't1')?.dueDate).toBe('2026-05-10');

    act(() => {
      result.current.removeTasksByIds(['t1']);
    });
    expect(result.current.tasks.map((t) => t.id)).toEqual(['t2']);
  });
});
