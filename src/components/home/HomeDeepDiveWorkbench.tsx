import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronUp,
  FileText,
  FlaskConical,
  Plus,
  Printer,
  Snowflake,
  Sprout,
  Sun,
  Wrench
} from 'lucide-react';
import { BotanicalImage } from '../common/BotanicalImage';
import { KULV_ILLUSTRATIONS } from '../../data/kulvIllustrations';
import { lazyWithRetry } from '../../lib/lazyWithRetry';
import type { EstonianRegionId } from '../../types/rotation';
import type { MicroclimateProfile } from '../../logic/microclimateEngine';
import type {
  AppSettings,
  GardenBed,
  JournalEntry,
  Plant,
  Task,
  WeatherInfo
} from '../../types';

const WeatherChart = lazyWithRetry(() =>
  import('../WeatherChart').then((m) => ({ default: m.WeatherChart }))
);
const WeatherWidget = lazyWithRetry(() =>
  import('../WeatherWidget').then((m) => ({ default: m.WeatherWidget }))
);
const NordicClimatePanel = lazyWithRetry(() =>
  import('./NordicClimatePanel').then((m) => ({ default: m.NordicClimatePanel }))
);
const EstonianFrostMicroclimateWidget = lazyWithRetry(() =>
  import('./EstonianFrostMicroclimateWidget').then((m) => ({
    default: m.EstonianFrostMicroclimateWidget
  }))
);

export type HomeDeepDiveTab = 'climate' | 'journal' | 'tools';

export interface HomeDeepDiveWorkbenchProps {
  isExpanded: boolean;
  activeTab: HomeDeepDiveTab;
  onToggleExpanded: () => void;
  onSelectTab: (tab: HomeDeepDiveTab) => void;
  language: 'et' | 'en';
  // Climate & Frost props
  regionId: EstonianRegionId;
  onChangeRegion: (regionId: EstonianRegionId) => void;
  weather: WeatherInfo;
  isWeatherLoading: boolean;
  onRefreshWeather: (force?: boolean) => void;
  beds: GardenBed[];
  plants: Plant[];
  tasks: Task[];
  settings?: AppSettings;
  microclimateProfile?: MicroclimateProfile;
  onAddMicroclimateSample: (input: {
    forecastMin: number;
    measuredMin: number;
    environment: 'open_bed' | 'greenhouse' | 'cold_frame';
    date?: string;
  }) => void;
  onRemoveMicroclimateSample: (sampleId: string) => void;
  onCreateFrostTask: (draft: {
    title: string;
    dueDate: string;
    milestoneKey: string;
    bedId: string | null;
    bedName: string | null;
  }) => string;
  onUndoFrostTask: (taskId: string) => void;
  // Journal props
  recentNotes: JournalEntry[];
  onNavigateToJournal: () => void;
  onOpenAddJournal: () => void;
  // Tools & Print props
  onOpenBinderDialog: () => void;
  onOpenPrintDialog: () => void;
  onOpenSoilRecipes: () => void;
  onOpenGrowTent: () => void;
  onNavigateToGarden: () => void;
  onAskAdvisor?: (opts: { initialPrompt: string; focusBedId?: string }) => void;
}

