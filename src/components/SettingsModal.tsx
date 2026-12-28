import React, { useState, useEffect, useRef } from 'react';
import {
  Download,
  Upload,
  CheckCircle,
  AlertCircle,
  RefreshCw,
  X,
  RotateCcw,
  Database,
  Globe,
  Compass,
  Thermometer,
  Sun,
  Moon,
  Sliders,
  MapPin,
  Bell,
  Calendar,
  Share2,
  Shield,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useGarden } from '../context/GardenContext';
import { NORDIC_REGIONAL_FROST_DATA } from '../logic/plantingCalendar';
import { applyPaletteToDOM } from '../lib/theme';
import { formatCount } from '../logic/pluralize';
import { PwaInstallButton } from './pwa/PwaInstallButton';
import { CloudSyncPanel } from './account/CloudSyncPanel';
import { AdminMetricsWidget } from './admin/AdminMetricsWidget';
import { checkIsClientAdmin } from '../services/adminMetricsClient';
import {
  buildFrostRemindersIcs,
  downloadIcsFile,
  evaluateUpcomingFrost,
  getBrowserNotificationPermission,
  loadFrostReminderPrefs,
  requestCalmNotificationPermission,
  saveFrostReminderPrefs,
  type FrostReminderPreferences
} from '../services/reminderService';
import {
  COMFORT_PREFS_EVENT,
  loadComfortPreferences,
  updateComfortPreferences,
  type ComfortPreferences
} from '../logic/comfortPreferences';
import { formatEtCount } from '../i18n/estonianGrammar';
import { useSeedInventoryStore } from '../stores/seedInventoryStore';
import { useCropRotationStore } from '../stores/cropRotationStore';
import { useSoilCareStore } from '../stores/soilCareStore';
import { computeGardenDomainCounts } from '../services/cloudSyncService';
import { useDialogFocusTrap } from '../hooks/useDialogFocusTrap';
import type { GardenBackup } from '../types';

export { applyPaletteToDOM };

export type ColorPalette = 'meadow' | 'kulv' | 'gruvbox' | 'catppuccin';

export type SettingsTabId = 'general' | 'garden' | 'data' | 'admin';

export interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentPalette?: ColorPalette;
  onPaletteChange?: (palette: ColorPalette) => void;
  locationName?: string;
  springFrostDate?: string;
  autumnFrostDate?: string;
  advancedMode?: boolean;
  initialTab?: SettingsTabId;
  onLaunchTour?: () => void;
  onboardingChecklistDismissed?: boolean;
  onRestoreChecklist?: () => void;
  onOpenShareGarden?: () => void;
  onOpenPricing?: () => void;
  onSaveSettings?: (settings: {
    palette: ColorPalette;
    location: string;
    lat: number;
    lng: number;
    springFrost: string;
    autumnFrost: string;
    advancedMode: boolean;
  }) => void;
}

export const PALETTE_OPTIONS: {
  id: ColorPalette;
  name: string;
  nameEn: string;
  description: string;
  descriptionEn: string;
}[] = [
  {
    id: 'meadow',
    name: 'Päikeseline aed',
    nameEn: 'Meadow Garden',
    description: 'Soe kreemikas paber, pehme roheline ja päikeseline oranž',
    descriptionEn: 'Warm linen paper, gentle sage green, and sunlit amber'
  },
  {
    id: 'kulv',
    name: 'KÜLV klassikaline',
    nameEn: 'KÜLV Classic',
    description: 'Põhjamaine aiarahu ja sügav roheline',
    descriptionEn: 'Nordic botanical calm with deep pine forest tones'
  },
  {
    id: 'gruvbox',
    name: 'Gruvbox',
    nameEn: 'Gruvbox',
    description: 'Soe maa- ja paberipalett, õhtul pehme süsi',
    descriptionEn: 'Earthy warm parchment by day, soft charcoal by night'
  },
  {
    id: 'catppuccin',
    name: 'Catppuccin',
    nameEn: 'Catppuccin',
    description: 'Pehmed pastelsed toonid (Latte ja Mocha)',
    descriptionEn: 'Soft pastel contrast in Latte light and Mocha dark'
  }
];

