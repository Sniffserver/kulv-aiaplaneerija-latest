import React, { useState, useMemo } from 'react';
import { useGarden } from '../context/GardenContext';
import {
  Plus,
  Download,
  Search,
  Trash2,
  Calendar,
  Scale,
  Sprout,
  Tag,
  Sparkles,
  FileSpreadsheet,
  Loader2,
  X,
  ZoomIn,
  BarChart3,
  BookOpen
} from 'lucide-react';
import { JournalTimelineChart } from '../components/JournalTimelineChart';
import { BedYieldProgressDashboard } from '../components/journal/BedYieldProgressDashboard';
import { QuickHarvestSheet } from '../components/dialogs/QuickHarvestSheet';
import { JournalEntry } from '../types';
import { generateHarvestCSV } from '../logic/csvExport';
import { ConfirmDeleteDialog } from '../components/dialogs/ConfirmDeleteDialog';
import { EmptyState } from '../components/common/EmptyState';
import { JournalEmptyIllustration } from '../components/common/EmptyStateIllustrations';

interface JournalScreenProps {
  onOpenAddEntry: () => void;
  onOpenQuickHarvest?: (bedId?: string) => void;
}

export const JournalScreen: React.FC<JournalScreenProps> = ({
  onOpenAddEntry,
  onOpenQuickHarvest
}) => {
  const {
    journal,
    beds,
    plants,
    weather,
    addJournalEntry,
    deleteJournalEntry,
    exportBackup,
    language
  } = useGarden();

  const [journalView, setJournalView] = useState<'feed' | 'yield'>('feed');
  const [localHarvestSheet, setLocalHarvestSheet] = useState<{ isOpen: boolean; bedId: string | null }>({
    isOpen: false,
    bedId: null
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedPhotoModal, setSelectedPhotoModal] = useState<string | null>(null);
  const [entryToDelete, setEntryToDelete] = useState<JournalEntry | null>(null);

  const handleOpenQuickHarvest = (bedId?: string) => {
    if (onOpenQuickHarvest) {
      onOpenQuickHarvest(bedId);
    } else {
      setLocalHarvestSheet({ isOpen: true, bedId: bedId || null });
    }
  };

  const exportHarvestCSV = () => {
    const csvContent = generateHarvestCSV(journal);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStamp = new Date().toISOString().split('T')[0];
    link.href = url;
    link.download = `kulv_saagikus_${dateStamp}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const getCategoryInfo = (category: JournalEntry['category']) => {
    switch (category) {
      case 'harvest':
        return { label: 'Saagikoristus', color: 'var(--kulv-accent-strong, #8F3E14)' };
      case 'problem':
        return { label: 'Kahjurid & probleemid', color: 'var(--kulv-danger-text, #8C1D18)' };
      case 'weather':
        return { label: 'Ilmamärkmed', color: 'var(--kulv-info-text, #0F556D)' };
      default:
        return { label: 'Vaatlus', color: 'var(--kulv-primary, #4F6B45)' };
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

  const isEn = language === 'en';

  const categories: { id: string; label: string }[] = [
    { id: 'all', label: isEn ? 'All Entries' : 'Kõik sissekanded' },
    { id: 'harvest', label: isEn ? 'Harvest' : 'Saagikoristus' },
    { id: 'observation', label: isEn ? 'Observations' : 'Vaatlused' },
    { id: 'problem', label: isEn ? 'Problems' : 'Probleemid' },
    { id: 'weather', label: isEn ? 'Weather' : 'Ilm' }
  ];

  return (
    <div className="flex flex-col gap-5 p-4 sm:p-6 max-w-7xl mx-auto w-full">
      {/* Top Header & Primary Actions */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: '12px'
        }}
      >
        <div>
          <h1
            className="font-serif-display text-balance"
            style={{
              fontSize: '26px',
              fontWeight: 700,
              color: 'var(--kulv-text, #2A2E24)',
              margin: 0,
              letterSpacing: '-0.02em'
            }}
          >
            {isEn ? 'Garden Journal & Harvest Timeline' : 'Aiapäevik ja saagikuse ajatelg'}
          </h1>
          <p style={{ fontSize: '13px', color: 'var(--kulv-text-muted, #5F675A)', margin: '4px 0 0 0' }}>
            {isEn
              ? 'Track crop growth progress, logged harvest yields, and seasonal garden observations.'
              : 'Visualiseeri taimede kasvuprogressi, korjatud saaki kilogrammides ja fenoloogilisi vaatlusi.'}
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={exportBackup}
            title={isEn ? 'Export garden and journal backup (JSON)' : 'Ekspordi aia ja päeviku varukoopia (JSON)'}
            aria-label={isEn ? 'Export garden and journal backup' : 'Ekspordi aia ja päeviku varukoopia'}
            className="whitespace-nowrap rounded-xl transition-colors"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '10px 14px',
              backgroundColor: 'var(--kulv-surface, #FFFDF8)',
              color: 'var(--kulv-text, #2A2E24)',
              border: '1px solid var(--kulv-border, #C9BFA9)',
              fontSize: '13px',
              fontWeight: 600,
              cursor: 'pointer',
              minHeight: '44px'
            }}
          >
            <Download size={15} aria-hidden="true" />
            <span>{isEn ? 'Backup' : 'Varukoopia'}</span>
          </button>

          <button
            type="button"
            onClick={exportHarvestCSV}
            data-testid="export_csv_btn"
            title={
              isEn
                ? 'Export harvest logs as CSV spreadsheet'
                : 'Ekspordi saagikoristuse kirjed CSV formaadis tabelarvutusse (Excel/Google Sheets)'
            }
            aria-label={isEn ? 'Export harvests as CSV' : 'Ekspordi saagikus CSV-na'}
            className="whitespace-nowrap rounded-xl transition-colors"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '10px 14px',
              backgroundColor: 'var(--kulv-surface, #FFFDF8)',
              color: 'var(--kulv-accent-strong, #8F3E14)',
              border: '1px solid var(--kulv-border, #C9BFA9)',
              fontSize: '13px',
              fontWeight: 600,
              cursor: 'pointer',
              minHeight: '44px'
            }}
          >
            <FileSpreadsheet size={15} aria-hidden="true" />
            <span>{isEn ? 'Harvests (CSV)' : 'Saagikus (CSV)'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenQuickHarvest()}
            data-testid="journal_quick_harvest_btn"
            className="whitespace-nowrap rounded-xl transition-colors"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '10px 14px',
              backgroundColor: 'var(--kulv-primary-soft, #E2ECE3)',
              color: 'var(--kulv-primary-strong, #243D2B)',
              border: '1px solid var(--kulv-primary, #4F6B45)',
              fontSize: '13px',
              fontWeight: 700,
              cursor: 'pointer',
              flexShrink: 0,
              minHeight: '44px'
            }}
          >
            <Scale size={15} aria-hidden="true" />
            <span>{isEn ? 'Log Harvest' : 'Lisa saak'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenAddEntry}
            data-testid="fab_add_journal"
            className="whitespace-nowrap rounded-xl transition-colors"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '10px 16px',
              backgroundColor: 'var(--kulv-primary, #4F6B45)',
              color: 'var(--kulv-button-text, #FFFFFF)',
              border: 'none',
              fontSize: '13px',
              fontWeight: 600,
              cursor: 'pointer',
              flexShrink: 0,
              minHeight: '44px'
            }}
          >
            <Plus size={16} aria-hidden="true" />
            <span>{isEn ? 'New Entry' : 'Uus sissekanne'}</span>
          </button>
        </div>
      </div>

      {/* Primary Segmented Mode Switch: Journal Feed vs Bed Yield & Progress */}
      <div
        role="tablist"
        aria-label={isEn ? 'Journal view mode' : 'Päeviku vaade'}
        className="kulv-segmented-control self-start"
      >
        <button
          type="button"
          role="tab"
          aria-selected={journalView === 'feed'}
          data-testid="journal_tab_feed"
          onClick={() => setJournalView('feed')}
          className={`kulv-segmented-control__item ${
            journalView === 'feed' ? 'kulv-segmented-control__item--active' : ''
          }`}
        >
          <BookOpen size={15} aria-hidden="true" />
          <span>{isEn ? 'Journal Feed' : 'Päeviku voog'}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={journalView === 'yield'}
          data-testid="journal_tab_yield"
          onClick={() => setJournalView('yield')}
          className={`kulv-segmented-control__item ${
            journalView === 'yield' ? 'kulv-segmented-control__item--active' : ''
          }`}
        >
          <BarChart3 size={15} aria-hidden="true" />
          <span>{isEn ? 'Bed Yield & Progress' : 'Peenarde saagikus'}</span>
        </button>
      </div>

      {journalView === 'yield' ? (
        <BedYieldProgressDashboard
          beds={beds}
          journal={journal}
          plants={plants}
          language={language}
          onOpenQuickHarvest={handleOpenQuickHarvest}
        />
      ) : (
        <>
          {/* Recharts Timeline Visualization (Growth & Yield) */}
          <JournalTimelineChart entries={journal} plants={plants} />

      {/* Search & Filter Bar */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '10px',
          marginTop: '6px'
        }}
      >
        {/* Category Tabs */}
        <div
          role="tablist"
          aria-label={isEn ? 'Filter journal entries' : 'Päevikukirjete filter'}
          style={{
            display: 'flex',
            gap: '6px',
            flexWrap: 'wrap'
          }}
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
                className="min-h-[40px] whitespace-nowrap"
                style={{
                  padding: '7px 12px',
                  borderRadius: '8px',
                  fontSize: '12px',
                  fontWeight: active ? 700 : 500,
                  cursor: 'pointer',
                  border: active ? '1px solid var(--kulv-primary, #4F6B45)' : '1px solid var(--kulv-border, #C9BFA9)',
                  backgroundColor: active ? 'var(--kulv-primary, #4F6B45)' : 'var(--kulv-surface, #FFFDF8)',
                  color: active ? 'var(--kulv-button-text, #FFFFFF)' : 'var(--kulv-text, #2A2E24)',
                  transition: 'all 0.15s ease'
                }}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Search Input */}
        <div style={{ position: 'relative', minWidth: '220px', flex: '1 1 220px', maxWidth: '360px' }}>
          <Search
            size={15}
            color="var(--kulv-text-muted, #5F675A)"
            aria-hidden="true"
            style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }}
          />
          <input
            type="text"
            aria-label="Otsi päeviku sissekannetest"
            value={searchQuery}
            placeholder="Otsi sissekannetest, taimedest..."
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: '100%',
              padding: '8px 10px 8px 32px',
              borderRadius: '8px',
              border: '1px solid var(--kulv-border, #C9BFA9)',
              backgroundColor: 'var(--kulv-surface, #FFFDF8)',
              color: 'var(--kulv-text, #2A2E24)',
              fontSize: '13px'
            }}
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
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {filteredJournal.map((entry) => {
            const cat = getCategoryInfo(entry.category);
            const plantObj = plants.find((p) => p.id === entry.plantId);

            return (
              <div
                key={entry.id}
                data-testid={`journal_card_${entry.id}`}
                style={{
                  backgroundColor: 'var(--kulv-surface, #FFFDF8)',
                  border: '1px solid var(--kulv-border, #C9BFA9)',
                  borderRadius: '12px',
                  padding: '16px',
                  boxShadow: 'var(--kulv-shadow-card, 0 1px 3px rgba(0,0,0,0.05))',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px'
                }}
              >
                {/* Header row */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <h3 style={{ fontSize: '15px', fontWeight: 700, margin: 0, color: 'var(--kulv-text, #2A2E24)' }}>
                        {entry.title}
                      </h3>

                      {/* Plant association badge */}
                      {entry.plantName && (
                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 600,
                            color: 'var(--kulv-primary, #4F6B45)',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '3px'
                          }}
                        >
                          <span>{plantObj?.icon || '🌱'}</span>
                          <span>{entry.plantName}</span>
                        </span>
                      )}

                      {/* Yield badge */}
                      {typeof entry.yieldAmount === 'number' && entry.yieldAmount > 0 && (
                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 700,
                            color: 'var(--kulv-accent-strong, #8F3E14)',
                            backgroundColor: 'var(--kulv-accent-soft, #F3D8C2)',
                            padding: '2px 6px',
                            borderRadius: '4px'
                          }}
                        >
                          +{entry.yieldAmount} {entry.yieldUnit || 'kg'} saak!
                        </span>
                      )}
                    </div>

                    {/* Metadata line (anti-slop clean typography) */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        fontSize: '11px',
                        color: 'var(--kulv-text-muted, #5F675A)',
                        marginTop: '4px'
                      }}
                    >
                      <span style={{ fontWeight: 700, color: cat.color }}>{cat.label}</span>
                      <span aria-hidden="true">·</span>
                      <span>{entry.date}</span>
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
                            {language === 'en' ? 'Quality' : 'Kvaliteet'}:{' '}
                            {entry.harvestQuality === 'excellent'
                              ? language === 'en'
                                ? 'Excellent'
                                : 'Suurepärane'
                              : entry.harvestQuality === 'good'
                                ? language === 'en'
                                  ? 'Good'
                                  : 'Hea'
                                : entry.harvestQuality === 'fair'
                                  ? language === 'en'
                                    ? 'Fair'
                                    : 'Rahuldav'
                                  : language === 'en'
                                    ? 'Poor'
                                    : 'Nõrk'}
                          </span>
                        </>
                      )}
                      {entry.growthStage && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>
                            Staadium: {entry.growthStage} ({entry.growthProgressPct || 0}%)
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Delete button */}
                  <button
                    type="button"
                    onClick={() => setEntryToDelete(entry)}
                    title="Kustuta sissekanne"
                    aria-label={`Kustuta sissekanne ${entry.title}`}
                    className="touch-target"
                    style={{
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      color: 'var(--kulv-text-muted, #5F675A)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: '6px',
                      minWidth: '40px',
                      minHeight: '40px'
                    }}
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </div>

                {/* Entry content text */}
                <p style={{ fontSize: '13px', lineHeight: 1.5, color: 'var(--kulv-text, #2A2E24)', margin: 0 }}>
                  {entry.content}
                </p>

                {/* Attached Photo Preview */}
                {entry.photoUrl && (
                  <div className="mt-2.5">
                    <button
                      type="button"
                      onClick={() => setSelectedPhotoModal(entry.photoUrl!)}
                      className="group relative inline-block aspect-[4/3] h-36 sm:h-40 overflow-hidden rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] cursor-pointer shadow-xs p-0"
                      title="Klõpsa suurendamiseks"
                      aria-label={`Suurenda fotot: ${entry.title}`}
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
              </div>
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
