import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState
} from 'react';
import { useAuth } from './AuthContext';
import { useGarden } from './GardenContext';
import { useYardStore } from '../stores/yardStore';
import { useCropRotationStore } from '../stores/cropRotationStore';
import { useSeedInventoryStore } from '../stores/seedInventoryStore';
import { replaceGardenState } from '../services/gardenState';
import {
  computeGardenSyncFingerprint,
  fetchCloudGarden,
  pushGardenToCloud,
  type CloudExistingIndex
} from '../services/cloudSyncService';
import type { GardenBackup } from '../types';

export type CloudSyncStatus =
  | 'guest'
  | 'checking'
  | 'needs_choice'
  | 'syncing'
  | 'synced'
  | 'offline'
  | 'error';

export interface CloudGardenSummary {
  bedsCount: number;
  tasksCount: number;
  journalCount: number;
  customPlantsCount: number;
  updatedAtIso: string | null;
}

export interface CloudSyncContextValue {
  status: CloudSyncStatus;
  lastSyncedAt: string | null;
  syncError: string | null;
  cloudSummary: CloudGardenSummary | null;
  syncNow: () => Promise<void>;
  chooseUploadLocal: () => Promise<void>;
  chooseLoadCloud: () => Promise<void>;
}

const DEFAULT_CLOUD_SYNC: CloudSyncContextValue = {
  status: 'guest',
  lastSyncedAt: null,
  syncError: null,
  cloudSummary: null,
  syncNow: async () => {},
  chooseUploadLocal: async () => {},
  chooseLoadCloud: async () => {}
};

const CloudSyncContext = createContext<CloudSyncContextValue>(DEFAULT_CLOUD_SYNC);

const AUTO_SYNC_DEBOUNCE_MS = 2200;

