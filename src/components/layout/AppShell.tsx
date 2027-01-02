import React, { useState, useEffect, useCallback, useMemo, useRef, Suspense } from 'react';
import { useGarden } from '../../context/GardenContext';
import { useAuth } from '../../context/AuthContext';
import { useCloudSync } from '../../context/CloudSyncContext';
import type { SettingsTabId } from '../SettingsModal';
import { Plant, ColorPalette } from '../../types';
import { applyPaletteToDOM } from '../../lib/theme';
import { lazyWithRetry } from '../../lib/lazyWithRetry';
import { ScreenErrorBoundary } from '../common/ScreenErrorBoundary';
import { PwaLifecycleBanner } from '../pwa/PwaLifecycleBanner';
import { MobileMoreSheet } from './MobileMoreSheet';
import {
  dismissOnboardingChecklist,
  loadOnboardingPrefs,
  markGuidedTourCompleted,
  markOnboardingLocationConfirmed,
  OnboardingPreferences,
  restoreOnboardingChecklist
} from '../../logic/onboardingPreferences';
import { isUntouchedDefaultDemoState } from '../../logic/firstRunAndDrafts';
import {
  buildFrostTunedStarterTasks,
  buildStarterPresetPlantings
} from '../../logic/starterGardenPresets';
import {
  DEFAULT_GARDEN_TIMEZONE,
  getTodayPartsInTimeZone,
  resolveGardenTimeZone
} from '../../logic/dateTime';
import { INITIAL_BEDS, INITIAL_TASKS } from '../../data/defaultData';
import { DesktopSidebar } from './DesktopSidebar';
import { AppTopBar } from './AppTopBar';
import { MobileBottomNav } from './MobileBottomNav';
import { OrganicPaperGrainOverlay } from '../common/BotanicalOrnaments';
import {
  Home,
  Grid,
  Sprout,
  Calendar,
  BookOpen,
  Newspaper,
  Printer,
  Plus,
  Eye,
  AlertTriangle,
  Compass
} from 'lucide-react';
import { resolveHonestSaveStatus } from '../../logic/saveStatusDisplay';
import {
  applyComfortPreferencesToDOM,
  COMFORT_PREFS_EVENT,
  loadComfortPreferences,
  updateComfortPreferences,
  type ComfortPreferences
} from '../../logic/comfortPreferences';
import {
  buildImportedBedsFromSharedSnapshot,
  parseShareIdFromHash,
  type SharedGardenRecord
} from '../../logic/sharedGardenHelpers';
import { syncSeoMetadata } from '../../lib/seoMetadata';
import {
  ensureTrialStarted,
  getClientEntitlements,
  markLandingSeen,
  shouldShowFirstVisitLanding
} from '../../lib/entitlements';
import { VERIFIED_PLAN_CHANGED_EVENT } from '../../services/billingClient';
import type { LegalTabId } from '../legal/EstonianLegalCenterModal';
import { PrivacyStorageNoticeBar } from '../legal/PrivacyStorageNoticeBar';
import { TrialAndRenewalBanner } from '../monetization/TrialAndRenewalBanner';

// Lazy-loaded screens with automatic retry on transient module load errors
const HomeScreen = lazyWithRetry(() =>
  import('../../screens/HomeScreen').then((m) => ({ default: m.HomeScreen }))
);
const GardenCanvasScreen = lazyWithRetry(() =>
  import('../../screens/GardenCanvasScreen').then((m) => ({ default: m.GardenCanvasScreen }))
);
const PlantsCatalogScreen = lazyWithRetry(() =>
  import('../../screens/PlantsCatalogScreen').then((m) => ({ default: m.PlantsCatalogScreen }))
);
const CalendarScreen = lazyWithRetry(() =>
  import('../../screens/CalendarScreen').then((m) => ({ default: m.CalendarScreen }))
);
const JournalScreen = lazyWithRetry(() =>
  import('../../screens/JournalScreen').then((m) => ({ default: m.JournalScreen }))
);
const BlogScreen = lazyWithRetry(() =>
  import('../../screens/BlogScreen').then((m) => ({ default: m.BlogScreen }))
);

// Lazy-loaded on-demand dialogs with automatic retry on transient module load errors
const AddBedDialog = lazyWithRetry(() =>
  import('../dialogs/AddBedDialog').then((m) => ({ default: m.AddBedDialog }))
);
const AddTaskDialog = lazyWithRetry(() =>
  import('../dialogs/AddTaskDialog').then((m) => ({ default: m.AddTaskDialog }))
);
const AddPlantDialog = lazyWithRetry(() =>
  import('../dialogs/AddPlantDialog').then((m) => ({ default: m.AddPlantDialog }))
);
const AddJournalDialog = lazyWithRetry(() =>
  import('../dialogs/AddJournalDialog').then((m) => ({ default: m.AddJournalDialog }))
);
const PlantDetailDialog = lazyWithRetry(() =>
  import('../dialogs/PlantDetailDialog').then((m) => ({ default: m.PlantDetailDialog }))
);
const SettingsModal = lazyWithRetry(() =>
  import('../SettingsModal').then((m) => ({ default: m.SettingsModal }))
);
const GardenBinderPrintDialog = lazyWithRetry(() =>
  import('../dialogs/GardenBinderPrintDialog').then((m) => ({ default: m.GardenBinderPrintDialog }))
);
const SoilRecipesDialog = lazyWithRetry(() =>
  import('../dialogs/SoilRecipesDialog').then((m) => ({ default: m.SoilRecipesDialog }))
);
const QuickHarvestSheet = lazyWithRetry(() =>
  import('../dialogs/QuickHarvestSheet').then((m) => ({ default: m.QuickHarvestSheet }))
);
const MobileFieldModeSheet = lazyWithRetry(() =>
  import('../dialogs/MobileFieldModeSheet').then((m) => ({ default: m.MobileFieldModeSheet }))
);
const GardenAdvisorDialog = lazyWithRetry(() =>
  import('../dialogs/GardenAdvisorDialog').then((m) => ({ default: m.GardenAdvisorDialog }))
);
const ShareGardenModal = lazyWithRetry(() =>
  import('../garden/ShareGardenModal').then((m) => ({ default: m.ShareGardenModal }))
);
const SharedGardenViewer = lazyWithRetry(() =>
  import('../garden/SharedGardenViewer').then((m) => ({ default: m.SharedGardenViewer }))
);
const PublicLandingPricingScreen = lazyWithRetry(() =>
  import('../../screens/PublicLandingPricingScreen').then((m) => ({
    default: m.PublicLandingPricingScreen
  }))
);
const QuickJumpPalette = lazyWithRetry(() =>
  import('./QuickJumpPalette').then((m) => ({ default: m.QuickJumpPalette }))
);
const GuidedTourModal = lazyWithRetry(() =>
  import('../onboarding/GuidedTourModal').then((m) => ({ default: m.GuidedTourModal }))
);
const EstonianLegalCenterModal = lazyWithRetry(() =>
  import('../legal/EstonianLegalCenterModal').then((m) => ({
    default: m.EstonianLegalCenterModal
  }))
);
const CheckoutReturnBanner = lazyWithRetry(() =>
  import('../monetization/CheckoutReturnBanner').then((m) => ({
    default: m.CheckoutReturnBanner
  }))
);
const HelpFeedbackModal = lazyWithRetry(() =>
  import('../dialogs/HelpFeedbackModal').then((m) => ({
    default: m.HelpFeedbackModal
  }))
);

const KULV_SHELL_APP_VERSION = '1.0.0';

const SCREEN_PREFETCHERS: Partial<Record<NavigationScreen, () => Promise<unknown>>> = {
  home: () => import('../../screens/HomeScreen'),
  garden: () => import('../../screens/GardenCanvasScreen'),
  plants: () => import('../../screens/PlantsCatalogScreen'),
  calendar: () => import('../../screens/CalendarScreen'),
  journal: () => import('../../screens/JournalScreen'),
  blog: () => import('../../screens/BlogScreen')
};

