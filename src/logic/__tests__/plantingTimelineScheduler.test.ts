import { describe, it, expect } from 'vitest';
import {
  buildCropMilestones,
  buildWeeklySchedule,
  formatShortWeekRange,
  getIsoWeekInfo,
  getIsoWeekMonday,
  getSeasonWeeks,
  matchesScheduleCategoryFilter,
  milestoneToTaskPayload
} from '../plantingTimelineScheduler';
import { DEFAULT_PLANTS } from '../../data/defaultPlants';
import { DailyForecastItem, GardenBed, Task } from '../../types';

function makeBed(overrides: Partial<GardenBed> = {}): GardenBed {
  return {
    id: 'bed_1',
    name: 'Lõunapeenar',
    type: 'raisedBed',
    x: 0,
    y: 0,
    width: 1.2,
    length: 3.0,
    height: 0.3,
    rotation: 0,
    coverType: 'none',
    notes: '',
    calculatedSunHours: 8,
    plantings: [
      {
        id: 'c1',
        bedId: 'bed_1',
        plantId: 'tomat',
        plantName: 'Tomat',
        plantIcon: '🍅',
        gridX: 0,
        gridY: 0,
        year: 2026,
        dateAdded: '2026-04-01'
      },
      // Duplicate species in same bed should deduplicate milestones
      {
        id: 'c2',
        bedId: 'bed_1',
        plantId: 'tomat',
        plantName: 'Tomat',
        plantIcon: '🍅',
        gridX: 1,
        gridY: 0,
        year: 2026,
        dateAdded: '2026-04-01'
      }
    ],
    ...overrides
  };
}

