import type { GardenBed, Task } from '../types';
import { formatLocaleNumber } from '../i18n/localeFormat';

export const BED_CREATION_DRAFT_KEY = 'kulv_bed_creation_draft_v1';

export interface BedCreationDraft {
  name: string;
  type: 'raisedBed' | 'inGroundBed' | 'greenhouse' | 'pot';
  coverType: 'none' | 'greenhouse' | 'fleece' | 'coldFrame';
  widthStr: string;
  lengthStr: string;
  notes: string;
  updatedAtIso: string;
}

/**
 * Parses Estonian and international decimal measurements (e.g. "1,2", "1.2", " 2,5 m ").
 * Returns null if invalid, non-finite, or outside reasonable bounds.
 */
export function parseEstonianDecimal(raw: string): number | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw
    .trim()
    .replace(/\s+/g, '')
    .replace(/m$/i, '')
    .replace(',', '.');
  if (!cleaned || !/^-?\d+(\.\d+)?$/.test(cleaned)) {
    return null;
  }
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed)) return null;
  return parsed;
}

export function formatEstonianDecimal(value: number, language: 'et' | 'en' = 'et'): string {
  if (!Number.isFinite(value)) return language === 'en' ? '1.0' : '1,0';
  const rounded = Math.round(value * 100) / 100;
  return formatLocaleNumber(rounded, language);
}

export function loadBedDraft(): BedCreationDraft | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(BED_CREATION_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BedCreationDraft>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (
      typeof parsed.name !== 'string' &&
      typeof parsed.widthStr !== 'string' &&
      typeof parsed.lengthStr !== 'string'
    ) {
      return null;
    }
    return {
      name: typeof parsed.name === 'string' ? parsed.name : '',
      type:
        parsed.type === 'raisedBed' ||
        parsed.type === 'inGroundBed' ||
        parsed.type === 'greenhouse' ||
        parsed.type === 'pot'
          ? parsed.type
          : 'raisedBed',
      coverType:
        parsed.coverType === 'none' ||
        parsed.coverType === 'greenhouse' ||
        parsed.coverType === 'fleece' ||
        parsed.coverType === 'coldFrame'
          ? parsed.coverType
          : 'none',
      widthStr: typeof parsed.widthStr === 'string' ? parsed.widthStr : '1,2',
      lengthStr: typeof parsed.lengthStr === 'string' ? parsed.lengthStr : '2,4',
      notes: typeof parsed.notes === 'string' ? parsed.notes : '',
      updatedAtIso:
        typeof parsed.updatedAtIso === 'string' ? parsed.updatedAtIso : new Date().toISOString()
    };
  } catch {
    return null;
  }
}

export function saveBedDraft(draft: Omit<BedCreationDraft, 'updatedAtIso'>): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: BedCreationDraft = {
      ...draft,
      updatedAtIso: new Date().toISOString()
    };
    window.localStorage.setItem(BED_CREATION_DRAFT_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private mode restrictions
  }
}

export function clearBedDraft(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(BED_CREATION_DRAFT_KEY);
  } catch {
    // Ignore
  }
}

export function hasMeaningfulBedDraft(draft: BedCreationDraft | null): boolean {
  if (!draft) return false;
  return (
    draft.name.trim().length > 0 ||
    draft.notes.trim().length > 0 ||
    draft.type !== 'raisedBed' ||
    draft.coverType !== 'none' ||
    (draft.widthStr !== '1,2' && draft.widthStr !== '1.2') ||
    (draft.lengthStr !== '2,4' && draft.lengthStr !== '2.4')
  );
}

/**
 * Isolated sample garden data shown strictly in sample preview mode ("Näidisaed").
 * Never written to the user's real IndexedDB / localStorage garden state.
 */