export const HomeDeepDiveWorkbench: React.FC<HomeDeepDiveWorkbenchProps> = ({
  isExpanded,
  activeTab,
  onToggleExpanded,
  onSelectTab,
  language,
  regionId,
  onChangeRegion,
  weather,
  isWeatherLoading,
  onRefreshWeather,
  beds,
  plants,
  tasks,
  settings,
  microclimateProfile,
  onAddMicroclimateSample,
  onRemoveMicroclimateSample,
  onCreateFrostTask,
  onUndoFrostTask,
  recentNotes,
  onNavigateToJournal,
  onOpenAddJournal,
  onOpenBinderDialog,
  onOpenPrintDialog,
  onOpenSoilRecipes,
  onOpenGrowTent,
  onNavigateToGarden,
  onAskAdvisor
}) => {
  const isEn = language === 'en';
  const [showNordicAnalytics, setShowNordicAnalytics] = useState(false);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const tabs: { id: HomeDeepDiveTab; label: string; detail: string; icon: React.ReactNode }[] = [
    {
      id: 'climate',
      label: isEn ? 'Frost & Climate' : 'Öökülm & kliima',
      detail: `${weather.temperature}°C`,
      icon: <Snowflake size={14} aria-hidden="true" />
    },
    {
      id: 'journal',
      label: isEn ? 'Field Notes' : 'Aiamärkmed',
      detail: `${recentNotes.length}`,
      icon: <BookOpen size={14} aria-hidden="true" />
    },
    {
      id: 'tools',
      label: isEn ? 'Tools & Print' : 'Tööriistad & trükk',
      detail: '5',
      icon: <Wrench size={14} aria-hidden="true" />
    }
  ];

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = tabs.length - 1;
    if (nextIdx !== null) {
      e.preventDefault();
      onSelectTab(tabs[nextIdx].id);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  const handleScrollToClimateAnalytics = () => {
    setShowNordicAnalytics(true);
    setTimeout(() => {
      const el = document.getElementById('nordic-climate-section');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 60);
  };

  return (
    <section
      id="home-deep-dive-workbench"
      data-testid="home_deep_dive_workbench"
      aria-labelledby="home-deep-dive-heading"
      className="rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] overflow-hidden"
    >
      {/* Calm Header Bar with Segmented Tabs + Collapse Toggle */}
      <div className="p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2
              id="home-deep-dive-heading"
              className="font-serif-display text-base font-bold text-[var(--kulv-text,#2A2E24)] m-0"
            >
              {isEn ? 'Climate, Notes & Garden Tools' : 'Kliima, märkmed ja tööriistad'}
            </h2>
            <p className="text-xs text-[var(--kulv-text-muted,#5F675A)] m-0 mt-0.5">
              {isExpanded
                ? isEn
                  ? 'Showing detailed workspace — collapse anytime for a calmer view.'
                  : 'Detailvaade avatud — sulge igal ajal rahulikuma vaate jaoks.'
                : isEn
                  ? 'Tucked away to keep Today calm. Pick a tab whenever you need details.'
                  : 'Peidetud rahuliku vaate hoidmiseks. Vali sakk, kui vajad süvavaadet.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="tablist"
            aria-label={isEn ? 'Detailed home panels' : 'Kodu detailvaated'}
            className="kulv-segmented-control flex-wrap sm:flex-nowrap"
          >
            {tabs.map((tab, idx) => {
              const selected = isExpanded && activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`home-tab-${tab.id}`}
                  aria-selected={selected}
                  aria-controls={`home-panel-${tab.id}`}
                  data-testid={`home_deep_dive_tab_${tab.id}`}
                  onClick={() => onSelectTab(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  className={`kulv-segmented-control__item min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)] ${
                    selected ? 'kulv-segmented-control__item--active' : ''
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                  <span className="font-mono tabular-nums text-[11px] opacity-75">
                    {tab.detail}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            data-testid="home_deep_dive_toggle_btn"
            aria-expanded={isExpanded}
            aria-controls="home-deep-dive-body"
            onClick={onToggleExpanded}
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150"
          >
            <span>
              {isExpanded
                ? isEn
                  ? 'Hide details'
                  : 'Peida'
                : isEn
                  ? 'Show details'
                  : 'Ava detailid'}
            </span>
            {isExpanded ? (
              <ChevronUp size={15} aria-hidden="true" />
            ) : (
              <ChevronDown size={15} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Expandable Drawer Body */}
      {isExpanded && (
        <div
          id="home-deep-dive-body"
          className="p-4 sm:p-5 border-t border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#F7F1E8)]/55"
        >
          {/* TAB 1: Frost & Climate */}
          {activeTab === 'climate' && (
            <div
              role="tabpanel"
              id="home-panel-climate"
              aria-labelledby="home-tab-climate"
              className="flex flex-col gap-5"
            >
              <React.Suspense
                fallback={
                  <div
                    aria-hidden="true"
                    className="min-h-[220px] rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] p-4 animate-pulse motion-reduce:animate-none"
                  />
                }
              >
                <EstonianFrostMicroclimateWidget
                  regionId={regionId}
                  onChangeRegion={onChangeRegion}
                  weather={weather}
                  isWeatherLoading={isWeatherLoading}
                  onRefreshWeather={onRefreshWeather}
                  beds={beds}
                  plants={plants}
                  tasks={tasks}
                  settings={settings}
                  microclimateProfile={microclimateProfile}
                  onAddMicroclimateSample={onAddMicroclimateSample}
                  onRemoveMicroclimateSample={onRemoveMicroclimateSample}
                  onCreateFrostTask={onCreateFrostTask}
                  onUndoFrostTask={onUndoFrostTask}
                  onScrollToClimateDetails={handleScrollToClimateAnalytics}
                  onAskAdvisor={onAskAdvisor}
                  language={language}
                />
              </React.Suspense>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <React.Suspense
                  fallback={
                    <div
                      aria-hidden="true"
                      className="min-h-[300px] rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] p-4 animate-pulse motion-reduce:animate-none"
                    />
                  }
                >
                  <WeatherWidget
                    weather={weather}
                    isLoading={isWeatherLoading}
                    onRefresh={() => onRefreshWeather(true)}
                    language={language}
                  />
                </React.Suspense>
                <React.Suspense
                  fallback={
                    <div
                      aria-hidden="true"
                      className="min-h-[300px] rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] p-4 animate-pulse motion-reduce:animate-none"
                    />
                  }
                >
                  <WeatherChart weather={weather} />
                </React.Suspense>
              </div>

              {/* Inner Collapsible Nordic Deep Analytics */}
              <div className="rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] overflow-hidden">
                <button
                  type="button"
                  data-testid="home_nordic_analytics_toggle"
                  aria-expanded={showNordicAnalytics}
                  onClick={() => setShowNordicAnalytics((prev) => !prev)}
                  className="w-full min-h-[48px] px-5 py-3.5 flex items-center justify-between gap-3 text-left bg-transparent border-0 cursor-pointer hover:bg-[var(--kulv-surface-muted,#EFE6D4)]/50 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Sun
                      size={16}
                      className="text-[var(--kulv-primary,#4F6B45)] shrink-0"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
                        {isEn
                          ? 'Nordic Deep Analytics (Solar, GDD & Microclimate Calibration)'
                          : 'Põhjamaine süvaanalüüs (päike, GDD ja mikrokliima kalibreerimine)'}
                      </div>
                      <div className="text-xs text-[var(--kulv-text-muted,#5F675A)]">
                        {showNordicAnalytics
                          ? isEn
                            ? 'Click to fold advanced climate instruments'
                            : 'Klõpsa täpsemate kliimanäidikute peitmiseks'
                          : isEn
                            ? 'Optional advanced thermal sums, solar angles & greenhouse telemetry'
                            : 'Valikuline soojussummade, päikesenurga ja kasvuhoone süvavaade'}
                      </div>
                    </div>
                  </div>
                  {showNordicAnalytics ? (
                    <ChevronUp
                      size={16}
                      className="text-[var(--kulv-text-muted,#5F675A)] shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <ChevronDown
                      size={16}
                      className="text-[var(--kulv-text-muted,#5F675A)] shrink-0"
                      aria-hidden="true"
                    />
                  )}
                </button>

                {showNordicAnalytics && (
                  <div
                    id="nordic-climate-section"
                    className="p-4 border-t border-[var(--kulv-border,#C9BFA9)]"
                  >
                    <React.Suspense
                      fallback={
                        <div
                          aria-hidden="true"
                          className="min-h-[180px] rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)]/45 animate-pulse motion-reduce:animate-none"
                        />
                      }
                    >
                      <NordicClimatePanel
                        settings={settings}
                        weather={weather}
                        microclimateProfile={microclimateProfile}
                        onAddMicroclimateSample={onAddMicroclimateSample}
                        onRemoveMicroclimateSample={onRemoveMicroclimateSample}
                        language={language}
                      />
                    </React.Suspense>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: Recent Field Notes */}
          {activeTab === 'journal' && (
            <div
              role="tabpanel"
              id="home-panel-journal"
              aria-labelledby="home-tab-journal"
              className="p-5 rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] flex flex-col gap-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-serif-display text-base font-bold text-[var(--kulv-text,#2A2E24)] m-0">
                    {isEn ? 'Recent Field Notes' : 'Hiljutised aiamärkmed'}
                  </h3>
                  <p className="text-xs text-[var(--kulv-text-muted,#5F675A)] m-0 mt-0.5">
                    {isEn
                      ? 'Latest observations & seasonal log entries'
                      : 'Viimased aiavaatlused, töövõtted ja märkmed'}
                  </p>
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={onOpenAddJournal}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--kulv-primary-hover,#3D5636)] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Plus size={14} aria-hidden="true" />
                    <span>{isEn ? 'Add Field Note' : 'Lisa aiamärge'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onNavigateToJournal}
                    className="min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
                  >
                    <span>{isEn ? 'Open Journal' : 'Ava päevik'}</span>
                    <ArrowRight size={13} aria-hidden="true" />
                  </button>
                </div>
              </div>

              {recentNotes.length === 0 ? (
                <div className="text-center py-6 px-4 text-xs text-[var(--kulv-text-muted,#5F675A)] bg-[var(--kulv-surface-muted,#EFE6D4)]/55 rounded-xl flex flex-col items-center justify-center gap-3">
                  <div className="w-36 sm:w-40 aspect-[4/3] flex items-center justify-center">
                    <BotanicalImage
                      src={KULV_ILLUSTRATIONS.emptyJournal.src}
                      alt=""
                      aspectRatio="4/3"
                      width={640}
                      height={480}
                      objectFit="contain"
                      loading="lazy"
                      decoding="async"
                      testId="home_workbench_empty_journal_artwork"
                      illustrationKey="emptyJournal"
                      className="w-full h-full aspect-[4/3]"
                      imageClassName="object-contain aspect-[4/3]"
                    />
                  </div>
                  <p className="m-0 font-serif text-sm max-w-xs text-[var(--kulv-text,#2A2E24)]">
                    {isEn
                      ? 'No journal entries logged yet. Record your first garden observation.'
                      : 'Päevikus pole veel märkmeid. Pane kirja esimene aiavaatlus.'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {recentNotes.slice(0, 3).map((entry) => (
                    <article
                      key={entry.id}
                      className="p-4 rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)]/60 border border-[var(--kulv-border,#C9BFA9)] flex items-start justify-between gap-3 text-xs"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                          {entry.date}
                        </div>
                        <h4 className="font-serif font-bold text-sm text-[var(--kulv-text,#2A2E24)] leading-snug truncate m-0 mt-1">
                          {entry.title}
                        </h4>
                        <p className="text-xs text-[var(--kulv-text-muted,#5F675A)] line-clamp-2 mt-1.5 mb-0 leading-relaxed">
                          {entry.content}
                        </p>
                      </div>
                      {entry.photoUrl && (
                        <div className="w-12 h-12 rounded-lg overflow-hidden border border-[var(--kulv-border,#C9BFA9)] shrink-0 aspect-square">
                          <img
                            src={entry.photoUrl}
                            alt=""
                            width={48}
                            height={48}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover aspect-square"
                            referrerPolicy="no-referrer"
                          />
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: Tools & Printable Sheets */}
          {activeTab === 'tools' && (
            <div
              role="tabpanel"
              id="home-panel-tools"
              aria-labelledby="home-tab-tools"
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
            >
              <button
                type="button"
                onClick={onOpenBinderDialog}
                className="min-h-[68px] p-4 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-left flex items-start gap-3 cursor-pointer transition-colors"
              >
                <Printer
                  size={18}
                  className="text-[var(--kulv-primary,#4F6B45)] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
                    {isEn ? 'Garden Binder Sheet' : 'Prindi aiavihik'}
                  </div>
                  <div className="text-xs text-[var(--kulv-text-muted,#5F675A)] mt-0.5">
                    {isEn
                      ? 'Printable layout & seasonal field pass'
                      : 'Prinditav peenraplaan ja hooaja välipass'}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={onOpenPrintDialog}
                className="min-h-[68px] p-4 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-left flex items-start gap-3 cursor-pointer transition-colors"
              >
                <FileText
                  size={18}
                  className="text-[var(--kulv-accent-strong,#8F3E14)] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
                    {isEn ? 'Seasonal Sowing Sheet' : 'Külvileht'}
                  </div>
                  <div className="text-xs text-[var(--kulv-text-muted,#5F675A)] mt-0.5">
                    {isEn
                      ? 'Compact checklist for indoor starts & direct sow'
                      : 'Kokkuvõtlik ettekülvi ja otsekülvi tabel'}
                  </div>
                </div>
              </button>

              <button
                type="button"
                data-testid="quick_action_soil_recipes"
                onClick={onOpenSoilRecipes}
                className="min-h-[68px] p-4 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-left flex items-start gap-3 cursor-pointer transition-colors"
              >
                <FlaskConical
                  size={18}
                  className="text-[var(--kulv-accent-strong,#8F3E14)] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
                    {isEn ? 'Soil Recipes & Brews' : 'Mullaretseptid ja leotised'}
                  </div>
                  <div className="text-xs text-[var(--kulv-text-muted,#5F675A)] mt-0.5">
                    {isEn
                      ? 'Organic mixes, compost ratios & nettle tea'
                      : 'Orgaanilised segud, kompost ja nõgeseleotis'}
                  </div>
                </div>
              </button>

              <button
                type="button"
                data-testid="quick_action_crop_rotation"
                onClick={onNavigateToGarden}
                className="min-h-[68px] p-4 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-left flex items-start gap-3 cursor-pointer transition-colors"
              >
                <Sprout
                  size={18}
                  className="text-[var(--kulv-primary,#4F6B45)] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
                    {isEn ? 'Crop Rotation & Beds' : 'Külvikord ja peenrad'}
                  </div>
                  <div className="text-xs text-[var(--kulv-text-muted,#5F675A)] mt-0.5">
                    {isEn
                      ? 'Multi-year family rotation & bed placement'
                      : 'Mitmeaastane viljavaheldus ja peenarde haldus'}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={onOpenGrowTent}
                className="min-h-[68px] p-4 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-left flex items-start gap-3 cursor-pointer transition-colors"
              >
                <Sun
                  size={18}
                  className="text-[var(--kulv-primary,#4F6B45)] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
                    {isEn ? 'Indoor Seedling Lights' : 'Ettekasvatus ja valgus'}
                  </div>
                  <div className="text-xs text-[var(--kulv-text-muted,#5F675A)] mt-0.5">
                    {isEn
                      ? 'Seedling tray & grow light planning helper'
                      : 'Külvikastide ja taimelampide planeerija'}
                  </div>
                </div>
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
