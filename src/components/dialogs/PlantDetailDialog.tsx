import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Plant, SeedPacket } from '../../types';
import {
  X,
  Sun,
  Droplets,
  Calendar,
  Ruler,
  Sprout,
  AlertTriangle,
  Thermometer,
  ShieldCheck,
  CheckCircle2,
  Bug,
  BookOpen,
  Leaf,
  Sparkles,
  Info,
  HeartHandshake,
  Scissors,
  Check,
  Package,
  Plus,
  Snowflake,
  Utensils,
  Flower2,
  Dna,
  Microscope,
  UserCheck,
  PawPrint,
  ShieldAlert,
  Landmark,
  Waves,
  Wheat,
  Layers,
  Compass
} from 'lucide-react';
import { GddEngine } from '../../logic/gddEngine';
import { BotanicalPlantIcon } from '../icons/BotanicalPlantIcon';
import { useGarden } from '../../context/GardenContext';
import { useCropRotationStore } from '../../stores/cropRotationStore';
import { useSeedInventoryStore } from '../../stores/seedInventoryStore';
import { getPlantVaultSummary } from '../../logic/seedInventoryEngine';
import { SeedPacketEditorSheet } from './SeedPacketEditorSheet';
import { getPlantEncyclopediaEntry } from '../../data/plantEncyclopedia';
import { BOTANICAL_FAMILY_DETAILS } from '../../logic/cropRotationEngine';
import { EstonianSeedStoreLinks } from '../monetization/EstonianSeedStoreLinks';
import { PlantingCalendar } from '../../logic/plantingCalendar';
import { DEFAULT_GARDEN_TIMEZONE, getLocalTodayDateStr, getTodayPartsInTimeZone } from '../../logic/dateTime';
import { formatShortPlantSowingWindow } from '../../logic/seasonalActivityEngine';
import { formatEtCount } from '../../i18n/estonianGrammar';
import { EstonianVarietyRegistrySection } from '../plants/EstonianVarietyRegistrySection';
import {
  addDaysToIsoDate,
  resolveFrostAnchorIso,
  type EstonianVarietyRecord
} from '../../data/estonianVarieties';
import { buildSeedPacketDraftFromVariety } from '../../logic/seedToBedLinker';

interface PlantDetailDialogProps {
  plant: Plant | null;
  onDismiss: () => void;
  onPlantInBed?: (
    plant: Plant,
    bedId?: string,
    varietyMeta?: { varietyName?: string; seedPacketId?: string }
  ) => void;
}

type EncyclopediaDomain =
  | 'cultivation'
  | 'habitat'
  | 'growthCycle'
  | 'culinary'
  | 'ecology'
  | 'companions'
  | 'healthProblems'
  | 'safety'
  | 'botany'
  | 'reliability';

