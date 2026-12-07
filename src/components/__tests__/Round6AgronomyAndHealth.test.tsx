import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { GardenProvider } from '../../context/GardenContext';
import { AuthProvider } from '../../context/AuthContext';
import { CloudSyncProvider } from '../../context/CloudSyncContext';
import { IrrigationAdvisor } from '../../logic/irrigationAdvisor';
import { buildSeasonalGardenHealthReport } from '../../logic/gardenHealthReportEngine';
import { WateringFeedingPanel } from '../calendar/WateringFeedingPanel';
import { GardenBinderPrintDialog } from '../dialogs/GardenBinderPrintDialog';
import type { DailyForecastItem, GardenBed, JournalEntry, Plant, SeedPacket, Task } from '../../types';

const DRY_FORECAST: DailyForecastItem[] = [
  { date: '2026-06-10', dayName: 'K', tempMin: 11, tempMax: 23, precipitationSum: 0, weatherCode: 0, weatherDescription: 'Clear', icon: '☀️' },
  { date: '2026-06-11', dayName: 'N', tempMin: 12, tempMax: 24, precipitationSum: 0, weatherCode: 0, weatherDescription: 'Clear', icon: '☀️' },
  { date: '2026-06-12', dayName: 'R', tempMin: 10, tempMax: 22, precipitationSum: 0.2, weatherCode: 1, weatherDescription: 'Sunny', icon: '☀️' },
  { date: '2026-06-13', dayName: 'L', tempMin: 11, tempMax: 21, precipitationSum: 0, weatherCode: 1, weatherDescription: 'Sunny', icon: '☀️' }
];

const HEAVY_RAIN_FORECAST: DailyForecastItem[] = [
  { date: '2026-06-10', dayName: 'K', tempMin: 10, tempMax: 17, precipitationSum: 14, weatherCode: 63, weatherDescription: 'Rain', icon: '🌧️' },
  { date: '2026-06-11', dayName: 'N', tempMin: 9, tempMax: 16, precipitationSum: 12, weatherCode: 63, weatherDescription: 'Rain', icon: '🌧️' }
];

const SAMPLE_PLANTS: Plant[] = [
  {
    id: 'tomat',
    name: 'Tomat',
    nameEn: 'Tomato',
    scientificName: 'Solanum lycopersicum',
    family: 'Maavitsalised (Solanaceae)',
    icon: '🍅',
    varieties: ['Malle F1'],
    optimalSowDateStart: '03-15',
    optimalPlantOutDate: '05-20',
    optimalHarvestDate: '08-01',
    spacingCm: 50,
    rowSpacingCm: 70,
    depthCm: 1,
    daysToMaturity: 75,
    sunNeed: 'full',
    sunHoursMin: 6,
    waterNeed: 'high',
    weeksBeforeFrostSowIndoors: 8,
    weeksAfterFrostPlantOut: 1,
    greenhouseShiftWeeks: -3,
    companionsGood: ['basiilik'],
    companionsBad: ['kartul'],
    description: 'Kasvuhoonetomat',
    isNordicSuitable: true
  },
  {
    id: 'kartul',
    name: 'Kartul',
    nameEn: 'Potato',
    scientificName: 'Solanum tuberosum',
    family: 'Maavitsalised (Solanaceae)',
    icon: '🥔',
    varieties: ['Laura'],
    optimalSowDateStart: '04-25',
    optimalPlantOutDate: '05-05',
    optimalHarvestDate: '08-15',
    spacingCm: 35,
    rowSpacingCm: 65,
    depthCm: 10,
    daysToMaturity: 90,
    sunNeed: 'full',
    sunHoursMin: 6,
    waterNeed: 'medium',
    weeksBeforeFrostSowIndoors: null,
    weeksAfterFrostPlantOut: 0,
    greenhouseShiftWeeks: null,
    companionsGood: ['hernes'],
    companionsBad: ['tomat'],
    description: 'Varajane kartul',
    isNordicSuitable: true
  },
  {
    id: 'hernes',
    name: 'Aedhernes',
    nameEn: 'Garden Pea',
    scientificName: 'Pisum sativum',
    family: 'Liblikõielised (Fabaceae)',
    icon: '🫛',
    varieties: ['Valma'],
    optimalSowDateStart: '04-20',
    optimalPlantOutDate: '04-20',
    optimalHarvestDate: '07-05',
    spacingCm: 10,
    rowSpacingCm: 40,
    depthCm: 4,
    daysToMaturity: 65,
    sunNeed: 'full',
    sunHoursMin: 5,
    waterNeed: 'low',
    weeksBeforeFrostSowIndoors: null,
    weeksAfterFrostPlantOut: -3,
    greenhouseShiftWeeks: null,
    companionsGood: ['porgand'],
    companionsBad: ['sibul'],
    description: 'Lämmastikku siduv hernes',
    isNordicSuitable: true
  }
];

