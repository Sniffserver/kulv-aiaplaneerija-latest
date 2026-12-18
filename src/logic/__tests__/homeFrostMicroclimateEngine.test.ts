import { describe, expect, it } from 'vitest';
import {
  buildHomeFrostMicroclimateAdvisory,
  classifyCropFrostSensitivity,
  evaluateFrostSeverity,
  mapBedCoverToProtection
} from '../homeFrostMicroclimateEngine';
import { MicroclimateEngine } from '../microclimateEngine';
import type { DailyForecastItem, GardenBed, Plant, Task } from '../../types';

const makeForecast = (mins: number[]): DailyForecastItem[] =>
  mins.map((tempMin, idx) => ({
    date: `2026-05-${String(12 + idx).padStart(2, '0')}`,
    dayName: ['T', 'K', 'N', 'R', 'L', 'P', 'E'][idx] || `D${idx + 1}`,
    tempMax: tempMin + 10,
    tempMin,
    weatherCode: idx % 2 === 0 ? 0 : 3,
    weatherDescription: idx % 2 === 0 ? 'Selge' : 'Pilves',
    icon: idx % 2 === 0 ? '☀️' : '☁️',
    precipitationSum: 0
  }));

const samplePlants: Plant[] = [
  {
    id: 'tomat',
    name: 'Tomat',
    nameEn: 'Tomato',
    scientificName: 'Solanum lycopersicum',
    family: 'Solanaceae',
    icon: '🍅',
    varieties: ['Malle'],
    optimalSowDateStart: '03-15',
    optimalPlantOutDate: '05-25',
    optimalHarvestDate: '07-25',
    spacingCm: 50,
    rowSpacingCm: 70,
    depthCm: 1,
    daysToMaturity: 75,
    daysToHarvest: 75,
    sunNeed: 'full',
    sunHoursMin: 7,
    waterNeed: 'medium',
    weeksBeforeFrostSowIndoors: 8,
    weeksAfterFrostPlantOut: 2,
    greenhouseShiftWeeks: -3,
    companionsGood: ['basiilik'],
    companionsBad: ['kartul'],
    description: 'Tomat',
    isNordicSuitable: true
  },
  {
    id: 'spinat',
    name: 'Spinat',
    nameEn: 'Spinach',
    scientificName: 'Spinacia oleracea',
    family: 'Amaranthaceae',
    icon: '🥬',
    varieties: ['Matador'],
    optimalSowDateStart: '04-10',
    optimalPlantOutDate: '04-10',
    optimalHarvestDate: '05-25',
    spacingCm: 10,
    rowSpacingCm: 25,
    depthCm: 2,
    daysToMaturity: 40,
    daysToHarvest: 40,
    sunNeed: 'partial',
    sunHoursMin: 4,
    waterNeed: 'medium',
    weeksBeforeFrostSowIndoors: null,
    weeksAfterFrostPlantOut: -4,
    greenhouseShiftWeeks: -3,
    companionsGood: [],
    companionsBad: [],
    description: 'Spinat',
    isNordicSuitable: true
  }
];

