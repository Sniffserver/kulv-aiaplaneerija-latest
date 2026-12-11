import { AppSettings, GardenBed, JournalEntry, Task } from '../types';

export interface OnboardingPreferences {
  checklistDismissed: boolean;
  tourCompleted: boolean;
  dismissedAt?: string;
}

export interface OnboardingMilestone {
  id: 'location' | 'bed' | 'activity';
  completed: boolean;
  titleEt: string;
  titleEn: string;
  descriptionEt: string;
  descriptionEn: string;
  actionEt: string;
  actionEn: string;
}

export interface OnboardingProgressSummary {
  milestones: OnboardingMilestone[];
  completedCount: number;
  totalCount: number;
  isAllComplete: boolean;
}

const STORAGE_KEY = 'kulv_onboarding_prefs_v1';

const DEFAULT_PREFS: OnboardingPreferences = {
  checklistDismissed: false,
  tourCompleted: false
};

export function loadOnboardingPrefs(): OnboardingPreferences {
  if (typeof window === 'undefined') return { ...DEFAULT_PREFS };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<OnboardingPreferences>;
    return {
      checklistDismissed: Boolean(parsed.checklistDismissed),
      tourCompleted: Boolean(parsed.tourCompleted),
      dismissedAt: typeof parsed.dismissedAt === 'string' ? parsed.dismissedAt : undefined
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function saveOnboardingPrefs(prefs: OnboardingPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota or privacy-mode failures cleanly
  }
}

export function dismissOnboardingChecklist(current?: OnboardingPreferences): OnboardingPreferences {
  const base = current ?? loadOnboardingPrefs();
  const next: OnboardingPreferences = {
    ...base,
    checklistDismissed: true,
    dismissedAt: new Date().toISOString()
  };
  saveOnboardingPrefs(next);
  return next;
}

export function restoreOnboardingChecklist(current?: OnboardingPreferences): OnboardingPreferences {
  const base = current ?? loadOnboardingPrefs();
  const next: OnboardingPreferences = {
    ...base,
    checklistDismissed: false,
    dismissedAt: undefined
  };
  saveOnboardingPrefs(next);
  return next;
}

export function markGuidedTourCompleted(current?: OnboardingPreferences): OnboardingPreferences {
  const base = current ?? loadOnboardingPrefs();
  const next: OnboardingPreferences = {
    ...base,
    tourCompleted: true
  };
  saveOnboardingPrefs(next);
  return next;
}

export function computeOnboardingMilestones(params: {
  settings?: Partial<AppSettings> | null;
  beds?: GardenBed[] | null;
  tasks?: Task[] | null;
  journal?: JournalEntry[] | null;
}): OnboardingProgressSummary {
  const settings = params.settings ?? null;
  const beds = Array.isArray(params.beds) ? params.beds : [];
  const tasks = Array.isArray(params.tasks) ? params.tasks : [];
  const journal = Array.isArray(params.journal) ? params.journal : [];

  const locationConfigured = Boolean(
    settings &&
      typeof settings.locationName === 'string' &&
      settings.locationName.trim().length > 0 &&
      typeof settings.springFrostDate === 'string' &&
      settings.springFrostDate.trim().length > 0
  );

  const hasGardenBed = beds.length > 0;
  const hasPlantings = beds.some((b) => Array.isArray(b.plantings) && b.plantings.length > 0);
  const hasActivity = hasPlantings || tasks.length > 0 || journal.length > 0;

  const milestones: OnboardingMilestone[] = [
    {
      id: 'location',
      completed: locationConfigured,
      titleEt: 'Kontrolli oma aia asukohta',
      titleEn: 'Confirm your garden location',
      descriptionEt: 'Nii arvutab KÜLV sinu kodukoha öökülmad ja sobivad külviajad.',
      descriptionEn: 'Sets your local frost dates and sowing windows automatically.',
      actionEt: 'Ava seaded',
      actionEn: 'Open Settings'
    },
    {
      id: 'bed',
      completed: hasGardenBed,
      titleEt: 'Vaata või lisa esimene peenar',
      titleEn: 'Plan your first garden bed',
      descriptionEt: 'Paiguta peenar aiaplaanile ja vali sinna sobivad taimed.',
      descriptionEn: 'Place a bed on your yard map and pick what grows there.',
      actionEt: 'Ava aiaplaan',
      actionEn: 'Open Garden'
    },
    {
      id: 'activity',
      completed: hasActivity,
      titleEt: 'Lisa esimene aiatöö või märge',
      titleEn: 'Add your first task or note',
      descriptionEt: 'Pane kirja üks väike samm — näiteks külv, kastmine või esimene tärkamine.',
      descriptionEn: 'Record one small step — like sowing, watering, or your first sprout.',
      actionEt: 'Lisa ülesanne',
      actionEn: 'Add Task'
    }
  ];

  const completedCount = milestones.filter((m) => m.completed).length;

  return {
    milestones,
    completedCount,
    totalCount: milestones.length,
    isAllComplete: completedCount === milestones.length
  };
}
