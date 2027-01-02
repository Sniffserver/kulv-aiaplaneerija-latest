import React, { Suspense, useState, useMemo, useEffect, useRef } from 'react';
import { useGarden } from '../context/GardenContext';
import {
  Plus,
  Download,
  Search,
  Trash2,
  Scale,
  FileSpreadsheet,
  X,
  ZoomIn,
  BarChart3,
  BookOpen,
  ChevronDown,
  ChevronUp,
  History,
  Stethoscope,
  Camera,
  SlidersHorizontal,
  CalendarPlus,
  CheckCircle2
} from 'lucide-react';
import { lazyWithRetry } from '../lib/lazyWithRetry';
import { normalizeEstonianSearch } from '../logic/quickJumpEngine';
import { JournalEntry } from '../types';
import { generateHarvestCSV } from '../logic/csvExport';
import { ConfirmDeleteDialog } from '../components/dialogs/ConfirmDeleteDialog';
import { EmptyState } from '../components/common/EmptyState';
import { useDialogFocusTrap } from '../hooks/useDialogFocusTrap';
import { useTablistNavigation } from '../hooks/useTablistNavigation';
import { addCalendarDays, getLocalTodayDateStr } from '../logic/dateTime';
import { buildClinicEntryMilestoneKey } from '../logic/guideCropMatchEngine';
import { JournalEmptyIllustration } from '../components/common/EmptyStateIllustrations';
import { HerbariumPlateFrame } from '../components/common/HerbariumPlateFrame';
import { BotanicalPlantIcon } from '../components/icons/BotanicalPlantIcon';
import { BotanicalSprigAccent } from '../components/common/BotanicalOrnaments';
import { useComfortPreferences } from '../hooks/useComfortPreferences';

const JournalTimelineChart = lazyWithRetry(() =>
  import('../components/JournalTimelineChart').then((m) => ({ default: m.JournalTimelineChart }))
);
const BedYieldProgressDashboard = lazyWithRetry(() =>
  import('../components/journal/BedYieldProgressDashboard').then((m) => ({ default: m.BedYieldProgressDashboard }))
);
const HarvestArchivePanel = lazyWithRetry(() =>
  import('../components/journal/HarvestArchivePanel').then((m) => ({ default: m.HarvestArchivePanel }))
);
const PlantClinicPanel = lazyWithRetry(() =>
  import('../components/journal/PlantClinicPanel').then((m) => ({ default: m.PlantClinicPanel }))
);
const QuickHarvestSheet = lazyWithRetry(() =>
  import('../components/dialogs/QuickHarvestSheet').then((m) => ({ default: m.QuickHarvestSheet }))
);

const JournalPanelFallback: React.FC = () => (
  <div
    role="status"
    aria-busy="true"
    className="rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-6 space-y-3 animate-pulse motion-reduce:animate-none"
  >
    <div className="h-5 w-48 rounded-lg bg-[var(--kulv-surface-muted,#EFE6D4)]" />
    <div className="h-24 w-full rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)]/70" />
  </div>
);

interface JournalScreenProps {
  onOpenAddEntry: () => void;
  onOpenQuickHarvest?: (bedId?: string) => void;
  onOpenFieldMode?: () => void;
  clinicFocusRequest?: { nonce: number; bedId?: string | null; plantId?: string | null } | null;
  onOpenPricing?: () => void;
  hidePrimaryAddButton?: boolean;
}