const sampleBeds: GardenBed[] = [
  {
    id: 'bed-open-tomato',
    name: 'Lõunapeenar',
    type: 'raisedBed',
    x: 0,
    y: 0,
    width: 1.2,
    length: 2.4,
    height: 0.4,
    rotation: 0,
    coverType: 'none',
    notes: '',
    calculatedSunHours: 7,
    plantings: [
      {
        id: 'p-1',
        bedId: 'bed-open-tomato',
        plantId: 'tomat',
        plantName: 'Tomat',
        plantIcon: '🍅',
        gridX: 0,
        gridY: 0,
        year: 2026,
        dateAdded: '2026-05-10'
      }
    ]
  },
  {
    id: 'bed-gh-tomato',
    name: 'Kasvuhoone',
    type: 'greenhouse',
    x: 3,
    y: 0,
    width: 3,
    length: 4,
    height: 2.2,
    rotation: 0,
    coverType: 'greenhouse',
    notes: '',
    calculatedSunHours: 8,
    plantings: [
      {
        id: 'p-2',
        bedId: 'bed-gh-tomato',
        plantId: 'tomat',
        plantName: 'Tomat',
        plantIcon: '🍅',
        gridX: 0,
        gridY: 0,
        year: 2026,
        dateAdded: '2026-05-01'
      }
    ]
  },
  {
    id: 'bed-hardy-spinach',
    name: 'Kevadpeenar',
    type: 'raisedBed',
    x: 0,
    y: 4,
    width: 1.2,
    length: 2.0,
    height: 0.3,
    rotation: 0,
    coverType: 'none',
    notes: '',
    calculatedSunHours: 6,
    plantings: [
      {
        id: 'p-3',
        bedId: 'bed-hardy-spinach',
        plantId: 'spinat',
        plantName: 'Spinat',
        plantIcon: '🥬',
        gridX: 0,
        gridY: 0,
        year: 2026,
        dateAdded: '2026-04-15'
      }
    ]
  }
];

