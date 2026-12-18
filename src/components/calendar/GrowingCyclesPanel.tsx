import React, { useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  Check,
  CheckCircle2,
  Copy,
  Flag,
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
import { BotanicalPlantIcon } from '../icons/BotanicalPlantIcon';
import { normalizeEstonianSearch } from '../../logic/quickJumpEngine';

interface GrowingCyclesPanelProps {
  cycles: GrowingCycle[];
  plants: Plant[];
  beds: GardenBed[];
  tasks: Task[];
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
}

type StatusFilter = 'all' | 'active' | 'planned' | 'completed';

interface InlineActionState {
  cycleId: string;
  mode: 'stage' | 'correct_date' | 'resow' | 'close' | 'delete';
  targetStage?: Exclude<GrowingCycleStage, 'completed'>;
  stageBedId?: string;
  date: string;
  resowInitialStage?: Exclude<GrowingCycleStage, 'completed'>;
  resowBedId?: string;
  outcome?: GrowingCycleOutcome;
  note: string;
}

export const GrowingCyclesPanel: React.FC<GrowingCyclesPanelProps> = ({
  cycles,
  plants,
  beds,
  tasks,
  todayIso,
  currentYear,
  language,
  sampleGardenMode = false,
  lastUsedBedId = null,
  onAddCycle,
  onAdvanceStage,
  onCorrectStageDate,
  onResowCycle,
  onCloseCycle,
  onDeleteCycle,
  onCopyPlanToNextYear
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
  } | null>(null);

  // Add form state
  const [selectedPlantId, setSelectedPlantId] = useState<string>(() => plants[0]?.id || 'custom');
  const [customPlantName, setCustomPlantName] = useState('');
  const [variety, setVariety] = useState('');
  const [method, setMethod] = useState<GrowingCycleMethod>('indoor_start');
  const [selectedBedId, setSelectedBedId] = useState<string>(() =>
    lastUsedBedId && beds.some((b) => b.id === lastUsedBedId) ? lastUsedBedId : ''
  );
  const [locationNote, setLocationNote] = useState('');
  const [plannedDate, setPlannedDate] = useState<string>(todayIso);
  const [initialStage, setInitialStage] = useState<Exclude<GrowingCycleStage, 'completed'>>('planned');
  const [actualStageDate, setActualStageDate] = useState<string>(todayIso);
  const [notes, setNotes] = useState('');

  // Per-card inline action panel
  const [inlineAction, setInlineAction] = useState<InlineActionState | null>(null);

  const selectedCatalogPlant = useMemo(
    () => plants.find((p) => p.id === selectedPlantId) ?? null,
    [plants, selectedPlantId]
  );

  const addFormInitialStageOptions = useMemo(() => {
    const stages = getApplicableStages(method).filter(
      (s): s is Exclude<GrowingCycleStage, 'completed'> => s !== 'completed'
    );
    return stages.slice(0, 2); // e.g. 'planned' + immediate 'sown' (or 'transplanted' for purchased_seedling)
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
    for (const c of yearCycles) {
      if (c.stage === 'completed') completed += 1;
      else if (c.stage === 'planned') planned += 1;
      else active += 1;
    }
    return { total: yearCycles.length, active, planned, completed };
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
        // Active & planned first, completed below; then by plannedDate ascending, then sowingNumber ascending
        const aDone = a.stage === 'completed' ? 1 : 0;
        const bDone = b.stage === 'completed' ? 1 : 0;
        if (aDone !== bDone) return aDone - bDone;
        if (a.plannedDate !== b.plannedDate) return a.plannedDate.localeCompare(b.plannedDate);
        return a.sowingNumber - b.sowingNumber;
      });
  }, [yearCycles, statusFilter, searchQuery]);

  // Map open auto-generated next-stage task per cycle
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

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (sampleGardenMode) return;

    const resolvedName =
      selectedPlantId === 'custom'
        ? customPlantName.trim()
        : (selectedCatalogPlant?.name || customPlantName.trim());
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
      locationNote: locationNote.trim() || undefined,
      plannedDate,
      actualStageDate: initialStage === 'planned' ? undefined : actualStageDate,
      notes: notes.trim() || undefined
    });

    setSelectedYear(created.seasonYear);
    setVariety('');
    setCustomPlantName('');
    setLocationNote('');
    setNotes('');
    setInitialStage('planned');
    setShowAddForm(false);
    setFeedbackNotice({
      message: isEn
        ? `Saved "${formatCycleDisplayTitle(created, language)}" and added the next-stage task.`
        : `Salvestatud „${formatCycleDisplayTitle(created, language)}“ ja järgmise etapi töö lisati töödesse.`
    });
  };

  const handleCopySeasonPlan = () => {
    if (sampleGardenMode) return;
    const nextYear = selectedYear + 1;
    const result = onCopyPlanToNextYear(selectedYear, nextYear);
    if (result.createdCount > 0) {
      setFeedbackNotice({
        message: isEn
          ? `Copied ${result.createdCount} planned cycle(s) to ${result.targetYear}. Previous year observations remain in ${selectedYear} history.`
          : `Kopeeriti ${result.createdCount} kasvatustsükli plaan aastasse ${result.targetYear}. ${selectedYear}. aasta vaatlused ja tulemused jäid ajalukku.`,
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
    setInlineAction({
      cycleId: cycle.id,
      mode: isCorrection ? 'correct_date' : 'stage',
      targetStage,
      stageBedId: cycle.bedId || (lastUsedBedId && beds.some((b) => b.id === lastUsedBedId) ? lastUsedBedId : ''),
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

    if (inlineAction.mode === 'correct_date' && inlineAction.targetStage && inlineAction.targetStage !== 'planned' && onCorrectStageDate) {
      onCorrectStageDate(cycle.id, inlineAction.targetStage, inlineAction.date);
      setFeedbackNotice({
        message: isEn
          ? `Corrected "${getStageLabel(inlineAction.targetStage, language)}" date to ${formatEstonianShortDate(inlineAction.date)} — linked journal event and relative tasks updated without moving user-fixed dates.`
          : `Parandati etapi „${getStageLabel(inlineAction.targetStage, language)}“ kuupäev (${formatEstonianShortDate(inlineAction.date)}) — sama päevikusündmus ja suhtelised ülesanded uuendati.`
      });
      setInlineAction(null);
      return;
    }

    if (inlineAction.mode === 'stage' && inlineAction.targetStage) {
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
          ? `Closed "${formatCycleDisplayTitle(cycle, language)}" (${getOutcomeLabel(inlineAction.outcome, language)}) and kept it in season history.`
          : `Lõpetatud: „${formatCycleDisplayTitle(cycle, language)}“ (${getOutcomeLabel(inlineAction.outcome, language)}). Kirje jäi ajalukku alles.`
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
      {/* Top Toolbar & Summary */}
      <div className="rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] p-4 sm:p-5 flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="growing-cycles-heading"
              className="font-serif-display text-lg sm:text-xl font-bold text-[var(--kulv-text,#2A2E24)] m-0"
            >
              {isEn ? 'Growing Cycles' : 'Kasvatustsüklid'}
            </h2>
            <p className="text-xs sm:text-[13px] text-[var(--kulv-text-muted,#5F675A)] mt-1 mb-0 leading-relaxed max-w-2xl">
              {isEn
                ? 'Track each specific sowing or planting from plan to outcome. Planned dates stay separate from actual dates, and re-sowing creates a fresh record.'
                : 'Jälgi iga konkreetset külvi või istutust plaanist tulemuseni. Plaanitud kuupäev püsib tegelikest eraldi ning korduskülv loob uue kirje.'}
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
              className="kulv-spring-press min-h-[44px] px-4 rounded-xl bg-[var(--kulv-primary,#4F6B45)] text-white text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[var(--kulv-primary-strong,#3B5233)] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Plus size={16} aria-hidden="true" />
              <span>{isEn ? 'Add sowing or planting' : 'Lisa külv või istutus'}</span>
            </button>

            <button
              type="button"
              data-testid="copy_season_plan_btn"
              disabled={sampleGardenMode || yearCycles.length === 0}
              onClick={handleCopySeasonPlan}
              className="kulv-spring-press min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Copy size={15} aria-hidden="true" />
              <span>
                {isEn
                  ? `Copy plan to ${selectedYear + 1}`
                  : `Kopeeri plaan aastasse ${selectedYear + 1}`}
              </span>
            </button>
          </div>
        </div>

        {sampleGardenMode && (
          <div
            role="status"
            data-testid="cycles_sample_mode_notice"
            className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] px-3.5 py-2.5 text-xs text-[var(--kulv-text,#2A2E24)]"
          >
            {isEn
              ? 'Sample Garden Mode: showing example growing cycles (including two separate sowings of the same tomato cultivar). Exit sample mode to add your own.'
              : 'Näidisrežiim: kuvatakse näidisaia kasvatustsüklid (sealhulgas sama tomatisordi kaks eraldi külvi). Oma külvide lisamiseks välju näidisrežiimist.'}
          </div>
        )}

        {feedbackNotice && (
          <div
            role="status"
            aria-live="polite"
            data-testid="cycles_feedback_notice"
            className="rounded-xl border border-[var(--kulv-primary,#4F6B45)]/50 bg-[var(--kulv-primary-soft,#E2ECE3)] px-3.5 py-2.5 text-xs sm:text-[13px] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-text,#EAE6DC)] flex flex-wrap items-center justify-between gap-2"
          >
            <span>{feedbackNotice.message}</span>
            <div className="flex items-center gap-2">
              {feedbackNotice.jumpToYear && feedbackNotice.jumpToYear !== selectedYear && (
                <button
                  type="button"
                  data-testid="cycles_jump_copied_year_btn"
                  onClick={() => {
                    setSelectedYear(feedbackNotice.jumpToYear!);
                    setFeedbackNotice(null);
                  }}
                  className="min-h-[36px] px-3 rounded-lg bg-[var(--kulv-primary,#4F6B45)] text-white text-xs font-semibold cursor-pointer"
                >
                  {isEn ? `Open ${feedbackNotice.jumpToYear}` : `Ava ${feedbackNotice.jumpToYear}. aasta`}
                </button>
              )}
              <button
                type="button"
                aria-label={isEn ? 'Dismiss notice' : 'Sulge teade'}
                onClick={() => setFeedbackNotice(null)}
                className="min-h-[36px] min-w-[36px] rounded-lg inline-flex items-center justify-center text-current cursor-pointer hover:bg-black/5"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* Filter Bar: Year, Status, Search + Unboxed Summary Counts */}
        <div className="flex flex-col lg:flex-row lg:items-center gap-3 pt-2 border-t border-[var(--kulv-border,#C9BFA9)]/60">
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="cycles-year-select" className="text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)]">
              {isEn ? 'Season' : 'Hooaeg'}
            </label>
            <select
              id="cycles-year-select"
              data-testid="cycles_year_select"
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs sm:text-[13px] font-mono tabular-nums font-semibold"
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
                  className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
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
                className="w-full min-h-[44px] pl-9 pr-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs sm:text-[13px]"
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
              <span aria-hidden="true">·</span>
              <span>
                {isEn ? 'Completed' : 'Lõpetatud'}:{' '}
                <strong className="text-[var(--kulv-text,#2A2E24)]">{summaryCounts.completed}</strong>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Add Growing Cycle Form */}
      {showAddForm && !sampleGardenMode && (
        <form
          onSubmit={handleCreateSubmit}
          data-testid="add_growing_cycle_form"
          className="rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-primary,#4F6B45)] p-4 sm:p-5 flex flex-col gap-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-[var(--kulv-text,#2A2E24)] m-0">
              {isEn ? 'New Sowing or Planting' : 'Uus külv või istutus'}
            </h3>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              aria-label={isEn ? 'Close form' : 'Sulge vorm'}
              className="min-h-[44px] min-w-[44px] rounded-xl inline-flex items-center justify-center text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] cursor-pointer"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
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
                className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-sm"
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
                  className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-sm"
                />
              </div>
            )}

            {/* Variety */}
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
                className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-sm"
              />
              {selectedCatalogPlant && selectedCatalogPlant.varieties.length > 0 && (
                <datalist id="cycle-variety-suggestions">
                  {selectedCatalogPlant.varieties.map((v) => (
                    <option key={v} value={v} />
                  ))}
                </datalist>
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
                className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-sm"
              >
                {GROWING_CYCLE_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {getMethodLabel(m, language)}
                  </option>
                ))}
              </select>
              <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                {getApplicableStages(method)
                  .map((st) => getStageLabel(st, language))
                  .join(' → ')}
              </span>
            </div>

            {/* Bed */}
            <div className="flex flex-col gap-1">
              <label htmlFor="cycle-bed-select" className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                {isEn ? 'Bed or location' : 'Peenar või asukoht'}
              </label>
              <select
                id="cycle-bed-select"
                data-testid="cycle_bed_select"
                value={selectedBedId}
                onChange={(e) => setSelectedBedId(e.target.value)}
                className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-sm"
              >
                <option value="">{isEn ? 'Not assigned yet / windowsill' : 'Valimata / aknalaud'}</option>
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
                className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-sm font-mono tabular-nums"
              />
            </div>

            {/* Initial Stage */}
            <div className="flex flex-col gap-1">
              <label htmlFor="cycle-initial-stage" className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                {isEn ? 'Starting stage' : 'Algetapp'}
              </label>
              <select
                id="cycle-initial-stage"
                data-testid="cycle_initial_stage_select"
                value={initialStage}
                onChange={(e) =>
                  setInitialStage(e.target.value as Exclude<GrowingCycleStage, 'completed'>)
                }
                className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-sm"
              >
                {addFormInitialStageOptions.map((st) => (
                  <option key={st} value={st}>
                    {getStageLabel(st, language)}
                  </option>
                ))}
              </select>
            </div>

            {/* Separate Actual Date when starting immediately in Sown / Transplanted */}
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
                  className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-sm font-mono tabular-nums"
                />
              </div>
            )}

            {/* Location detail / Notes */}
            <div className="flex flex-col gap-1 sm:col-span-2 lg:col-span-3">
              <label htmlFor="cycle-notes-input" className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                {isEn ? 'Notes & observations (optional)' : 'Märkmed ja vaatlused (valikuline)'}
              </label>
              <input
                id="cycle-notes-input"
                data-testid="cycle_notes_input"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={
                  isEn
                    ? 'e.g. Seed batch 2026, south window tray'
                    : 'nt Seemnepakk 2026, lõunapoolne aknalaud'
                }
                className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[var(--kulv-border,#C9BFA9)]/60">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="min-h-[44px] px-4 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs sm:text-[13px] font-semibold cursor-pointer"
            >
              {isEn ? 'Cancel' : 'Loobu'}
            </button>
            <button
              type="submit"
              data-testid="save_growing_cycle_btn"
              className="min-h-[44px] px-4 rounded-xl bg-[var(--kulv-primary,#4F6B45)] text-white text-xs sm:text-[13px] font-semibold cursor-pointer hover:bg-[var(--kulv-primary-strong,#3B5233)]"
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
                ? 'Start your first sowing or planting to track planned vs. actual dates, re-sowings of the same cultivar, and end-of-season outcomes.'
                : 'Lisa esimene külv või istutus, et hoida sama sordi mitu külvi eraldi kirjetena, võrrelda plaanitud ja tegelikke kuupäevi ning salvestada hooaja tulemus.'
              : isEn
                ? 'Try clearing the search box or switching the status filter.'
                : 'Proovi tühjendada otsinguväli või valida olekufiltrist „Kõik“.'}
          </p>
          {yearCycles.length === 0 && !sampleGardenMode && (
            <button
              type="button"
              onClick={() => setShowAddForm(true)}
              className="min-h-[44px] px-4 rounded-xl bg-[var(--kulv-primary,#4F6B45)] text-white text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[var(--kulv-primary-strong,#3B5233)]"
            >
              <Plus size={16} aria-hidden="true" />
              <span>{isEn ? 'Add first sowing or planting' : 'Lisa esimene külv või istutus'}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5" data-testid="growing_cycles_list">
          {filteredCycles.map((cycle) => {
            const applicableStages = getApplicableStages(cycle.method);
            const currentStageIdx = applicableStages.indexOf(cycle.stage);
            const nextStage = getNextStage(cycle.stage, cycle.method);
            const linkedTask = openTaskByCycleId.get(cycle.id);
            const isActionOpen = inlineAction?.cycleId === cycle.id;

            const isCompleted = cycle.stage === 'completed';
            const isFailureOutcome =
              isCompleted &&
              cycle.outcome &&
              cycle.outcome !== 'harvested';

            return (
              <article
                key={cycle.id}
                data-testid={`growing_cycle_card_${cycle.id}`}
                className="rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] p-4 sm:p-5 flex flex-col gap-3.5"
              >
                {/* Header Row */}
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2.5">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)] border border-[var(--kulv-border,#C9BFA9)]/60 flex items-center justify-center shrink-0"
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
                        <h3 className="text-base font-bold text-[var(--kulv-text,#2A2E24)] m-0">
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

                      {/* Unboxed Metadata Line */}
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--kulv-text-muted,#5F675A)] mt-1">
                        <span>{getMethodLabel(cycle.method, language)}</span>
                        {cycle.bedName && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{cycle.bedName}</span>
                          </>
                        )}
                        {cycle.locationNote && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{cycle.locationNote}</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{cycle.seasonYear}</span>
                      </div>
                    </div>
                  </div>

                  {/* Primary & Secondary Action Buttons */}
                  {!sampleGardenMode && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {!isCompleted && nextStage && nextStage !== 'completed' && (
                        <button
                          type="button"
                          data-testid={`cycle_advance_btn_${cycle.id}`}
                          onClick={() => openStageAction(cycle, nextStage)}
                          className="min-h-[44px] px-3.5 rounded-xl bg-[var(--kulv-primary,#4F6B45)] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[var(--kulv-primary-strong,#3B5233)]"
                        >
                          <CheckCircle2 size={15} aria-hidden="true" />
                          <span>{getStageActionLabel(nextStage, language)}</span>
                        </button>
                      )}

                      {!isCompleted && (
                        <button
                          type="button"
                          data-testid={`cycle_close_btn_${cycle.id}`}
                          onClick={() => openCloseAction(cycle)}
                          className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                            nextStage === 'completed'
                              ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-white hover:bg-[var(--kulv-primary-strong,#3B5233)]'
                              : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
                          }`}
                        >
                          <Flag size={14} aria-hidden="true" />
                          <span>{isEn ? 'Close cycle' : 'Lõpeta tsükkel'}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        data-testid={`cycle_resow_btn_${cycle.id}`}
                        onClick={() => openResowAction(cycle)}
                        className="min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)]"
                      >
                        <RotateCcw size={14} aria-hidden="true" />
                        <span>{isEn ? 'Sow again' : 'Külva uuesti'}</span>
                      </button>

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
                        className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-danger-text,#8C1D18)] hover:border-[var(--kulv-danger-text,#8C1D18)] inline-flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 size={15} aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Method-Specific Lifecycle Stepper (Optional steps omitted cleanly) */}
                <ol
                  aria-label={isEn ? 'Growing cycle stages' : 'Kasvatustsükli etapid'}
                  className="m-0 p-0 list-none grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2"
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
                      (!sampleGardenMode && !isCompleted && st !== 'planned' && st !== 'completed' && !isCurrentStage) ||
                      canCorrectRecordedDate;

                    const stepContent = (
                      <div className="flex flex-col items-start gap-0.5 text-left min-w-0 w-full">
                        <span className="inline-flex items-center gap-1 text-xs font-semibold leading-tight">
                          {isDoneStage && <Check size={13} aria-hidden="true" className="shrink-0" />}
                          <span className="truncate">{getStageLabel(st, language)}</span>
                        </span>
                        <span className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                          {st === 'planned'
                            ? formatEstonianShortDate(cycle.plannedDate)
                            : actualDateForStage
                              ? formatEstonianShortDate(actualDateForStage)
                              : '—'}
                        </span>
                      </div>
                    );

                    const baseClass = `w-full min-h-[44px] px-2.5 py-2 rounded-xl border transition-colors ${
                      isCurrentStage
                        ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-text,#EAE6DC)]'
                        : isDoneStage
                          ? 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 text-[var(--kulv-text,#2A2E24)]'
                          : 'border-[var(--kulv-border,#C9BFA9)]/60 bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text-muted,#5F675A)]'
                    }`;

                    return (
                      <li key={st} className="min-w-0">
                        {canClickDirectly ? (
                          <button
                            type="button"
                            data-testid={`cycle_step_${cycle.id}_${st}`}
                            onClick={() => openStageAction(cycle, st as Exclude<GrowingCycleStage, 'completed'>)}
                            title={
                              canCorrectRecordedDate
                                ? isEn
                                  ? `Edit recorded date (${getStageLabel(st, language)})`
                                  : `Paranda kuupäeva (${getStageLabel(st, language)})`
                                : getStageActionLabel(st, language)
                            }
                            className={`${baseClass} cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)]`}
                          >
                            {stepContent}
                          </button>
                        ) : (
                          <div data-testid={`cycle_step_${cycle.id}_${st}`} className={baseClass}>
                            {stepContent}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ol>

                {/* Planned vs. Actual Dates Comparison & Outcome / Notes */}
                <dl className="m-0 pt-2.5 border-t border-[var(--kulv-border,#C9BFA9)]/60 grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-2 text-xs">
                  <div className="flex flex-col gap-0.5">
                    <dt className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                      {isEn ? 'Planned date' : 'Plaanitud kuupäev'}
                    </dt>
                    <dd
                      data-testid={`cycle_planned_date_${cycle.id}`}
                      className="m-0 font-mono tabular-nums font-semibold text-[var(--kulv-text,#2A2E24)]"
                    >
                      {formatEstonianShortDate(cycle.plannedDate)}
                    </dd>
                  </div>

                  {cycle.method !== 'purchased_seedling' && (
                    <div className="flex flex-col gap-0.5">
                      <dt className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                        {isEn ? 'Actual sowing' : 'Tegelik külv'}
                      </dt>
                      <dd
                        data-testid={`cycle_actual_sown_${cycle.id}`}
                        className="m-0 font-mono tabular-nums font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]"
                      >
                        {formatEstonianShortDate(cycle.actualDates.sown)}
                      </dd>
                    </div>
                  )}

                  {cycle.method !== 'direct_sow' && (
                    <div className="flex flex-col gap-0.5">
                      <dt className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                        {isEn ? 'Actual transplant' : 'Tegelik ümberistutus'}
                      </dt>
                      <dd
                        data-testid={`cycle_actual_transplanted_${cycle.id}`}
                        className="m-0 font-mono tabular-nums font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]"
                      >
                        {formatEstonianShortDate(cycle.actualDates.transplanted)}
                      </dd>
                    </div>
                  )}

                  <div className="flex flex-col gap-0.5">
                    <dt className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                      {isCompleted
                        ? isEn
                          ? 'Outcome & closed'
                          : 'Tulemus ja lõpetamine'
                        : isEn
                          ? 'Harvest started'
                          : 'Saagi algus'}
                    </dt>
                    <dd
                      data-testid={`cycle_outcome_${cycle.id}`}
                      className={`m-0 font-mono tabular-nums font-semibold ${
                        isFailureOutcome
                          ? 'text-[var(--kulv-danger-text,#8C1D18)]'
                          : 'text-[var(--kulv-text,#2A2E24)]'
                      }`}
                    >
                      {isCompleted && cycle.outcome
                        ? `${getOutcomeLabel(cycle.outcome, language)} (${formatEstonianShortDate(cycle.actualDates.completed)})`
                        : formatEstonianShortDate(cycle.actualDates.harvesting)}
                    </dd>
                  </div>
                </dl>

                {/* Notes, Outcome Note, Linked Harvest Summary & Auto-linked Next Task */}
                {(cycle.notes || cycle.outcomeNote || linkedTask || (cycle.harvestEntriesCount ?? 0) > 0) && (
                  <div className="flex flex-col gap-1.5 text-xs text-[var(--kulv-text-muted,#5F675A)]">
                    {cycle.notes && <p className="m-0 leading-relaxed">{cycle.notes}</p>}
                    {(cycle.harvestEntriesCount ?? 0) > 0 && (
                      <div
                        data-testid={`cycle_harvest_summary_${cycle.id}`}
                        className="font-mono tabular-nums text-[var(--kulv-accent-strong,#8F3E14)] dark:text-amber-300 font-semibold"
                      >
                        {isEn ? 'Logged harvest:' : 'Kogutud saak:'}{' '}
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
                    {cycle.outcomeNote && (
                      <p className="m-0 leading-relaxed text-[var(--kulv-text,#2A2E24)]">
                        <strong>{isEn ? 'Outcome note:' : 'Lõpetamise märkus:'}</strong>{' '}
                        {cycle.outcomeNote}
                      </p>
                    )}
                    {linkedTask && !isCompleted && (
                      <div
                        data-testid={`cycle_linked_task_${cycle.id}`}
                        className="inline-flex flex-wrap items-center gap-1.5 text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]"
                      >
                        <CalendarIcon size={13} aria-hidden="true" />
                        <span>
                          {isEn ? 'Next automatic task:' : 'Automaatne järgmine töö:'}{' '}
                          <strong>{linkedTask.title}</strong>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatEstonianShortDate(linkedTask.dueDate)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                          {linkedTask.scheduleSource === 'user_fixed'
                            ? isEn
                              ? 'User-fixed date'
                              : 'Lukustatud kuupäev'
                            : isEn
                              ? 'Relative to stage'
                              : 'Sõltub etapist'}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {/* Inline Action Drawer for Stage Update / Date Correction / Resow / Close / Delete */}
                {isActionOpen && inlineAction && (
                  <div
                    data-testid={`cycle_inline_action_${cycle.id}`}
                    className="rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 p-3.5 flex flex-col gap-3"
                  >
                    {(inlineAction.mode === 'stage' || inlineAction.mode === 'correct_date') &&
                      inlineAction.targetStage && (
                        <>
                          <div className="flex flex-wrap items-end gap-3">
                            <div className="flex flex-col gap-1">
                              <label
                                htmlFor={`stage-date-${cycle.id}`}
                                className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]"
                              >
                                {inlineAction.mode === 'correct_date'
                                  ? isEn
                                    ? `Correct actual date for "${getStageLabel(inlineAction.targetStage, language)}"`
                                    : `Paranda etapi „${getStageLabel(inlineAction.targetStage, language)}“ tegelik kuupäev`
                                  : isEn
                                    ? `Actual date for "${getStageLabel(inlineAction.targetStage, language)}"`
                                    : `Tegelik kuupäev etapile „${getStageLabel(inlineAction.targetStage, language)}“`}
                              </label>
                              <input
                                id={`stage-date-${cycle.id}`}
                                data-testid={`cycle_stage_date_input_${cycle.id}`}
                                type="date"
                                value={inlineAction.date}
                                onChange={(e) =>
                                  setInlineAction({ ...inlineAction, date: e.target.value })
                                }
                                className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-sm font-mono tabular-nums"
                              />
                            </div>

                            {inlineAction.mode === 'stage' && inlineAction.targetStage === 'transplanted' && (
                              <div className="flex flex-col gap-1">
                                <label
                                  htmlFor={`stage-bed-${cycle.id}`}
                                  className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]"
                                >
                                  {isEn ? 'Target bed / location' : 'Uus kasvukoht (peenar)'}
                                </label>
                                <select
                                  id={`stage-bed-${cycle.id}`}
                                  data-testid={`cycle_stage_bed_select_${cycle.id}`}
                                  value={inlineAction.stageBedId || ''}
                                  onChange={(e) =>
                                    setInlineAction({ ...inlineAction, stageBedId: e.target.value })
                                  }
                                  className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-sm"
                                >
                                  <option value="">
                                    {isEn ? 'Keep unassigned' : 'Valimata'}
                                  </option>
                                  {beds.map((bed) => (
                                    <option key={bed.id} value={bed.id}>
                                      {bed.name}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            )}

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                data-testid={`cycle_confirm_stage_btn_${cycle.id}`}
                                onClick={() => handleConfirmInlineAction(cycle)}
                                className="min-h-[44px] px-4 rounded-xl bg-[var(--kulv-primary,#4F6B45)] text-white text-xs font-semibold cursor-pointer"
                              >
                                {inlineAction.mode === 'correct_date'
                                  ? isEn
                                    ? 'Update date'
                                    : 'Uuenda kuupäev'
                                  : isEn
                                    ? 'Save stage'
                                    : 'Salvesta etapp'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setInlineAction(null)}
                                className="min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold cursor-pointer"
                              >
                                {isEn ? 'Cancel' : 'Loobu'}
                              </button>
                            </div>
                          </div>
                          <p className="m-0 text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                            {inlineAction.mode === 'correct_date'
                              ? isEn
                                ? `Updates the linked journal event in place and recalculates relative follow-up tasks. Planned date (${formatEstonianShortDate(cycle.plannedDate)}) and user-fixed tasks remain untouched.`
                                : `Uuendab sama päevikusündmust kohapeal ja nihutab ainult suhtelisi järelülesandeid. Plaanitud kuupäev (${formatEstonianShortDate(cycle.plannedDate)}) ja lukustatud tööd jäävad puutumata.`
                              : isEn
                                ? `Planned date (${formatEstonianShortDate(cycle.plannedDate)}) remains unchanged.`
                                : `Plaanitud kuupäev (${formatEstonianShortDate(cycle.plannedDate)}) jääb muutmata.`}
                          </p>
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
                              {isEn ? 'Planned date' : 'Uue külvi plaanitud kuupäev'}
                            </label>
                            <input
                              id={`resow-date-${cycle.id}`}
                              data-testid={`cycle_resow_date_input_${cycle.id}`}
                              type="date"
                              value={inlineAction.date}
                              onChange={(e) =>
                                setInlineAction({ ...inlineAction, date: e.target.value })
                              }
                              className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-sm font-mono tabular-nums"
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
                              className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-sm"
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
                              className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-sm"
                            >
                              <option value="">
                                {isEn ? 'Not assigned / windowsill' : 'Valimata / aknalaud'}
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
                            className="min-h-[44px] px-4 rounded-xl bg-[var(--kulv-primary,#4F6B45)] text-white text-xs font-semibold cursor-pointer"
                          >
                            {isEn ? 'Create new sowing' : 'Loo uus külv'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setInlineAction(null)}
                            className="min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold cursor-pointer"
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
                              className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-sm"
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
                              className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-sm font-mono tabular-nums"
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
                              className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-sm"
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            data-testid={`cycle_confirm_close_btn_${cycle.id}`}
                            onClick={() => handleConfirmInlineAction(cycle)}
                            className="min-h-[44px] px-4 rounded-xl bg-[var(--kulv-primary,#4F6B45)] text-white text-xs font-semibold cursor-pointer"
                          >
                            {isEn ? 'Confirm closing' : 'Kinnita lõpetamine'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setInlineAction(null)}
                            className="min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold cursor-pointer"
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
                            ? 'Delete this cycle permanently? Tip: use "Close cycle" to keep failed sowings in history.'
                            : 'Kas kustutad selle kirje jäädavalt? Vihje: ebaõnnestunud külvi säilitamiseks ajaloos kasuta „Lõpeta tsükkel“.'}
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            data-testid={`cycle_confirm_delete_btn_${cycle.id}`}
                            onClick={() => handleConfirmInlineAction(cycle)}
                            className="min-h-[44px] px-3.5 rounded-xl bg-[var(--kulv-danger-text,#8C1D18)] text-white text-xs font-semibold cursor-pointer"
                          >
                            {isEn ? 'Delete permanently' : 'Kustuta jäädavalt'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setInlineAction(null)}
                            className="min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold cursor-pointer"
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
