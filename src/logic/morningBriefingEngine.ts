import type {
  DailyForecastItem,
  GardenBed,
  JournalEntry,
  Plant,
  Task,
  WeatherInfo
} from '../types';
import {
  IrrigationAdvisor,
  type GardenCareSchedule,
  type SoilType
} from './irrigationAdvisor';
import { formatEtBedsNeedWater, formatEtCount } from '../i18n/estonianGrammar';

export type MorningSignalStatus = 'action' | 'watch' | 'calm';

export interface MorningBriefingSignal {
  status: MorningSignalStatus;
  label: string;
  headline: string;
  detail: string;
  metric: string;
}

export interface MorningWeatherTaskDraft {
  title: string;
  dueDate: string;
  category: 'water' | 'general';
  bedId: string | null;
  bedName: string | null;
  milestoneKey: string;
  source: 'milestone';
  signalKind: 'watering' | 'frost' | 'greenhouse';
}

export interface MorningGardenBriefing {
  watering: MorningBriefingSignal & {
    alreadyWateredToday: boolean;
    bedsNeedingWaterCount: number;
    totalLitersNeeded: number;
    rainTodayMm: number;
  };
  frostAndGreenhouse: MorningBriefingSignal & {
    hasFrostRisk: boolean;
    hasGreenhouseHeatRisk: boolean;
    lowestAdjustedTempC: number;
    todayMaxTempC: number;
    greenhouseBedCount: number;
  };
  careActions: MorningBriefingSignal & {
    openTodayTaskCount: number;
    activeWeatherTaskCount: number;
    recommendedCount: number;
  };
  recommendedWeatherTasks: MorningWeatherTaskDraft[];
  hasUrgentSignal: boolean;
}

export interface BuildMorningBriefingParams {
  weather: WeatherInfo;
  microclimateOffset?: number;
  soilType: SoilType;
  beds: GardenBed[];
  plants: Plant[];
  tasks: Task[];
  journal: JournalEntry[];
  todayDateIso: string;
  language: 'et' | 'en';
  careSchedule?: GardenCareSchedule;
}

const SYNCED_KEYS_STORAGE = 'kulv_weather_briefing_synced_v1';

interface StoredSyncedBriefingState {
  date: string;
  keys: string[];
}

export function readSyncedWeatherBriefingKeys(todayDateIso: string): Set<string> {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return new Set();
    const raw = window.localStorage.getItem(SYNCED_KEYS_STORAGE);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as StoredSyncedBriefingState;
    if (!parsed || parsed.date !== todayDateIso || !Array.isArray(parsed.keys)) {
      return new Set();
    }
    return new Set(parsed.keys.filter((k): k is string => typeof k === 'string'));
  } catch {
    return new Set();
  }
}

export function markWeatherBriefingKeysSynced(todayDateIso: string, keys: string[]): void {
  if (keys.length === 0) return;
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const existing = readSyncedWeatherBriefingKeys(todayDateIso);
    for (const k of keys) existing.add(k);
    const payload: StoredSyncedBriefingState = {
      date: todayDateIso,
      keys: Array.from(existing)
    };
    window.localStorage.setItem(SYNCED_KEYS_STORAGE, JSON.stringify(payload));
  } catch {
    // Ignore private-mode or quota errors
  }
}

function isGreenhouseBed(bed: GardenBed): boolean {
  return bed.type === 'greenhouse' || bed.coverType === 'greenhouse';
}

function detectWateredToday(
  tasks: Task[],
  journal: JournalEntry[],
  todayDateIso: string
): boolean {
  const hasWateredJournal = journal.some((entry) => {
    if (entry.date !== todayDateIso) return false;
    const text = `${entry.title} ${entry.content}`.toLowerCase();
    return (
      text.includes('kastet') ||
      text.includes('kastmin') ||
      text.includes('watered') ||
      text.includes('watering')
    );
  });
  if (hasWateredJournal) return true;

  return tasks.some(
    (task) => task.completed && task.category === 'water' && task.dueDate === todayDateIso
  );
}

