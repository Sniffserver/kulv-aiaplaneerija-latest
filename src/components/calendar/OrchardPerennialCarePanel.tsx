import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ListPlus,
  Search,
  Scissors,
  ShieldCheck,
  Sprout,
  Sun,
  X
} from 'lucide-react';
import type { GardenBed, GardenEntity, Task } from '../../types';
import {
  buildPerennialMilestoneKey,
  buildPerennialTaskPayload,
  buildSeasonalOrchardTaskBatch,
  detectOwnedPerennialMatches,
  ESTONIAN_PERENNIAL_PROFILES,
  getEstonianPerennialSeasonForMonth,
  getPerennialSeasonMeta,
  PERENNIAL_SEASON_ORDER,
  type PerennialCareGroup,
  type PerennialCareProfile,
  type PerennialCareSeason,
  type PerennialTaskBatchItem
} from '../../logic/estonianPerennialCareEngine';
import { BotanicalPlantIcon } from '../icons/BotanicalPlantIcon';
import { normalizeEstonianSearch } from '../../logic/quickJumpEngine';
import { formatEtCount } from '../../i18n/estonianGrammar';

export interface OrchardPerennialCarePanelProps {
  beds: GardenBed[];
  yardEntities: GardenEntity[];
  tasks: Task[];
  currentMonth: number;
  currentYear: number;
  language: 'et' | 'en';
  onAddTasksBatch: (items: PerennialTaskBatchItem[]) => unknown;
}

type GroupFilter = 'all' | 'owned' | PerennialCareGroup;
type SeasonFilter = 'current' | 'all' | PerennialCareSeason;

const FOCUS_RING_CLASS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--kulv-surface,#FFFDF8)]';

