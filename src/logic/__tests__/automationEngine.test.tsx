import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { axe } from 'vitest-axe';
import {
  AUTOMATION_RULE_VERSION,
  dispatchGardenEvent,
  evaluateBedResizeImpact,
  evaluateSensorReadingQuality,
  parseDecimalInput,
  reconcileTasksOnAppOpen
} from '../automationEngine';
import { AutomationActivityLogPanel } from '../../components/home/AutomationActivityLogPanel';
import type {
  AutomationDomainState,
  AutomationResult,
  GardenBed,
  GrowingCycle,
  JournalEntry,
  Task,
  WeatherInfo
} from '../../types';

function makeCycle(overrides: Partial<GrowingCycle> = {}): GrowingCycle {
  return {
    id: 'cycle_1',
    plantId: 'tomato',
    plantName: 'Tomat',
    varietyName: 'Malle',
    bedId: 'bed_1',
    bedName: 'Kasvuhoone',
    method: 'indoor_sow',
    stage: 'sown',
    plannedDate: '2026-03-10',
    actualDates: {
      sown: '2026-03-15'
    },
    seasonYear: 2026,
    createdAt: '2026-03-01T10:00:00.000Z',
    updatedAt: '2026-03-15T10:00:00.000Z',
    ...overrides
  };
}

function makeBed(overrides: Partial<GardenBed> = {}): GardenBed {
  return {
    id: 'bed_1',
    name: 'Kõrgpeenar 1',
    type: 'raisedBed',
    width: 1.5,
    length: 4.0,
    coverType: 'none',
    soilHeightM: 0.4,
    plantings: [
      {
        id: 'p_inside',
        plantId: 'carrot',
        plantName: 'Porgand',
        plantIcon: '🥕',
        gridX: 1,
        gridY: 0,
        plantedDate: '2026-05-01'
      },
      {
        id: 'p_outside_grid',
        plantId: 'tomato',
        plantName: 'Tomat',
        plantIcon: '🍅',
        gridX: 7,
        gridY: 2,
        plantedDate: '2026-05-01'
      },
      {
        id: 'p_outside_free',
        plantId: 'basil',
        plantName: 'Basiilik',
        plantIcon: '🌿',
        gridX: 0,
        gridY: 0,
        placementMode: 'free',
        xCm: 360,
        yCm: 110,
        plantedDate: '2026-05-01'
      }
    ],
    ...overrides
  };
}

function makeWeather(overrides: Partial<WeatherInfo> = {}): WeatherInfo {
  return {
    temperature: 9,
    tempMin: -1,
    tempMax: 12,
    humidity: 72,
    windSpeed: 3,
    precipitation: 0,
    weatherCode: 1,
    weatherDescription: 'Selge',
    locationName: 'Tartu',
    isNight: false,
    source: 'live',
    fetchedAtIso: new Date().toISOString(),
    dailyForecast: [
      {
        date: '2026-05-12',
        dayName: 'Teisipäev',
        tempMin: -1,
        tempMax: 12,
        precipitationSum: 0,
        weatherCode: 1,
        frostRisk: 'moderate'
      }
    ],
    ...overrides
  };
}

function makeBaseState(overrides: Partial<AutomationDomainState> = {}): AutomationDomainState {
  let seq = 0;
  return {
    beds: [makeBed()],
    tasks: [],
    journal: [],
    growingCycles: [makeCycle()],
    plants: [],
    language: 'et',
    createId: (prefix) => `${prefix}_${++seq}`,
    ...overrides
  };
}

