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
      titleEt: 'Määra aia asukoht ja öökülma kuupäevad',
      titleEn: 'Confirm garden location & frost dates',
      descriptionEt: 'Päikese liikumine, öökülmaoht ja külviajad kohanduvad sinu piirkonnaga.',
      descriptionEn: 'Aligns solar timing, frost windows, and sowing dates with your coordinates.',
      actionEt: 'Ava seaded',
      actionEn: 'Open Settings'
    },
    {
      id: 'bed',
      completed: hasGardenBed,
      titleEt: 'Planeeri esimene peenar aiajoonisel',
      titleEn: 'Plan your first garden bed',
      descriptionEt: 'Lisa peenar, vali ruudustiku- või vabapaigutus ning vaata vahekaugusi.',
      descriptionEn: 'Add a bed, pick grid or free placement, and inspect plant spacing.',
      actionEt: 'Ava aiajoonis',
      actionEn: 'Open Garden'
    },
    {
      id: 'activity',
      completed: hasActivity,
      titleEt: 'Lisa esimene külvitöö või päevikumärge',
      titleEn: 'Log your first sowing task or field note',
      descriptionEt: 'Hoia hooaja meelespead, idanemise tähelepanekud ja saak ühes kohas.',
      descriptionEn: 'Keep seasonal reminders, sprout observations, and harvests in one notebook.',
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
