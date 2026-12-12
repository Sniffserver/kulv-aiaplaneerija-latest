import React, { useEffect, useMemo, useState } from 'react';
import { GardenBed, Plant } from '../../types';
import {
  evaluateGuildSeedReadiness,
  NORDIC_COMPANION_GUILDS,
  NordicCompanionGuild,
  resolveGuildPlants
} from '../../logic/companionGuildEngine';
import { optimizeBedLayout } from '../../logic/bedDesignerEngine';
import { useGarden } from '../../context/GardenContext';
import { useSeedInventoryStore } from '../../stores/seedInventoryStore';
import { useCropRotationStore } from '../../stores/cropRotationStore';
import { BedLayoutMiniGrid } from '../garden/bed-designer/BedLayoutMiniGrid';
import {
  Sparkles,
  ShoppingBag,
  ShieldCheck,
  ShieldAlert,
  ArrowRight,
  X,
  Undo2,
  CheckCircle2,
  Compass,
  Feather
} from 'lucide-react';
import {
  KULV_ILLUSTRATIONS,
  KULV_ILLUSTRATION_DARK_LIFT_CLASS
} from '../../data/kulvIllustrations';
import { BotanicalPlantIcon } from '../icons/BotanicalPlantIcon';

interface NordicGuildsExplorerProps {
  plants: Plant[];
  language: 'et' | 'en';
}

type EnvFilter = 'all' | 'folk' | 'open_bed' | 'greenhouse' | 'perennial';

