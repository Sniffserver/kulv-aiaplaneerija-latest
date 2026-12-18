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
    plantIcon: '🍅',
    variety: 'Malle',
    sowingNumber: 1,
    bedId: 'bed_1',
    bedName: 'Kasvuhoone',
    method: 'indoor_start',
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
    x: 1,
    y: 1,
    width: 1.5,
    length: 4.0,
    height: 0.4,
    rotation: 0,
    coverType: 'none',
    notes: '',
    calculatedSunHours: 8,
    plantings: [
      {
        id: 'p_inside',
        bedId: 'bed_1',
        plantId: 'carrot',
        plantName: 'Porgand',
        plantIcon: '🥕',
        gridX: 1,
        gridY: 0,
        year: 2026,
        dateAdded: '2026-05-01'
      },
      {
        id: 'p_outside_grid',
        bedId: 'bed_1',
        plantId: 'tomato',
        plantName: 'Tomat',
        plantIcon: '🍅',
        gridX: 7,
        gridY: 2,
        year: 2026,
        dateAdded: '2026-05-01'
      },
      {
        id: 'p_outside_free',
        bedId: 'bed_1',
        plantId: 'basil',
        plantName: 'Basiilik',
        plantIcon: '🌿',
        gridX: 0,
        gridY: 0,
        placementMode: 'free',
        xCm: 360,
        yCm: 110,
        year: 2026,
        dateAdded: '2026-05-01'
      }
    ],
    ...overrides
  };
}