describe('automationEngine — KÜLV automation guarantees', () => {
  it('idempotently records sowing, updates same journal event on date correction, and protects user_fixed tasks & userEdited notes', () => {
    const fixedTask: Task = {
      id: 't_fixed',
      title: 'Laupäeval koos emaga istutamine',
      completed: false,
      dueDate: '2026-03-22',
      category: 'plant',
      scheduleSource: 'user_fixed',
      linkedCycleId: 'cycle_1',
      milestoneKey: 'cycle:cycle_1:stage:germinated'
    };

    // 1. Initial sowing.recorded
    const first = dispatchGardenEvent(makeBaseState({ tasks: [] }), {
      id: 'evt_1',
      type: 'sowing.recorded',
      occurredAt: '2026-03-15T09:00:00.000Z',
      cycleId: 'cycle_1',
      actualDate: '2026-03-15'
    });

    expect(first.journal).toHaveLength(1);
    expect(first.journal[0].entryType).toBe('activity_event');
    expect(first.journal[0].sourceEventKey).toBe('cycle:cycle_1:sown');
    expect(first.journal[0].date).toBe('2026-03-15');
    // Planned date must remain untouched and separate; cycle NOT auto-germinated
    expect(first.growingCycles[0].plannedDate).toBe('2026-03-10');
    expect(first.growingCycles[0].stage).toBe('sown');
    expect(first.results[0].ruleVersion).toBe(AUTOMATION_RULE_VERSION);

    // 2. Duplicate sowing event creates 0 duplicate journal entries
    const second = dispatchGardenEvent(
      makeBaseState({ tasks: first.tasks, journal: first.journal, growingCycles: first.growingCycles }),
      {
        id: 'evt_2',
        type: 'sowing.recorded',
        occurredAt: '2026-03-15T09:05:00.000Z',
        cycleId: 'cycle_1',
        actualDate: '2026-03-15'
      }
    );
    expect(second.journal).toHaveLength(1);

    // 3. Date correction updates the SAME journal event in place, shifts relative_to_event task, and keeps user_fixed task locked
    const correctedCycle = makeCycle({
      actualDates: { sown: '2026-03-18' }
    });
    const correctedRelative = dispatchGardenEvent(
      makeBaseState({
        tasks: first.tasks,
        journal: first.journal,
        growingCycles: [correctedCycle]
      }),
      {
        id: 'evt_3_rel',
        type: 'sowing.recorded',
        occurredAt: '2026-03-18T10:00:00.000Z',
        cycleId: 'cycle_1',
        actualDate: '2026-03-18',
        isDateCorrection: true
      }
    );
    expect(correctedRelative.tasks[0].dueDate).toBe('2026-03-28'); // Shifted +10d from 2026-03-18

    const corrected = dispatchGardenEvent(
      makeBaseState({
        tasks: [fixedTask],
        journal: first.journal,
        growingCycles: [correctedCycle]
      }),
      {
        id: 'evt_3',
        type: 'sowing.recorded',
        occurredAt: '2026-03-18T10:00:00.000Z',
        cycleId: 'cycle_1',
        actualDate: '2026-03-18',
        isDateCorrection: true
      }
    );
    expect(corrected.journal).toHaveLength(1);
    expect(corrected.journal[0].id).toBe(first.journal[0].id);
    expect(corrected.journal[0].date).toBe('2026-03-18');
    // user_fixed task dueDate must NEVER be moved by automation
    expect(corrected.tasks.find((t) => t.id === 't_fixed')?.dueDate).toBe('2026-03-22');

    // 4. userEdited journal entry is protected from overwrite
    const editedJournal: JournalEntry[] = [
      { ...corrected.journal[0], content: 'Minu oma muudetud märge', userEdited: true }
    ];
    const afterUserEdit = dispatchGardenEvent(
      makeBaseState({ journal: editedJournal, growingCycles: [correctedCycle] }),
      {
        id: 'evt_4',
        type: 'sowing.recorded',
        occurredAt: '2026-03-19T10:00:00.000Z',
        cycleId: 'cycle_1',
        actualDate: '2026-03-19',
        isDateCorrection: true
      }
    );
    expect(afterUserEdit.journal[0].content).toBe('Minu oma muudetud märge');
    expect(afterUserEdit.results[0].status).toBe('skipped');
  });

  it('enforces safety boundaries on germination, transplant, harvest, and cycle close', () => {
    const unrelatedTask: Task = {
      id: 't_other',
      title: 'Korrasta kompostikast',
      completed: false,
      dueDate: '2026-05-01',
      category: 'general'
    };
    const transplantTask: Task = {
      id: 't_transplant',
      title: 'Istuta ümber: Tomat',
      completed: false,
      dueDate: '2026-05-10',
      category: 'plant',
      milestoneKey: 'cycle:cycle_1:stage:transplanted',
      linkedCycleId: 'cycle_1',
      scheduleSource: 'relative_to_event'
    };

    // Transplant completes only linked transplant task & updates location, leaves unrelated task open
    const transplanted = dispatchGardenEvent(
      makeBaseState({
        tasks: [unrelatedTask, transplantTask],
        growingCycles: [makeCycle({ stage: 'transplanted', actualDates: { sown: '2026-03-15', transplanted: '2026-05-10' } })]
      }),
      {
        id: 'evt_tr',
        type: 'transplant.recorded',
        occurredAt: '2026-05-10T11:00:00.000Z',
        cycleId: 'cycle_1',
        actualDate: '2026-05-10',
        bedId: 'bed_2',
        bedName: 'Lõunapeenar'
      }
    );
    expect(transplanted.tasks.find((t) => t.id === 't_other')?.completed).toBe(false);
    expect(transplanted.tasks.find((t) => t.id === 't_transplant')?.completed).toBe(true);
    expect(transplanted.growingCycles[0].bedName).toBe('Lõunapeenar');

    // Harvest accumulates total kg WITHOUT auto-closing the cycle
    const harvested = dispatchGardenEvent(
      makeBaseState({
        growingCycles: [makeCycle({ stage: 'harvesting', bedId: 'bed_1', bedName: 'Kasvuhoone' })],
        journal: [
          {
            id: 'h_1',
            title: 'Saak: Tomat',
            content: 'Esimene saak',
            category: 'harvest',
            date: '2026-07-15',
            plantId: 'tomato',
            plantName: 'Tomat',
            bedId: 'bed_1',
            entryType: 'user_note'
          }
        ]
      }),
      {
        id: 'evt_h1',
        type: 'harvest.recorded',
        occurredAt: '2026-07-15T14:00:00.000Z',
        entryId: 'h_1',
        date: '2026-07-15',
        plantId: 'tomato',
        plantName: 'Tomat',
        bedId: 'bed_1',
        weightKg: 1.25
      }
    );
    expect(harvested.growingCycles[0].harvestTotalKg).toBe(1.25);
    expect(harvested.growingCycles[0].harvestEntriesCount).toBe(1);
    expect(harvested.growingCycles[0].stage).toBe('harvesting'); // Never auto-closed!

    // Closing cycle retires active cycle tasks WITHOUT deleting journal history
    const closed = dispatchGardenEvent(
      makeBaseState({
        tasks: [
          unrelatedTask,
          {
            id: 't_cycle_care',
            title: 'Kontrolli tomati saaki',
            completed: false,
            dueDate: '2026-09-10',
            category: 'harvest',
            linkedCycleId: 'cycle_1',
            milestoneKey: 'cycle:cycle_1:harvesting',
            scheduleSource: 'relative_to_event'
          }
        ],
        journal: harvested.journal,
        growingCycles: [makeCycle({ stage: 'completed', outcome: 'did_not_germinate' })]
      }),
      {
        id: 'evt_close',
        type: 'cycle.closed',
        occurredAt: '2026-09-15T14:00:00.000Z',
        cycleId: 'cycle_1',
        outcome: 'did_not_germinate',
        closedDate: '2026-09-15'
      }
    );
    expect(closed.tasks.find((t) => t.id === 't_cycle_care')?.completed).toBe(true);
    expect(closed.tasks.find((t) => t.id === 't_other')?.completed).toBe(false);
    // Original journal entry still present + new closure activity event
    expect(closed.journal.some((j) => j.id === 'h_1')).toBe(true);
    expect(closed.journal.some((j) => j.sourceEventKey === 'cycle:cycle_1:completed')).toBe(true);
  });

  it('detects out-of-bounds grid and free plantings on bed resize without silently moving or deleting them', () => {
    const prevBed = makeBed({ width: 1.5, length: 4.0 });
    const nextBed = makeBed({ width: 1.0, length: 2.0 }); // Shrunk!

    const impact = evaluateBedResizeImpact(prevBed, nextBed, '2026-05-02T12:00:00.000Z');
    expect(impact.nextAreaM2).toBeLessThan(impact.prevAreaM2);
    expect(impact.nextSoilLiters).toBeLessThan(impact.prevSoilLiters);
    expect(impact.outOfBoundsPlantings.map((p) => p.plantingId)).toEqual([
      'p_outside_grid',
      'p_outside_free'
    ]);
    expect(impact.summaryEt).toContain('2 taime jäävad pärast mõõtude muutmist peenrast välja');
    expect(impact.summaryEt).toContain('Vaata paigutust');
    // Non-destructive guarantee: plantings remain intact on nextBed
    expect(nextBed.plantings).toHaveLength(3);
  });

  it('reconciles expired weather alerts, duplicates, and closed-cycle tasks on app open while preserving user manual overdue tasks', () => {
    const tasks: Task[] = [
      {
        id: 't_old_frost',
        title: 'Kata tundlikud avamaataimed kattelooriga! (E öösel -1°C)',
        completed: false,
        dueDate: '2026-05-01',
        category: 'general',
        milestoneKey: 'weather:frost:2026-05-01',
        scheduleSource: 'weather_based'
      },
      {
        id: 't_dup_1',
        title: 'Kontrolli tärkamist',
        completed: false,
        dueDate: '2026-05-15',
        category: 'general',
        milestoneKey: 'cycle:c_open:germinated',
        scheduleSource: 'relative_to_event'
      },
      {
        id: 't_dup_2',
        title: 'Kontrolli tärkamist',
        completed: false,
        dueDate: '2026-05-15',
        category: 'general',
        milestoneKey: 'cycle:c_open:germinated',
        scheduleSource: 'relative_to_event'
      },
      {
        id: 't_closed_cycle',
        title: 'Istuta välja',
        completed: false,
        dueDate: '2026-05-20',
        category: 'plant',
        linkedCycleId: 'c_closed',
        scheduleSource: 'relative_to_event'
      },
      {
        id: 't_manual_overdue',
        title: 'Paranda kasvuhoone hing',
        completed: false,
        dueDate: '2026-05-05',
        category: 'general',
        scheduleSource: 'user_fixed'
      }
    ];

    const out = reconcileTasksOnAppOpen(
      tasks,
      [makeCycle({ id: 'c_closed', stage: 'completed' })],
      '2026-05-12',
      { eventId: 'evt_open', occurredAt: '2026-05-12T08:00:00.000Z' }
    );

    expect(out.summary.retiredExpiredWeatherCount).toBe(1);
    expect(out.summary.mergedDuplicatesCount).toBe(1);
    expect(out.summary.retiredClosedCycleCount).toBe(1);
    expect(out.summary.overdueUserTasksCount).toBe(1);
    // User manual overdue task is NEVER auto-completed
    expect(out.tasks.find((t) => t.id === 't_manual_overdue')?.completed).toBe(false);
  });

  it('deduplicates frost alerts per night, skips fallback weather, schedules honest watering check, and validates sensor quality', () => {
    // 1. Live frost forecast creates ONE task; repeated refresh for same night updates without duplicating
    const liveWeather = makeWeather();
    const firstFrost = dispatchGardenEvent(makeBaseState(), {
      id: 'evt_w1',
      type: 'weather.updated',
      occurredAt: '2026-05-11T18:00:00.000Z',
      weather: liveWeather,
      todayIso: '2026-05-11'
    });
    expect(firstFrost.tasks).toHaveLength(1);
    expect(firstFrost.tasks[0].milestoneKey).toBe('weather:frost:2026-05-12');
    expect(firstFrost.tasks[0].scheduleSource).toBe('weather_based');

    const secondFrost = dispatchGardenEvent(makeBaseState({ tasks: firstFrost.tasks }), {
      id: 'evt_w2',
      type: 'weather.updated',
      occurredAt: '2026-05-11T21:00:00.000Z',
      weather: makeWeather({
        dailyForecast: [
          {
            date: '2026-05-12',
            dayName: 'Teisipäev',
            tempMin: -2,
            tempMax: 11,
            precipitationSum: 0,
            weatherCode: 1,
            frostRisk: 'severe'
          }
        ]
      }),
      todayIso: '2026-05-11'
    });
    expect(secondFrost.tasks).toHaveLength(1);
    expect(secondFrost.tasks[0].title).toContain('-2°C');

    // 2. Fallback weather never invents frost alerts
    const fallbackOut = dispatchGardenEvent(makeBaseState(), {
      id: 'evt_w3',
      type: 'weather.updated',
      occurredAt: '2026-05-11T18:00:00.000Z',
      weather: makeWeather({ source: 'fallback' }),
      todayIso: '2026-05-11'
    });
    expect(fallbackOut.tasks).toHaveLength(0);
    expect(fallbackOut.results[0].status).toBe('skipped');

    // 3. Honest watering check creates "Kontrolli kastmisvajadust" without fabricated liter claims
    const watered = dispatchGardenEvent(makeBaseState(), {
      id: 'evt_water',
      type: 'watering.recorded',
      occurredAt: '2026-05-11T19:00:00.000Z',
      date: '2026-05-11',
      bedsCount: 2,
      plantingsCount: 6,
      soilType: 'loam',
      weather: null
    });
    expect(watered.tasks[0].title).toContain('Kontrolli kastmisvajadust');
    expect(watered.tasks[0].title).not.toMatch(/\d+\s*l(iitrit)?/i);
    expect(watered.journal[0].content).toContain('Puuduvad sisendid');

    // 4. Sensor quality check rejects stale, missing, and out-of-range readings
    const nowMs = Date.parse('2026-05-11T12:00:00.000Z');
    const missingEval = evaluateSensorReadingQuality(null, nowMs);
    expect(missingEval.qualityStatus).toBe('missing');
    expect(missingEval.isUsableForAutomation).toBe(false);

    const staleEval = evaluateSensorReadingQuality(
      {
        id: 's_1',
        metric: 'soil_moisture',
        value: 45,
        unit: '%',
        measuredAt: '2026-05-11T09:00:00.000Z', // 180 min old > 90m
        source: 'ble',
        locationId: 'bed_1'
      },
      nowMs
    );
    expect(staleEval.qualityStatus).toBe('stale');
    expect(staleEval.isUsableForAutomation).toBe(false);

    const invalidEval = evaluateSensorReadingQuality(
      {
        id: 's_2',
        metric: 'soil_moisture',
        value: 145,
        unit: '%',
        measuredAt: '2026-05-11T11:50:00.000Z',
        source: 'ble',
        locationId: 'bed_1'
      },
      nowMs
    );
    expect(invalidEval.qualityStatus).toBe('invalid');
    expect(invalidEval.isUsableForAutomation).toBe(false);

    const freshEval = evaluateSensorReadingQuality(
      {
        id: 's_3',
        metric: 'soil_moisture',
        value: 42,
        unit: '%',
        measuredAt: '2026-05-11T11:40:00.000Z',
        source: 'ble',
        locationId: 'bed_1'
      },
      nowMs
    );
    expect(freshEval.qualityStatus).toBe('fresh');
    expect(freshEval.isUsableForAutomation).toBe(true);
  });

  it('normalizes comma and dot decimal inputs cleanly', () => {
    expect(parseDecimalInput('3,5')).toBe(3.5);
    expect(parseDecimalInput('3.5')).toBe(3.5);
    expect(parseDecimalInput(' 1,25 kg ')).toBe(1.25);
    expect(parseDecimalInput('2,4m')).toBe(2.4);
    expect(parseDecimalInput('abc')).toBeNull();
    expect(parseDecimalInput('')).toBeNull();
  });
});