export const PlantDetailDialog: React.FC<PlantDetailDialogProps> = ({ plant, onDismiss, onPlantInBed }) => {
  const { language, addTask, addTasksBatch, tasks, weather, plants, beds = [], settings } = useGarden();
  const selectedYear = useCropRotationStore((s) => s.selectedYear);
  const seedPackets = useSeedInventoryStore((s) => s.packets);
  const addSeedPacket = useSeedInventoryStore((s) => s.addPacket);
  const [activeTab, setActiveTab] = useState<EncyclopediaDomain>('cultivation');
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  const [showSeedSheet, setShowSeedSheet] = useState<boolean>(false);
  const [showBedChooser, setShowBedChooser] = useState<boolean>(false);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const tabRefs = useRef<Partial<Record<EncyclopediaDomain, HTMLButtonElement | null>>>({});

  useEffect(() => {
    setShowBedChooser(false);
  }, [plant?.id]);

  const vaultSummary = useMemo(
    () =>
      plant
        ? getPlantVaultSummary(plant.id, plant.name, plant.nameEn, seedPackets, selectedYear)
        : null,
    [seedPackets, plant, selectedYear]
  );

  // Capture & restore keyboard focus when dialog opens/closes
  useEffect(() => {
    if (!plant) return;
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusTimer = window.setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 0);
    return () => {
      window.clearTimeout(focusTimer);
      const prev = previousFocusRef.current;
      previousFocusRef.current = null;
      if (prev && prev.isConnected) {
        prev.focus();
      }
    };
  }, [plant]);

  useEffect(() => {
    if (!plant) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !showSeedSheet) {
        onDismiss();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [plant, onDismiss, showSeedSheet]);

  if (!plant) return null;

  const handleSaveSeedPacket = (packetData: Omit<SeedPacket, 'id' | 'updatedAt'>) => {
    addSeedPacket(packetData);
    const label = language === 'en' && plant.nameEn ? plant.nameEn : plant.name;
    setActionFeedback(
      language === 'en'
        ? `Added ${packetData.packetsRemaining} packet${packetData.packetsRemaining === 1 ? '' : 's'} of ${label} to your Seed Vault.`
        : `Lisatud ${formatEtCount(packetData.packetsRemaining, 'pakk', 'pakki')} (${label}) seemnevarusse.`
    );
    setTimeout(() => setActionFeedback(null), 4000);
  };

  const entry = getPlantEncyclopediaEntry(plant.id || plant.name.toLowerCase(), plant.name);
  const displayName = language === 'en' && plant.nameEn ? plant.nameEn : plant.name;
  const secondaryName = language === 'en' && plant.nameEn ? plant.name : plant.nameEn;
  const cropGdd = GddEngine.getCropStandard(plant.id || plant.name);
  const familyInfo = BOTANICAL_FAMILY_DETAILS[entry.family] || BOTANICAL_FAMILY_DETAILS.Other;
  const isEn = language === 'en';

  const handleQuickTask = (actionType: 'water' | 'prune' | 'soil') => {
    if (!plant) return;
    const today = getLocalTodayDateStr(weather.timezone || DEFAULT_GARDEN_TIMEZONE);
    let title = '';
    let category: 'water' | 'general' | 'feed' = 'general';

    if (actionType === 'water') {
      title = isEn ? `Water ${displayName}` : `Kasta: ${displayName}`;
      category = 'water';
    } else if (actionType === 'prune') {
      title = isEn ? `Prune & pinch shoots: ${displayName}` : `Kärbi võrseid: ${displayName}`;
      category = 'general';
    } else {
      title = isEn ? `Check soil moisture & aeration: ${displayName}` : `Kontrolli mulda ja niiskust: ${displayName}`;
      category = 'feed';
    }

    addTask(title, today, category);
    setActionFeedback(isEn ? `Added "${title}" to your tasks` : `Lisatud meelespeadesse: „${title}“`);
    setTimeout(() => setActionFeedback(null), 3500);
  };

  const springFrostDate = settings?.springFrostDate || '05-20';
  const todayIso = getLocalTodayDateStr(weather?.timezone || DEFAULT_GARDEN_TIMEZONE);
  const quickSowingWindow = (() => {
    const today = getTodayPartsInTimeZone(DEFAULT_GARDEN_TIMEZONE);
    const timeline = PlantingCalendar.calculateTimeline(plant, springFrostDate, today.year, 'none');
    return formatShortPlantSowingWindow(timeline, language);
  })();

  const handleAddVarietyTasks = (
    drafts: Array<{
      title: string;
      dueDate: string;
      category: 'sow' | 'water' | 'plant' | 'feed' | 'harvest' | 'general';
      plantId?: string | null;
    }>,
    varietyName: string
  ) => {
    if (drafts.length === 0) {
      setActionFeedback(
        isEn
          ? `${varietyName} schedule tasks are already in your plan.`
          : `Sordi ${varietyName} ettekülvi-, pikeerimis- ja mahapanekutööd on juba plaanis.`
      );
      setTimeout(() => setActionFeedback(null), 3800);
      return;
    }
    addTasksBatch(
      drafts.map((d) => ({
        title: d.title,
        dueDate: d.dueDate,
        category: d.category,
        plantId: d.plantId ?? plant.id,
        source: 'milestone' as const
      }))
    );
    setActionFeedback(
      isEn
        ? `Added ${drafts.length} schedule tasks for ${varietyName} (sow, prick out, plant out).`
        : `Lisatud ${formatEtCount(drafts.length, 'töö', 'tööd')} sordile ${varietyName} (ettekülv, pikeerimine, mahapanek).`
    );
    setTimeout(() => setActionFeedback(null), 4200);
  };

  const handleAddVarietyToVault = (variety: EstonianVarietyRecord) => {
    const payload = buildSeedPacketDraftFromVariety(plant, variety, selectedYear, language);
    addSeedPacket(payload);
    setActionFeedback(
      isEn
        ? `Added ${displayName} (${variety.name}) to your Seed Vault.`
        : `Lisatud seemnevarusse: ${displayName} · ${variety.name} (1 pakk).`
    );
    setTimeout(() => setActionFeedback(null), 4000);
  };

  const handlePlantVarietyInBed = (variety: EstonianVarietyRecord, seedPacketId?: string) => {
    if (!onPlantInBed) return;
    const safeBeds = beds || [];
    const greenhouseBed = plant.isGreenhouseCrop
      ? safeBeds.find((b) => b.type === 'greenhouse' || b.coverType === 'greenhouse')
      : undefined;
    const preferredBedId = greenhouseBed?.id || safeBeds[0]?.id;
    onPlantInBed(plant, preferredBedId, {
      varietyName: variety.name,
      seedPacketId
    });
  };

  const quickPrickSchedule = (() => {
    if (!plant.weeksBeforeFrostSowIndoors || !plant.prickOutDaysAfterSow) return null;
    const { frostIso } = resolveFrostAnchorIso(springFrostDate, todayIso);
    const sowIso = addDaysToIsoDate(frostIso, -Math.round(plant.weeksBeforeFrostSowIndoors * 7));
    const prickIso = addDaysToIsoDate(sowIso, plant.prickOutDaysAfterSow);
    const plantOutShift = plant.isGreenhouseCrop ? -Math.round((plant.greenhouseShiftWeeks ?? 2) * 7) : 0;
    const plantOutIso = addDaysToIsoDate(
      frostIso,
      Math.round((plant.weeksAfterFrostPlantOut ?? 1) * 7) + plantOutShift
    );
    const fmt = (iso: string) => {
      const p = iso.split('-');
      return p.length === 3 ? `${p[2]}.${p[1]}` : iso;
    };
    return {
      sowLabel: fmt(sowIso),
      prickLabel: fmt(prickIso),
      plantOutLabel: fmt(plantOutIso)
    };
  })();

  const tabs: { id: EncyclopediaDomain; labelEt: string; labelEn: string; icon: React.ReactNode }[] = [
    { id: 'cultivation', labelEt: 'Kasvatamine', labelEn: 'Cultivation', icon: <Sprout size={14} aria-hidden="true" /> },
    { id: 'habitat', labelEt: 'Kasvukoht', labelEn: 'Habitat', icon: <Sun size={14} aria-hidden="true" /> },
    { id: 'growthCycle', labelEt: 'Kasvutsükkel', labelEn: 'Growth Cycle', icon: <Calendar size={14} aria-hidden="true" /> },
    { id: 'culinary', labelEt: 'Köögikasutus', labelEn: 'Culinary', icon: <Utensils size={14} aria-hidden="true" /> },
    { id: 'ecology', labelEt: 'Ökoloogia', labelEn: 'Ecology', icon: <Flower2 size={14} aria-hidden="true" /> },
    { id: 'companions', labelEt: 'Kooslused', labelEn: 'Companions', icon: <HeartHandshake size={14} aria-hidden="true" /> },
    { id: 'healthProblems', labelEt: 'Tervis ja kahjurid', labelEn: 'Health & Pests', icon: <Bug size={14} aria-hidden="true" /> },
    { id: 'safety', labelEt: 'Ohutus', labelEn: 'Safety', icon: <ShieldAlert size={14} aria-hidden="true" /> },
    { id: 'botany', labelEt: 'Botaanika', labelEn: 'Botany', icon: <Dna size={14} aria-hidden="true" /> },
    { id: 'reliability', labelEt: 'Allikad ja teadus', labelEn: 'Evidence', icon: <BookOpen size={14} aria-hidden="true" /> }
  ];

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, currentIdx: number) => {
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight') {
      nextIdx = (currentIdx + 1) % tabs.length;
    } else if (e.key === 'ArrowLeft') {
      nextIdx = (currentIdx - 1 + tabs.length) % tabs.length;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = tabs.length - 1;
    }
    if (nextIdx !== null) {
      e.preventDefault();
      const nextTab = tabs[nextIdx];
      setActiveTab(nextTab.id);
      const nextBtn = tabRefs.current[nextTab.id];
      nextBtn?.focus();
      nextBtn?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    }
  };

  return (
    <>
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="plant-detail-dialog-title"
      data-testid="plant_detail_backdrop"
      className="kulv-backdrop-enter fixed inset-0 z-[1150] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-[3px] p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !showSeedSheet) {
          onDismiss();
        }
      }}
    >
      <div
        data-testid="plant_detail_dialog"
        onClick={(e) => e.stopPropagation()}
        className="kulv-modal-enter w-full sm:max-w-[780px] max-h-[92vh] rounded-t-2xl sm:rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Archival Herbarium Specimen Header */}
        <div className="kulv-herbarium-surface border-b border-[var(--kulv-border,#C9BFA9)] shrink-0">
          <div className="sm:hidden flex justify-center pt-2.5 pb-0.5" aria-hidden="true">
            <div className="w-10 h-1 rounded-full bg-[var(--kulv-border,#C9BFA9)]" />
          </div>

          <div className="flex items-start justify-between gap-2.5 sm:gap-3 px-3.5 sm:px-6 pt-3 sm:pt-4 pb-3 sm:pb-3.5">
            <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
              <span className="inline-flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 shrink-0" aria-hidden="true">
                <BotanicalPlantIcon plantId={plant.id} plantName={plant.name} plantIcon={plant.icon} size={38} ariaHidden />
              </span>
              <div className="min-w-0">
                <div className="flex items-baseline gap-2 flex-wrap">
                  <h2
                    id="plant-detail-dialog-title"
                    className="font-serif-display m-0 text-xl sm:text-2xl font-bold text-[var(--kulv-text,#2A2E24)]"
                  >
                    {displayName}
                  </h2>
                  {secondaryName && (
                    <span className="text-sm italic text-[var(--kulv-text-muted,#5F675A)]">
                      ({secondaryName})
                    </span>
                  )}
                </div>
                {/* Quiet Botanical Metadata Line */}
                <div className="mt-1 flex items-center gap-2 flex-wrap text-xs text-[var(--kulv-text-muted,#5F675A)]">
                  <span className="font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                    {isEn ? familyInfo.nameEn : familyInfo.nameEt} ({familyInfo.scientificName})
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="italic">{plant.scientificName || entry.scientificName}</span>
                  {plant.isGreenhouseCrop && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                        {isEn ? 'Greenhouse crop' : 'Kasvuhoonekultuur'}
                      </span>
                    </>
                  )}
                  {plant.isMedicinalHerb && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                        {isEn ? 'Medicinal herb' : 'Ravimtaim'}
                      </span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                    {entry.reliability.evidenceTier === 'peer_reviewed'
                      ? isEn
                        ? 'Peer-Reviewed Research'
                        : 'Teaduspõhine (Peer-reviewed)'
                      : isEn
                        ? 'Institutional Review'
                        : 'Institutsionaalne kontroll'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span
                    data-testid="plant_detail_vault_status"
                    className={`font-mono tabular-nums font-semibold ${
                      vaultSummary && vaultSummary.usablePackets > 0
                        ? 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                        : vaultSummary && vaultSummary.expiredPackets > 0
                          ? 'text-[var(--kulv-danger-text,#8C1D18)]'
                          : 'text-[var(--kulv-text-muted,#5F675A)]'
                    }`}
                  >
                    {vaultSummary && vaultSummary.usablePackets > 0
                      ? isEn
                        ? `${vaultSummary.usablePackets} packet${vaultSummary.usablePackets === 1 ? '' : 's'} in vault`
                        : `${formatEtCount(vaultSummary.usablePackets, 'pakk', 'pakki')} varus`
                      : vaultSummary && vaultSummary.expiredPackets > 0
                        ? isEn
                          ? `${vaultSummary.expiredPackets} expired in vault`
                          : `${formatEtCount(vaultSummary.expiredPackets, 'aegunud pakk', 'aegunud pakki')}`
                        : isEn
                          ? 'Not in seed vault'
                          : 'Pole seemnevarus'}
                  </span>
                  {(() => {
                    const plantedBedCount = beds.filter((b) =>
                      (b.plantings || []).some((p) => p.plantId === plant.id)
                    ).length;
                    if (plantedBedCount === 0) return null;
                    return (
                      <>
                        <span aria-hidden="true">·</span>
                        <span
                          data-testid="plant_detail_bed_status"
                          className="font-mono tabular-nums font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]"
                        >
                          {isEn
                            ? `In ${plantedBedCount} ${plantedBedCount === 1 ? 'bed' : 'beds'}`
                            : `${formatEtCount(plantedBedCount, 'peenras', 'peenras')}`}
                        </span>
                      </>
                    );
                  })()}
                </div>

                <div className="mt-2.5 flex items-center gap-2 flex-wrap">
                  {onPlantInBed && (
                    <button
                      type="button"
                      data-testid="plant_detail_plant_in_bed_btn"
                      aria-expanded={beds.length > 1 ? showBedChooser : undefined}
                      onClick={() => {
                        if (beds.length <= 1) {
                          onPlantInBed(plant, beds[0]?.id);
                          onDismiss();
                        } else {
                          setShowBedChooser((prev) => !prev);
                        }
                      }}
                      className="kulv-spring-press touch-target min-h-[44px] px-3.5 py-1.5 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                    >
                      <Sprout size={14} aria-hidden="true" />
                      <span>
                        {beds.length === 0
                          ? isEn
                            ? 'Create Bed & Plant'
                            : 'Loo peenar ja istuta'
                          : isEn
                            ? 'Plant in Bed'
                            : 'Istuta peenrasse'}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="plant_detail_add_seed_vault_btn"
                    onClick={() => setShowSeedSheet(true)}
                    className="kulv-spring-press touch-target min-h-[44px] px-3 py-1.5 rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                  >
                    <Package size={14} aria-hidden="true" />
                    <Plus size={13} aria-hidden="true" />
                    <span>{isEn ? 'Add to Seed Vault' : 'Lisa seemnevarusse'}</span>
                  </button>
                </div>

                {onPlantInBed && showBedChooser && beds.length > 1 && (
                  <div
                    data-testid="plant_detail_bed_chooser"
                    className="kulv-organic-enter mt-2.5 p-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex flex-col gap-2"
                  >
                    <div className="text-[11px] font-bold text-[var(--kulv-text-muted,#5F675A)]">
                      {isEn
                        ? `Choose a bed for ${displayName}:`
                        : `Vali peenar taimele ${displayName}:`}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {beds.map((bed) => (
                        <button
                          key={bed.id}
                          type="button"
                          data-testid={`plant_detail_choose_bed_${bed.id}`}
                          onClick={() => {
                            onPlantInBed(plant, bed.id);
                            onDismiss();
                          }}
                          className="kulv-spring-press min-h-[44px] px-3 py-1.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/65 hover:border-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-soft,#E2ECE3)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                        >
                          <Sprout size={13} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
                          <span>{bed.name}</span>
                          <span className="font-mono text-[11px] tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                            · {bed.length}×{bed.width} m
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <EstonianSeedStoreLinks
                  cropQuery={plant.name}
                  language={language}
                  medium="plant_detail"
                  compact
                />
              </div>
            </div>

            <button
              ref={closeButtonRef}
              type="button"
              onClick={onDismiss}
              aria-label={isEn ? 'Close window' : 'Sulge aken'}
              className="kulv-spring-press touch-target min-w-[44px] min-h-[44px] rounded-xl border border-transparent bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] inline-flex items-center justify-center cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              <X size={22} aria-hidden="true" />
            </button>
          </div>
          {/* At-a-Glance Planting Facts Strip (Quick yard scan without hunting across tabs) */}
          <dl
            data-testid="plant_detail_quick_facts"
            className="m-0 px-5 sm:px-6 py-2.5 border-t border-[var(--kulv-border,#C9BFA9)]/65 bg-[var(--kulv-bg,#F7F1E8)]/55 grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-2 text-xs"
          >
            <div className="min-w-0">
              <dt className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] font-medium">
                {isEn ? 'Sowing window' : 'Külviaeg'}
              </dt>
              <dd className="m-0 font-semibold text-[var(--kulv-text,#2A2E24)] truncate">
                {quickSowingWindow}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] font-medium">
                {isEn ? 'Harvest' : 'Saagini'}
              </dt>
              <dd className="m-0 font-mono tabular-nums font-semibold text-[var(--kulv-text,#2A2E24)]">
                ~{plant.daysToMaturity} {isEn ? 'days' : 'päeva'}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] font-medium">
                {isEn ? 'Spacing' : 'Istutusvahe'}
              </dt>
              <dd className="m-0 font-mono tabular-nums font-semibold text-[var(--kulv-text,#2A2E24)]">
                {plant.spacingCm} cm
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] font-medium">
                {isEn ? 'Climate' : 'Kliima'}
              </dt>
              <dd className="m-0 font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] truncate">
                {plant.isNordicSuitable
                  ? isEn
                    ? 'Nordic hardy'
                    : 'Põhjamaine'
                  : isEn
                    ? 'Warm shelter'
                    : 'Soojalembene'}
              </dd>
            </div>
          </dl>
        </div>

        {actionFeedback && (
          <div
            role="status"
            aria-live="polite"
            data-testid="plant_detail_feedback_toast"
            className="kulv-organic-enter px-5 py-2 bg-[var(--kulv-primary-soft,#E2ECE3)] border-b border-[var(--kulv-border,#C9BFA9)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] text-xs font-semibold flex items-center gap-2"
          >
            <Check size={14} aria-hidden="true" />
            <span>{actionFeedback}</span>
          </div>
        )}

        {/* 10-Domain Scrollable Tab Navigation */}
        <div
          role="tablist"
          aria-label={isEn ? 'Plant encyclopedia sections' : 'Taime entsüklopeedia 10 valdkonda'}
          className="flex overflow-x-auto snap-x border-b border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] px-3 pt-1 gap-1 [scrollbar-width:none] shrink-0"
        >
          {tabs.map((tab, idx) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[tab.id] = el;
                }}
                id={`plant-detail-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={`plant-detail-panel-${tab.id}`}
                tabIndex={active ? 0 : -1}
                data-testid={`plant_detail_tab_${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                className={`kulv-spring-press inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] text-xs whitespace-nowrap rounded-t-md cursor-pointer border-b-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                  active
                    ? 'font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] bg-[var(--kulv-surface,#FFFDF8)] border-t-2 border-t-[var(--kulv-primary,#4F6B45)] border-x border-x-[var(--kulv-border,#C9BFA9)]'
                    : 'font-medium text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] bg-transparent border-t-2 border-t-transparent border-x-0'
                }`}
              >
                <span aria-hidden="true" className="inline-flex items-center shrink-0">
                  {tab.icon}
                </span>
                <span>{isEn ? tab.labelEn : tab.labelEt}</span>
              </button>
            );
          })}
        </div>

        {/* Active Domain Body */}
        <div
          id={`plant-detail-panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`plant-detail-tab-${activeTab}`}
          className="px-5 sm:px-6 py-5 overflow-y-auto flex-1 leading-relaxed text-[var(--kulv-text,#2A2E24)]"
        >
          {/* TAB 1: Kasvatamine (Cultivation) */}
          {activeTab === 'cultivation' && (
            <div className="flex flex-col gap-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                <div className="p-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60">
                  <div className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? 'Sowing depth' : 'Külvisügavus'}
                  </div>
                  <div className="font-mono tabular-nums text-[15px] font-bold mt-0.5 text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                    {entry.cultivation.sowingDepthCm} cm
                  </div>
                </div>

                <div className="p-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60">
                  <div className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? 'Germination time' : 'Idanemisaeg'}
                  </div>
                  <div className="font-mono tabular-nums text-sm font-bold mt-0.5">
                    {entry.cultivation.germinationDays}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60">
                  <div className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? 'Germination temp' : 'Idanemistemperatuur'}
                  </div>
                  <div className="font-mono tabular-nums text-[13px] font-bold mt-0.5">
                    {entry.cultivation.germinationTempC}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60">
                  <div className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? 'Plant spacing' : 'Taimede vahekaugus'}
                  </div>
                  <div className="font-mono tabular-nums text-[13px] font-bold mt-0.5">
                    {isEn
                      ? `${entry.cultivation.spacingInRowCm} cm in row × ${entry.cultivation.spacingBetweenRowsCm} cm between rows`
                      : `${entry.cultivation.spacingInRowCm} cm real × ${entry.cultivation.spacingBetweenRowsCm} cm ridade vahel`}
                  </div>
                </div>
              </div>

              {quickPrickSchedule && (
                <div
                  data-testid="plant_detail_propagation_strip"
                  className="p-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-primary-soft,#E2ECE3)]/35 flex flex-col gap-1.5"
                >
                  <div className="text-xs font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                    {isEn
                      ? `Propagation milestones (${settings?.locationName || 'Estonia'} · frost ${springFrostDate})`
                      : `Ettekasvatuse ajakava (${settings?.locationName || 'Eesti'} · öökülm ${springFrostDate})`}
                  </div>
                  <dl className="m-0 grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <dt className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                        {isEn ? 'Indoor sow' : 'Ettekülv'}
                      </dt>
                      <dd className="m-0 font-mono tabular-nums font-bold">{quickPrickSchedule.sowLabel}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                        {isEn ? 'Prick out' : 'Pikeerimine'}
                      </dt>
                      <dd className="m-0 font-mono tabular-nums font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                        {quickPrickSchedule.prickLabel} (+{plant.prickOutDaysAfterSow} p)
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                        {plant.isGreenhouseCrop
                          ? isEn
                            ? 'Greenhouse'
                            : 'Kasvuhoonesse'
                          : isEn
                            ? 'Plant out'
                            : 'Mahapanek'}
                      </dt>
                      <dd className="m-0 font-mono tabular-nums font-bold">{quickPrickSchedule.plantOutLabel}</dd>
                    </div>
                  </dl>
                </div>
              )}

              <EstonianVarietyRegistrySection
                plant={plant}
                springFrostDate={springFrostDate}
                countyName={settings?.locationName}
                todayIso={todayIso}
                language={language}
                existingTasks={tasks || []}
                seedPackets={seedPackets || []}
                referenceYear={selectedYear}
                beds={beds || []}
                onAddVarietyTasks={handleAddVarietyTasks}
                onAddVarietyToVault={handleAddVarietyToVault}
                onPlantVarietyInBed={onPlantInBed ? handlePlantVarietyInBed : undefined}
              />

              <div className="p-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-primary-soft,#E2ECE3)]/45">
                <div className="flex items-center gap-1.5 font-bold text-[13px] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] mb-1">
                  <Scissors size={14} aria-hidden="true" className="shrink-0" />
                  <span>{isEn ? 'Thinning & pricking out:' : 'Harvendamine ja pikeerimine:'}</span>
                </div>
                <div className="text-[13px]">{entry.cultivation.thinningAdvice}</div>
              </div>

              <div className="p-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60">
                <div className="flex items-center gap-1.5 font-bold text-[13px] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] mb-1">
                  <Droplets size={14} aria-hidden="true" className="shrink-0" />
                  <span>{isEn ? 'Watering & moisture regime:' : 'Kastmisrežiim ja hüdroloogia:'}</span>
                </div>
                <div className="text-[13px]">{entry.cultivation.wateringFrequency}</div>
              </div>

              <div className="p-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60">
                <div className="flex items-center gap-1.5 font-bold text-[13px] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] mb-1">
                  <Wheat size={14} aria-hidden="true" className="shrink-0" />
                  <span>{isEn ? 'Fertilization & nutrient balance:' : 'Väetamine ja toitainete bilanss:'}</span>
                </div>
                <div className="text-[13px]">{entry.cultivation.fertilizationAdvice}</div>
              </div>
            </div>
          )}

          {/* TAB 2: Kasvukoht (Habitat) */}
          {activeTab === 'habitat' && (
            <div className="flex flex-col gap-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                    <Sun size={15} aria-hidden="true" />
                    <span>{isEn ? 'Sunlight requirement' : 'Päikesevajadus'}</span>
                  </div>
                  <div className="text-sm font-bold mt-1">
                    {entry.habitat.sunRequirement}{' '}
                    <span className="font-mono tabular-nums">
                      ({isEn ? `min ${plant.sunHoursMin} h direct sun` : `min ${plant.sunHoursMin} h otsest valgust`})
                    </span>
                  </div>
                </div>

                <div className="p-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                    <ShieldCheck size={15} aria-hidden="true" />
                    <span>{isEn ? 'Soil pH & acidity' : 'Mulla pH ja happesus'}</span>
                  </div>
                  <div className="font-mono tabular-nums text-sm font-bold mt-1 text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                    pH {entry.habitat.optimalPh}
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60">
                <div className="flex items-center gap-1.5 font-bold text-[13px] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] mb-1">
                  <Layers size={14} aria-hidden="true" className="shrink-0" />
                  <span>{isEn ? 'Soil type & structure:' : 'Mulla tüüp ja struktuur:'}</span>
                </div>
                <div className="text-[13px]">{entry.habitat.soilType}</div>
              </div>

              <div className="p-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60">
                <div className="flex items-center gap-1.5 font-bold text-[13px] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] mb-1">
                  <Waves size={14} aria-hidden="true" className="shrink-0" />
                  <span>{isEn ? 'Drainage & moisture tolerance:' : 'Drenaaž ja niiskustaluvus:'}</span>
                </div>
                <div className="text-[13px]">{entry.habitat.drainage}</div>
              </div>

              <div className="p-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-primary-soft,#E2ECE3)]/45">
                <div className="flex items-center gap-1.5 font-bold text-[13px] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] mb-1">
                  <Package size={14} aria-hidden="true" className="shrink-0" />
                  <span>
                    {isEn ? 'Container & balcony suitability:' : 'Sobivus potis või terrassikastis kasvatamiseks:'}
                  </span>
                </div>
                <div className="text-[13px]">
                  {entry.habitat.containerSuitability
                    ? isEn
                      ? `Well suited for containers (recommended minimum volume ${entry.habitat.containerVolumeLiters || 10} L).`
                      : `Sobib suurepäraselt potikasvatuseks (soovitatav min anuma maht ${entry.habitat.containerVolumeLiters || 10} L).`
                    : isEn
                      ? 'Not recommended for pots due to an extensive root system or high soil volume requirement.'
                      : 'Ei ole soovitatav potis kasvatamiseks ulatusliku juurekava või suure mullamahu vajaduse tõttu.'}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: Kasvutsükkel (Growth Cycle) */}
          {activeTab === 'growthCycle' && (
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-2.5 p-3 rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)]/60 border border-[var(--kulv-border,#C9BFA9)]">
                <Thermometer
                  size={20}
                  aria-hidden="true"
                  className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0"
                />
                <div>
                  <div className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? 'Growing Degree Days (GDD) requirement' : 'Soojussumma nõue (GDD)'}
                  </div>
                  <div className="font-mono tabular-nums text-sm font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                    ~{cropGdd.targetGdd} °d ({isEn ? 'base temp' : 'baastemperatuur'} {cropGdd.baseTemp} °C)
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/50">
                <div className="text-xs font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] mb-1">
                  {isEn ? '1. Germination phase' : '1. Idanemisfaas'}
                </div>
                <div className="text-[13px]">{entry.growthCycle.germinationPhase}</div>
              </div>

              <div className="p-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/50">
                <div className="text-xs font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] mb-1">
                  {isEn ? '2. Vegetative leaf & root growth' : '2. Vegetatiivne lehe- ja juurekasv'}
                </div>
                <div className="text-[13px]">{entry.growthCycle.vegetativeGrowth}</div>
              </div>

              <div className="p-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/50">
                <div className="text-xs font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] mb-1">
                  {isEn ? '3. Flowering phase' : '3. Õitsemisfaas'}
                </div>
                <div className="text-[13px]">{entry.growthCycle.floweringPhase}</div>
              </div>

              <div className="p-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/50">
                <div className="text-xs font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] mb-1">
                  {isEn ? '4. Ripening & harvest' : '4. Saagi valmimine ja noppimine'}
                </div>
                <div className="text-[13px]">
                  {entry.growthCycle.harvestPhase}{' '}
                  <span className="font-mono tabular-nums">
                    ({isEn ? `~${entry.growthCycle.daysToMaturity} days from emergence` : `~${entry.growthCycle.daysToMaturity} päeva tärkamisest`})
                  </span>
                </div>
              </div>

              <div className="p-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-accent-soft,#F3D8C2)]/40">
                <div className="text-xs font-bold text-[var(--kulv-warning-text,#7A4B00)] mb-1">
                  {isEn ? '5. Optimal seed-saving window' : '5. Seemnete kogumise optimaalne aeg'}
                </div>
                <div className="text-[13px]">{entry.growthCycle.seedSavingTime}</div>
              </div>
            </div>
          )}

          {/* TAB 4: Köögikasutus (Culinary) */}
          {activeTab === 'culinary' && (
            <div className="flex flex-col gap-3.5">
              <div className="p-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60">
                <div className="flex items-center gap-1.5 font-bold text-[13px] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] mb-1">
                  <Leaf size={14} aria-hidden="true" className="shrink-0" />
                  <span>{isEn ? 'Edible plant parts:' : 'Söödavad taimeosad:'}</span>
                </div>
                <div className="text-[13px]">{entry.culinary.edibleParts.join(' · ')}</div>
              </div>

              <div className="p-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60">
                <div className="flex items-center gap-1.5 font-bold text-[13px] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] mb-1">
                  <Sparkles size={14} aria-hidden="true" className="shrink-0" />
                  <span>{isEn ? 'Flavor profile:' : 'Maitseprofiil:'}</span>
                </div>
                <div className="text-[13px]">{entry.culinary.flavorProfile}</div>
              </div>

              <div className="p-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60">
                <div className="flex items-center gap-1.5 font-bold text-[13px] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] mb-1">
                  <Utensils size={14} aria-hidden="true" className="shrink-0" />
                  <span>{isEn ? 'Kitchen & recipe ideas:' : 'Retseptiideed ja kokakunst:'}</span>
                </div>
                <ul className="mt-1 mb-0 ml-4.5 p-0 list-disc text-[13px] space-y-0.5">
                  {entry.culinary.culinaryUses.map((use, idx) => (
                    <li key={idx}>{use}</li>
                  ))}
                </ul>
              </div>

              <div className="p-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-primary-soft,#E2ECE3)]/45">
                <div className="flex items-center gap-1.5 font-bold text-[13px] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] mb-1">
                  <Snowflake size={14} aria-hidden="true" className="shrink-0" />
                  <span>{isEn ? 'Storage & preservation:' : 'Säilitamine ja hoidistamine:'}</span>
                </div>
                <div className="text-[13px]">{entry.culinary.storageAndPreservation}</div>
              </div>
            </div>
          )}

          {/* TAB 5: Ökoloogia (Ecology) */}
          {activeTab === 'ecology' && (
            <div className="flex flex-col gap-3.5">
              <div className="p-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60">
                <div className="flex items-center gap-1.5 font-bold text-[13px] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] mb-1">
                  <Flower2 size={14} aria-hidden="true" className="shrink-0" />
                  <span>{isEn ? 'Pollinators & nectar value:' : 'Tolmeldajad ja meetaimed:'}</span>
                </div>
                <div className="text-[13px]">{entry.ecology.pollinators.join(', ')}</div>
              </div>

              <div className="p-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60">
                <div className="flex items-center gap-1.5 font-bold text-[13px] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] mb-1">
                  <Bug size={14} aria-hidden="true" className="shrink-0" />
                  <span>{isEn ? 'Beneficial insects & natural predators:' : 'Kasulikud putukad ja looduslikud vaenlased:'}</span>
                </div>
                <div className="text-[13px]">{entry.ecology.beneficialInsects.join(', ')}</div>
              </div>

              <div className="p-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60">
                <div className="flex items-center gap-1.5 font-bold text-[13px] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] mb-1">
                  <Leaf size={14} aria-hidden="true" className="shrink-0" />
                  <span>{isEn ? 'Garden biodiversity & soil life impact:' : 'Mõju aia elurikkusele ja mullaelustikule:'}</span>
                </div>
                <div className="text-[13px]">{entry.ecology.biodiversityImpact}</div>
              </div>

              <div className="p-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60">
                <div className="flex items-center gap-1.5 font-bold text-[13px] text-[var(--kulv-text-muted,#5F675A)] mb-1">
                  <AlertTriangle size={14} aria-hidden="true" className="shrink-0" />
                  <span>{isEn ? 'Invasive risk & containment:' : 'Invasiivsusrisk ja kontroll:'}</span>
                </div>
                <div className="text-[13px]">{entry.ecology.potentialInvasiveRisk}</div>
              </div>
            </div>
          )}

          {/* TAB 6: Taimekooslused (Companions) */}
          {activeTab === 'companions' && (
            <div className="flex flex-col gap-4">
              <div>
                <div className="flex items-center gap-1.5 text-sm font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] mb-2">
                  <Sprout size={16} aria-hidden="true" />
                  <span>
                    {isEn
                      ? 'Beneficial companions & research-backed synergy'
                      : 'Head naabrid ja teaduslikult tõestatud sünergia'}
                  </span>
                </div>
                {entry.companions.beneficial.length > 0 ? (
                  <div className="flex flex-col gap-2">
                    {entry.companions.beneficial.map((c, i) => (
                      <div
                        key={i}
                        className="p-3 rounded-xl border border-[var(--kulv-primary,#4F6B45)]/25 bg-[var(--kulv-primary-soft,#E2ECE3)]/45"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                          <span className="inline-flex items-center gap-1.5 font-bold text-[13px] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                            <BotanicalPlantIcon plantName={c.plantName} size={18} />
                            <span>+ {c.plantName}</span>
                          </span>
                          <span className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                            {c.evidence.tier} ({c.evidence.source})
                          </span>
                        </div>
                        <div className="text-xs mb-1">
                          <strong>{isEn ? 'Biological mechanism:' : 'Bioloogiline mehhanism:'}</strong>{' '}
                          {c.biologicalMechanism}
                        </div>
                        <div className="text-[11px] italic text-[var(--kulv-text-muted,#5F675A)] font-mono tabular-nums">
                          {isEn ? 'Source:' : 'Allikas:'} {c.evidence.publication || c.evidence.source} ({c.evidence.verifiedYear})
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-xs text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn
                      ? 'Generally compatible with most low-demand garden crops.'
                      : 'Üldine hea kooslus enamiku madala nõudlusega aiaviljadega.'}
                  </div>
                )}
              </div>

              <div>
                <div className="flex items-center gap-1.5 text-sm font-bold text-[var(--kulv-danger-text,#8C1D18)] mb-2">
                  <AlertTriangle size={16} aria-hidden="true" />
                  <span>
                    {isEn
                      ? 'Antagonistic neighbors & pathogen risks'
                      : 'Halvad naabrid ja patogeensed riskid'}
                  </span>
                </div>
                {entry.companions.antagonistic.length > 0 ? (
                  <div className="flex flex-col gap-2">
                    {entry.companions.antagonistic.map((c, i) => (
                      <div
                        key={i}
                        className="p-3 rounded-xl border border-[var(--kulv-danger,#B85C33)]/35 bg-[var(--kulv-accent-soft,#F3D8C2)]/35"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                          <span className="inline-flex items-center gap-1.5 font-bold text-[13px] text-[var(--kulv-danger-text,#8C1D18)]">
                            <BotanicalPlantIcon plantName={c.plantName} size={18} />
                            <AlertTriangle size={13} aria-hidden="true" className="shrink-0" />
                            <span>
                              {isEn ? 'Avoid:' : 'Väldi:'} {c.plantName}
                            </span>
                          </span>
                          <span className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                            {c.evidence.tier} ({c.evidence.source})
                          </span>
                        </div>
                        <div className="text-xs mb-1">
                          <strong>{isEn ? 'Biological mechanism:' : 'Bioloogiline mehhanism:'}</strong>{' '}
                          {c.biologicalMechanism}
                        </div>
                        <div className="text-[11px] italic text-[var(--kulv-text-muted,#5F675A)] font-mono tabular-nums">
                          {isEn ? 'Source:' : 'Allikas:'} {c.evidence.publication || c.evidence.source} ({c.evidence.verifiedYear})
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-xs text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn
                      ? 'No scientifically documented allelopathic conflicts found.'
                      : 'Teaduslikult dokumenteeritud allelopaatilisi konflikte pole leitud.'}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 7: Terviseprobleemid (Health Problems) */}
          {activeTab === 'healthProblems' && (
            <div className="flex flex-col gap-3.5">
              <div className="text-[13px] text-[var(--kulv-text-muted,#5F675A)]">
                {isEn
                  ? 'Common pests, diseases, and symptom-based Integrated Pest Management (IPM):'
                  : 'Levinud kahjurid, haigused ja sümptomipõhine integreeritud taimekaitse (IPM):'}
              </div>
              {entry.healthProblems.map((hp, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <div
                      className={`inline-flex items-center gap-1.5 font-bold text-sm ${
                        hp.type === 'disease'
                          ? 'text-[var(--kulv-danger-text,#8C1D18)]'
                          : 'text-[var(--kulv-warning-text,#7A4B00)]'
                      }`}
                    >
                      {hp.type === 'disease' ? (
                        <Microscope size={14} aria-hidden="true" className="shrink-0" />
                      ) : hp.type === 'pest' ? (
                        <Bug size={14} aria-hidden="true" className="shrink-0" />
                      ) : (
                        <AlertTriangle size={14} aria-hidden="true" className="shrink-0" />
                      )}
                      <span>
                        {hp.type === 'disease'
                          ? isEn
                            ? 'Disease:'
                            : 'Haigus:'
                          : hp.type === 'pest'
                            ? isEn
                              ? 'Pest:'
                              : 'Kahjur:'
                            : isEn
                              ? 'Deficiency:'
                              : 'Toitepuudus:'}{' '}
                        {hp.name}
                      </span>
                    </div>
                    <span className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                      {hp.evidence.source}
                    </span>
                  </div>
                  <div className="text-xs mb-1.5">
                    <strong>{isEn ? 'Symptoms:' : 'Sümptomid:'}</strong> {hp.symptoms}
                  </div>
                  <div className="text-xs text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] bg-[var(--kulv-primary-soft,#E2ECE3)]/55 px-2.5 py-2 rounded-lg mb-1">
                    <strong className="inline-flex items-center gap-1 align-baseline">
                      <Leaf size={12} aria-hidden="true" className="shrink-0 inline" />
                      <span>
                        {isEn ? 'Biological / agronomic remedy:' : 'Bioloogiline / agrotehniline abi:'}
                      </span>
                    </strong>{' '}
                    {hp.biologicalRemedy}
                  </div>
                  <div className="text-[11px] italic text-[var(--kulv-text-muted,#5F675A)] font-mono tabular-nums">
                    {isEn ? 'Source:' : 'Allikas:'} {hp.evidence.publication || hp.evidence.source} ({hp.evidence.verifiedYear})
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* TAB 8: Ohutus (Safety) */}
          {activeTab === 'safety' && (
            <div className="flex flex-col gap-3.5">
              <div className="p-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60">
                <div className="flex items-center gap-1.5 font-bold text-[13px] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] mb-1">
                  <UserCheck size={14} aria-hidden="true" className="shrink-0" />
                  <span>{isEn ? 'Human safety & toxicity:' : 'Ohutus inimesele ja mürgisus:'}</span>
                </div>
                <div className="text-[13px]">{entry.safety.toxicityHuman}</div>
              </div>

              <div className="p-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60">
                <div className="flex items-center gap-1.5 font-bold text-[13px] text-[var(--kulv-danger-text,#8C1D18)] mb-1">
                  <PawPrint size={14} aria-hidden="true" className="shrink-0" />
                  <span>{isEn ? 'Pet safety (dogs, cats):' : 'Lemmikloomade ohutus (koerad, kassid):'}</span>
                </div>
                <div className="text-[13px]">{entry.safety.toxicityPets}</div>
              </div>

              <div className="p-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60">
                <div className="flex items-center gap-1.5 font-bold text-[13px] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] mb-1">
                  <ShieldAlert size={14} aria-hidden="true" className="shrink-0" />
                  <span>{isEn ? 'Allergens & sensitivities:' : 'Allergeenid ja ülitundlikkus:'}</span>
                </div>
                <div className="text-[13px]">{entry.safety.allergies}</div>
              </div>

              <div className="p-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60">
                <div className="flex items-center gap-1.5 font-bold text-[13px] text-[var(--kulv-text-muted,#5F675A)] mb-1">
                  <AlertTriangle size={14} aria-hidden="true" className="shrink-0" />
                  <span>{isEn ? 'Contraindications & interactions:' : 'Vastunäidustused ja koostoimed:'}</span>
                </div>
                <div className="text-[13px]">{entry.safety.contraindications}</div>
              </div>
            </div>
          )}

          {/* TAB 9: Botaanika (Botany) */}
          {activeTab === 'botany' && (
            <div className="flex flex-col gap-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60">
                  <div className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? 'Botanical family (Familia)' : 'Sugukond (Familia)'}
                  </div>
                  <div className="text-sm font-bold mt-0.5">
                    {isEn ? familyInfo.nameEn : entry.botany.familyEstonian} ({entry.botany.familyScientific})
                  </div>
                </div>

                <div className="p-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60">
                  <div className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? 'Life cycle' : 'Elutsükkel'}
                  </div>
                  <div className="text-sm font-bold mt-0.5">{entry.botany.lifeCycle}</div>
                </div>

                <div className="p-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60">
                  <div className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? 'Mature plant height' : 'Täiskasvanud taime kõrgus'}
                  </div>
                  <div className="font-mono tabular-nums text-sm font-bold mt-0.5">
                    {entry.botany.matureHeightCm}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60">
                  <div className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? 'Flowering period' : 'Õitsemisaeg'}
                  </div>
                  <div className="text-sm font-bold mt-0.5">{entry.botany.floweringPeriod}</div>
                </div>
              </div>

              <div className="p-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-primary-soft,#E2ECE3)]/45">
                <div className="flex items-center gap-1.5 font-bold text-[13px] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] mb-1">
                  <Compass size={14} aria-hidden="true" className="shrink-0" />
                  <span>
                    {isEn
                      ? 'Recommended Nordic & Estonian cultivars:'
                      : 'Soovitatud Põhjamaade ja Eesti sordid:'}
                  </span>
                </div>
                <div className="text-[13px] font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                  {entry.botany.recommendedNordicVarieties.join(', ')}
                </div>
              </div>
            </div>
          )}

          {/* TAB 10: Usaldusväärsus & Allikad (Reliability & Evidence) */}
          {activeTab === 'reliability' && (
            <div className="flex flex-col gap-3.5">
              <div className="p-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60">
                <div className="flex items-center gap-2 mb-2">
                  <ShieldCheck
                    size={20}
                    aria-hidden="true"
                    className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0"
                  />
                  <span className="text-sm font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                    {isEn
                      ? 'Evidence-Based Horticulture Review (Anti-Myth Protocol)'
                      : 'Tõenduspõhine aianduskontroll'}
                  </span>
                </div>
                <p className="m-0 text-[13px] text-[var(--kulv-text,#2A2E24)]">
                  {isEn
                    ? 'KÜLV excludes unverified garden myths. Every crop rotation rule, companion mechanism, and disease remedy is grounded in academic and institutional agronomy research.'
                    : 'KÜLV välistab kontrollimata aiandusmüüdid. Iga külvikorra reegel, seltsilistaimede seos ja haigustõrje põhineb teadusuuringutel ning riiklike taimekaitseasutuste soovitustel.'}
                </p>
              </div>

              <div>
                <div className="text-[13px] font-bold text-[var(--kulv-text,#2A2E24)] mb-2">
                  {isEn
                    ? 'Primary research & trial institutions for this crop:'
                    : 'Peamised teadus- ja katseasutused selle taime kohta:'}
                </div>
                <div className="flex flex-col gap-2">
                  {entry.reliability.primarySources.map((s, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-0.5">
                        <span className="inline-flex items-center gap-1.5 font-bold text-[13px] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                          <Landmark size={14} aria-hidden="true" className="shrink-0" />
                          <span>{s.source}</span>
                        </span>
                        <span className="text-[11px] font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                          {s.tier}
                        </span>
                      </div>
                      <div className="text-xs text-[var(--kulv-text,#2A2E24)]">{s.publication}</div>
                      <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] mt-0.5">
                        {isEn ? 'Verified year:' : 'Kinnitatud aasta:'} {s.verifiedYear} {s.notes ? `• ${s.notes}` : ''}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="text-xs italic text-[var(--kulv-text-muted,#5F675A)] border-t border-[var(--kulv-border,#C9BFA9)] pt-2.5 font-mono tabular-nums">
                {isEn ? 'Last validated:' : 'Viimati valideeritud andmed:'} {entry.reliability.lastUpdated} •{' '}
                <span className="font-sans">{entry.reliability.peerReviewNotes}</span>
              </div>
            </div>
          )}
        </div>

        {/* Weather-Aware Quick Action Button Group */}
        <div
          data-testid="plant_detail_quick_actions"
          className="border-t border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/75 px-5 py-3"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--kulv-text,#2A2E24)] flex-wrap">
                <Sparkles size={14} className="text-[var(--kulv-accent,#E08A3C)] shrink-0" aria-hidden="true" />
                <span>{isEn ? 'Seasonal care suggestions' : 'Hooajalised kiirtoimingud'}</span>
                {weather && (
                  <span className="text-[11px] font-normal font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                    ({weather.temperature}°C ·{' '}
                    {weather.precipitation > 0
                      ? isEn
                        ? 'Rainy'
                        : 'Sajune'
                      : isEn
                        ? 'Dry'
                        : 'Kuiv ilm'}
                    )
                  </span>
                )}
              </div>
              <p className="m-0 mt-0.5 text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                {isEn
                  ? 'One-tap reminders based on current weather:'
                  : 'Ilmatrendidest lähtuvad meelespead ühe klõpsuga:'}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleQuickTask('water')}
                data-testid="quick_action_water"
                aria-label={isEn ? `Water ${displayName}` : `Kasta ${displayName}`}
                className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              >
                <Droplets size={14} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                <span>{isEn ? 'Water' : 'Kasta'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleQuickTask('prune')}
                data-testid="quick_action_prune"
                aria-label={isEn ? `Prune ${displayName}` : `Kärbi ${displayName}`}
                className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              >
                <Scissors size={14} className="text-[var(--kulv-accent,#E08A3C)]" aria-hidden="true" />
                <span>{isEn ? 'Prune' : 'Kärbi'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleQuickTask('soil')}
                data-testid="quick_action_soil"
                aria-label={isEn ? `Check soil for ${displayName}` : `Kontrolli mulda: ${displayName}`}
                className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              >
                <Sprout size={14} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                <span>{isEn ? 'Check Soil' : 'Kontrolli mulda'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Sticky Thumb-Zone Footer */}
        <div className="px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex items-center justify-between gap-3">
          <div className="text-xs text-[var(--kulv-text-muted,#5F675A)] truncate">
            {isEn
              ? '10-domain Nordic plant encyclopedia'
              : '10-valdkondlik Põhjamaine taimeentsüklopeedia'}
          </div>
          <button
            type="button"
            onClick={onDismiss}
            className="kulv-spring-press min-h-[44px] px-6 py-2 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
          >
            {isEn ? 'Close' : 'Sulge'}
          </button>
        </div>
      </div>
    </div>

    {showSeedSheet && (
      <SeedPacketEditorSheet
        isOpen={showSeedSheet}
        allPlants={plants || []}
        initialPlant={plant}
        referenceYear={selectedYear}
        language={language}
        onClose={() => setShowSeedSheet(false)}
        onSave={(packetData) => {
          handleSaveSeedPacket(packetData);
        }}
      />
    )}
    </>
  );
};
