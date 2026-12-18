import type {
  AutomationDispatchOutput,
  AutomationDomainState,
  AutomationResult,
  BedResizeImpactReport,
  EvaluatedSensorReading,
  GardenBed,
  GardenEvent,
  GrowingCycle,
  JournalEntry,
  OutOfBoundsPlantingInfo,
  SensorReading,
  Task,
  TaskReconciliationSummary,
  WeatherInfo
} from '../types';
import {
  addDaysToIsoDate,
  applyCycleTaskSync,
  buildNextStageTaskDraft,
  formatCycleDisplayTitle,
  formatEstonianShortDate,
  getOutcomeLabel
} from './growingCycleEngine';
import { calculateBedVolumes, resolveComposableBed } from './bedConstructionEngine';
import { evaluateBedCmPlacement, getPlantingCanvasDimsCm } from './bedPlantingGeometry';

export const AUTOMATION_RULE_VERSION = '1.0.0';
export const MAX_AUTOMATION_LOG_ENTRIES = 100;

let fallbackIdCounter = 0;
function defaultCreateId(prefix: string): string {
  fallbackIdCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${fallbackIdCounter}`;
}

/**
 * Normalizes Estonian/European decimal input accepting both comma and dot (e.g. "3,5" -> 3.5).
 * Safely trims spaces and ignores trailing unit text when leading number is valid.
 */
export function parseDecimalInput(raw: string | number | null | undefined): number | null {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : null;
  }
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/\s+/g, '').replace(/,/g, '.');
  if (!cleaned) return null;
  // Allow optional trailing unit suffix like "3,5m" or "1.2kg"
  const match = /^([+-]?\d+(?:\.\d+)?)(?:[a-zA-Z%°²³µ]+)?$/.exec(cleaned);
  if (!match) return null;
  const parsed = Number(match[1]);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Evaluates a sensor reading's quality & freshness so stale or missing readings
 * never masquerade as live "all good" confirmations.
 */
export function evaluateSensorReadingQuality(
  reading: SensorReading | null | undefined,
  nowMs: number = Date.now()
): EvaluatedSensorReading {
  if (!reading) {
    return {
      id: 'missing_sensor',
      metric: 'soil_moisture',
      value: null,
      unit: '%',
      measuredAt: null,
      source: 'none',
      locationId: null,
      qualityStatus: 'missing',
      ageMinutes: null,
      isUsableForAutomation: false,
      statusLabelEt: 'Sensorinäit puudub — ära eelda, et kõik on korras',
      statusLabelEn: 'Sensor reading missing — do not assume conditions are fine'
    };
  }

  const maxAgeMinutes = reading.maxAgeMinutes ?? 90;

  if (reading.value === null || reading.value === undefined || !Number.isFinite(reading.value)) {
    return {
      ...reading,
      qualityStatus: 'missing',
      ageMinutes: null,
      isUsableForAutomation: false,
      statusLabelEt: 'Näit puudub',
      statusLabelEn: 'Reading missing'
    };
  }

  // Physical sanity bounds per metric
  const outOfRange =
    (reading.metric === 'soil_moisture' && (reading.value < 0 || reading.value > 100)) ||
    (reading.metric === 'rainfall' && (reading.value < 0 || reading.value > 500)) ||
    ((reading.metric === 'soil_temp' || reading.metric === 'air_temp') &&
      (reading.value < -60 || reading.value > 70));

  if (outOfRange) {
    return {
      ...reading,
      qualityStatus: 'invalid',
      ageMinutes: null,
      isUsableForAutomation: false,
      statusLabelEt: 'Vigane näit (väljaspool mõõtevahemikku)',
      statusLabelEn: 'Invalid reading (out of physical range)'
    };
  }

  if (!reading.measuredAt) {
    return {
      ...reading,
      qualityStatus: 'stale',
      ageMinutes: null,
      isUsableForAutomation: false,
      statusLabelEt: 'Mõõtmise aeg puudub — käsitletakse aegununa',
      statusLabelEn: 'Measurement timestamp missing — treated as stale'
    };
  }

  const measuredMs = Date.parse(reading.measuredAt);
  if (!Number.isFinite(measuredMs)) {
    return {
      ...reading,
      qualityStatus: 'invalid',
      ageMinutes: null,
      isUsableForAutomation: false,
      statusLabelEt: 'Vigane ajatempel',
      statusLabelEn: 'Invalid timestamp'
    };
  }

  const ageMinutes = Math.round((nowMs - measuredMs) / 60_000);
  if (ageMinutes < -10) {
    return {
      ...reading,
      qualityStatus: 'invalid',
      ageMinutes,
      isUsableForAutomation: false,
      statusLabelEt: 'Mõõtmise aeg on tulevikus',
      statusLabelEn: 'Measurement timestamp is in the future'
    };
  }

  if (ageMinutes > maxAgeMinutes) {
    return {
      ...reading,
      qualityStatus: 'stale',
      ageMinutes,
      isUsableForAutomation: false,
      statusLabelEt: `Aegunud näit (${ageMinutes} min vana) — ei kehti reaalajana`,
      statusLabelEn: `Stale reading (${ageMinutes} min old) — not live`
    };
  }

  return {
    ...reading,
    qualityStatus: 'fresh',
    ageMinutes: Math.max(0, ageMinutes),
    isUsableForAutomation: true,
    statusLabelEt: 'Värske mõõtmine',
    statusLabelEn: 'Fresh reading'
  };
}

/**
 * Evaluates the exact impact of changing a bed's dimensions or geometry.
 * Automatically recalculates area and soil volume and detects out-of-bounds plantings
 * WITHOUT ever silently moving or deleting existing plantings.
 */
export function evaluateBedResizeImpact(
  prevBed: GardenBed,
  nextBed: GardenBed,
  occurredAt: string = new Date().toISOString()
): BedResizeImpactReport {
  const prevSpec = resolveComposableBed(prevBed);
  const nextSpec = resolveComposableBed(nextBed);
  const prevVol = calculateBedVolumes(prevSpec);
  const nextVol = calculateBedVolumes(nextSpec);

  const nextCols = Math.max(3, Math.round(nextBed.length / 0.5));
  const nextRows = Math.max(2, Math.round(nextBed.width / 0.5));
  const nextDimsCm = getPlantingCanvasDimsCm(nextBed);

  const outOfBoundsPlantings: OutOfBoundsPlantingInfo[] = [];

  for (const planting of nextBed.plantings || []) {
    const isFree =
      planting.placementMode === 'free' ||
      (typeof planting.xCm === 'number' && typeof planting.yCm === 'number');

    if (isFree && typeof planting.xCm === 'number' && typeof planting.yCm === 'number') {
      const outsideRect =
        planting.xCm < 0 ||
        planting.yCm < 0 ||
        planting.xCm > nextDimsCm.lengthCm ||
        planting.yCm > nextDimsCm.widthCm;

      const placementCheck = outsideRect
        ? { inside: false, reason: 'outside' as const }
        : evaluateBedCmPlacement(planting.xCm, planting.yCm, nextBed);

      if (!placementCheck.inside) {
        outOfBoundsPlantings.push({
          plantingId: planting.id,
          plantId: planting.plantId,
          plantName: planting.plantName,
          plantIcon: planting.plantIcon,
          reasonEt:
            placementCheck.reason === 'hole'
              ? 'Jääb sisselõike või kompostiaugu alale'
              : `Asukoht (${planting.xCm} × ${planting.yCm} cm) jääb uuest peenrast (${nextDimsCm.lengthCm} × ${nextDimsCm.widthCm} cm) välja`,
          reasonEn:
            placementCheck.reason === 'hole'
              ? 'Falls inside a cutout or keyhole area'
              : `Position (${planting.xCm} × ${planting.yCm} cm) falls outside the resized bed (${nextDimsCm.lengthCm} × ${nextDimsCm.widthCm} cm)`
        });
      }
    } else {
      const outsideGrid =
        planting.gridX < 0 ||
        planting.gridY < 0 ||
        planting.gridX >= nextCols ||
        planting.gridY >= nextRows;

      if (outsideGrid) {
        outOfBoundsPlantings.push({
          plantingId: planting.id,
          plantId: planting.plantId,
          plantName: planting.plantName,
          plantIcon: planting.plantIcon,
          reasonEt: `Ruut (${planting.gridX + 1}, ${planting.gridY + 1}) jääb uuest ruudustikust (${nextCols} × ${nextRows}) välja`,
          reasonEn: `Cell (${planting.gridX + 1}, ${planting.gridY + 1}) falls outside the resized grid (${nextCols} × ${nextRows})`
        });
      }
    }
  }

  const prevAreaM2 = prevSpec.metrics.netAreaM2;
  const nextAreaM2 = nextSpec.metrics.netAreaM2;

  const count = outOfBoundsPlantings.length;
  const summaryEt =
    count > 0
      ? `Materjalide hinnang uuendatud (${nextAreaM2.toFixed(1)} m², ${nextVol.totalVolumeLiters} l). ${
          count === 1
            ? 'Üks taim jääb pärast mõõtude muutmist peenrast välja.'
            : `${count} taime jäävad pärast mõõtude muutmist peenrast välja.`
        } Vaata paigutust.`
      : `Peenra „${nextBed.name}“ geomeetria ja materjalide hinnang uuendatud (${nextAreaM2.toFixed(1)} m², ${nextVol.totalVolumeLiters} l). Kõik taimed mahuvad uutesse piiridesse.`;

  const summaryEn =
    count > 0
      ? `Materials estimate updated (${nextAreaM2.toFixed(1)} m², ${nextVol.totalVolumeLiters} L). ${
          count === 1
            ? '1 plant falls outside the bed after resizing.'
            : `${count} plants fall outside the bed after resizing.`
        } Review layout.`
      : `Geometry and materials estimate updated for "${nextBed.name}" (${nextAreaM2.toFixed(1)} m², ${nextVol.totalVolumeLiters} L). All plantings fit within the new bounds.`;

  return {
    bedId: nextBed.id,
    bedName: nextBed.name,
    prevWidthM: prevBed.width,
    prevLengthM: prevBed.length,
    nextWidthM: nextBed.width,
    nextLengthM: nextBed.length,
    prevAreaM2,
    nextAreaM2,
    prevSoilLiters: prevVol.totalVolumeLiters,
    nextSoilLiters: nextVol.totalVolumeLiters,
    outOfBoundsPlantings,
    summaryEt,
    summaryEn,
    occurredAt
  };
}

/**
 * Idempotently upserts an activity-generated journal event by `sourceEventKey`.
 * If the source action date is corrected later, updates the SAME journal entry
 * instead of creating a duplicate contradictory record — while respecting `userEdited`.
 */
export function upsertActivityJournalEvent(
  journal: JournalEntry[],
  draft: Omit<JournalEntry, 'id' | 'entryType'> & { sourceEventKey: string },
  createId: (prefix: string) => string
): { journal: JournalEntry[]; action: 'created' | 'updated' | 'skipped_user_edited'; entryId: string } {
  const existing = journal.find((j) => j.sourceEventKey === draft.sourceEventKey);

  if (existing) {
    if (existing.userEdited) {
      return {
        journal,
        action: 'skipped_user_edited',
        entryId: existing.id
      };
    }

    const unchanged =
      existing.title === draft.title &&
      existing.content === draft.content &&
      existing.date === draft.date &&
      existing.bedId === draft.bedId &&
      existing.bedName === draft.bedName;

    if (unchanged) {
      return {
        journal,
        action: 'updated',
        entryId: existing.id
      };
    }

    const updatedJournal = journal.map((item) =>
      item.id === existing.id
        ? {
            ...item,
            ...draft,
            id: existing.id,
            entryType: 'activity_event' as const
          }
        : item
    );

    return {
      journal: updatedJournal,
      action: 'updated',
      entryId: existing.id
    };
  }

  const newEntry: JournalEntry = {
    ...draft,
    id: createId('journal_evt'),
    entryType: 'activity_event'
  };

  return {
    journal: [newEntry, ...journal],
    action: 'created',
    entryId: newEntry.id
  };
}

function isFrostWeatherTask(task: Task): boolean {
  if (task.scheduleSource === 'weather_based') return true;
  if (task.milestoneKey?.startsWith('weather:frost:')) return true;
  if (task.title.includes('Kata tundlikud taimed kattelooriga')) return true;
  if (task.title.toLowerCase().includes('frost protection')) return true;
  return false;
}

/**
 * Reconciles tasks when opening KÜLV so stale weather warnings and closed-cycle
 * reminders never pile up into 17 red overdue cards — while keeping the user's
 * own open tasks untouched (never auto-completing them).
 */
export function reconcileTasksOnAppOpen(
  tasks: Task[],
  growingCycles: GrowingCycle[],
  todayIso: string,
  options: {
    eventId: string;
    occurredAt: string;
    language?: 'et' | 'en';
    createId?: (prefix: string) => string;
  }
): {
  tasks: Task[];
  summary: TaskReconciliationSummary;
  results: AutomationResult[];
} {
  const createId = options.createId || defaultCreateId;
  const completedCycleIds = new Set(
    growingCycles.filter((c) => c.stage === 'completed').map((c) => c.id)
  );

  let retiredExpiredWeatherCount = 0;
  let mergedDuplicatesCount = 0;
  let retiredClosedCycleCount = 0;

  const seenOpenKeys = new Set<string>();
  const nextTasks: Task[] = [];

  for (const task of tasks) {
    // 1. Retire expired weather_based alerts from past nights
    if (!task.completed && isFrostWeatherTask(task) && task.scheduleSource !== 'user_fixed' && task.dueDate < todayIso) {
      retiredExpiredWeatherCount += 1;
      nextTasks.push({
        ...task,
        completed: true,
        scheduleSource: 'weather_based',
        automationReason:
          task.automationReason ||
          'Aegunud ilmaprognoosi hoiatus lõpetati automaatselt pärast öö möödumist.'
      });
      continue;
    }

    // 2. Retire future open auto-generated recommendations for closed growing cycles
    if (!task.completed && task.scheduleSource !== 'user_fixed') {
      const cycleIdFromKey =
        task.linkedCycleId ||
        (task.milestoneKey?.startsWith('cycle:') ? task.milestoneKey.split(':')[1] : null);
      if (cycleIdFromKey && completedCycleIds.has(cycleIdFromKey)) {
        retiredClosedCycleCount += 1;
        nextTasks.push({
          ...task,
          completed: true,
          linkedCycleId: cycleIdFromKey,
          automationReason: 'Kasvatustsükkel on lõpetatud — aktiivsed hooldussoovitused suleti.'
        });
        continue;
      }
    }

    // 3. Deduplicate repeated open automated recommendations (never drop user_fixed or manual tasks with unique titles)
    if (!task.completed && (task.source === 'milestone' || task.scheduleSource === 'weather_based' || task.scheduleSource === 'relative_to_event')) {
      const dedupeKey = task.milestoneKey
        ? `mk:${task.milestoneKey}`
        : `auto:${task.dueDate}:${task.title.trim().toLowerCase()}`;
      if (seenOpenKeys.has(dedupeKey)) {
        mergedDuplicatesCount += 1;
        continue;
      }
      seenOpenKeys.add(dedupeKey);
    }

    nextTasks.push(task);
  }

  // Count remaining overdue user/open tasks without ever marking them completed
  const overdueUserTasksCount = nextTasks.filter(
    (t) => !t.completed && t.dueDate < todayIso
  ).length;

  const results: AutomationResult[] = [];
  if (retiredExpiredWeatherCount > 0 || mergedDuplicatesCount > 0 || retiredClosedCycleCount > 0) {
    const partsEt: string[] = [];
    const partsEn: string[] = [];
    if (retiredExpiredWeatherCount > 0) {
      partsEt.push(`${retiredExpiredWeatherCount} aegunud ilmahoiatust lõpetati`);
      partsEn.push(`${retiredExpiredWeatherCount} expired weather alert(s) retired`);
    }
    if (mergedDuplicatesCount > 0) {
      partsEt.push(`${mergedDuplicatesCount} korduvat soovitust koondati`);
      partsEn.push(`${mergedDuplicatesCount} duplicate recommendation(s) merged`);
    }
    if (retiredClosedCycleCount > 0) {
      partsEt.push(`${retiredClosedCycleCount} lõpetatud tsükli tööd suleti`);
      partsEn.push(`${retiredClosedCycleCount} completed cycle task(s) retired`);
    }
    results.push({
      id: createId('auto'),
      ruleId: 'startup_task_reconcile',
      ruleVersion: AUTOMATION_RULE_VERSION,
      sourceEventId: options.eventId,
      sourceEventType: 'app.opened',
      entityId: 'tasks',
      entityLabel: 'Aiatööd',
      explanation: `Käivituskorrastus: ${partsEt.join(', ')}. Kasutaja enda lõpetamata tööd jäid alles.`,
      explanationEn: `Startup reconciliation: ${partsEn.join(', ')}. Your own open tasks were left untouched.`,
      status: 'applied',
      occurredAt: options.occurredAt
    });
  }

  return {
    tasks: nextTasks,
    summary: {
      overdueUserTasksCount,
      retiredExpiredWeatherCount,
      mergedDuplicatesCount,
      retiredClosedCycleCount
    },
    results
  };
}

/**
 * Evaluates frost risk from a fresh forecast against active beds/cycles and their cover
 * environment, updating at most ONE deduplicated risk task per night.
 */
export function evaluateFrostRiskAutomation(
  tasks: Task[],
  beds: GardenBed[],
  growingCycles: GrowingCycle[],
  weather: WeatherInfo,
  todayIso: string,
  options: {
    eventId: string;
    occurredAt: string;
    language?: 'et' | 'en';
    createId?: (prefix: string) => string;
  }
): { tasks: Task[]; results: AutomationResult[] } {
  const createId = options.createId || defaultCreateId;
  const isEn = options.language === 'en';
  const results: AutomationResult[] = [];

  if (!weather.dailyForecast || weather.dailyForecast.length === 0) {
    return { tasks, results };
  }

  // Provenance & freshness check: do not invent urgent tasks from stale fallback weather
  const forecastAgeMs = weather.fetchedAtIso ? Date.now() - Date.parse(weather.fetchedAtIso) : 0;
  const isStaleForecast =
    weather.source === 'fallback' ||
    (Number.isFinite(forecastAgeMs) && forecastAgeMs > 18 * 60 * 60 * 1000);

  if (isStaleForecast && weather.source === 'fallback') {
    results.push({
      id: createId('auto'),
      ruleId: 'weather_frost_risk_eval',
      ruleVersion: AUTOMATION_RULE_VERSION,
      sourceEventId: options.eventId,
      sourceEventType: 'weather.updated',
      entityId: 'weather',
      entityLabel: weather.locationName,
      explanation: 'Ilmaprognoos pärineb varuandmetest (mitte värske prognoos) — öökülmaülesannet ei loodud.',
      explanationEn: 'Forecast is fallback-only (not live) — no frost task was created.',
      status: 'skipped',
      occurredAt: options.occurredAt
    });
    return { tasks, results };
  }

  // Identify active plantings & growing environments
  const activeBedsWithPlants = beds.filter((b) => (b.plantings?.length ?? 0) > 0);
  const activeCycles = growingCycles.filter(
    (c) => c.stage !== 'completed' && c.stage !== 'planned'
  );
  const hasOpenAirExposure =
    activeBedsWithPlants.some((b) => b.coverType === 'none') ||
    activeCycles.some((c) => {
      const bed = beds.find((b) => b.id === c.bedId);
      return !bed || bed.coverType === 'none';
    }) ||
    (activeBedsWithPlants.length === 0 && activeCycles.length === 0);

  const hasGreenhouse = beds.some((b) => b.type === 'greenhouse' || b.coverType === 'greenhouse');

  // Inspect next 3 nights
  const upcomingNights = weather.dailyForecast
    .filter((d) => d.date >= todayIso)
    .slice(0, 3);

  const coldNight = upcomingNights.find(
    (d) => d.tempMin <= 3 || d.frostRisk === 'light' || d.frostRisk === 'moderate' || d.frostRisk === 'severe'
  );

  if (!coldNight) {
    return { tasks, results };
  }

  const nightKey = `weather:frost:${coldNight.date}`;
  const tempLabel = `${coldNight.tempMin > 0 ? '+' : ''}${coldNight.tempMin}°C`;
  const envHintEt = hasOpenAirExposure && hasGreenhouse
    ? 'Kata avamaataimed kattelooriga ja sulge kasvuhoone'
    : hasGreenhouse && !hasOpenAirExposure
      ? 'Sulge kasvuhoone ööseks (avamaal aktiivseid istutusi pole)'
      : 'Kata tundlikud avamaataimed kattelooriga';
  const envHintEn = hasOpenAirExposure && hasGreenhouse
    ? 'Cover open-bed plants with fleece and close greenhouse'
    : hasGreenhouse && !hasOpenAirExposure
      ? 'Close greenhouse overnight (no exposed open-bed plantings)'
      : 'Cover tender open-bed plants with fleece';

  const sourceTagEt = weather.source === 'cached' ? 'puhverdatud prognoos' : 'värske prognoos';
  const title = isEn
    ? `${envHintEn} (${coldNight.dayName} night ${tempLabel})`
    : `${envHintEt}! (${coldNight.dayName} öösel ${tempLabel})`;

  const reasonEt = `Öökülmarisk (${tempLabel}, ${sourceTagEt}) kuupäeval ${formatEstonianShortDate(coldNight.date)} arvestades peenarde katteid.`;
  const reasonEn = `Frost risk (${tempLabel}) on ${coldNight.date} factored against your beds' protection.`;

  // Find existing risk task for the SAME night (deduplication)
  const existingIdx = tasks.findIndex(
    (t) =>
      t.milestoneKey === nightKey ||
      (t.dueDate === coldNight.date && isFrostWeatherTask(t))
  );

  if (existingIdx >= 0) {
    const existing = tasks[existingIdx];
    // Never overwrite a user_fixed or userEdited task
    if (existing.scheduleSource === 'user_fixed' || existing.userEdited) {
      results.push({
        id: createId('auto'),
        ruleId: 'weather_frost_risk_eval',
        ruleVersion: AUTOMATION_RULE_VERSION,
        sourceEventId: options.eventId,
        sourceEventType: 'weather.updated',
        entityId: existing.id,
        entityLabel: existing.title,
        explanation: `Öökülmaülesanne kuupäeval ${formatEstonianShortDate(coldNight.date)} on kasutaja lukustatud — prognoosiuuendus jättis selle muutmata.`,
        explanationEn: `Frost task for ${coldNight.date} is user-fixed — forecast refresh left it unchanged.`,
        status: 'skipped',
        occurredAt: options.occurredAt
      });
      return { tasks, results };
    }

    if (existing.title === title && existing.milestoneKey === nightKey) {
      return { tasks, results };
    }

    const nextTasks = tasks.map((t, idx) =>
      idx === existingIdx
        ? {
            ...t,
            title,
            milestoneKey: nightKey,
            scheduleSource: 'weather_based' as const,
            automationRuleId: 'weather_frost_risk_eval',
            automationRuleVersion: AUTOMATION_RULE_VERSION,
            automationReason: reasonEt
          }
        : t
    );

    results.push({
      id: createId('auto'),
      ruleId: 'weather_frost_risk_eval',
      ruleVersion: AUTOMATION_RULE_VERSION,
      sourceEventId: options.eventId,
      sourceEventType: 'weather.updated',
      entityId: existing.id,
      entityLabel: title,
      explanation: `Uuendati olemasolevat öökülma riskikaarti (${formatEstonianShortDate(coldNight.date)}, ${tempLabel}) ilma duplikaati loomata.`,
      explanationEn: `Updated existing frost risk task (${coldNight.date}, ${tempLabel}) without creating a duplicate.`,
      status: 'applied',
      occurredAt: options.occurredAt
    });

    return { tasks: nextTasks, results };
  }

  const newTask: Task = {
    id: createId('task_frost'),
    title,
    completed: false,
    dueDate: coldNight.date,
    category: 'general',
    milestoneKey: nightKey,
    source: 'milestone',
    scheduleSource: 'weather_based',
    automationRuleId: 'weather_frost_risk_eval',
    automationRuleVersion: AUTOMATION_RULE_VERSION,
    automationReason: reasonEt,
    createdAt: todayIso
  };

  results.push({
    id: createId('auto'),
    ruleId: 'weather_frost_risk_eval',
    ruleVersion: AUTOMATION_RULE_VERSION,
    sourceEventId: options.eventId,
    sourceEventType: 'weather.updated',
    entityId: newTask.id,
    entityLabel: title,
    explanation: reasonEt,
    explanationEn: reasonEn,
    status: 'applied',
    occurredAt: options.occurredAt
  });

  return {
    tasks: [newTask, ...tasks],
    results
  };
}