export const CloudSyncProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, authReady, isAvailable } = useAuth();
  const { settings, beds, journal, tasks, plants, microclimateProfile, language } = useGarden();
  const yardPlan = useYardStore((state) => state.plan);

  const [status, setStatus] = useState<CloudSyncStatus>('guest');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [cloudSummary, setCloudSummary] = useState<CloudGardenSummary | null>(null);

  const existingIndexRef = useRef<CloudExistingIndex | undefined>(undefined);
  const pendingCloudBackupRef = useRef<GardenBackup | null>(null);
  const lastSyncedFingerprintRef = useRef<string | null>(null);
  const initializedUidRef = useRef<string | null>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isPushingRef = useRef(false);

  const buildCurrentBackup = useCallback((): GardenBackup => {
    const currentYardPlan = useYardStore.getState().plan;
    const cropRotation = useCropRotationStore.getState().getRotationSnapshot();
    const seedInventory = useSeedInventoryStore.getState().getSeedInventorySnapshot();
    return {
      version: '2.0.0',
      exportedAt: new Date().toISOString(),
      appName: 'KÜLV – Aia- ja taimekasvatuse planeerija',
      settings,
      beds,
      journal,
      tasks,
      customPlants: plants.filter((p) => p.isCustom),
      yardPlan: currentYardPlan,
      cropRotation,
      microclimateProfile,
      seedInventory
    };
  }, [settings, beds, journal, tasks, plants, microclimateProfile]);

  const executePush = useCallback(
    async (force = false) => {
      if (!user || !isAvailable || isPushingRef.current) return;
      if (!user.emailVerified) {
        setStatus('error');
        setSyncError(
          language === 'en'
            ? 'Please verify your Google account email to enable cloud sync.'
            : 'Pilvesünkroonimiseks peab Google konto e-post olema kinnitatud.'
        );
        return;
      }

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setStatus('offline');
        return;
      }

      const backup = buildCurrentBackup();
      const fingerprint = computeGardenSyncFingerprint(backup);

      if (!force && fingerprint === lastSyncedFingerprintRef.current) {
        setStatus('synced');
        return;
      }

      isPushingRef.current = true;
      setStatus('syncing');
      setSyncError(null);

      try {
        const nextIndex = await pushGardenToCloud(
          user.uid,
          { displayName: user.displayName, email: user.email },
          backup,
          existingIndexRef.current
        );
        existingIndexRef.current = nextIndex;
        lastSyncedFingerprintRef.current = fingerprint;
        setLastSyncedAt(new Date().toISOString());
        setStatus('synced');
      } catch (err) {
        const isOffline =
          typeof navigator !== 'undefined' && navigator.onLine === false;
        if (isOffline) {
          setStatus('offline');
        } else {
          setStatus('error');
          setSyncError(
            language === 'en'
              ? 'Cloud sync paused due to a connection or permission error. Your local garden is safely stored.'
              : 'Pilvesünkroonimine peatus ühenduse või õiguste vea tõttu. Sinu kohalikud andmed on turvaliselt alles.'
          );
          console.warn('[KÜLV] Cloud push failed:', err);
        }
      } finally {
        isPushingRef.current = false;
      }
    },
    [user, isAvailable, buildCurrentBackup, language]
  );

  // Handshake when user signs in or signs out
  useEffect(() => {
    if (!authReady) return;

    if (!user || !isAvailable) {
      initializedUidRef.current = null;
      existingIndexRef.current = undefined;
      pendingCloudBackupRef.current = null;
      lastSyncedFingerprintRef.current = null;
      setCloudSummary(null);
      setSyncError(null);
      setLastSyncedAt(null);
      setStatus('guest');
      return;
    }

    if (initializedUidRef.current === user.uid) return;
    initializedUidRef.current = user.uid;

    let cancelled = false;

    const runHandshake = async () => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setStatus('offline');
        return;
      }

      setStatus('checking');
      setSyncError(null);

      try {
        const localBackup = buildCurrentBackup();
        const result = await fetchCloudGarden(user.uid, localBackup.journal);
        if (cancelled) return;

        existingIndexRef.current = result.existing;

        if (!result.exists || !result.backup) {
          // Brand new cloud account -> seamlessly upload current local garden
          await executePush(true);
          return;
        }

        const localFp = computeGardenSyncFingerprint(localBackup);
        const cloudFp = computeGardenSyncFingerprint(result.backup);

        if (localFp === cloudFp) {
          lastSyncedFingerprintRef.current = cloudFp;
          setLastSyncedAt(result.updatedAtIso || new Date().toISOString());
          setStatus('synced');
          return;
        }

        // Different local and cloud gardens -> let the user choose calmly
        pendingCloudBackupRef.current = result.backup;
        setCloudSummary({
          bedsCount: result.counts.beds,
          tasksCount: result.counts.tasks,
          journalCount: result.counts.journal,
          customPlantsCount: result.counts.customPlants,
          updatedAtIso: result.updatedAtIso
        });
        setStatus('needs_choice');
      } catch (err) {
        if (cancelled) return;
        setStatus('error');
        setSyncError(
          language === 'en'
            ? 'Could not reach cloud storage. Your local garden remains fully editable offline.'
            : 'Pilvemäluga ei õnnestunud ühendust saada. Saad aeda rahulikult võrguühenduseta edasi planeerida.'
        );
        console.warn('[KÜLV] Cloud handshake failed:', err);
      }
    };

    void runHandshake();

    return () => {
      cancelled = true;
    };
  }, [authReady, user, isAvailable, buildCurrentBackup, executePush, language]);

  // Debounced automatic push when garden state changes (only once synced/active)
  useEffect(() => {
    if (!user || !isAvailable) return;
    if (status === 'checking' || status === 'needs_choice' || status === 'guest') return;

    const backup = buildCurrentBackup();
    const fingerprint = computeGardenSyncFingerprint(backup);
    if (fingerprint === lastSyncedFingerprintRef.current) return;

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(() => {
      void executePush(false);
    }, AUTO_SYNC_DEBOUNCE_MS);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
    };
  }, [
    user,
    isAvailable,
    status,
    settings,
    beds,
    journal,
    tasks,
    plants,
    microclimateProfile,
    yardPlan,
    buildCurrentBackup,
    executePush
  ]);

  // Flush automatically when connectivity returns
  useEffect(() => {
    if (typeof window === 'undefined' || !user || !isAvailable) return;

    const handleOnline = () => {
      if (status === 'offline') {
        void executePush(false);
      }
    };
    const handleOffline = () => {
      if (status === 'synced' || status === 'syncing') {
        setStatus('offline');
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [user, isAvailable, status, executePush]);

  const syncNow = useCallback(async () => {
    if (!user || !isAvailable) return;
    if (status === 'needs_choice') return;
    await executePush(true);
  }, [user, isAvailable, status, executePush]);

  const chooseUploadLocal = useCallback(async () => {
    if (!user || !isAvailable) return;
    pendingCloudBackupRef.current = null;
    setCloudSummary(null);
    await executePush(true);
  }, [user, isAvailable, executePush]);

  const chooseLoadCloud = useCallback(async () => {
    if (!user || !isAvailable || !pendingCloudBackupRef.current) return;
    setStatus('syncing');
    setSyncError(null);
    try {
      const cloudBackup = pendingCloudBackupRef.current;
      const result = await replaceGardenState(cloudBackup, { source: 'sync-pull' });
      if (!result.ok) {
        setStatus('error');
        setSyncError(result.error.message);
        return;
      }
      lastSyncedFingerprintRef.current = computeGardenSyncFingerprint(cloudBackup);
      pendingCloudBackupRef.current = null;
      setCloudSummary(null);
      setLastSyncedAt(new Date().toISOString());
      setStatus('synced');
    } catch (err) {
      setStatus('error');
      setSyncError(
        language === 'en'
          ? 'Failed to load cloud garden.'
          : 'Pilveaia laadimine ebaõnnestus.'
      );
      console.warn('[KÜLV] Load cloud garden failed:', err);
    }
  }, [user, isAvailable, language]);

  return (
    <CloudSyncContext.Provider
      value={{
        status,
        lastSyncedAt,
        syncError,
        cloudSummary,
        syncNow,
        chooseUploadLocal,
        chooseLoadCloud
      }}
    >
      {children}
    </CloudSyncContext.Provider>
  );
};

export function useCloudSync(): CloudSyncContextValue {
  return useContext(CloudSyncContext);
}