function makeWeather(overrides: Partial<WeatherInfo> = {}): WeatherInfo {
  return {
    locationName: 'Tartu',
    lat: 58.378,
    lng: 26.729,
    temperature: 9,
    tempMin: -1,
    tempMax: 12,
    relativeHumidity: 72,
    windSpeed: 3,
    precipitation: 0,
    weatherCode: 1,
    weatherDescription: 'Selge',
    icon: '☀️',
    alerts: [],
    tips: [],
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
        weatherDescription: 'Selge',
        icon: '❄️',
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

describe('automationEngine — domain event idempotency & safety boundaries', () => {
  it('idempotently records sowing, updates same journal event on date correction, shifts relative tasks, and protects user_fixed tasks & userEdited notes', () => {
    const fixedTask: Task = {
      id: 't_fixed',
      title: 'Laupäeval koos emaga istutamine',
      completed: false,
      dueDate: '2026-03-22',
      category: 'plant',
      scheduleSource: 'user_fixed',
      linkedCycleId: 'cycle_1',
      milestoneKey: 'cycle:cycle_1:stage:germinated',
      createdAt: '2026-03-10'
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
    // Planned date remains separate; cycle is NEVER auto-germinated
    expect(first.growingCycles[0].plannedDate).toBe('2026-03-10');
    expect(first.growingCycles[0].stage).toBe('sown');
    expect(first.results[0].ruleVersion).toBe(AUTOMATION_RULE_VERSION);

    // 2. Repeated identical sowing event creates 0 duplicate journal entries or tasks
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
    expect(second.tasks).toHaveLength(first.tasks.length);

    // 3. Date correction updates the SAME journal event in place and shifts relative_to_event task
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
    expect(correctedRelative.journal).toHaveLength(1);
    expect(correctedRelative.journal[0].id).toBe(first.journal[0].id);
    expect(correctedRelative.journal[0].date).toBe('2026-03-18');
    expect(correctedRelative.tasks[0].dueDate).toBe('2026-03-28');

    // 4. user_fixed task dueDate is NEVER shifted by date correction
    const correctedWithFixed = dispatchGardenEvent(
      makeBaseState({
        tasks: [fixedTask],
        journal: first.journal,
        growingCycles: [correctedCycle]
      }),
      {
        id: 'evt_3_fixed',
        type: 'sowing.recorded',
        occurredAt: '2026-03-18T10:00:00.000Z',
        cycleId: 'cycle_1',
        actualDate: '2026-03-18',
        isDateCorrection: true
      }
    );
    expect(correctedWithFixed.tasks.find((t) => t.id === 't_fixed')?.dueDate).toBe('2026-03-22');

    // 5. userEdited journal entry is protected from overwrite
    const editedJournal: JournalEntry[] = [
      { ...correctedRelative.journal[0], content: 'Minu oma muudetud märge', userEdited: true }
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
      category: 'general',
      createdAt: '2026-04-20'
    };
    const transplantTask: Task = {
      id: 't_transplant',
      title: 'Istuta ümber: Tomat',
      completed: false,
      dueDate: '2026-05-10',
      category: 'plant',
      milestoneKey: 'cycle:cycle_1:stage:transplanted',
      linkedCycleId: 'cycle_1',
      scheduleSource: 'relative_to_event',
      createdAt: '2026-04-10'
    };

    // Transplant updates bed & completes ONLY linked transplant task
    const transplanted = dispatchGardenEvent(
      makeBaseState({
        tasks: [unrelatedTask, transplantTask],
        growingCycles: [
          makeCycle({
            stage: 'transplanted',
            actualDates: { sown: '2026-03-15', transplanted: '2026-05-10' }
          })
        ]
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

    // Harvest accumulates cycle yield WITHOUT auto-closing the cycle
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
    expect(harvested.growingCycles[0].stage).toBe('harvesting');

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
            milestoneKey: 'cycle:cycle_1:stage:harvesting',
            scheduleSource: 'relative_to_event',
            createdAt: '2026-07-15'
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
    expect(closed.journal.some((j) => j.id === 'h_1')).toBe(true);
    expect(closed.journal.some((j) => j.sourceEventKey === 'cycle:cycle_1:completed')).toBe(true);
  });

  it('accurately recalculates net area and soil volume on bed resize and detects out-of-bounds grid, free, and circular plantings without moving or deleting them', () => {
    const prevBed = makeBed({ width: 1.5, length: 4.0 }); // 6.0 m²
    const nextBed = makeBed({ width: 1.0, length: 2.0 }); // 2.0 m²

    const impact = evaluateBedResizeImpact(prevBed, nextBed, '2026-05-02T12:00:00.000Z');
    expect(impact.prevAreaM2).toBeCloseTo(6.0, 1);
    expect(impact.nextAreaM2).toBeCloseTo(2.0, 1);
    expect(impact.nextSoilLiters).toBeLessThan(impact.prevSoilLiters);
    expect(impact.outOfBoundsPlantings.map((p) => p.plantingId)).toEqual([
      'p_outside_grid',
      'p_outside_free'
    ]);
    expect(impact.summaryEt).toContain('2 taime jäävad pärast mõõtude muutmist peenrast välja');
    expect(impact.summaryEt).toContain('Vaata paigutust');
    // Non-destructive guarantee: plantings remain intact on nextBed
    expect(nextBed.plantings).toHaveLength(3);

    // Circular bed: free-placed plant at corner (10cm, 10cm) is inside bounding box but outside circle
    const circleBed = makeBed({
      width: 2.0,
      length: 2.0,
      geometry: { type: 'circle', radius: 1.0 },
      plantings: [
        {
          id: 'p_center',
          bedId: 'bed_1',
          plantId: 'carrot',
          plantName: 'Porgand',
          plantIcon: '🥕',
          gridX: 0,
          gridY: 0,
          placementMode: 'free',
          xCm: 100,
          yCm: 100,
          year: 2026,
          dateAdded: '2026-05-01'
        },
        {
          id: 'p_corner_outside_circle',
          bedId: 'bed_1',
          plantId: 'basil',
          plantName: 'Basiilik',
          plantIcon: '🌿',
          gridX: 0,
          gridY: 0,
          placementMode: 'free',
          xCm: 10,
          yCm: 10,
          year: 2026,
          dateAdded: '2026-05-01'
        }
      ]
    });
    const circleImpact = evaluateBedResizeImpact(prevBed, circleBed, '2026-05-02T12:30:00.000Z');
    expect(circleImpact.outOfBoundsPlantings.map((p) => p.plantingId)).toEqual([
      'p_corner_outside_circle'
    ]);

    // Expanding bed from 3 m to 4 m reports all plantings fit with updated metrics
    const expanded = dispatchGardenEvent(makeBaseState(), {
      id: 'evt_resize_expand',
      type: 'bed.dimensions.changed',
      occurredAt: '2026-05-02T13:00:00.000Z',
      prevBed: makeBed({ width: 1.5, length: 3.0, plantings: [makeBed().plantings[0]] }),
      nextBed: makeBed({ width: 1.5, length: 4.0, plantings: [makeBed().plantings[0]] })
    });
    expect(expanded.bedResizeImpact?.prevAreaM2).toBeCloseTo(4.5, 1);
    expect(expanded.bedResizeImpact?.nextAreaM2).toBeCloseTo(6.0, 1);
    expect(expanded.bedResizeImpact?.outOfBoundsPlantings).toHaveLength(0);
    expect(expanded.results[0].status).toBe('applied');
  });

  it('reconciles expired weather alerts, duplicates, and closed-cycle tasks on app open while leaving manual overdue tasks open', () => {
    const tasks: Task[] = [
      {
        id: 't_old_frost',
        title: 'Kata tundlikud avamaataimed kattelooriga! (E öösel -1°C)',
        completed: false,
        dueDate: '2026-05-01',
        category: 'general',
        milestoneKey: 'weather:frost:2026-05-01',
        scheduleSource: 'weather_based',
        createdAt: '2026-04-30'
      },
      {
        id: 't_dup_1',
        title: 'Kontrolli tärkamist',
        completed: false,
        dueDate: '2026-05-15',
        category: 'general',
        milestoneKey: 'cycle:c_open:stage:germinated',
        scheduleSource: 'relative_to_event',
        createdAt: '2026-05-05'
      },
      {
        id: 't_dup_2',
        title: 'Kontrolli tärkamist',
        completed: false,
        dueDate: '2026-05-15',
        category: 'general',
        milestoneKey: 'cycle:c_open:stage:germinated',
        scheduleSource: 'relative_to_event',
        createdAt: '2026-05-05'
      },
      {
        id: 't_closed_cycle',
        title: 'Istuta välja',
        completed: false,
        dueDate: '2026-05-20',
        category: 'plant',
        linkedCycleId: 'c_closed',
        scheduleSource: 'relative_to_event',
        createdAt: '2026-05-01'
      },
      {
        id: 't_manual_overdue',
        title: 'Paranda kasvuhoone hing',
        completed: false,
        dueDate: '2026-05-05',
        category: 'general',
        scheduleSource: 'user_fixed',
        createdAt: '2026-05-01'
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
    expect(out.tasks.find((t) => t.id === 't_manual_overdue')?.completed).toBe(false);
  });

  it('deduplicates frost alerts per night, skips fallback weather, schedules honest watering checks, and evaluates sensor quality', () => {
    const firstFrost = dispatchGardenEvent(makeBaseState(), {
      id: 'evt_w1',
      type: 'weather.updated',
      occurredAt: '2026-05-11T18:00:00.000Z',
      weather: makeWeather(),
      todayIso: '2026-05-11'
    });
    expect(firstFrost.tasks).toHaveLength(1);
    expect(firstFrost.tasks[0].milestoneKey).toBe('weather:frost:2026-05-12');
    expect(firstFrost.tasks[0].scheduleSource).toBe('weather_based');

    // Second forecast update for the same night updates in place — 0 duplicates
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
            weatherDescription: 'Külm selge öö',
            icon: '❄️',
            frostRisk: 'severe'
          }
        ]
      }),
      todayIso: '2026-05-11'
    });
    expect(secondFrost.tasks).toHaveLength(1);
    expect(secondFrost.tasks[0].title).toContain('-2°C');

    // Fallback weather never creates urgent frost alerts
    const fallbackOut = dispatchGardenEvent(makeBaseState(), {
      id: 'evt_w3',
      type: 'weather.updated',
      occurredAt: '2026-05-11T18:00:00.000Z',
      weather: makeWeather({ source: 'fallback' }),
      todayIso: '2026-05-11'
    });
    expect(fallbackOut.tasks).toHaveLength(0);
    expect(fallbackOut.results[0].status).toBe('skipped');

    // Watering check is honest (no fabricated liters, missing inputs explicit)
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

    // Sensor quality gate rejects missing, stale, and invalid readings
    const nowMs = Date.parse('2026-05-11T12:00:00.000Z');
    expect(evaluateSensorReadingQuality(null, nowMs).qualityStatus).toBe('missing');
    expect(
      evaluateSensorReadingQuality(
        {
          id: 's_1',
          metric: 'soil_moisture',
          value: 45,
          unit: '%',
          measuredAt: '2026-05-11T09:00:00.000Z',
          source: 'ble',
          locationId: 'bed_1'
        },
        nowMs
      ).qualityStatus
    ).toBe('stale');
    expect(
      evaluateSensorReadingQuality(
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
      ).qualityStatus
    ).toBe('invalid');
    expect(
      evaluateSensorReadingQuality(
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
      ).isUsableForAutomation
    ).toBe(true);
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

describe('AutomationActivityLogPanel — chronological list, clarity & accessibility', () => {
  const sampleLog: AutomationResult[] = [
    {
      id: 'auto_older',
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
      id: 'auto_newer',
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

  it('renders a clean chronological list (newest first) with only explanation and time, supports clear, and passes axe with 0 violations', async () => {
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
    expect(screen.getByTestId('automation_log_reconciliation_note').textContent).toContain(
      '2 aegunud või korduvat'
    );

    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0].textContent).toContain('Materjalide hinnang uuendatud');
    expect(items[1].textContent).toContain('Märgiti külv');

    expect(container.textContent).not.toContain('cycle_sowing_sync');
    expect(container.textContent).not.toContain(`v${AUTOMATION_RULE_VERSION}`);
    expect(screen.queryByTestId('automation_log_filter_all')).toBeNull();

    fireEvent.click(screen.getByTestId('automation_log_clear_btn'));
    expect(onClear).toHaveBeenCalledTimes(1);

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('renders a calm empty state when there are no automation log entries', () => {
    render(<AutomationActivityLogPanel entries={[]} language="et" />);
    expect(screen.getByTestId('automation_log_empty')).toBeTruthy();
    expect(screen.queryByTestId('automation_log_clear_btn')).toBeNull();
  });
});
