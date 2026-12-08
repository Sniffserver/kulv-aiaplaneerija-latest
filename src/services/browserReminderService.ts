/**
 * Device-local Browser Reminder Alerts engine for KÜLV.
 * Uses the standard Web Notification API + active Service Worker registration
 * fallback, with explicit click-only permission prompts, daily deduplication,
 * and automatic in-app alert banner fallback when notifications are unavailable.
 */

export type FrostAlertThresholdC = 2 | 0 | -2;
export type SowingLeadDays = 3 | 7;
export type BrowserNotificationPermissionState =
  | 'granted'
  | 'denied'
  | 'default'
  | 'unsupported';

export interface BrowserReminderPrefs {
  enabled: boolean;
  frostAlertsEnabled: boolean;
  sowingDigestEnabled: boolean;
  frostThresholdC: FrostAlertThresholdC;
  sowingLeadDays: SowingLeadDays;
  dispatchedLog: Record<string, string>;
}

export interface BrowserReminderAlertPayload {
  alertKey: string;
  title: string;
  body: string;
  tag?: string;
}

export interface BrowserReminderDispatchResult {
  deliveredVia: 'service_worker' | 'notification' | 'in_app_fallback' | 'deduplicated';
  title: string;
  body: string;
}

const STORAGE_KEY = 'kulv_browser_reminders_v1';
const LOG_RETENTION_DAYS = 14;

export const DEFAULT_BROWSER_REMINDER_PREFS: BrowserReminderPrefs = {
  enabled: false,
  frostAlertsEnabled: true,
  sowingDigestEnabled: true,
  frostThresholdC: 2,
  sowingLeadDays: 7,
  dispatchedLog: {}
};

function isValidThreshold(value: unknown): value is FrostAlertThresholdC {
  return value === 2 || value === 0 || value === -2;
}

function isValidLeadDays(value: unknown): value is SowingLeadDays {
  return value === 3 || value === 7;
}

function parseIsoUtc(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y || 2026, (m || 1) - 1, d || 1);
}

export function pruneDispatchedLog(
  log: Record<string, string>,
  todayIso: string
): Record<string, string> {
  const todayMs = parseIsoUtc(todayIso);
  const cutoffMs = LOG_RETENTION_DAYS * 24 * 60 * 60 * 1000;
  const pruned: Record<string, string> = {};

  for (const [key, dateIso] of Object.entries(log)) {
    if (typeof dateIso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) {
      continue;
    }
    const delta = Math.abs(todayMs - parseIsoUtc(dateIso));
    if (delta <= cutoffMs) {
      pruned[key] = dateIso;
    }
  }
  return pruned;
}

export function loadBrowserReminderPrefs(todayIso?: string): BrowserReminderPrefs {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ...DEFAULT_BROWSER_REMINDER_PREFS, dispatchedLog: {} };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_BROWSER_REMINDER_PREFS, dispatchedLog: {} };
    }
    const parsed = JSON.parse(raw) as Partial<BrowserReminderPrefs>;
    const rawLog =
      parsed.dispatchedLog && typeof parsed.dispatchedLog === 'object'
        ? parsed.dispatchedLog
        : {};
    const cleanedLog = todayIso ? pruneDispatchedLog(rawLog, todayIso) : { ...rawLog };

    return {
      enabled: Boolean(parsed.enabled),
      frostAlertsEnabled:
        parsed.frostAlertsEnabled !== undefined ? Boolean(parsed.frostAlertsEnabled) : true,
      sowingDigestEnabled:
        parsed.sowingDigestEnabled !== undefined ? Boolean(parsed.sowingDigestEnabled) : true,
      frostThresholdC: isValidThreshold(parsed.frostThresholdC) ? parsed.frostThresholdC : 2,
      sowingLeadDays: isValidLeadDays(parsed.sowingLeadDays) ? parsed.sowingLeadDays : 7,
      dispatchedLog: cleanedLog
    };
  } catch {
    return { ...DEFAULT_BROWSER_REMINDER_PREFS, dispatchedLog: {} };
  }
}

export function saveBrowserReminderPrefs(prefs: BrowserReminderPrefs): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function getBrowserNotificationPermission(): BrowserNotificationPermissionState {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  const perm = Notification.permission;
  if (perm === 'granted' || perm === 'denied' || perm === 'default') {
    return perm;
  }
  return 'unsupported';
}

export async function requestBrowserNotificationPermission(): Promise<BrowserNotificationPermissionState> {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  if (Notification.permission === 'granted' || Notification.permission === 'denied') {
    return Notification.permission;
  }
  try {
    const result = await Notification.requestPermission();
    if (result === 'granted' || result === 'denied' || result === 'default') {
      return result;
    }
    return 'unsupported';
  } catch {
    return 'unsupported';
  }
}

export async function dispatchBrowserReminderAlert(
  alert: BrowserReminderAlertPayload,
  options?: {
    force?: boolean;
    todayIso?: string;
    prefs?: BrowserReminderPrefs;
  }
): Promise<{
  result: BrowserReminderDispatchResult;
  updatedPrefs: BrowserReminderPrefs;
}> {
  const todayIso = options?.todayIso || new Date().toISOString().slice(0, 10);
  const currentPrefs = options?.prefs ?? loadBrowserReminderPrefs(todayIso);
  const prunedLog = pruneDispatchedLog(currentPrefs.dispatchedLog, todayIso);

  if (!options?.force && prunedLog[alert.alertKey] === todayIso) {
    return {
      result: {
        deliveredVia: 'deduplicated',
        title: alert.title,
        body: alert.body
      },
      updatedPrefs: { ...currentPrefs, dispatchedLog: prunedLog }
    };
  }

  const nextLog = options?.force
    ? prunedLog
    : { ...prunedLog, [alert.alertKey]: todayIso };
  const updatedPrefs: BrowserReminderPrefs = {
    ...currentPrefs,
    dispatchedLog: nextLog
  };

  if (!options?.force) {
    saveBrowserReminderPrefs(updatedPrefs);
  }

  const permission = getBrowserNotificationPermission();
  if (permission === 'granted') {
    // Prefer active PWA Service Worker notification when available
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg && typeof reg.showNotification === 'function') {
          await reg.showNotification(alert.title, {
            body: alert.body,
            tag: alert.tag || alert.alertKey,
            icon: '/pwa-192x192.png',
            badge: '/pwa-192x192.png'
          });
          return {
            result: {
              deliveredVia: 'service_worker',
              title: alert.title,
              body: alert.body
            },
            updatedPrefs
          };
        }
      } catch {
        // Fall through to window.Notification
      }
    }

    try {
      new Notification(alert.title, {
        body: alert.body,
        tag: alert.tag || alert.alertKey,
        icon: '/pwa-192x192.png'
      });
      return {
        result: {
          deliveredVia: 'notification',
          title: alert.title,
          body: alert.body
        },
        updatedPrefs
      };
    } catch {
      // Fall through to in-app toast fallback
    }
  }

  return {
    result: {
      deliveredVia: 'in_app_fallback',
      title: alert.title,
      body: alert.body
    },
    updatedPrefs
  };
}
