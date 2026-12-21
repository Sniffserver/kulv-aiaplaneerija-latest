import React, { useMemo, useState } from 'react';
import { BedLayoutMode, BedPlantingCell, GardenBed, Plant, SeasonWaveFilter } from '../../../types';
import {
  AutoArrangementExplanation,
  LayoutOptimizationMode,
  optimizeBedLayout,
  resolveCropCanopyProfile
} from '../../../logic/bedDesignerEngine';
import {
  evaluateGuildSeedReadiness,
  NORDIC_COMPANION_GUILDS,
  NordicCompanionGuild,
  resolveGuildPlants
} from '../../../logic/companionGuildEngine';
import { useSeedInventoryStore } from '../../../stores/seedInventoryStore';
import { useCropRotationStore } from '../../../stores/cropRotationStore';
import { BedLayoutMiniGrid } from './BedLayoutMiniGrid';
import { BotanicalPlantIcon } from '../../icons/BotanicalPlantIcon';
import {
  Sparkles,
  Undo2,
  Compass,
  CheckCircle2,
  AlertTriangle,
  Info,
  ArrowRight,
  Layers,
  ShoppingBag,
  ShieldAlert,
  Shuffle
} from 'lucide-react';

interface BedAutoArrangePanelProps {
  bed: GardenBed;
  allPlants: Plant[];
  mode: BedLayoutMode;
  northAngleDeg: number;
  language: 'et' | 'en';
  activeWave?: SeasonWaveFilter;
  initialStrategy?: LayoutOptimizationMode;
  onApplyArrangement: (plantings: BedPlantingCell[], mode: BedLayoutMode) => void;
}

