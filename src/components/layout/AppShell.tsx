import React, { useState, useEffect, useCallback, useMemo, useRef, Suspense } from 'react';
import { useGarden } from '../../context/GardenContext';
import { useAuth } from '../../context/AuthContext';
import { useCloudSync } from '../../context/CloudSyncContext';
import type { SettingsTabId } from '../SettingsModal';
import { Plant, ColorPalette } from '../../types';
import { HomeScreen } from '../../screens/HomeScreen';
import { applyPaletteToDOM } from '../../lib/theme';
import { lazyWithRetry } from '../../lib/lazyWithRetry';
import { ScreenErrorBoundary } from '../common/ScreenErrorBoundary';
import { PwaLifecycleBanner } from '../pwa/PwaLifecycleBanner';
import { MobileMoreSheet } from './MobileMoreSheet';
import {
  dismissOnboardingChecklist,
  loadOnboardingPrefs,
  markGuidedTourCompleted,
  OnboardingPreferences,
  restoreOnboardingChecklist
} from '../../logic/onboardingPreferences';
import { KulvBrandEmblem } from '../common/KulvBrandEmblem';
import { OrganicPaperGrainOverlay } from '../common/BotanicalOrnaments';
import {
  Home,
  Grid,
  Sprout,
  Calendar,
  BookOpen,
  Settings,
  FlaskConical,
  Newspaper,
  Printer,
  MoreHorizontal,
  Plus,
  Sun,
  Moon,
  Cloud,
  Share2,
  ShieldCheck,
  Sparkles,
  Tag,
  Search,
  LifeBuoy,
  Eye,
  AlertTriangle,
  Wrench,
  ChevronDown
} from 'lucide-react';
import { HelpFeedbackModal, KULV_APP_VERSION } from '../dialogs/HelpFeedbackModal';
import { resolveHonestSaveStatus } from '../../logic/saveStatusDisplay';
import { ComfortQuickPopover } from './ComfortQuickPopover';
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

// Lazy-loaded secondary screens with automatic retry on transient module load errors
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