export const PRESET_LOCATIONS: { name: string; lat: number; lng: number }[] = [
  { name: 'Tallinn', lat: 59.437, lng: 24.754 },
  { name: 'Tartu', lat: 58.378, lng: 26.729 },
  { name: 'Pärnu', lat: 58.385, lng: 24.497 },
  { name: 'Kuressaare', lat: 58.253, lng: 22.485 },
  { name: 'Narva', lat: 59.377, lng: 28.19 },
  { name: 'Viljandi', lat: 58.364, lng: 25.59 },
  { name: 'Rakvere', lat: 59.346, lng: 26.356 },
  { name: 'Võru', lat: 57.849, lng: 26.993 },
  { name: 'Haapsalu', lat: 58.943, lng: 23.541 },
  { name: 'Paide', lat: 58.886, lng: 25.557 }
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  currentPalette = 'meadow',
  onPaletteChange,
  locationName = 'Tallinn',
  springFrostDate = '05-20',
  autumnFrostDate = '09-25',
  advancedMode,
  initialTab = 'general',
  onLaunchTour,
  onboardingChecklistDismissed = false,
  onRestoreChecklist,
  onOpenShareGarden,
  onOpenPricing,
  onSaveSettings
}) => {
  const {
    exportBackup,
    importBackup,
    beds,
    journal,
    tasks,
    resetToDefaults,
    saveStatus,
    saveState,
    retrySave,
    weather,
    language,
    setLanguage,
    isDarkMode,
    toggleDarkMode,
    settings,
    t
  } = useGarden();

  const seedPacketsCount = useSeedInventoryStore((s) => s.packets?.length ?? 0);
  const rotationRecordsCount = useCropRotationStore(
    (s) => (s.successionSlots?.length ?? 0) + (s.historyRecords?.length ?? 0)
  );
  const soilRecordsCount = useSoilCareStore(
    (s) =>
      (s.soilChecks?.length ?? 0) +
      (s.compostBatches?.length ?? 0) +
      (s.feedLogs?.length ?? 0)
  );
  const journalPhotosCount = journal.filter(
    (entry) => typeof entry?.photoUrl === 'string' && entry.photoUrl.trim().length > 0
  ).length;

  const { user } = useAuth();
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<SettingsTabId>(initialTab);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [showComfortSection, setShowComfortSection] = useState(false);
  const [showFrostRemindersSection, setShowFrostRemindersSection] = useState(false);
  const [showShareSection, setShowShareSection] = useState(false);
  const [showStorageSection, setShowStorageSection] = useState(false);

  useEffect(() => {
    if (!user) {
      setIsAdmin(false);
      return;
    }
    const controller = new AbortController();
    void checkIsClientAdmin(user, controller.signal).then((allowed) => {
      if (!controller.signal.aborted) setIsAdmin(allowed);
    });
    return () => {
      controller.abort();
    };
  }, [user]);

  useEffect(() => {
    if (!isAdmin && activeTab === 'admin') {
      setActiveTab('general');
    }
  }, [isAdmin, activeTab]);

  const [selectedPalette, setSelectedPalette] = useState<ColorPalette>(() => {
    if (typeof document !== 'undefined' && document.documentElement.dataset.palette) {
      const p = document.documentElement.dataset.palette as ColorPalette;
      if (PALETTE_OPTIONS.some((opt) => opt.id === p)) return p;
    }
    try {
      const stored = localStorage.getItem('kulv-palette') as ColorPalette;
      if (stored && PALETTE_OPTIONS.some((opt) => opt.id === stored)) return stored;
    } catch {
      // ignore
    }
    return currentPalette;
  });

  const [location, setLocation] = useState(locationName);
  const [lat, setLat] = useState(
    () => PRESET_LOCATIONS.find((l) => l.name === locationName)?.lat || 59.437
  );
  const [lng, setLng] = useState(
    () => PRESET_LOCATIONS.find((l) => l.name === locationName)?.lng || 24.754
  );
  const [springFrost, setSpringFrost] = useState(springFrostDate);
  const [autumnFrost, setAutumnFrost] = useState(autumnFrostDate);
  const [isAdvancedMode, setIsAdvancedMode] = useState<boolean>(() =>
    Boolean(advancedMode ?? settings?.advancedMode)
  );
  const [backupStatus, setBackupStatus] = useState<{
    type: 'success' | 'error' | 'info';
    message: string;
  } | null>(null);
  const [pendingRestore, setPendingRestore] = useState<{
    rawJson: string;
    fileName: string;
    bedsCount: number;
    journalCount: number;
    tasksCount: number;
    seedPacketsCount: number;
    rotationRecordsCount: number;
    soilRecordsCount: number;
    exportedAt?: string;
  } | null>(null);
  const [isRestoring, setIsRestoring] = useState(false);
  const [reminderPrefs, setReminderPrefs] = useState<FrostReminderPreferences>(() =>
    loadFrostReminderPrefs()
  );
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    getBrowserNotificationPermission()
  );
  const [icsFeedback, setIcsFeedback] = useState<string | null>(null);
  const [comfortPrefs, setComfortPrefs] = useState<ComfortPreferences>(() =>
    loadComfortPreferences()
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleComfortEvent = () => setComfortPrefs(loadComfortPreferences());
    window.addEventListener(COMFORT_PREFS_EVENT, handleComfortEvent);
    return () => window.removeEventListener(COMFORT_PREFS_EVENT, handleComfortEvent);
  }, []);

  const toggleComfortSetting = (key: 'calmFocusMode' | 'easyReadMode' | 'reducedMotion') => {
    const current = loadComfortPreferences();
    const next = updateComfortPreferences({ [key]: !current[key] });
    setComfortPrefs(next);
  };

  const fileInputRef = useRef<HTMLInputElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const dialogPanelRef = useRef<HTMLDivElement>(null);
  const tabBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const updateReminderPrefs = (patch: Partial<FrostReminderPreferences>) => {
    const current = loadFrostReminderPrefs();
    const next = { ...current, ...patch };
    saveFrostReminderPrefs(next);
    setReminderPrefs(next);
  };

  const handleToggleBrowserNotifications = async () => {
    if (reminderPrefs.browserNotificationsEnabled) {
      updateReminderPrefs({ browserNotificationsEnabled: false });
      return;
    }
    const perm = await requestCalmNotificationPermission();
    setNotifPermission(perm);
    if (perm === 'granted') {
      updateReminderPrefs({ enabled: true, browserNotificationsEnabled: true });
    } else {
      updateReminderPrefs({ browserNotificationsEnabled: false });
    }
  };

  const handleExportFrostIcs = () => {
    const upcoming = evaluateUpcomingFrost(weather, reminderPrefs.frostThresholdC, 5)?.days ?? [];
    const ics = buildFrostRemindersIcs({
      locationName: location || 'Tallinn',
      springFrostDate: springFrost,
      autumnFrostDate: autumnFrost,
      upcomingFrostDays: upcoming,
      language: language === 'en' ? 'en' : 'et'
    });
    downloadIcsFile(`kulv_frost_reminders_${(location || 'aed').toLowerCase()}.ics`, ics);
    setIcsFeedback(
      language === 'en'
        ? 'Calendar file (.ics) downloaded with frost milestones.'
        : 'Kalendrifail (.ics) öökülma meelespeadega alla laaditud.'
    );
  };

  useEffect(() => {
    if (currentPalette) {
      setSelectedPalette(currentPalette);
    }
  }, [currentPalette]);

  useDialogFocusTrap({
    isOpen,
    containerRef: dialogPanelRef,
    onClose,
    initialFocusRef: closeBtnRef
  });

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialTab);
    setShowResetConfirm(false);
    setPendingRestore(null);
  }, [isOpen, initialTab]);

  useEffect(() => {
    setLocation(locationName);
    const preset = PRESET_LOCATIONS.find((l) => l.name === locationName);
    if (preset) {
      setLat(preset.lat);
      setLng(preset.lng);
    }
  }, [locationName]);

  useEffect(() => {
    setSpringFrost(springFrostDate);
  }, [springFrostDate]);

  useEffect(() => {
    setAutumnFrost(autumnFrostDate);
  }, [autumnFrostDate]);

  useEffect(() => {
    setIsAdvancedMode(Boolean(advancedMode ?? settings?.advancedMode));
  }, [advancedMode, settings?.advancedMode, isOpen]);

  const handlePaletteSelect = (palette: ColorPalette) => {
    setSelectedPalette(palette);
    applyPaletteToDOM(palette);
    if (onPaletteChange) {
      onPaletteChange(palette);
    }
  };

  const handleSelectPreset = (preset: { name: string; lat: number; lng: number }) => {
    setLocation(preset.name);
    setLat(preset.lat);
    setLng(preset.lng);
  };

  const MAX_BACKUP_BYTES = 5 * 1024 * 1024;
  const isEn = language === 'en';

  const handleExport = () => {
    exportBackup();
    setBackupStatus({
      type: 'success',
      message: isEn
        ? `Backup downloaded (${formatCount(beds.length, { one: '{count} bed', other: '{count} beds' }, 'en')}, ${formatCount(journal.length, { one: '{count} journal entry', other: '{count} journal entries' }, 'en')}).`
        : `Varukoopia alla laaditud (${formatEtCount(beds.length, 'peenar', 'peenart')}, ${formatEtCount(journal.length, 'päeviku sissekanne', 'päeviku sissekannet')}).`
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const resetInput = () => {
      if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const isJsonFile =
      file.name.toLowerCase().endsWith('.json') ||
      file.type === 'application/json' ||
      file.type === 'text/json';
    if (!isJsonFile) {
      setBackupStatus({
        type: 'error',
        message: isEn
          ? 'Choose a KÜLV .json backup file exported from Settings → Data.'
          : 'Vali KÜLV .json varukoopia fail, mis on eksporditud Seaded → Andmed vaatest.'
      });
      resetInput();
      return;
    }

    if (file.size > MAX_BACKUP_BYTES) {
      setBackupStatus({
        type: 'error',
        message: isEn
          ? 'Backup file exceeds the 5 MB limit. Export a smaller backup or choose another .json file.'
          : 'Varukoopia fail ületab 5 MB piiri. Ekspordi väiksem varukoopia või vali teine .json fail.'
      });
      resetInput();
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result;
      if (typeof content !== 'string' || content.trim().length === 0) {
        setPendingRestore(null);
        setBackupStatus({
          type: 'error',
          message: isEn
            ? 'This backup file is empty. Choose a different KÜLV .json backup file and try again.'
            : 'Valitud varukoopia fail on tühi. Vali teine KÜLV .json varukoopia fail ja proovi uuesti.'
        });
        return;
      }

      try {
        const parsed = JSON.parse(content) as Record<string, unknown>;
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          throw new Error('invalid');
        }
        const hasRecognizedPayload =
          Array.isArray(parsed.beds) ||
          Array.isArray(parsed.journal) ||
          Array.isArray(parsed.tasks) ||
          Boolean(parsed.settings && typeof parsed.settings === 'object');

        if (!hasRecognizedPayload) {
          setPendingRestore(null);
          setBackupStatus({
            type: 'error',
            message: isEn
              ? 'This JSON file is not a KÜLV garden backup. Choose a .json file exported from KÜLV.'
              : 'See JSON-fail ei ole KÜLV aiavarukoopia. Vali KÜLV-ist eksporditud .json fail.'
          });
          return;
        }

        const exportedAtRaw =
          typeof parsed.exportedAt === 'string' ? parsed.exportedAt.slice(0, 10) : undefined;
        const parsedCounts = computeGardenDomainCounts(parsed as Partial<GardenBackup>);

        setBackupStatus(null);
        setPendingRestore({
          rawJson: content,
          fileName: file.name,
          bedsCount: parsedCounts.beds,
          journalCount: parsedCounts.journal,
          tasksCount: parsedCounts.tasks,
          seedPacketsCount: parsedCounts.seedPackets,
          rotationRecordsCount: parsedCounts.rotationRecords,
          soilRecordsCount: parsedCounts.soilRecords,
          exportedAt: exportedAtRaw
        });
      } catch {
        setPendingRestore(null);
        setBackupStatus({
          type: 'error',
          message: isEn
            ? 'Unable to read this backup file. Check that it is an unmodified KÜLV .json backup and try again.'
            : 'Varukoopia faili ei saanud lugeda. Kontrolli, et see on muutmata KÜLV .json fail, ja proovi uuesti.'
        });
      }
    };

    reader.onerror = () => {
      setPendingRestore(null);
      setBackupStatus({
        type: 'error',
        message: isEn
          ? 'Unable to read the selected file. Check file permissions and choose the backup again.'
          : 'Valitud faili ei saanud lugeda. Kontrolli faili õigusi ja vali varukoopia uuesti.'
      });
    };
    reader.readAsText(file);
    resetInput();
  };

  const handleConfirmRestore = async () => {
    if (!pendingRestore || isRestoring) return;
    setIsRestoring(true);
    try {
      const result = await importBackup(pendingRestore.rawJson);
      setBackupStatus({ type: result.success ? 'success' : 'error', message: result.message });
      if (result.success) {
        setPendingRestore(null);
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : isEn
            ? 'Backup import failed.'
            : 'Varukoopia import ebaõnnestus.';
      setBackupStatus({ type: 'error', message });
    } finally {
      setIsRestoring(false);
    }
  };

  const handleCancelRestore = () => {
    setPendingRestore(null);
  };

  if (!isOpen) return null;

  const activePaletteInfo = PALETTE_OPTIONS.find((opt) => opt.id === selectedPalette);

  const tabs: { id: SettingsTabId; label: string; icon: React.ReactNode }[] = [
    {
      id: 'general',
      label: isEn ? 'General' : 'Üldine',
      icon: <Sliders size={15} aria-hidden="true" />
    },
    {
      id: 'garden',
      label: isEn ? 'Garden & Frost' : 'Aed ja külmad',
      icon: <MapPin size={15} aria-hidden="true" />
    },
    {
      id: 'data',
      label: isEn ? 'Data & Backup' : 'Andmed',
      icon: <Database size={15} aria-hidden="true" />
    },
    ...(isAdmin
      ? [
          {
            id: 'admin' as const,
            label: isEn ? 'Admin' : 'Haldus',
            icon: <Shield size={15} aria-hidden="true" />
          }
        ]
      : [])
  ];

  const storageStatusText =
    saveStatus === 'error'
      ? isEn
        ? 'Save failed'
        : 'Salvestusviga'
      : saveStatus === 'degraded'
        ? isEn
          ? 'Fallback storage active'
          : 'Varumälu aktiivne'
        : saveStatus === 'saving'
          ? isEn
            ? 'Saving...'
            : 'Salvestan...'
          : isEn
            ? 'Saved offline'
            : 'Salvestatud';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
      data-testid="settings_modal_backdrop"
      className="kulv-backdrop-enter fixed inset-0 z-[1150] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        ref={dialogPanelRef}
        data-testid="settings_modal_panel"
        onClick={(e) => e.stopPropagation()}
        className={`kulv-modal-enter w-full ${
          activeTab === 'admin' ? 'sm:max-w-[760px]' : 'sm:max-w-[540px]'
        } max-h-[92vh] rounded-t-2xl sm:rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] shadow-xl flex flex-col overflow-hidden transition-[max-width] duration-200`}
      >
        {/* Archival Vellum Modal Header + Mobile Grab Handle */}
        <div className="kulv-herbarium-surface border-b border-[var(--kulv-border,#C9BFA9)] shrink-0">
          <div className="sm:hidden flex justify-center pt-2 pb-0.5" aria-hidden="true">
            <div className="w-10 h-1 rounded-full bg-[var(--kulv-border,#C9BFA9)]" />
          </div>

          <div className="flex items-center justify-between gap-2.5 sm:gap-3 px-3.5 sm:px-5 py-2.5 sm:py-3.5">
            <div className="min-w-0">
              <h2
                id="settings-title"
                className="font-serif-display m-0 text-lg sm:text-xl font-bold text-[var(--kulv-text,#2A2E24)] truncate"
              >
                {t('settings_title')}
              </h2>
              <p className="m-0 mt-0.5 text-xs text-[var(--kulv-text-muted,#5F675A)] truncate">
                {isEn
                  ? 'Appearance, frost dates, and local garden backups'
                  : 'Välimus, öökülmade ajad ja kohalikud varukoopiad'}
              </p>
            </div>

            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              aria-label={isEn ? 'Close settings' : 'Sulge seaded'}
              className="kulv-spring-press w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl border border-transparent bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] flex items-center justify-center cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)]"
            >
              <X size={20} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Calm 3-Tab Switcher */}
        <div className="px-3.5 sm:px-5 pt-2.5 sm:pt-3 pb-2 border-b border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)]">
          <div
            role="tablist"
            aria-label={isEn ? 'Settings sections' : 'Seadete jaotised'}
            className={`grid ${
              tabs.length === 4 ? 'grid-cols-4' : 'grid-cols-3'
            } gap-1 p-1 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]`}
          >
            {tabs.map((tab, idx) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabBtnRefs.current[idx] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`settings_tab_${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(e) => {
                    let nextIdx: number | null = null;
                    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
                    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
                    else if (e.key === 'Home') nextIdx = 0;
                    else if (e.key === 'End') nextIdx = tabs.length - 1;
                    if (nextIdx !== null) {
                      e.preventDefault();
                      setActiveTab(tabs[nextIdx].id);
                      tabBtnRefs.current[nextIdx]?.focus();
                    }
                  }}
                  className={`kulv-spring-press min-h-[44px] px-1.5 sm:px-2.5 py-1.5 rounded-lg border-none text-xs flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)] ${
                    active
                      ? 'bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] font-bold shadow-xs'
                      : 'bg-transparent text-[var(--kulv-text-muted,#5F675A)] font-semibold hover:text-[var(--kulv-text,#2A2E24)]'
                  }`}
                >
                  {tab.icon}
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>
          <p
            data-testid="settings_tab_helper"
            className="m-0 mt-2 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed"
          >
            {activeTab === 'general'
              ? isEn
                ? 'Appearance, language, and reading comfort switches apply right away.'
                : 'Valgusrežiim, keel, värvipalett ja lugemismugavus rakenduvad kohe.'
              : activeTab === 'garden'
                ? isEn
                  ? 'Set your location and frost window so sowing dates match your garden.'
                  : 'Määra oma asukoht ja öökülmaajad, et külvikalender sobiks täpselt sinu aiaga.'
                : activeTab === 'admin'
                  ? isEn
                    ? 'Owner-only billing analytics, Estonian county subscribers, Cloud SQL pool health, and Firestore sync.'
                    : 'Ainult omanikule nähtav arveldusanalüütika, maakondlikud tellijad, Cloud SQL ja Firestore olek.'
                  : isEn
                    ? 'Keep your garden backed up locally, or connect Google Cloud Sync across devices.'
                    : 'Hoia oma aed turvaliselt varundatuna või sünkrooni see Google kontoga seadmete vahel.'}
          </p>
        </div>

        {/* Scrollable Tab Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-3.5 sm:px-5 py-3 sm:py-4 flex flex-col gap-3.5 sm:gap-5">
          {/* TAB 1: General & Appearance (default — keeps primary toggles & E2E targets immediate) */}
          {activeTab === 'general' && (
            <>
              {/* Appearance Mode (Light / Dark) */}
              <section className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[var(--kulv-text,#2A2E24)]">
                    {isEn ? 'Appearance' : 'Valgusrežiim'}
                  </span>
                  <span className="text-xs text-[var(--kulv-text-muted,#5F675A)]">
                    {isDarkMode
                      ? isEn
                        ? 'Dark mode active'
                        : 'Tume režiim aktiivne'
                      : isEn
                        ? 'Light mode active'
                        : 'Hele režiim aktiivne'}
                  </span>
                </div>
                <div
                  role="group"
                  aria-label={isEn ? 'Appearance mode' : 'Valgusrežiim'}
                  className="grid grid-cols-2 gap-2"
                >
                  <button
                    type="button"
                    data-testid="settings_theme_light_btn"
                    aria-pressed={!isDarkMode}
                    onClick={() => {
                      if (isDarkMode) toggleDarkMode();
                    }}
                    className={`kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border text-xs flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap ${
                      !isDarkMode
                        ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] font-bold'
                        : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] font-semibold hover:border-[var(--kulv-primary,#4F6B45)]'
                    }`}
                  >
                    <Sun size={16} aria-hidden="true" />
                    <span>{isEn ? 'Light' : 'Hele'}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="settings_theme_dark_btn"
                    aria-pressed={isDarkMode}
                    onClick={() => {
                      if (!isDarkMode) toggleDarkMode();
                    }}
                    className={`kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border text-xs flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap ${
                      isDarkMode
                        ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] font-bold'
                        : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] font-semibold hover:border-[var(--kulv-primary,#4F6B45)]'
                    }`}
                  >
                    <Moon size={16} aria-hidden="true" />
                    <span>{isEn ? 'Dark' : 'Tume'}</span>
                  </button>
                </div>
              </section>

              {/* Language */}
              <section className="flex flex-col gap-2">
                <div className="flex items-center gap-1.5 text-sm font-semibold text-[var(--kulv-text,#2A2E24)]">
                  <Globe size={15} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                  <span>{isEn ? 'Language' : 'Rakenduse keel'}</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    aria-pressed={language === 'et'}
                    onClick={() => setLanguage('et')}
                    className={`kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border text-xs cursor-pointer whitespace-nowrap ${
                      language === 'et'
                        ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] font-bold'
                        : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] font-semibold hover:border-[var(--kulv-primary,#4F6B45)]'
                    }`}
                  >
                    Eesti keel
                  </button>
                  <button
                    type="button"
                    aria-pressed={language === 'en'}
                    onClick={() => setLanguage('en')}
                    className={`kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border text-xs cursor-pointer whitespace-nowrap ${
                      language === 'en'
                        ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] font-bold'
                        : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] font-semibold hover:border-[var(--kulv-primary,#4F6B45)]'
                    }`}
                  >
                    English
                  </button>
                </div>
              </section>

              {/* Color Palette */}
              <section className="flex flex-col gap-1.5">
                <label
                  htmlFor="palette-select"
                  className="text-sm font-semibold text-[var(--kulv-text,#2A2E24)]"
                >
                  {isEn ? 'Color palette' : 'Värvipalett'}
                </label>
                <select
                  id="palette-select"
                  data-testid="palette-select"
                  value={selectedPalette}
                  onChange={(e) => handlePaletteSelect(e.target.value as ColorPalette)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-base sm:text-sm text-[var(--kulv-text,#2A2E24)] cursor-pointer"
                >
                  {PALETTE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {isEn ? opt.nameEn : opt.name}
                    </option>
                  ))}
                </select>
                {activePaletteInfo && (
                  <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? activePaletteInfo.descriptionEn : activePaletteInfo.description}
                  </p>
                )}
              </section>

              {/* Focus & Sensory Comfort (ADHD-Friendly Controls — collapsed by default) */}
              <section
                data-testid="settings_comfort_section"
                className="shrink-0 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/50 overflow-hidden"
              >
                <button
                  type="button"
                  data-testid="settings_comfort_expander_toggle"
                  aria-expanded={showComfortSection}
                  onClick={() => setShowComfortSection((prev) => !prev)}
                  className="w-full min-h-[48px] px-3 sm:px-4 py-2.5 bg-transparent border-0 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-[var(--kulv-surface-muted,#EFE6D4)]/75 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
                      {isEn ? 'Focus & Sensory Comfort' : 'Fookus ja lugemismugavus'}
                    </div>
                    <p className="m-0 mt-0.5 text-xs text-[var(--kulv-text-muted,#5F675A)]">
                      {(() => {
                        const enabledCount =
                          (comfortPrefs.calmFocusMode ? 1 : 0) +
                          (comfortPrefs.easyReadMode ? 1 : 0) +
                          (comfortPrefs.reducedMotion ? 1 : 0);
                        if (enabledCount > 0) {
                          return isEn
                            ? `${enabledCount} active · Calm focus, easy read & motion`
                            : `${enabledCount} sees · Fookus, suur kiri ja liikumine`;
                        }
                        return isEn
                          ? 'Calm focus, easy read & reduced motion'
                          : 'Rahulik fookus, suurem kiri ja vähem animatsioone';
                      })()}
                    </p>
                  </div>
                  {showComfortSection ? (
                    <ChevronUp size={16} className="text-[var(--kulv-text-muted,#5F675A)] shrink-0" aria-hidden="true" />
                  ) : (
                    <ChevronDown size={16} className="text-[var(--kulv-text-muted,#5F675A)] shrink-0" aria-hidden="true" />
                  )}
                </button>

                {showComfortSection && (
                  <div className="px-3 sm:px-4 pb-3 sm:pb-4 pt-2 border-t border-[var(--kulv-border,#C9BFA9)]/65 flex flex-col gap-2.5 sm:gap-3">
                    {[
                      {
                        key: 'calmFocusMode' as const,
                        testId: 'settings_toggle_calm_focus',
                        title: isEn ? 'Calm focus (one step at a time)' : 'Rahulik fookus (üks samm korraga)',
                        desc: isEn
                          ? 'Spotlight one task with a silent 5/10/15m timer and tuck extra panels away.'
                          : 'Tõstab esile ühe aiatöö vaikse 5/10/15 min taimeriga ja peidab lisapaneelid.'
                      },
                      {
                        key: 'easyReadMode' as const,
                        testId: 'settings_toggle_easy_read',
                        title: isEn ? 'Easy read typography' : 'Mugav lugemisvaade (suurem kiri)',
                        desc: isEn
                          ? 'Slightly larger text size and airier line spacing for easier scanning.'
                          : 'Veidi suurem kiri ja õhulisem reavahe rahulikumaks lugemiseks.'
                      },
                      {
                        key: 'reducedMotion' as const,
                        testId: 'settings_toggle_reduced_motion',
                        title: isEn ? 'Still mode (reduced motion)' : 'Rahulik liikumine (vähem animatsioone)',
                        desc: isEn
                          ? 'Turns off transitions and animations across KÜLV.'
                          : 'Peatab üleminekud ja animatsioonid kogu rakenduses.'
                      }
                    ].map((item) => {
                      const active = comfortPrefs[item.key];
                      return (
                        <div
                          key={item.key}
                          className="flex items-center justify-between gap-3 pt-2.5 border-t border-[var(--kulv-border,#C9BFA9)]/65 first:pt-0 first:border-t-0"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                              {item.title}
                            </div>
                            <div className="text-[11.5px] text-[var(--kulv-text-muted,#5F675A)] mt-0.5 leading-snug">
                              {item.desc}
                            </div>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={active}
                            data-testid={item.testId}
                            aria-label={item.title}
                            onClick={() => toggleComfortSetting(item.key)}
                            className={`kulv-spring-press min-h-[44px] min-w-[60px] px-2.5 rounded-lg border text-xs font-semibold cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] focus-visible:ring-offset-1 ${
                              active
                                ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                                : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text-muted,#5F675A)] hover:border-[var(--kulv-primary,#4F6B45)]'
                            }`}
                          >
                            {active ? (isEn ? 'On' : 'Sees') : isEn ? 'Off' : 'Väljas'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Workspace Complexity (Simple vs Advanced) */}
              <section className="p-3 sm:p-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/65 flex items-center justify-between gap-2.5 sm:gap-3">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
                    {isEn ? 'Advanced workspace tools' : 'Täiustatud režiim'}
                  </div>
                  <p className="m-0 mt-1 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
                    {isEn
                      ? 'Simple mode stays calm and focused. Enable to unlock parcel lookup, custom bed shapes, and yard structures.'
                      : 'Tavarežiim hoiab vaate rahulikuna. Lülita sisse krundiotsingu, vabakujuliste peenarde ja hoonete avamiseks.'}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={isAdvancedMode}
                  aria-label={isEn ? 'Toggle Advanced Mode' : 'Lülita Täiustatud režiim'}
                  data-testid="settings_advanced_mode_toggle"
                  onClick={() => setIsAdvancedMode((prev) => !prev)}
                  className="inline-flex items-center justify-center min-w-[48px] min-h-[44px] rounded-xl bg-transparent border-none cursor-pointer shrink-0 p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] focus-visible:ring-offset-1"
                >
                  <span
                    aria-hidden="true"
                    className={`relative flex items-center w-12 h-7 rounded-full transition-colors ${
                      isAdvancedMode
                        ? 'bg-[var(--kulv-primary,#4F6B45)]'
                        : 'bg-[var(--kulv-border,#C9BFA9)]'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-[var(--kulv-surface,#FFFDF8)] shadow-xs transition-transform ${
                        isAdvancedMode ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </span>
                </button>
              </section>

              {/* Onboarding & Guided Tour */}
              {(onLaunchTour || onRestoreChecklist) && (
                <section
                  data-testid="settings_onboarding_section"
                  className="p-3 sm:p-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/65 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3"
                >
                  <div className="min-w-[180px] flex-1">
                    <div className="text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
                      {isEn ? 'Onboarding & Quick Tour' : 'Alustamine ja kiirtutvustus'}
                    </div>
                    <p className="m-0 mt-0.5 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
                      {isEn
                        ? 'Revisit the 3-step tour or restore the Home checklist.'
                        : 'Vaata uuesti 3-sammulist kiirtutvustust või too avalehe meelespea tagasi.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {onLaunchTour && (
                      <button
                        type="button"
                        data-testid="settings_launch_tour_btn"
                        onClick={() => {
                          onClose();
                          onLaunchTour();
                        }}
                        className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] text-xs font-bold cursor-pointer whitespace-nowrap hover:bg-[var(--kulv-primary-soft,#E2ECE3)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                      >
                        {isEn ? 'Start Quick Tour' : 'Ava kiirtutvustus'}
                      </button>
                    )}
                    {onboardingChecklistDismissed && onRestoreChecklist && (
                      <button
                        type="button"
                        data-testid="settings_restore_checklist_btn"
                        onClick={onRestoreChecklist}
                        className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold cursor-pointer whitespace-nowrap hover:border-[var(--kulv-primary,#4F6B45)]"
                      >
                        {isEn ? 'Show Home Checklist' : 'Näita avalehe meelespead'}
                      </button>
                    )}
                  </div>
                </section>
              )}
              {/* Install App (PWA) — auto-hides when already running standalone */}
              <PwaInstallButton language={language} variant="card" />
            </>
          )}

          {/* TAB 2: Garden & Frost */}
          {activeTab === 'garden' && (
            <>
              {/* Nordic Agroclimatic Zones */}
              <section className="flex flex-col gap-2">
                <div className="text-sm font-semibold text-[var(--kulv-text,#2A2E24)]">
                  {isEn
                    ? 'Nordic climate zone (auto frost dates)'
                    : 'Eesti kliimapiirkond (öökülmad ja soojussumma)'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {Object.values(NORDIC_REGIONAL_FROST_DATA).map((zone) => {
                    const isSelected =
                      springFrost === zone.springFrostDate && autumnFrost === zone.autumnFrostDate;
                    return (
                      <button
                        key={zone.id}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => {
                          setSpringFrost(zone.springFrostDate);
                          setAutumnFrost(zone.autumnFrostDate);
                          if (zone.id === 'north_coast') {
                            setLocation('Tallinn');
                            setLat(59.437);
                            setLng(24.754);
                          } else if (zone.id === 'southeast') {
                            setLocation('Tartu');
                            setLat(58.378);
                            setLng(26.729);
                          } else if (zone.id === 'central') {
                            setLocation('Paide');
                            setLat(58.887);
                            setLng(25.568);
                          } else if (zone.id === 'islands') {
                            setLocation('Kuressaare');
                            setLat(58.253);
                            setLng(22.485);
                          }
                        }}
                        className={`kulv-spring-press min-h-[52px] px-3 py-2 rounded-xl border text-left cursor-pointer ${
                          isSelected
                            ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                            : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
                        }`}
                      >
                        <div className="text-xs font-bold">
                          {isEn ? zone.nameEn : zone.nameEt}
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] mt-0.5">
                          {zone.springFrostDate} – {zone.autumnFrostDate}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Location & Weather Coordinates */}
              <section className="flex flex-col gap-2.5">
                <div className="text-sm font-semibold text-[var(--kulv-text,#2A2E24)]">
                  {isEn ? 'Garden location & weather station' : 'Aia asukoht ja ilmajaam'}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {PRESET_LOCATIONS.map((preset) => {
                    const active = location === preset.name;
                    return (
                      <button
                        key={preset.name}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleSelectPreset(preset)}
                        className={`kulv-spring-press min-h-[44px] px-3 py-1.5 rounded-xl border text-xs cursor-pointer whitespace-nowrap ${
                          active
                            ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] font-bold'
                            : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] font-semibold hover:border-[var(--kulv-primary,#4F6B45)]'
                        }`}
                      >
                        {preset.name}
                      </button>
                    );
                  })}
                </div>

                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? 'Location name' : 'Asukoha nimi'}
                  </span>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder={isEn ? 'e.g. Tallinn, Tartu, Home Garden' : 'nt. Tallinn, Tartu, Koduaed'}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-base sm:text-sm text-[var(--kulv-text,#2A2E24)]"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                      {isEn ? 'Latitude (°N)' : 'Laiuskraad (°N)'}
                    </span>
                    <input
                      type="number"
                      step="0.001"
                      value={lat}
                      onChange={(e) => setLat(parseFloat(e.target.value) || 59.437)}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-base sm:text-sm font-mono tabular-nums text-[var(--kulv-text,#2A2E24)]"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                      {isEn ? 'Longitude (°E)' : 'Pikkuskraad (°E)'}
                    </span>
                    <input
                      type="number"
                      step="0.001"
                      value={lng}
                      onChange={(e) => setLng(parseFloat(e.target.value) || 24.754)}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-base sm:text-sm font-mono tabular-nums text-[var(--kulv-text,#2A2E24)]"
                    />
                  </label>
                </div>

                {/* Frost Dates */}
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                      {isEn ? 'Last spring frost (MM-DD)' : 'Kevadine öökülmavaba (KK-PP)'}
                    </span>
                    <input
                      type="text"
                      value={springFrost}
                      onChange={(e) => setSpringFrost(e.target.value)}
                      placeholder="05-20"
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-base sm:text-sm font-mono tabular-nums text-[var(--kulv-text,#2A2E24)]"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                      {isEn ? 'First autumn frost (MM-DD)' : 'Sügisese öökülma algus (KK-PP)'}
                    </span>
                    <input
                      type="text"
                      value={autumnFrost}
                      onChange={(e) => setAutumnFrost(e.target.value)}
                      placeholder="09-25"
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-base sm:text-sm font-mono tabular-nums text-[var(--kulv-text,#2A2E24)]"
                    />
                  </label>
                </div>

                {/* Quiet Weather Feed Summary */}
                {weather && (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--kulv-text-muted,#5F675A)] pt-1">
                    <span className="inline-flex items-center gap-1">
                      <Thermometer size={13} aria-hidden="true" />
                      <span className="font-mono tabular-nums">
                        {weather.temperature}°C · {weather.weatherDescription}
                      </span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Compass size={13} aria-hidden="true" />
                      <span>{weather.timezone || 'Europe/Tallinn'}</span>
                    </span>
                  </div>
                )}
              </section>

              {/* Calm Frost Alerts & Seasonal Reminders (collapsed by default) */}
              <section
                data-testid="settings_frost_reminders_section"
                className="shrink-0 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 overflow-hidden"
              >
                <button
                  type="button"
                  data-testid="settings_frost_reminders_expander_toggle"
                  aria-expanded={showFrostRemindersSection}
                  onClick={() => setShowFrostRemindersSection((prev) => !prev)}
                  className="w-full min-h-[48px] px-3 sm:px-4 py-2.5 bg-transparent border-0 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-[var(--kulv-surface-muted,#EFE6D4)]/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
                      <Bell size={15} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
                      <span>
                        {isEn ? 'Frost alerts & calendar export' : 'Öökülma meelespead ja .ics eksport'}
                      </span>
                    </div>
                    <p className="m-0 mt-0.5 text-xs text-[var(--kulv-text-muted,#5F675A)]">
                      {reminderPrefs.enabled
                        ? isEn
                          ? 'On · Quiet banner and optional browser alerts'
                          : 'Sees · Rahulik hoiatus ja valikulised teavitused'
                        : isEn
                          ? 'Off · Tap to enable alerts or export .ics'
                          : 'Väljas · Klõpsa teavituste või .ics ekspordi jaoks'}
                    </p>
                  </div>
                  {showFrostRemindersSection ? (
                    <ChevronUp size={16} className="text-[var(--kulv-text-muted,#5F675A)] shrink-0" aria-hidden="true" />
                  ) : (
                    <ChevronDown size={16} className="text-[var(--kulv-text-muted,#5F675A)] shrink-0" aria-hidden="true" />
                  )}
                </button>
                {showFrostRemindersSection && (
                  <div className="px-3 sm:px-4 pb-3 sm:pb-4 pt-2 border-t border-[var(--kulv-border,#C9BFA9)]/65 flex flex-col gap-2.5 sm:gap-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                      {isEn ? 'Show frost risk banner on Home' : 'Näita Avalehel öökülma hoiatust'}
                    </div>
                    <p className="m-0 mt-0.5 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
                      {isEn
                        ? 'Whenever a forecast night drops below your frost threshold.'
                        : 'Kui öine prognoos langeb alla Sinu läve.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={reminderPrefs.enabled}
                    aria-label={isEn ? 'Toggle frost alerts' : 'Lülita öökülma meelespead'}
                    data-testid="settings_frost_alerts_switch"
                    onClick={() => updateReminderPrefs({ enabled: !reminderPrefs.enabled })}
                    className="inline-flex items-center justify-center min-w-[48px] min-h-[44px] rounded-xl bg-transparent border-none cursor-pointer shrink-0 p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] focus-visible:ring-offset-1"
                  >
                    <span
                      aria-hidden="true"
                      className={`relative flex items-center w-12 h-7 rounded-full transition-colors ${
                        reminderPrefs.enabled
                          ? 'bg-[var(--kulv-primary,#4F6B45)]'
                          : 'bg-[var(--kulv-border,#C9BFA9)]'
                      }`}
                    >
                      <span
                        className={`block w-5 h-5 rounded-full bg-[var(--kulv-surface,#FFFDF8)] shadow-xs transition-transform ${
                          reminderPrefs.enabled ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </span>
                  </button>
                </div>

                {/* Frost Threshold Selector */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? 'Alert when night low ≤' : 'Hoiata, kui öösel ≤'}
                  </span>
                  <div
                    role="group"
                    aria-label={isEn ? 'Frost alert temperature threshold' : 'Öökülma lävitemperatuur'}
                    className="inline-flex items-center gap-1 p-1 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)]"
                  >
                    {[0, 2, 4].map((temp) => {
                      const active = reminderPrefs.frostThresholdC === temp;
                      return (
                        <button
                          key={temp}
                          type="button"
                          aria-pressed={active}
                          data-testid={`frost_threshold_${temp}`}
                          onClick={() => updateReminderPrefs({ frostThresholdC: temp })}
                          className={`kulv-spring-press min-h-[44px] px-3 py-1 rounded-lg border-none text-xs font-mono tabular-nums cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                            active
                              ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] font-bold'
                              : 'bg-transparent text-[var(--kulv-text,#2A2E24)] font-semibold hover:bg-[var(--kulv-surface-muted,#EFE6D4)]'
                          }`}
                        >
                          {temp}°C
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Optional Browser Notifications & Calendar (.ics) Export */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {notifPermission !== 'unsupported' && (
                    <button
                      type="button"
                      data-testid="settings_browser_notif_btn"
                      onClick={() => {
                        void handleToggleBrowserNotifications();
                      }}
                      className={`kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                        reminderPrefs.browserNotificationsEnabled && notifPermission === 'granted'
                          ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                          : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
                      }`}
                    >
                      <Bell size={14} aria-hidden="true" />
                      <span>
                        {reminderPrefs.browserNotificationsEnabled && notifPermission === 'granted'
                          ? isEn
                            ? 'Browser alerts on'
                            : 'Brauseriteavitused sees'
                          : notifPermission === 'denied'
                            ? isEn
                              ? 'Blocked in browser'
                              : 'Brauseris blokeeritud'
                            : isEn
                              ? 'Enable browser alerts'
                              : 'Luba brauseriteavitused'}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    data-testid="settings_export_frost_ics_btn"
                    onClick={handleExportFrostIcs}
                    className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Calendar size={14} aria-hidden="true" />
                    <span>{isEn ? 'Export frost calendar (.ics)' : 'Ekspordi kalendrisse (.ics)'}</span>
                  </button>
                </div>

                {icsFeedback && (
                  <p role="status" className="kulv-organic-enter m-0 text-xs font-medium text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                    {icsFeedback}
                  </p>
                )}
                  </div>
                )}
              </section>
            </>
          )}

          {/* TAB 3: Data & Backup */}
          {activeTab === 'data' && (
            <>
              {/* Optional Google Account & Multi-Device Cloud Sync */}
              <CloudSyncPanel
                language={language}
                localCounts={{
                  beds: beds.length,
                  tasks: tasks.length,
                  journal: journal.length,
                  photos: journalPhotosCount,
                  seedPackets: seedPacketsCount,
                  rotationRecords: rotationRecordsCount,
                  soilRecords: soilRecordsCount
                }}
                onOpenPricing={
                  onOpenPricing
                    ? () => {
                        onClose();
                        onOpenPricing();
                      }
                    : undefined
                }
              />

              {/* Shareable Read-Only Garden Plan Snapshot (collapsed by default) */}
              {onOpenShareGarden && (
                <section
                  data-testid="settings_share_garden_section"
                  className="shrink-0 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 overflow-hidden"
                >
                  <button
                    type="button"
                    data-testid="settings_share_expander_toggle"
                    aria-expanded={showShareSection}
                    onClick={() => setShowShareSection((prev) => !prev)}
                    className="w-full min-h-[48px] px-3 sm:px-4 py-2.5 bg-transparent border-0 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-[var(--kulv-surface-muted,#EFE6D4)]/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
                        <Share2
                          size={15}
                          className="text-[var(--kulv-primary,#4F6B45)] shrink-0"
                          aria-hidden="true"
                        />
                        <span>
                          {isEn ? 'Share read-only garden plan' : 'Jaga kirjutuskaitstud aiaplaani'}
                        </span>
                      </div>
                      <p className="m-0 mt-0.5 text-xs text-[var(--kulv-text-muted,#5F675A)]">
                        {isEn
                          ? 'Optional revocable link to your bed layout'
                          : 'Valikuline tühistatav link peenraplaanile'}
                      </p>
                    </div>
                    {showShareSection ? (
                      <ChevronUp size={16} className="text-[var(--kulv-text-muted,#5F675A)] shrink-0" aria-hidden="true" />
                    ) : (
                      <ChevronDown size={16} className="text-[var(--kulv-text-muted,#5F675A)] shrink-0" aria-hidden="true" />
                    )}
                  </button>
                  {showShareSection && (
                    <div className="px-3 sm:px-4 pb-3 sm:pb-4 pt-2 border-t border-[var(--kulv-border,#C9BFA9)]/65 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
                      <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed flex-1 min-w-[200px]">
                        {isEn
                          ? 'Publish a private-data-free link to your bed layout and crop plan that you can update or revoke anytime.'
                          : 'Avalda privaatandmetest puhas link oma peenarde paigutusele ja külvikavale, mida saad igal ajal uuendada või tühistada.'}
                      </p>
                      <button
                        type="button"
                        data-testid="settings_open_share_garden_btn"
                        onClick={() => {
                          onClose();
                          onOpenShareGarden();
                        }}
                        className="kulv-spring-press min-h-[44px] px-4 py-2 rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] hover:bg-[var(--kulv-primary-soft,#E2ECE3)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <Share2 size={14} aria-hidden="true" />
                        <span>{isEn ? 'Manage share link' : 'Halda jagamislinki'}</span>
                      </button>
                    </div>
                  )}
                </section>
              )}

              {/* JSON Backup & Restore */}
              <section className="p-3 sm:p-4 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 flex flex-col gap-2.5 sm:gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
                    {isEn ? 'Backup & restore (JSON)' : 'Varukoopia ja andmehaldus (JSON)'}
                  </span>
                  <span className="text-xs font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn
                      ? `${formatCount(beds.length, { one: '{count} bed', other: '{count} beds' }, 'en')} · ${formatCount(journal.length, { one: '{count} note', other: '{count} notes' }, 'en')} · ${formatCount(tasks.length, { one: '{count} task', other: '{count} tasks' }, 'en')}`
                      : `${formatEtCount(beds.length, 'peenar', 'peenart')} · ${formatEtCount(journal.length, 'kirje', 'kirjet')} · ${formatEtCount(tasks.length, 'töö', 'tööd')}`}
                  </span>
                </div>

                <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
                  {isEn
                    ? 'Export your complete garden layout, beds, journal notes, tasks, seed vault, crop rotation, and soil logs to a local JSON file, or restore a saved snapshot anytime.'
                    : 'Salvesta kogu aia plaan, peenrad, päevik, aiatööd, seemnevaru, külvikord ja mullakirjed kohalikku JSON-faili või taasta varasem seis.'}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    data-testid="export_backup_btn"
                    onClick={handleExport}
                    className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <Download size={15} aria-hidden="true" />
                    <span>{isEn ? 'Export backup' : 'Ekspordi varukoopia'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <Upload size={15} aria-hidden="true" />
                    <span>{isEn ? 'Restore from file' : 'Taasta varukoopiast'}</span>
                  </button>
                </div>

                <input
                  type="file"
                  ref={fileInputRef}
                  accept=".json,application/json"
                  onChange={handleFileChange}
                  aria-label={isEn ? 'Choose backup JSON file' : 'Vali varukoopia JSON-fail'}
                  tabIndex={-1}
                  className="hidden"
                />

                {pendingRestore && (
                  <div
                    data-testid="backup_restore_preview"
                    className="kulv-organic-enter p-3.5 rounded-xl border border-[var(--kulv-primary,#4F6B45)]/60 bg-[var(--kulv-surface,#FFFDF8)] flex flex-col gap-2.5"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                        {isEn ? 'Confirm backup restore' : 'Kinnita varukoopia taastamine'}
                      </span>
                      <span className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] truncate max-w-[220px]">
                        {pendingRestore.fileName}
                        {pendingRestore.exportedAt ? ` · ${pendingRestore.exportedAt}` : ''}
                      </span>
                    </div>

                    <div className="text-xs font-mono tabular-nums text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] font-semibold">
                      {isEn
                        ? `${formatCount(pendingRestore.bedsCount, { one: '{count} bed', other: '{count} beds' }, 'en')} · ${formatCount(pendingRestore.journalCount, { one: '{count} note', other: '{count} notes' }, 'en')} · ${formatCount(pendingRestore.tasksCount, { one: '{count} task', other: '{count} tasks' }, 'en')}`
                        : `${formatEtCount(pendingRestore.bedsCount, 'peenar', 'peenart')} · ${formatEtCount(pendingRestore.journalCount, 'kirje', 'kirjet')} · ${formatEtCount(pendingRestore.tasksCount, 'töö', 'tööd')}`}
                    </div>

                    {(pendingRestore.seedPacketsCount > 0 ||
                      pendingRestore.rotationRecordsCount > 0 ||
                      pendingRestore.soilRecordsCount > 0) && (
                      <div
                        data-testid="backup_restore_extended_counts"
                        className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]"
                      >
                        {isEn
                          ? `${pendingRestore.seedPacketsCount} seeds · ${pendingRestore.rotationRecordsCount} rotation · ${pendingRestore.soilRecordsCount} soil`
                          : `${formatEtCount(pendingRestore.seedPacketsCount, 'seemnepakk', 'seemnepakki')} · ${formatEtCount(pendingRestore.rotationRecordsCount, 'külvikord', 'külvikorda')} · ${formatEtCount(pendingRestore.soilRecordsCount, 'mullakirje', 'mullakirjet')}`}
                      </div>
                    )}

                    <p className="m-0 text-[11px] text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
                      {isEn
                        ? 'Restoring this snapshot will replace the current garden data on this device. Export a backup first if you want to keep your current layout.'
                        : 'Taastamine asendab selle seadme praegused aia andmed. Kui soovid praegust seisu hoida, ekspordi enne uus varukoopia.'}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        data-testid="confirm_backup_restore_btn"
                        disabled={isRestoring}
                        onClick={() => {
                          void handleConfirmRestore();
                        }}
                        className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] disabled:opacity-60 text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <Upload size={14} aria-hidden="true" />
                        <span>
                          {isRestoring
                            ? isEn
                              ? 'Restoring...'
                              : 'Taastan...'
                            : isEn
                              ? 'Confirm restore'
                              : 'Kinnita taastamine'}
                        </span>
                      </button>

                      <button
                        type="button"
                        data-testid="cancel_backup_restore_btn"
                        disabled={isRestoring}
                        onClick={handleCancelRestore}
                        className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        {isEn ? 'Cancel' : 'Loobu'}
                      </button>
                    </div>
                  </div>
                )}

                {backupStatus && (
                  <div
                    role="status"
                    className={`kulv-organic-enter p-2.5 rounded-xl border text-xs font-medium flex items-center gap-2 ${
                      backupStatus.type === 'success'
                        ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                        : 'border-[var(--kulv-danger,#B85C33)] bg-[var(--kulv-accent-soft,#F3D8C2)] text-[var(--kulv-danger-text,#8C1D18)] dark:text-[var(--kulv-accent,#E59B6E)]'
                    }`}
                  >
                    {backupStatus.type === 'success' ? (
                      <CheckCircle size={15} className="shrink-0" aria-hidden="true" />
                    ) : (
                      <AlertCircle size={15} className="shrink-0" aria-hidden="true" />
                    )}
                    <span>{backupStatus.message}</span>
                  </div>
                )}
              </section>

              {/* Local Offline Storage Info (collapsed by default; shows status right in header) */}
              <section className="shrink-0 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] overflow-hidden">
                <button
                  type="button"
                  data-testid="settings_storage_expander_toggle"
                  aria-expanded={showStorageSection}
                  onClick={() => setShowStorageSection((prev) => !prev)}
                  className="w-full min-h-[48px] px-3 sm:px-4 py-2.5 bg-transparent border-0 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-[var(--kulv-surface-muted,#EFE6D4)]/45 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                >
                  <span className="text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
                    {isEn ? 'Local device storage' : 'Lokaalne salvestusmälu'}
                  </span>
                  <span className="inline-flex items-center gap-2 shrink-0">
                    <span
                      className={`text-xs font-semibold ${
                        saveStatus === 'error'
                          ? 'text-[var(--kulv-danger-text,#8C1D18)] dark:text-[var(--kulv-accent,#E59B6E)]'
                          : saveStatus === 'degraded'
                            ? 'text-[var(--kulv-warning-text,#7A4B00)] dark:text-[var(--kulv-accent,#E59B6E)]'
                            : 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                      }`}
                    >
                      {storageStatusText}
                    </span>
                    {showStorageSection ? (
                      <ChevronUp size={16} className="text-[var(--kulv-text-muted,#5F675A)]" aria-hidden="true" />
                    ) : (
                      <ChevronDown size={16} className="text-[var(--kulv-text-muted,#5F675A)]" aria-hidden="true" />
                    )}
                  </span>
                </button>

                {(showStorageSection || saveStatus === 'error' || saveStatus === 'degraded') && (
                  <div className="px-3 sm:px-4 pb-3 sm:pb-4 pt-2 border-t border-[var(--kulv-border,#C9BFA9)]/65 flex flex-col gap-2">
                    <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
                      {isEn
                        ? 'Your garden data stays privately on this device (IndexedDB with offline fallback).'
                        : 'Sinu aia andmed püsivad turvaliselt selles seadmes (IndexedDB + võrguühenduseta varumälu).'}
                    </p>

                    {saveState.lastError && (
                      <p className="m-0 text-xs text-[var(--kulv-danger-text,#8C1D18)] dark:text-[var(--kulv-accent,#E59B6E)]">
                        {saveState.lastError}
                      </p>
                    )}

                    {(saveStatus === 'error' || saveStatus === 'degraded') && (
                      <div className="pt-1">
                        <button
                          type="button"
                          data-testid="settings_retry_save_btn"
                          onClick={() => {
                            void retrySave();
                          }}
                          className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <RefreshCw size={14} aria-hidden="true" />
                          <span>{isEn ? 'Retry save' : 'Proovi uuesti salvestada'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </section>

              {/* Danger Zone: Two-Step Reset */}
              <section className="p-3 sm:p-4 rounded-xl border border-[var(--kulv-danger,#B85C33)]/50 bg-[var(--kulv-surface,#FFFDF8)] flex flex-col gap-2.5 sm:gap-3">
                <div className="text-sm font-bold text-[var(--kulv-danger-text,#8C1D18)]">
                  {isEn ? 'Reset garden to defaults' : 'Taasta aia algandmed'}
                </div>
                <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
                  {isEn
                    ? `Clears custom edits (${formatCount(beds.length, { one: '{count} bed', other: '{count} beds' }, 'en')}, ${formatCount(tasks.length, { one: '{count} task', other: '{count} tasks' }, 'en')}, ${formatCount(journal.length, { one: '{count} note', other: '{count} notes' }, 'en')}) and restores the starter Estonian garden layout. This cannot be undone.`
                    : `Kustutab sinu muudatused (${formatEtCount(beds.length, 'peenar', 'peenart')}, ${formatEtCount(tasks.length, 'töö', 'tööd')}, ${formatEtCount(journal.length, 'märge', 'märget')}) ja taastab näidispeenrad ning algse aiaplaani. Seda ei saa tagasi võtta.`}
                </p>

                {!showResetConfirm ? (
                  <button
                    type="button"
                    data-testid="reset_data_defaults_btn"
                    onClick={() => setShowResetConfirm(true)}
                    className="kulv-spring-press self-start min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-danger,#B85C33)] bg-transparent text-[var(--kulv-danger-text,#8C1D18)] hover:bg-[var(--kulv-accent-soft,#F3D8C2)] text-xs font-bold inline-flex items-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                  >
                    <RotateCcw size={14} aria-hidden="true" />
                    <span>{isEn ? 'Reset to starter garden' : 'Taasta algandmed'}</span>
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      data-testid="confirm_reset_data_btn"
                      onClick={() => {
                        resetToDefaults();
                        setShowResetConfirm(false);
                        setBackupStatus({
                          type: 'success',
                          message: isEn
                            ? 'Garden data restored to starter defaults.'
                            : 'Aia algandmed on taastatud.'
                        });
                      }}
                      className="kulv-spring-press min-h-[44px] px-4 py-2 rounded-xl border-none bg-[var(--kulv-danger,#B85C33)] text-[var(--kulv-danger-button-text,#FFFFFF)] text-xs font-bold cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                    >
                      {isEn ? 'Reset garden' : 'Taasta aed'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowResetConfirm(false)}
                      className="kulv-spring-press min-h-[44px] px-4 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-transparent text-[var(--kulv-text,#2A2E24)] text-xs font-semibold cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                    >
                      {isEn ? 'Cancel' : 'Loobu'}
                    </button>
                  </div>
                )}
              </section>
            </>
          )}

          {/* TAB 4: Admin Metrics (Owner / Firebase Admin only) */}
          {activeTab === 'admin' && isAdmin && (
            <AdminMetricsWidget language={isEn ? 'en' : 'et'} />
          )}
        </div>

        {/* Sticky Thumb-Zone Footer */}
        <div className="px-3.5 sm:px-5 pt-2.5 sm:pt-3 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex flex-wrap items-center justify-between gap-2 sm:gap-2.5">
          <span
            data-testid="settings_footer_hint"
            className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]"
          >
            {activeTab === 'garden'
              ? isEn
                ? 'Press Save settings to apply location & frost dates.'
                : 'Asukoha ja öökülmade salvestamiseks vajuta „Salvesta seaded“.'
              : isEn
                ? 'Theme, language & comfort apply immediately.'
                : 'Teema, keel ja mugavusseaded rakenduvad kohe.'}
          </span>
          <div className="flex items-center gap-2.5 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="kulv-spring-press min-h-[44px] px-4 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-transparent text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] text-xs font-semibold cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              {isEn ? 'Close' : 'Sulge'}
            </button>
            <button
              type="button"
              data-testid="settings_save_btn"
              onClick={() => {
                if (onSaveSettings) {
                  onSaveSettings({
                    palette: selectedPalette,
                    location,
                    lat,
                    lng,
                    springFrost,
                    autumnFrost,
                    advancedMode: isAdvancedMode
                  });
                }
                onClose();
              }}
              className="kulv-spring-press min-h-[44px] px-5 py-2 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              {isEn ? 'Save settings' : 'Salvesta seaded'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SettingsModal;
