import { describe, it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useRef, useState } from 'react';
import { useGardenJournal } from './useGardenJournal';
import { getFallbackWeather } from '../logic/weatherService';
import type { GardenBed, GardenEvent, JournalEntry } from '../types';

const SAMPLE_BED: GardenBed = {
  id: 'bed-1',
  name: 'Tomato Bed',
  type: 'raisedBed',
  x: 1,
  y: 1,
  width: 1.2,
  length: 2.4,
  height: 0.35,
  rotation: 0,
  coverType: 'none',
  notes: '',
  plantings: [
    {
      id: 'cell-1',
      bedId: 'bed-1',
      plantId: 'tomato',
      plantName: 'Tomato',
      plantIcon: '🍅',
      gridX: 0,
      gridY: 0,
      year: 2026,
      dateAdded: '2026-05-20'
    }
  ],
  calculatedSunHours: 8
};

describe('useGardenJournal', () => {
  function setup(initialEntries: JournalEntry[] = [], beds: GardenBed[] = [SAMPLE_BED]) {
    let counter = 0;
    const createId = (prefix: string) => `${prefix}_${++counter}`;
    const recordLastUsedBed = vi.fn();
    const dispatchDomainEvent = vi.fn<(event: GardenEvent, overrides?: { journal?: JournalEntry[] }) => void>();
    const weather = getFallbackWeather(59.437, 24.7536, 'Tallinn');

    const hook = renderHook(() => {
      const [journal, setJournal] = useState<JournalEntry[]>(initialEntries);
      const journalRef = useRef<JournalEntry[]>(initialEntries);
      journalRef.current = journal;

      const actions = useGardenJournal({
        journalRef,
        setJournal,
        beds,
        soilType: 'loam',
        weather,
        createId,
        recordLastUsedBed,
        dispatchDomainEvent
      });

      return { journal, actions };
    });

    return { ...hook, recordLastUsedBed, dispatchDomainEvent };
  }

  it('adds an observation journal entry without dispatching harvest automation', () => {
    const { result, dispatchDomainEvent } = setup();

    act(() => {
      result.current.actions.addJournalEntry(
        'First buds',
        'Tomatoes are flowering.',
        'observation',
        '2026-06-12'
      );
    });

    expect(result.current.journal).toHaveLength(1);
    expect(result.current.journal[0].title).toBe('First buds');
    expect(dispatchDomainEvent).not.toHaveBeenCalled();
  });

  it('adds a harvest entry, records last used bed, converts grams to kg, and dispatches harvest.recorded', () => {
    const { result, recordLastUsedBed, dispatchDomainEvent } = setup();

    act(() => {
      result.current.actions.addJournalEntry(
        'Cherry tomatoes',
        'Sweet harvest',
        'harvest',
        '2026-07-24',
        null,
        'tomato',
        'Tomato',
        750,
        'g',
        null,
        null,
        { bedId: 'bed-1', bedName: 'Tomato Bed', harvestQuality: 'good' }
      );
    });

    expect(recordLastUsedBed).toHaveBeenCalledWith('bed-1');
    expect(result.current.journal).toHaveLength(1);
    expect(dispatchDomainEvent).toHaveBeenCalledTimes(1);
    const [evt, overrides] = dispatchDomainEvent.mock.calls[0];
    expect(evt.type).toBe('harvest.recorded');
    if (evt.type === 'harvest.recorded') {
      expect(evt.weightKg).toBeCloseTo(0.75, 4);
      expect(evt.bedId).toBe('bed-1');
    }
    expect(overrides?.journal).toHaveLength(1);
  });

  it('deletes a journal entry cleanly', () => {
    const { result } = setup([
      {
        id: 'j-1',
        title: 'Seedlings',
        content: 'Up and growing',
        category: 'observation',
        date: '2026-05-01'
      }
    ]);

    act(() => {
      result.current.actions.deleteJournalEntry('j-1');
    });

    expect(result.current.journal).toHaveLength(0);
  });

  it('dispatches watering.recorded and returns bed/planting counts for quickWaterAllPlants', () => {
    const { result, dispatchDomainEvent } = setup();

    let summary = { wateredCount: 0, message: '' };
    act(() => {
      summary = result.current.actions.quickWaterAllPlants();
    });

    expect(summary.wateredCount).toBe(1);
    expect(summary.message).toContain('1 peenart');
    expect(summary.message).toContain('1 taime');
    expect(dispatchDomainEvent).toHaveBeenCalledTimes(1);
    expect(dispatchDomainEvent.mock.calls[0][0].type).toBe('watering.recorded');
  });
});
