import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar as CalendarIcon,
  Check,
  CheckCircle2,
  Copy,
  Flag,
  Minus,
  PackageCheck,
  Plus,
  RotateCcw,
  Search,
  Sprout,
  Trash2,
  X
} from 'lucide-react';
import type {
  GardenBed,
  GrowingCycle,
  GrowingCycleMethod,
  GrowingCycleOutcome,
  GrowingCycleStage,
  Plant,
  SeedPacket,
  Task
} from '../../types';
import {
  GROWING_CYCLE_METHODS,
  GROWING_CYCLE_OUTCOMES,
  createSampleGrowingCycles,
  formatCycleDisplayTitle,
  formatEstonianShortDate,
  getApplicableStages,
  getMethodLabel,
  getNextStage,
  getOutcomeLabel,
  getStageActionLabel,
  getStageLabel
} from '../../logic/growingCycleEngine';
import {
  autoMatchCycleSeedPacket,
  getBedSlotCapacitySummary,
  getCycleBedSlotSummary,
  pickRecommendedBedForCycle
} from '../../logic/cycleToBedEngine';
import type { TransplantCycleToBedResult } from '../../hooks/useGardenGrowingCycles';
import { BotanicalPlantIcon } from '../icons/BotanicalPlantIcon';
import { normalizeEstonianSearch } from '../../logic/quickJumpEngine';

interface GrowingCyclesPanelProps {
  cycles: GrowingCycle[];
  plants: Plant[];
  beds: GardenBed[];
  tasks: Task[];
  seedPackets?: SeedPacket[];
  todayIso: string;
  currentYear: number;
  language: 'et' | 'en';
  sampleGardenMode?: boolean;
  lastUsedBedId?: string | null;
  onAddCycle: (input: {
    plantId?: string | null;
    plantName: string;
    plantIcon?: string;
    variety?: string;
    seasonYear?: number;
    method: GrowingCycleMethod;
    initialStage?: Exclude<GrowingCycleStage, 'completed'>;
    bedId?: string | null;
    bedName?: string | null;
    locationNote?: string;
    plannedDate: string;
    actualStageDate?: string;
    notes?: string;
    seedPacketId?: string | null;
    seedlingCount?: number;
  }) => GrowingCycle;
  onAdvanceStage: (
    cycleId: string,
    targetStage: Exclude<GrowingCycleStage, 'completed'>,
    actualDate: string,
    options?: {
      bedId?: string | null;
      bedName?: string | null;
    }
  ) => void;
  onTransplantToBed?: (
    cycleId: string,
    options: {
      bedId: string | null;
      actualDate: string;
      seedlingCount?: number;
      seedPacketId?: string | null;
    }
  ) => TransplantCycleToBedResult | null;
  onCorrectStageDate?: (
    cycleId: string,
    stage: Exclude<GrowingCycleStage, 'planned' | 'completed'>,
    newActualDate: string
  ) => void;
  onResowCycle: (
    cycleId: string,
    options?: {
      plannedDate?: string;
      initialStage?: Exclude<GrowingCycleStage, 'completed'>;
      actualStageDate?: string;
      bedId?: string | null;
      bedName?: string | null;
      notes?: string;
    }
  ) => GrowingCycle | null;
  onCloseCycle: (
    cycleId: string,
    input: {
      outcome: GrowingCycleOutcome;
      closedDate: string;
      outcomeNote?: string;
    }
  ) => void;
  onDeleteCycle: (cycleId: string) => void;
  onCopyPlanToNextYear: (
    sourceYear: number,
    targetYear?: number
  ) => { createdCount: number; skippedCount: number; targetYear: number };
  onOpenBed?: (bedId: string) => void;
}

type StatusFilter = 'all' | 'active' | 'planned' | 'completed';

interface InlineActionState {
  cycleId: string;
  mode: 'stage' | 'correct_date' | 'resow' | 'close' | 'delete';
  targetStage?: Exclude<GrowingCycleStage, 'completed'>;
  stageBedId?: string;
  transplantCount?: number;
  date: string;
  resowInitialStage?: Exclude<GrowingCycleStage, 'completed'>;
  resowBedId?: string;
  outcome?: GrowingCycleOutcome;
  note: string;
}

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]';