export const OrchardPerennialCarePanel: React.FC<OrchardPerennialCarePanelProps> = ({
  beds,
  yardEntities,
  tasks,
  currentMonth,
  currentYear,
  language,
  onAddTasksBatch
}) => {
  const isEn = language === 'en';
  const currentSeason = useMemo(
    () => getEstonianPerennialSeasonForMonth(currentMonth),
    [currentMonth]
  );
  const currentSeasonMeta = useMemo(
    () => getPerennialSeasonMeta(currentSeason, language),
    [currentSeason, language]
  );

  const [groupFilter, setGroupFilter] = useState<GroupFilter>('all');
  const [seasonFilter, setSeasonFilter] = useState<SeasonFilter>('current');
  const [searchQuery, setSearchQuery] = useState('');
  const [scheduleNotice, setScheduleNotice] = useState<string | null>(null);

  const ownedMatches = useMemo(
    () => detectOwnedPerennialMatches(beds, yardEntities),
    [beds, yardEntities]
  );

  const existingMilestoneKeys = useMemo(() => {
    const keys = new Set<string>();
    for (const task of tasks) {
      if (task.milestoneKey) {
        keys.add(task.milestoneKey);
      }
    }
    return keys;
  }, [tasks]);

  const activeSeasonForScheduling: PerennialCareSeason =
    seasonFilter === 'current' || seasonFilter === 'all' ? currentSeason : seasonFilter;

  const ownedProfiles = useMemo(
    () => ESTONIAN_PERENNIAL_PROFILES.filter((profile) => ownedMatches.has(profile.plantId)),
    [ownedMatches]
  );

  const pendingOwnedBatch = useMemo(
    () =>
      buildSeasonalOrchardTaskBatch({
        profiles: ownedProfiles,
        season: activeSeasonForScheduling,
        year: currentYear,
        language,
        existingMilestoneKeys
      }),
    [ownedProfiles, activeSeasonForScheduling, currentYear, language, existingMilestoneKeys]
  );

  const filteredProfiles = useMemo(() => {
    const q = normalizeEstonianSearch(searchQuery);
    const list = ESTONIAN_PERENNIAL_PROFILES.filter((profile) => {
      if (groupFilter === 'owned' && !ownedMatches.has(profile.plantId)) return false;
      if (
        groupFilter !== 'all' &&
        groupFilter !== 'owned' &&
        profile.group !== groupFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        normalizeEstonianSearch(profile.nameEt).includes(q) ||
        normalizeEstonianSearch(profile.nameEn).includes(q) ||
        normalizeEstonianSearch(profile.scientificName).includes(q) ||
        profile.estonianVarieties.some((v) => normalizeEstonianSearch(v).includes(q))
      );
    });

    return [...list].sort((a, b) => {
      const aOwned = ownedMatches.has(a.plantId) ? 0 : 1;
      const bOwned = ownedMatches.has(b.plantId) ? 0 : 1;
      if (aOwned !== bOwned) return aOwned - bOwned;
      return (isEn ? a.nameEn : a.nameEt).localeCompare(isEn ? b.nameEn : b.nameEt, language);
    });
  }, [groupFilter, searchQuery, ownedMatches, isEn, language]);

  const handleScheduleOwnedBatch = () => {
    if (ownedProfiles.length === 0) {
      setScheduleNotice(
        isEn
          ? 'Place a fruit tree or berry bush on your Yard Map or in a bed, or schedule any crop card directly below.'
          : 'Lisa viljapuu või marjapõõsas aiaplaanile või peenrasse — või planeeri allolevalt kaardilt üksikult.'
      );
      return;
    }
    if (pendingOwnedBatch.length === 0) {
      setScheduleNotice(
        isEn
          ? 'All seasonal orchard care tasks for your garden are already scheduled.'
          : 'Kõik sinu aia viljapuude ja marjade hooajatööd on juba tööde nimekirjas.'
      );
      return;
    }
    onAddTasksBatch(pendingOwnedBatch);
    setScheduleNotice(
      isEn
        ? `Added ${pendingOwnedBatch.length} seasonal orchard ${pendingOwnedBatch.length === 1 ? 'task' : 'tasks'} to your task list.`
        : `Lisatud ${formatEtCount(pendingOwnedBatch.length, 'hooajatöö', 'hooajatööd')} sinu tööde nimekirja.`
    );
  };

  const handleScheduleProfileTasks = (profile: PerennialCareProfile) => {
    const targetSeasons =
      seasonFilter === 'all'
        ? profile.seasons
        : profile.seasons.filter((s) => s.season === activeSeasonForScheduling);

    const payloads = targetSeasons
      .map((seasonTask) => buildPerennialTaskPayload(profile, seasonTask, currentYear, language))
      .filter((item) => !existingMilestoneKeys.has(item.milestoneKey));

    const cropLabel = isEn ? profile.nameEn : profile.nameEt;
    if (payloads.length === 0) {
      setScheduleNotice(
        isEn
          ? `${cropLabel} care tasks are already in your schedule.`
          : `${cropLabel}: valitud hooaja tööd on juba tööde nimekirjas.`
      );
      return;
    }

    onAddTasksBatch(payloads);
    setScheduleNotice(
      isEn
        ? `Scheduled ${payloads.length} ${cropLabel} care ${payloads.length === 1 ? 'task' : 'tasks'}.`
        : `Lisatud ${formatEtCount(payloads.length, 'hooldustöö', 'hooldustööd')} kultuurile ${cropLabel}.`
    );
  };

  const getGroupLabel = (group: PerennialCareGroup) => {
    if (group === 'fruit_tree') return isEn ? 'Fruit tree' : 'Viljapuu';
    if (group === 'berry_bush') return isEn ? 'Berry & vine' : 'Marjapõõsas';
    return isEn ? 'Perennial' : 'Püsik';
  };

  const countByGroup = useMemo(
    () => ({
      all: ESTONIAN_PERENNIAL_PROFILES.length,
      owned: ownedProfiles.length,
      fruit_tree: ESTONIAN_PERENNIAL_PROFILES.filter((p) => p.group === 'fruit_tree').length,
      berry_bush: ESTONIAN_PERENNIAL_PROFILES.filter((p) => p.group === 'berry_bush').length,
      perennial: ESTONIAN_PERENNIAL_PROFILES.filter((p) => p.group === 'perennial').length
    }),
    [ownedProfiles.length]
  );

  return (
    <section
      data-testid="orchard_perennial_care_panel"
      aria-label={
        isEn
          ? 'Estonian fruit tree, berry bush, and perennial care planner'
          : 'Eesti viljapuude, marjapõõsaste ja püsikute hooldusplaan'
      }
      className="flex flex-col gap-5"
    >
      {/* Top Calm Seasonal Summary Card */}
      <div className="rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] p-4 sm:p-5 flex flex-col gap-4">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
          <div className="min-w-0">
            <h2
              className="font-serif-display text-lg sm:text-xl font-bold text-[var(--kulv-text,#2A2E24)] m-0"
              style={{ textWrap: 'balance' }}
            >
              {isEn
                ? 'Estonian Orchard, Berry & Perennial Care'
                : 'Eesti viljapuude, marjapõõsaste ja püsikute hooldus'}
            </h2>
            <p className="text-xs sm:text-[13px] text-[var(--kulv-text-muted,#5F675A)] mt-1 mb-0 max-w-2xl leading-relaxed">
              {currentSeasonMeta.summary}
            </p>
          </div>

          <button
            type="button"
            data-testid="orchard_schedule_owned_batch_btn"
            onClick={handleScheduleOwnedBatch}
            disabled={ownedProfiles.length === 0 || pendingOwnedBatch.length === 0}
            className={`min-h-[44px] px-4 rounded-xl bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer hover:opacity-95 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity ${FOCUS_RING_CLASS}`}
          >
            <ListPlus size={16} aria-hidden="true" />
            <span>
              {ownedProfiles.length === 0
                ? isEn
                  ? 'No orchard crops detected yet'
                  : 'Viljapuid pole veel plaanil'
                : pendingOwnedBatch.length > 0
                  ? isEn
                    ? `Schedule ${pendingOwnedBatch.length} garden ${pendingOwnedBatch.length === 1 ? 'task' : 'tasks'}`
                    : `Lisa ${formatEtCount(pendingOwnedBatch.length, 'aia töö', 'aia tööd')}`
                  : isEn
                    ? 'My orchard synced'
                    : 'Aia viljapuud lisatud'}
            </span>
          </button>
        </div>

        {/* Unboxed 3-Metric Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 border-t border-[var(--kulv-border,#C9BFA9)]/60">
          <div className="pt-2">
            <div className="text-xs font-medium text-[var(--kulv-text-muted,#5F675A)]">
              {isEn ? 'Current Estonian phase' : 'Praegune hooldusfaas'}
            </div>
            <div
              data-testid="orchard_current_season_label"
              className="mt-0.5 text-sm font-bold text-[var(--kulv-text,#2A2E24)]"
            >
              {currentSeasonMeta.label}
              <span className="ml-1.5 font-mono text-xs font-normal tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                · {currentSeasonMeta.monthsLabel}
              </span>
            </div>
          </div>

          <div className="pt-2">
            <div className="text-xs font-medium text-[var(--kulv-text-muted,#5F675A)]">
              {isEn ? 'Detected in your yard & beds' : 'Tuvastatud sinu aias ja peenardes'}
            </div>
            <div
              data-testid="orchard_detected_count"
              className="mt-0.5 text-sm font-bold font-mono tabular-nums text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]"
            >
              {ownedProfiles.length > 0
                ? isEn
                  ? `${ownedProfiles.length} of ${ESTONIAN_PERENNIAL_PROFILES.length} crops active`
                  : `${ownedProfiles.length} / ${ESTONIAN_PERENNIAL_PROFILES.length} kultuuri aias`
                : isEn
                  ? '0 placed yet · full guide ready'
                  : '0 plaanil · kogu juhend avatud'}
            </div>
          </div>

          <div className="pt-2">
            <div className="text-xs font-medium text-[var(--kulv-text-muted,#5F675A)]">
              {isEn ? 'Nordic soil & climate guide' : 'Eesti mulla- ja lõikusjuhend'}
            </div>
            <div className="mt-0.5 text-sm font-semibold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)]">
              {isEn
                ? `${ESTONIAN_PERENNIAL_PROFILES.length} perennials · Zones 2–7`
                : `${ESTONIAN_PERENNIAL_PROFILES.length} püsikultuuri · Tsoonid 2–7`}
            </div>
          </div>
        </div>

        {scheduleNotice && (
          <div
            role="status"
            aria-live="polite"
            data-testid="orchard_schedule_feedback"
            className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-primary-soft,#E2ECE3)]/50 px-3.5 py-2.5 text-xs sm:text-[13px] text-[var(--kulv-text,#2A2E24)] flex items-center gap-2"
          >
            <CheckCircle2
              size={15}
              className="text-[var(--kulv-primary,#355E3B)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0"
              aria-hidden="true"
            />
            <span>{scheduleNotice}</span>
          </div>
        )}

        {/* Filter & Search Toolbar */}
        <div className="flex flex-col gap-3 pt-2 border-t border-[var(--kulv-border,#C9BFA9)]/60">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
            {/* Group Segmented Filter */}
            <div
              role="group"
              aria-label={isEn ? 'Filter perennial group' : 'Filtreeri kultuurirühma järgi'}
              className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0"
            >
              {(
                [
                  { id: 'all', label: isEn ? `All (${countByGroup.all})` : `Kõik (${countByGroup.all})` },
                  ...(countByGroup.owned > 0
                    ? [
                        {
                          id: 'owned' as const,
                          label: isEn
                            ? `In my garden (${countByGroup.owned})`
                            : `Minu aias (${countByGroup.owned})`
                        }
                      ]
                    : []),
                  {
                    id: 'fruit_tree',
                    label: isEn
                      ? `Fruit trees (${countByGroup.fruit_tree})`
                      : `Viljapuud (${countByGroup.fruit_tree})`
                  },
                  {
                    id: 'berry_bush',
                    label: isEn
                      ? `Berries (${countByGroup.berry_bush})`
                      : `Marjad (${countByGroup.berry_bush})`
                  },
                  {
                    id: 'perennial',
                    label: isEn
                      ? `Perennials (${countByGroup.perennial})`
                      : `Püsikud (${countByGroup.perennial})`
                  }
                ] as Array<{ id: GroupFilter; label: string }>
              ).map((item) => {
                const active = groupFilter === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`orchard_group_${item.id}`}
                    aria-pressed={active}
                    onClick={() => setGroupFilter(item.id)}
                    className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border cursor-pointer transition-colors ${FOCUS_RING_CLASS} ${
                      active
                        ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] border-[var(--kulv-primary,#4F6B45)]'
                        : 'bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text-muted,#5F675A)] border-[var(--kulv-border,#C9BFA9)] hover:text-[var(--kulv-text,#2A2E24)]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            {/* Search Input */}
            <div className="relative w-full lg:w-64 shrink-0">
              <Search
                size={15}
                aria-hidden="true"
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--kulv-text-muted,#5F675A)] pointer-events-none"
              />
              <input
                type="text"
                data-testid="orchard_search_input"
                aria-label={isEn ? 'Search orchard crop or Estonian cultivar' : 'Otsi viljapuud, marja või Eesti sorti'}
                placeholder={isEn ? 'Search crop or cultivar...' : 'Otsi taime või sorti...'}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className={`w-full min-h-[44px] pl-9 pr-11 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] text-xs sm:text-[13px] ${FOCUS_RING_CLASS}`}
              />
              {searchQuery.length > 0 && (
                <button
                  type="button"
                  data-testid="orchard_search_clear_btn"
                  onClick={() => setSearchQuery('')}
                  aria-label={isEn ? 'Clear orchard search' : 'Tühjenda otsing'}
                  className={`absolute right-0 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center bg-transparent border-0 text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] cursor-pointer ${FOCUS_RING_CLASS}`}
                >
                  <X size={15} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {/* Season Window Selector */}
          <div
            role="group"
            aria-label={isEn ? 'Filter care season' : 'Vali hoolduse aastaaeg'}
            className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0"
          >
            {(
              [
                {
                  id: 'current',
                  label: isEn
                    ? `Current phase (${currentSeasonMeta.monthsLabel})`
                    : `Praegune faas (${currentSeasonMeta.monthsLabel})`
                },
                { id: 'all', label: isEn ? 'All 4 seasons' : 'Kõik 4 aastaaega' },
                ...PERENNIAL_SEASON_ORDER.map((s) => {
                  const meta = getPerennialSeasonMeta(s, language);
                  return { id: s, label: `${meta.shortLabel} (${meta.monthsLabel})` };
                })
              ] as Array<{ id: SeasonFilter; label: string }>
            ).map((opt) => {
              const active = seasonFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`orchard_season_${opt.id}`}
                  aria-pressed={active}
                  onClick={() => setSeasonFilter(opt.id)}
                  className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 border cursor-pointer transition-colors ${FOCUS_RING_CLASS} ${
                    active
                      ? 'bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] border-[var(--kulv-primary,#4F6B45)]'
                      : 'bg-transparent text-[var(--kulv-text-muted,#5F675A)] border-[var(--kulv-border,#C9BFA9)] hover:text-[var(--kulv-text,#2A2E24)]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Crop Care Cards Grid */}
      {filteredProfiles.length === 0 ? (
        <div
          data-testid="orchard_empty_results"
          className="rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-6 text-center text-sm text-[var(--kulv-text-muted,#5F675A)]"
        >
          {isEn
            ? 'No Estonian orchard or perennial profiles match your current filter.'
            : 'Ükski viljapuu, marjapõõsas ega püsik ei vasta sinu otsingule.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredProfiles.map((profile) => {
            const ownedInfo = ownedMatches.get(profile.plantId);
            const displayedSeasons =
              seasonFilter === 'all'
                ? profile.seasons
                : profile.seasons.filter((s) => s.season === activeSeasonForScheduling);

            const pendingForProfile = displayedSeasons.filter(
              (s) =>
                !existingMilestoneKeys.has(
                  buildPerennialMilestoneKey(profile.plantId, s.season, currentYear)
                )
            );
            const allDisplayedScheduled =
              displayedSeasons.length > 0 && pendingForProfile.length === 0;

            return (
              <article
                key={profile.plantId}
                data-testid={`orchard_card_${profile.plantId}`}
                className="rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] p-4 sm:p-5 flex flex-col gap-3.5"
              >
                {/* Card Header with Frameless BotanicalPlantIcon */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="shrink-0 mt-0.5 inline-flex items-center justify-center" aria-hidden="true">
                      <BotanicalPlantIcon
                        plantId={profile.plantId}
                        plantName={profile.nameEt}
                        size={32}
                        ariaHidden
                      />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <h3 className="m-0 text-base font-bold text-[var(--kulv-text,#2A2E24)]">
                          {isEn ? profile.nameEn : profile.nameEt}
                        </h3>
                        <span className="text-xs italic text-[var(--kulv-text-muted,#5F675A)]">
                          {profile.scientificName}
                        </span>
                      </div>

                      {/* Quiet Unboxed Metadata (Zero-Pill Discipline) */}
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--kulv-text-muted,#5F675A)]">
                        <span>{getGroupLabel(profile.group)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] font-semibold">
                          pH {profile.targetPh}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {isEn ? `Zone ${profile.hardinessZone}` : `Tsoon ${profile.hardinessZone}`}
                        </span>
                        {ownedInfo && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span
                              data-testid={`orchard_owned_marker_${profile.plantId}`}
                              className="font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]"
                            >
                              {isEn ? 'In your garden' : 'Sinu aias'} ({ownedInfo.sources[0]})
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Pruning, Pollination & Winter Guard Key Facts */}
                <ul className="m-0 p-0 list-none pt-3 border-t border-[var(--kulv-border,#C9BFA9)]/60 flex flex-col gap-2 text-xs">
                  <li className="flex items-start gap-2">
                    <Scissors
                      size={14}
                      aria-hidden="true"
                      className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] mt-0.5 shrink-0"
                    />
                    <div className="min-w-0">
                      <span className="font-semibold text-[var(--kulv-text,#2A2E24)]">
                        {isEn ? 'Pruning: ' : 'Lõikus: '}
                      </span>
                      <span className="text-[var(--kulv-text-muted,#5F675A)]">
                        {isEn ? profile.pruningWindowEn : profile.pruningWindowEt}
                      </span>
                    </div>
                  </li>

                  <li className="flex items-start gap-2">
                    <Sun
                      size={14}
                      aria-hidden="true"
                      className="text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)] mt-0.5 shrink-0"
                    />
                    <div className="min-w-0">
                      <span className="font-semibold text-[var(--kulv-text,#2A2E24)]">
                        {isEn ? 'Pollination & soil: ' : 'Tolmlemine ja muld: '}
                      </span>
                      <span className="text-[var(--kulv-text-muted,#5F675A)]">
                        {isEn ? profile.pollinationNoteEn : profile.pollinationNoteEt}{' '}
                        ({isEn ? profile.soilTypeHintEn : profile.soilTypeHintEt})
                      </span>
                    </div>
                  </li>

                  <li className="flex items-start gap-2">
                    <ShieldCheck
                      size={14}
                      aria-hidden="true"
                      className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] mt-0.5 shrink-0"
                    />
                    <div className="min-w-0">
                      <span className="font-semibold text-[var(--kulv-text,#2A2E24)]">
                        {isEn ? 'Winter guard: ' : 'Talvekaitse: '}
                      </span>
                      <span className="text-[var(--kulv-text-muted,#5F675A)]">
                        {isEn ? profile.winterGuardEn : profile.winterGuardEt}
                      </span>
                    </div>
                  </li>

                  <li className="flex items-start gap-2">
                    <Sprout
                      size={14}
                      aria-hidden="true"
                      className="text-[var(--kulv-text-muted,#5F675A)] mt-0.5 shrink-0"
                    />
                    <div className="min-w-0">
                      <span className="font-semibold text-[var(--kulv-text,#2A2E24)]">
                        {isEn ? 'Estonian cultivars: ' : 'Sobivad sordid Eestis: '}
                      </span>
                      <span className="text-[var(--kulv-text-muted,#5F675A)]">
                        {profile.estonianVarieties.join(', ')}
                      </span>
                    </div>
                  </li>
                </ul>

                {/* Seasonal Action Checklist Rows */}
                <div className="pt-3 border-t border-[var(--kulv-border,#C9BFA9)]/60 flex flex-col gap-2">
                  {displayedSeasons.map((step) => {
                    const key = buildPerennialMilestoneKey(profile.plantId, step.season, currentYear);
                    const isSynced = existingMilestoneKeys.has(key);
                    return (
                      <div
                        key={step.season}
                        className="flex flex-col gap-0.5 text-xs"
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                          <span className="font-semibold text-[var(--kulv-text,#2A2E24)]">
                            {isEn ? step.titleEn : step.titleEt}
                          </span>
                          <span className="font-mono tabular-nums text-[11px] text-[var(--kulv-text-muted,#5F675A)] shrink-0">
                            {isEn ? step.windowEn : step.windowEt}
                            {isSynced ? (isEn ? ' · Scheduled' : ' · Lisatud') : ''}
                          </span>
                        </div>
                        <p className="m-0 text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
                          {isEn ? step.detailEn : step.detailEt}
                        </p>
                      </div>
                    );
                  })}
                </div>

                {/* One-Tap Schedule Footer */}
                <div className="pt-3 mt-auto border-t border-[var(--kulv-border,#C9BFA9)]/50 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                    {allDisplayedScheduled
                      ? isEn
                        ? 'Care checklist synced'
                        : 'Hooldustöö on plaanis'
                      : isEn
                        ? `${pendingForProfile.length} seasonal ${pendingForProfile.length === 1 ? 'task' : 'tasks'} ready`
                        : `${formatEtCount(pendingForProfile.length, 'hooajatöö', 'hooajatööd')} ootel`}
                  </span>

                  <button
                    type="button"
                    data-testid={`orchard_schedule_btn_${profile.plantId}`}
                    disabled={allDisplayedScheduled}
                    onClick={() => handleScheduleProfileTasks(profile)}
                    className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${FOCUS_RING_CLASS} ${
                      allDisplayedScheduled
                        ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] cursor-default'
                        : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] hover:border-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-text,#2A2E24)] cursor-pointer'
                    }`}
                  >
                    {allDisplayedScheduled ? (
                      <>
                        <CheckCircle2 size={14} aria-hidden="true" />
                        <span>{isEn ? 'Scheduled' : 'Lisatud'}</span>
                      </>
                    ) : (
                      <>
                        <ListPlus size={14} aria-hidden="true" />
                        <span>
                          {seasonFilter === 'all'
                            ? isEn
                              ? 'Schedule full year'
                              : 'Lisa terve aasta'
                            : isEn
                              ? 'Schedule seasonal task'
                              : 'Lisa hooajatöö'}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
