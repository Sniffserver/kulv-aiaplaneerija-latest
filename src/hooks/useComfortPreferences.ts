import { useState, useEffect } from 'react';
import {
  ComfortPreferences,
  COMFORT_PREFS_EVENT,
  loadComfortPreferences
} from '../logic/comfortPreferences';

/**
 * Subscribes a component to KÜLV's global ADHD-friendly comfort preferences
 * (Calm Focus Mode, Easy-Read Mode, Reduced Motion) persisted per device.
 */
export function useComfortPreferences(): ComfortPreferences {
  const [prefs, setPrefs] = useState<ComfortPreferences>(() => loadComfortPreferences());

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleChange = (event: Event) => {
      const detail = (event as CustomEvent<ComfortPreferences>).detail;
      setPrefs(detail ?? loadComfortPreferences());
    };
    window.addEventListener(COMFORT_PREFS_EVENT, handleChange);
    return () => window.removeEventListener(COMFORT_PREFS_EVENT, handleChange);
  }, []);

  return prefs;
}
