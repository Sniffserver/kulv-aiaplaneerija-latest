import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import { useAuth } from './AuthContext';
import { useGarden } from './GardenContext';
import { useYardStore } from '../stores/yardStore';
import { useCropRotationStore } from '../stores/cropRotationStore';
import { useSeedInventoryStore } from '../stores/seedInventoryStore';
import { useSoilCareStore } from '../stores/soilCareStore';
import { replaceGardenState } from '../services/gardenState';
import {
  computeGardenSyncFingerprint,
  fetchCloudGarden,
  pushGardenToCloud,
  type CloudExistingIndex
} from '../services/cloudSyncService';
import { testConnection } from '../lib/firebase';
import {
  fetchCloudClinicUsage,
  fetchCloudSubscription,
  getCurrentUtcMonthKey,
  isValidOrderReferenceFormat,
  recordCloudClinicDiagnosis
} from '../services/cloudEntitlementService';
import {
  clearStoredVerifiedPlan,
  fetchServerSubscription,
  loadStoredVerifiedPlan,
  saveStoredVerifiedPlan,
  syncSubscriptionWithServer,
  verifyCheckoutOrder,
  verifyEntitlementTokenWithServer,
  type StoredVerifiedPlan
} from '../services/billingClient';
import type { GardenBackup } from '../types';
import type { EntitlementVerificationResponse, PaidBillingPlanId } from '../types/billing';
import type { PlantClinicQuotaSnapshot } from '../types/plantDiagnosis';
import { normalizeEstonianCounty } from '../logic/estonianRegions';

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
  photosCount?: number;
  seedPacketsCount?: number;
  rotationRecordsCount?: number;
  soilRecordsCount?: number;
  updatedAtIso: string | null;
}

export interface RestoreOrderResult {
  ok: boolean;
  message: string;
  planId?: PaidBillingPlanId;
  cloudSynced?: boolean;
}

export type CloudCheckOutcome = 'up_to_date' | 'needs_choice' | 'pushed' | 'offline' | 'error';

export interface CloudSyncContextValue {
  status: CloudSyncStatus;
  lastSyncedAt: string | null;
  syncError: string | null;
  cloudSummary: CloudGardenSummary | null;
  cloudPlanSynced: boolean;
  cloudClinicUsed: number | null;
  cloudClinicMonthKey: string | null;
  entitlementsRevision: number;
  hasPendingLocalChanges: boolean;
  syncNow: () => Promise<void>;
  checkCloudUpdates: () => Promise<CloudCheckOutcome>;
  chooseUploadLocal: () => Promise<void>;
  chooseLoadCloud: () => Promise<void>;
  syncVerifiedPlanToCloud: (plan: StoredVerifiedPlan) => Promise<boolean>;
  restoreOrderReference: (rawReference: string) => Promise<RestoreOrderResult>;
  recordClinicUsageToCloud: (snapshot: PlantClinicQuotaSnapshot) => Promise<void>;
}

const DEFAULT_CLOUD_SYNC: CloudSyncContextValue = {
  status: 'guest',
  lastSyncedAt: null,
  syncError: null,
  cloudSummary: null,
  cloudPlanSynced: false,
  cloudClinicUsed: null,
  cloudClinicMonthKey: null,
  entitlementsRevision: 0,
  hasPendingLocalChanges: false,
  syncNow: async () => {},
  checkCloudUpdates: async () => 'up_to_date',
  chooseUploadLocal: async () => {},
  chooseLoadCloud: async () => {},
  syncVerifiedPlanToCloud: async () => false,
  restoreOrderReference: async () => ({ ok: false, message: 'Unavailable' }),
  recordClinicUsageToCloud: async () => {}
};

const CloudSyncContext = createContext<CloudSyncContextValue>(DEFAULT_CLOUD_SYNC);

const AUTO_SYNC_DEBOUNCE_MS = 2200;
const AUTO_RETRY_DELAYS_MS = [5000, 15000, 30000] as const;