/**
 * Computes honest next watering check interval without fabricating exact liter demands
 * or claiming root-zone water penetration depth.
 */
export function buildNextWateringCheckDueDate(
  wateredDateIso: string,
  soilType: 'sandy' | 'loam' | 'clay' = 'loam',
  weather?: WeatherInfo | null
): { dueDate: string; intervalDays: number; missingInputsEt: string[]; missingInputsEn: string[] } {
  let intervalDays = soilType === 'sandy' ? 2 : soilType === 'clay' ? 4 : 3;
  const missingInputsEt: string[] = [];
  const missingInputsEn: string[] = [];

  if (!weather || weather.source === 'fallback') {
    missingInputsEt.push('värske sademete näit');
    missingInputsEn.push('live rainfall data');
  } else {
    const rainSoon = (weather.dailyForecast?.slice(0, 2) || []).reduce(
      (sum, d) => sum + (Number.isFinite(d.precipitationSum) ? d.precipitationSum : 0),
      0
    );
    if (rainSoon >= 8) {
      intervalDays += 1;
    } else if (weather.tempMax >= 25) {
      intervalDays = Math.max(1, intervalDays - 1);
    }
  }

  missingInputsEt.push('mullaniiskuse andur');
  missingInputsEn.push('soil moisture sensor');

  return {
    dueDate: addDaysToIsoDate(wateredDateIso, intervalDays),
    intervalDays,
    missingInputsEt,
    missingInputsEn
  };
}

