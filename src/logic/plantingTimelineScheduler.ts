import { DailyForecastItem, GardenBed, Plant, Task } from '../types';
import { addCalendarDays, formatCalendarDateUTC, parseCalendarDate } from './dateTime';
import { PlantingCalendar } from './plantingCalendar';

export type MilestoneStage =
  | 'indoor_sow'
  | 'harden_off'
  | 'direct_sow'
  | 'transplant'
  | 'harvest_start'
  | 'autumn_cutoff';

export type ScheduleScope = 'beds' | 'catalog';
export type ScheduleFrostRisk = 'none' | 'watch' | 'danger';
export type ScheduleCategoryFilter = 'all' | 'sow' | 'plant' | 'care' | 'harvest';

export interface IsoWeekInfo {
  weekKey: string; // e.g. "2026-W19"
  isoYear: number;
  weekNumber: number;
  startDate: string; // Monday YYYY-MM-DD
  endDate: string; // Sunday YYYY-MM-DD
  monthIndex: number; // 1..12 of Thursday (canonical ISO week month)
}

export interface CropMilestone {
  milestoneKey: string;
  plantId: string;
  plantName: string;
  plantIcon: string;
  bedId: string | null;
  bedName: string | null;
  coverType: GardenBed['coverType'];
  stage: MilestoneStage;
  category: Task['category'];
  date: string; // YYYY-MM-DD
  weekKey: string;
  titleEt: string;
  titleEn: string;
  subtitleEt: string;
  subtitleEn: string;
  frostRisk: ScheduleFrostRisk;
  frostReasonEt: string | null;
  frostReasonEn: string | null;
  suggestedDelayDate: string | null;
  isSynced: boolean;
}

export interface ScheduledTaskItem {
  task: Task;
  weekKey: string;
  frostRisk: ScheduleFrostRisk;
  frostReasonEt: string | null;
  frostReasonEn: string | null;
  suggestedDelayDate: string | null;
}

export interface WeeklyScheduleBucket {
  weekKey: string;
  isoYear: number;
  weekNumber: number;
  startDate: string;
  endDate: string;
  monthIndex: number;
  isCurrentWeek: boolean;
  tasks: ScheduledTaskItem[];
  milestones: CropMilestone[];
  unsyncedCount: number;
  completedCount: number;
  pendingTaskCount: number;
  totalCount: number;
  frostAlertCount: number;
}

export interface WeeklyScheduleModel {
  year: number;
  todayIso: string;
  currentWeekKey: string;
  nextBusyWeekKey: string;
  plantedCropCount: number;
  weeks: WeeklyScheduleBucket[];
  allMilestones: CropMilestone[];
  stageCounts: Record<MilestoneStage, number>;
}

const COLD_HARDY_PLANT_IDS = new Set([
  'spinat',
  'redis',
  'hernes',
  'porgand',
  'sibul',
  'kuuslauk',
  'kapsas',
  'lehtkapsas',
  'salat',
  'peet',
  'till',
  'petersell'
]);

const COVER_NIGHT_BUFFER_C: Record<GardenBed['coverType'], number> = {
  none: 0,
  fleece: 2.0,
  coldFrame: 3.0,
  greenhouse: 2.5
};

const COVER_SPRING_SHIFT_DAYS: Record<GardenBed['coverType'], number> = {
  none: 0,
  fleece: 10,
  coldFrame: 14,
  greenhouse: 21
};

const COVER_AUTUMN_SHIFT_DAYS: Record<GardenBed['coverType'], number> = {
  none: 0,
  fleece: 10,
  coldFrame: 16,
  greenhouse: 24
};

const COVER_LABELS: Record<GardenBed['coverType'], { et: string; en: string }> = {
  none: { et: 'Avamaa', en: 'Open bed' },
  fleece: { et: 'Katteloor', en: 'Fleece' },
  coldFrame: { et: 'Kiletunnel', en: 'Cold frame' },
  greenhouse: { et: 'Kasvuhoone', en: 'Greenhouse' }
};

export function getCoverLabel(coverType: GardenBed['coverType'], language: 'et' | 'en'): string {
  return COVER_LABELS[coverType]?.[language] ?? COVER_LABELS.none[language];
}