const SAMPLE_BEDS: GardenBed[] = [
  {
    id: 'bed-gh',
    name: 'Kasvuhoone',
    type: 'greenhouse',
    x: 1,
    y: 1,
    width: 2,
    length: 4,
    height: 2.2,
    rotation: 0,
    calculatedSunHours: 8,
    coverType: 'greenhouse',
    notes: '',
    plantings: [
      { id: 'c1', bedId: 'bed-gh', plantId: 'tomat', plantName: 'Tomat', plantIcon: '🍅', gridX: 0, gridY: 0, count: 6, year: 2026, dateAdded: '2026-05-15' }
    ]
  },
  {
    id: 'bed-open',
    name: 'Avamaa peenar 1',
    type: 'raisedBed',
    x: 5,
    y: 1,
    width: 1.2,
    length: 3,
    height: 0.4,
    rotation: 0,
    calculatedSunHours: 7,
    coverType: 'none',
    notes: '',
    plantings: [
      { id: 'c2', bedId: 'bed-open', plantId: 'tomat', plantName: 'Tomat', plantIcon: '🍅', gridX: 0, gridY: 0, count: 2, year: 2026, dateAdded: '2026-05-20' },
      { id: 'c3', bedId: 'bed-open', plantId: 'kartul', plantName: 'Kartul', plantIcon: '🥔', gridX: 1, gridY: 0, count: 4, year: 2026, dateAdded: '2026-05-10' },
      { id: 'c4', bedId: 'bed-open', plantId: 'hernes', plantName: 'Aedhernes', plantIcon: '🫛', gridX: 3, gridY: 0, count: 8, year: 2026, dateAdded: '2026-04-25' }
    ]
  }
];