const prefetchedScreens = new Set<NavigationScreen>();

function prefetchScreenChunk(screen: NavigationScreen): void {
  if (prefetchedScreens.has(screen)) return;
  if (typeof navigator !== 'undefined') {
    if (navigator.onLine === false) return;
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (conn?.saveData) return;
  }
  const loader = SCREEN_PREFETCHERS[screen];
  if (!loader) return;
  prefetchedScreens.add(screen);
  void loader().catch(() => {
    prefetchedScreens.delete(screen);
  });
}

function parseCheckoutReturnRef(hash: string): string | null {
  if (!hash.startsWith('#checkout-return')) return null;
  const queryIdx = hash.indexOf('?');
  if (queryIdx === -1) return null;
  const params = new URLSearchParams(hash.slice(queryIdx + 1));
  const ref = params.get('ref')?.trim() ?? '';
  return /^KULV-[A-Z0-9-]{6,48}$/.test(ref) ? ref : null;
}

function parsePublicViewFromHash(hash: string): 'landing' | 'pricing' | null {
  if (hash === '#landing') return 'landing';
  if (hash === '#pricing') return 'pricing';
  return null;
}

const ScreenSkeletonFallback: React.FC<{ label?: string }> = ({ label }) => (
  <div
    role="status"
    aria-live="polite"
    className="flex flex-col items-center justify-center p-12 min-h-[50vh] text-center text-[var(--kulv-text-muted,#5F675A)]"
  >
    <div
      className="w-10 h-10 rounded-full border-2 border-[var(--kulv-border,#C9BFA9)] border-t-[var(--kulv-primary,#4F6B45)] animate-spin mb-3"
      aria-hidden="true"
    />
    <p className="text-sm font-medium m-0">{label || 'Laadin aiavaadet...'}</p>
  </div>
);

export type NavigationScreen = 'home' | 'garden' | 'plants' | 'calendar' | 'journal' | 'blog';

const VALID_SCREENS: NavigationScreen[] = ['home', 'garden', 'plants', 'calendar', 'journal', 'blog'];
const MOBILE_PRIMARY_SCREENS: NavigationScreen[] = ['home', 'garden', 'plants', 'calendar'];