export const GrowingCyclesPanel: React.FC<GrowingCyclesPanelProps> = ({
  cycles,
  plants,
  beds,
  tasks,
  seedPackets = [],
  todayIso,
  currentYear,
  language,
  sampleGardenMode = false,
  lastUsedBedId = null,
  onAddCycle,
  onAdvanceStage,
  onTransplantToBed,
  onCorrectStageDate,
  onResowCycle,
  onCloseCycle,
  onDeleteCycle,
  onCopyPlanToNextYear,
  onOpenBed
}) => {
  const isEn = language === 'en';

  const effectiveCycles = useMemo(
    () => (sampleGardenMode ? createSampleGrowingCycles(currentYear, language) : cycles),
    [sampleGardenMode, currentYear, language, cycles]
  );

  const availableYears = useMemo(() => {
    const yearSet = new Set<number>([currentYear, currentYear + 1]);
    for (const c of effectiveCycles) {
      if (Number.isFinite(c.seasonYear)) {
        yearSet.add(c.seasonYear);
      }
    }
    return Array.from(yearSet).sort((a, b) => a - b);
  }, [effectiveCycles, currentYear]);

  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [feedbackNotice, setFeedbackNotice] = useState<{
    message: string;
    jumpToYear?: number;
    jumpToBedId?: string;
    jumpToBedName?: string;
  } | null>(null);

  // Add form state
  const [selectedPlantId, setSelectedPlantId] = useState<string>(() => plants[0]?.id || 'custom');
  const [customPlantName, setCustomPlantName] = useState('');
  const [variety, setVariety] = useState('');
  const [method, setMethod] = useState<GrowingCycleMethod>('indoor_start');
  const [selectedBedId, setSelectedBedId] = useState<string>(() =>
    lastUsedBedId && beds.some((b) => b.id === lastUsedBedId) ? lastUsedBedId : ''
  );
  const [plannedDate, setPlannedDate] = useState<string>(todayIso);
  const [initialStage, setInitialStage] = useState<Exclude<GrowingCycleStage, 'completed'>>('planned');
  const [actualStageDate, setActualStageDate] = useState<string>(todayIso);
  const [seedlingCountInput, setSeedlingCountInput] = useState<number>(4);
  const [notes, setNotes] = useState('');

  // Per-card inline action drawer
  const [inlineAction, setInlineAction] = useState<InlineActionState | null>(null);

  const selectedCatalogPlant = useMemo(
    () => plants.find((p) => p.id === selectedPlantId) ?? null,
    [plants, selectedPlantId]
  );

  // Live silent Seed Vault match preview in Add Form
  const formVaultMatch = useMemo(() => {
    const resolvedName =
      selectedPlantId === 'custom'
        ? customPlantName.trim()
        : selectedCatalogPlant?.name || customPlantName.trim();
    if (!resolvedName || seedPackets.length === 0) return null;
    const targetYear = Number((plannedDate || '').slice(0, 4)) || selectedYear;
    const match = autoMatchCycleSeedPacket(
      {
        plantId: selectedCatalogPlant?.id ?? null,
        plantName: resolvedName,
        variety: variety.trim()
      },
      seedPackets,
      plants,
      targetYear
    );
    return match.packet ? match : null;
  }, [selectedPlantId, customPlantName, selectedCatalogPlant, variety, seedPackets, plants, plannedDate, selectedYear]);

  const addFormInitialStageOptions = useMemo(() => {
    const stages = getApplicableStages(method).filter(
      (s): s is Exclude<GrowingCycleStage, 'completed'> => s !== 'completed'
    );
    return stages.slice(0, 2);
  }, [method]);

  const handleMethodChange = (nextMethod: GrowingCycleMethod) => {
    setMethod(nextMethod);
    const validInitial = getApplicableStages(nextMethod).filter(
      (s): s is Exclude<GrowingCycleStage, 'completed'> => s !== 'completed'
    );
    if (!validInitial.includes(initialStage)) {
      setInitialStage('planned');
    }
  };

  const yearCycles = useMemo(
    () => effectiveCycles.filter((c) => c.seasonYear === selectedYear),
    [effectiveCycles, selectedYear]
  );

  const summaryCounts = useMemo(() => {
    let active = 0;
    let planned = 0;
    let completed = 0;
    let readyForBed = 0;
    for (const c of yearCycles) {
      if (c.stage === 'completed') completed += 1;
      else if (c.stage === 'planned') planned += 1;
      else active += 1;
      if (getNextStage(c.stage, c.method) === 'transplanted') {
        readyForBed += 1;
      }
    }
    return { total: yearCycles.length, active, planned, completed, readyForBed };
  }, [yearCycles]);

  const filteredCycles = useMemo(() => {
    const q = normalizeEstonianSearch(searchQuery);
    return yearCycles
      .filter((cycle) => {
        if (statusFilter === 'planned' && cycle.stage !== 'planned') return false;
        if (statusFilter === 'completed' && cycle.stage !== 'completed') return false;
        if (
          statusFilter === 'active' &&
          (cycle.stage === 'planned' || cycle.stage === 'completed')
        ) {
          return false;
        }
        if (!q) return true;
        return (
          normalizeEstonianSearch(cycle.plantName).includes(q) ||
          normalizeEstonianSearch(cycle.variety).includes(q) ||
          normalizeEstonianSearch(cycle.bedName || '').includes(q) ||
          normalizeEstonianSearch(cycle.locationNote || '').includes(q) ||
          normalizeEstonianSearch(cycle.notes || '').includes(q)
        );
      })
      .sort((a, b) => {
        const aDone = a.stage === 'completed' ? 1 : 0;
        const bDone = b.stage === 'completed' ? 1 : 0;
        if (aDone !== bDone) return aDone - bDone;
        if (a.plannedDate !== b.plannedDate) return a.plannedDate.localeCompare(b.plannedDate);
        return a.sowingNumber - b.sowingNumber;
      });
  }, [yearCycles, statusFilter, searchQuery]);

  // Open auto-generated next-stage task per cycle
  const openTaskByCycleId = useMemo(() => {
    const map = new Map<string, Task>();
    for (const task of tasks) {
      if (task.completed || !task.milestoneKey || !task.milestoneKey.startsWith('cycle:')) continue;
      const parts = task.milestoneKey.split(':');
      const cycleId = parts[1];
      if (cycleId && !map.has(cycleId)) {
        map.set(cycleId, task);
      }
    }
    return map;
  }, [tasks]);

  // Precompute silent Seed Vault matches & live bed slot summaries for displayed cycles
  const cycleLinksMap = useMemo(() => {
    const map = new Map<
      string,
      {
        vaultMatch: ReturnType<typeof autoMatchCycleSeedPacket>;
        bedSummary: ReturnType<typeof getCycleBedSlotSummary>;
        plant: Plant | null;
      }
    >();
    for (const cycle of filteredCycles) {
      const plant = cycle.plantId ? plants.find((p) => p.id === cycle.plantId) ?? null : null;
      const vaultMatch = autoMatchCycleSeedPacket(cycle, seedPackets, plants, cycle.seasonYear);
      const bedSummary = getCycleBedSlotSummary(cycle, beds);
      map.set(cycle.id, { vaultMatch, bedSummary, plant });
    }
    return map;
  }, [filteredCycles, plants, seedPackets, beds]);

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (sampleGardenMode) return;

    const resolvedName =
      selectedPlantId === 'custom'
        ? customPlantName.trim()
        : selectedCatalogPlant?.name || customPlantName.trim();
    if (!resolvedName) return;

    const matchedBed = beds.find((b) => b.id === selectedBedId) ?? null;
    const targetYear = Number(plannedDate.slice(0, 4)) || selectedYear;

    const created = onAddCycle({
      plantId: selectedCatalogPlant?.id ?? null,
      plantName: resolvedName,
      plantIcon: selectedCatalogPlant?.icon || '🌱',
      variety: variety.trim(),
      seasonYear: targetYear,
      method,
      initialStage,
      bedId: matchedBed?.id ?? null,
      bedName: matchedBed?.name ?? null,
      plannedDate,
      actualStageDate: initialStage === 'planned' ? undefined : actualStageDate,
      seedlingCount: method === 'direct_sow' ? undefined : Math.max(1, seedlingCountInput),
      notes: notes.trim() || undefined
    });

    setSelectedYear(created.seasonYear);
    setVariety('');
    setCustomPlantName('');
    setNotes('');
    setInitialStage('planned');
    setSeedlingCountInput(4);
    setShowAddForm(false);

    const matchedPacket = created.seedPacketId
      ? seedPackets.find((p) => p.id === created.seedPacketId)
      : null;

    setFeedbackNotice({
      message: matchedPacket
        ? isEn
          ? `Saved "${formatCycleDisplayTitle(created, language)}" and linked your Seed Vault packet (${matchedPacket.variety || matchedPacket.cropName}).`
          : `Salvestatud „${formatCycleDisplayTitle(created, language)}“ ja seoti seemnevaru pakiga (${matchedPacket.variety || matchedPacket.cropName}).`
        : isEn
          ? `Saved "${formatCycleDisplayTitle(created, language)}" and scheduled the next stage.`
          : `Salvestatud „${formatCycleDisplayTitle(created, language)}“ ja järgmine etapp lisati töödesse.`
    });
  };

  const handleCopySeasonPlan = () => {
    if (sampleGardenMode) return;
    const nextYear = selectedYear + 1;
    const result = onCopyPlanToNextYear(selectedYear, nextYear);
    if (result.createdCount > 0) {
      setFeedbackNotice({
        message: isEn
          ? `Copied ${result.createdCount} planned cycle(s) to ${result.targetYear}. Previous observations stay in ${selectedYear} history.`
          : `Kopeeriti ${result.createdCount} kasvatustsükli plaan aastasse ${result.targetYear}. ${selectedYear}. aasta vaatlused jäid ajalukku.`,
        jumpToYear: result.targetYear
      });
    } else {
      setFeedbackNotice({
        message: isEn
          ? `All ${selectedYear} cycles have already been copied to ${result.targetYear}.`
          : `Kõik ${selectedYear}. aasta tsüklid on juba aastasse ${result.targetYear} kopeeritud.`,
        jumpToYear: result.targetYear
      });
    }
  };

  const openStageAction = (
    cycle: GrowingCycle,
    targetStage: Exclude<GrowingCycleStage, 'completed'>
  ) => {
    const existingDate = targetStage !== 'planned' ? cycle.actualDates[targetStage] : undefined;
    const isCorrection = Boolean(existingDate && onCorrectStageDate && targetStage !== 'planned');
    const plant = cycle.plantId ? plants.find((p) => p.id === cycle.plantId) ?? null : null;
    const recommendedBed =
      targetStage === 'transplanted'
        ? pickRecommendedBedForCycle(cycle, beds, plant, lastUsedBedId)
        : beds.find((b) => b.id === cycle.bedId) ?? null;

    const bedCap = recommendedBed ? getBedSlotCapacitySummary(recommendedBed, { plant }) : null;
    const defaultCount = cycle.seedlingCount || 4;
    const initialCount = bedCap
      ? bedCap.openSlots > 0
        ? Math.min(defaultCount, bedCap.openSlots)
        : 0
      : defaultCount;

    setInlineAction({
      cycleId: cycle.id,
      mode: isCorrection ? 'correct_date' : 'stage',
      targetStage,
      stageBedId: recommendedBed?.id || '',
      transplantCount: initialCount,
      date: existingDate || todayIso,
      note: ''
    });
  };

  const openResowAction = (cycle: GrowingCycle) => {
    setInlineAction({
      cycleId: cycle.id,
      mode: 'resow',
      date: todayIso,
      resowInitialStage: 'planned',
      resowBedId: cycle.bedId || '',
      note: ''
    });
  };

  const openCloseAction = (cycle: GrowingCycle, defaultOutcome?: GrowingCycleOutcome) => {
    const inferredDefault: GrowingCycleOutcome =
      defaultOutcome ??
      (cycle.stage === 'harvesting'
        ? 'harvested'
        : cycle.stage === 'sown'
          ? 'did_not_germinate'
          : 'harvested');
    setInlineAction({
      cycleId: cycle.id,
      mode: 'close',
      date: todayIso,
      outcome: inferredDefault,
      note: ''
    });
  };

  const handleConfirmInlineAction = (cycle: GrowingCycle) => {
    if (!inlineAction || inlineAction.cycleId !== cycle.id || sampleGardenMode) return;

    if (
      inlineAction.mode === 'correct_date' &&
      inlineAction.targetStage &&
      inlineAction.targetStage !== 'planned' &&
      onCorrectStageDate
    ) {
      onCorrectStageDate(cycle.id, inlineAction.targetStage, inlineAction.date);
      setFeedbackNotice({
        message: isEn
          ? `Corrected "${getStageLabel(inlineAction.targetStage, language)}" date to ${formatEstonianShortDate(inlineAction.date)}.`
          : `Parandati etapi „${getStageLabel(inlineAction.targetStage, language)}“ kuupäev (${formatEstonianShortDate(inlineAction.date)}).`
      });
      setInlineAction(null);
      return;
    }

    if (inlineAction.mode === 'stage' && inlineAction.targetStage) {
      if (inlineAction.targetStage === 'transplanted' && onTransplantToBed) {
        const chosenBedId = inlineAction.stageBedId || null;
        const linkInfo = cycleLinksMap.get(cycle.id);
        const result = onTransplantToBed(cycle.id, {
          bedId: chosenBedId,
          actualDate: inlineAction.date,
          seedlingCount: chosenBedId ? Math.max(0, inlineAction.transplantCount ?? 0) : 0,
          seedPacketId: linkInfo?.vaultMatch.packet?.id ?? cycle.seedPacketId ?? null
        });

        if (result && result.bedId && result.placedCount > 0) {
          const shortfallText =
            result.remainingShortfall > 0
              ? isEn
                ? ` (${result.remainingShortfall} more did not fit — bed is now full)`
                : ` (${result.remainingShortfall} istikut ei mahtunud — peenar sai täis)`
              : '';
          setFeedbackNotice({
            message: isEn
              ? `Transplanted "${formatCycleDisplayTitle(cycle, language)}" and auto-filled ${result.placedCount} open ${result.placedCount === 1 ? 'slot' : 'slots'} in ${result.bedName}.${shortfallText}`
              : `„${formatCycleDisplayTitle(cycle, language)}“ istutatud — peenras ${result.bedName} täideti kohe ${result.placedCount} vaba ${result.placedCount === 1 ? 'pesa' : 'pesa'}.${shortfallText}`,
            jumpToBedId: result.bedId,
            jumpToBedName: result.bedName || undefined
          });
        } else if (result && result.bedId) {
          setFeedbackNotice({
            message: isEn
              ? `Marked "${formatCycleDisplayTitle(cycle, language)}" as transplanted to ${result.bedName} (no open slots auto-filled).`
              : `Märgitud ümber istutatuks peenrasse ${result.bedName} (vabu pesi ei täidetud automaatselt).`,
            jumpToBedId: result.bedId,
            jumpToBedName: result.bedName || undefined
          });
        } else {
          setFeedbackNotice({
            message: isEn
              ? `Updated "${formatCycleDisplayTitle(cycle, language)}" to ${getStageLabel('transplanted', language)} (${formatEstonianShortDate(inlineAction.date)}).`
              : `Uuendatud: „${formatCycleDisplayTitle(cycle, language)}“ → ${getStageLabel('transplanted', language)} (${formatEstonianShortDate(inlineAction.date)}).`
          });
        }
        setInlineAction(null);
        return;
      }

      const bedOptions =
        inlineAction.targetStage === 'transplanted' && inlineAction.stageBedId !== undefined
          ? (() => {
              const matched = beds.find((b) => b.id === inlineAction.stageBedId) ?? null;
              return {
                bedId: matched?.id ?? null,
                bedName: matched?.name ?? null
              };
            })()
          : undefined;
      onAdvanceStage(cycle.id, inlineAction.targetStage, inlineAction.date, bedOptions);
      setFeedbackNotice({
        message: isEn
          ? `Updated "${formatCycleDisplayTitle(cycle, language)}" to ${getStageLabel(inlineAction.targetStage, language)} (${formatEstonianShortDate(inlineAction.date)}).`
          : `Uuendatud: „${formatCycleDisplayTitle(cycle, language)}“ → ${getStageLabel(inlineAction.targetStage, language)} (${formatEstonianShortDate(inlineAction.date)}).`
      });
      setInlineAction(null);
      return;
    }

    if (inlineAction.mode === 'resow') {
      const matchedBed = beds.find((b) => b.id === inlineAction.resowBedId) ?? null;
      const created = onResowCycle(cycle.id, {
        plannedDate: inlineAction.date,
        initialStage: inlineAction.resowInitialStage ?? 'planned',
        actualStageDate:
          inlineAction.resowInitialStage && inlineAction.resowInitialStage !== 'planned'
            ? inlineAction.date
            : undefined,
        bedId: inlineAction.resowBedId ? matchedBed?.id ?? null : null,
        bedName: inlineAction.resowBedId ? matchedBed?.name ?? null : null,
        notes: inlineAction.note.trim() || undefined
      });
      if (created) {
        setSelectedYear(created.seasonYear);
        setFeedbackNotice({
          message: isEn
            ? `Created new independent cycle "${formatCycleDisplayTitle(created, language)}" without overwriting earlier sowing.`
            : `Loodi uus eraldi külv „${formatCycleDisplayTitle(created, language)}“ — varasem kirje jäi puutumata.`
        });
      }
      setInlineAction(null);
      return;
    }

    if (inlineAction.mode === 'close' && inlineAction.outcome) {
      onCloseCycle(cycle.id, {
        outcome: inlineAction.outcome,
        closedDate: inlineAction.date,
        outcomeNote: inlineAction.note.trim() || undefined
      });
      setFeedbackNotice({
        message: isEn
          ? `Closed "${formatCycleDisplayTitle(cycle, language)}" (${getOutcomeLabel(inlineAction.outcome, language)}) and kept it in history.`
          : `Lõpetatud: „${formatCycleDisplayTitle(cycle, language)}“ (${getOutcomeLabel(inlineAction.outcome, language)}). Kirje jäi ajalukku.`
      });
      setInlineAction(null);
      return;
    }

    if (inlineAction.mode === 'delete') {
      onDeleteCycle(cycle.id);
      setFeedbackNotice({
        message: isEn
          ? `Deleted "${formatCycleDisplayTitle(cycle, language)}".`
          : `Kustutatud: „${formatCycleDisplayTitle(cycle, language)}“.`
      });
      setInlineAction(null);
    }
  };

  return (
    <section
      data-testid="growing_cycles_panel"
      aria-labelledby="growing-cycles-heading"
      className="flex flex-col gap-4"
    >
      {/* Calm Header & Filter Bar */}
      <div className="rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] p-4 sm:p-5 flex flex-col gap-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="growing-cycles-heading"
              className="font-serif-display text-lg sm:text-xl font-bold text-[var(--kulv-text,#2A2E24)] m-0"
            >
              {isEn ? 'Growing Cycles' : 'Kasvatustsüklid'}
            </h2>
            <p className="text-xs sm:text-[13px] text-[var(--kulv-text-muted,#5F675A)] mt-0.5 mb-0 leading-relaxed max-w-2xl">
              {isEn
                ? 'Move seedlings from seed packet to tray and straight into open bed slots in one tap.'
                : 'Vii taimed seemnepakist aknalauale ja ühe puudutusega otse peenra vabadesse pesadesse.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="add_growing_cycle_btn"
              disabled={sampleGardenMode}
              onClick={() => {
                setShowAddForm((prev) => !prev);
                setFeedbackNotice(null);
              }}
              className={`kulv-spring-press min-h-[44px] px-4 rounded-xl bg-[var(--kulv-primary,#4F6B45)] text-white text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[var(--kulv-primary-strong,#3B5233)] disabled:opacity-50 disabled:cursor-not-allowed ${FOCUS_RING}`}
            >
              <Plus size={16} aria-hidden="true" />
              <span>{isEn ? 'Add sowing' : 'Lisa külv'}</span>
            </button>

            <button
              type="button"
              data-testid="copy_season_plan_btn"
              disabled={sampleGardenMode || yearCycles.length === 0}
              onClick={handleCopySeasonPlan}
              className={`kulv-spring-press min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)] disabled:opacity-50 disabled:cursor-not-allowed ${FOCUS_RING}`}
            >
              <Copy size={15} aria-hidden="true" />
              <span>
                {isEn ? `Copy to ${selectedYear + 1}` : `Kopeeri ${selectedYear + 1}`}
              </span>
            </button>
          </div>
        </div>

        {sampleGardenMode && (
          <div
            role="status"
            data-testid="cycles_sample_mode_notice"
            className="rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)] px-3.5 py-2.5 text-xs text-[var(--kulv-text,#2A2E24)]"
          >
            {isEn
              ? 'Sample Garden Mode: showing example growing cycles. Exit sample mode to add your own.'
              : 'Näidisrežiim: kuvatakse näidisaia kasvatustsüklid. Oma külvide lisamiseks välju näidisrežiimist.'}
          </div>
        )}

        {feedbackNotice && (
          <div
            role="status"
            aria-live="polite"
            data-testid="cycles_feedback_notice"
            className="rounded-xl border border-[var(--kulv-primary,#4F6B45)]/40 bg-[var(--kulv-primary-soft,#E2ECE3)] px-3.5 py-2.5 text-xs sm:text-[13px] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-text,#EAE6DC)] flex flex-wrap items-center justify-between gap-2"
          >
            <span>{feedbackNotice.message}</span>
            <div className="flex items-center gap-2">
              {feedbackNotice.jumpToBedId && onOpenBed && (
                <button
                  type="button"
                  data-testid="cycles_open_transplanted_bed_btn"
                  onClick={() => onOpenBed(feedbackNotice.jumpToBedId!)}
                  className={`min-h-[38px] px-3 rounded-lg bg-[var(--kulv-primary,#4F6B45)] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${FOCUS_RING}`}
                >
                  <span>
                    {isEn
                      ? `Open ${feedbackNotice.jumpToBedName || 'bed'}`
                      : `Ava ${feedbackNotice.jumpToBedName || 'peenar'}`}
                  </span>
                  <ArrowRight size={13} aria-hidden="true" />
                </button>
              )}
              {feedbackNotice.jumpToYear && feedbackNotice.jumpToYear !== selectedYear && (
                <button
                  type="button"
                  data-testid="cycles_jump_copied_year_btn"
                  onClick={() => {
                    setSelectedYear(feedbackNotice.jumpToYear!);
                    setFeedbackNotice(null);
                  }}
                  className={`min-h-[38px] px-3 rounded-lg bg-[var(--kulv-primary,#4F6B45)] text-white text-xs font-semibold cursor-pointer ${FOCUS_RING}`}
                >
                  {isEn ? `Open ${feedbackNotice.jumpToYear}` : `Ava ${feedbackNotice.jumpToYear}. aasta`}
                </button>
              )}
              <button
                type="button"
                aria-label={isEn ? 'Dismiss notice' : 'Sulge teade'}
                onClick={() => setFeedbackNotice(null)}
                className={`min-h-[38px] min-w-[38px] rounded-lg inline-flex items-center justify-center text-current cursor-pointer hover:bg-black/5 ${FOCUS_RING}`}
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* Filter Bar: Year, Status, Search & Quiet Summary Strip */}
        <div className="flex flex-col lg:flex-row lg:items-center gap-2.5 pt-2.5 border-t border-[var(--kulv-border,#C9BFA9)]/60">
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="cycles-year-select" className="sr-only">
              {isEn ? 'Season' : 'Hooaeg'}
            </label>
            <select
              id="cycles-year-select"
              data-testid="cycles_year_select"
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className={`min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs sm:text-[13px] font-mono tabular-nums font-semibold ${FOCUS_RING}`}
            >
              {availableYears.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>

            <div
              role="group"
              aria-label={isEn ? 'Filter cycles by status' : 'Filtreeri tsükleid oleku järgi'}
              className="flex flex-wrap items-center gap-1"
            >
              {(
                [
                  { id: 'all', et: 'Kõik', en: 'All' },
                  { id: 'active', et: 'Kasvamas', en: 'Active' },
                  { id: 'planned', et: 'Planeeritud', en: 'Planned' },
                  { id: 'completed', et: 'Lõpetatud', en: 'Completed' }
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`cycles_filter_${item.id}`}
                  aria-pressed={statusFilter === item.id}
                  onClick={() => setStatusFilter(item.id)}
                  className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${FOCUS_RING} ${
                    statusFilter === item.id
                      ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-text,#EAE6DC)]'
                      : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)]'
                  }`}
                >
                  {isEn ? item.en : item.et}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-1 flex-col sm:flex-row sm:items-center sm:justify-end gap-2.5">
            <div className="relative flex-1 sm:max-w-xs">
              <Search
                size={15}
                aria-hidden="true"
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--kulv-text-muted,#5F675A)] pointer-events-none"
              />
              <input
                type="search"
                data-testid="cycles_search_input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isEn ? 'Search crop, variety, bed…' : 'Otsi kultuuri, sorti või peenart…'}
                aria-label={isEn ? 'Search growing cycles' : 'Otsi kasvatustsükleid'}
                className={`w-full min-h-[44px] pl-9 pr-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs sm:text-[13px] ${FOCUS_RING}`}
              />
            </div>

            <div
              data-testid="cycles_summary_counts"
              className="text-xs text-[var(--kulv-text-muted,#5F675A)] font-mono tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5 shrink-0"
            >
              <span>
                {isEn ? 'Active' : 'Kasvamas'}:{' '}
                <strong className="text-[var(--kulv-text,#2A2E24)]">{summaryCounts.active}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {isEn ? 'Planned' : 'Planeeritud'}:{' '}
                <strong className="text-[var(--kulv-text,#2A2E24)]">{summaryCounts.planned}</strong>
              </span>
              {summaryCounts.readyForBed > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] font-semibold">
                    {isEn ? 'Ready for bed' : 'Valmis peenrasse'}: {summaryCounts.readyForBed}
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>
                {isEn ? 'Done' : 'Lõpetatud'}:{' '}
                <strong className="text-[var(--kulv-text,#2A2E24)]">{summaryCounts.completed}</strong>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Add Growing Cycle Form (with silent Seed Vault auto-match cue) */}
      {showAddForm && !sampleGardenMode && (
        <form
          onSubmit={handleCreateSubmit}
          data-testid="add_growing_cycle_form"
          className="rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-primary,#4F6B45)] p-4 sm:p-5 flex flex-col gap-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-[var(--kulv-text,#2A2E24)] m-0">
              {isEn ? 'New Sowing or Planting' : 'Uus külv või istutus'}
            </h3>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              aria-label={isEn ? 'Close form' : 'Sulge vorm'}
              className={`min-h-[44px] min-w-[44px] rounded-xl inline-flex items-center justify-center text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] cursor-pointer ${FOCUS_RING}`}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {/* Crop */}
            <div className="flex flex-col gap-1">
              <label htmlFor="cycle-crop-select" className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                {isEn ? 'Crop' : 'Kultuur'}
              </label>
              <select
                id="cycle-crop-select"
                data-testid="cycle_crop_select"
                value={selectedPlantId}
                onChange={(e) => setSelectedPlantId(e.target.value)}
                className={`min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-sm ${FOCUS_RING}`}
              >
                {plants.map((p) => (
                  <option key={p.id} value={p.id}>
                    {isEn && p.nameEn ? p.nameEn : p.name}
                  </option>
                ))}
                <option value="custom">
                  {isEn ? 'Other crop (enter name)' : 'Muu kultuur (sisesta nimi)'}
                </option>
              </select>
            </div>

            {selectedPlantId === 'custom' && (
              <div className="flex flex-col gap-1">
                <label htmlFor="cycle-custom-crop" className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                  {isEn ? 'Crop name' : 'Kultuuri nimi'}
                </label>
                <input
                  id="cycle-custom-crop"
                  data-testid="cycle_custom_crop_input"
                  type="text"
                  required
                  value={customPlantName}
                  onChange={(e) => setCustomPlantName(e.target.value)}
                  placeholder={isEn ? 'e.g. Pak choi' : 'nt Paksoi'}
                  className={`min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-sm ${FOCUS_RING}`}
                />
              </div>
            )}

            {/* Variety + silent Seed Vault auto-match feedback */}
            <div className="flex flex-col gap-1">
              <label htmlFor="cycle-variety-input" className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                {isEn ? 'Variety / cultivar' : 'Sort'}
              </label>
              <input
                id="cycle-variety-input"
                data-testid="cycle_variety_input"
                type="text"
                list="cycle-variety-suggestions"
                value={variety}
                onChange={(e) => setVariety(e.target.value)}
                placeholder={isEn ? 'e.g. Malle, Nantes 2' : 'nt Malle, Nantes 2'}
                className={`min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-sm ${FOCUS_RING}`}
              />
              {selectedCatalogPlant && selectedCatalogPlant.varieties.length > 0 && (
                <datalist id="cycle-variety-suggestions">
                  {selectedCatalogPlant.varieties.map((v) => (
                    <option key={v} value={v} />
                  ))}
                </datalist>
              )}
              {formVaultMatch?.packet && (
                <span
                  data-testid="cycle_form_vault_match"
                  className="text-[11px] font-medium text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] inline-flex items-center gap-1"
                >
                  <PackageCheck size={12} aria-hidden="true" className="shrink-0" />
                  <span>
                    {isEn
                      ? `Auto-linked to Seed Vault: ${formVaultMatch.packet.variety || formVaultMatch.packet.cropName} (${formVaultMatch.packet.packetsRemaining} pkt)`
                      : `Seotakse seemnevaruga: ${formVaultMatch.packet.variety || formVaultMatch.packet.cropName} (${formVaultMatch.packet.packetsRemaining} pk)`}
                  </span>
                </span>
              )}
            </div>

            {/* Method */}
            <div className="flex flex-col gap-1">
              <label htmlFor="cycle-method-select" className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                {isEn ? 'Growing method' : 'Kasvatusviis'}
              </label>
              <select
                id="cycle-method-select"
                data-testid="cycle_method_select"
                value={method}
                onChange={(e) => handleMethodChange(e.target.value as GrowingCycleMethod)}
                className={`min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-sm ${FOCUS_RING}`}
              >
                {GROWING_CYCLE_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {getMethodLabel(m, language)}
                  </option>
                ))}
              </select>
            </div>

            {/* Target Bed */}
            <div className="flex flex-col gap-1">
              <label htmlFor="cycle-bed-select" className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                {isEn ? 'Target bed' : 'Sihtpeenar'}
              </label>
              <select
                id="cycle-bed-select"
                data-testid="cycle_bed_select"
                value={selectedBedId}
                onChange={(e) => setSelectedBedId(e.target.value)}
                className={`min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-sm ${FOCUS_RING}`}
              >
                <option value="">{isEn ? 'Windowsill / choose later' : 'Aknalaud / vali hiljem'}</option>
                {beds.map((bed) => (
                  <option key={bed.id} value={bed.id}>
                    {bed.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Planned Date */}
            <div className="flex flex-col gap-1">
              <label htmlFor="cycle-planned-date" className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                {method === 'purchased_seedling'
                  ? isEn
                    ? 'Planned planting date'
                    : 'Plaanitud istutuskuupäev'
                  : isEn
                    ? 'Planned sowing date'
                    : 'Plaanitud külvikuupäev'}
              </label>
              <input
                id="cycle-planned-date"
                data-testid="cycle_planned_date_input"
                type="date"
                required
                value={plannedDate}
                onChange={(e) => setPlannedDate(e.target.value)}
                className={`min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-sm font-mono tabular-nums ${FOCUS_RING}`}
              />
            </div>

            {/* Starting Stage & Seedling Count */}
            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col gap-1">
                <label htmlFor="cycle-initial-stage" className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                  {isEn ? 'Start stage' : 'Algetapp'}
                </label>
                <select
                  id="cycle-initial-stage"
                  data-testid="cycle_initial_stage_select"
                  value={initialStage}
                  onChange={(e) =>
                    setInitialStage(e.target.value as Exclude<GrowingCycleStage, 'completed'>)
                  }
                  className={`min-h-[44px] px-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-sm ${FOCUS_RING}`}
                >
                  {addFormInitialStageOptions.map((st) => (
                    <option key={st} value={st}>
                      {getStageLabel(st, language)}
                    </option>
                  ))}
                </select>
              </div>

              {method !== 'direct_sow' && (
                <div className="flex flex-col gap-1">
                  <label htmlFor="cycle-seedling-count" className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                    {isEn ? 'Seedlings' : 'Istikuid'}
                  </label>
                  <input
                    id="cycle-seedling-count"
                    data-testid="cycle_seedling_count_input"
                    type="number"
                    min={1}
                    max={40}
                    value={seedlingCountInput}
                    onChange={(e) =>
                      setSeedlingCountInput(Math.max(1, Math.min(40, Number(e.target.value) || 1)))
                    }
                    className={`min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-sm font-mono tabular-nums ${FOCUS_RING}`}
                  />
                </div>
              )}
            </div>

            {initialStage !== 'planned' && (
              <div className="flex flex-col gap-1">
                <label htmlFor="cycle-actual-date" className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                  {isEn
                    ? `Actual date (${getStageLabel(initialStage, language)})`
                    : `Tegelik kuupäev (${getStageLabel(initialStage, language)})`}
                </label>
                <input
                  id="cycle-actual-date"
                  data-testid="cycle_actual_date_input"
                  type="date"
                  required
                  value={actualStageDate}
                  onChange={(e) => setActualStageDate(e.target.value)}
                  className={`min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-sm font-mono tabular-nums ${FOCUS_RING}`}
                />
              </div>
            )}

            {/* Notes */}
            <div className="flex flex-col gap-1 sm:col-span-2 lg:col-span-3">
              <label htmlFor="cycle-notes-input" className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                {isEn ? 'Notes (optional)' : 'Märkmed (valikuline)'}
              </label>
              <input
                id="cycle-notes-input"
                data-testid="cycle_notes_input"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={
                  isEn
                    ? 'e.g. South window tray under grow light'
                    : 'nt Lõunapoolne aknalaud taimelambi all'
                }
                className={`min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-sm ${FOCUS_RING}`}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[var(--kulv-border,#C9BFA9)]/60">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className={`min-h-[44px] px-4 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs sm:text-[13px] font-semibold cursor-pointer ${FOCUS_RING}`}
            >
              {isEn ? 'Cancel' : 'Loobu'}
            </button>
            <button
              type="submit"
              data-testid="save_growing_cycle_btn"
              className={`min-h-[44px] px-4 rounded-xl bg-[var(--kulv-primary,#4F6B45)] text-white text-xs sm:text-[13px] font-semibold cursor-pointer hover:bg-[var(--kulv-primary-strong,#3B5233)] ${FOCUS_RING}`}
            >
              {isEn ? 'Save growing cycle' : 'Salvesta kasvatustsükkel'}
            </button>
          </div>
        </form>
      )}

      {/* Empty State */}
      {filteredCycles.length === 0 ? (
        <div
          data-testid="growing_cycles_empty_state"
          className="rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] p-6 sm:p-8 flex flex-col items-start gap-3"
        >
          <div className="flex items-center gap-2 text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
            <Sprout size={20} aria-hidden="true" />
            <h3 className="text-base font-bold m-0 text-[var(--kulv-text,#2A2E24)]">
              {yearCycles.length === 0
                ? isEn
                  ? `No growing cycles recorded for ${selectedYear} yet`
                  : `${selectedYear}. aastaks pole veel ühtegi kasvatustsüklit lisatud`
                : isEn
                  ? 'No growing cycles match this filter'
                  : 'Valitud filtriga kasvatustsükleid ei leitud'}
            </h3>
          </div>
          <p className="text-xs sm:text-[13px] text-[var(--kulv-text-muted,#5F675A)] m-0 max-w-xl leading-relaxed">
            {yearCycles.length === 0
              ? isEn
                ? 'Start your first sowing to auto-link your Seed Vault packet, track tray stages, and auto-fill open bed slots when transplanting.'
                : 'Lisa esimene külv, et siduda see seemnevaruga, jälgida ettekasvatust ja täita ümberistutamisel peenra vabad pesad ühe puudutusega.'
              : isEn
                ? 'Try clearing the search box or switching the status filter.'
                : 'Proovi tühjendada otsinguväli või valida olekufiltrist „Kõik“.'}
          </p>
          {yearCycles.length === 0 && !sampleGardenMode && (
            <button
              type="button"
              onClick={() => setShowAddForm(true)}
              className={`min-h-[44px] px-4 rounded-xl bg-[var(--kulv-primary,#4F6B45)] text-white text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[var(--kulv-primary-strong,#3B5233)] ${FOCUS_RING}`}
            >
              <Plus size={16} aria-hidden="true" />
              <span>{isEn ? 'Add first sowing' : 'Lisa esimene külv'}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3" data-testid="growing_cycles_list">
          {filteredCycles.map((cycle) => {
            const applicableStages = getApplicableStages(cycle.method);
            const currentStageIdx = applicableStages.indexOf(cycle.stage);
            const nextStage = getNextStage(cycle.stage, cycle.method);
            const linkedTask = openTaskByCycleId.get(cycle.id);
            const isActionOpen = inlineAction?.cycleId === cycle.id;
            const linkInfo = cycleLinksMap.get(cycle.id);
            const vaultMatch = linkInfo?.vaultMatch;
            const bedSummary = linkInfo?.bedSummary;
            const cyclePlant = linkInfo?.plant ?? null;

            const isCompleted = cycle.stage === 'completed';
            const isFailureOutcome =
              isCompleted && Boolean(cycle.outcome) && cycle.outcome !== 'harvested';
            const isNextTransplant = !isCompleted && nextStage === 'transplanted';

            // Compute live bed capacity if transplant drawer is open on this card
            const activeTransplantBed =
              isActionOpen && inlineAction?.mode === 'stage' && inlineAction.targetStage === 'transplanted'
                ? beds.find((b) => b.id === inlineAction.stageBedId) ?? null
                : null;
            const activeTransplantCap = activeTransplantBed
              ? getBedSlotCapacitySummary(activeTransplantBed, { plant: cyclePlant })
              : null;

            return (
              <article
                key={cycle.id}
                data-testid={`growing_cycle_card_${cycle.id}`}
                className="rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] p-4 sm:px-5 sm:py-4 flex flex-col gap-3"
              >
                {/* Row 1: Identity + Single Primary 1-Tap Action */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)] flex items-center justify-center shrink-0 mt-0.5"
                      aria-hidden="true"
                    >
                      <BotanicalPlantIcon
                        plantId={cycle.plantId || cycle.plantName}
                        plantName={cycle.plantName}
                        plantIcon={cycle.plantIcon}
                        size={22}
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <h3 className="text-[15px] sm:text-base font-bold text-[var(--kulv-text,#2A2E24)] m-0">
                          {formatCycleDisplayTitle(cycle, language)}
                        </h3>
                        <span
                          data-testid={`cycle_stage_label_${cycle.id}`}
                          className={`text-xs font-semibold ${
                            isFailureOutcome
                              ? 'text-[var(--kulv-danger-text,#8C1D18)]'
                              : isCompleted
                                ? 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                                : 'text-[var(--kulv-accent-strong,#8F3E14)]'
                          }`}
                        >
                          {getStageLabel(cycle.stage, language)}
                          {isCompleted && cycle.outcome
                            ? ` · ${getOutcomeLabel(cycle.outcome, language)}`
                            : ''}
                        </span>
                      </div>

                      {/* Quiet Unboxed Packet & Bed Status Line (Zero Pills) */}
                      <div
                        data-testid={`cycle_linkage_line_${cycle.id}`}
                        className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--kulv-text-muted,#5F675A)] mt-1"
                      >
                        <span>{getMethodLabel(cycle.method, language)}</span>

                        {vaultMatch?.packet && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span
                              data-testid={`cycle_vault_match_${cycle.id}`}
                              className={
                                vaultMatch.isUsable
                                  ? 'font-medium text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                                  : 'font-medium text-[var(--kulv-accent-strong,#8F3E14)]'
                              }
                            >
                              {isEn ? 'Vault' : 'Seemnevaru'}:{' '}
                              {vaultMatch.packet.variety || vaultMatch.packet.cropName} (
                              <span className="font-mono tabular-nums">
                                {vaultMatch.packet.packetsRemaining}{' '}
                                {isEn ? 'pkt' : 'pk'}
                              </span>
                              )
                            </span>
                          </>
                        )}

                        <span aria-hidden="true">·</span>
                        <span
                          data-testid={`cycle_bed_status_${cycle.id}`}
                          className="inline-flex items-center gap-1.5"
                        >
                          {bedSummary && bedSummary.placedSlots > 0 ? (
                            <>
                              <span className="font-medium text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                                {bedSummary.primaryBedName} ·{' '}
                                <span className="font-mono tabular-nums">
                                  {bedSummary.placedSlots}{' '}
                                  {isEn
                                    ? bedSummary.placedSlots === 1
                                      ? 'slot filled'
                                      : 'slots filled'
                                    : bedSummary.placedSlots === 1
                                      ? 'pesa täidetud'
                                      : 'pesa täidetud'}
                                </span>
                              </span>
                              {onOpenBed && bedSummary.primaryBedId && (
                                <button
                                  type="button"
                                  data-testid={`cycle_open_bed_btn_${cycle.id}`}
                                  onClick={() => onOpenBed(bedSummary.primaryBedId!)}
                                  className={`underline underline-offset-2 text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] hover:opacity-80 font-semibold cursor-pointer bg-transparent border-0 p-0 text-xs ${FOCUS_RING}`}
                                >
                                  {isEn ? 'Open bed' : 'Ava peenar'}
                                </button>
                              )}
                            </>
                          ) : cycle.bedName ? (
                            <span>
                              {cycle.bedName}
                              {cycle.stage !== 'transplanted' &&
                              cycle.stage !== 'harvesting' &&
                              cycle.stage !== 'completed'
                                ? isEn
                                  ? ' (target bed)'
                                  : ' (sihtpeenar)'
                                : ''}
                            </span>
                          ) : (
                            <span>
                              {cycle.method === 'indoor_start' &&
                              cycle.stage !== 'transplanted' &&
                              cycle.stage !== 'harvesting' &&
                              !isCompleted
                                ? isEn
                                  ? 'Windowsill tray · not in bed yet'
                                  : 'Aknalaud · ootab peenart'
                                : isEn
                                  ? 'Bed unassigned'
                                  : 'Peenar valimata'}
                            </span>
                          )}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Single Primary 1-Tap CTA */}
                  {!sampleGardenMode && !isCompleted && nextStage && (
                    <div className="shrink-0">
                      {nextStage !== 'completed' ? (
                        <button
                          type="button"
                          data-testid={`cycle_advance_btn_${cycle.id}`}
                          onClick={() => openStageAction(cycle, nextStage)}
                          className={`kulv-spring-press min-h-[44px] w-full sm:w-auto px-4 rounded-xl bg-[var(--kulv-primary,#4F6B45)] text-white text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[var(--kulv-primary-strong,#3B5233)] ${FOCUS_RING}`}
                        >
                          {isNextTransplant ? (
                            <>
                              <Sprout size={15} aria-hidden="true" />
                              <span>
                                {isEn ? 'Transplant into bed' : 'Istuta peenrasse'}
                              </span>
                              <ArrowRight size={14} aria-hidden="true" />
                            </>
                          ) : (
                            <>
                              <CheckCircle2 size={15} aria-hidden="true" />
                              <span>{getStageActionLabel(nextStage, language)}</span>
                            </>
                          )}
                        </button>
                      ) : (
                        <button
                          type="button"
                          data-testid={`cycle_close_btn_${cycle.id}`}
                          onClick={() => openCloseAction(cycle)}
                          className={`kulv-spring-press min-h-[44px] w-full sm:w-auto px-4 rounded-xl bg-[var(--kulv-primary,#4F6B45)] text-white text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[var(--kulv-primary-strong,#3B5233)] ${FOCUS_RING}`}
                        >
                          <Flag size={14} aria-hidden="true" />
                          <span>{isEn ? 'Close cycle' : 'Lõpeta tsükkel'}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Row 2: Clean Hairline Horizontal Pipeline Track (No Nested Box Clutter) */}
                <ol
                  aria-label={isEn ? 'Growing cycle stages' : 'Kasvatustsükli etapid'}
                  className="m-0 p-0 list-none flex flex-wrap items-stretch gap-y-2 border-y border-[var(--kulv-border,#C9BFA9)]/50 py-2"
                >
                  {applicableStages.map((st, idx) => {
                    const isDoneStage =
                      idx < currentStageIdx || (st === 'completed' && cycle.stage === 'completed');
                    const isCurrentStage = st === cycle.stage;
                    const actualDateForStage =
                      st === 'planned' ? undefined : cycle.actualDates[st];
                    const canCorrectRecordedDate =
                      !sampleGardenMode &&
                      !isCompleted &&
                      Boolean(onCorrectStageDate) &&
                      st !== 'planned' &&
                      st !== 'completed' &&
                      Boolean(actualDateForStage);
                    const canClickDirectly =
                      (!sampleGardenMode &&
                        !isCompleted &&
                        st !== 'planned' &&
                        st !== 'completed' &&
                        !isCurrentStage) ||
                      canCorrectRecordedDate;

                    const dateTestId =
                      st === 'planned'
                        ? `cycle_planned_date_${cycle.id}`
                        : st === 'sown'
                          ? `cycle_actual_sown_${cycle.id}`
                          : st === 'transplanted'
                            ? `cycle_actual_transplanted_${cycle.id}`
                            : st === 'completed'
                              ? `cycle_outcome_${cycle.id}`
                              : undefined;

                    const formattedDate =
                      st === 'planned'
                        ? formatEstonianShortDate(cycle.plannedDate)
                        : st === 'completed' && isCompleted && cycle.outcome
                          ? `${getOutcomeLabel(cycle.outcome, language)} (${formatEstonianShortDate(cycle.actualDates.completed)})`
                          : actualDateForStage
                            ? formatEstonianShortDate(actualDateForStage)
                            : '—';

                    const stepInner = (
                      <span className="flex flex-col items-start gap-0.5 text-left min-w-0">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold leading-tight">
                          <span
                            aria-hidden="true"
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              isCurrentStage
                                ? 'bg-[var(--kulv-primary,#4F6B45)] ring-4 ring-[var(--kulv-primary,#4F6B45)]/20'
                                : isDoneStage
                                  ? 'bg-[var(--kulv-primary,#4F6B45)]/70'
                                  : 'bg-[var(--kulv-border,#C9BFA9)]'
                            }`}
                          />
                          <span
                            className={
                              isCurrentStage
                                ? 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                                : isDoneStage
                                  ? 'text-[var(--kulv-text,#2A2E24)]'
                                  : 'text-[var(--kulv-text-muted,#5F675A)]'
                            }
                          >
                            {getStageLabel(st, language)}
                          </span>
                          {isDoneStage && (
                            <Check
                              size={12}
                              aria-hidden="true"
                              className="text-[var(--kulv-primary,#4F6B45)] shrink-0"
                            />
                          )}
                        </span>
                        <span
                          data-testid={dateTestId}
                          className="pl-3.5 text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]"
                        >
                          {formattedDate}
                        </span>
                      </span>
                    );

                    return (
                      <li
                        key={st}
                        className={`flex items-center min-w-[104px] flex-1 ${
                          idx > 0
                            ? 'sm:pl-3 sm:border-l sm:border-[var(--kulv-border,#C9BFA9)]/40'
                            : ''
                        }`}
                      >
                        {canClickDirectly ? (
                          <button
                            type="button"
                            data-testid={`cycle_step_${cycle.id}_${st}`}
                            onClick={() =>
                              openStageAction(
                                cycle,
                                st as Exclude<GrowingCycleStage, 'completed'>
                              )
                            }
                            title={
                              canCorrectRecordedDate
                                ? isEn
                                  ? `Edit recorded date (${getStageLabel(st, language)})`
                                  : `Paranda kuupäeva (${getStageLabel(st, language)})`
                                : getStageActionLabel(st, language)
                            }
                            className={`min-h-[44px] px-2 py-1 rounded-lg bg-transparent border-0 hover:bg-[var(--kulv-surface-muted,#EFE6D4)]/70 transition-colors cursor-pointer w-full text-left ${FOCUS_RING}`}
                          >
                            {stepInner}
                          </button>
                        ) : (
                          <div
                            data-testid={`cycle_step_${cycle.id}_${st}`}
                            className="min-h-[44px] px-2 py-1 flex items-center w-full"
                          >
                            {stepInner}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ol>

                {/* Row 3: Quiet Context (Next Task / Harvest / Notes) + Secondary Actions */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
                  <div className="flex flex-col gap-1 text-[var(--kulv-text-muted,#5F675A)] min-w-0">
                    {linkedTask && !isCompleted && (
                      <div
                        data-testid={`cycle_linked_task_${cycle.id}`}
                        className="inline-flex flex-wrap items-center gap-1.5 text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]"
                      >
                        <CalendarIcon size={13} aria-hidden="true" className="shrink-0" />
                        <span className="font-medium">{linkedTask.title}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatEstonianShortDate(linkedTask.dueDate)}
                        </span>
                      </div>
                    )}
                    {(cycle.harvestEntriesCount ?? 0) > 0 && (
                      <div
                        data-testid={`cycle_harvest_summary_${cycle.id}`}
                        className="font-mono tabular-nums text-[var(--kulv-accent-strong,#8F3E14)] dark:text-amber-300 font-semibold"
                      >
                        {isEn ? 'Harvest:' : 'Saak:'}{' '}
                        {(cycle.harvestTotalKg ?? 0).toFixed(2)} kg · {cycle.harvestEntriesCount}{' '}
                        {isEn
                          ? cycle.harvestEntriesCount === 1
                            ? 'entry'
                            : 'entries'
                          : cycle.harvestEntriesCount === 1
                            ? 'kanne'
                            : 'kannet'}
                      </div>
                    )}
                    {cycle.notes && <p className="m-0 leading-relaxed">{cycle.notes}</p>}
                    {cycle.outcomeNote && (
                      <p className="m-0 leading-relaxed text-[var(--kulv-text,#2A2E24)]">
                        <strong>{isEn ? 'Outcome:' : 'Tulemus:'}</strong> {cycle.outcomeNote}
                      </p>
                    )}
                  </div>

                  {!sampleGardenMode && (
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        data-testid={`cycle_resow_btn_${cycle.id}`}
                        onClick={() => openResowAction(cycle)}
                        className={`min-h-[44px] px-3 rounded-lg bg-transparent border border-[var(--kulv-border,#C9BFA9)]/80 hover:border-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${FOCUS_RING}`}
                      >
                        <RotateCcw size={13} aria-hidden="true" />
                        <span>{isEn ? 'Sow again' : 'Külva uuesti'}</span>
                      </button>

                      {!isCompleted && nextStage !== 'completed' && (
                        <button
                          type="button"
                          data-testid={`cycle_close_btn_${cycle.id}`}
                          onClick={() => openCloseAction(cycle)}
                          className={`min-h-[44px] px-3 rounded-lg bg-transparent border border-[var(--kulv-border,#C9BFA9)]/80 hover:border-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${FOCUS_RING}`}
                        >
                          <Flag size={13} aria-hidden="true" />
                          <span>{isEn ? 'Close' : 'Lõpeta'}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        data-testid={`cycle_delete_btn_${cycle.id}`}
                        aria-label={
                          isEn
                            ? `Delete ${formatCycleDisplayTitle(cycle, language)}`
                            : `Kustuta ${formatCycleDisplayTitle(cycle, language)}`
                        }
                        onClick={() =>
                          setInlineAction({
                            cycleId: cycle.id,
                            mode: 'delete',
                            date: todayIso,
                            note: ''
                          })
                        }
                        className={`min-h-[44px] min-w-[44px] rounded-lg bg-transparent border border-[var(--kulv-border,#C9BFA9)]/70 text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-danger-text,#8C1D18)] hover:border-[var(--kulv-danger-text,#8C1D18)] inline-flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Inline Action Drawer: Instant Bed Auto-Fill Transplant / Stage Date / Resow / Close / Delete */}
                {isActionOpen && inlineAction && (
                  <div
                    data-testid={`cycle_inline_action_${cycle.id}`}
                    className="rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 p-3.5 flex flex-col gap-3"
                  >
                    {(inlineAction.mode === 'stage' || inlineAction.mode === 'correct_date') &&
                      inlineAction.targetStage && (
                        <>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 items-end">
                            {/* Stage Date */}
                            <div className="flex flex-col gap-1">
                              <label
                                htmlFor={`stage-date-${cycle.id}`}
                                className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]"
                              >
                                {inlineAction.mode === 'correct_date'
                                  ? isEn
                                    ? `Correct date (${getStageLabel(inlineAction.targetStage, language)})`
                                    : `Paranda kuupäev (${getStageLabel(inlineAction.targetStage, language)})`
                                  : isEn
                                    ? `Actual date (${getStageLabel(inlineAction.targetStage, language)})`
                                    : `Tegelik kuupäev (${getStageLabel(inlineAction.targetStage, language)})`}
                              </label>
                              <input
                                id={`stage-date-${cycle.id}`}
                                data-testid={`cycle_stage_date_input_${cycle.id}`}
                                type="date"
                                value={inlineAction.date}
                                onChange={(e) =>
                                  setInlineAction({ ...inlineAction, date: e.target.value })
                                }
                                className={`min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-sm font-mono tabular-nums ${FOCUS_RING}`}
                              />
                            </div>

                            {/* Target Bed Picker (when transplanting) */}
                            {inlineAction.mode === 'stage' &&
                              inlineAction.targetStage === 'transplanted' && (
                                <div className="flex flex-col gap-1">
                                  <label
                                    htmlFor={`stage-bed-${cycle.id}`}
                                    className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]"
                                  >
                                    {isEn ? 'Target bed (auto-fills open slots)' : 'Sihtpeenar (täidab vabad pesad)'}
                                  </label>
                                  <select
                                    id={`stage-bed-${cycle.id}`}
                                    data-testid={`cycle_stage_bed_select_${cycle.id}`}
                                    value={inlineAction.stageBedId || ''}
                                    onChange={(e) => {
                                      const nextBedId = e.target.value;
                                      const nextBed = beds.find((b) => b.id === nextBedId) ?? null;
                                      const cap = nextBed
                                        ? getBedSlotCapacitySummary(nextBed, { plant: cyclePlant })
                                        : null;
                                      const desired = cycle.seedlingCount || inlineAction.transplantCount || 4;
                                      const clamped = cap
                                        ? cap.openSlots > 0
                                          ? Math.min(Math.max(1, desired), cap.openSlots)
                                          : 0
                                        : desired;
                                      setInlineAction({
                                        ...inlineAction,
                                        stageBedId: nextBedId,
                                        transplantCount: clamped
                                      });
                                    }}
                                    className={`min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-sm ${FOCUS_RING}`}
                                  >
                                    <option value="">
                                      {isEn ? 'Mark transplanted without bed' : 'Märgi ilma peenrata'}
                                    </option>
                                    {beds.map((bed) => {
                                      const cap = getBedSlotCapacitySummary(bed, { plant: cyclePlant });
                                      return (
                                        <option key={bed.id} value={bed.id}>
                                          {bed.name} ({cap.openSlots}{' '}
                                          {isEn ? 'open' : 'vaba'})
                                        </option>
                                      );
                                    })}
                                  </select>
                                </div>
                              )}

                            {/* Seedling / Slot Count Stepper (when transplanting into a chosen bed) */}
                            {inlineAction.mode === 'stage' &&
                              inlineAction.targetStage === 'transplanted' &&
                              activeTransplantBed &&
                              activeTransplantCap && (
                                <div className="flex flex-col gap-1">
                                  <label
                                    htmlFor={`stage-count-${cycle.id}`}
                                    className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]"
                                  >
                                    {isEn ? 'Slots to auto-fill' : 'Täidetavaid pesi'}
                                  </label>
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      aria-label={isEn ? 'Decrease slots' : 'Vähenda pesade arvu'}
                                      disabled={(inlineAction.transplantCount ?? 0) <= 0}
                                      onClick={() =>
                                        setInlineAction({
                                          ...inlineAction,
                                          transplantCount: Math.max(
                                            0,
                                            (inlineAction.transplantCount ?? 0) - 1
                                          )
                                        })
                                      }
                                      className={`min-h-[44px] min-w-[44px] rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] inline-flex items-center justify-center cursor-pointer disabled:opacity-40 ${FOCUS_RING}`}
                                    >
                                      <Minus size={14} aria-hidden="true" />
                                    </button>
                                    <input
                                      id={`stage-count-${cycle.id}`}
                                      data-testid={`cycle_transplant_count_input_${cycle.id}`}
                                      type="number"
                                      min={0}
                                      max={Math.max(1, activeTransplantCap.openSlots)}
                                      value={inlineAction.transplantCount ?? 0}
                                      onChange={(e) => {
                                        const val = Math.max(
                                          0,
                                          Math.min(
                                            activeTransplantCap.openSlots,
                                            Number(e.target.value) || 0
                                          )
                                        );
                                        setInlineAction({
                                          ...inlineAction,
                                          transplantCount: val
                                        });
                                      }}
                                      className={`w-16 min-h-[44px] text-center rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-sm font-mono tabular-nums font-bold ${FOCUS_RING}`}
                                    />
                                    <button
                                      type="button"
                                      aria-label={isEn ? 'Increase slots' : 'Suurenda pesade arvu'}
                                      disabled={
                                        (inlineAction.transplantCount ?? 0) >=
                                        activeTransplantCap.openSlots
                                      }
                                      onClick={() =>
                                        setInlineAction({
                                          ...inlineAction,
                                          transplantCount: Math.min(
                                            activeTransplantCap.openSlots,
                                            (inlineAction.transplantCount ?? 0) + 1
                                          )
                                        })
                                      }
                                      className={`min-h-[44px] min-w-[44px] rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] inline-flex items-center justify-center cursor-pointer disabled:opacity-40 ${FOCUS_RING}`}
                                    >
                                      <Plus size={14} aria-hidden="true" />
                                    </button>
                                  </div>
                                </div>
                              )}
                          </div>

                          {/* Live Auto-Fill Preview + Confirm Buttons */}
                          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 pt-1">
                            <p
                              data-testid={`cycle_transplant_preview_${cycle.id}`}
                              className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)]"
                            >
                              {inlineAction.mode === 'stage' &&
                              inlineAction.targetStage === 'transplanted' &&
                              beds.length === 0 ? (
                                isEn
                                  ? 'No garden beds yet — add a bed in Garden view to auto-fill open slots.'
                                  : 'Ühtegi peenart pole veel loodud — lisa Aed vaates peenar, et vabad pesad täituksid automaatselt.'
                              ) : inlineAction.mode === 'stage' &&
                              inlineAction.targetStage === 'transplanted' &&
                              activeTransplantBed &&
                              activeTransplantCap ? (
                                activeTransplantCap.openSlots === 0 ? (
                                  isEn
                                    ? `${activeTransplantBed.name} has 0 open slots — stage will be saved without adding cells.`
                                    : `Peenras ${activeTransplantBed.name} on 0 vaba pesa — etapp salvestatakse ilma uusi pesi lisamata.`
                                ) : (inlineAction.transplantCount ?? 0) > 0 ? (
                                  isEn
                                    ? `Fills ${inlineAction.transplantCount} open ${(inlineAction.transplantCount ?? 0) === 1 ? 'slot' : 'slots'} in ${activeTransplantBed.name} immediately (${activeTransplantCap.openSlots - (inlineAction.transplantCount ?? 0)} open left).`
                                    : `Täidab kohe ${inlineAction.transplantCount} vaba pesa peenras ${activeTransplantBed.name} (alles jääb ${activeTransplantCap.openSlots - (inlineAction.transplantCount ?? 0)} vaba).`
                                ) : isEn
                                  ? `Will mark transplanted to ${activeTransplantBed.name} without filling grid slots.`
                                  : `Märgib ümber istutatuks peenrasse ${activeTransplantBed.name} ilma pesi täitmata.`
                              ) : isEn
                                ? `Planned date (${formatEstonianShortDate(cycle.plannedDate)}) stays intact.`
                                : `Plaanitud kuupäev (${formatEstonianShortDate(cycle.plannedDate)}) jääb muutmata.`}
                            </p>

                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                data-testid={`cycle_confirm_stage_btn_${cycle.id}`}
                                onClick={() => handleConfirmInlineAction(cycle)}
                                className={`min-h-[44px] px-4 rounded-xl bg-[var(--kulv-primary,#4F6B45)] text-white text-xs font-semibold cursor-pointer hover:bg-[var(--kulv-primary-strong,#3B5233)] ${FOCUS_RING}`}
                              >
                                {inlineAction.mode === 'correct_date'
                                  ? isEn
                                    ? 'Update date'
                                    : 'Uuenda kuupäev'
                                  : inlineAction.targetStage === 'transplanted' &&
                                      activeTransplantBed &&
                                      (inlineAction.transplantCount ?? 0) > 0
                                    ? isEn
                                      ? `Transplant & fill ${inlineAction.transplantCount}`
                                      : `Istuta ja täida ${inlineAction.transplantCount} pesa`
                                    : isEn
                                      ? 'Save stage'
                                      : 'Salvesta etapp'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setInlineAction(null)}
                                className={`min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold cursor-pointer ${FOCUS_RING}`}
                              >
                                {isEn ? 'Cancel' : 'Loobu'}
                              </button>
                            </div>
                          </div>
                        </>
                      )}

                    {inlineAction.mode === 'resow' && (
                      <div className="flex flex-col gap-3">
                        <p className="m-0 text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                          {isEn
                            ? `Create a brand-new cycle for ${cycle.plantName}${cycle.variety ? ` (${cycle.variety})` : ''} — earlier record stays unchanged.`
                            : `Loo uus eraldi külv kultuurile ${cycle.plantName}${cycle.variety ? ` (${cycle.variety})` : ''} — varasem kirje jääb alles.`}
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <div className="flex flex-col gap-1">
                            <label
                              htmlFor={`resow-date-${cycle.id}`}
                              className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]"
                            >
                              {isEn ? 'Planned date' : 'Uue külvi kuupäev'}
                            </label>
                            <input
                              id={`resow-date-${cycle.id}`}
                              data-testid={`cycle_resow_date_input_${cycle.id}`}
                              type="date"
                              value={inlineAction.date}
                              onChange={(e) =>
                                setInlineAction({ ...inlineAction, date: e.target.value })
                              }
                              className={`min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-sm font-mono tabular-nums ${FOCUS_RING}`}
                            />
                          </div>

                          <div className="flex flex-col gap-1">
                            <label
                              htmlFor={`resow-stage-${cycle.id}`}
                              className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]"
                            >
                              {isEn ? 'Start as' : 'Algetapp'}
                            </label>
                            <select
                              id={`resow-stage-${cycle.id}`}
                              data-testid={`cycle_resow_stage_select_${cycle.id}`}
                              value={inlineAction.resowInitialStage || 'planned'}
                              onChange={(e) =>
                                setInlineAction({
                                  ...inlineAction,
                                  resowInitialStage: e.target.value as Exclude<
                                    GrowingCycleStage,
                                    'completed'
                                  >
                                })
                              }
                              className={`min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-sm ${FOCUS_RING}`}
                            >
                              {getApplicableStages(cycle.method)
                                .filter(
                                  (s): s is Exclude<GrowingCycleStage, 'completed'> =>
                                    s !== 'completed'
                                )
                                .slice(0, 2)
                                .map((st) => (
                                  <option key={st} value={st}>
                                    {getStageLabel(st, language)}
                                  </option>
                                ))}
                            </select>
                          </div>

                          <div className="flex flex-col gap-1">
                            <label
                              htmlFor={`resow-bed-${cycle.id}`}
                              className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]"
                            >
                              {isEn ? 'Bed' : 'Peenar'}
                            </label>
                            <select
                              id={`resow-bed-${cycle.id}`}
                              value={inlineAction.resowBedId || ''}
                              onChange={(e) =>
                                setInlineAction({ ...inlineAction, resowBedId: e.target.value })
                              }
                              className={`min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-sm ${FOCUS_RING}`}
                            >
                              <option value="">
                                {isEn ? 'Windowsill / choose later' : 'Aknalaud / vali hiljem'}
                              </option>
                              {beds.map((bed) => (
                                <option key={bed.id} value={bed.id}>
                                  {bed.name}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            data-testid={`cycle_confirm_resow_btn_${cycle.id}`}
                            onClick={() => handleConfirmInlineAction(cycle)}
                            className={`min-h-[44px] px-4 rounded-xl bg-[var(--kulv-primary,#4F6B45)] text-white text-xs font-semibold cursor-pointer ${FOCUS_RING}`}
                          >
                            {isEn ? 'Create new sowing' : 'Loo uus külv'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setInlineAction(null)}
                            className={`min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold cursor-pointer ${FOCUS_RING}`}
                          >
                            {isEn ? 'Cancel' : 'Loobu'}
                          </button>
                        </div>
                      </div>
                    )}

                    {inlineAction.mode === 'close' && (
                      <div className="flex flex-col gap-3">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <div className="flex flex-col gap-1">
                            <label
                              htmlFor={`close-outcome-${cycle.id}`}
                              className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]"
                            >
                              {isEn ? 'Closing reason' : 'Lõpetamise põhjus'}
                            </label>
                            <select
                              id={`close-outcome-${cycle.id}`}
                              data-testid={`cycle_close_outcome_select_${cycle.id}`}
                              value={inlineAction.outcome || 'harvested'}
                              onChange={(e) =>
                                setInlineAction({
                                  ...inlineAction,
                                  outcome: e.target.value as GrowingCycleOutcome
                                })
                              }
                              className={`min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-sm ${FOCUS_RING}`}
                            >
                              {GROWING_CYCLE_OUTCOMES.map((out) => (
                                <option key={out} value={out}>
                                  {getOutcomeLabel(out, language)}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="flex flex-col gap-1">
                            <label
                              htmlFor={`close-date-${cycle.id}`}
                              className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]"
                            >
                              {isEn ? 'Closed date' : 'Lõpetamise kuupäev'}
                            </label>
                            <input
                              id={`close-date-${cycle.id}`}
                              data-testid={`cycle_close_date_input_${cycle.id}`}
                              type="date"
                              value={inlineAction.date}
                              onChange={(e) =>
                                setInlineAction({ ...inlineAction, date: e.target.value })
                              }
                              className={`min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-sm font-mono tabular-nums ${FOCUS_RING}`}
                            />
                          </div>

                          <div className="flex flex-col gap-1">
                            <label
                              htmlFor={`close-note-${cycle.id}`}
                              className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]"
                            >
                              {isEn ? 'Short note (optional)' : 'Lühimärkus (valikuline)'}
                            </label>
                            <input
                              id={`close-note-${cycle.id}`}
                              data-testid={`cycle_close_note_input_${cycle.id}`}
                              type="text"
                              value={inlineAction.note}
                              onChange={(e) =>
                                setInlineAction({ ...inlineAction, note: e.target.value })
                              }
                              placeholder={
                                isEn ? 'e.g. Old seed, frost damage' : 'nt Vana seeme, öökülm'
                              }
                              className={`min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-sm ${FOCUS_RING}`}
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            data-testid={`cycle_confirm_close_btn_${cycle.id}`}
                            onClick={() => handleConfirmInlineAction(cycle)}
                            className={`min-h-[44px] px-4 rounded-xl bg-[var(--kulv-primary,#4F6B45)] text-white text-xs font-semibold cursor-pointer ${FOCUS_RING}`}
                          >
                            {isEn ? 'Confirm closing' : 'Kinnita lõpetamine'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setInlineAction(null)}
                            className={`min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold cursor-pointer ${FOCUS_RING}`}
                          >
                            {isEn ? 'Cancel' : 'Loobu'}
                          </button>
                        </div>
                      </div>
                    )}

                    {inlineAction.mode === 'delete' && (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="m-0 text-xs font-semibold text-[var(--kulv-danger-text,#8C1D18)]">
                          {isEn
                            ? 'Delete this cycle permanently? Tip: use "Close" to keep failed sowings in history.'
                            : 'Kas kustutad selle kirje jäädavalt? Vihje: ebaõnnestunud külvi säilitamiseks kasuta „Lõpeta“.'}
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            data-testid={`cycle_confirm_delete_btn_${cycle.id}`}
                            onClick={() => handleConfirmInlineAction(cycle)}
                            className={`min-h-[44px] px-3.5 rounded-xl bg-[var(--kulv-danger-text,#8C1D18)] text-white text-xs font-semibold cursor-pointer ${FOCUS_RING}`}
                          >
                            {isEn ? 'Delete permanently' : 'Kustuta jäädavalt'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setInlineAction(null)}
                            className={`min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold cursor-pointer ${FOCUS_RING}`}
                          >
                            {isEn ? 'Cancel' : 'Loobu'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
