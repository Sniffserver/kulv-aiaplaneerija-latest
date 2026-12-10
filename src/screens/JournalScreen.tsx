import React, { useState, useMemo, useEffect } from 'react';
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
  Stethoscope
} from 'lucide-react';
import { JournalTimelineChart } from '../components/JournalTimelineChart';
import { BedYieldProgressDashboard } from '../components/journal/BedYieldProgressDashboard';
import { HarvestArchivePanel } from '../components/journal/HarvestArchivePanel';
import { PlantClinicPanel } from '../components/journal/PlantClinicPanel';
import { QuickHarvestSheet } from '../components/dialogs/QuickHarvestSheet';
import { JournalEntry } from '../types';
import { generateHarvestCSV } from '../logic/csvExport';
import { ConfirmDeleteDialog } from '../components/dialogs/ConfirmDeleteDialog';
import { EmptyState } from '../components/common/EmptyState';
import { JournalEmptyIllustration } from '../components/common/EmptyStateIllustrations';
import { HerbariumPlateFrame } from '../components/common/HerbariumPlateFrame';
import { BotanicalPlantIcon } from '../components/icons/BotanicalPlantIcon';
import { useComfortPreferences } from '../hooks/useComfortPreferences';

interface JournalScreenProps {
  onOpenAddEntry: () => void;
  onOpenQuickHarvest?: (bedId?: string) => void;
  clinicFocusRequest?: { nonce: number } | null;
  onOpenPricing?: () => void;
}

