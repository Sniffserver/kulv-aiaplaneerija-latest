import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useRef, useState } from 'react';
import { useGardenBeds } from './useGardenBeds';
import { useYardStore } from '../stores/yardStore';
import { DEFAULT_PLANTS } from '../data/defaultPlants';
import type { GardenBed, GardenEvent } from '../types';

function makeBed(overrides: Partial<GardenBed> = {}): GardenBed {
  return {
    id: 'bed-1',
    name: 'South Raised Bed',
    type: 'raisedBed',
    x: 2,
    y: 2,
    width: 1.2,
    length: 3.0,
    height: 0.35,
    rotation: 0,
    coverType: 'none',
    notes: '',
    plantings: [],
    calculatedSunHours: 7.5,
    ...overrides
  };
}

describe('useGardenBeds', () => {
  beforeEach(() => {
    useYardStore.getState().setPlan({
      widthM: 20,
      lengthM: 20,
      northAngleDeg: 0,
      entities: [],
      layers: [],
      gridSizeM: 0.5,
      snapToGrid: true
    });
  });

  function setup(initialBeds: GardenBed[] = []) {
    let idCounter = 0;
    const createId = (prefix: string) => `${prefix}_${++idCounter}`;
    const recordLastUsedBed = vi.fn();
    const dispatchDomainEvent = vi.fn<(event: GardenEvent) => void>();

    const hook = renderHook(() => {
      const [beds, setBeds] = useState<GardenBed[]>(initialBeds);
      const bedsRef = useRef<GardenBed[]>(initialBeds);
      bedsRef.current = beds;

      const actions = useGardenBeds({
        beds,
        bedsRef,
        setBeds,
        language: 'en',
        timezone: 'Europe/Tallinn',
        createId,
        recordLastUsedBed,
        dispatchDomainEvent
      });

      return { beds, actions };
    });

    return { ...hook, recordLastUsedBed, dispatchDomainEvent };
  }

  it('adds a bed to yardStore and computes height from wallHeightCm + legHeightCm', () => {
    const { result } = setup([]);

    let newId = '';
    act(() => {
      newId = result.current.actions.addBed('Herb Box', 'raisedBed', 1.0, 2.0, 'none', 'Sunny', {
        x: 3,
        y: 4,
        dimensions: { wallHeightCm: 40, legHeightCm: 30 }
      });
    });

    expect(newId).toBe('bed_1');
    const entity = useYardStore.getState().plan.entities.find((e) => e.id === newId);
    expect(entity).toBeDefined();
    expect(entity?.name).toBe('Herb Box');
    expect(entity?.height).toBeCloseTo(0.7, 2);
  });

  it('updates bed dimensions and dispatches bed.dimensions.changed automation event', () => {
    const { result, dispatchDomainEvent } = setup([makeBed()]);

    act(() => {
      result.current.actions.updateBedConfig('bed-1', { length: 4.0 });
    });

    expect(result.current.beds[0].length).toBe(4.0);
    expect(dispatchDomainEvent).toHaveBeenCalledTimes(1);
    const evt = dispatchDomainEvent.mock.calls[0][0];
    expect(evt.type).toBe('bed.dimensions.changed');
  });

  it('plants in grid mode with season waves and removes only matching season wave', () => {
    const { result, recordLastUsedBed } = setup([makeBed()]);
    const tomato = DEFAULT_PLANTS[0];
    const basil = DEFAULT_PLANTS[1];

    act(() => {
      result.current.actions.plantInBed('bed-1', tomato, 0, 0, 'spring');
    });
    act(() => {
      result.current.actions.plantInBed('bed-1', basil, 0, 0, 'summer');
    });

    expect(recordLastUsedBed).toHaveBeenCalledWith('bed-1');
    expect(result.current.beds[0].plantings).toHaveLength(2);

    act(() => {
      result.current.actions.removePlantFromBed('bed-1', 0, 0, 'spring');
    });

    expect(result.current.beds[0].plantings).toHaveLength(1);
    expect(result.current.beds[0].plantings[0].plantId).toBe(basil.id);
  });

  it('places, moves, and removes a plant in free layout mode with clamped coordinates', () => {
    const { result } = setup([makeBed({ width: 1.0, length: 2.0 })]);
    const tomato = DEFAULT_PLANTS[0];

    act(() => {
      result.current.actions.plantFreeInBed('bed-1', tomato, 999, -10);
    });

    expect(result.current.beds[0].layoutMode).toBe('free');
    expect(result.current.beds[0].plantings).toHaveLength(1);
    const planted = result.current.beds[0].plantings[0];
    expect(planted.xCm).toBe(195);
    expect(planted.yCm).toBe(5);

    act(() => {
      result.current.actions.movePlantInBed('bed-1', planted.id, 100, 50);
    });

    expect(result.current.beds[0].plantings[0].xCm).toBe(100);
    expect(result.current.beds[0].plantings[0].yCm).toBe(50);

    act(() => {
      result.current.actions.removePlantById('bed-1', planted.id);
    });

    expect(result.current.beds[0].plantings).toHaveLength(0);
  });

  it('duplicates and deletes a fallback bed', () => {
    const { result } = setup([makeBed()]);

    let cloneId: string | null = null;
    act(() => {
      cloneId = result.current.actions.duplicateBed('bed-1');
    });

    expect(cloneId).toBe('bed_1');
    expect(result.current.beds).toHaveLength(2);

    act(() => {
      result.current.actions.deleteBed(cloneId!);
    });

    expect(result.current.beds).toHaveLength(1);
  });
});