export const AppShell: React.FC = () => {
  const {
    beds,
    plants,
    tasks,
    journal,
    weather,
    soilType,
    microclimateProfile,
    addBed,
    replaceBedPlantings,
    startFreshGarden,
    addTask,
    addTasksBatch,
    toggleTask,
    addPlant,
    addJournalEntry,
    settings,
    updateSettings,
    saveStatus,
    saveState,
    retrySave,
    language,
    setLanguage,
    isDarkMode,
    toggleDarkMode,
    lastUsedBedId,
    t
  } = useGarden();
  const { user, isAvailable: isCloudAvailable } = useAuth();
  const {
    status: cloudStatus,
    entitlementsRevision,
    hasPendingLocalChanges,
    syncError,
    syncNow
  } = useCloudSync();

  const isEn = language === 'en';
  const [showHelpFeedback, setShowHelpFeedback] = useState(false);
  const [sampleGardenMode, setSampleGardenMode] = useState(false);
  const [bedDraftRevision, setBedDraftRevision] = useState(0);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const honestSave = useMemo(
    () =>
      resolveHonestSaveStatus({
        saveStatus,
        saveState,
        isSignedIn: Boolean(user),
        isCloudAvailable,
        cloudStatus,
        hasPendingCloudChanges: hasPendingLocalChanges,
        cloudError: syncError,
        isOnline
      }),
    [
      saveStatus,
      saveState,
      user,
      isCloudAvailable,
      cloudStatus,
      hasPendingLocalChanges,
      syncError,
      isOnline
    ]
  );

  const handleRetrySaveOrSync = useCallback(() => {
    if (saveStatus === 'error' || saveStatus === 'degraded') {
      void retrySave();
    } else if (user && isCloudAvailable) {
      void syncNow();
    }
  }, [saveStatus, retrySave, user, isCloudAvailable, syncNow]);

  const [activeShareId, setActiveShareId] = useState<string | null>(() =>
    typeof window !== 'undefined' ? parseShareIdFromHash(window.location.hash) : null
  );
  const [publicView, setPublicView] = useState<'landing' | 'pricing' | null>(() => {
    if (typeof window === 'undefined') return null;
    const rawHash = window.location.hash;
    const explicitPublic = parsePublicViewFromHash(rawHash);
    if (explicitPublic) return explicitPublic;
    if (parseShareIdFromHash(rawHash) || parseCheckoutReturnRef(rawHash) || rawHash === '#legal' || rawHash === '#field') {
      return null;
    }
    return shouldShowFirstVisitLanding({ hash: rawHash }) ? 'landing' : null;
  });
  const enteredFromFirstVisitLandingRef = useRef<boolean>(
    typeof window !== 'undefined' &&
      !parsePublicViewFromHash(window.location.hash) &&
      !parseShareIdFromHash(window.location.hash) &&
      !parseCheckoutReturnRef(window.location.hash) &&
      window.location.hash !== '#legal' &&
      window.location.hash !== '#field' &&
      shouldShowFirstVisitLanding({ hash: window.location.hash })
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      if (window.sessionStorage.getItem('kulv_fresh_from_landing_v1') === '1') {
        window.sessionStorage.removeItem('kulv_fresh_from_landing_v1');
        if (
          isUntouchedDefaultDemoState({
            beds,
            tasks,
            defaultBedIds: INITIAL_BEDS.map((b) => b.id),
            defaultTaskIds: INITIAL_TASKS.map((t) => t.id)
          })
        ) {
          startFreshGarden();
        }
      }
    } catch {
      // Ignore restricted sessionStorage
    }
    // Only evaluate once upon entering full workspace from landing fast-path
  }, []);
  const [legalModalTab, setLegalModalTab] = useState<LegalTabId | null>(() =>
    typeof window !== 'undefined' && window.location.hash === '#legal' ? 'privacy' : null
  );
  const [checkoutReturnRef, setCheckoutReturnRef] = useState<string | null>(() =>
    typeof window !== 'undefined' ? parseCheckoutReturnRef(window.location.hash) : null
  );
  const [entitlementsTick, setEntitlementsTick] = useState<number>(0);

  const entitlements = useMemo(() => {
    void entitlementsTick;
    void entitlementsRevision;
    return getClientEntitlements();
  }, [entitlementsTick, entitlementsRevision]);
  // Keep entitlements synced when user verifies checkout, restores from cloud, or updates storage in another tab
  useEffect(() => {
    const refresh = () => setEntitlementsTick((n) => n + 1);
    window.addEventListener('storage', refresh);
    window.addEventListener(VERIFIED_PLAN_CHANGED_EVENT, refresh);
    return () => {
      window.removeEventListener('storage', refresh);
      window.removeEventListener(VERIFIED_PLAN_CHANGED_EVENT, refresh);
    };
  }, []);

  const [currentScreen, setCurrentScreen] = useState<NavigationScreen>(() => {
    if (typeof window !== 'undefined') {
      const hash = window.location.hash.replace('#', '') as NavigationScreen;
      if (VALID_SCREENS.includes(hash)) {
        return hash;
      }
    }
    return 'home';
  });

  useEffect(() => {
    if (!publicView && !activeShareId) {
      ensureTrialStarted();
      setEntitlementsTick((n) => n + 1);
    }
  }, [publicView, activeShareId]);

  const navigateTo = useCallback((screen: NavigationScreen) => {
    markLandingSeen();
    ensureTrialStarted();
    setActiveShareId(null);
    setPublicView(null);
    setCurrentScreen(screen);
    if (typeof window !== 'undefined') {
      window.location.hash = `#${screen}`;
      window.requestAnimationFrame(() => {
        document.getElementById('main-content')?.focus({ preventScroll: true });
      });
    }
  }, []);

  const openPublicView = useCallback((view: 'landing' | 'pricing') => {
    setActiveShareId(null);
    setPublicView(view);
    if (typeof window !== 'undefined') {
      window.location.hash = `#${view}`;
    }
  }, []);

  const openSharePreview = useCallback((shareId: string) => {
    setPublicView(null);
    setActiveShareId(shareId);
    if (typeof window !== 'undefined') {
      window.location.hash = `#share=${encodeURIComponent(shareId)}`;
    }
  }, []);

  useEffect(() => {
    const seoKey = legalModalTab ? 'legal' : publicView ? publicView : currentScreen;
    syncSeoMetadata(seoKey, isEn ? 'en' : 'et');
  }, [legalModalTab, publicView, currentScreen, isEn]);

  const currentScreenRef = useRef<NavigationScreen>(currentScreen);
  currentScreenRef.current = currentScreen;

  useEffect(() => {
    if (import.meta.env.MODE === 'test' || typeof window === 'undefined' || publicView !== null) return;
    const warmScreens = () => {
      (['garden', 'plants', 'calendar', 'journal'] as NavigationScreen[]).forEach((s) => {
        if (s !== currentScreenRef.current) prefetchScreenChunk(s);
      });
    };
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(warmScreens, { timeout: 3500 });
      return () => window.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(warmScreens, 1800);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const handleHashChange = () => {
      const rawHash = window.location.hash;

      if (rawHash !== '#field') {
        setFieldModeState((prev) => (prev.isOpen ? { ...prev, isOpen: false } : prev));
      }
      if (rawHash !== '#legal') {
        setLegalModalTab(null);
      }

      const parsedShare = parseShareIdFromHash(rawHash);
      if (parsedShare) {
        setPublicView(null);
        setActiveShareId(parsedShare);
        return;
      }
      setActiveShareId(null);

      const returnRef = parseCheckoutReturnRef(rawHash);
      if (returnRef) {
        setPublicView(null);
        setCheckoutReturnRef(returnRef);
        setCurrentScreen('home');
        return;
      }

      if (rawHash === '#legal') {
        setLegalModalTab('privacy');
        return;
      }

      if (rawHash === '#field') {
        setPublicView(null);
        setFieldModeState({ isOpen: true, initialTab: 'photo', bedId: null });
        return;
      }

      const nextPublic = parsePublicViewFromHash(rawHash);
      if (nextPublic) {
        setPublicView(nextPublic);
        return;
      }

      setPublicView(null);
      const hash = rawHash.replace('#', '') as NavigationScreen;
      if (VALID_SCREENS.includes(hash)) {
        setCurrentScreen(hash);
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Global Alt+1..6 keyboard screen shortcuts and Cmd/Ctrl+K Quick Jump
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setShowQuickJump((prev) => !prev);
        return;
      }

      if (!event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      const idx = Number.parseInt(event.key, 10) - 1;
      if (idx >= 0 && idx < VALID_SCREENS.length) {
        event.preventDefault();
        navigateTo(VALID_SCREENS[idx]);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [navigateTo]);

  // App-wide sensory & focus comfort preferences
  const [comfortPrefs, setComfortPrefs] = useState<ComfortPreferences>(() =>
    loadComfortPreferences()
  );
  const [showQuickJump, setShowQuickJump] = useState(false);

  useEffect(() => {
    applyComfortPreferencesToDOM(comfortPrefs);
  }, [comfortPrefs]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleComfortEvent = () => setComfortPrefs(loadComfortPreferences());
    window.addEventListener(COMFORT_PREFS_EVENT, handleComfortEvent);
    return () => window.removeEventListener(COMFORT_PREFS_EVENT, handleComfortEvent);
  }, []);

  const handleToggleComfortPref = useCallback(
    (key: 'calmFocusMode' | 'easyReadMode' | 'reducedMotion') => {
      const current = loadComfortPreferences();
      const next = updateComfortPreferences({ [key]: !current[key] });
      setComfortPrefs(next);
    },
    []
  );

  // Modals, mobile sheet & onboarding state
  const [showAddBed, setShowAddBed] = useState(false);
  const [showAddTask, setShowAddTask] = useState(false);
  const [bedFocusRequest, setBedFocusRequest] = useState<{
    bedId: string;
    nonce: number;
  } | null>(null);
  const [rotationFocusRequest, setRotationFocusRequest] = useState<{
    bedId?: string;
    nonce: number;
  } | null>(null);
  const [bedPlantFocusRequest, setBedPlantFocusRequest] = useState<{
    bedId?: string;
    plantId: string;
    varietyName?: string;
    seedPacketId?: string;
    nonce: number;
  } | null>(null);
  const [calendarSeedFocusRequest, setCalendarSeedFocusRequest] = useState<{
    tab: 'ledger' | 'vault' | 'schedule';
    nonce: number;
  } | null>(null);
  const [calendarWeeklyFocusRequest, setCalendarWeeklyFocusRequest] = useState<{
    nonce: number;
  } | null>(null);
  const [calendarCareFocusRequest, setCalendarCareFocusRequest] = useState<{
    subTab?: 'watering' | 'orchard' | 'soil';
    nonce: number;
  } | null>(null);

  const openBedInGarden = useCallback(
    (bedId: string) => {
      setBedFocusRequest({ bedId, nonce: Date.now() });
      navigateTo('garden');
    },
    [navigateTo]
  );

  const openGardenRotation = useCallback(
    (bedId?: string) => {
      setRotationFocusRequest({ bedId, nonce: Date.now() });
      navigateTo('garden');
    },
    [navigateTo]
  );

  const openPlantInBed = useCallback(
    (
      plant: Plant,
      bedId?: string,
      varietyMeta?: { varietyName?: string; seedPacketId?: string }
    ) => {
      setSelectedPlantDetail(null);
      navigateTo('garden');
      if (!bedId && beds.length === 0) {
        setShowAddBed(true);
        return;
      }
      setBedPlantFocusRequest({
        bedId: bedId || beds[0]?.id,
        plantId: plant.id,
        ...(varietyMeta?.varietyName ? { varietyName: varietyMeta.varietyName } : {}),
        ...(varietyMeta?.seedPacketId ? { seedPacketId: varietyMeta.seedPacketId } : {}),
        nonce: Date.now()
      });
    },
    [navigateTo, beds]
  );

  const openSeedPlanner = useCallback(
    (tab: 'ledger' | 'vault' | 'schedule' = 'ledger') => {
      setCalendarWeeklyFocusRequest(null);
      setCalendarCareFocusRequest(null);
      setCalendarSeedFocusRequest({ tab, nonce: Date.now() });
      navigateTo('calendar');
    },
    [navigateTo]
  );

  const openWeeklyScheduler = useCallback(() => {
    setCalendarSeedFocusRequest(null);
    setCalendarCareFocusRequest(null);
    setCalendarWeeklyFocusRequest({ nonce: Date.now() });
    navigateTo('calendar');
  }, [navigateTo]);

  const openWateringPlanner = useCallback(
    (subTab?: 'watering' | 'orchard' | 'soil' | unknown) => {
      const safeSubTab: 'watering' | 'orchard' | 'soil' =
        subTab === 'orchard' || subTab === 'soil' ? subTab : 'watering';
      setCalendarSeedFocusRequest(null);
      setCalendarWeeklyFocusRequest(null);
      setCalendarCareFocusRequest({ subTab: safeSubTab, nonce: Date.now() });
      navigateTo('calendar');
    },
    [navigateTo]
  );

  const [journalClinicFocusRequest, setJournalClinicFocusRequest] = useState<{
    nonce: number;
    bedId?: string | null;
    plantId?: string | null;
  } | null>(null);

  const openPlantClinic = useCallback(
    (opts?: { bedId?: string | null; plantId?: string | null }) => {
      setJournalClinicFocusRequest({
        nonce: Date.now(),
        bedId: opts?.bedId ?? null,
        plantId: opts?.plantId ?? null
      });
      navigateTo('journal');
    },
    [navigateTo]
  );
  const [showAddPlant, setShowAddPlant] = useState(false);
  const [showAddJournal, setShowAddJournal] = useState(false);
  const [advisorLaunch, setAdvisorLaunch] = useState<{
    isOpen: boolean;
    initialPrompt?: string | null;
    focusBedId?: string | null;
  }>({ isOpen: false });
  const openGardenAdvisor = useCallback(
    (opts?: { initialPrompt?: string; focusBedId?: string }) => {
      setAdvisorLaunch({
        isOpen: true,
        initialPrompt: opts?.initialPrompt ?? null,
        focusBedId: opts?.focusBedId ?? null
      });
    },
    []
  );
  const [showSoilRecipes, setShowSoilRecipes] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [settingsInitialTab, setSettingsInitialTab] = useState<SettingsTabId>('general');
  const [showBinderDialog, setShowBinderDialog] = useState(false);
  const [binderInitialMode, setBinderInitialMode] = useState<'binder' | 'labels' | 'health'>('binder');
  const [showShareDialog, setShowShareDialog] = useState(false);

  const openBinderMode = useCallback((mode: 'binder' | 'labels' | 'health' = 'binder') => {
    setBinderInitialMode(mode);
    setShowBinderDialog(true);
  }, []);

  const openSettingsTab = useCallback((tab: SettingsTabId = 'general') => {
    setSettingsInitialTab(tab);
    setShowSettings(true);
  }, []);

  const cloudAccountLabel = user
    ? cloudStatus === 'needs_choice'
      ? isEn
        ? 'Sync choice needed'
        : 'Vali pilveaed'
      : cloudStatus === 'syncing'
        ? isEn
          ? 'Syncing...'
          : 'Sünkroonin...'
        : cloudStatus === 'offline'
          ? isEn
            ? 'Offline — queued'
            : 'Võrguta — ootel'
          : user.displayName?.split(' ')[0] || (isEn ? 'Synced' : 'Sünkroonitud')
    : null;
  const [showMoreSheet, setShowMoreSheet] = useState(false);
  const [showGuidedTour, setShowGuidedTour] = useState(false);
  const [quickHarvestState, setQuickHarvestState] = useState<{ isOpen: boolean; bedId: string | null }>({
    isOpen: false,
    bedId: null
  });
  const [fieldModeState, setFieldModeState] = useState<{
    isOpen: boolean;
    initialTab: 'photo' | 'harvest' | 'tasks';
    bedId: string | null;
  }>(() => ({
    isOpen: typeof window !== 'undefined' && window.location.hash === '#field',
    initialTab: 'photo',
    bedId: null
  }));
  const [selectedPlantDetail, setSelectedPlantDetail] = useState<Plant | null>(null);
  const [onboardingPrefs, setOnboardingPrefs] = useState<OnboardingPreferences>(() =>
    loadOnboardingPrefs()
  );

  const openQuickHarvest = useCallback((bedId?: string) => {
    setQuickHarvestState({ isOpen: true, bedId: bedId || null });
  }, []);

  const openFieldMode = useCallback(
    (initialTab: 'photo' | 'harvest' | 'tasks' = 'photo', bedId?: string) => {
      setFieldModeState({ isOpen: true, initialTab, bedId: bedId || null });
    },
    []
  );

  const todayIsoForField = useMemo(
    () => getTodayPartsInTimeZone(resolveGardenTimeZone(weather.timezone || DEFAULT_GARDEN_TIMEZONE)).isoDate,
    [weather.timezone]
  );

  const openFieldTaskCount = useMemo(
    () => tasks.filter((task) => !task.completed && (!task.dueDate || task.dueDate <= todayIsoForField)).length,
    [tasks, todayIsoForField]
  );

  const handleLogBedWatered = useCallback(
    (bed: { id: string; name: string }) => {
      addJournalEntry(
        isEn ? `${bed.name} · Watered` : `${bed.name} · Kastetud`,
        isEn
          ? `Watered "${bed.name}" during Field Mode garden walk.`
          : `Peenar "${bed.name}" kastetud põlluringi ajal.`,
        'observation',
        todayIsoForField,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        {
          bedId: bed.id,
          bedName: bed.name
        }
      );

      for (const task of tasks) {
        if (
          task.category === 'water' &&
          !task.completed &&
          task.bedId === bed.id &&
          (!task.dueDate || task.dueDate <= todayIsoForField)
        ) {
          toggleTask(task.id);
        }
      }
    },
    [addJournalEntry, isEn, todayIsoForField, tasks, toggleTask]
  );

  const isAnyOverlayOpenForFab =
    fieldModeState.isOpen ||
    showMoreSheet ||
    quickHarvestState.isOpen ||
    showSettings ||
    showAddBed ||
    showAddTask ||
    showAddJournal ||
    showAddPlant ||
    legalModalTab !== null ||
    advisorLaunch.isOpen ||
    showQuickJump ||
    showGuidedTour ||
    showSoilRecipes ||
    showBinderDialog ||
    showShareDialog ||
    Boolean(selectedPlantDetail) ||
    showHelpFeedback;

  const handleSaveSettings = (newSettings: {
    palette: ColorPalette;
    location: string;
    lat: number;
    lng: number;
    springFrost: string;
    autumnFrost: string;
    advancedMode?: boolean;
  }) => {
    updateSettings(
      newSettings.location,
      newSettings.lat,
      newSettings.lng,
      newSettings.springFrost,
      newSettings.autumnFrost,
      newSettings.palette,
      undefined,
      undefined,
      newSettings.advancedMode
    );
    applyPaletteToDOM(newSettings.palette);
    if (newSettings.location.trim().length > 0) {
      setOnboardingPrefs((prev) => markOnboardingLocationConfirmed(undefined, prev));
    }
  };

  const navItems: { id: NavigationScreen; label: string; icon: React.ReactNode }[] = [
    { id: 'home', label: t('nav_home'), icon: <Home size={18} aria-hidden="true" /> },
    { id: 'garden', label: t('nav_garden'), icon: <Grid size={18} aria-hidden="true" /> },
    { id: 'plants', label: t('nav_plants'), icon: <Sprout size={18} aria-hidden="true" /> },
    { id: 'calendar', label: t('nav_calendar'), icon: <Calendar size={18} aria-hidden="true" /> },
    { id: 'journal', label: t('nav_journal'), icon: <BookOpen size={18} aria-hidden="true" /> },
    { id: 'blog', label: t('nav_blog'), icon: <Newspaper size={18} aria-hidden="true" /> }
  ];

  const mobileTabs = navItems.filter((item) => MOBILE_PRIMARY_SCREENS.includes(item.id));
  const currentNavItem = navItems.find((item) => item.id === currentScreen) || navItems[0];
  const isMoreActive = showMoreSheet || currentScreen === 'journal' || currentScreen === 'blog';

  // Screen-contextual primary action in the top bar
  const contextualAction: { label: string; icon: React.ReactNode; onClick: () => void } = (() => {
    switch (currentScreen) {
      case 'garden':
        return {
          label: isEn ? 'Add Bed' : 'Lisa peenar',
          icon: <Plus size={16} aria-hidden="true" />,
          onClick: () => setShowAddBed(true)
        };
      case 'plants':
        return {
          label: isEn ? 'Add Plant' : 'Lisa taim',
          icon: <Plus size={16} aria-hidden="true" />,
          onClick: () => setShowAddPlant(true)
        };
      case 'calendar':
        return {
          label: isEn ? 'Print Binder' : 'Prindi aiamapp',
          icon: <Printer size={16} aria-hidden="true" />,
          onClick: () => setShowBinderDialog(true)
        };
      case 'journal':
        return {
          label: isEn ? 'New Note' : 'Uus märge',
          icon: <Plus size={16} aria-hidden="true" />,
          onClick: () => setShowAddJournal(true)
        };
      case 'blog':
        return {
          label: isEn ? 'Plant Library' : 'Taimekataloog',
          icon: <Sprout size={16} aria-hidden="true" />,
          onClick: () => navigateTo('plants')
        };
      case 'home':
      default:
        return {
          label: isEn ? 'Add Task' : 'Lisa ülesanne',
          icon: <Plus size={16} aria-hidden="true" />,
          onClick: () => setShowAddTask(true)
        };
    }
  })();

  if (activeShareId) {
    return (
      <ScreenErrorBoundary
        resetKey={`share-${activeShareId}`}
        language={isEn ? 'en' : 'et'}
        onGoHome={() => navigateTo('home')}
      >
        <Suspense
          fallback={
            <ScreenSkeletonFallback
              label={isEn ? 'Loading shared garden plan...' : 'Laadin jagatud aiaplaani...'}
            />
          }
        >
          <SharedGardenViewer
            shareId={activeShareId}
            language={isEn ? 'en' : 'et'}
            onExitShare={() => navigateTo('home')}
            onImportSharedPlan={(sharedRecord: SharedGardenRecord) => {
              const drafts = buildImportedBedsFromSharedSnapshot(
                sharedRecord,
                plants,
                isEn ? 'en' : 'et'
              );
              let createdCount = 0;
              for (const draft of drafts) {
                const newBedId = addBed(
                  draft.name,
                  draft.type,
                  draft.width,
                  draft.length,
                  draft.coverType,
                  draft.notes
                );
                if (newBedId && draft.plantings.length > 0) {
                  replaceBedPlantings(
                    newBedId,
                    draft.plantings.map((cell) => ({ ...cell, bedId: newBedId })),
                    'grid'
                  );
                }
                createdCount += 1;
              }
              return createdCount;
            }}
          />
        </Suspense>
      </ScreenErrorBoundary>
    );
  }

  if (publicView) {
    return (
      <ScreenErrorBoundary
        resetKey={`public-${publicView}`}
        language={isEn ? 'en' : 'et'}
        onGoHome={() => navigateTo('home')}
      >
        <Suspense
          fallback={
            <ScreenSkeletonFallback
              label={isEn ? 'Loading KÜLV...' : 'Laadin KÜLV avalehte...'}
            />
          }
        >
          <PublicLandingPricingScreen
            language={isEn ? 'en' : 'et'}
            isDarkMode={isDarkMode}
            userEmail={user?.email ?? null}
            locationName={settings.locationName ?? null}
            initialSection={publicView === 'pricing' ? 'pricing' : 'top'}
            onEnterApp={() => {
              if (
                enteredFromFirstVisitLandingRef.current &&
                isUntouchedDefaultDemoState({
                  beds,
                  tasks,
                  defaultBedIds: INITIAL_BEDS.map((b) => b.id),
                  defaultTaskIds: INITIAL_TASKS.map((t) => t.id)
                })
              ) {
                startFreshGarden();
              }
              enteredFromFirstVisitLandingRef.current = false;
              navigateTo('home');
            }}
            onOpenLegal={(tab) => setLegalModalTab(tab)}
            onToggleLanguage={() => setLanguage(language === 'et' ? 'en' : 'et')}
            onToggleDarkMode={toggleDarkMode}
          />
          <PrivacyStorageNoticeBar
            language={isEn ? 'en' : 'et'}
            onOpenLegal={(tab) => setLegalModalTab(tab)}
          />
          {legalModalTab !== null && (
            <EstonianLegalCenterModal
              isOpen={true}
              activeTab={legalModalTab}
              language={isEn ? 'en' : 'et'}
              onSelectTab={(tab) => setLegalModalTab(tab)}
              onClose={() => {
                setLegalModalTab(null);
                if (typeof window !== 'undefined' && window.location.hash === '#legal') {
                  window.history.replaceState(null, '', `#${publicView || currentScreen}`);
                }
              }}
            />
          )}
        </Suspense>
      </ScreenErrorBoundary>
    );
  }

  return (
    <div className="flex flex-row min-h-[100dvh] bg-[var(--kulv-bg,#F7F1E8)] text-[var(--kulv-text,#2A2E24)]">
      {/* Subtle Tactile Herbarium Paper Grain Atmosphere */}
      <OrganicPaperGrainOverlay />

      {/* Keyboard Skip-to-Content Link */}
      <a href="#main-content" data-testid="skip_to_main_link" className="kulv-skip-link">
        {isEn ? 'Skip to main content' : 'Liigu põhisisu juurde'}
      </a>

      {/* Sidebar Navigation (Desktop) */}
      <DesktopSidebar
        isEn={isEn}
        language={language}
        currentScreen={currentScreen}
        navItems={navItems}
        comfortPrefs={comfortPrefs}
        isCloudAvailable={isCloudAvailable}
        cloudStatus={cloudStatus}
        cloudAccountLabel={cloudAccountLabel}
        isSignedIn={Boolean(user)}
        planTier={entitlements.tier}
        trialDaysRemaining={entitlements.trialDaysRemaining}
        honestSave={honestSave}
        isDarkMode={isDarkMode}
        onNavigate={navigateTo}
        onPrefetchScreen={prefetchScreenChunk}
        onToggleComfortPref={handleToggleComfortPref}
        onOpenCloudSync={() => openSettingsTab('data')}
        onOpenPublicView={openPublicView}
        onOpenLegal={() => setLegalModalTab('privacy')}
        onRetrySaveOrSync={handleRetrySaveOrSync}
        onToggleDarkMode={toggleDarkMode}
        onToggleLanguage={() => setLanguage(language === 'et' ? 'en' : 'et')}
      />

      {/* Main View Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-x-clip">
        {/* Contextual Top Bar */}
        <AppTopBar
          isEn={isEn}
          screenLabel={currentNavItem.label}
          locationName={settings.locationName || 'Tallinn, Eesti'}
          settingsLabel={t('action_settings')}
          isCloudAvailable={isCloudAvailable}
          contextualAction={contextualAction}
          onOpenQuickJump={() => setShowQuickJump(true)}
          onOpenBinder={() => setShowBinderDialog(true)}
          onOpenSoilRecipes={() => setShowSoilRecipes(true)}
          onOpenShareGarden={() => setShowShareDialog(true)}
          onOpenHelpFeedback={() => setShowHelpFeedback(true)}
          onOpenSettings={() => openSettingsTab('general')}
        />

        {/* Sample Garden Mode Banner (strictly isolated from user's real garden) */}
        {sampleGardenMode && (
          <div
            role="status"
            data-testid="sample_garden_banner"
            className="px-3 sm:px-4 py-2.5 border-b border-[var(--kulv-primary,#4F6B45)]/40 bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-text,#2A2E24)] flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Eye size={16} className="text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0" aria-hidden="true" />
              <span className="font-semibold">
                {isEn
                  ? 'Sample garden · Preview only — your real garden is untouched.'
                  : 'Näidisaed · Vaaterežiim — muudatusi ei salvestata sinu päris aeda.'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                data-testid="sample_banner_create_first_bed_btn"
                onClick={() => {
                  setSampleGardenMode(false);
                  setShowAddBed(true);
                }}
                className="min-h-[44px] px-3.5 rounded-xl bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold border-none cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              >
                {isEn ? 'Create your first bed' : 'Loo esimene peenar'}
              </button>
              <button
                type="button"
                data-testid="sample_banner_exit_btn"
                onClick={() => setSampleGardenMode(false)}
                className="min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              >
                {isEn ? 'Exit sample garden' : 'Välju näidisaiast'}
              </button>
            </div>
          </div>
        )}

        {/* Critical Save Error or Pending Sync Banner (never hidden inside closed drawer/sidebar) */}
        {(honestSave.key === 'failed' || honestSave.key === 'pending_sync') && (
          <div
            role={honestSave.key === 'failed' ? 'alert' : 'status'}
            data-testid="global_save_status_banner"
            data-save-state={honestSave.key}
            className={`px-3 sm:px-4 py-2 border-b flex flex-wrap items-center justify-between gap-2 text-xs ${
              honestSave.key === 'failed'
                ? 'border-[var(--kulv-danger,#B85C33)]/50 bg-[var(--kulv-accent-soft,#F3D8C2)]/70 text-[var(--kulv-danger-text,#8C1D18)]'
                : 'border-[var(--kulv-warning,#B8761B)]/40 bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-warning-text,#7A4B00)]'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <AlertTriangle size={15} className="shrink-0" aria-hidden="true" />
              <span className="font-semibold">
                {isEn ? honestSave.labelEn : honestSave.labelEt}:{' '}
                <span className="font-normal text-[var(--kulv-text,#2A2E24)]">
                  {isEn ? honestSave.detailEn : honestSave.detailEt}
                </span>
              </span>
            </div>
            {honestSave.canRetry && (
              <button
                type="button"
                data-testid="global_retry_save_btn"
                onClick={handleRetrySaveOrSync}
                className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs font-bold cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              >
                {isEn ? 'Retry now' : 'Proovi uuesti'}
              </button>
            )}
          </div>
        )}

        <PwaLifecycleBanner language={language} />

        {/* Main Content Area with Skip-Link Target, Error Boundary & Suspense */}
        <main id="main-content" tabIndex={-1} className="app-main-content flex-1">
          {checkoutReturnRef ? (
            <Suspense fallback={null}>
              <CheckoutReturnBanner
                merchantReference={checkoutReturnRef}
                language={isEn ? 'en' : 'et'}
                onDismiss={() => setCheckoutReturnRef(null)}
                onPlanVerified={() => setEntitlementsTick((n) => n + 1)}
              />
            </Suspense>
          ) : (
            <TrialAndRenewalBanner
              entitlements={entitlements}
              bedCount={beds.length}
              language={isEn ? 'en' : 'et'}
              onOpenPricing={() => openPublicView('pricing')}
            />
          )}
          <ScreenErrorBoundary
            resetKey={currentScreen}
            language={isEn ? 'en' : 'et'}
            onGoHome={currentScreen !== 'home' ? () => navigateTo('home') : undefined}
          >
            <Suspense
              fallback={
                <ScreenSkeletonFallback label={isEn ? 'Loading view...' : 'Laadin vaadet...'} />
              }
            >
              {currentScreen === 'home' && (
                <HomeScreen
                  onNavigateToGarden={() => navigateTo('garden')}
                  onNavigateToPlants={() => navigateTo('plants')}
                  onNavigateToJournal={() => navigateTo('journal')}
                  onNavigateToCalendar={() => navigateTo('calendar')}
                  onOpenPlantInBed={(plant) => openPlantInBed(plant)}
                  onOpenAddBed={() => {
                    setSampleGardenMode(false);
                    setShowAddBed(true);
                  }}
                  onOpenAddTask={() => setShowAddTask(true)}
                  onOpenAddJournal={() => setShowAddJournal(true)}
                  onOpenQuickHarvest={openQuickHarvest}
                  onOpenFieldMode={() => openFieldMode('photo')}
                  onOpenRotation={openGardenRotation}
                  onOpenSeedPlanner={openSeedPlanner}
                  onOpenWeeklyScheduler={openWeeklyScheduler}
                  onOpenWateringPlanner={openWateringPlanner}
                  onOpenHealthReport={() => openBinderMode('health')}
                  onOpenPlantClinic={() => openPlantClinic()}
                  onAskAdvisor={openGardenAdvisor}
                  onOpenSoilRecipes={() => setShowSoilRecipes(true)}
                  onOpenSettings={() => openSettingsTab('general')}
                  onStartTour={() => setShowGuidedTour(true)}
                  onboardingDismissed={onboardingPrefs.checklistDismissed}
                  onboardingLocationConfirmed={Boolean(onboardingPrefs.locationConfirmed)}
                  onConfirmOnboardingLocation={(county) => {
                    setOnboardingPrefs((prev) => markOnboardingLocationConfirmed(county, prev));
                  }}
                  tourCompleted={onboardingPrefs.tourCompleted}
                  onDismissOnboarding={() => {
                    setOnboardingPrefs((prev) => dismissOnboardingChecklist(prev));
                  }}
                  sampleGardenMode={sampleGardenMode}
                  onEnterSampleGarden={() => setSampleGardenMode(true)}
                  onExitSampleGarden={() => setSampleGardenMode(false)}
                  bedDraftRevision={bedDraftRevision}
                  onBedDraftChanged={() => setBedDraftRevision((n) => n + 1)}
                  hideHeaderAddTaskButton
                />
              )}

              {currentScreen === 'garden' && (
                <GardenCanvasScreen
                  onOpenAddBed={() => {
                    setSampleGardenMode(false);
                    setShowAddBed(true);
                  }}
                  onOpenQuickHarvest={openQuickHarvest}
                  onOpenFieldMode={(bedId) => openFieldMode('photo', bedId)}
                  onOpenBinder={() => openBinderMode('binder')}
                  bedFocusRequest={bedFocusRequest}
                  rotationFocusRequest={rotationFocusRequest}
                  bedPlantFocusRequest={bedPlantFocusRequest}
                  onAskAdvisor={openGardenAdvisor}
                  sampleGardenMode={sampleGardenMode}
                  onExitSampleGarden={() => setSampleGardenMode(false)}
                  hideHeaderAddBed
                />
              )}

              {currentScreen === 'plants' && (
                <PlantsCatalogScreen
                  onSelectPlant={(plant) => setSelectedPlantDetail(plant)}
                  onOpenAddCustomPlant={() => setShowAddPlant(true)}
                  onPlantInBed={(plant) => openPlantInBed(plant)}
                  hidePrimaryAddButton
                />
              )}

              {currentScreen === 'calendar' && (
                <CalendarScreen
                  seedFocusRequest={calendarSeedFocusRequest}
                  weeklyFocusRequest={calendarWeeklyFocusRequest}
                  careFocusRequest={calendarCareFocusRequest}
                  sampleGardenMode={sampleGardenMode}
                  onPlantInBed={openPlantInBed}
                  onOpenBed={openBedInGarden}
                />
              )}

              {currentScreen === 'journal' && (
                <JournalScreen
                  onOpenAddEntry={() => setShowAddJournal(true)}
                  onOpenQuickHarvest={openQuickHarvest}
                  onOpenFieldMode={() => openFieldMode('photo')}
                  clinicFocusRequest={journalClinicFocusRequest}
                  onOpenPricing={() => openPublicView('pricing')}
                  hidePrimaryAddButton
                />
              )}

              {currentScreen === 'blog' && <BlogScreen />}
            </Suspense>
          </ScreenErrorBoundary>
          {!checkoutReturnRef && (
            <PrivacyStorageNoticeBar
              language={isEn ? 'en' : 'et'}
              onOpenLegal={(tab) => setLegalModalTab(tab)}
            />
          )}
        </main>

        {/* Dedicated Floating Outdoor Field Mode Button (mobile only across all screens) */}
        {!isAnyOverlayOpenForFab && (
          <button
            type="button"
            data-testid="mobile_floating_field_mode_btn"
            onClick={() => openFieldMode('photo')}
            aria-label={
              isEn
                ? openFieldTaskCount > 0
                  ? `Open Field Mode (${openFieldTaskCount} open tasks)`
                  : 'Open Field Mode'
                : openFieldTaskCount > 0
                  ? `Ava põllurežiim (${openFieldTaskCount} ootel tööd)`
                  : 'Ava põllurežiim'
            }
            className="md:hidden fixed right-3 bottom-[calc(70px+env(safe-area-inset-bottom,0px))] z-[105] w-12 h-12 min-h-[48px] min-w-[48px] p-0 rounded-full border border-white/25 bg-[var(--kulv-primary,#4F6B45)]/95 hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] shadow-[0_6px_16px_rgba(24,38,24,0.28)] inline-flex items-center justify-center cursor-pointer kulv-spring-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] focus-visible:ring-offset-2"
          >
            <Compass size={20} aria-hidden="true" />
            {openFieldTaskCount > 0 && (
              <span
                aria-hidden="true"
                className="absolute -top-1 -right-1 min-w-[20px] h-[20px] px-1 rounded-full bg-[var(--kulv-accent-strong,#8F3E14)] text-white text-[11px] font-mono font-bold tabular-nums inline-flex items-center justify-center shadow-sm"
              >
                {openFieldTaskCount > 9 ? '9+' : openFieldTaskCount}
              </span>
            )}
          </button>
        )}

        {/* Mobile 5-Tab Bottom Navigation Bar (4 primary screens + More sheet) */}
        <MobileBottomNav
          isEn={isEn}
          currentScreen={currentScreen}
          showMoreSheet={showMoreSheet}
          isMoreActive={isMoreActive}
          mobileTabs={mobileTabs}
          onSelectScreen={(screen) => {
            setShowMoreSheet(false);
            navigateTo(screen);
          }}
          onToggleMoreSheet={() => setShowMoreSheet((prev) => !prev)}
        />
      </div>

      {/* Lazy Dialogs, Sheets & Overlays Boundary */}
      <ScreenErrorBoundary
        resetKey={`${currentScreen}-${showMoreSheet}-${showQuickJump}-${showGuidedTour}-${legalModalTab ?? 'none'}-${showAddBed}-${showAddTask}-${showAddPlant}-${showAddJournal}-${advisorLaunch.isOpen}-${showSettings}-${showBinderDialog}-${showShareDialog}-${showSoilRecipes}-${quickHarvestState.isOpen}-${fieldModeState.isOpen}-${Boolean(selectedPlantDetail)}`}
        language={isEn ? 'en' : 'et'}
      >
        <Suspense fallback={null}>
        {showMoreSheet && (
          <MobileMoreSheet
            isOpen={showMoreSheet}
            currentScreen={currentScreen}
            language={isEn ? 'en' : 'et'}
            advancedMode={Boolean(settings.advancedMode)}
            isDarkMode={isDarkMode}
            onClose={() => setShowMoreSheet(false)}
            onNavigate={(screen) => navigateTo(screen)}
            onOpenFieldMode={() => openFieldMode('photo')}
            onOpenPlantClinic={() => openPlantClinic()}
            onOpenGardenAdvisor={() => openGardenAdvisor()}
            onOpenSoilRecipes={() => setShowSoilRecipes(true)}
            onOpenBinder={() => setShowBinderDialog(true)}
            onOpenTour={() => setShowGuidedTour(true)}
            onOpenShareGarden={isCloudAvailable ? () => setShowShareDialog(true) : undefined}
            onToggleLanguage={() => setLanguage(language === 'et' ? 'en' : 'et')}
            onToggleDarkMode={toggleDarkMode}
            onOpenSettings={() => openSettingsTab('general')}
            onOpenCloudSync={isCloudAvailable ? () => openSettingsTab('data') : undefined}
            onOpenPricing={() => openPublicView('pricing')}
            onOpenLanding={() => openPublicView('landing')}
            onOpenLegal={() => setLegalModalTab('privacy')}
            onOpenQuickJump={() => setShowQuickJump(true)}
            comfortPrefs={comfortPrefs}
            onToggleComfort={handleToggleComfortPref}
            planTier={entitlements.tier}
            cloudAccountLabel={cloudAccountLabel}
          />
        )}

        {showQuickJump && (
          <QuickJumpPalette
            isOpen={showQuickJump}
            language={isEn ? 'en' : 'et'}
            isDarkMode={isDarkMode}
            comfortPrefs={comfortPrefs}
            beds={beds}
            plants={plants}
            isCloudAvailable={isCloudAvailable}
            onClose={() => setShowQuickJump(false)}
            onNavigate={navigateTo}
            onSelectBed={openBedInGarden}
            onSelectPlant={(plant) => setSelectedPlantDetail(plant)}
            onOpenAddTask={() => setShowAddTask(true)}
            onOpenAddBed={() => setShowAddBed(true)}
            onOpenSeedPlanner={(tab) => openSeedPlanner(tab)}
            onOpenPlantClinic={() => openPlantClinic()}
            onOpenGardenAdvisor={() => openGardenAdvisor()}
            onOpenCareWorkspace={(subTab) => openWateringPlanner(subTab)}
            onOpenSoilRecipes={() => setShowSoilRecipes(true)}
            onOpenBinder={() => setShowBinderDialog(true)}
            onOpenShareGarden={() => setShowShareDialog(true)}
            onOpenSettings={() => openSettingsTab('general')}
            onOpenDataSync={() => openSettingsTab('data')}
            onToggleDarkMode={toggleDarkMode}
            onToggleCalmFocus={() => handleToggleComfortPref('calmFocusMode')}
            onToggleEasyRead={() => handleToggleComfortPref('easyReadMode')}
            onToggleReducedMotion={() => handleToggleComfortPref('reducedMotion')}
          />
        )}

        {showGuidedTour && (
          <GuidedTourModal
            isOpen={showGuidedTour}
            language={isEn ? 'en' : 'et'}
            onClose={() => setShowGuidedTour(false)}
            onComplete={() => {
              setOnboardingPrefs((prev) => markGuidedTourCompleted(prev));
              setShowGuidedTour(false);
            }}
          />
        )}
        {showAddBed && (
          <AddBedDialog
            isOpen={showAddBed}
            currentBedCount={beds.length}
            onOpenPricing={() => openPublicView('pricing')}
            onDraftChange={() => setBedDraftRevision((n) => n + 1)}
            onDismiss={() => setShowAddBed(false)}
            onConfirm={(name, type, w, l, cover, notes, config, starterCrops) => {
              setSampleGardenMode(false);
              const newBedId = addBed(name, type, w, l, cover, notes, config);
              if (newBedId && starterCrops && starterCrops.plantIds.length > 0) {
                const today = getTodayPartsInTimeZone(
                  resolveGardenTimeZone(weather.timezone || DEFAULT_GARDEN_TIMEZONE)
                );
                const cells = buildStarterPresetPlantings({
                  bedId: newBedId,
                  plantIds: starterCrops.plantIds,
                  catalogPlants: plants,
                  year: today.year,
                  todayIso: today.isoDate
                });
                if (cells.length > 0) {
                  replaceBedPlantings(newBedId, cells, 'grid');
                }
                if (starterCrops.autoCreateTasks) {
                  const generated = buildFrostTunedStarterTasks({
                    bedId: newBedId,
                    bedName: name,
                    coverType: cover,
                    plantIds: starterCrops.plantIds,
                    catalogPlants: plants,
                    springFrostDate: settings.springFrostDate || '05-20',
                    todayIso: today.isoDate,
                    language: isEn ? 'en' : 'et',
                    existingTasks: tasks
                  });
                  if (generated.length > 0) {
                    addTasksBatch(
                      generated.map((item) => ({
                        title: item.title,
                        dueDate: item.dueDate,
                        category: item.category,
                        plantId: item.plantId,
                        bedId: item.bedId,
                        bedName: item.bedName,
                        source: 'milestone' as const
                      }))
                    );
                  }
                }
              }
              setShowAddBed(false);
              setBedDraftRevision((n) => n + 1);
            }}
          />
        )}

        {showHelpFeedback && (
          <HelpFeedbackModal
            isOpen={showHelpFeedback}
            onClose={() => setShowHelpFeedback(false)}
            screenName={currentNavItem.label}
            appVersion={KULV_SHELL_APP_VERSION}
            language={isEn ? 'en' : 'et'}
          />
        )}

        {showAddTask && (
          <AddTaskDialog
            isOpen={showAddTask}
            onDismiss={() => setShowAddTask(false)}
            onConfirm={(title, dueDate, category) => {
              addTask(title, dueDate, category);
              setShowAddTask(false);
            }}
          />
        )}

        {showAddPlant && (
          <AddPlantDialog
            isOpen={showAddPlant}
            onDismiss={() => setShowAddPlant(false)}
            onConfirm={(name, fam, icon, days, space, depth, desc) => {
              addPlant(name, fam, icon, days, space, depth, desc);
              setShowAddPlant(false);
            }}
          />
        )}

        {showAddJournal && (
          <AddJournalDialog
            isOpen={showAddJournal}
            onDismiss={() => setShowAddJournal(false)}
            onConfirm={(
              title,
              content,
              category,
              date,
              photoUrl,
              plantId,
              plantName,
              yieldAmount,
              yieldUnit,
              growthStage,
              growthProgressPct,
              bedMeta
            ) => {
              addJournalEntry(
                title,
                content,
                category,
                date,
                photoUrl,
                plantId,
                plantName,
                yieldAmount,
                yieldUnit,
                growthStage,
                growthProgressPct,
                bedMeta
              );
              setShowAddJournal(false);
            }}
          />
        )}

        {quickHarvestState.isOpen && (
          <QuickHarvestSheet
            isOpen={quickHarvestState.isOpen}
            onClose={() => setQuickHarvestState({ isOpen: false, bedId: null })}
            beds={beds}
            plants={plants}
            initialBedId={quickHarvestState.bedId || lastUsedBedId}
            timezone={weather.timezone}
            language={language}
            onSaveHarvest={(entry) => {
              addJournalEntry(
                entry.title,
                entry.content,
                'harvest',
                entry.date,
                entry.photoUrl ?? null,
                entry.plantId || null,
                entry.plantName || null,
                entry.yieldAmount ?? null,
                entry.yieldUnit || 'kg',
                null,
                null,
                {
                  bedId: entry.bedId || null,
                  bedName: entry.bedName || null,
                  harvestWeightKg: entry.harvestWeightKg ?? null,
                  harvestQuality: entry.harvestQuality || null,
                  varietyName: entry.varietyName ?? null,
                  seedPacketId: entry.seedPacketId ?? null,
                  growAgain: entry.growAgain ?? null
                }
              );
            }}
          />
        )}

        {fieldModeState.isOpen && (
          <MobileFieldModeSheet
            isOpen={fieldModeState.isOpen}
            onClose={() => {
              setFieldModeState((prev) => ({ ...prev, isOpen: false }));
              if (typeof window !== 'undefined' && window.location.hash === '#field') {
                window.history.replaceState(null, '', `#${currentScreen}`);
              }
            }}
            initialTab={fieldModeState.initialTab}
            initialBedId={fieldModeState.bedId}
            beds={beds}
            plants={plants}
            tasks={tasks}
            journal={journal}
            weather={weather}
            soilType={soilType}
            microclimateOffset={microclimateProfile?.averageNightOffset ?? 0}
            timezone={weather.timezone}
            language={language}
            onSavePhotoNote={(entry) => {
              addJournalEntry(
                entry.title,
                entry.content,
                entry.category,
                entry.date,
                entry.photoUrl,
                entry.plantId,
                entry.plantName,
                null,
                null,
                null,
                null,
                {
                  bedId: entry.bedId,
                  bedName: entry.bedName
                }
              );
            }}
            onToggleTask={toggleTask}
            onLaunchQuickHarvest={(bedId) => openQuickHarvest(bedId)}
            onLogBedWatered={handleLogBedWatered}
            onSaveQuickHarvest={(entry) => {
              addJournalEntry(
                entry.title,
                entry.content,
                'harvest',
                entry.date,
                entry.photoUrl ?? null,
                entry.plantId || null,
                entry.plantName || null,
                entry.yieldAmount ?? null,
                entry.yieldUnit || 'kg',
                null,
                null,
                {
                  bedId: entry.bedId || null,
                  bedName: entry.bedName || null,
                  harvestWeightKg: entry.harvestWeightKg ?? null,
                  harvestQuality: entry.harvestQuality || null,
                  varietyName: entry.varietyName ?? null,
                  seedPacketId: entry.seedPacketId ?? null,
                  growAgain: entry.growAgain ?? null
                }
              );
            }}
          />
        )}

        {advisorLaunch.isOpen && (
          <GardenAdvisorDialog
            isOpen={advisorLaunch.isOpen}
            onClose={() => setAdvisorLaunch({ isOpen: false })}
            beds={beds}
            plants={plants}
            journal={journal}
            settings={settings}
            weather={weather}
            language={isEn ? 'en' : 'et'}
            initialPrompt={advisorLaunch.initialPrompt}
            focusBedId={advisorLaunch.focusBedId}
            onAddTask={addTask}
            onOpenPricing={() => openPublicView('pricing')}
          />
        )}

        {showSoilRecipes && (
          <SoilRecipesDialog
            isOpen={showSoilRecipes}
            onDismiss={() => setShowSoilRecipes(false)}
          />
        )}
        {showBinderDialog && (
          <GardenBinderPrintDialog
            isOpen={showBinderDialog}
            onClose={() => setShowBinderDialog(false)}
            language={language}
            initialMode={binderInitialMode}
            onJumpToRotation={() => openGardenRotation()}
            onJumpToSeeds={() => openSeedPlanner('ledger')}
            onJumpToWatering={openWateringPlanner}
            onJumpToGarden={() => navigateTo('garden')}
            onJumpToPlantClinic={openPlantClinic}
          />
        )}

        {showShareDialog && (
          <ShareGardenModal
            isOpen={showShareDialog}
            onClose={() => setShowShareDialog(false)}
            onPreviewShare={openSharePreview}
          />
        )}

        {selectedPlantDetail && (
          <PlantDetailDialog
            plant={selectedPlantDetail}
            onDismiss={() => setSelectedPlantDetail(null)}
            onPlantInBed={openPlantInBed}
          />
        )}

        {showSettings && (
          <SettingsModal
            isOpen={showSettings}
            onClose={() => setShowSettings(false)}
            initialTab={settingsInitialTab}
            locationName={settings.locationName}
            springFrostDate={settings.springFrostDate}
            autumnFrostDate={settings.autumnFrostDate}
            advancedMode={Boolean(settings.advancedMode)}
            onLaunchTour={() => setShowGuidedTour(true)}
            onboardingChecklistDismissed={onboardingPrefs.checklistDismissed}
            onRestoreChecklist={() => {
              setOnboardingPrefs((prev) => restoreOnboardingChecklist(prev));
            }}
            onOpenShareGarden={isCloudAvailable ? () => setShowShareDialog(true) : undefined}
            onOpenPricing={() => openPublicView('pricing')}
            onSaveSettings={handleSaveSettings}
          />
        )}
        {legalModalTab !== null && (
          <EstonianLegalCenterModal
            isOpen={true}
            activeTab={legalModalTab}
            language={isEn ? 'en' : 'et'}
            onSelectTab={(tab) => setLegalModalTab(tab)}
            onOpenDataSettings={() => {
              setSettingsInitialTab('data');
              setShowSettings(true);
            }}
            onClose={() => {
              setLegalModalTab(null);
              if (typeof window !== 'undefined' && window.location.hash === '#legal') {
                window.history.replaceState(null, '', `#${currentScreen}`);
              }
            }}
          />
        )}
        </Suspense>
      </ScreenErrorBoundary>
    </div>
  );
};
