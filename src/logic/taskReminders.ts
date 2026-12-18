export const TASK_REMINDER_QUICK_TIMES = ['08:00', '19:00'] as const;

export type TaskNotificationPermissionState = 'granted' | 'denied' | 'default' | 'unsupported';

export function isValidReminderTime(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value.trim());
}

export function getNotificationPermissionState(): TaskNotificationPermissionState {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  const perm = Notification.permission;
  if (perm === 'granted' || perm === 'denied' || perm === 'default') {
    return perm;
  }
  return 'unsupported';
}

/**
 * Contextually requests browser notification permission ONLY when the user
 * explicitly activates "Tuleta mulle seda tööd meelde" on a task.
 * Never called on app launch or passively in effects.
 */
export async function requestContextualTaskNotificationPermission(): Promise<TaskNotificationPermissionState> {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  if (Notification.permission === 'granted' || Notification.permission === 'denied') {
    return Notification.permission;
  }
  if (typeof Notification.requestPermission !== 'function') {
    return 'unsupported';
  }
  try {
    const result = await Notification.requestPermission();
    if (result === 'granted' || result === 'denied' || result === 'default') {
      return result;
    }
    return 'default';
  } catch {
    return 'denied';
  }
}

export function formatEstonianTaskDate(isoDate: string, language: 'et' | 'en'): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return isoDate;
  const [, year, month, day] = match;
  if (language === 'en') {
    return `${year}-${month}-${day}`;
  }
  return `${day}.${month}.${year}`;
}