function pickUpcomingForecastWindow(
  dailyForecast: DailyForecastItem[],
  todayDateIso: string
): DailyForecastItem[] {
  if (!Array.isArray(dailyForecast) || dailyForecast.length === 0) return [];
  const todayIdx = dailyForecast.findIndex((d) => d.date === todayDateIso);
  if (todayIdx >= 0) {
    return dailyForecast.slice(todayIdx, todayIdx + 2);
  }
  return dailyForecast.slice(0, 2);
}

/**
 * Computes the unified 3-signal Morning Garden Briefing shared across Home and Calendar Care:
 * 1) Watering (live rainfall + soil retention + greenhouse cover + watered-today state)
 * 2) Frost & Greenhouse (microclimate-adjusted night lows + daytime greenhouse venting)
 * 3) Care Actions (today's deterministic weather care tasks + open today tasks)
 */
export function buildMorningGardenBriefing(
  params: BuildMorningBriefingParams
): MorningGardenBriefing {
  const {
    weather,
    microclimateOffset = 0,
    soilType,
    beds,
    plants,
    tasks,
    journal,
    todayDateIso,
    language,
    careSchedule: providedSchedule
  } = params;

  const isEn = language === 'en';
  const dailyForecast = weather?.dailyForecast || [];
  const schedule =
    providedSchedule ||
    IrrigationAdvisor.buildGardenCareSchedule({
      dailyForecast,
      soilType,
      beds,
      plants,
      language
    });

  const windowDays = pickUpcomingForecastWindow(dailyForecast, todayDateIso);
  const todayForecast = windowDays[0] || dailyForecast[0] || null;
  const rainTodayMm = Math.round((todayForecast?.precipitationSum ?? weather?.precipitation ?? 0) * 10) / 10;
  const alreadyWateredToday = detectWateredToday(tasks, journal, todayDateIso);

  const greenhouseBeds = beds.filter(isGreenhouseBed);
  const bedsNeedingWater = schedule.beds.filter(
    (b) => b.wateringUrgency === 'urgent' || b.wateringUrgency === 'moderate'
  );
  const greenhouseBedsNeedingWater = bedsNeedingWater.filter((b) => b.isRainShielded);

  // 1. WATERING SIGNAL
  let wateringStatus: MorningSignalStatus = 'calm';
  let wateringHeadline = isEn ? 'Moisture balanced' : 'Niiskus tasakaalus';
  let wateringDetail = isEn
    ? `7-day rain ${schedule.advice.totalRain7Days.toFixed(0)} mm · soil moisture looks steady.`
    : `7 päeva vihm ${schedule.advice.totalRain7Days.toFixed(0)} mm · mulla niiskus on heas tasakaalus.`;
  let wateringMetric =
    rainTodayMm > 0
      ? `${rainTodayMm} mm`
      : schedule.totalLitersNeeded > 0
        ? `~${Math.round(schedule.totalLitersNeeded)} L`
        : 'OK';

  if (beds.length === 0) {
    wateringStatus = 'calm';
    wateringHeadline = isEn ? 'Add your first bed' : 'Lisa esimene peenar';
    wateringDetail = isEn
      ? `Today’s rain: ${rainTodayMm} mm. Bed-level watering targets appear once you plant.`
      : `Tänane vihm: ${rainTodayMm} mm. Peenrapõhised kastmiskogused tekivad pärast peenra loomist.`;
    wateringMetric = `${rainTodayMm} mm`;
  } else if (alreadyWateredToday) {
    wateringStatus = 'calm';
    wateringHeadline = isEn ? 'Watered today' : 'Täna kastetud';
    wateringDetail = isEn
      ? 'Watering is logged for today. Check greenhouse soil again tomorrow morning.'
      : 'Tänane kastmine on kirjas. Kontrolli kasvuhoone mulda uuesti homme hommikul.';
    wateringMetric = isEn ? 'Done' : 'Tehtud';
  } else if (schedule.advice.level === 'urgent' || (bedsNeedingWater.length > 0 && rainTodayMm < 3)) {
    wateringStatus = 'action';
    wateringHeadline = isEn ? 'Water today' : 'Kasta täna';
    const bedPreview = bedsNeedingWater
      .slice(0, 2)
      .map((b) => b.bedName)
      .join(', ');
    wateringDetail = isEn
      ? `${bedsNeedingWater.length} ${bedsNeedingWater.length === 1 ? 'bed needs' : 'beds need'} water (${bedPreview}) · ~${Math.round(schedule.totalLitersNeeded)} L.`
      : `${formatEtBedsNeedWater(bedsNeedingWater.length)} (${bedPreview}) · ~${Math.round(schedule.totalLitersNeeded)} L.`;
    wateringMetric = `~${Math.round(schedule.totalLitersNeeded)} L`;
  } else if (greenhouseBedsNeedingWater.length > 0 && rainTodayMm >= 3) {
    wateringStatus = 'watch';
    wateringHeadline = isEn ? 'Water greenhouse only' : 'Kasta vaid kasvuhoonet';
    wateringDetail = isEn
      ? `Rain (${rainTodayMm} mm) covers open beds, but ${greenhouseBedsNeedingWater[0].bedName} stays dry.`
      : `Vihm (${rainTodayMm} mm) kastab avamaad, aga ${greenhouseBedsNeedingWater[0].bedName} jääb kuivaks.`;
    wateringMetric = `${rainTodayMm} mm`;
  } else if (rainTodayMm >= 5 || schedule.advice.level === 'excess') {
    wateringStatus = 'calm';
    wateringHeadline = isEn ? 'Rain covers outdoor beds' : 'Vihm kastab peenrad';
    wateringDetail = isEn
      ? `${rainTodayMm} mm expected today — skip outdoor watering to protect roots.`
      : `Täna lubab ${rainTodayMm} mm vihma — jäta avamaa kastmine vahele.`;
    wateringMetric = `${rainTodayMm} mm`;
  } else if (schedule.advice.level === 'moderate') {
    wateringStatus = 'watch';
    wateringHeadline = isEn ? 'Check soil moisture' : 'Kontrolli mulda';
    wateringDetail = isEn
      ? `Light rain only (${schedule.advice.totalRain7Days.toFixed(0)} mm/7d). Check topsoil before evening.`
      : `Sademeid on vähe (${schedule.advice.totalRain7Days.toFixed(0)} mm/7p). Katsu mulda enne õhtut.`;
    wateringMetric = `~${Math.round(schedule.totalLitersNeeded)} L`;
  }

  // 2. FROST & GREENHOUSE SIGNAL
  const minTemps = windowDays.map((d) => d.tempMin);
  const rawLowestNight =
    minTemps.length > 0 ? Math.min(...minTemps) : (weather?.tempMin ?? weather?.temperature ?? 8);
  const lowestAdjustedTempC = Math.round((rawLowestNight + microclimateOffset) * 10) / 10;
  const todayMaxTempC = Math.round(
    (todayForecast?.tempMax ?? weather?.tempMax ?? weather?.temperature ?? 15) * 10
  ) / 10;

  const hasFrostRisk =
    lowestAdjustedTempC <= 2 ||
    windowDays.some((d) => d.frostRisk === 'moderate' || d.frostRisk === 'severe');
  const hasGreenhouseHeatRisk = greenhouseBeds.length > 0 && todayMaxTempC >= 21;

  let frostStatus: MorningSignalStatus = 'calm';
  let frostHeadline =
    greenhouseBeds.length > 0
      ? isEn
        ? 'Night mild, greenhouse steady'
        : 'Öö pehme, kasvuhoone stabiilne'
      : isEn
        ? 'No frost risk'
        : 'Öökülmaohtu ei ole';
  let frostDetail = isEn
    ? `Low ${lowestAdjustedTempC}°C · High ${todayMaxTempC}°C${microclimateOffset !== 0 ? ` (microclimate ${microclimateOffset > 0 ? '+' : ''}${microclimateOffset}°C)` : ''}.`
    : `Öösel ${lowestAdjustedTempC}°C · päeval ${todayMaxTempC}°C${microclimateOffset !== 0 ? ` (mikrokliima ${microclimateOffset > 0 ? '+' : ''}${microclimateOffset}°C)` : ''}.`;
  let frostMetric = `${lowestAdjustedTempC}° / ${todayMaxTempC}°C`;

  if (hasFrostRisk) {
    frostStatus = 'action';
    const isHardFrost = lowestAdjustedTempC <= 0;
    frostHeadline = isHardFrost
      ? isEn
        ? 'Frost tonight — cover beds'
        : 'Öökülmaoht — kata peenrad'
      : isEn
        ? 'Cold night — prep fleece'
        : 'Külm öö — pane katteloor valmis';
    frostDetail =
      greenhouseBeds.length > 0
        ? isEn
          ? `Forecast down to ${lowestAdjustedTempC}°C. Close greenhouse early & fleece tender outdoor crops.`
          : `Prognoosis kuni ${lowestAdjustedTempC}°C. Sulge kasvuhoone varakult ja kata külmaõrnad peenrad.`
        : isEn
          ? `Forecast down to ${lowestAdjustedTempC}°C in the next 48h. Cover tender seedlings before sunset.`
          : `Järgmise 48 h jooksul kuni ${lowestAdjustedTempC}°C. Kata õrnad taimed enne päikeseloojangut.`;
    frostMetric = `${lowestAdjustedTempC}°C`;
  } else if (hasGreenhouseHeatRisk) {
    frostStatus = todayMaxTempC >= 24 ? 'action' : 'watch';
    frostHeadline = isEn ? 'Vent greenhouse early' : 'Tuuluta kasvuhoonet varakult';
    const ghNames = greenhouseBeds
      .slice(0, 2)
      .map((b) => b.name)
      .join(', ');
    frostDetail = isEn
      ? `Up to ${todayMaxTempC}°C outside — open vents and doors early (${ghNames}) to prevent blossom drop.`
      : `Väljas kuni ${todayMaxTempC}°C — ava luugid ja uks varahommikul (${ghNames}), et õied ei variseks.`;
    frostMetric = `${todayMaxTempC}°C`;
  }

  // 3. RECOMMENDED AUTO-CREATED WEATHER CARE TASKS FOR TODAY (only when real beds exist)
  const recommendedWeatherTasks: MorningWeatherTaskDraft[] = [];

  if (beds.length > 0) {
    if (wateringStatus === 'action' || (wateringStatus === 'watch' && greenhouseBedsNeedingWater.length > 0 && rainTodayMm >= 3)) {
      const targetBeds =
        wateringStatus === 'watch' ? greenhouseBedsNeedingWater : bedsNeedingWater;
      const bedListText = targetBeds
        .slice(0, 2)
        .map((b) => b.bedName)
        .join(', ');
      const liters = Math.max(2, Math.round(targetBeds.reduce((sum, b) => sum + b.totalLiters, 0)));
      recommendedWeatherTasks.push({
        title: isEn
          ? `Water ${bedListText || 'garden beds'} (~${liters} L)`
          : `Kasta: ${bedListText || 'aiapeenrad'} (~${liters} L)`,
        dueDate: todayDateIso,
        category: 'water',
        bedId: targetBeds[0]?.bedId || null,
        bedName: targetBeds[0]?.bedName || null,
        milestoneKey: `weather-briefing:${todayDateIso}:water`,
        source: 'milestone',
        signalKind: 'watering'
      });
    }

    if (hasFrostRisk) {
      recommendedWeatherTasks.push({
        title: isEn
          ? `Cover tender beds before tonight's frost (${lowestAdjustedTempC}°C)`
          : `Kata külmaõrnad taimed enne öökülma (${lowestAdjustedTempC}°C)`,
        dueDate: todayDateIso,
        category: 'general',
        bedId: beds[0]?.id || null,
        bedName: beds[0]?.name || null,
        milestoneKey: `weather-briefing:${todayDateIso}:frost-cover`,
        source: 'milestone',
        signalKind: 'frost'
      });
    }

    if (hasGreenhouseHeatRisk) {
      const primaryGh = greenhouseBeds[0];
      recommendedWeatherTasks.push({
        title: isEn
          ? `Open ${primaryGh.name} doors & vents (${todayMaxTempC}°C forecast)`
          : `Ava kasvuhoone luugid ja uks: ${primaryGh.name} (${todayMaxTempC}°C)`,
        dueDate: todayDateIso,
        category: 'general',
        bedId: primaryGh.id,
        bedName: primaryGh.name,
        milestoneKey: `weather-briefing:${todayDateIso}:greenhouse-vent`,
        source: 'milestone',
        signalKind: 'greenhouse'
      });
    }
  }

  // Count open today tasks & active weather-briefing tasks
  const openTodayTasks = tasks.filter((t) => !t.completed && t.dueDate <= todayDateIso);
  const weatherMilestoneKeys = new Set(recommendedWeatherTasks.map((d) => d.milestoneKey));
  const activeWeatherTasks = tasks.filter(
    (t) => !t.completed && t.milestoneKey && weatherMilestoneKeys.has(t.milestoneKey)
  );

  let careStatus: MorningSignalStatus = 'calm';
  let careHeadline = isEn ? 'All caught up today' : 'Tänane hooldus klaar';
  let careDetail = isEn
    ? 'No urgent weather tasks pending. Enjoy a calm walk through the beds.'
    : 'Kiireloomulisi ilmapõhiseid töid pole. Naudi rahulikku ringkäiku aias.';
  const careMetric = `${openTodayTasks.length}`;

  if (activeWeatherTasks.length > 0 || recommendedWeatherTasks.length > 0) {
    const activeCount = Math.max(activeWeatherTasks.length, recommendedWeatherTasks.length);
    careStatus = activeWeatherTasks.length > 0 ? 'action' : 'calm';
    if (activeWeatherTasks.length === 0 && recommendedWeatherTasks.length > 0) {
      careHeadline = isEn ? 'Weather checks done' : 'Ilmatööd tehtud';
      careDetail = isEn
        ? `${openTodayTasks.length} other open ${openTodayTasks.length === 1 ? 'task' : 'tasks'} in Today’s list.`
        : `Tänases kavas on veel ${formatEtCount(openTodayTasks.length, 'töö', 'tööd')}.`;
    } else {
      careHeadline = isEn
        ? `${activeCount} weather care ${activeCount === 1 ? 'step' : 'steps'} today`
        : `${formatEtCount(activeCount, 'ilmapõhine töö', 'ilmapõhist tööd')} täna`;
      careDetail = isEn
        ? `${openTodayTasks.length} total open ${openTodayTasks.length === 1 ? 'task' : 'tasks'} in Today’s plan.`
        : `Kokku ${formatEtCount(openTodayTasks.length, 'lahtine töö', 'lahtist tööd')} tänases kavas.`;
    }
  } else if (openTodayTasks.length > 0) {
    careStatus = 'watch';
    careHeadline = isEn
      ? `${openTodayTasks.length} ${openTodayTasks.length === 1 ? 'task' : 'tasks'} for today`
      : `${formatEtCount(openTodayTasks.length, 'töö', 'tööd')} täna`;
    careDetail = isEn
      ? 'Weather looks steady — focus on your planned sowing or bed care below.'
      : 'Ilm on rahulik — keskendu allpool olevatele planeeritud aiatöödele.';
  }

  return {
    watering: {
      status: wateringStatus,
      label: isEn ? 'Watering' : 'Kastmine',
      headline: wateringHeadline,
      detail: wateringDetail,
      metric: wateringMetric,
      alreadyWateredToday,
      bedsNeedingWaterCount: bedsNeedingWater.length,
      totalLitersNeeded: Math.round(schedule.totalLitersNeeded),
      rainTodayMm
    },
    frostAndGreenhouse: {
      status: frostStatus,
      label:
        greenhouseBeds.length > 0
          ? isEn
            ? 'Frost & Greenhouse'
            : 'Öökülm ja kasvuhoone'
          : isEn
            ? 'Night Frost'
            : 'Öökülm ja temperatuur',
      headline: frostHeadline,
      detail: frostDetail,
      metric: frostMetric,
      hasFrostRisk,
      hasGreenhouseHeatRisk,
      lowestAdjustedTempC,
      todayMaxTempC,
      greenhouseBedCount: greenhouseBeds.length
    },
    careActions: {
      status: careStatus,
      label: isEn ? 'Care Actions' : 'Tänased sammud',
      headline: careHeadline,
      detail: careDetail,
      metric: careMetric,
      openTodayTaskCount: openTodayTasks.length,
      activeWeatherTaskCount: activeWeatherTasks.length,
      recommendedCount: recommendedWeatherTasks.length
    },
    recommendedWeatherTasks,
    hasUrgentSignal:
      wateringStatus === 'action' || frostStatus === 'action' || careStatus === 'action'
  };
}