export const BedAutoArrangePanel: React.FC<BedAutoArrangePanelProps> = ({
  bed,
  allPlants,
  mode,
  northAngleDeg,
  language,
  activeWave = 'all',
  initialStrategy,
  onApplyArrangement
}) => {
  const seedPackets = useSeedInventoryStore((s) => s.packets);
  const addCustomItem = useSeedInventoryStore((s) => s.addCustomItem);
  const customItems = useSeedInventoryStore((s) => s.customItems);
  const historyRecords = useCropRotationStore((s) => s.historyRecords);
  const selectedYear = useCropRotationStore((s) => s.selectedYear);

  const bedHistory = useMemo(
    () => historyRecords.filter((h) => h.bedId === bed.id),
    [historyRecords, bed.id]
  );

  const hasCurrentCrops = bed.plantings.length > 0;
  const [strategy, setStrategy] = useState<LayoutOptimizationMode>(() => {
    if (initialStrategy) return initialStrategy;
    return bed.plantings.length >= 2 ? 'preserve' : 'mix';
  });

  const [activeGuildId, setActiveGuildId] = useState<string | null>(null);
  const [mobilePreviewTab, setMobilePreviewTab] = useState<'after' | 'before'>('after');
  const [addedSeedsNotice, setAddedSeedsNotice] = useState<string | null>(null);

  const [selectedIds, setSelectedIds] = useState<string[]>(() => {
    const existingIds = Array.from(new Set(bed.plantings.map((p) => p.plantId))).filter((id) =>
      allPlants.some((p) => p.id === id)
    );
    if (existingIds.length >= 2) return existingIds;
    const preferred = ['tomat', 'basiilik', 'porgand', 'sibul', 'lehtsalat', 'salat', 'redis'];
    const found = preferred.filter((id) => allPlants.some((p) => p.id === id)).slice(0, 4);
    return found.length > 0 ? found : allPlants.slice(0, Math.min(4, allPlants.length)).map((p) => p.id);
  });

  const [lastExplanation, setLastExplanation] = useState<AutoArrangementExplanation | null>(null);
  const [previousPlantings, setPreviousPlantings] = useState<BedPlantingCell[] | null>(null);

  const togglePlant = (plantId: string) => {
    setActiveGuildId(null);
    setAddedSeedsNotice(null);
    setSelectedIds((prev) =>
      prev.includes(plantId) ? prev.filter((id) => id !== plantId) : [...prev, plantId]
    );
  };

  const handleSelectGuild = (guild: NordicCompanionGuild) => {
    const guildPlants = resolveGuildPlants(guild, allPlants);
    if (guildPlants.length === 0) return;
    setStrategy('mix');
    setActiveGuildId(guild.id);
    setAddedSeedsNotice(null);
    setSelectedIds(guildPlants.map((p) => p.id));
  };

  const selectedPlants = useMemo(
    () => allPlants.filter((p) => selectedIds.includes(p.id)),
    [allPlants, selectedIds]
  );

  const activeGuild = useMemo(
    () => NORDIC_COMPANION_GUILDS.find((g) => g.id === activeGuildId) || null,
    [activeGuildId]
  );

  const activeGuildReadiness = useMemo(() => {
    if (!activeGuild) return null;
    return evaluateGuildSeedReadiness(activeGuild, allPlants, seedPackets);
  }, [activeGuild, allPlants, seedPackets]);

  // Live, non-destructive Before vs. After optimization preview
  const preview = useMemo(() => {
    return optimizeBedLayout({
      bed,
      allPlants,
      strategy,
      selectedPlants,
      mode,
      northAngleDeg,
      activeWave,
      bedHistory,
      targetYear: selectedYear,
      language
    });
  }, [bed, allPlants, strategy, selectedPlants, mode, northAngleDeg, activeWave, bedHistory, selectedYear, language]);

  const canApply = preview.afterPlantings.length > 0;

  const handleApplyOptimizedLayout = () => {
    if (!canApply) return;
    setPreviousPlantings(bed.plantings.map((p) => ({ ...p })));
    setLastExplanation(preview.explanation);
    onApplyArrangement(preview.mergedPlantings, mode);
  };

  const handleUndo = () => {
    if (!previousPlantings) return;
    onApplyArrangement(previousPlantings, mode);
    setPreviousPlantings(null);
  };

  const handleUseCurrentBedCrops = () => {
    const existingIds = Array.from(new Set(bed.plantings.map((p) => p.plantId))).filter((id) =>
      allPlants.some((p) => p.id === id)
    );
    if (existingIds.length > 0) {
      setActiveGuildId(null);
      setSelectedIds(existingIds);
    }
  };

  const handleAddMissingGuildSeedsToShopping = () => {
    if (!activeGuild || !activeGuildReadiness) return;
    const missingIds = [...activeGuildReadiness.missingPlantIds, ...activeGuildReadiness.expiredOnlyPlantIds];
    if (missingIds.length === 0) return;

    let addedCount = 0;
    for (const plantId of missingIds) {
      const plant = allPlants.find((p) => p.id === plantId);
      if (!plant) continue;
      const itemName = language === 'en' ? `${plant.nameEn || plant.name} seeds` : `${plant.name} seemned`;
      const alreadyExists = customItems.some(
        (ci) => ci.name.toLowerCase() === itemName.toLowerCase() && !ci.checked
      );
      if (!alreadyExists) {
        addCustomItem({
          name: itemName,
          category: 'seeds',
          quantity: 1,
          unit: language === 'en' ? 'pkt' : 'pakk',
          notes: language === 'en' ? `Guild: ${activeGuild.nameEn}` : `Kooslus: ${activeGuild.nameEt}`
        });
        addedCount++;
      }
    }

    setAddedSeedsNotice(
      addedCount > 0
        ? language === 'en'
          ? `Added ${addedCount} missing seed item(s) to Shopping List.`
          : `Lisati ${addedCount} puuduvat seemnepakk(i) ostunimekirja.`
        : language === 'en'
          ? 'Missing guild seeds are already on your Shopping List.'
          : 'Puuduvad seemned on juba ostunimekirjas olemas.'
    );
  };

  const tierLabel = (tier: 'tall' | 'medium' | 'low') => {
    if (tier === 'tall') return language === 'en' ? 'Tall · North' : 'Kõrge · Põhi';
    if (tier === 'medium') return language === 'en' ? 'Medium · Mid' : 'Keskmine';
    return language === 'en' ? 'Low · South' : 'Madal · Lõuna';
  };

  const deltaSign = preview.harmonyDelta > 0 ? `+${preview.harmonyDelta}%` : `${preview.harmonyDelta}%`;

  return (
    <div data-testid="bed_auto_arrange_panel" className="flex flex-col gap-3">
      {/* Optimizer Strategy Header & Mode Toggle */}
      <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-3.5 flex flex-col gap-3">
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <div>
            <h4 className="m-0 text-sm font-bold text-[var(--kulv-text,#2A2E24)] flex items-center gap-1.5">
              <Sparkles size={15} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
              <span>
                {language === 'en'
                  ? 'Companion & Auto-Layout Optimizer'
                  : 'Seltsilistaimede ja peenraplaani abiline'}
              </span>
            </h4>
            <p className="m-0 mt-1 text-xs text-[var(--kulv-text-muted,#5F675A)]">
              {language === 'en'
                ? 'Separates incompatible neighbors, pairs beneficial companions, and places tall crops on the north edge—with live Before/After preview.'
                : 'Eraldab sobimatud naabrid, seab head seltsilistaimed kõrvuti ja paigutab kõrged taimed põhjaserva — saad eelvaadet enne kinnitamist võrrelda.'}
            </p>
          </div>
        </div>

        {/* Strategy Tabs */}
        <div
          role="tablist"
          aria-label={language === 'en' ? 'Optimization strategy' : 'Optimeerimise režiim'}
          className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[var(--kulv-surface-muted,#EFE6D4)]/80 border border-[var(--kulv-border,#C9BFA9)]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={strategy === 'preserve'}
            data-testid="optimizer_mode_preserve"
            onClick={() => setStrategy('preserve')}
            className={`flex items-center justify-center gap-1.5 px-3 py-2 min-h-[44px] rounded-md text-xs font-bold cursor-pointer border-none transition-colors ${
              strategy === 'preserve'
                ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                : 'bg-transparent text-[var(--kulv-text,#2A2E24)]'
            }`}
          >
            <Shuffle size={14} aria-hidden="true" />
            <span>
              {language === 'en'
                ? `Optimize Current (${bed.plantings.length})`
                : `Optimeeri praegune (${bed.plantings.length})`}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={strategy === 'mix'}
            data-testid="optimizer_mode_mix"
            onClick={() => setStrategy('mix')}
            className={`flex items-center justify-center gap-1.5 px-3 py-2 min-h-[44px] rounded-md text-xs font-bold cursor-pointer border-none transition-colors ${
              strategy === 'mix'
                ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                : 'bg-transparent text-[var(--kulv-text,#2A2E24)]'
            }`}
          >
            <Layers size={14} aria-hidden="true" />
            <span>{language === 'en' ? 'Guilds & Crop Mix' : 'Kooslused ja taimevalik'}</span>
          </button>
        </div>

        {/* Preserve Mode Empty Notice */}
        {strategy === 'preserve' && !hasCurrentCrops && (
          <div className="rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/50 p-3 flex items-center justify-between gap-3 flex-wrap text-xs">
            <span className="text-[var(--kulv-text-muted,#5F675A)]">
              {language === 'en'
                ? 'This bed has no plants yet. Switch to Nordic Guilds & Crop Mix to generate a blueprint.'
                : 'Selles peenras pole veel taimi. Vali alt põhjamaine kooslus või pane ise taimed kokku.'}
            </span>
            <button
              type="button"
              onClick={() => setStrategy('mix')}
              className="px-3 py-2 min-h-[44px] rounded-lg bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] border-none text-xs font-bold cursor-pointer"
            >
              {language === 'en' ? 'Choose Nordic Guild' : 'Vali kooslus'}
            </button>
          </div>
        )}

        {/* Guilds & Custom Crop Mix Picker */}
        {strategy === 'mix' && (
          <div className="flex flex-col gap-3">
            {/* Nordic Guild Presets */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                  {language === 'en' ? 'Nordic Companion Guild Presets' : 'Põhjamaised seltsilistaimede kooslused'}
                </span>
                {hasCurrentCrops && (
                  <button
                    type="button"
                    onClick={handleUseCurrentBedCrops}
                    className="text-xs font-semibold px-2.5 py-1.5 min-h-[36px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] cursor-pointer"
                  >
                    {language === 'en' ? 'Use current crops' : 'Kasuta peenra taimi'}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-0.5">
                {NORDIC_COMPANION_GUILDS.map((guild) => {
                  const isSelected = activeGuildId === guild.id;
                  const readiness = evaluateGuildSeedReadiness(guild, allPlants, seedPackets);
                  const isFolk = guild.confidence === 'traditional';
                  return (
                    <button
                      key={guild.id}
                      type="button"
                      aria-pressed={isSelected}
                      data-testid={`optimizer_guild_${guild.id}`}
                      onClick={() => handleSelectGuild(guild)}
                      className={`p-2.5 min-h-[56px] rounded-lg border text-left cursor-pointer transition-colors flex flex-col gap-1 ${
                        isSelected
                          ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)]/55 text-[var(--kulv-text,#2A2E24)]'
                          : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/40 text-[var(--kulv-text,#2A2E24)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 w-full">
                        <span className="text-xs font-bold truncate">
                          {language === 'en' ? guild.nameEn : guild.nameEt}
                        </span>
                        <span className="font-mono tabular-nums text-[11px] text-[var(--kulv-primary-strong,#243D2B)] shrink-0">
                          {readiness.inStockPlantIds.length}/{readiness.totalCrops}{' '}
                          {language === 'en' ? 'seeds' : 'seemet'}
                        </span>
                      </div>
                      <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] truncate">
                        {isFolk ? (
                          <span className="font-bold text-[var(--kulv-warning-text,#7A4B00)]">
                            {language === 'en' ? 'Folk Wisdom' : 'Rahvatarkus'} ·{' '}
                          </span>
                        ) : null}
                        {language === 'en' ? guild.subtitleEn : guild.subtitleEt}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Missing Seed Vault Shortcut for Active Guild */}
              {activeGuild &&
                activeGuildReadiness &&
                activeGuildReadiness.missingPlantIds.length + activeGuildReadiness.expiredOnlyPlantIds.length > 0 && (
                  <div className="rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/55 px-3 py-2 flex items-center justify-between gap-2 flex-wrap text-xs">
                    <span className="text-[var(--kulv-text,#2A2E24)]">
                      {language === 'en'
                        ? `Seed Vault: ${activeGuildReadiness.inStockPlantIds.length}/${activeGuildReadiness.totalCrops} ready · ${activeGuildReadiness.missingPlantIds.length + activeGuildReadiness.expiredOnlyPlantIds.length} missing or expired`
                        : `Seemnevaru: ${activeGuildReadiness.inStockPlantIds.length}/${activeGuildReadiness.totalCrops} olemas · ${activeGuildReadiness.missingPlantIds.length + activeGuildReadiness.expiredOnlyPlantIds.length} puudub või aegunud`}
                    </span>
                    <button
                      type="button"
                      data-testid="optimizer_add_missing_seeds_btn"
                      onClick={handleAddMissingGuildSeedsToShopping}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-lg border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-primary-strong,#243D2B)] text-xs font-bold cursor-pointer"
                    >
                      <ShoppingBag size={13} aria-hidden="true" />
                      <span>
                        {language === 'en' ? 'Add missing to Shopping List' : 'Lisa puuduvad ostunimekirja'}
                      </span>
                    </button>
                  </div>
                )}

              {addedSeedsNotice && (
                <div
                  role="status"
                  className="text-xs font-semibold text-[var(--kulv-primary-strong,#243D2B)] px-1"
                >
                  {addedSeedsNotice}
                </div>
              )}
            </div>

            {/* Custom Crop Mix Picker */}
            <div className="flex flex-col gap-1.5">
              <div className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                {language === 'en'
                  ? `Custom crop mix (${selectedIds.length} selected):`
                  : `Kohandatud kultuuride valik (${selectedIds.length} valitud):`}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-44 overflow-y-auto pr-1">
                {allPlants.map((plant) => {
                  const checked = selectedIds.includes(plant.id);
                  const canopy = resolveCropCanopyProfile(plant);
                  return (
                    <button
                      key={plant.id}
                      type="button"
                      aria-pressed={checked}
                      data-testid={`auto_arrange_crop_${plant.id}`}
                      onClick={() => togglePlant(plant.id)}
                      className={`flex items-center justify-between gap-1.5 px-2.5 py-2 min-h-[44px] rounded-lg border text-left text-xs cursor-pointer transition-colors ${
                        checked
                          ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)]/65 text-[var(--kulv-text,#2A2E24)] font-semibold'
                          : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/40 text-[var(--kulv-text-muted,#5F675A)]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                        <BotanicalPlantIcon
                          plantId={plant.id}
                          plantName={language === 'en' && plant.nameEn ? plant.nameEn : plant.name}
                          size={16}
                        />
                        <span className="truncate">
                          {language === 'en' && plant.nameEn ? plant.nameEn : plant.name}
                        </span>
                      </span>
                      <span className="text-[10px] font-mono tabular-nums opacity-80 shrink-0">
                        {canopy.tier === 'tall' ? '↑N' : canopy.tier === 'medium' ? '●M' : '↓S'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Live Before vs. After Optimization Preview */}
      {canApply && (
        <div
          data-testid="optimizer_preview_card"
          className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-3.5 flex flex-col gap-3"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="text-xs font-bold uppercase tracking-wider text-[var(--kulv-text-muted,#5F675A)]">
              {language === 'en' ? 'Before vs. After Preview' : 'Enne ja pärast eelvaade'}
            </div>
            <div className="text-xs font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
              {strategy === 'preserve'
                ? language === 'en'
                  ? `${preview.preservedCount} ${preview.preservedCount === 1 ? 'plant' : 'plants'} preserved · ${preview.movedCount} moved`
                  : `${preview.preservedCount} ${preview.preservedCount === 1 ? 'taim' : 'taime'} säilitatud · ${preview.movedCount} nihutatud`
                : language === 'en'
                  ? `${preview.afterPlantings.length} ${preview.afterPlantings.length === 1 ? 'plant' : 'plants'} planned`
                  : `${preview.afterPlantings.length} ${preview.afterPlantings.length === 1 ? 'taim' : 'taime'} planeeritud`}
            </div>
          </div>

          {/* Numeric Delta Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 border-y border-[var(--kulv-border,#C9BFA9)]/70 py-2.5">
            <div className="flex flex-col">
              <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                {language === 'en' ? 'Bed Harmony' : 'Koosmõju'}
              </span>
              <div
                data-testid="optimizer_harmony_delta"
                className="font-mono tabular-nums text-sm font-bold text-[var(--kulv-text,#2A2E24)] flex items-center gap-1"
              >
                <span>{preview.beforeHarmony.harmonyPercentage}%</span>
                <ArrowRight size={12} aria-hidden="true" />
                <span className="text-[var(--kulv-primary-strong,#243D2B)]">
                  {preview.afterHarmony.harmonyPercentage}%
                </span>
                <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">({deltaSign})</span>
              </div>
            </div>

            <div className="flex flex-col">
              <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                {language === 'en' ? 'Conflicts' : 'Konfliktid'}
              </span>
              <div
                data-testid="optimizer_conflicts_delta"
                className="font-mono tabular-nums text-sm font-bold text-[var(--kulv-text,#2A2E24)] flex items-center gap-1"
              >
                <span>{preview.beforeHarmony.negativePairs}</span>
                <ArrowRight size={12} aria-hidden="true" />
                <span
                  className={
                    preview.afterHarmony.negativePairs === 0
                      ? 'text-[var(--kulv-primary-strong,#243D2B)]'
                      : 'text-[var(--kulv-danger-text,#8C1D18)]'
                  }
                >
                  {preview.afterHarmony.negativePairs}
                </span>
              </div>
            </div>

            <div className="flex flex-col">
              <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                {language === 'en' ? 'Beneficial Pairs' : 'Toetavad paarid'}
              </span>
              <div className="font-mono tabular-nums text-sm font-bold text-[var(--kulv-text,#2A2E24)] flex items-center gap-1">
                <span>{preview.beforeHarmony.positivePairs}</span>
                <ArrowRight size={12} aria-hidden="true" />
                <span className="text-[var(--kulv-primary-strong,#243D2B)]">
                  {preview.afterHarmony.positivePairs}
                </span>
              </div>
            </div>

            <div className="flex flex-col">
              <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                {language === 'en' ? 'Tall-North Sun' : 'Kõrge-Põhi päike'}
              </span>
              <div className="font-mono tabular-nums text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
                {preview.canopyOrderScorePct}%
              </div>
            </div>
          </div>

          {/* Mobile Before/After Switcher */}
          <div className="flex sm:hidden gap-1.5" role="tablist" aria-label={language === 'en' ? 'Preview comparison' : 'Eelvaate võrdlus'}>
            <button
              type="button"
              role="tab"
              aria-selected={mobilePreviewTab === 'before'}
              onClick={() => setMobilePreviewTab('before')}
              className={`flex-1 min-h-[44px] rounded-lg text-xs font-bold border cursor-pointer ${
                mobilePreviewTab === 'before'
                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)]/65 text-[var(--kulv-text,#2A2E24)]'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/40 text-[var(--kulv-text-muted,#5F675A)]'
              }`}
            >
              {language === 'en' ? `Before (${preview.beforeHarmony.harmonyPercentage}%)` : `Enne (${preview.beforeHarmony.harmonyPercentage}%)`}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mobilePreviewTab === 'after'}
              onClick={() => setMobilePreviewTab('after')}
              className={`flex-1 min-h-[44px] rounded-lg text-xs font-bold border cursor-pointer ${
                mobilePreviewTab === 'after'
                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)]/65 text-[var(--kulv-text,#2A2E24)]'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/40 text-[var(--kulv-text-muted,#5F675A)]'
              }`}
            >
              {language === 'en' ? `After (${preview.afterHarmony.harmonyPercentage}%)` : `Pärast (${preview.afterHarmony.harmonyPercentage}%)`}
            </button>
          </div>

          {/* Mini Grids (side-by-side on desktop, active tab on mobile) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className={mobilePreviewTab === 'before' ? 'block' : 'hidden sm:block'}>
              <BedLayoutMiniGrid
                bed={bed}
                plantings={preview.beforePlantings}
                allPlants={allPlants}
                northEdge={preview.explanation.northEdge}
                title={language === 'en' ? 'Current Layout' : 'Praegune paigutus'}
                harmonyPercentage={preview.beforeHarmony.harmonyPercentage}
                positivePairs={preview.beforeHarmony.positivePairs}
                negativePairs={preview.beforeHarmony.negativePairs}
                language={language}
                testId="optimizer_preview_before_grid"
              />
            </div>

            <div className={mobilePreviewTab === 'after' ? 'block' : 'hidden sm:block'}>
              <BedLayoutMiniGrid
                bed={bed}
                plantings={preview.afterPlantings}
                allPlants={allPlants}
                northEdge={preview.explanation.northEdge}
                title={language === 'en' ? 'Optimized Preview' : 'Optimeeritud eelvaade'}
                harmonyPercentage={preview.afterHarmony.harmonyPercentage}
                positivePairs={preview.afterHarmony.positivePairs}
                negativePairs={preview.afterHarmony.negativePairs}
                language={language}
                testId="optimizer_preview_after_grid"
              />
            </div>
          </div>

          {/* Crop Rotation Caution if Applicable */}
          {preview.rotationWarnings.length > 0 && (
            <div
              data-testid="optimizer_rotation_warnings"
              className="rounded-lg border border-[var(--kulv-danger,#B85C33)]/50 bg-[var(--kulv-accent-soft,#F3D8C2)]/45 p-2.5 flex flex-col gap-1"
            >
              <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--kulv-danger-text,#8C1D18)]">
                <ShieldAlert size={14} aria-hidden="true" />
                <span>
                  {language === 'en' ? 'Crop Rotation Caution' : 'Viljavahelduse hoiatus'}
                </span>
              </div>
              {preview.rotationWarnings.map((warn) => (
                <p key={warn.plantId} className="m-0 text-xs text-[var(--kulv-text,#2A2E24)]">
                  {language === 'en' ? warn.messageEn : warn.messageEt}
                </p>
              ))}
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center gap-2 flex-wrap pt-1">
            <button
              type="button"
              disabled={!canApply}
              onClick={handleApplyOptimizedLayout}
              data-testid="auto_arrange_apply_btn"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] border-none text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              <Sparkles size={14} aria-hidden="true" />
              <span>
                {language === 'en' ? 'Apply Optimized Layout' : 'Rakenda optimeeritud paigutus'}
              </span>
            </button>

            {previousPlantings && (
              <button
                type="button"
                onClick={handleUndo}
                data-testid="auto_arrange_undo_btn"
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold cursor-pointer"
              >
                <Undo2 size={14} aria-hidden="true" />
                <span>{language === 'en' ? 'Undo layout' : 'Võta tagasi'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Explainable Arrangement Report (after applying) */}
      {lastExplanation && (
        <div
          data-testid="auto_arrange_explanation"
          className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-3.5 flex flex-col gap-3"
        >
          <div className="flex items-start gap-2 text-xs text-[var(--kulv-text,#2A2E24)]">
            <CheckCircle2 size={15} className="text-[var(--kulv-primary,#4F6B45)] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <div className="font-bold">
                {language === 'en' ? 'Applied Layout Rationale' : 'Rakendatud paigutuse põhjendus'}
              </div>
              <div className="text-[var(--kulv-text-muted,#5F675A)] mt-0.5">
                {language === 'en' ? lastExplanation.summaryEn : lastExplanation.summaryEt}
              </div>
            </div>
          </div>

          {lastExplanation.bandAssignments.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <div className="text-xs font-bold text-[var(--kulv-text,#2A2E24)] flex items-center gap-1.5">
                <Compass size={13} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                <span>{language === 'en' ? 'Sun & Canopy Height Bands' : 'Päikese- ja kõrgusrinded'}</span>
              </div>
              <div className="flex flex-col divide-y divide-[var(--kulv-border,#C9BFA9)]/50 border border-[var(--kulv-border,#C9BFA9)] rounded-lg overflow-hidden">
                {lastExplanation.bandAssignments.map((band) => (
                  <div
                    key={band.plantId}
                    className="flex items-center justify-between gap-2 px-2.5 py-2 text-xs bg-[var(--kulv-surface-muted,#EFE6D4)]/35"
                  >
                    <span className="font-semibold text-[var(--kulv-text,#2A2E24)]">
                      {band.plantName}{' '}
                      <span className="font-normal text-[var(--kulv-text-muted,#5F675A)]">
                        · {tierLabel(band.tier)} (~{band.estimatedHeightCm} cm)
                      </span>
                    </span>
                    <span className="font-mono tabular-nums font-bold text-[var(--kulv-primary-strong,#243D2B)]">
                      ×{band.placedCount}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {lastExplanation.beneficialPairs.length > 0 && (
            <div className="flex flex-col gap-1">
              <div className="text-xs font-bold text-[var(--kulv-primary-strong,#243D2B)]">
                {language === 'en' ? 'Companion Synergies Paired' : 'Loodud toetavad naabrused'}
              </div>
              {lastExplanation.beneficialPairs.map((pair, i) => (
                <div
                  key={i}
                  className="rounded-lg bg-[var(--kulv-surface-muted,#EFE6D4)]/60 px-2.5 py-2 text-xs text-[var(--kulv-text,#2A2E24)]"
                >
                  <strong>
                    {pair.plantA} + {pair.plantB}
                  </strong>{' '}
                  <span className="text-[var(--kulv-text-muted,#5F675A)]">
                    · {pair.confidence === 'established'
                      ? language === 'en'
                        ? 'Established Science'
                        : 'Teaduslikult kinnitatud'
                      : language === 'en'
                        ? 'Traditional Lore'
                        : 'Rahvatarkus'}{' '}
                    · {pair.source}
                  </span>
                  <div className="text-[var(--kulv-text-muted,#5F675A)] mt-0.5">{pair.mechanism}</div>
                </div>
              ))}
            </div>
          )}

          {lastExplanation.overflowCrops.length > 0 && (
            <div className="flex flex-col gap-1">
              {lastExplanation.overflowCrops.map((ov) => (
                <div
                  key={ov.plantId}
                  className="flex items-start gap-2 rounded-lg bg-[var(--kulv-accent-soft,#F3D8C2)]/60 px-2.5 py-2 text-xs text-[var(--kulv-danger-text,#8C1D18)]"
                >
                  <AlertTriangle size={14} className="shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    <strong>{ov.plantName}:</strong> {language === 'en' ? ov.reasonEn : ov.reasonEt}
                  </span>
                </div>
              ))}
            </div>
          )}

          {lastExplanation.assumptionsEn.length > 0 && (
            <div className="rounded-lg bg-[var(--kulv-surface-muted,#EFE6D4)]/50 p-2.5 flex flex-col gap-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                <Info size={13} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                <span>{language === 'en' ? 'Explicit Horticultural Assumptions' : 'Aianduslikud eeldused'}</span>
              </div>
              <ul className="m-0 pl-4 text-xs text-[var(--kulv-text-muted,#5F675A)] flex flex-col gap-0.5">
                {(language === 'en' ? lastExplanation.assumptionsEn : lastExplanation.assumptionsEt).map((line, idx) => (
                  <li key={idx}>{line}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