describe('Round 6 — Rainfall-Tuned Watering & Organic Feeding Engine', () => {
  it('computes urgent dry-spell schedules and keeps rain-shielded greenhouses watered even during heavy rain', () => {
    const drySchedule = IrrigationAdvisor.buildGardenCareSchedule({
      dailyForecast: DRY_FORECAST,
      soilType: 'sandy',
      beds: SAMPLE_BEDS,
      plants: SAMPLE_PLANTS,
      language: 'en'
    });

    expect(drySchedule.advice.level).toBe('urgent');
    expect(drySchedule.advice.totalRain7Days).toBeCloseTo(0.2, 1);
    expect(drySchedule.greenhouseBedCount).toBe(1);
    expect(drySchedule.heavyFeederBedCount).toBe(2);
    expect(drySchedule.bedsNeedingWaterCount).toBe(2);
    expect(drySchedule.totalLitersNeeded).toBeGreaterThan(80);

    const rainySchedule = IrrigationAdvisor.buildGardenCareSchedule({
      dailyForecast: HEAVY_RAIN_FORECAST,
      soilType: 'clay',
      beds: SAMPLE_BEDS,
      plants: SAMPLE_PLANTS,
      language: 'en'
    });

    expect(rainySchedule.advice.level).toBe('excess');
    const ghBed = rainySchedule.beds.find((b) => b.bedId === 'bed-gh');
    const openBed = rainySchedule.beds.find((b) => b.bedId === 'bed-open');

    // Greenhouse stays rain-shielded and requires manual watering
    expect(ghBed?.isRainShielded).toBe(true);
    expect(ghBed?.totalLiters).toBeGreaterThan(0);
    expect(ghBed?.wateringUrgency).toBe('urgent');

    // Open bed skips watering during heavy rainfall
    expect(openBed?.isRainShielded).toBe(false);
    expect(openBed?.totalLiters).toBe(0);
    expect(openBed?.wateringUrgency).toBe('excess');
  });

  it('builds deterministic idempotent care task payloads with milestone keys', () => {
    const schedule = IrrigationAdvisor.buildGardenCareSchedule({
      dailyForecast: DRY_FORECAST,
      soilType: 'loam',
      beds: SAMPLE_BEDS,
      plants: SAMPLE_PLANTS,
      language: 'en'
    });

    const payload = IrrigationAdvisor.buildCareTasksPayload(schedule, '2026-06-10', 'en');
    expect(payload.some((t) => t.category === 'water' && t.milestoneKey === 'care-water-bed-gh-2026-06-10')).toBe(true);
    expect(payload.some((t) => t.category === 'feed' && t.milestoneKey === 'care-feed-bed-gh-2026-06-10')).toBe(true);
  });
});

describe('Round 6 — WateringFeedingPanel UI & Accessibility', () => {
  it('switches soil profile, filters beds, schedules care tasks idempotently, and passes axe audit', async () => {
    const onSelectSoilType = vi.fn();
    const onAddTasksBatch = vi.fn();
    const existingTasks: Task[] = [];

    const { container, rerender } = render(
      <WateringFeedingPanel
        beds={SAMPLE_BEDS}
        plants={SAMPLE_PLANTS}
        tasks={existingTasks}
        dailyForecast={DRY_FORECAST}
        soilType="loam"
        todayIso="2026-06-10"
        language="en"
        onSelectSoilType={onSelectSoilType}
        onAddTasksBatch={onAddTasksBatch}
      />
    );

    expect(screen.getByTestId('watering_feeding_panel')).toBeTruthy();
    expect(screen.getByTestId('care_total_rain_value').textContent).toContain('0.2 mm');

    // Toggle soil type to sandy
    fireEvent.click(screen.getByTestId('care_soil_option_sandy'));
    expect(onSelectSoilType).toHaveBeenCalledWith('sandy');

    // Filter to rain-shielded beds only
    fireEvent.click(screen.getByTestId('care_filter_shielded'));
    expect(screen.getByTestId('care_bed_card_bed-gh')).toBeTruthy();
    expect(screen.queryByTestId('care_bed_card_bed-open')).toBeNull();

    // Schedule care tasks
    fireEvent.click(screen.getByTestId('care_schedule_tasks_btn'));
    expect(onAddTasksBatch).toHaveBeenCalledTimes(1);
    const addedBatch = onAddTasksBatch.mock.calls[0][0];
    expect(addedBatch.length).toBeGreaterThanOrEqual(2);

    // Rerender with synced tasks to confirm idempotency
    const syncedTasks: Task[] = addedBatch.map((item: { title: string; dueDate: string; category: 'water' | 'feed'; milestoneKey: string }, idx: number) => ({
      id: `t-${idx}`,
      title: item.title,
      dueDate: item.dueDate,
      completed: false,
      category: item.category,
      milestoneKey: item.milestoneKey
    }));

    rerender(
      <WateringFeedingPanel
        beds={SAMPLE_BEDS}
        plants={SAMPLE_PLANTS}
        tasks={syncedTasks}
        dailyForecast={DRY_FORECAST}
        soilType="loam"
        todayIso="2026-06-10"
        language="en"
        onSelectSoilType={onSelectSoilType}
        onAddTasksBatch={onAddTasksBatch}
      />
    );

    fireEvent.click(screen.getByTestId('care_schedule_tasks_btn'));
    // Should NOT call onAddTasksBatch a second time when already scheduled
    expect(onAddTasksBatch).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('care_schedule_feedback').textContent).toContain('already');

    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });
});