describe('plantingTimelineScheduler', () => {
  it('computes deterministic UTC ISO weeks (Monday..Sunday)', () => {
    const info = getIsoWeekInfo('2026-05-20'); // Wednesday in W21 2026
    expect(info.weekKey).toBe('2026-W21');
    expect(info.isoYear).toBe(2026);
    expect(info.weekNumber).toBe(21);
    expect(info.startDate).toBe('2026-05-18');
    expect(info.endDate).toBe('2026-05-24');
    expect(getIsoWeekMonday(2026, 21)).toBe('2026-05-18');

    const season = getSeasonWeeks(2026, 10, 44);
    expect(season.length).toBe(35);
    expect(season[0].weekKey).toBe('2026-W10');
    expect(season[season.length - 1].weekKey).toBe('2026-W44');
  });

  it('deduplicates plantings per bed and shifts transplant earlier under greenhouse cover', () => {
    const openBed = makeBed({ id: 'bed_open', name: 'Avamaa', coverType: 'none' });
    const ghBed = makeBed({ id: 'bed_gh', name: 'Kasvuhoone', type: 'greenhouse', coverType: 'greenhouse' });

    const openRes = buildCropMilestones({
      beds: [openBed],
      allPlants: DEFAULT_PLANTS,
      springFrostDate: '05-20',
      autumnFrostDate: '09-25',
      year: 2026,
      scope: 'beds'
    });

    const ghRes = buildCropMilestones({
      beds: [ghBed],
      allPlants: DEFAULT_PLANTS,
      springFrostDate: '05-20',
      autumnFrostDate: '09-25',
      year: 2026,
      scope: 'beds'
    });

    expect(openRes.plantedCropCount).toBe(1);
    expect(ghRes.plantedCropCount).toBe(1);

    const openTransplant = openRes.milestones.find((m) => m.stage === 'transplant');
    const ghTransplant = ghRes.milestones.find((m) => m.stage === 'transplant');
    expect(openTransplant).toBeDefined();
    expect(ghTransplant).toBeDefined();
    expect(ghTransplant!.date < openTransplant!.date).toBe(true);
    // Open bed includes hardening off 7d before transplant; greenhouse skips hardening off
    expect(openRes.milestones.some((m) => m.stage === 'harden_off')).toBe(true);
    expect(ghRes.milestones.some((m) => m.stage === 'harden_off')).toBe(false);
  });

  it('flags frost risk on outdoor milestones and persisted tasks from calibrated 7-day forecast', () => {
    const bed = makeBed({ id: 'bed_open', name: 'Avamaa', coverType: 'none' });
    const baseMilestones = buildCropMilestones({
      beds: [bed],
      allPlants: DEFAULT_PLANTS,
      springFrostDate: '05-20',
      autumnFrostDate: '09-25',
      year: 2026,
      scope: 'beds'
    });
    const transplant = baseMilestones.milestones.find((m) => m.stage === 'transplant')!;
    expect(transplant).toBeDefined();

    const frostyForecast: DailyForecastItem[] = [
      {
        date: transplant.date,
        dayName: 'Esmasp',
        tempMax: 12,
        tempMin: 0.5, // + (-1.5 local offset) = -1.0°C -> danger!
        weatherCode: 1,
        weatherDescription: 'Selge',
        icon: '☀️',
        precipitationSum: 0
      }
    ];

    const tasks: Task[] = [
      {
        id: 't_frost',
        title: 'Istuta tomatid välja',
        completed: false,
        dueDate: transplant.date,
        category: 'plant',
        plantId: 'tomat',
        bedId: 'bed_open',
        createdAt: '2026-05-01T10:00:00Z'
      }
    ];

    const schedule = buildWeeklySchedule({
      beds: [bed],
      allPlants: DEFAULT_PLANTS,
      tasks,
      springFrostDate: '05-20',
      autumnFrostDate: '09-25',
      todayIso: transplant.date,
      scope: 'beds',
      dailyForecast: frostyForecast,
      localNightOffsetC: -1.5
    });

    const weekBucket = schedule.weeks.find((w) => w.weekKey === transplant.weekKey)!;
    expect(weekBucket).toBeDefined();
    expect(weekBucket.frostAlertCount).toBeGreaterThanOrEqual(2);

    const flaggedTask = weekBucket.tasks.find((t) => t.task.id === 't_frost')!;
    expect(flaggedTask.frostRisk).toBe('danger');
    expect(flaggedTask.suggestedDelayDate).not.toBeNull();
    expect(flaggedTask.suggestedDelayDate! > transplant.date).toBe(true);

    const flaggedMilestone = weekBucket.milestones.find((m) => m.stage === 'transplant')!;
    expect(flaggedMilestone.frostRisk).toBe('danger');
    expect(flaggedMilestone.suggestedDelayDate).not.toBeNull();
  });

  it('tracks synced milestones idempotently via milestoneKey and builds clean task payloads', () => {
    const bed = makeBed({ id: 'bed_1', name: 'Kasvukast' });
    const firstPass = buildWeeklySchedule({
      beds: [bed],
      allPlants: DEFAULT_PLANTS,
      tasks: [],
      springFrostDate: '05-20',
      autumnFrostDate: '09-25',
      todayIso: '2026-05-15',
      scope: 'beds'
    });

    const sampleMilestone = firstPass.allMilestones[0];
    const payload = milestoneToTaskPayload(sampleMilestone, 'en');
    expect(payload.milestoneKey).toBe(sampleMilestone.milestoneKey);
    expect(payload.bedId).toBe('bed_1');
    expect(payload.bedName).toBe('Kasvukast');
    expect(payload.source).toBe('milestone');

    const syncedTask: Task = {
      id: 't_synced',
      title: payload.title,
      completed: false,
      dueDate: payload.dueDate,
      category: payload.category,
      plantId: payload.plantId,
      bedId: payload.bedId,
      bedName: payload.bedName,
      milestoneKey: payload.milestoneKey,
      source: 'milestone',
      createdAt: '2026-05-15T08:00:00Z'
    };

    const secondPass = buildWeeklySchedule({
      beds: [bed],
      allPlants: DEFAULT_PLANTS,
      tasks: [syncedTask],
      springFrostDate: '05-20',
      autumnFrostDate: '09-25',
      todayIso: '2026-05-15',
      scope: 'beds'
    });

    const updatedMilestone = secondPass.allMilestones.find((m) => m.milestoneKey === sampleMilestone.milestoneKey)!;
    expect(updatedMilestone.isSynced).toBe(true);
  });

  it('filters categories and formats short week ranges cleanly', () => {
    expect(matchesScheduleCategoryFilter('water', 'care')).toBe(true);
    expect(matchesScheduleCategoryFilter('feed', 'care')).toBe(true);
    expect(matchesScheduleCategoryFilter('sow', 'care')).toBe(false);
    expect(matchesScheduleCategoryFilter('harvest', 'harvest')).toBe(true);

    expect(formatShortWeekRange('2026-05-18', '2026-05-24', 'en')).toBe('18–24 May');
    expect(formatShortWeekRange('2026-05-25', '2026-05-31', 'et')).toBe('25–31 mai');
    expect(formatShortWeekRange('2026-04-27', '2026-05-03', 'en')).toBe('27 Apr – 3 May');
  });
});