describe('homeFrostMicroclimateEngine', () => {
  it('evaluates frost severity tiers and crop sensitivity accurately', () => {
    expect(evaluateFrostSeverity(5.0)).toBe('none');
    expect(evaluateFrostSeverity(2.5)).toBe('watch');
    expect(evaluateFrostSeverity(0.4)).toBe('light');
    expect(evaluateFrostSeverity(-1.2)).toBe('moderate');
    expect(evaluateFrostSeverity(-4.0)).toBe('severe');

    expect(classifyCropFrostSensitivity('tomat', samplePlants[0])).toBe('tender');
    expect(classifyCropFrostSensitivity('spinat', samplePlants[1])).toBe('cold_hardy');
    expect(classifyCropFrostSensitivity('peet')).toBe('half_hardy');

    expect(mapBedCoverToProtection({ type: 'greenhouse', coverType: 'none' })).toBe('greenhouse');
    expect(mapBedCoverToProtection({ type: 'raisedBed', coverType: 'coldFrame' })).toBe('cold_frame');
    expect(mapBedCoverToProtection({ type: 'raisedBed', coverType: 'fleece' })).toBe('fleece');
    expect(mapBedCoverToProtection({ type: 'raisedBed', coverType: 'none' })).toBe('none');
  });

  it('distinguishes Estonian regional climatology between islands and central mainland', () => {
    const forecast = makeForecast([6, 7, 5, 6, 8, 7, 6]);
    const islands = buildHomeFrostMicroclimateAdvisory({
      regionId: 'islands',
      dailyForecast: forecast,
      todayIso: '2026-05-12',
      language: 'et'
    });
    const central = buildHomeFrostMicroclimateAdvisory({
      regionId: 'central',
      dailyForecast: forecast,
      todayIso: '2026-05-12',
      language: 'et'
    });

    expect(islands.region.id).toBe('islands');
    expect(central.region.id).toBe('central');
    expect(islands.region.autumnFrostDoy - islands.region.springFrostDoy).toBeGreaterThan(
      central.region.autumnFrostDoy - central.region.springFrostDoy
    );
    expect(islands.region.avgLastSpringFrost).not.toBe(central.region.avgLastSpringFrost);
  });

  it('applies backyard frost-pocket offset and passive cover simulation to 7-night temperatures', () => {
    const forecast = makeForecast([3.0, 1.5, 4.0, 2.0, 5.0, 6.0, 4.5]);
    const frostPocketProfile = MicroclimateEngine.calculateProfile([
      {
        id: 's1',
        date: '2026-05-10',
        forecastMin: 3.0,
        measuredMin: 1.0,
        offset: -2.0,
        environment: 'open_bed'
      },
      {
        id: 's2',
        date: '2026-05-11',
        forecastMin: 4.0,
        measuredMin: 2.0,
        offset: -2.0,
        environment: 'open_bed'
      }
    ]);

    const openAdvisory = buildHomeFrostMicroclimateAdvisory({
      regionId: 'central',
      dailyForecast: forecast,
      microclimateProfile: frostPocketProfile,
      simulatedProtection: 'none',
      todayIso: '2026-05-12',
      language: 'en'
    });

    const fleeceAdvisory = buildHomeFrostMicroclimateAdvisory({
      regionId: 'central',
      dailyForecast: forecast,
      microclimateProfile: frostPocketProfile,
      simulatedProtection: 'fleece',
      todayIso: '2026-05-12',
      language: 'en'
    });

    const tunnelAdvisory = buildHomeFrostMicroclimateAdvisory({
      regionId: 'central',
      dailyForecast: forecast,
      microclimateProfile: frostPocketProfile,
      simulatedProtection: 'cold_frame',
      todayIso: '2026-05-12',
      language: 'en'
    });

    expect(openAdvisory.microclimate.offsetC).toBe(-2.0);
    expect(openAdvisory.microclimate.terrainClass).toBe('frost_pocket');
    expect(openAdvisory.coldestNight?.calibratedMinC).toBe(-0.5);
    expect(openAdvisory.simulatedColdestMinC).toBe(-0.5);
    expect(openAdvisory.simulatedRiskLevel).toBe('moderate');

    expect(fleeceAdvisory.simulatedColdestMinC).toBe(1.5);
    expect(fleeceAdvisory.simulatedRiskLevel).toBe('watch');

    expect(tunnelAdvisory.simulatedColdestMinC).toBe(2.5);
    expect(tunnelAdvisory.simulatedRiskLevel).toBe('watch');
  });

  it('scans planted beds and flags only uncovered tender beds while leaving hardy and greenhouse beds safe', () => {
    // Coldest night is +1.5°C:
    // - Open Tomato bed (+1.5°C <= 3.0°C) => EXPOSED
    // - Greenhouse Tomato bed (+1.5 + 2.5 = +4.0°C > 3.0°C) => SAFE
    // - Open Spinach bed (+1.5°C > -3.5°C) => SAFE
    const advisory = buildHomeFrostMicroclimateAdvisory({
      regionId: 'north_coast',
      dailyForecast: makeForecast([5.0, 1.5, 4.0, 6.0, 7.0, 6.0, 5.0]),
      beds: sampleBeds,
      allPlants: samplePlants,
      todayIso: '2026-05-12',
      language: 'et'
    });

    expect(advisory.totalPlantedBeds).toBe(3);
    expect(advisory.atRiskBeds).toHaveLength(1);
    expect(advisory.atRiskBeds[0].bedId).toBe('bed-open-tomato');
    expect(advisory.atRiskBeds[0].tenderPlants).toContain('Tomat');
    expect(advisory.taskDraft.titleEt).toContain('Lõunapeenar');
    expect(advisory.taskDraft.titleEt).toContain('Tomat');
    expect(advisory.taskDraft.alreadyScheduled).toBe(false);
  });

  it('detects duplicate frost cover tasks and handles empty forecast gracefully', () => {
    const existingTask: Task = {
      id: 't-frost-1',
      title: 'Existing frost task',
      dueDate: '2026-05-13',
      completed: false,
      category: 'general',
      milestoneKey: 'frost_cover_2026-05-13_southeast',
      createdAt: '2026-05-12'
    };

    const withDup = buildHomeFrostMicroclimateAdvisory({
      regionId: 'southeast',
      dailyForecast: makeForecast([4.0, 0.5, 3.0]),
      beds: sampleBeds,
      allPlants: samplePlants,
      tasks: [existingTask],
      todayIso: '2026-05-12',
      language: 'en'
    });
    expect(withDup.taskDraft.alreadyScheduled).toBe(true);

    const empty = buildHomeFrostMicroclimateAdvisory({
      regionId: 'north_coast',
      dailyForecast: [],
      beds: [],
      allPlants: [],
      todayIso: '2026-05-12',
      language: 'et'
    });
    expect(empty.nights).toHaveLength(0);
    expect(empty.tonight).toBeNull();
    expect(empty.coldestNight).toBeNull();
    expect(empty.simulatedColdestMinC).toBeNull();
    expect(empty.taskDraft.dueDate).toBe('2026-05-12');
  });

  it('evaluates cold-frame frost warnings only for coverType === coldFrame beds and marks covered-only profiles as uncalibrated open ground', () => {
    const coldFrameBed: GardenBed = {
      id: 'bed-cold-frame',
      name: 'Kevadlava',
      type: 'raisedBed',
      x: 5,
      y: 2,
      width: 1.2,
      length: 2.0,
      height: 0.5,
      rotation: 0,
      coverType: 'coldFrame',
      notes: '',
      calculatedSunHours: 7.5,
      plantings: []
    };

    // Uncalibrated cold frame on -1.0°C forecast night -> frost_danger with outdoor fallback
    const uncalibratedAdvisory = buildHomeFrostMicroclimateAdvisory({
      regionId: 'central',
      dailyForecast: makeForecast([-1.0, 2.0, 4.0]),
      beds: [...sampleBeds, coldFrameBed],
      allPlants: samplePlants,
      todayIso: '2026-05-12',
      language: 'et'
    });

    expect(uncalibratedAdvisory.coldFrameAlerts).toHaveLength(1);
    expect(uncalibratedAdvisory.coldFrameAlerts[0].bedId).toBe('bed-cold-frame');
    expect(uncalibratedAdvisory.coldFrameAlerts[0].evaluation.status).toBe('frost_danger');
    expect(uncalibratedAdvisory.coldFrameAlerts[0].evaluation.basis).toBe('outdoor_forecast_fallback');
    expect(uncalibratedAdvisory.coldFrameAlerts[0].headlineEt).toBe('Külmlavas on öökülmaoht');
    expect(uncalibratedAdvisory.coldFrameAlerts[0].basisNoteEt).toBe('Hinnang põhineb välisprognoosil');

    // Calibrated cold frame (+1.5°C) with -1.0°C forecast -> +0.5°C still frost_danger, open ground remains uncalibrated
    const cfOnlyProfile = MicroclimateEngine.calculateProfile([
      {
        id: 'cf-1',
        date: '2026-05-11',
        forecastMin: 0,
        measuredMin: 1.5,
        offset: 1.5,
        environment: 'cold_frame'
      }
    ]);

    const calibratedAdvisory = buildHomeFrostMicroclimateAdvisory({
      regionId: 'central',
      dailyForecast: makeForecast([-1.0, 2.0, 4.0]),
      microclimateProfile: cfOnlyProfile,
      beds: [...sampleBeds, coldFrameBed],
      allPlants: samplePlants,
      todayIso: '2026-05-12',
      language: 'et'
    });

    expect(calibratedAdvisory.microclimate.isCalibrated).toBe(false);
    expect(calibratedAdvisory.microclimate.offsetC).toBe(0);
    expect(calibratedAdvisory.microclimate.labelEt).toBe('Avamaa kalibreerimata');
    expect(calibratedAdvisory.coldFrameAlerts[0].evaluation.estimatedMinC).toBe(0.5);
    expect(calibratedAdvisory.coldFrameAlerts[0].evaluation.status).toBe('frost_danger');
    expect(calibratedAdvisory.coldFrameAlerts[0].evaluation.basis).toBe('calibrated_cold_frame');
    expect(calibratedAdvisory.coldFrameAlerts[0].headlineEt).toBe('Külmlavas on öökülmaoht');

    // Missing forecast returns no_forecast rather than safe
    const noForecastAdvisory = buildHomeFrostMicroclimateAdvisory({
      regionId: 'central',
      dailyForecast: [],
      microclimateProfile: cfOnlyProfile,
      beds: [coldFrameBed],
      allPlants: samplePlants,
      todayIso: '2026-05-12',
      language: 'et'
    });
    expect(noForecastAdvisory.coldFrameAlerts[0].evaluation.status).toBe('no_forecast');
    expect(noForecastAdvisory.coldFrameAlerts[0].evaluation.estimatedMinC).toBeNull();
  });
});