export const CloudSyncProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, authReady, isAvailable } = useAuth();
  const { settings, beds, journal, tasks, growingCycles, plants, microclimateProfile, language, isHydrated } =
    useGarden();
  const yardPlan = useYardStore((state) => state.plan);
  const soilCareUpdatedAt = useSoilCareStore((state) => state.updatedAt);
  const seedPackets = useSeedInventoryStore((state) => state.packets);
  const seedShoppingChecks = useSeedInventoryStore((state) => state.shoppingChecks);
  const seedCustomItems = useSeedInventoryStore((state) => state.customItems);
  const seedPreferredStore = useSeedInventoryStore((state) => state.preferredEstonianStore);
  const rotationYear = useCropRotationStore((state) => state.selectedYear);
  const rotationRegion = useCropRotationStore((state) => state.selectedRegion);
  const rotationProtection = useCropRotationStore((state) => state.defaultProtection);
  const rotationSlots = useCropRotationStore((state) => state.successionSlots);
  const rotationHistory = useCropRotationStore((state) => state.historyRecords);

  const [status, setStatus] = useState<CloudSyncStatus>('guest');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [cloudSummary, setCloudSummary] = useState<CloudGardenSummary | null>(null);
  const [cloudPlanSynced, setCloudPlanSynced] = useState<boolean>(false);
  const [cloudClinicUsed, setCloudClinicUsed] = useState<number | null>(null);
  const [cloudClinicMonthKey, setCloudClinicMonthKey] = useState<string | null>(null);
  const [entitlementsRevision, setEntitlementsRevision] = useState<number>(0);
  const [hasPendingLocalChanges, setHasPendingLocalChanges] = useState<boolean>(false);

  const existingIndexRef = useRef<CloudExistingIndex | undefined>(undefined);
  const pendingCloudBackupRef = useRef<GardenBackup | null>(null);
  const lastSyncedFingerprintRef = useRef<string | null>(null);
  const initializedUidRef = useRef<string | null>(null);
  const lastSignedInUidRef = useRef<string | null>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoRetryCountRef = useRef(0);
  const hasTestedConnectionRef = useRef(false);
  const isPushingRef = useRef(false);
  const pendingResyncAfterPushRef = useRef(false);
  const statusRef = useRef<CloudSyncStatus>(status);
  statusRef.current = status;

  const clearRetryTimer = useCallback(() => {
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!isAvailable || hasTestedConnectionRef.current) return;
    hasTestedConnectionRef.current = true;
    void testConnection();
  }, [isAvailable]);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      clearRetryTimer();
    };
  }, [clearRetryTimer]);
  const normalizedWeatherRegion = useMemo(
    () => normalizeEstonianCounty(settings.locationName),
    [settings.locationName]
  );
  const weatherRegionRef = useRef<string | null>(normalizedWeatherRegion);
  weatherRegionRef.current = normalizedWeatherRegion;
  const lastSyncedRegionRef = useRef<string | null>(null);

  const buildCurrentBackup = useCallback((): GardenBackup => {
    const currentYardPlan = useYardStore.getState().plan;
    const cropRotation = useCropRotationStore.getState().getRotationSnapshot();
    const seedInventory = useSeedInventoryStore.getState().getSeedInventorySnapshot();
    const soilCare = useSoilCareStore.getState().getSoilCareSnapshot();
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
      seedInventory,
      soilCare,
      growingCycles
    };
  }, [settings, beds, journal, tasks, growingCycles, plants, microclimateProfile]);

  const executePush = useCallback(
    async (force = false) => {
      if (!user || !isAvailable) return;
      if (isPushingRef.current) {
        pendingResyncAfterPushRef.current = true;
        return;
      }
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
        setHasPendingLocalChanges(false);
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
        autoRetryCountRef.current = 0;
        clearRetryTimer();
        const latestFingerprint = computeGardenSyncFingerprint(buildCurrentBackup());
        if (latestFingerprint !== fingerprint) {
          pendingResyncAfterPushRef.current = true;
          setHasPendingLocalChanges(true);
        } else {
          setHasPendingLocalChanges(false);
        }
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
          const attempt = autoRetryCountRef.current;
          if (attempt < AUTO_RETRY_DELAYS_MS.length) {
            const delayMs = AUTO_RETRY_DELAYS_MS[attempt];
            autoRetryCountRef.current = attempt + 1;
            clearRetryTimer();
            retryTimerRef.current = setTimeout(() => {
              retryTimerRef.current = null;
              if (
                statusRef.current === 'error' &&
                (typeof navigator === 'undefined' || navigator.onLine !== false)
              ) {
                void executePush(false);
              }
            }, delayMs);
          }
        }
      } finally {
        isPushingRef.current = false;
        if (pendingResyncAfterPushRef.current) {
          pendingResyncAfterPushRef.current = false;
          if (debounceTimerRef.current) {
            clearTimeout(debounceTimerRef.current);
          }
          debounceTimerRef.current = setTimeout(() => {
            void executePush(false);
          }, AUTO_SYNC_DEBOUNCE_MS);
        }
      }
    },
    [user, isAvailable, buildCurrentBackup, clearRetryTimer, language]
  );

  // Handshake when user signs in or signs out (gated on IndexedDB hydration)
  useEffect(() => {
    if (!authReady || !isHydrated) return;

    if (!user || !isAvailable) {
      if (lastSignedInUidRef.current && !user) {
        clearStoredVerifiedPlan();
        setEntitlementsRevision((prev) => prev + 1);
      }
      lastSignedInUidRef.current = null;
      initializedUidRef.current = null;
      existingIndexRef.current = undefined;
      pendingCloudBackupRef.current = null;
      lastSyncedFingerprintRef.current = null;
      autoRetryCountRef.current = 0;
      clearRetryTimer();
      setCloudSummary(null);
      setSyncError(null);
      setLastSyncedAt(null);
      setCloudPlanSynced(false);
      setCloudClinicUsed(null);
      setCloudClinicMonthKey(null);
      setHasPendingLocalChanges(false);
      setStatus('guest');
      return;
    }

    if (initializedUidRef.current === user.uid) return;
    initializedUidRef.current = user.uid;
    lastSignedInUidRef.current = user.uid;

    let cancelled = false;
    const controller = new AbortController();

    const syncEntitlementsOnSignIn = async () => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

      const currentMonthKey = getCurrentUtcMonthKey();
      const currentRegion = weatherRegionRef.current;
      if (currentRegion) {
        lastSyncedRegionRef.current = `${user.uid}:${currentRegion}`;
      }
      const [serverSub, firestoreSub, cloudUsage] = await Promise.all([
        fetchServerSubscription(controller.signal, currentRegion).catch((err) => {
          console.warn('[KÜLV] Server subscription read failed:', err);
          return null;
        }),
        fetchCloudSubscription(user.uid).catch((err) => {
          console.warn('[KÜLV] Cloud subscription read failed:', err);
          return null;
        }),
        fetchCloudClinicUsage(user.uid, currentMonthKey).catch((err) => {
          console.warn('[KÜLV] Cloud Plant Clinic usage read failed:', err);
          return null;
        })
      ]);
      const cloudSub = serverSub ?? firestoreSub;

      if (cancelled) return;

      if (cloudUsage) {
        setCloudClinicUsed(cloudUsage.usedCount);
        setCloudClinicMonthKey(cloudUsage.monthKey);
      } else {
        setCloudClinicUsed(0);
        setCloudClinicMonthKey(currentMonthKey);
      }

      if (cloudSub) {
        const verified: EntitlementVerificationResponse = await verifyEntitlementTokenWithServer(
          cloudSub.entitlementToken,
          controller.signal
        ).catch((): EntitlementVerificationResponse => ({ valid: false }));

        if (cancelled) return;

        if (verified.valid && verified.planId && verified.merchantReference) {
          saveStoredVerifiedPlan({
            planId: verified.planId,
            merchantReference: verified.merchantReference,
            expiresAt: verified.expiresAt ?? cloudSub.expiresAt,
            verifiedAt: new Date().toISOString(),
            entitlementToken: cloudSub.entitlementToken,
            provider: cloudSub.provider,
            receipt: cloudSub.receipt
          });
          setCloudPlanSynced(true);
          setEntitlementsRevision((prev) => prev + 1);
          return;
        }
      }

      // If no valid cloud subscription yet, seamlessly back up any server-signed local Pro plan
      const localPlan = loadStoredVerifiedPlan();
      if (localPlan?.entitlementToken && user.emailVerified) {
        const verifiedLocal: EntitlementVerificationResponse = await verifyEntitlementTokenWithServer(
          localPlan.entitlementToken,
          controller.signal
        ).catch((): EntitlementVerificationResponse => ({ valid: false }));

        if (cancelled) return;

        if (verifiedLocal.valid) {
          const uploaded = await syncSubscriptionWithServer(
            localPlan.entitlementToken,
            controller.signal,
            weatherRegionRef.current
          ).catch((err) => {
            console.warn('[KÜLV] Cloud subscription upload failed:', err);
            return false;
          });
          if (!cancelled && uploaded) {
            setCloudPlanSynced(true);
            setEntitlementsRevision((prev) => prev + 1);
          }
        } else if (
          verifiedLocal.reason === 'TOKEN_UID_MISMATCH' ||
          verifiedLocal.reason === 'ORDER_REVOKED'
        ) {
          clearStoredVerifiedPlan();
          setEntitlementsRevision((prev) => prev + 1);
        }
      }
    };

    const runHandshake = async () => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setStatus('offline');
        return;
      }

      setStatus('checking');
      setSyncError(null);

      // Kick off subscription & monthly AI Clinic usage sync alongside garden handshake
      void syncEntitlementsOnSignIn();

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
          setHasPendingLocalChanges(false);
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
          photosCount: result.counts.photos ?? 0,
          seedPacketsCount: result.counts.seedPackets ?? 0,
          rotationRecordsCount: result.counts.rotationRecords ?? 0,
          soilRecordsCount: result.counts.soilRecords ?? 0,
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
      controller.abort();
    };
  }, [authReady, isHydrated, user, isAvailable, buildCurrentBackup, clearRetryTimer, executePush, language]);

  // Keep user's Estonian county synced in Cloud SQL when weather location changes while signed in
  useEffect(() => {
    if (!authReady || !isHydrated || !user || !isAvailable || !normalizedWeatherRegion) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    const regionKey = `${user.uid}:${normalizedWeatherRegion}`;
    if (lastSyncedRegionRef.current === regionKey) return;
    lastSyncedRegionRef.current = regionKey;

    const controller = new AbortController();
    void fetchServerSubscription(controller.signal, normalizedWeatherRegion).catch(() => {
      // Non-blocking regional attribution sync
    });
    return () => controller.abort();
  }, [authReady, isHydrated, user, isAvailable, normalizedWeatherRegion]);

  // Debounced automatic push when ANY garden store changes (defer heavy fingerprinting until user pauses)
  useEffect(() => {
    if (!user || !isAvailable || !isHydrated) return;
    if (!lastSyncedFingerprintRef.current) return;
    const currentStatus = statusRef.current;
    if (
      currentStatus === 'checking' ||
      currentStatus === 'needs_choice' ||
      currentStatus === 'guest'
    ) {
      return;
    }

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(() => {
      debounceTimerRef.current = null;
      const latestStatus = statusRef.current;
      if (
        latestStatus === 'checking' ||
        latestStatus === 'needs_choice' ||
        latestStatus === 'guest'
      ) {
        return;
      }

      const backup = buildCurrentBackup();
      const fingerprint = computeGardenSyncFingerprint(backup);
      if (fingerprint === lastSyncedFingerprintRef.current) {
        setHasPendingLocalChanges(false);
        return;
      }

      setHasPendingLocalChanges(true);

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        if (latestStatus !== 'offline') {
          setStatus('offline');
        }
        return;
      }

      if (latestStatus === 'error') {
        autoRetryCountRef.current = 0;
        clearRetryTimer();
      }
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
    isHydrated,
    settings,
    beds,
    journal,
    tasks,
    growingCycles,
    plants,
    microclimateProfile,
    yardPlan,
    soilCareUpdatedAt,
    seedPackets,
    seedShoppingChecks,
    seedCustomItems,
    seedPreferredStore,
    rotationYear,
    rotationRegion,
    rotationProtection,
    rotationSlots,
    rotationHistory,
    buildCurrentBackup,
    clearRetryTimer,
    executePush
  ]);

  // Flush automatically when connectivity returns
  useEffect(() => {
    if (typeof window === 'undefined' || !user || !isAvailable) return;

    const handleOnline = () => {
      if (status === 'offline' || status === 'error') {
        autoRetryCountRef.current = 0;
        clearRetryTimer();
        void executePush(false);
      }
    };
    const handleOffline = () => {
      clearRetryTimer();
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
  }, [user, isAvailable, status, clearRetryTimer, executePush]);

  const syncNow = useCallback(async () => {
    if (!user || !isAvailable) return;
    if (status === 'needs_choice') return;
    autoRetryCountRef.current = 0;
    clearRetryTimer();
    await executePush(true);
  }, [user, isAvailable, status, clearRetryTimer, executePush]);

  const checkCloudUpdates = useCallback(async (): Promise<CloudCheckOutcome> => {
    if (!user || !isAvailable) return 'up_to_date';
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setStatus('offline');
      return 'offline';
    }

    setStatus('checking');
    setSyncError(null);

    try {
      const localBackup = buildCurrentBackup();
      const result = await fetchCloudGarden(user.uid, localBackup.journal);
      existingIndexRef.current = result.existing;

      if (!result.exists || !result.backup) {
        await executePush(true);
        return 'pushed';
      }

      const localFp = computeGardenSyncFingerprint(localBackup);
      const cloudFp = computeGardenSyncFingerprint(result.backup);

      if (localFp === cloudFp) {
        lastSyncedFingerprintRef.current = cloudFp;
        setHasPendingLocalChanges(false);
        setLastSyncedAt(result.updatedAtIso || new Date().toISOString());
        setStatus('synced');
        return 'up_to_date';
      }

      pendingCloudBackupRef.current = result.backup;
      setCloudSummary({
        bedsCount: result.counts.beds,
        tasksCount: result.counts.tasks,
        journalCount: result.counts.journal,
        customPlantsCount: result.counts.customPlants,
        photosCount: result.counts.photos ?? 0,
        seedPacketsCount: result.counts.seedPackets ?? 0,
        rotationRecordsCount: result.counts.rotationRecords ?? 0,
        soilRecordsCount: result.counts.soilRecords ?? 0,
        updatedAtIso: result.updatedAtIso
      });
      setStatus('needs_choice');
      return 'needs_choice';
    } catch (err) {
      setStatus('error');
      setSyncError(
        language === 'en'
          ? 'Could not check cloud updates right now. Your local garden remains safely saved.'
          : 'Pilveuuenduste kontroll ebaõnnestus. Sinu kohalikud andmed on turvaliselt alles.'
      );
      console.warn('[KÜLV] Cloud refresh check failed:', err);
      return 'error';
    }
  }, [user, isAvailable, buildCurrentBackup, executePush, language]);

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
      const result = await replaceGardenState(cloudBackup, { source: 'sync-pull', language });
      if (!result.ok) {
        setStatus('error');
        setSyncError(result.error.message);
        return;
      }
      lastSyncedFingerprintRef.current = computeGardenSyncFingerprint(cloudBackup);
      setHasPendingLocalChanges(false);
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

  const syncVerifiedPlanToCloud = useCallback(
    async (plan: StoredVerifiedPlan): Promise<boolean> => {
      saveStoredVerifiedPlan(plan);
      setEntitlementsRevision((prev) => prev + 1);

      if (!user || !isAvailable || !user.emailVerified || !plan.entitlementToken) {
        return false;
      }

      try {
        const saved = await syncSubscriptionWithServer(
          plan.entitlementToken,
          undefined,
          weatherRegionRef.current
        );
        if (saved) {
          setCloudPlanSynced(true);
        }
        return saved;
      } catch (err) {
        console.warn('[KÜLV] Failed to sync Pro plan to cloud:', err);
        return false;
      }
    },
    [user, isAvailable]
  );

  const restoreOrderReference = useCallback(
    async (rawReference: string): Promise<RestoreOrderResult> => {
      const normalized = rawReference.trim().toUpperCase();
      if (!isValidOrderReferenceFormat(normalized)) {
        return {
          ok: false,
          message:
            language === 'en'
              ? 'Enter a valid KÜLV order reference (e.g. KULV-2026-ABCD12).'
              : 'Sisesta kehtiv KÜLV tellimuskood (nt KULV-2026-ABCD12).'
        };
      }

      try {
        const order = await verifyCheckoutOrder(normalized);
        if (order.status !== 'paid') {
          return {
            ok: false,
            message:
              language === 'en'
                ? `Order ${normalized} is not paid yet (status: ${order.status}).`
                : `Tellimus ${normalized} ei ole veel tasutud (staatus: ${order.status}).`
          };
        }

        const vatRatePercent = order.vatRatePercent ?? 24;
        const netCents =
          typeof order.netCents === 'number'
            ? order.netCents
            : Math.round(order.amountCents / (1 + vatRatePercent / 100));
        const vatCents =
          typeof order.vatCents === 'number' ? order.vatCents : order.amountCents - netCents;

        const planRecord: StoredVerifiedPlan = {
          planId: order.planId,
          merchantReference: order.merchantReference,
          expiresAt: order.expiresAt,
          verifiedAt: new Date().toISOString(),
          entitlementToken: order.entitlementToken,
          provider: order.provider === 'makecommerce' ? 'makecommerce' : 'montonio',
          receipt: {
            amountCents: order.amountCents,
            originalCents: order.originalCents,
            discountCents: order.discountCents,
            netCents,
            vatCents,
            vatRatePercent,
            paymentMethod: order.paymentMethod,
            referralCode: order.referralCode,
            issuedAt: order.issuedAt ?? order.updatedAt
          }
        };

        const synced = await syncVerifiedPlanToCloud(planRecord);
        return {
          ok: true,
          planId: order.planId,
          cloudSynced: synced,
          message: synced
            ? language === 'en'
              ? 'KÜLV Pro restored and synced to your Google account.'
              : 'KÜLV Pro pakett taastatud ja sünkroonitud Sinu Google kontoga.'
            : language === 'en'
              ? 'KÜLV Pro restored on this device. Sign in with Google to sync across devices.'
              : 'KÜLV Pro pakett taastatud selles seadmes. Logi Google kontoga sisse, et sünkroonida ka teiste seadmetega.'
        };
      } catch (err: unknown) {
        const fallback =
          language === 'en'
            ? 'Could not find a verified KÜLV Pro payment for this order reference.'
            : 'Selle tellimuskoodiga kinnitatud KÜLV Pro makset ei leitud.';
        return {
          ok: false,
          message: err instanceof Error && err.message ? err.message : fallback
        };
      }
    },
    [language, syncVerifiedPlanToCloud]
  );

  const recordClinicUsageToCloud = useCallback(
    async (snapshot: PlantClinicQuotaSnapshot): Promise<void> => {
      setCloudClinicUsed((prev) => Math.max(prev ?? 0, snapshot.used));
      setCloudClinicMonthKey(snapshot.monthKey);

      if (!user || !isAvailable || !user.emailVerified) return;

      try {
        const recorded = await recordCloudClinicDiagnosis(
          user.uid,
          { displayName: user.displayName, email: user.email },
          snapshot
        );
        if (typeof recorded === 'number') {
          setCloudClinicUsed((prev) => Math.max(prev ?? 0, recorded));
        }
      } catch (err) {
        console.warn('[KÜLV] Failed to persist Plant Clinic quota to Firestore:', err);
      }
    },
    [user, isAvailable]
  );

  const contextValue = useMemo<CloudSyncContextValue>(
    () => ({
      status,
      lastSyncedAt,
      syncError,
      cloudSummary,
      cloudPlanSynced,
      cloudClinicUsed,
      cloudClinicMonthKey,
      entitlementsRevision,
      hasPendingLocalChanges,
      syncNow,
      checkCloudUpdates,
      chooseUploadLocal,
      chooseLoadCloud,
      syncVerifiedPlanToCloud,
      restoreOrderReference,
      recordClinicUsageToCloud
    }),
    [
      status,
      lastSyncedAt,
      syncError,
      cloudSummary,
      cloudPlanSynced,
      cloudClinicUsed,
      cloudClinicMonthKey,
      entitlementsRevision,
      hasPendingLocalChanges,
      syncNow,
      checkCloudUpdates,
      chooseUploadLocal,
      chooseLoadCloud,
      syncVerifiedPlanToCloud,
      restoreOrderReference,
      recordClinicUsageToCloud
    ]
  );

  return <CloudSyncContext.Provider value={contextValue}>{children}</CloudSyncContext.Provider>;
};

export function useCloudSync(): CloudSyncContextValue {
  return useContext(CloudSyncContext);
}