export const JournalScreen: React.FC<JournalScreenProps> = ({
  onOpenAddEntry,
  onOpenQuickHarvest,
  onOpenFieldMode,
  clinicFocusRequest,
  onOpenPricing,
  hidePrimaryAddButton = false
}) => {
  const {
    journal,
    beds,
    plants,
    tasks = [],
    weather,
    lastUsedBedId,
    addJournalEntry,
    addTask,
    deleteJournalEntry,
    exportBackup,
    language
  } = useGarden();
  const comfortPrefs = useComfortPreferences();

  const [journalView, setJournalView] = useState<'feed' | 'clinic' | 'yield' | 'archive'>(
    clinicFocusRequest ? 'clinic' : 'feed'
  );

  useEffect(() => {
    if (clinicFocusRequest?.nonce) {
      setJournalView('clinic');
    }
  }, [clinicFocusRequest?.nonce]);
  const [localHarvestSheet, setLocalHarvestSheet] = useState<{ isOpen: boolean; bedId: string | null }>({
    isOpen: false,
    bedId: null
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [entryTypeFilter, setEntryTypeFilter] = useState<'all' | 'user_note' | 'activity_event'>('all');
  const [selectedPhotoModal, setSelectedPhotoModal] = useState<{ url: string; title: string } | null>(null);
  const [entryToDelete, setEntryToDelete] = useState<JournalEntry | null>(null);
  const [showTimelineDrawer, setShowTimelineDrawer] = useState<boolean>(false);
  const [showFeedTools, setShowFeedTools] = useState<boolean>(false);
  const [showExportMenu, setShowExportMenu] = useState<boolean>(false);
  const [localFollowUpKeys, setLocalFollowUpKeys] = useState<Record<string, boolean>>({});

  const scheduledMilestoneKeys = useMemo(() => {
    const keys = new Set<string>();
    for (const task of tasks) {
      if (task.milestoneKey) keys.add(task.milestoneKey);
    }
    for (const [k, v] of Object.entries(localFollowUpKeys)) {
      if (v) keys.add(k);
    }
    return keys;
  }, [tasks, localFollowUpKeys]);

  const activeFeedFilterCount =
    (entryTypeFilter !== 'all' ? 1 : 0) + (selectedCategory !== 'all' ? 1 : 0);

  const exportMenuRef = useRef<HTMLDivElement | null>(null);
  const exportToggleRef = useRef<HTMLButtonElement | null>(null);
  const photoCloseBtnRef = useRef<HTMLButtonElement | null>(null);

  // Close Export menu on outside click or Escape
  useEffect(() => {
    if (!showExportMenu) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setShowExportMenu(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowExportMenu(false);
        exportToggleRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showExportMenu]);

  const photoLightboxRef = useRef<HTMLDivElement>(null);
  const handleClosePhotoModal = () => setSelectedPhotoModal(null);

  useDialogFocusTrap({
    isOpen: Boolean(selectedPhotoModal),
    containerRef: photoLightboxRef,
    onClose: handleClosePhotoModal,
    initialFocusRef: photoCloseBtnRef
  });

  const handleOpenQuickHarvest = (bedId?: string) => {
    if (onOpenQuickHarvest) {
      onOpenQuickHarvest(bedId);
    } else {
      setLocalHarvestSheet({ isOpen: true, bedId: bedId || null });
    }
  };

  const exportHarvestCSV = () => {
    const lang = language === 'en' ? 'en' : 'et';
    const csvContent = generateHarvestCSV(journal, lang);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStamp = getLocalTodayDateStr(weather?.timezone);
    link.href = url;
    link.download = lang === 'en' ? `kulv_harvest_${dateStamp}.csv` : `kulv_saagikus_${dateStamp}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const isEn = language === 'en';

  const handleJournalViewTabKeyDown = useTablistNavigation(
    ['feed', 'clinic', 'yield', 'archive'] as const,
    journalView,
    setJournalView
  );

  const handleCategoryTabKeyDown = useTablistNavigation(
    ['all', 'harvest', 'observation', 'problem', 'weather'] as const,
    selectedCategory,
    setSelectedCategory
  );

  const formatGrowthStageLabel = (stage: string): string => {
    const normalized = stage.trim().toLowerCase();
    const stageMap: Record<string, { et: string; en: string }> = {
      seed: { et: 'Seeme', en: 'Seed' },
      germination: { et: 'Idanemine', en: 'Germination' },
      seedling: { et: 'Tõusmed', en: 'Seedling' },
      vegetative: { et: 'Kasvufaas', en: 'Vegetative' },
      flowering: { et: 'Õitsemine', en: 'Flowering' },
      fruiting: { et: 'Viljumine', en: 'Fruiting' },
      harvest: { et: 'Saagikoristus', en: 'Harvest' },
      dormant: { et: 'Puhkeperiood', en: 'Dormant' }
    };
    const match = stageMap[normalized];
    if (match) {
      return isEn ? match.en : match.et;
    }
    return stage;
  };

  const getCategoryInfo = (category: JournalEntry['category']) => {
    switch (category) {
      case 'harvest':
        return {
          label: isEn ? 'Harvest' : 'Saagikoristus',
          className: 'text-[var(--kulv-accent-strong,#8F3E14)] dark:text-amber-300'
        };
      case 'problem':
        return {
          label: isEn ? 'Pests & Problems' : 'Kahjurid ja probleemid',
          className: 'text-[var(--kulv-danger-text,#8C1D18)] dark:text-red-300'
        };
      case 'weather':
        return {
          label: isEn ? 'Weather' : 'Ilmamärkmed',
          className: 'text-[var(--kulv-info-text,#0F556D)] dark:text-sky-300'
        };
      default:
        return {
          label: isEn ? 'Observation' : 'Vaatlus',
          className: 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
        };
    }
  };

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {
      all: journal.length,
      harvest: 0,
      observation: 0,
      problem: 0,
      weather: 0
    };
    for (const entry of journal) {
      if (entry.category in counts) {
        counts[entry.category] += 1;
      } else {
        counts.observation += 1;
      }
    }
    return counts;
  }, [journal]);

  const entryTypeCounts = useMemo(() => {
    let userNotes = 0;
    let activityEvents = 0;
    for (const entry of journal) {
      if (entry.entryType === 'activity_event') {
        activityEvents += 1;
      } else {
        userNotes += 1;
      }
    }
    return {
      all: journal.length,
      user_note: userNotes,
      activity_event: activityEvents
    };
  }, [journal]);

  const filteredJournal = useMemo(() => {
    const q = normalizeEstonianSearch(searchQuery);
    return journal
      .filter((entry) => {
        if (entryTypeFilter === 'activity_event' && entry.entryType !== 'activity_event') {
          return false;
        }
        if (entryTypeFilter === 'user_note' && entry.entryType === 'activity_event') {
          return false;
        }
        if (selectedCategory !== 'all' && entry.category !== selectedCategory) {
          return false;
        }
        if (q) {
          const matchTitle = normalizeEstonianSearch(entry.title).includes(q);
          const matchContent = normalizeEstonianSearch(entry.content).includes(q);
          const matchPlant = entry.plantName ? normalizeEstonianSearch(entry.plantName).includes(q) : false;
          const matchVariety = entry.varietyName ? normalizeEstonianSearch(entry.varietyName).includes(q) : false;
          const matchBed = entry.bedName ? normalizeEstonianSearch(entry.bedName).includes(q) : false;
          return matchTitle || matchContent || matchPlant || matchVariety || matchBed;
        }
        return true;
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [journal, entryTypeFilter, selectedCategory, searchQuery]);

  const categories: { id: string; label: string; count: number }[] = [
    { id: 'all', label: isEn ? 'All Entries' : 'Kõik sissekanded', count: categoryCounts.all },
    { id: 'harvest', label: isEn ? 'Harvest' : 'Saagikoristus', count: categoryCounts.harvest },
    { id: 'observation', label: isEn ? 'Observations' : 'Vaatlused', count: categoryCounts.observation },
    { id: 'problem', label: isEn ? 'Problems' : 'Probleemid', count: categoryCounts.problem },
    { id: 'weather', label: isEn ? 'Weather' : 'Ilm', count: categoryCounts.weather }
  ];

  return (
    <div className="flex flex-col gap-3.5 sm:gap-5 p-3 sm:p-6 max-w-7xl mx-auto w-full">
      {/* Modern Botanical Herbarium Fieldbook Masthead */}
      <header className="relative overflow-hidden p-3.5 sm:p-5 rounded-2xl kulv-herbarium-surface border border-[var(--kulv-border,#C9BFA9)] flex flex-col gap-3 sm:gap-4 kulv-organic-enter">
        <BotanicalSprigAccent variant="sage" position="top-right" />
        <div
          className={`relative z-10 grid grid-cols-1 gap-3.5 sm:gap-5 ${
            comfortPrefs.calmFocusMode ? '' : 'lg:grid-cols-12 lg:items-center'
          }`}
        >
          <div
            className={`min-w-0 flex flex-col gap-2.5 sm:gap-3.5 ${
              comfortPrefs.calmFocusMode ? 'w-full' : 'lg:col-span-8'
            }`}
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                <h1
                  data-testid="journal_screen_title"
                  className="font-serif-display text-balance text-2xl sm:text-[26px] font-bold tracking-tight text-[var(--kulv-text,#2A2E24)] m-0"
                >
                  {isEn ? 'Garden Journal & Harvest Timeline' : 'Aiapäevik ja saagi ülevaade'}
                </h1>
                <span className="font-mono text-xs font-medium tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                  · {journal.length}{' '}
                  {isEn
                    ? journal.length === 1
                      ? 'note'
                      : 'notes'
                    : journal.length === 1
                      ? 'sissekanne'
                      : 'sissekannet'}
                </span>
              </div>
              <p className="text-xs sm:text-[13px] text-[var(--kulv-text-muted,#5F675A)] mt-1 mb-0 max-w-2xl leading-relaxed">
                {isEn
                  ? 'Track crop growth progress, logged harvest yields, and seasonal garden observations.'
                  : 'Jälgi taimede kasvu, korjatud saaki kilogrammides ja oma aia tähelepanekuid.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {!hidePrimaryAddButton && (
                <button
                  type="button"
                  onClick={onOpenAddEntry}
                  data-testid="fab_add_journal"
                  className="kulv-spring-press min-h-[44px] px-4 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer hover:bg-[var(--kulv-primary-hover,#3D5636)]"
                >
                  <Plus size={16} aria-hidden="true" />
                  <span>{isEn ? 'New Entry' : 'Uus sissekanne'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => handleOpenQuickHarvest()}
                data-testid="journal_quick_harvest_btn"
                className="kulv-spring-press min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer hover:bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)]"
              >
                <Scale size={15} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                <span>{isEn ? 'Log Harvest' : 'Lisa saak'}</span>
              </button>

              {onOpenFieldMode && (
                <button
                  type="button"
                  onClick={onOpenFieldMode}
                  data-testid="journal_field_mode_btn"
                  className="kulv-spring-press min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)]"
                >
                  <Camera size={15} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                  <span>{isEn ? 'Field Mode' : 'Põllurežiim'}</span>
                </button>
              )}

              {/* Quiet Export Menu (folds Backup JSON & Harvests CSV cleanly) */}
              <div ref={exportMenuRef} className="relative">
                <button
                  ref={exportToggleRef}
                  type="button"
                  data-testid="journal_export_menu_toggle"
                  aria-expanded={showExportMenu}
                  aria-haspopup="menu"
                  onClick={() => setShowExportMenu((prev) => !prev)}
                  className="kulv-spring-press min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)]"
                >
                  <Download size={15} aria-hidden="true" />
                  <span>{isEn ? 'Export' : 'Ekspordi'}</span>
                  {showExportMenu ? (
                    <ChevronUp size={14} aria-hidden="true" />
                  ) : (
                    <ChevronDown size={14} aria-hidden="true" />
                  )}
                </button>

                {showExportMenu && (
                  <div
                    role="menu"
                    className="kulv-organic-enter absolute right-0 mt-1.5 w-52 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] shadow-lg p-1.5 z-30 flex flex-col gap-1"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        exportBackup();
                        setShowExportMenu(false);
                      }}
                      className="min-h-[44px] w-full px-3 rounded-lg bg-transparent border-0 text-left text-xs font-semibold text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] inline-flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <Download size={14} className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)]" aria-hidden="true" />
                      <span>{isEn ? 'Backup (JSON)' : 'Varukoopia (JSON)'}</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      data-testid="export_csv_btn"
                      onClick={() => {
                        exportHarvestCSV();
                        setShowExportMenu(false);
                      }}
                      className="min-h-[44px] w-full px-3 rounded-lg bg-transparent border-0 text-left text-xs font-semibold text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] inline-flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <FileSpreadsheet
                        size={14}
                        className="text-[var(--kulv-accent-strong,#8F3E14)] dark:text-amber-300"
                        aria-hidden="true"
                      />
                      <span>{isEn ? 'Harvests (CSV)' : 'Saagikus (CSV)'}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Primary Segmented Mode Switch: Journal Feed vs Plant Clinic vs Yield vs Archive */}
            <div
              role="tablist"
              aria-label={isEn ? 'Journal view mode' : 'Päeviku vaade'}
              onKeyDown={handleJournalViewTabKeyDown}
              className="kulv-segmented-control self-start max-w-full overflow-x-auto"
            >
          <button
            type="button"
            role="tab"
            aria-selected={journalView === 'feed'}
            tabIndex={journalView === 'feed' ? 0 : -1}
            data-testid="journal_tab_feed"
            onClick={() => setJournalView('feed')}
            className={`kulv-segmented-control__item whitespace-nowrap ${
              journalView === 'feed' ? 'kulv-segmented-control__item--active' : ''
            }`}
          >
            <BookOpen size={15} aria-hidden="true" />
            <span>{isEn ? 'Journal Feed' : 'Päeviku voog'}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={journalView === 'clinic'}
            tabIndex={journalView === 'clinic' ? 0 : -1}
            data-testid="journal_tab_clinic"
            onClick={() => setJournalView('clinic')}
            className={`kulv-segmented-control__item whitespace-nowrap ${
              journalView === 'clinic' ? 'kulv-segmented-control__item--active' : ''
            }`}
          >
            <Stethoscope size={15} aria-hidden="true" />
            <span>{isEn ? 'Plant Clinic' : 'Taimekliinik'}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={journalView === 'yield'}
            tabIndex={journalView === 'yield' ? 0 : -1}
            data-testid="journal_tab_yield"
            onClick={() => setJournalView('yield')}
            className={`kulv-segmented-control__item whitespace-nowrap ${
              journalView === 'yield' ? 'kulv-segmented-control__item--active' : ''
            }`}
          >
            <BarChart3 size={15} aria-hidden="true" />
            <span>{isEn ? 'Bed Yield & Progress' : 'Peenarde saagikus'}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={journalView === 'archive'}
            tabIndex={journalView === 'archive' ? 0 : -1}
            data-testid="journal_tab_archive"
            onClick={() => setJournalView('archive')}
            className={`kulv-segmented-control__item whitespace-nowrap ${
              journalView === 'archive' ? 'kulv-segmented-control__item--active' : ''
            }`}
          >
            <History size={15} aria-hidden="true" />
            <span>{isEn ? 'Season Archive' : 'Saagiarhiiv'}</span>
          </button>
        </div>

        <p
          data-testid="journal_mode_helper"
          className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed"
        >
          {journalView === 'feed'
            ? isEn
              ? 'Keep quick notes, harvest weights, and photos in one calm garden timeline.'
              : 'Kogu aiavaatlused, saagikaalud ja fotod ühte rahulikku ajajoone vaatesse.'
            : journalView === 'clinic'
              ? isEn
                ? 'Upload a close-up leaf or pest photo to get a Nordic organic diagnosis and care plan.'
                : 'Lisa lähivõte lehest või kahjurist ning saa kohene diagnoos ja mahe raviplaan.'
              : journalView === 'yield'
                ? isEn
                  ? 'Compare harvest totals per bed and check which varieties thrived best this season.'
                  : 'Võrdle peenarde saagikust ja vaata, millised sordid andsid sel hooajal parima saagi.'
                : isEn
                  ? 'Compare crop totals across seasons and export your harvest log as CSV.'
                  : 'Võrdle taimede saaki eri aastate lõikes ja ekspordi tulemused CSV-faili.'}
        </p>
          </div>

          {!comfortPrefs.calmFocusMode && (
            <div className="hidden sm:block lg:col-span-4 w-full">
              <HerbariumPlateFrame
                plateId={journalView === 'clinic' ? 'plantClinic' : 'journalFieldbook'}
                language={isEn ? 'en' : 'et'}
                priority="high"
                testId={
                  journalView === 'clinic'
                    ? 'journal_clinic_banner_plate'
                    : 'journal_herbarium_banner_plate'
                }
                className="w-full"
              />
            </div>
          )}
        </div>
      </header>

      {journalView === 'clinic' ? (
        <Suspense fallback={<JournalPanelFallback />}>
          <PlantClinicPanel
            beds={beds}
            plants={plants}
            journal={journal}
            tasks={tasks}
            language={isEn ? 'en' : 'et'}
            initialBedId={clinicFocusRequest?.bedId ?? null}
            initialPlantId={clinicFocusRequest?.plantId ?? null}
            focusNonce={clinicFocusRequest?.nonce}
            onSaveJournalEntry={(title, content, category, date, photoUrl, plantId, plantName, bedMeta) => {
              addJournalEntry(
                title,
                content,
                category,
                date,
                photoUrl,
                plantId,
                plantName,
                null,
                null,
                null,
                null,
                bedMeta
              );
            }}
            onScheduleTreatmentTask={(title, dueDate, category, meta) => {
              addTask(title, dueDate, category, {
                plantId: meta.plantId ?? null,
                bedId: meta.bedId ?? null,
                bedName: meta.bedName ?? null,
                milestoneKey: meta.milestoneKey ?? null,
                source: 'manual'
              });
            }}
            onSwitchToJournalFeed={() => setJournalView('feed')}
            onOpenPricing={onOpenPricing}
          />
        </Suspense>
      ) : journalView === 'yield' ? (
        <Suspense fallback={<JournalPanelFallback />}>
          <BedYieldProgressDashboard
            beds={beds}
            journal={journal}
            plants={plants}
            language={language}
            onOpenQuickHarvest={handleOpenQuickHarvest}
          />
        </Suspense>
      ) : journalView === 'archive' ? (
        <Suspense fallback={<JournalPanelFallback />}>
          <HarvestArchivePanel
            entries={journal}
            plants={plants}
            language={isEn ? 'en' : 'et'}
            onLogHarvest={() => handleOpenQuickHarvest()}
          />
        </Suspense>
      ) : (
        <>
          {/* Calm Feed-First Row: Search + Collapsible Filters & Chart Toggle */}
          <div className="flex items-center justify-between gap-2">
            <div className="relative flex-1 min-w-0 sm:max-w-sm">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--kulv-text-muted,#5F675A)] pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                data-testid="journal_search_input"
                aria-label={isEn ? 'Search journal entries' : 'Otsi päeviku sissekannetest'}
                value={searchQuery}
                placeholder={isEn ? 'Search entries, plants, beds...' : 'Otsi märkmeid, taimi, peenraid...'}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full min-h-[44px] pl-9 pr-11 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs sm:text-[13px]"
              />
              {searchQuery.length > 0 && (
                <button
                  type="button"
                  data-testid="journal_search_clear_btn"
                  onClick={() => setSearchQuery('')}
                  aria-label={isEn ? 'Clear journal search' : 'Tühjenda päeviku otsing'}
                  className="absolute right-0 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] rounded-xl inline-flex items-center justify-center bg-transparent border-0 text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] cursor-pointer"
                >
                  <X size={15} aria-hidden="true" />
                </button>
              )}
            </div>

            <button
              type="button"
              data-testid="journal_secondary_tools_toggle"
              aria-expanded={showFeedTools}
              onClick={() => setShowFeedTools((prev) => !prev)}
              className={`shrink-0 min-h-[44px] px-3 sm:px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                showFeedTools || activeFeedFilterCount > 0
                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-text,#EAE6DC)]'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
              }`}
            >
              <SlidersHorizontal size={15} aria-hidden="true" />
              <span>
                <span className="sm:hidden">{isEn ? 'Filters' : 'Filtrid'}</span>
                <span className="hidden sm:inline">{isEn ? 'Filters & Chart' : 'Filtrid ja graafik'}</span>
                {activeFeedFilterCount > 0 ? ` (${activeFeedFilterCount})` : ''}
              </span>
              {showFeedTools ? (
                <ChevronUp size={15} aria-hidden="true" />
              ) : (
                <ChevronDown size={15} aria-hidden="true" />
              )}
            </button>
          </div>

          {showFeedTools && (
            <div
              data-testid="journal_secondary_tools_panel"
              className="flex flex-col gap-3 rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)]/75 p-3 sm:p-4"
            >
              {/* Expandable Seasonal Growth & Yield Timeline Drawer */}
              <section className="rounded-xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] overflow-hidden">
                <button
                  type="button"
                  data-testid="journal_timeline_drawer_toggle"
                  aria-expanded={showTimelineDrawer}
                  onClick={() => setShowTimelineDrawer((prev) => !prev)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-transparent border-0 flex items-center justify-between gap-2.5 text-left cursor-pointer hover:bg-[var(--kulv-surface-muted,#EFE6D4)]/45 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                >
                  <span className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[var(--kulv-text,#2A2E24)]">
                    <BarChart3
                      size={16}
                      className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0"
                      aria-hidden="true"
                    />
                    <span>{isEn ? 'Seasonal Growth & Harvest Chart' : 'Hooaja kasvu ja saagikuse graafik'}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0">
                    <span>
                      {showTimelineDrawer
                        ? isEn
                          ? 'Hide'
                          : 'Peida'
                        : isEn
                          ? 'Show'
                          : 'Näita'}
                    </span>
                    {showTimelineDrawer ? (
                      <ChevronUp size={15} aria-hidden="true" />
                    ) : (
                      <ChevronDown size={15} aria-hidden="true" />
                    )}
                  </span>
                </button>

                {showTimelineDrawer && (
                  <div className="px-3 sm:px-4 pb-3.5 sm:pb-4 pt-1 border-t border-[var(--kulv-border,#C9BFA9)]/65">
                    <Suspense fallback={<JournalPanelFallback />}>
                      <JournalTimelineChart entries={journal} plants={plants} />
                    </Suspense>
                  </div>
                )}
              </section>

              {/* Entry Source Filter */}
              <div
                role="group"
                aria-label={isEn ? 'Filter by entry origin' : 'Filtreeri kirje päritolu järgi'}
                data-testid="journal_entry_type_filter_bar"
                className="flex flex-wrap items-center gap-1.5"
              >
                {(
                  [
                    { id: 'all', et: 'Kõik ajajoones', en: 'All timeline', count: entryTypeCounts.all },
                    { id: 'user_note', et: 'Minu märkmed', en: 'My notes', count: entryTypeCounts.user_note },
                    {
                      id: 'activity_event',
                      et: 'Tegevuste sündmused',
                      en: 'Activity events',
                      count: entryTypeCounts.activity_event
                    }
                  ] as const
                ).map((item) => {
                  const active = entryTypeFilter === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-testid={`journal_source_filter_${item.id}`}
                      aria-pressed={active}
                      onClick={() => setEntryTypeFilter(item.id)}
                      className={`min-h-[44px] px-3 rounded-xl text-xs whitespace-nowrap cursor-pointer transition-colors border inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                        active
                          ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-text,#EAE6DC)] font-bold'
                          : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text-muted,#5F675A)] font-medium hover:text-[var(--kulv-text,#2A2E24)]'
                      }`}
                    >
                      <span>{isEn ? item.en : item.et}</span>
                      <span className="font-mono text-[11px] tabular-nums">{item.count}</span>
                    </button>
                  );
                })}
              </div>

              {/* Category Tabs */}
              <div
                role="tablist"
                aria-label={isEn ? 'Filter journal entries' : 'Päevikukirjete filter'}
                onKeyDown={handleCategoryTabKeyDown}
                className="flex flex-wrap gap-1.5"
              >
                {categories.map((cat) => {
                  const active = selectedCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      role="tab"
                      data-testid={`journal_category_tab_${cat.id}`}
                      aria-selected={active}
                      tabIndex={active ? 0 : -1}
                      onClick={() => setSelectedCategory(cat.id)}
                      className={`min-h-[44px] px-3 rounded-xl text-xs whitespace-nowrap cursor-pointer transition-colors border inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                        active
                          ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] font-bold'
                          : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] font-medium hover:border-[var(--kulv-primary,#4F6B45)]'
                      }`}
                    >
                      <span>{cat.label}</span>
                      <span className="font-mono text-[11px] tabular-nums">{cat.count}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

      {/* Journal Entries List */}
      {filteredJournal.length === 0 ? (() => {
        const hasSearch = Boolean(searchQuery.trim());
        const hasActiveFilters = hasSearch || selectedCategory !== 'all' || entryTypeFilter !== 'all';
        const isFilteredEmpty = journal.length > 0 && hasActiveFilters;
        const resetAllFilters = () => {
          setSearchQuery('');
          setSelectedCategory('all');
          setEntryTypeFilter('all');
        };
        return (
          <EmptyState
            illustration={<JournalEmptyIllustration />}
            title={
              hasSearch
                ? isEn
                  ? 'No notes matched your search'
                  : 'Sissekandeid ei leitud'
                : isFilteredEmpty
                  ? isEn
                    ? 'No entries match the active filter'
                    : 'Valitud filtriga sissekandeid pole'
                  : isEn
                    ? 'Your garden notebook is empty'
                    : 'Aiapäevikus pole veel sissekandeid'
            }
            description={
              hasSearch
                ? isEn
                  ? `No notes match "${searchQuery}". Try another keyword or reset filters.`
                  : `Otsingule „${searchQuery}“ vastavaid märkmeid ei leitud. Proovi teist otsisõna või lähtesta filtrid.`
                : isFilteredEmpty
                  ? isEn
                    ? 'Switch back to all entries or log a new note in this category.'
                    : 'Lähtesta filtrid, et näha kõiki märkmeid, või lisa uus sissekanne sellesse kategooriasse.'
                  : isEn
                    ? 'Record observations, first seed sprouts, harvest yields, or greenhouse temperatures.'
                    : 'Alusta oma esimest sissekannet seemnete idanemise, kasvuhoone temperatuuri või koristatud saagi kohta.'
            }
            actionLabel={
              hasActiveFilters
                ? isEn
                  ? hasSearch && selectedCategory === 'all' && entryTypeFilter === 'all'
                    ? 'Clear search'
                    : 'Reset filters'
                  : hasSearch && selectedCategory === 'all' && entryTypeFilter === 'all'
                    ? 'Tühjenda otsing'
                    : 'Lähtesta filtrid'
                : isEn
                  ? 'New Journal Entry'
                  : 'Lisa esimene sissekanne'
            }
            onAction={hasActiveFilters ? resetAllFilters : onOpenAddEntry}
            secondaryActionLabel={
              hasActiveFilters
                ? isEn
                  ? 'New Journal Entry'
                  : 'Lisa uus sissekanne'
                : undefined
            }
            onSecondaryAction={hasActiveFilters ? onOpenAddEntry : undefined}
            hint={
              isEn
                ? 'Entries stay saved locally on your device and can be exported anytime from Settings.'
                : 'Märkmed salvestuvad lokaalselt sinu seadmesse ja on Seadetest igal ajal JSON-failina varundatavad.'
            }
            testId="journal-empty-state"
          />
        );
      })() : (
        <div className="flex flex-col gap-2.5 sm:gap-3">
          {filteredJournal.map((entry) => {
            const cat = getCategoryInfo(entry.category);
            const plantObj = plants.find((p) => p.id === entry.plantId);

            return (
              <article
                key={entry.id}
                data-testid={`journal_card_${entry.id}`}
                className="rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] p-3.5 sm:p-5 flex flex-col gap-2"
              >
                {/* Header row */}
                <div className="flex justify-between items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <h2 className="text-[15px] font-bold m-0 text-[var(--kulv-text,#2A2E24)]">
                        {entry.title}
                      </h2>

                      {/* Unboxed Plant & Variety Association */}
                      {entry.plantName && (
                        <span className="text-xs font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] inline-flex items-center gap-1.5">
                          <BotanicalPlantIcon
                            plantId={entry.plantId || plantObj?.id}
                            plantName={entry.plantName}
                            size={17}
                          />
                          <span>
                            {entry.plantName}
                            {entry.varietyName ? ` · ${entry.varietyName}` : ''}
                          </span>
                        </span>
                      )}

                      {/* Unboxed Yield Readout (zero-pill discipline) */}
                      {typeof entry.yieldAmount === 'number' && entry.yieldAmount > 0 && (
                        <span className="font-mono tabular-nums text-xs font-bold text-[var(--kulv-accent-strong,#8F3E14)] dark:text-amber-300">
                          · +{entry.yieldAmount} {entry.yieldUnit || 'kg'} {isEn ? 'harvest' : 'saak'}
                        </span>
                      )}
                    </div>

                    {/* Quiet Metadata Line (unboxed, distinguishing User Note vs Activity Event) */}
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--kulv-text-muted,#5F675A)] mt-1">
                      <span
                        data-testid={`journal_entry_origin_${entry.id}`}
                        className={
                          entry.entryType === 'activity_event'
                            ? 'font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                            : 'font-medium text-[var(--kulv-text-muted,#5F675A)]'
                        }
                      >
                        {entry.entryType === 'activity_event'
                          ? isEn
                            ? 'Activity event'
                            : 'Tegevusest loodud sündmus'
                          : isEn
                            ? 'User note'
                            : 'Kasutaja märge'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={`font-semibold ${cat.className}`}>
                        {cat.label}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{entry.date}</span>
                      {entry.bedName && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{entry.bedName}</span>
                        </>
                      )}
                      {entry.harvestQuality && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>
                            {isEn ? 'Quality' : 'Kvaliteet'}:{' '}
                            {entry.harvestQuality === 'excellent'
                              ? isEn
                                ? 'Excellent'
                                : 'Suurepärane'
                              : entry.harvestQuality === 'good'
                                ? isEn
                                  ? 'Good'
                                  : 'Hea'
                                : entry.harvestQuality === 'fair'
                                  ? isEn
                                    ? 'Fair'
                                    : 'Rahuldav'
                                  : isEn
                                    ? 'Poor'
                                    : 'Nõrk'}
                          </span>
                        </>
                      )}
                      {entry.growAgain && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              entry.growAgain === 'yes'
                                ? 'font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                                : entry.growAgain === 'no'
                                  ? 'font-semibold text-[var(--kulv-danger-text,#8C1D18)] dark:text-red-300'
                                  : 'font-medium text-[var(--kulv-text-muted,#5F675A)]'
                            }
                          >
                            {entry.growAgain === 'yes'
                              ? isEn
                                ? 'Grow again'
                                : 'Kasvatan jälle'
                              : entry.growAgain === 'maybe'
                                ? isEn
                                  ? 'Maybe again'
                                  : 'Võib-olla'
                                : isEn
                                  ? 'Skip next year'
                                  : 'Ei korda'}
                          </span>
                        </>
                      )}
                      {entry.growthStage && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {isEn ? 'Stage' : 'Staadium'}: {formatGrowthStageLabel(entry.growthStage)} ({entry.growthProgressPct || 0}%)
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Accessible 44px Delete Button */}
                  <button
                    type="button"
                    onClick={() => setEntryToDelete(entry)}
                    title={isEn ? 'Delete entry' : 'Kustuta sissekanne'}
                    aria-label={isEn ? `Delete entry ${entry.title}` : `Kustuta sissekanne ${entry.title}`}
                    className="min-w-[44px] min-h-[44px] rounded-xl bg-transparent border-0 text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-danger-text,#8C1D18)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] flex items-center justify-center cursor-pointer transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </div>

                {/* Entry content text (editorial 70ch reading measure) */}
                <p className="text-[14px] leading-relaxed max-w-[70ch] text-[var(--kulv-text,#2A2E24)] m-0">
                  {entry.content}
                </p>

                {/* Attached Photo Preview */}
                {entry.photoUrl && (
                  <div className="mt-2">
                    <button
                      type="button"
                      data-testid={`journal_photo_btn_${entry.id}`}
                      onClick={() => setSelectedPhotoModal({ url: entry.photoUrl!, title: entry.title })}
                      className="group relative inline-block aspect-[4/3] h-36 sm:h-40 overflow-hidden rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] cursor-pointer p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                      title={isEn ? 'Click to enlarge' : 'Klõpsa suurendamiseks'}
                      aria-label={isEn ? `Enlarge photo: ${entry.title}` : `Suurenda fotot: ${entry.title}`}
                    >
                      <img
                        src={entry.photoUrl}
                        alt={entry.title}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                        <div className="p-2 rounded-full bg-black/50 backdrop-blur-xs">
                          <ZoomIn size={16} aria-hidden="true" />
                        </div>
                      </div>
                    </button>
                  </div>
                )}
                {/* Problem Follow-Up Task Link */}
                {entry.category === 'problem' && (() => {
                  const followUpKey = buildClinicEntryMilestoneKey(entry.id);
                  const isScheduled = scheduledMilestoneKeys.has(followUpKey);
                  return (
                    <div className="pt-1">
                      <button
                        type="button"
                        data-testid={`journal_schedule_followup_${entry.id}`}
                        disabled={isScheduled}
                        onClick={() => {
                          if (isScheduled) return;
                          const dueDate = addCalendarDays(getLocalTodayDateStr(weather?.timezone), 3);
                          const title = isEn
                            ? `Follow up: ${entry.title}`
                            : `Järelkontroll: ${entry.title}`;
                          addTask(title, dueDate, 'general', {
                            plantId: entry.plantId ?? null,
                            bedId: entry.bedId ?? null,
                            bedName: entry.bedName ?? null,
                            milestoneKey: followUpKey,
                            source: 'manual'
                          });
                          setLocalFollowUpKeys((prev) => ({ ...prev, [followUpKey]: true }));
                        }}
                        className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#F7F1E8)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)] disabled:opacity-65 disabled:cursor-default transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                      >
                        {isScheduled ? (
                          <CheckCircle2 size={14} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                        ) : (
                          <CalendarPlus size={14} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                        )}
                        <span>
                          {isScheduled
                            ? isEn
                              ? 'Follow-up scheduled'
                              : 'Järelkontroll lisatud'
                            : isEn
                              ? 'Schedule 3-day follow-up'
                              : 'Lisa järelkontroll (+3 päeva)'}
                        </span>
                      </button>
                    </div>
                  );
                })()}
              </article>
            );
          })}
        </div>
      )}
        </>
      )}

      {/* Photo Lightbox Modal */}
      {selectedPhotoModal && (
        <div
          ref={photoLightboxRef}
          role="dialog"
          aria-modal="true"
          data-testid="journal_photo_lightbox"
          aria-label={isEn ? `Enlarged photo: ${selectedPhotoModal.title}` : `Suurendatud foto: ${selectedPhotoModal.title}`}
          onClick={() => setSelectedPhotoModal(null)}
          className="kulv-backdrop-enter fixed inset-0 z-[1100] flex items-center justify-center p-4 sm:p-6 bg-black/85 backdrop-blur-xs cursor-zoom-out"
        >
          <div
            className="relative max-w-4xl max-h-[85vh] rounded-2xl overflow-hidden border border-white/20 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              ref={photoCloseBtnRef}
              type="button"
              data-testid="journal_photo_lightbox_close"
              onClick={() => setSelectedPhotoModal(null)}
              aria-label={isEn ? 'Close photo view' : 'Sulge foto vaade'}
              className="absolute top-3 right-3 z-10 min-w-[44px] min-h-[44px] rounded-full bg-black/75 text-white hover:bg-black/95 inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <X size={20} aria-hidden="true" />
            </button>
            <img
              src={selectedPhotoModal.url}
              alt={selectedPhotoModal.title}
              decoding="async"
              referrerPolicy="no-referrer"
              className="max-w-[90vw] max-h-[80vh] object-contain rounded-2xl"
            />
          </div>
        </div>
      )}

      {/* In-app accessible delete confirmation modal (eliminates window.confirm) */}
      <ConfirmDeleteDialog
        isOpen={!!entryToDelete}
        title={isEn ? 'Delete journal entry' : 'Kustuta sissekanne'}
        message={
          isEn
            ? `Are you sure you want to delete "${entryToDelete?.title || ''}"? This action cannot be undone.`
            : `Kas oled kindel, et soovid päeviku sissekande „${entryToDelete?.title || ''}“ kustutada? Seda tegevust ei saa tagasi võtta.`
        }
        confirmLabel={isEn ? 'Delete entry' : 'Kustuta sissekanne'}
        cancelLabel={isEn ? 'Cancel' : 'Loobu'}
        onConfirm={() => {
          if (entryToDelete) {
            deleteJournalEntry(entryToDelete.id);
            setEntryToDelete(null);
          }
        }}
        onCancel={() => setEntryToDelete(null)}
      />

      {!onOpenQuickHarvest && localHarvestSheet.isOpen && (
        <Suspense fallback={null}>
          <QuickHarvestSheet
            isOpen={localHarvestSheet.isOpen}
            onClose={() => setLocalHarvestSheet({ isOpen: false, bedId: null })}
            beds={beds}
            plants={plants}
            initialBedId={localHarvestSheet.bedId || lastUsedBedId}
            timezone={weather?.timezone}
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
        </Suspense>
      )}
    </div>
  );
};