const SCREEN_PREFETCHERS: Partial<Record<NavigationScreen, () => Promise<unknown>>> = {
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
    className="flex flex-col items-center justify-center p-12 min-h-[50vh] text-center"
    style={{ color: 'var(--kulv-text-muted, #5F675A)' }}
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
    addBed,
    replaceBedPlantings,
    addTask,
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
  const [showDesktopToolsMenu, setShowDesktopToolsMenu] = useState(false);
  const desktopToolsMenuRef = useRef<HTMLDivElement>(null);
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
    nonce: number;
  } | null>(null);

  useEffect(() => {
    if (!showDesktopToolsMenu) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (
        desktopToolsMenuRef.current &&
        !desktopToolsMenuRef.current.contains(event.target as Node)
      ) {
        setShowDesktopToolsMenu(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowDesktopToolsMenu(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [showDesktopToolsMenu]);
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
    (plant: Plant, bedId?: string) => {
      setSelectedPlantDetail(null);
      navigateTo('garden');
      if (!bedId && beds.length === 0) {
        setShowAddBed(true);
        return;
      }
      setBedPlantFocusRequest({
        bedId: bedId || beds[0]?.id,
        plantId: plant.id,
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
    (subTab: 'watering' | 'orchard' | 'soil' = 'watering') => {
      setCalendarSeedFocusRequest(null);
      setCalendarWeeklyFocusRequest(null);
      setCalendarCareFocusRequest({ subTab, nonce: Date.now() });
      navigateTo('calendar');
    },
    [navigateTo]
  );

  const [journalClinicFocusRequest, setJournalClinicFocusRequest] = useState<{ nonce: number } | null>(null);

  const openPlantClinic = useCallback(() => {
    setJournalClinicFocusRequest({ nonce: Date.now() });
    navigateTo('journal');
  }, [navigateTo]);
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

  const desktopNavRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const mobileNavRefs = useRef<(HTMLButtonElement | null)[]>([]);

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

  const handleDesktopNavKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const count = navItems.length;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      desktopNavRefs.current[(idx + 1) % count]?.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      desktopNavRefs.current[(idx - 1 + count) % count]?.focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      desktopNavRefs.current[0]?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      desktopNavRefs.current[count - 1]?.focus();
    }
  };

  const handleMobileNavKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const count = mobileTabs.length + 1; // 4 primary tabs + More tab
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      mobileNavRefs.current[(idx + 1) % count]?.focus();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      mobileNavRefs.current[(idx - 1 + count) % count]?.focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      mobileNavRefs.current[0]?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      mobileNavRefs.current[count - 1]?.focus();
    }
  };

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
            onEnterApp={() => navigateTo('home')}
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
              onClose={() => setLegalModalTab(null)}
            />
          )}
        </Suspense>
      </ScreenErrorBoundary>
    );
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'row',
        minHeight: '100dvh',
        backgroundColor: 'var(--kulv-bg, #F7F1E8)',
        color: 'var(--kulv-text, #2A2E24)'
      }}
    >
      {/* Subtle Tactile Herbarium Paper Grain Atmosphere */}
      <OrganicPaperGrainOverlay />

      {/* Keyboard Skip-to-Content Link */}
      <a href="#main-content" data-testid="skip_to_main_link" className="kulv-skip-link">
        {isEn ? 'Skip to main content' : 'Liigu põhisisu juurde'}
      </a>

      {/* Sidebar Navigation (Desktop) */}
      <aside
        data-testid="desktop_sidebar"
        aria-label={isEn ? 'Primary navigation' : 'Külgriba menüü'}
        className="kulv-desktop-only-flex"
        style={{
          position: 'sticky',
          top: 0,
          height: '100dvh',
          flexDirection: 'column',
          flexShrink: 0,
          width: '240px',
          backgroundColor: 'var(--kulv-surface, #FFFDF8)',
          borderRight: '1px solid var(--kulv-border, #C9BFA9)'
        }}
      >
        <div
          data-testid="desktop_sidebar_masthead"
          className="kulv-herbarium-surface px-4 py-4 mb-2 border-b border-[var(--kulv-border,#C9BFA9)]/75 flex items-center gap-2.5"
        >
          <KulvBrandEmblem size={34} testId="desktop_brand_emblem" />
          <div className="min-w-0">
            <span className="font-serif-display block text-[18px] font-bold text-[var(--kulv-primary,#4F6B45)] leading-tight tracking-[-0.02em]">
              KÜLV
            </span>
            <p className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] m-0 truncate">
              {isEn ? 'Nordic Garden Planner' : 'Aiaplaneerija'}
            </p>
          </div>
        </div>

        <nav
          aria-label={isEn ? 'Garden sections' : 'Aia vaated'}
          style={{ flex: 1, padding: '0 8px', display: 'flex', flexDirection: 'column', gap: '4px' }}
        >
          {navItems.map((tab, idx) => {
            const active = currentScreen === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  desktopNavRefs.current[idx] = el;
                }}
                type="button"
                onClick={() => navigateTo(tab.id)}
                onMouseEnter={() => prefetchScreenChunk(tab.id)}
                onFocus={() => prefetchScreenChunk(tab.id)}
                onKeyDown={(e) => handleDesktopNavKeyDown(e, idx)}
                data-testid={`desktop_nav_item_${tab.id}`}
                title={`${tab.label} (Alt+${idx + 1})`}
                aria-label={tab.label}
                aria-current={active ? 'page' : undefined}
                className={`kulv-nav-item ${active ? 'kulv-nav-item--active' : ''}`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Sidebar Footer */}
        <div
          style={{
            padding: '12px 14px',
            borderTop: '1px solid var(--kulv-border, #C9BFA9)',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px'
          }}
        >
          <ComfortQuickPopover
            language={isEn ? 'en' : 'et'}
            comfortPrefs={comfortPrefs}
            onToggle={handleToggleComfortPref}
          />
          {isCloudAvailable && (
            <button
              type="button"
              data-testid="sidebar_cloud_sync_btn"
              onClick={() => openSettingsTab('data')}
              className={`kulv-spring-press w-full min-h-[40px] px-2.5 py-1.5 rounded-xl border text-left text-xs font-semibold flex items-center justify-between gap-2 cursor-pointer ${
                cloudStatus === 'needs_choice'
                  ? 'border-[var(--kulv-warning,#B7791F)] bg-[var(--kulv-warning-bg,#FEF3C7)] text-[var(--kulv-warning-text,#7A4B00)]'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/65 text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
              }`}
            >
              <span className="inline-flex items-center gap-1.5 min-w-0">
                <Cloud
                  size={14}
                  className="text-[var(--kulv-primary,#4F6B45)] shrink-0"
                  aria-hidden="true"
                />
                <span className="truncate">
                  {cloudAccountLabel || (isEn ? 'Cloud sync' : 'Pilvesünkroonimine')}
                </span>
              </span>
              {!user && (
                <span className="text-[11px] font-medium text-[var(--kulv-text-muted,#5F675A)] shrink-0">
                  {isEn ? 'Sign in' : 'Logi sisse'}
                </span>
              )}
            </button>
          )}
          <div className="flex flex-col gap-1.5 text-[11px]">
            <button
              type="button"
              data-testid="sidebar_open_pricing_btn"
              onClick={() => openPublicView('pricing')}
              className="kulv-spring-press w-full min-h-[40px] px-2.5 py-1.5 rounded-lg border border-[var(--kulv-primary,#4F6B45)]/50 bg-[var(--kulv-primary-soft,#E2ECE3)]/70 text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] font-bold flex items-center justify-between gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <span className="inline-flex items-center gap-1">
                {entitlements.tier === 'pro' ? (
                  <Sparkles size={12} aria-hidden="true" />
                ) : (
                  <Tag size={12} aria-hidden="true" />
                )}
                <span>
                  {entitlements.tier === 'pro'
                    ? 'KÜLV Pro'
                    : entitlements.tier === 'trial'
                      ? isEn
                        ? '14d Trial'
                        : '14 p proov'
                      : isEn
                        ? 'KÜLV Free'
                        : 'KÜLV Tasuta'}
                </span>
              </span>
              <span className="font-mono tabular-nums text-[10.5px] opacity-85">
                {entitlements.tier === 'pro'
                  ? isEn
                    ? 'Active'
                    : 'Aktiivne'
                  : entitlements.tier === 'trial'
                    ? isEn
                      ? `${entitlements.trialDaysRemaining}d left`
                      : `${entitlements.trialDaysRemaining} p`
                    : isEn
                      ? 'Upgrade'
                      : 'Pro'}
              </span>
            </button>
            <div className="flex items-center justify-between gap-1">
              <button
                type="button"
                data-testid="sidebar_open_landing_btn"
                onClick={() => openPublicView('landing')}
                className="min-h-[40px] px-2 py-1.5 rounded-lg bg-transparent border-none text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <span>{isEn ? 'Public page' : 'Avaleht'}</span>
              </button>
              <button
                type="button"
                data-testid="sidebar_open_legal_btn"
                onClick={() => setLegalModalTab('privacy')}
                className="min-h-[40px] px-2 py-1.5 rounded-lg bg-transparent border-none text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <ShieldCheck size={12} aria-hidden="true" />
                <span>{isEn ? 'Privacy & Terms' : 'Privaatsus'}</span>
              </button>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
              <span
                data-testid="sidebar_save_status"
                data-save-state={honestSave.key}
                title={isEn ? honestSave.detailEn : honestSave.detailEt}
                style={{
                  fontSize: '11px',
                  fontWeight: honestSave.tone === 'danger' || honestSave.tone === 'warning' ? 600 : 500,
                  color:
                    honestSave.tone === 'danger'
                      ? 'var(--kulv-danger-text, #8C1D18)'
                      : honestSave.tone === 'warning'
                        ? 'var(--kulv-warning-text, #7A4B00)'
                        : 'var(--kulv-text-muted, #5F675A)'
                }}
              >
                {isEn ? honestSave.labelEn : honestSave.labelEt}
              </span>
              {honestSave.canRetry && (
                <button
                  type="button"
                  onClick={handleRetrySaveOrSync}
                  data-testid="sidebar_retry_save_btn"
                  className="min-h-[32px] px-2 rounded-md border border-[var(--kulv-border-control,#8C826E)] bg-transparent text-[11px] font-bold text-[var(--kulv-text,#2A2E24)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                >
                  {isEn ? 'Retry' : 'Proovi uuesti'}
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {/* Quick Dark / Light mode toggle */}
              <button
                type="button"
                onClick={toggleDarkMode}
                data-testid="sidebar_theme_toggle_btn"
                aria-pressed={isDarkMode}
                title={
                  isDarkMode
                    ? isEn
                      ? 'Switch to light mode'
                      : 'Lülitu heledasse režiimi'
                    : isEn
                      ? 'Switch to dark mode'
                      : 'Lülitu tumedasse režiimi'
                }
                aria-label={
                  isDarkMode
                    ? isEn
                      ? 'Switch to light mode'
                      : 'Lülitu heledasse režiimi'
                    : isEn
                      ? 'Switch to dark mode'
                      : 'Lülitu tumedasse režiimi'
                }
                className="kulv-spring-press min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-transparent text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] cursor-pointer"
              >
                {isDarkMode ? (
                  <Sun size={14} aria-hidden="true" />
                ) : (
                  <Moon size={14} aria-hidden="true" />
                )}
              </button>

              {/* Language toggle */}
              <button
                type="button"
                onClick={() => setLanguage(language === 'et' ? 'en' : 'et')}
                aria-label="Keel / Language"
                className="kulv-spring-press min-w-[40px] min-h-[40px] px-2.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-transparent text-[11px] font-bold text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] cursor-pointer"
              >
                {language === 'et' ? 'ET' : 'EN'}
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Main View Area */}
      <div
        className="overflow-x-clip"
        style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}
      >
        {/* Contextual Top Bar */}
        <header
          data-testid="contextual_top_bar"
          className="app-header px-3 py-1.5 sm:px-4 sm:py-1.5 min-h-[50px] sm:min-h-[54px] flex items-center justify-between gap-2 sm:gap-2.5 border-b border-[var(--kulv-border,#C9BFA9)]"
        >
          {/* Left: Mobile Brand + Active Screen Context */}
          <div
            className="kulv-mobile-only-flex items-center gap-2 min-w-0 flex-1"
          >
            <KulvBrandEmblem size={26} testId="mobile_brand_emblem" className="rounded-md" />
            <div style={{ minWidth: 0 }}>
              <div
                data-testid="mobile_contextual_screen_title"
                className="font-serif-display"
                style={{
                  fontSize: '16px',
                  fontWeight: 700,
                  color: 'var(--kulv-text, #2A2E24)',
                  lineHeight: 1.15,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap'
                }}
              >
                {currentNavItem.label}
              </div>
              <div
                style={{
                  fontSize: '10.5px',
                  color: 'var(--kulv-text-muted, #5F675A)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap'
                }}
              >
                {settings.locationName || 'Tallinn, Eesti'}
              </div>
            </div>
          </div>

          {/* Left: Desktop Active Screen Title & Location Breadcrumb */}
          <div
            className="kulv-desktop-only-flex"
            style={{ alignItems: 'center', gap: '10px', minWidth: 0 }}
          >
            <span
              data-testid="desktop_contextual_screen_title"
              className="font-serif-display"
              style={{ fontSize: '17px', fontWeight: 700, color: 'var(--kulv-text, #2A2E24)' }}
            >
              {currentNavItem.label}
            </span>
            <span aria-hidden="true" style={{ color: 'var(--kulv-border, #C9BFA9)' }}>
              /
            </span>
            <span
              style={{
                fontSize: '13px',
                fontWeight: 500,
                color: 'var(--kulv-text-muted, #5F675A)',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap'
              }}
            >
              {settings.locationName || 'Tallinn, Eesti'}
            </span>
          </div>

          {/* Right: Quick Jump Trigger + Screen-Contextual Primary Action + Desktop Secondary Tools */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowQuickJump(true)}
              data-testid="action_quick_jump"
              title={isEn ? 'Quick Jump & Search (Ctrl+K)' : 'Kiirhüpe ja otsing (Ctrl+K)'}
              aria-label={isEn ? 'Quick Jump and Search' : 'Kiirhüpe ja otsing'}
              className="kulv-spring-press min-h-[44px] min-w-[44px] px-2.5 sm:px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/70 hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              <Search size={15} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{isEn ? 'Quick Jump' : 'Kiirhüpe'}</span>
              <span className="hidden lg:inline font-mono tabular-nums text-[10.5px] text-[var(--kulv-text-muted,#5F675A)]">
                ⌘K
              </span>
            </button>

            <button
              type="button"
              onClick={contextualAction.onClick}
              data-testid="contextual_primary_action"
              className="kulv-contextual-cta"
            >
              {contextualAction.icon}
              <span>{contextualAction.label}</span>
            </button>

            {/* Desktop secondary utilities grouped into a calm Tools popover (mobile uses More sheet) */}
            <div ref={desktopToolsMenuRef} className="kulv-desktop-only-inline-flex relative">
              <button
                type="button"
                onClick={() => setShowDesktopToolsMenu((prev) => !prev)}
                data-testid="action_desktop_tools_menu"
                aria-expanded={showDesktopToolsMenu}
                aria-haspopup="menu"
                title={isEn ? 'Garden tools (Binder, Soil, Share)' : 'Aiatööriistad (aiamapp, muld, jagamine)'}
                aria-label={isEn ? 'Garden tools' : 'Aiatööriistad'}
                className="kulv-spring-press min-h-[44px] min-w-[44px] px-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              >
                <Wrench size={15} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
                <span className="hidden xl:inline">{isEn ? 'Tools' : 'Tööriistad'}</span>
                <ChevronDown
                  size={14}
                  aria-hidden="true"
                  className={`text-[var(--kulv-text-muted,#5F675A)] transition-transform ${
                    showDesktopToolsMenu ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {showDesktopToolsMenu && (
                <div
                  role="menu"
                  data-testid="desktop_tools_popover"
                  aria-label={isEn ? 'Garden tools' : 'Aiatööriistad'}
                  className="absolute right-0 top-[calc(100%+6px)] z-[1150] w-56 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] shadow-lg p-1.5 flex flex-col gap-1 kulv-organic-enter"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowDesktopToolsMenu(false);
                      setShowBinderDialog(true);
                    }}
                    data-testid="action_print_binder"
                    className="w-full min-h-[40px] px-3 rounded-lg border-none bg-transparent hover:bg-[var(--kulv-surface-muted,#EFE6D4)] text-left text-xs font-semibold text-[var(--kulv-text,#2A2E24)] flex items-center gap-2.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                  >
                    <Printer size={16} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
                    <span>{isEn ? 'Print Garden Binder' : 'Prindi aiamapp'}</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowDesktopToolsMenu(false);
                      setShowSoilRecipes(true);
                    }}
                    data-testid="action_soil_recipes"
                    className="w-full min-h-[40px] px-3 rounded-lg border-none bg-transparent hover:bg-[var(--kulv-surface-muted,#EFE6D4)] text-left text-xs font-semibold text-[var(--kulv-text,#2A2E24)] flex items-center gap-2.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                  >
                    <FlaskConical size={16} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
                    <span>{isEn ? 'Soil Recipes' : 'Mullaretseptid'}</span>
                  </button>

                  {isCloudAvailable && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setShowDesktopToolsMenu(false);
                        setShowShareDialog(true);
                      }}
                      data-testid="action_share_garden"
                      className="w-full min-h-[40px] px-3 rounded-lg border-none bg-transparent hover:bg-[var(--kulv-surface-muted,#EFE6D4)] text-left text-xs font-semibold text-[var(--kulv-text,#2A2E24)] flex items-center gap-2.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                    >
                      <Share2 size={16} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
                      <span>{isEn ? 'Share Garden Plan' : 'Jaga aiaplaani'}</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Persistent Help & Feedback button in the same spot on every screen (mobile & desktop) */}
            <button
              type="button"
              onClick={() => setShowHelpFeedback(true)}
              data-testid="action_help_feedback"
              title={isEn ? 'Help & Feedback' : 'Abi ja tagasiside'}
              aria-label={isEn ? 'Help & Feedback' : 'Abi ja tagasiside'}
              className="kulv-spring-press min-h-[44px] min-w-[44px] px-2.5 sm:px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              <LifeBuoy size={16} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
              <span className="hidden md:inline">{isEn ? 'Help & Feedback' : 'Abi ja tagasiside'}</span>
            </button>

            <button
              type="button"
              onClick={() => openSettingsTab('general')}
              data-testid="action_settings"
              title={t('action_settings')}
              aria-label={t('action_settings')}
              className="kulv-desktop-only-inline-flex touch-target kulv-topbar-icon-btn"
              style={{ color: 'var(--kulv-text-muted, #5F675A)' }}
            >
              <Settings size={18} aria-hidden="true" />
            </button>
          </div>
        </header>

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
                ? 'border-[var(--kulv-danger,#B85C33)]/50 bg-[var(--kulv-accent-soft,#F3D8C2)]/70 text-[var(--kulv-danger-text,#8C1D18)] dark:bg-[#3A221B] dark:text-[#FCA5A5]'
                : 'border-[var(--kulv-warning,#B8761B)]/40 bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-warning-text,#7A4B00)] dark:text-[#FBBF24]'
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
        <main id="main-content" tabIndex={-1} className="app-main-content" style={{ flex: 1 }}>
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
                  onOpenPlantClinic={openPlantClinic}
                  onAskAdvisor={openGardenAdvisor}
                  onOpenSoilRecipes={() => setShowSoilRecipes(true)}
                  onOpenSettings={() => openSettingsTab('general')}
                  onStartTour={() => setShowGuidedTour(true)}
                  onboardingDismissed={onboardingPrefs.checklistDismissed}
                  tourCompleted={onboardingPrefs.tourCompleted}
                  onDismissOnboarding={() => {
                    setOnboardingPrefs((prev) => dismissOnboardingChecklist(prev));
                  }}
                  sampleGardenMode={sampleGardenMode}
                  onEnterSampleGarden={() => setSampleGardenMode(true)}
                  onExitSampleGarden={() => setSampleGardenMode(false)}
                  bedDraftRevision={bedDraftRevision}
                  onBedDraftChanged={() => setBedDraftRevision((n) => n + 1)}
                />
              )}

              {currentScreen === 'garden' && (
                <GardenCanvasScreen
                  onOpenAddBed={() => {
                    setSampleGardenMode(false);
                    setShowAddBed(true);
                  }}
                  onOpenQuickHarvest={openQuickHarvest}
                  onOpenBinder={() => openBinderMode('binder')}
                  bedFocusRequest={bedFocusRequest}
                  rotationFocusRequest={rotationFocusRequest}
                  bedPlantFocusRequest={bedPlantFocusRequest}
                  onAskAdvisor={openGardenAdvisor}
                  sampleGardenMode={sampleGardenMode}
                  onExitSampleGarden={() => setSampleGardenMode(false)}
                />
              )}

              {currentScreen === 'plants' && (
                <PlantsCatalogScreen
                  onSelectPlant={(plant) => setSelectedPlantDetail(plant)}
                  onOpenAddCustomPlant={() => setShowAddPlant(true)}
                />
              )}

              {currentScreen === 'calendar' && (
                <CalendarScreen
                  seedFocusRequest={calendarSeedFocusRequest}
                  weeklyFocusRequest={calendarWeeklyFocusRequest}
                  careFocusRequest={calendarCareFocusRequest}
                  sampleGardenMode={sampleGardenMode}
                />
              )}

              {currentScreen === 'journal' && (
                <JournalScreen
                  onOpenAddEntry={() => setShowAddJournal(true)}
                  onOpenQuickHarvest={openQuickHarvest}
                  onOpenFieldMode={() => openFieldMode('photo')}
                  clinicFocusRequest={journalClinicFocusRequest}
                  onOpenPricing={() => openPublicView('pricing')}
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

        {/* Mobile 5-Tab Bottom Navigation Bar (4 primary screens + More sheet) */}
        <nav
          data-testid="bottom_nav_bar"
          aria-label={isEn ? 'Mobile navigation' : 'Peamenüü'}
          className="bottom-nav-bar"
        >
          {mobileTabs.map((tab, idx) => {
            const active = currentScreen === tab.id && !showMoreSheet;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  mobileNavRefs.current[idx] = el;
                }}
                type="button"
                onClick={() => {
                  setShowMoreSheet(false);
                  navigateTo(tab.id);
                }}
                onKeyDown={(e) => handleMobileNavKeyDown(e, idx)}
                data-testid={`nav_item_${tab.id}`}
                aria-label={tab.label}
                aria-current={active ? 'page' : undefined}
                className="kulv-mobile-tab-btn"
                style={{
                  background: 'none',
                  border: 'none',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '2px',
                  cursor: 'pointer',
                  color: active ? 'var(--kulv-primary, #4F6B45)' : 'var(--kulv-text-muted, #5F675A)',
                  padding: '4px 4px',
                  minWidth: '44px',
                  minHeight: '46px',
                  flex: '1 1 0'
                }}
              >
                {tab.icon}
                <span
                  className="truncate max-w-[64px] text-center"
                  style={{ fontSize: '10px', lineHeight: 1.15, fontWeight: active ? 700 : 500 }}
                >
                  {tab.label}
                </span>
              </button>
            );
          })}

          <button
            ref={(el) => {
              mobileNavRefs.current[mobileTabs.length] = el;
            }}
            type="button"
            onClick={() => setShowMoreSheet((prev) => !prev)}
            onKeyDown={(e) => handleMobileNavKeyDown(e, mobileTabs.length)}
            data-testid="nav_item_more"
            aria-label={isEn ? 'More options' : 'Rohkem'}
            aria-expanded={showMoreSheet}
            aria-haspopup="dialog"
            className="kulv-mobile-tab-btn"
            style={{
              background: 'none',
              border: 'none',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '2px',
              cursor: 'pointer',
              color: isMoreActive
                ? 'var(--kulv-primary, #4F6B45)'
                : 'var(--kulv-text-muted, #5F675A)',
              padding: '4px 4px',
              minWidth: '44px',
              minHeight: '46px',
              flex: '1 1 0'
            }}
          >
            <MoreHorizontal size={18} aria-hidden="true" />
            <span
              className="truncate max-w-[64px] text-center"
              style={{ fontSize: '10px', lineHeight: 1.15, fontWeight: isMoreActive ? 700 : 500 }}
            >
              {isEn ? 'More' : 'Rohkem'}
            </span>
          </button>
        </nav>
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
            onOpenPlantClinic={openPlantClinic}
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
            onOpenPlantClinic={openPlantClinic}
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
            onConfirm={(name, type, w, l, cover, notes, config) => {
              setSampleGardenMode(false);
              addBed(name, type, w, l, cover, notes, config);
              setShowAddBed(false);
              setBedDraftRevision((n) => n + 1);
            }}
          />
        )}

        <HelpFeedbackModal
          isOpen={showHelpFeedback}
          onClose={() => setShowHelpFeedback(false)}
          screenName={currentNavItem.label}
          appVersion={KULV_APP_VERSION}
          language={isEn ? 'en' : 'et'}
        />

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
                  harvestQuality: entry.harvestQuality || null
                }
              );
            }}
          />
        )}

        {fieldModeState.isOpen && (
          <MobileFieldModeSheet
            isOpen={fieldModeState.isOpen}
            onClose={() => setFieldModeState((prev) => ({ ...prev, isOpen: false }))}
            initialTab={fieldModeState.initialTab}
            initialBedId={fieldModeState.bedId}
            beds={beds}
            plants={plants}
            tasks={tasks}
            journal={journal}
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
            onClose={() => setLegalModalTab(null)}
          />
        )}
        </Suspense>
      </ScreenErrorBoundary>
    </div>
  );
};