export const NordicGuildsExplorer: React.FC<NordicGuildsExplorerProps> = ({ plants, language }) => {
  const { beds, yardPlan, replaceBedPlantings } = useGarden();
  const seedPackets = useSeedInventoryStore((s) => s.packets);
  const addCustomItem = useSeedInventoryStore((s) => s.addCustomItem);
  const customItems = useSeedInventoryStore((s) => s.customItems);
  const historyRecords = useCropRotationStore((s) => s.historyRecords);
  const selectedYear = useCropRotationStore((s) => s.selectedYear);

  const [envFilter, setEnvFilter] = useState<EnvFilter>('all');
  const [previewGuild, setPreviewGuild] = useState<NordicCompanionGuild | null>(null);
  const [targetBedId, setTargetBedId] = useState<string>(() => beds[0]?.id || '');
  const [bannerImgFailed, setBannerImgFailed] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{
    message: string;
    undoBedId?: string;
    undoPlantings?: GardenBed['plantings'];
    undoLayoutMode?: GardenBed['layoutMode'];
  } | null>(null);

  useEffect(() => {
    if (!targetBedId && beds[0]?.id) {
      setTargetBedId(beds[0].id);
    }
  }, [beds, targetBedId]);

  useEffect(() => {
    if (!previewGuild) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewGuild(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [previewGuild]);

  const filteredGuilds = useMemo(() => {
    if (envFilter === 'all') return NORDIC_COMPANION_GUILDS;
    if (envFilter === 'folk') return NORDIC_COMPANION_GUILDS.filter((g) => g.confidence === 'traditional');
    return NORDIC_COMPANION_GUILDS.filter((g) => g.environment === envFilter);
  }, [envFilter]);

  const targetBed = useMemo(
    () => beds.find((b) => b.id === targetBedId) || beds[0] || null,
    [beds, targetBedId]
  );

  const modalPreview = useMemo(() => {
    if (!previewGuild || !targetBed) return null;
    const guildPlants = resolveGuildPlants(previewGuild, plants);
    const bedHistory = historyRecords.filter((h) => h.bedId === targetBed.id);
    return optimizeBedLayout({
      bed: targetBed,
      allPlants: plants,
      strategy: 'mix',
      selectedPlants: guildPlants,
      mode: targetBed.layoutMode === 'free' ? 'free' : 'grid',
      northAngleDeg: yardPlan?.northAngleDeg ?? 0,
      bedHistory,
      targetYear: selectedYear,
      language
    });
  }, [previewGuild, targetBed, plants, yardPlan?.northAngleDeg, historyRecords, selectedYear, language]);

  const handleAddMissingSeeds = (guild: NordicCompanionGuild) => {
    const readiness = evaluateGuildSeedReadiness(guild, plants, seedPackets);
    const missingIds = [...readiness.missingPlantIds, ...readiness.expiredOnlyPlantIds];
    let added = 0;

    for (const plantId of missingIds) {
      const plant = plants.find((p) => p.id === plantId);
      if (!plant) continue;
      const itemName = language === 'en' ? `${plant.nameEn || plant.name} seeds` : `${plant.name} seemned`;
      const exists = customItems.some((i) => i.name.toLowerCase() === itemName.toLowerCase() && !i.checked);
      if (!exists) {
        addCustomItem({
          name: itemName,
          category: 'seeds',
          quantity: 1,
          unit: language === 'en' ? 'pkt' : 'pakk',
          notes: language === 'en' ? `Guild: ${guild.nameEn}` : `Kooslus: ${guild.nameEt}`
        });
        added++;
      }
    }

    setStatusBanner({
      message:
        added > 0
          ? language === 'en'
            ? `Added ${added} missing seed packet(s) for ${guild.nameEn} to Shopping List.`
            : `Lisati ${added} puuduvat seemnepakk(i) (${guild.nameEt}) ostunimekirja.`
          : language === 'en'
            ? 'All missing seeds for this guild are already on your Shopping List.'
            : 'Kõik selle koosluse puuduvad seemned on juba ostunimekirjas.'
    });
  };

  const handleApplyGuildToBed = () => {
    if (!previewGuild || !targetBed || !modalPreview) return;
    const prevPlantings = targetBed.plantings.map((p) => ({ ...p }));
    const prevMode = targetBed.layoutMode;

    replaceBedPlantings(targetBed.id, modalPreview.mergedPlantings, modalPreview.layoutMode);
    setStatusBanner({
      message:
        language === 'en'
          ? `Applied "${previewGuild.nameEn}" to ${targetBed.name} (${modalPreview.afterHarmony.harmonyPercentage}% harmony).`
          : `Kooslus "${previewGuild.nameEt}" rakendati peenrale ${targetBed.name} (koosmõju ${modalPreview.afterHarmony.harmonyPercentage}%).`,
      undoBedId: targetBed.id,
      undoPlantings: prevPlantings,
      undoLayoutMode: prevMode
    });
    setPreviewGuild(null);
  };

  const handleUndoGuildApply = () => {
    if (!statusBanner?.undoBedId || !statusBanner.undoPlantings) return;
    replaceBedPlantings(statusBanner.undoBedId, statusBanner.undoPlantings, statusBanner.undoLayoutMode);
    setStatusBanner({
      message:
        language === 'en'
          ? 'Restored previous bed plantings.'
          : 'Taastati peenra eelmine paigutus.'
    });
  };

  const layerLabel = (layer: 'north' | 'middle' | 'south') => {
    if (layer === 'north') return language === 'en' ? 'North' : 'Põhi';
    if (layer === 'middle') return language === 'en' ? 'Mid' : 'Kesk';
    return language === 'en' ? 'South' : 'Lõuna';
  };

  const folkCount = useMemo(
    () => NORDIC_COMPANION_GUILDS.filter((g) => g.confidence === 'traditional').length,
    []
  );
  const scienceCount = NORDIC_COMPANION_GUILDS.length - folkCount;

  return (
    <>
      <div data-testid="nordic_guilds_explorer" className="flex flex-col gap-4">
        {/* Illustrated Editorial Intro Banner */}
        <section
          aria-label={language === 'en' ? 'Nordic Companion Guilds Guide' : 'Põhjamaiste koosluste tutvustus'}
          className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] overflow-hidden grid grid-cols-1 md:grid-cols-[minmax(0,220px)_1fr]"
        >
          <div className="bg-[var(--kulv-bg,#F7F1E8)]/80 dark:bg-[var(--kulv-surface,#1A221B)]/85 aspect-[4/3] md:aspect-auto md:h-full p-3 overflow-hidden flex items-center justify-center">
            {!bannerImgFailed ? (
              <img
                src={KULV_ILLUSTRATIONS.editorialCompanionGuild.src}
                alt={
                  language === 'en'
                    ? KULV_ILLUSTRATIONS.editorialCompanionGuild.altEn
                    : KULV_ILLUSTRATIONS.editorialCompanionGuild.altEt
                }
                width={640}
                height={480}
                referrerPolicy="no-referrer"
                onError={() => setBannerImgFailed(true)}
                className={`w-full h-full aspect-[4/3] object-contain select-none block ${KULV_ILLUSTRATION_DARK_LIFT_CLASS}`}
              />
            ) : (
              <Sparkles size={32} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
            )}
          </div>
          <div className="p-4 sm:p-5 flex flex-col justify-center gap-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--kulv-text-muted,#5F675A)] flex items-center gap-2 flex-wrap">
              <span>{language === 'en' ? 'Zones 4–6 · Estonia & Nordics' : 'Tsoonid 4–6 · Eesti ja Põhjamaad'}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-[var(--kulv-primary-strong,#243D2B)]">
                {scienceCount} {language === 'en' ? 'Science-Backed' : 'Teaduspõhist'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-[var(--kulv-warning-text,#7A4B00)]">
                {folkCount} {language === 'en' ? 'Folk Wisdom' : 'Rahvatarkus'}
              </span>
            </div>
            <h2 className="font-serif-display m-0 text-lg sm:text-xl font-bold text-[var(--kulv-text,#2A2E24)] text-balance">
              {language === 'en'
                ? 'Nordic Companion Guilds & Estonian Folk Pairings'
                : 'Põhjamaised kooslused ja Eesti taluaia naabrid'}
            </h2>
            <p className="m-0 text-xs sm:text-sm leading-relaxed text-[var(--kulv-text-muted,#5F675A)] max-w-prose">
              {language === 'en'
                ? 'Ready-to-apply raised bed, spring fleece, berry understory, and traditional Estonian homestead guilds. Every traditional pairing is clearly labeled as Folk Wisdom.'
                : 'Valmis peenrakooslused avamaale, katteloori alla, marjapõõsaste ümber ja vanast Eesti taluaiast. Kõik rahvapärased kooslused on selgelt märgistatud sildiga Rahvatarkus.'}
            </p>
          </div>
        </section>

        {/* Status / Undo Banner */}
        {statusBanner && (
          <div
            role="status"
            data-testid="guild_status_banner"
            className="rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)]/55 px-4 py-3 flex items-center justify-between gap-3 flex-wrap text-xs"
          >
            <div className="flex items-center gap-2 font-semibold text-[var(--kulv-text,#2A2E24)]">
              <CheckCircle2 size={15} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
              <span>{statusBanner.message}</span>
            </div>
            {statusBanner.undoBedId && (
              <button
                type="button"
                data-testid="guild_undo_apply_btn"
                onClick={handleUndoGuildApply}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[40px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs font-bold cursor-pointer"
              >
                <Undo2 size={13} aria-hidden="true" />
                <span>{language === 'en' ? 'Undo' : 'Võta tagasi'}</span>
              </button>
            )}
          </div>
        )}

        {/* Environment & Rahvatarkus Filter Bar */}
        <div
          role="group"
          aria-label={language === 'en' ? 'Filter guilds by type' : 'Filtreeri kooslusi tüübi järgi'}
          className="flex items-center gap-1.5 overflow-x-auto pb-1"
        >
          {(
            [
              { id: 'all', et: 'Kõik kooslused', en: 'All Guilds', testId: 'guild_filter_all' },
              { id: 'folk', et: 'Rahvatarkus', en: 'Folk Wisdom', testId: 'guild_filter_folk' },
              { id: 'open_bed', et: 'Avamaa peenrad', en: 'Open Beds', testId: 'guild_filter_open_bed' },
              { id: 'greenhouse', et: 'Kasvuhoone ja soe', en: 'Greenhouse & Warm', testId: 'guild_filter_greenhouse' },
              { id: 'perennial', et: 'Püsipeenrad', en: 'Perennial Beds', testId: 'guild_filter_perennial' }
            ] as const
          ).map((tab) => {
            const active = envFilter === tab.id;
            const isFolkTab = tab.id === 'folk';
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={active}
                data-testid={tab.testId}
                onClick={() => setEnvFilter(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer border transition-colors ${
                  active
                    ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                    : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
                }`}
              >
                {isFolkTab && <Feather size={13} aria-hidden="true" />}
                <span>{language === 'en' ? tab.en : tab.et}</span>
              </button>
            );
          })}
        </div>

        {/* Guild Blueprint Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredGuilds.map((guild) => {
            const resolvedPlants = resolveGuildPlants(guild, plants);
            const readiness = evaluateGuildSeedReadiness(guild, plants, seedPackets);
            const missingCount = readiness.missingPlantIds.length + readiness.expiredOnlyPlantIds.length;
            const isFolk = guild.confidence === 'traditional';

            return (
              <article
                key={guild.id}
                data-testid={`guild_card_${guild.id}`}
                className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-4 flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1 text-[11px]">
                      {isFolk ? (
                        <span
                          data-testid={`guild_folk_badge_${guild.id}`}
                          className="inline-flex items-center gap-1 font-bold text-[var(--kulv-warning-text,#7A4B00)]"
                        >
                          <Feather size={12} aria-hidden="true" />
                          <span>{language === 'en' ? 'Folk Wisdom' : 'Rahvatarkus'}</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-semibold text-[var(--kulv-primary-strong,#243D2B)]">
                          <ShieldCheck size={12} aria-hidden="true" />
                          <span>{language === 'en' ? 'Science-Backed' : 'Teaduspõhine'}</span>
                        </span>
                      )}
                      <span aria-hidden="true" className="text-[var(--kulv-text-muted,#5F675A)]">
                        ·
                      </span>
                      <span className="text-[var(--kulv-text-muted,#5F675A)]">
                        {language === 'en' ? guild.environmentLabelEn : guild.environmentLabelEt}
                      </span>
                      <span aria-hidden="true" className="text-[var(--kulv-text-muted,#5F675A)]">
                        ·
                      </span>
                      <span className="text-[var(--kulv-text-muted,#5F675A)]">
                        {language === 'en' ? guild.seasonWindowEn : guild.seasonWindowEt}
                      </span>
                    </div>
                    <h3 className="font-serif-display m-0 text-base font-bold text-[var(--kulv-text,#2A2E24)] text-balance">
                      {language === 'en' ? guild.nameEn : guild.nameEt}
                    </h3>
                  </div>
                  <span className="font-mono tabular-nums text-xs font-bold text-[var(--kulv-primary-strong,#243D2B)] shrink-0">
                    {readiness.inStockPlantIds.length}/{readiness.totalCrops}{' '}
                    {language === 'en' ? 'in vault' : 'varus'}
                  </span>
                </div>

                <p className="m-0 text-xs leading-relaxed text-[var(--kulv-text,#2A2E24)]">
                  {language === 'en' ? guild.rationaleEn : guild.rationaleEt}
                </p>

                {/* Canopy Layer Breakdown */}
                <div className="divide-y divide-[var(--kulv-border,#C9BFA9)]/50 border border-[var(--kulv-border,#C9BFA9)] rounded-lg overflow-hidden">
                  {guild.crops.map((crop, idx) => {
                    const matchedPlant = resolvedPlants[idx];
                    const hasSeed = matchedPlant ? readiness.inStockPlantIds.includes(matchedPlant.id) : false;
                    return (
                      <div
                        key={crop.plantId}
                        className="px-2.5 py-2 bg-[var(--kulv-surface-muted,#EFE6D4)]/35 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--kulv-text-muted,#5F675A)] w-11 shrink-0">
                            {layerLabel(crop.canopyLayer)}
                          </span>
                          <BotanicalPlantIcon
                            plantId={matchedPlant?.id || crop.plantId}
                            plantName={matchedPlant?.name || crop.plantId}
                            plantIcon={matchedPlant?.icon}
                            size={18}
                          />
                          <span className="font-semibold text-[var(--kulv-text,#2A2E24)] truncate">
                            {matchedPlant
                              ? language === 'en' && matchedPlant.nameEn
                                ? matchedPlant.nameEn
                                : matchedPlant.name
                              : crop.plantId}
                          </span>
                        </div>
                        <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] truncate text-right">
                          {language === 'en' ? crop.roleEn : crop.roleEt}
                          {hasSeed ? (language === 'en' ? ' · In stock' : ' · Olemas') : ''}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--kulv-text-muted,#5F675A)] pt-1 border-t border-[var(--kulv-border,#C9BFA9)]/50 flex-wrap">
                  {isFolk ? (
                    <span className="inline-flex items-center gap-1 font-bold text-[var(--kulv-warning-text,#7A4B00)]">
                      <Feather size={13} aria-hidden="true" />
                      <span>{language === 'en' ? 'Folk Wisdom' : 'Rahvatarkus'}</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-semibold text-[var(--kulv-text,#2A2E24)]">
                      <ShieldCheck size={13} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                      <span>{language === 'en' ? 'Science-Backed' : 'Teaduspõhine'}</span>
                    </span>
                  )}
                  <span className="font-mono">{guild.source}</span>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 flex-wrap pt-1 mt-auto">
                  <button
                    type="button"
                    disabled={beds.length === 0}
                    data-testid={`guild_preview_apply_btn_${guild.id}`}
                    onClick={() => setPreviewGuild(guild)}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-lg bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] border-none text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    <Sparkles size={14} aria-hidden="true" />
                    <span>{language === 'en' ? 'Preview & Apply to Bed' : 'Eelvaade ja rakenda peenrale'}</span>
                  </button>

                  {missingCount > 0 && (
                    <button
                      type="button"
                      data-testid={`guild_add_seeds_btn_${guild.id}`}
                      onClick={() => handleAddMissingSeeds(guild)}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[44px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold cursor-pointer"
                    >
                      <ShoppingBag size={14} aria-hidden="true" />
                      <span>
                        {language === 'en'
                          ? `Add ${missingCount} missing seed(s)`
                          : `Lisa ${missingCount} puuduv seeme`}
                      </span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* Sibling Preview & Apply Dialog */}
      {previewGuild && targetBed && modalPreview && (
        <div
          data-testid="guild_apply_modal_backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewGuild(null);
          }}
          className="fixed inset-0 z-[1140] bg-black/45 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="guild-apply-dialog-title"
            data-testid="guild_apply_dialog"
            className="w-full sm:max-w-[760px] max-h-[90vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] p-4 sm:p-5 flex flex-col gap-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-[11px] mb-1">
                  {previewGuild.confidence === 'traditional' ? (
                    <span className="inline-flex items-center gap-1 font-bold text-[var(--kulv-warning-text,#7A4B00)]">
                      <Feather size={12} aria-hidden="true" />
                      <span>{language === 'en' ? 'Folk Wisdom' : 'Rahvatarkus'}</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-semibold text-[var(--kulv-primary-strong,#243D2B)]">
                      <ShieldCheck size={12} aria-hidden="true" />
                      <span>{language === 'en' ? 'Science-Backed' : 'Teaduspõhine'}</span>
                    </span>
                  )}
                  <span aria-hidden="true" className="text-[var(--kulv-text-muted,#5F675A)]">
                    ·
                  </span>
                  <span className="font-mono text-[var(--kulv-text-muted,#5F675A)]">{previewGuild.source}</span>
                </div>
                <h2
                  id="guild-apply-dialog-title"
                  className="font-serif-display m-0 text-lg font-bold text-[var(--kulv-text,#2A2E24)]"
                >
                  {language === 'en' ? previewGuild.nameEn : previewGuild.nameEt}
                </h2>
                <p className="m-0 mt-0.5 text-xs text-[var(--kulv-text-muted,#5F675A)]">
                  {language === 'en'
                    ? 'Choose a garden bed to preview how this guild adapts to its exact dimensions and north orientation.'
                    : 'Vali peenar, et näha kuidas kooslus kohandub selle mõõtude ja põhjasuunaga.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewGuild(null)}
                aria-label={language === 'en' ? 'Close preview' : 'Sulge eelvaade'}
                className="min-w-[44px] min-h-[44px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] flex items-center justify-center cursor-pointer shrink-0"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            {/* Target Bed Selector */}
            <div className="flex flex-col gap-1">
              <label htmlFor="guild-target-bed" className="text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                {language === 'en' ? 'Target Garden Bed' : 'Sihtpeenar'}
              </label>
              <select
                id="guild-target-bed"
                data-testid="guild_target_bed_select"
                value={targetBed.id}
                onChange={(e) => setTargetBedId(e.target.value)}
                className="min-h-[44px] px-3 py-2 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-sm text-[var(--kulv-text,#2A2E24)]"
              >
                {beds.map((bed) => (
                  <option key={bed.id} value={bed.id}>
                    {bed.name} ({bed.length}m × {bed.width}m · {bed.plantings.length}{' '}
                    {language === 'en' ? 'plants' : 'taime'})
                  </option>
                ))}
              </select>
            </div>

            {/* Harmony Delta Strip */}
            <div className="grid grid-cols-3 gap-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-3 text-xs">
              <div>
                <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                  {language === 'en' ? 'Harmony' : 'Koosmõju'}
                </div>
                <div className="font-mono tabular-nums font-bold text-sm text-[var(--kulv-text,#2A2E24)] flex items-center gap-1">
                  <span>{modalPreview.beforeHarmony.harmonyPercentage}%</span>
                  <ArrowRight size={12} aria-hidden="true" />
                  <span className="text-[var(--kulv-primary-strong,#243D2B)]">
                    {modalPreview.afterHarmony.harmonyPercentage}%
                  </span>
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                  {language === 'en' ? 'Beneficial Pairs' : 'Toetavad paarid'}
                </div>
                <div className="font-mono tabular-nums font-bold text-sm text-[var(--kulv-primary-strong,#243D2B)]">
                  +{modalPreview.afterHarmony.positivePairs}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                  {language === 'en' ? 'Tall-North Sun' : 'Kõrge-Põhi'}
                </div>
                <div className="font-mono tabular-nums font-bold text-sm text-[var(--kulv-text,#2A2E24)] flex items-center gap-1">
                  <Compass size={13} aria-hidden="true" />
                  <span>{modalPreview.canopyOrderScorePct}%</span>
                </div>
              </div>
            </div>

            {/* Mini-Grid Preview */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <BedLayoutMiniGrid
                bed={targetBed}
                plantings={modalPreview.beforePlantings}
                allPlants={plants}
                northEdge={modalPreview.explanation.northEdge}
                title={language === 'en' ? 'Current Bed' : 'Praegune peenar'}
                harmonyPercentage={modalPreview.beforeHarmony.harmonyPercentage}
                positivePairs={modalPreview.beforeHarmony.positivePairs}
                negativePairs={modalPreview.beforeHarmony.negativePairs}
                language={language}
              />
              <BedLayoutMiniGrid
                bed={targetBed}
                plantings={modalPreview.afterPlantings}
                allPlants={plants}
                northEdge={modalPreview.explanation.northEdge}
                title={language === 'en' ? 'Guild Blueprint Preview' : 'Koosluse eelvaade'}
                harmonyPercentage={modalPreview.afterHarmony.harmonyPercentage}
                positivePairs={modalPreview.afterHarmony.positivePairs}
                negativePairs={modalPreview.afterHarmony.negativePairs}
                language={language}
              />
            </div>

            {/* Crop Rotation Caution */}
            {modalPreview.rotationWarnings.length > 0 && (
              <div className="rounded-lg border border-[var(--kulv-danger,#B85C33)]/50 bg-[var(--kulv-accent-soft,#F3D8C2)]/45 p-3 flex flex-col gap-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--kulv-danger-text,#8C1D18)]">
                  <ShieldAlert size={14} aria-hidden="true" />
                  <span>{language === 'en' ? 'Crop Rotation Caution' : 'Viljavahelduse hoiatus'}</span>
                </div>
                {modalPreview.rotationWarnings.map((warn) => (
                  <p key={warn.plantId} className="m-0 text-xs text-[var(--kulv-text,#2A2E24)]">
                    {language === 'en' ? warn.messageEn : warn.messageEt}
                  </p>
                ))}
              </div>
            )}

            {/* Sticky Dialog Footer */}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--kulv-border,#C9BFA9)] flex-wrap">
              <button
                type="button"
                onClick={() => setPreviewGuild(null)}
                className="px-4 py-2.5 min-h-[44px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold cursor-pointer"
              >
                {language === 'en' ? 'Cancel' : 'Loobu'}
              </button>
              <button
                type="button"
                data-testid="guild_confirm_apply_btn"
                onClick={handleApplyGuildToBed}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-lg bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] border-none text-xs font-bold cursor-pointer"
              >
                <Sparkles size={14} aria-hidden="true" />
                <span>{language === 'en' ? 'Apply Guild to Bed' : 'Rakenda kooslus peenrale'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