/**
 * Central event-driven domain automation dispatcher:
 * Event -> Versioned Rule -> Controlled State Changes + Explainable AutomationResult log.
 * Pure & deterministic — zero React hooks, zero side effects, impossible to trigger infinite loops.
 */
export function dispatchGardenEvent(
  state: AutomationDomainState,
  event: GardenEvent
): AutomationDispatchOutput {
  const createId = state.createId || defaultCreateId;
  const language = state.language || 'et';
  const isEn = language === 'en';
  const todayIso = event.occurredAt.slice(0, 10);

  let tasks = state.tasks;
  let journal = state.journal;
  let growingCycles = state.growingCycles;
  const results: AutomationResult[] = [];

  switch (event.type) {
    case 'sowing.recorded': {
      const cycle = growingCycles.find((c) => c.id === event.cycleId);
      if (!cycle) {
        return { tasks, journal, growingCycles, results };
      }
      const label = formatCycleDisplayTitle(cycle, language);
      const matchedPlant = cycle.plantId ? state.plants.find((p) => p.id === cycle.plantId) ?? null : null;

      // 1. Upsert idempotent activity_event in journal (updates same entry on date correction!)
      const sourceEventKey = `cycle:${cycle.id}:sown`;
      const upsert = upsertActivityJournalEvent(
        journal,
        {
          title: isEn ? `Sowed: ${label}` : `Külvasid: ${label}`,
          content: isEn
            ? `Recorded actual sowing date ${event.actualDate}${cycle.bedName ? ` (${cycle.bedName})` : ''}. Planned date (${cycle.plannedDate}) kept separate; germination will be recorded only after your observation.`
            : `Salvestati tegelik külvikuupäev ${formatEstonianShortDate(event.actualDate)}${cycle.bedName ? ` (${cycle.bedName})` : ''}. Planeeritud kuupäev (${formatEstonianShortDate(cycle.plannedDate)}) jäi eraldi; tärkamist ei märgita automaatselt.`,
          category: 'observation',
          date: event.actualDate,
          plantId: cycle.plantId,
          plantName: cycle.plantName,
          bedId: cycle.bedId,
          bedName: cycle.bedName,
          growthStage: 'germination',
          sourceEventKey,
          sourceActionType: 'sowing.recorded',
          linkedCycleId: cycle.id
        },
        createId
      );
      journal = upsert.journal;

      // 2. Sync relative_to_event dependent tasks (never moves user_fixed tasks, never auto-germinates!)
      const nextDraft = buildNextStageTaskDraft(cycle, { language, plant: matchedPlant });
      tasks = applyCycleTaskSync(tasks, cycle, nextDraft, () => createId('task'), todayIso, {
        ruleId: 'cycle_sowing_sync',
        ruleVersion: AUTOMATION_RULE_VERSION,
        reason: event.isDateCorrection
          ? `Külvikuupäeva parandus (${formatEstonianShortDate(event.actualDate)}) uuendas suhtelised järelülesanded.`
          : `Tegelik külv (${formatEstonianShortDate(event.actualDate)}) lõi tärkamise kontrollülesande.`
      });

      results.push({
        id: createId('auto'),
        ruleId: 'cycle_sowing_sync',
        ruleVersion: AUTOMATION_RULE_VERSION,
        sourceEventId: event.id,
        sourceEventType: event.type,
        entityId: cycle.id,
        entityLabel: label,
        explanation: event.isDateCorrection
          ? `Külvikuupäev parandati (${formatEstonianShortDate(event.actualDate)}): uuendati sama päevikusündmust ja suhtelisi ajavahemikke; käsitsi lukustatud kuupäevad jäid puutumata.`
          : `Märgiti külv (${formatEstonianShortDate(event.actualDate)}): lisati päevikusündmus ja arvutati tärkamise kontrollaeg. Taime ei märgita ise tärganuks.`,
        explanationEn: event.isDateCorrection
          ? `Sowing date corrected (${event.actualDate}): updated the existing journal event and relative follow-up tasks while preserving user-fixed dates.`
          : `Sowing recorded (${event.actualDate}): logged activity event and scheduled germination check without assuming germination.`,
        status: upsert.action === 'skipped_user_edited' ? 'skipped' : 'applied',
        occurredAt: event.occurredAt
      });

      return { tasks, journal, growingCycles, results };
    }

    case 'germination.recorded': {
      const cycle = growingCycles.find((c) => c.id === event.cycleId);
      if (!cycle) return { tasks, journal, growingCycles, results };
      const label = formatCycleDisplayTitle(cycle, language);
      const matchedPlant = cycle.plantId ? state.plants.find((p) => p.id === cycle.plantId) ?? null : null;

      // 1. Upsert germination observation event — NEVER claim all seeds germinated
      const upsert = upsertActivityJournalEvent(
        journal,
        {
          title: isEn ? `Germination observed: ${label}` : `Tärkamine märgitud: ${label}`,
          content: isEn
            ? `Recorded germination observation on ${event.actualDate}. This records observed emergence without assuming 100% of seeds germinated.`
            : `Salvestati tärkamise vaatlus (${formatEstonianShortDate(event.actualDate)}). Kirje kinnitab tärkamise algust, mitte kõigi seemnete tärkamist.`,
          category: 'observation',
          date: event.actualDate,
          plantId: cycle.plantId,
          plantName: cycle.plantName,
          bedId: cycle.bedId,
          bedName: cycle.bedName,
          growthStage: 'germination',
          sourceEventKey: `cycle:${cycle.id}:germinated`,
          sourceActionType: 'germination.recorded',
          linkedCycleId: cycle.id
        },
        createId
      );
      journal = upsert.journal;

      // 2. Complete ONLY linked germination check task and schedule next relative stage
      const nextDraft = buildNextStageTaskDraft(cycle, { language, plant: matchedPlant });
      tasks = applyCycleTaskSync(tasks, cycle, nextDraft, () => createId('task'), todayIso, {
        ruleId: 'cycle_germination_sync',
        ruleVersion: AUTOMATION_RULE_VERSION,
        reason: `Tärkamise vaatlus (${formatEstonianShortDate(event.actualDate)}) lõpetas tärkamise kontrollülesande.`
      });

      results.push({
        id: createId('auto'),
        ruleId: 'cycle_germination_sync',
        ruleVersion: AUTOMATION_RULE_VERSION,
        sourceEventId: event.id,
        sourceEventType: event.type,
        entityId: cycle.id,
        entityLabel: label,
        explanation: `Salvestati tärkamise vaatlus (${formatEstonianShortDate(event.actualDate)}) ja lõpetati seotud tärkamise kontrollülesanne. Kõigi seemnete tärkamist ei eeldata.`,
        explanationEn: `Recorded germination observation (${event.actualDate}) and closed only the linked germination check task.`,
        status: 'applied',
        occurredAt: event.occurredAt
      });

      return { tasks, journal, growingCycles, results };
    }

    case 'transplant.recorded': {
      const cycle = growingCycles.find((c) => c.id === event.cycleId);
      if (!cycle) return { tasks, journal, growingCycles, results };

      // Update growing location if provided
      const resolvedBedId = event.bedId !== undefined ? event.bedId : cycle.bedId;
      const resolvedBedName = event.bedName !== undefined ? event.bedName : cycle.bedName;
      const updatedCycle: GrowingCycle = {
        ...cycle,
        bedId: resolvedBedId,
        bedName: resolvedBedName
      };
      growingCycles = growingCycles.map((c) => (c.id === cycle.id ? updatedCycle : c));

      const label = formatCycleDisplayTitle(updatedCycle, language);
      const matchedPlant = updatedCycle.plantId
        ? state.plants.find((p) => p.id === updatedCycle.plantId) ?? null
        : null;

      const placeTextEt = resolvedBedName ? ` asukohta „${resolvedBedName}“` : '';
      const placeTextEn = resolvedBedName ? ` into "${resolvedBedName}"` : '';

      const upsert = upsertActivityJournalEvent(
        journal,
        {
          title: isEn
            ? `Transplanted: ${label}${placeTextEn}`
            : `Istutasid välja: ${label}${placeTextEt}`,
          content: isEn
            ? `Transplanted on ${event.actualDate}${placeTextEn}. Linked transplant task completed; unrelated tasks were left open.`
            : `Välja istutatud ${formatEstonianShortDate(event.actualDate)}${placeTextEt}. Seotud ümberistutusülesanne märgiti tehtuks; muid töid ei suletud.`,
          category: 'observation',
          date: event.actualDate,
          plantId: updatedCycle.plantId,
          plantName: updatedCycle.plantName,
          bedId: resolvedBedId,
          bedName: resolvedBedName,
          growthStage: 'vegetative',
          sourceEventKey: `cycle:${updatedCycle.id}:transplanted`,
          sourceActionType: 'transplant.recorded',
          linkedCycleId: updatedCycle.id
        },
        createId
      );
      journal = upsert.journal;

      const nextDraft = buildNextStageTaskDraft(updatedCycle, { language, plant: matchedPlant });
      tasks = applyCycleTaskSync(tasks, updatedCycle, nextDraft, () => createId('task'), todayIso, {
        ruleId: 'cycle_transplant_sync',
        ruleVersion: AUTOMATION_RULE_VERSION,
        reason: `Väljaistutus (${formatEstonianShortDate(event.actualDate)}) uuendas kasvukoha ja sulges ümberistutusülesande.`
      });

      results.push({
        id: createId('auto'),
        ruleId: 'cycle_transplant_sync',
        ruleVersion: AUTOMATION_RULE_VERSION,
        sourceEventId: event.id,
        sourceEventType: event.type,
        entityId: updatedCycle.id,
        entityLabel: label,
        explanation: `Väljaistutus (${formatEstonianShortDate(event.actualDate)})${placeTextEt}: uuendati kasvukoht, loodi päevikusündmus ja suleti ainult seotud ümberistutusülesanne.`,
        explanationEn: `Transplant recorded (${event.actualDate})${placeTextEn}: updated location, logged journal event, and completed only the linked transplant task.`,
        status: 'applied',
        occurredAt: event.occurredAt
      });

      return { tasks, journal, growingCycles, results };
    }

    case 'harvest.recorded': {
      // Find target cycle (prefer explicit link, else match active cycle by plant + bed)
      const weightKg = Number.isFinite(event.weightKg) && event.weightKg > 0 ? event.weightKg : 0;
      const targetCycle =
        (event.linkedCycleId ? growingCycles.find((c) => c.id === event.linkedCycleId) : undefined) ||
        growingCycles.find(
          (c) =>
            c.stage !== 'completed' &&
            ((event.plantId && c.plantId === event.plantId) ||
              (event.plantName && c.plantName.toLowerCase() === event.plantName.toLowerCase())) &&
            (!event.bedId || !c.bedId || c.bedId === event.bedId)
        );

      if (!targetCycle) {
        results.push({
          id: createId('auto'),
          ruleId: 'harvest_cycle_summary_sync',
          ruleVersion: AUTOMATION_RULE_VERSION,
          sourceEventId: event.id,
          sourceEventType: event.type,
          entityId: event.entryId,
          entityLabel: event.plantName || 'Saagikanne',
          explanation: 'Saagikanne lisati hooaja kokkuvõttesse (sobivat aktiivset kasvatustsüklit ei leitud).',
          explanationEn: 'Harvest added to season totals (no matching active growing cycle found).',
          status: 'skipped',
          occurredAt: event.occurredAt
        });
        return { tasks, journal, growingCycles, results };
      }

      // Update cycle harvest summary — NEVER auto-close the growing cycle on first harvest!
      const nextTotalKg = Math.round(((targetCycle.harvestTotalKg || 0) + weightKg) * 1000) / 1000;
      const nextEntriesCount = (targetCycle.harvestEntriesCount || 0) + 1;
      const nextLastHarvestDate =
        !targetCycle.lastHarvestDate || event.date > targetCycle.lastHarvestDate
          ? event.date
          : targetCycle.lastHarvestDate;

      growingCycles = growingCycles.map((c) =>
        c.id === targetCycle.id
          ? {
              ...c,
              harvestTotalKg: nextTotalKg,
              harvestEntriesCount: nextEntriesCount,
              lastHarvestDate: nextLastHarvestDate,
              updatedAt: event.occurredAt
            }
          : c
      );

      // Link journal entry to this cycle if not already linked
      journal = journal.map((j) =>
        j.id === event.entryId ? { ...j, linkedCycleId: targetCycle.id } : j
      );

      const label = formatCycleDisplayTitle(targetCycle, language);
      results.push({
        id: createId('auto'),
        ruleId: 'harvest_cycle_summary_sync',
        ruleVersion: AUTOMATION_RULE_VERSION,
        sourceEventId: event.id,
        sourceEventType: event.type,
        entityId: targetCycle.id,
        entityLabel: label,
        explanation: `Saagikanne (${weightKg > 0 ? `${weightKg} kg` : 'kirje'}) liideti tsükli „${label}“ kokkuvõttesse (kokku ${nextTotalKg} kg). Tsükkel jäi aktiivseks ega sulgunud automaatselt.`,
        explanationEn: `Harvest (${weightKg > 0 ? `${weightKg} kg` : 'entry'}) added to "${label}" summary (total ${nextTotalKg} kg). Cycle remains open.`,
        status: 'applied',
        occurredAt: event.occurredAt
      });

      return { tasks, journal, growingCycles, results };
    }

    case 'cycle.closed': {
      const cycle = growingCycles.find((c) => c.id === event.cycleId);
      if (!cycle) return { tasks, journal, growingCycles, results };
      const label = formatCycleDisplayTitle(cycle, language);
      const outcomeLabelEt = getOutcomeLabel(event.outcome, 'et');
      const outcomeLabelEn = getOutcomeLabel(event.outcome, 'en');

      // 1. Retire active future care recommendations for this cycle (NEVER delete journal or history!)
      tasks = applyCycleTaskSync(tasks, cycle, null, () => createId('task'), todayIso, {
        ruleId: 'cycle_closed_retire_tasks',
        ruleVersion: AUTOMATION_RULE_VERSION,
        reason: `Kasvatustsükkel lõpetati (${outcomeLabelEt}).`
      });

      // 2. Record closure activity_event in journal preserving history
      const upsert = upsertActivityJournalEvent(
        journal,
        {
          title: isEn
            ? `Cycle closed: ${label} (${outcomeLabelEn})`
            : `Tsükkel lõpetatud: ${label} (${outcomeLabelEt})`,
          content: isEn
            ? `Closed on ${event.closedDate}. Reason: ${outcomeLabelEn}${event.outcomeNote ? ` — ${event.outcomeNote}` : ''}. Active care reminders were retired; full history kept.`
            : `Lõpetatud ${formatEstonianShortDate(event.closedDate)}. Põhjus: ${outcomeLabelEt}${event.outcomeNote ? ` — ${event.outcomeNote}` : ''}. Tulevased hooldussoovitused suleti, päeviku ajalugu säilis.`,
          category: 'observation',
          date: event.closedDate,
          plantId: cycle.plantId,
          plantName: cycle.plantName,
          bedId: cycle.bedId,
          bedName: cycle.bedName,
          sourceEventKey: `cycle:${cycle.id}:completed`,
          sourceActionType: 'cycle.closed',
          linkedCycleId: cycle.id
        },
        createId
      );
      journal = upsert.journal;

      results.push({
        id: createId('auto'),
        ruleId: 'cycle_closed_retire_tasks',
        ruleVersion: AUTOMATION_RULE_VERSION,
        sourceEventId: event.id,
        sourceEventType: event.type,
        entityId: cycle.id,
        entityLabel: label,
        explanation: `Tsükkel „${label}“ suleti põhjusega „${outcomeLabelEt}“: tulevased hooldussoovitused lõpetati, kogu päevik ja ajalugu säilitati.`,
        explanationEn: `Cycle "${label}" closed (${outcomeLabelEn}): future care tasks retired while preserving all journal history.`,
        status: 'applied',
        occurredAt: event.occurredAt
      });

      return { tasks, journal, growingCycles, results };
    }

    case 'bed.dimensions.changed': {
      const impact = evaluateBedResizeImpact(event.prevBed, event.nextBed, event.occurredAt);
      const hasConflicts = impact.outOfBoundsPlantings.length > 0;

      results.push({
        id: createId('auto'),
        ruleId: 'bed_dimensions_recalculate',
        ruleVersion: AUTOMATION_RULE_VERSION,
        sourceEventId: event.id,
        sourceEventType: event.type,
        entityId: event.nextBed.id,
        entityLabel: event.nextBed.name,
        explanation: impact.summaryEt,
        explanationEn: impact.summaryEn,
        status: hasConflicts ? 'suggested' : 'applied',
        occurredAt: event.occurredAt
      });

      return {
        tasks,
        journal,
        growingCycles,
        results,
        bedResizeImpact: impact
      };
    }

    case 'weather.updated': {
      const frostOut = evaluateFrostRiskAutomation(
        tasks,
        state.beds,
        growingCycles,
        event.weather,
        event.todayIso,
        {
          eventId: event.id,
          occurredAt: event.occurredAt,
          language,
          createId
        }
      );
      return {
        tasks: frostOut.tasks,
        journal,
        growingCycles,
        results: frostOut.results
      };
    }

    case 'watering.recorded': {
      // 1. Complete open watering check tasks (for that bed or all beds)
      tasks = tasks.map((t) => {
        if (t.completed || t.category !== 'water') return t;
        if (event.bedId && t.bedId && t.bedId !== event.bedId) return t;
        return { ...t, completed: true };
      });

      // 2. Upsert idempotent watering activity event in journal (never claims water depth)
      const scopeKey = event.bedId || 'all';
      const sensorEval = event.sensorReading
        ? evaluateSensorReadingQuality(event.sensorReading, Date.parse(event.occurredAt) || Date.now())
        : null;
      const nextCheck = buildNextWateringCheckDueDate(event.date, event.soilType, event.weather);
      const missingNoteEt =
        sensorEval && sensorEval.isUsableForAutomation
          ? `Sensori näit: ${sensorEval.value} ${sensorEval.unit} (${sensorEval.statusLabelEt}).`
          : `Puuduvad sisendid: ${nextCheck.missingInputsEt.join(', ')}.`;

      const titleEt = event.bedName
        ? `Kastmine: ${event.bedName}${event.timeLabel ? ` (${event.timeLabel})` : ''}`
        : `Aia ja peenarde kastmine${event.timeLabel ? ` (${event.timeLabel})` : ''}`;
      const titleEn = event.bedName
        ? `Watered: ${event.bedName}${event.timeLabel ? ` (${event.timeLabel})` : ''}`
        : `Garden watering${event.timeLabel ? ` (${event.timeLabel})` : ''}`;

      const upsert = upsertActivityJournalEvent(
        journal,
        {
          title: isEn ? titleEn : titleEt,
          content: isEn
            ? `Recorded watering for ${event.bedName || `${event.bedsCount} bed(s)`} (${event.plantingsCount} plantings). Next moisture check scheduled for ${nextCheck.dueDate} without assuming root-zone depth.`
            : `Märgitud kastmine (${event.bedName || `${event.bedsCount} peenart`}, ${event.plantingsCount} taime). Järgmine kastmisvajaduse kontroll seatud kuupäevale ${formatEstonianShortDate(nextCheck.dueDate)}. ${missingNoteEt}`,
          category: 'observation',
          date: event.date,
          bedId: event.bedId ?? null,
          bedName: event.bedName ?? null,
          sourceEventKey: `watering:${event.date}:${scopeKey}`,
          sourceActionType: 'watering.recorded'
        },
        createId
      );
      journal = upsert.journal;

      // 3. Upsert honest "Kontrolli kastmisvajadust" follow-up task (never claims "12 liitrit")
      const checkKey = `watering:check:${scopeKey}`;
      const checkTitle = isEn
        ? `Check watering need${event.bedName ? `: ${event.bedName}` : ''}`
        : `Kontrolli kastmisvajadust${event.bedName ? `: ${event.bedName}` : ''}`;

      const existingCheckIdx = tasks.findIndex((t) => !t.completed && t.milestoneKey === checkKey);
      if (existingCheckIdx >= 0) {
        const existingCheck = tasks[existingCheckIdx];
        if (existingCheck.scheduleSource !== 'user_fixed') {
          tasks = tasks.map((t, idx) =>
            idx === existingCheckIdx
              ? {
                  ...t,
                  title: checkTitle,
                  dueDate: nextCheck.dueDate,
                  scheduleSource: 'relative_to_event',
                  automationRuleId: 'watering_check_schedule',
                  automationRuleVersion: AUTOMATION_RULE_VERSION,
                  automationReason: `Kastmine märgitud (${formatEstonianShortDate(event.date)}). ${missingNoteEt}`
                }
              : t
          );
        }
      } else {
        tasks = [
          {
            id: createId('task_water_check'),
            title: checkTitle,
            completed: false,
            dueDate: nextCheck.dueDate,
            category: 'water',
            bedId: event.bedId ?? null,
            bedName: event.bedName ?? null,
            milestoneKey: checkKey,
            source: 'milestone',
            scheduleSource: 'relative_to_event',
            automationRuleId: 'watering_check_schedule',
            automationRuleVersion: AUTOMATION_RULE_VERSION,
            automationReason: `Kastmine märgitud (${formatEstonianShortDate(event.date)}). ${missingNoteEt}`,
            createdAt: event.date
          },
          ...tasks
        ];
      }

      results.push({
        id: createId('auto'),
        ruleId: 'watering_check_schedule',
        ruleVersion: AUTOMATION_RULE_VERSION,
        sourceEventId: event.id,
        sourceEventType: event.type,
        entityId: event.bedId || 'garden',
        entityLabel: event.bedName || 'Kogu aed',
        explanation: `Kastmine salvestati päevikusündmusena ja järgmine kontroll „${checkTitle}“ seati kuupäevale ${formatEstonianShortDate(nextCheck.dueDate)}. Liitrikogust ega kastmissügavust ei oletata.`,
        explanationEn: `Watering logged and next check "${checkTitle}" scheduled for ${nextCheck.dueDate} without fabricating liter amounts.`,
        status: 'applied',
        occurredAt: event.occurredAt
      });

      return { tasks, journal, growingCycles, results };
    }

    case 'app.opened': {
      const reconciled = reconcileTasksOnAppOpen(tasks, growingCycles, event.todayIso, {
        eventId: event.id,
        occurredAt: event.occurredAt,
        language,
        createId
      });
      return {
        tasks: reconciled.tasks,
        journal,
        growingCycles,
        results: reconciled.results,
        reconciliation: reconciled.summary
      };
    }

    default:
      return { tasks, journal, growingCycles, results };
  }
}

export function appendAutomationLog(
  prevLog: AutomationResult[],
  incoming: AutomationResult[]
): AutomationResult[] {
  if (incoming.length === 0) return prevLog;
  const merged = [...incoming, ...prevLog];
  return merged.slice(0, MAX_AUTOMATION_LOG_ENTRIES);
}