describe('AutomationActivityLogPanel — UI & Accessibility', () => {
  const sampleLog: AutomationResult[] = [
    {
      id: 'auto_1',
      ruleId: 'cycle_sowing_sync',
      ruleVersion: AUTOMATION_RULE_VERSION,
      sourceEventId: 'evt_1',
      sourceEventType: 'sowing.recorded',
      entityId: 'cycle_1',
      entityLabel: 'Tomat „Malle“',
      explanation: 'Märgiti külv (15.03): lisati päevikusündmus ja arvutati tärkamise kontrollaeg.',
      status: 'applied',
      occurredAt: '2026-03-15T09:00:00.000Z'
    },
    {
      id: 'auto_2',
      ruleId: 'bed_dimensions_recalculate',
      ruleVersion: AUTOMATION_RULE_VERSION,
      sourceEventId: 'evt_2',
      sourceEventType: 'bed.dimensions.changed',
      entityId: 'bed_1',
      entityLabel: 'Kõrgpeenar 1',
      explanation: 'Materjalide hinnang uuendatud. 2 taime jäävad pärast mõõtude muutmist peenrast välja.',
      status: 'suggested',
      occurredAt: '2026-05-02T12:00:00.000Z'
    }
  ];

  it('renders explainable automation items, filters by status, supports clear, and passes vitest-axe with 0 violations', async () => {
    const onClear = vi.fn();
    const { container } = render(
      <AutomationActivityLogPanel
        entries={sampleLog}
        language="et"
        startupReconciliation={{
          overdueUserTasksCount: 2,
          retiredExpiredWeatherCount: 1,
          mergedDuplicatesCount: 1,
          retiredClosedCycleCount: 0
        }}
        onClearLog={onClear}
      />
    );

    expect(screen.getByTestId('automation_activity_log_panel')).toBeTruthy();
    expect(screen.getByTestId('automation_log_reconciliation_note').textContent).toContain('2 aegunud või korduvat');
    expect(screen.getByTestId('automation_log_item_auto_1')).toBeTruthy();
    expect(screen.getByTestId('automation_log_item_auto_2')).toBeTruthy();

    fireEvent.click(screen.getByTestId('automation_log_filter_suggested'));
    expect(screen.queryByTestId('automation_log_item_auto_1')).toBeNull();
    expect(screen.getByTestId('automation_log_item_auto_2')).toBeTruthy();

    fireEvent.click(screen.getByTestId('automation_log_clear_btn'));
    expect(onClear).toHaveBeenCalledTimes(1);

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });
});
