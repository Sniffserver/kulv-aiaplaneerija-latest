/**
 * App-wide ADHD-friendly comfort, sensory, and focus preferences for KÜLV.
 * Persisted locally per device so desktop and mobile can each maintain their
 * ideal visual density, typography scale, and motion posture offline.
 */

export type SprintDurationMinutes = 5 | 10 | 15;

export interface ComfortPreferences {
  calmFocusMode: boolean;
  easyReadMode: boolean;
  reducedMotion: boolean;
  defaultSprintMinutes: SprintDurationMinutes;
}

export const COMFORT_PREFS_STORAGE_KEY = 'kulv_comfort_prefs_v1';
export const LEGACY_CALM_FOCUS_KEY = 'kulv_calm_focus_mode';
export const COMFORT_PREFS_EVENT = 'kulv:comfort-prefs-changed';

export const DEFAULT_COMFORT_PREFS: ComfortPreferences = {
  calmFocusMode: false,
  easyReadMode: false,
  reducedMotion: false,
  defaultSprintMinutes: 5
};

function sanitizeSprintMinutes(value: unknown): SprintDurationMinutes {
  if (value === 10 || value === 15) return value;
  return 5;
}

export function loadComfortPreferences(): ComfortPreferences {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_COMFORT_PREFS };
  }

  try {
    const raw = window.localStorage.getItem(COMFORT_PREFS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ComfortPreferences>;
      return {
        calmFocusMode: Boolean(parsed.calmFocusMode),
        easyReadMode: Boolean(parsed.easyReadMode),
        reducedMotion: Boolean(parsed.reducedMotion),
        defaultSprintMinutes: sanitizeSprintMinutes(parsed.defaultSprintMinutes)
      };
    }

    // Smooth migration from previous standalone Calm Focus toggle
    const legacyCalm = window.localStorage.getItem(LEGACY_CALM_FOCUS_KEY) === 'true';
    return {
      ...DEFAULT_COMFORT_PREFS,
      calmFocusMode: legacyCalm
    };
  } catch {
    return { ...DEFAULT_COMFORT_PREFS };
  }
}

export function applyComfortPreferencesToDOM(prefs: ComfortPreferences): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.easyRead = prefs.easyReadMode ? 'true' : 'false';
  root.dataset.reducedMotion = prefs.reducedMotion ? 'true' : 'false';
  root.dataset.calmFocus = prefs.calmFocusMode ? 'true' : 'false';
}

export function saveComfortPreferences(next: ComfortPreferences): ComfortPreferences {
  const sanitized: ComfortPreferences = {
    calmFocusMode: Boolean(next.calmFocusMode),
    easyReadMode: Boolean(next.easyReadMode),
    reducedMotion: Boolean(next.reducedMotion),
    defaultSprintMinutes: sanitizeSprintMinutes(next.defaultSprintMinutes)
  };

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(COMFORT_PREFS_STORAGE_KEY, JSON.stringify(sanitized));
      window.localStorage.setItem(LEGACY_CALM_FOCUS_KEY, sanitized.calmFocusMode ? 'true' : 'false');
    } catch {
      // Ignore storage quota or private browsing restrictions
    }
    applyComfortPreferencesToDOM(sanitized);
    window.dispatchEvent(new CustomEvent(COMFORT_PREFS_EVENT, { detail: sanitized }));
  }

  return sanitized;
}

export function updateComfortPreferences(
  patch: Partial<ComfortPreferences>
): ComfortPreferences {
  const current = loadComfortPreferences();
  return saveComfortPreferences({
    ...current,
    ...patch
  });
}
