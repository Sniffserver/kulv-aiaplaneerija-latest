import React from 'react';
import {
  ArrowRight,
  CalendarClock,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Compass,
  Droplets,
  History,
  ListChecks,
  Package,
  ShoppingCart,
  SlidersHorizontal,
  Sprout,
  Stethoscope
} from 'lucide-react';
import {
  AppSettings,
  AutomationResult,
  GardenBed,
  JournalEntry,
  Plant,
  Task,
  TaskReconciliationSummary,
  WeatherInfo
} from '../../types';
import type { EstonianRegionId } from '../../types/rotation';
import type { MicroclimateProfile } from '../../logic/microclimateEngine';
import type { ReconciledSeedShoppingSummary } from '../../logic/seedInventoryEngine';
import type { GardenCareSchedule } from '../../logic/irrigationAdvisor';
import type {
  WeeklyScheduleBucket,
  WeeklyScheduleModel
} from '../../logic/plantingTimelineScheduler';
import { formatShortWeekRange } from '../../logic/plantingTimelineScheduler';
import { formatCount } from '../../logic/pluralize';
import {
  formatEtBedsNeedWater,
  formatEtCount,
  formatEtDecimal
} from '../../i18n/estonianGrammar';
import { lazyWithRetry } from '../../lib/lazyWithRetry';
import { GardenGlanceRail } from './GardenGlanceRail';
import type { HomeDeepDiveTab } from './HomeDeepDiveWorkbench';
import { BotanicalPlantIcon } from '../icons/BotanicalPlantIcon';
import {
  BotanicalDivider,
  BotanicalSprigAccent,
  BotanicalVignetteImage
} from '../common/BotanicalOrnaments';

const HomeDeepDiveWorkbench = lazyWithRetry(() =>
  import('./HomeDeepDiveWorkbench').then((m) => ({
    default: m.HomeDeepDiveWorkbench
  }))
);
const EstonianSowingDigestCard = lazyWithRetry(() =>
  import('./EstonianSowingDigestCard').then((m) => ({
    default: m.EstonianSowingDigestCard
  }))
);
const AutomationActivityLogPanel = lazyWithRetry(() =>
  import('./AutomationActivityLogPanel').then((m) => ({
    default: m.AutomationActivityLogPanel
  }))
);

export type HomeMoreTab = 'overview' | 'season' | 'tools' | 'automation';

export interface HomeUpcomingSowingItem {
  id: string;
  plantId: string;
  name: string;
  icon: string;
  date: string;
  detail: string;
}

interface HomeMoreDrawerSectionProps {
  isEn: boolean;
  langCode: 'et' | 'en';
  isMoreDrawerOpen: boolean;
  onToggleMoreDrawer: () => void;
  activeMoreTab: HomeMoreTab;
  onSelectMoreTab: (tab: HomeMoreTab) => void;
  onMoreTabKeyDown: (e: React.KeyboardEvent<HTMLElement>) => void;
  beds: GardenBed[];
  plants: Plant[];
  tasks: Task[];
  settings: AppSettings;
  weather: WeatherInfo;
  isWeatherLoading: boolean;
  onRefreshWeather: () => void;
  microclimateProfile: MicroclimateProfile;
  totalPlantings: number;
  frostDays: number | null;
  activeEstonianRegion: EstonianRegionId;
  onChangeEstonianRegion: (region: EstonianRegionId) => void;
  upcomingSowings: HomeUpcomingSowingItem[];
  hasLiveSchedule: boolean;
  isSeasonOverviewOpen: boolean;
  onToggleSeasonOverview: () => void;
  seedReadiness: ReconciledSeedShoppingSummary;
  weeklyStripModel: {
    model: WeeklyScheduleModel;
    currentBucket: WeeklyScheduleBucket | null;
  };
  careScheduleSummary: GardenCareSchedule;
  conflictBedsCount: number;
  isDeepDiveExpanded: boolean;
  activeDeepDiveTab: HomeDeepDiveTab;
  onToggleDeepDiveExpanded: () => void;
  onSelectDeepDiveTab: (tab: HomeDeepDiveTab) => void;
  onOpenDeepDiveTab: (tab: HomeDeepDiveTab, shouldScroll?: boolean) => void;
  recentNotes: JournalEntry[];
  automationLog: AutomationResult[];
  startupReconciliation: TaskReconciliationSummary | null;
  onClearAutomationLog: () => void;
  onNavigateToGarden: () => void;
  onNavigateToCalendar: () => void;
  onNavigateToJournal: () => void;
  onQuickWater: () => void;
  onOpenAddJournal: () => void;
  onOpenQuickHarvest?: (bedId?: string) => void;
  onOpenFieldMode?: () => void;
  onOpenSeedPlanner?: (tab?: 'ledger' | 'vault' | 'schedule') => void;
  onOpenWeeklyScheduler?: () => void;
  onOpenWateringPlanner?: () => void;
  onOpenPlantClinic?: () => void;
  onOpenHealthReport?: () => void;
  onOpenSoilRecipes: () => void;
  onOpenBinderDialog: (mode: 'binder' | 'health') => void;
  onOpenPrintDialog: () => void;
  onAskAdvisor?: (opts: { initialPrompt: string; focusBedId?: string }) => void;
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
}

