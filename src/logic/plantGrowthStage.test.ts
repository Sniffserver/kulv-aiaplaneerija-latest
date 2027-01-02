import { describe, expect, it } from 'vitest';
import {
  GROWTH_STAGE_LEGEND,
  computeGrowthStageTransitions,
  computePlantGrowthStage,
  hasGrowthStageAdvanced,
  resolveGrowthStageId,
  summarizeGrowthStages,
  type GrowthStageId
} from './plantGrowthStage';

const BASE_NOW_MS = Date.parse('2026-06-15T12:00:00.000Z');

describe('plantGrowthStage', () => {
  it('maps maturity percentages to the four canonical growth stages', () => {
    expect(resolveGrowthStageId(8)).toBe('germinating');
    expect(resolveGrowthStageId(24)).toBe('germinating');
    expect(resolveGrowthStageId(25)).toBe('vegetative');
    expect(resolveGrowthStageId(59)).toBe('vegetative');
    expect(resolveGrowthStageId(60)).toBe('flowering');
    expect(resolveGrowthStageId(84)).toBe('flowering');
    expect(resolveGrowthStageId(85)).toBe('harvest_ready');
    expect(resolveGrowthStageId(100)).toBe('harvest_ready');
  });

  it('scales visual canopy size and bloom metadata progressively across stages', () => {
    const germ = computePlantGrowthStage({
      dateAdded: '2026-06-14T12:00:00.000Z',
      daysToMaturity: 70,
      nowMs: BASE_NOW_MS,
      language: 'et'
    });
    const veg = computePlantGrowthStage({
      dateAdded: '2026-06-14T12:00:00.000Z',
      daysToMaturity: 70,
      nowMs: BASE_NOW_MS,
      dayOffset: 28,
      language: 'et'
    });
    const bloom = computePlantGrowthStage({
      dateAdded: '2026-06-14T12:00:00.000Z',
      daysToMaturity: 70,
      nowMs: BASE_NOW_MS,
      dayOffset: 49,
      language: 'et'
    });
    const harvest = computePlantGrowthStage({
      dateAdded: '2026-06-14T12:00:00.000Z',
      daysToMaturity: 70,
      nowMs: BASE_NOW_MS,
      dayOffset: 65,
      language: 'en'
    });

    expect(germ.stage).toBe('germinating');
    expect(germ.stageName).toBe('Idanemine');
    expect(germ.hasBloom).toBe(false);

    expect(veg.stage).toBe('vegetative');
    expect(veg.stageName).toBe('Lehekasv');
    expect(veg.scale).toBeGreaterThan(germ.scale);

    expect(bloom.stage).toBe('flowering');
    expect(bloom.stageName).toBe('Õitsemine');
    expect(bloom.hasBloom).toBe(true);
    expect(bloom.isHarvestReady).toBe(false);
    expect(bloom.scale).toBeGreaterThan(veg.scale);

    expect(harvest.stage).toBe('harvest_ready');
    expect(harvest.stageName).toBe('Harvest Ready');
    expect(harvest.hasBloom).toBe(true);
    expect(harvest.isHarvestReady).toBe(true);
    expect(harvest.scale).toBeGreaterThan(bloom.scale);
  });

  it('handles missing or invalid dates and non-positive daysToMaturity safely', () => {
    const info = computePlantGrowthStage({
      dateAdded: 'not-a-date',
      daysToMaturity: -10,
      nowMs: BASE_NOW_MS,
      language: 'en'
    });

    expect(info.pct).toBe(8);
    expect(info.stage).toBe('germinating');
    expect(info.daysToMaturity).toBe(70);
    expect(info.badgeLabel).toBe('Germinating (8%)');
  });

  it('detects newly planted sprouts, replaced species, and forward bloom/harvest transitions', () => {
    expect(hasGrowthStageAdvanced('germinating', 'vegetative')).toBe(true);
    expect(hasGrowthStageAdvanced('flowering', 'flowering')).toBe(false);
    expect(hasGrowthStageAdvanced('harvest_ready', 'flowering')).toBe(false);

    const prev = new Map<string, { plantId: string; stage: GrowthStageId }>([
      ['cell-0', { plantId: 'tomato', stage: 'vegetative' }],
      ['cell-1', { plantId: 'carrot', stage: 'flowering' }],
      ['cell-2', { plantId: 'basil', stage: 'vegetative' }],
      ['cell-3', { plantId: 'pea', stage: 'flowering' }]
    ]);

    const next = new Map<string, { plantId: string; stage: GrowthStageId }>([
      ['cell-0', { plantId: 'tomato', stage: 'flowering' }],
      ['cell-1', { plantId: 'carrot', stage: 'harvest_ready' }],
      ['cell-2', { plantId: 'dill', stage: 'germinating' }],
      ['cell-3', { plantId: 'pea', stage: 'flowering' }],
      ['cell-4', { plantId: 'lettuce', stage: 'germinating' }]
    ]);

    const transitions = computeGrowthStageTransitions(prev, next);
    expect(transitions.get('cell-0')).toBe('bloom');
    expect(transitions.get('cell-1')).toBe('harvest');
    expect(transitions.get('cell-2')).toBe('sprout');
    expect(transitions.has('cell-3')).toBe(false);
    expect(transitions.get('cell-4')).toBe('sprout');
  });

  it('exposes ordered legend metadata and summarizes plant counts per stage', () => {
    expect(GROWTH_STAGE_LEGEND.map((item) => item.stage)).toEqual([
      'germinating',
      'vegetative',
      'flowering',
      'harvest_ready'
    ]);
    expect(GROWTH_STAGE_LEGEND.filter((item) => item.hasBloom).map((i) => i.stage)).toEqual([
      'flowering',
      'harvest_ready'
    ]);

    const counts = summarizeGrowthStages([
      { stage: 'germinating' },
      { stage: 'flowering' },
      { stage: 'flowering' },
      { stage: 'harvest_ready' }
    ]);
    expect(counts).toEqual({
      germinating: 1,
      vegetative: 0,
      flowering: 2,
      harvest_ready: 1
    });
  });
});