describe('Round 6 — Seasonal Garden Health Report Engine & Print Studio PDF Mode', () => {
  it('aggregates rotation conflicts, companion conflicts, seed vault status, hydration, and harvest totals accurately', () => {
    const packets: SeedPacket[] = [
      {
        id: 'pkt-exp',
        plantId: 'tomat',
        cropName: 'Tomat',
        cropNameEn: 'Tomato',
        variety: 'Malle F1',
        packetsRemaining: 1,
        seedsPerPacket: 20,
        purchaseYear: 2020,
        expiryYear: 2024,
        updatedAt: '2026-03-01T00:00:00Z'
      },
      {
        id: 'pkt-soon',
        plantId: 'hernes',
        cropName: 'Aedhernes',
        cropNameEn: 'Garden Pea',
        variety: 'Valma',
        packetsRemaining: 1,
        seedsPerPacket: 80,
        purchaseYear: 2023,
        expiryYear: 2026,
        updatedAt: '2026-03-01T00:00:00Z'
      }
    ];

    const journal: JournalEntry[] = [
      {
        id: 'j1',
        date: '2026-08-12',
        title: 'Tomato harvest',
        content: 'Sweet fruit',
        category: 'harvest',
        plantId: 'tomat',
        yieldAmount: 3.4,
        yieldUnit: 'kg'
      }
    ];

    const report = buildSeasonalGardenHealthReport({
      beds: SAMPLE_BEDS,
      plants: SAMPLE_PLANTS,
      journal,
      dailyForecast: DRY_FORECAST,
      successionSlots: [],
      historyRecords: [
        {
          bedId: 'bed-open',
          year: 2025,
          plantings: [
            {
              plantId: 'tomat',
              plantName: 'Tomat',
              family: 'Solanaceae',
              guild: 'heavy_feeder'
            }
          ]
        }
      ],
      packets,
      shoppingChecks: {},
      customItems: [],
      selectedYear: 2026,
      soilType: 'sandy',
      locationName: 'Tartu',
      language: 'en'
    });

    expect(report.year).toBe(2026);
    expect(report.overview.bedCount).toBe(2);
    expect(report.rotation.conflictBedsCount).toBeGreaterThanOrEqual(1);
    expect(report.companions.conflictPairsCount).toBeGreaterThanOrEqual(1);
    expect(report.seeds.expiredCount).toBe(1);
    expect(report.seeds.expiringSoonCount).toBe(1);
    expect(report.harvest.totalSeasonKg).toBeCloseTo(3.4, 2);
    expect(report.harvest.topCropName).toBe('Tomato');
    expect(report.priorityActions.length).toBeGreaterThanOrEqual(2);
  });

  it('renders Health Report PDF mode inside GardenBinderPrintDialog with quick-jump actions and zero axe violations', async () => {
    const onClose = vi.fn();
    const onJumpToWatering = vi.fn();

    const { container } = render(
      <AuthProvider>
        <GardenProvider>
          <CloudSyncProvider>
            <GardenBinderPrintDialog
              isOpen
              onClose={onClose}
              language="en"
              initialMode="health"
              onJumpToWatering={onJumpToWatering}
            />
          </CloudSyncProvider>
        </GardenProvider>
      </AuthProvider>
    );

    expect(screen.getByTestId('print_mode_health_tab').getAttribute('aria-selected')).toBe('true');
    expect(screen.getByTestId('seasonal_health_report_sheet')).toBeTruthy();
    expect(screen.getByTestId('health_section_rotation')).toBeTruthy();
    expect(screen.getByTestId('health_section_companions')).toBeTruthy();
    expect(screen.getByTestId('health_section_seeds')).toBeTruthy();
    expect(screen.getByTestId('health_section_hydration_harvest')).toBeTruthy();

    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });
});