export const HomeMoreDrawerSection: React.FC<HomeMoreDrawerSectionProps> = ({
  isEn,
  langCode,
  isMoreDrawerOpen,
  onToggleMoreDrawer,
  activeMoreTab,
  onSelectMoreTab,
  onMoreTabKeyDown,
  beds,
  plants,
  tasks,
  settings,
  weather,
  isWeatherLoading,
  onRefreshWeather,
  microclimateProfile,
  totalPlantings,
  frostDays,
  activeEstonianRegion,
  onChangeEstonianRegion,
  upcomingSowings,
  hasLiveSchedule,
  isSeasonOverviewOpen,
  onToggleSeasonOverview,
  seedReadiness,
  weeklyStripModel,
  careScheduleSummary,
  conflictBedsCount,
  isDeepDiveExpanded,
  activeDeepDiveTab,
  onToggleDeepDiveExpanded,
  onSelectDeepDiveTab,
  onOpenDeepDiveTab,
  recentNotes,
  automationLog,
  startupReconciliation,
  onClearAutomationLog,
  onNavigateToGarden,
  onNavigateToCalendar,
  onNavigateToJournal,
  onQuickWater,
  onOpenAddJournal,
  onOpenQuickHarvest,
  onOpenFieldMode,
  onOpenSeedPlanner,
  onOpenWeeklyScheduler,
  onOpenWateringPlanner,
  onOpenPlantClinic,
  onOpenHealthReport,
  onOpenSoilRecipes,
  onOpenBinderDialog,
  onOpenPrintDialog,
  onAskAdvisor,
  onAddMicroclimateSample,
  onRemoveMicroclimateSample,
  onCreateFrostTask,
  onUndoFrostTask
}) => {
  return (
    <section
      id="home-more-drawer"
      data-testid="home_more_drawer"
      aria-labelledby="home-more-drawer-heading"
      className="rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] overflow-hidden"
    >
      <div className="relative overflow-hidden px-3.5 sm:px-5 py-2.5 sm:py-3 flex flex-wrap items-center justify-between gap-2.5 bg-[var(--kulv-surface-muted,#EFE6D4)]/35">
        <BotanicalSprigAccent variant="oat" position="bottom-right" className="opacity-[0.1]" />
        <div className="relative z-10 min-w-0">
          <h2
            id="home-more-drawer-heading"
            className="font-serif-display text-sm sm:text-base font-bold text-[var(--kulv-text,#2A2E24)] m-0"
          >
            {isEn ? 'More garden overview & tools' : 'Veel aiast ja tööriistad'}
          </h2>
          <p className="text-xs text-[var(--kulv-text-muted,#5F675A)] m-0 mt-0.5 font-mono tabular-nums">
            {isEn
              ? `${beds.length} ${beds.length === 1 ? 'bed' : 'beds'} · ${totalPlantings} ${totalPlantings === 1 ? 'plant' : 'plants'} · Quick care, season & tools`
              : `${formatEtCount(beds.length, 'peenar', 'peenart')} · ${formatEtCount(totalPlantings, 'taim', 'taime')} · Kiirtegevused, hooaeg ja tööriistad`}
          </p>
        </div>

        <button
          type="button"
          data-testid="home_more_drawer_toggle"
          aria-expanded={isMoreDrawerOpen}
          aria-controls="home-more-drawer-body"
          onClick={onToggleMoreDrawer}
          className={`kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
            isMoreDrawerOpen
              ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)]/70 text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-text,#EAE6DC)]'
              : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
          }`}
        >
          <span>
            {isMoreDrawerOpen
              ? isEn
                ? 'Hide more'
                : 'Peida'
              : isEn
                ? 'Open more'
                : 'Ava menüü'}
          </span>
          {isMoreDrawerOpen ? (
            <ChevronUp size={15} aria-hidden="true" />
          ) : (
            <ChevronDown size={15} aria-hidden="true" />
          )}
        </button>
      </div>

      {isMoreDrawerOpen && (
        <div
          id="home-more-drawer-body"
          data-testid="home_more_drawer_body"
          className="border-t border-[var(--kulv-border,#C9BFA9)]/70 p-3.5 sm:p-5 flex flex-col gap-4 kulv-organic-enter"
        >
          {/* Clean Section Tab Bar Inside More Menu (One Secondary View at a Time) */}
          <div
            role="tablist"
            aria-label={isEn ? 'Garden overview and tool sections' : 'Aia ülevaate ja tööriistade jaotised'}
            onKeyDown={onMoreTabKeyDown}
            className="flex flex-wrap items-center gap-1.5 border-b border-[var(--kulv-border,#C9BFA9)]/65 pb-3"
          >
            <button
              type="button"
              role="tab"
              data-testid="home_more_tab_overview"
              aria-selected={activeMoreTab === 'overview'}
              tabIndex={activeMoreTab === 'overview' ? 0 : -1}
              onClick={() => onSelectMoreTab('overview')}
              className={`kulv-spring-press min-h-[44px] px-3 sm:px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                activeMoreTab === 'overview'
                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
              }`}
            >
              <Compass size={14} aria-hidden="true" />
              <span>{isEn ? 'Overview & Quick Care' : 'Ülevaade ja kiirtegevused'}</span>
            </button>

            <button
              type="button"
              role="tab"
              data-testid="home_more_tab_season"
              aria-selected={activeMoreTab === 'season'}
              tabIndex={activeMoreTab === 'season' ? 0 : -1}
              onClick={() => onSelectMoreTab('season')}
              className={`kulv-spring-press min-h-[44px] px-3 sm:px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                activeMoreTab === 'season'
                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
              }`}
            >
              <Sprout size={14} aria-hidden="true" />
              <span>{isEn ? 'Sowing & Season' : 'Külvid ja hooaeg'}</span>
            </button>

            <button
              type="button"
              role="tab"
              data-testid="home_more_tab_tools"
              aria-selected={activeMoreTab === 'tools'}
              tabIndex={activeMoreTab === 'tools' ? 0 : -1}
              onClick={() => onSelectMoreTab('tools')}
              className={`kulv-spring-press min-h-[44px] px-3 sm:px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                activeMoreTab === 'tools'
                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
              }`}
            >
              <SlidersHorizontal size={14} aria-hidden="true" />
              <span>{isEn ? 'Climate, Notes & Tools' : 'Kliima, märkmed ja tööriistad'}</span>
            </button>

            <button
              type="button"
              role="tab"
              data-testid="home_more_tab_automation"
              aria-selected={activeMoreTab === 'automation'}
              tabIndex={activeMoreTab === 'automation' ? 0 : -1}
              onClick={() => onSelectMoreTab('automation')}
              className={`kulv-spring-press min-h-[44px] px-3 sm:px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                activeMoreTab === 'automation'
                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
              }`}
            >
              <History size={14} aria-hidden="true" />
              <span>
                {isEn ? 'Smart Suggestions' : 'Nutikate soovituste ajalugu'}
                {Array.isArray(automationLog) && automationLog.length > 0 && (
                  <span className="ml-1 font-mono tabular-nums opacity-85">
                    ({automationLog.length})
                  </span>
                )}
              </span>
            </button>
          </div>

          {/* TAB 1: Garden at a Glance + Quick Field Care */}
          {activeMoreTab === 'overview' && (
            <div role="tabpanel" className="flex flex-col gap-3 kulv-organic-enter">
              <BotanicalDivider
                label={isEn ? 'Garden notebook overview' : 'Aiamärkmiku ülevaade'}
              />
              <div className="kulv-botanical-ornament grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)]/65 bg-[var(--kulv-surface-muted,#EFE6D4)]/35 p-2 flex items-center gap-3">
                  <BotanicalVignetteImage
                    artKey="gardenSprouts"
                    language={langCode}
                    testId="home_more_garden_sprouts_vignette"
                    className="w-20 h-16 shrink-0"
                    imageClassName="object-cover"
                  />
                  <div className="min-w-0">
                    <p className="m-0 font-serif-display text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                      {isEn ? 'Raised beds & sprouts' : 'Peenrad ja võrsed'}
                    </p>
                    <p className="m-0 mt-0.5 text-[11px] text-[var(--kulv-text-muted,#5F675A)] leading-snug">
                      {isEn
                        ? 'Inspect layout, spacing, and seasonal bed health.'
                        : 'Vaata aiaplaani, istutusi ja peenarde tervist.'}
                    </p>
                  </div>
                </div>
                <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)]/65 bg-[var(--kulv-surface-muted,#EFE6D4)]/35 p-2 flex items-center gap-3">
                  <BotanicalVignetteImage
                    artKey="fieldNotebook"
                    language={langCode}
                    testId="home_more_field_notebook_vignette"
                    className="w-20 h-16 shrink-0"
                    imageClassName="object-cover"
                  />
                  <div className="min-w-0">
                    <p className="m-0 font-serif-display text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                      {isEn ? 'Field notebook & harvest' : 'Aiapäevik ja saak'}
                    </p>
                    <p className="m-0 mt-0.5 text-[11px] text-[var(--kulv-text-muted,#5F675A)] leading-snug">
                      {isEn
                        ? 'Capture harvest weights, herbs, and quiet notes.'
                        : 'Pane kirja saak, ürdid ja hooaja tähelepanekud.'}
                    </p>
                  </div>
                </div>
              </div>
              <GardenGlanceRail
                beds={beds}
                plantCount={totalPlantings}
                temperature={weather.temperature}
                weatherSummary={weather.weatherDescription}
                rainRiskPct={weather.precipitation > 0 ? 60 : 15}
                frostRiskDays={frostDays}
                language={langCode}
                onOpenGarden={onNavigateToGarden}
                onQuickWater={onQuickWater}
                onNavigateToCalendar={onNavigateToCalendar}
                onOpenFrostDrawer={() => onOpenDeepDiveTab('climate', false)}
                onOpenAddJournal={onOpenAddJournal}
                onOpenToolsDrawer={() => onOpenDeepDiveTab('tools', false)}
                onOpenQuickHarvest={onOpenQuickHarvest ? () => onOpenQuickHarvest() : undefined}
                onOpenFieldMode={onOpenFieldMode}
                horizontalLayout={true}
              />
            </div>
          )}

          {/* TAB 2: Upcoming Sowing Windows + Estonian Sowing Digest + Season Overview */}
          {activeMoreTab === 'season' && (
            <div role="tabpanel" className="flex flex-col gap-4 kulv-organic-enter">
              <BotanicalDivider
                label={isEn ? 'Estonian growing season' : 'Eesti kasvuperiood'}
              />
              {/* Upcoming Sowing Windows */}
              <div className="rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-3.5 sm:p-4">
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <div className="flex items-center gap-2">
                    <CalendarClock
                      size={15}
                      className="text-[var(--kulv-accent-strong,#8F3E14)]"
                      aria-hidden="true"
                    />
                    <h3 className="text-sm font-bold text-[var(--kulv-text,#2A2E24)] m-0 font-serif-display">
                      {isEn ? 'Upcoming Sowing Windows' : 'Eelseisvad külviajad'}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={onNavigateToCalendar}
                    className="min-h-[44px] px-2 rounded-lg text-xs text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] font-semibold hover:underline inline-flex items-center gap-1 bg-transparent border-0 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                  >
                    <span>{isEn ? 'Full calendar' : 'Kogu kalender'}</span>
                    <ArrowRight size={12} aria-hidden="true" />
                  </button>
                </div>

                <div
                  data-testid="home_upcoming_sowings_list"
                  data-live-schedule={hasLiveSchedule ? 'true' : 'false'}
                  className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-2.5"
                >
                  {upcomingSowings.map((item) => (
                    <div
                      key={item.id}
                      className="p-2.5 sm:p-3 rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)]/65 border border-[var(--kulv-border,#C9BFA9)] flex items-center gap-2.5"
                    >
                      <span
                        className="w-8 h-8 flex items-center justify-center shrink-0"
                        aria-hidden="true"
                      >
                        <BotanicalPlantIcon
                          plantId={item.plantId}
                          plantName={item.name}
                          plantIcon={item.icon}
                          size={28}
                          ariaHidden
                        />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-[var(--kulv-text,#2A2E24)] break-words">
                          {item.name}
                        </div>
                        <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] font-mono tabular-nums break-words mt-0.5">
                          {item.date} · {item.detail}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Estonian Seasonal Sowing Digest */}
              <React.Suspense
                fallback={
                  <div
                    aria-hidden="true"
                    className="h-32 rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/45 animate-pulse motion-reduce:animate-none"
                  />
                }
              >
                <EstonianSowingDigestCard
                  regionId={activeEstonianRegion}
                  dailyForecast={weather.dailyForecast || []}
                  weatherSource={weather.source}
                  timeZone={weather.timezone}
                  microclimateProfile={microclimateProfile}
                  beds={beds}
                  plants={plants}
                  tasks={tasks}
                  language={langCode}
                  onAddDigestTask={onCreateFrostTask}
                  onOpenShoppingList={() =>
                    onOpenSeedPlanner ? onOpenSeedPlanner('ledger') : onNavigateToCalendar()
                  }
                  onOpenCalendar={onNavigateToCalendar}
                />
              </React.Suspense>

              {/* Collapsible Season Overview Shelf */}
              <section
                data-testid="home_season_overview_card"
                aria-labelledby="home-season-overview-heading"
                className="rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] overflow-hidden"
              >
                <div className="px-3.5 sm:px-5 py-2.5 sm:py-3.5 flex flex-wrap items-center justify-between gap-2 sm:gap-2.5 bg-[var(--kulv-surface,#FFFDF8)]">
                  <div className="min-w-0">
                    <h3
                      id="home-season-overview-heading"
                      className="font-serif-display text-base font-bold text-[var(--kulv-text,#2A2E24)] m-0"
                    >
                      {isEn ? 'Season Overview' : 'Hooaja ülevaade'}
                    </h3>
                    <p className="text-xs text-[var(--kulv-text-muted,#5F675A)] m-0 mt-0.5 font-mono tabular-nums">
                      {isEn
                        ? `${seedReadiness.toBuyCropCount} seeds to buy · ~${careScheduleSummary.totalLitersNeeded} L watering`
                        : `${formatEtCount(seedReadiness.toBuyCropCount, 'sort osta', 'sorti osta')} · ~${careScheduleSummary.totalLitersNeeded} L kastmist`}
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="home_season_overview_toggle"
                    aria-expanded={isSeasonOverviewOpen}
                    aria-controls="home-season-overview-body"
                    onClick={onToggleSeasonOverview}
                    className="min-h-[44px] px-3 py-1.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                  >
                    <span>
                      {isSeasonOverviewOpen
                        ? isEn
                          ? 'Collapse'
                          : 'Peida'
                        : isEn
                          ? 'Show overview'
                          : 'Näita ülevaadet'}
                    </span>
                    {isSeasonOverviewOpen ? (
                      <ChevronUp size={15} aria-hidden="true" />
                    ) : (
                      <ChevronDown size={15} aria-hidden="true" />
                    )}
                  </button>
                </div>

                {isSeasonOverviewOpen && (
                  <div
                    id="home-season-overview-body"
                    className="divide-y divide-[var(--kulv-border,#C9BFA9)]/70 border-t border-[var(--kulv-border,#C9BFA9)]/70"
                  >
                    {/* Row 1: Seed Readiness Summary */}
                    <aside
                      role="note"
                      data-testid="home_seed_readiness_banner"
                      aria-label={isEn ? 'Seed readiness summary' : 'Seemnevaru ja ostuvalmiduse kokkuvõte'}
                      className="p-3.5 sm:p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 text-xs"
                    >
                      <div className="flex items-start sm:items-center gap-3 min-w-0">
                        <Package
                          size={17}
                          className="text-[var(--kulv-primary,#4F6B45)] shrink-0 mt-0.5 sm:mt-0"
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <div className="font-bold text-[var(--kulv-text,#2A2E24)]">
                            {isEn ? 'Seed Readiness' : 'Seemnevaru ja ostud'}
                          </div>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5 text-[var(--kulv-text-muted,#5F675A)]">
                            <span className="font-mono tabular-nums font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                              {isEn
                                ? formatCount(
                                    seedReadiness.toBuyCropCount,
                                    { one: '{count} crop to buy', other: '{count} crops to buy' },
                                    'en'
                                  )
                                : formatEtCount(seedReadiness.toBuyCropCount, 'sort osta', 'sorti osta')}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {isEn
                                ? `${seedReadiness.vaultUsablePackets} packets in vault`
                                : formatEtCount(seedReadiness.vaultUsablePackets, 'pakk varus', 'pakki varus')}
                            </span>
                            {(seedReadiness.vaultExpiringSoonCount > 0 ||
                              seedReadiness.vaultExpiredCount > 0) && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums font-semibold text-[var(--kulv-accent-strong,#8F3E14)]">
                                  {seedReadiness.vaultExpiringSoonCount > 0 && (
                                    <>
                                      {seedReadiness.vaultExpiringSoonCount}{' '}
                                      {isEn ? 'expiring soon' : 'aegub peagi'}
                                    </>
                                  )}
                                  {seedReadiness.vaultExpiringSoonCount > 0 &&
                                    seedReadiness.vaultExpiredCount > 0 &&
                                    ' / '}
                                  {seedReadiness.vaultExpiredCount > 0 && (
                                    <>
                                      {seedReadiness.vaultExpiredCount} {isEn ? 'expired' : 'aegunud'}
                                    </>
                                  )}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 flex-wrap">
                        <button
                          type="button"
                          data-testid="home_open_seed_shopping_btn"
                          onClick={() =>
                            onOpenSeedPlanner ? onOpenSeedPlanner('ledger') : onNavigateToCalendar()
                          }
                          className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] font-semibold hover:bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                        >
                          <ShoppingCart size={13} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                          <span>{isEn ? 'Shopping List' : 'Ostunimekiri'}</span>
                        </button>
                        <button
                          type="button"
                          data-testid="home_open_seed_vault_btn"
                          onClick={() =>
                            onOpenSeedPlanner ? onOpenSeedPlanner('vault') : onNavigateToCalendar()
                          }
                          className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] font-semibold hover:border-[var(--kulv-primary,#4F6B45)] inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                        >
                          <Package size={13} className="text-[var(--kulv-text-muted,#5F675A)]" aria-hidden="true" />
                          <span>{isEn ? 'Seed Vault' : 'Seemnevaru'}</span>
                        </button>
                      </div>
                    </aside>

                    {/* Row 2: Weekly Planting Schedule Summary */}
                    {weeklyStripModel.currentBucket && (
                      <aside
                        role="note"
                        data-testid="home_weekly_schedule_card"
                        aria-label={
                          isEn
                            ? 'This week planting schedule summary'
                            : 'Selle nädala külvi- ja töökava kokkuvõte'
                        }
                        className="p-3.5 sm:p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 text-xs"
                      >
                        <div className="flex items-start sm:items-center gap-3 min-w-0">
                          <ListChecks
                            size={17}
                            className="text-[var(--kulv-primary,#4F6B45)] shrink-0 mt-0.5 sm:mt-0"
                            aria-hidden="true"
                          />
                          <div className="min-w-0">
                            <div className="font-bold text-[var(--kulv-text,#2A2E24)]">
                              {isEn ? 'Weekly Schedule' : 'Nädalakava'}{' '}
                              <span className="font-mono tabular-nums font-normal text-[var(--kulv-text-muted,#5F675A)]">
                                · {isEn ? 'W' : 'N'}
                                {weeklyStripModel.currentBucket.weekNumber} (
                                {formatShortWeekRange(
                                  weeklyStripModel.currentBucket.startDate,
                                  weeklyStripModel.currentBucket.endDate,
                                  langCode
                                )}
                                )
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5 text-[var(--kulv-text-muted,#5F675A)]">
                              <span className="font-mono tabular-nums">
                                {isEn
                                  ? `${weeklyStripModel.currentBucket.pendingTaskCount} open tasks`
                                  : formatEtCount(weeklyStripModel.currentBucket.pendingTaskCount, 'avatud töö', 'avatud tööd')}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                {isEn
                                  ? `${weeklyStripModel.currentBucket.unsyncedCount} planting steps ready`
                                  : formatEtCount(weeklyStripModel.currentBucket.unsyncedCount, 'külvisamm ootel', 'külvisammu ootel')}
                              </span>
                              {weeklyStripModel.currentBucket.frostAlertCount > 0 && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono tabular-nums font-semibold text-[var(--kulv-accent-strong,#8F3E14)]">
                                    {isEn
                                      ? `${weeklyStripModel.currentBucket.frostAlertCount} frost caution`
                                      : formatEtCount(weeklyStripModel.currentBucket.frostAlertCount, 'öökülma hoiatus', 'öökülma hoiatust')}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          data-testid="home_open_weekly_scheduler_btn"
                          onClick={() =>
                            onOpenWeeklyScheduler ? onOpenWeeklyScheduler() : onNavigateToCalendar()
                          }
                          className="min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] font-semibold hover:bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] shrink-0 inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                        >
                          <span>{isEn ? 'Weekly Planner' : 'Ava nädalakava'}</span>
                          <ArrowRight size={13} aria-hidden="true" />
                        </button>
                      </aside>
                    )}

                    {/* Row 3: Rainfall Watering & Seasonal Health Report Summary */}
                    <aside
                      role="note"
                      data-testid="home_care_health_card"
                      aria-label={
                        isEn ? 'Watering balance and seasonal health report' : 'Kastmisplaan ja hooaja terviseraport'
                      }
                      className="p-3.5 sm:p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 text-xs"
                    >
                      <div className="flex items-start sm:items-center gap-3 min-w-0">
                        <Droplets
                          size={17}
                          className="text-[var(--kulv-primary,#4F6B45)] shrink-0 mt-0.5 sm:mt-0"
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <div className="font-bold text-[var(--kulv-text,#2A2E24)]">
                            {isEn ? 'Watering & Garden Health' : 'Kastmine ja aia tervis'}
                          </div>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5 text-[var(--kulv-text-muted,#5F675A)]">
                            <span className="font-mono tabular-nums">
                              {isEn
                                ? `${careScheduleSummary.advice.totalRain7Days.toFixed(1)} mm rain (7d)`
                                : `${formatEtDecimal(careScheduleSummary.advice.totalRain7Days, 1)} mm vihma (7 päeva)`}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              ~{careScheduleSummary.totalLitersNeeded} L (
                              {isEn
                                ? `${careScheduleSummary.bedsNeedingWaterCount} beds due`
                                : formatEtBedsNeedWater(careScheduleSummary.bedsNeedingWaterCount)}
                              )
                            </span>
                            {conflictBedsCount > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums font-semibold text-[var(--kulv-danger-text,#8C1D18)]">
                                  {isEn
                                    ? `${conflictBedsCount} rotation alerts`
                                    : formatEtCount(conflictBedsCount, 'külvikorra konflikt', 'külvikorra konflikti')}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 flex-wrap">
                        <button
                          type="button"
                          data-testid="home_open_watering_planner_btn"
                          onClick={() =>
                            onOpenWateringPlanner ? onOpenWateringPlanner() : onNavigateToCalendar()
                          }
                          className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] font-semibold hover:bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                        >
                          <Droplets size={13} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                          <span>{isEn ? 'Water & Feed' : 'Kastmine ja väetamine'}</span>
                        </button>
                        <button
                          type="button"
                          data-testid="home_open_plant_clinic_btn"
                          onClick={() => (onOpenPlantClinic ? onOpenPlantClinic() : onNavigateToJournal())}
                          className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] font-semibold hover:border-[var(--kulv-primary,#4F6B45)] inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                        >
                          <Stethoscope size={13} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                          <span>{isEn ? 'Plant Clinic' : 'Taimekliinik'}</span>
                        </button>
                        <button
                          type="button"
                          data-testid="home_open_health_report_btn"
                          onClick={() => {
                            if (onOpenHealthReport) {
                              onOpenHealthReport();
                            } else {
                              onOpenBinderDialog('health');
                            }
                          }}
                          className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] font-semibold hover:border-[var(--kulv-primary,#4F6B45)] inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                        >
                          <ClipboardCheck size={13} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                          <span>{isEn ? 'Health Report (PDF)' : 'Terviseraport (PDF)'}</span>
                        </button>
                      </div>
                    </aside>
                  </div>
                )}
              </section>
            </div>
          )}

          {/* TAB 3: Climate, Field Notes & Deep-Dive Tools */}
          {activeMoreTab === 'tools' && (
            <div role="tabpanel" className="kulv-organic-enter">
              <React.Suspense
                fallback={
                  <div
                    aria-hidden="true"
                    className="min-h-[220px] rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)]/45 animate-pulse motion-reduce:animate-none"
                  />
                }
              >
                <HomeDeepDiveWorkbench
                  isExpanded={isDeepDiveExpanded}
                  activeTab={activeDeepDiveTab}
                  onToggleExpanded={onToggleDeepDiveExpanded}
                  onSelectTab={onSelectDeepDiveTab}
                  language={langCode}
                  regionId={activeEstonianRegion}
                  onChangeRegion={onChangeEstonianRegion}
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
                  recentNotes={recentNotes}
                  onNavigateToJournal={onNavigateToJournal}
                  onOpenAddJournal={onOpenAddJournal}
                  onOpenBinderDialog={() => onOpenBinderDialog('binder')}
                  onOpenPrintDialog={onOpenPrintDialog}
                  onOpenSoilRecipes={onOpenSoilRecipes}
                  onNavigateToGarden={onNavigateToGarden}
                  onAskAdvisor={onAskAdvisor}
                />
              </React.Suspense>
            </div>
          )}

          {/* TAB 4: Shared Automation Activity Log ("Miks see tekkis?") */}
          {activeMoreTab === 'automation' && (
            <div role="tabpanel" className="kulv-organic-enter">
              <React.Suspense
                fallback={
                  <div
                    aria-hidden="true"
                    className="min-h-[160px] rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)]/45 animate-pulse motion-reduce:animate-none"
                  />
                }
              >
                <AutomationActivityLogPanel
                  entries={automationLog || []}
                  language={langCode}
                  startupReconciliation={startupReconciliation}
                  onClearLog={onClearAutomationLog}
                />
              </React.Suspense>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