export function buildIsolatedSampleGarden(language: 'et' | 'en', todayIso: string): {
  beds: GardenBed[];
  tasks: Task[];
} {
  const isEn = language === 'en';
  const year = Number(todayIso.slice(0, 4)) || new Date().getFullYear();

  const beds: GardenBed[] = [
    {
      id: 'sample_bed_raised_1',
      name: isEn ? 'Sample · Raised Herb & Carrot Bed' : 'Näidis · Kõrgpeenar (porgand ja ürdid)',
      type: 'raisedBed',
      x: 1.5,
      y: 1.5,
      width: 1.2,
      length: 2.4,
      height: 0.4,
      rotation: 0,
      coverType: 'none',
      notes: isEn
        ? 'Sample data — changes are not saved to your real garden.'
        : 'Näidisandmed — muudatusi ei salvestata sinu päris aeda.',
      calculatedSunHours: 8,
      structure: 'raised',
      plantings: [
        {
          id: 'sample_cell_1',
          bedId: 'sample_bed_raised_1',
          plantId: 'porgand',
          plantName: isEn ? 'Carrot' : 'Porgand',
          plantIcon: '🥕',
          gridX: 0,
          gridY: 0,
          year,
          dateAdded: todayIso
        },
        {
          id: 'sample_cell_2',
          bedId: 'sample_bed_raised_1',
          plantId: 'sibul',
          plantName: isEn ? 'Onion' : 'Sibul',
          plantIcon: '🧅',
          gridX: 1,
          gridY: 0,
          year,
          dateAdded: todayIso
        },
        {
          id: 'sample_cell_3',
          bedId: 'sample_bed_raised_1',
          plantId: 'till',
          plantName: isEn ? 'Dill' : 'Till',
          plantIcon: '🌿',
          gridX: 2,
          gridY: 0,
          year,
          dateAdded: todayIso
        }
      ]
    },
    {
      id: 'sample_bed_greenhouse_1',
      name: isEn ? 'Sample · Tomato Greenhouse' : 'Näidis · Tomati kasvuhoone',
      type: 'greenhouse',
      x: 5.0,
      y: 1.5,
      width: 2.4,
      length: 3.6,
      height: 2.2,
      rotation: 0,
      coverType: 'greenhouse',
      notes: isEn
        ? 'Sample greenhouse bed with tomatoes and basil.'
        : 'Näidiskasvuhoone tomatite ja basiilikuga.',
      calculatedSunHours: 9,
      structure: 'raised',
      plantings: [
        {
          id: 'sample_cell_4',
          bedId: 'sample_bed_greenhouse_1',
          plantId: 'tomat',
          plantName: isEn ? 'Tomato' : 'Tomat',
          plantIcon: '🍅',
          gridX: 0,
          gridY: 0,
          year,
          dateAdded: todayIso
        },
        {
          id: 'sample_cell_5',
          bedId: 'sample_bed_greenhouse_1',
          plantId: 'basiilik',
          plantName: isEn ? 'Basil' : 'Basiilik',
          plantIcon: '🌿',
          gridX: 1,
          gridY: 0,
          year,
          dateAdded: todayIso
        }
      ]
    }
  ];

  const tasks: Task[] = [
    {
      id: 'sample_task_1',
      title: isEn ? 'Water greenhouse tomatoes' : 'Kasta kasvuhoone tomateid',
      completed: false,
      dueDate: todayIso,
      category: 'water',
      plantId: 'tomat',
      bedId: 'sample_bed_greenhouse_1',
      bedName: beds[1].name,
      source: 'manual',
      createdAt: todayIso
    },
    {
      id: 'sample_task_2',
      title: isEn ? 'Thin carrot seedlings to 4 cm' : 'Harvenda porganditõusmed 4 cm vahega',
      completed: false,
      dueDate: todayIso,
      category: 'general',
      plantId: 'porgand',
      bedId: 'sample_bed_raised_1',
      bedName: beds[0].name,
      source: 'manual',
      createdAt: todayIso
    }
  ];

  return { beds, tasks };
}

/**
 * Checks whether the current local garden still matches the untouched bundled
 * demo beds/tasks so first-time visitors entering from the public landing page
 * can start with a clean real garden without ever wiping user-edited data.
 */
export function isUntouchedDefaultDemoState(params: {
  beds: GardenBed[];
  tasks: Task[];
  defaultBedIds: readonly string[];
  defaultTaskIds: readonly string[];
}): boolean {
  if (params.beds.length === 0) return false;
  if (params.beds.length !== params.defaultBedIds.length) return false;
  const bedSet = new Set(params.defaultBedIds);
  if (!params.beds.every((b) => bedSet.has(b.id))) return false;
  const taskSet = new Set(params.defaultTaskIds);
  const nonAutomatedTasks = params.tasks.filter(
    (t) => !t.automationRuleId && t.scheduleSource !== 'weather_based'
  );
  if (nonAutomatedTasks.length > params.defaultTaskIds.length) return false;
  return nonAutomatedTasks.every((t) => taskSet.has(t.id));
}