export const JournalScreen: React.FC<JournalScreenProps> = ({
  onOpenAddEntry,
  onOpenQuickHarvest,
  clinicFocusRequest,
  onOpenPricing
}) => {
  const {
    journal,
    beds,
    plants,
    weather,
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
  const [selectedPhotoModal, setSelectedPhotoModal] = useState<string | null>(null);
  const [entryToDelete, setEntryToDelete] = useState<JournalEntry | null>(null);
  const [showTimelineDrawer, setShowTimelineDrawer] = useState<boolean>(false);
  const [showExportMenu, setShowExportMenu] = useState<boolean>(false);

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
    const dateStamp = new Date().toISOString().split('T')[0];
    link.href = url;
    link.download = lang === 'en' ? `kulv_harvest_${dateStamp}.csv` : `kulv_saagikus_${dateStamp}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const isEn = language === 'en';

  const getCategoryInfo = (category: JournalEntry['category']) => {
    switch (category) {
      case 'harvest':
        return { label: isEn ? 'Harvest' : 'Saagikoristus', color: 'var(--kulv-accent-strong, #8F3E14)' };
      case 'problem':
        return {
          label: isEn ? 'Pests & Problems' : 'Kahjurid & probleemid',
          color: 'var(--kulv-danger-text, #8C1D18)'
        };
      case 'weather':
        return { label: isEn ? 'Weather' : 'Ilmamärkmed', color: 'var(--kulv-info-text, #0F556D)' };
      default:
        return { label: isEn ? 'Observation' : 'Vaatlus', color: 'var(--kulv-primary, #4F6B45)' };
    }
  };

  const filteredJournal = useMemo(() => {
    return journal
      .filter((entry) => {
        if (selectedCategory !== 'all' && entry.category !== selectedCategory) {
          return false;
        }
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchTitle = entry.title.toLowerCase().includes(q);
          const matchContent = entry.content.toLowerCase().includes(q);
          const matchPlant = entry.plantName?.toLowerCase().includes(q);
          return matchTitle || matchContent || matchPlant;
        }
        return true;
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [journal, selectedCategory, searchQuery]);

  const categories: { id: string; label: string }[] = [
    { id: 'all', label: isEn ? 'All Entries' : 'Kõik sissekanded' },
    { id: 'harvest', label: isEn ? 'Harvest' : 'Saagikoristus' },
    { id: 'observation', label: isEn ? 'Observations' : 'Vaatlused' },
    { id: 'problem', label: isEn ? 'Problems' : 'Probleemid' },
    { id: 'weather', label: isEn ? 'Weather' : 'Ilm' }
  ];

  return (
    <div className="flex flex-col gap-5 p-4 sm:p-6 max-w-7xl mx-auto w-full">
      {/* Modern Botanical Herbarium Fieldbook Masthead */}
      <header className="p-4 sm:p-5 rounded-2xl kulv-herbarium-surface border border-[var(--kulv-border,#C9BFA9)] flex flex-col gap-4 kulv-organic-enter">
        <div
          className={`grid grid-cols-1 gap-5 ${
            comfortPrefs.calmFocusMode ? '' : 'lg:grid-cols-12 lg:items-center'
          }`}
        >
          <div
            className={`min-w-0 flex flex-col gap-3.5 ${
              comfortPrefs.calmFocusMode ? 'w-full' : 'lg:col-span-8'
            }`}
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                <h1
                  data-testid="journal_screen_title"
                  className="font-serif-display text-balance text-2xl sm:text-[26px] font-bold tracking-tight text-[var(--kulv-text,#2A2E24)] m-0"
                >
                  {isEn ? 'Garden Journal & Harvest Timeline' : 'Aiapäevik ja saagikuse ajatelg'}
                </h1>
                <span className="font-mono text-xs font-medium tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                  · {journal.length} {isEn ? (journal.length === 1 ? 'note' : 'notes') : 'sissekannet'}
                </span>
              </div>
              <p className="text-xs sm:text-[13px] text-[var(--kulv-text-muted,#5F675A)] mt-1 mb-0 max-w-2xl leading-relaxed">
                {isEn
                  ? 'Track crop growth progress, logged harvest yields, and seasonal garden observations.'
                  : 'Visualiseeri taimede kasvuprogressi, korjatud saaki kilogrammides ja fenoloogilisi vaatlusi.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenAddEntry}
                data-testid="fab_add_journal"
                className="kulv-spring-press min-h-[44px] px-4 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer hover:bg-[var(--kulv-primary-hover,#3D5636)]"
              >
                <Plus size={16} aria-hidden="true" />
                <span>{isEn ? 'New Entry' : 'Uus sissekanne'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleOpenQuickHarvest()}
                data-testid="journal_quick_harvest_btn"
                className="kulv-spring-press min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer hover:bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)]"
              >
                <Scale size={15} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                <span>{isEn ? 'Log Harvest' : 'Lisa saak'}</span>
              </button>

              {/* Quiet Export Menu (folds Backup JSON & Harvests CSV cleanly) */}
              <div className="relative">
                <button
                  type="button"
                  data-testid="journal_export_menu_toggle"
                  aria-expanded={showExportMenu}
                  aria-haspopup="true"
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
                      className="min-h-[40px] w-full px-3 rounded-lg bg-transparent border-0 text-left text-xs font-semibold text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] inline-flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <Download size={14} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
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
                      className="min-h-[40px] w-full px-3 rounded-lg bg-transparent border-0 text-left text-xs font-semibold text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] inline-flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <FileSpreadsheet
                        size={14}
                        className="text-[var(--kulv-accent-strong,#8F3E14)]"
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
              className="kulv-segmented-control self-start max-w-full overflow-x-auto"
            >
          <button
            type="button"
            role="tab"
            aria-selected={journalView === 'feed'}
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
          </div>

          {!comfortPrefs.calmFocusMode && (
            <div className="lg:col-span-4 w-full">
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
        <PlantClinicPanel
          beds={beds}
          plants={plants}
          journal={journal}
          language={isEn ? 'en' : 'et'}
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
              source: 'manual'
            });
          }}
          onSwitchToJournalFeed={() => setJournalView('feed')}
          onOpenPricing={onOpenPricing}
        />
      ) : journalView === 'yield' ? (
        <BedYieldProgressDashboard
          beds={beds}
          journal={journal}
          plants={plants}
          language={language}
          onOpenQuickHarvest={handleOpenQuickHarvest}
        />
      ) : journalView === 'archive' ? (
        <HarvestArchivePanel
          entries={journal}
          language={isEn ? 'en' : 'et'}
          onLogHarvest={() => handleOpenQuickHarvest()}
        />
      ) : (
        <>
          {/* Expandable Seasonal Growth & Yield Timeline Drawer (collapsed by default so notes lead immediately) */}
          <section className="rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] overflow-hidden">
            <button
              type="button"
              data-testid="journal_timeline_drawer_toggle"
              aria-expanded={showTimelineDrawer}
              onClick={() => setShowTimelineDrawer((prev) => !prev)}
              className="w-full min-h-[48px] px-4 py-3 bg-transparent border-0 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-[var(--kulv-surface-muted,#EFE6D4)]/45 transition-colors"
            >
              <span className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[var(--kulv-text,#2A2E24)]">
                <BarChart3
                  size={16}
                  className="text-[var(--kulv-primary,#4F6B45)] shrink-0"
                  aria-hidden="true"
                />
                <span>{isEn ? 'Seasonal Growth & Harvest Chart' : 'Hooaja kasvu ja saagikuse graafik'}</span>
                <span className="text-xs font-normal text-[var(--kulv-text-muted,#5F675A)] hidden sm:inline">
                  · {isEn ? 'Tap to expand timeline' : 'Klõpsa graafiku avamiseks'}
                </span>
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--kulv-primary,#4F6B45)] shrink-0">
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
              <div className="px-4 pb-4 pt-1 border-t border-[var(--kulv-border,#C9BFA9)]/65">
                <JournalTimelineChart entries={journal} plants={plants} />
              </div>
            )}
          </section>

      {/* Search & Filter Bar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2.5 mt-1">
        {/* Category Tabs */}
        <div
          role="tablist"
          aria-label={isEn ? 'Filter journal entries' : 'Päevikukirjete filter'}
          className="flex flex-wrap gap-1.5"
        >
          {categories.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedCategory(cat.id)}
                className={`min-h-[44px] px-3 rounded-xl text-xs whitespace-nowrap cursor-pointer transition-colors border ${
                  active
                    ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] font-bold'
                    : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] font-medium hover:border-[var(--kulv-primary,#4F6B45)]'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Search Input */}
        <div className="relative w-full md:max-w-xs">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--kulv-text-muted,#5F675A)] pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label={isEn ? 'Search journal entries' : 'Otsi päeviku sissekannetest'}
            value={searchQuery}
            placeholder={isEn ? 'Search entries, plants...' : 'Otsi sissekannetest, taimedest...'}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full min-h-[44px] pl-9 pr-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs sm:text-[13px]"
          />
        </div>
      </div>

      {/* Journal Entries List */}
      {filteredJournal.length === 0 ? (
        <EmptyState
          illustration={<JournalEmptyIllustration />}
          title={
            searchQuery
              ? language === 'en'
                ? 'No notes matched your search'
                : 'Sissekandeid ei leitud'
              : language === 'en'
              ? 'Your garden notebook is empty'
              : 'Päevikus pole veel sissekandeid'
          }
          description={
            searchQuery
              ? language === 'en'
                ? `No notes match "${searchQuery}". Try another keyword.`
                : `Otsingule "${searchQuery}" vastavaid märkmeid ei leitud. Proovi teist otsisõna.`
              : language === 'en'
              ? 'Record observations, first seed sprouts, harvest yields, or greenhouse temperatures.'
              : 'Alusta oma esimest sissekannet seemnete idanemise, kasvuhoone temperatuuri või koristatud saagi kohta.'
          }
          actionLabel={
            searchQuery
              ? language === 'en'
                ? 'Clear search'
                : 'Tühjenda otsing'
              : language === 'en'
                ? 'New Journal Entry'
                : 'Lisa esimene sissekanne'
          }
          onAction={searchQuery ? () => setSearchQuery('') : onOpenAddEntry}
          secondaryActionLabel={
            searchQuery
              ? language === 'en'
                ? 'New Journal Entry'
                : 'Lisa uus sissekanne'
              : undefined
          }
          onSecondaryAction={searchQuery ? onOpenAddEntry : undefined}
          hint={
            language === 'en'
              ? 'Entries stay saved locally on your device and can be exported anytime from Settings.'
              : 'Märkmed salvestuvad lokaalselt sinu seadmesse ja on Seadetest igal ajal JSON-failina varundatavad.'
          }
          testId="journal-empty-state"
        />
      ) : (
        <div className="flex flex-col gap-3">
          {filteredJournal.map((entry) => {
            const cat = getCategoryInfo(entry.category);
            const plantObj = plants.find((p) => p.id === entry.plantId);

            return (
              <article
                key={entry.id}
                data-testid={`journal_card_${entry.id}`}
                className="rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] p-4 sm:p-5 flex flex-col gap-2"
              >
                {/* Header row */}
                <div className="flex justify-between items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <h2 className="text-[15px] font-bold m-0 text-[var(--kulv-text,#2A2E24)]">
                        {entry.title}
                      </h2>

                      {/* Unboxed Plant Association */}
                      {entry.plantName && (
                        <span className="text-xs font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] inline-flex items-center gap-1.5">
                          <BotanicalPlantIcon
                            plantId={entry.plantId || plantObj?.id}
                            plantName={entry.plantName}
                            size={17}
                          />
                          <span>{entry.plantName}</span>
                        </span>
                      )}

                      {/* Unboxed Yield Readout (zero-pill discipline) */}
                      {typeof entry.yieldAmount === 'number' && entry.yieldAmount > 0 && (
                        <span className="font-mono tabular-nums text-xs font-bold text-[var(--kulv-accent-strong,#8F3E14)]">
                          · +{entry.yieldAmount} {entry.yieldUnit || 'kg'} {isEn ? 'harvest' : 'saak'}
                        </span>
                      )}
                    </div>

                    {/* Quiet Metadata Line */}
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--kulv-text-muted,#5F675A)] mt-1">
                      <span className="font-semibold" style={{ color: cat.color }}>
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
                      {entry.growthStage && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {isEn ? 'Stage' : 'Staadium'}: {entry.growthStage} ({entry.growthProgressPct || 0}%)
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
                    className="min-w-[44px] min-h-[44px] rounded-xl bg-transparent border-0 text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-danger-text,#8C1D18)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] flex items-center justify-center cursor-pointer transition-colors shrink-0"
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </div>

                {/* Entry content text */}
                <p className="text-[13.5px] leading-relaxed text-[var(--kulv-text,#2A2E24)] m-0">
                  {entry.content}
                </p>

                {/* Attached Photo Preview */}
                {entry.photoUrl && (
                  <div className="mt-2">
                    <button
                      type="button"
                      onClick={() => setSelectedPhotoModal(entry.photoUrl!)}
                      className="group relative inline-block aspect-[4/3] h-36 sm:h-40 overflow-hidden rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] cursor-pointer p-0"
                      title={isEn ? 'Click to enlarge' : 'Klõpsa suurendamiseks'}
                      aria-label={isEn ? `Enlarge photo: ${entry.title}` : `Suurenda fotot: ${entry.title}`}
                    >
                      <img
                        src={entry.photoUrl}
                        alt={entry.title}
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
          role="dialog"
          aria-modal="true"
          aria-label="Suurendatud foto"
          onClick={() => setSelectedPhotoModal(null)}
          className="fixed inset-0 z-[1100] flex items-center justify-center p-4 sm:p-6 bg-black/85 backdrop-blur-xs animate-in fade-in duration-200 cursor-zoom-out"
        >
          <div
            className="relative max-w-4xl max-h-[85vh] rounded-2xl overflow-hidden border border-white/20 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSelectedPhotoModal(null)}
              aria-label="Sule foto vaade"
              className="absolute top-3 right-3 z-10 p-2 rounded-full bg-black/60 text-white hover:bg-black/80 transition-colors cursor-pointer"
            >
              <X size={18} />
            </button>
            <img
              src={selectedPhotoModal}
              alt="Suurendatud foto"
              referrerPolicy="no-referrer"
              className="max-w-[90vw] max-h-[80vh] object-contain rounded-2xl"
            />
          </div>
        </div>
      )}

      {/* In-app accessible delete confirmation modal (eliminates window.confirm) */}
      <ConfirmDeleteDialog
        isOpen={!!entryToDelete}
        title="Kustuta sissekanne"
        message={`Kas oled kindel, et soovid päeviku sissekande "${entryToDelete?.title || ''}" kustutada? Seda tegevust ei saa tagasi võtta.`}
        confirmLabel="Kustuta sissekanne"
        onConfirm={() => {
          if (entryToDelete) {
            deleteJournalEntry(entryToDelete.id);
            setEntryToDelete(null);
          }
        }}
        onCancel={() => setEntryToDelete(null)}
      />

      {!onOpenQuickHarvest && localHarvestSheet.isOpen && (
        <QuickHarvestSheet
          isOpen={localHarvestSheet.isOpen}
          onClose={() => setLocalHarvestSheet({ isOpen: false, bedId: null })}
          beds={beds}
          plants={plants}
          initialBedId={localHarvestSheet.bedId}
          timezone={weather?.timezone}
          language={language}
          onSaveHarvest={(entry) => {
            addJournalEntry(
              entry.title,
              entry.content,
              'harvest',
              entry.date,
              null,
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
    </div>
  );
};