export function isColdHardyPlant(plant: Plant): boolean {
  if (COLD_HARDY_PLANT_IDS.has(plant.id.toLowerCase())) return true;
  if (plant.weeksAfterFrostPlantOut != null && plant.weeksAfterFrostPlantOut < 0) return true;
  return false;
}

/**
 * Pure UTC ISO-8601 week calculation (Monday..Sunday) immune to local browser timezones.
 */
export function getIsoWeekInfo(dateStr: string): IsoWeekInfo {
  const parts = parseCalendarDate(dateStr);
  const year = parts?.year ?? 2026;
  const month = parts?.month ?? 5;
  const day = parts?.day ?? 1;

  const utcDate = new Date(Date.UTC(year, month - 1, day));
  const dayNum = utcDate.getUTCDay() || 7; // Mon = 1 .. Sun = 7

  const mondayDate = new Date(Date.UTC(year, month - 1, day - (dayNum - 1)));
  const sundayDate = new Date(Date.UTC(year, month - 1, day + (7 - dayNum)));
  const thursdayDate = new Date(Date.UTC(year, month - 1, day + (4 - dayNum)));

  const isoYear = thursdayDate.getUTCFullYear();
  const yearStart = new Date(Date.UTC(isoYear, 0, 1));
  const weekNumber = Math.ceil(((thursdayDate.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);

  return {
    weekKey: `${isoYear}-W${String(weekNumber).padStart(2, '0')}`,
    isoYear,
    weekNumber,
    startDate: formatCalendarDateUTC(
      mondayDate.getUTCFullYear(),
      mondayDate.getUTCMonth() + 1,
      mondayDate.getUTCDate()
    ),
    endDate: formatCalendarDateUTC(
      sundayDate.getUTCFullYear(),
      sundayDate.getUTCMonth() + 1,
      sundayDate.getUTCDate()
    ),
    monthIndex: thursdayDate.getUTCMonth() + 1
  };
}

/**
 * Returns the Monday ISO date for a given ISO year and week number.
 */
export function getIsoWeekMonday(isoYear: number, weekNumber: number): string {
  // Jan 4 is always in ISO week 1
  const jan4 = new Date(Date.UTC(isoYear, 0, 4));
  const jan4Day = jan4.getUTCDay() || 7;
  const week1Monday = new Date(Date.UTC(isoYear, 0, 4 - (jan4Day - 1)));
  const targetMonday = new Date(week1Monday.getTime() + (weekNumber - 1) * 7 * 86400000);
  return formatCalendarDateUTC(
    targetMonday.getUTCFullYear(),
    targetMonday.getUTCMonth() + 1,
    targetMonday.getUTCDate()
  );
}

/**
 * Generates ordered ISO weeks across the Nordic growing season (default W09 early March .. W44 late October).
 */
export function getSeasonWeeks(year: number, startWeek = 9, endWeek = 44): IsoWeekInfo[] {
  const weeks: IsoWeekInfo[] = [];
  for (let w = startWeek; w <= endWeek; w++) {
    const monday = getIsoWeekMonday(year, w);
    const info = getIsoWeekInfo(monday);
    if (info.isoYear === year) {
      weeks.push(info);
    }
  }
  return weeks;
}

export function normalizeMMDDToIso(mmdd: string, year: number, fallbackMMDD = '05-20'): string {
  const cleaned = mmdd && mmdd.length === 10 && mmdd.includes('-') ? mmdd.slice(5) : mmdd || fallbackMMDD;
  const parts = cleaned.split('-').map(Number);
  const rawMonth = Number.isFinite(parts[0]) && parts[0] >= 1 && parts[0] <= 12 ? Math.trunc(parts[0]) : 5;
  const maxDay = new Date(Date.UTC(year, rawMonth, 0)).getUTCDate();
  const rawDay = Number.isFinite(parts[1]) && parts[1] >= 1 ? Math.min(maxDay, Math.trunc(parts[1])) : 20;
  return formatCalendarDateUTC(year, rawMonth, rawDay);
}

function buildForecastMap(dailyForecast: DailyForecastItem[] = []): Map<string, DailyForecastItem> {
  const map = new Map<string, DailyForecastItem>();
  for (const item of dailyForecast) {
    if (item?.date) {
      map.set(item.date, item);
    }
  }
  return map;
}

function evaluateDateFrostRisk(params: {
  date: string;
  coverType: GardenBed['coverType'];
  isHardy: boolean;
  isOutdoorStage: boolean;
  springFrostIso: string;
  forecastMap: Map<string, DailyForecastItem>;
  localNightOffsetC: number;
}): {
  frostRisk: ScheduleFrostRisk;
  frostReasonEt: string | null;
  frostReasonEn: string | null;
  suggestedDelayDate: string | null;
} {
  const { date, coverType, isHardy, isOutdoorStage, springFrostIso, forecastMap, localNightOffsetC } = params;

  if (!isOutdoorStage) {
    return {
      frostRisk: 'none',
      frostReasonEt: null,
      frostReasonEn: null,
      suggestedDelayDate: null
    };
  }

  const coverBufferC = COVER_NIGHT_BUFFER_C[coverType] ?? 0;

  // 1. Check live 7-day forecast night temperature first
  const forecastDay = forecastMap.get(date);
  if (forecastDay) {
    const calibratedOutdoorMin = Number((forecastDay.tempMin + localNightOffsetC).toFixed(1));
    const effectiveMin = Number((calibratedOutdoorMin + coverBufferC).toFixed(1));
    const tempStr = `${effectiveMin > 0 ? '+' : ''}${effectiveMin.toFixed(1)}°C`;

    if (effectiveMin <= 1.0) {
      return {
        frostRisk: 'danger',
        frostReasonEt: `Prognoositud öökülm (${tempStr}) — lükka väljaistutus edasi või kata topeltlooriga.`,
        frostReasonEn: `Forecast night frost (${tempStr}) — delay outdoor planting or add double cover.`,
        suggestedDelayDate: addCalendarDays(date, 7)
      };
    }

    if (effectiveMin <= 3.0 && !isHardy) {
      return {
        frostRisk: 'watch',
        frostReasonEt: `Jahe öö (${tempStr}) soojalembesele kultuurile — kaalu 7p nihutamist.`,
        frostReasonEn: `Chilly night (${tempStr}) for a tender crop — consider delaying 7 days.`,
        suggestedDelayDate: addCalendarDays(date, 7)
      };
    }
  }

  // 2. Check climatological spring frost boundary for tender crops
  if (!isHardy) {
    const coverShiftDays = COVER_SPRING_SHIFT_DAYS[coverType] ?? 0;
    const adjustedSpringFrostIso = addCalendarDays(springFrostIso, -coverShiftDays);
    if (date < adjustedSpringFrostIso) {
      return {
        frostRisk: 'danger',
        frostReasonEt: `Enne kohandatud kevadist öökülmapiiri (${adjustedSpringFrostIso.slice(5)}) — öökülmaoht avamaal.`,
        frostReasonEn: `Before adjusted spring frost cutoff (${adjustedSpringFrostIso.slice(5)}) — outdoor frost risk.`,
        suggestedDelayDate: addCalendarDays(date, 7)
      };
    }
  }

  return {
    frostRisk: 'none',
    frostReasonEt: null,
    frostReasonEn: null,
    suggestedDelayDate: null
  };
}

export interface BuildCropMilestonesInput {
  beds: GardenBed[];
  allPlants: Plant[];
  springFrostDate: string; // MM-DD
  autumnFrostDate: string; // MM-DD
  year: number;
  scope: ScheduleScope;
  dailyForecast?: DailyForecastItem[];
  localNightOffsetC?: number;
  syncedMilestoneKeys?: Set<string>;
}

interface TargetCropEntry {
  plant: Plant;
  bedId: string | null;
  bedName: string | null;
  coverType: GardenBed['coverType'];
}

export function buildCropMilestones(input: BuildCropMilestonesInput): {
  milestones: CropMilestone[];
  plantedCropCount: number;
} {
  const {
    beds,
    allPlants,
    springFrostDate,
    autumnFrostDate,
    year,
    scope,
    dailyForecast = [],
    localNightOffsetC = 0,
    syncedMilestoneKeys = new Set<string>()
  } = input;

  const plantById = new Map<string, Plant>();
  for (const p of allPlants) {
    plantById.set(p.id, p);
  }

  // Collect deduplicated planted bed crops
  const bedEntries: TargetCropEntry[] = [];
  const seenBedPlant = new Set<string>();
  for (const bed of beds) {
    for (const cell of bed.plantings || []) {
      const dedupeKey = `${bed.id}::${cell.plantId}`;
      if (seenBedPlant.has(dedupeKey)) continue;
      const plant = plantById.get(cell.plantId);
      if (!plant) continue;
      seenBedPlant.add(dedupeKey);
      bedEntries.push({
        plant,
        bedId: bed.id,
        bedName: bed.name,
        coverType: bed.coverType || 'none'
      });
    }
  }

  const plantedCropCount = bedEntries.length;

  const targetEntries: TargetCropEntry[] =
    scope === 'beds'
      ? bedEntries
      : allPlants.map((plant) => ({
          plant,
          bedId: null,
          bedName: null,
          coverType: 'none'
        }));

  const springFrostIso = normalizeMMDDToIso(springFrostDate, year, '05-20');
  const autumnFrostIso = normalizeMMDDToIso(autumnFrostDate, year, '09-25');
  const forecastMap = buildForecastMap(dailyForecast);

  const milestones: CropMilestone[] = [];

  for (const entry of targetEntries) {
    const { plant, bedId, bedName, coverType } = entry;
    const timeline = PlantingCalendar.calculateTimeline(plant, springFrostDate, year, coverType);
    const hardy = isColdHardyPlant(plant);
    const scopePrefix = bedId || 'catalog';
    const plantNameEt = plant.name;
    const plantNameEn = plant.nameEn || plant.name;
    const coverEt = getCoverLabel(coverType, 'et');
    const coverEn = getCoverLabel(coverType, 'en');

    const pushMilestone = (params: {
      stage: MilestoneStage;
      category: Task['category'];
      date: string;
      titleEt: string;
      titleEn: string;
      subtitleEt: string;
      subtitleEn: string;
      isOutdoorStage: boolean;
    }) => {
      const key = `${scopePrefix}::${plant.id}::${params.stage}::${year}`;
      const weekInfo = getIsoWeekInfo(params.date);
      const frost = evaluateDateFrostRisk({
        date: params.date,
        coverType,
        isHardy: hardy,
        isOutdoorStage: params.isOutdoorStage,
        springFrostIso,
        forecastMap,
        localNightOffsetC
      });

      milestones.push({
        milestoneKey: key,
        plantId: plant.id,
        plantName: plantNameEt,
        plantIcon: plant.icon,
        bedId,
        bedName,
        coverType,
        stage: params.stage,
        category: params.category,
        date: params.date,
        weekKey: weekInfo.weekKey,
        titleEt: params.titleEt,
        titleEn: params.titleEn,
        subtitleEt: params.subtitleEt,
        subtitleEn: params.subtitleEn,
        frostRisk: frost.frostRisk,
        frostReasonEt: frost.frostReasonEt,
        frostReasonEn: frost.frostReasonEn,
        suggestedDelayDate: frost.suggestedDelayDate,
        isSynced: syncedMilestoneKeys.has(key)
      });
    };

    // 1. Indoor Sowing
    if (timeline.indoorSowStart) {
      pushMilestone({
        stage: 'indoor_sow',
        category: 'sow',
        date: timeline.indoorSowStart,
        titleEt: `Külva ette siseruumi: ${plantNameEt}`,
        titleEn: `Sow indoors: ${plantNameEn}`,
        subtitleEt: bedName ? `${bedName} · Ettekasvatus` : 'Ettekasvatus aknalaual või lambi all',
        subtitleEn: bedName ? `${bedName} · Indoor propagation` : 'Indoor propagation on windowsill or grow light',
        isOutdoorStage: false
      });
    }

    // 2. Hardening Off (7 days before outdoor transplant when started indoors outside a greenhouse)
    const plantOutDate =
      coverType === 'greenhouse' && timeline.greenhousePlantStart
        ? timeline.greenhousePlantStart
        : timeline.outdoorPlantStart;

    if (timeline.indoorSowStart && coverType !== 'greenhouse') {
      const hardenDate = addCalendarDays(plantOutDate, -7);
      pushMilestone({
        stage: 'harden_off',
        category: 'plant',
        date: hardenDate,
        titleEt: `Alusta karastamist: ${plantNameEt}`,
        titleEn: `Start hardening off: ${plantNameEn}`,
        subtitleEt: bedName ? `${bedName} · ${coverEt} · 7p enne istutust` : 'Harjuta taimi õueõhuga 7p enne istutust',
        subtitleEn: bedName ? `${bedName} · ${coverEn} · 7d before transplant` : 'Acclimate seedlings outdoors 7d before planting',
        isOutdoorStage: true
      });
    }

    // 3. Transplant or Direct Sow
    if (timeline.indoorSowStart) {
      pushMilestone({
        stage: 'transplant',
        category: 'plant',
        date: plantOutDate,
        titleEt:
          coverType === 'greenhouse'
            ? `Istuta kasvuhoonesse: ${plantNameEt}`
            : `Istuta kasvukohale: ${plantNameEt}`,
        titleEn:
          coverType === 'greenhouse'
            ? `Transplant to greenhouse: ${plantNameEn}`
            : `Transplant outdoors: ${plantNameEn}`,
        subtitleEt: bedName ? `${bedName} · ${coverEt} · Vahekaugus ${plant.spacingCm} cm` : `${coverEt} · Vahekaugus ${plant.spacingCm} cm`,
        subtitleEn: bedName ? `${bedName} · ${coverEn} · Spacing ${plant.spacingCm} cm` : `${coverEn} · Spacing ${plant.spacingCm} cm`,
        isOutdoorStage: true
      });
    } else {
      pushMilestone({
        stage: 'direct_sow',
        category: 'sow',
        date: plantOutDate,
        titleEt: `Külva otse peenrasse: ${plantNameEt}`,
        titleEn: `Direct sow outdoors: ${plantNameEn}`,
        subtitleEt: bedName ? `${bedName} · ${coverEt} · Sügavus ${plant.depthCm} cm` : `${coverEt} · Sügavus ${plant.depthCm} cm`,
        subtitleEn: bedName ? `${bedName} · ${coverEn} · Depth ${plant.depthCm} cm` : `${coverEn} · Depth ${plant.depthCm} cm`,
        isOutdoorStage: true
      });
    }

    // 4. First Harvest
    pushMilestone({
      stage: 'harvest_start',
      category: 'harvest',
      date: timeline.harvestStart,
      titleEt: `Esimene saagikoristus: ${plantNameEt}`,
      titleEn: `First harvest window: ${plantNameEn}`,
      subtitleEt: bedName
        ? `${bedName} · ~${plant.daysToMaturity} kasvupäeva`
        : `~${plant.daysToMaturity} kasvupäeva`,
      subtitleEn: bedName
        ? `${bedName} · ~${plant.daysToMaturity} days to maturity`
        : `~${plant.daysToMaturity} days to maturity`,
      isOutdoorStage: false
    });

    // 5. Autumn Pre-Frost Cutoff (for tender crops harvested before autumn freeze)
    if (!hardy) {
      const autumnShiftDays = COVER_AUTUMN_SHIFT_DAYS[coverType] ?? 0;
      const adjustedAutumnIso = addCalendarDays(autumnFrostIso, autumnShiftDays);
      const cutoffDate = addCalendarDays(adjustedAutumnIso, -5);
      if (cutoffDate > timeline.harvestStart) {
        pushMilestone({
          stage: 'autumn_cutoff',
          category: 'harvest',
          date: cutoffDate,
          titleEt: `Lõppkoristus enne öökülma: ${plantNameEt}`,
          titleEn: `Pre-frost final harvest: ${plantNameEn}`,
          subtitleEt: bedName
            ? `${bedName} · Öökülmapiir ${adjustedAutumnIso.slice(5)}`
            : `Sügise öökülmapiir ${adjustedAutumnIso.slice(5)}`,
          subtitleEn: bedName
            ? `${bedName} · Autumn frost cutoff ${adjustedAutumnIso.slice(5)}`
            : `Autumn frost cutoff ${adjustedAutumnIso.slice(5)}`,
          isOutdoorStage: false
        });
      }
    }
  }

  milestones.sort((a, b) => a.date.localeCompare(b.date) || a.titleEn.localeCompare(b.titleEn));

  return { milestones, plantedCropCount };
}

export interface BuildWeeklyScheduleInput {
  beds: GardenBed[];
  allPlants: Plant[];
  tasks: Task[];
  springFrostDate: string; // MM-DD
  autumnFrostDate: string; // MM-DD
  todayIso: string; // YYYY-MM-DD
  scope: ScheduleScope;
  dailyForecast?: DailyForecastItem[];
  localNightOffsetC?: number;
}

export function buildWeeklySchedule(input: BuildWeeklyScheduleInput): WeeklyScheduleModel {
  const {
    beds,
    allPlants,
    tasks,
    springFrostDate,
    autumnFrostDate,
    todayIso,
    scope,
    dailyForecast = [],
    localNightOffsetC = 0
  } = input;

  const todayParts = parseCalendarDate(todayIso);
  const year = todayParts?.year ?? 2026;
  const currentWeekInfo = getIsoWeekInfo(todayIso);

  const syncedMilestoneKeys = new Set<string>();
  for (const t of tasks) {
    if (t.milestoneKey) syncedMilestoneKeys.add(t.milestoneKey);
  }

  const { milestones, plantedCropCount } = buildCropMilestones({
    beds,
    allPlants,
    springFrostDate,
    autumnFrostDate,
    year,
    scope,
    dailyForecast,
    localNightOffsetC,
    syncedMilestoneKeys
  });

  const bedCoverById = new Map<string, GardenBed['coverType']>();
  for (const bed of beds) {
    bedCoverById.set(bed.id, bed.coverType || 'none');
  }
  const plantById = new Map<string, Plant>();
  for (const p of allPlants) {
    plantById.set(p.id, p);
  }

  const forecastMap = buildForecastMap(dailyForecast);
  const springFrostIso = normalizeMMDDToIso(springFrostDate, year, '05-20');

  const scheduledTasks: ScheduledTaskItem[] = tasks.map((task) => {
    const weekInfo = getIsoWeekInfo(task.dueDate || todayIso);
    const coverType = (task.bedId && bedCoverById.get(task.bedId)) || 'none';
    const plant = task.plantId ? plantById.get(task.plantId) : undefined;
    const isHardy = plant ? isColdHardyPlant(plant) : false;
    const isOutdoorPlantingTask = !task.completed && (task.category === 'plant' || task.category === 'sow');

    // For persisted tasks, flag live 7-day forecast frost nights
    let frostRisk: ScheduleFrostRisk = 'none';
    let frostReasonEt: string | null = null;
    let frostReasonEn: string | null = null;
    let suggestedDelayDate: string | null = null;

    if (isOutdoorPlantingTask) {
      const forecastDay = forecastMap.get(task.dueDate);
      if (forecastDay) {
        const res = evaluateDateFrostRisk({
          date: task.dueDate,
          coverType,
          isHardy,
          isOutdoorStage: true,
          springFrostIso,
          forecastMap,
          localNightOffsetC
        });
        frostRisk = res.frostRisk;
        frostReasonEt = res.frostReasonEt;
        frostReasonEn = res.frostReasonEn;
        suggestedDelayDate = res.suggestedDelayDate;
      }
    }

    return {
      task,
      weekKey: weekInfo.weekKey,
      frostRisk,
      frostReasonEt,
      frostReasonEn,
      suggestedDelayDate
    };
  });

  // Assemble ordered week map covering W09..W44 + current week + any week holding tasks/milestones
  const weekMap = new Map<string, WeeklyScheduleBucket>();
  const ensureBucket = (info: IsoWeekInfo): WeeklyScheduleBucket => {
    const existing = weekMap.get(info.weekKey);
    if (existing) return existing;
    const bucket: WeeklyScheduleBucket = {
      weekKey: info.weekKey,
      isoYear: info.isoYear,
      weekNumber: info.weekNumber,
      startDate: info.startDate,
      endDate: info.endDate,
      monthIndex: info.monthIndex,
      isCurrentWeek: info.weekKey === currentWeekInfo.weekKey,
      tasks: [],
      milestones: [],
      unsyncedCount: 0,
      completedCount: 0,
      pendingTaskCount: 0,
      totalCount: 0,
      frostAlertCount: 0
    };
    weekMap.set(info.weekKey, bucket);
    return bucket;
  };

  for (const info of getSeasonWeeks(year, 9, 44)) {
    ensureBucket(info);
  }
  ensureBucket(currentWeekInfo);

  for (const item of scheduledTasks) {
    const info = getIsoWeekInfo(item.task.dueDate || todayIso);
    ensureBucket(info).tasks.push(item);
  }

  const stageCounts: Record<MilestoneStage, number> = {
    indoor_sow: 0,
    harden_off: 0,
    direct_sow: 0,
    transplant: 0,
    harvest_start: 0,
    autumn_cutoff: 0
  };

  for (const m of milestones) {
    stageCounts[m.stage] += 1;
    const info = getIsoWeekInfo(m.date);
    ensureBucket(info).milestones.push(m);
  }

  const weeks = Array.from(weekMap.values()).sort((a, b) => a.startDate.localeCompare(b.startDate));

  for (const w of weeks) {
    w.tasks.sort(
      (a, b) =>
        Number(a.task.completed) - Number(b.task.completed) ||
        a.task.dueDate.localeCompare(b.task.dueDate) ||
        a.task.title.localeCompare(b.task.title)
    );
    w.milestones.sort((a, b) => a.date.localeCompare(b.date) || a.titleEn.localeCompare(b.titleEn));

    w.unsyncedCount = w.milestones.filter((m) => !m.isSynced).length;
    w.completedCount = w.tasks.filter((t) => t.task.completed).length;
    w.pendingTaskCount = w.tasks.filter((t) => !t.task.completed).length;
    w.totalCount = w.tasks.length + w.unsyncedCount;
    w.frostAlertCount =
      w.tasks.filter((t) => t.frostRisk !== 'none').length +
      w.milestones.filter((m) => !m.isSynced && m.frostRisk !== 'none').length;
  }

  // Pick next busy week >= current week, else first busy week, else current week
  const upcomingBusy = weeks.find(
    (w) => w.startDate >= currentWeekInfo.startDate && (w.pendingTaskCount > 0 || w.unsyncedCount > 0)
  );
  const firstBusy = weeks.find((w) => w.pendingTaskCount > 0 || w.unsyncedCount > 0);
  const nextBusyWeekKey = upcomingBusy?.weekKey ?? firstBusy?.weekKey ?? currentWeekInfo.weekKey;

  return {
    year,
    todayIso,
    currentWeekKey: currentWeekInfo.weekKey,
    nextBusyWeekKey,
    plantedCropCount,
    weeks,
    allMilestones: milestones,
    stageCounts
  };
}

export function matchesScheduleCategoryFilter(
  category: Task['category'],
  filter: ScheduleCategoryFilter
): boolean {
  if (filter === 'all') return true;
  if (filter === 'sow') return category === 'sow';
  if (filter === 'plant') return category === 'plant';
  if (filter === 'harvest') return category === 'harvest';
  if (filter === 'care') return category === 'water' || category === 'feed' || category === 'general';
  return true;
}

export function milestoneToTaskPayload(
  milestone: CropMilestone,
  language: 'et' | 'en',
  overrideDate?: string
): {
  title: string;
  dueDate: string;
  category: Task['category'];
  plantId: string;
  bedId: string | null;
  bedName: string | null;
  milestoneKey: string;
  source: 'milestone';
} {
  return {
    title: language === 'et' ? milestone.titleEt : milestone.titleEn,
    dueDate: overrideDate || milestone.date,
    category: milestone.category,
    plantId: milestone.plantId,
    bedId: milestone.bedId,
    bedName: milestone.bedName,
    milestoneKey: milestone.milestoneKey,
    source: 'milestone'
  };
}

export function formatShortWeekRange(startDate: string, endDate: string, language: 'et' | 'en'): string {
  const s = parseCalendarDate(startDate);
  const e = parseCalendarDate(endDate);
  if (!s || !e) return `${startDate} – ${endDate}`;

  const monthsEt = ['', 'jaan', 'veebr', 'märts', 'apr', 'mai', 'juuni', 'juuli', 'aug', 'sept', 'okt', 'nov', 'dets'];
  const monthsEn = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const months = language === 'et' ? monthsEt : monthsEn;

  if (s.month === e.month) {
    return `${s.day}–${e.day} ${months[s.month]}`;
  }
  return `${s.day} ${months[s.month]} – ${e.day} ${months[e.month]}`;
}
