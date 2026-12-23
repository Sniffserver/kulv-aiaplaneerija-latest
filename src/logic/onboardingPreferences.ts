import { AppSettings, GardenBed, JournalEntry, Task } from '../types';
import type { EstonianCounty } from './estonianRegions';

export interface OnboardingPreferences {
  checklistDismissed: boolean;
  tourCompleted: boolean;
  locationConfirmed?: boolean;
  confirmedCounty?: EstonianCounty;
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
  tourCompleted: false,
  locationConfirmed: false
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
      locationConfirmed: Boolean(parsed.locationConfirmed),
      confirmedCounty:
        typeof parsed.confirmedCounty === 'string'
          ? (parsed.confirmedCounty as EstonianCounty)
          : undefined,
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

export function markOnboardingLocationConfirmed(
  county?: EstonianCounty,
  current?: OnboardingPreferences
): OnboardingPreferences {
  const base = current ?? loadOnboardingPrefs();
  const next: OnboardingPreferences = {
    ...base,
    locationConfirmed: true,
    confirmedCounty: county ?? base.confirmedCounty
  };
  saveOnboardingPrefs(next);
  return next;
}

export function computeOnboardingMilestones(params: {
  settings?: Partial<AppSettings> | null;
  beds?: GardenBed[] | null;
  tasks?: Task[] | null;
  journal?: JournalEntry[] | null;
  /**
   * When explicitly provided by the app shell / Home screen, prevents the default
   * Tallinn settings from auto-completing Step 1 before the gardener confirms their county.
   */
  locationConfirmed?: boolean;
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
  const locationReady =
    typeof params.locationConfirmed === 'boolean'
      ? params.locationConfirmed && locationConfigured
      : locationConfigured;

  const hasGardenBed = beds.length > 0;
  const hasActivity = tasks.length > 0 || journal.length > 0;

  const milestones: OnboardingMilestone[] = [
    {
      id: 'location',
      completed: locationReady,
      titleEt: 'Kinnita oma aia maakond',
      titleEn: 'Confirm your garden county',
      descriptionEt: 'Nii arvutab KÜLV sinu kodukoha öökülmad ja sobivad külviajad.',
      descriptionEn: 'Sets your local frost dates and sowing windows automatically.',
      actionEt: 'Vali maakond',
      actionEn: 'Set county'
    },
    {
      id: 'bed',
      completed: hasGardenBed,
      titleEt: 'Loo esimene peenar',
      titleEn: 'Create your first bed',
      descriptionEt: 'Paiguta peenar aiaplaanile või alusta Eesti näidispeenraga.',
      descriptionEn: 'Place a bed on your yard map or start with an Estonian template.',
      actionEt: 'Ava aiaplaan',
      actionEn: 'Open Garden'
    },
    {
      id: 'activity',
      completed: hasActivity,
      titleEt: 'Lisa esimene aiatöö või märge',
      titleEn: 'Add your first sowing task',
      descriptionEt: 'Külvitööd luuakse peenra taimedest automaatselt või lisa ise üks samm.',
      descriptionEn: 'Sowing tasks are generated from bed crops or add one custom step.',
      actionEt: 'Lisa aiatöö',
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
